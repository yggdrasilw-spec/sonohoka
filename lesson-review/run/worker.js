let transcriber;

// Speech input is mono, 16 kHz. Work only on the PCM window sent to the worker.
function suppressStationaryNoise(pcm) {
  const size = 512;
  const hop = size / 2;
  if (pcm.length < size * 4) return;

  const levels = [];
  for (let offset = 0; offset + size <= pcm.length; offset += hop) {
    let energy = 0;
    for (let i = offset; i < offset + size; i++) energy += pcm[i] * pcm[i];
    levels.push(energy / size);
  }
  const ranked = [...levels].sort((a, b) => a - b);
  const quiet = ranked[Math.floor(ranked.length * 0.2)];
  const speech = ranked[Math.floor(ranked.length * 0.85)];
  // Without a quieter section, a noise profile can mistake steady speech for noise.
  if (quiet < 1e-10 || speech < quiet * 2.5) return;

  const real = new Float64Array(size);
  const imag = new Float64Array(size);
  const taper = Float64Array.from({ length: size }, (_, i) => Math.sin(Math.PI * (i + 0.5) / size));
  const cos = Float64Array.from({ length: hop }, (_, i) => Math.cos(2 * Math.PI * i / size));
  const sin = Float64Array.from({ length: hop }, (_, i) => Math.sin(2 * Math.PI * i / size));
  const reverse = new Uint16Array(size);
  for (let i = 1; i < size; i++) reverse[i] = (reverse[i >> 1] >> 1) | ((i & 1) * hop);

  function transform(inverse) {
    for (let i = 0; i < size; i++) {
      const j = reverse[i];
      if (j <= i) continue;
      [real[i], real[j]] = [real[j], real[i]];
      [imag[i], imag[j]] = [imag[j], imag[i]];
    }
    for (let span = 2; span <= size; span *= 2) {
      const half = span / 2;
      const stride = size / span;
      for (let start = 0; start < size; start += span) {
        for (let j = 0; j < half; j++) {
          const left = start + j;
          const right = left + half;
          const c = cos[j * stride];
          const s = sin[j * stride] * (inverse ? 1 : -1);
          const r = real[right] * c - imag[right] * s;
          const im = real[right] * s + imag[right] * c;
          real[right] = real[left] - r;
          imag[right] = imag[left] - im;
          real[left] += r;
          imag[left] += im;
        }
      }
    }
  }

  function analyze(offset) {
    for (let i = 0; i < size; i++) real[i] = (pcm[offset + i] ?? 0) * taper[i];
    imag.fill(0);
    transform(false);
  }

  const noise = new Float64Array(hop + 1);
  let noiseFrames = 0;
  for (let frame = 0; frame < levels.length; frame++) {
    if (levels[frame] > quiet) continue;
    analyze(frame * hop);
    for (let i = 0; i <= hop; i++) noise[i] += real[i] ** 2 + imag[i] ** 2;
    noiseFrames++;
  }
  for (let i = 0; i <= hop; i++) noise[i] /= noiseFrames;

  const result = new Float32Array(pcm.length);
  for (let offset = -hop; offset < pcm.length; offset += hop) {
    analyze(offset);
    for (let i = 0; i <= hop; i++) {
      const power = real[i] ** 2 + imag[i] ** 2;
      const gain = Math.sqrt(Math.max(0.05, 1 - 1.3 * noise[i] / (power + 1e-20)));
      real[i] *= gain;
      imag[i] *= gain;
      if (i !== 0 && i !== hop) {
        real[size - i] *= gain;
        imag[size - i] *= gain;
      }
    }
    transform(true);
    // Neighboring squared tapers sum to one at a half-window hop.
    for (let i = Math.max(0, -offset); i < Math.min(size, pcm.length - offset); i++) {
      result[offset + i] += real[i] * taper[i] / size;
    }
  }
  pcm.set(result);
}

function normalizeSpeechLevel(pcm) {
  const block = 320;
  const levels = [];
  let peak = 0;
  for (let from = 0; from < pcm.length; from += block) {
    const to = Math.min(from + block, pcm.length);
    let energy = 0;
    for (let i = from; i < to; i++) {
      const sample = pcm[i];
      energy += sample * sample;
      peak = Math.max(peak, Math.abs(sample));
    }
    levels.push(energy / (to - from));
  }
  levels.sort((a, b) => a - b);
  const level = Math.sqrt(levels[Math.floor(levels.length * 0.9)] ?? 0);
  if (level < 0.001) return;
  const gain = Math.min(8, 0.12 / level, 0.9 / peak);
  for (let i = 0; i < pcm.length; i++) pcm[i] *= gain;
}

async function initialize(assets) {
  const read = globalThis.fetch.bind(globalThis);
  const wasm = URL.createObjectURL(assets["assets/runtime/ort-wasm-simd-threaded.jsep.wasm"]);
  globalThis.fetch = (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url === wasm) return read(input, init);
    return Promise.resolve(new Response(null, { status: 404 }));
  };
  // The runtime's output can include model internals. Application errors carry a code only.
  // Keep vendor diagnostics out of the browser console during a session.
  for (const method of ["log", "info", "debug", "warn", "error"]) console[method] = () => {};

  const library = URL.createObjectURL(assets["assets/runtime/transformers.min.js"]);
  const { env, pipeline } = await import(library);
  env.allowLocalModels = true;
  env.allowRemoteModels = false;
  env.localModelPath = "/lesson-review-bundled/";
  env.useBrowserCache = false;
  env.useFSCache = false;
  env.useCustomCache = true;
  env.customCache = {
    async match(key) {
      const prefix = "/lesson-review-bundled/model/";
      if (typeof key !== "string" || !key.startsWith(prefix)) return undefined;
      const asset = assets["assets/model/" + key.slice(prefix.length)];
      return asset ? new Response(asset, { headers: { "Content-Length": String(asset.size) } }) : undefined;
    },
    async put() { throw new Error("Read-only assets"); }
  };
  const options = env.backends.onnx.wasm;
  options.numThreads = 1;
  options.proxy = false;
  options.wasmPaths = { wasm, mjs: URL.createObjectURL(assets["assets/runtime/ort-wasm-simd-threaded.jsep.mjs"]) };
  transcriber = await pipeline("automatic-speech-recognition", "model", {
    device: "wasm", dtype: "q8", local_files_only: true
  });
}

self.onmessage = async ({ data }) => {
  if (data.type === "load") {
    try {
      await initialize(data.assets);
      self.postMessage({ type: "ready" });
    } catch {
      self.postMessage({ type: "unavailable" });
    }
    return;
  }
  if (data.type !== "window" || !transcriber) return;
  try {
    const window = data.pcm;
    if (!window.some(sample => Math.abs(sample) > 0.0005)) {
      self.postMessage({ type: "result", chunks: [] });
      return;
    }
    if (data.reduceNoise) suppressStationaryNoise(window);
    if (data.normalizeLevel) normalizeSpeechLevel(window);
    const result = await transcriber(window, {
      language: "japanese", task: "transcribe", return_timestamps: true,
      num_beams: 1, do_sample: false
    });
    self.postMessage({ type: "result", chunks: result.chunks ?? [{ text: result.text }] });
  } catch {
    self.postMessage({ type: "failed" });
  }
};
