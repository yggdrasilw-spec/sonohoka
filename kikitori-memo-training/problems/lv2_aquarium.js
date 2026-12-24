// レベル2
// 問題データを追加するときは、この形式のオブジェクトを配列に足してください。
window.KIKITORI_PROBLEMS = (window.KIKITORI_PROBLEMS || []).concat([
{
      id: 'lv2_aquarium',
      level: 2,
      levelLabel: 'レベル2（基礎）',
      genre: '1人のスピーチ',
      title: 'ぼくのおすすめ！「みなと水族館」の2つのみどころ',
      durationLabel: '約1分10秒（約360字）',
      memoSkillTitle: '番号（①②）と「合図ことば」を拾う',
      memoSkillDesc: '文で書かずに、ポイント①②とキーワード・記号だけで短くメモします。',
      situation: 'クラスの朝の会で、<ruby>健太<rt>けんた</rt></ruby>さんが<ruby>週末<rt>しゅうまつ</rt></ruby>に行った「みなと<ruby>水族館<rt>すいぞくかん</rt></ruby>」について<ruby>発表<rt>はっぴょう</rt></ruby>します。手元の紙とペンを用意して聞きましょう。',
      memoGuide: {
        layoutName: '箇条書き＋番号型',
        layoutType: 'numbered',
        defaultOpenInListen: true,
        instruction: '聞く前に、紙の左側に「テーマ・①・②・ちゅうい」と書いて場所を分けておくとスムーズです。',
        boxes: [
          { label: 'テーマ', hint: 'どこへ行った話？', full: true },
          { label: 'ポイント①', hint: 'みどころ ＋ りゆう', full: true },
          { label: 'ポイント②', hint: '時間・とくちょう（できなかったことも×でメモ）', full: true },
          { label: 'ちゅうい点', hint: '休みの日・こむ日など', full: true }
        ],
        signalWords: ['2つあります', '1つ目は', '2つ目は', 'ただし']
      },
      speakers: [
        { id: 'kenta', name: '健太さん', role: '発表者', color: '#1d5b79', avatar: '健', pitch: 1.05, rate: 1.0 }
      ],
      script: [
        {
          speakerId: 'kenta',
          html: 'おはようございます。ぼくは<ruby>先週<rt>せんしゅう</rt></ruby>の日よう日、<ruby>家族<rt>かぞく</rt></ruby>と「みなと<ruby>水族館<rt>すいぞくかん</rt></ruby>」に行ってきました。小さな水族館ですが、おすすめのポイントが<span class="hl hl-signal"><span class="hl-tag">合図</span>2つ</span>あります。',
          speak: 'おはようございます。ぼくは先週の日曜日、家族と、みなと水族館に行ってきました。小さな水族館ですが、おすすめのポイントが、ふたつあります。'
        },
        {
          speakerId: 'kenta',
          html: '<span class="hl hl-signal"><span class="hl-tag">合図</span>1つ目は</span>、<span class="hl hl-evidence"><span class="hl-tag">問1根拠</span>「海のトンネル」です。頭の上を大きなエイやサメが<ruby>泳<rt>およ</rt></ruby>ぐので、まるで海の中を歩いている気分になれます。</span>',
          speak: 'ひとつめは、海のトンネルです。頭の上を大きなエイやサメが泳ぐので、まるで海の中を歩いている気分になれます。'
        },
        {
          speakerId: 'kenta',
          html: '<span class="hl hl-signal"><span class="hl-tag">合図</span>2つ目は</span>、<span class="hl hl-evidence"><span class="hl-tag">問2根拠</span><ruby>午後<rt>ごご</rt></ruby>2時から始まる「ペンギンのおやつタイム」です。<ruby>飼育員<rt>しいくいん</rt></ruby>さんが魚を<ruby>投<rt>な</rt></ruby>げると、ペンギンが目の前まで走ってくるので、とても近くで見られます。</span><span class="hl hl-hook"><span class="hl-tag">質問フック①</span>えさやり<ruby>体験<rt>たいけん</rt></ruby>もできるそうですが、ぼくは時間が合わずできませんでした。</span>',
          speak: 'ふたつめは、ごご2時から始まる、ペンギンのおやつタイムです。飼育員さんが魚を投げると、ペンギンが目の前まで走ってくるので、とても近くで見られます。えさやり体験もできるそうですが、ぼくは時間が合わず、できませんでした。'
        },
        {
          speakerId: 'kenta',
          html: '<span class="hl hl-signal"><span class="hl-tag">合図</span>ただし</span>、行くときに気をつけてほしいことがあります。<span class="hl hl-evidence"><span class="hl-tag">問3根拠</span>みなと水族館は<ruby>毎週<rt>まいしゅう</rt></ruby>水よう日がお休み</span>です。また、土よう日はとても<ruby>混<rt>こ</rt></ruby>むので、日よう日の朝早く行くのがおすすめです。',
          speak: 'ただし、行くときに気をつけてほしいことがあります。みなと水族館は、毎週水曜日がお休みです。また、土曜日はとても混むので、日曜日の朝早く行くのがおすすめです。'
        },
        {
          speakerId: 'kenta',
          html: '<span class="hl hl-hook"><span class="hl-tag">質問フック②</span>帰りにおみやげ売り場で、お気に入りのぬいぐるみを1つ買いました。</span>みなさんもぜひ行ってみてください。',
          speak: '帰りにおみやげ売り場で、お気に入りのぬいぐるみをひとつ買いました。みなさんも、ぜひ行ってみてください。'
        }
      ],
      questions: [
        {
          id: 'q1',
          prompt: '健太さんが「海のトンネル」をおすすめしている理由はどれですか。',
          memoLink: 'ポイント①の横に「→ 海を歩く気分」と短い理由をセットで書けていれば正解できます。',
          choices: [
            {
              key: 'ア',
              text: 'イルカのショーを一番前の席で見られるから',
              isCorrect: false,
              errorLabel: '常識バイアス（イメージで選んでしまった）',
              advice: '「水族館＝イルカショー」と頭のイメージで選んでしまいました。メモに書いた言葉だけをたよりに答えるクセをつけましょう。'
            },
            {
              key: 'イ',
              text: '頭の上を魚が泳いで、海の中を歩いている気分になれるから',
              isCorrect: true,
              errorLabel: '正解',
              advice: 'ポイント①の内容と理由を正確に結びつけて聞き取れています！'
            },
            {
              key: 'ウ',
              text: '大きなサメやエイに直接さわれるから',
              isCorrect: false,
              errorLabel: '言い過ぎ・すり替え',
              advice: '「エイやサメ」は合っていますが、さわれるとは言っていません。単語の横に「→ 海を歩く気分」と短い理由をそえてメモしましょう。'
            },
            {
              key: 'エ',
              text: 'ペンギンが目の前まで走ってくるから',
              isCorrect: false,
              errorLabel: '部分一致・混同（①と②が混ざった）',
              advice: 'ポイント①と②の情報が混ざってしまいました。紙に「①」「②」と番号をふって行を分けると、別の話題と混ざらなくなります。'
            }
          ]
        },
        {
          id: 'q2',
          prompt: '「ペンギンのおやつタイム」について、話の内容と合っているものはどれですか。',
          memoLink: '「14:00」「近い」「えさやり ×」のように記号でメモしておくと迷わず解けます。',
          choices: [
            {
              key: 'ア',
              text: '午前2時から始まり、健太さんもえさやり体験をした',
              isCorrect: false,
              errorLabel: '時間と否定の聞き落とし',
              advice: '時間は「午後2時（14:00）」で、えさやりは「できなかった」と言っています。できなかったことには「×」マークをつけてメモしましょう。'
            },
            {
              key: 'イ',
              text: '午後2時から始まり、健太さんもえさやり体験をした',
              isCorrect: false,
              errorLabel: '否定の聞き落とし',
              advice: 'えさやり体験は「時間が合わずできませんでした」と話しています。できない・しなかったことには「×（バツ）」をつけるのがコツです。'
            },
            {
              key: 'ウ',
              text: '午後2時から始まり、ペンギンをとても近くで見られる',
              isCorrect: true,
              errorLabel: '正解',
              advice: '時間と特徴を正確に押さえ、えさやり体験のひっかけも見抜けました！'
            },
            {
              key: 'エ',
              text: '毎週水曜日だけ行われる特別なイベントである',
              isCorrect: false,
              errorLabel: '話題の混同',
              advice: '「水曜日」はイベントの日ではなくお休みの日です。「ただし」という合図ことばが聞こえたら、線を引いて別の欄に書きましょう。'
            }
          ]
        },
        {
          id: 'q3',
          prompt: '健太さんが「行くときに気をつけてほしい」と言っていたことは何ですか。',
          memoLink: '合図ことば「ただし」の直後に「×水やすみ」とメモできていれば即答できます。',
          choices: [
            {
              key: 'ア',
              text: '毎週水曜日がお休みであること',
              isCorrect: true,
              errorLabel: '正解',
              advice: '「ただし」の合図ことばに気づいて、注意点をしっかり聞き取れました！'
            },
            {
              key: 'イ',
              text: '日曜日はとても混むので避けたほうがよいこと',
              isCorrect: false,
              errorLabel: '条件の取り違え',
              advice: '「土＝こむ」「日朝＝おすすめ」が逆になりました。曜日は漢字1文字と記号で「×水」「土：こむ」「日朝：◎」と書くと素早く正確に記録できます。'
            },
            {
              key: 'ウ',
              text: 'おみやげ売り場が午後2時に閉まること',
              isCorrect: false,
              errorLabel: '情報の混同・聞き落とし',
              advice: '「午後2時」はペンギンの時間です。丁寧な文で書こうとして後半が追いつけなかった場合は、単語と記号だけで書く練習をしましょう。'
            },
            {
              key: 'エ',
              text: 'とても広いので歩くのに時間がかかること',
              isCorrect: false,
              errorLabel: '反対の内容（小さな水族館）',
              advice: '冒頭で「小さな水族館」と言っています。話の最初に出てくる全体の特徴も、テーマの横に一言メモしておくと安心です。'
            }
          ]
        }
      ],
      modelMemo: [
        { label: 'テーマ', html: 'みなと水族館（小さい・日に行った）' },
        { label: '①', html: '<strong>海のトンネル</strong> → 上にエイ・サメ、海を歩く気分' },
        { label: '②', html: '<strong>14:00 ペンギンおやつ</strong> → 近い！（えさやり <strong>×時間合わず</strong>）' },
        { label: 'ちゅうい', html: '<strong>×水やすみ</strong> ／ 土：こむ → 日朝◎' },
        { label: 'その他？', html: 'おみやげ：ぬいぐるみ買った（何の生き物？）' }
      ],
      reflection: {
        guide: '紙のメモを見返して、話の中の「具体的な1つ」を入れて質問または感想を書いてみよう。',
        questionTemplates: [
          'おみやげの〇〇について、もっと知りたいです。',
          '〇〇の体験は、どうやったらできますか？',
          '〇〇について、一番すごかったところはどこですか？'
        ],
        impressionTemplates: [
          '「〇〇」の話がすごそうだと思いました。わけは、',
          '「〇〇」に行ってみたいです。ぼく・わたしは、',
          '「〇〇」に気をつけると聞いて、やくに立ちました。'
        ],
        goodQuestions: [
          'おみやげ売り場で買ったぬいぐるみは、何の生き物ですか？（語られていない詳細を聞くよい質問）',
          'ペンギンのえさやり体験は、予約が必要ですか？（話に出たけれど説明がなかった条件を聞くよい質問）'
        ],
        goodImpressions: [
          '頭の上をエイやサメが泳ぐ「海のトンネル」に行ってみたいです。ぼくはサメが好きなので、下から見てみたいと思いました。（具体点＋自分の興味）'
        ],
        almostExample: {
          text: '「何曜日がお休みですか？」／「楽しそうでよかったです。」',
          tip: '「何曜日が休み？」はすでに話された内容の重複質問です。メモを見返して「話に出なかったこと」を探したり、具体的な1点を入れて感想を書くとぐっと良くなります。'
        },
        selfChecks: [
          '長い文にせず、キーワードや記号（①②・→・×）で短くメモできた',
          '「1つ目は」「2つ目は」「ただし」の合図ことばに反応して書けた',
          '質問や感想に、話の中の具体的なことばを1つ以上入れられた'
        ]
      }
    }
]);
