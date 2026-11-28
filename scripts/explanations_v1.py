# Cuppa English 解説強化 v1 (90表現) のドラフト。
# 実行すると確認用の一覧 (markdown) と UPDATE 用 SQL を出力する。
# 列: phrase, scene_ja, us_equivalent(新規で入れる場合のみ。None=変更しない), us_example_en, us_example_ja, us_note_ja, era, mode, formality
import json
import sys

SAME = 'アメリカでも同じように使う。'

D = [
  ("fancy seeing you here", "知り合いに思いがけない場所で会ったときの会話。友だちにも同僚にも使える。", "funny running into you here", "Funny running into you here!", "こんなところで会うなんて！", "fancy を「〜とは驚き」の意味で使うのはイギリス的。アメリカでは funny running into you here や what a surprise がふつう。", "standard", "spoken", 2),
  ("precious little", "会話でも書き言葉でも使う。新聞や演説など、少し改まった文章によく出る。", None, None, None, SAME, "standard", "both", 4),
  ("would you care for something", "レストランや来客のもてなしなど、改まった場面で物を勧めるとき。", None, None, None, "アメリカでも使うが、丁寧すぎる響きになる。ふだんは Would you like ~? がふつう。", "dated", "spoken", 4),
  ("you flatter me", "ほめられて照れながら返すとき。会話でも手紙でも使える。", None, None, None, SAME, "standard", "both", 3),
  ("one's heart is in the right place", "やり方に問題がある人を「根はいい人」とかばうとき。仕事でも私生活でも使う。", None, None, None, SAME, "standard", "both", 3),
  ("come in useful", "捨てようとした物や、地味な知識・技術を「取っておくと役に立つ」と言うとき。", "come in handy", "Keep that old cable in case it comes in handy someday.", "いつか役に立つかもしれないから、その古いケーブルは取っておいて。", "come in useful はイギリス寄りの言い方。アメリカでは come in handy がふつう（イギリスでも使う）。", "standard", "both", 3),
  ("get a move on", "友だちや家族との会話。職場でも同僚どうしなら使える。目上の人には使わない。", None, "Hurry up, or we'll miss the train.", "急がないと電車に乗り遅れるよ。", "get a move on はアメリカでも通じるが、イギリスっぽく聞こえる。アメリカでは hurry up がふつう。", "standard", "spoken", 2),
  ("look after someone", "人やペット、物の世話を頼むとき。会話でも書き言葉でも使う。", None, "Could you take care of my cat while I'm away?", "留守の間、猫の世話をしてくれる？", "look after はアメリカでも通じるが、take care of のほうがふつう。", "standard", "both", 3),
  ("don't you dare", "相手に「絶対にやめて」と強く言うとき。親しい相手なら冗談めかしても使う。", None, None, None, SAME, "standard", "spoken", 2),
  ("how's that", "提案や手直しをしたあと、相手が納得するか確かめるとき。", None, None, None, "アメリカでも使う。How does that sound? と言うことも多い。", "standard", "spoken", 2),
  ("get one's money's worth", "食べ放題やチケットなど、払った分を楽しみ尽くす話をするとき。", None, None, None, SAME, "standard", "both", 3),
  ("all right then", "しぶしぶ受け入れるときや、話をまとめるときの返事。親しい相手との会話。", None, None, None, "アメリカでも使う。Okay then もよく使う。", "standard", "spoken", 2),
  ("good lord", "驚いたり慌てたりしたときのひとこと。乱暴な言葉を避けたいときに。", None, None, None, "アメリカでも使う。Oh my God より穏やかで、少し古風に聞こえる。", "dated", "spoken", 2),
  ("don't be silly", "相手の遠慮やおわびに「気にしないで」と返すとき。親しい相手との会話。", None, None, None, SAME, "standard", "spoken", 2),
  ("now what", "次々に問題が起きていら立ったとき。ひとり言でも使う。", None, None, None, SAME, "standard", "spoken", 2),
  ("on holiday", "会話でもメールの自動返信でも使う。", None, "She's on vacation until next Monday.", "彼女は来週の月曜まで休暇中です。", "アメリカで holiday は「祝日」の意味が中心なので、on holiday だと伝わりにくいことがある。", "standard", "both", 3),
  ("funny business", "物を貸すときや相手を信用しきれないときに「変なまねはするな」と釘を刺す。", None, None, None, SAME, "standard", "spoken", 2),
  ("I'm warning you", "相手に「やったらただじゃおかない」と念を押すとき。怒っている場面。", None, None, None, SAME, "standard", "spoken", 2),
  ("out of the way", "急いでいるときに、道をふさぐ人をどかすぶっきらぼうな言い方。", None, None, None, "アメリカでも使う。Move! だけで言うことも多い。", "standard", "spoken", 1),
  ("stamp something out", "犯罪やいじめなど、社会からなくしたいものの話。ニュースや公式な文章にもよく出る。", None, None, None, SAME, "standard", "both", 3),
  ("I'm not having something", "親が子どもを叱るときなど、許さないとはっきり言う場面。", None, "I won't put up with that kind of language in this house.", "この家でそんな言葉づかいは許しません。", "I'm not having it はイギリスの口語らしい言い方。アメリカでは I won't put up with ~ や I won't stand for ~ が近い。", "standard", "spoken", 2),
  ("on earth", "驚きやいら立ちを強めたいとき。乱暴な言葉を使わずに済む。", None, None, None, SAME, "standard", "spoken", 2),
  ("that does it", "我慢の限界を超えて、思い切った行動に出ると宣言するとき。", None, None, None, SAME, "standard", "spoken", 2),
  ("shake someone off", "追ってくる人を振り切る話。風邪や悪い習慣を振り払う意味でも使う。", None, None, None, SAME, "standard", "both", 3),
  ("go mad", "退屈やいら立ちで「おかしくなりそう」と大げさに言うとき。", None, "I'll go crazy if I have to wait another hour.", "あと1時間待たされたら、おかしくなりそう。", "アメリカで mad は「怒っている」の意味が中心なので、go mad は「怒り出す」に聞こえることがある。", "standard", "spoken", 2),
  ("could do with something", "「〜が欲しい」を控えめに言うとき。疲れたときの一杯の紅茶など。", None, "I could use a cup of tea.", "紅茶が1杯あるとありがたいな。", "アメリカでは could use ~ がふつう。could do with も通じるがイギリスっぽく聞こえる。", "standard", "spoken", 2),
  ("budge up", "ベンチやソファで、座っている人に詰めてもらうとき。親しい相手に。", None, "Can you scoot over a bit so I can sit down?", "座りたいから、少し詰めてくれる？", "budge up はイギリスの口語。アメリカでは scoot over や move over がふつう。", "standard", "spoken", 1),
  ("wouldn't say no to something", "勧められたものを控えめに受けるとき。おかわりなど。", None, None, None, SAME, "standard", "spoken", 2),
  ("breaking and entering", "ニュースや警察・裁判の話。日常会話ではあまり使わない。", None, None, None, SAME, "standard", "written", 4),
  ("do you mean to tell me", "信じられない、あきれたという気持ちで問いただすとき。", None, None, None, SAME, "standard", "spoken", 3),
  ("and stuff", "友だちとの会話で、話をぼかしたいとき。", None, None, None, SAME, "standard", "spoken", 1),
  ("keep something from someone", "秘密や悪い知らせを人に知らせずにおく話。", None, None, None, SAME, "standard", "both", 3),
  ("go boil your head", "しつこい相手を追い払うとき。今では冗談めかして言うことが多い。", None, "If he asks for money again, tell him to get lost.", "また金を貸してと言ってきたら、あっち行けと言ってやって。", "go boil your head はイギリスの口語で、少し古風でおどけた響きがある。アメリカでは get lost や take a hike がふつう。", "dated", "spoken", 1),
  ("put a stop to something", "続いている困ったことを止めさせる話。職場や学校のルールなど。", None, None, None, SAME, "standard", "both", 3),
  ("where was I", "電話や来客で話が途切れたあと、続きに戻るとき。", None, None, None, SAME, "standard", "spoken", 3),
  ("that reminds me", "相手の話で用事を思い出したとき。", None, None, None, SAME, "standard", "spoken", 3),
  ("if I can help it", "できれば避けたいことを言うとき。否定の文と組み合わせる。", None, None, None, SAME, "standard", "spoken", 2),
  ("come to a sticky end", "無茶をする人の末路を予言するように言うとき。冗談めかすことも多い。", None, "If he keeps driving like that, he'll come to a bad end.", "あんな運転を続けていたら、ろくな目にあわないよ。", "sticky end はイギリスの言い方。アメリカでは come to a bad end や end up in trouble が近い。", "dated", "spoken", 2),
  ("get mixed up with someone", "悪い仲間や厄介ごとに関わってしまった話。", None, None, None, SAME, "standard", "spoken", 2),
  ("be better off without someone", "失恋した友だちを励ますときの定番。", None, None, None, SAME, "standard", "both", 3),
  ("listen here", "叱ったり、強く言い聞かせたりする前に。目上の人には使わない。", None, None, None, "アメリカでも使う。Now listen や Look here も近い。", "dated", "spoken", 2),
  ("a load of old tosh", "相手の話や記事を「でたらめだ」と切り捨てるとき。親しい相手との会話。", None, "That article is a load of nonsense.", "あの記事はでたらめばかりだ。", "tosh はイギリスの口語で、アメリカではほとんど使わない。nonsense や garbage がふつう。", "dated", "spoken", 1),
  ("there's no denying something", "認めたくないことも含めて「確かにそうだ」と認めるとき。", None, None, None, SAME, "standard", "both", 3),
  ("carry on", "話や作業を続けてもらうとき。割り込んだあとに「どうぞ続けて」と促すときにも。", None, "Please go on with your story.", "どうぞ話を続けてください。", "carry on はアメリカでも通じるが、イギリスでとくによく使う。アメリカでは go on や keep going が多い。", "standard", "both", 3),
  ("count on something", "予定外のことが起きたとき、hadn't counted on ~（〜は計算外だった）の形でよく使う。", None, None, None, SAME, "standard", "both", 3),
  ("strictly speaking", "細かいけれど正確なことを言うとき。会話でも文章でも。", None, None, None, SAME, "standard", "both", 4),
  ("and that", "友だちとの会話で、話をぼかしたいとき。", None, "We need bread and milk and stuff.", "パンと牛乳とか買わなきゃ。", "and that はイギリスの口語。アメリカでは and stuff や and everything がふつう。", "standard", "spoken", 1),
  ("lose one's temper", "怒ってしまったことを謝ったり、反省したりするとき。", None, None, None, SAME, "standard", "both", 3),
  ("it's getting late", "話を切り上げたいときや、そろそろ帰りたいとき。", None, None, None, SAME, "standard", "spoken", 3),
  ("be keen to do something", "やる気や意欲を伝えるとき。仕事の話でも使える。", None, "She's eager to start her new job.", "彼女は新しい仕事を始めたくてたまらない。", "keen はアメリカではあまり使わない。eager to や really want to がふつう。", "standard", "both", 3),
  ("as a matter of fact", "相手の知らない事実を付け加えるときや、思い込みをやんわり訂正するとき。", None, None, None, SAME, "standard", "both", 3),
  ("best be off", "その場を去るときのあいさつ代わり。親しい相手との会話。", None, "It's getting dark, so I'd better get going.", "暗くなってきたから、そろそろ行かなきゃ。", "アメリカでは I'd better get going や I should head out がふつう。", "standard", "spoken", 2),
  ("seem a shame to do something", "もったいない、残念だという気持ちを伝えるとき。", None, None, None, SAME, "standard", "spoken", 3),
  ("be best left alone", "人や物事を「そっとしておくのが一番」と助言するとき。", None, None, None, SAME, "standard", "both", 3),
  ("get one's hands on something", "手に入りにくいものを手に入れた話。", None, None, None, SAME, "standard", "spoken", 2),
  ("mess something up", "失敗や台無しにした話。I messed up. だけで「やらかした」。", None, None, None, SAME, "standard", "spoken", 2),
  ("speed something up", "作業や手続きを早めてほしいとき。仕事でも使える。", None, None, None, SAME, "standard", "both", 3),
  ("can't tell you how", "感謝や喜びの強さを伝えるとき。お礼のメールにも使える。", None, None, None, SAME, "standard", "both", 3),
  ("bless my soul", "驚いたときのひとこと。今使うと、年配の人のまねのようなおどけた響きになる。", None, None, None, "アメリカでも古風な言い方として通じる。ふだんなら Oh my gosh や Wow。", "old_fashioned", "spoken", 2),
  ("all of a flutter", "デートや発表の前など、緊張でそわそわしている様子を言うとき。", None, "She was all worked up before her first date.", "彼女は初デートの前にそわそわしていた。", "all of a flutter はイギリス的で少し古風。アメリカでは all worked up や all excited がふつう。", "dated", "spoken", 2),
  ("must get on", "立ち話を切り上げるとき。親しい相手にも少し丁寧な相手にも使える。", None, "Great to see you, but I've got to get going.", "会えてうれしかったけど、そろそろ行かないと。", "アメリカでは I've got to get going や I've got to run がふつう。", "standard", "spoken", 2),
  ("never be the same", "ある出来事を境に、元に戻らなくなった話。", None, None, None, SAME, "standard", "both", 3),
  ("take a year off", "仕事や学校を1年休んで、旅行や別のことをする話。", None, None, None, SAME, "standard", "both", 3),
  ("stand back", "危ないものから離れるよう注意するとき。", None, None, None, SAME, "standard", "spoken", 2),
  ("mind you", "今言ったことに注意や補足を付け足すとき。会話のつなぎに。", None, "The weather wasn't great, though.", "天気はいまいちだったけどね。", "mind you はイギリスの口語。アメリカでは文末の though や then again が近い。", "standard", "spoken", 2),
  ("be mad to do something", "無茶なことをしようとする人を止めるとき。", None, "You'd be crazy to drive in this snow.", "この雪の中を運転するなんてどうかしてるよ。", "アメリカで mad は「怒っている」の意味が中心。「どうかしている」なら crazy を使う。", "standard", "spoken", 2),
  ("more than one's job's worth", "規則を理由に頼みを断るとき。店員や係員のせりふによく出る。", None, "I could lose my job if I let you in without a ticket.", "チケットなしで入れたら、クビになりかねません。", "アメリカにはぴったりの決まり文句がなく、I could lose my job ~ のように言う。", "standard", "spoken", 2),
  ("be in order", "書類や手続きが整っているかを確かめる場面。空港や役所など。", None, None, None, SAME, "standard", "both", 4),
  ("slip off", "パーティーや会議をこっそり抜け出す話。", None, None, None, SAME, "standard", "spoken", 2),
  ("might as well", "ほかに手がないので「〜しようか」と決めるとき。", None, None, None, SAME, "standard", "spoken", 2),
  ("keep one's mouth shut", "秘密を守る、余計なことを言わないという話。くだけた言い方。", None, None, None, SAME, "standard", "spoken", 1),
  ("i must say", "感想をはっきり伝える前置き。ほめるときにも批判するときにも。", None, None, None, "アメリカでも使うが、少しかしこまった響き。ふだんは I have to say がよく使われる。", "standard", "spoken", 3),
  ("i say", "人の注意を引くとき。今使うと、昔の上流階級のまねのような響きになる。", None, "Hey, isn't that your brother over there?", "ねえ、あそこにいるのは君のお兄さんじゃない？", "アメリカでは使わない。イギリスでも今は古風に聞こえる。", "old_fashioned", "spoken", 3),
  ("bully someone into doing something", "脅したり圧力をかけたりして、人に無理やり何かをさせた話。", None, None, None, SAME, "standard", "both", 3),
  ("if that's what you mean", "相手の遠回しな質問の意図をくんで答えるとき。少し冷ややかに聞こえることもある。", None, None, None, SAME, "standard", "spoken", 3),
  ("that's someone done", "店員が客に「これで終わりです」と伝えるとき。美容院やレジなど。", None, "You're all set, you can pay at the front.", "これで終わりです、お会計は入口でどうぞ。", "アメリカのお店では You're all set がふつう。", "standard", "spoken", 2),
  ("what's up", "相手の様子がおかしいときに、何があったか聞く。", None, None, None, "アメリカでも使う。アメリカでは「やあ」というあいさつとしてもよく使う。", "standard", "spoken", 1),
  ("i bet", "きっとそうだと思うことを言うとき。I bet! だけなら相づち。", None, None, None, SAME, "standard", "spoken", 2),
  ("tell you what", "思いついた提案を切り出すとき。", None, None, None, SAME, "standard", "spoken", 2),
  ("dead useful", "友だちとの会話で「すごく便利」と言うとき。", None, "This app is super useful for learning new words.", "このアプリ、新しい単語を覚えるのにすごく便利。", "dead で強めるのはイギリスの口語。アメリカでは super や really がふつう。", "standard", "spoken", 1),
  ("go out of fashion", "服装や物、考え方がはやらなくなった話。", None, None, None, "アメリカでも使う。go out of style もよく使う。", "standard", "both", 3),
  ("i'm not saying", "相手を否定しすぎないように前置きしてから、本題を言うとき。", None, None, None, SAME, "standard", "spoken", 2),
  ("don't mention it", "お礼を言われたときの気さくな返事。", None, None, None, SAME, "standard", "spoken", 2),
  ("in the wrong hands", "危険なものや個人情報が悪用される心配を話すとき。", None, None, None, SAME, "standard", "both", 3),
  ("that will do", "「それで十分」と伝えるとき。言い方しだいで「もうやめなさい」にもなる。", None, None, None, SAME, "standard", "spoken", 3),
  ("not to worry", "相手の心配を軽く打ち消すとき。", None, "No worries, I've got a spare umbrella.", "心配いらないよ、予備の傘があるから。", "アメリカでは No worries や Don't worry about it がふつう。", "standard", "spoken", 2),
  ("try out", "新しい方法や製品を試してみた話。", None, None, None, SAME, "standard", "both", 3),
  ("be oneself", "緊張している人を励ますとき。", None, None, None, SAME, "standard", "both", 3),
  ("you all right", "具合が悪そうな人を気づかうとき。イギリスではあいさつ代わりにも使う。", None, "You look a bit pale, are you okay?", "ちょっと顔色が悪いけど、大丈夫？", "体調を気づかうならアメリカでは Are you okay? がふつう。あいさつなら How's it going? が近い。", "standard", "spoken", 1),
  ("single someone out", "大勢の中から一人を選んで、ほめたり責めたりする話。", None, None, None, SAME, "standard", "both", 3),
]

ERA = {'new': '新しい', 'standard': '定番', 'dated': 'やや古風', 'old_fashioned': '古風'}
MODE = {'spoken': '口語', 'written': '文語', 'both': 'どちらも'}
FORM = {1: 'とてもくだけた', 2: 'くだけた', 3: '普通', 4: '硬め', 5: 'とても硬い'}

for row in D:
    for v in row:
        if isinstance(v, str) and '；' in v:
            sys.exit(f'全角セミコロン: {row[0]}')
assert len(D) == 90, len(D)


def q(v):
    if v is None:
        return 'null'
    return "'" + str(v).replace("'", "''") + "'"


if sys.argv[1:] == ['sql']:
    print('begin;')
    for (ph, scene, us_eq, us_en, us_ja, note, era, mode, form) in D:
        sets = [f"scene_ja = {q(scene)}", f"us_example_en = {q(us_en)}", f"us_example_ja = {q(us_ja)}",
                f"us_note_ja = {q(note)}", f"era = {q(era)}", f"mode = {q(mode)}", f"formality = {form}"]
        if us_eq:
            sets.append(f"us_equivalent = coalesce(us_equivalent, {q(us_eq)})")
        print(f"update public.phrase_cards set {', '.join(sets)} where phrase = {q(ph)};")
    print('commit;')
else:
    print('# 解説強化 v1 確認用一覧（90表現）\n')
    print('「アメリカでは」で言い方を新しく入れるのは come in useful と fancy seeing you here の2件だけ。ほかの言い方は既存の値を使う。\n')
    for i, (ph, scene, us_eq, us_en, us_ja, note, era, mode, form) in enumerate(D, 1):
        print(f'## {i}. {ph}')
        print(f'- ラベル: {ERA[era]} / {MODE[mode]} / {FORM[form]}')
        print(f'- 使う場面: {scene}')
        us = f'- アメリカでは: {note}'
        if us_eq:
            us += f'（言い方: {us_eq}）'
        print(us)
        if us_en:
            print(f'  - 例文: {us_en}（{us_ja}）')
        print()
