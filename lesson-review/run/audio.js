const SAMPLE_RATE = 16000;
const WAV_LIMIT = 56 * 1048576;
const MP3_LIMIT = 12 * 1048576;

function checkAudioLength(samples, rate) {
  if (samples < 180 * rate || samples > 300 * rate) {
    throw new Error("3〜5分の録音を選んでください。長い録音は端末上で切り出せます。");
  }
}

function canonicalWave(frames, rate, sampleAt) {
  const count = Math.ceil(frames * SAMPLE_RATE / rate);
  const buffer = new ArrayBuffer(44 + count * 2);
  const view = new DataView(buffer);
  for (const [offset, word] of [[0, "RIFF"], [8, "WAVEfmt "], [36, "data"]]) {
    [...word].forEach((ch, i) => view.setUint8(offset + i, ch.charCodeAt(0)));
  }
  for (const [offset, value] of [[4, buffer.byteLength - 8], [16, 16], [24, SAMPLE_RATE], [28, SAMPLE_RATE * 2], [40, count * 2]]) {
    view.setUint32(offset, value, true);
  }
  for (const [offset, value] of [[20, 1], [22, 1], [32, 2], [34, 16]]) view.setUint16(offset, value, true);
  for (let i = 0; i < count; i++) {
    const from = i * rate / SAMPLE_RATE;
    const to = Math.min(frames, (i + 1) * rate / SAMPLE_RATE);
    let sum = 0;
    for (let j = Math.floor(from); j < to; j++) {
      sum += sampleAt(j) * (Math.min(to, j + 1) - Math.max(from, j));
    }
    view.setInt16(44 + i * 2, Math.round(sum / (to - from)), true);
  }
  return { view, start: 44, samples: count, duration: count / SAMPLE_RATE };
}

function parseWave(buffer) {
  const view = new DataView(buffer);
  const textAt = (offset, text) => [...text].every((ch, i) => view.getUint8(offset + i) === ch.charCodeAt(0));
  const invalid = "正しい PCM WAV を読み込めませんでした。";
  if (view.byteLength > WAV_LIMIT) throw new Error("WAV は最大56 MiBです。");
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
  const channels = view.getUint16(format + 2, true);
  const rate = view.getUint32(format + 4, true);
  const stride = channels * 2;
  if (view.getUint16(format, true) !== 1 || ![1, 2].includes(channels) ||
      ![16000, 22050, 24000, 32000, 44100, 48000].includes(rate) ||
      view.getUint32(format + 8, true) !== rate * stride || view.getUint16(format + 12, true) !== stride ||
      view.getUint16(format + 14, true) !== 16 || audio.length % stride) {
    throw new Error("この WAV は未対応です。PCM 16ビット、16〜48 kHz、モノラルまたはステレオの WAV を選んでください。");
  }
  const samples = audio.length / stride;
  checkAudioLength(samples, rate);
  if (channels !== 1 || rate !== SAMPLE_RATE) return canonicalWave(samples, rate, index => {
    const offset = audio.start + index * stride;
    const left = view.getInt16(offset, true);
    return channels === 1 ? left : (left + view.getInt16(offset + 2, true)) / 2;
  });
  return { view, start: audio.start, samples, duration: samples / SAMPLE_RATE };
}

function inspectMp3(bytes) {
  const invalid = () => new Error("未対応または破損した MP3 です。MPEG-1 Layer III の MP3 を選んでください。");
  let offset = 0;
  let end = bytes.length;
  if (String.fromCharCode(...bytes.subarray(0, 3)) === "ID3") {
    if (bytes.length < 10 || ![2, 3, 4].includes(bytes[3]) || bytes.subarray(6, 10).some(b => b & 128)) throw invalid();
    const length = bytes.subarray(6, 10).reduce((n, b) => n * 128 + b, 0);
    offset = 10 + length + (bytes[3] === 4 && (bytes[5] & 16) ? 10 : 0);
  }
  if (end >= 128 && String.fromCharCode(...bytes.subarray(end - 128, end - 125)) === "TAG") end -= 128;
  const frames = [];
  let config;
  while (offset + 4 <= end) {
    const [a, b, c, d] = bytes.subarray(offset, offset + 4);
    const rate = [44100, 48000, 32000][(c >> 2) & 3];
    const bitrate = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320][c >> 4];
    if (a !== 255 || (b & 254) !== 250 || !rate || !bitrate) throw invalid();
    const channels = d >> 6 === 3 ? 1 : 2;
    config ??= { codec: "mp3", sampleRate: rate, numberOfChannels: channels };
    if (rate !== config.sampleRate || channels !== config.numberOfChannels) throw invalid();
    const size = Math.floor(144000 * bitrate / rate) + ((c >> 1) & 1);
    if (offset + size > end) throw invalid();
    frames.push(bytes.subarray(offset, offset + size));
    offset += size;
    if (frames.length * 1152 > rate * 300) checkAudioLength(frames.length * 1152, rate);
  }
  if (offset !== end || !frames.length) throw invalid();
  checkAudioLength(frames.length * 1152, config.sampleRate);
  return { frames, config };
}

async function parseMp3(buffer, current) {
  if (buffer.byteLength > MP3_LIMIT) throw new Error("MP3 は最大12 MiBです。");
  const { frames, config } = inspectMp3(new Uint8Array(buffer));
  if (!globalThis.AudioDecoder || !(await AudioDecoder.isConfigSupported(config)).supported) {
    throw new Error("このブラウザーでは MP3 を読み込めません。対応する WAV を選んでください。");
  }
  if (!current()) throw new Error("読み込みを中止しました。");
  const pcm = new Int16Array(frames.length * 1152);
  const channels = config.numberOfChannels;
  const rate = config.sampleRate;
  let written = 0;
  let failure;
  const decoder = new AudioDecoder({
    error: error => { failure = error; },
    output(data) {
      try {
        if (data.sampleRate !== rate || data.numberOfChannels !== channels || written + data.numberOfFrames > pcm.length) {
          throw new Error("MP3 の音声長または形式がヘッダーと一致しません。");
        }
        const left = new Float32Array(data.numberOfFrames);
        data.copyTo(left, { planeIndex: 0, format: "f32-planar" });
        const right = channels === 2 ? new Float32Array(left.length) : left;
        if (channels === 2) data.copyTo(right, { planeIndex: 1, format: "f32-planar" });
        for (let i = 0; i < left.length; i++) pcm[written++] = Math.max(-32768, Math.min(32767, (left[i] + right[i]) * 16384));
      } catch (error) {
        failure = error;
      } finally {
        data.close();
      }
    }
  });
  try {
    decoder.configure(config);
    for (const [i, frame] of frames.entries()) {
      if (!current() || failure) throw failure ?? new Error("読み込みを中止しました。");
      decoder.decode(new EncodedAudioChunk({ type: "key", timestamp: Math.round(i * 1152e6 / rate), data: frame }));
      if (decoder.decodeQueueSize >= 32) {
        await new Promise(resolve => {
          const done = () => { clearTimeout(timer); decoder.removeEventListener("dequeue", done); resolve(); };
          const timer = setTimeout(done, 50);
          decoder.addEventListener("dequeue", done, { once: true });
        });
      }
    }
    await decoder.flush();
    if (failure) throw failure;
    checkAudioLength(written, rate);
    return canonicalWave(written, rate, index => pcm[index]);
  } finally {
    if (decoder.state !== "closed") decoder.close();
  }
}

// G.711 mu-law companding at the recording's existing 16 kHz sample rate.
function encodeCompactSample(sample) {
  const magnitude = Math.min(32635, Math.abs(sample)) + 132;
  const exponent = Math.max(0, 31 - Math.clz32(magnitude) - 7);
  const mantissa = (magnitude >> (exponent + 3)) & 15;
  const sign = sample < 0 ? 128 : 0;
  return (sign | (exponent << 4) | mantissa) ^ 255;
}

const COMPACT_SAMPLES = Int16Array.from({ length: 256 }, (_, code) => {
  const bits = code ^ 255;
  const magnitude = ((((bits & 15) << 3) + 132) << ((bits >> 4) & 7)) - 132;
  return bits & 128 ? -magnitude : magnitude;
});

function pcm16At(wave, index) {
  if (wave.blocks) {
    const sample = wave.blocks[Math.floor(index / LESSON_BLOCK_SAMPLES)][index % LESSON_BLOCK_SAMPLES];
    return wave.compact ? COMPACT_SAMPLES[sample] : sample;
  }
  return wave.view.getInt16(wave.start + 2 * index, true);
}

function extractPcm(wave, from, to) {
  const samples = new Float32Array(to - from);
  for (let i = 0; i < samples.length; i += 1) {
    samples[i] = pcm16At(wave, from + i) / 32768;
  }
  return samples;
}

// Scan the playback samples in place, yielding periodically even for a full lesson.
async function recordingQuality(wave, isCurrent) {
  const framesPerSecond = 50;
  const frameSamples = SAMPLE_RATE / framesPerSecond;
  const minEnergy = (0.001 * 32768) ** 2;
  const maxQuietEnergy = (0.0126 * 32768) ** 2;
  const maxRun = wave.compact ? 16 : 4;
  const marks = [];
  let previousSample = 0;
  let peakRun = 0;

  for (let second = 0; second * SAMPLE_RATE < wave.samples; second++) {
    if (second % 10 === 0) {
      await new Promise(resolve => setTimeout(resolve, 0));
      if (!isCurrent()) return [];
    }
    const start = second * SAMPLE_RATE;
    const end = Math.min(start + SAMPLE_RATE, wave.samples);
    let activeFrames = 0;
    let quietFrames = 0;
    let clipped = false;

    for (let from = start; from < end; from += frameSamples) {
      const to = Math.min(from + frameSamples, end);
      let sumSquares = 0;
      for (let i = from; i < to; i++) {
        const sample = pcm16At(wave, i);
        sumSquares += sample * sample;
        const atRail = wave.compact ? Math.abs(sample) === 32124 : sample === 32767 || sample === -32768;
        peakRun = atRail ? (sample === previousSample ? peakRun + 1 : 1) : 0;
        if (peakRun >= maxRun) clipped = true;
        previousSample = sample;
      }
      const energy = sumSquares / (to - from);
      if (energy < minEnergy) continue;
      activeFrames++;
      if (energy <= maxQuietEnergy) quietFrames++;
    }

    // Require at least 160 ms of low-level sound and ignore nominal silence.
    const quiet = quietFrames >= 8 && quietFrames * 2 >= activeFrames;
    if (!quiet && !clipped) continue;
    const finish = end / SAMPLE_RATE;
    const last = marks.at(-1);
    if (last?.end === second && last.quiet === quiet && last.clipped === clipped && finish - last.start <= 8) {
      last.end = finish;
    } else {
      marks.push({ start: second, end: finish, quiet, clipped });
    }
  }
  return marks;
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
      const sample = pcm16At(wave, i) / 32768;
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
