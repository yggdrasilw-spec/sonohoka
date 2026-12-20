import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const context = vm.createContext({});
vm.runInContext(readFileSync(new URL("../run/audio.js", import.meta.url), "utf8"), context);

test("a non-zero selected offset and a seam preserve the original recorder clock", () => {
  const parts = vm.runInContext(`
    const parts = [];
    mergeWindow(parts, [{ text: "前の問い。", timestamp: [0.75, 1.5] }], { from: 40 * 16000, to: 65 * 16000 });
    mergeWindow(parts, [{ text: "つなぎ目の発話。", timestamp: [25, 29] }], { from: 40 * 16000, to: 70 * 16000, rightOverlap: true });
    mergeWindow(parts, [{ text: "つなぎ目の発話", timestamp: [0, 4] }], { from: 65 * 16000, to: 95 * 16000, leftOverlap: true });
    JSON.stringify(parts);
  `, context);
  const segments = JSON.parse(parts);
  assert.deepEqual(segments.map(item => [item.start, item.end, item.precision]), [[40.75, 41.5, "model"], [65, 69, "range"]]);
});

test("untimed text gets a range and isolated timed speech carries an acoustic range", () => {
  const values = vm.runInContext(`
    const values = [];
    mergeWindow(values, [{ text: "時刻のない字幕" }], { from: 15 * 16000, to: 23 * 16000 });
    mergeWindow(values, [{ text: "前置き", timestamp: [0, 2] }, { text: "質問", timestamp: [2, 4] }],
      { from: 29 * 16000, to: 35 * 16000, speech: { start: 30.2, end: 33.7 } });
    JSON.stringify(values);
  `, context);
  assert.deepEqual(JSON.parse(values).map(item => [item.start, item.end, item.precision]),
    [[15, 23, "range"], [30.2, 33.7, "speech"]]);
});

test("speech-aware planning still covers all samples between the selected endpoints", () => {
  const gaps = vm.runInContext(`
    const backing = new DataView(new ArrayBuffer(45 * 16000 * 2));
    for (const second of [6, 17, 22, 38]) {
      for (let i = second * 16000; i < (second + 2) * 16000; i++) backing.setInt16(i * 2, i % 4 === 0 ? 8000 : -8000, true);
    }
    const start = 3 * 16000;
    const finish = 44 * 16000;
    const plan = windowPlan({ view: backing, start: 0 }, start, finish);
    const valid = plan[0].from === start && plan.at(-1).to === finish &&
      plan.every((item, index) => index === 0 || item.from <= plan[index - 1].to);
    JSON.stringify([valid, plan.filter(item => item.speech).length]);
  `, context);
  assert.deepEqual(JSON.parse(gaps), [true, 4]);
});
