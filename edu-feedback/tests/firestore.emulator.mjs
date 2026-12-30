import {after, before, test} from 'node:test';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {initializeApp,deleteApp} from 'firebase/app';
import {initializeAuth,connectAuthEmulator,inMemoryPersistence,signInAnonymously} from 'firebase/auth';
import * as lite from 'firebase/firestore/lite';
import {submitAs} from '../v1/submission.mjs';
import {teacherContext,submissionComment,readTeacherReview} from '../v1/teacher-context.mjs';
import {assertFails, assertSucceeds, initializeTestEnvironment} from '@firebase/rules-unit-testing';
import {
  collection, doc, getDoc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc, deleteDoc, writeBatch, Timestamp
} from 'firebase/firestore';
import assert from 'node:assert/strict';

const projectId = 'demo-edu-feedback';
const appId = 'math-lesson-one';
const appId2 = 'math-lesson-two';
const config = {name:'算数',url:'https://example.org/lesson/',accepting:true};
let env;
let admin;
const user = uid => env.authenticatedContext(uid,{firebase:{sign_in_provider:'anonymous'}}).firestore();
const reader = () => env.unauthenticatedContext().firestore();
const setup = () => env.withSecurityRulesDisabled(async context => {
  const db = context.firestore();
  await setDoc(doc(db,'apps',appId),config);
  await setDoc(doc(db,'apps',appId2),config);
  await setDoc(doc(db,'apps','edu-overview'),config);
  await setDoc(doc(db,'settings','feedback'),{accepting:true});
  await setDoc(doc(db,'adminUsers','manager'),{active:true});
});
before(async () => {
  env = await initializeTestEnvironment({
    projectId, firestore:{host:'127.0.0.1',port:8096,rules:readFileSync('firestore.rules','utf8')}
  });
  await env.clearFirestore();
  await setup();
  admin = env.authenticatedContext('manager',{firebase:{sign_in_provider:'google.com'}}).firestore();
});
after(() => env?.cleanup());

function submission(db, uid, id, changes = {}, skip = []) {
  const batch = writeBatch(db);
  if (!skip.includes('feedback')) batch.set(doc(db,'feedback',id),{
    appId, comment:'改善の提案', uid, status:'new', createdAt:serverTimestamp(), ...changes
  });
  if (!skip.includes('receipts')) batch.set(doc(db,'receipts',id),{uid});
  if (!skip.includes('limits')) batch.set(doc(db,'submissionLimits',uid),{id,at:serverTimestamp()});
  return batch.commit();
}

test('accepted submission has an opaque owner-only receipt and a one-write retry', async () => {
  const sender = user('teacher-one');
  const other = user('teacher-two');
  const id = randomUUID();
  const content = '<img src=x onerror=alert(1)> そのままの文字列';
  await assertSucceeds(submission(sender,'teacher-one',id,{comment:content}));
  await assertFails(submission(sender,'teacher-one',id,{comment:content}));
  await assertFails(submission(sender,'teacher-one',randomUUID(),{appId:appId2}));
  const receipt = await assertSucceeds(getDoc(doc(sender,'receipts',id)));
  assert.deepEqual(receipt.data(),{uid:'teacher-one'});
  await assertFails(getDoc(doc(other,'receipts',id)));
  await assertFails(getDocs(query(collection(sender,'receipts'),limit(10))));
  const row = await assertSucceeds(getDoc(doc(admin,'feedback',id)));
  assert.equal(row.data().comment,content);
  await assertFails(getDoc(doc(sender,'feedback',id)));
  await assertFails(getDocs(query(collection(sender,'feedback'),limit(10))));
  await assertFails(updateDoc(doc(sender,'feedback',id),{comment:'x'}));
  await assertFails(deleteDoc(doc(sender,'feedback',id)));
  await assertFails(setDoc(doc(sender,'adminUsers','teacher-one'),{active:true}));
  await assertFails(getDoc(doc(user('manager'),'feedback',id)));
  await assertFails(getDoc(doc(other,'settings','feedback')));
  await assertFails(setDoc(doc(sender,'extra','x'),{data:true}));
});
test('rejects unregistered, stopped, unauthenticated, spoofed or malformed submissions', async () => {
  const db = user('validation');
  for (const changes of [
    {appId:'unknown-app'},{appId:'bad/app'},{uid:'other'},{status:'accepted'},
    {comment:'x'.repeat(2001)},{comment:' 　 '},{comment:42},
    {createdAt:Timestamp.fromMillis(0)},{extra:true},{screenId:'a?student=x'}
  ]) await assertFails(submission(db,'validation',randomUUID(),changes));
  await assertFails(submission(db,'validation','invalid'));
  await assertFails(submission(reader(),'validation',randomUUID()));
  await assertFails(submission(db,'validation',randomUUID(),{},['receipts']));
  await assertFails(submission(db,'validation',randomUUID(),{},['limits']));
  await assertFails(submission(db,'validation',randomUUID(),{},['feedback']));
  await assertSucceeds(setDoc(doc(admin,'settings','feedback'),{accepting:false}));
  await assertFails(submission(db,'validation',randomUUID()));
  await assertSucceeds(setDoc(doc(admin,'settings','feedback'),{accepting:true}));
  await assertSucceeds(setDoc(doc(admin,'apps',appId),{...config,accepting:false}));
  await assertFails(submission(db,'validation',randomUUID()));
  await assertSucceeds(setDoc(doc(admin,'apps',appId),config));
  await assertSucceeds(submission(db,'validation',randomUUID(),{appId:appId2}));
});
test('review is bounded, preserves raw text, and publication is explicit', async () => {
  const id = randomUUID();
  await assertSucceeds(submission(user('for-review'),'for-review',id));
  const ref = doc(admin,'feedback',id);
  const changeId = randomUUID();
  const changelog = {appId,heading:'見出し',improvement:'改善の説明',publishedAt:serverTimestamp()};
  await assertFails(getDocs(collection(admin,'feedback')));
  await assertSucceeds(getDocs(query(collection(admin,'feedback'),limit(50))));
  await assertFails(updateDoc(ref,{status:'released',reviewedAt:serverTimestamp()}));
  await assertFails(updateDoc(ref,{comment:'編集',reviewedAt:serverTimestamp()}));
  await assertFails(setDoc(doc(user('for-review'),'publicChangelog',changeId),changelog));
  for (const status of ['triaged','accepted','in_progress']) {
    await assertSucceeds(updateDoc(ref,{status,reviewedAt:serverTimestamp()}));
  }
  await assertFails(updateDoc(ref,{status:'verified',reviewedAt:serverTimestamp()}));
  await assertSucceeds(updateDoc(ref,{status:'verified',commit:'abc',verification:'checked',reviewedAt:serverTimestamp()}));
  await assertFails(setDoc(doc(admin,'publicChangelog',changeId),changelog));
  const batch = writeBatch(admin);
  batch.set(doc(admin,'publicChangelog',changeId),changelog);
  batch.set(doc(admin,'releaseLinks',changeId),{feedbackId:id});
  batch.update(ref,{status:'released',changeId,reviewedAt:serverTimestamp()});
  await assertSucceeds(batch.commit());
  const publicEntry = await assertSucceeds(getDoc(doc(reader(),'publicChangelog',changeId)));
  assert.deepEqual(Object.keys(publicEntry.data()).sort(),['appId','heading','improvement','publishedAt']);
  await assertFails(getDoc(doc(reader(),'releaseLinks',changeId)));
  await assertSucceeds(getDocs(query(collection(reader(),'publicChangelog'),limit(10))));
  await assertFails(getDocs(query(collection(reader(),'publicChangelog'),limit(11))));
});

test('real anonymous Auth and Firestore Lite work together with an idempotent retry', async () => {
  const app = initializeApp({projectId,apiKey:'demo-key'},'edu-feedback-emulator');
  try {
    const auth = initializeAuth(app,{persistence:inMemoryPersistence});
    connectAuthEmulator(auth,'http://127.0.0.1:9098',{disableWarnings:true});
    const store = lite.getFirestore(app);
    lite.connectFirestoreEmulator(store,'127.0.0.1',8096);
    const started = performance.now();
    const {user} = await signInAnonymously(auth);
    const signedIn = performance.now();
    const id = randomUUID();
    const payload = {id,appId:'edu-overview',comment:'学校からの匿名テスト'};
    await submitAs({db:lite,store},user,payload);
    const submitted = performance.now();
    await submitAs({db:lite,store},user,payload);
    const result = await getDoc(doc(admin,'feedback',id));
    assert.equal(result.data().comment,payload.comment);
    assert.equal(result.data().uid,user.uid);
    assert.equal(result.data().appId,payload.appId);
    console.log(JSON.stringify({anonymousAuthMs:signedIn-started,firstFirestoreLiteWriteMs:submitted-signedIn}));
  } finally {
    await deleteApp(app);
  }
});


test('an anonymous teacher-review envelope uses unchanged rules and can be reconstructed by an admin', async () => {
  const sender = user('teacher-context-synthetic'), id = randomUUID();
  const snapshot = teacherContext({surface:'lecture',unit:'pricecard',step:'3',detail:'2-alt',
    concept:'G4B4FORM',problem:'pricecard-example-2',state:'explanation',answer:'omit'});
  await assertSucceeds(submission(sender,'teacher-context-synthetic',id,{
    comment:submissionComment('図の順番を確認したい',snapshot),screenId:'teacher-review',version:'synthetic-test'
  }));
  await assertFails(getDoc(doc(sender,'feedback',id)));
  const row = await assertSucceeds(getDoc(doc(admin,'feedback',id)));
  const {comment,context,url} = readTeacherReview(row.data());
  assert.equal(comment,'図の順番を確認したい');
  assert.deepEqual(context,snapshot);
  assert.match(url,/frame=3&example=2-alt#watch\/pricecard$/);
});
