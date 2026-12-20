function setupGroupRecorder({ begin, accept, changed }) {
  const section = $("group-recorder");
  const start = $("mic-start");
  const consent = $("mic-consent");
  const group = $("mic-group");
  const stop = $("mic-stop");
  const cancel = $("mic-cancel");
  const format = "audio/webm;codecs=opus";
  const fallback = " 下の「録音ファイル」から選べます。";
  const limitMs = 300_000;
  const byteLimit = 8 * 1048576;
  const available = location.protocol === "https:";
  const supported = available && navigator.mediaDevices?.getUserMedia &&
    globalThis.MediaRecorder?.isTypeSupported(format) && globalThis.OfflineAudioContext && globalThis.AudioContext;
  let eligible = false;
  let job = null;

  function permitted() {
    return eligible && !navigator.onLine && document.visibilityState === "visible";
  }

  function update(canStart) {
    eligible = canStart;
    section.hidden = !available;
    consent.disabled = !supported || !eligible || Boolean(job);
    group.disabled = consent.disabled;
    start.disabled = consent.disabled || !consent.checked;
    display("mic-live", Boolean(job));
    display("mic-stop", job?.phase === "recording");
    display("mic-time", job?.phase === "recording");
    if (job) status("mic-phase", {
      permission: "マイクの許可を待っています",
      recording: "録音中",
      decoding: "録音を確認用に読み込んでいます"
    }[job.phase]);
  }

  function release(active) {
    clearTimeout(active.timeout);
    clearInterval(active.timer);
    for (const track of active.stream?.getTracks() ?? []) track.stop();
    active.stream = null;
  }

  function discard(message = "") {
    const active = job;
    job = null;
    consent.checked = false;
    if (active) {
      release(active);
      active.chunks.length = 0;
      if (active.recorder && active.recorder.state !== "inactive") active.recorder.stop();
    }
    status("mic-status", message || (!supported && available ?
      "このブラウザーではマイク録音を使えません。" + fallback : ""));
    update(eligible);
  }

  function abort(message) {
    discard(message);
    changed();
  }

  function stopRecording(active, capped = false) {
    if (job !== active || active.phase !== "recording") return;
    active.capped = capped;
    active.phase = "decoding";
    if (active.recorder.state !== "inactive") active.recorder.stop();
    release(active);
    update(eligible);
    cancel.focus();
  }

  async function finish(active) {
    if (job !== active || !permitted()) return;
    try {
      if (!active.bytes) throw new Error("Empty recording");
      const blob = new Blob(active.chunks, { type: format });
      active.chunks.length = 0;
      const bytes = await blob.arrayBuffer();
      if (job !== active || !permitted()) return;
      const pcm = await new OfflineAudioContext(1, 1, SAMPLE_RATE).decodeAudioData(bytes);
      if (job !== active || !permitted()) return;
      const channels = Array.from({ length: pcm.numberOfChannels }, (_, index) => pcm.getChannelData(index));
      const frames = Math.min(pcm.length, limitMs * SAMPLE_RATE / 1000);
      if (!frames) throw new Error("Empty recording");
      const wave = canonicalWave(frames, SAMPLE_RATE, index => {
        let sum = 0;
        for (const channel of channels) sum += channel[index];
        return Math.max(-32768, Math.min(32767, sum / channels.length * 32768));
      });
      job = null;
      accept(wave, active.capped);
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
    if (!supported || !consent.checked || !permitted() || job || !group.reportValidity()) return;
    const active = { phase: "permission", chunks: [], bytes: 0 };
    job = active;
    consent.checked = false;
    status("mic-status", "");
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
        status("mic-time", clock(Math.min(performance.now() - started, limitMs) / 1000) + " / 05:00");
      }, 250);
      active.timeout = setTimeout(() => stopRecording(active, true), limitMs);
      status("mic-time", "00:00 / 05:00");
      begin();
      stop.focus();
    } catch (error) {
      if (job === active) abort(permissionError(error) + fallback);
      else release(active);
    }
  });

  consent.addEventListener("change", () => update(eligible));
  stop.addEventListener("click", () => { if (job) stopRecording(job); });
  cancel.addEventListener("click", () => {
    abort("録音を中止しました。");
    if (!consent.disabled) consent.focus();
  });
  const leave = () => { if (job) abort("録音画面を離れたため、録音を中止しました。"); };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") leave();
  });
  document.addEventListener("freeze", leave);

  return {
    get busy() { return Boolean(job); },
    update,
    reset() {
      discard();
      group.value = "";
    }
  };
}
