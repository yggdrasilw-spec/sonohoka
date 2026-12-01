import {readFile} from 'node:fs/promises';
import {initializeApp,deleteApp} from 'firebase/app';
import {initializeAuth,inMemoryPersistence,signInWithEmailAndPassword} from 'firebase/auth';
import * as db from 'firebase/firestore/lite';
import {enabled,firebaseConfig} from '../v1/config.mjs';
import {requireAdmin,syncApps} from '../v1/review.mjs';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const rows = JSON.parse(await readFile(new URL('../registry/apps.json',import.meta.url),'utf8'))
  .filter(row => row.appId !== 'edu-overview' && row.regression === 'passed');
const ids = new Set(rows.map(row=>row.appId));
if (ids.size !== rows.length) throw new Error('Duplicate appId');
console.log(JSON.stringify({dryRun:!apply,registrationCount:rows.length,ids:[...ids]}));
if (apply) {
  const project = args[args.indexOf('--project')+1];
  if (!args.includes('--project') || !enabled || project !== firebaseConfig?.projectId ||
      !/^edu-feedback-[a-z0-9-]+$/.test(project)) throw new Error('Use an explicitly selected dedicated project');
  const email = process.env.EDU_FEEDBACK_ADMIN_EMAIL;
  if (!email || process.stdin.isTTY) throw new Error('Provide email via environment and password privately via stdin');
  let password = '';
  for await (const chunk of process.stdin) password += chunk;
  const app = initializeApp(firebaseConfig,'edu-feedback-registry');
  try {
    const session = initializeAuth(app,{persistence:inMemoryPersistence});
    await signInWithEmailAndPassword(session,email,password.trimEnd());
    password = '';
    const ctx = {db,store:db.getFirestore(app),session};
    await requireAdmin(ctx);
    await syncApps(ctx,rows);
  } finally {await deleteApp(app);}
}
