// 局長體質（docs/PLAN-traits.md）：每一局的局長帶一種體質，改變會遇到什麼，或大家怎麼看你（trait-self.js）。舊存檔沒有體質，none 刻意不說明效果；兩者在這裡都什麼也不做
// 不增加案件總數：三把火換掉本來要來的那件一般進線；人形鳳梨只改變地點；墨菲定律換成罕見案件；火、水屬性只改變種類的比例
// S.trait 體質代號；S.tr 進度（traitStart 建立）
'use strict';

/** n 名稱、q 傳說、good 好處、bad 代價；開局選擇與秘書室都用這份說明 @type {Record<string, { n: string, q: string, good?: string, bad?: string }>} */
const TRAITS = {
  fire3: {
    n: '新官上任三把火',
    q: '消防界古老的傳說：新局長上任，一定會燒三把火。沒有人敢說是迷信。',
    good: '三把火都處理好，隊員士氣與民意上升',
    bad: '上任 10 天內會遇到三場重大火災',
  },
  pine: {
    n: '行走的人形鳳梨',
    q: '你出了名的旺，當初在外勤分隊因為太旺而快速高昇，你甚至曾經去研究過族譜有沒有禾本目的。',
    good: '巡視照樣提高士氣，還能把案件引到人力足的分隊',
    bad: '巡視過的分隊，接下來一天附近案件變多；太久沒巡視，會自己旺起來',
  },
  murphy: {
    n: '行走的墨菲定律',
    q: '會出事的，就一定會出事，而且是你沒看過的那種。',
    good: '見多識廣：處理過的罕見案件，下次遇到同一類時現場作業較快',
    bad: '罕見案件明顯變多，什麼都可能遇到',
  },
  flame: {
    n: '傳說中的火屬性',
    q: '你走過的地方，住警器都會先自我檢查一次。',
    good: '市民特別聽你的防火宣導：費用減半；危險物品檢查的改善也更明顯',
    bad: '火警變多，氣瓶、隊員體力與派遣員人手都要顧好',
  },
  aqua: {
    n: '傳說中的水屬性',
    q: '氣象局沒報，可是大家看到你帶傘，就把抽水機搬出來了。',
    good: '水域案件處理好，隊員士氣上升；常下雨，雜草火較少',
    bad: '水域與積水案件變多，災害也常是颱風和豪雨',
  },
  hero: {
    n: '曾經的英雄',
    q: '全市都看過那張照片：你抱著孩子從濃煙裡走出來。',
    good: '隊員信任與民意開局就高；做得好，媒體也會放大報導',
    bad: '做不好，媒體一樣放大：民意起伏是別人的兩倍',
  },
  heir: {
    n: '鳳凰之子女',
    q: '很多年前，消防還歸警察局管。那時候的消防隊長，是你家的老隊長。',
    good: '老隊長的人脈：警方配合較快，議會與義消關係較好',
    bad: '隊員覺得你是靠關係，士氣偏低，要靠自己讓他們改觀',
  },
  medic: {
    n: '救護出身',
    q: '你在救護車上待的時間，比在辦公室還久。急診的人看到你，會先問今天幾床。',
    good: '各隊 EMT-P 較多，已有五項預立醫囑，急診交接較快',
    bad: '火搶與救助證照的持證人數較少，打火弟兄先觀望',
  },
  vol: {
    n: '警力有限，民力無窮',
    q: '你還沒當局長的時候，就叫得出每個義消分隊長的名字，也知道誰家賣什麼。',
    good: '義消關係與專業開局就高，多數能入室，大案子來得快',
    bad: '警消信心不足，士氣偏低；火場只靠義消，會更沒信心',
  },
  // 留白：不列好處與代價，讓玩家自己感受
  none: { n: '科學理性的普通智人', q: '你只相信科學驗證過的數據。其他的，都是鄉野傳奇……吧。' },
};

/** 三把火的案類，由小到大；臨危受命全是老車，第一把小一點 */
const FIRE3_KS = [
  ['wastefire', 'warehouse', 'fact'],
  ['farmfire', 'warehouse', 'gasstn'],
  ['market', 'dorm'],
];
const FIRE3_KS_OLD = [['tinfire', 'hifire'], ['wastefire', 'warehouse', 'fact'], ['market']];
/** 每把火可能的兩個日子（擇一） */
const FIRE3_DAYS = [3, 6, 9];
/** 起火時間：08:00～20:00 */
const FIRE3_HR = [8, 20];
/** 火場離最近的一般分隊不超過幾格 */
const FIRE3_NEAR = 20;
const FIRE3_MOR = 3;
const FIRE3_PUB = 2;

/** 鳳梨：影響範圍（格）、案件落在範圍內的機率、持續多久（天）、幾天沒巡視會自己挑分隊 */
const PINE_R = 14;
const PINE_P = 0.5;
const PINE_DAYS = 1;
const PINE_IDLE = 3;

/** 墨菲定律：罕見案件的類別；處理過同一類，下次現場作業較快。孤狼攻擊、恐怖攻擊、空難不在內，太頻繁會失去份量 */
const MURPHY_KS = {
  traffic: ['train', 'transit', 'buscrash', 'pileup', 'tunnel'],
  collapse: ['collapse', 'crane', 'scaffold', 'sinkhole', 'slide'],
  gas: ['confined', 'sewer', 'schoollab', 'poolgas', 'nh3leak'],
  blast: ['gasblast', 'dustexp', 'bessfire', 'nightmkt', 'solarfire'],
  water: ['swift', 'diveacc', 'mob', 'ship'],
  people: ['crowd', 'mci', 'balcony', 'drainfall', 'schoolfood'],
};
/** 兩件之間隔幾天（下限、上限）；同一種至少隔幾件才重複 */
const MURPHY_GAP = [2, 3.6];
const MURPHY_NOREP = 10;
/** 最嚴重的一級較少出現，而且上任一段時間後才有；臨危受命全是老車，再晚一點 */
const MURPHY_W3 = 0.35;
const MURPHY_LV3 = { new: 8, cont: 6, rescue: 34 };
/** 處理過同一類之後的處置時間倍率 */
const MURPHY_DUR = 0.8;

/** 火屬性：火警權重倍率、宣導費用倍率、檢查合格時合規率多提高多少 */
const FLAME_W = 1.9;
const FLAME_COST = 0.5;
const FLAME_COMP = 0.1;
/** 火屬性：火場出勤的車輛磨耗倍率；火警約兩倍，磨耗減半後保養費與別人相同 */
const FLAME_WEAR = 0.5;

/** 水屬性：一般進線改落在水邊的機率、水邊的水域案件倍率、雜草火倍率、地震停電改成風雨的機率、結案士氣 */
const AQUA_P = 0.09;
const AQUA_W = 2;
const AQUA_GRASS = 0.4;
const AQUA_SDAY = 0.5;
const AQUA_MOR = 0.4;

/** 開局套用體質 @param {string} [id] 省略就沒有體質 */
function traitStart(id) {
  delete S.trait;
  delete S.tr;
  if (!id || !TRAITS[id]) return;
  S.trait = id;
  S.tr = {
    ids: [],
    ok: 0,
    bad: 0,
    last: 0,
    sad: 0,
    pine: [],
    vis: S.day,
    n: 0,
    nm: '',
    fam: [],
    ks: [],
    at: 0,
    up: 0,
    upDay: 0,
    solo: 0,
    tp: 0,
  };
  if (id === 'murphy') S.tr.at = (S.mode === 'new' ? 3 : 1.5) * DAY_LEN;
}

/** 同一座城市結果固定，不消耗模擬亂數 */
const traitRoll = (/** @type {number} */ i) => termRoll(((S.seed || 0) | 0) + 811, i);

/** 第 i 把火最早的起火時間（遊戲秒） */
function fire3At(i) {
  // 新任的第一把火固定在第 4 天，先讓玩家走完新手引導
  const d = FIRE3_DAYS[i] + (traitRoll(i) < 0.5 && !(i === 0 && S.mode === 'new') ? 0 : 1),
    h = FIRE3_HR[0] + traitRoll(10 + i) * (FIRE3_HR[1] - FIRE3_HR[0]);
  return (d - 1) * DAY_LEN + ((h - 6) / 24) * DAY_LEN;
}

/** 案類會出現在哪些區域 */
const traitZones = (k) => Object.keys(POOL).filter((z) => POOL[z][3] && POOL[z][3].includes(k));

/** 大型車開得到、離分隊不遠的地點：抽幾個，回傳第一個到得了的 @param {string} k @param {boolean} city 只在市區 @returns {number[] | null} */
function traitPlace(k, city) {
  const zs = traitZones(k),
    bk = spawnBlocked(),
    stns = SPOT.flatMap((s, si) => (si < S.nst && stnReg(s) ? [stnGate(si)] : [])),
    L = SPAWNC.filter(
      ([x, y]) =>
        !bk[K(x, y)] &&
        (!city || inCity(x, y)) &&
        zs.includes(zoneOf(x, y)) &&
        stns.some((s) => Math.abs(s[0] - x) + Math.abs(s[1] - y) <= FIRE3_NEAR),
    );
  for (let n = 0; L.length && n < 12; n++) {
    const c = pick(L),
      a = nbRoad(c[0], c[1]);
    if (!a) continue;
    const D = getF({ ax: a[0], ay: a[1] }, 1).D;
    if (stns.some((s) => D[K(s[0], s[1])] !== INF)) return c;
  }
  return null;
}

/** 罕見案件的類別；不是墨菲定律會挑的案類就是 '' @param {string} k */
const murphyFam = (k) => Object.keys(MURPHY_KS).find((f) => MURPHY_KS[f].includes(k)) || '';

/** 墨菲定律：時間到了就把這一件換成罕見案件 */
function murphySpawn() {
  const T = S.tr;
  if (!T || S.t < T.at) return false;
  // 特殊日、訓練、商場大火那一天，或已經有一件罕見案件：先等等
  if (TRAIN.inc || (S.sday && S.sday.cur) || S.inc.some((x) => murphyFam(x.k))) return false;
  if (S.mall && !S.mall.res && S.day >= S.mall.at) return false;
  const top = S.day >= (MURPHY_LV3[S.mode || ''] || MURPHY_LV3.new),
    L = Object.values(MURPHY_KS)
      .flat()
      .filter((k) => !T.ks.includes(k) && (KIND[k].lv < 3 || top)),
    ws = L.map((k) => (KIND[k].lv < 3 ? 1 : MURPHY_W3));
  for (let n = 0; n < 4; n++) {
    let r = rng() * ws.reduce((a, b) => a + b, 0),
      i = 0;
    while (i < L.length - 1 && (r -= ws[i]) > 0) i++;
    const k = L[i],
      c = lmkFor(k) ? null : traitPlace(k, false),
      inc = c ? spawn({ k, where: (x, y) => x === c[0] && y === c[1] }) : lmkSpawn(k, true);
    if (!inc) continue;
    T.ks = T.ks.concat(k).slice(-MURPHY_NOREP);
    T.at = S.t + (MURPHY_GAP[0] + rng() * (MURPHY_GAP[1] - MURPHY_GAP[0])) * DAY_LEN;
    return true;
  }
  return false;
}

/** 一般進線到了：輪到三把火或罕見案件就換掉；回傳 true 表示這一件已經處理 */
function traitSpawn() {
  if (S.trait === 'murphy') return murphySpawn();
  const T = S.tr;
  if (S.trait !== 'fire3' || !T || T.ids.length >= 3 || S.t < fire3At(T.ids.length)) return false;
  // 前一把還在燒、特殊日或訓練進行中：等下一件進線再說
  if (TRAIN.inc || (S.sday && S.sday.cur) || S.inc.some((x) => T.ids.includes(x.id))) return false;
  const i = T.ids.length,
    ks = (S.mode === 'rescue' ? FIRE3_KS_OLD : FIRE3_KS)[i],
    k = ks[Math.floor(traitRoll(20 + i) * ks.length)],
    c = traitPlace(k, true),
    inc = c && spawn({ k, where: (x, y) => x === c[0] && y === c[1] });
  if (!inc) return false;
  T.ids.push(inc.id);
  return true;
}

/** 正在旺的分隊 */
const pineOn = () => (S.trait === 'pine' && S.tr ? S.tr.pine.filter((p) => S.t - p.t < PINE_DAYS * DAY_LEN) : []);

/** 帶便當巡視分隊（stnAct 呼叫） @param {number} si */
function traitVisit(si) {
  if (S.trait !== 'pine' || !S.tr) return;
  S.tr.vis = S.day;
  S.tr.pine = pineOn().concat({ si, t: S.t, day: S.day });
}

/** 案類權重倍率（kindW 呼叫）；沒有體質就是 1 @param {string} k */
function traitKindX(k) {
  if (S.trait === 'flame') return KIND[k].cls === '火警' ? FLAME_W : 1;
  if (S.trait === 'aqua') return k === 'grassfire' ? AQUA_GRASS : KIND[k].z === 'water' ? AQUA_W : 1;
  return 1;
}

/** 出勤磨耗倍率（dispatch.js 呼叫） */
const traitWearX = (inc) => (S.trait === 'flame' && KIND[inc.k].cls === '火警' ? FLAME_WEAR : 1);

/** 特殊日的種類：水屬性常是颱風豪雨，不會有山林大火；次數不變 @param {string} k */
function traitSday(k) {
  if (S.trait !== 'aqua' || k === 'typhoon' || k === 'rain') return k;
  if (k !== 'wildfire' && traitRoll(300 + S.day) >= AQUA_SDAY) return k;
  return traitRoll(500 + S.day) < 0.4 ? 'typhoon' : 'rain';
}

/** 案件建立時（makeInc 呼叫）：墨菲定律處理過同一類，現場作業較快 */
function traitOnSpawn(inc) {
  const f = S.trait === 'murphy' && S.tr && !inc.train ? murphyFam(inc.k) : '';
  if (!f || !S.tr || !S.tr.fam.includes(f)) return;
  inc.dur *= MURPHY_DUR;
  inc.log.push({
    w: '台',
    s: '（翻開案例集）這一類我們上次處理過，步驟都寫在裡面，照著走。',
    t: (inc.log.length ? inc.log[inc.log.length - 1].t : 0) + 3,
  });
}

/** 一般進線的災點：鳳梨旺的時候一部分改落在那個分隊附近，水屬性一部分改落在水邊；沒有就回傳 null @param {number[][]} cand */
function traitSpot(cand) {
  if (S.trait === 'aqua') {
    if (rng() >= AQUA_P) return null;
    const near = (x, y, si) => Math.abs(stnGate(si)[0] - x) + Math.abs(stnGate(si)[1] - y) <= FIRE3_NEAR;
    const c = cand.filter(
      ([x, y]) => zoneOf(x, y) === 'water' && SPOT.some((s, si) => si < S.nst && stnReg(s) && near(x, y, si)),
    );
    return c.length ? pick(c) : null;
  }
  const L = pineOn();
  if (!L.length || rng() >= PINE_P) return null;
  const p = stnGate(pick(L).si),
    c = cand.filter((q) => Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) <= PINE_R);
  return c.length ? pick(c) : null;
}

/** 換日：太久沒巡視，鳳梨自己挑一個分隊 */
function traitDaily() {
  const T = S.tr;
  selfDaily();
  if (S.trait !== 'pine' || !T || S.day - T.vis < PINE_IDLE) return;
  const L = SPOT.map((_, i) => i).filter((i) => i < S.nst && stnReg(SPOT[i]));
  T.vis = S.day;
  T.pine = [{ si: L[Math.floor(traitRoll(100 + S.day) * L.length)], t: S.t, day: S.day, self: 1 }];
}

/** 大火的等級與「上任 10 天內」（普通智人的成就） */
const NONE_LV = 2;
const NONE_DAYS = 10;
/** 結案或逾時（statsRecord 呼叫）：記下三把火的結果；大案沒救成的那兩天，不出現體質的玩笑 */
function traitClose(inc, ok) {
  const T = S.tr;
  if (!T) return;
  const Bs = inc.tacS && inc.tacS.length ? inc.tacS : inc.tac ? [inc.tac] : [],
    lost = Bs.some((B) => B.lost > 0);
  if (lost || (!ok && (KIND[inc.k].lv || 0) >= 1)) T.sad = S.day;
  if (ok && !lost) selfClose(inc, Bs);
  // 人形鳳梨：巡視後一天內，附近的案件處理好幾件、有沒有逾時（成就用；自己跑來的不算巡視）
  if (S.trait === 'pine')
    for (const p of T.pine) {
      const x = stnGate(p.si);
      if (p.self || inc.t0 < p.t || inc.t0 >= p.t + PINE_DAYS * DAY_LEN) continue;
      if (Math.abs(inc.x - x[0]) + Math.abs(inc.y - x[1]) > PINE_R) continue;
      if (ok) p.ok = (p.ok || 0) + 1;
      else p.bad = 1;
    }
  if (
    S.trait === 'none' &&
    ok &&
    !lost &&
    S.day <= NONE_DAYS &&
    KIND[inc.k].cls === '火警' &&
    KIND[inc.k].lv >= NONE_LV
  )
    T.n++;
  // 墨菲、火、水屬性：處理好的件數、最近一件
  const own =
    S.trait === 'murphy'
      ? !!murphyFam(inc.k)
      : S.trait === 'flame'
        ? KIND[inc.k].cls === '火警'
        : S.trait === 'aqua' && KIND[inc.k].z === 'water';
  if (own && ok && !lost) {
    T.n++;
    T.nm = KIND[inc.k].n;
    T.last = S.day;
    if (S.trait === 'aqua') hrMoraleEv(AQUA_MOR, '水域案件處理好');
    const f = murphyFam(inc.k);
    if (S.trait === 'murphy' && !T.fam.includes(f)) T.fam.push(f);
  }
  if (!T.ids.includes(inc.id)) return;
  if (ok && !lost) T.ok++;
  else T.bad++;
  T.last = S.day;
  if (T.ok < 3) return;
  hrMoraleEv(FIRE3_MOR, '三把火都處理好了');
  pubAdd(FIRE3_PUB, '三把火都處理好了');
  councilNote('新局長上任，三場大火全數控制', '隊員說：這個局長鎮得住', 'good');
}
