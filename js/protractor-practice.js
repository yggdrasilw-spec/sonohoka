
"use strict";

function wireProtractor(section, model) {
  const element = suffix => document.getElementById(section + "-" + suffix);
  const stage = element("stage");
  const tool = element("protractor");
  const form = element("read-form");
  const status = element("read-status");
  const help = element("move-help");
  let practice = false;
  let pointer = null;

  function redrawViewport() {
    if (!matchMedia("(max-width:760px)").matches) {
      stage.setAttribute("viewBox", "0 0 800 550");
      stage.style.removeProperty("--diagram-ratio");
      return;
    }
    const {x, y} = model.vertex();
    const position = model.position();
    let view = [x - 208, y - 208, 416, 416];
    if (model.step() <= 1) {
      const left = Math.min(x - 72, position.x - 194);
      const right = Math.max(x + 100, position.x + 194);
      const top = Math.min(y - 125, position.y - 194);
      const bottom = Math.max(y + 100, position.y + 35);
      view = [left, top, right - left, bottom - top];
    }
    stage.setAttribute("viewBox", view.join(" "));
    stage.style.setProperty("--diagram-ratio", view[2] + "/" + view[3]);
  }

  function refresh() {
    const step = model.step();
    const controls = element("move-controls");
    const active = document.activeElement;
    controls.hidden = step !== 1 && step !== 2;
    controls.querySelectorAll("button").forEach(button => {
      const turns = !!button.dataset.turn;
      button.hidden = step === 1 ? turns : !turns;
    });
    stage.setAttribute("aria-label", step === 2
      ? "分度器。左右の矢印キーで回して、辺と0の線を合わせる"
      : "分度器。矢印キーで動かして、中心と角の頂点を合わせる");
    help.textContent = step === 1 ? "分度器をつかむか、矢印で動かそう。"
      : step === 2 ? "分度器をつかんで回すか、回すボタンを使おう。" : "";
    redrawViewport();
    if (controls.contains(active) && (controls.hidden || active.hidden)) {
      const next = step === 2 ? controls.querySelector("button[data-turn]")
        : form.hidden ? element("retry") : form.querySelector("select");
      next.focus();
    }
  }

  function reset() {
    release();
    form.hidden = true;
    form.reset();
    status.textContent = "";
    refresh();
  }

  function release() {
    if (!pointer) return;
    const {id} = pointer;
    pointer = null;
    if (stage.hasPointerCapture(id)) stage.releasePointerCapture(id);
  }

  function alignPosition(x, y) {
    const position = model.position();
    const vertex = model.vertex();
    position.x = Math.min(790, Math.max(10, x));
    position.y = Math.min(540, Math.max(10, y));
    if (Math.hypot(position.x - vertex.x, position.y - vertex.y) < 25) {
      Object.assign(position, vertex);
      release();
      model.setStep(2);
      element("instruction").textContent = "Step 2: 分度器を回し、辺に0°の線を合わせよう。";
      element("sub-instruction").textContent = "右と左、どちらの辺からでも測れます。";
      element("rot-guide-ui").style.display = "block";
      model.draw();
      refresh();
      return;
    }
    model.draw();
  }

  function alignRotation(angle) {
    const position = model.position();
    const {targetRight, targetLeft} = model.targets();
    const right = Math.abs(model.diff(angle, targetRight));
    const left = Math.abs(model.diff(angle, targetLeft));
    if (Math.min(right, left) >= 5) {
      position.rot = angle;
      model.draw();
      return;
    }
    const inner = right <= left;
    position.rot = inner ? targetRight : targetLeft;
    model.setPattern(inner ? "A" : "C");
    model.draw();
    release();
    if (!practice) {
      model.demonstrate();
      refresh();
      return;
    }
    model.setStep(3);
    element("rot-guide-ui").style.display = "none";
    element("instruction").textContent = "Step 3: 0°から目盛りを読もう。";
    element("sub-instruction").textContent = "辺と重ねた0°から、同じ列の目盛りをたどります。";
    form.hidden = false;
    form.querySelector("legend").textContent = model.extended()
      ? "分度器で測った部分は 何度？" : "角の大きさは 何度？";
    refresh();
  }

  function keyMove(dx, dy, amount) {
    const position = model.position();
    if (model.step() === 1) alignPosition(position.x + dx * amount, position.y + dy * amount);
    else if (model.step() === 2 && dx) alignRotation(position.rot + dx * (amount === 30 ? 15 : 5));
  }

  function point(e) {
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(stage.getScreenCTM().inverse());
  }

  stage.addEventListener("pointerdown", e => {
    if (pointer || (model.step() !== 1 && model.step() !== 2) ||
        e.button !== 0 || !tool.contains(e.target)) return;
    const {x, y} = point(e);
    const position = model.position();
    const vertex = model.vertex();
    if (model.step() === 2 && Math.hypot(x - vertex.x, y - vertex.y) < 15) return;
    pointer = {
      id: e.pointerId,
      x: x - position.x,
      y: y - position.y,
      a: Math.atan2(y - vertex.y, x - vertex.x) * 180 / Math.PI - position.rot
    };
    e.preventDefault();
    stage.setPointerCapture(e.pointerId);
    model.clearGuide();
  });
  stage.addEventListener("pointermove", e => {
    if (pointer?.id !== e.pointerId) return;
    const {x, y} = point(e);
    const vertex = model.vertex();
    if (model.step() === 1) alignPosition(x - pointer.x, y - pointer.y);
    else if (model.step() === 2 && Math.hypot(x - vertex.x, y - vertex.y) >= 15) {
      alignRotation(Math.atan2(y - vertex.y, x - vertex.x) * 180 / Math.PI - pointer.a);
    }
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(type => {
    stage.addEventListener(type, e => {
      if (pointer?.id === e.pointerId) release();
    });
  });

  stage.addEventListener("keydown", e => {
    const direction = {ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1]}[e.key];
    if (!direction || (model.step() !== 1 && model.step() !== 2)) return;
    e.preventDefault();
    const before = model.step();
    keyMove(...direction, e.shiftKey ? 30 : 10);
    if (before === 2 && !form.hidden) form.querySelector("select").focus();
  });
  element("move-controls").addEventListener("click", e => {
    const button = e.target.closest("button[data-delta],button[data-turn]");
    if (!button) return;
    if (button.dataset.delta) keyMove(...button.dataset.delta.split(",").map(Number), 10);
    else keyMove(Number(button.dataset.turn), 0, 10);
  });

  for (const button of element("modes").querySelectorAll("button")) {
    button.addEventListener("click", () => {
      const next = button.dataset.mode === "practice";
      if (next === practice) return;
      practice = next;
      for (const choice of element("modes").querySelectorAll("button")) {
        choice.setAttribute("aria-pressed", String(choice === button));
      }
      element("teacher-controls").hidden = practice;
      model.startMode(practice);
    });
  }

  form.addEventListener("submit", e => {
    e.preventDefault();
    const selected = form.querySelector("select").value;
    const raw = form.querySelector("input").value.normalize("NFKC").trim();
    if (!selected) {
      status.textContent = "辺と重ねた0°が内側か外側か、選んでね。";
      return;
    }
    if (!/^\d{1,3}$/.test(raw) || Number(raw) < 1 || Number(raw) > 180) {
      status.textContent = "角度を1〜180の整数で入れてね。";
      return;
    }
    if (selected !== model.pattern()) {
      status.textContent = "辺と重ねた0°を見て、内側と外側を選び直そう。";
      return;
    }
    if (Number(raw) !== model.readAngle()) {
      status.textContent = "0°から同じ列をたどって、もう一方の辺の目盛りを見直そう。";
      return;
    }
    const extended = model.extended();
    form.hidden = true;
    if (extended) {
      model.demonstrate();
    } else {
      element("instruction").textContent = "辺に合わせた0°から、同じ列を読めたね。";
      element("sub-instruction").textContent = "";
    }
    element("retry").focus({preventScroll:true});
    status.textContent = extended ? "正解！" : "正解！ " + Number(raw) + "°です。";
  });

  window.addEventListener("resize", () => {
    if (stage.getClientRects().length) redrawViewport();
  });
  return {reset, refresh, release};
}
