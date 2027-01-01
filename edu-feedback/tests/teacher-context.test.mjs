import test from 'node:test';
import assert from 'node:assert/strict';
import {teacherContext,readTeacherReview,reproduction,submissionComment} from '../v1/teacher-context.mjs';

test('snapshot uses an allowlist and keeps legacy Firebase fields', () => {
  const input={surface:'lecture',unit:'pricecard',concept:'G4B4FORM',step:'3',detail:'2-alt',state:'explanation',
    answer:'private-answer',learnerId:'private-id',url:'https://elsewhere.example'};
  const marker=teacherContext(input);
  input.step='4';
  const record={appId:'edu-app-72',version:'test',screenId:'teacher-review',comment:submissionComment('ここで迷う',marker)};
  const {comment,context,url}=readTeacherReview(record);
  assert.equal(comment,'ここで迷う');
  assert.equal(context.step,'3');
  assert.equal(url,'https://yggdrasilw-spec.github.io/shogakusansu-trial/tutor-lab/?frame=3&example=2-alt#watch/pricecard');
  assert.doesNotMatch(record.comment,/private|elsewhere/);
  assert.deepEqual(readTeacherReview({comment:'従来の投稿'}),{comment:'従来の投稿'});
});

test('links use the shipped app and unknown context falls back to plain text', () => {
  const roundtrip=(input)=>readTeacherReview({screenId:'teacher-review',comment:submissionComment('test',teacherContext(input))});
  assert.equal(roundtrip({surface:'practice',unit:'g4-buy-now/1'}).url,
    'https://yggdrasilw-spec.github.io/sansu-hitotsuzutsu/#g4-buy-now/1');
  assert.equal(roundtrip({surface:'checkup',unit:'G4B4FORM',problem:'G4B4FORM-a',step:'anchor'}).url,
    'https://yggdrasilw-spec.github.io/shogakusansu-trial/checkup/?review-topic=G4B4FORM');
  assert.equal(roundtrip({surface:'teacher-early',unit:'g2'}).url,
    'https://yggdrasilw-spec.github.io/shogakusansu-trial/teacher-demo/depth/early.html?g=2');
  assert.equal(roundtrip({surface:'lecture',unit:'javascript:alert(1)'}).url,
    'https://yggdrasilw-spec.github.io/shogakusansu-trial/tutor-lab/');
  assert.deepEqual(roundtrip({surface:'constructor'}),{comment:'test'});
});
test('Kanken reports preserve the legacy envelope and route only approved locations',()=>{
  for(const grade of [5,6,7,8,9,10]){
    const surface='kanken-'+grade;
    const appId=grade===10?'edu-app-172':'edu-kanken-'+grade;
    const body={surface,state:'question',unit:'g1-03',concept:'reading',problem:'utf:a2Fuamk',step:'q-2/part-1',
      detail:'practice/none/ready',answer:'private',ink:[[[1,2]]],student:'name',image:'data:image/png'};
    const snapshot=teacherContext(body);
    body.step='q-3';
    const comment=submissionComment('一言',snapshot);
    assert.doesNotMatch(comment,/private|image|student/);
    const found=readTeacherReview({appId,screenId:'teacher-review',comment});
    assert.equal(found.comment,'一言');
    assert.equal(found.context.step,'q-2/part-1');
    const url=new URL(found.url);
    assert.equal(url.pathname,'/kanji-hint-drill/kanken'+grade+'/');
    assert.equal(url.searchParams.get('review-problem'),'utf:a2Fuamk');
    assert.equal(url.searchParams.get('review-unit'),'g1-03');
    assert.equal(url.searchParams.has('detail'),false);
    assert.equal(readTeacherReview({appId:'edu-wrong',screenId:'teacher-review',comment}).url,undefined);
    const injected=reproduction({surface,unit:'g9-01',problem:'https://invalid.test/',step:'1',concept:'x://p'});
    assert.equal(new URL(injected).search,'');
  }
});

test('practice replay includes only the registered divpen variant for its stage', () => {
  const input = {surface:'practice', state:'question', unit:'division-column/3', step:'3'};
  const roundtrip = extra => readTeacherReview({appId:'sansu-hitotsuzutsu', screenId:'teacher-review',
    comment:submissionComment('ここで迷う', teacherContext({...input,...extra}))});
  const ordinary = 'https://yggdrasilw-spec.github.io/sansu-hitotsuzutsu/#division-column/3';
  assert.equal(roundtrip({}).url,ordinary);
  const special = roundtrip({detail:'lecture-divpen', url:'https://elsewhere.example', answer:'private'});
  assert.deepEqual(special.context,{...input, detail:'lecture-divpen'});
  assert.equal(special.url,'https://yggdrasilw-spec.github.io/sansu-hitotsuzutsu/?lecture=divpen#division-column/3');
  for (const detail of ['lecture-other','lecture=divpen','lecture-divpen/extra']) {
    assert.equal(roundtrip({detail}).url,ordinary);
    assert.equal(roundtrip({detail}).context.detail,undefined);
  }
  const wrongStage = {surface:'practice', unit:'division-column/2', detail:'lecture-divpen'};
  assert.equal(reproduction(wrongStage),'https://yggdrasilw-spec.github.io/sansu-hitotsuzutsu/#division-column/2');
  assert.equal(teacherContext(wrongStage).detail,undefined);
  assert.equal(roundtrip({unit:undefined,detail:'lecture-divpen'}).url,'https://yggdrasilw-spec.github.io/sansu-hitotsuzutsu/');
});
