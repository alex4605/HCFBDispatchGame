// 警消衛聯合演練與警方的 CIT 熟練度
// - RTF 與 CIT 要到警察局訓練中心（楠林）的室內靶場辦：派員參演要經費，局長親自指揮通過訓練關卡則免費；同一種 5 天計一次
// - 辦 CIT（演練或「CIT 聯合概論」課堂）會提升衛生局默契與警方的 CIT 熟練度
// - 熟練度高：案件裡主動降階的員警變多；幾乎沒辦過：員警不知道怎麼講比較幫忙，容易不小心升階
'use strict';

/** 沒辦過任何訓練時的熟練度，與久沒辦會掉到的下限 */
const CIT_START = 25;
const CIT_FLOOR = 10;
const CIT_IDLE = 10; // 幾天沒練開始生疏
/** 有人從「CIT 聯合概論」結訓的那天各加多少（越熟加越少） */
const CIT_CLASS = { pol: 1, doh: 2, cit: 3 };

/** lv 對應的指揮官訓練關卡；gain 各單位默契、cit 警方 CIT 熟練度 @type {Record<string, { n: string, lv: number, cost: number, gain: Record<string, number>, cit: number, d: string }>} */
const RANGE_DRILL = {
  rtf: {
    n: 'RTF 聯合演練',
    lv: 6,
    cost: 60,
    gain: { pol: 10 },
    cit: 0,
    d: '員警掩護、救護進暖區。演的是誰先走、誰看後面。',
  },
  cit: {
    n: 'CIT 聯合演練',
    lv: 7,
    cost: 60,
    gain: { pol: 6, doh: 10 },
    cit: 18,
    d: '警察、消防、衛生局一起練怎麼把情緒慢慢降下來，以及誰開口、誰退後。',
  },
};

/** 補上警方的 CIT 欄位（舊存檔也走這裡） @param {any} g S.sync.pol */
function citEnsure(g) {
  if (typeof g.cit !== 'number') g.cit = CIT_START;
  if (!g.dr) g.dr = {};
}
/** 警方的 CIT 熟練度 0～100 */
const citVal = () => syncEnsure().pol.cit;
/** @param {number} n */
function citAdd(n) {
  const g = syncEnsure().pol;
  g.cit = Math.min(100, Math.round((g.cit + n) * 100) / 100);
  g.citDay = S.day;
}
/** 太久沒辦就慢慢忘記 */
function citDaily() {
  const g = syncEnsure().pol;
  if (S.day - (g.citDay || 0) > CIT_IDLE && g.cit > CIT_FLOOR)
    g.cit = Math.round((g.cit - (g.cit - CIT_FLOOR) * 0.05) * 100) / 100;
}
/** @param {number} v */
const citTier = (v) => (v >= 75 ? '會主動降階' : v >= 50 ? '多半懂得降階' : v >= 30 ? '上過一點' : '幾乎沒練過');

/** 警消衛會同的案件（衛生局或其自殺防治人員會到場） @param {Incident} inc */
const citDohCase = (inc) => {
  const P = TAC_CIT_PROFILES[inc.k];
  return !!P && (P.collab === 'nurse' || P.collab === 'suicide');
};

/** 一組員警出現各種行為的機率：esc、de 是這個案類原本升階與降階的機率 @param {number} esc @param {number} de */
function citOdds(esc, de) {
  const v = citVal() / 100;
  return { esc: esc * (1.8 - 1.65 * v), de: Math.min(0.75, de * (0.35 + 2.2 * v)) };
}
/** 抽到哪一種行為 @param {number} r 0～1 @param {number} esc @param {number} de @returns {'watch' | 'escalate' | 'deesc'} */
function citPolBehavior(r, esc, de) {
  const o = citOdds(esc, de);
  return r < 1 - o.esc - o.de ? 'watch' : r < 1 - o.de ? 'escalate' : 'deesc';
}

/** 衛生局默契對現場的影響倍率：默契 50 → ×1、100 → ×1.5 */
const citDohMult = () => 0.5 + syncVal('doh') / 100;
/** 衛生局會同時身體評估的速度（默契 50） */
const CIT_NURSE = 1.22;
const citNurseMult = () => 1 + (CIT_NURSE - 1) * citDohMult();
/** 衛生局派得出人的機率 @param {number} p 案類原本的機率 */
const citDohP = (p) => Math.min(0.97, p * (0.75 + syncVal('doh') / 200));

/** 只在大地圖處理時：衛生局默契與員警熟練度讓處置快慢差一點（正負約一成） @param {Incident} inc */
const citWork = (inc) =>
  inc.pol === POL_ST.here && citDohCase(inc)
    ? 1 + (syncVal('doh') - SYNC_START) * 0.001 + (citVal() - CIT_START) * 0.001
    : 1;

/** 幾天後才能再計一次 @param {string} k */
const rangeWait = (k) => {
  const d = syncEnsure().pol.dr[k];
  return d === undefined ? 0 : Math.max(0, d + SYNC_DRILL.cd - S.day);
};
/** @param {string} k */
function rangeQuote(k) {
  const D = RANGE_DRILL[k],
    wait = rangeWait(k);
  const why = wait ? wait + ' 天後才能再辦' : S.money < D.cost ? '經費不足' : '';
  return { ok: !why, why, cost: D.cost, wait };
}
/** 辦完一場的效果，回傳說明 @param {string} k */
function rangeGain(k) {
  const D = RANGE_DRILL[k],
    Y = syncEnsure(),
    o = [];
  for (const g in D.gain) {
    Y[g].v = Math.min(100, Y[g].v + D.gain[g]);
    Y[g].last = S.day;
    o.push(SYNC_AG[g].n + '默契 +' + D.gain[g]);
  }
  if (D.gain.doh) emsDohCoop('drill');
  if (D.cit) {
    citAdd(D.cit);
    o.push('警方 CIT 熟練度 +' + D.cit);
  }
  Y.pol.dr[k] = S.day;
  return o.join('、');
}
/** 派員參演 @param {string} k */
function rangeDrill(k) {
  if (!Object.hasOwn(RANGE_DRILL, k)) return false;
  const Q = rangeQuote(k);
  if (!Q.ok) return false;
  S.money -= Q.cost;
  acctLog('drill', -Q.cost);
  msg = '在楠林室內靶場完成' + RANGE_DRILL[k].n + '：' + rangeGain(k) + '（-' + fmtMoney(Q.cost) + '）';
  return true;
}
/** 局長親自指揮通過訓練關卡，回傳要接在過關訊息後面的話 @param {number} lv */
function rangeTrained(lv) {
  const k = Object.keys(RANGE_DRILL).find((q) => RANGE_DRILL[q].lv === lv);
  return !k ? '' : rangeWait(k) ? '（這幾天才辦過，默契不重複計算）' : rangeGain(k) + '。';
}

/** 今天有人從「CIT 聯合概論」結訓 */
function citClassDone() {
  const Y = syncEnsure();
  for (const k of ['pol', 'doh']) {
    Y[k].v = Math.min(100, Math.round((Y[k].v + CIT_CLASS[k] * (1 - Y[k].v / 120)) * 100) / 100);
    Y[k].last = S.day;
  }
  emsDohCoop('cls');
  citAdd(CIT_CLASS.cit * (1 - Y.pol.cit / 120));
}
