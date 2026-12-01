import {connect} from './firebase.mjs';
import {submitAs} from './submission.mjs';
let connection;
let signingIn;
const read = () => connection ??= connect().catch(error => {
  connection = null;
  throw error;
});

async function getUser(auth, session) {
  await session.authStateReady();
  if (session.currentUser?.isAnonymous) return session.currentUser;
  signingIn ??= auth.signInAnonymously(session).then(result => result.user).finally(() => { signingIn = null; });
  return signingIn;
}

export async function submit(payload) {
  const ctx = await read();
  const user = await getUser(ctx.auth, ctx.session);
  await submitAs(ctx,user,payload);
}

export async function history(appId, cursor) {
  const {db, store} = await read();
  const constraints = appId ? [db.where('appId', '==', appId)] : [];
  constraints.push(db.orderBy('publishedAt', 'desc'), db.limit(10));
  if (cursor) constraints.push(db.startAfter(cursor));
  const page = await db.getDocs(db.query(db.collection(store, 'publicChangelog'), ...constraints));
  const apps = new Map();
  if (!appId) {
    await Promise.all([...new Set(page.docs.map(doc => doc.data().appId))].map(async id => {
      const metadata = await db.getDoc(db.doc(store, 'apps', id));
      if (metadata.exists()) apps.set(id, metadata.data());
    }));
  }
  return {
    cursor:page.size === 10 ? page.docs.at(-1) : null,
    rows:page.docs.map(doc => {
      const data = doc.data();
      return {
        ...data,
        date:new Intl.DateTimeFormat('ja-JP', {timeZone:'Asia/Tokyo',dateStyle:'medium'}).format(data.publishedAt.toDate()),
        app:apps.get(data.appId)
      };
    })
  };
}
