/* 教材191 思考力チャレンジ UX改善（ui_ux.md 反映）
   - ヒント3段階化（視点→穴埋め式→答えの型）
   - 相棒キャラの会話吹き出しフィードバック
   - ステップ3（説明ラボ）の段階表示 ①立場→②カード→③プレビュー
   - 提出後の「相手の反応コメント」
   - リセットの「このテーマだけ／このパート／全体」区別
   - 目次からの ?theme=Tn 直接入場、T7完了画面のまとめ・目次復帰
   既存エンジン・保存キー g6_math_think_v1・テーマ別記録スキーマは変更しない。 */
(function () {
  'use strict';
  var themes = window.THINK_THEMES || [];
  if (!themes.length) return;
  var KEY = 'g6_math_think_v1';
  var currentThemeId = themes[0].id;

  /* ---------- ヒント3段階化 ---------- */
  // ステップ1・2の3段目（答えの型。最後の計算は自分で）
  var HINT3 = {
    T1: [
      '答えの型：式は「y ＝ □ × x」（□は1セット分の枚数）。箱の数は「18 ÷ 6 ＝ □箱」。計算して、選択肢の組み合わせと比べよう。',
      '答えの型：「4 ÷ 2/5 ＝ 4 × 5/2 ＝ □（セット）」。逆数をかけて計算しよう。'
    ],
    T2: [
      '答えの型：「点対称だけのマーク」と「角は60°のまま」の組み合わせを探そう。拡大で変わるのは辺の長さだけだよ。',
      '答えの型：「314 × 4 ＝ □ cm²」。1こ分の面積を4こ分にしよう。'
    ],
    T3: [
      '答えの型：「20 × 100 ＝ □ m」。地図の長さに、1 cm分の実際の長さをかけよう。',
      '答えの型：時間は「40 ＋ 65 ＝ □分」、広場は「約370 m²」。制限時間と必要な広さに、それぞれ比べよう。'
    ],
    T4: [
      '答えの型：「500 × 2 ＝ □ mL」。1つ分に、果汁の「2つ分」をかけよう。',
      '答えの型：必要な体積は「2500 ＋ 64 × 5 ＝ □ cm³」。これより大きくて、いちばん小さい容器を選ぼう。'
    ],
    T5: [
      '答えの型：「20 ÷ 5 ＝ □ L/分」。式は「y ＝ □ × x」（□は1分あたりの量）になるよ。',
      '答えの型：「36 ÷ 4 ＝ □分」。人数×時間がいつも36になることを使おう。'
    ],
    T6: [
      '答えの型：「4 ＋ 3 ＋ 2 ＋ 1 ＝ □試合」。同じ対戦を2回数えていないか確かめよう。',
      '答えの型：平均だけで決めず、中央値・はんい・20点以上の回数を1つずつ資料と照らして、正しい文を選ぼう。'
    ],
    T7: [
      '答えの型：「10,000 × 2 ＝ □円」。1つ分に、材料・じゅんび費の「2つ分」をかけよう。',
      '答えの型：使える広さは「12 × 10 − 6 × 4 ＝ □ m²」。アンケートは「35%（14人）」のラインと比べよう。'
    ]
  };
  // ステップ3（説明ラボ）のヒント3段階（視点→穴埋め式→答えの型）
  var EXPLAIN_HINTS = {
    T1: [
      '視点：まず「28セットに必要な長さ」と「在庫＋2まきの長さ」を比べよう。どちらが大きいかな？',
      '穴埋め式：必要は「2/5 × 28 ＝ □ m」、手持ちは「2 ＋ 4 × 2 ＝ □ m」。2つの□を比べよう。',
      '答えの型：「□まき買う必要があります。必要は□ mで、2まきでは□ mたりません。3まきなら□ mで足ります。」の順に書こう。'
    ],
    T2: [
      '視点：パネルXとY、見た目の大きさと面積は同じかな？塗料の本数で比べよう。',
      '穴埋め式：Xは「20×20×3.14＝□ cm²」、Yは「(10×10×3.14)×4＝□ cm²」。塗料1本500 cm²で何本いるかな？',
      '答えの型：「ミナさんはまちがいです。XもYも□ cm²で3本（□円）かかり、予算内はZだけです。」の順に書こう。'
    ],
    T3: [
      '視点：AとB、制限時間90分に間に合うのはどちら？広場の広さも確かめよう。',
      '穴埋め式：Aは「歩く40分＋見学65分＝□分」、Bは「歩く30分＋見学50分＝□分」。広場は約□ m²で、必要な370 m²と比べよう。',
      '答えの型：「□コースをえらびます。合計□分で制限内に収まり、広場も□ m²で足ります。」の順に書こう。'
    ],
    T4: [
      '視点：ドリンクだけでなく、氷の体積も入る容器はどれ？まず必要な体積を出そう。',
      '穴埋め式：果汁「2500÷5×2＝□ mL」、必要は「2500＋64×5＝□ cm³」。容器A・B・Cの体積と比べよう。',
      '答えの型：「容器□をえらびます。必要な□ cm³に対して体積は□ cm³で入ります。ほかは□ cm³でたりません。」の順に書こう。'
    ],
    T5: [
      '視点：3つの条件（72 Lを20分以内／かたづけ10分以内／5人以下）を、1つずつ確かめよう。',
      '穴埋め式：給水は「72 ÷ 4 ＝ □分」、かたづけ4人は「36 ÷ 4 ＝ □分」。人数の条件も見よう。',
      '答えの型：「プラン□です。給水は□分、かたづけは□分で、人数も□人で条件を満たします。」の順に書こう。'
    ],
    T6: [
      '視点：平均は同じ15点。ちがいは中央値・はんい・最大値・20点以上の回数に出るよ。',
      '穴埋め式：「中央値はAが□点、Bが□点」「20点以上はAが□回、Bが□回」のように、数字を2つ以上集めよう。',
      '答えの型：「□チームをえらびます。平均は同じですが、□が□で、□も□だからです。」の順に書こう。'
    ],
    T7: [
      '視点：予算・会場の広さ・アンケートの3つの条件を、プランごとに確かめよう。',
      '穴埋め式：材料費の上限は「□円」、使える広さは「12×10−6×4＝□ m²」、希望は「35%以上（14人以上）」。各プランと比べよう。',
      '答えの型：「プラン□をえらびます。予算は□円で収まり、広さは□ m²で入り、希望も□人で条件を満たします。」の順に書こう。'
    ]
  };
  themes.forEach(function (t) {
    t.steps.forEach(function (step, i) {
      if (step.type === 'explain') {
        if (!step.hints || !step.hints.length) {
          step.hints = (EXPLAIN_HINTS[t.id] || []).map(function (text) {
            return { text: text, docId: step.explainDocId, hl: step.explainHl };
          });
        }
      } else if (step.hints && step.hints.length === 2 && HINT3[t.id] && HINT3[t.id][i]) {
        var h2 = step.hints[1];
        step.hints.push({ text: HINT3[t.id][i], docId: h2.docId, hl: h2.hl });
      }
    });
  });

  /* ---------- 相棒キャラ／反応コメント文面 ---------- */
  var PARTNER = {
    T1: { name: 'アオイ', face: '🧑‍🎨',
      ok: ['その注文なら材料がそろうね！フェスの準備が進んだよ。', 'ばっちり！これで体験セットが作れるね。'],
      ng: ['おっと、そこはみんながよく引っかかるワナだよ。材料表をもう一度見てみよう。', 'うーん、箱の数と枚数を混ぜていないかな？'] },
    T2: { name: 'ミナ', face: '🎨',
      ok: ['その見分け方、さすが！旗のデザインが決まりそうだね。', '面積の計算、ぴったりだね！'],
      ng: ['半径と直径、取りちがえていないかな？図をよく見てみよう。', '拡大しても変わらないものがあったよね。'] },
    T3: { name: '実行委員', face: '🧭',
      ok: ['その計算なら、遠足の計画が立てられるね！', '時間も広さも確かめられたね。'],
      ng: ['縮尺の換算、1 cmが何 mかから確かめよう。', '歩く時間と見学時間、両方入れたかな？'] },
    T4: { name: '店長', face: '🥤',
      ok: ['その分量なら味が決まるね！', 'こぼれずに入る容器、見つけたね！'],
      ng: ['比の「何つ分」か、数え直してみよう。', '氷の体積も入れるのを忘れていないかな？'] },
    T5: { name: '給水リーダー', face: '💧',
      ok: ['その式なら給水の見通しが立つね！', 'かたづけの時間、ぴったりだね。'],
      ng: ['比例と反比例、グラフの形で見分けよう。', '「1分あたり」から考え直してみよう。'] },
    T6: { name: '記録係', face: '🏐',
      ok: ['重複を数え直せたね！対戦表が完成するよ。', 'データの読み取り、するどいね！'],
      ng: ['同じ対戦を2回数えていないかな？', '平均だけで決めていないかな？ほかの数字も見よう。'] },
    T7: { name: '企画委員長', face: '🎉',
      ok: ['予算の分け方、それで企画が進められるね！', '条件の確かめ方、ばっちりだよ！'],
      ng: ['比の「何つ分」か、まず1つ分を出そう。', '条件は1つずつ、資料と照らして確かめよう。'] }
  };
  var REACTION = {
    T1: { ok: '実行委員「なるほど！それなら材料が足りて、安心して当日を迎えられるね！」',
          warn: '実行委員「うーん、必要な長さと手持ちの長さ、両方の数字があると納得できるなあ。」' },
    T2: { ok: '飾りつけチーム「面積で比べると一目瞭然だね！予算内で決まりだ！」',
          warn: '飾りつけチーム「本数とねだんまで出してくれると、予算内か判断できるよ。」' },
    T3: { ok: '先生「時間と広さの両方に根拠があって、安心して出発できますね。」',
          warn: '先生「合計時間と広場の広さ、数字で示してくれると決められますよ。」' },
    T4: { name: '', ok: 'お客さん「こぼれずに入るし、味の分量もばっちりだね！」',
          warn: '店長「必要な体積と容器の体積、両方あると選ぶ理由が伝わるよ。」' },
    T5: { ok: '大会委員「3つの条件を全部満たすプランだね！これで当日は安心だ。」',
          warn: '大会委員「条件を1つずつ数字で確かめてくれると、採用できるよ。」' },
    T6: { ok: '監督「平均以外のデータで理由が言えていて、説得力があるね！」',
          warn: '監督「中央値や20点以上の回数など、数字を2つ以上使うと理由が強くなるよ。」' },
    T7: { ok: '企画会議「予算・広さ・みんなの希望、全部に根拠があって企画が通るね！」',
          warn: '企画会議「条件を1つずつ数字で確かめてくれると、みんなが納得できるよ。」' }
  };

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function bubbleHtml(face, name, text, cls) {
    return '<div class="think-ux-bubble ' + (cls || '') + '">' +
      '<span class="think-ux-face" aria-hidden="true">' + face + '</span>' +
      '<span class="think-ux-bubble-body"><strong>' + esc(name) + '</strong>' + esc(text) + '</span></div>';
  }

  /* ---------- 現在テーマの追跡 ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-start-theme]');
    if (b) currentThemeId = b.getAttribute('data-start-theme');
  }, true);

  /* ---------- 描画後の拡張（吹き出し・段階表示・ヒント名・T7まとめ） ---------- */
  var manualStage = {};   // key: themeId-stage -> true/false（手動開閉）
  var lastSignature = '';

  function enhance() {
    var main = document.getElementById('think-main');
    if (!main) return;

    // ヒント名に段階名を付ける
    var stageNames = ['視点', '穴埋め式', '答えの型'];
    main.querySelectorAll('.think-hint-box').forEach(function (box, i) {
      var head = box.querySelector('strong');
      if (head && stageNames[i] && head.textContent.indexOf(stageNames[i]) === -1) {
        head.textContent = '💡 ヒント' + (i + 1) + '（' + stageNames[i] + '）';
      }
    });

    // ステップ番号
    var badge = main.querySelector('.think-q-badge');
    var stepNum = badge ? parseInt((badge.textContent.match(/\d+/) || ['0'])[0], 10) : 0;
    var partner = PARTNER[currentThemeId] || PARTNER.T7;

    // フィードバック吹き出し＋反応コメント
    var fb = main.querySelector('.think-fb');
    if (fb && !fb.querySelector('.think-ux-bubble')) {
      var kind = fb.classList.contains('ok') ? 'ok' : fb.classList.contains('ng') ? 'ng' : 'warn';
      var isExplain = !!main.querySelector('.think-rubric-list');
      var html = '';
      if (isExplain) {
        var r = REACTION[currentThemeId];
        if (r) html = bubbleHtml('💬', '相手の反応', kind === 'ok' ? r.ok : r.warn, 'reaction ' + kind);
      } else if (kind === 'ok' || kind === 'ng') {
        var lines = partner[kind];
        html = bubbleHtml(partner.face, partner.name, lines[Math.min(stepNum - 1, lines.length - 1)] || lines[0], kind);
      }
      if (html) {
        var head = fb.querySelector('.think-fb-head');
        if (head) head.insertAdjacentHTML('afterend', html);
        else fb.insertAdjacentHTML('afterbegin', html);
      }
    }

    // ステップ3 段階表示
    var draftArea = main.querySelector('#think-draft-area, #think-extra-area, #think-free-area');
    if (draftArea && !main.querySelector('.think-ux-stage')) {
      buildStages(main, draftArea);
    }
    if (draftArea) syncStages(main, draftArea);

    // T7完了画面のまとめ・目次復帰
    var result = main.querySelector('.think-result-card');
    if (result && currentThemeId === 'T7' && !result.querySelector('.think-ux-summary')) {
      result.insertAdjacentHTML('beforeend', summaryHtml());
    }
  }

  function buildStages(main, draftArea) {
    var qBody = draftArea.closest('.think-q-body') || main;
    var stanceGrid = qBody.querySelector('.think-stance-grid');
    var stanceBox = stanceGrid ? stanceGrid.closest('div') : null;
    var blockGroups = qBody.querySelector('.think-block-groups');
    var draftBox = draftArea.closest('div');
    var rubric = qBody.querySelector('.think-rubric-list');
    var selectedCards = qBody.querySelector('.think-selected-cards');
    var existingPreview = qBody.querySelector('.think-preview-box');
    var existingPreviewBox = existingPreview ? existingPreview.closest('div') : null;

    function wrap(stageNo, title, nodes) {
      var sec = document.createElement('section');
      sec.className = 'think-ux-stage';
      sec.dataset.stage = stageNo;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'think-ux-stage-head';
      btn.setAttribute('aria-expanded', 'true');
      btn.innerHTML = '<span>' + title + '</span><span class="think-ux-stage-mark" aria-hidden="true">▼</span>';
      var body = document.createElement('div');
      body.className = 'think-ux-stage-body';
      sec.appendChild(btn); sec.appendChild(body);
      var first = nodes.filter(Boolean)[0];
      if (first && first.parentNode) first.parentNode.insertBefore(sec, first);
      nodes.forEach(function (n) { if (n) body.appendChild(n); });
      btn.addEventListener('click', function () {
        var open = sec.classList.toggle('closed') === false;
        btn.setAttribute('aria-expanded', String(open));
        manualStage[currentThemeId + '-' + stageNo] = open;
      });
      return sec;
    }
    if (stanceBox) wrap(1, '① 立場をえらぶ', [stanceBox]);
    if (blockGroups) wrap(2, '② カードで組む', [blockGroups]);
    var preview = null;
    if (!existingPreview) {
      preview = document.createElement('div');
      preview.className = 'think-ux-preview';
      preview.innerHTML = '<div class="think-ux-preview-label">プレビュー（相手に伝わる文）</div><div class="think-ux-preview-text"></div>';
    }
    wrap(3, '③ プレビューしてチェック', [selectedCards, draftBox, existingPreviewBox, preview, rubric].filter(Boolean));
    draftArea.addEventListener('input', function () { syncPreview(main, draftArea); });
  }

  function syncPreview(main, draftArea) {
    var pv = main.querySelector('.think-ux-preview-text');
    if (pv) pv.textContent = draftArea.value || '（まだ文がありません。カードをタップするか、書いてみよう）';
  }

  function syncStages(main, draftArea) {
    syncPreview(main, draftArea);
    var stanceChosen = !!main.querySelector('.think-stance-btn.selected');
    var hasDraft = !!((draftArea.value && draftArea.value.trim()) || main.querySelector('.think-selected-item'));
    var hasFb = !!main.querySelector('.think-fb');
    var sig = currentThemeId + '|' + stanceChosen + '|' + hasDraft + '|' + hasFb;
    if (sig !== lastSignature) { manualStage = {}; lastSignature = sig; }
    var auto = { 1: true, 2: stanceChosen || hasDraft, 3: hasDraft || hasFb };
    main.querySelectorAll('.think-ux-stage').forEach(function (sec) {
      var n = sec.dataset.stage;
      var open = (currentThemeId + '-' + n) in manualStage ? manualStage[currentThemeId + '-' + n] : auto[n];
      sec.classList.toggle('closed', !open);
      var btn = sec.querySelector('.think-ux-stage-head');
      if (btn) btn.setAttribute('aria-expanded', String(open));
    });
  }

  function summaryHtml() {
    var titles = { T1: '学園フェス準備', T2: '旗・アートパネル', T3: '遠足マップ', T4: 'ドリンク屋さん', T5: 'プラン比較', T6: '記録分析室', T7: '総合ミッション' };
    var done = {};
    try {
      var d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (d && d.themes) Object.keys(d.themes).forEach(function (k) { if (d.themes[k] && d.themes[k].completed) done[k] = true; });
    } catch (e) {}
    var n = Object.keys(titles).filter(function (k) { return done[k]; }).length;
    var items = Object.keys(titles).map(function (k) {
      return '<li class="' + (done[k] ? 'done' : '') + '">' + (done[k] ? '〇' : '・') + ' ' + k + ' ' + titles[k] + '</li>';
    }).join('');
    var msg = n === 7
      ? '全7テーマ クリア！資料を読み比べて説明する力が身についたね。'
      : '思考力チャレンジ クリア ' + n + ' / 7テーマ。残りのテーマも目次から挑戦できるよ。';
    return '<div class="think-ux-summary"><h3>まとめ</h3><p>' + msg + '</p><ul>' + items + '</ul>' +
      '<div class="think-actions"><a class="think-btn think-btn-primary" href="index.html">目次にもどる</a></div></div>';
  }

  var observer = new MutationObserver(function () {
    observer.disconnect();
    try { enhance(); } catch (e) {}
    observer.observe(document.getElementById('think-main'), { childList: true, subtree: true });
  });
  var mainEl = document.getElementById('think-main');
  if (mainEl) observer.observe(mainEl, { childList: true, subtree: true });

  /* ---------- リセット区別 ---------- */
  function blankRecord() {
    return { bestStep: 0, completed: false, attempts: 0, explainMode: 'hybrid', lastDraft: '', earnedBadges: [] };
  }
  function setupReset() {
    var modal = document.getElementById('think-modal-reset');
    var confirmBtn = document.getElementById('btn-confirm-reset');
    if (!modal || !confirmBtn || modal.querySelector('.think-ux-reset-choices')) return;
    var partLabel = themes.map(function (t) { return t.id; }).join('・');
    var choices = document.createElement('div');
    choices.className = 'think-ux-reset-choices';
    var html = '<p style="font-weight:800;margin:10px 0 6px;">消す範囲をえらんでください</p>';
    themes.forEach(function (t, i) {
      html += '<label><input type="radio" name="think-ux-reset-scope" value="' + t.id + '"' + (i === 0 ? ' checked' : '') + '> ' + t.id + '「' + esc(t.plainTitle || t.id) + '」だけ</label>';
    });
    if (themes.length > 1) {
      html += '<label><input type="radio" name="think-ux-reset-scope" value="part"> このパート（' + partLabel + '）だけ</label>';
    }
    html += '<label><input type="radio" name="think-ux-reset-scope" value="all"> 思考力チャレンジ全体（T1〜T7）全部</label>';
    choices.innerHTML = html;
    var actions = confirmBtn.closest('.think-actions') || confirmBtn.parentNode;
    actions.parentNode.insertBefore(choices, actions);
    confirmBtn.textContent = 'えらんだ範囲をリセットする';

    confirmBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopImmediatePropagation();
      var sel = modal.querySelector('input[name="think-ux-reset-scope"]:checked');
      var scope = sel ? sel.value : themes[0].id;
      var targets = scope === 'all' ? ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
        : scope === 'part' ? themes.map(function (t) { return t.id; })
        : [scope];
      try {
        var d = JSON.parse(localStorage.getItem(KEY) || 'null') || { version: 1, settings: { ruby: true, sfx: true, tts: false }, themes: {} };
        if (!d.themes) d.themes = {};
        targets.forEach(function (id) { d.themes[id] = blankRecord(); });
        localStorage.setItem(KEY, JSON.stringify(d));
      } catch (err) {}
      modal.classList.remove('open');
      var toast = document.getElementById('think-toast');
      if (toast) {
        toast.textContent = (scope === 'all' ? '全体（T1〜T7）' : scope === 'part' ? partLabel : scope) + ' の記録をリセットしました';
        toast.classList.add('show');
        setTimeout(function () { toast.classList.remove('show'); }, 2200);
      }
      if (window.THINK_ENGINE) { window.THINK_ENGINE.refresh(); window.THINK_ENGINE.goHome(); }
    }, true);
  }
  setupReset();

  /* ---------- 目次からの直接入場 ?theme=Tn ---------- */
  var param = new URLSearchParams(location.search).get('theme');
  if (param && themes.some(function (t) { return t.id === param; })) {
    currentThemeId = param;
    if (window.THINK_ENGINE) window.THINK_ENGINE.startTheme(param);
  }
  enhance();
})();
