import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const target = new URL(process.argv[2] ?? "https://yggdrasilw-spec.github.io/sonohoka/lesson-review/run/");
assert(target.protocol === "https:" && target.pathname.endsWith("/"), "Provide the HTTPS application URL ending in /.");
assert(!target.username && !target.password && !target.search && !target.hash, "Provide the bare public URL.");
const raw = await readFile(new URL("../run/release.js", import.meta.url), "utf8");
const expected = JSON.parse(raw.trim().replace(/^const RELEASE = |;$/g, ""));

async function download(path) {
  const url = new URL(path, target);
  assert(url.origin === target.origin && url.pathname.startsWith(target.pathname), "File outside the deployment path");
  const result = await fetch(url, {
    credentials: "omit", redirect: "error", signal: AbortSignal.timeout(60000)
  });
  assert.equal(result.status, 200, url.href);
  return Buffer.from(await result.arrayBuffer());
}

const publicPage = await download("./");
assert.match(publicPage.toString("utf8"), /ブラウザで開く/);
assert.deepEqual(await download("release.js"), Buffer.from(raw), "Public manifest differs from the reviewed release");
const worker = await download("sw.js");
assert.deepEqual(worker, await readFile(new URL("../run/sw.js", import.meta.url)), "Public Service Worker differs");
let total = 0;
for (const file of expected.files) {
  const bytes = file.name === "index.html" ? publicPage : await download(file.name);
  assert.equal(bytes.length, file.bytes, file.name + " length");
  assert.equal(createHash("sha256").update(bytes).digest("hex"), file.sha256, file.name + " hash");
  total += bytes.length;
}
console.log("Release " + expected.version + " / " + expected.files.length + " files / " + total + " bytes from " + target.href);
