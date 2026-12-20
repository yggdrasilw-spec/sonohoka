function setupGroupRecorder({ begin, accept, changed, preview, redo, confirmReplacement, tick }) {
  const section = $("group-recorder");
  const start = $("mic-start");
  const consent = $("mic-consent");
  const group = $("mic-group");
  const mode = $("mic-mode");
  const compact = $("mic-compact");
  const cancel = $("mic-cancel");
  const redoButton = $("mic-redo");
  const redoDialog = $("mic-redo-dialog");
  const format = "audio/webm;codecs=opus";
  const fallback = " 下の「録音ファイル」から選べます。";
  const limitMs = 300_000;
  const byteLimit = 8 * 1048576;
  const available = location.protocol === "https:" ||
    (window.isSecureContext && ["localhost", "127.0.0.1"].includes(location.hostname));
  const supported = available && navigator.mediaDevices?.getUserMedia &&
    globalThis.MediaRecorder?.isTypeSupported(format) && globalThis.OfflineAudioContext && globalThis.AudioContext;
  const lessonSupported = supported && globalThis.MediaStreamTrackProcessor && globalThis.AudioData;
  mode.options[1].disabled = !lessonSupported;
  let eligible = false;
  let job = null;
  let duration = null;

  function approved() {
    return eligible && consent.checked && group.validity.valid;
  }

  function permitted() {
    return approved() && $("teacher-view").hidden && document.visibilityState === "visible";
  }

  const appearance = {
    setup: ["じゅんび まち", "先生に じゅんびを おねがいしよう。", "ろくおんする"],
    ready: ["ろくおん できます", "ボタンを おしてから はなそう。", "ろくおんする"],
    permission: ["マイクを まっています", "こまったら 先生を よぼう。", "ろくおんする"],
    input: ["おとを まっています", "「ろくおんちゅう」が でてから はなそう。", "ろくおんする"],
    recording: ["ろくおんちゅう", "はなしおわったら とめよう。", "とめる"],
    decoding: ["ろくおんを かくにんちゅう", "そのまま まとう。", "とめる"],
    done: ["ろくおん できました", "ろくおんの はじめを きいてみよう。", "きく"],
    playing: ["さいせいちゅう", "ろくおんした こえを きいています。", "とめる"]
  };

  function update(canStart) {
    eligible = canStart;
    display("mic-approval", available);
    mode.disabled = !lessonSupported || !eligible || Boolean(job);
    const lesson = mode.value === "lesson";
    display("mic-compact-option", lesson && lessonSupported);
    compact.disabled = mode.disabled || !lesson;
    const max = lesson ? LESSON_SECONDS : limitMs / 1000;
    status("mic-limit", " / " + clock(max));
    status("mic-length", max / 60 + "ふんまで ろくおんできます。");
    consent.disabled = !supported || !eligible || !group.validity.valid || Boolean(job);
    group.disabled = !supported || !eligible || Boolean(job);
    status("mic-approval-status", !supported ? "このブラウザーではマイク録音を使えません。" + fallback :
      !eligible ? "今の処理が終わってから録音を始められます。" :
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
    start.disabled = phase !== "ready" && phase !== "recording" && (phase !== "done" || !eligible);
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
    active.lesson?.cancel();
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
    status("mic-gap-notice", "");
    display("mic-gap-notice", false);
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
    if (active.lesson) active.lesson.stop();
    else {
      if (active.recorder.state !== "inactive") active.recorder.stop();
      release(active);
    }
    update(eligible);
    if (restoreFocus) cancel.focus();
  }

  async function finish(active) {
    if (job !== active) return;
    if (!approved()) return abort("録音を中止しました。");
    try {
      if (!active.bytes) throw new Error("Empty recording");
      const blob = new Blob(active.chunks, { type: format });
      active.chunks.length = 0;
      const bytes = await blob.arrayBuffer();
      if (job !== active) return;
      if (!approved()) return abort("録音を中止しました。");
      const pcm = await new OfflineAudioContext(1, 1, SAMPLE_RATE).decodeAudioData(bytes);
      if (job !== active) return;
      if (!approved()) return abort("録音を中止しました。");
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
      accept(wave, active.capped ? "limit" : "stopped");
      if (active.capped) status("mic-message", "5ふんで ろくおんを とめました。");
      if (restoreFocus && $("teacher-view").hidden) start.focus();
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
    if (!supported || !permitted() || job || !confirmReplacement()) return;
    const lesson = mode.value === "lesson";
    if (lesson && !lessonSupported) return;
    const active = { phase: "permission", chunks: [], bytes: 0 };
    const compactTake = lesson && compact.checked;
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
      if (lesson) {
        active.lesson = captureLesson({
          stream,
          compact: compactTake,
          tick: elapsed => {
            if (job !== active) return;
            status("mic-time", clock(elapsed));
            tick(elapsed);
          },
          receiving() {
            if (job !== active || active.phase !== "input") return;
            active.phase = "recording";
            changed();
            if (document.activeElement === cancel) start.focus();
          },
          missing() {
            if (job !== active) return;
            display("mic-gap-notice", true);
            status("mic-gap-notice", "音が とぎれた かもしれません。先生に しらせよう。");
          },
          stopped(wave, reason) {
            if (job !== active) return;
            if (!approved()) return abort("録音を中止しました。");
            if (!wave) return abort("録音を確認できませんでした。" + fallback);
            const restoreFocus = document.activeElement === cancel;
            job = null;
            duration = Math.ceil(wave.duration);
            accept(wave, reason);
            if (reason === "limit") status("mic-message", wave.duration < LESSON_SECONDS - 1.5 ?
              "上限で とめました。とれた じかんを 先生と たしかめよう。" : "45ふんの 上限で とめました。");
            if (reason === "interrupted") status("mic-message", "ろくおんが とまりました。ここまでを きけます。先生を よぼう。");
            if (reason === "interrupted" && wave.gaps.at(-1)?.stopped) {
              display("mic-gap-notice", true);
              status("mic-gap-notice", "音が とぎれたため とめました。先生に しらせよう。");
            }
            if (restoreFocus && $("teacher-view").hidden) start.focus();
          }
        });
        active.phase = "input";
        status("mic-time", "00:00");
        begin();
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
      active.started = performance.now();
      active.timer = setInterval(() => {
        const elapsed = Math.min(performance.now() - active.started, limitMs) / 1000;
        status("mic-time", clock(elapsed));
        tick(elapsed);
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

  mode.addEventListener("change", () => {
    if (job) return;
    if (mode.value !== "lesson") compact.checked = false;
    consent.checked = false;
    changed();
  });
  compact.addEventListener("change", () => {
    consent.checked = false;
    changed();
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
  const leave = (keepRecording = false) => {
    if (job?.lesson) job.lesson.stop("interrupted");
    else if (keepRecording && job?.phase === "recording") stopRecording(job);
    else if (job?.phase !== "decoding" && job) abort("録音画面を離れたため、録音を中止しました。");
  };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") update(eligible);
    else leave();
  });
  document.addEventListener("freeze", () => leave());

  return {
    get busy() { return Boolean(job); },
    get recording() { return job?.phase === "recording"; },
    get elapsed() {
      return job?.lesson?.elapsed ?? (job?.started !== undefined
        ? Math.min(performance.now() - job.started, limitMs) / 1000 : 0);
    },
    stop() { if (job?.phase === "recording") stopRecording(job); },
    update,
    leave,
    clearTake() {
      duration = null;
      discard();
    },
    reset() {
      duration = null;
      consent.checked = false;
      mode.value = "short";
      compact.checked = false;
      discard();
      group.value = "";
    }
  };
}
