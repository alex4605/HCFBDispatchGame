// 跟出勤有關的分隊對話：車子出去後留守的人（一備、只剩一台、全隊出光、快回來了），以及出門那一刻的一來一往
// 純畫面：只讀狀態；重大傷病案件不開玩笑
'use strict';

/** 留守的人會聊的；一句是自言自語，兩句以上是兩個人輪流 @type {Record<string, string[][]>} */
const STANDBY_LINES = {
  // 消防車出去了，隊上還有消防車
  fire: [
    ['我現在是一備…拜託不要響。'],
    ['我現在是一備…拜託不要響。', '你講出來就會響了。'],
    ['換我們一備了。', '褲子鞋子先套好，放車邊。'],
    ['一備可以去洗澡嗎？', '洗快一點。', '上次你也這樣講，頭髮還有泡泡。'],
    ['現在誰一備？', '你啊。', '…我的麵才剛泡。'],
    ['一備先去上廁所。', '快去，這是最危險的時刻。'],
    ['無線電開大聲一點。', '想聽他們，還是怕漏接？', '都有。'],
    ['他們那邊會不會請求增援？', '會的話就是我們。', '…我去穿鞋。'],
  ],
  // 救護車出去了，隊上還有救護車
  ems: [
    ['救護一備換我…拜託不要響。'],
    ['現在救護一備是我們。', '耗材補了沒？', '補了，床單也換了。'],
    ['下一趟救護就是我們了。', '先去喝水、上廁所。'],
    ['我賭十分鐘內會響。', '不要賭這種的。'],
    ['救護一備最不敢躺平。', '躺下去就響，每次。'],
  ],
  // 只剩一台能出
  one: [
    ['只剩我們這台了。', '再響就真的唱空城了。'],
    ['剩一台車，心跳有點快。', '深呼吸，先把飯吃完。'],
    ['剛剛不是還滿滿一排車？', '現在剩我們陪電話。'],
  ],
  // 救災救護車全部出去了
  none: [
    ['好啊，都派光光。'],
    ['車庫好空。'],
    ['再響，就只能請隔壁分隊了…'],
    ['整隊出去，電話聲聽起來特別大。'],
    ['安靜成這樣，好不習慣…'],
    ['好啊，都派光光。', '剩我們兩個看家。'],
    ['車庫好空。', '講話都有回音了。', '喂——'],
    ['現在再來一件怎麼辦？', '請隔壁分隊支援。', '他們一定會唸我們。'],
    ['車庫這麼空，要不要順便掃一掃？', '你現在是在找事做。'],
  ],
  // 正在回隊
  back: [
    ['他們在路上了。', '說好的飲料有買嗎？'],
    ['車快回來了，鐵捲門先開。', '水管也拉出來，等一下要沖車。'],
    ['他們要回來了。', '飯我去熱一下。'],
  ],
  // 出去很久
  long: [
    ['他們去好久了。', '大件的吧，留點熱的給他們。'],
    ['出去這麼久，有吃東西嗎？', '等一下送點水跟麵包過去？'],
  ],
  // 重大案件：不開玩笑
  grave: [
    ['希望他們那邊順利。'],
    ['無線電開著，我想聽他們的狀況。', '好，我也在聽。'],
    ['我們先把裝備備好。', '嗯，隨時可以接上去。'],
    ['大家平安回來就好。', '會的。'],
  ],
};

/** 出門那一刻：go 由出勤的人先開口、stay 由留守的人先開口 @type {Record<string, string[][]>} */
const TURN_PAIR = {
  go: [
    ['等等回來再幫你買飲料！', '半糖少冰，謝謝！'],
    ['回來再請你喝飲料！', '你上次也這樣講。'],
    ['換你們一備囉！', '收到，拜託不要響。'],
    ['家裡交給你們了！', '放心，我們顧著。'],
    ['我衣服還在洗，幫我晾！', '好啦，快去！'],
    ['遙控器給你保管！', '終於可以轉台了。'],
    ['棋先不要動，我記得位置！', '我也記得，少一隻車。'],
  ],
  goMeal: [
    ['我的飯幫我蓋起來！', '蓋好了，快去！'],
    ['雞腿不准碰！', '那你快點回來！'],
  ],
  stay: [
    ['路上小心！', '好，等等見！'],
    ['東西都帶了嗎？', '都帶了！'],
    ['鐵捲門我來關！', '謝啦！'],
    ['回來順便帶鹹酥雞！', '我們是去出勤欸！'],
    ['又是你們喔？', '對，又是我們。'],
  ],
  grave: [
    ['這件不輕，小心。', '知道，先救人。'],
    ['需要支援就喊！', '好，無線電聽著！'],
    ['路上小心！', '好，家裡麻煩你們！'],
  ],
};

/** 這件案子不適合開玩笑 @param {any} inc */
const talkIncGrave = (inc) =>
  !!inc && (KIND_SET.grave.has(inc.k) || !!(inc.pm && (inc.pm.ohca || inc.pm.trap || inc.pm.dead)));

/** 隊上車輛現況：在隊與出勤的消防車、救護車（公務與維修的不算出勤） @param {number} si */
function stnStandby(si) {
  const o = { homeF: 0, homeE: 0, outF: 0, outE: 0, back: 0, long: false, grave: false };
  for (const u of S.units) {
    if (u.si !== si || u.gone || u.ma || u.hq || u.code === '警' || u.duty != null) continue;
    const w = stnUnitWhere(u),
      e = isEmsUnit(u);
    if (w === 'home') o[e ? 'homeE' : 'homeF']++;
    if (w !== 'out') continue;
    o[e ? 'outE' : 'outF']++;
    if (u.st === 'back') o.back++;
    const inc = stnIncOf(u);
    if (talkIncGrave(inc)) o.grave = true;
    if (inc && S.t - inc.t0 > DAY_LEN / 8) o.long = true;
  }
  return o;
}

/** 有車出勤時，留守的人會聊的 @param {number} si @returns {string[][]} */
function stnStandbyLines(si) {
  const n = stnStandby(si),
    out = n.outF + n.outE,
    home = n.homeF + n.homeE,
    L = STANDBY_LINES;
  if (!out) return [];
  if (n.grave) return L.grave;
  const o = home ? [] : [...L.none];
  if (home === 1) o.push(...L.one);
  if (n.outF && n.homeF) o.push(...L.fire);
  if (n.outE && n.homeE) o.push(...L.ems);
  if (n.back) o.push(...L.back);
  if (n.long) o.push(...L.long);
  return o;
}

/** 出門那一刻的一來一往；first 為先開口的一方 @param {any} inc @param {boolean} meal @returns {Array<{ first: string, l: string[] }>} */
function turnPairs(inc, meal) {
  const mk = (/** @type {string} */ first, /** @type {string} */ k) => TURN_PAIR[k].map((l) => ({ first, l }));
  if (talkIncGrave(inc)) return mk('stay', 'grave');
  return [...mk('go', 'go'), ...(meal ? mk('go', 'goMeal') : []), ...mk('stay', 'stay')];
}
