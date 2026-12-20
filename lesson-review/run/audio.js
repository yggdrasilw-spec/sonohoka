const SAMPLE_RATE = 16000;

function parseWave(buffer) {
  const view = new DataView(buffer);
  const textAt = (offset, text) => [...text].every((ch, i) => view.getUint8(offset + i) === ch.charCodeAt(0));
  const invalid = "正しい PCM WAV を読み込めませんでした。";
  if (view.byteLength < 44 || !textAt(0, "RIFF") || !textAt(8, "WAVE") ||
      view.getUint32(4, true) + 8 !== view.byteLength) throw new Error(invalid);
  let format;
  let audio;
  for (let offset = 12; offset < view.byteLength;) {
    if (offset + 8 > view.byteLength) throw new Error(invalid);
    const length = view.getUint32(offset + 4, true);
    const start = offset + 8;
    const next = start + length + (length % 2);
    if (next > view.byteLength) throw new Error(invalid);
    if (textAt(offset, "fmt ")) {
      if (format || length < 16) throw new Error(invalid);
      format = start;
    }
    if (textAt(offset, "data")) {
      if (audio) throw new Error(invalid);
      audio = { start, length };
    }
    offset = next;
  }
  if (!format || !audio || audio.length % 2) throw new Error(invalid);
  if (view.getUint16(format, true) !== 1 || view.getUint16(format + 2, true) !== 1 ||
      view.getUint32(format + 4, true) !== SAMPLE_RATE || view.getUint32(format + 8, true) !== SAMPLE_RATE * 2 ||
      view.getUint16(format + 12, true) !== 2 || view.getUint16(format + 14, true) !== 16) {
    throw new Error("WAV は PCM 16ビット、モノラル、16 kHz に変換してください。");
  }
  const samples = audio.length / 2;
  if (samples < 180 * SAMPLE_RATE || samples > 300 * SAMPLE_RATE) {
    throw new Error("3〜5分の録音を選んでください。長い録音は端末上で切り出せます。");
  }
  return { view, start: audio.start, samples, duration: samples / SAMPLE_RATE };
}

function extractPcm(wave, from, to) {
  const samples = new Float32Array(to - from);
  for (let i = 0; i < samples.length; i += 1) {
    samples[i] = wave.view.getInt16(wave.start + 2 * (from + i), true) / 32768;
  }
  return samples;
}

function windowPlan(wave, start, finish) {
  const spans = speechSpans(wave, start, finish);
  const groups = [];
  for (const span of spans) {
    const previous = groups.at(-1);
    if (previous && span.start - previous.end < 1.6) previous.end = span.end;
    else groups.push({ ...span });
  }
  // Only isolate speech when a long quiet gap supports a boundary. For unclassified
  // audio keep the original overlapping windows so quiet voices are not gated out.
  if (groups.length < 2) return overlappingWindows(start, finish);
  const windows = [];
  let from = start;
  for (const [index, speech] of groups.entries()) {
    const following = groups[index + 1];
    const beforeSpeech = Math.round(Math.max(start / SAMPLE_RATE, speech.start - 1.5) * SAMPLE_RATE);
    if (from < beforeSpeech) windows.push(...overlappingWindows(from, beforeSpeech));
    from = Math.max(from, beforeSpeech);
    const seam = following ? (speech.end + following.start) / 2 : finish / SAMPLE_RATE;
    const to = Math.round(Math.min(seam, speech.end + 1.5) * SAMPLE_RATE);
    const part = overlappingWindows(from, to);
    if (part.length === 1 && speech.end - speech.start <= 8) part[0].speech = speech;
    windows.push(...part);
    from = to;
  }
  if (from < finish) windows.push(...overlappingWindows(from, finish));
  return windows;
}

function overlappingWindows(start, finish) {
  const windows = [];
  for (let from = start; from < finish; from += 25 * SAMPLE_RATE) {
    const to = Math.min(finish, from + 30 * SAMPLE_RATE);
    windows.push({ from, to, leftOverlap: from > start, rightOverlap: to < finish });
    if (to === finish) break;
  }
  return windows;
}

function mergeWindow(segments, chunks, window) {
  const from = window.from / SAMPLE_RATE;
  const to = window.to / SAMPLE_RATE;
  if (window.speech) {
    const text = chunks.map(chunk => String(chunk.text ?? "").trim()).filter(Boolean).join(" ");
    if (text) segments.push({ text, ...window.speech, boundary: false, precision: "speech" });
    return;
  }
  for (const chunk of chunks) {
    const text = String(chunk.text ?? "").trim();
    if (!text) continue;
    const [start, end] = chunk.timestamp ?? [];
    const timed = Number.isFinite(start) && Number.isFinite(end) && start >= 0 && end > start && from + start < to;
    const first = timed ? from + start : from;
    const last = timed ? Math.min(to, from + end) : to;
    const boundary = !timed || (window.leftOverlap && first < from + 5) || (window.rightOverlap && last > to - 5);
    const precision = boundary || last - first > 8 ? "range" : "model";
    const fragment = { text, start: first, end: last, boundary, precision };
    const normalized = value => value.replace(/[\p{P}\s]/gu, "");
    const duplicate = boundary ? segments.findIndex(segment => segment.boundary &&
      normalized(segment.text) === normalized(text) &&
      Math.min(last, segment.end) > Math.max(first, segment.start)) : -1;
    if (duplicate >= 0) {
      const previous = segments[duplicate];
      segments[duplicate] = { ...fragment, start: Math.min(first, previous.start), end: Math.max(last, previous.end) };
    } else {
      segments.push(fragment);
    }
  }
}

function speechSpans(wave, start, finish) {
  const frameSize = SAMPLE_RATE / 50;
  const energy = [];
  let peak = 0;
  for (let from = start; from + frameSize <= finish; from += frameSize) {
    let power = 0;
    for (let i = from; i < from + frameSize; i += 2) {
      const sample = wave.view.getInt16(wave.start + i * 2, true) / 32768;
      power += sample * sample;
    }
    const rms = Math.sqrt(power / (frameSize / 2));
    energy.push(rms);
    peak = Math.max(peak, rms);
  }
  const threshold = Math.max(0.0025, Math.min(0.012, peak * 0.035));
  const spans = [];
  let first = -1;
  let last = -1;
  let active = 0;
  for (let i = 0; i <= energy.length + 22; i++) {
    if (energy[i] >= threshold) {
      if (first < 0) first = i;
      last = i;
      active += 1;
    } else if (first >= 0 && i - last >= 22) {
      if (active >= 7) spans.push({
        start: (start + first * frameSize) / SAMPLE_RATE,
        end: (start + (last + 1) * frameSize) / SAMPLE_RATE
      });
      first = -1;
      active = 0;
    }
  }
  return spans;
}
