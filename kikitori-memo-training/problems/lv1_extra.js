// レベル1 追加問題
// 問題データを追加するときは、この形式のオブジェクトを配列に足してください。
window.KIKITORI_PROBLEMS = (window.KIKITORI_PROBLEMS || []).concat([
{
      id: 'lv1_pool_opening',
      level: 1,
      levelLabel: 'レベル1（入門）',
      genre: '1人のお知らせ',
      title: 'らいしゅうの「プール開き」のお知らせ',
      durationLabel: '約45秒（約220字）',
      memoSkillTitle: '文で書かずに、単語だけメモする',
      memoSkillDesc: '全部書こうとせず、「いつ・どこ・なに・もちもの」をひらがなや短い言葉だけで拾います。',
      situation: 'クラスの<ruby>体育委員<rt>たいいくいいん</rt></ruby>のそらさんが、らいしゅうの「プール<ruby>開<rt>びら</rt></ruby>き」についてお知らせします。手元の紙とペンを用意して聞きましょう。',
      memoGuide: {
        layoutName: '5W1H・4マス型（いつ・どこ・なに・もちもの）',
        layoutType: 'columns',
        defaultOpenInListen: true,
        instruction: '紙に十字の線をひいて、4つのマスに「いつ・どこ・なに・もちもの」とだけ書いておきましょう。',
        boxes: [
          { label: 'いつ', hint: '曜日・何時間目', full: false },
          { label: 'どこ', hint: 'ばしょ', full: false },
          { label: 'なにをする？', hint: 'さいしょにすること', full: false },
          { label: 'もちもの', hint: 'いるもの ／ ×いらないもの', full: false }
        ],
        signalWords: ['ひらかれるのは', '場所は', 'もちものは', '使いません']
      },
      speakers: [
        { id: 'sora', name: 'そらさん', role: '体育委員', color: '#1d5b79', avatar: 'そ', pitch: 1.1, rate: 0.96 }
      ],
      script: [
        {
          speakerId: 'sora',
          html: 'みなさん、こんにちは。<ruby>体育委員<rt>たいいくいいん</rt></ruby>のそらです。らいしゅうの「プール<ruby>開<rt>びら</rt></ruby>き」について、お知らせします。',
          speak: 'みなさん、こんにちは。たいいくいいんの、そらです。らいしゅうの、ぷーるびらきについて、おしらせします。'
        },
        {
          speakerId: 'sora',
          html: '<span class="hl hl-signal"><span class="hl-tag">合図</span>ひらかれるのは</span>、<span class="hl hl-evidence"><span class="hl-tag">問1根拠</span>らいしゅうの<ruby>月曜<rt>げつよう</rt></ruby>日、3<ruby>時間目<rt>じかんめ</rt></ruby>です。</span><span class="hl hl-signal"><span class="hl-tag">合図</span><ruby>場所<rt>ばしょ</rt></ruby>は</span>、<span class="hl hl-evidence"><span class="hl-tag">問1根拠</span>こうていのとなりにある<ruby>学校<rt>がっこう</rt></ruby>のプールです。</span>',
          speak: 'ひらかれるのは、らいしゅうのげつようび、さんじかんめです。ばしょは、こうていのとなりにある、がっこうのぷーるです。'
        },
        {
          speakerId: 'sora',
          html: 'さいしょに、<span class="hl hl-evidence"><span class="hl-tag">問3根拠</span>みんなでプールの<ruby>中<rt>なか</rt></ruby>を<ruby>歩<rt>ある</rt></ruby>いて、水になれる<ruby>練習<rt>れんしゅう</rt></ruby>をします。</span><span class="hl hl-hook"><span class="hl-tag">質問フック①</span>水の<ruby>温度<rt>おんど</rt></ruby>は、その日の<ruby>朝<rt>あさ</rt></ruby>に<ruby>先生<rt>せんせい</rt></ruby>がはかります。</span>',
          speak: 'さいしょに、みんなでぷーるのなかをあるいて、みずになれるれんしゅうをします。みずのおんどは、そのひのあさに、せんせいがはかります。'
        },
        {
          speakerId: 'sora',
          html: '<span class="hl hl-signal"><span class="hl-tag">合図</span>もちものは</span>、<span class="hl hl-evidence"><span class="hl-tag">問2根拠</span><ruby>水着<rt>みずぎ</rt></ruby>と、スイミングキャップです。</span><span class="hl hl-signal"><span class="hl-tag">合図</span>ゴーグルは<ruby>使<rt>つか</rt></ruby>いません。</span>',
          speak: 'もちものは、みずぎと、すいみんぐきゃっぷです。ごーぐるは、つかいません。'
        },
        {
          speakerId: 'sora',
          html: '<span class="hl hl-hook"><span class="hl-tag">質問フック②</span>おわったあとには、みんなで<ruby>記念写真<rt>きねんしゃしん</rt></ruby>をとります。</span>わすれものがないようにしましょう。',
          speak: 'おわったあとには、みんなできねんしゃしんをとります。わすれものがないようにしましょう。'
        }
      ],
      questions: [
        {
          id: 'q1',
          prompt: '「プール開き」は、いつ、どこでひらかれますか。',
          memoLink: '「いつ」のマスに「らいしゅう月・3時間目」、「どこ」のマスに「学校プール」と書けていれば正解できます。',
          choices: [
            {
              key: 'ア',
              text: 'あしたの3時間目に、学校のプールで',
              isCorrect: false,
              errorLabel: '「いつ」の聞き落とし',
              advice: '「あした」ではなく「らいしゅうの月曜日」でした。曜日だけでなく「らいしゅう」までメモしましょう。'
            },
            {
              key: 'イ',
              text: 'らいしゅうの月曜日、3時間目に、学校のプール',
              isCorrect: true,
              errorLabel: '正解',
              advice: '「いつ」と「どこ」を両方とも正しくメモできました！'
            },
            {
              key: 'ウ',
              text: 'らいしゅうの金曜日、3時間目に、学校のプール',
              isCorrect: false,
              errorLabel: '曜日の聞き落とし',
              advice: '曜日は「月曜日」でした。曜日は漢字1文字（月）で素早くメモすると間違えにくくなります。'
            },
            {
              key: 'エ',
              text: 'らいしゅうの月曜日、昼休みに、たいいくかんの前で',
              isCorrect: false,
              errorLabel: '時間・場所の聞き落とし',
              advice: '「3時間目」で、場所は「学校のプール」でした。時間と場所はセットでメモしましょう。'
            }
          ]
        },
        {
          id: 'q2',
          prompt: '「プール開き」のもちものとして、正しいものはどれですか。',
          memoLink: '「もちもの」のマスに「水着・キャップ」「×ゴーグル」と書けると迷いません。',
          choices: [
            {
              key: 'ア',
              text: '水着と、ゴーグル',
              isCorrect: false,
              errorLabel: '否定の聞き落とし',
              advice: '「ゴーグルは使いません」と話しています。使わないものには「×ゴーグル」とバツ印をつけましょう。'
            },
            {
              key: 'イ',
              text: 'スイミングキャップと、ゴーグル',
              isCorrect: false,
              errorLabel: '否定の聞き落とし',
              advice: 'ゴーグルは出てきましたが、「使いません」と言っています。聞こえた単語だけでなく「×」もいっしょに書きましょう。'
            },
            {
              key: 'ウ',
              text: '水着と、スイミングキャップ',
              isCorrect: true,
              errorLabel: '正解',
              advice: 'いるものと、「使いません」のひっかけをしっかり見分けられました！'
            },
            {
              key: 'エ',
              text: '水着と、記念写真をとるカメラ',
              isCorrect: false,
              errorLabel: '話の別の部分との混同',
              advice: '記念写真は終わったあとの話で、カメラを持ってくるとは言っていません。「もちものは」の合図のあとをメモしましょう。'
            }
          ]
        },
        {
          id: 'q3',
          prompt: 'プール開きで、さいしょにすることは何ですか。',
          memoLink: '「なに」のマスに「歩く・水になれる」と短く書けていればすぐ答えられます。',
          choices: [
            {
              key: 'ア',
              text: '25メートルを泳ぐタイムをはかる',
              isCorrect: false,
              errorLabel: '思い込み（常識バイアス）',
              advice: '「プール＝タイムをはかる」とイメージで選んでしまいました。聞いた言葉だけをメモして、それを見て答えましょう。'
            },
            {
              key: 'イ',
              text: 'プールの中を歩いて、水になれる練習をする',
              isCorrect: true,
              errorLabel: '正解',
              advice: 'さいしょにすることを正確に聞き取れて、バッチリ正解です！'
            },
            {
              key: 'ウ',
              text: '先生が水の温度をはかって、みんなに知らせる',
              isCorrect: false,
              errorLabel: '「だれが」の聞き落とし',
              advice: '水の温度をはかるのは、その日の朝に先生がすることです。「先生が」のように、だれがするかも短くそえてメモしましょう。'
            },
            {
              key: 'エ',
              text: 'プールサイドにならんで、みんなで記念写真をとる',
              isCorrect: false,
              errorLabel: '順序の聞き落とし',
              advice: '記念写真は「おわったあと」です。「さいしょ」「おわったあと」のような順序の言葉に印をつけましょう。'
            }
          ]
        }
      ],
      modelMemo: [
        { label: 'いつ', html: '<strong>らいしゅう月・3時間目</strong>' },
        { label: 'どこ', html: '<strong>学校のプール</strong>（校庭のとなり）' },
        { label: 'なに', html: '<strong>歩いて水になれる</strong> ／ おわったら <strong>記念写真？</strong>' },
        { label: 'もちもの', html: '<strong>水着・キャップ</strong> ／ <strong>×ゴーグル</strong>' }
      ],
      reflection: {
        guide: 'メモに書いた言葉から「気になった1つ」に〇をつけて、1文で質問または感想を伝えてみよう。',
        questionTemplates: [
          '水の温度が〇〇だったら、どうなりますか？',
          '記念写真は、〇〇にとりますか？',
          'プールの中を歩く練習は、〇〇くらいしますか？'
        ],
        impressionTemplates: [
          '〇〇がたのしみです。',
          '〇〇をわすれずにもっていきます。',
          '〇〇のところで、はやく入りたいとおもいました。'
        ],
        goodQuestions: [
          '水の温度が低かったら、プール開きは中止になりますか？（話に出たけれど中身が決まっていないところを聞くよい質問）',
          '記念写真は、だれがとってくれますか？（話に出ていないことを聞くよい質問）'
        ],
        goodImpressions: [
          'さいしょにプールの中を歩いて水になれる練習をするのがたのしみです。冷たい水にゆっくりなれたいとおもいました。（具体的なことば＋自分の気持ち）'
        ],
        almostExample: {
          text: '「もちものはなんですか？」／「たのしみです。」',
          tip: '「もちものはなんですか？」は、もう話に出てきたことです。「話に出なかったこと」を聞くか、「なにがたのしみか」を1つ入れるととても良くなります。'
        },
        selfChecks: [
          '文で書かずに、みじかい言葉やひらがなでメモできた',
          '「ゴーグルは×」のように、いらないものにバツ印をつけられた',
          'メモに書いた言葉から、1つえらんで質問や感想を言えた'
        ]
      }
    },
{
      id: 'lv1_tomato_watering',
      level: 1,
      levelLabel: 'レベル1（入門）',
      genre: '1人のお知らせ',
      title: 'ミニトマトの水やり当番のお知らせ',
      durationLabel: '約40秒（約200字）',
      memoSkillTitle: '文で書かずに、単語だけメモする',
      memoSkillDesc: '全部書こうとせず、「いつ・どこ・なに・もちもの」をひらがなや短い言葉だけで拾います。',
      situation: 'クラスの<ruby>栽培委員<rt>さいばいいいん</rt></ruby>のあおいさんが、ミニトマトの<ruby>水<rt>みず</rt></ruby>やり<ruby>当番<rt>とうばん</rt></ruby>についてお知らせします。手元の紙とペンを用意して聞きましょう。',
      memoGuide: {
        layoutName: '5W1H・4マス型（いつ・どこ・なに・もちもの）',
        layoutType: 'columns',
        defaultOpenInListen: true,
        instruction: '紙に十字の線をひいて、4つのマスに「いつ・どこ・なに・もちもの」とだけ書いておきましょう。',
        boxes: [
          { label: 'いつ', hint: 'いつから・何休み', full: false },
          { label: 'どこ', hint: 'ばしょ', full: false },
          { label: 'なにをする？', hint: 'やること2つ', full: false },
          { label: 'もちもの', hint: 'いるもの ／ ×いらないもの', full: false }
        ],
        signalWords: ['始まるのは', '場所は', 'もちものは', '要りません']
      },
      speakers: [
        { id: 'aoi', name: 'あおいさん', role: '栽培委員', color: '#0f766e', avatar: 'あ', pitch: 1.15, rate: 0.96 }
      ],
      script: [
        {
          speakerId: 'aoi',
          html: 'みなさん、こんにちは。<ruby>栽培委員<rt>さいばいいいん</rt></ruby>のあおいです。ミニトマトの<ruby>水<rt>みず</rt></ruby>やり<ruby>当番<rt>とうばん</rt></ruby>について、お知らせします。',
          speak: 'みなさん、こんにちは。さいばいいいんの、あおいです。みにとまとの、みずやりとうばんについて、おしらせします。'
        },
        {
          speakerId: 'aoi',
          html: '<span class="hl hl-signal"><span class="hl-tag">合図</span>始まるのは</span>、<span class="hl hl-evidence"><span class="hl-tag">問1根拠</span>あしたの<ruby>朝休<rt>あさやす</rt></ruby>みからです。</span><span class="hl hl-signal"><span class="hl-tag">合図</span><ruby>場所<rt>ばしょ</rt></ruby>は</span>、<span class="hl hl-evidence"><span class="hl-tag">問1根拠</span><ruby>中庭<rt>なかにわ</rt></ruby>の<ruby>花壇<rt>かだん</rt></ruby>です。</span>',
          speak: 'はじまるのは、あしたの、あさやすみからです。ばしょは、なかにわの、かだんです。'
        },
        {
          speakerId: 'aoi',
          html: '<ruby>当番<rt>とうばん</rt></ruby>の<ruby>人<rt>ひと</rt></ruby>は、<span class="hl hl-evidence"><span class="hl-tag">問3根拠</span>ミニトマトに<ruby>水<rt>みず</rt></ruby>をやり、<ruby>赤<rt>あか</rt></ruby>くなった<ruby>実<rt>み</rt></ruby>の<ruby>数<rt>かず</rt></ruby>をかぞえてください。</span><span class="hl hl-hook"><span class="hl-tag">質問フック①</span><ruby>赤<rt>あか</rt></ruby>い<ruby>実<rt>み</rt></ruby>は、まだとらないでください。</span>',
          speak: 'とうばんのひとは、みにとまとに、みずをやり、あかくなったみの、かずをかぞえてください。あかいみは、まだとらないでください。'
        },
        {
          speakerId: 'aoi',
          html: '<span class="hl hl-signal"><span class="hl-tag">合図</span>もちものは</span>、<span class="hl hl-evidence"><span class="hl-tag">問2根拠</span><ruby>軍手<rt>ぐんて</rt></ruby>と、メモ<ruby>用紙<rt>ようし</rt></ruby>です。</span><span class="hl hl-signal"><span class="hl-tag">合図</span>じょうろは<ruby>要<rt>い</rt></ruby>りません。</span><ruby>花壇<rt>かだん</rt></ruby>のそばに<ruby>用意<rt>ようい</rt></ruby>しています。',
          speak: 'もちものは、ぐんてと、めもようしです。じょうろは、いりません。かだんのそばに、よういしています。'
        },
        {
          speakerId: 'aoi',
          html: '<span class="hl hl-hook"><span class="hl-tag">質問フック②</span>1<ruby>週間後<rt>しゅうかんご</rt></ruby>には、<ruby>実<rt>み</rt></ruby>の<ruby>重<rt>おも</rt></ruby>さくらべもする<ruby>予定<rt>よてい</rt></ruby>です。</span>よろしくおねがいします。',
          speak: 'いっしゅうかんごには、みのおもさくらべもする、よていです。よろしくおねがいします。'
        }
      ],
      questions: [
        {
          id: 'q1',
          prompt: 'ミニトマトの水やり当番は、いつ、どこで始まりますか。',
          memoLink: '「いつ」のマスに「あした・朝休み」、「どこ」のマスに「中庭・花壇」と書けていれば正解できます。',
          choices: [
            {
              key: 'ア',
              text: 'あしたの昼休みから、中庭の花壇で',
              isCorrect: false,
              errorLabel: '時間の聞き落とし',
              advice: '「昼休み」ではなく「朝休み」でした。「朝」「昼」のような短い時間の言葉をそのままメモしましょう。'
            },
            {
              key: 'イ',
              text: '1週間後の朝休みから、中庭の花壇で',
              isCorrect: false,
              errorLabel: '話題の混同',
              advice: '「1週間後」は実の重さくらべの予定です。話題ごとに書く場所を分けると混ざりません。'
            },
            {
              key: 'ウ',
              text: 'あしたの朝休みから、中庭の花壇で',
              isCorrect: true,
              errorLabel: '正解',
              advice: '「いつ」と「どこ」を両方とも正しくメモできました！'
            },
            {
              key: 'エ',
              text: 'あしたの朝休みから、教室のベランダで',
              isCorrect: false,
              errorLabel: '思い込み（常識バイアス）',
              advice: '「トマト＝ベランダ」とイメージで選んでしまいました。聞いた言葉だけをメモして、それを見て答えましょう。'
            }
          ]
        },
        {
          id: 'q2',
          prompt: '水やり当番のもちものとして、正しいものはどれですか。',
          memoLink: '「もちもの」のマスに「軍手・メモ用紙」「×じょうろ」と書けると迷いません。',
          choices: [
            {
              key: 'ア',
              text: '軍手と、じょうろ',
              isCorrect: false,
              errorLabel: '否定の聞き落とし',
              advice: '「じょうろは要りません」と話しています。いらないものには「×じょうろ」のようにバツ印をつけましょう。'
            },
            {
              key: 'イ',
              text: 'メモ用紙と、じょうろ',
              isCorrect: false,
              errorLabel: '否定の聞き落とし',
              advice: 'じょうろは花壇のそばに用意してあるものです。聞こえた単語だけでなく「×」もいっしょに書きましょう。'
            },
            {
              key: 'ウ',
              text: '赤くなった実と、メモ用紙',
              isCorrect: false,
              errorLabel: '「用意されるもの」と「もちもの」の混同',
              advice: '赤い実は、数をかぞえるもので、持っていくものではありません。「もちものは」の合図のあとをメモしましょう。'
            },
            {
              key: 'エ',
              text: '軍手と、メモ用紙',
              isCorrect: true,
              errorLabel: '正解',
              advice: 'いるものと、「要りません」のひっかけをしっかり見分けられました！'
            }
          ]
        },
        {
          id: 'q3',
          prompt: '当番の人がすることとして、正しいものはどれですか。',
          memoLink: '「なに」のマスに「水やり・赤い実を数える」と短く書けていればすぐ答えられます。',
          choices: [
            {
              key: 'ア',
              text: '水をやり、赤くなった実の数をかぞえる',
              isCorrect: true,
              errorLabel: '正解',
              advice: 'やることを2つとも正確に聞き取れて、バッチリ正解です！'
            },
            {
              key: 'イ',
              text: '水をやり、赤くなった実をとって食べる',
              isCorrect: false,
              errorLabel: '否定の聞き落とし',
              advice: '「赤い実は、まだとらないでください」と話しています。「まだ〜ない」にも「×」をつけてメモしましょう。'
            },
            {
              key: 'ウ',
              text: '赤くなった実の重さをはかり、メモ用紙に書く',
              isCorrect: false,
              errorLabel: '順序の聞き落とし',
              advice: '実の重さくらべは「1週間後」の予定です。「あした」と「1週間後」のような時間の言葉に印をつけましょう。'
            },
            {
              key: 'エ',
              text: '中庭の花壇に、新しいミニトマトの種をまく',
              isCorrect: false,
              errorLabel: '話に出ていない言葉',
              advice: '「種をまく」は話に出てきませんでした。迷ったら自分のメモを見返して、書いてある言葉を選びましょう。'
            }
          ]
        }
      ],
      modelMemo: [
        { label: 'いつ', html: '<strong>あした・朝休み〜</strong>' },
        { label: 'どこ', html: '<strong>中庭の花壇</strong>' },
        { label: 'なに', html: '<strong>水やり・赤い実を数える</strong>（×まだとらない） ／ 1週間後 <strong>重さくらべ？</strong>' },
        { label: 'もちもの', html: '<strong>軍手・メモ用紙</strong> ／ <strong>×じょうろ</strong>（花壇にある）' }
      ],
      reflection: {
        guide: 'メモに書いた言葉から「気になった1つ」に〇をつけて、1文で質問または感想を伝えてみよう。',
        questionTemplates: [
          '赤い実は、いつごろ〇〇できますか？',
          '実の重さくらべは、〇〇ではかりますか？',
          '雨の日は、水やりは〇〇しますか？'
        ],
        impressionTemplates: [
          '〇〇がたのしみです。',
          '〇〇をわすれずにもっていきます。',
          '〇〇のところで、早く見たいとおもいました。'
        ],
        goodQuestions: [
          '赤くなった実は、いつごろとれるようになりますか？（話に出たけれど中身がひみつのところを聞くよい質問）',
          '雨の日は、水やり当番はどうしますか？（話に出ていないきまりを聞くよい質問）'
        ],
        goodImpressions: [
          '赤くなった実の数をかぞえるのがたのしみです。毎日どれくらい増えるか見てみたいとおもいました。（具体的なことば＋自分の気持ち）'
        ],
        almostExample: {
          text: '「どこでやりますか？」／「がんばります。」',
          tip: '「どこでやりますか？」は、もう話に出てきたことです。「話に出なかったこと」を聞くか、「なにがたのしみか」を1つ入れるととても良くなります。'
        },
        selfChecks: [
          '文で書かずに、みじかい言葉やひらがなでメモできた',
          '「じょうろは×」のように、いらないものにバツ印をつけられた',
          'メモに書いた言葉から、1つえらんで質問や感想を言えた'
        ]
      }
    },
{
      id: 'lv1_choir_members',
      level: 1,
      levelLabel: 'レベル1（入門）',
      genre: '1人のお知らせ',
      title: '合唱クラブのメンバーぼしゅうのお知らせ',
      durationLabel: '約40秒（約190字）',
      memoSkillTitle: '文で書かずに、単語だけメモする',
      memoSkillDesc: '全部書こうとせず、「いつ・どこ・なに・もちもの」をひらがなや短い言葉だけで拾います。',
      situation: 'クラスの<ruby>音楽係<rt>おんがくがかり</rt></ruby>のりんさんが、<ruby>合唱<rt>がっしょう</rt></ruby>クラブのメンバーぼしゅうについてお知らせします。手元の紙とペンを用意して聞きましょう。',
      memoGuide: {
        layoutName: '5W1H・4マス型（いつ・どこ・なに・もちもの）',
        layoutType: 'columns',
        defaultOpenInListen: true,
        instruction: '紙に十字の線をひいて、4つのマスに「いつ・どこ・なに・もちもの」とだけ書いておきましょう。',
        boxes: [
          { label: 'いつ', hint: '曜日・時間', full: false },
          { label: 'どこ', hint: '何かい・部屋', full: false },
          { label: 'なにをする？', hint: 'うたう曲', full: false },
          { label: 'もちもの', hint: 'いるもの ／ ×いらないもの', full: false }
        ],
        signalWords: ['集まるのは', '場所は', 'もちものは', '要りません']
      },
      speakers: [
        { id: 'rin', name: 'りんさん', role: '音楽係', color: '#b45309', avatar: 'り', pitch: 1.18, rate: 0.96 }
      ],
      script: [
        {
          speakerId: 'rin',
          html: 'みなさん、こんにちは。<ruby>音楽係<rt>おんがくがかり</rt></ruby>のりんです。<ruby>合唱<rt>がっしょう</rt></ruby>クラブのメンバーぼしゅうについて、お知らせします。',
          speak: 'みなさん、こんにちは。おんがくがかりの、りんです。がっしょうくらぶの、めんばーぼしゅうについて、おしらせします。'
        },
        {
          speakerId: 'rin',
          html: '<span class="hl hl-signal"><span class="hl-tag">合図</span><ruby>集<rt>あつ</rt></ruby>まるのは</span>、<span class="hl hl-evidence"><span class="hl-tag">問1根拠</span>こんしゅうの<ruby>木曜<rt>もくよう</rt></ruby>日、<ruby>放課後<rt>ほうかご</rt></ruby>です。</span><span class="hl hl-signal"><span class="hl-tag">合図</span><ruby>場所<rt>ばしょ</rt></ruby>は</span>、<span class="hl hl-evidence"><span class="hl-tag">問1根拠</span>3かいの<ruby>音楽室<rt>おんがくしつ</rt></ruby>です。</span>',
          speak: 'あつまるのは、こんしゅうの、もくようび、ほうかごです。ばしょは、さんかいの、おんがくしつです。'
        },
        {
          speakerId: 'rin',
          html: 'その日は、<span class="hl hl-evidence"><span class="hl-tag">問3根拠</span>「<ruby>青空<rt>あおぞら</rt></ruby>のうた」をみんなで<ruby>歌<rt>うた</rt></ruby>います。</span><span class="hl hl-hook"><span class="hl-tag">質問フック①</span><ruby>歌<rt>うた</rt></ruby>がすきな<ruby>人<rt>ひと</rt></ruby>は、だれでも<ruby>参加<rt>さんか</rt></ruby>できます。</span>',
          speak: 'そのひは、あおぞらのうたを、みんなでうたいます。うたがすきなひとは、だれでもさんかできます。'
        },
        {
          speakerId: 'rin',
          html: '<span class="hl hl-signal"><span class="hl-tag">合図</span>もちものは</span>、<span class="hl hl-evidence"><span class="hl-tag">問2根拠</span>えんぴつと、<ruby>水筒<rt>すいとう</rt></ruby>です。</span><span class="hl hl-signal"><span class="hl-tag">合図</span><ruby>楽譜<rt>がくふ</rt></ruby>は<ruby>要<rt>い</rt></ruby>りません。</span><ruby>音楽室<rt>おんがくしつ</rt></ruby>で<ruby>用意<rt>ようい</rt></ruby>しています。',
          speak: 'もちものは、えんぴつと、すいとうです。がくふは、いりません。おんがくしつで、よういしています。'
        },
        {
          speakerId: 'rin',
          html: '<span class="hl hl-hook"><span class="hl-tag">質問フック②</span><ruby>秋<rt>あき</rt></ruby>には、<ruby>地域<rt>ちいき</rt></ruby>のおまつりで<ruby>発表<rt>はっぴょう</rt></ruby>する<ruby>予定<rt>よてい</rt></ruby>です。</span>ぜひ、<ruby>来<rt>き</rt></ruby>てください。',
          speak: 'あきには、ちいきのおまつりで、はっぴょうするよていです。ぜひ、きてください。'
        }
      ],
      questions: [
        {
          id: 'q1',
          prompt: '合唱クラブのメンバーは、いつ、どこに集まりますか。',
          memoLink: '「いつ」のマスに「こんしゅう木・放課後」、「どこ」のマスに「3かい・音楽室」と書けていれば正解できます。',
          choices: [
            {
              key: 'ア',
              text: 'こんしゅうの木曜日、放課後に、3かいの音楽室',
              isCorrect: true,
              errorLabel: '正解',
              advice: '「いつ」と「どこ」を両方とも正しくメモできました！'
            },
            {
              key: 'イ',
              text: 'らいしゅうの木曜日、放課後に、3かいの音楽室',
              isCorrect: false,
              errorLabel: '「いつ」の聞き落とし',
              advice: '「らいしゅう」ではなく「こんしゅう」でした。話の最初に出てくる「いつ」を一番はじめにメモしましょう。'
            },
            {
              key: 'ウ',
              text: 'こんしゅうの木曜日、昼休みに、3かいの音楽室',
              isCorrect: false,
              errorLabel: '時間の聞き落とし',
              advice: '「昼休み」ではなく「放課後」でした。時間の言葉を短くそのままメモしましょう。'
            },
            {
              key: 'エ',
              text: 'こんしゅうの木曜日、放課後に、1かいのたいいくかん',
              isCorrect: false,
              errorLabel: '思い込み（常識バイアス）',
              advice: '「発表＝たいいくかん」とイメージで選んでしまいました。聞いた言葉だけをメモして、それを見て答えましょう。'
            }
          ]
        },
        {
          id: 'q2',
          prompt: '集まるときのもちものとして、正しいものはどれですか。',
          memoLink: '「もちもの」のマスに「えんぴつ・水筒」「×楽譜」と書けると迷いません。',
          choices: [
            {
              key: 'ア',
              text: 'えんぴつと、楽譜',
              isCorrect: false,
              errorLabel: '否定の聞き落とし',
              advice: '「楽譜は要りません」と話しています。いらないものには「×楽譜」のようにバツ印をつけましょう。'
            },
            {
              key: 'イ',
              text: 'えんぴつと、水筒',
              isCorrect: true,
              errorLabel: '正解',
              advice: 'いるものと、「要りません」のひっかけをしっかり見分けられました！'
            },
            {
              key: 'ウ',
              text: '水筒と、楽譜',
              isCorrect: false,
              errorLabel: '否定の聞き落とし',
              advice: '楽譜は音楽室で用意してくれるものです。聞こえた単語だけでなく「×」もいっしょに書きましょう。'
            },
            {
              key: 'エ',
              text: '楽譜と、秋のおまつりの衣装',
              isCorrect: false,
              errorLabel: '話の別の部分との混同',
              advice: '秋のおまつりは先の予定で、衣装の話は出ていません。「もちものは」の合図のあとをメモしましょう。'
            }
          ]
        },
        {
          id: 'q3',
          prompt: '集まった日に、みんなで歌う曲はどれですか。',
          memoLink: '「なに」のマスに「青空のうた」と短く書けていればすぐ答えられます。',
          choices: [
            {
              key: 'ア',
              text: '地域のおまつりの曲',
              isCorrect: false,
              errorLabel: '順序の聞き落とし',
              advice: '地域のおまつりは秋の予定です。「その日」と「秋には」のような時間の言葉に印をつけましょう。'
            },
            {
              key: 'イ',
              text: '校歌',
              isCorrect: false,
              errorLabel: '思い込み（似た言葉とのすり替え）',
              advice: '「合唱＝校歌」とイメージで選んでしまいました。曲の名前までメモしましょう。'
            },
            {
              key: 'ウ',
              text: '「青空のうた」',
              isCorrect: true,
              errorLabel: '正解',
              advice: '歌う曲を正確に聞き取れて、バッチリ正解です！'
            },
            {
              key: 'エ',
              text: 'ピアノの曲だけを聞く',
              isCorrect: false,
              errorLabel: '話に出ていない言葉',
              advice: '「ピアノだけ聞く」は話に出てきませんでした。迷ったら自分のメモを見返して、書いてある言葉を選びましょう。'
            }
          ]
        }
      ],
      modelMemo: [
        { label: 'いつ', html: '<strong>こんしゅう木・放課後</strong>' },
        { label: 'どこ', html: '<strong>3かい 音楽室</strong>' },
        { label: 'なに', html: '<strong>「青空のうた」を歌う</strong>（だれでもOK） ／ 秋 <strong>おまつりで発表？</strong>' },
        { label: 'もちもの', html: '<strong>えんぴつ・水筒</strong> ／ <strong>×楽譜</strong>（音楽室にある）' }
      ],
      reflection: {
        guide: 'メモに書いた言葉から「気になった1つ」に〇をつけて、1文で質問または感想を伝えてみよう。',
        questionTemplates: [
          '秋のおまつりの発表は、〇〇ですか？',
          '「青空のうた」は、〇〇な曲ですか？',
          '練習は、毎週〇〇ありますか？'
        ],
        impressionTemplates: [
          '〇〇がたのしみです。',
          '〇〇をわすれずにもっていきます。',
          '〇〇のところで、歌ってみたいとおもいました。'
        ],
        goodQuestions: [
          '秋の地域のおまつりでは、何曲くらい発表しますか？（話に出たけれど中身がひみつのところを聞くよい質問）',
          '練習は、毎週木曜日の放課後にありますか？（話に出ていないきまりを聞くよい質問）'
        ],
        goodImpressions: [
          '「青空のうた」をみんなで歌えるのがたのしみです。秋のおまつりでも発表できるように練習したいとおもいました。（具体的なことば＋自分の気持ち）'
        ],
        almostExample: {
          text: '「どこに集まりますか？」／「たのしみです。」',
          tip: '「どこに集まりますか？」は、もう話に出てきたことです。「話に出なかったこと」を聞くか、「なにがたのしみか」を1つ入れるととても良くなります。'
        },
        selfChecks: [
          '文で書かずに、みじかい言葉やひらがなでメモできた',
          '「楽譜は×」のように、いらないものにバツ印をつけられた',
          'メモに書いた言葉から、1つえらんで質問や感想を言えた'
        ]
      }
    }
]);
