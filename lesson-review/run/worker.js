let transcriber;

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
    const result = await transcriber(window, {
      language: "japanese", task: "transcribe", return_timestamps: true,
      num_beams: 1, do_sample: false
    });
    self.postMessage({ type: "result", chunks: result.chunks ?? [{ text: result.text }] });
  } catch {
    self.postMessage({ type: "failed" });
  }
};
