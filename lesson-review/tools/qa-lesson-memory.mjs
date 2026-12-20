import assert from "node:assert/strict";
import { createHash, X509Certificate } from "node:crypto";
import { open, readFile } from "node:fs/promises";
import { createServer } from "node:https";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.LESSON_PLAYWRIGHT || "playwright-core");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const app = resolve(process.env.LESSON_MEMORY_APP || root);
const baseline = process.argv.includes("--baseline");
const cert = await readFile(resolve(root, ".build/qa-tls-cert.pem"));
const key = await readFile(resolve(root, ".build/qa-tls-key.pem"));
const pin = createHash("sha256").update(new X509Certificate(cert).publicKey.export({
  type: "spki", format: "der"
})).digest("base64");

const fixture = await open(process.env.LESSON_QA_VOICE || resolve(root, ".build/mock-lesson-180.wav"));
const header = Buffer.alloc(44);
await fixture.read(header, 0, 44, 0);
assert.equal(header.toString("ascii", 36, 40), "data");
assert.equal(header.readUInt16LE(22), 1);
assert.equal(header.readUInt16LE(34), 16);
const rate = header.readUInt32LE(24);
const raw = Buffer.alloc(rate * 28 * 2);
const { bytesRead } = await fixture.read(raw, 0, raw.length, 44);
await fixture.close();
assert.equal(bytesRead, raw.length);
const source = Buffer.alloc(16000 * 28 * 2);
for (let i = 0; i < source.length / 2; i++) {
  source.writeInt16LE(raw.readInt16LE(Math.floor(i * rate / 16000) * 2), i * 2);
}

let allow = true;
const server = createServer({ cert, key }, async (req, res) => {
  if (!allow) { req.socket.destroy(); return; }
  try {
    const prefix = "/lesson-review/run/";
    if (!req.url.startsWith(prefix)) { res.writeHead(404).end(); return; }
    const name = req.url.slice(prefix.length) || "index.html";
    const path = resolve(app, "run", name);
    if (!path.startsWith(resolve(app, "run") + "/")) { res.writeHead(404).end(); return; }
    const bytes = await readFile(path);
    const type = name.endsWith(".js") ? "text/javascript" : name.endsWith(".css") ? "text/css" :
      name.endsWith(".html") ? "text/html" : "application/octet-stream";
    res.writeHead(200, { "Content-Type": type }).end(bytes);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const url = "https://127.0.0.1:" + server.address().port + "/lesson-review/run/";
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.LESSON_CHROMIUM,
    args: ["--ignore-certificate-errors-spki-list=" + pin, "--disable-background-networking",
      "--proxy-server=http://127.0.0.1:9"] });
  const context = await browser.newContext();
  const requests = [];
  let watchRequests = false;
  context.on("request", req => { if (watchRequests && /^https?:/.test(req.url())) requests.push(req.url()); });
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.memoryProbe = { phase: "startup", transfers: [] };
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (message, ...args) {
      if (message?.type === "load") {
        memoryProbe.phase = "loading model";
      }
      if (message?.type === "window") {
        memoryProbe.phase = "running model";
        const bytes = message.pcm.byteLength;
        const reply = post.call(this, message, ...args);
        memoryProbe.transfers.push({ bytes, detached: message.pcm.byteLength === 0 });
        return reply;
      }
      return post.call(this, message, ...args);
    };
  });
  const $ = id => page.locator("#" + id);
  await page.goto(url);
  await $("package-status").filter({ hasText: "準備済み" }).waitFor({ state: "attached", timeout: 65000 });
  allow = false;
  await context.setOffline(true);
  await page.reload();
  await $("package-status").filter({ hasText: /日本語モデルを確認|文字起こしを始めると日本語モデルを読み込みます/ }).waitFor({ state: "attached", timeout: 65000 });
  await $("show-teacher").click();
  watchRequests = true;
  const debug = await browser.newBrowserCDPSession();
  const cdp = await context.newCDPSession(page);
  const measurements = [];
  async function sample(phase) {
    const { processInfo } = await debug.send("SystemInfo.getProcessInfo");
    const numbers = await Promise.all(processInfo.filter(process => process.type === "renderer").map(async process => {
      try {
        const info = await readFile("/proc/" + process.id + "/smaps_rollup", "utf8");
        return Number(info.match(/^Pss:\s+(\d+) kB/m)?.[1]);
      } catch (error) {
        if (["ENOENT", "ESRCH", "EACCES"].includes(error.code)) return null;
        throw error;
      }
    }));
    const pssKiB = Math.max(...numbers.filter(Number.isFinite));
    const { usedSize, backingStorageSize } = await cdp.send("Runtime.getHeapUsage");
    const stage = await page.evaluate(() => memoryProbe.phase);
    measurements.push({ phase, stage, pssKiB, usedSize, backingStorageSize });
  }
  await sample("offline assets ready");
  const baselineId = await page.evaluate(() => RELEASE.id);
  await page.evaluate(({ baseline, wave }) => {
    if (!baseline) forgetWorker();
    const bytes = Uint8Array.fromBase64(wave);
    const signal = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.length / 2);
    const blocks = Array.from({ length: 10800 }, (_, index) => {
      const block = new Int16Array(4000);
      block.fill(index % 63 + 1); // Commit pages even when the synthetic scene is elsewhere.
      if (index < 112) block.set(signal.subarray(index * 4000, (index + 1) * 4000));
      return block;
    });
    useWave({ blocks, samples: 43200000, duration: 2700 }, "合成音声");
    document.getElementById("finish").value = 28;
  }, { baseline, wave: source.toString("base64") });
  await page.waitForTimeout(1200);
  await sample("PCM held");
  await $("recorded-play").click();
  await page.waitForFunction(() => recordedPlayer.playing);
  await sample("playback with PCM");
  await $("recorded-stop").click();
  await page.waitForFunction(() => !recordedPlayer.playing);
  const inferenceStart = performance.now();
  await $("transcribe").click();
  let sampling = Promise.resolve();
  const interval = setInterval(() => { sampling = sampling.then(() => sample("inference")); }, 250);
  try {
    await $("review").waitFor({ timeout: 180000 });
  } finally {
    clearInterval(interval);
    await sampling;
  }
  const inferenceMs = performance.now() - inferenceStart;
  await page.waitForFunction(isBaseline => isBaseline || (!state.worker && !state.busy), baseline);
  const transcript = await page.evaluate(() => state.segments.map(segment => segment.text));
  assert(transcript.join("").length > 10, "Synthetic speech should be transcribed");
  await sample("review");
  await page.waitForTimeout(5000);
  await sample("review after 5s");
  const details = await page.evaluate(() => ({ hasWorker: Boolean(state.worker), samples: state.wave.samples, transfers: memoryProbe.transfers }));
  assert(details.transfers.every(transfer => transfer.detached));
  assert.equal(requests.length, 0);
  console.log(JSON.stringify({ baseline, inferenceMs, release: baselineId, bytes: 86400000, transcript, details, measures: measurements }));
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
