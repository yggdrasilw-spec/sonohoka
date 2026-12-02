"use strict";

const Sansu3Explanations = (() => {
  const svgNS = "http://www.w3.org/2000/svg";
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const replay = { duration: 850, easing: "ease-in-out" };

  function mount(feedback, steps, label = "図をうごかして、解き方を見る") {
    const demo = document.createElement("details");
    demo.className = "solution-demo";
    demo.innerHTML = `
      <summary></summary>
      <div class="solution-scene"></div>
      <p class="solution-caption" role="status"></p>
      <div class="solution-controls">
        <button type="button" class="btn btn-outline btn-sm">まえ</button>
        <button type="button" class="btn btn-outline btn-sm">もう一度</button>
        <button type="button" class="btn btn-primary btn-sm">つぎ</button>
        <span class="solution-count"></span>
      </div>`;
    demo.querySelector("summary").textContent = label;
    const scene = demo.querySelector(".solution-scene");
    const caption = demo.querySelector(".solution-caption");
    const count = demo.querySelector(".solution-count");
    const [back, again, next] = demo.querySelectorAll("button");
    let index = 0;

    function render() {
      const step = steps[index];
      scene.innerHTML = step.svg;
      caption.textContent = step.caption;
      count.textContent = `${index + 1} / ${steps.length}`;
      back.disabled = index === 0;
      next.disabled = index === steps.length - 1;
      const figure = scene.querySelector("svg");
      if (!figure.hasAttribute("role")) {
        figure.setAttribute("role", "img");
        figure.setAttribute("aria-label", step.caption);
      }
      step.setup?.(figure);
      if (!reducedMotion.matches) step.play?.(figure);
    }
    demo.addEventListener("toggle", () => {
      if (demo.open) render();
      else scene.replaceChildren();
    });
    back.addEventListener("click", () => {
      index--;
      render();
      if (back.disabled) again.focus();
    });
    again.addEventListener("click", render);
    next.addEventListener("click", () => {
      index++;
      render();
      if (next.disabled) again.focus();
    });
    feedback.append(demo);
  }

  function drawLine(line) {
    const length = line.getTotalLength();
    line.animate([
      { strokeDasharray: `${length} ${length}`, strokeDashoffset: length },
      { strokeDasharray: `${length} ${length}`, strokeDashoffset: 0 }
    ], replay);
  }

  function written(a, b, sign) {
    const places = ["一", "十", "百", "千"];
    const digits = n => [...String(n)].reverse().map(Number);
    const top = digits(a), bottom = digits(b);
    const width = sign === "×" ? String(a * b).length : top.length;
    const x = i => 37 + (width - i - 1) * 48;
    const result = [];
    const adjustments = Array(width).fill(null);
    const subtracting = sign === "−";
    const multiplying = sign === "×";
    const baseTop = top.slice();
    const steps = [];

    function addStep(caption, column = -1) {
      const textRow = (values, y, fill, size) => values.map((value, i) => value == null ? "" :
        `<text x="${x(i)}" y="${y}" fill="${fill}" font-size="${size}"${y === 151 && i === column ? ' data-written-digit=""' : ''}>${value}</text>`).join("");
      steps.push({
        caption,
        svg: `<svg viewBox="0 0 ${width * 48 + 28} 163" style="--solution-width:${width * 48 + 28}px">
          ${column >= 0 ? `<rect x="${x(column) - 21}" y="29" width="42" height="128" rx="7" fill="#dbeafe"/>` : ""}
          <g text-anchor="middle" font-weight="800">
            ${textRow(places.slice(0, width), 22, "#475569", 14)}
            ${textRow(adjustments, 53, "#9a3412", 17)}
            ${textRow(baseTop, 83, "#172f52", 26)}
            ${subtracting ? adjustments.map((value, i) => value == null ? "" :
              `<path d="M ${x(i)-10} 86 l 20 -22" stroke="#9a3412" stroke-width="2"/>`).join("") : ""}
            <text x="11" y="115" fill="#172f52" font-size="22">${sign}</text>
            ${textRow(bottom, 115, "#172f52", 26)}
            <path d="M 6 123 H ${width * 48 + 16}" stroke="#172f52" stroke-width="2"/>
            ${textRow(result, 151, "#1d4ed8", 26)}
          </g>
        </svg>`,
        play: column < 0 ? undefined : figure => figure.querySelector("[data-written-digit]")?.animate(
          [{ opacity: 0, transform: "translateY(-8px)" }, { opacity: 1, transform: "none" }], replay)
      });
    }

    addStep(`位をそろえて ${a} と ${b} を書き、一の位から計算します。`);
    let carry = 0;
    for (let i = 0; i < top.length; i++) {
      const right = multiplying ? b : (bottom[i] ?? 0);
      const place = `${places[i]}の位`;
      if (subtracting) {
        let borrowed = "";
        if (top[i] < right) {
          let source = i + 1;
          while (top[source] === 0) source++;
          for (let j = source; j > i; j--) {
            top[j] -= 1;
            top[j - 1] += 10;
            adjustments[j] = top[j];
          }
          adjustments[i] = top[i];
          borrowed = source === i + 1
            ? `${places[source]}の位から1くり下げて、${place}を ${top[i]} にします。`
            : `${places[source]}の位から、間の位を通って順にくり下げ、${place}を ${top[i]} にします。`;
        }
        const value = top[i] - right;
        if (i < top.length - 1 || value) result[i] = value;
        addStep(`${borrowed}${place}は ${top[i]} − ${right} ＝ ${value}。${i === top.length - 1 && value === 0 ? "いちばん左の0は書きません。" : ""}`, i);
      } else {
        const current = top[i];
        const value = (multiplying ? current * right : current + right) + carry;
        const added = carry ? ` ＋ ${carry}` : "";
        carry = Math.floor(value / 10);
        result[i] = value % 10;
        if (carry && i < top.length - 1) adjustments[i + 1] = carry;
        if (carry && i === top.length - 1) result[i + 1] = carry;
        const record = carry && i < top.length - 1 ? `${result[i]}を書き、左の位に${carry}をくり上げます。` : "";
        addStep(`${place}は ${current} ${sign} ${right}${added} ＝ ${value}。${record}`, i);
      }
    }
    return steps;
  }

  function seconds(minutes, rest, fromSeconds) {
    const total = minutes * 60 + rest;
    const width = 270, left = 14, track = 242;
    const blocks = Array.from({ length: minutes }, (_, i) => ({ seconds: 60, start: i * 60 }));
    blocks.push({ seconds: rest, start: minutes * 60 });
    const early = fromSeconds ? "？秒" : `${rest}秒`;
    const segments = result => blocks.map(({ seconds, start }, i) => {
      const x = left + track * start / total;
      const size = track * seconds / total;
      const tail = i === minutes;
      const label = tail ? (result ? `${rest}秒` : early) : (fromSeconds && result ? "1分" : "60秒");
      return `<rect x="${x}" y="25" width="${size}" height="35" fill="${tail ? "#fef3c7" : "#dbeafe"}" stroke="#334155"/>
        <text x="${x + size / 2}" y="${tail ? 74 : 47}">${label}</text>`;
    }).join("");
    const figure = result => `<svg viewBox="0 0 ${width} 77" style="--solution-width:320px">
      <g text-anchor="middle" fill="#172f52" font-weight="800" font-size="11">${segments(result)}</g>
    </svg>`;
    return [
      { svg: figure(false), caption: "60秒が1分です。60秒のまとまりに分けて考えます。" },
      { svg: figure(true),
        caption: fromSeconds
          ? `${total} − 60 ＝ ${rest}。60秒は1分なので、答えは1分${rest}秒です。`
          : `${blocks.map(block => block.seconds).join(" ＋ ")} ＝ ${total}。答えは${total}秒です。`,
        play: svg => svg.querySelector("g").animate([{ opacity: 0.25 }, { opacity: 1 }], replay) }
    ];
  }

  function ballBox(svg, diameter, count, horizontal) {
    const x = 30, y = 32, size = 56;
    const line = (x1, y1, x2, y2) =>
      `<line data-ball-measure="" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#b91c1c" stroke-width="3"/>`;
    const bars = horizontal ? Array.from({ length: count }, (_, i) => {
      const start = x + i * size;
      return line(start + 2, y + size / 2, start + size - 2, y + size / 2);
    }).join("") : line(x + size / 2, y + 2, x + size / 2, y + size - 2);
    const diameterLabel = `<text x="${x + size / 2 + (horizontal ? 0 : 11)}" y="${y + size / 2 - 6}"
      text-anchor="${horizontal ? "middle" : "start"}" font-size="11" font-weight="800" fill="#9f1239">${diameter}cm</text>`;
    const length = horizontal ? diameter * count : diameter;
    const solved = svg.replace("？ cm", "？").replace(">？</text>", `>${length} cm</text>`);
    const final = horizontal ? `${diameter}cm が横に ${count}つ分。${diameter} × ${count} ＝ ${length} なので、箱の横は ${length}cm です。`
      : `箱のたてはボール1この直径と同じなので、${length}cm です。`;
    return [
      { svg: svg.replace("</svg>", `${bars}${diameterLabel}</svg>`), caption: "赤い線は、ボールのまん中を通る直径です。",
        play: figure => figure.querySelectorAll("[data-ball-measure]").forEach(drawLine) },
      { svg: solved.replace("</svg>", `${bars}${diameterLabel}</svg>`), caption: final }
    ];
  }

  function sphereCut(svg) {
    const face = `<svg viewBox="0 0 200 130" style="--solution-width:240px">
      <ellipse cx="100" cy="65" rx="44" ry="44" fill="#fde68a" stroke="#b91c1c" stroke-width="2" style="transform-box:fill-box;transform-origin:center"/>
    </svg>`;
    return [
      { svg, caption: "黄色い面が切り口です。ななめから見ると、細長く見えます。" },
      { svg: face, caption: "切り口を正面から見ると円です。切る場所を変えると円の大きさが変わります。",
        play: figure => figure.querySelector("ellipse").animate([{ transform: "scaleY(0.27)" }, { transform: "scaleY(1)" }], replay) }
    ];
  }

  function numberGroups(number) {
    const digits = String(number);
    return `<div class="big-number-groups">
      <div>万のまとまり<strong>${digits.slice(0, -4)}</strong></div>
      <div>万より小さい数<strong>${digits.slice(-4)}</strong></div>
    </div>`;
  }

  function placeTable(value) {
    const digits = String(value).padStart(8, " ");
    const places = ["千", "百", "十", "一"];
    const headings = [...places, ...places].map((place, i) =>
      `<th scope="col" aria-label="${place}${i < 4 ? "万" : ""}の位">${place}${i < 4 ? "<br>万" : ""}</th>`).join("");
    const cells = [...digits].map(digit => `<td>${digit}</td>`).join("");
    return `<table class="big-number-places">
      <caption>位取り表</caption>
      <thead><tr>${headings}</tr></thead>
      <tbody><tr>${cells}</tr></tbody>
    </table>`;
  }

  function numberLine(svg, start, ticks, x0, gap) {
    function mark(count) {
      const end = x0 + count * gap;
      return svg.replace("</svg>", `
        <path data-count-line d="M ${x0} 63 V 68 H ${end} V 63" fill="none" stroke="#1d4ed8" stroke-width="3"/>
        </svg>`);
    }
    return [
      { svg: mark(10), caption: `${start}から${start + 10000}までが10めもりなので、1めもりは1000です。` },
      { svg: mark(ticks), caption: `赤い矢印までは${ticks}めもり。1000ずつ${ticks}こ分進むので、${start} ＋ ${ticks * 1000} ＝ ${start + ticks * 1000} です。`,
        play: figure => drawLine(figure.querySelector("[data-count-line]")) }
    ];
  }

  // 「かけ算を わけよう」と同じ配列を分ける考え方で、問題のドットを動かす。
  function array(svg, first, second, groups, answer, vertical = false) {
    const [leftX, leftY, rightX, rightY] = vertical ? [0, -5, 0, 5] : [-6, 0, 6, 0];
    const split = figure => {
      for (const [i, part] of [...figure.querySelectorAll("[data-array-part]")].entries()) {
        const x = i === 0 ? leftX : rightX;
        const y = i === 0 ? leftY : rightY;
        part.animate([{ transform: `translate(${-x}px, ${-y}px)` }, { transform: "none" }], replay);
      }
      figure.querySelector("[data-array-cut]").animate([{ opacity: 0 }, { opacity: 1 }], replay);
    };
    return [
      { svg, setup(figure) {
          figure.querySelector("[data-array-cut]").setAttribute("visibility", "hidden");
          figure.querySelectorAll("[data-array-part]").forEach((part, i) => {
            part.setAttribute("transform", i === 0 ? `translate(${-leftX} ${-leftY})` : `translate(${-rightX} ${-rightY})`);
          });
        },
        caption: `ドットは、1つ分が${first + second}こで、${groups}つ分あります。` },
      { svg, play: split,
        caption: `1つ分を ${first}こ と ${second}こ に分けます。どちらも ${groups}つ分です。` },
      { svg, caption: `${first} × ${groups} ＋ ${second} × ${groups} ＝ ${(first + second) * groups}。□に入る数は ${answer} です。` }
    ];
  }

  // 「割り算の意味説明アニメ」の、同じ個数ずつ入れ、あまりを別に置く場面。
  function division(total, perGroup, { extra = false, group = "組", item = "こ", explanation = "" } = {}) {
    const full = Math.floor(total / perGroup);
    const left = total % perGroup;
    const ungrouped = Array.from({ length: total }, (_, i) => [24 + i % 15 * 20, 35 + Math.floor(i / 15) * 19]);
    function figure(grouped, includeExtra = false) {
      const plates = full + Number(includeExtra);
      const positions = grouped ? ungrouped.map((start, i) => {
        if (!includeExtra && i >= full * perGroup) {
          return [27 + (i - full * perGroup) * 13, 42 + Math.ceil(plates / 4) * 48];
        }
        const plate = Math.floor(i / perGroup);
        const spot = i % perGroup;
        return [24 + plate % 4 * 82 + spot % 5 * 12, 35 + Math.floor(plate / 4) * 48 + Math.floor(spot / 5) * 12];
      }) : ungrouped;
      const dishes = Array.from({ length: plates }, (_, i) =>
        `<rect x="${14 + i % 4 * 82}" y="${24 + Math.floor(i / 4) * 48}" width="70" height="34" rx="8"
          fill="${i === full ? "#fff3cd" : "#eff6ff"}" stroke="${i === full ? "#965505" : "#355f9b"}"/>`
      ).join("");
      const dots = positions.map(([x, y], i) => `<circle data-division-dot cx="${x}" cy="${y}" r="4.5"
        fill="${grouped && i >= full * perGroup ? "#9a4b09" : "#245aaa"}"/>`).join("");
      const title = grouped ? `${full}${group}に分けた図${left ? "とあまり" : ""}` : `全部で${total}${item}`;
      const height = Math.max(145, Math.ceil(plates / 4) * 48 + 61);
      return `<svg viewBox="0 0 340 ${height}" role="img" aria-label="${title}">
        ${grouped ? dishes : ""}${dots}
      </svg>`;
    }
    const steps = [
      { svg: figure(false), caption: `全部で ${total}${item} あります。` },
      { svg: figure(true),
        caption: `${perGroup}${item}ずつ分けると ${full}${group}${left ? `できて、${left}${item}あまります` : "でき、あまりはありません"}。`,
        play(svg) {
          svg.querySelectorAll("[data-division-dot]").forEach((dot, i) => {
            const [x, y] = ungrouped[i];
            dot.animate([{ transform: `translate(${x - dot.cx.baseVal.value}px,${y - dot.cy.baseVal.value}px)` },
              { transform: "none" }], replay);
          });
        } }
    ];
    if (left) {
      steps.push({ svg: figure(true, extra),
        caption: explanation || (extra ? `あまりも入れるので、もう1${group}。合わせて ${full + 1}${group} です。`
          : `あまりは ${perGroup}${item}に足りないので、${full}${group} です。`),
        play(svg) {
          if (!extra) return;
          const last = [...svg.querySelectorAll("rect")].at(-1);
          last.animate([{ opacity: 0 }, { opacity: 1 }], replay);
          svg.querySelectorAll("[data-division-dot]").forEach((dot, i) => {
            if (i < full * perGroup) return;
            const x = 27 + (i - full * perGroup) * 13;
            const y = 42 + Math.ceil(full / 4) * 48;
            dot.animate([{ transform: `translate(${x - dot.cx.baseVal.value}px,${y - dot.cy.baseVal.value}px)` },
              { transform: "none" }], replay);
          });
        } });
    }
    return steps;
  }

  function clock(renderClock, start, elapsed, findEnd = false) {
    const time = minutes => `${Math.floor(minutes / 60)}時${String(minutes % 60).padStart(2, "0")}分`;
    const svg = minutes => `<div style="--solution-width:174px">${renderClock(Math.floor(minutes / 60), minutes % 60, 174)}</div>`;
    const toHour = Math.min((60 - start % 60) % 60 || 60, elapsed);
    const middle = start + toHour, end = start + elapsed;
    const result = findEnd ? `終わる時刻は 午前${time(end)} です。` : `かかった時間は ${elapsed}分 です。`;
    const advance = (target, duration, caption) => ({
      svg: svg(target), caption,
      play(figure) {
        for (const [hand, degrees] of [[figure.querySelector('[data-clock-hand="hour"]'), duration / 2],
          [figure.querySelector('[data-clock-hand="minute"]'), duration * 6]]) {
          hand.animate([{ transform: `rotate(${-degrees}deg)`, transformOrigin: "70px 70px" },
            { transform: "rotate(0deg)", transformOrigin: "70px 70px" }], replay);
        }
      }
    });
    return [
      { svg: svg(start), caption: `はじめは 午前${time(start)} です。` },
      advance(middle, toHour, `${toHour}分進むと、午前${time(middle)}。${middle === end ? result : ""}`),
      ...(middle === end ? [] : [advance(end, end - middle,
        `さらに ${end - middle}分。合わせて ${toHour}＋${end - middle}＝${elapsed}分 進みます。${result}`)])
    ];
  }

  function rotatingCompass(figure, center, radius, start, sweep, animate) {
    if (typeof createConstructionCompass !== "function") return;
    const anchor = document.createElementNS(svgNS, "g");
    anchor.setAttribute("aria-hidden", "true");
    anchor.setAttribute("transform", `translate(${center.join(" ")})`);
    const arm = document.createElementNS(svgNS, "g");
    arm.setAttribute("transform", `rotate(${start + sweep})`);
    anchor.append(arm);
    figure.append(anchor);
    arm.innerHTML = createConstructionCompass(arm).draw([0, 0], 0, radius);
    if (!animate) return;
    const spin = document.createElementNS(svgNS, "animateTransform");
    for (const [key, value] of Object.entries({
      attributeName: "transform", type: "rotate", from: start, to: start + sweep,
      dur: "0.85s", fill: "freeze", begin: "indefinite"
    })) spin.setAttribute(key, value);
    arm.append(spin);
    spin.beginElement();
  }

  function needle(render, pattern) {
    const diagram = render(pattern, true)
      .replaceAll("compass-needle-", "solution-needle-")
      .replace(/viewBox="0 0 (\d+) (\d+)"/, (_, w, h) => `viewBox="-30 -30 ${+w + 60} ${+h + 60}"`);
    const start = Math.atan2(pattern.start[1], pattern.start[0]) * 180 / Math.PI;
    const label = "①②③④"[pattern.centerIndex];
    return [
      { svg: diagram, caption: `${label}から赤いカーブの両はしに線を引くと、縦も横も2マスです。` },
      { svg: diagram, caption: `${label}に針をさし、2マス分の開きを変えずに回すと、赤いカーブがかけます。`,
        setup(figure) {
          const { centerX, centerY, radius } = figure.dataset;
          rotatingCompass(figure, [+centerX, +centerY], +radius, start, 90, !reducedMotion.matches);
        },
        play(figure) {
          drawLine(figure.querySelector(".compass-arc"));
        } }
    ];
  }

  function bar(render, problem, difference) {
    return [
      { svg: render(problem, 0), caption: `0から${problem.scale * 5}までに5めもり。1めもりは ${problem.scale * 5} ÷ 5 ＝ ${problem.scale}${problem.unit} です。` },
      { svg: render(problem, 0), caption: `${difference[0]}と${difference[1]}の棒を見ます。${difference[2]} − ${difference[3]} ＝ ${problem.q2Ans}${problem.unit} のちがいです。` },
      { svg: render(problem, problem.editTargetTicks),
        caption: `${problem.editName}は ${problem.editTargetTicks * problem.scale}${problem.unit}。1めもりが ${problem.scale}${problem.unit} なので、${problem.editTargetTicks}めもりの高さまでのばします。`,
        play(svg) {
          const rect = svg.querySelector("[data-edit-bar]");
          rect.animate([{ transform: "scaleY(0)", transformBox: "fill-box", transformOrigin: "center bottom" },
            { transform: "scaleY(1)", transformBox: "fill-box", transformOrigin: "center bottom" }], replay);
        } }
    ];
  }

  function equalDistance(render, problem) {
    const svg = render(problem, true);
    const answer = problem.targets.find(target => target.ok);
    return [
      { svg, setup: figure => figure.querySelector("[data-distance-circle]").remove(),
        caption: "ひろばに針をさし、鉛筆の先が大木にとどくまで開きます。" },
      { svg, caption: `開きを変えずに円をかきます。大木と同じきょりにあるのは、円の上に重なる「${answer.label}」です。`,
        play: figure => drawLine(figure.querySelector("[data-distance-circle]")) }
    ];
  }

  function route(render, problem) {
    const svg = render(problem, true, true);
    const captions = [
      "アの道の、駅からまがり角までの長さを、直線のスタートにうつします。",
      "アの道の、まがり角から家までの長さを、さっきの線の続きにうつします。",
      "イの道も、駅からまがり角までの長さを、同じスタートにうつします。",
      "イの道の、まがり角から家までの長さをうつします。右のはしをくらべると、アの道が長いです。"
    ];
    return captions.map((caption, i) => ({
      svg, caption,
      setup(figure) {
        figure.querySelectorAll("[data-route-piece]").forEach(piece => {
          if (+piece.getAttribute("data-route-piece") > i + 1) piece.remove();
        });
        const points = i < 2 ? problem.pathA : problem.pathB;
        const j = i % 2;
        const active = document.createElementNS(svgNS, "line");
        const [a, b] = points.slice(j, j + 2);
        for (const [key, value] of Object.entries({
          x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: "#faad2d", "stroke-width": 3, "stroke-dasharray": "4 4"
        })) active.setAttribute(key, value);
        figure.append(active);
      },
      play(figure) {
        const segment = figure.querySelector(`line[data-route-piece="${i + 1}"]`);
        const { x1, y1 } = segment;
        rotatingCompass(figure, [x1.baseVal.value, y1.baseVal.value], segment.getTotalLength(), 24, -24, true);
        drawLine(segment);
      }
    }));
  }

  return { mount, written, seconds, ballBox, sphereCut, numberGroups, placeTable, numberLine, array, division, clock, needle, bar, equalDistance, route };
})();
