import { createHash } from "node:crypto";
import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, relative, extname } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../run/", import.meta.url));
const hash = (bytes, encoding = "hex") => createHash("sha256").update(bytes).digest(encoding);
const scripts = ["audio.js", "lesson-capture.js", "group-recorder.js", "recorded-player.js", "lesson-cues.js", "app.js", "review.js"];
const shell = ["index.html", "style.css", ...scripts, "worker.js"];
const mime = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm",
  ".json": "application/json", ".txt": "text/plain; charset=utf-8", ".md": "text/plain; charset=utf-8"
};
const assetRoot = resolve(process.env.LESSON_ASSET_ROOT || resolve(root, "assets"));
const reuseAssets = process.argv.includes("--reuse-assets");
const standalone = process.argv.includes("--standalone");
if (reuseAssets && standalone) throw new Error("Standalone packaging requires the actual assets");
const prior = reuseAssets ? JSON.parse((await readFile(resolve(root, "release.js"), "utf8")).trim()
  .replace(/^const RELEASE = |;$/g, "")) : null;
const assets = prior ? prior.files.filter(file => file.name.startsWith("assets/")).map(file => file.name) :
  (await readdir(assetRoot, { recursive: true, withFileTypes: true }))
    .filter(item => item.isFile()).map(item => "assets/" + relative(assetRoot, resolve(item.parentPath, item.name)).replaceAll("\\", "/")).sort();
if (!assets.length) throw new Error("Missing assets");
const items = new Map();
for (const name of [...shell, ...(reuseAssets ? [] : assets)]) {
  const source = name.startsWith("assets/") ? resolve(assetRoot, name.slice(7)) : resolve(root, name);
  const bytes = await readFile(source);
  if (name.endsWith(".partial") || bytes.length >= 100 * 1048576) throw new Error("Invalid asset: " + name);
  items.set(name, bytes);
}
const files = [...Array.from(items, ([name, bytes]) => ({
  name, bytes: bytes.length, sha256: hash(bytes), type: mime[extname(name)] ?? "application/octet-stream",
  runtime: name === "worker.js" || /^assets\/(model|runtime)\//.test(name)
})), ...(prior?.files.filter(file => file.name.startsWith("assets/")) ?? [])];
const id = hash(JSON.stringify(files)).slice(0, 16);
const release = "const RELEASE = " + JSON.stringify({ version: "0.1.11", id, files }, null, 2) + ";\n";
await writeFile(resolve(root, "release.js"), release);
const sw = await readFile(resolve(root, "sw-source.js"), "utf8");
const bootstrap = Object.fromEntries(["index.html", "style.css", ...scripts, "release.js"].map(name =>
  [name, { type: mime[extname(name)], body: name === "release.js" ? release : String(items.get(name)) }]));
await writeFile(resolve(root, "sw.js"), release + "const RELEASE_SCRIPT = " + JSON.stringify(release) + ";\n" +
  "const BOOTSTRAP = " + JSON.stringify(bootstrap) + ";\n" + sw);

if (standalone) {
  const bundledScript = [release, ...scripts.map(name => String(items.get(name)))].join("\n");
  const css = String(items.get("style.css"));
  if (/<\/script/i.test(bundledScript) || /<\/style/i.test(css)) throw new Error("Unsafe inline packaging");
  let html = String(items.get("index.html"))
    .replace('<html lang="ja">', '<html lang="ja" data-embedded>')
    .replace("script-src 'self' blob:", "script-src 'sha256-" + hash(bundledScript, "base64") + "' blob:")
    .replace("style-src 'self'", "style-src 'sha256-" + hash(css, "base64") + "'")
    .replace("worker-src 'self' blob:", "worker-src blob:")
    .replace('<link rel="stylesheet" href="style.css">', "<style>" + css + "</style>")
    .replace(/<script defer src="[^"]+"><\/script>\r?\n/g, "")
    .replace(/<\/body>\s*<\/html>\s*$/, "<script>" + bundledScript + "</script>\n");
  for (const { name } of files.filter(file => file.runtime)) {
    html += '<script type="application/octet-stream" id="binary-' + name + '">' +
      items.get(name).toString("base64") + "</script>\n";
  }
  html += "</body>\n</html>\n";
  const output = resolve(root, "..", ".build");
  await mkdir(output, { recursive: true });
  await writeFile(resolve(output, "lesson-review.html"), html);
  await writeFile(resolve(output, "LICENSES.txt"), assets.filter(name => name.startsWith("assets/licenses/"))
    .map(name => name + "\n\n" + items.get(name)).join("\n\n"));
  const guide = await readFile(resolve(root, "..", "guide.html"), "utf8");
  const permission = guide.match(/<li id="recording-permission">([^<]+)<\/li>/)?.[1];
  if (!permission) throw new Error("Missing recording permission guidance");
  await writeFile(resolve(output, "TEACHER-START.txt"), [
    "授業の一場面を振り返る", "",
    permission, "",
    "展開した lesson-review.html を Chrome で開きます。ネット接続は不要です。",
    "学校端末の管理拡張、ChromeやOSの通信・同期・ログ送信は、管理担当と別に確認してください。",
    "保存する場合は、ブラウザーの保存先を確認し、匿名化した改善メモだけをダウンロードします。", ""
  ].join("\n"));
}
console.log("Release " + id + " / " + files.length + " files / " + files.reduce((total, file) => total + file.bytes, 0) + " bytes");
