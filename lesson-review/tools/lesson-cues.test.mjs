import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const app = ["audio.js", "lesson-cues.js"].map(file =>
  readFileSync(new URL("../run/" + file, import.meta.url), "utf8")
).join("\n");
const { cueTerms, cueCandidateRows, cueRowAt, mergeWindow, transcriptSnapshots } =
  runInNewContext(app + "\n({ cueTerms, cueCandidateRows, cueRowAt, mergeWindow, transcriptSnapshots })");

test("literal keyword matching normalizes width and case and returns empty results explicitly", () => {
  const terms = cueTerms(" ＡＢＣ、理由，ABC ");
  const a = { text: "ABCを確認", start: 1, end: 2 };
  const b = { text: "その理由は", start: 3, end: 4 };
  const c = { text: "姿勢", start: 6, end: 7 };
  assert.deepEqual(Array.from(terms), ["abc", "理由"]);
  assert.deepEqual(Array.from(cueCandidateRows([a, b, c], terms)), [a, b]);
  assert.equal(cueCandidateRows([a], []).length, 0);
  assert.equal(cueCandidateRows([a], ["理由"]).length, 0);
  assert.equal(cueRowAt([a, b], 2), undefined);
  assert.equal(cueRowAt([a, b], 3), b);
  assert.equal(cueRowAt([{ ...a, end: 5 }, b], 3), b);
});

test("partial recognition preserves recording-relative times and immutable originals", () => {
  const results = [];
  mergeWindow(results, [{ text: "仮の発話", timestamp: [1, 2] }], { from: 320000, to: 400000 });
  const { original, review } = transcriptSnapshots(results, 4);
  assert.equal(original[0].start, 21);
  assert.equal(original[0].end, 22);
  assert.equal(review[0].sourceIds[0], original[0].id);
  assert.equal(cueRowAt(review, 21.5).id, original[0].id);
  review[0].text = "仮の編集行";
  assert.equal(original[0].text, "仮の発話");
  assert(Object.isFrozen(original[0]));
  assert.notEqual(transcriptSnapshots(results, 5).original[0].id, original[0].id);
});
