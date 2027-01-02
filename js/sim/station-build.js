// 新分隊：從所有候選分隊挑一個地點、選大中小規模，發包後有工期；車庫有車位上限，大型分隊多一層（四樓）可以設設施
// 已成立的分隊永遠是 SPOT 的前 S.nst 個：完工時把選中的那一隊換到第 S.nst 個再成立（stnSwap），順序記在 S.stnOrd，讀檔時照著換回來
// S.stnX[si]：{ z 規模, fac 四樓設施, w 施工中的設施, e 與 x 擴建（station-expand.js） }；S.stnWip：施工中的新分隊（以隊名記錄）。不使用亂數
'use strict';

/** 規模：車庫車位、造價（萬，含基本配車）、工期（天）、每日廳舍維護比一般分隊多多少（萬） */
const STN_SIZES = {
  S: { n: '小型', cap: 5, cost: 3600, days: 2, up: -1 },
  M: { n: '中型', cap: 10, cost: ECON.newStation, days: 3, up: 0 },
  L: { n: '大型', cap: 16, cost: 7800, days: 5, up: 3 },
};
/** 開局就是大型的分隊；其餘開局分隊為中型 @type {Record<string, 1>} */
const STN_LARGE0 = { 特一: 1, 特二: 1, 機場: 1, 港務一: 1, 港務二: 1, 成德: 1, 苓和: 1 };

/** 民力戰術訓練基地造價（萬）：民力運用科的專案與大型分隊四樓的設施是同一座 */
const CIV_BASE_COST = 1600;
/** 四樓設施：費用（萬）、工期（天）、每日維護（萬） */
const STN_FAC = {
  brig: {
    n: '大隊部',
    ic: '🏢',
    cost: 900,
    days: 2,
    up: 4,
    d: '大隊行動指揮車改駐這裡；同大隊各分隊緊急出勤的整裝時間 -8%',
  },
  hall: { n: '禮堂複合教室', ic: '🎓', cost: 800, days: 2, up: 4, d: '證照班同時受訓 +16 席、每日名額 +4' },
  vol: {
    n: '民力戰術訓練基地',
    ic: '🧯',
    cost: CIV_BASE_COST,
    days: 2,
    up: 3,
    d: '全市義消：老化減半、義消+上限 +6%、集結提速 15%，專長訓練費用 -20%、冷卻少 1 天（全市一處）',
  },
  psy: { n: '心理諮商室', ic: '🛋️', cost: 500, days: 1, up: 3, d: '救護人員心理負荷每天多消退 1（全市最多算 3 處）' },
  edu: { n: '防災教育館', ic: '🏫', cost: 600, days: 2, up: 4, d: '全市防火宣導效果 +20%' },
  emsed: {
    n: '救護訓練教室',
    ic: '🚑',
    cost: 700,
    days: 2,
    up: 3,
    d: '全市 EMT-P 能力值進步快 25%；證照班同時受訓 +8 席、每日名額 +2',
  },
};
const STN_FAC_MAX = 3;

/** 分隊的規模與設施紀錄；開局分隊沒有紀錄 */
const stnRec = (si) => (S.stnX && S.stnX[si]) || null;
/** 規模代號 @param {number} si @returns {'S'|'M'|'L'} */
function stnSize(si) {
  const r = stnRec(si);
  return (r && r.z) || (SPOT[si] && STN_LARGE0[SPOT[si].n] ? 'L' : 'M');
}
/** 車庫車位數 @param {number} si */
const stnSlots = (si) => STN_SIZES[stnSize(si)].cap;
/** 佔車位的車：常備車輛；大隊行動指揮車、支援車與訓練車不算 @param {number} si */
const stnParkN = (si) => S.units.filter((u) => u.si === si && !u.brig && !u.vol && saveKeepUnit(u)).length;
/** 車庫滿了 @param {number} si */
const stnFull = (si) => stnParkN(si) >= stnSlots(si);
/** 車庫滿了的說明；還有車位回傳 '' @param {number} si */
const stnFullWhy = (si) => (stnFull(si) ? stnName(si) + '車庫已滿（' + stnParkN(si) + ' / ' + stnSlots(si) + '）' : '');

/** 這一隊的四樓可以選設施：大型的一般分隊；特搜、機場、港務與成德已有自己的 @param {number} si */
const stnFacOpen = (si) => si >= 0 && si < S.nst && !stnKind(si) && stnSize(si) === 'L';
/** 已啟用的設施代號，沒有回傳 '' @param {number} si */
const stnFac = (si) => {
  const r = stnRec(si);
  return (r && r.fac) || '';
};
/** 有這種設施的分隊 @param {string} k @returns {number[]} */
function stnFacAt(k) {
  if (!S.stnX) return [];
  return Object.keys(S.stnX)
    .map(Number)
    .filter((si) => stnFac(si) === k);
}
/** 可累加的設施：全市最多算 3 處 @param {string} k */
const stnFacN = (k) => Math.min(STN_FAC_MAX, stnFacAt(k).length);
/** 同大隊有大隊部：整裝時間倍率 @param {Unit} u */
function stnBrigTurn(u) {
  const M = S.brigMap,
    b = M && M[u.si];
  return M && b && !u.ma && stnFacAt('brig').some((si) => M[si] === b) ? 0.92 : 1;
}
/** 加開的教室，最多算 3 間：禮堂複合教室一間，救護訓練教室平常要練救護，算半間 */
const stnClassN = () => Math.min(STN_FAC_MAX, stnFacAt('hall').length + stnFacAt('emsed').length / 2);
/** 民力戰術訓練基地全市一處：已經有或正在蓋時的說明，可以蓋回傳 '' */
function stnVolWhy() {
  if (civBaseOn()) return '全市已經有' + STN_FAC.vol.n;
  const w = stnWips().some((o) => o.fac === 'vol') || Object.values(S.stnX || {}).some((r) => r.w && r.w.k === 'vol');
  return w ? STN_FAC.vol.n + '正在施工' : '';
}
/** 這項設施現在不能選的原因，可以選回傳 '' @param {string} k */
const stnFacWhy = (k) => (k === 'vol' ? stnVolWhy() : '');
/** 四樓還空著的大型分隊，沒有回傳 -1 */
function stnFacFree() {
  for (let si = 0; si < S.nst; si++) if (stnFacOpen(si) && !stnFac(si) && !(stnRec(si) || {}).w) return si;
  return -1;
}
/** 新建與擴建分隊的規模差額與設施的每日維護費（economy.js 併入廳舍維護） */
function stnUpkeep() {
  let n = 0,
    vol = civEnsure().baseBuilt; // 舊存檔可能有兩座以上的民力基地，維護只算一座
  for (const k in S.stnX) {
    const r = S.stnX[k];
    if (+k >= NST0 || r.x) n += STN_SIZES[r.z].up;
    if (r.fac && !(r.fac === 'vol' && vol)) n += STN_FAC[r.fac].up;
    vol = vol || r.fac === 'vol';
  }
  return n;
}

/** 在四樓設設施（或改成別種）：扣款、施工，跨日完工；回傳錯誤訊息或空字串 @param {number} si @param {string} k */
function stnFacBuild(si, k) {
  const F = STN_FAC[k];
  if (!F || !stnFacOpen(si)) return '這個分隊沒有可以設設施的樓層';
  const r = stnRec(si);
  if (r && r.w) return '四樓正在施工';
  if (r && r.fac === k) return '已經有' + F.n;
  const why = stnFacWhy(k);
  if (why) return why;
  if (S.money < F.cost) return '經費不足（需 ' + fmtMoney(F.cost) + '）';
  S.money -= F.cost;
  acctLog('station', -F.cost);
  S.stnX = S.stnX || {};
  // 改建期間原本的設施停用
  S.stnX[si] = { ...r, z: 'L', fac: '', w: { k, due: S.day + F.days } };
  return '';
}

/** 施工中的新分隊 @returns {StationWork[]} */
const stnWips = () => S.stnWip || [];
/** 還可以選的候選分隊在 SPOT 的索引 @returns {number[]} */
function stnCands() {
  const w = new Set(stnWips().map((o) => o.n)),
    out = [];
  for (let i = S.nst; i < SPOT.length; i++) if (!w.has(SPOT[i].n)) out.push(i);
  return out;
}
/** 候選分隊與近 7 天會落在新轄區的案件，件數多的在前 */
function stnCandList() {
  const rs = kpiEnsure().rec.filter((r) => r.d > S.day - 7),
    near = rs.map((r) => {
      const h = kpiHome(r.x, r.y);
      return h < 0 ? Infinity : kpiDist2(h, r.x, r.y);
    });
  return stnCands()
    .map((si) => ({ si, n: SFIX[SPOT[si].n] ? 0 : rs.filter((r, i) => kpiDist2(si, r.x, r.y) < near[i]).length }))
    .sort((a, b) => b.n - a.n || a.si - b.si);
}

/** 發包興建：扣款並開始計算工期；回傳錯誤訊息或空字串 @param {string} n 隊名 @param {'S'|'M'|'L'} z 規模 @param {string} [fac] 大型分隊四樓設施，留空不設 */
function stnStart(n, z, fac) {
  const si = SPOT.findIndex((s) => s.n === n),
    Z = STN_SIZES[z];
  if (!Z || !stnCands().includes(si)) return '這個分隊不能興建';
  const f = z === 'L' && fac && STN_FAC[fac] ? fac : '',
    nc = econNewStationCost(si, z, f),
    why = stnFacWhy(f);
  if (why) return why;
  if (S.money < nc.total) return '經費不足（需 ' + fmtMoney(nc.total) + '）';
  S.money -= nc.total;
  acctLog('station', -nc.total);
  (S.stnWip = S.stnWip || []).push({ n, z, fac: f, d0: S.day, due: S.day + Z.days });
  return '';
}

/** 兩個還沒成立的分隊互換順位：SPOT 與 EMT-P 人數一起換 @param {number} i @param {number} j */
function stnSwap(i, j) {
  if (i === j) return;
  [SPOT[i], SPOT[j]] = [SPOT[j], SPOT[i]];
  [S.tp[i], S.tp[j]] = [S.tp[j], S.tp[i]];
}
/** 讀檔：依存檔的成立順序排好 SPOT（在放車輛之前呼叫） @param {string[] | undefined} ord */
function stnReorder(ord) {
  (ord || []).forEach((n, k) => {
    const j = SPOT.findIndex((s) => s.n === n);
    if (j >= NST0 + k) stnSwap(NST0 + k, j);
  });
}

/** 完工成立：配車、人事、大隊重編；回傳新成立的大隊 @param {{ n: string, z: 'S'|'M'|'L', fac: string }} o */
function stnOpen(o) {
  const i = S.nst;
  stnSwap(
    i,
    SPOT.findIndex((s) => s.n === o.n),
  );
  S.nst++;
  S.stnOrd = SPOT.slice(NST0, S.nst).map((s) => s.n);
  (S.stnX = S.stnX || {})[i] = { z: o.z, fac: o.fac || '' };
  // 基本配車依車輛模板（開啟自動套用者）交車；其餘車輛由局庫增購或待民間捐贈充實
  for (const c of econNewStationCodes(i)) addU(i, c, true);
  hrOnNewStation(i);
  // 輿情用：新分隊開幕打卡文
  S.opNew = { k: 'stn', day: S.day, t: S.t, cs: '', n: '', st: o.n };
  reindex();
  return mcvBrigades();
}

/** 換日：到期的新分隊成立、擴建完工、四樓設施啟用 */
function stnBuildDaily() {
  stnExpDaily();
  const done = stnWips().filter((o) => S.day >= o.due);
  if (done.length) S.stnWip = stnWips().filter((o) => S.day < o.due);
  for (const o of done) {
    const nb = stnOpen(o);
    if (o.fac === 'vol') civBaseOpen();
    councilNote(
      o.n + '分隊完工成立',
      STN_SIZES[o.z].n +
        '分隊，車庫 ' +
        STN_SIZES[o.z].cap +
        ' 個車位' +
        (o.fac ? '，四樓是' + STN_FAC[o.fac].n : '') +
        '。' +
        (nb.length ? '新成立 ' + nb.join('、') : '每日撥款約 +' + fmtMoney(ECON.stBonus + ECON.recurSt)),
      'good',
    );
  }
  let brig = false;
  for (const k in S.stnX) {
    const r = S.stnX[k];
    if (!r.w || S.day < r.w.due) continue;
    r.fac = r.w.k;
    delete r.w;
    brig = brig || r.fac === 'brig';
    if (r.fac === 'vol') civBaseOpen();
    councilNote(stnName(+k) + '：' + STN_FAC[r.fac].n + '啟用', STN_FAC[r.fac].d, 'good');
  }
  if (brig) mcvBrigades();
}

/** 舊存檔沒有規模：車比中型車位多的分隊視為大型，其餘照預設 */
function stnSizeMigrate() {
  if (S.stnX) return;
  for (let si = 0; si < S.nst; si++)
    if (stnSize(si) === 'M' && stnParkN(si) > STN_SIZES.M.cap) (S.stnX = S.stnX || {})[si] = { z: 'L', fac: '' };
}
