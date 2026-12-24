// 局長體質（docs/PLAN-traits.md）：每一局的局長帶一種體質，改變會遇到什麼。舊存檔沒有體質，none 刻意不說明效果；兩者在這裡都什麼也不做
// 不增加案件總數：三把火換掉本來要來的那件一般進線；人形鳳梨只改變一般進線的地點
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

/** 開局套用體質 @param {string} [id] 省略就沒有體質 */
function traitStart(id) {
  delete S.trait;
  delete S.tr;
  if (!id || !TRAITS[id]) return;
  S.trait = id;
  S.tr = { ids: [], ok: 0, bad: 0, last: 0, sad: 0, pine: [], vis: S.day };
}

/** 同一座城市結果固定，不消耗模擬亂數 */
const traitRoll = (/** @type {number} */ i) => termRoll((S.seed | 0) + 811, i);

/** 第 i 把火最早的起火時間（遊戲秒） */
function fire3At(i) {
  // 新任的第一把火固定在第 4 天，先讓玩家走完新手引導
  const d = FIRE3_DAYS[i] + (traitRoll(i) < 0.5 && !(i === 0 && S.mode === 'new') ? 0 : 1),
    h = FIRE3_HR[0] + traitRoll(10 + i) * (FIRE3_HR[1] - FIRE3_HR[0]);
  return (d - 1) * DAY_LEN + ((h - 6) / 24) * DAY_LEN;
}

/** 案類會出現在哪些區域 */
const traitZones = (k) => Object.keys(POOL).filter((z) => POOL[z][3] && POOL[z][3].includes(k));

/** 大型車開得到的火場：抽幾個地點，回傳第一個到得了的 @param {string} k @returns {number[] | null} */
function fire3Spot(k) {
  const zs = traitZones(k),
    bk = spawnBlocked(),
    stns = SPOT.filter((s, si) => si < S.nst && stnReg(s)),
    L = SPAWNC.filter(
      ([x, y]) =>
        !bk[K(x, y)] &&
        inCity(x, y) &&
        zs.includes(zoneOf(x, y)) &&
        stns.some((s) => Math.abs(s.x[0] - x) + Math.abs(s.x[1] - y) <= FIRE3_NEAR),
    );
  for (let n = 0; L.length && n < 12; n++) {
    const c = pick(L),
      a = nbRoad(c[0], c[1]);
    if (!a) continue;
    const D = getF({ ax: a[0], ay: a[1] }, 1).D;
    if (stns.some((s) => D[K(s.x[0], s.x[1])] !== INF)) return c;
  }
  return null;
}

/** 一般進線到了：輪到三把火就換成火警；回傳 true 表示這一件已經處理 */
function traitSpawn() {
  const T = S.tr;
  if (S.trait !== 'fire3' || !T || T.ids.length >= 3 || S.t < fire3At(T.ids.length)) return false;
  // 前一把還在燒、特殊日或訓練進行中：等下一件進線再說
  if (TRAIN.inc || (S.sday && S.sday.cur) || S.inc.some((x) => T.ids.includes(x.id))) return false;
  const i = T.ids.length,
    ks = (S.mode === 'rescue' ? FIRE3_KS_OLD : FIRE3_KS)[i],
    k = ks[Math.floor(traitRoll(20 + i) * ks.length)],
    c = fire3Spot(k),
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

/** 一般進線的災點：鳳梨旺的時候，一部分改落在那個分隊附近；沒有就回傳 null @param {number[][]} cand */
function traitSpot(cand) {
  const L = pineOn();
  if (!L.length || rng() >= PINE_P) return null;
  const p = SPOT[pick(L).si].x,
    c = cand.filter((q) => Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) <= PINE_R);
  return c.length ? pick(c) : null;
}

/** 換日：太久沒巡視，鳳梨自己挑一個分隊 */
function traitDaily() {
  const T = S.tr;
  if (S.trait !== 'pine' || !T || S.day - T.vis < PINE_IDLE) return;
  const L = SPOT.map((_, i) => i).filter((i) => i < S.nst && stnReg(SPOT[i]));
  T.vis = S.day;
  T.pine = [{ si: L[Math.floor(traitRoll(100 + S.day) * L.length)], t: S.t, day: S.day, self: 1 }];
}

/** 結案或逾時（statsRecord 呼叫）：記下三把火的結果；大案沒救成的那兩天，不出現體質的玩笑 */
function traitClose(inc, ok) {
  const T = S.tr;
  if (!T) return;
  const Bs = inc.tacS && inc.tacS.length ? inc.tacS : inc.tac ? [inc.tac] : [],
    lost = Bs.some((B) => B.lost > 0);
  if (lost || (!ok && (KIND[inc.k].lv || 0) >= 1)) T.sad = S.day;
  if (!T.ids.includes(inc.id)) return;
  if (ok && !lost) T.ok++;
  else T.bad++;
  T.last = S.day;
  if (T.ok < 3) return;
  hrMoraleEv(FIRE3_MOR, '三把火都處理好了');
  pubAdd(FIRE3_PUB, '三把火都處理好了');
  councilNote('新局長上任，三場大火全數控制', '隊員說：這個局長鎮得住', 'good');
}
