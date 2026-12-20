function setupGroupRecorder({ begin, accept, changed, preview, redo }) {
  const section = $("group-recorder");
  const start = $("mic-start");
  const consent = $("mic-consent");
  const group = $("mic-group");
  const cancel = $("mic-cancel");
  const redoButton = $("mic-redo");
  const redoDialog = $("mic-redo-dialog");
  const format = "audio/webm;codecs=opus";
  const fallback = " 下の「録音ファイル」から選べます。";
  const limitMs = 300_000;
  const byteLimit = 8 * 1048576;
  const available = location.protocol === "https:";
  const supported = available && navigator.mediaDevices?.getUserMedia &&
    globalThis.MediaRecorder?.isTypeSupported(format) && globalThis.OfflineAudioContext && globalThis.AudioContext;
  let eligible = false;
  let job = null;
  let duration = null;

  function permitted() {
    return eligible && consent.checked && group.validity.valid &&
      $("teacher-view").hidden && !navigator.onLine && document.visibilityState === "visible";
  }

  const appearance = {
    setup: ["じゅんび まち", "先生に じゅんびを おねがいしよう。", "ろくおんする"],
    ready: ["ろくおん できます", "ボタンを おしてから はなそう。", "ろくおんする"],
    permission: ["マイクを まっています", "こまったら 先生を よぼう。", "ろくおんする"],
    recording: ["ろくおんちゅう", "はなしおわったら とめよう。", "とめる"],
    decoding: ["ろくおんを かくにんちゅう", "そのまま まとう。", "とめる"],
    done: ["ろくおん できました", "ろくおんの はじめを きいてみよう。", "きく"],
    playing: ["さいせいちゅう", "ろくおんした こえを きいています。", "とめる"]
  };

  function update(canStart) {
    eligible = canStart;
    display("mic-approval", available);
    consent.disabled = !supported || !eligible || !group.validity.valid || Boolean(job);
    group.disabled = !supported || !eligible || Boolean(job);
    status("mic-approval-status", !supported ? "このブラウザーではマイク録音を使えません。" + fallback :
      !eligible ? "ネットを切り、日本語モデルの準備ができると録音を許可できます。" :
        !group.validity.valid ? "班番号は1〜99の整数で入力してください。" :
          consent.checked ? "許可済み。「はんで ろくおん」から始められます。" : "");
    const phase = job?.phase ?? (duration !== null ? "done" : permitted() ? "ready" : "setup");
    const playing = phase === "done" && recordedPlayer.playing;
    section.dataset.phase = phase;
    section.dataset.playing = String(playing);
    const [label, instruction, action] = appearance[playing ? "playing" : phase];
    // Repeated updates should not re-announce an unchanged live region.
    if ($("mic-phase").textContent !== label) status("mic-phase", label);
    status("mic-instruction", instruction);
    status("mic-action", action);
    start.disabled = phase !== "ready" && phase !== "recording" && phase !== "done";
    display("mic-cancel", Boolean(job));
    display("mic-redo", phase === "done" && !state.busy);
    display("mic-handoff", phase === "done");
    display("mic-handoff-hint", phase === "done");
    if (!job) status("mic-time", clock(duration ?? 0));
  }

  function release(active) {
    clearTimeout(active.timeout);
    clearInterval(active.timer);
    for (const track of active.stream?.getTracks() ?? []) track.stop();
    active.stream = null;
  }

  function discard(message = "", childMessage = "") {
    if (redoDialog.open) redoDialog.close();
    const active = job;
    job = null;
    if (active) {
      release(active);
      active.chunks.length = 0;
      if (active.recorder && active.recorder.state !== "inactive") active.recorder.stop();
    }
    status("mic-status", message || (!supported && available ?
      "このブラウザーではマイク録音を使えません。" + fallback : ""));
    status("mic-message", childMessage);
    update(eligible);
  }

  function abort(message, childMessage = "ろくおんを やめました。") {
    const focus = document.activeElement;
    discard(message, childMessage);
    changed();
    if ($("teacher-view").hidden && (focus === start || focus === cancel)) {
      (start.disabled ? $("mic-title") : start).focus();
    }
  }

  function stopRecording(active, capped = false) {
    if (job !== active || active.phase !== "recording") return;
    const restoreFocus = document.activeElement === start;
    active.capped = capped;
    active.phase = "decoding";
    if (active.recorder.state !== "inactive") active.recorder.stop();
    release(active);
    update(eligible);
    if (restoreFocus) cancel.focus();
  }

  async function finish(active) {
    if (job !== active) return;
    if (!permitted()) return abort("録音を中止しました。");
    try {
      if (!active.bytes) throw new Error("Empty recording");
      const blob = new Blob(active.chunks, { type: format });
      active.chunks.length = 0;
      const bytes = await blob.arrayBuffer();
      if (job !== active) return;
      if (!permitted()) return abort("録音を中止しました。");
      const pcm = await new OfflineAudioContext(1, 1, SAMPLE_RATE).decodeAudioData(bytes);
      if (job !== active) return;
      if (!permitted()) return abort("録音を中止しました。");
      const channels = Array.from({ length: pcm.numberOfChannels }, (_, index) => pcm.getChannelData(index));
      const frames = Math.min(pcm.length, limitMs * SAMPLE_RATE / 1000);
      if (!frames) throw new Error("Empty recording");
      const wave = canonicalWave(frames, SAMPLE_RATE, index => {
        let sum = 0;
        for (const channel of channels) sum += channel[index];
        return Math.max(-32768, Math.min(32767, sum / channels.length * 32768));
      });
      const restoreFocus = document.activeElement === cancel;
      job = null;
      duration = Math.ceil(wave.duration);
      accept(wave, active.capped);
      if (active.capped) status("mic-message", "5ふんで ろくおんを とめました。");
      if (restoreFocus) start.focus();
    } catch {
      if (job === active) abort("録音を読み込めませんでした。少し長めに録り直してください。" + fallback);
    }
  }

  function permissionError(error) {
    switch (error.name) {
      case "NotAllowedError":
      case "SecurityError":
        return "マイクが許可されませんでした。端末の管理設定で制限されている場合は、学校の管理担当に確認してください。";
      case "NotFoundError":
        return "使えるマイクが見つかりませんでした。";
      case "NotReadableError":
        return "マイクを開けませんでした。ほかのアプリの使用状況や端末の設定を確認してください。";
      default:
        return "この端末でマイク録音を開始できませんでした。";
    }
  }

  start.addEventListener("click", async () => {
    if (job?.phase === "recording") return stopRecording(job);
    if (duration !== null) return preview();
    if (!supported || !permitted() || job) return;
    const active = { phase: "permission", chunks: [], bytes: 0 };
    job = active;
    status("mic-status", "");
    status("mic-message", "");
    changed();
    cancel.focus();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: { ideal: 1 }, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        video: false
      });
      active.stream = stream;
      if (job !== active || !permitted()) {
        release(active);
        if (job === active) abort("録音開始を中止しました。");
        return;
      }
      const recorder = new MediaRecorder(stream, { mimeType: format, audioBitsPerSecond: 96_000 });
      active.recorder = recorder;
      for (const track of stream.getTracks()) {
        track.addEventListener("ended", () => {
          if (job === active && active.phase === "recording") abort("マイクとの接続が切れました。" + fallback);
        });
      }
      recorder.addEventListener("dataavailable", ({ data }) => {
        if (job !== active || !data.size) return;
        if (active.bytes + data.size > byteLimit) {
          abort("録音が安全上限に達したため消去しました。" + fallback);
          return;
        }
        active.bytes += data.size;
        active.chunks.push(data);
      });
      recorder.addEventListener("error", () => {
        if (job === active) abort("録音中に問題が起きました。" + fallback);
      });
      recorder.addEventListener("stop", () => {
        if (job !== active) return;
        if (active.phase === "decoding") void finish(active);
        else abort("録音が途中で停止しました。" + fallback);
      });
      recorder.start(1000);
      active.phase = "recording";
      const started = performance.now();
      active.timer = setInterval(() => {
        status("mic-time", clock(Math.min(performance.now() - started, limitMs) / 1000));
      }, 250);
      active.timeout = setTimeout(() => stopRecording(active, true), limitMs);
      status("mic-time", "00:00");
      begin();
      if (document.activeElement === cancel) start.focus();
    } catch (error) {
      if (job === active) abort(permissionError(error) + fallback, "マイクが つかえません。先生を よぼう。");
      else release(active);
    }
  });

  consent.addEventListener("change", changed);
  group.addEventListener("input", changed);
  cancel.addEventListener("click", () => abort("録音を中止しました。"));
  redoButton.addEventListener("click", () => redoDialog.showModal());
  $("mic-redo-back").addEventListener("click", () => redoDialog.close());
  redoDialog.addEventListener("close", () => {
    if (!redoButton.hidden && $("teacher-view").hidden) redoButton.focus();
  });
  $("mic-redo-confirm").addEventListener("click", () => {
    redo();
    (start.disabled ? $("mic-title") : start).focus();
  });
  const leave = () => { if (job) abort("録音画面を離れたため、録音を中止しました。"); };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") update(eligible);
    else leave();
  });
  document.addEventListener("freeze", leave);

  return {
    get busy() { return Boolean(job); },
    update,
    leave,
    clearTake() {
      duration = null;
      discard();
    },
    reset() {
      duration = null;
      consent.checked = false;
      discard();
      group.value = "";
    }
  };
}
