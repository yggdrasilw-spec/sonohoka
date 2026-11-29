(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const diagram = $("diagram");
  const tool = $("tool");
  const compassCanvas = $("compass-canvas");
  const methods = [...document.querySelectorAll("[data-method]")];
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const unit = 25;
  const start = [72, 247];
  const routes = [
    { name: "赤", cls: "red", color: "#b52e39", points: [start, [142.5, 153], [218.5, 210], [350.5, 111]], row: 335 },
    { name: "青", cls: "blue", color: "#205d9d", points: [start, [432, 247]], row: 384 },
  ];
  const edges = routes.flatMap((route) => {
    let copied = 0;
    return route.points.slice(1).map((b, index) => {
      const a = route.points[index];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const span = Math.hypot(dx, dy);
      const edge = {
        route, a, b, span, index, mm: Math.round(span * 10 / unit), degrees: Math.atan2(dy, dx) * 180 / Math.PI,
        target: [start[0] + copied, route.row],
      };
      copied += span;
      return edge;
    });
  });
  // 長さの計算は mm 単位の整数で行い、表示するときに cm と mm に分ける。
  const totals = routes.map((route) => edges.filter((edge) => edge.route === route)
    .reduce((sum, edge) => sum + edge.mm, 0));
  const redRemainders = edges.filter((edge) => edge.route === routes[0])
    .reduce((sum, edge) => sum + edge.mm % 10, 0);
  const formatLength = (mm) => {
    const cm = Math.floor(mm / 10);
    const rest = mm % 10;
    return [cm ? `${cm}\u00a0cm` : "", rest ? `${rest}\u00a0mm` : ""].filter(Boolean).join("\u00a0") || "0\u00a0mm";
  };
  const winner = routes[totals.indexOf(Math.max(...totals))];
  const swing = (edge) => Math.min(12, 1600 / edge.span);
  const mix = (a, b, t) => a + (b - a) * t;
  const pointBetween = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
  const polar = (r, deg) => [r * Math.cos(deg * Math.PI / 180), r * Math.sin(deg * Math.PI / 180)];
  const offset = ([x, y], [dx, dy]) => [x + dx, y + dy];
  const point = ([x, y]) => `${x} ${y}`;
  const line = (a, b, attrs) => `<path d="M${point(a)} L${point(b)}" ${attrs}/>`;
  const dot = ([x, y], r, attrs) => `<circle cx="${x}" cy="${y}" r="${r}" ${attrs}/>`;
  const label = ([x, y], text, cls) => `<text x="${x}" y="${y}" class="${cls}" text-anchor="middle">${text}</text>`;

  $("roads").innerHTML = routes.map((route) => {
    const path = `<polyline points="${route.points.map(point).join(" ")}" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
    return `${path} stroke="#bccab6" stroke-width="24"/>${path} stroke="#fffdf2" stroke-width="20"/>
      ${path} stroke="${route.color}" stroke-width="5"/>
      ${route.points.slice(1).map((p) => dot(p, 4, `fill="#fff" stroke="${route.color}" stroke-width="2.5"`)).join("")}`;
  }).join("") + dot(start, 5.5, 'fill="#294638" stroke="#fff" stroke-width="2"');

  let compass3d;
  let currentCompassPose;

  function setupCompassRenderer() {
    if (typeof THREE === "undefined" || typeof createCompassModel !== "function") return null;
    const options = { alpha: true, antialias: true };
    try {
      const context = compassCanvas.getContext("webgl2", options) || compassCanvas.getContext("webgl", options);
      if (!context) return null;
      const renderer = new THREE.WebGLRenderer({ canvas: compassCanvas, context, ...options });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xffffff, 0x8fa0b8, .8));
      const sunlight = new THREE.DirectionalLight(0xffffff, .55);
      sunlight.position.set(-14, 32, 16);
      scene.add(sunlight);
      const model = createCompassModel(THREE);
      scene.add(model.group);

      // 真上からの平行投影で、用紙面の XZ 座標を SVG の座標に一致させる。
      const { width, height } = diagram.viewBox.baseVal;
      const worldWidth = width / unit;
      const worldHeight = height / unit;
      const camera = new THREE.OrthographicCamera(-worldWidth / 2, worldWidth / 2, worldHeight / 2, -worldHeight / 2, .5, 100);
      camera.position.set(worldWidth / 2, 50, worldHeight / 2);
      camera.up.set(0, 0, -1);
      camera.lookAt(worldWidth / 2, 0, worldHeight / 2);
      let screenWidth = 0;
      let screenHeight = 0;
      return function draw([x, y], rotation, span, lift) {
        if (context.isContextLost()) return false;
        compassCanvas.hidden = false;
        if (screenWidth !== compassCanvas.clientWidth || screenHeight !== compassCanvas.clientHeight) {
          screenWidth = compassCanvas.clientWidth;
          screenHeight = compassCanvas.clientHeight;
          renderer.setSize(screenWidth, screenHeight, false);
        }
        model.pose(x / unit, y / unit, span / unit, rotation * Math.PI / 180, -26, lift);
        // 真上からでも持ち上げたことが見えるように、影から少し離す。
        compassCanvas.style.transform = `translateY(${-12 * lift / height * 100}%)`;
        renderer.render(scene, camera);
        return true;
      };
    } catch {
      return null;
    }
  }

  function redrawCompass() {
    if (currentCompassPose) compassPose(...currentCompassPose);
  }
  const compassResize = new ResizeObserver(redrawCompass);
  compassResize.observe(diagram);
  for (const event of ["webglcontextlost", "webglcontextrestored"]) {
    compassCanvas.addEventListener(event, () => requestAnimationFrame(redrawCompass));
  }

  function compassPose(center, rotation, span, lift = 0) {
    currentCompassPose = [center, rotation, span, lift];
    if (compass3d === undefined) compass3d = setupCompassRenderer();
    const bend = Math.sqrt(208 ** 2 - (span / 2) ** 2);
    const y = -bend * .49;
    const x = span / 2;
    const transform = `translate(${point(center)}) rotate(${rotation})`;
    const shadow = lift ? `<path d="M0 2 L${x} ${y + 9} L${span} 2" fill="none" stroke="#21372e" stroke-width="7" opacity="${.15 * lift}"/>` : "";
    if (compass3d?.(center, rotation, span, lift)) {
      tool.innerHTML = shadow ? `<g transform="${transform}">${shadow}</g>` : "";
      return;
    }

    // WebGL が使えない環境では同じ端点をもつ SVG のコンパスを表示する。
    compassCanvas.hidden = true;
    const needle = pointBetween([0, 0], [x, y], .18);
    const pencil = pointBetween([span, 0], [x, y], .25);
    tool.innerHTML = `<g transform="${transform}">
      ${shadow}
      <g transform="translate(0 ${-12 * lift})">
        <path d="M0 0 L${x} ${y} L${span} 0" fill="none" stroke="#243952" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M${point(needle)} L${x} ${y} L${point(pencil)}" fill="none" stroke="#407ab8" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
        ${line(pointBetween([span, 0], [x, y], .09), pencil, 'stroke="#247255" stroke-width="8" stroke-linecap="round"')}
        ${line([x, y - 13], [x, y - 4], 'stroke="#243952" stroke-width="7" stroke-linecap="round"')}
        ${dot([x, y], 6, 'fill="#dfedf7" stroke="#243952" stroke-width="2"')}
        ${dot([0, 0], 2.6, 'fill="#26364a"')}
        ${dot([span, 0], 2.6, 'fill="#26364a"')}
      </g>
    </g>`;
  }

  // monosashi/index.html の plasticRulerSvg と buildPlasticRulerSvg を15cmに縮めて使用。
  function buildRuler() {
    const pxPerMm = 17;
    const margin = 102;
    const totalMm = 150;
    const width = 2 * margin + totalMm * pxPerMm;
    const height = 240;
    const ticks = [];
    for (let mm = 0; mm <= totalMm; mm++) {
      const x = margin + mm * pxPerMm;
      const isCm = mm % 10 === 0;
      const tickHeight = mm === 0 ? height : isCm ? 66 : mm % 5 === 0 ? 40 : 28;
      ticks.push(line([x, 0], [x, tickHeight], `stroke="#1a5276" stroke-width="${isCm ? 6 : 4}" stroke-linecap="square"`));
      if (isCm) ticks.push(label([x, 121], mm / 10, "ruler-number"));
    }
    const scale = unit / (10 * pxPerMm);
    return `<g transform="scale(${scale}) translate(-${margin} 0)">
      <defs><clipPath id="plasticRulerClip"><rect width="${width}" height="${height}" rx="12"/></clipPath></defs>
      <rect width="${width}" height="${height}" rx="12" fill="url(#plasticGrad)" stroke="#5a9ac8" stroke-width="4"/>
      <rect width="${width}" height="80" rx="12" fill="url(#plasticShine)" clip-path="url(#plasticRulerClip)"/>
      ${line([0, 237], [width, 237], 'stroke="#4a8aba" stroke-width="4" clip-path="url(#plasticRulerClip)"')}
      <g font-size="71">${ticks.join("")}</g>
    </g>`;
  }
  const ruler = buildRuler();
  function rulerPose(center, rotation) {
    tool.innerHTML = `<g transform="translate(${point(center)}) rotate(${rotation})">${ruler}</g>`;
  }

  // SVG の円弧とフレーム間の補間は既存コンパス教材の arc / animate と同じ構成。
  function arc(center, radius, startAngle, sweep, color) {
    const a = offset(center, polar(radius, startAngle));
    const b = offset(center, polar(radius, startAngle + sweep));
    return `<path d="M${point(a)} A${radius} ${radius} 0 0 1 ${point(b)}"
      fill="none" stroke="${color}" stroke-width="2.4" opacity=".87"/>`;
  }
  function animate(duration, draw, ease = (t) => t * t * (3 - 2 * t)) {
    if (reduceMotion.matches) {
      draw(1);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      let startTime;
      function frame(now) {
        startTime ??= now;
        const t = Math.min(1, (now - startTime) / duration);
        draw(ease(t));
        if (t < 1) requestAnimationFrame(frame);
        else resolve();
      }
      requestAnimationFrame(frame);
    });
  }

  const compassSteps = edges.flatMap((edge) => [
    { phase: "open", edge, title: "道の はしに 合わせる", text: "片方の先を 区切りのはじめに 置き、もう片方の先を 区切りのおわりまで ひらきます。" },
    { phase: "carry", edge, title: "ひらきを そのままに", text: "コンパスを 持ち上げます。ひらきを 変えずに、針の先を 直線の つづきに 置きます。" },
    { phase: "mark", edge, title: "直線に 印を つける", text: "針を 動かさずに、えんぴつの先を 回します。直線についた 印が、うつした 長さの はしです。" },
  ]);
  const rulerSteps = edges.map((edge) => ({
    phase: "read", edge, title: "０を 道の はしに 合わせる",
    text: "ものさしを 道の むきに そろえます。長い目もりで cm を 読み、その先は mm まで 読みます。",
  }));
  rulerSteps.push({ phase: "add", title: "ひと区切りずつの 長さを 足す",
    text: `赤の mm を 足すと ${redRemainders}\u00a0mm。これは ${formatLength(redRemainders)} なので、cm の 分も 合わせて 足します。` });
  const conclusion = `${winner.name}の道の ほうが 長い！`;
  compassSteps.push({ phase: "compare", title: conclusion, text: "左の はしを そろえると、右の はしが 先まで とどいているのは 赤の道です。" });
  rulerSteps.push({ phase: "compare", title: conclusion, text: "それぞれの 長さが 出たので、あとは 数を くらべます。" });

  let mode = "compass";
  let cursor = 0;
  let moving = false;
  let playing = false;
  let timer;
  let pending;
  const steps = () => mode === "compass" ? compassSteps : rulerSteps;
  const last = () => steps()[cursor - 1];

  function showCue(title, text) {
    $("cue-title").textContent = title;
    $("cue-text").textContent = text;
  }
  function activeEdge(edge, marks) {
    const trim = 'stroke="#fffdfa" stroke-width="11" stroke-linecap="round"';
    const ink = `stroke="${edge.route.color}" stroke-width="7" stroke-linecap="round"`;
    marks.push(line(edge.a, edge.b, trim), line(edge.a, edge.b, ink),
      ...[edge.a, edge.b].map((p) => dot(p, 6, `fill="#fffdfa" stroke="${edge.route.color}" stroke-width="3"`)));
  }
  function showCopy(edge) {
    const end = offset(edge.target, [edge.span, 0]);
    return line(edge.target, end, `stroke="${edge.route.color}" stroke-width="6" stroke-linecap="round"`) +
      arc(edge.target, edge.span, -swing(edge), swing(edge), edge.route.color) +
      dot(end, 3, `fill="#fff" stroke="${edge.route.color}" stroke-width="2"`);
  }
  function compareEnds() {
    const [red, blue] = totals.map((total) => start[0] + total * unit / 10);
    return `<path d="M${blue} 384V322M${red} 335V314" fill="none" stroke="#526b5d" stroke-width="1.5" stroke-dasharray="3 4"/>
      <path d="M${blue} 315H${red}M${blue} 311v8M${red} 311v8" fill="none" stroke="#8f3438" stroke-width="2"/>`;
  }
  function showReading(edge) {
    const end = offset(edge.b, polar(15, edge.degrees + 90));
    return line(edge.b, end, 'stroke="#932d39" stroke-width="2.5"') +
      label(offset(edge.b, [-18, -13]), formatLength(edge.mm), "reading-label");
  }
  function renderDrawing() {
    const action = last();
    const marks = [];
    const copies = [];
    $("board").style.display = mode === "compass" ? "" : "none";
    diagram.setAttribute("viewBox", mode === "compass" ? "0 0 500 420" : "0 0 500 282");
    $("arc").innerHTML = "";
    $("reading").innerHTML = "";
    tool.innerHTML = "";
    currentCompassPose = undefined;
    compassCanvas.hidden = true;

    if (mode === "compass") {
      for (const completed of steps().slice(0, cursor)) {
        if (completed.phase === "mark") copies.push(showCopy(completed.edge));
      }
      if (action?.phase === "compare") copies.push(compareEnds());
      if (action?.phase === "open") compassPose(action.edge.a, action.edge.degrees, action.edge.span);
      if (action?.phase === "carry") compassPose(action.edge.target, -swing(action.edge), action.edge.span);
      if (action?.phase === "mark") compassPose(action.edge.target, 0, action.edge.span);
    } else if (action?.phase === "read") {
      rulerPose(action.edge.a, action.edge.degrees);
      $("reading").innerHTML = showReading(action.edge);
    }

    if (action?.edge) activeEdge(action.edge, marks);
    $("route-marks").innerHTML = marks.join("");
    $("copies").innerHTML = copies.join("");
  }

  function renderPanel() {
    const action = last();
    const completed = steps().slice(0, cursor);
    const final = action?.phase === "compare";
    methods.forEach((button) => button.setAttribute("aria-pressed", button.dataset.method === mode));
    $("method-title").textContent = methods.find((button) => button.dataset.method === mode).textContent;
    $("progress").textContent = `${cursor} / ${steps().length} 手`;
    if (action) {
      const { edge } = action;
      const prefix = edge ? `${edge.route.name}の道 ${edge.index + 1}つ目 · ` : "";
      const text = action.phase === "read" ? `道の はしは ${formatLength(edge.mm)} の 目もりです。` : action.text;
      showCue(prefix + action.title, text);
    } else if (mode === "compass") {
      showCue("長さを 直線に うつそう", "道を まがりかどで 分けます。ひと区切りずつ、コンパスで 長さを うつしましょう。");
    } else {
      showCue("ひと区切りずつ はかろう", "まがりかどから 次の まがりかどまで。ものさしを 道に 合わせて、長さを 調べましょう。");
    }
    routes.forEach((route, index) => {
      const values = completed.filter((step) => step.edge?.route === route &&
        step.phase === (mode === "compass" ? "mark" : "read")).map((step) => step.edge.mm);
      let text = "—";
      if (values.length) {
        text = mode === "compass" ? `${values.length}つ うつした` : values.map(formatLength).join(" ＋ ");
        if (mode === "ruler" && values.length > 1 && completed.some((step) => step.phase === "add")) {
          text += ` ＝ ${formatLength(totals[index])}`;
        }
      }
      $(`${route.cls}-note`).textContent = text;
    });
    $("takeaway").hidden = !final;
    $("takeaway").textContent = "ものさしでは、長さを 読んで 足し算。コンパスでは、長さを うつして、直線の はしを 見るだけで くらべられます。";
  }

  function updateControls() {
    $("next").disabled = moving || playing || cursor === steps().length;
    $("back").disabled = moving || playing || cursor === 0;
    $("play").textContent = playing ? "一時停止" : cursor === steps().length ? "もう一度 見る" : "自動で 見る";
  }
  function render() {
    renderDrawing();
    renderPanel();
    updateControls();
  }

  async function runStep(action) {
    const { edge, phase } = action;
    if (!edge) {
      tool.innerHTML = "";
      $("reading").innerHTML = "";
      currentCompassPose = undefined;
      compassCanvas.hidden = true;
      return;
    }
    const marks = [];
    activeEdge(edge, marks);
    $("route-marks").innerHTML = marks.join("");
    showCue(`${edge.route.name}の道 ${edge.index + 1}つ目 · ${action.title}`, action.text);
    if (phase === "open") {
      const previous = last()?.edge;
      const from = previous?.target ?? offset(edge.a, [-24, -8]);
      const oldSpan = previous?.span ?? 16;
      await animate(470, (t) => compassPose(pointBetween(from, edge.a, t),
        edge.degrees * t, oldSpan, Math.sin(Math.PI * t)));
      await animate(570, (t) => compassPose(edge.a, edge.degrees, mix(oldSpan, edge.span, t)));
    } else if (phase === "carry") {
      await animate(820, (t) => compassPose(pointBetween(edge.a, edge.target, t),
        mix(edge.degrees, -swing(edge), t), edge.span, Math.sin(Math.PI * t)));
    } else if (phase === "mark") {
      await animate(540, (t) => {
        $("arc").innerHTML = arc(edge.target, edge.span, -swing(edge), swing(edge) * t, edge.route.color);
        compassPose(edge.target, mix(-swing(edge), 0, t), edge.span);
      });
    } else if (phase === "read") {
      const previous = last()?.edge;
      $("reading").innerHTML = "";
      // 「ものさし」の移動と同じ減速補間で、位置に加えて道の角度も合わせる。
      await animate(800, (t) => rulerPose(pointBetween(previous?.a ?? offset(edge.a, [-35, 27]), edge.a, t),
        mix(previous?.degrees ?? 0, edge.degrees, t)), (t) => 1 - (1 - t) ** 3);
    }
  }

  function stopAuto() {
    playing = false;
    clearTimeout(timer);
  }
  function reset(nextMode = mode) {
    stopAuto();
    if (moving) {
      pending = () => reset(nextMode);
      updateControls();
      return;
    }
    mode = nextMode;
    cursor = 0;
    render();
  }
  async function advance() {
    if (moving || cursor === steps().length) return;
    moving = true;
    updateControls();
    await runStep(steps()[cursor]);
    cursor++;
    moving = false;
    if (pending) {
      const apply = pending;
      pending = undefined;
      apply();
      return;
    }
    if (cursor === steps().length) stopAuto();
    render();
    if (playing) timer = setTimeout(advance, 850);
  }

  methods.forEach((button) => button.addEventListener("click", () => {
    if (button.dataset.method !== mode || pending) reset(button.dataset.method);
  }));
  $("reset").addEventListener("click", () => reset());
  $("next").addEventListener("click", advance);
  $("back").addEventListener("click", () => {
    if (!moving && !playing && cursor > 0) {
      cursor--;
      render();
    }
  });
  $("play").addEventListener("click", () => {
    if (playing) {
      stopAuto();
      updateControls();
      return;
    }
    if (pending) return;
    if (cursor === steps().length) reset();
    playing = true;
    updateControls();
    if (!moving) advance();
  });
  render();
})();
