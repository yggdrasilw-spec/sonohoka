import {enabled, firebaseConfig} from './config.mjs';

export async function connect({admin = false} = {}) {
  if (!enabled || !firebaseConfig?.projectId) throw new Error('unavailable-config');
  const cdn = 'https://www.gstatic.com/firebasejs/12.6.0/';
  const [sdk, db, auth] = await Promise.all([
    import(cdn + 'firebase-app.js'),
    import(cdn + 'firebase-firestore-lite.js'),
    import(cdn + 'firebase-auth.js')
  ]);
  db.setLogLevel('silent');
  const name = admin ? 'edu-feedback-admin' : 'edu-feedback-public';
  const app = sdk.getApps().find(item => item.name === name) || sdk.initializeApp(firebaseConfig, name);
  return {db, store:db.getFirestore(app), auth, session:auth.getAuth(app)};
}
