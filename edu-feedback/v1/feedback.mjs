import {teacherContext, submissionComment} from './teacher-context.mjs?v=practice-divpen-review-1';

const origin = new URL('.', import.meta.url);
const style = `
:host{display:inline-block;font:15px/1.5 system-ui,sans-serif;color:#172638;text-align:start}
:host([hidden]){display:none!important}
button,textarea{font:inherit;color:inherit}
button{min-height:44px;border:1px solid #8a9db0;border-radius:8px;background:#fff;padding:5px 12px;cursor:pointer}
button:focus-visible,textarea:focus-visible,a:focus-visible{outline:3px solid #0969b0;outline-offset:2px}
button:disabled{opacity:.65;cursor:default}
.overview-actions{display:flex;flex-wrap:wrap;gap:8px}
.trigger{display:inline-flex;align-items:center;gap:6px;background:#f5faff;color:#163454}
:host([data-edu-compact]) .trigger{min-width:44px;justify-content:center;padding-inline:0}
:host([data-edu-icon-only]){vertical-align:middle;flex:none}
:host([data-edu-icon-only]) .trigger{display:inline-grid;place-items:center;padding:0;width:var(--edu-icon-target,30px);min-width:0;height:var(--edu-icon-target,30px);min-height:0;border:0;background:transparent;border-radius:4px}
:host([data-edu-icon-only]) .trigger svg{width:62%;height:62%;filter:drop-shadow(0 0 1px white)}
:host(.edu-layer){display:contents} svg{width:20px;height:20px;flex:none}
dialog{box-sizing:border-box;width:min(520px,calc(100% - 24px));max-height:calc(100% - 24px);max-height:calc(100dvh - 24px);overflow:auto;margin:auto;padding:18px;border:1px solid #8599ac;border-radius:14px;box-shadow:0 12px 45px #091c3c44;background:#fff;color:#172638;font:15px/1.5 system-ui,sans-serif;text-align:start}
dialog::backdrop{background:#0b192766}
header{display:flex;gap:12px;justify-content:space-between;align-items:start}
h2,h3,p{margin:0 0 8px} h2{font-size:1.25rem}h3{font-size:1rem}
.tabs{display:flex;gap:6px;flex-wrap:wrap;margin-block:8px 12px}
[aria-selected=true],.send{background:#195482;color:white;border-color:#195482}
label,textarea{display:block}
textarea{box-sizing:border-box;width:100%;padding:8px;border:1px solid #8a9db0;border-radius:6px;resize:vertical;font-size:16px;margin:5px 0 9px}
output{display:block;min-height:1.5em;margin-top:8px}
article{border-top:1px solid #cbd6e0;padding:10px 0}
`;
const icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2v3l4-3h7a2 2 0 0 0 2-2v-4"/><path d="m11 13 1-4 7-7 3 3-7 7-4 1Zm6-9 3 3"/></svg>';
let backend;
function getBackend() {
  backend ??= import(new URL('transport.mjs', origin)).catch(error => {
    backend = null;
    throw error;
  });
  return backend;
}

function withTimeout(promise, ms = 12000) {
  let timeout;
  return Promise.race([promise, new Promise((_, reject) => {
    timeout = setTimeout(() => reject(new Error('timeout')), ms);
  })]).finally(() => clearTimeout(timeout));
}

function install(node) {
  const { eduFeedback: app, eduTitle: title, eduVersion: version } = node.dataset;
  if (node.shadowRoot || !title || !/^[a-z][a-z0-9-]{4,79}$/.test(app)) return;
  const overview = app === 'edu-overview';
  const shadow = node.attachShadow({ mode:'open' });
  shadow.innerHTML = '<style>' + style + '</style><button class="trigger" type="button">' + icon + '</button>';
  const trigger = shadow.querySelector('button');
  const label = overview ? '最近の改善' : '先生向け ご意見';
  trigger.setAttribute('aria-label',label);
  if (node.hasAttribute('data-edu-compact') || node.hasAttribute('data-edu-icon-only')) trigger.title = label;
  else trigger.append(document.createTextNode(label));
  if (overview) {
    const actions = document.createElement('div');
    actions.className = 'overview-actions';
    const write = document.createElement('button');
    write.type = 'button';
    write.className = 'trigger';
    write.append(trigger.querySelector('svg'), '作品集に改善要望を送る');
    trigger.replaceWith(actions);
    actions.append(trigger,write);
    write.addEventListener('click', event => {
      event.stopPropagation();
      open(write, false);
    });
  }
  if (node.hasAttribute('data-edu-icon-only')) {
    const fitIconTarget = () => {
      const scale = trigger.getBoundingClientRect().height / trigger.offsetHeight;
      if (!Number.isFinite(scale) || scale <= 0) return;
      node.style.setProperty('--edu-icon-target',Math.max(30,Math.ceil(25 / scale)) + 'px');
    };
    const schedule = () => requestAnimationFrame(() => requestAnimationFrame(fitIconTarget));
    new ResizeObserver(fitIconTarget).observe(trigger);
    window.addEventListener('resize',schedule,{passive:true});
    window.addEventListener('load',schedule,{once:true});
    schedule();
  }
  for (const type of ['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend']) {
    trigger.addEventListener(type,event => event.stopPropagation());
  }
  if (node.dataset.eduTarget) {
    const scope = node.previousElementSibling;
    if (!scope) return;
    const place = () => {
      const destination = scope.querySelector(node.dataset.eduTarget);
      if (destination && node.parentElement !== destination) {
        destination.append(node);
        node.hidden = false;
      } else if (!destination) {
        node.hidden = true;
      }
    };
    new MutationObserver(place).observe(scope,{childList:true,subtree:true});
    place();
  }
  trigger.addEventListener('click', event => {
    event.stopPropagation();
    open(trigger, overview);
  });

  let dialog, layer, comment, pending, snapshot, returnFocus, working = false, cached;
  function open(button, history) {
    if (dialog?.open) return;
    if (!dialog) createDialog();
    (document.fullscreenElement || document.body).append(layer);
    if (!pending && !comment.value) {
      const surface = node.dataset.eduTeacherReview;
      let current;
      try { if (surface) current = window.eduTeacherContext?.(); } catch {}
      snapshot = surface ? teacherContext({...current, surface:current?.surface || surface}) || teacherContext({surface}) : null;
      if (snapshot?.surface === 'practice' && !snapshot.unit && !snapshot.concept &&
          !snapshot.problem && !snapshot.step && !snapshot.detail) snapshot = null;
    }
    const contextLine = dialog.querySelector('#edu-context');
    contextLine.hidden = !snapshot;
    contextLine.textContent = snapshot ? 'この場面の教材情報を添えて送ります。' : '';
    comment.maxLength = 2000 - submissionComment('',snapshot).length;
    dialog.showModal();
    document.documentElement.setAttribute('data-edu-feedback-active','');
    returnFocus = button;
    select(history);
    if (!history) void getBackend().catch(() => {});
    node.dispatchEvent(new CustomEvent('edu-feedback-open'));
  }

  function createDialog() {
    layer = document.createElement('div'); layer.className = 'edu-layer';
    const surface = layer.attachShadow({mode:'open'});
    surface.innerHTML = '<style>' + style + '</style>' + `
      <dialog aria-labelledby="edu-name">
        <header><h2 id="edu-name"></h2><button type="button" class="close">閉じる</button></header>
        <div class="tabs" role="tablist" aria-label="先生向けフィードバック">
          <button type="button" id="write-tab" role="tab" aria-controls="write">ご意見を送る</button>
          <button type="button" id="history-tab" role="tab" aria-controls="history">改善履歴</button>
        </div>
        <form id="write" role="tabpanel" aria-labelledby="write-tab">
          <label for="comment">ご意見（一言でも構いません）</label>
          <p id="privacy">児童の氏名・学校名・個人を特定できる情報は記入しないでください。</p>
          <p id="edu-context" hidden></p>
          <textarea id="comment" aria-describedby="privacy" rows="5" required maxlength="2000" placeholder="使いにくいところ、問題や説明の誤り、感想など"></textarea>
          <button class="send" type="submit" disabled>送信</button>
          <output aria-live="polite"></output>
        </form>
        <section id="history" role="tabpanel" aria-labelledby="history-tab" hidden>
          <p role="status"></p><div class="entries"></div>
          <button type="button" class="more" hidden>もっと見る</button>
        </section>
      </dialog>`;
    dialog = surface.querySelector('dialog');
    dialog.querySelector('h2').textContent = title;
    dialog.querySelector('.close').onclick = () => dialog.close();
    comment = dialog.querySelector('textarea');
    const send = dialog.querySelector('.send');
    const output = dialog.querySelector('output');
    comment.addEventListener('input', () => { send.disabled = !comment.value.trim(); });
    dialog.querySelector('form').addEventListener('submit', async event => {
      event.preventDefault();
      if (working || !comment.value.trim()) return;
      pending ??= {
        id: crypto.randomUUID(),
        appId: app,
        comment: submissionComment(comment.value.trim(),snapshot),
        ...(version ? {version} : {}),
        ...(snapshot ? {screenId:'teacher-review'} : node.dataset.eduScreen ? {screenId:node.dataset.eduScreen} : {})
      };
      working = true;
      send.disabled = true;
      comment.readOnly = true;
      output.textContent = '送信中…';
      try {
        const transport = await withTimeout(getBackend());
        await withTimeout(transport.submit(pending));
        pending = null;
        comment.value = '';
        comment.readOnly = false;
        send.textContent = '送信';
        output.textContent = 'ご意見を受け付けました。';
      } catch (error) {
        const disabled = error.message === 'unavailable-config';
        if (disabled) {
          pending = null;
          comment.readOnly = false;
        }
        output.textContent = disabled
          ? '現在、ご意見の受付は停止中です。入力はこのページを開いている間保持されます。'
          : '送信を確認できませんでした。少し待ってから再試行してください。';
        send.textContent = '再試行';
      } finally {
        working = false;
        send.disabled = !comment.value.trim();
      }
    });
    dialog.querySelector('#write-tab').onclick = () => select(false, true);
    dialog.querySelector('#history-tab').onclick = () => select(true, true);
    dialog.querySelector('.more').onclick = () => loadHistory(true);
    dialog.addEventListener('close', () => {
      if (dialog.open) return;
      layer.remove();
      document.documentElement.removeAttribute('data-edu-feedback-active');
      returnFocus.focus();
      node.dispatchEvent(new CustomEvent('edu-feedback-close'));
    });
    // Escape is handled inside the dialog. Block background hotkeys on the way
    // to the app while preserving the native editing and tab-navigation defaults.
    for (const name of ['keydown','keyup','keypress','pointerdown','pointerup','touchstart','touchend','click','submit']) {
      layer.addEventListener(name, event => event.stopPropagation());
    }
    dialog.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !event.isComposing) {
        event.preventDefault();
        dialog.close();
      }
      if (event.target.role === 'tab' && ['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) {
        event.preventDefault();
        const history = event.key === 'Home' ? false : event.key === 'End' || event.target.id === 'write-tab';
        select(history, true);
      }
    });
  }

  function select(history, focusTab = false) {
    for (const [id, selected] of [['write', !history], ['history', history]]) {
      const tab = dialog.querySelector('#' + id + '-tab');
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      dialog.querySelector('#' + id).hidden = !selected;
      if (selected && focusTab) tab.focus();
    }
    if (history) void loadHistory(false);
    else if (!focusTab) comment.focus();
  }

  let loading = false;
  async function loadHistory(next) {
    if (loading) return;
    const status = dialog.querySelector('#history [role=status]');
    const more = dialog.querySelector('.more');
    loading = more.disabled = true;
    status.textContent = '読み込み中…';
    try {
      if (!cached || cached.expires < Date.now() || next) {
        const transport = await withTimeout(getBackend());
        const page = await withTimeout(transport.history(overview ? null : app, next ? cached?.cursor : null));
        cached = {
          rows: [...(next ? cached.rows : []), ...page.rows],
          cursor: page.cursor,
          expires: Date.now() + 300000
        };
      }
      const entries = dialog.querySelector('.entries');
      entries.replaceChildren(...cached.rows.map(item => {
        const article = document.createElement('article');
        const heading = document.createElement('h3');
        heading.textContent = item.heading;
        article.append(heading);
        for (const line of [item.date + (item.version ? ' · ' + item.version : ''),
          item.summary ? 'ご意見　' + item.summary : '', '改善しました　' + item.improvement]) {
          if (!line) continue;
          const paragraph = document.createElement('p');
          paragraph.textContent = line;
          article.append(paragraph);
        }
        if (overview && item.app) {
          const url = new URL(item.app.url);
          if (url.protocol === 'https:') {
            const link = document.createElement('a');
            link.href = url.href;
            link.textContent = item.app.name;
            article.append(link);
          }
        }
        return article;
      }));
      more.hidden = !cached.cursor;
      status.textContent = cached.rows.length ? '' : '公開された改善履歴はまだありません。';
    } catch {
      status.textContent = '改善履歴を取得できませんでした。';
    } finally {
      loading = more.disabled = false;
    }
  }
}

document.querySelectorAll('[data-edu-feedback]').forEach(install);
