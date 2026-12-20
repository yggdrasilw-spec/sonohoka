function setupRecordedPlayer(playbackChanged) {
  const seek = $("recorded-position");
  const sources = new Set();
  const blockSamples = 2 * SAMPLE_RATE;
  let wave;
  let context;
  let shortBuffer;
  let position = 0;
  let playback;
  let frame;
  let schedule;
  let request = 0;

  function currentTime() {
    if (!playback) return position;
    return Math.min(playback.end / SAMPLE_RATE,
      position + Math.max(0, context.currentTime - playback.startedAt));
  }

  function render() {
    const time = currentTime();
    const total = wave?.duration ?? 0;
    seek.value = time;
    seek.setAttribute("aria-valuetext", time.toFixed(1) + "秒 / " + Math.ceil(total) + "秒");
    status("recorded-time", clock(time) + " / " + clock(Math.ceil(total)));
    if (playback) frame = requestAnimationFrame(render);
  }

  function pause() {
    request += 1;
    cancelAnimationFrame(frame);
    clearInterval(schedule);
    const wasPlaying = Boolean(playback);
    position = currentTime();
    playback = null;
    for (const source of sources) {
      source.onended = null;
      source.stop();
      source.disconnect();
    }
    sources.clear();
    status("recorded-status", "");
    render();
    if (wasPlaying) playbackChanged();
  }

  function queueAudio() {
    const active = playback;
    if (!active || active.next === active.end) return;
    const when = active.startedAt + (active.next - active.from) / SAMPLE_RATE;
    if (when > context.currentTime + 0.3) return;
    // When the page or audio clock stalled, avoid playing stale, overlapping blocks.
    if (when < context.currentTime) throw new Error("Playback interrupted");
    const streamed = Boolean(wave.blocks);
    const to = streamed ? Math.min(active.next + blockSamples, active.end) : active.end;
    const buffer = streamed ? makeBuffer(active.next, to) : shortBuffer;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    sources.add(source);
    source.onended = () => {
      sources.delete(source);
      source.disconnect();
      if (playback !== active || to !== active.end) return;
      pause();
      position = to / SAMPLE_RATE;
      render();
    };
    if (streamed) source.start(when);
    else source.start(when, active.next / SAMPLE_RATE, (to - active.next) / SAMPLE_RATE);
    active.next = to;
  }

  function makeBuffer(from, to) {
    const buffer = context.createBuffer(1, to - from, SAMPLE_RATE);
    const output = buffer.getChannelData(0);
    for (let i = 0; i < output.length; i++) output[i] = pcm16At(wave, from + i) / 32768;
    return buffer;
  }

  async function play(from, to = wave?.duration) {
    pause();
    if (!wave || navigator.onLine || document.visibilityState !== "visible" ||
        !Number.isFinite(from) || !Number.isFinite(to) ||
        from < 0 || to > wave.duration || from >= to) throw new Error("Playback range");
    const first = Math.round(from * SAMPLE_RATE);
    const end = Math.round(to * SAMPLE_RATE);
    if (first >= end) throw new Error("Empty playback range");
    position = first / SAMPLE_RATE;
    const ticket = request;
    context ??= new AudioContext();
    await context.resume();
    if (ticket !== request || navigator.onLine || document.visibilityState !== "visible") throw new Error("Playback stopped");
    if (!wave.blocks && !shortBuffer) shortBuffer = makeBuffer(0, wave.samples);
    playback = { from: first, next: first, end, startedAt: context.currentTime + 0.08 };
    try {
      queueAudio();
    } catch (error) {
      pause();
      throw error;
    }
    schedule = setInterval(() => {
      try {
        if (navigator.onLine || document.visibilityState !== "visible") pause();
        else queueAudio();
      } catch {
        pause();
        status("recorded-status", "再生が途中で止まりました。");
      }
    }, 75);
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
    const playing = Boolean(playback);
    pause();
    position = next;
    if (playing && next < wave.duration) playFrom(next);
    else render();
  });

  function releaseOutput() {
    pause();
    if (context) void context.close().catch(() => {});
    context = null;
    shortBuffer = null;
  }

  return {
    get playing() { return Boolean(playback); },
    get loaded() { return Boolean(wave); },
    get currentTime() { return currentTime(); },
    play,
    pause,
    releaseOutput,
    load(recording, recordedHere) {
      wave = recording;
      shortBuffer = null;
      seek.max = recording.duration;
      status("recorded-title", recordedHere ? "この端末で録音した原音" : "録音ファイルの原音");
      display("recorded-handoff-hint", recordedHere);
      const gaps = $("recording-gaps-list");
      gaps.replaceChildren();
      $("recording-gaps").open = false;
      display("recording-gaps", Boolean(recording.gapCount));
      if (recording.gapCount) {
        status("recording-gaps-summary", "音切れの可能性がある箇所（" + recording.gapCount + "件）");
        const stamp = value => clock(value) + "." + String(Math.floor(value * 1000) % 1000).padStart(3, "0");
        for (const item of recording.gaps) {
          const row = document.createElement("li");
          row.textContent = stamp(item.from) + (item.to > item.from ? "〜" + stamp(item.to) : " 付近") +
            (item.discarded ? "（入力フレームを破棄）" : "（入力時刻の飛び）") +
            (item.stopped ? " この位置で録音停止" : "");
          gaps.append(row);
        }
        if (recording.gapCount > recording.gaps.length) {
          const row = document.createElement("li");
          row.textContent = "このほか " + (recording.gapCount - recording.gaps.length) + " 件";
          gaps.append(row);
        }
      }
      display("recorded-player", true);
      render();
    },
    clear() {
      releaseOutput();
      wave = null;
      $("recording-gaps-list").replaceChildren();
      status("recording-gaps-summary", "");
      display("recording-gaps", false);
      position = 0;
      seek.max = 0;
      status("recorded-status", "");
      display("recorded-player", false);
      render();
    }
  };
}
