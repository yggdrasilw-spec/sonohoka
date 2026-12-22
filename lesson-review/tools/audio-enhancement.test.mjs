import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";
import assert from "node:assert/strict";

const source = readFileSync(new URL("../run/worker.js", import.meta.url), "utf8");
const { suppressStationaryNoise, normalizeSpeechLevel } = runInNewContext(
  source + "\n({ suppressStationaryNoise, normalizeSpeechLevel });", { self: {} }
);
const rms = samples => Math.sqrt(samples.reduce((sum, value) => sum + value ** 2, 0) / samples.length);

test("stationary noise is reduced while the speech-like signal keeps its level and timing", () => {
  const rate = 16000;
  const tone = (hz, i) => Math.sin(2 * Math.PI * hz * i / rate);
  const signal = Float32Array.from({ length: rate * 2 }, (_, i) =>
    i >= 8000 && i < 24000 ? 0.09 * tone(730, i) : 0
  );
  let seed = 1203;
  const noisy = Float32Array.from(signal, (sample, i) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return sample + 0.027 * tone(125, i) + 0.006 * (seed / 0xffffffff - 0.5);
  });
  const result = noisy.slice();
  suppressStationaryNoise(result);
  assert.equal(result.length, noisy.length);
  assert.ok(rms(result.subarray(1000, 6000)) < 0.4 * rms(noisy.subarray(1000, 6000)));
  const speech = signal.subarray(9000, 23000);
  const error = Float32Array.from(speech, (sample, i) => result[9000 + i] - sample);
  assert.ok(rms(error) < 0.18 * rms(speech));
});

test("stationary noise reduction leaves silence and uniform-level input alone", () => {
  for (const value of [0, 0.02]) {
    const pcm = new Float32Array(32000).fill(value);
    const original = pcm.slice();
    suppressStationaryNoise(pcm);
    assert.deepEqual(pcm, original);
  }
});

test("normalization lifts quiet audio, limits gain and prevents clipping", () => {
  const quiet = new Float32Array(3200).fill(0.02);
  normalizeSpeechLevel(quiet);
  assert.ok(Math.abs(rms(quiet) - 0.12) < 0.000001);
  const veryQuiet = new Float32Array(3200).fill(0.002);
  normalizeSpeechLevel(veryQuiet);
  assert.ok(Math.abs(rms(veryQuiet) - 0.016) < 0.000001);
  const withPeak = new Float32Array(3200).fill(0.02);
  withPeak[500] = 0.99;
  normalizeSpeechLevel(withPeak);
  assert.ok(Math.abs(withPeak[500] - 0.9) < 0.000001);
  assert.equal(withPeak.length, 3200);
  const silent = new Float32Array(3200);
  normalizeSpeechLevel(silent);
  assert.deepEqual(silent, new Float32Array(3200));
});
