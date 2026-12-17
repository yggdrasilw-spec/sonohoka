const assert = require('node:assert/strict');
let playwright;
try { playwright = require('playwright'); }
catch { playwright = require('C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'); }
const base = process.env.APP_URL || 'http://127.0.0.1:18945/';
const cards = [
  [164,'warizan_bunshodai','warizan-bunshodai'],
  [165,'nishimuku_zuki','edu-app-165'],
  [166,'junishi_master','edu-app-166'],
  [167,'iroha_master','edu-app-167'],
  [168,'jidousha_kougyou','edu-app-168'],
  [169,'menseki_guide','edu-app-169'],
  [170,'bunsuu_master5','edu-app-170'],
  [171,'kuraidori_master2','edu-app-171']
];

async function enter(page,mode) {
  const menu = page.locator('[data-menu-mode="' + mode + '"]');
  if (!await menu.isVisible()) await page.click('#menuBtn');
  await menu.click();
}
const pressText = (loc,text) => loc.getByRole('button',{name:text,exact:true}).click();

const review = {
  async 164(p) {
    for (const mode of ['share','group']) {
      await p.locator('[data-mode="' + mode + '"]').click();
      for (let i=0;i<6;i++) {
        const lines = await p.locator('#problem .story-line').allTextContents();
        const [total,divisor] = lines.slice(0,2).map(line=>Number(line.match(/[0-9]+/)[0]));
        const quotient = total / divisor;
        assert.equal(Number.isInteger(quotient),true);
        if (!i) {
          await p.click('#check');
          assert.match(await p.locator('#feedback').innerText(),/マス/);
          await p.click('#hint');
          assert.ok(await p.locator('#visual').isVisible());
          for (const [selector,value] of [['#dividend',total],['#divisor',quotient],['#quotient',divisor]]) await p.fill(selector,String(value));
          await p.click('#check');
          assert.equal(await p.locator('#divisor').getAttribute('aria-invalid'),'true');
        }
        for (const [selector,value] of [['#dividend',total],['#divisor',divisor],['#quotient',quotient]]) await p.fill(selector,String(value));
        await p.click('#check');
        await p.locator('#next').waitFor();
        await p.click('#next');
      }
      await p.locator('#retry').waitFor();
    }
  },
  async 165(p) {
    await enter(p,'quiz');
    const months = new Set();
    const short = new Set([2,4,6,9,11]);
    for(let i=0;i<12;i++) {
      const month = Number((await p.locator('#quizMonthBig').innerText()).match(/\d+/)[0]);
      months.add(month);
      await p.click(short.has(month)?'#choiceShortBtn':'#choiceLongBtn');
      if(month===2) assert.match(await p.locator('#quizFbDays').innerText(),/28日.*29日/);
      await p.click('#quizNextBtn');
    }
    assert.equal(months.size,12);
    assert.match(await p.locator('body').innerText(),/100\s*[%％]|12\s*\/\s*12/);
    await enter(p,'learn');
  },
  async 166(p) {
    await enter(p,'learn');
    for (const [year,char] of [[1900,'子'],[2024,'辰'],[2026,'午'],[2100,'申']]) {
      await p.fill('#birthYearInput',String(year));
      await p.locator('#birthYearInput').press('Tab');
      assert.match(await p.locator('#birthResult').innerText(),new RegExp(year+'.*'+char));
      assert.equal(await p.locator('.z-card.birth-highlight').count(),1);
    }
    await p.fill('#birthYearInput','2024.5');
    await p.locator('#birthYearInput').press('Tab');
    assert.equal(await p.locator('#birthYearInput').getAttribute('aria-invalid'),'true');
    assert.equal(await p.locator('.z-card.birth-highlight').count(),0);
    await p.click('#yearPlusBtn');
    assert.equal(await p.locator('#birthYearInput').inputValue(),'2100');
    await enter(p,'sort');
    await p.locator('[data-course="all"]').click();
    await p.click('#sortHintBtn');
    await p.click('#sortResetBtn');
  },
  async 167(p) {
    await enter(p,'learn');
    await p.click('#secretToggleBtn');
    const order = (await p.locator('#tiles47Grid .tile-47-char').allTextContents()).join('');
    assert.equal(order,'いろはにほへとちりぬるをわかよたれそつねならむうゐのおくやまけふこえてあさきゆめみしゑひもせす');
    assert.equal(new Set(order).size,47);
    await p.locator('[data-order47="aiueo"]').click();
    assert.equal((await p.locator('#tiles47Grid .tile-47-char').allTextContents())[0],'あ');
    await p.click('#secretToggleBtn');
    await enter(p,'emaki');
    await p.locator('[data-act="3"]').click();
    await p.click('#prevActBtn');
    await p.evaluate(()=>window.__openMenu());
    await enter(p,'learn');
  },
  async 168(p) {
    const correct = [
      [['ライン','正確'],[0,4,5]],
      [['作業','関連'],['い','う','あ']],
      [['あ：自動車専用船で運ぶ'],['輸送','くらし'],['費用','産業']],
      [['ア','ウ','エ','イ'],'writing']
    ];
    for (const [section,questions] of correct.entries()) {
      await p.locator('#cards button').nth(section).click();
      for (const [index,answers] of questions.entries()) {
        if(answers==='writing') {
          await p.fill('#writeBox','　');
          await p.click('#checkBtn');
          assert.match(await p.locator('#fb').innerText(),/自分のことば/);
          await p.fill('#writeBox','人。環境。');
          await p.click('#checkBtn');
          assert.match(await p.locator('#fb').innerText(),/見比べ/);
          assert.doesNotMatch(await p.locator('#fb').innerText(),/大正解/);
        } else {
          if (!index) {
            await p.click('#checkBtn');
            assert.match(await p.locator('#fb').innerText(),/えらんでね/);
          }
          if (typeof answers[0] === 'number') {
            for(const i of answers)await p.locator('#qbox .opt').nth(i).click();
          } else {
            const groups = await p.locator('#qbox .opts, #qbox .matchrow').all();
            assert.equal(groups.length,answers.length);
            for(const [i,text] of answers.entries()) await pressText(groups[i],text);
            assert.equal(await p.locator('#qbox .sel').count(),answers.length);
          }
          await p.click('#checkBtn');
          assert.match(await p.locator('#fb').innerText(),/大正解/);
        }
        await p.click('#nextQ');
      }
    }
  },
  async 169(p) {
    // Independently calculated from the labelled dimensions and the type of figure.
    const areas = [6*4,4*5,6*4/2,4*5/2,(3+5)*4/2,(3+4)*6/2,6*4/2,6*4+6*4/2,
      6*4,(4+6)*5/2,8*6-4*3/2,6*(10-2),24/6,(4+8)*5/2,8*5/2,7*4,10*8/2];
    for (const [i,area] of areas.entries()) {
      await p.locator('.pbtn').nth(i).click();
      if ([1,3].includes(i)) {
        const geometry = await p.locator('#figBox svg').evaluate(svg=>{
          const polygon = svg.querySelector('polygon').getAttribute('points').split(' ');
          const line = svg.querySelector('line[stroke-dasharray="10 7"]');
          return {polygon, apex:line.getAttribute('x1')+','+line.getAttribute('y1'),
            foot:Number(line.getAttribute('x2')), base:Math.min(...polygon.map(x=>x.split(',').map(Number)).filter(([,y])=>y===Number(line.getAttribute('y2'))).map(([x])=>x))};
        });
        assert.ok(geometry.polygon.includes(geometry.apex) && geometry.foot < geometry.base,i);
      }
      for(let step=0;step<3;step++) await p.click('#nextStep');
      if(i===0) {
        for (const invalid of ['24abc','24.0.0','24 0','0x18']) {
          await p.fill('#ansInput',invalid);
          await p.click('#ansCheck');
          assert.match(await p.locator('#fb').innerText(),/数だけ/);
        }
      }
      await p.fill('#ansInput',i===0?'２４':String(area));
      if(i===2) {
        await p.click('#normalBtn');
        assert.equal(await p.locator('#ansInput').inputValue(),String(area));
      }
      await p.locator('#ansInput').press('Enter');
      assert.match(await p.locator('#fb').innerText(),/大正解/);
      assert.equal(await p.locator('#ansUnit').innerText(),i===11?'m²':i===12?'cm':'cm²');
      await p.click('#tocBtn');
    }
  },
  async 170(p) {
    const totals = await p.evaluate(()=>{
      const app=window.__bunsuu;
      const count={};
      for (const mode of ['full','fast']) {
        app.settings.mode=mode;
        count[mode]=0;
        for (const problem of app.PROBLEMS) {
          app.openLesson(problem.id);
          const steps=app.stepsFor(problem);
          if (mode==='fast' && steps.some(step=>['think','think_div','kuku'].includes(step.type))) throw Error(problem.id);
          for(let i=0;i<steps.length;i++) {
            app.setIdx(i);
            const content=document.querySelector('#screen-lesson') || document.body;
            if(!content.textContent.trim()) throw Error('empty '+problem.id+' '+i);
            count[mode]++;
          }
          app.goHome();
        }
      }
      return {size:app.PROBLEMS.length,count};
    });
    assert.equal(totals.size,17);
    assert.ok(totals.count.full>totals.count.fast && totals.count.fast>=17);
    await p.click('#settings-btn');
    await p.click('#settings-btn');
  },
  async 171(p) {
    for(const [num,kana,kanji] of [
      [1383,'せんさんびゃくはちじゅうさん','千三百八十三'],
      [6000,'ろくせん','六千'],[7008,'ななせんはち','七千八'],
      [3800,'さんぜんはっぴゃく','三千八百'],[8643,'はっせんろっぴゃくよんじゅうさん','八千六百四十三'],
      [5004,'ごせんよん','五千四']]) {
      const got=await p.evaluate(num=>[readingOf(num),kanjiOf(num)],num);
      assert.deepEqual(got,[kana,kanji]);
    }
    assert.equal(await p.locator('[data-prob]').count(),9);
    await p.locator('[data-prob="c1"]').click();
    await p.click('#btnNext');
    await p.click('#btnHint');
    await p.click('#btnHome');
    await p.locator('[data-practice="write"]').click();
    await p.click('#btnSettings');
    await p.click('#setClass');
    assert.equal(await p.locator('#btnTeacher').isDisabled(),true);
    await p.click('#btnSettings');
  }
};

async function feedback(p,id,requests) {
  assert.ok(!requests.some(url=>/gstatic\.com\/firebasejs|identitytoolkit\.googleapis\.com|firestore\.googleapis\.com/.test(url)));
  const mount = p.locator('[data-edu-feedback="' + id + '"]');
  assert.equal(await mount.count(),1,id);
  for (const [width,height] of [[1024,600],[768,1024],[390,844]]) {
    await p.setViewportSize({width,height});
    const trigger = mount.getByRole('button',{name:'先生向け ご意見'});
    await trigger.click();
    const modal=p.getByRole('dialog');
    await modal.waitFor();
    assert.equal(await modal.getByRole('button',{name:'送信',exact:true}).isDisabled(),true);
    await p.keyboard.press('Escape');
    await modal.waitFor({state:'hidden'});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
}

(async()=>{
  const browser=await playwright.chromium.launch({headless:true,channel:'msedge'});
  const failures=[];
  try {
    for (const [card,file,id] of cards) {
      const page=await browser.newPage({viewport:{width:1280,height:720}});
      page.setDefaultTimeout(4000);
      const errors=[],requests=[];
      page.on('pageerror',error=>errors.push(error.message));
      page.on('request',r=>requests.push(r.url()));
      try {
        const response=await page.goto(new URL(file+'.html?audit=20261217',base).href);
        assert.equal(response.status(),200);
        await review[card](page);
        await feedback(page,id,requests);
        assert.deepEqual(errors,[]);
        console.log('PASS',card,file);
      } catch(error) {
        console.error('FAIL',card,file,error.message);
        failures.push(card);
      } finally { await page.close(); }
    }
    assert.deepEqual(failures,[]);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
