import assert from "node:assert/strict";
import { createHash, X509Certificate } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:https";
import { createRequire } from "node:module";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.LESSON_PLAYWRIGHT || "playwright-core");
const root = fileURLToPath(new URL("../", import.meta.url));
const args = new Set(process.argv.slice(2));
const publicRun = args.has("--public");
const offlineRun = args.has("--offline");
const lesson = args.has("--lesson");
const missingModel = args.has("--missing-model");
const routes = "/sonohoka/lesson-review/run/";
const build = resolve(process.env.LESSON_QA_BUILD || resolve(root, ".build"));
const fixture = process.env.LESSON_QA_VOICE;
assert(fixture, "LESSON_QA_VOICE must be a synthetic WAV fixture");
const requestsAtServer = [];
let server, browser;
try {
  let origin = "https://yggdrasilw-spec.github.io";
  let pin;
  if (!publicRun) {
    const cert = await readFile(resolve(build,"qa-tls-cert.pem"));
    const key = await readFile(resolve(build,"qa-tls-key.pem"));
    pin = createHash("sha256").update(new X509Certificate(cert).publicKey.export({type:"spki",format:"der"})).digest("base64");
    const mime = {".js":"text/javascript",".html":"text/html; charset=utf-8",".css":"text/css",".json":"application/json",".wasm":"application/wasm"};
    const app = resolve(root,"run");
    server = createServer({cert,key},async (req,res) => {
      requestsAtServer.push({url:req.url, method:req.method, body:Boolean(req.headers["content-length"] || req.headers["transfer-encoding"])});
      if (!req.url.startsWith(routes)) return res.writeHead(404).end();
      const file = resolve(app,req.url.slice(routes.length) || "index.html");
      if (!file.startsWith(app + sep)) return res.writeHead(404).end();
      try { res.writeHead(200,{"Content-Type":mime[extname(file)] || "application/octet-stream"}).end(await readFile(file)); }
      catch { res.destroy(); }
    });
    await new Promise(resolve => server.listen(0,"127.0.0.1",resolve));
    origin = "https://127.0.0.1:" + server.address().port;
  }
  browser = await chromium.launch({channel:"chrome",headless:true,args:[
    "--disable-background-networking",
    ...(publicRun ? [] : ["--ignore-certificate-errors-spki-list="+pin, "--proxy-server=http://127.0.0.1:9"]),
    "--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",
    "--use-file-for-fake-audio-capture="+fixture
  ]});
  const context = await browser.newContext({viewport:{width:320,height:600}});
  const page = await context.newPage();
  const client = await context.newCDPSession(page);
  const requests = [], errors = [], downloads = [], prompts = [];
  let approve = true;
  page.on("dialog", async dialog => {
    prompts.push(dialog.message());
    if (approve) await dialog.accept();
    else await dialog.dismiss();
  });
  page.on("download", download => downloads.push(download.suggestedFilename()));
  page.on("pageerror", error => errors.push(error.message));
  context.on("request", r => {
    if (/^https?:/.test(r.url())) requests.push({url:r.url(),method:r.method(),body:r.postData()!==null});
  });
  await page.addInitScript(() => {
    const createWorker = window.Worker;
    const gUM = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    window.qa = {calls:0,tracks:[],models:0,violations:[]};
    window.Worker = class extends createWorker {
      constructor(url,opt) { super(url,opt); if(opt?.name==="lesson-review") qa.models++; }
    };
    navigator.mediaDevices.getUserMedia = async constraints => {
      qa.calls++;
      const stream = await gUM(constraints);
      qa.tracks.push(...stream.getTracks());
      return stream;
    };
    document.addEventListener("securitypolicyviolation",e=>qa.violations.push(e.violatedDirective));
  });
  const $ = id => page.locator("#"+id);
  const status = (id,fragment,timeout=30000) => $(id).filter({hasText:fragment}).waitFor({state:"attached",timeout});
  async function connection(online) {
    await context.setOffline(!online);
    if ((await page.evaluate(()=>navigator.onLine)) !== online) {
      await client.send("Network.enable");
      await client.send("Network.emulateNetworkConditions",{offline:!online,latency:0,downloadThroughput:-1,uploadThroughput:-1});
    }
    assert.equal(await page.evaluate(()=>navigator.onLine),online);
  }
  const storage = () => page.evaluate(async () => {
    const cache = await Promise.all((await caches.keys()).sort().map(async name => ({
      name, requests:(await (await caches.open(name)).keys()).map(req=>req.url).sort()
    })));
    return {local:Object.entries(localStorage),session:Object.entries(sessionStorage),db:await indexedDB.databases(),cache};
  });
  if (publicRun) {
    await page.goto(origin+"/sonohoka/app_links_portfolio.html");
    await page.locator('a.btn.primary[href="lesson-review/run/"]').click();
    await page.waitForURL(origin+routes);
  } else await page.goto(origin+routes);
  await status("package-status","\u6e96\u5099\u6e08\u307f",150000);
  const manifest = await readFile(resolve(root, "run", "release.js"), "utf8");
  const expected = JSON.parse(manifest.trim().replace(/^const RELEASE = |;$/g, "")).version;
  assert.equal(await page.evaluate(()=>RELEASE.version),expected);
  if (missingModel) {
    assert(await page.evaluate(async () => (await caches.open(cacheName)).delete(
      key(RELEASE.files.find(file=>file.name.includes("encoder_model_quantized.onnx")).name))));
  }
  if (offlineRun) await connection(false);
  if (offlineRun || missingModel) await page.reload();
  if (offlineRun) await connection(false);
  await status("package-status",missingModel?"\u8cc7\u6750\u304c\u4e0d\u8db3":"\u6e96\u5099\u6e08\u307f");
  assert.equal(await page.evaluate(()=>navigator.onLine),!offlineRun);
  const before = await storage();
  assert.deepEqual([before.local,before.session,before.db],[[],[],[]]);
  const appCut = requests.length;
  const serverCut = requestsAtServer.length;

  await $("show-teacher").press("Enter");
  if (lesson) {
    await $("mic-mode").selectOption("lesson");
    await $("mic-compact").check();
  }
  assert.equal(await page.evaluate(()=>qa.calls),0);
  await $("mic-consent").check();
  await $("show-recorder").press("Enter");
  assert(await $("mic-start").isEnabled());
  await $("mic-start").press("Space");
  await status("mic-phase","\u308d\u304f\u304a\u3093\u3061\u3085\u3046");
  await status("mic-time","00:07");
  if (lesson) {
    await $("mic-start").press("Space");
    await status("mic-phase","\u308d\u304f\u304a\u3093 \u3067\u304d\u307e\u3057\u305f");
    await $("mic-start").press("Space");
    await page.waitForFunction(()=>recordedPlayer.playing);
    await $("mic-handoff").click();
  } else {
    await $("show-teacher").press("Enter");
  }
  await status("file-status","\u9332\u97f3\u3092\u505c\u6b62\u3057\u307e\u3057\u305f");
  await $("recorded-player").waitFor();
  await page.waitForFunction(()=>qa.tracks.every(t=>t.readyState==="ended"));
  const initial = await page.evaluate(()=>{
    window.qaWave = state.wave;
    return {compact:Boolean(state.wave.compact),duration:state.wave.duration,models:qa.models};
  });
  assert(initial.duration>6 && initial.duration<13);
  assert.equal(initial.compact,lesson);
  assert.equal(initial.models,0);
  await $("recorded-play").press("Enter");
  await page.waitForFunction(()=>recordedPlayer.playing);
  await $("recorded-stop").press("Space");
  await $("goal").fill("Synthetic classroom goal");
  await $("start").fill("1");
  await $("finish").fill("7");
  await $("transcribe").click();
  if (missingModel) {
    await status("file-status","\u9332\u97f3\u306f\u3053\u306e\u30da\u30fc\u30b8\u3067\u805e\u304d\u76f4\u305b\u307e\u3059");
    assert.equal(await page.evaluate(()=>qa.models),0);
  } else {
    await status("file-status","\u6587\u5b57\u8d77\u3053\u3057\u5b8c\u4e86",180000);
    await status("selection-time","\u6240\u8981\u6642\u9593\u306e\u76ee\u5b89");
    assert(await page.evaluate(()=>state.segments.length>0));
    await page.evaluate(()=>{ window.qaSegments=state.segments; });
    approve=false;
    await $("transcribe").click();
    assert.match(prompts.at(-1),/\u539f\u97f3\u306f\u6b8b\u308a\u307e\u3059/);
    assert(await page.evaluate(()=>state.wave===qaWave && state.segments===qaSegments));
    approve=true;
    await $("transcribe").click();
    await status("progress","\u65e5\u672c\u8a9e\u30e2\u30c7\u30eb\u3092\u6e96\u5099\u4e2d");
    await $("cancel").click();
    assert(await page.evaluate(()=>state.wave===qaWave && state.segments===qaSegments));
  }
  await page.goBack();
  assert(await $("recorder-view").isVisible());
  await page.goForward();
  assert(await $("teacher-view").isVisible());
  assert(await page.evaluate(()=>state.wave===qaWave && (typeof qaSegments==="undefined" || state.segments===qaSegments)));
  await connection(offlineRun);
  assert(await page.evaluate(()=>state.wave===qaWave && $("mic-consent").checked));
  await connection(!offlineRun);
  const invalid = {name:"synthetic-invalid.wav",mimeType:"audio/wav",buffer:Buffer.from("synthetic-invalid")};
  approve=false;
  await $("recording").setInputFiles(invalid);
  assert.match(prompts.at(-1),/授業の状況入力は残ります/);
  assert(await page.evaluate(()=>state.wave===qaWave));
  approve=true;
  await $("recording").setInputFiles(invalid);
  await status("file-status","WAV");
  assert(await page.evaluate(()=>state.wave===qaWave && (typeof qaSegments==="undefined" || state.segments===qaSegments)));
  await $("show-recorder").click();
  await $("mic-redo").press("Enter");
  await $("mic-redo-back").press("Enter");
  assert(await page.evaluate(()=>state.wave===qaWave));
  await $("mic-redo").click();
  await $("mic-redo-confirm").click();
  await $("show-teacher").click();
  assert(await page.evaluate(()=>!state.wave && state.segments.length===0 && $("mic-consent").checked));
  assert.equal(await $("goal").inputValue(),"Synthetic classroom goal");
  approve=false;
  await $("end").click();
  assert.equal(await $("goal").inputValue(),"Synthetic classroom goal");
  approve=true;
  await $("end").click();
  assert.equal(await $("goal").inputValue(),"");
  assert.equal(await $("mic-consent").isChecked(),false);
  assert.equal(await $("note").inputValue(),"");
  assert.deepEqual(downloads,[]);
  assert.deepEqual(errors,[]);
  assert.deepEqual(await page.evaluate(()=>qa.violations),[]);
  assert.deepEqual(await storage(),before);
  const browserRequests=requests.slice(appCut);
  const serverRequests=requestsAtServer.slice(serverCut);
  const onlyUpdate = (r, prefix) => r.method==="GET" && !r.body && r.url===prefix+routes+"sw.js";
  assert(browserRequests.every(r=>onlyUpdate(r,origin)),JSON.stringify(browserRequests));
  assert(serverRequests.every(r=>onlyUpdate(r,"")),JSON.stringify(serverRequests));
  console.log(JSON.stringify({publicRun,offlineRun,lesson,missingModel,capture:initial,
    recognizers:await page.evaluate(()=>qa.models),browserRequests,serverRequests,storageUnchanged:true,
    appNavigationPreserved:true,networkSwitchPreserved:true,retakeScoped:true,explicitClear:true,
    chrome:browser.version(),release:await page.evaluate(()=>RELEASE.id)}));
} finally {
  await browser?.close();
  if (server) await new Promise(resolve=>server.close(resolve));
}
