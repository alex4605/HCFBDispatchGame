// 外部協作默契：警方、國道警察、高公局、電力公司、自來水公司、毒化災應變隊、各急診
// 外部單位不會因為「關係不好」就消極不配合；默契低只代表雙方流程不熟、窗口不認識，通報確認與交接要多花時間
// 默契靠實際合作（聯合出勤、到院交接）與聯合演練累積，太久沒合作會慢慢生疏（回落到 SYNC_FLOOR）
'use strict';

const SYNC_START = 50;
const SYNC_FLOOR = 35; // 久未合作只會生疏到這裡
const SYNC_DAY_CAP = 6; // 每天靠實際合作最多累積多少
const SYNC_DRILL = { gain: 10, cd: 5 };

/** n 名稱、who 對方窗口、op 每次合作累積量、cost 聯合演練費用、slow／fast 低默契與高默契時的描述 */
const SYNC_AG = {
  pol: {
    n: '警方',
    who: '轄區分局勤指中心',
    op: 1.2,
    cost: 60,
    slow: '轉報後還要來回確認地址與任務，到場較慢',
    fast: '派出所熟悉本局通報格式，接到就出動',
  },
  tpc: {
    n: '電力公司',
    who: '配電調度中心',
    op: 1.5,
    cost: 50,
    slow: '要再三確認斷電範圍，斷電確認較慢',
    fast: '調度員一聽就知道要斷哪條饋線',
  },
  epa: {
    n: '毒化災應變隊',
    who: '環境部南區毒化災應變隊',
    op: 3,
    cost: 90,
    slow: '集結前要重新確認化學品資訊與進入路線',
    fast: '一接到通報就依本局提供的 SDS 預先整備',
  },
  wat: {
    n: '自來水公司',
    who: '自來水公司配水調度中心',
    op: 1.5,
    cost: 50,
    slow: '要先確認管網分區與閥栓位置，加壓與開閥較慢',
    fast: '調度員一接到就調整加壓站，管網很快升壓',
  },
  hwp: {
    n: '國道警察',
    who: '國道公路警察局勤務指揮中心',
    op: 1.5,
    cost: 60,
    slow: '要再確認里程與車道，國道警察到場與上游管制較慢',
    fast: '一接到就派最近的巡邏車到車尾管制',
  },
  fwb: {
    n: '高公局',
    who: '高速公路局交控中心',
    op: 1.5,
    cost: 60,
    slow: '要再確認封閉車道，資訊可變標誌與防撞緩衝車較慢',
    fast: '交控中心馬上亮標誌、派防撞緩衝車',
  },
  er: {
    n: '各急診',
    who: '責任醫院急診檢傷站',
    op: 0.25,
    cost: 70,
    slow: '交接格式不一致，檢傷要重問一輪',
    fast: '照 ISBAR 交接，檢傷護理師直接接手',
  },
};

function syncEnsure() {
  if (!S.sync || typeof S.sync !== 'object') S.sync = {};
  for (const k in SYNC_AG) {
    const g = S.sync[k];
    if (!g || typeof g.v !== 'number') S.sync[k] = { v: SYNC_START, day: S.day | 0, got: 0, drill: -99 };
  }
  return S.sync;
}

function syncVal(k) {
  const g = S.sync && S.sync[k];
  return g && typeof g.v === 'number' ? g.v : SYNC_START;
}

/** 協調時間倍率：默契 50 → ×1.0；0 → ×1.25；100 → ×0.75 */
function syncMult(k) {
  return 1.25 - syncVal(k) / 200;
}

/** 到院交接倍率較溫和：默契 50 → ×1.0；0 → ×1.15；100 → ×0.85 */
function syncErMult() {
  return 1.15 - syncVal('er') * 0.003;
}

/** 一次實際合作：越熟越難再進步，每天有上限 */
function syncOp(k) {
  const A = SYNC_AG[k];
  if (!A) return;
  const g = syncEnsure()[k];
  if (g.day !== S.day) {
    g.day = S.day;
    g.got = 0;
  }
  const add = Math.min(SYNC_DAY_CAP - g.got, A.op * (1 - g.v / 120));
  if (add <= 0) return;
  g.got += add;
  g.v = Math.min(100, Math.round((g.v + add) * 100) / 100);
  g.last = S.day;
}

/** 換日：超過 3 天沒合作就慢慢生疏 */
function syncDaily() {
  const Y = syncEnsure();
  for (const k in Y) {
    const g = Y[k];
    const idle = S.day - (g.last == null ? 0 : g.last);
    if (idle > 3 && g.v > SYNC_FLOOR) g.v = Math.round((g.v - (g.v - SYNC_FLOOR) * 0.06) * 100) / 100;
  }
}

/** 聯合演練：花錢換默契，各單位 5 天一次 */
function syncDrillQuote(k) {
  const A = SYNC_AG[k];
  const g = syncEnsure()[k];
  const wait = Math.max(0, g.drill + SYNC_DRILL.cd - S.day);
  const why = wait ? wait + ' 天後才能再辦' : S.money < A.cost ? '經費不足' : '';
  return { ok: !why, why, cost: A.cost, wait };
}

function syncDrill(k) {
  const Q = syncDrillQuote(k);
  if (!Q.ok) return false;
  const g = S.sync[k];
  S.money -= Q.cost;
  if (typeof acctLog === 'function') acctLog('drill', -Q.cost);
  g.drill = S.day;
  g.last = S.day;
  g.v = Math.min(100, g.v + SYNC_DRILL.gain);
  msg = '與' + SYNC_AG[k].who + '完成聯合演練，協作默契 +' + SYNC_DRILL.gain + '（-' + fmtMoney(Q.cost) + '）';
  return true;
}

/** 默契等級文字 */
function syncTier(v) {
  return v >= 75 ? '默契十足' : v >= 55 ? '配合順暢' : v >= 40 ? '還在磨合' : '彼此生疏';
}

/** 派遣員通報時附帶的一句（低默契才講） */
function syncNote(k) {
  const v = syncVal(k);
  return v < 40 ? '（' + SYNC_AG[k].n + '窗口' + SYNC_AG[k].slow + '）' : '';
}

/** 災害管理科：外部協作默契面板 */
function syncHTML() {
  const Y = syncEnsure();
  let h =
    '<div class="shopg">外部協作默契</div><div class="sub" style="margin-bottom:4px">外部單位都會配合，差別在流程熟不熟。默契靠聯合出勤、到院交接與聯合演練累積，超過 3 天沒合作會慢慢生疏（最低 ' +
    SYNC_FLOOR +
    '）。</div><div class="sec-box"><div class="kv">';
  for (const k in SYNC_AG) {
    const A = SYNC_AG[k];
    const v = Y[k].v;
    const m = k === 'er' ? syncErMult() : syncMult(k);
    const pct = Math.round((m - 1) * 100);
    const Q = syncDrillQuote(k);
    h +=
      '<div><b>' +
      A.n +
      ' <span class="sub">' +
      A.who +
      '</span></b><span><span class="mono" style="color:' +
      (v >= 55 ? 'var(--grn)' : v >= 40 ? 'var(--fg)' : 'var(--amb)') +
      '">' +
      Math.round(v) +
      ' ' +
      syncTier(v) +
      '</span> · ' +
      (k === 'er'
        ? '交接'
        : k === 'tpc'
          ? '斷電確認'
          : k === 'epa'
            ? '集結'
            : k === 'wat'
              ? '加壓'
              : k === 'fwb'
                ? '防撞車到場'
                : '到場') +
      (pct > 0 ? '慢 ' + pct + '%' : pct < 0 ? '快 ' + -pct + '%' : '正常') +
      ' <button data-syncdrill="' +
      k +
      '" class="trfold"' +
      (Q.ok ? '' : ' disabled title="' + Q.why + '"') +
      '>聯合演練 ' +
      fmtMoney(Q.cost) +
      '</button></span></div>';
  }
  return (
    h +
    '</div><div class="sub" style="margin-top:4px">默契低：' +
    SYNC_AG.pol.slow +
    '；默契高：' +
    SYNC_AG.tpc.fast +
    '。</div></div>'
  );
}
