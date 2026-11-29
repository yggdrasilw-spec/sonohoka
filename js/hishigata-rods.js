"use strict";

const rodWorkshop = (() => {
  const svg = document.getElementById("diagram");
  const layer = document.getElementById("rods");
  const slider = document.getElementById("rod-tilt");
  const status = document.getElementById("rod-progress");
  const example = document.getElementById("rod-example");
  const colors = ["#a64e2d", "#217869", "#345d9d", "#855389"];
  const length = 112;
  const threshold = 22;
  const min = Number(slider.min);
  const max = Number(slider.max);
  const rad = Math.PI / 180;
  const frame = [[193, 99], [137, 99 + length * Math.sin(60 * rad)], [249, 99 + length * Math.sin(60 * rad)], [305, 99]];
  const offsets = [[-44, -8], [0, 43], [44, 8], [0, -51]];
  const allTips = Array.from({ length: 8 }, (_, index) => index);
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const dist = (a, b) => Math.hypot(...sub(a, b));
  const dir = ([x, y]) => Math.atan2(y, x) / rad;
  const polar = (size, angle) => [size * Math.cos(angle * rad), size * Math.sin(angle * rad)];
  const which = (tip) => tip >> 1;
  const clamp = (n, low, high) => Math.max(low, Math.min(high, n));

  let tips, links, closed, angle, drag, exampleStep;
  let active = false;

  const circle = ([x, y], radius, cls, data = "") =>
    `<circle cx="${x}" cy="${y}" r="${radius}" class="${cls}" ${data}/>`;
  const stripe = (cls) => `<line x1="0" y1="0" x2="${length}" y2="0" class="${cls}"/>`;
  // Keep each group in the DOM while drawing so keyboard focus follows the same stick.
  layer.innerHTML = `<g id="rod-field"></g>${colors.map((color, index) =>
    `<g class="rod" data-rod="${index}" style="--stick:${color}" tabindex="-1" role="group" aria-label="棒 ${index + 1}">
      ${stripe("rod-outline")}${stripe("rod-stick")}${stripe("rod-hitbox")}
      ${circle([0, 0], 6, "rod-end")}${circle([length, 0], 6, "rod-end")}
      ${circle([0, 0], 17, "rod-end-target", `data-tip="${index * 2}"`)}
      ${circle([length, 0], 17, "rod-end-target", `data-tip="${index * 2 + 1}"`)}
    </g>`).join("")}<g id="rod-overlay"></g>`;
  const rods = [...layer.querySelectorAll(".rod")];
  const field = layer.querySelector("#rod-field");
  const overlay = layer.querySelector("#rod-overlay");

  function reset() {
    tips = allTips.map((tip) => add(frame[(which(tip) + tip % 2) % 4], offsets[which(tip)]));
    links = Array(8).fill(null);
    closed = null;
    drag = null;
    angle = 60;
    exampleStep = 0;
    announce();
    render();
  }

  function setLink(a, b) {
    links[a] = b;
    links[b] = a;
  }

  function component(rod) {
    const group = new Set([rod]);
    for (const member of group) {
      for (const end of [member * 2, member * 2 + 1]) {
        if (links[end] !== null) group.add(which(links[end]));
      }
    }
    return allTips.filter((tip) => group.has(which(tip)));
  }

  function path(start) {
    const ordered = [];
    for (let first = start; first !== null; first = links[first ^ 1]) {
      ordered.push(first);
    }
    return ordered;
  }

  function nearestJoint(members) {
    const open = allTips.filter((tip) => links[tip] === null);
    let closest = null;
    for (const moving of open.filter((tip) => members.includes(tip))) {
      for (const still of open.filter((tip) => !members.includes(tip))) {
        const distance = dist(tips[moving], tips[still]);
        if (distance < threshold && (!closest || distance < closest.distance)) {
          closest = { moving, still, distance };
        }
      }
    }
    return closest;
  }

  function closure(members) {
    if (members.length !== 8) return null;
    const start = members.find((tip) => links[tip] === null);
    const chain = path(start);
    const [a, b, c, d] = chain;
    const finish = d ^ 1;
    // The fourth vertex is the vector sum of the two adjacent vertices minus the opposite vertex.
    const corner = sub(add(tips[b], tips[d]), tips[c]);
    if (Math.max(dist(tips[a], corner), dist(tips[finish], corner)) >= threshold) return null;
    const u = sub(tips[b], tips[c]);
    const v = sub(tips[d], tips[c]);
    const cosine = (u[0] * v[0] + u[1] * v[1]) / (length * length);
    const degrees = 180 - Math.acos(clamp(cosine, -1, 1)) / rad;
    if (degrees < min - 1e-8 || degrees > max + 1e-8) return null;
    return { chain, corner, degrees, finish };
  }

  function connect(rod) {
    let members = component(rod);
    const joint = nearestJoint(members);
    if (joint) {
      const shift = sub(tips[joint.still], tips[joint.moving]);
      members.forEach((tip) => { tips[tip] = add(tips[tip], shift); });
      setLink(joint.moving, joint.still);
      members = component(rod);
    }
    const match = closure(members);
    if (match) {
      const { chain, corner, degrees, finish } = match;
      tips[chain[0]] = tips[finish] = corner;
      setLink(chain[0], finish);
      closed = chain;
      angle = clamp(Math.round(degrees), min, max);
    }
    announce();
    if (closed && document.activeElement?.closest(".rod")) slider.focus({ preventScroll: true });
  }

  function closedPoints() {
    const bottomLeft = [184, 229];
    const lean = polar(length, -angle);
    const bottomRight = add(bottomLeft, [length, 0]);
    return [add(bottomLeft, lean), bottomLeft, bottomRight, add(bottomRight, lean)];
  }

  function render() {
    layer.style.display = active ? "" : "none";
    document.getElementById("rod-shape-control").hidden = !active || !closed;
    if (!active) return;
    if (closed) {
      const points = closedPoints();
      closed.forEach((tip, index) => {
        tips[tip] = points[index];
        tips[tip ^ 1] = points[(index + 1) % 4];
      });
      field.innerHTML = `<polygon class="rod-fill" points="${points.join(" ")}"/>`;
      overlay.innerHTML = points.map((point, index) => index % 3 === 0
        ? circle(point, 10, "rod-handle", `data-corner="${index}"`)
        : circle(point, 6, "rod-linked")).join("") +
        `<text x="184" y="258" class="rod-angle">${angle}°</text>`;
    } else {
      field.innerHTML = "";
      const linked = allTips.filter((tip) => links[tip] !== null && tip < links[tip]);
      let near = "";
      if (drag && drag.rod !== undefined) {
        const members = component(drag.rod);
        const joint = nearestJoint(members);
        const match = closure(members);
        if (joint) near = circle(tips[joint.still], 13, "rod-near");
        if (match) near = circle(match.corner, 13, "rod-near");
      }
      overlay.innerHTML = linked.map((tip) => circle(tips[tip], 6, "rod-linked")).join("") + near;
    }
    rods.forEach((rod, index) => {
      const [a, b] = [tips[index * 2], tips[index * 2 + 1]];
      rod.setAttribute("transform", `translate(${a.join(" ")}) rotate(${dir(sub(b, a))})`);
      rod.setAttribute("tabindex", closed ? "-1" : "0");
    });
    svg.querySelector("desc").textContent = closed
      ? `4本の等しい棒をつないだひし形。左下の角は${angle}度です。`
      : `長さが等しい4本の棒。先と先が${links.filter((tip) => tip !== null).length / 2}か所つながっています。`;
  }

  let narrate = () => {};
  let lastSpoken = null;

  function speakProgress(clip) {
    if (!clip) lastSpoken = null;
    else if (active && clip !== lastSpoken) {
      lastSpoken = clip;
      narrate(clip);
    }
  }

  function announce(speak = true) {
    example.hidden = Boolean(closed);
    example.textContent = exampleStep ? "見本の 次の先を つなぐ" : "つなぎ方の見本";
    if (closed) {
      status.textContent = angle === 90
        ? "4つの角が直角！ 正方形も、4つの辺が等しいひし形です。"
        : angle <= 25 || angle >= 155
          ? "こんなに細くても、4つの辺が等しいから ひし形です。"
          : "4本で輪ができたよ。どの辺も同じ長さだから、ひし形です。上の丸いつなぎ目を 動かしてみよう。";
      if (speak) speakProgress(angle === 90 ? "rods-square" : angle <= 25 || angle >= 155 ? "rods-thin" : "rods-complete");
      return;
    }
    const count = links.filter((tip) => tip !== null).length / 2;
    status.textContent = `${count} / 4 か所 つながったよ。` +
      (count === 3 ? "最後の2つの先を 近づけよう。棒が重ならないように 動かしてみてね。" : "");
    if (speak) speakProgress([null, "rods-connected-1", "rods-connected-2", "rods-last"][count]);
  }

  function deform(value, speak = false) {
    angle = clamp(Math.round(value), min, max);
    slider.value = angle;
    document.getElementById("rod-tilt-value").textContent = `${angle}°`;
    announce(speak);
    render();
  }

  function point(event) {
    const point = new DOMPoint(event.clientX, event.clientY);
    const local = point.matrixTransform(svg.getScreenCTM().inverse());
    return [local.x, local.y];
  }

  function translate(members, snapshot, [dx, dy]) {
    const xs = members.map((tip) => snapshot[tip][0]);
    const ys = members.map((tip) => snapshot[tip][1]);
    const shift = [clamp(dx, 18 - Math.min(...xs), 462 - Math.max(...xs)),
      clamp(dy, 18 - Math.min(...ys), 310 - Math.max(...ys))];
    members.forEach((tip) => { tips[tip] = add(snapshot[tip], shift); });
  }

  function pivot(tip, value) {
    const end = add(tips[tip ^ 1], polar(length, value));
    if (end[0] >= 18 && end[0] <= 462 && end[1] >= 18 && end[1] <= 310) tips[tip] = end;
  }

  svg.addEventListener("pointerdown", (event) => {
    if (!active || drag || event.button !== 0) return;
    if (closed && event.target.hasAttribute("data-corner")) {
      const index = Number(event.target.dataset.corner);
      drag = { id: event.pointerId, anchor: closedPoints()[index === 0 ? 1 : 2], angle };
    } else if (!closed) {
      const group = event.target.closest(".rod");
      if (!group) return;
      const rod = Number(group.dataset.rod);
      const tip = event.target.hasAttribute("data-tip") ? Number(event.target.dataset.tip) : null;
      drag = { id: event.pointerId, rod, pivotTip: tip !== null && links[tip] === null ? tip : null,
        start: point(event), snapshot: [...tips] };
      exampleStep = 0;
      group.focus({ preventScroll: true });
    } else return;
    event.preventDefault();
    svg.setPointerCapture(event.pointerId);
  });

  svg.addEventListener("pointermove", (event) => {
    if (drag?.id !== event.pointerId) return;
    const cursor = point(event);
    if (closed) {
      const delta = sub(cursor, drag.anchor);
      if (Math.hypot(...delta) > 5) {
        const degrees = -dir(delta);
        deform(Math.abs(degrees - 90) <= 2 ? 90 : degrees);
      }
    } else {
      const { rod, pivotTip, start, snapshot } = drag;
      if (pivotTip !== null) pivot(pivotTip, dir(sub(cursor, tips[pivotTip ^ 1])));
      else translate(component(rod), snapshot, sub(cursor, start));
      render();
    }
  });

  function endDrag(event, cancelled = false) {
    if (drag?.id !== event.pointerId) return;
    const held = drag;
    drag = null;
    if (cancelled) {
      if (closed) deform(held.angle);
      else tips = held.snapshot;
    } else if (!closed) {
      connect(held.rod);
      if (closed) deform(angle);
    } else announce();
    render();
  }
  svg.addEventListener("pointerup", endDrag);
  svg.addEventListener("pointercancel", (event) => endDrag(event, true));
  svg.addEventListener("lostpointercapture", (event) => endDrag(event, true));

  const arrows = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] };
  rods.forEach((rod, index) => rod.addEventListener("keydown", (event) => {
    if (!active || closed || drag || event.altKey || event.metaKey || event.ctrlKey) return;
    const shift = arrows[event.key];
    if (!shift && event.key !== "Enter") return;
    event.preventDefault();
    exampleStep = 0;
    if (!shift) {
      connect(index);
      if (closed) slider.focus({ preventScroll: true });
    } else if (event.shiftKey && shift[0]) {
      const free = [index * 2 + 1, index * 2].find((tip) => links[tip] === null);
      if (free !== undefined) pivot(free, dir(sub(tips[free], tips[free ^ 1])) + shift[0]);
    } else translate(component(index), [...tips], shift);
    if (closed) deform(angle);
    else render();
  }));

  example.addEventListener("click", () => {
    if (drag) return;
    if (!exampleStep) reset();
    const index = exampleStep++;
    for (const rod of [index, (index + 1) % 4]) {
      tips[rod * 2] = frame[rod];
      tips[rod * 2 + 1] = frame[(rod + 1) % 4];
    }
    setLink(index * 2 + 1, ((index + 1) % 4) * 2);
    if (exampleStep === 4) {
      closed = [0, 2, 4, 6];
      deform(60, true);
      slider.focus({ preventScroll: true });
    } else {
      announce();
      render();
    }
  });
  document.getElementById("rod-reset").addEventListener("click", reset);
  slider.addEventListener("input", () => deform(Number(slider.value)));
  slider.addEventListener("change", () => announce());
  reset();
  return {
    reset,
    onNarration(listener) { narrate = listener; },
    show(visible) {
      active = visible;
      if (!active && drag) {
        if (closed) angle = drag.angle;
        else tips = drag.snapshot;
        drag = null;
      }
      svg.classList.toggle("workshop", active);
      svg.setAttribute("role", active ? "group" : "img");
      render();
      if (active && closed) deform(angle);
    },
  };
})();
