"use strict";

function createConstructionCompass(tool) {
  const svg = tool.ownerSVGElement;
  let layer;
  let renderer;
  let model;
  let scene;
  let camera;
  let failed = false;
  const paperScale = 12;

  function initialize() {
    if (!globalThis.THREE) return false;
    const canvas = document.createElement("canvas");
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      return false;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    model = createCompassModel(THREE);
    scene = new THREE.Scene();
    scene.add(model.group, new THREE.HemisphereLight(0xffffff, 0x8fa0b8, .9));
    const light = new THREE.DirectionalLight(0xffffff, .65);
    light.position.set(-14, 32, 16);
    scene.add(light);
    camera = new THREE.OrthographicCamera(0, 1, 0, -1, .1, 150);
    camera.up.set(0, 0, -1);
    camera.position.set(0, 100, 0);
    camera.lookAt(0, 0, 0);

    // Keep the canvas on the same coordinate system as the SVG paper and arc.
    layer = document.createElementNS(svg.namespaceURI, "foreignObject");
    layer.setAttribute("aria-hidden", "true");
    layer.setAttribute("pointer-events", "none");
    layer.append(canvas);
    tool.after(layer);
    canvas.addEventListener("webglcontextlost", () => {
      layer.style.display = "none";
      tool.querySelector(".compass-fallback")?.removeAttribute("display");
    });
    return true;
  }

  function hide() {
    if (layer) layer.style.display = "none";
  }

  function draw([x, y], rotation, span, lift = 0) {
    if (!renderer && !failed) failed = !initialize();
    const visible = !failed && !renderer.getContext().isContextLost();
    if (visible) {
      const box = svg.viewBox.baseVal;
      if (layer.getAttribute("width") !== String(box.width) ||
          layer.getAttribute("height") !== String(box.height) ||
          layer.getAttribute("x") !== String(box.x) ||
          layer.getAttribute("y") !== String(box.y)) {
        for (const key of ["x", "y", "width", "height"]) layer.setAttribute(key, box[key]);
        renderer.setSize(box.width, box.height);
        camera.left = box.x / paperScale;
        camera.right = (box.x + box.width) / paperScale;
        camera.top = -box.y / paperScale;
        camera.bottom = -(box.y + box.height) / paperScale;
        camera.updateProjectionMatrix();
      }
      const radians = rotation * Math.PI / 180;
      // Lean around the line between both tips, so neither tip slides on the paper.
      model.pose(x / paperScale, y / paperScale, span / paperScale, radians, -36 - 12 * lift, lift);
      layer.style.display = "";
      renderer.render(scene, camera);
    } else {
      hide();
    }
    const bend = Math.sqrt(120 ** 2 - (span / 2) ** 2) * .6;
    return `<g class="compass-fallback" ${visible ? 'display="none"' : ""} transform="translate(${x} ${y}) rotate(${rotation})">
      <path d="M0 0 L${span / 2} ${-bend} L${span} 0" fill="none" stroke="#273b43" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M7 -9 L${span / 2} ${-bend} L${span - 7} -9" fill="none" stroke="#4a86d8" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${span / 2}" cy="${-bend}" r="9" fill="#e3ebf6" stroke="#273b43" stroke-width="3"/>
      <circle r="3" fill="#273b43"/><circle cx="${span}" r="3" fill="#273b43"/>
    </g>`;
  }

  return { draw, hide };
}
