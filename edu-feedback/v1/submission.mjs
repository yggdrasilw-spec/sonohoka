export async function submitAs({db, store}, user, {id, ...payload}) {
  const receipt = db.doc(store, 'receipts', id);
  const batch = db.writeBatch(store);
  batch.set(receipt, {uid:user.uid});
  batch.set(db.doc(store, 'feedback', id), {
    ...payload, uid:user.uid, status:'new', createdAt:db.serverTimestamp()
  });
  batch.set(db.doc(store, 'submissionLimits', user.uid), {id, at:db.serverTimestamp()});
  try {
    await batch.commit();
  } catch (error) {
    // A previous attempt may have committed even if the browser timed out.
    const prior = await db.getDoc(receipt).catch(() => null);
    if (!prior?.exists() || prior.data().uid !== user.uid) throw error;
  }
}
