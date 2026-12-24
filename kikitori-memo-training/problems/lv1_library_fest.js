// レベル1
// 問題データを追加するときは、この形式のオブジェクトを配列に足してください。
window.KIKITORI_PROBLEMS = (window.KIKITORI_PROBLEMS || []).concat([
{
      id: 'lv1_library_fest',
      level: 1,
      levelLabel: 'レベル1（入門）',
      genre: '1人のお知らせ',
      title: 'あしたの「図書まつり」のお知らせ',
      durationLabel: '約40秒（約180字）',
      memoSkillTitle: '文で書かずに、単語だけメモする',
      memoSkillDesc: '全部書こうとせず、「いつ・どこ・なに・もちもの」をひらがなや短い言葉だけで拾います。',
      situation: 'クラスの<ruby>図書委員<rt>としょいいん</rt></ruby>のはなさんが、あしたの「<ruby>図書<rt>としょ</rt></ruby>まつり」についてお知らせします。手元の紙とペンを用意して聞きましょう。',
      memoGuide: {
        layoutName: '5W1H・4マス型（いつ・どこ・なに・もちもの）',
        layoutType: 'columns',
        defaultOpenInListen: true,
        instruction: '紙に十字の線をひいて、4つのマスに「いつ・どこ・なに・もちもの」とだけ書いておきましょう。',
        boxes: [
          { label: 'いつ', hint: '日・時間', full: false },
          { label: 'どこ', hint: 'ばしょ・かい', full: false },
          { label: 'なにをする？', hint: 'つくるもの・お楽しみ', full: false },
          { label: 'もちもの', hint: 'いるもの ／ ×いらないもの', full: false }
        ],
        signalWords: ['ひらかれるのは', '場所は', 'もちものは', 'いりません']
      },
      speakers: [
        { id: 'hana', name: 'はなさん', role: '図書委員', color: '#0f766e', avatar: 'は', pitch: 1.15, rate: 0.96 }
      ],
      script: [
        {
          speakerId: 'hana',
          html: 'みなさん、こんにちは。<ruby>図書委員<rt>としょいいん</rt></ruby>のはなです。あしたの「<ruby>図書<rt>としょ</rt></ruby>まつり」について、お知らせします。',
          speak: 'みなさん、こんにちは。としょいいんの、はなです。あしたの、としょまつりについて、おしらせします。'
        },
        {
          speakerId: 'hana',
          html: '<span class="hl hl-signal"><span class="hl-tag">合図</span>ひらかれるのは</span>、<span class="hl hl-evidence"><span class="hl-tag">問1根拠</span>あしたの<ruby>昼休<rt>ひるやす</rt></ruby>みです。</span><span class="hl hl-signal"><span class="hl-tag">合図</span><ruby>場所<rt>ばしょ</rt></ruby>は</span>、<span class="hl hl-evidence"><span class="hl-tag">問1根拠</span>2かいの<ruby>図書室<rt>としょしつ</rt></ruby>です。</span>',
          speak: 'ひらかれるのは、あしたの、ひるやすみです。ばしょは、にかいの、としょしつです。'
        },
        {
          speakerId: 'hana',
          html: '<ruby>図書室<rt>としょしつ</rt></ruby>では、<span class="hl hl-evidence"><span class="hl-tag">問3根拠</span>しおりづくりができます。</span><span class="hl hl-hook"><span class="hl-tag">質問フック①</span>いろいろな<ruby>色<rt>いろ</rt></ruby>の<ruby>紙<rt>かみ</rt></ruby>を<ruby>用意<rt>ようい</rt></ruby>しています。</span>',
          speak: 'としょしつでは、しおりづくりができます。いろいろな色の紙を、よういしています。'
        },
        {
          speakerId: 'hana',
          html: '<span class="hl hl-signal"><span class="hl-tag">合図</span>もちものは</span>、<span class="hl hl-evidence"><span class="hl-tag">問2根拠</span>はさみと、えんぴつです。</span><span class="hl hl-signal"><span class="hl-tag">合図</span>のりは<ruby>要<rt>い</rt></ruby>りません。</span>',
          speak: 'もちものは、はさみと、えんぴつです。のりは、いりません。'
        },
        {
          speakerId: 'hana',
          html: '<span class="hl hl-hook"><span class="hl-tag">質問フック②</span>さいごに、<ruby>先生<rt>せんせい</rt></ruby>からとくべつなおはなしもあります。</span>ぜひ、あそびに<ruby>来<rt>き</rt></ruby>てください。',
          speak: 'さいごに、せんせいから、とくべつなおはなしもあります。ぜひ、あそびにきてください。'
        }
      ],
      questions: [
        {
          id: 'q1',
          prompt: '「図書まつり」は、いつ、どこでひらかれますか。',
          memoLink: '「いつ」のマスに「あした・ひる」、「どこ」のマスに「2かい・としょ」と書けていれば正解できます。',
          choices: [
            {
              key: 'ア',
              text: 'あしたのあさ、1かいの図書室',
              isCorrect: false,
              errorLabel: '時間・数字の聞き落とし',
              advice: '「あさ」や「1かい」が違っています。時間や数字が聞こえたら、短い言葉と数字（例：ひる・2かい）ですばやくメモしましょう。'
            },
            {
              key: 'イ',
              text: 'あしたの昼休み、2かいの図書室',
              isCorrect: true,
              errorLabel: '正解',
              advice: '「いつ」と「どこ」を両方とも正しくメモできました！'
            },
            {
              key: 'ウ',
              text: 'らいしゅうの昼休み、2かいの図書室',
              isCorrect: false,
              errorLabel: '「いつ」の聞き落とし',
              advice: '「らいしゅう」ではなく「あした」と話していました。話の最初に出てくる「いつ」を一番はじめにメモしましょう。'
            },
            {
              key: 'エ',
              text: 'あしたの昼休み、たいいくかん',
              isCorrect: false,
              errorLabel: '思い込み（常識バイアス）',
              advice: '「まつり＝たいいくかん」とイメージで選んでしまいました。聞いた言葉だけをメモして、それを見て答えましょう。'
            }
          ]
        },
        {
          id: 'q2',
          prompt: '「図書まつり」のもちものとして、正しいものはどれですか。',
          memoLink: '「もちもの」のマスに「はさみ・えんぴつ」「×のり」と書けると迷いません。',
          choices: [
            {
              key: 'ア',
              text: 'はさみと、えんぴつ',
              isCorrect: true,
              errorLabel: '正解',
              advice: 'いるものと、「いりません」のひっかけをしっかり見分けられました！'
            },
            {
              key: 'イ',
              text: 'はさみと、のり',
              isCorrect: false,
              errorLabel: '否定の聞き落とし',
              advice: '「のりは、いりません」と話しています。いらないものには「×のり」のようにバツ印をつけると忘れません。'
            },
            {
              key: 'ウ',
              text: 'えんぴつと、のり',
              isCorrect: false,
              errorLabel: '否定の聞き落とし',
              advice: '「のり」は出てきましたが、「いりません」と言っています。聞こえた単語だけでなく、「×」もいっしょに書きましょう。'
            },
            {
              key: 'エ',
              text: 'いろいろな色の紙と、のり',
              isCorrect: false,
              errorLabel: '「用意されるもの」と「もちもの」の混同',
              advice: '「いろいろな色の紙」は図書室で用意してくれるものです。「もちものは」の合図のあとをメモしましょう。'
            }
          ]
        },
        {
          id: 'q3',
          prompt: '図書室でできることは、なんですか。',
          memoLink: '「なに」のマスに「しおりづくり」と短く書けていればすぐ答えられます。',
          choices: [
            {
              key: 'ア',
              text: 'おりがみづくり',
              isCorrect: false,
              errorLabel: '思い込み（似た言葉とのすり替え）',
              advice: '「いろいろな色の紙」から、おりがみをイメージしたのかもしれません。紙でなにを作るか（しおり）までメモしましょう。'
            },
            {
              key: 'イ',
              text: 'ぬりえあそび',
              isCorrect: false,
              errorLabel: '話に出ていない言葉',
              advice: '「ぬりえ」は話に出てきませんでした。迷ったら自分のメモを見返して、書いてある言葉を選びましょう。'
            },
            {
              key: 'ウ',
              text: 'ポスターづくり',
              isCorrect: false,
              errorLabel: '話に出ていない言葉',
              advice: '「ポスター」は話に出てきませんでした。キーワードの横に「○しおり」のように書けると確実です。'
            },
            {
              key: 'エ',
              text: 'しおりづくり',
              isCorrect: true,
              errorLabel: '正解',
              advice: 'できることを正確に聞き取れて、バッチリ正解です！'
            }
          ]
        }
      ],
      modelMemo: [
        { label: 'いつ', html: '<strong>あした・ひる</strong>' },
        { label: 'どこ', html: '<strong>2かい としょしつ</strong>' },
        { label: 'なに', html: '<strong>しおりづくり</strong>（いろのかみ ある） ／ さいごに <strong>せんせいのおはなし？</strong>' },
        { label: 'もちもの', html: '<strong>はさみ・えんぴつ</strong> ／ <strong>×のり</strong>' }
      ],
      reflection: {
        guide: 'メモに書いた言葉から「気になった1つ」に〇をつけて、1文で質問または感想を伝えてみよう。',
        questionTemplates: [
          '〇〇は、どんなものですか？',
          'しおりづくりは、1人〇〇できますか？',
          '先生のとくべつなおはなしは、〇〇ですか？'
        ],
        impressionTemplates: [
          '〇〇がたのしみです。',
          '〇〇をわすれずにもっていきます。',
          '〇〇のところで、いってみたいとおもいました。'
        ],
        goodQuestions: [
          'さいごの「先生のとくべつなおはなし」は、どんなお話ですか？（話に出たけれど中身がひみつのところを聞くよい質問）',
          'しおりづくりは、1人なんまいまで作れますか？（話に出ていないきまりを聞くよい質問）'
        ],
        goodImpressions: [
          'いろいろな色の紙でできる「しおりづくり」がたのしみです。すきな色の紙で、じぶんだけのしおりを作りたいとおもいました。（具体的なことば＋自分の気持ち）'
        ],
        almostExample: {
          text: '「どこでやりますか？」／「たのしみです。」',
          tip: '「どこでやりますか？」は、もう話に出てきたことです。「話に出なかったこと」を聞くか、「なにがたのしみか」を1つ入れるととても良くなります。'
        },
        selfChecks: [
          '文で書かずに、みじかい言葉やひらがなでメモできた',
          '「のりは×」のように、いらないものにバツ印をつけられた',
          'メモに書いた言葉から、1つえらんで質問や感想を言えた'
        ]
      }
    }
]);
