(() => {
  const find = id => document.getElementById(id);
  const studyButtons = document.querySelectorAll('.shape-name-tabs [data-study]');
  const dragModeButtons = find('screen-build').querySelectorAll('[data-drag-mode]');
  const board = find('name-board');
  const surface = find('name-board-surface');
  const extendButton = find('name-extend-edges');
  const rotor = find('name-board-rotor');
  const result = find('name-result');
  const railY = [154, 286];
  const railX = Array.from({ length: 13 }, (_, index) => 40 + index * 30);
  const red = '#dc2626';
  const blue = '#1d4ed8';
  const ink = '#475569';
  const base = [127, 289];
  const boardBounds = { left: 24, right: 416, top: 24 };
  const initialParallelogram = { angle: 58, side: 82, width: 156, rotation: 0, dragMode: 'angle' };
  const trapezoid = { rows: [[], []], rotation: 0, focus: [0, 0] };
  const parallelogram = { ...initialParallelogram };
  let study = 'trapezoid';
  let drag = null;
  let resizePausedUntil = 0;
  let extensionFrame = 0;
  let extensionProgress = 0;
  let showExtendedEdges = false;
  let lastBuildResult = '';

  window.quadrilateralStudyClips = mode => {
    if (mode === 'names') return study === 'trapezoid'
      ? ['quad-name-trapezoid', 'quad-trapezoid-examples'] : 'quad-name-parallelogram';
    if (mode !== 'build') return null;
    lastBuildResult = '';
    if (study === 'trapezoid') return 'quad-build-trapezoid';
    return `quad-build-parallelogram-${parallelogram.dragMode}`;
  };

  function speakInstruction() {
    const mode = find('screen-names').classList.contains('hidden') ? 'build' : 'names';
    window.announceQuadrilateral?.(mode, window.quadrilateralStudyClips(mode));
  }

  function speakBuildResult() {
    let clips;
    if (study === 'trapezoid') {
      const [top, bottom] = trapezoid.rows;
      const complete = top.length === 2 && bottom.length === 2;
      const bothParallel = complete && top[1] - top[0] === bottom[1] - bottom[0];
      if (complete) clips = [bothParallel ? 'quad-build-trapezoid-two' : 'quad-build-trapezoid-one'];
    } else {
      const rhombus = parallelogram.width === parallelogram.side;
      const stretched = showExtendedEdges && extensionProgress === 1;
      clips = [];
      if (rhombus) clips.push('quad-build-rhombus-result');
      if (stretched) clips.push('quad-build-extend-result');
      else if (!rhombus) clips.push('quad-build-parallelogram-result');
    }
    const current = clips?.join(',') || '';
    if (current && current !== lastBuildResult) window.announceQuadrilateral?.('build', clips);
    lastBuildResult = current;
  }

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const line = ([x1, y1], [x2, y2], color, width, extra = '') =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" ${extra}/>`;

  function markTransform([x1, y1], [x2, y2]) {
    const angle = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
    return `translate(${(x1 + x2) / 2} ${(y1 + y2) / 2}) rotate(${angle})`;
  }

  function markedEdge(start, end, color, marks) {
    let drawing = line(start, end, color, 5);
    if (marks) {
      const offset = marks === 2 ? 'translate(-5 0)' : '';
      const arrow = '<path d="M-4 -6 2 0 -4 6"/>';
      drawing += `<g transform="${markTransform(start, end)}"
        fill="none" stroke="${color}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
        <g transform="${offset}">${arrow}</g>${marks === 2 ? `<g transform="translate(5 0)">${arrow}</g>` : ''}</g>`;
    }
    return `<g data-edge>${drawing}</g>`;
  }

  const polygonPoints = vertices => vertices.map(point => point.join(',')).join(' ');

  function quadrilateral(vertices, bothParallel) {
    const [a, b, c, d] = vertices;
    return `<polygon points="${polygonPoints(vertices)}" fill="#ede9fe" fill-opacity=".85"/>`
      + markedEdge(a, b, red, 1)
      + markedEdge(d, c, red, 1)
      + markedEdge(a, d, bothParallel ? blue : ink, bothParallel ? 2 : 0)
      + markedEdge(b, c, bothParallel ? blue : ink, bothParallel ? 2 : 0);
  }

  function trapezoidDrawing() {
    const [top, bottom] = trapezoid.rows;
    const complete = top.length === 2 && bottom.length === 2;
    const bothParallel = complete && top[1] - top[0] === bottom[1] - bottom[0];
    let drawing = railY.map(y => line([25, y], [415, y], '#94a3b8', 2, 'stroke-dasharray="5 5"')).join('');

    if (complete) {
      drawing += quadrilateral([
        [railX[top[0]], railY[0]], [railX[top[1]], railY[0]],
        [railX[bottom[1]], railY[1]], [railX[bottom[0]], railY[1]]
      ], bothParallel);
    } else {
      trapezoid.rows.forEach(([left, right], row) => {
        if (right !== undefined) drawing += markedEdge([railX[left], railY[row]], [railX[right], railY[row]], red, 1);
      });
    }

    railY.forEach((y, row) => railX.forEach((x, index) => {
      const selected = trapezoid.rows[row].includes(index);
      const focused = trapezoid.focus[0] === row && trapezoid.focus[1] === index;
      drawing += `<g role="button" tabindex="${focused ? 0 : -1}" data-row="${row}" data-point="${index}"
        aria-label="${row === 0 ? '１本目' : '２本目'}の直線の ${index + 1}番目の点" aria-pressed="${selected}" transform="translate(${x} ${y})">
        <rect x="-15" y="-24" width="30" height="48" fill="transparent"/>
        <circle class="shape-focus-ring" r="12" fill="none" stroke="none" stroke-width="2"/>
        <circle r="${selected ? 7 : 4.5}" fill="${selected ? red : '#f8fafc'}" stroke="${selected ? 'white' : ink}" stroke-width="2"/>
      </g>`;
    }));

    const message = bothParallel
      ? '赤い辺が平行だから台形の条件を満たすよ。青い辺も平行だから、平行四辺形でもあるね。なかまわけでは「２組」の箱。'
      : complete ? '赤い２辺が平行。平行な組が１組あるから、台形だね！'
        : `１本目は ${top.length} / 2 点、２本目は ${bottom.length} / 2 点`;
    return { drawing, message };
  }

  function parallelogramVertices() {
    const { angle, width, side } = parallelogram;
    const radians = angle * Math.PI / 180;
    const dx = Math.cos(radians) * side;
    const dy = -Math.sin(radians) * side;
    const b = [base[0] + width, base[1]];
    const c = [b[0] + dx, b[1] + dy];
    const d = [base[0] + dx, base[1] + dy];
    return [base, b, c, d];
  }

  function setSideLength(length) {
    const cos = Math.cos(parallelogram.angle * Math.PI / 180);
    const space = cos < 0 ? base[0] - boardBounds.left : boardBounds.right - base[0] - parallelogram.width;
    const heightLimit = base[1] - boardBounds.top;
    const limit = Math.abs(cos) < 1e-10 ? heightLimit : Math.min(heightLimit, space / Math.abs(cos));
    resizeEdge('side', length, limit);
  }

  function setBaseWidth(width) {
    const shift = Math.cos(parallelogram.angle * Math.PI / 180) * parallelogram.side;
    const available = boardBounds.right - base[0] - Math.max(0, shift);
    resizeEdge('width', width, available);
  }

  function resizeEdge(edge, requested, limit) {
    const now = performance.now();
    if (now < resizePausedUntil) return;
    const current = parallelogram[edge];
    const match = edge === 'side' ? parallelogram.width : parallelogram.side;
    const next = clamp(requested, 42, limit);
    const reachesMatch = Math.abs(next - match) <= 2 || (current - match) * (next - match) < 0;
    if (current !== match && match <= limit && reachesMatch) {
      parallelogram[edge] = match;
      resizePausedUntil = now + 1000;
    } else if (current !== match || Math.abs(next - match) > 2) {
      parallelogram[edge] = next;
    }
  }

  function setAngle(angle) {
    const left = base[0] - boardBounds.left;
    const right = boardBounds.right - base[0] - parallelogram.width;
    const blockedAngle = space => Math.acos(Math.min(1, space / parallelogram.side)) * 180 / Math.PI;
    parallelogram.angle = clamp(angle, Math.max(25, blockedAngle(right)), Math.min(155, 180 - blockedAngle(left)));
  }

  function parallelogramDrawing() {
    const vertices = parallelogramVertices();
    const [a, b, c, d] = vertices;
    const handle = ([x, y], name, label, color) =>
      `<g data-handle="${name}" role="button" tabindex="0" aria-label="${label}" transform="translate(${x} ${y})">
        <circle r="32" fill="transparent"/>
        <circle class="shape-focus-ring" r="17" fill="none" stroke="none" stroke-width="3"/>
        <circle r="12" fill="white" stroke="${color}" stroke-width="3"/>
        <circle r="4" fill="${color}"/>
      </g>`;
    let drawing = '<g data-extended-edges pointer-events="none" aria-hidden="true"></g>' + quadrilateral(vertices, true);
    drawing += [a, b, c].map(([x, y]) =>
      `<circle data-vertex cx="${x}" cy="${y}" r="5" fill="${ink}"/>`).join('');
    if (parallelogram.dragMode === 'length') {
      drawing += handle(d, 'side', '青い辺の長さ。矢印キーでも変えられます', blue);
      drawing += handle(b, 'base', '赤い辺の長さ。矢印キーでも変えられます', red);
    } else {
      drawing += handle(d, 'side', '動かす頂点。矢印キーでも動かせます', '#6d28d9');
    }
    return { drawing, ...parallelogramFeedback() };
  }

  function parallelogramFeedback() {
    const rhombus = parallelogram.width === parallelogram.side;
    if (showExtendedEdges && extensionProgress === 1) {
      const check = '赤い辺どうしも、青い辺どうしも、どこまでのばしても交わらないよ。';
      return { rhombus, message: rhombus ? `４つの辺が同じ長さの「ひし形」だよ。${check}` : check };
    }
    return {
      rhombus,
      message: rhombus
        ? '４つの辺が同じ長さ！ この平行四辺形には「ひし形」という名前もあるよ。'
        : '赤い辺どうしも、青い辺どうしも平行。いつでも平行四辺形だね！'
    };
  }

  function showFeedback(message, rhombus = false) {
    result.toggleAttribute('data-rhombus', rhombus);
    if (result.textContent !== message) result.textContent = message;
  }

  function extendFrom([x, y], [fromX, fromY], color, progress) {
    const dx = x - fromX, dy = y - fromY;
    const distanceToFrame = (coordinate, direction) => {
      if (direction === 0) return Infinity;
      return ((direction > 0 ? 430 : 10) - coordinate) / direction;
    };
    const length = Math.min(distanceToFrame(x, dx), distanceToFrame(y, dy)) * progress;
    return line([x, y], [x + dx * length, y + dy * length], color, 3,
      'stroke-dasharray="6 7"');
  }

  function updateExtensions(vertices = parallelogramVertices()) {
    const layer = rotor.querySelector('[data-extended-edges]');
    if (!layer) return;
    const [a, b, c, d] = vertices;
    const redProgress = clamp(extensionProgress / .78, 0, 1);
    const blueProgress = clamp((extensionProgress - .22) / .78, 0, 1);
    const pair = (start, end, color, progress) => progress > 0
      ? extendFrom(start, end, color, progress) + extendFrom(end, start, color, progress)
      : '';
    layer.innerHTML = pair(a, b, red, redProgress) + pair(d, c, red, redProgress)
      + pair(a, d, blue, blueProgress) + pair(b, c, blue, blueProgress);
  }

  function setExtensions(visible) {
    cancelAnimationFrame(extensionFrame);
    showExtendedEdges = visible;
    extendButton.setAttribute('aria-pressed', visible);
    extensionProgress = visible && matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0;
    updateExtensions();
    if (study === 'parallelogram') {
      const { message, rhombus } = parallelogramFeedback();
      showFeedback(message, rhombus);
    }
    if (!visible || extensionProgress === 1) {
      if (visible) speakBuildResult();
      return;
    }

    const started = performance.now();
    function tick(now) {
      extensionProgress = clamp((now - started) / 850, 0, 1);
      updateExtensions();
      if (extensionProgress < 1) {
        extensionFrame = requestAnimationFrame(tick);
      } else if (study === 'parallelogram') {
        const { message, rhombus } = parallelogramFeedback();
        showFeedback(message, rhombus);
        speakBuildResult();
      }
    }
    extensionFrame = requestAnimationFrame(tick);
  }

  function updateParallelogram() {
    const vertices = parallelogramVertices();
    const [a, b, c, d] = vertices;
    const ends = [[a, b], [d, c], [a, d], [b, c]];
    rotor.querySelector('polygon').setAttribute('points', polygonPoints(vertices));
    rotor.querySelectorAll('[data-edge]').forEach((edge, index) => {
      const [start, end] = ends[index];
      const segment = edge.firstElementChild;
      segment.setAttribute('x1', start[0]);
      segment.setAttribute('y1', start[1]);
      segment.setAttribute('x2', end[0]);
      segment.setAttribute('y2', end[1]);
      edge.lastElementChild.setAttribute('transform', markTransform(start, end));
    });
    rotor.querySelectorAll('[data-vertex]').forEach((vertex, index) => {
      vertex.setAttribute('cx', vertices[index][0]);
      vertex.setAttribute('cy', vertices[index][1]);
    });
    rotor.querySelector('[data-handle="side"]').setAttribute('transform', `translate(${d.join(' ')})`);
    rotor.querySelector('[data-handle="base"]')?.setAttribute('transform', `translate(${b.join(' ')})`);
    if (showExtendedEdges) updateExtensions(vertices);
    const { message, rhombus } = parallelogramFeedback();
    showFeedback(message, rhombus);
  }

  function render(focusSelector = '') {
    if (drag) stopDrag();
    const isTrapezoid = study === 'trapezoid';
    const { drawing, message, rhombus } = isTrapezoid ? trapezoidDrawing() : parallelogramDrawing();
    rotor.innerHTML = drawing;
    if (!isTrapezoid && showExtendedEdges) updateExtensions();
    showFeedback(message, rhombus);
    if (focusSelector) rotor.querySelector(focusSelector)?.focus({ preventScroll: true });
  }

  function selectStudy(next) {
    study = next;
    const isTrapezoid = next === 'trapezoid';
    surface.toggleAttribute('data-drag-board', !isTrapezoid);
    showRotation();
    find('name-trapezoid-info').hidden = !isTrapezoid;
    find('name-trapezoid-tools').hidden = !isTrapezoid;
    find('name-parallelogram-info').hidden = isTrapezoid;
    find('name-parallelogram-tools').hidden = isTrapezoid;
    find('name-practice-title').textContent = isTrapezoid ? '４つの点で 四角形を 作ろう' : '頂点を 動かそう';
    setDragMode(parallelogram.dragMode);
  }

  function setDragMode(mode) {
    parallelogram.dragMode = mode;
    for (const button of dragModeButtons) {
      button.setAttribute('aria-pressed', button.dataset.dragMode === mode);
    }
    for (const button of studyButtons) {
      button.setAttribute('aria-pressed', button.dataset.study === study);
    }
    find('name-instruction').textContent = study === 'trapezoid'
      ? '平行な２本の直線から、点を２つずつ選ぼう。選んだ点はもう一度押すと外せるよ。'
      : mode === 'angle' ? 'むらさきの点を動かそう。辺の長さはそのままだよ。'
        : '青い点は青い辺にそって、赤い点は赤い辺にそって動かそう。同じ色の２辺が、いっしょに伸び縮みするよ。';
    render();
  }

  function selectRailPoint(row, index) {
    const points = trapezoid.rows[row];
    const selected = points.indexOf(index);
    trapezoid.focus = [row, index];
    if (selected >= 0) points.splice(selected, 1);
    else if (points.length < 2) points.push(index);
    else {
      result.textContent = 'この直線は２点選んだよ。点を変えるときは、選んだ点を１つ外そう。';
      window.announceQuadrilateral?.('build', 'quad-build-trapezoid-limit');
      renderPointFocus(row, index);
      return;
    }
    points.sort((a, b) => a - b);
    render(`[data-row="${row}"][data-point="${index}"]`);
    speakBuildResult();
  }

  function renderPointFocus(row, index) {
    trapezoid.focus = [row, index];
    rotor.querySelector('[tabindex="0"]').setAttribute('tabindex', '-1');
    const point = rotor.querySelector(`[data-row="${row}"][data-point="${index}"]`);
    point.setAttribute('tabindex', '0');
    point.focus({ preventScroll: true });
  }

  function showRotation(animate = false) {
    const shape = study === 'trapezoid' ? trapezoid : parallelogram;
    rotor.toggleAttribute('data-animate-turn', animate);
    rotor.style.transform = `rotate(${shape.rotation}deg)`;
  }

  function rotate(degrees) {
    if (drag) stopDrag();
    const shape = study === 'trapezoid' ? trapezoid : parallelogram;
    shape.rotation += degrees;
    showRotation(true);
    window.announceQuadrilateral?.('build', 'quad-name-rotation');
  }

  board.addEventListener('click', event => {
    const point = event.target.closest('[data-point]');
    if (point) selectRailPoint(Number(point.dataset.row), Number(point.dataset.point));
  });

  board.addEventListener('keydown', event => {
    const point = event.target.closest('[data-point]');
    const handle = event.target.closest('[data-handle]');
    const { key } = event;
    if (point && (key === 'Enter' || key === ' ')) {
      event.preventDefault();
      selectRailPoint(Number(point.dataset.row), Number(point.dataset.point));
    } else if (point && key.startsWith('Arrow')) {
      event.preventDefault();
      const row = Number(point.dataset.row);
      const index = Number(point.dataset.point);
      if (key === 'ArrowUp' || key === 'ArrowDown') renderPointFocus(1 - row, index);
      else renderPointFocus(row, clamp(index + (key === 'ArrowRight' ? 1 : -1), 0, railX.length - 1));
    } else if (handle && key.startsWith('Arrow')) {
      event.preventDefault();
      const name = handle.dataset.handle;
      const direction = key === 'ArrowRight' || key === 'ArrowUp' ? 1 : -1;
      if (name === 'base') setBaseWidth(parallelogram.width + direction * 5);
      else if (parallelogram.dragMode === 'length') {
        setSideLength(parallelogram.side + direction * 5);
      } else setAngle(parallelogram.angle - direction * 4);
      updateParallelogram();
      speakBuildResult();
    }
  });

  function boardPoint(event) {
    const matrix = rotor.getScreenCTM();
    return matrix && new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  }

  function stopDrag() {
    const { id } = drag;
    drag = null;
    board.removeAttribute('data-dragging');
    if (board.hasPointerCapture(id)) board.releasePointerCapture(id);
  }

  board.addEventListener('pointerdown', event => {
    const handle = event.target.closest('[data-handle]');
    if (!handle || !event.isPrimary || event.button !== 0 || drag) return;
    const point = boardPoint(event);
    if (!point) return;
    const center = handle.transform.baseVal.getItem(0).matrix;
    drag = {
      id: event.pointerId,
      name: handle.dataset.handle,
      offsetX: point.x - center.e,
      offsetY: point.y - center.f
    };
    event.preventDefault();
    board.setPointerCapture(event.pointerId);
    board.setAttribute('data-dragging', '');
  });
  board.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const point = boardPoint(event);
    if (!point) return;
    const dx = point.x - drag.offsetX - base[0];
    const dy = base[1] - (point.y - drag.offsetY);
    if (drag.name === 'base') {
      setBaseWidth(dx);
    } else if (parallelogram.dragMode === 'length') {
      const radians = parallelogram.angle * Math.PI / 180;
      const length = dx * Math.cos(radians) + dy * Math.sin(radians);
      setSideLength(length);
    } else {
      if (Math.hypot(dx, dy) < 4) return;
      setAngle(Math.atan2(Math.max(0, dy), dx) * 180 / Math.PI);
    }
    updateParallelogram();
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    board.addEventListener(name, event => {
      if (drag?.id === event.pointerId) {
        stopDrag();
        if (name === 'pointerup') speakBuildResult();
      }
    });
  }

  for (const button of studyButtons) {
    button.addEventListener('click', () => {
      selectStudy(button.dataset.study);
      speakInstruction();
    });
  }
  for (const button of dragModeButtons) {
    button.addEventListener('click', () => {
      setDragMode(button.dataset.dragMode);
      speakInstruction();
    });
  }
  find('name-turn').addEventListener('click', () => rotate(90));
  find('name-flip').addEventListener('click', () => rotate(180));
  extendButton.addEventListener('click', () => setExtensions(!showExtendedEdges));
  find('name-offset').addEventListener('click', () => {
    trapezoid.rows = [[9, 12], [0, 5]];
    render();
    speakBuildResult();
  });
  find('name-equal').addEventListener('click', () => {
    trapezoid.rows = [[4, 10], [2, 8]];
    render();
    speakBuildResult();
  });
  find('name-reset').addEventListener('click', () => {
    if (study === 'trapezoid') Object.assign(trapezoid, { rows: [[], []], rotation: 0, focus: [0, 0] });
    else {
      Object.assign(parallelogram, initialParallelogram);
      resizePausedUntil = 0;
      setExtensions(false);
    }
    showRotation();
    setDragMode(parallelogram.dragMode);
    speakInstruction();
  });
  selectStudy(study);
})();
