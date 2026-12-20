const LESSON_SECONDS = 45 * 60;
const SCENE_SAMPLES = 5 * 60 * SAMPLE_RATE;
const LESSON_BLOCK_SAMPLES = SAMPLE_RATE / 4;
const LESSON_SAMPLE_LIMIT = LESSON_SECONDS * SAMPLE_RATE;

class LessonPcm {
  constructor(compact = false) {
    this.compact = compact;
    this.blocks = [];
    this.samples = 0;
    this.gapFrames = 0;
    this.gapCount = 0;
    this.gaps = [];
    this.weight = 0;
    this.sum = 0;
    this.pcm = null;
  }

  append(value) {
    let left = SAMPLE_RATE;
    while (left > 0 && this.samples < LESSON_SAMPLE_LIMIT) {
      const weight = Math.min(left, this.rate - this.weight);
      this.weight += weight;
      this.sum += value * weight;
      left -= weight;
      if (this.weight !== this.rate) continue;
      const index = this.samples % LESSON_BLOCK_SAMPLES;
      if (index === 0) {
        this.pcm = this.compact ? new Uint8Array(LESSON_BLOCK_SAMPLES) : new Int16Array(LESSON_BLOCK_SAMPLES);
        this.blocks.push(this.pcm);
      }
      const sample = Math.min(32767, Math.max(-32768, Math.round(this.sum * 32768 / this.rate)));
      this.pcm[index] = this.compact ? encodeCompactSample(sample) : sample;
      this.samples++;
      this.sum = 0;
      this.weight = 0;
    }
  }

  recordGap(start, discarded, stopped = false) {
    this.gapFrames += this.samples - start;
    this.gapCount++;
    if (stopped && this.gaps.length === 100) this.gaps.pop();
    if (this.gaps.length < 100) this.gaps.push({
      from: start / SAMPLE_RATE, to: this.samples / SAMPLE_RATE, discarded: discarded > 0, stopped
    });
  }

  read(data, discarded = 0) {
    const { timestamp, sampleRate: rate, numberOfFrames: frames, numberOfChannels: channels } = data;
    if (!Number.isFinite(timestamp) || !Number.isInteger(rate) || rate < 16000 || rate > 96000 ||
        (this.rate && this.rate !== rate) || !Number.isInteger(frames) || frames < 1 || frames > rate / 4 ||
        !Number.isInteger(channels) || channels < 1 || channels > 8) throw new Error("Audio frame");
    this.rate ??= rate;
    this.mono ??= new Float32Array(rate / 4);
    this.plane ??= new Float32Array(rate / 4);
    // Use successive packet timestamps. Correcting cumulative phase against
    // the first timestamp can turn ordinary clock jitter into repeated gaps.
    const delta = this.expected === undefined ? 0 : Math.round((timestamp - this.expected) * rate / 1e6);
    this.expected = timestamp + frames * 1e6 / rate;
    if (Math.abs(delta) > rate / 4) {
      this.recordGap(this.samples, discarded, true);
      throw new Error("Audio gap");
    }
    const threshold = Math.max(rate * 0.004, (this.previousFrames ?? frames) / 2);
    this.previousFrames = frames;
    const gap = (delta >= threshold || (discarded > 0 && delta > 0)) ? delta : 0;
    const gapStart = this.samples;
    const mono = this.mono.subarray(0, frames);
    const plane = this.plane.subarray(0, frames);
    mono.fill(0);
    for (let index = 0; index < channels; index++) {
      data.copyTo(plane, { planeIndex: index, format: "f32-planar" });
      for (let i = 0; i < frames; i++) mono[i] += plane[i];
    }
    for (let i = 0; i < gap && this.samples < LESSON_SAMPLE_LIMIT; i++) this.append(0);
    if (this.samples > gapStart || discarded > 0) this.recordGap(gapStart, discarded);
    for (let i = 0; i < frames && this.samples < LESSON_SAMPLE_LIMIT; i++) this.append(mono[i] / channels);
  }

  finish() {
    if (!this.samples) return null;
    const tail = this.samples % LESSON_BLOCK_SAMPLES;
    if (tail) this.blocks[this.blocks.length - 1] = this.pcm.subarray(0, tail);
    return { blocks: this.blocks, compact: this.compact, samples: this.samples, duration: this.samples / SAMPLE_RATE,
      gapSeconds: this.gapFrames / SAMPLE_RATE, gaps: this.gaps, gapCount: this.gapCount };
  }
}

function captureLesson({ stream, compact = false, tick, receiving, missing, stopped }) {
  const track = stream.getAudioTracks()[0];
  const processor = new MediaStreamTrackProcessor({ track, maxBufferSize: 8 });
  const reader = processor.readable.getReader();
  const pcm = new LessonPcm(compact);
  const startedAt = performance.now();
  const wallStarted = Date.now();
  let lastPacket = wallStarted;
  let lastCheck = wallStarted;
  let closed = false;
  let discardedFrames = 0;

  function elapsed() {
    return Math.max(Date.now() - wallStarted, performance.now() - startedAt);
  }

  function close() {
    closed = true;
    clearInterval(watch);
    for (const track of stream.getTracks()) track.stop();
    void reader.cancel().catch(() => {});
  }

  function stop(reason = "stopped") {
    if (closed) return;
    close();
    const wave = pcm.finish();
    if (reason === "stopped") queueMicrotask(() => stopped(wave, reason));
    else stopped(wave, reason);
  }

  function cancel() {
    if (closed) return;
    close();
    pcm.blocks.length = 0;
  }

  track.addEventListener("ended", () => stop("interrupted"));
  track.addEventListener("mute", () => stop("interrupted"));
  const watch = setInterval(() => {
    if (navigator.onLine) {
      cancel();
      stopped(null, "online");
      return;
    }
    const now = Date.now();
    if (now < lastCheck || now - lastCheck > 1500 || now - lastPacket > 1500 ||
        track.muted || track.readyState !== "live") {
      stop("interrupted");
    } else if (elapsed() >= LESSON_SECONDS * 1000) {
      stop("limit");
    }
    lastCheck = now;
    tick(pcm.samples / SAMPLE_RATE);
  }, 100);

  void (async () => {
    try {
      while (!closed) {
        const { done, value } = await reader.read();
        if (done) break;
        try {
          if (closed) return;
          if (navigator.onLine) {
            cancel();
            stopped(null, "online");
            return;
          }
          if (elapsed() >= LESSON_SECONDS * 1000) return stop("limit");
          const drops = processor.discardedFrames ?? 0;
          const first = pcm.samples === 0;
          const gapCount = pcm.gapCount;
          pcm.read(value, Math.max(0, drops - discardedFrames));
          if (first && pcm.samples > 0) receiving?.();
          discardedFrames = drops;
          if (pcm.gapCount !== gapCount && !gapCount) missing?.();
          lastPacket = Date.now();
          if (pcm.samples >= LESSON_SAMPLE_LIMIT) return stop("limit");
        } finally {
          value.close();
        }
      }
      stop("interrupted");
    } catch {
      stop("interrupted");
    }
  })();
  return { stop, cancel };
}
