const scope = new URL(self.registration.scope);
const key = name => new URL(name, scope).href;
const cacheName = "lesson-review:" + scope.pathname + ":" + RELEASE.version + ":" + RELEASE.id;
const readyKey = key("__ready__");
let preparing;

self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", event => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const relative = url.pathname.slice(scope.pathname.length);
  const name = relative || "index.html";
  const bootstrap = BOOTSTRAP[name];
  event.respondWith((async () => {
    if (request.method !== "GET" || url.search || !Object.hasOwn(BOOTSTRAP, name)) return Response.error();
    try {
      const response = await caches.match(key(name), { cacheName });
      if (response) return response;
    } catch {
      // A validated shell can still explain why preparation is blocked.
    }
    return new Response(bootstrap.body, { headers: { "Content-Type": bootstrap.type } });
  })());
});

async function validAsset(bytes, asset) {
  if (bytes.byteLength !== asset.bytes) return false;
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, "0")).join("");
  return hex === asset.sha256;
}

async function prepare(port) {
  if (preparing) return port.postMessage({ type: "busy" });
  preparing = (async () => {
    try {
      await caches.delete(cacheName);
      const cache = await caches.open(cacheName);
      const family = "lesson-review:" + scope.pathname + ":";
      const prior = [];
      for (const name of await caches.keys()) {
        if (name === cacheName || !name.startsWith(family)) continue;
        const candidate = await caches.open(name);
        if (await candidate.match(readyKey)) prior.push(candidate);
      }
      let completed = 0;
      let bytesSaved = 0;
      for (const asset of RELEASE.files) {
        const url = key(asset.name);
        let bytes;
        for (const candidate of prior) {
          const response = await candidate.match(url);
          if (!response || Number(response.headers.get("Content-Length")) !== asset.bytes) continue;
          const cached = await response.arrayBuffer();
          if (await validAsset(cached, asset)) { bytes = cached; break; }
        }
        if (!bytes) {
          const download = await fetch(url, {
            redirect: "error", cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(180000)
          });
          if (!download.ok) throw new Error("download");
          bytes = await download.arrayBuffer();
          if (!await validAsset(bytes, asset)) throw new Error("integrity");
        }
        await cache.put(url, new Response(bytes, {
          headers: { "Content-Type": asset.type, "Content-Length": String(asset.bytes) }
        }));
        bytesSaved += asset.bytes;
        port.postMessage({ type: "progress", completed: ++completed, total: RELEASE.files.length, bytes: bytesSaved });
      }
      await cache.put(key("release.js"), new Response(RELEASE_SCRIPT, { headers: { "Content-Type": "text/javascript" } }));
      await cache.put(readyKey, new Response(RELEASE.id));
      port.postMessage({ type: "ready" });
    } catch (error) {
      await caches.delete(cacheName).catch(() => {});
      const reason = error.name === "QuotaExceededError" ? "capacity" :
        ["SecurityError", "NotAllowedError"].includes(error.name) ? "policy" : "download";
      port.postMessage({ type: "failed", reason });
    }
  })();
  await preparing;
  preparing = null;
}

self.addEventListener("message", event => {
  const port = event.ports[0];
  if (!port || !event.source?.url?.startsWith(scope.href)) return;
  if (event.data === "prepare") event.waitUntil(prepare(port));
  if (event.data === "purge" && !preparing) {
    event.waitUntil((async () => {
      for (const cache of await caches.keys()) {
        if (cache.startsWith("lesson-review:" + scope.pathname + ":")) await caches.delete(cache);
      }
      port.postMessage({ type: "removed" });
    })());
  }
});
