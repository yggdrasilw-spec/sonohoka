function setupRecordedPlayer(playbackChanged) {
  const seek = $("recorded-position");
  let wave;
  let context;
  let buffer;
  let source;
  let position = 0;
  let startedAt;
  let end;
  let frame;
  let request = 0;

  function currentTime() {
    return source ? Math.min(end, position + context.currentTime - startedAt) : position;
  }

  function render() {
    const time = currentTime();
    const total = wave?.duration ?? 0;
    seek.value = seconds(time);
    seek.setAttribute("aria-valuetext", time.toFixed(1) + "秒 / " + Math.ceil(total) + "秒");
    status("recorded-time", clock(time) + " / " + clock(Math.ceil(total)));
    if (source) frame = requestAnimationFrame(render);
  }

  function pause() {
    request += 1;
    cancelAnimationFrame(frame);
    const wasPlaying = Boolean(source);
    if (source) {
      position = currentTime();
      source.onended = null;
      source.stop();
      source.disconnect();
      source = null;
    }
    status("recorded-status", "");
    render();
    if (wasPlaying) playbackChanged();
  }

  async function play(from, to = wave?.duration) {
    pause();
    if (!wave || navigator.onLine || !Number.isFinite(from) || !Number.isFinite(to) ||
        from < 0 || to > wave.duration || from >= to) throw new Error("Playback range");
    position = from;
    const ticket = request;
    context ??= new AudioContext();
    await context.resume();
    if (ticket !== request || navigator.onLine) throw new Error("Playback stopped");
    if (!buffer) {
      buffer = context.createBuffer(1, wave.samples, SAMPLE_RATE);
      buffer.copyToChannel(extractPcm(wave, 0, wave.samples), 0);
    }
    const node = context.createBufferSource();
    node.buffer = buffer;
    node.connect(context.destination);
    end = to;
    startedAt = context.currentTime;
    node.onended = () => {
      if (source !== node) return;
      pause();
      position = to;
      render();
    };
    try {
      node.start(0, from, to - from);
    } catch (error) {
      node.disconnect();
      throw error;
    }
    source = node;
    status("recorded-status", "再生中");
    render();
    playbackChanged();
  }

  function playFrom(from) {
    const pending = play(from);
    const ticket = request;
    void pending.catch(() => {
      if (ticket === request) status("recorded-status", "原音を再生できませんでした。");
    });
  }

  $("recorded-play").addEventListener("click", () => playFrom(currentTime() >= wave.duration ? 0 : currentTime()));
  $("recorded-stop").addEventListener("click", () => {
    pause();
    status("recorded-status", "再生を停止しました。");
  });
  $("recorded-back").addEventListener("click", () => playFrom(Math.max(0, currentTime() - 5)));
  seek.addEventListener("input", () => {
    const next = Math.min(wave.duration, seek.valueAsNumber);
    const playing = Boolean(source);
    pause();
    position = next;
    if (playing && next < wave.duration) playFrom(next);
    else render();
  });

  return {
    get playing() { return Boolean(source); },
    get loaded() { return Boolean(wave); },
    get currentTime() { return currentTime(); },
    play,
    pause,
    load(recording, recordedHere) {
      wave = recording;
      seek.max = recording.duration;
      status("recorded-title", recordedHere ? "この端末で録音した原音" : "録音ファイルの原音");
      display("recorded-handoff-hint", recordedHere);
      display("recorded-player", true);
      render();
    },
    clear() {
      pause();
      if (context) void context.close().catch(() => {});
      context = null;
      buffer = null;
      wave = null;
      position = 0;
      seek.max = 0;
      status("recorded-status", "");
      display("recorded-player", false);
      render();
    }
  };
}
