// 體質的台詞：主秘、指揮科長、分隊閒聊、結局（信在 src/ui/mailbox-traits.ts，新聞與貼文在 src/opinion/lore-traits.ts）
// 有人受傷或死亡的那兩天，帶 trait 條件的句子都不會出現（src/ui/lines.ts）
'use strict';

const TRAIT_KEY = 'hcfb.trait';
/** 體質開放了沒：做滿一個任期（續聘或卸任都算），跨局記在瀏覽器；網址加 ?trait=1 可以直接試 */
function traitOpen() {
  if (RNG_QS.has('trait')) return true;
  try {
    return localStorage.getItem(TRAIT_KEY) === '1';
  } catch {
    return false;
  }
}
/** 這一局做滿任期就記下來；剛開放時回傳 true */
function traitCheck() {
  const T = S.term;
  if (!T || !(T.n > 1 || T.out) || traitOpen()) return false;
  try {
    localStorage.setItem(TRAIT_KEY, '1');
  } catch {}
  return traitOpen();
}

/** 秘書室：這一局的體質 */
function traitHTML() {
  const T = TRAITS[S.trait || ''];
  if (!T) return '';
  return (
    '<div class="shopg">局長的體質：' +
    T.n +
    '</div><div class="sub" style="margin-bottom:6px">' +
    T.q +
    (T.good ? '<br>＋ ' + T.good + '<br>－ ' + T.bad : '') +
    '</div>'
  );
}

const FIRE3 = /** @type {const} */ ({ trait: 'fire3' });
const PINE = /** @type {const} */ ({ trait: 'pine' });

/** 主秘：剛發生的事，當天優先說 @type {TextLine[]} */
const TRAIT_SEC_NEWS = [
  ...OMEN_SEC_NEWS,
  ...SELF_SEC_NEWS,
  ...lineGroup(FIRE3, [
    {
      on: (x) => x.tr.out === 1 && lineSince(x, x.tr.last, 1),
      t: '第一把火滅了。勤指中心有人在白板角落畫了一槓，我問他在記什麼，他說沒有，然後用手遮住。',
    },
    {
      on: (x) => x.tr.out === 2 && lineSince(x, x.tr.last, 1),
      t: '第二把火也滅了。今天早上開會，每個科長講到「三」都會停一下，後來大家都改說「二加一」。',
    },
    {
      on: (x) => x.tr.out === 3 && !x.tr.bad && lineSince(x, x.tr.last, 1),
      t: '三把火都燒完了。我早上去廟裡拜過，水果在您桌上。弟兄們私底下說，這個局長鎮得住。',
    },
    {
      on: (x) => x.tr.out === 3 && lineSince(x, x.tr.last, 1),
      t: '三把火都燒完了。哪裡做得好、哪裡不夠，大家心裡有數，報告我放在您桌上。廟我還是去拜了，水果在旁邊。',
    },
  ]),
  {
    ...PINE,
    on: (x) => x.tr.self && x.day === x.tr.pineDay + 1,
    t: (x) => '您昨天是不是路過' + x.tr.pine + '？沒有？那就奇怪了，那邊的電話一直響。',
  },
];

/** 主秘：開局提一次傳說（臨危受命第二天要說老車的事，改由信箱提起） @type {TextLine[]} */
const TRAIT_SEC_FIRST = [
  ...OMEN_SEC_FIRST,
  ...SELF_SEC_FIRST,
  ...lineGroup({ mode: ['new', 'cont'], day: 2 }, [
    {
      ...FIRE3,
      t: '消防界有個很老的傳說：新局長上任，一定會燒三把火。我是行政出身的，不信這個。不過今天早上，各分隊都把氣瓶灌滿了。',
    },
    {
      ...PINE,
      t: '您到任前，我跟您之前的單位打聽過。對方只說：「人很好，就是很旺。」我問什麼很旺，他把電話掛了。',
    },
  ]),
];

/** 主秘：沒有別的話要說的日子 @type {TextLine[]} */
const TRAIT_SEC_IDLE = [
  ...OMEN_SEC_IDLE,
  ...SELF_SEC_IDLE,
  ...lineGroup(FIRE3, [
    {
      day: [5, 11],
      on: (x) => x.tr.out === 2,
      t: '有人問我第三把火什麼時候來，我說局裡不講這個。他點點頭，然後把值班表又看了一次。',
    },
    {
      day: [16, 18],
      on: (x) => x.tr.out === 3,
      t: '新來的役男問學長，三把火是不是真的。學長說是巧合，然後帶他去看三份結案報告，日期都在您上任的頭幾天。',
    },
  ]),
  ...lineGroup(PINE, [
    { day: [16, 18], t: '裝備課問要不要在局長室門口擺一顆鳳梨擋一擋。我說不用，局長本人已經在裡面了。' },
    {
      day: [28, 31],
      t: '有分隊在門口貼了「感謝局長關心，電話視訊即可」。我請他們拿下來，他們換了一張，字比較小。',
    },
    {
      on: (x) => !x.tr.self && x.day === x.tr.pineDay + 1 && x.day % 4 < 2,
      t: (x) => '您昨天去過' + x.tr.pine + '之後，那邊的電話好像比較多。我只是把兩件事放在一起說，沒有別的意思。',
    },
    {
      on: (x) => !x.tr.self && x.day === x.tr.pineDay + 1 && x.day % 4 === 2,
      t: (x) => x.tr.pine + '的分隊長打來謝謝您的便當，然後問您下次什麼時候去。我聽得出來，他想先排休。',
    },
  ]),
];

/** 指揮科長 @type {TextLine[]} */
const TRAIT_CC_LINES = [
  ...OMEN_CC_LINES,
  ...SELF_CC_LINES,
  {
    ...FIRE3,
    day: [1, 12],
    on: (x) => x.tr.out === 2,
    t: '指揮科長：「電話響的時候，我會先看一下日曆。沒什麼，只是看一下。」',
  },
  {
    ...FIRE3,
    on: (x) => x.tr.out === 3 && !x.tr.bad && lineSince(x, x.tr.last, 2),
    t: '指揮科長：「三把都接到了。白板我擦掉了。」',
  },
  {
    ...PINE,
    on: (x) => x.tr.self && lineSince(x, x.tr.pineDay, 1),
    t: '指揮科長：「不知道為什麼，今天有一區特別忙。您昨天有出門嗎？」',
  },
  {
    ...PINE,
    on: (x) => lineSince(x, x.tr.pineDay, 1),
    t: (x) => '指揮科長：「' + x.tr.pine + '那邊，我先多看一眼。」',
  },
];

/** 結局多一段 @type {TextLine[]} */
const TRAIT_EPILOGUE = [
  ...OMEN_EPILOGUE,
  ...SELF_EPILOGUE,
  {
    ...FIRE3,
    on: (x) => x.tr.out === 3 && !x.tr.bad,
    t: '「傳說新局長要燒三把火，您三把都接住了。以後有人上任，大家會拿您來比。」',
  },
  {
    ...FIRE3,
    on: (x) => x.tr.out === 3,
    t: '「三把火您都碰上了。下一任來的時候，我會提醒他，第一天就先把氣瓶灌滿。」',
  },
  { ...PINE, t: '「您要走的消息傳出去以後，今天一整天都很安靜。值班台說，有點不習慣。」' },
];

/** 分隊閒聊的條件與對話 @type {Array<{ c: TextCond, l: string[][] }>} */
const TRAIT_TALK = [
  ...OMEN_TALK,
  ...SELF_TALK,
  {
    c: { ...FIRE3, on: (x) => x.tr.out === 0 },
    l: [
      ['你有沒有聽過三把火？', '不要講，會來。'],
      ['新局長上任，氣瓶先灌滿。', '那是迷信。', '那你灌不灌？', '…灌。'],
    ],
  },
  { c: { ...FIRE3, on: (x) => x.tr.out === 1 }, l: [['一把了。', '不要數！']] },
  {
    c: { ...FIRE3, on: (x) => x.tr.out === 2 },
    l: [
      ['還有一把。', '再講，今天碗你洗。'],
      ['我昨天夢到火。', '什麼顏色？', '不要問，我不敢睡。'],
    ],
  },
  {
    c: { ...FIRE3, on: (x) => x.tr.out === 3 && lineSince(x, x.tr.last, 8) },
    l: [['真的剛好三把耶。', '巧合啦。', '那你為什麼在拜？']],
  },
  {
    c: { ...FIRE3, on: (x) => x.tr.out === 3 && !x.tr.bad && lineSince(x, x.tr.last, 8) },
    l: [['這個局長可以。', '怎麼說？', '三把火燒完，他還在。']],
  },
  {
    c: PINE,
    l: [
      ['局長今天會來嗎？', '會的話，先吃飯。'],
      ['誰買鳳梨酥？', '民眾送的。', '拿去隔壁隊。'],
      ['不要說閒。', '我沒說。', '你心裡說了。'],
    ],
  },
];

/** 分隊閒聊；鳳梨正旺的分隊與其他分隊說法不同 @param {number} si @returns {string[][]} */
function traitTalk(si) {
  if (!S.trait) return [];
  const x = lineCtx(),
    o = TRAIT_TALK.filter((g) => lineOk(g.c, x)).flatMap((g) => g.l),
    on = lineOk(PINE, x) ? pineOn() : [];
  if (on.some((p) => p.si === si))
    o.push(
      ...(on.some((p) => p.si === si && p.self)
        ? [['今天怎麼這麼多件？', '局長沒來啊。', '他是不是想到我們了？']]
        : [
            ['局長剛走。', '衣服先不要脫。'],
            ['便當好吃。', '嗯，吃快一點。'],
          ]),
    );
  else if (on.length) o.push(['聽說' + stnName(on[0].si) + '今天很忙。', '是不是局長去過？', '喔，難怪。']);
  return o;
}
