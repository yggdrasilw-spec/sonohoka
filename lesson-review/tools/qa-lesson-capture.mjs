import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash, X509Certificate } from "node:crypto";
import { open, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:https";
import { createRequire } from "node:module";
import { performance } from "node:perf_hooks";
import { extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.LESSON_PLAYWRIGHT || "playwright-core");
const root = fileURLToPath(new URL("../", import.meta.url));
const build = resolve(root, ".build");
const fixture = resolve(process.env.LESSON_QA_VOICE || resolve(build, "lesson-45.wav"));
const realLimit = process.argv.includes("--real-limit");
const eta = process.argv.includes("--eta");
assert(!eta || !realLimit, "Timed UI checks use a short synthetic take");
const pacat = process.env.LESSON_PACAT;
const tracePath = process.env.LESSON_PACKET_TRACE;
const simulateGap = process.argv.includes("--simulate-gap");
assert(!simulateGap || !realLimit, "fault injection is only supported for short test audio");
if (pacat && !process.env.PULSE_SERVER) throw new Error("Set PULSE_SERVER to an isolated test audio server");
const cert = await readFile(resolve(build, "qa-tls-cert.pem"));
const pin = createHash("sha256").update(new X509Certificate(cert).publicKey.export({
  type: "spki", format: "der"
})).digest("base64");
const routes = { portfolio: "/sonohoka/app_links_portfolio.html", run: "/sonohoka/lesson-review/run/" };
const mime = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript" };
// The fixture generator writes mono, 16-bit PCM WAV with a 44-byte header.
async function readSpeech(marker, markerEnd) {
  const file = await open(fixture);
  try {
    const header = Buffer.alloc(44);
    await file.read(header, 0, header.length, 0);
    const rate = header.readUInt32LE(24);
    assert.equal(header.toString("ascii", 36, 40), "data");
    assert.equal(header.readUInt16LE(22), 1);
    assert.equal(header.readUInt16LE(34), 16);
    const from = Math.round(marker * rate);
    const samples = Buffer.alloc((Math.round(markerEnd * rate) - from) * 2);
    const { bytesRead } = await file.read(samples, 0, samples.length, 44 + from * 2);
    assert.equal(bytesRead, samples.length);
    return { rate, samples };
  } finally {
    await file.close();
  }
}

async function speechEnvelope(marker, markerEnd) {
  const { rate, samples } = await readSpeech(marker, markerEnd);
  const frame = Math.round(rate / 50);
  const count = Math.floor(samples.length / 2 / frame);
  return Array.from({ length: count }, (_, index) => {
    let power = 0;
    const start = index * frame;
    for (let i = start; i < start + frame; i++) power += (samples.readInt16LE(i * 2) / 32768) ** 2;
    return Math.sqrt(power / frame);
  });
}

let disconnected = false;
const serverHits = [];
const server = createServer({ key: await readFile(resolve(build, "qa-tls-key.pem")), cert }, async (req, res) => {
  if (disconnected) {
    serverHits.push([req.method, req.url]);
    return req.socket.destroy();
  }
  const relative = req.url.slice("/sonohoka/".length);
  if (!req.url.startsWith("/sonohoka/") || !/^[\w./-]+$/.test(relative) || relative.includes("..")) {
    return res.writeHead(404).end();
  }
  const path = relative.endsWith("/") ? relative + "index.html" : relative;
  try {
    const bytes = await readFile(resolve(root, "..", path));
    res.writeHead(200, { "Content-Type": mime[extname(path)] ?? "application/octet-stream" }).end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const origin = "https://127.0.0.1:" + server.address().port;
let browser;
const feeders = new Set();
const scheduled = [];
const feedErrors = [];
let carrier;
scenario: try {
  browser = await chromium.launch({
    ...(process.env.LESSON_CHROMIUM ? { executablePath: process.env.LESSON_CHROMIUM } : { channel: "chrome" }),
    ...(pacat ? { ignoreDefaultArgs: ["--mute-audio"] } : {}),
    args: ["--ignore-certificate-errors-spki-list=" + pin, "--disable-background-networking",
      "--proxy-server=http://127.0.0.1:9", "--use-fake-ui-for-media-stream",
      ...(pacat ? [] : ["--use-fake-device-for-media-stream", "--use-file-for-fake-audio-capture=" + fixture])]
  });
  const context = await browser.newContext({ viewport: { width: 320, height: 480 } });
  const page = await context.newPage();
  page.on("dialog", dialog => dialog.type() === "confirm" ? dialog.accept() : dialog.dismiss());
  const requests = [];
  const cacheResponses = new Set();
  const errors = [];
  context.on("request", request => {
    if (/^https?:/.test(request.url())) requests.push(request);
  });
  context.on("response", response => {
    if (response.fromServiceWorker()) cacheResponses.add(response.request());
  });
  page.on("pageerror", error => errors.push(error.message));
  let trackStopped = 0;
  await page.exposeBinding("testTrackStopped", () => { trackStopped++; });
  await page.addInitScript(() => {
    const microphone = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    window.probe = { tracks: [], calls: 0, csp: [], contexts: [], audioBuffers: [], played: [], audioBlobUrls: 0, signals: [] };
    const create = URL.createObjectURL.bind(URL);
    URL.createObjectURL = data => {
      if (data.type?.startsWith("audio/")) probe.audioBlobUrls++;
      return create(data);
    };
    const play = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const result = play.apply(this, args);
      const samples = this.buffer.getChannelData(0);
      const rms = Math.sqrt(samples.reduce((power, value) => power + value * value, 0) / samples.length);
      probe.played.push(rms);
      return result;
    };
    const createBuffer = AudioContext.prototype.createBuffer;
    AudioContext.prototype.createBuffer = function (...args) {
      probe.audioBuffers.push(args);
      return createBuffer.apply(this, args);
    };
    window.addEventListener("securitypolicyviolation", event => probe.csp.push(event.violatedDirective));
    navigator.mediaDevices.getUserMedia = async constraints => {
      probe.calls++;
      if (probe.delay) await new Promise(resolve => { probe.resume = resolve; });
      const stream = await microphone(constraints);
      for (const track of stream.getTracks()) {
        const stop = track.stop.bind(track);
        track.stop = () => {
          if (track.readyState === "live") void window.testTrackStopped().catch(() => {});
          stop();
        };
        for (const event of ["mute", "unmute", "ended"]) {
          track.addEventListener(event, () => probe.signals.push("track:" + event));
        }
        probe.tracks.push(track);
      }
      return stream;
    };
  });
  if (eta) await page.addInitScript(() => {
    const BrowserWorker = window.Worker;
    window.etaProbe = { starts: 0, pending: null };
    window.Worker = class {
      constructor(url, options) {
        if (options?.name !== "lesson-review") return new BrowserWorker(url, options);
        etaProbe.starts++;
      }
      postMessage(message, transfer = []) {
        if (transfer.length) structuredClone(message.pcm, { transfer });
        etaProbe.pending = {
          type: message.type,
          reply: data => {
            etaProbe.pending = null;
            this.onmessage({ data });
          }
        };
      }
      terminate() {
        etaProbe.pending = null;
      }
    };
  });
  const $ = id => page.locator("#" + id);
  const hasText = (id, text, timeout = 30000) => $(id).filter({ hasText: text }).waitFor({ state: "attached", timeout });
  const ready = () => hasText("package-status", "文字起こしを始めると日本語モデルを読み込みます");
  const tracksReleased = () => page.waitForFunction(() => probe.tracks.every(track => track.readyState === "ended"));
  const storage = () => page.evaluate(async () => {
    const names = await caches.keys();
    const entries = await Promise.all(names.map(async name => {
      const cache = await caches.open(name);
      return [name, (await cache.keys()).map(key => key.url).sort()];
    }));
    return { web: [Object.entries(localStorage), Object.entries(sessionStorage)], db: await indexedDB.databases(),
      entries, usage: (await navigator.storage.estimate()).usage };
  });
  const cdp = await context.newCDPSession(page);
  const browserCdp = await browser.newBrowserCDPSession();
  const memory = [];
  async function sampleMemory(phase) {
    const heap = await cdp.send("Runtime.getHeapUsage");
    const { processInfo } = await browserCdp.send("SystemInfo.getProcessInfo");
    const rendererPss = await Promise.all(processInfo.filter(proc => proc.type === "renderer").map(async proc => {
      try {
        return Number((await readFile("/proc/" + proc.id + "/smaps_rollup", "utf8")).match(/^Pss:\s+(\d+) kB/m)?.[1]);
      } catch (error) {
        if (error.code !== "ENOENT" && error.code !== "EACCES" && error.code !== "ESRCH") throw error;
        return null;
      }
    }));
    memory.push({ phase, heap, rendererPssKiB: rendererPss.filter(Number.isFinite) });
  }
  async function record() {
    await $("show-teacher").click();
    await $("mic-mode").selectOption("lesson");
    await $("mic-consent").check();
    await $("show-recorder").click();
    await hasText("mic-length", "45ふん");
    await $("mic-start").click();
  }
  const active = () => hasText("mic-phase", "ろくおんちゅう").catch(async error => {
    throw new Error("Capture did not start: " + await $("mic-status").textContent(), { cause: error });
  });
  const reviewTake = async () => {
    await $("mic-handoff").click();
    assert(await $("recorded-handoff-hint").isVisible());
  };

  await page.goto(origin + routes.portfolio);
  await page.locator('a.btn.primary[href="lesson-review/run/"]').click();
  await page.waitForURL(origin + routes.run);
  await hasText("package-status", "準備済み");
  assert(await $("mic-start").isDisabled());
  assert.equal(await page.evaluate(() => probe.calls), 0);
  assert.equal(page.workers().length, 0);
  disconnected = true;
  await context.setOffline(true);
  await page.reload();
  await ready();
  assert(await $("mic-start").isDisabled());
  if (tracePath || simulateGap) await page.evaluate(({ trace, fault }) => {
    const read = LessonPcm.prototype.read;
    probe.packetTrace = [];
    const capture = captureLesson;
    captureLesson = options => {
      probe.captureStarted = performance.now();
      return capture({ ...options, stopped: (...result) => {
        probe.captureFinished = performance.now();
        options.stopped(...result);
      } });
    };
    let injected = false;
    LessonPcm.prototype.read = function (data, discarded) {
      const now = performance.now();
      if (fault && !injected && this.samples >= 3900 && this.samples < 4300) {
        injected = true;
        probe.packetOmitted = true;
        return;
      }
      if (probe.packetOmitted) {
        probe.packetOmitted = false;
        discarded = 1;
      }
      const previousCount = this.gapCount;
      try {
        return read.call(this, data, discarded);
      } finally {
        if (trace) probe.packetTrace.push([now, data.timestamp, data.sampleRate, data.numberOfFrames,
          discarded ?? 0, this.samples, this.gapCount !== previousCount]);
      }
    };
  }, { trace: Boolean(tracePath), fault: simulateGap });
  const releaseId = await page.evaluate(() => RELEASE.id);
  const requestStart = requests.length;
  const before = await storage();
  assert.deepEqual(before.web, [[], []]);
  assert.deepEqual(before.db, []);
  assert.equal(await $("mic-mode").inputValue(), "short");
  if (eta) assert.equal(await page.evaluate(() => etaProbe.starts), 0);
  await sampleMemory("offline assets ready");
  const started = performance.now();
  const markers = JSON.parse(await readFile(fixture + ".json", "utf8"));
  const cues = pacat ? await Promise.all(markers.map(async ([marker, markerEnd]) =>
    ({ marker, ...await readSpeech(marker, markerEnd) }))) : [];
  if (realLimit) assert.equal(markers.length, 6, "generate the 45-minute fixture with its six cues");
  const inputSink = "--device=" + (process.env.LESSON_PULSE_INPUT || "test_input");
  if (pacat) {
    // Keep the virtual microphone producing frames in between the timed speech cues.
    const silence = await open("/dev/zero");
    try {
      carrier = spawn(pacat, ["--playback", "--raw", "--format=s16le", "--channels=1",
        "--rate=48000", "--latency-msec=50", inputSink], { stdio: [silence.fd, "ignore", "inherit"] });
      await new Promise((resolve, reject) => {
        carrier.once("spawn", resolve);
        carrier.once("error", reject);
      });
    } finally {
      await silence.close();
    }
  }
  await record();
  await active();
  const wallStart = Date.now();
  for (const cue of cues) {
    scheduled.push(setTimeout(() => {
      const feeder = spawn(pacat, ["--playback", "--raw", "--format=s16le", "--channels=1",
        "--rate=" + cue.rate, "--latency-msec=30",
        inputSink], { stdio: ["pipe", "ignore", "inherit"] });
      feeders.add(feeder);
      feeder.on("exit", code => {
        feeders.delete(feeder);
        if (code !== 0) feedErrors.push(code);
      });
      feeder.on("error", error => feedErrors.push(error.message));
      feeder.stdin.on("error", error => feedErrors.push(error.message));
      feeder.stdin.end(cue.samples);
      console.log(JSON.stringify({ phase: "input cue", marker: cue.marker, elapsed: (Date.now() - wallStart) / 1000 }));
    }, Math.max(0, cue.marker * 1000 - 180)));
  }
  console.log(JSON.stringify({ phase: "capture started", realLimit, releaseId, browser: browser.version(),
    input: pacat ? "PulseAudio virtual source" : "Chromium file microphone",
    date: new Date(wallStart).toISOString(), inputRate: await page.evaluate(() => probe.tracks.at(-1)?.getSettings().sampleRate) }));
  let memoryTimer;
  try {
    if (realLimit) {
      memoryTimer = setInterval(() => { void sampleMemory(Math.round((performance.now() - started)/1000) + "s"); }, 60000);
      const captureStatus = await page.waitForFunction(() => {
        if (document.getElementById("group-recorder").dataset.phase === "recording") return null;
        return ["file-status", "mic-status", "mic-message", "mic-time"].map(id => document.getElementById(id).textContent);
      }, undefined, { timeout: 2730000, polling: 1000 });
      const [fileStatus, ...details] = await captureStatus.jsonValue();
      const diagnostics = await page.evaluate(() => ({ signals: probe.signals }));
      if (!/45分の上限/.test(fileStatus)) console.log(JSON.stringify(diagnostics));
      if (tracePath) {
        const trace = await page.evaluate(() => ({
          packets: probe.packetTrace, started: probe.captureStarted, stopped: probe.captureFinished, gaps: state.wave?.gaps, gapCount: state.wave?.gapCount,
          gapSeconds: state.wave?.gapSeconds
        }));
        await writeFile(tracePath, JSON.stringify({ elapsed: (performance.now() - started) / 1000,
          fileStatus, details, ...trace }));
      }
      assert.match(fileStatus, /45分の上限/, JSON.stringify([fileStatus, ...details]));
    } else {
      await hasText("mic-time", "00:08");
      await $("mic-start").click();
      await hasText("file-status", "録音を停止しました");
    }
  } finally {
    clearInterval(memoryTimer);
  }
  const elapsed = (performance.now() - started) / 1000;
  await tracksReleased();
  await sampleMemory("capture finished");
  if (simulateGap) {
    assert.match(await $("mic-gap-notice").textContent(), /とぎれた/);
  }
  if (tracePath && !realLimit) await writeFile(tracePath, JSON.stringify(await page.evaluate(() => ({
    packets: probe.packetTrace, started: probe.captureStarted, stopped: probe.captureFinished,
    gaps: state.wave.gaps, gapCount: state.wave.gapCount, gapSeconds: state.wave.gapSeconds
  }))));
  const captured = await page.evaluate(() => ({ samples: state.wave.samples, duration: state.wave.duration,
    byteLength: state.wave.blocks.reduce((total, block) => total + block.buffer.byteLength, 0),
    tailBlock: state.wave.blocks.at(-1).length, audioGapSeconds: state.wave.gapSeconds }));
  console.log(JSON.stringify({ phase: "captured", elapsed, captured, memory }));
  const qualityFailures = [];
  if (realLimit) {
    assert(elapsed >= 2699, "capture must run in real time");
    assert(captured.duration <= 2700);
    if (captured.duration < 2698.5) qualityFailures.push("Retained duration shortened");
  } else {
    assert(captured.duration > 7 && captured.duration < 12);
  }
  assert(captured.byteLength <= 86400000);
  await $("mic-redo").click();
  assert(await $("mic-redo-back").evaluate(element => element === document.activeElement));
  await $("mic-redo-back").click();
  await $("mic-start").click();
  await page.waitForFunction(() => recordedPlayer.playing);
  await reviewTake();
  assert.equal(await page.evaluate(() => recordedPlayer.playing), false);
  assert.equal(page.workers().length, 0);
  if (simulateGap) {
    assert(await $("recording-gaps").isVisible());
    await $("recording-gaps-summary").click();
    assert.match(await $("recording-gaps-list").textContent(), /入力フレームを破棄/);
  }
  for (const width of [320, 390, 1366]) {
    await page.setViewportSize({ width, height: 480 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    for (const id of ["recorded-play", "half-minute-here", "first-five", "five-here", "select-range", "transcribe"]) {
      const bounds = await $(id).boundingBox();
      assert(bounds.x >= 0 && bounds.x + bounds.width <= width, id + " at " + width);
    }
  }
  await $("recorded-position").fill("1");
  await $("half-minute-here").click();
  assert.equal(Number(await $("start").inputValue()), 1);
  assert.equal(Number(await $("finish").inputValue()), Math.min(captured.duration, 31));
  await $("first-five").click();
  assert.equal(await $("start").inputValue(), "0");
  assert.equal(Number(await $("finish").inputValue()), Math.min(captured.duration, 300));
  await $("select-range").click();
  assert.equal(await $("start").evaluate(element => element === document.activeElement), true);
  if (eta) {
    const starts = () => page.evaluate(() => etaProbe.starts);
    const pending = type => page.waitForFunction(type => etaProbe.pending?.type === type, type);
    const reply = data => page.evaluate(data => etaProbe.pending.reply(data), data);
    const preparation = async () => {
      await $("transcribe").click();
      await hasText("progress", "日本語モデルを準備中");
      await hasText("elapsed-time", "経過 ");
      await pending("load");
      assert.equal(await $("remaining-time").textContent(), "");
    };
    assert.equal(await starts(), 0, "Recording and replay did not instantiate Whisper");
    await $("recorded-play").click();
    await page.waitForFunction(() => recordedPlayer.playing);
    await $("recorded-stop").click();
    assert.equal(await starts(), 0);
    await $("recording").setInputFiles(fixture);
    await hasText("file-status", "読み込み済み");
    await $("start").fill("40");
    await $("finish").fill("55");
    await hasText("selection-time", "選択区間 15.0秒");
    await hasText("selection-time", "処理対象の音がありません");
    await $("transcribe").click();
    await hasText("file-status", "処理対象の音がありません");
    assert.equal(await starts(), 0);
    await $("start").fill("0");
    await $("finish").fill("30");
    await hasText("selection-time", "実績がまだありません");
    await preparation();
    await reply({ type: "unavailable" });
    await hasText("file-status", "日本語モデルを準備できませんでした");
    assert.equal(await $("remaining-time").textContent(), "");
    await $("recorded-play").click();
    await page.waitForFunction(() => recordedPlayer.playing);
    await $("recorded-stop").click();
    assert.equal(await starts(), 1, "Replay remained available after failed preparation");

    await preparation();
    await reply({ type: "ready" });
    await pending("window");
    await hasText("progress", "0 /");
    assert.equal(await $("remaining-time").textContent(), "");
    await reply({ type: "result", chunks: [{ text: "模擬音声です", timestamp: [0, 1] }] });
    await pending("window");
    await hasText("progress", "1 /");
    await hasText("remaining-time", "完了した区間の実績から");
    await page.waitForFunction(() => !document.getElementById("remaining-time").textContent);
    await hasText("progress", "1 /");
    await $("cancel").click();
    assert.equal(await $("remaining-time").textContent(), "");
    assert.equal(await $("elapsed-time").textContent(), "");
    await hasText("selection-time", "実績がまだありません");

    await preparation();
    await reply({ type: "ready" });
    for (;;) {
      await page.waitForFunction(() => etaProbe.pending || document.getElementById("processing").hidden);
      if (await $("processing").isHidden()) break;
      await reply({ type: "result", chunks: [{ text: "模擬音声です", timestamp: [0, 1] }] });
    }
    await hasText("file-status", "文字起こし完了");
    assert.equal(await $("remaining-time").textContent(), "");
    await hasText("selection-time", "所要時間の目安");
    await $("finish").fill("20");
    await hasText("selection-time", "選択区間 20.0秒");
    await hasText("selection-time", "モデル準備を含む");
    await $("finish").fill("");
    assert.equal(await $("selection-time").textContent(), "");

    await $("finish").fill("20");
    await preparation();
    await reply({ type: "ready" });
    await pending("window");
    await reply({ type: "failed" });
    await hasText("file-status", "文字起こしが止まりました");
    assert.equal(await $("progress").textContent(), "");
    assert.equal(await $("remaining-time").textContent(), "");
    await $("end").click();
    await ready();
    assert.equal(await $("selection-time").textContent(), "");

    assert.deepEqual(await storage(), before);
    assert.deepEqual(requests.slice(requestStart).map(request => request.url()), []);
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ phase: "ETA checks passed", releaseId, syntheticWorker: true,
      offlineRequests: 0, storageUnchanged: true, recognizerWorkers: await starts() }));
    break scenario;
  }
  const scenes = realLimit ? [[0, /(?:赤い|カード).{0,24}(?:分け|わけ)/], [3, /鉛筆|四本ずつ|4本ずつ/],
    [4, /折り紙|折紙|オリガミ|星|ほし/], [5, /ひまわり|ヒマワリ|向日葵/]] :
    [[0, /(?:赤い|カード).{0,24}(?:分け|わけ)/]];
  if (realLimit) {
    await $("finish").fill("301");
    await $("transcribe").click();
    await hasText("file-status", "5分以内");
  }
  for (const [index, expected] of scenes) {
    const [marker, markerEnd] = markers[index];
    try {
      const from = Math.floor(marker - 1.0);
      const to = Math.min(captured.duration, Math.ceil(markerEnd + 1.0));
      await $("recorded-position").fill(String(from));
      await $("five-here").click();
      assert.equal(Number(await $("start").inputValue()), from);
      assert.equal(Number(await $("finish").inputValue()), Math.min(captured.duration, from + 300));
      const playedBefore = await page.evaluate(() => probe.played.length);
      await $("recorded-play").click();
      await page.waitForFunction(([from, playedBefore]) => recordedPlayer.currentTime > from + 0.2 &&
        probe.played.slice(playedBefore).some(rms => rms > 0.004), [from, playedBefore]);
      const signal = await page.evaluate(([marker, markerEnd]) => {
        const start = Math.round(marker * SAMPLE_RATE);
        const finish = Math.min(state.wave.samples, Math.round(markerEnd * SAMPLE_RATE));
        const pcm = extractPcm(state.wave, start, finish);
        const rms = Math.sqrt(pcm.reduce((power, sample) => power + sample * sample, 0) / pcm.length);
        return { rms, extent: pcm.length / SAMPLE_RATE };
      }, [marker, markerEnd]);
      assert(signal.rms > 0.004 && signal.extent > 0.9);
      const envelope = await speechEnvelope(marker, markerEnd);
      const alignment = await page.evaluate(({ marker, envelope }) => {
        const frame = SAMPLE_RATE / 50;
        const base = Math.round(marker * SAMPLE_RATE);
        const inputPower = envelope.reduce((sum, rms) => sum + rms * rms, 0);
        const remapped = [];
        for (let i = -75; i < envelope.length + 75; i++) {
          const from = base + i * frame;
          let power = 0;
          for (let s = Math.max(from, 0); s < Math.min(from + frame, state.wave.samples); s++) {
            const sample = pcm16At(state.wave, s) / 32768;
            power += sample * sample;
          }
          remapped.push(Math.sqrt(power / frame));
        }
        let best = { similarity: 0, shiftSeconds: 0, tailSimilarity: 0 };
        for (let offset = 0; offset <= 150; offset++) {
          const target = remapped.slice(offset, offset + envelope.length);
          const power = target.reduce((sum, rms) => sum + rms * rms, 0);
          if (!power) continue;
          const similarity = target.reduce((sum, rms, i) => sum + rms * envelope[i], 0) / Math.sqrt(power * inputPower);
          if (similarity > best.similarity) {
            const sourceTail = envelope.slice(-25);
            const targetTail = target.slice(-25);
            const tailPower = sourceTail.reduce((sum, rms) => sum + rms * rms, 0)
              * targetTail.reduce((sum, rms) => sum + rms * rms, 0);
            const tailSimilarity = targetTail.reduce((sum, rms, i) => sum + rms * sourceTail[i], 0) / Math.sqrt(tailPower);
            best = { similarity, shiftSeconds: (offset - 75) / 50, tailSimilarity };
          }
        }
        return { ...best, endMarginSeconds: state.wave.duration - marker - envelope.length / 50 - best.shiftSeconds };
      }, { marker, envelope });
      console.log(JSON.stringify({ phase: "original alignment", marker, signal, alignment }));
      assert(alignment.similarity > 0.85 && alignment.tailSimilarity > 0.7);
      assert(alignment.endMarginSeconds >= 0);

      await $("recorded-stop").click();
      await $("finish").fill(String(to));
      await $("transcribe").click();
      await $("review").waitFor({ timeout: 180000 });
      await hasText("selection-time", "所要時間の目安");
      const segments = await page.evaluate(() => state.segments.map(({ text, start, end }) => ({ text, start, end })));
      console.log(JSON.stringify({ phase: "seek/ASR", marker, markerEnd, from, to, signal, segments }));
      assert.match(segments.map(s => s.text).join(""), expected);
      assert(segments.every(segment => segment.start >= from && segment.end <= to + 0.0001));
      await sampleMemory("seek/ASR " + marker);
    } catch (error) {
      const diagnostic = { marker, error: error.message };
      console.log(JSON.stringify({ phase: "scene check failed", ...diagnostic }));
      qualityFailures.push(diagnostic);
      if (await $("processing").isVisible()) await $("cancel").click();
    }
  }
  const final = await storage();
  assert.deepEqual(final, before);
  const playback = await page.evaluate(() => ({ peakFrames: Math.max(...probe.audioBuffers.map(([, frames]) => frames)),
    csp: probe.csp, audioBlobUrls: probe.audioBlobUrls }));
  assert(playback.peakFrames <= 32000);
  assert.deepEqual(playback.csp, []);
  assert.equal(playback.audioBlobUrls, 0);
  await $("end").click();
  await ready();
  assert(await $("recorded-player").isHidden());
  assert.equal(await $("mic-mode").inputValue(), "short");
  assert.equal(await $("mic-consent").isChecked(), false);

  const lifecycle = !realLimit && !pacat;
  if (lifecycle) {
    // The file microphone supplies continuous input during the lifecycle checks.
    for (const kind of ["switch", "hidden", "device", "mute", "suspend"]) {
      await record();
      await active();
      await hasText("mic-time", "00:01");
      if (kind === "switch") await $("show-teacher").click();
      else await page.evaluate(async kind => {
        const track = probe.tracks.at(-1);
        if (kind === "hidden") {
          Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
          document.dispatchEvent(new Event("visibilitychange"));
          delete document.visibilityState;
          document.dispatchEvent(new Event("visibilitychange"));
        } else if (kind === "suspend") document.dispatchEvent(new Event("freeze"));
        else track.dispatchEvent(new Event(kind === "device" ? "ended" : "mute"));
      }, kind);
      await tracksReleased();
      await hasText("file-status", "途中で停止");
      const partial = await page.evaluate(() => state.wave.duration);
      assert(partial > 0.75 && partial < 2.5, kind);
      await $("show-teacher").click();
      await $("end").click();
      await ready();
      console.log(JSON.stringify({ phase: "interrupted", kind, partial }));
    }
    await page.evaluate(() => { probe.delay = true; });
    await record();
    await page.waitForFunction(() => Boolean(probe.resume));
    await $("mic-cancel").click();
    const prior = await page.evaluate(() => probe.tracks.length);
    await page.evaluate(() => { probe.delay = false; probe.resume(); });
    await page.waitForFunction(prior => probe.tracks.length === prior + 1, prior);
    await tracksReleased();
    assert(await $("clip").evaluate(element => element.hidden));
    await record();
    await active();
    await hasText("mic-time", "00:01");
    await page.evaluate(() => {
      document.getElementById("mic-start").click();
      document.getElementById("mic-cancel").click();
    });
    await tracksReleased();
    assert(await $("clip").evaluate(element => element.hidden));
  }
  assert.deepEqual(requests.slice(requestStart).map(request => request.url()), []);
  if (lifecycle) {
    await record();
    await active();
    assert.deepEqual(requests.slice(requestStart).map(request => request.url()), []);
    const stopsBeforeNavigation = trackStopped;
    await page.goto(origin + routes.run + "index.html");
    await ready();
    assert.equal(trackStopped, stopsBeforeNavigation + 1);
    assert(await $("clip").evaluate(element => element.hidden));
    const requestBeforeReturn = requests.length;
    await record();
    await active();
    await hasText("mic-time", "00:01");
    await context.setOffline(false);
    assert.equal(await $("mic-consent").isChecked(), true);
    assert.equal(await page.evaluate(() => probe.tracks.at(-1).readyState), "live");
    await $("mic-start").click();
    await tracksReleased();
    assert.equal(await page.evaluate(() => Boolean(state.wave)), true);
    assert.deepEqual(requests.slice(requestBeforeReturn).map(request => request.url()), []);
    for (const request of requests.slice(requestStart, requestBeforeReturn)) {
      assert(request.url().startsWith(origin + routes.run) && request.method() === "GET" && cacheResponses.has(request));
    }
  }
  assert(serverHits.every(([method, path]) => method === "GET" && path === routes.run + "sw.js"));
  assert.deepEqual(errors, []);
  assert.deepEqual(feedErrors, []);
  assert.deepEqual(qualityFailures, []);
  console.log(JSON.stringify({ phase: "complete", realLimit, releaseId, elapsed, captured, memory, playback,
    offlineRequests: requests.slice(requestStart).filter(request => !cacheResponses.has(request)).length, staticUpdateAttempts: serverHits, storageBefore: before.usage, storageAfter: final.usage }));
} finally {
  for (const timer of scheduled) clearTimeout(timer);
  for (const feeder of feeders) feeder.kill();
  carrier?.kill();
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
