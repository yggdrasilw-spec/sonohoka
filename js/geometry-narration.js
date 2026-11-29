"use strict";

window.createGeometryNarration = function (lesson, instruction, assetVersion = "") {
  const recordings = new Set(window.GEOMETRY_RECORDINGS?.[lesson] || []);
  const directory = lesson === "para" ? "parallelogram-narration" : "rhombus-narration";
  const assetQuery = assetVersion ? `?v=${encodeURIComponent(assetVersion)}` : "";
  const read = document.getElementById("read-instruction");
  const toggle = document.getElementById("toggle-narration");
  const audio = new Audio();
  const queue = [];
  let enabled = true;
  let playing = false;
  let version = 0;

  function stop() {
    version++;
    queue.length = 0;
    playing = false;
    audio.onended = audio.onerror = null;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }

  function next() {
    const id = queue.shift();
    if (!id) {
      playing = false;
      return;
    }
    playing = true;
    const current = ++version;
    function finish() {
      if (current !== version) return;
      version++;
      audio.onended = audio.onerror = null;
      next();
    }
    audio.onended = () => { if (audio.ended) finish(); };
    audio.onerror = () => { if (audio.error) finish(); };
    audio.src = `media/${directory}/${id}.mp3${assetQuery}`;
    audio.play().catch(finish);
  }

  function play(ids, append = false) {
    if (!enabled) return;
    if (!append) stop();
    const requested = Array.isArray(ids) ? ids : [ids];
    for (const id of requested) {
      const full = `${lesson}-${id}`;
      if (recordings.has(full)) queue.push(full);
    }
    if (!playing && queue.length) next();
  }

  read.addEventListener("click", () => play(instruction()));
  toggle.addEventListener("click", () => {
    enabled = !enabled;
    toggle.textContent = `音声 ${enabled ? "ON" : "OFF"}`;
    toggle.setAttribute("aria-pressed", String(enabled));
    read.disabled = !enabled;
    if (!enabled) stop();
  });
  if (recordings.size) read.parentElement.hidden = false;
  addEventListener("pagehide", stop);

  return { play, stop };
};
