import {after,before,test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright';

const root = resolve('..');
const registry = JSON.parse(await readFile('registry/apps.json','utf8'));
const mirrors = new Map(JSON.parse(await readFile('registry/remote-public-trees.json','utf8'))
  .filter(row=>row.revision).map(row=>[row.repository,row.revision]));
if (registry.some(app=>app.repository==='firebase')) mirrors.set('firebase',null);
const staticExtensions = new Set(['.css','.js','.mjs','.json','.html','.svg','.woff','.woff2','.png','.jpg','.webp']);
const fixture = `<!doctype html><html lang="ja"><meta charset="utf-8"><title>教材テスト</title>
<body><header><h1>時計の教材</h1>__MOUNT__</header>
<main><button id="answer">回答</button><output id="progress">0</output></main>
<script>
  answer.onclick=()=>progress.value=Number(progress.value)+1;
  window.keys=0;document.addEventListener('keydown',()=>window.keys++);
</script></body></html>`;
const mount = '<span data-edu-feedback="test-clock" data-edu-title="時計の教材"></span><script type="module" src="/sonohoka/edu-feedback/v1/feedback.mjs"></script>';
let server, base, browser;
const requests = [];
let successes = 0;
before(async () => {
  server = createServer(async (request,response) => {
    try {
      const path = decodeURIComponent(new URL(request.url,'http://localhost').pathname);
      if (path === '/fixture' || path === '/baseline') {
        response.setHeader('content-type','text/html; charset=utf-8');
        response.end(fixture.replace('__MOUNT__',path === '/fixture' ? mount : ''));
        return;
      }
      const [repository,...parts] = path.slice(1).split('/');
      const relative = repository === 'sonohoka' ? parts.join('/') : mirrors.has(repository) ? parts.join('/') : path.slice(1);
      const sourced = mirrors.has(repository) ? resolve(root,'../edu-feedback-sources',repository) : root;
      const local = resolve(sourced,relative);
      if (!local.startsWith(sourced+sep)) {response.writeHead(404).end();return;}
      const types = {'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
      response.setHeader('content-type',types[extname(local)] || 'application/octet-stream');
      try {
        response.end(await readFile(local));
      } catch {
        if (!process.env.EDU_FETCH_PUBLIC_ASSETS || !mirrors.get(repository) || !staticExtensions.has(extname(local))) {
          response.writeHead(404).end();
          return;
        }
        const encoded = relative.split('/').map(encodeURIComponent).join('/');
        const fetched = await fetch('https://raw.githubusercontent.com/yggdrasilw-spec/'+repository+'/'+mirrors.get(repository)+'/'+encoded,
          {signal:AbortSignal.timeout(7000)});
        if (!fetched.ok) {response.writeHead(404).end();return;}
        response.end(Buffer.from(await fetched.arrayBuffer()));
      }
    } catch {response.writeHead(404).end();}
  });
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  base = 'http://127.0.0.1:'+server.address().port;
  browser = await chromium.launch({headless:true,...(process.env.EDU_CHROME ? {executablePath:process.env.EDU_CHROME} : {})});
});
after(async () => {await browser?.close();server?.close();});

const trigger = page => page.getByRole('button',{name:'先生向け ご意見'});
const dialog = page => page.getByRole('dialog');
const field = page => page.getByRole('textbox',{name:/ご意見/});

test('no Firebase at startup, instant dialog, keyboard isolation and same-ID retry', async () => {
  const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await page.route('**/transport.mjs',route => route.fulfill({contentType:'text/javascript',body:`
    export async function submit(payload) {
      window.attempts ??= [];
      window.attempts.push(payload);
      if (window.attempts.length === 1) throw Error('offline');
    }
    export async function history() {
      window.historyReads = (window.historyReads || 0) + 1;
      return {rows:[{heading:'<img src=x onerror=alert(1)>',date:'2026/12/01',
        summary:'感想',improvement:'改善済み'}],cursor:null};
    }`}));
  page.on('request',req => requests.push(req.url()));
  // Warm the browser and alternate navigations at the same origin.
  await page.goto(base+'/baseline');
  const baselineMs = [], integratedMs = [];
  for (let sample=0;sample<7;sample++) {
    for (const [path,times] of [['/baseline',baselineMs],['/fixture',integratedMs]]) {
      await page.goto(base+path);
      times.push(await page.evaluate(() => performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd));
    }
  }
  const median = times => times.sort((a,b)=>a-b)[Math.floor(times.length/2)];
  await page.goto(base+'/baseline');
  await page.getByRole('button',{name:'回答'}).click();
  assert.equal(await page.locator('#progress').textContent(),'1');
  await page.goto(base+'/fixture');
  await trigger(page).waitFor();
  assert.ok(requests.every(url => !/transport|gstatic|firebase|googleapis/.test(url)));
  await page.getByRole('button',{name:'回答'}).click();
  const elapsed = await trigger(page).evaluate(button => {
    const start = performance.now();
    button.click();
    if (!Array.from(document.querySelectorAll('body > div')).some(node => node.shadowRoot?.querySelector('dialog')?.open)) throw Error('Dialog did not open synchronously');
    return performance.now()-start;
  });
  assert.ok(await dialog(page).isVisible());
  assert.ok(await dialog(page).getByRole('button',{name:'送信'}).isDisabled());
  await field(page).pressSequentially('a');
  assert.equal(await page.evaluate(() => window.keys),0);
  await field(page).fill('児童情報を含まないテスト');
  await dialog(page).getByRole('button',{name:'送信',exact:true}).click();
  await dialog(page).getByRole('button',{name:'再試行'}).waitFor();
  await field(page).press('Escape');
  await dialog(page).waitFor({state:'hidden'});
  await page.waitForFunction(() => document.querySelector('[data-edu-feedback]')?.shadowRoot?.activeElement?.matches('.trigger'));
  await trigger(page).click();
  assert.equal(await field(page).inputValue(),'児童情報を含まないテスト');
  await dialog(page).getByRole('button',{name:'再試行'}).click();
  await page.getByText('ご意見を受け付けました。').waitFor();
  const attempts = await page.evaluate(()=>window.attempts);
  assert.equal(attempts.length,2);
  assert.deepEqual(attempts[0],attempts[1]);
  const history = page.getByRole('tab',{name:'改善履歴'});
  assert.equal(await page.evaluate(()=>window.historyReads),undefined);
  await history.click();
  await page.getByRole('heading',{name:'<img src=x onerror=alert(1)>'}).waitFor();
  assert.equal(await dialog(page).locator('img').count(),0);
  await page.getByRole('tab',{name:'ご意見を送る'}).click();
  await history.click();
  assert.equal(await page.evaluate(()=>window.historyReads),1);
  await page.getByRole('button',{name:'閉じる'}).click();
  assert.equal(await page.locator('#progress').textContent(),'1');
  const download = await page.evaluate(() => performance.getEntriesByType('resource').find(entry=>entry.name.endsWith('/feedback.mjs'))?.decodedBodySize);
  console.log(JSON.stringify({fixtureBaselineDomContentLoadedMedianMs:median(baselineMs),fixtureIntegratedDomContentLoadedMedianMs:median(integratedMs),startupFirebaseRequests:0,dialogOpenMs:elapsed,sharedModuleBytes:download}));
  await page.close();
});

test('transport outage stays inside the modal',async () => {
  const page = await browser.newPage({viewport:{width:844,height:390},hasTouch:true});
  await page.route('**/transport.mjs',route=>route.abort());
  await page.goto(base+'/fixture');
  await trigger(page).click();
  await field(page).fill('テスト');
  await page.getByRole('button',{name:'送信',exact:true}).click();
  await page.getByRole('button',{name:'再試行'}).waitFor();
  assert.equal(await field(page).inputValue(),'テスト');
  await page.getByRole('button',{name:'閉じる'}).click();
  await page.getByRole('button',{name:'回答'}).click();
  assert.equal(await page.locator('#progress').textContent(),'1');
  await page.close();
});

test('portfolio opens site-wide history and submits under its own registered ID', async () => {
  const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try {
    await page.route('**/*', route => {
      const request = route.request();
      return request.url().startsWith(base + '/') && !['image','media'].includes(request.resourceType())
        ? route.continue() : route.abort();
    });
    await page.route('**/edu-feedback/v1/**', async route => {
      const name = new URL(route.request().url()).pathname.split('/').at(-1);
      const body = name === 'transport.mjs' ? `
        export async function history(appId) {
          window.portfolioHistoryAppId = appId;
          return {rows:[{heading:'公開済みの改善',date:'2026/12/24',improvement:'表示を改善'}],cursor:null};
        }
        export async function submit(payload) { window.portfolioSubmission = payload; }
      ` : await readFile(resolve(root,'edu-feedback/v1',name));
      await route.fulfill({body,headers:{'access-control-allow-origin':'*','content-type':'text/javascript'}});
    });
    const transport = [];
    page.on('request', request => {
      if (request.url().endsWith('/transport.mjs')) transport.push(request.url());
    });
    await page.goto(base+'/sonohoka/app_links_portfolio.html',{waitUntil:'domcontentloaded'});
    const history = page.getByRole('button',{name:'最近の改善',exact:true});
    const write = page.getByRole('button',{name:'作品集に改善要望を送る'});
    await write.waitFor();
    assert.equal(transport.length,0);
    assert.ok((await history.boundingBox()).y < (await page.locator('#searchInput').boundingBox()).y);
    await history.click();
    await page.getByRole('heading',{name:'公開済みの改善'}).waitFor();
    assert.equal(await page.evaluate(() => window.portfolioHistoryAppId),null);
    await page.getByRole('button',{name:'閉じる'}).click();
    await write.click();
    await field(page).fill('作品集のローカルテスト');
    await page.getByRole('button',{name:'送信',exact:true}).click();
    await page.getByText('ご意見を受け付けました。').waitFor();
    const payload = await page.evaluate(() => window.portfolioSubmission);
    assert.equal(payload.appId,'edu-overview');
    assert.equal(payload.comment,'作品集のローカルテスト');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.querySelector('#portfolioFeedback [data-edu-feedback]')
      ?.shadowRoot?.activeElement?.textContent === '作品集に改善要望を送る');
  } finally {
    await page.close();
  }
});

test('registered entries expose a normal-flow mount on narrow and wide screens', {timeout:420000}, async () => {
  const selection = new Set((process.env.EDU_APPS || '').split(',').filter(Boolean));
  const rows = registry.filter(app=>app.integration==='staged' &&
    (process.env.EDU_EXTERNAL ? app.repository !== 'sonohoka' : app.repository === 'sonohoka') &&
    (!selection.size || selection.has(app.appId)));
  assert.ok(rows.length > 0);
  const queue = [...rows];
  const errors = [];
  const checks = {};
  await Promise.all(Array.from({length:3},async () => {
    const context = await browser.newContext({serviceWorkers:'block'});
    await context.route('**/firebase/submarine-race/firebase-config.js',route=>route.fulfill({
      contentType:'text/javascript',
      body:`const submarineAuth={currentUser:{uid:'offline-check'}};
        const submarineDb={ref:()=>({on:(_event,callback)=>callback({val:()=>0})})};
        const ensureSubmarineAuth=async()=>{};
        const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));`
    }));
    await context.route('https://yggdrasilw-spec.github.io/sonohoka/edu-feedback/v1/**',
      async route=>route.fulfill({
        body:await readFile(resolve(root,new URL(route.request().url()).pathname.replace('/sonohoka/',''))),
        headers:{'access-control-allow-origin':'*','content-type':'text/javascript'}
      }));
    await context.route(/^https?:\/\/(?!127\.0\.0\.1|yggdrasilw-spec\.github\.io\/sonohoka\/edu-feedback\/v1)/,route=>{
      const url = new URL(route.request().url());
      const allowed = [
        'cdn.tailwindcss.com','fonts.googleapis.com','fonts.gstatic.com','cdn.jsdelivr.net',
        'unpkg.com','cdnjs.cloudflare.com'
      ];
      return process.env.EDU_FETCH_PUBLIC_ASSETS && route.request().method() === 'GET' && allowed.includes(url.hostname)
        ? route.continue() : route.abort();
    });
    const page = await context.newPage();
    while (queue.length) {
      const app = queue.shift();
      try {
        for (const [width,height] of [[390,844],[1366,768],[844,390]]) {
          await page.setViewportSize({width,height});
          await page.goto(base+'/'+app.repository+'/'+app.source,{waitUntil:'domcontentloaded',timeout:20000});
          if (app.qaStart) {
            const start = page.locator(app.qaStart);
            if (await start.isVisible()) await start.click({timeout:5000});
          }
          const button = app.appId === 'edu-overview' ? page.getByRole('button',{name:'最近の改善'}) : trigger(page);
          await button.waitFor({timeout:4000});
          if (app.iconOnly) await page.waitForFunction(() => {
            const node = document.querySelector('[data-edu-icon-only]');
            return node?.shadowRoot?.querySelector('button')?.getBoundingClientRect().height >= 23.95;
          },null,{timeout:3000});
          const placement = await button.evaluate((el,existingPanel) => {
            const host = el.getRootNode().host;
            const enclosing = [];
            const allowedPanel = existingPanel ? host.closest(existingPanel) : null;
            for (let item=host;item;item=item.parentElement) {
              if (getComputedStyle(item).position !== 'fixed') continue;
              const bounds = item.getBoundingClientRect();
              if (bounds.height < innerHeight * .45 && item !== allowedPanel) {
                enclosing.push(item.id || item.className || item.tagName);
              }
            }
            const rect = el.getBoundingClientRect();
            return {fixed:enclosing,height:rect.height,left:rect.left,right:rect.right,width:innerWidth,buttonWidth:rect.width};
          },app.existingPanel || null);
          assert.deepEqual(placement.fixed,[]);
          const minimum = app.iconOnly ? 23.95 : 44;
          assert.ok(placement.height>=minimum && placement.buttonWidth>=minimum && placement.left>=-1 && placement.right<=placement.width+1,JSON.stringify(placement));
          if (app.iconOnly) assert.equal(await button.evaluate(el=>el.textContent.trim()),'');
          await button.click({timeout:3500});
          const feedbackDialog = page.getByRole('dialog',{name:app.name,exact:true});
          await feedbackDialog.waitFor({timeout:3000});
          await feedbackDialog.getByRole('button',{name:'閉じる'}).click({timeout:5000});
          await feedbackDialog.waitFor({state:'hidden',timeout:3000});
        }
        successes++;
        checks[app.appId] = {passed:true};
      } catch (error) {
        errors.push(app.appId+': '+error.message.split('\n').slice(0,12).join(' '));
        checks[app.appId] = {passed:false,details:error.message,viewport:page.viewportSize()};
      }
    }
    await context.unrouteAll({behavior:'ignoreErrors'});
    await context.close();
  }));
  console.log('Verified placements '+successes+'/'+rows.length);
  if (process.env.EDU_QA_REPORT) await writeFile(process.env.EDU_QA_REPORT,JSON.stringify(checks,null,2));
  assert.deepEqual(errors,[]);
});
