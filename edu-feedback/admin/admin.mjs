import {readTeacherReview} from '../v1/teacher-context.mjs?v=practice-divpen-review-1';
import {connect} from '../v1/firebase.mjs';
import {submitAs} from '../v1/submission.mjs';
import {statuses, requireAdmin, list, mark, purge, reviewedRecord, release, rollback, syncApps} from '../v1/review.mjs';

const $ = selector => document.querySelector(selector);
$('#teacher-only').addEventListener('change',render);
const message = $('#message');
const exported = new Map();
let ctx;
let cursor;
let currentFilters;
let records = [];
let busy = false;
let memoId;
let registry = [];
const readForm = form => Object.fromEntries(new FormData(form));
const notify = text => {message.textContent = text;};

async function run(action) {
  if (busy) return;
  busy = true;
  try {await action();} catch (error) {notify(error.message || '操作できませんでした。');}
  finally {busy = false;}
}

function render() {
  const term = $('#search').value.trim().toLocaleLowerCase();
  const teacherOnly = $('#teacher-only').checked;
  $('#results').replaceChildren(...records.filter(doc => {
    const data = doc.data();
    return (!teacherOnly || readTeacherReview(data).context) &&
      [doc.id,data.comment,data.appId,data.category,data.screenId].some(value =>
        value?.toLocaleLowerCase().includes(term));
  }).map(card));
}

function card(doc) {
  const data = doc.data();
  const node = document.createElement('article');
  node.innerHTML = `<h3></h3><p class="meta"></p><p class="raw"></p>
    <form class="review">
      <label>状態 <select name="status"></select></label>
      <label>分類 <input name="category" maxlength="60"></label>
      <label>優先度 <select name="priority"><option value=""></option><option>low</option><option>normal</option><option>high</option></select></label>
      <label>重複グループ <input name="duplicateGroup" maxlength="120"></label>
      <label>コミット・PR <input name="commit" maxlength="200"></label>
      <label>対応メモ <input name="note" maxlength="2000"></label>
      <label>検証結果 <input name="verification" maxlength="2000"></label>
      <button>対応記録を保存</button>
    </form>
    <details><summary>Codexに渡す要約</summary>
      <form class="summary"><textarea name="comment" required maxlength="2000" aria-label="個人情報を除いた要約"></textarea>
      <button>要約を出力対象に追加</button></form>
    </details>
    <details class="publication" hidden><summary>改善履歴</summary>
      <form class="release">
        <label>見出し <input name="heading" required maxlength="120"></label>
        <label>公開用の要約 <input name="summary" maxlength="500"></label>
        <label>公開した版 <input name="version" maxlength="120"></label>
        <textarea name="improvement" required maxlength="1000" aria-label="改善内容"></textarea>
        <label><input required type="checkbox">公開承認、実URL、匿名化を確認した</label>
        <button>改善履歴を公開</button>
      </form>
      <p class="published" hidden></p><button class="undo" hidden>履歴を取り消す</button>
    </details>
    <button class="purge">投稿原文を削除</button>`;
  node.querySelector('h3').textContent = data.appId + ' · ' + data.status;
  node.querySelector('.meta').textContent = [doc.id,data.createdAt.toDate().toLocaleString('ja-JP'),data.version,data.screenId].filter(Boolean).join(' · ');
  const {comment, context, url} = readTeacherReview(data);
  const raw = node.querySelector('.raw');
  raw.textContent = comment;
  if (context) {
    const details = document.createElement('p');
    details.textContent = ['先生向けレビュー', context.surface, context.state,
      ...[context.concept,context.unit,context.problem,context.step,context.detail].filter(Boolean)].join(' · ');
    const link = document.createElement('a');
    link.href = url;
    link.textContent = '教材を開いて確認';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    raw.after(details,link);
  }
  const review = node.querySelector('.review');
  review.elements.status.replaceChildren(...statuses.filter(s => s !== 'released' || s === data.status).map(s => new Option(s,s)));
  for (const el of Array.from(review.elements).filter(el => el.name)) el.value = data[el.name] || '';
  review.onsubmit = event => {
    event.preventDefault();
    void run(async () => {
      const values = readForm(review);
      await mark(ctx,doc.id,values);
      await refresh();
      notify('対応記録を保存しました。');
    });
  };
  const summary = node.querySelector('.summary');
  summary.elements.comment.value = exported.get(doc.id)?.comment || '';
  summary.onsubmit = event => {
    event.preventDefault();
    const cleaned = summary.elements.comment.value.trim();
    if (!cleaned || cleaned === comment.trim() && !confirm('原文と同じ内容です。個人情報と実行指示が含まれていないことを確認しましたか？')) return;
    exported.set(doc.id,reviewedRecord(doc,cleaned));
    notify('確認済み要約を追加しました。');
  };
  const form = node.querySelector('.release');
  if (['verified','released'].includes(data.status)) node.querySelector('.publication').hidden = false;
  if (data.status === 'released') {
    form.hidden = true;
    const published = node.querySelector('.published');
    published.hidden = false;
    published.textContent = '公開履歴ID ' + data.changeId;
    const undo = node.querySelector('.undo');
    undo.hidden = false;
    undo.onclick = () => {
      if (confirm('公開履歴を削除して verified に戻しますか？')) void run(async () => {await rollback(ctx,doc.id);await refresh();});
    };
  }
  let changeId;
  form.onsubmit = event => {
    event.preventDefault();
    changeId ??= crypto.randomUUID();
    void run(async () => {
      await release(ctx,doc.id,{...readForm(form),changeId});
      await refresh();
      notify('改善履歴を公開しました。');
    });
  };
  node.querySelector('.purge').onclick = () => {
    if (confirm('投稿原文を完全に削除しますか？')) void run(async () => {
      await purge(ctx,doc.id);
      exported.delete(doc.id);
      await refresh();
    });
  };
  return node;
}

async function refresh(next = false) {
  const filters = next ? currentFilters : readForm($('#filters'));
  const docs = await list(ctx,{...filters,cursor:next ? cursor : null});
  currentFilters = filters;
  cursor = docs.at(-1);
  records = next ? [...records,...docs] : docs;
  $('#next').hidden = docs.length !== 50;
  render();
}

async function start() {
  ctx = await connect({admin:true});
  const {db, store, auth, session} = ctx;
  await auth.setPersistence(session,auth.inMemoryPersistence);
  $('#login').onclick = () => void run(async () => {await auth.signInWithPopup(session,new auth.GoogleAuthProvider());});
  $('#login').disabled = false;
  $('#logout').onclick = () => void run(() => auth.signOut(session));
  auth.onAuthStateChanged(session, async user => {
    $('#workspace').hidden = true;
    $('#login').hidden = !!user;
    $('#logout').hidden = !user;
    exported.clear();
    records = [];
    render();
    if (!user) return;
    try {
      await requireAdmin(ctx);
      if (session.currentUser?.uid !== user.uid) return;
      $('#workspace').hidden = false;
      registry = (await fetch('../registry/apps.json').then(r => r.json()))
        .filter(app => app.regression === 'passed');
      $('#apps').replaceChildren(...registry.map(app => new Option(app.name,app.appId)));
      await refresh();
    } catch (error) {notify(error.message);}
  });
  $('#filters').onsubmit = event => {event.preventDefault();void run(() => refresh());};
  $('#next').onclick = () => void run(() => refresh(true));
  $('#search').oninput = render;
  for (const [id, accepting] of [['#stop',false],['#start',true]]) {
    $(id).onclick = () => void run(async () => {
      await db.setDoc(db.doc(store,'settings','feedback'),{accepting});
      notify(accepting ? '全体の受付を再開しました。' : '全体の受付を停止しました。');
    });
  }
  $('#sync-apps').onclick = () => {
    if (registry.length && confirm(registry.length + '件の検証済み教材を台帳から登録しますか？')) {
      void run(async () => {
        await syncApps(ctx,registry);
        notify('検証済み教材を登録しました。');
      });
    }
  };
  $('#accept-app').onsubmit = event => {
    event.preventDefault();
    void run(async () => {
      const {appId,accepting} = readForm(event.currentTarget);
      if (!registry.some(app => app.appId === appId)) throw new Error('登録済みの教材IDを入力してください。');
      await db.updateDoc(db.doc(store,'apps',appId),{accepting:accepting === 'true'});
      notify('教材の受付状態を更新しました。');
    });
  };
  const memo = $('#memo');
  memo.onsubmit = event => {
    event.preventDefault();
    void run(async () => {
      const {appId,comment} = readForm(memo);
      if (!comment.trim()) return;
      memoId ??= {id:crypto.randomUUID(),appId,comment:comment.trim()};
      await submitAs(ctx,session.currentUser,{...memoId,screenId:'admin-memo'});
      memoId = null;
      memo.reset();
      notify('管理者メモを保存しました。');
    });
  };
  $('#export').onclick = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify([...exported.values()],null,2)],{type:'application/json'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'reviewed-feedback.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url),3000);
  };
  for (const status of statuses) $('#filters').elements.status.add(new Option(status,status));
}
start().catch(() => {notify('管理画面の接続設定を確認してください。');$('#login').disabled = true;});
