import assert from "node:assert/strict";
import { createHash, X509Certificate } from "node:crypto";
import { createServer } from "node:https";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.LESSON_PLAYWRIGHT || "playwright-core");
const root = fileURLToPath(new URL("../", import.meta.url));
const run = resolve(root, "run");
const build = resolve(root, ".build");
const assets = resolve(process.env.LESSON_ASSET_ROOT || resolve(run, "assets"));
const fixtures = resolve(process.env.LESSON_QA_FIXTURES || build);
const voice = resolve(fixtures, "mock-lesson-180.wav");
const realLimit = process.argv.includes("--real-limit");
const live = process.argv.includes("--live");
const navigationOnly = process.argv.includes("--playback-navigation");
const manifest = await readFile(resolve(run, "release.js"), "utf8");
const releaseId = JSON.parse(manifest.trim().replace(/^const RELEASE = |;$/g, "")).id;
const portfolio = "https://yggdrasilw-spec.github.io/sonohoka/app_links_portfolio.html";
const prefix = "/sonohoka/lesson-review/run/";
const cert = await readFile(resolve(build, "qa-tls-cert.pem"));
const pin = createHash("sha256").update(new X509Certificate(cert).publicKey.export({
  type: "spki", format: "der"
})).digest("base64");
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css" };
const http = [];
let cut = false;
const server = createServer({ key: await readFile(resolve(build, "qa-tls-key.pem")), cert }, async (req, res) => {
  http.push([req.method, req.url, cut]);
  if (cut) return req.socket.destroy();
  const name = req.url.slice(prefix.length) || "index.html";
  if (!req.url.startsWith(prefix) || !/^[\w./-]+$/.test(name) || name.includes("..")) {
    return res.writeHead(404).end();
  }
  try {
    const bytes = await readFile(name.startsWith("assets/") ? resolve(assets, name.slice(7)) : resolve(run, name));
    res.writeHead(200, { "Content-Type": types[extname(name)] ?? "application/octet-stream" }).end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const url = live ? new URL("lesson-review/run/", portfolio).href :
  "https://127.0.0.1:" + server.address().port + prefix;
let browser;
async function test() {
  browser = await chromium.launch({
    ...(process.env.LESSON_CHROMIUM ? { executablePath: process.env.LESSON_CHROMIUM } : { channel: "chrome" }),
    headless: true,
    args: ["--disable-background-networking",
      ...(live ? [] : ["--proxy-server=http://127.0.0.1:9", "--ignore-certificate-errors-spki-list=" + pin]),
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream", "--use-file-for-fake-audio-capture=" + voice]
  });
  const context = await browser.newContext({ viewport: { width: 320, height: 480 }, acceptDownloads: true });
  const requests = [];
  context.on("request", request => { if (/^https?:/.test(request.url())) requests.push(request.url()); });
  const page = await context.newPage();
  page.on("dialog", dialog => dialog.type() === "confirm" ? dialog.accept() : dialog.dismiss());
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => {
    const fakeMic = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    window.qa = { calls: 0, tracks: [], activeSources: 0, audioUrls: 0, mode: "normal", csp: [] };
    const makeUrl = URL.createObjectURL;
    URL.createObjectURL = data => {
      if (data.type?.startsWith("audio/")) qa.audioUrls++;
      return makeUrl.call(URL, data);
    };
    const sources = new Set();
    const start = AudioBufferSourceNode.prototype.start;
    const stop = AudioBufferSourceNode.prototype.stop;
    function remove(source) {
      sources.delete(source);
      qa.activeSources = sources.size;
    }
    AudioBufferSourceNode.prototype.start = function (...args) {
      const result = start.apply(this, args);
      sources.add(this);
      qa.activeSources = sources.size;
      this.addEventListener("ended", () => remove(this), { once: true });
      return result;
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      const result = stop.apply(this, args);
      remove(this);
      return result;
    };
    window.addEventListener("securitypolicyviolation", event => qa.csp.push(event.violatedDirective));
    navigator.mediaDevices.getUserMedia = async constraints => {
      const mode = qa.mode;
      qa.calls++;
      if (mode === "denied") throw new DOMException("", "NotAllowedError");
      if (mode === "missing") throw new DOMException("", "NotFoundError");
      if (mode === "delay") await new Promise(resolve => { qa.resume = resolve; });
      const stream = await fakeMic(constraints);
      qa.tracks.push(...stream.getTracks());
      return stream;
    };
  });
  const $ = id => page.locator("#" + id);
  async function text(id, fragment, timeout = 30000) {
    await page.waitForFunction(([id, fragment]) => document.getElementById(id).textContent.includes(fragment),
      [id, fragment], { timeout }).catch(async error => {
        throw new Error(id + ": expected " + fragment + "; got " + await $(id).textContent(), { cause: error });
      });
  }
  const ready = async () => {
    await text("package-status", "文字起こしを始めると日本語モデルを読み込みます");
    await page.waitForFunction(() => !document.getElementById("recording").disabled);
  };
  const noTracks = () => page.waitForFunction(() => qa.tracks.every(track => track.readyState === "ended"));
  async function record() {
    await $("show-teacher").click();
    await $("mic-consent").check();
    await $("show-recorder").click();
    await $("mic-start").click();
  }
  const active = () => text("mic-phase", "ろくおんちゅう");
  const setMode = mode => page.evaluate(mode => { qa.mode = mode; }, mode);

  if (live) {
    await page.goto(portfolio);
    await page.locator('a.btn.primary[href="lesson-review/run/"]').click();
    await page.waitForURL(url);
  } else {
    await page.goto(url);
  }
  await text("package-status", "準備済み");
  assert.equal(await page.evaluate(() => RELEASE.id), releaseId);
  assert(await $("mic-start").isDisabled());
  assert(await $("recording").isEnabled());
  assert.equal(await page.evaluate(() => qa.calls), 0);
  cut = true;
  await context.setOffline(true);
  await page.reload();
  await ready();
  const requestStart = requests.length;
  const storageSnapshot = () => page.evaluate(async () => {
    const names = await caches.keys();
    const entries = await Promise.all(names.map(async name => {
      const cache = await caches.open(name);
      return [name, (await cache.keys()).map(request => request.url).sort()];
    }));
    return { web: [Object.entries(localStorage), Object.entries(sessionStorage)], db: await indexedDB.databases(), entries };
  });
  const storage = await storageSnapshot();
  assert.deepEqual(storage.web, [[], []]);
  assert.deepEqual(storage.db, []);
  assert.equal(storage.entries.length, 1);
  assert.equal(await page.evaluate(() => qa.calls), 0);
  assert(await $("mic-start").isDisabled());
  await $("show-teacher").click();
  await $("mic-group").fill("7");
  await $("mic-consent").focus();
  await page.keyboard.press("Space");
  assert.equal(await page.evaluate(() => qa.calls), 0);
  await $("show-recorder").click();
  await page.keyboard.press("Tab");
  assert(await $("mic-start").evaluate(element => element === document.activeElement));
  await page.keyboard.press("Enter");
  await active();
  assert(await $("mic-start").evaluate(element => element === document.activeElement));
  for (const id of ["mic-phase", "mic-time", "mic-start", "mic-cancel"]) {
    const box = await $(id).boundingBox();
    assert(box.x >= 0 && box.y >= 0 && box.x + box.width <= 320 && box.y + box.height <= 480, id);
  }
  assert(await $("recording").isDisabled());
  await page.screenshot({ path: resolve(build, "recording-320px.png") });
  await text("mic-time", navigationOnly ? "00:02" : "00:25", 35000);
  await $("mic-start").click();
  await noTracks();
  await text("file-status", "原音を聞いて");
  assert.equal(await page.evaluate(() => qa.audioUrls), 0);
  await $("mic-redo").press("Enter");
  assert(await $("mic-redo-back").evaluate(element => element === document.activeElement));
  await page.keyboard.press("Enter");
  await $("mic-redo-dialog").waitFor({ state: "hidden" });
  assert.equal(await page.evaluate(() => qa.calls), 1);
  assert(await $("mic-handoff-hint").isVisible());
  await $("mic-start").click();
  await page.waitForFunction(() => qa.activeSources > 0);
  await $("mic-handoff").click();
  await page.waitForFunction(() => qa.activeSources === 0);
  const player = page.getByRole("region", { name: "この端末で録音した原音" });
  assert(await $("recorded-handoff-hint").isVisible());
  if (navigationOnly) {
    await $("recorded-play").click();
    await page.waitForFunction(() => qa.activeSources > 0);
    assert.deepEqual(requests.slice(requestStart), []);
    const playbackProbe = "qa-playback-navigation";
    await page.evaluate(key => {
      const stop = AudioBufferSourceNode.prototype.stop;
      const close = AudioContext.prototype.close;
      sessionStorage.setItem(key, "playing");
      AudioBufferSourceNode.prototype.stop = function (...args) {
        sessionStorage.setItem(key, "stopped");
        return stop.apply(this, args);
      };
      AudioContext.prototype.close = function (...args) {
        assertForNavigation(key);
        return close.apply(this, args);
      };
      function assertForNavigation(name) {
        if (sessionStorage.getItem(name) === "stopped") sessionStorage.setItem(name, "closed");
      }
    }, playbackProbe);
    await page.goto(url + "index.html");
    const playbackAfterNavigation = await page.evaluate(key => {
      const value = sessionStorage.getItem(key);
      sessionStorage.removeItem(key);
      return value;
    }, playbackProbe);
    assert.equal(playbackAfterNavigation, "closed");
    assert(await $("recorded-player").isHidden());
    console.log(JSON.stringify({ live, releaseId, playbackAfterNavigation }));
    return;
  }
  const slider = player.getByRole("slider", { name: "再生位置" });
  await slider.focus();
  await page.keyboard.press("End");
  assert(Number(await slider.inputValue()) >= 24);
  await page.keyboard.press("Home");
  assert.equal(await slider.inputValue(), "0");
  await page.keyboard.press("ArrowRight");
  assert(Number(await slider.inputValue()) > 0);
  const client = await context.newCDPSession(page);
  const tree = await client.send("Accessibility.getFullAXTree");
  assert(!tree.nodes.some(node => !node.ignored &&
    /メディアをダウンロード|download media|その他のメディア操作|more media controls/i.test(node.name?.value || "")));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  await $("recorded-play").focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => qa.activeSources > 0 && recordedPlayer.currentTime > 0.2);
  await $("recorded-stop").focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => qa.activeSources === 0);
  const pausedAt = await slider.inputValue();
  await page.waitForTimeout(250);
  assert.equal(await slider.inputValue(), pausedAt);
  await slider.fill("9");
  await $("recorded-back").click();
  await page.waitForFunction(() => qa.activeSources > 0 && recordedPlayer.currentTime >= 4);
  assert((await page.evaluate(() => recordedPlayer.currentTime)) < 7);
  await $("start-here").click();
  assert(Number(await $("start").inputValue()) >= 4);
  await $("start").fill("0");
  await $("transcribe").click();
  await $("cancel").click();
  await page.waitForFunction(() => qa.activeSources === 0);
  await page.screenshot({ path: resolve(build, live ? "recorded-live-320px.png" : "recorded-player-320px.png") });
  const inferenceStarted = Date.now();
  await $("transcribe").click();
  await $("review").waitFor({ timeout: 180000 });
  const inferenceMs = Date.now() - inferenceStarted;
  const subtitles = await page.evaluate(() => state.segments.map(segment => segment.text));
  assert.match(subtitles.join(" "), /いくつ|グループ|十二|12個|説明/);
  console.log(JSON.stringify({ phase: "recorded ASR", inferenceMs, subtitles }));

  await $("manual").click();
  await $("phase").selectOption("展開");
  await $("goal").fill("検証用の目標");
  await $("criterion").fill("まとまりを図で示せる");
  await $("question-type").selectOption("方法");
  await $("uptake").selectOption("復唱");
  await $("response-point").fill("検証用の要点");
  for (const [i, from, to] of [[0, 1, 7], [1, 10, 16], [2, 19, 24]]) {
    await $("caption-" + i).fill("検証用の字幕" + i);
    await $("start-" + i).fill(String(from));
    await $("end-" + i).fill(String(to));
    await $("role-" + i).selectOption(i === 1 ? "児童" : "先生");
    await page.locator(".turn").nth(i).getByRole("button", { name: "この区間の原音を再生" }).click();
    await page.locator(".turn").nth(i).locator("p[role=status]").filter({ hasText: "再生しました" }).waitFor();
    assert(Math.abs(await page.evaluate(() => recordedPlayer.currentTime) - (from - 1)) < 2);
  }
  await $("confirm").click();
  await $("note").fill("検証用の改善メモ");
  await $("decide").click();
  assert(await $("save").isDisabled());
  await $("anonymous").check();
  const [download] = await Promise.all([page.waitForEvent("download"), $("save").click()]);
  assert.equal(download.suggestedFilename(), "lesson-review-note.txt");
  assert.equal(await readFile(await download.path(), "utf8"), "検証用の改善メモ\n");
  assert.deepEqual(await storageSnapshot(), storage);
  assert.equal(await page.evaluate(() => qa.audioUrls), 0);
  await $("recorded-play").click();
  await page.waitForFunction(() => qa.activeSources > 0);
  await $("end").click();
  await ready();
  assert.equal(await $("mic-group").inputValue(), "");
  assert.equal(await $("note").inputValue(), "");
  assert.equal(await $("turns").textContent(), "");
  await page.waitForFunction(() => qa.activeSources === 0 && !recordedPlayer.loaded);
  assert(await $("recorded-player").isHidden());
  await page.evaluate(() => { qa.csp = []; });

  for (const [mode, expected] of [["denied", "許可されません"], ["missing", "見つかりません"]]) {
    await setMode(mode);
    await record();
    await text("mic-status", expected);
    await text("mic-status", "録音ファイル");
    assert(await $("recording").isEnabled());
    assert(await $("mic-cancel").isHidden());
  }
  for (const button of ["mic-cancel", "end"]) {
    await setMode("delay");
    await record();
    await text("mic-phase", "マイクを まっています");
    if (button === "end") await $("show-teacher").click();
    await $(button).click();
    await ready();
    const prior = await page.evaluate(() => qa.tracks.length);
    await page.evaluate(() => qa.resume());
    await page.waitForFunction(prior => qa.tracks.length === prior + 1, prior);
    await noTracks();
    assert(await $("mic-cancel").isHidden());
    assert(await $("clip").isHidden());
  }
  await setMode("normal");
  await record();
  await active();
  await $("mic-cancel").click();
  await text("mic-status", "中止しました");
  await noTracks();
  assert(await $("clip").isHidden());

  // Exercise a visibility transition even when headless Chrome foregrounds all tabs.
  await record();
  await active();
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
    delete document.visibilityState;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await noTracks();
  assert(await $("clip").isHidden());
  assert(await $("mic-start").isEnabled());

  if (!realLimit) await page.clock.install();
  await record();
  await active();
  await text("mic-time", "00:02");
  if (realLimit) await text("file-status", "5分の上限", 330000);
  else await page.clock.fastForward(300000);
  await noTracks();
  await text("file-status", "5分の上限");
  const cappedSeconds = Number(await $("finish").inputValue());
  assert(cappedSeconds > (realLimit ? 298 : 0) && cappedSeconds <= 300);
  console.log(JSON.stringify({ phase: "automatic stop", realLimit, cappedSeconds }));
  await $("show-teacher").click();
  await $("end").click();
  await ready();

  for (const name of ["mock-lesson-180.wav", "mock-input.mp3"]) {
    await $("recording").setInputFiles(resolve(fixtures, name));
    await text("file-status", "読み込み済み");
    const duration = Number(await $("finish").inputValue());
    assert(duration >= 180 && duration < 181, name);
    assert(await $("recorded-player").isVisible());
    await $("recorded-play").click();
    await page.waitForFunction(() => recordedPlayer.currentTime > 0.1);
    await $("recorded-stop").click();
    assert.equal(await page.evaluate(() => qa.audioUrls), 0);
  }
  await $("finish").fill("26");
  await $("transcribe").click();
  await $("review").waitFor({ timeout: 180000 });
  assert.match(await page.evaluate(() => state.segments.map(item => item.text).join(" ")), /いくつ|グループ|十二|12個|説明/);
  assert.deepEqual(await storageSnapshot(), storage);
  assert.deepEqual(requests.slice(requestStart), []);
  assert(http.filter(([, , offline]) => offline).every(([method, path]) => method === "GET" && path === prefix + "sw.js"));
  assert.deepEqual(await page.evaluate(() => qa.csp), []);
  const appRequests = requests.length - requestStart;
  await record();
  await active();
  const probe = "qa-microphone-navigation";
  await page.evaluate(key => {
    const live = qa.tracks.filter(track => track.readyState === "live");
    sessionStorage.setItem(key, String(live.length));
    for (const track of live) {
      const stop = track.stop.bind(track);
      track.stop = () => {
        stop();
        sessionStorage.setItem(key, String(live.filter(item => item.readyState === "live").length));
      };
    }
  }, probe);
  assert.equal(await page.evaluate(key => sessionStorage.getItem(key), probe), "1");
  await page.goto(url + "index.html");
  const liveAfterNavigation = await page.evaluate(key => {
    const value = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    return value;
  }, probe);
  assert.equal(liveAfterNavigation, "0");
  assert(await $("clip").isHidden());
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ chrome: browser.version(), live, releaseId, inferenceMs, viewport: "320x480",
    recordedPlayer: "keyboard, seek, range, no media URL, no native download menu",
    afterCutoffAppRequests: appRequests, fileFormats: ["WAV", "MP3"],
    denied: true, noDevice: true, latePermissionReleased: true, earlyCancel: true,
    hiddenAndNavigationReleased: true, fiveMinuteTimer: realLimit ? "elapsed 300 seconds" : "advanced virtual clock", storageAndExport: true }));
}
try {
  await test();
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
