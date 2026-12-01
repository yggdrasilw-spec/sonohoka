export const statuses = ['new','triaged','accepted','in_progress','verified','released','held','duplicate','declined'];
export const pending = statuses.filter(status => !['released','duplicate','declined'].includes(status));

export async function requireAdmin(ctx) {
  const {db, store, session} = ctx;
  await session.authStateReady();
  if (!session.currentUser || session.currentUser.isAnonymous ||
      !(await db.getDoc(db.doc(store,'adminUsers',session.currentUser.uid))).exists()) {
    throw new Error('管理者アカウントでログインしてください。');
  }
}

export async function list(ctx, {appId, status, cursor} = {}) {
  const {db, store} = ctx;
  const filters = [];
  if (appId) filters.push(db.where('appId','==',appId));
  if (status === 'pending') filters.push(db.where('status','in',pending));
  else if (status) filters.push(db.where('status','==',status));
  if (cursor) filters.push(db.startAfter(cursor));
  return (await db.getDocs(db.query(db.collection(store,'feedback'),
    ...filters, db.orderBy('createdAt','desc'),db.limit(50)))).docs;
}

export async function mark(ctx, id, review) {
  const {db, store} = ctx;
  const patch = {reviewedAt:db.serverTimestamp()};
  for (const key of ['status','category','priority','duplicateGroup','note','commit','verification']) {
    if (Object.hasOwn(review,key)) patch[key] = review[key] || db.deleteField();
  }
  await db.updateDoc(db.doc(store,'feedback',id),patch);
}

export async function purge(ctx, id) {
  const {db, store} = ctx;
  const batch = db.writeBatch(store);
  const current = await db.getDoc(db.doc(store,'feedback',id));
  if (current.data()?.changeId) batch.delete(db.doc(store,'releaseLinks',current.data().changeId));
  batch.delete(db.doc(store,'feedback',id));
  batch.delete(db.doc(store,'receipts',id));
  await batch.commit();
}

export function reviewedRecord(snapshot, reviewedSummary) {
  const {appId, version, screenId, status} = snapshot.data();
  return {id:snapshot.id, appId, version, screenId, status, comment:reviewedSummary};
}

// The public record has its own identifier. The association is private.
export async function release(ctx, id, draft) {
  const {db, store} = ctx;
  const ref = db.doc(store,'feedback',id);
  const snapshot = await db.getDoc(ref);
  if (!snapshot.exists()) throw new Error('投稿が見つかりません。');
  const {status, appId, changeId} = snapshot.data();
  if (status === 'released' && changeId === draft.changeId) return;
  if (status !== 'verified') throw new Error('公開には verified の記録が必要です。');
  const {heading, summary, improvement, version} = draft;
  const batch = db.writeBatch(store);
  batch.set(db.doc(store,'publicChangelog',draft.changeId), {
    appId, heading, improvement, ...(summary ? {summary} : {}), ...(version ? {version} : {}),
    publishedAt:db.serverTimestamp()
  });
  batch.set(db.doc(store,'releaseLinks',draft.changeId),{feedbackId:id});
  batch.update(ref,{status:'released',changeId:draft.changeId,reviewedAt:db.serverTimestamp()});
  await batch.commit();
}

export async function rollback(ctx, id) {
  const {db, store} = ctx;
  const ref = db.doc(store,'feedback',id);
  const snapshot = await db.getDoc(ref);
  if (snapshot.data()?.status !== 'released') return;
  const batch = db.writeBatch(store);
  batch.delete(db.doc(store,'publicChangelog',snapshot.data().changeId));
  batch.delete(db.doc(store,'releaseLinks',snapshot.data().changeId));
  batch.update(ref,{status:'verified',changeId:db.deleteField(),reviewedAt:db.serverTimestamp()});
  await batch.commit();
}

export async function syncApps({db,store}, rows) {
  for (let offset=0;offset<rows.length;offset+=10) {
    const batch = db.writeBatch(store);
    for (const row of rows.slice(offset,offset+10)) {
      const ref = db.doc(store,'apps',row.appId);
      const current = await db.getDoc(ref);
      const details = {name:row.name,url:row.url};
      if (current.exists()) batch.set(ref,details,{merge:true});
      else batch.set(ref,{...details,accepting:false});
    }
    await batch.commit();
  }
}
