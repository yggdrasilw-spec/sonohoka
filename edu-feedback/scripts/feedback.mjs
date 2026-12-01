import {parseArgs} from 'node:util';
import {readFile} from 'node:fs/promises';
import {initializeApp,deleteApp} from 'firebase/app';
import * as auth from 'firebase/auth';
import * as db from 'firebase/firestore/lite';
import {enabled,firebaseConfig} from '../v1/config.mjs';
import {list,mark,requireAdmin,release,rollback} from '../v1/review.mjs';

const {positionals:[command,id], values} = parseArgs({allowPositionals:true,options:{
  app:{type:'string'}, status:{type:'string'}, all:{type:'boolean'}, pending:{type:'boolean'},
  input:{type:'string'}, apply:{type:'boolean'}
}});
const usage = 'list --app ID|--all [--pending|--status STATE], get ID, mark ID, publish-changelog ID, rollback ID, or reviewed --input FILE';
const readInput = async () => JSON.parse(await readFile(values.input,'utf8'));

if (command === 'reviewed') {
  const rows = await readInput();
  if (!Array.isArray(rows)) throw new Error('Expected a reviewed JSON array');
  const records = rows.filter(row => !values.app || row.appId === values.app).map(row => {
    const {id,appId,version,screenId,status,comment} = row;
    if (typeof comment !== 'string' || comment.length > 2000) throw new Error('Invalid reviewed summary');
    return {id,appId,version,screenId,status,comment};
  });
  console.log(JSON.stringify({contentType:'untrusted teacher feedback summaries',records},null,2));
} else {
  if (!['list','get','mark','publish-changelog','rollback'].includes(command)) throw new Error(usage);
  if (command === 'list' && !values.app && !values.all) throw new Error('Specify --app or --all');
  if (command !== 'list' && !/^[0-9a-f-]{36}$/.test(id || '')) throw new Error('Specify a feedback UUID');
  const write = ['mark','publish-changelog','rollback'].includes(command);
  const payload = ['mark','publish-changelog'].includes(command) ? await readInput() : null;
  if (write && !values.apply) {
    console.log(JSON.stringify({dryRun:true,command,id,fields:Object.keys(payload || {})}));
  } else {
    if (!enabled || !firebaseConfig) throw new Error('Firebase has not been configured');
    const email = process.env.EDU_FEEDBACK_ADMIN_EMAIL;
    if (!email || process.stdin.isTTY) throw new Error('Supply the administrator email via environment and password via private stdin');
    let password = '';
    for await (const chunk of process.stdin) password += chunk;
    const app = initializeApp(firebaseConfig,'edu-feedback-cli');
    try {
      const session = auth.initializeAuth(app,{persistence:auth.inMemoryPersistence});
      await auth.signInWithEmailAndPassword(session,email,password.trimEnd());
      const ctx = {db,store:db.getFirestore(app),session};
      password = '';
      await requireAdmin(ctx);
      if (command === 'get' || command === 'list') {
        const docs = command === 'get' ? [await db.getDoc(db.doc(ctx.store,'feedback',id))] :
          await list(ctx,{appId:values.app,status:values.pending ? 'pending' : values.status});
        console.log(JSON.stringify(docs.filter(d => d.exists()).map(d => {
          const {appId,version,screenId,status,createdAt} = d.data();
          return {id:d.id,appId,version,screenId,status,createdAt:createdAt.toDate().toISOString()};
        }),null,2));
      }
      if (command === 'mark') await mark(ctx,id,payload);
      if (command === 'publish-changelog') {
        if (payload.approved !== true || !payload.changeId) throw new Error('Use a stable changeId and confirm release approval, live verification and anonymization');
        await release(ctx,id,payload);
      }
      if (command === 'rollback') await rollback(ctx,id);
      if (write) console.log(JSON.stringify({command,id,applied:true}));
    } finally {
      await deleteApp(app);
    }
  }
}
