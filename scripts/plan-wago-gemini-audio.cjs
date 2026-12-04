'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const [directory, ...options] = process.argv.slice(2);
assert.ok(options.every(option => option === '--install'), 'Usage: node plan-wago-gemini-audio.cjs [folder] [--install]');
const output = path.resolve(directory ?? 'output/wago-gemini-context-20261205');
const source = fs.readFileSync(path.join(root, 'wago_kango_gairaigo.html'), 'utf8');
const lesson = source.match(/<script>\s*(const \$=[\s\S]*?)\bshow\(false\);\s*<\/script>/)?.[1];
assert.ok(lesson, 'Lesson script not found');
const data = vm.runInNewContext(lesson + '\n({S,Q,C,titleNarration,questionNarration,feedbackNarration,typeExplanation})',
  { document: { querySelector: () => ({}) }, Audio: class {}, addEventListener() {} });
const { S, Q, C, titleNarration, questionNarration, feedbackNarration, typeExplanation } = data;
const model = 'gemini-3.8-flash-tts';
const voice = 'Kore';
const style = '日本の小学5年生向けの国語教材です。授業で先生が読むような、自然で聞き取りやすい日本語で読みます。台本の順番どおりに読み、<long pause> のところでは2秒ほど間を空けます。';
const title = '和語、漢語、外来語。一、スライド。二、言葉の仲間クイズ。三、ふさわしい言葉クイズ。好きなメニューを選んでね。';
const slides = [
  '飲み物、飲料、ドリンク。どれも飲むものを表します。和語、漢語、外来語の成り立ちを比べましょう。',
  '和語は、日本で昔から使われてきた言葉です。山、花、走る。漢字で書くと、訓読みが手がかりになります。',
  '漢語には、中国から入った言葉や、日本で作られた言葉があります。音読みが手がかりです。先生、勉強、日本で作られた音符、などです。',
  '外来語は、主に中国語以外の外国の言葉から、日本語に入った言葉です。サッカー、ノート、ジュース。カタカナで書くことが多いです。',
  '英語のケーキ、ゲーム、ドア。フランス語のアンケート、バレエ、クレープ。ドイツ語のアルバイト、リュックサック、ゲレンデ。',
  'イタリア語のオペラ、ピザ、スパゲッティ。オランダ語のコップ、ランドセル、ブリキ。ポルトガル語のカステラ、コンペイトウ、雨具のカッパ。',
  '飲み物を頼む。飲料を注文する。ドリンクをオーダーする。太字にした言葉の成り立ちを比べましょう。',
  '家では、飲み物は何にする？ 売り上げの報告では、飲料の売り上げが伸びた。メニューでは、ドリンクはこちらから。家でドリンクと言っても通じます。言葉を入れ替えて、伝わり方を比べましょう。',
  '歯ブラシは、和語の「歯」と、外来語の「ブラシ」を合わせた言葉です。混種語と言います。ゲームをひらがなで書いても、成り立ちは変わりません。',
  '書き方や印象は、見分ける手がかりです。言葉の成り立ちと、どんな場面で使うかを、比べてみましょう。'
];

const clean = text => text.replace(/\s+/g, '')
  .replaceAll('空らん', '空欄')
  .replaceAll('手だすけ', '手助け')
  .replaceAll('山（やま）', '山')
  .replaceAll('「のみもの」', '「飲み物」')
  .replaceAll('そつぎょう生', '卒業生')
  .replaceAll('年れい', '年齢')
  .replaceAll('売り上げがのび', '売り上げが伸び')
  .replaceAll('「＿＿', '「空欄、')
  .replace('＿＿」', '、空欄」')
  .replace('＿＿', '、空欄、')
  .replaceAll('100、空欄', '百、空欄');

const batches = [];
const mappings = [];
function addBatch(name, entries, instructions = '') {
  const clips = [];
  for (const [key, sentence] of entries) {
    const id = name + '-' + String(clips.length + 1).padStart(2, '0');
    clips.push([id, sentence]);
    mappings.push({ key, id, batch: name });
  }
  const folder = path.join(output,name);
  fs.mkdirSync(folder,{ recursive:true });
  const script = JSON.stringify({ model, voice, style: style + instructions, clips },null,2) + '\n';
  const file = path.join(folder,'script.json');
  if (fs.existsSync(path.join(folder,'master.wav'))) assert.equal(fs.readFileSync(file,'utf8'),script);
  else fs.writeFileSync(file,script);
  batches.push(name);
}

addBatch('slides', [[titleNarration,title], ...S.map((slide,index) => [slide.s,slides[index]])]);
addBatch('words',Q.map(row => {
  const word = row[0].replace(/<rt>[^<]*<\/rt>/g,'').replace(/<\/?ruby>/g,'')
    .replace('ボタン（服の ボタン）','ボタン。服のボタン')
    .replace('バス（乗り物）','バス。乗り物のバス');
  return [questionNarration(row,false),word + '。'];
}), 'クイズで提示する単語を、一つずつ読みます。');
const scenes = C.map(row => [questionNarration(row,true),clean(row[0]+row[1])]);
addBatch('scenes',scenes);
const explanations = [...new Set([...Q.map(typeExplanation),...C.map(row=>row[4])])];
const feedback = (rows,ok) => rows.map(text => [feedbackNarration(text,ok),(ok?'いいですね。':'比べてみましょう。') + clean(text)]);
addBatch('feedback-ok',feedback(explanations,true));
addBatch('feedback-compare',feedback(explanations,false));

assert.equal(new Set(mappings.map(({key})=>key)).size,190);
fs.writeFileSync(path.join(output,'plan.json'),JSON.stringify({model,voice,batches,mappings},null,2)+'\n');

if (options.includes('--install')) {
  const recordings = new Map();
  const retakes = fs.existsSync(path.join(output,'retakes','script.json'));
  for (const batch of retakes ? [...batches,'retakes'] : batches) {
    const folder = path.join(output,batch);
    const { clips } = JSON.parse(fs.readFileSync(path.join(folder,'segments.json'),'utf8'));
    const { clips: script } = JSON.parse(fs.readFileSync(path.join(folder,'script.json'),'utf8'));
    assert.deepEqual(clips.map(clip => [clip.id, clip.text]),script, batch);
    for (const clip of clips) {
      if (batch === 'retakes') assert.equal(recordings.get(clip.id)?.text,clip.text,clip.id);
      const bytes = fs.readFileSync(path.join(folder,'clips',clip.id + '.mp3'));
      assert.ok(bytes.length > 1024 && clip.durationSeconds >= 0.3, clip.id);
      const hash = createHash('sha256').update(bytes).digest('hex').slice(0,12);
      recordings.set(clip.id, { text: clip.text, bytes, file: `gemini-${clip.id}-${hash}.mp3` });
    }
  }
  const destination = path.join(root,'media','wago-kango-gairaigo');
  const index = Object.fromEntries(mappings.map(({key,id}) => {
    const { bytes, file } = recordings.get(id);
    fs.writeFileSync(path.join(destination,file),bytes);
    return [key,file];
  }));
  fs.writeFileSync(path.join(destination,'narration.js'),
    `// Generated with ${model}, ${voice}.\nwindow.WAGO_AUDIO = ${JSON.stringify(index,null,2)};\n`);
}
