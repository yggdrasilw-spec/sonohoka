"use strict";

const $ = id => document.getElementById(id);
const embedded = location.protocol === "file:" && document.documentElement.hasAttribute("data-embedded");
const releaseRoot = new URL("./", location.href);
const key = name => new URL(name, releaseRoot).href;
const cacheName = "lesson-review:" + releaseRoot.pathname + ":" + RELEASE.version + ":" + RELEASE.id;
const packageBytes = RELEASE.files.reduce((sum, file) => sum + file.bytes, 0);
const packageSize = (packageBytes / 1048576).toFixed(1) + " MiB";
const state = {
  assets: [], worker: null, source: null, wave: null, busy: false,
  reading: false, checking: false, packageReady: false, hadCompleteMarker: false, active: 0, take: 0, segments: [], clip: null,
  pending: null, originalSegments: [], transcriptRevision: 0
};

for (const element of document.querySelectorAll("input, select, textarea")) {
  element.autocomplete = "off";
  element.spellcheck = false;
}

function status(id, message) { $(id).textContent = message; }
function display(id, show) { $(id).hidden = !show; }
function seconds(value) { return Math.round(value * 1000) / 1000; }
function clock(value) {
  const total = Math.floor(value);
  return String(Math.floor(total / 60)).padStart(2, "0") + ":" + String(total % 60).padStart(2, "0");
}

function activeWorker() { return navigator.serviceWorker?.controller; }

function managerHelp() {
  return "学校の管理担当に、この公開URLと必要容量（資材 " + packageSize + "）を確認してください。";
}

function controls() {
  const working = state.busy || state.reading;
  const capturing = groupRecorder.busy;
  groupRecorder.update(!working);
  $("recording").disabled = working || capturing;
  $("prepare").disabled = embedded || !navigator.onLine || state.checking || working || capturing ||
    state.packageReady || !activeWorker();
  $("purge").hidden = embedded || !state.packageReady;
  $("purge").disabled = state.checking || working || capturing;
  $("review").inert = state.busy;
  $("note-panel").inert = state.busy;
  for (const id of ["start", "finish", "start-here", "finish-here", "first-five", "five-here", "half-minute-here", "brief-scene", "select-range", "transcribe",
    "reduce-noise", "normalize-level"]) $(id).disabled = working || capturing;
  $("first-five").disabled ||= briefScene();
  $("five-here").disabled ||= briefScene();
  $("cue-review").inert = working || capturing;
  cueBoard.updateLive();
}

async function staticAssets() {
  if (embedded) {
    const runtime = RELEASE.files.filter(file => file.runtime);
    if (state.source.size === runtime.length) return state.source;
    for (const file of runtime) {
      const entry = document.getElementById("binary-" + file.name);
      if (!entry) return null;
      const decoded = Uint8Array.fromBase64 ? Uint8Array.fromBase64(entry.textContent) : Uint8Array.from(atob(entry.textContent), ch => ch.charCodeAt(0));
      const digest = await crypto.subtle.digest("SHA-256", decoded);
      const hash = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, "0")).join("");
      if (decoded.length !== file.bytes || hash !== file.sha256) return null;
      state.source.set(file.name, new Blob([decoded], { type: file.type }));
    }
    return state.source;
  }
  state.hadCompleteMarker = false;
  if (!activeWorker() || !await caches.has(cacheName)) return null;
  const cache = await caches.open(cacheName);
  const marker = await cache.match(key("__ready__"));
  state.hadCompleteMarker = Boolean(marker && await marker.text() === RELEASE.id);
  if (!state.hadCompleteMarker || !await cache.match(key("release.js"))) return null;
  for (const file of RELEASE.files) {
    const response = await cache.match(key(file.name));
    if (!response || Number(response.headers.get("Content-Length")) !== file.bytes) return null;
  }
  return cache;
}

async function assetBlob(name) {
  if (embedded) return state.source.get(name);
  const response = await state.source.match(key(name));
  if (!response) throw new Error("Missing asset");
  return response.blob();
}

function forgetWorker() {
  state.pending?.(new Error("Worker stopped"));
  state.pending = null;
  state.worker?.terminate();
  state.worker = null;
  for (const url of state.assets) URL.revokeObjectURL(url);
  state.assets = [];
}

function workerReply(worker, message, transfer = []) {
  return new Promise((resolve, reject) => {
    const fail = error => {
      if (state.pending === fail) state.pending = null;
      reject(error);
    };
    state.pending = fail;
    worker.onmessage = event => {
      if (state.pending === fail) state.pending = null;
      resolve(event.data);
    };
    worker.onerror = event => { event.preventDefault(); fail(new Error("Worker")); };
    worker.onmessageerror = () => fail(new Error("Worker reply"));
    worker.postMessage(message, transfer);
  });
}

async function createRecognizer(ticket) {
  if (embedded && !await staticAssets()) throw new Error("Missing bundled assets");
  if (!state.source || ticket !== state.active) throw new Error("Offline assets unavailable");
  const makeUrl = async name => {
    const blob = await assetBlob(name);
    if (!blob || ticket !== state.active) throw new Error("Cancelled");
    const url = URL.createObjectURL(blob);
    state.assets.push(url);
    return url;
  };
  const assets = Object.create(null);
  for (const file of RELEASE.files.filter(file => file.runtime && file.name !== "worker.js")) {
    assets[file.name] = await assetBlob(file.name);
    if (!assets[file.name] || ticket !== state.active) throw new Error("Cancelled or missing assets");
  }
  const worker = new Worker(await makeUrl("worker.js"), { name: "lesson-review" });
  if (ticket !== state.active) { worker.terminate(); throw new Error("Cancelled"); }
  state.worker = worker;
  const reply = await workerReply(worker, { type: "load", assets });
  if (reply.type !== "ready") throw new Error("Offline model");
  return worker;
}

async function checkPackage(prepareOnFirstOpen = false) {
  if (state.checking) return;
  state.checking = true;
  controls();
  let startPreparation = false;
  try {
    if (embedded && !(state.source instanceof Map)) state.source = new Map();
    const source = embedded ? RELEASE.files.filter(file => file.runtime)
      .every(file => $("binary-" + file.name)) : await staticAssets();
    state.packageReady = Boolean(source);
    if (!embedded) state.source = source;
    if (source) {
      status("package-status", "準備済み。文字起こしを始めると日本語モデルを読み込みます。");
    } else {
      status("package-status", embedded ? "同梱資材を確認できません。配布ファイルを取り直してください。" :
        "文字起こし用の資材が不足しています。録音と聞き直しは使えます。");
      startPreparation = prepareOnFirstOpen && !embedded && !state.hadCompleteMarker && navigator.onLine;
    }
  } catch {
    state.packageReady = false;
    status("package-status", "文字起こし用の資材を確認できませんでした。" + (embedded ? "" : managerHelp()));
  } finally {
    state.checking = false;
    selectionChanged();
    controls();
    if (startPreparation) preparePackage();
  }
}

function sendToServiceWorker(command, handler) {
  const worker = activeWorker();
  if (!worker) return;
  const channel = new MessageChannel();
  channel.port1.onmessage = event => {
    if (event.data.type !== "progress") channel.port1.close();
    handler(event.data);
  };
  worker.postMessage(command, [channel.port2]);
}

function preparePackage() {
  if ($("prepare").disabled) return;
  state.checking = true;
  controls();
  status("package-status", "オフライン資材（" + packageSize + "）を準備しています。");
  sendToServiceWorker("prepare", message => {
    if (message.type === "progress") {
      const percent = Math.floor(message.bytes / packageBytes * 100);
      status("package-status", "準備中 " + percent + "% ／ " + message.completed + " / " + message.total + " ファイル");
      return;
    }
    state.checking = false;
    controls();
    if (message.type === "ready") void checkPackage();
    else {
      $("prepare").textContent = "準備をやり直す";
      const reason = message.type === "busy" ? "別の画面で準備が進行中です。完了後にこの画面を開き直してください。" :
        message.reason === "capacity" ? "保存容量が足りません。" :
        message.reason === "policy" ? "ブラウザーの設定により資材を保存できません。" :
        "準備が中断しました。接続を確認して準備をやり直してください。";
      status("package-status", reason + managerHelp());
    }
  });
}

$("prepare").addEventListener("click", preparePackage);

$("purge").addEventListener("click", () => {
  if (!window.confirm("準備したアプリとモデルを削除しますか？")) return;
  state.checking = true;
  state.packageReady = false;
  selectionChanged();
  controls();
  sendToServiceWorker("purge", () => {
    state.checking = false;
    void checkPackage();
  });
});

async function boot() {
  if (!embedded) switchView(location.hash === "#teacher", false);
  if (globalThis.AudioDecoder && await AudioDecoder.isConfigSupported({
    codec: "mp3", sampleRate: 44100, numberOfChannels: 2
  }).then(result => result.supported).catch(() => false)) {
    $("recording").accept += ",.mp3,audio/mpeg";
    $("mp3-format").hidden = false;
  }
  status("package-info", "配布元 " + (embedded ? "同梱ファイル" : releaseRoot.href) +
    " ／ 版 " + RELEASE.version + " ／ 資材 " + packageSize);
  if (embedded) {
    status("setup-instruction", "アプリと日本語モデルはこのファイルに同梱されています。接続の有無にかかわらず、この端末で処理します。");
    switchView(true, false);
    $("show-recorder").hidden = true;
    $("teacher-guide").hidden = true;
    $("prepare").hidden = true;
    await checkPackage();
    return;
  }
  try {
    if (!navigator.serviceWorker) throw new Error("Browser");
    if (!activeWorker()) {
      await navigator.serviceWorker.register("sw.js", { scope: "./", updateViaCache: "all" });
      if (!activeWorker()) {
        await new Promise((resolve, reject) => {
          const controller = new AbortController();
          const timeout = setTimeout(() => {
            controller.abort();
            reject(new Error("Service Worker not available"));
          }, 15000);
          navigator.serviceWorker.addEventListener("controllerchange", () => {
            clearTimeout(timeout);
            resolve();
          }, { once: true, signal: controller.signal });
          if (activeWorker()) {
            clearTimeout(timeout);
            controller.abort();
            resolve();
          }
        });
      }
    }
    await checkPackage(true);
  } catch {
    status("package-status", "このブラウザーで文字起こし用の資材を準備できません。" + managerHelp());
    controls();
  }
}

function discardRecording() {
  state.take += 1;
  recordedPlayer.clear();
  state.wave = null;
  state.clip = null;
  state.originalSegments = [];
  state.segments = [];
  cueBoard.clearTake();
  $("recording").value = "";
  $("start").value = "";
  $("finish").value = "";
  $("brief-scene").checked = false;
  $("reduce-noise").checked = false;
  $("normalize-level").checked = false;
  status("half-minute-here", "ここから30秒");
  clearTimeout(selectionTimer);
  status("selection-time", "");
  clearProgress();
  display("clip", false);
  display("context", false);
  display("review", false);
  resetReview();
}

function resetSession() {
  status("session-status", "");
  groupRecorder.reset();
  state.active += 1;
  clearProgress();
  state.busy = false;
  state.reading = false;
  timingHistory = undefined;
  forgetWorker();
  discardRecording();
  cueBoard.reset();
  resetContext();
  status("file-status", "");
  controls();
}

$("end").addEventListener("click", () => {
  if (!window.confirm("このタブの録音・字幕・改善メモ・カンペ・録音マーカー・入力・録音許可をすべて消しますか？")) return;
  resetSession();
  status("session-status", "セッションを消去しました。");
  $("teacher-title").focus();
});

window.addEventListener("online", controls);
window.addEventListener("offline", controls);
window.addEventListener("pagehide", resetSession);
window.addEventListener("pageshow", event => { if (event.persisted) void checkPackage(); });

function confirmReplacement() {
  return !state.wave || window.confirm(
    "新しい録音に入れ替えると、今の録音・字幕・改善メモ・録音マーカーが消えます。カンペと授業の状況入力は残ります。続けますか？"
  );
}

$("recording").addEventListener("change", async () => {
  const selected = $("recording").files[0];
  $("recording").value = "";
  if (!selected || groupRecorder.busy || state.busy || state.reading || !confirmReplacement()) return;
  const take = ++state.take;
  const current = () => take === state.take;
  state.reading = true;
  controls();
  status("file-status", "形式と長さを確認しています。");
  try {
    const mp3 = /\.mp3$/i.test(selected.name) && !$("mp3-format").hidden;
    if (!mp3 && !/\.wav$/i.test(selected.name)) {
      throw new Error("この形式は未対応です。画面に記載された形式の録音を選んでください。");
    }
    if (selected.size > (mp3 ? MP3_LIMIT : WAV_LIMIT)) {
      throw new Error(mp3 ? "MP3 は最大12 MiBです。" : "WAV は最大56 MiBです。");
    }
    const bytes = await selected.arrayBuffer();
    if (!current()) return;
    const wave = mp3 ? await parseMp3(bytes, current) : parseWave(bytes);
    if (!current()) return;
    state.reading = false;
    groupRecorder.clearTake();
    discardRecording();
    useWave(wave, "読み込み済み " + clock(wave.duration));
  } catch (error) {
    if (current()) status("file-status", error instanceof DOMException ? "ファイルを読み込めませんでした。" : error.message);
  } finally {
    if (current()) {
      state.reading = false;
      controls();
    }
  }
});
for (const id of ["start", "finish"]) {
  $(id).addEventListener("input", selectionChanged);
  $(id + "-here").addEventListener("click", () => {
    $(id).value = Math.round(recordedPlayer.currentTime * SAMPLE_RATE) / SAMPLE_RATE;
    selectionChanged();
  });
}

const QUICK_SCENE_SAMPLES = 30 * SAMPLE_RATE;
const BRIEF_SCENE_SAMPLES = 8 * SAMPLE_RATE;

function briefScene() {
  return Boolean(state.wave?.blocks && $("brief-scene").checked);
}

function sceneFrom(position, samples = SCENE_SAMPLES) {
  const start = Math.min(state.wave.samples - 1, Math.round(position * SAMPLE_RATE));
  $("start").value = start / SAMPLE_RATE;
  $("finish").value = Math.min(state.wave.samples, start + samples) / SAMPLE_RATE;
  selectionChanged();
}

function sceneHere(samples) {
  if (recordedPlayer.currentTime >= state.wave.duration) {
    status("file-status", "再生位置を録音の終わりより手前に移してください。");
    $("recorded-position").focus();
    return;
  }
  sceneFrom(recordedPlayer.currentTime, samples);
}

$("first-five").addEventListener("click", () => sceneFrom(0));
$("five-here").addEventListener("click", () => sceneHere(SCENE_SAMPLES));
$("half-minute-here").addEventListener("click", () => sceneHere(briefScene() ? BRIEF_SCENE_SAMPLES : QUICK_SCENE_SAMPLES));
$("brief-scene").addEventListener("change", () => {
  if (!state.wave?.blocks) return;
  status("half-minute-here", briefScene() ? "ここから8秒" : "ここから30秒");
  if (briefScene()) sceneFrom(Math.max(0, Number($("start").value) || 0), BRIEF_SCENE_SAMPLES);
  else selectionChanged();
  controls();
});
$("select-range").addEventListener("click", () => $("start").focus());

let inferenceTimer;
let selectionTimer;
let timingHistory;

function clearProgress() {
  clearInterval(inferenceTimer);
  status("progress", "");
  status("elapsed-time", "");
  status("remaining-time", "");
  display("processing", false);
  display("slow", false);
  display("continue", false);
}
function playRange(start, end) {
  return recordedPlayer.play(Math.max(0, start - 1), Math.min(state.wave.duration, end + 1));
}

function selectedRange() {
  const start = Math.round($("start").valueAsNumber * SAMPLE_RATE);
  const finish = Math.round($("finish").valueAsNumber * SAMPLE_RATE);
  if (!state.wave || !Number.isFinite(start) || !Number.isFinite(finish) ||
      start < 0 || finish <= start || finish > state.wave.samples) return null;
  return { start, finish };
}

function recognitionWindows({ start, finish }) {
  return windowPlan(state.wave, start, finish).filter(window => {
    // Match the worker's silence gate without allocating a second PCM buffer.
    for (let i = window.from; i < window.to; i++) {
      if (Math.abs(pcm16At(state.wave, i)) > 0.0005 * 32768) return true;
    }
    return false;
  });
}

function roundedSeconds(ms) {
  // Round upward to five seconds rather than implying single-second accuracy.
  return Math.max(5, Math.ceil(ms / 5000) * 5);
}

function approximateTime(seconds) {
  return "約" + (seconds >= 60 ? Math.floor(seconds / 60) + "分" : "") +
    (seconds % 60 ? seconds % 60 + "秒" : "");
}

function selectionChanged() {
  clearTimeout(selectionTimer);
  status("selection-time", "");
  if (!state.wave || state.busy) return;
  const range = selectedRange();
  if (!range) return;
  const length = "選択区間 " + ((range.finish - range.start) / SAMPLE_RATE).toFixed(1) + "秒";
  const brief = briefScene();
  if (range.finish - range.start > (brief ? BRIEF_SCENE_SAMPLES : SCENE_SAMPLES)) {
    status("selection-time", length + (brief ? " ／ 短い場面は最大8秒です。" : " ／ 文字起こしは最大5分です。"));
    return;
  }
  if (!state.packageReady) {
    status("selection-time", length + " ／ 文字起こし用の資材がありません。");
    return;
  }
  status("selection-time", length);
  selectionTimer = setTimeout(() => {
    const work = recognitionWindows(range).reduce((total, window) => total + window.to - window.from, 0);
    let hint = "このページでの処理実績がまだありません。";
    if (!work) hint = "処理対象の音がありません。";
    else if (timingHistory) hint = "所要時間の目安 " +
      approximateTime(roundedSeconds(timingHistory.setupMs + work * timingHistory.msPerSample)) +
      "（このページの実績。モデル準備を含む）";
    status("selection-time", length + " ／ " + hint);
  }, 120);
}

function stopInference(message) {
  recordedPlayer.pause();
  state.active += 1;
  state.busy = false;
  forgetWorker();
  clearProgress();
  status("file-status", message);
  selectionChanged();
  controls();
}

$("cancel").addEventListener("click", () => {
  stopInference("文字起こしを中止しました。範囲を短くしてやり直せます。");
  $("transcribe").focus();
});

$("transcribe").addEventListener("click", async () => {
  if (!state.wave || state.busy || state.reading || groupRecorder.busy) return;
  const range = selectedRange();
  if (!range) {
    status("file-status", "開始と終了を録音の範囲内で指定してください。");
    return;
  }
  const { start, finish } = range;
  const brief = briefScene();
  if (finish - start > (brief ? BRIEF_SCENE_SAMPLES : SCENE_SAMPLES)) {
    status("file-status", brief ? "短い場面の文字起こしは8秒以内にしてください。" : "文字起こしする範囲を5分以内にしてください。");
    return;
  }
  const windows = recognitionWindows(range);
  if (!windows.length) {
    status("file-status", "選んだ区間に処理対象の音がありません。");
    selectionChanged();
    return;
  }
  if (!state.packageReady) {
    status("file-status", "文字起こし用の資材がありません。録音はこのページで聞き直せます。");
    selectionChanged();
    return;
  }

  if (state.clip && !window.confirm("前の字幕と改善メモは、文字起こしの完了後に置き換わります。原音は残ります。続けますか？")) return;
  if (state.wave.blocks) recordedPlayer.releaseOutput();
  else recordedPlayer.pause();
  clearProgress();
  const segments = [];
  const reduceNoise = $("reduce-noise").checked;
  const normalizeLevel = $("normalize-level").checked;
  const totalSamples = windows.reduce((total, window) => total + window.to - window.from, 0);
  const ticket = ++state.active;
  state.busy = true;
  selectionChanged();
  let completed = 0;
  let processedSamples = 0;
  let processingMs = 0;
  let preparing = true;
  const started = performance.now();
  let latest = started;
  let estimateUntil = Infinity;
  const update = () => {
    const now = performance.now();
    const progress = preparing ? "日本語モデルを準備中" :
      "文字起こし中 ／ " + completed + " / " + windows.length + " 区間完了";
    if ($("progress").textContent !== progress) status("progress", progress);
    status("elapsed-time", "経過 " + clock((now - started) / 1000));
    const slow = now - latest >= 60000;
    if (slow || now >= estimateUntil) status("remaining-time", "");
    display("slow", slow);
    display("continue", slow);
  };
  $("continue").onclick = () => { latest = performance.now(); update(); };
  display("processing", true);
  status("file-status", "");
  controls();
  update();
  inferenceTimer = setInterval(update, 1000);
  try {
    const worker = await createRecognizer(ticket);
    if (ticket !== state.active) return;
    const setupMs = performance.now() - started;
    preparing = false;
    latest = performance.now();
    update();
    for (const window of windows) {
      if (ticket !== state.active) return;
      const windowStart = performance.now();
      const pcm = extractPcm(state.wave, window.from, window.to);
      const reply = await workerReply(worker, { type: "window", pcm, reduceNoise, normalizeLevel }, [pcm.buffer]);
      if (ticket !== state.active) return;
      if (reply.type !== "result") throw new Error("Recognition");
      processingMs += performance.now() - windowStart;
      processedSamples += window.to - window.from;
      mergeWindow(segments, reply.chunks, window);
      completed += 1;
      latest = performance.now();
      if (completed < windows.length) {
        const remaining = roundedSeconds((totalSamples - processedSamples) * processingMs / processedSamples);
        estimateUntil = latest + remaining * 1000;
        status("remaining-time", "残りの目安 " + approximateTime(remaining) + "（完了した区間の実績から）");
      }
      update();
    }
    timingHistory = { setupMs, msPerSample: processingMs / processedSamples };
    state.clip = { start: start / SAMPLE_RATE, end: finish / SAMPLE_RATE };
    resetReview();
    const transcript = transcriptSnapshots(segments.sort((a, b) => a.start - b.start), ++state.transcriptRevision);
    state.originalSegments = transcript.original;
    state.segments = transcript.review;
    openReview();
    cueBoard.render();
    status("file-status", state.wave.blocks ?
      clock(state.clip.start) + "〜" + clock(Math.ceil(state.clip.end)) + " の文字起こし完了。原音で確かめてください。" :
      "文字起こし完了。原音で確かめてください。");
  } catch {
    if (ticket === state.active) stopInference(preparing ?
      "日本語モデルを準備できませんでした。録音はこのページで聞き直せます。" :
      "文字起こしが止まりました。範囲を短くしてやり直せます。");
  } finally {
    if (ticket === state.active) {
      clearProgress();
      forgetWorker();
      state.busy = false;
      selectionChanged();
      controls();
    }
  }
});

function useWave(wave, message, recordedHere = false) {
  state.wave = wave;
  recordedPlayer.load(wave, recordedHere);
  cueBoard.useTake(wave, recordedHere);
  sceneFrom(0, wave.blocks ? QUICK_SCENE_SAMPLES : SCENE_SAMPLES);
  display("lesson-range", Boolean(wave.blocks));
  for (const id of ["start", "finish"]) $(id).max = wave.duration;
  status("file-status", message);
  display("clip", true);
  display("context", true);
  controls();
}

function switchView(teacher, focus = true) {
  const changed = $("teacher-view").hidden === teacher;
  if (changed) {
    recordedPlayer.pause();
    display("teacher-view", teacher);
    display("recorder-view", !teacher);
    $("show-recorder").setAttribute("aria-pressed", String(!teacher));
    $("show-teacher").setAttribute("aria-pressed", String(teacher));
    if (teacher && !cueBoard.hasLive) groupRecorder.leave(true);
    controls();
  }
  if (focus) $(teacher ? (cueBoard.hasLive ? "cue-live-title" : "teacher-title") : "mic-title").focus();
}

function navigateView(teacher, focus = true) {
  const hash = teacher ? "#teacher" : "";
  if (!embedded && location.hash !== hash) history.pushState(null, "", location.pathname + location.search + hash);
  switchView(teacher, focus);
}

$("show-recorder").addEventListener("click", () => navigateView(false));
$("show-teacher").addEventListener("click", () => navigateView(true));
$("mic-handoff").addEventListener("click", () => {
  navigateView(true, false);
  $("recorded-title").focus();
});
window.addEventListener("popstate", () => { if (!embedded) switchView(location.hash === "#teacher"); });

const recordedPlayer = setupRecordedPlayer(controls, time => cueBoard.positionChanged(time));
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") recordedPlayer.pause();
});

const groupRecorder = setupGroupRecorder({
  confirmReplacement,
  begin() {
    cueBoard.begin();
    controls();
  },
  tick: time => cueBoard.tick(time),
  accept(wave, reason) {
    const wasShowingCues = !$("teacher-view").hidden && !$("cue-live").hidden;
    discardRecording();
    const message = {
      limit: (wave.blocks ? "45" : "5") + "分の上限で録音を停止しました。",
      stopped: "録音を停止しました。",
      interrupted: "録音が途中で停止しました。録れたところまで、このページで聞けます。"
    }[reason];
    const length = reason === "limit" && wave.blocks && wave.duration < LESSON_SECONDS - 1.5 ?
      " 収録できた長さは " + clock(Math.ceil(wave.duration)) + " です。末尾を確認してください。" : "";
    const gap = wave.gapCount ?
      " 一部で音が途切れた可能性があります。音声を聞いて確かめてください。" : " 原音を聞いて確かめてください。";
    useWave(wave, message + length + gap, true);
    if (wasShowingCues) $("recorded-title").focus();
  },
  preview() {
    if (state.busy || !$("teacher-view").hidden || !recordedPlayer.loaded) return;
    if (recordedPlayer.playing) {
      recordedPlayer.pause();
      return;
    }
    status("mic-message", "");
    const wave = state.wave;
    void recordedPlayer.play(0, Math.min(wave.duration, 10)).catch(() => {
      if (state.wave === wave && $("teacher-view").hidden) {
        status("mic-message", "きけませんでした。先生を よぼう。");
      }
    });
  },
  redo() {
    groupRecorder.clearTake();
    discardRecording();
    status("file-status", "");
    controls();
  },
  changed() {
    if (groupRecorder.busy) recordedPlayer.pause();
    else cueBoard.abortDraft();
    controls();
  }
});

const cueBoard = setupLessonCues();

document.addEventListener("DOMContentLoaded", () => { void boot(); });
