import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {portfolioTeacherRoutes} from '../v1/portfolio-teacher-routes.mjs';
import {teacherContext, readTeacherReview, reproduction, submissionComment} from '../v1/teacher-context.mjs';

const manifest = JSON.parse(readFileSync(new URL('../registry/teacher-review-wave1.json', import.meta.url)));
test('published portfolio context keeps the existing record and routes by the registered app', () => {
  assert.equal(manifest.length, 21);
  for (const {card,appId} of manifest) {
    const surface = 'portfolio-' + card;
    const {path} = portfolioTeacherRoutes[surface];
    const context = teacherContext({surface,state:'question',unit:'safe-id',answer:'input',recording:'blob:abc',photo:'data:image/png'});
    assert.deepEqual(context,{surface,state:'question',unit:'safe-id'});
    const comment = submissionComment('fixture',context);
    const record = {appId,screenId:'teacher-review',comment};
    assert.equal(readTeacherReview(record).comment,'fixture');
    assert.equal(new URL(readTeacherReview(record).url).pathname,path);
    assert.equal(readTeacherReview({...record,appId:'edu-unrelated'}).url,undefined);
    assert.equal(readTeacherReview({...record,screenId:'legacy'}).context,undefined);
  }
});
test('only known public modes are replayed, never quiz, detail or a pasted URL', () => {
  const surface='portfolio-196';
  const allowed={surface,unit:'fuyasu',detail:'opaque',step:'unsafe',problem:'q2'};
  const url=new URL(reproduction(allowed));
  assert.equal(url.pathname,'/sonohoka/ookii_kazu_shikumi.html');
  assert.equal(url.search,'?review-mode=fuyasu');
  for (const unit of ['quiz','unknown','//example.invalid/p','https://example.invalid/']) {
    assert.equal(new URL(reproduction({...allowed,unit})).search,'');
  }
  assert.equal(reproduction({surface:'constructor'}),null);
});
test('#72 and #194 keep distinct routes with the shared legacy app ID', () => {
  for (const [surface,path] of [['step','/shogakusansu-trial/'],['lecture','/shogakusansu-trial/tutor-lab/']]) {
    const context=teacherContext({surface,state:'entry'});
    const result=readTeacherReview({appId:'edu-app-72',screenId:'teacher-review',comment:submissionComment('fixture',context)});
    assert.equal(new URL(result.url).pathname,path);
  }
});
