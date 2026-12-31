const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

const origin = 'https://yggdrasilw-spec.github.io';
const entry = origin + '/sonohoka/kakudo_gakushu.html';
const root = path.resolve(__dirname, '..');
const live = process.env.LIVE === '1';
const baseline = process.env.BASELINE === '1';
const sources = new Set(['/sonohoka/kakudo_gakushu.html', '/sonohoka/js/protractor-svg.js',
  '/sonohoka/js/protractor-practice.js']);

async function setup(context) {
  await context.addInitScript(() => { window.feedbackPosts = []; });
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || route.request().method() !== 'GET') return route.abort();
    if (url.pathname === '/sonohoka/edu-feedback/v1/transport.mjs') {
      const body = 'export async function submit(report) { window.feedbackPosts.push(report); if (window.feedbackPosts.length === 1) throw Error("fixture"); }';
      return route.fulfill({ body, contentType: 'text/javascript' });
    }
    if (!sources.has(url.pathname) && !/^\/sonohoka\/edu-feedback\/v1\/[a-z-]+\.mjs$/.test(url.pathname)) return route.abort();
    if (live) return route.continue();
    const file = path.join(root, url.pathname.slice('/sonohoka/'.length));
    return route.fulfill({ path: file, contentType: file.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/javascript; charset=utf-8' });
  });
}

function state(page, section) {
  return page.evaluate(s => s === 's4'
    ? { step: step_S4, position: protractorState_S4, vertex: VERTEX_S4, target: getSnapTargets_S4().targetRight }
    : { step: step_S5, position: protractorState_S5, vertex: VERTEX_S5, target: getSnapTargets_S5().targetRight }, section);
}

async function exercise(browser, section, angle, input) {
  const mobile = input !== 'mouse';
  const context = await browser.newContext({ viewport: { width: mobile ? 390 : 1366, height: 844 },
    hasTouch: mobile, isMobile: mobile, serviceWorkers: 'block' });
  try {
    await setup(context);
    await context.addInitScript(() => { Math.random = () => 0.25; });
    const page = await context.newPage();
    const control = name => page.locator('#' + section + '-' + name);
    const move = control('move-controls');
    const form = control('read-form');
    const status = control('read-status');
    const activate = (locator, key = 'Enter') => input === 'touch' ? locator.tap() :
      input === 'mouse' ? locator.click() : locator.press(key);
    const focused = selector => page.evaluate(async selector => {
      await new Promise(requestAnimationFrame);
      return document.activeElement.matches(selector);
    }, selector);
    await page.goto(entry, { waitUntil: 'domcontentloaded' });
    if (mobile) assert.equal(await page.evaluate(() => matchMedia('(pointer:coarse)').matches), true);
    await activate(page.locator('button[onclick="goTo(\'' + section + '\')"]'));
    await activate(control('modes').locator('[data-mode=practice]'));
    if (section === 's5') await activate(control('extend-ray-buttons').locator('button'), 'Space');
    await move.locator('[data-delta="1,0"]').waitFor();

    for (let n = 0; n < 100; n++) {
      const {step, position, vertex} = await state(page, section);
      if (step === 2) break;
      assert.equal(step, 1);
      const dx = vertex.x - position.x;
      const dy = vertex.y - position.y;
      const direction = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) + ',0' : '0,' + Math.sign(dy);
      await activate(move.locator('[data-delta="' + direction + '"]'), n % 2 ? 'Space' : 'Enter');
    }
    const afterCenter = await focused('#' + section + '-move-controls button[data-turn]:not([hidden])');
    assert.equal((await state(page, section)).step, 2);
    if (input === 'keyboard') assert.equal(afterCenter, !baseline, 'focus after center alignment');

    for (let n = 0; n < 80; n++) {
      const {step, position, target} = await state(page, section);
      if (step === 3) break;
      assert.equal(step, 2);
      const delta = ((target - position.rot + 540) % 360) - 180;
      await activate(move.locator('[data-turn="' + (Math.sign(delta) || 1) + '"]'), n % 2 ? 'Enter' : 'Space');
    }
    const afterRotation = await focused('#' + section + '-read-form select');
    assert.equal((await state(page, section)).step, 3);
    if (input === 'keyboard') assert.equal(afterRotation, !baseline, 'focus after rotation');
    await form.locator('select').selectOption('C');
    await form.locator('input').fill(String(angle));
    await activate(form.getByRole('button', { name: 'こたえあわせ' }), 'Space');
    assert.match(await status.innerText(), /内側と外側を選び直そう/);
    assert.equal(await status.isVisible(), true);
    assert.equal(await page.locator('#' + section).getByRole('status').filter({hasText:'選び直そう'}).count(), 1);
    await form.locator('select').selectOption('A');
    await form.locator('input').fill(String(180 - angle));
    await activate(form.getByRole('button', { name: 'こたえあわせ' }));
    assert.match(await status.innerText(), /目盛りを見直そう/);
    await form.locator('input').fill(String(angle));
    await activate(form.getByRole('button', { name: 'こたえあわせ' }));
    assert.equal(await form.isHidden(), true);
    const exposed = page.locator('#' + section).getByRole('status').filter({hasText:'正解'});
    const ariaResult = await exposed.count();
    assert.equal(ariaResult, baseline ? 0 : 1);
    assert.equal(await status.isVisible(), !baseline);
    if (!baseline) assert.match(await exposed.innerText(), new RegExp('正解！ ' + angle + '°'));
    assert.equal(await focused('#' + section + '-retry'), true);
    if (input === 'keyboard') {
      await page.keyboard.press('Space');
      assert.equal((await state(page, section)).step, section === 's4' ? 1 : 0);
      assert.equal(await status.innerText(), '');
    }
    console.log(section, angle, input, 'center focus:', afterCenter, 'rotation focus:', afterRotation, 'ARIA result:', ariaResult);
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const input of baseline ? ['keyboard'] : ['keyboard', 'touch', 'mouse']) {
      await exercise(browser, 's4', 50, input);
      await exercise(browser, 's5', 120, input);
    }
    if (!baseline) {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      try {
        await setup(context);
        const page = await context.newPage();
        await page.goto(entry);
        await page.locator('[data-edu-feedback="edu-app-51"]').getByRole('button').click();
        const dialog = page.getByRole('dialog');
        await dialog.getByRole('textbox').fill('fixture only');
        await dialog.getByRole('button', { name: '送信', exact: true }).click();
        await dialog.getByRole('button', { name: '再試行', exact: true }).click();
        await dialog.getByText('ご意見を受け付けました。', { exact: true }).waitFor();
        const [original, retry] = await page.evaluate(() => window.feedbackPosts);
        assert.equal(original.appId, 'edu-app-51');
        assert.equal(original.screenId, 'teacher-review');
        assert.deepEqual(retry, original);
        const reviewLink = await page.evaluate(async report => {
          const { readTeacherReview } = await import('/sonohoka/edu-feedback/v1/teacher-context.mjs');
          return readTeacherReview(report).url;
        }, original);
        assert.equal(reviewLink, entry);
        await dialog.getByRole('button', { name: '閉じる', exact: true }).click();
        console.log('teacher feedback mock retry and review link pass');
        assert.equal(await page.getByRole('dialog').count(), 0);
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
