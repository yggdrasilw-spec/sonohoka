import test from 'node:test';
import assert from 'node:assert/strict';
import {teacherContext,readTeacherReview,submissionComment} from '../v1/teacher-context.mjs';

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
