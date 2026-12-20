import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const module = readFileSync(new URL("../run/lesson-capture.js", import.meta.url), "utf8");

function scope(args = {}) {
  const context = vm.createContext({
    SAMPLE_RATE: 16000, Int16Array, Float32Array, performance, queueMicrotask, navigator: { onLine: false },
    clearInterval() {}, setInterval() {}, ...args
  });
  vm.runInContext(module, context);
  return context;
}

function input(timestamp, sampleRate, ...planes) {
  return {
    timestamp, sampleRate, numberOfFrames: planes[0].length, numberOfChannels: planes.length,
    copyTo(buffer, { planeIndex }) { buffer.set(planes[planeIndex]); }, close() {}
  };
}

for (const rate of [16000, 22050, 44100, 48000, 96000]) {
  test("continuous conversion crosses input and retention block boundaries at " + rate + " Hz", () => {
    const pcm = vm.runInContext("new LessonPcm()", scope());
    const size = Math.floor(rate * 0.825) + 1;
    const left = Float32Array.from({ length: size }, (_, i) => Math.sin(i * 0.1) * 0.7);
    const right = Float32Array.from({ length: size }, (_, i) => (i % 97) / 97 - 0.5);
    for (let from = 0; from < size;) {
      const to = Math.min(size, from + (from % 89) + 53);
      pcm.read(input(Math.round(from * 1e6 / rate), rate, left.subarray(from, to), right.subarray(from, to)));
      from = to;
    }
    const { blocks, gapSeconds } = pcm.finish();
    assert.deepEqual(Array.from(blocks, block => block.length), [4000, 4000, 4000, Math.floor(size * 16000 / rate) - 12000]);
    assert.equal(gapSeconds, 0);
    assert(blocks.every(block => block.buffer.byteLength === 8000));
    for (const [b, block] of blocks.entries()) {
      for (let i = 0; i < block.length; i++) {
        const from = (b * 4000 + i) * rate / 16000;
        const to = from + rate / 16000;
        let want = 0;
        for (let j = Math.floor(from); j < to; j++) {
          const overlap = Math.min(to, j + 1) - Math.max(from, j);
          want += (left[j] + right[j]) / 2 * overlap;
        }
        assert(Math.abs(block[i] - Math.round(want * 32768 * 16000 / rate)) <= 1);
      }
    }
  });
}

test("small gaps retain original timestamps and a large discontinuity stops capture", () => {
  const pcm = vm.runInContext("new LessonPcm()", scope());
  pcm.read(input(0, 16000, new Float32Array(160).fill(.5)));
  pcm.read(input(20000, 16000, new Float32Array(160).fill(-.5)));
  assert.throws(() => pcm.read(input(400000, 16000, new Float32Array(160))), /gap/);
  const { blocks, samples, gapSeconds } = pcm.finish();
  assert.equal(samples, 480);
  assert.equal(gapSeconds, 0.01);
  assert(blocks[0].subarray(160, 320).every(sample => sample === 0));
  assert.equal(blocks[0][320], -16384);
  const terminal = pcm.finish().gaps.at(-1);
  assert.equal(terminal.stopped, true);
  assert.equal(terminal.from, 480 / 16000);
  assert.equal(terminal.to, terminal.from);
});

test("sample cap rejects samples past the 45-minute boundary", () => {
  const pcm = vm.runInContext("new LessonPcm()", scope());
  pcm.samples = 43199998;
  pcm.pcm = new Int16Array(4000);
  pcm.read(input(0, 16000, Float32Array.of(.5, -.5, .25)));
  assert.equal(pcm.samples, 43200000);
  assert.deepEqual([...pcm.pcm.subarray(-2)], [16384, -16384]);
});

function captureHarness(receiving = () => {}) {
  const handlers = new Map();
  const track = { readyState: "live", stop() { this.readyState = "ended"; },
    addEventListener(name, handler) { handlers.set(name, handler); } };
  const stream = { getTracks: () => [track], getAudioTracks: () => [track] };
  const results = [];
  let read;
  class MediaStreamTrackProcessor {
    readable = { getReader: () => ({
      read: () => new Promise(resolve => { read = resolve; }),
      cancel: async () => { read({ done: true }); }
    }) };
  }
  const context = scope({ MediaStreamTrackProcessor, args: { stream, tick() {}, receiving, stopped: (...result) => results.push(result) } });
  const session = vm.runInContext("captureLesson(args)", context);
  async function deliver(value) {
    read({ value });
    await new Promise(resolve => setImmediate(resolve));
  }
  return { session, deliver, results, track, handlers };
}

test("signal readiness begins with the first retained packet, including genuine silence", async () => {
  let received = 0;
  const { session, deliver } = captureHarness(() => received++);
  assert.equal(received, 0);
  await deliver(input(0, 16000, new Float32Array(160)));
  assert.equal(received, 1);
  await deliver(input(10000, 16000, new Float32Array(160)));
  assert.equal(received, 1);
  session.cancel();
});

test("cancellation releases the microphone and ignores a packet already queued", async () => {
  const { session, deliver, results, track } = captureHarness();
  const late = deliver(input(0, 16000, new Float32Array(160)));
  session.cancel();
  await late;
  assert.equal(track.readyState, "ended");
  assert.equal(results.length, 0);
});

test("invalid audio preserves the earlier verified samples and releases the microphone", async () => {
  const { deliver, results, track } = captureHarness();
  await deliver(input(0, 16000, new Float32Array(160)));
  await deliver(input(10000, 48000, new Float32Array(160)));
  assert.equal(track.readyState, "ended");
  assert.equal(results[0][0].samples, 160);
  assert.equal(results[0][1], "interrupted");
});

test("quiet received packets, gradual clock drift and short timestamp jitter do not create missing audio", () => {
  const pcm = vm.runInContext("new LessonPcm()", scope());
  const quiet = new Float32Array(368);
  for (let i = 0; i < 250; i++) {
    // The skew accumulates past the old threshold, while each successive packet is close.
    pcm.read(input(i * 23000 + i * 31 + (i % 2 ? 4500 : 0), 16000, quiet));
  }
  const wave = pcm.finish();
  assert.equal(wave.samples, 250 * quiet.length);
  assert.equal(wave.gapCount, 0);
  assert.equal(wave.gapSeconds, 0);
});

test("reference impulses keep their offsets at the start, across a block boundary and at the end", () => {
  const pcm = vm.runInContext("new LessonPcm()", scope());
  const rate = 16000;
  function packet(start, size, markers, dropped = 0) {
    const samples = new Float32Array(size);
    for (const marker of markers) samples[marker - start] = 0.5;
    pcm.read(input(start / rate * 1e6, rate, samples), dropped);
  }
  packet(0, 2000, [0]);
  packet(2000, 1960, [3959]);
  packet(4000, 80, [4000, 4079], 1);
  const take = pcm.finish();
  assert.deepEqual(Array.from(take.gaps, x => [x.from, x.to, x.discarded]),
    [[3960 / rate, 4000 / rate, true]]);
  assert.equal(take.gapCount, 1);
  assert.equal(take.gapSeconds, 40 / rate);
  assert.equal(take.blocks[0][0], 16384);
  assert.equal(take.blocks[0][3959], 16384);
  assert(take.blocks[0].subarray(3960).every(sample => sample === 0));
  assert.equal(take.blocks[1][0], 16384);
  assert.equal(take.blocks[1].at(-1), 16384);
});

test("a browser-reported discard is signalled even when timestamps do not move", () => {
  const pcm = vm.runInContext("new LessonPcm()", scope());
  pcm.read(input(0, 16000, new Float32Array(160)));
  pcm.read(input(10000, 16000, new Float32Array(160)), 1);
  assert.deepEqual(Array.from(pcm.finish().gaps, gap => [gap.from, gap.to, gap.discarded]),
    [[0.01, 0.01, true]]);
});

test("a terminal queue discard stays visible when the displayed history is full", () => {
  const pcm = vm.runInContext("new LessonPcm()", scope());
  for (let i = 0; i < 105; i++) pcm.read(input(i * 10000, 16000, new Float32Array(160)), 1);
  assert.throws(() => pcm.read(input(1500000, 16000, new Float32Array(160)), 17), /gap/);
  const take = pcm.finish();
  assert.equal(take.gapCount, 106);
  assert.equal(take.gaps.length, 100);
  const terminal = take.gaps.at(-1);
  assert.equal(terminal.discarded, true);
  assert.equal(terminal.stopped, true);
  assert.equal(terminal.from, 1.05);
});
