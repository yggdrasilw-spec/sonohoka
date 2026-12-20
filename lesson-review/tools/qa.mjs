import assert from "node:assert/strict";
import { createHash, X509Certificate } from "node:crypto";
import { createServer } from "node:http";
import { createServer as createSecureServer } from "node:https";
import { readFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.LESSON_PLAYWRIGHT || "playwright-core");
const root = fileURLToPath(new URL("../", import.meta.url));
const build = resolve(root, ".build");
const log = [];
let block = false;
let failAssetOnce = process.argv.includes("--fail-first");
const observeOnline = process.argv.includes("--observe-online");
const useTls = process.argv.includes("--https");
const verifyZip = process.argv.includes("--public-zip");
const usePublic = verifyZip || process.argv.includes("--public");
const blockedOnly = process.argv.includes("--policy-only") || process.argv.includes("--capacity-only");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".mjs": "text/javascript", ".wasm": "application/wasm" };
async function serveStatic(request, response) {
  log.push({ method: request.method, url: request.url, blocked: block });
  if (block) { request.socket.destroy(); return; }
  if (request.url === "/portfolio/") {
    const portfolio = await readFile(resolve(root, "../app_links_portfolio.html"));
    response.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": "default-src 'none'"
    }).end(portfolio);
    return;
  }
  if (request.url === "/portfolio/lesson-review/guide.html") {
    response.writeHead(200, { "Content-Type": "text/html" }).end(await readFile(resolve(root, "guide.html")));
    return;
  }
  const prefix = "/portfolio/lesson-review/run/";
  if (!request.url.startsWith(prefix) || request.url.includes("..")) { response.writeHead(404).end(); return; }
  const name = request.url.slice(prefix.length) || "index.html";
  if (failAssetOnce && name === "assets/model/tokenizer.json") {
    failAssetOnce = false;
    response.writeHead(503).end();
    return;
  }
  try {
    const contents = await readFile(resolve(root, "run", name));
    response.writeHead(200, {
      "Content-Type": types[extname(name)] ?? "application/octet-stream", "Cache-Control": "max-age=600"
    }).end(contents);
  } catch { response.writeHead(404).end(); }
}
const cert = useTls ? await readFile(resolve(build, "qa-tls-cert.pem")) : null;
const testCertPin = cert && createHash("sha256").update(
  new X509Certificate(cert).publicKey.export({ type: "spki", format: "der" })
).digest("base64");
const server = useTls ? createSecureServer({
  key: await readFile(resolve(build, "qa-tls-key.pem")),
  cert
}, serveStatic) : createServer(serveStatic);
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const base = usePublic ? "https://yggdrasilw-spec.github.io" :
  (useTls ? "https" : "http") + "://127.0.0.1:" + server.address().port;
const publicRoot = base + "/sonohoka/";
const netlog = process.env.LESSON_NETLOG;
const chrome = await chromium.launch({
  channel: "chrome", headless: true,
  args: ["--disable-background-networking", "--autoplay-policy=no-user-gesture-required",
    ...(!usePublic && !verifyZip ? ["--proxy-server=http://127.0.0.1:9"] : []), "--no-first-run",
    ...(testCertPin ? ["--ignore-certificate-errors-spki-list=" + testCertPin] : []),
    ...(netlog ? ["--log-net-log=" + resolve(netlog)] : [])]
});

async function audit(context, title) {
  const open = [];
  const networkResponses = [];
  const page = await context.newPage();
  context.on("request", request => {
    let origin = "unattributed-context";
    if (request.serviceWorker()) origin = "service-worker";
    else {
      try { if (request.frame()) origin = "page-context"; } catch { /* No frame for this request. */ }
    }
    open.push([request.method(), request.url(), origin]);
  });
  context.on("response", response => {
    if (/^https?:/.test(response.url()) && !response.fromServiceWorker()) networkResponses.push(response.url());
  });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (/mock-lesson|十二個|検証専用/.test(message.text())) errors.push("Private input in browser console");
  });
  await page.addInitScript(() => {
    window.qaBlockedConnections = [];
    window.addEventListener("securitypolicyviolation", event => {
      if (event.violatedDirective.startsWith("connect-src")) window.qaBlockedConnections.push(event.blockedURI);
    });
  });
  const start = Date.now();
  function ready() {
    return page.waitForFunction(() => /日本語モデルを確認|文字起こしを始めると日本語モデルを読み込みます/.test(document.querySelector("#package-status").textContent),
      undefined, { timeout: 20000 }).catch(async error => {
        throw new Error(title + ": " + await page.locator("#package-status").textContent(), { cause: error });
      });
  }
  async function clip(filename) {
    await page.locator("#recording").setInputFiles(resolve(build, filename));
  }
  async function text(id, substring) {
    await page.waitForFunction(([selector, expected]) => document.querySelector(selector).textContent.includes(expected),
      [id, substring], { timeout: 20000 }).catch(async error => {
      throw new Error(String(id) + " expected " + substring + ", got " + await page.locator(id).textContent() +
        " / local HTTP: " + JSON.stringify(log.slice(-6)), { cause: error });
    });
  }
  async function useRecording(filename, finish) {
    await clip(filename);
    await text("#file-status", "読み込み済み");
    if (finish) await page.locator("#finish").fill(String(finish));
    const begin = Date.now();
    await page.locator("#transcribe").click();
    await page.locator("#review").waitFor({ timeout: 300000 });
    return Date.now() - begin;
  }
  async function storage() {
    return page.evaluate(async () => {
      const result = {};
      try {
        result.web = [Object.entries(localStorage), Object.entries(sessionStorage)];
        result.db = await indexedDB.databases();
        for (const name of await caches.keys()) {
          const cache = await caches.open(name);
          result[name] = (await cache.keys()).map(request => ({
            method: request.method, url: request.url
          }));
        }
      } catch (error) { result.platform = error.name; }
      return result;
    });
  }
  return { page, ready, open, networkResponses, errors, useRecording, text, clip, storage, start };
}

try {
  if (verifyZip) {
    const context = await chrome.newContext({ acceptDownloads: true });
    const page = await context.newPage();
    await page.goto(publicRoot + "lesson-review/guide.html");
    await page.getByText("Windowsの検証用ZIP", { exact: true }).click();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("link", { name: "モデル同梱版を取得（ZIP）" }).click()
    ]);
    assert.equal(await download.failure(), null);
    assert.equal(download.suggestedFilename(), "lesson-review-offline.zip");
    await download.saveAs(resolve(build, "published-offline.zip"));
    await context.close();
  }
  if (blockedOnly) {
    const context = await chrome.newContext({ ignoreHTTPSErrors: useTls });
    const app = await audit(context, "Restricted setup");
    const capacity = process.argv.includes("--capacity-only");
    if (capacity) {
      const cdp = await context.newCDPSession(app.page);
      await cdp.send("Storage.overrideQuotaForOrigin", { origin: base, quotaSize: 1048576 });
    } else {
      await app.page.addInitScript(() => {
        ServiceWorkerContainer.prototype.register = async () => {
          throw new DOMException("Test policy denies Service Worker registration", "NotAllowedError");
        };
      });
    }
    await app.page.goto(base + "/portfolio/lesson-review/run/");
    await app.text("#package-status", capacity ? "保存容量が足りません" : "オフライン準備を開始できません");
    await app.text("#package-status", "学校の管理担当");
    await app.text("#package-info", base);
    assert(await app.page.locator("#recording").isDisabled());
    if (!capacity) assert(!log.some(item => item.url.includes("/assets/")));
    console.log(JSON.stringify({ mode: capacity ? "restricted-capacity" : "simulated-policy", recordingEnabled: false }));
    await context.close();
  }
  if (!blockedOnly && !verifyZip && !usePublic && !process.argv.includes("--hosted-only")) {
    const context = await chrome.newContext({ offline: true });
    const app = await audit(context, "Standalone");
    await app.page.goto(pathToFileURL(process.env.LESSON_OFFLINE_HTML || resolve(build, "lesson-review.html")).href);
    assert.equal(await app.page.evaluate(() => navigator.onLine), false);
    await app.ready();
    const millis = await app.useRecording("mock-lesson-180.wav", process.argv.includes("--full") ? null : 26);
    const subtitles = await app.page.locator("#source-0 option").allTextContents();
    assert.match(subtitles.join(" "), /[十1][二2]|グループ|いくつ/);
    await app.page.locator("#source-0").selectOption("0");
    await app.page.locator(".turn").first().getByRole("button", { name: "この区間の原音を再生" }).click();
    await app.text(".turn:nth-child(1) p[role=status]", "再生しました");
    assert.equal(app.open.some(([, url]) => /^https?:/.test(url)), false);
    assert.deepEqual(app.errors, []);
    console.log(JSON.stringify({ mode: "file", chrome: chrome.version(), bootAndTestMs: Date.now() - app.start, inferenceMs: millis, subtitles, internetRequests: 0, storage: await app.storage() }));
    await context.close();
  }

  if (!blockedOnly && !verifyZip && !process.argv.includes("--file-only")) {
    const context = await chrome.newContext({ acceptDownloads: true, ignoreHTTPSErrors: useTls });
    const app = await audit(context, "Hosted");
    const url = usePublic ? publicRoot + "lesson-review/run/" : base + "/portfolio/lesson-review/run/";
    await app.page.goto(usePublic ? publicRoot + "app_links_portfolio.html" : base + "/portfolio/");
    assert.equal(await app.page.evaluate(() => navigator.serviceWorker.controller), null);
    const entry = app.page.locator('a[href="lesson-review/run/"]');
    assert.match(await entry.textContent(), /ブラウザで開く/);
    if (usePublic) assert.match(await entry.locator("xpath=ancestor::article").textContent(), /試用版[\s\S]*児童の成績や教員の評価/);
    const entryRequestIndex = app.open.length;
    await entry.click();
    await app.page.waitForURL(url);
    assert(await app.page.locator("#mic-title").isVisible());
    await app.page.locator("#show-teacher").click();
    if (usePublic) {
      await app.text("#teacher-title", "ふりかえり");
      await app.text("#recording-notice", "必要な同意手続き");
      await app.text("#recording-notice", "元の録音ファイルは端末に残ります");
    }
    if (usePublic) app.errors.length = 0;
    assert.equal(context.pages().length, 1);
    assert(await app.page.locator("#recording").isDisabled());
    if (process.argv.includes("--fail-first")) {
      await app.text("#package-status", "準備が中断");
      assert(await app.page.locator("#recording").isDisabled());
      await app.page.locator("#prepare").click();
    }
    await app.text("#package-status", "準備済み");
    assert.equal(app.page.workers().length, 0, "The recognizer must not start while preparing");
    assert.equal(await app.page.locator("#recording").inputValue(), "");
    const setupExternal = app.open.slice(entryRequestIndex).filter(([, url]) => /^https?:/.test(url) && !url.startsWith(base));
    assert.deepEqual(setupExternal, []);
    const warmStart = log.length;
    await app.page.reload();
    await app.text("#package-status", "準備済み");
    assert(log.slice(warmStart).every(item => item.url === "/portfolio/lesson-review/run/sw.js"),
      "The valid cached version must not download package files again");
    assert.equal(await app.page.evaluate(async () => (await navigator.serviceWorker.ready).scope), url);
    assert(await app.page.locator("#recording").isDisabled());
    const onlineRequests = log.length;
    const initialContextRequests = app.open.length;
    const initialNetworkResponses = app.networkResponses.length;
    if (observeOnline) {
      // Leave the transport open and bypass only the UI's online gate for synthetic QA.
      await app.page.addInitScript(() => Object.defineProperty(Navigator.prototype, "onLine", { get: () => false }));
    } else {
      block = true;
      await context.setOffline(true);
    }
    await app.page.reload();
    await app.page.locator("#show-teacher").click();
    await app.ready();

    await app.clip("reject-short.wav");
    await app.text("#file-status", "3〜5分");
    await app.clip("reject-long.wav");
    await app.text("#file-status", "3〜5分");
    await app.page.locator("#recording").setInputFiles({
      name: "not-mock.wav", mimeType: "audio/wav", buffer: Buffer.from("not a WAV")
    });
    await app.text("#file-status", "正しい PCM WAV");

    await app.clip("mock-lesson-180.wav");
    await app.text("#file-status", "読み込み済み");
    await app.page.locator("#transcribe").click();
    const cancelStart = Date.now();
    await app.page.locator("#cancel").click();
    await app.text("#file-status", "中止しました");
    assert(await app.page.locator("#transcribe").isEnabled());
    const cancelMs = Date.now() - cancelStart;
    assert(cancelMs < 2000, "Cancellation must return controls within two seconds");
    const cdp = await context.newCDPSession(app.page);
    const slowdown = Number(process.env.LESSON_CPU_SLOWDOWN || 1);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: slowdown });
    const fixture = process.argv.includes("--independent") ? "mock-lesson-independent.wav" :
      process.argv.includes("--five-minutes") ? "mock-lesson-300.wav" : "mock-lesson-180.wav";
    const input = process.argv.includes("--input-mp3") ? "mock-input.mp3" :
      process.argv.includes("--input-stereo") ? "mock-input-stereo.wav" : fixture;
    if (input !== fixture) {
      await app.page.locator("#recording").setInputFiles({
        name: "unsupported.m4a", mimeType: "audio/mp4", buffer: Buffer.alloc(128)
      });
      await app.text("#file-status", "未対応");
      if (input.endsWith(".mp3")) {
        await app.page.locator("#recording").setInputFiles({
          name: "broken.mp3", mimeType: "audio/mpeg", buffer: Buffer.from("truncated")
        });
        await app.text("#file-status", "破損した MP3");
        await app.clip("reject-long.mp3");
        await app.text("#file-status", "3〜5分");
      }
    }
    const millis = await app.useRecording(input, process.argv.includes("--full") ? null : 42);
    if (usePublic) {
      await app.text("#review-title", "試用版");
      await app.text("#review", "候補の拾い漏れや誤認識");
    }
    const subtitles = await app.page.locator("#source-0 option").allTextContents();
    assert.match(subtitles.join(" "), fixture.includes("independent") ? /カード|長さ|形/ : /[十1][二2]|グループ|いくつ/);
    await app.text("#result-status", "候補 1");
    if (await app.page.locator("#next").isEnabled()) {
      await app.page.locator("#next").click();
      await app.text("#result-status", "候補 2");
      await app.page.locator("#previous").click();
    }
    const segments = await app.page.evaluate(() => state.segments);
    const reference = JSON.parse(await readFile(resolve(build, "fixture-timestamps.json"), "utf8"));
    const questionWords = [/いくつ|幾つ/, /説明できます/, /どうして|なぜ/];
    const questions = reference[fixture].map(item => ({
      ...item, token: Object.hasOwn(item, "pattern") ? item.pattern && new RegExp(item.pattern) : questionWords.find(word => word.test(item.text))
    })).filter(item => item.end <= (process.argv.includes("--full") ? 300 : 42) && item.token).slice(0, 10);
    const outcomes = questions.map(item => {
      const match = segments.filter(segment => item.token.test(segment.text)).sort((a, b) =>
        Math.abs(a.start - item.start) - Math.abs(b.start - item.start))[0];
      return { expected: item.start, near: match && Math.abs(match.start - item.start) <= 8 ? match.start : null,
        passed: !!match && Math.abs(match.start - item.start) <= 2 };
    });
    const withinTwoSeconds = outcomes.filter(item => item.passed).length;
    await app.page.locator("#manual").click();
    await app.page.locator("#phase").selectOption("展開");
    await app.page.locator("summary").click();
    await app.page.locator("#grade-1").fill("2年");
    await app.page.locator("#grade").selectOption("grade-1");
    await app.page.locator("#goal").fill("検証専用の目標");
    await app.page.locator("#criterion").fill("同じ数ずつのまとまりを図で示せる");
    await app.page.locator("#question-type").selectOption("方法");
    await app.page.locator("#uptake").selectOption("復唱");
    await app.page.locator("#response-point").fill("検証専用の要点");

    // Select and correct three moments manually, as a teacher can when a candidate is not reliable.
    for (const [i, start, end] of [[0, 1, 7], [1, 10, 16], [2, 19, 25]]) {
      await app.page.locator("#caption-" + i).fill("検証専用の字幕" + i);
      await app.page.locator("#start-" + i).fill(String(start));
      await app.page.locator("#end-" + i).fill(String(end));
      await app.page.locator("#role-" + i).selectOption(i === 1 ? "児童" : "先生");
      await app.page.locator(".turn").nth(i).getByRole("button", { name: "この区間の原音を再生" }).click();
      await app.text(".turn:nth-child(" + (i + 1) + ") p[role=status]", "再生しました");
      assert(Math.abs(await app.page.evaluate(() => recordedPlayer.currentTime) - (start - 1)) < 2);
    }

    await app.page.locator("#confirm").click();
    await app.page.locator("#note").fill("検証用の次時メモ");
    await app.page.locator("#decide").click();
    assert(await app.page.locator("#save").isDisabled());
    await app.page.locator("#anonymous").check();
    await app.page.locator("#anonymous").uncheck();
    assert(await app.page.locator("#save").isDisabled());
    await app.page.locator("#anonymous").check();
    const download = await Promise.all([app.page.waitForEvent("download"), app.page.locator("#save").click()]).then(([file]) => file);
    assert.equal(download.suggestedFilename(), "lesson-review-note.txt");
    assert.equal(await download.failure(), null);
    const saved = await readFile(await download.path(), "utf8");
    assert.equal(saved, "検証用の次時メモ\n");
    assert.deepEqual(await app.page.evaluate(() => window.qaBlockedConnections), []);
    const storage = await app.storage();
    assert(JSON.stringify(storage).includes("/assets/model/"));
    assert(!/mock-lesson|検証専用|十二個/.test(JSON.stringify(storage)));
    assert.deepEqual(storage.web, [[], []]);
    assert.deepEqual(storage.db, []);
    assert.equal(Object.values(storage).flat().some(item => item.method === "POST"), false);
    assert(await app.page.evaluate(async () => {
      const digest = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
        byte => byte.toString(16).padStart(2, "0")).join("");
      const names = await caches.keys();
      if (names.length !== 1) return false;
      const cache = await caches.open(names[0]);
      const requests = await cache.keys();
      if (requests.length !== RELEASE.files.length + 2) return false;
      for (const file of RELEASE.files) {
        const response = await cache.match(new URL(file.name, location.href));
        if (!response || await digest(await response.arrayBuffer()) !== file.sha256) return false;
      }
      return true;
    }), "Cache Storage must contain the exact static release bodies");

    await app.page.locator("#end").click();
    assert(await app.page.locator("#recorded-player").isHidden());
    assert.equal(await app.page.locator("#recording").inputValue(), "");
    assert.equal(await app.page.locator("#goal").inputValue(), "");
    assert.equal(await app.page.locator("#note").inputValue(), "");
    assert.equal(await app.page.locator("#anonymous").isChecked(), false);
    assert.equal(await app.page.locator("#turns").textContent(), "");
    await app.ready();
    await app.page.evaluate(async () => {
      const cache = await caches.open((await caches.keys())[0]);
      const files = (await cache.keys()).filter(item => /\/(tokenizer\.json|app\.js)$/.test(item.url));
      if (files.length !== 2) throw new Error("Expected two cached assets");
      for (const entry of files) await cache.delete(entry);
    });
    await app.page.reload();
    const missing = await app.page.locator("#package-status")
      .filter({ hasText: /文字起こし用の資材が不足|資材の一部が不足/ }).textContent({ timeout: 20000 });
    assert.equal(await app.page.locator("#recording").isEnabled(), missing.includes("録音と聞き直しは使えます"));
    assert.equal(app.page.workers().length, 0);
    const cutoffRequests = log.slice(onlineRequests);
    const contextExternal = app.open.slice(initialContextRequests).filter(([, url]) => /^https?:/.test(url) && !url.startsWith(base));
    const uncachedResponses = app.networkResponses.slice(initialNetworkResponses);
    assert(cutoffRequests.every(item => item.method === "GET" && item.url === "/portfolio/lesson-review/run/sw.js" &&
      (observeOnline || item.blocked)),
      "Unexpected server requests after cutoff: " + JSON.stringify(cutoffRequests));
    assert.equal(contextExternal.length, 0);
    if (usePublic && !observeOnline) assert.deepEqual(uncachedResponses, []);
    assert.deepEqual(app.errors, []);
    let recoveredAfterEviction = false;
    if (!observeOnline && !usePublic) {
      block = false;
      await context.setOffline(false);
      await app.page.locator("#show-teacher").click();
      await app.page.locator("#prepare").click();
      await app.text("#package-status", "準備済み");
      assert(await app.page.locator("#recording").isDisabled());
      recoveredAfterEviction = true;
    }
    console.log(JSON.stringify({ mode: observeOnline ? "hosted-open-transport-audit" : "hosted", chrome: chrome.version(), inferenceMs: millis, cancelMs, fixture, slowdown,
      subtitles, input, questionTiming: [withinTwoSeconds, questions.length], outcomes,
      setupRequests: onlineRequests, postSetupBrowserUpdateChecks: cutoffRequests.length, appNetworkRequestsAfterSetup: 0,
      setupExternal, contextExternal, netlogCaptured: Boolean(netlog), recoveredAfterEviction,
      transport: usePublic ? "public https" : useTls ? "https" : "local secure context", uncachedResponses,
      outsideOriginRequests: 0, cacheEntries: Object.values(storage).flat().filter(item => item?.url).length,
      persistentDatabases: storage.db.length, download: "verified browser download and exact note bytes" }));
    await context.close();
  }
} finally {
  await chrome.close();
  await new Promise(resolve => server.close(resolve));
}
