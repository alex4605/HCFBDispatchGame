// 分隊常訓（10:00–11:30，見 docs/lore.md「分隊的日常」）：依分隊車種與人員決定今天練什麼
// 項目用分隊與日數雜湊決定（不用模擬亂數），平面圖與模擬共用同一個結果
// 雲梯操車、化災車卸下防護衣器材要很久，練習時那台車暫時報停（重大案件或災害時不開練；練到一半可按「復歸」中斷）
'use strict';

const STN_DRILL_M0 = 600; // 10:00
const STN_DRILL_M1 = 690; // 11:30
/** 練習要用的車（那台車要在隊） */
const STN_DRILL_CODES = {
  resc: ['71'],
  haz: ['51'],
  ladder: ['21', '31'],
  boat: ['艇'],
  robot: ['履'],
  cppe: ['91', '95'],
  hose: ['11', '16'],
};
/** 練習時報停的項目與報停事由 */
const STN_DRILL_HOLD = { ladder: '雲梯操車訓練', haz: '化災防護衣訓練' };

/** 雜湊（分隊、日數、鹽）：只看日數與分隊，不動模擬亂數 */
function stnLifeHash(si, salt) {
  let h = Math.imul((S.day | 0) + 1, 2654435761) ^ Math.imul(si + 7, 40503);
  for (let i = 0; i < salt.length; i++) h = Math.imul(h ^ salt.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** 特搜分隊（三樓是繩索訓練場） */
function stnIsUsar(si) {
  const p = SPOT[si];
  return !!p && /^特/.test(p.n);
}

/** 鄉間分隊 */
function stnIsRural(si) {
  const p = SPOT[si];
  return !!p && typeof civSectorOfStation === 'function' && civSectorOfStation(p.n) === 'rural';
}

/** 這個分隊能練的項目（依配屬車種與 EMT-P 人數） */
function stnDrillKinds(si) {
  const codes = new Set(S.units.filter((u) => u.si === si && !u.gone).map((u) => u.code));
  const k = [];
  if (stnIsUsar(si)) k.push('rope', 'rope');
  if (codes.has('51')) k.push('haz');
  if (codes.has('71')) k.push('resc');
  if (codes.has('21') || codes.has('31')) k.push('ladder');
  if (codes.has('艇')) k.push('boat');
  if (codes.has('履')) k.push('robot');
  if (S.tp && S.tp[si] > 0) k.push('case');
  if (codes.has('11') || codes.has('16')) k.push('hose');
  return k;
}

/** 今天的常訓項目（特搜天天練；其他分隊三天練兩天） */
function stnDrillOf(si) {
  const ks = stnDrillKinds(si);
  if (!ks.length) return null;
  // 很少見：有救護車的分隊偶爾練穿脫 C 級防護衣（疫情防護）
  if (
    !stnIsUsar(si) &&
    S.units.some((u) => u.si === si && !u.gone && STN_DRILL_CODES.cppe.includes(u.code)) &&
    stnLifeHash(si, 'cppe') % 24 === 0
  )
    return 'cppe';
  const h = stnLifeHash(si, 'drill');
  if (!stnIsUsar(si) && h % 3 === 0) return null;
  return ks[(h >>> 4) % ks.length];
}

/** 這台車正在常訓報停中 */
function stnDrillHeld(u) {
  return !!u && u.st === 'oos' && !!u.oosReason && Object.values(STN_DRILL_HOLD).includes(u.oosReason);
}

/** 此刻實際在練的項目：要報停的項目，車真的報停了才算（出勤中、被中斷就不練） */
function stnDrillNow(si) {
  const k = stnDrillOf(si);
  if (!k || !STN_DRILL_HOLD[k]) return k;
  return S.units.some((u) => u.si === si && u.oosReason === STN_DRILL_HOLD[k] && stnDrillHeld(u)) ? k : null;
}

/**
 * 每 2 秒檢查：10:00 起要報停的常訓把車報停到 11:30；重大案件或災害時不開練、練到一半的車立即歸建
 * 狀態在 S.drl = { day, done: { si: 1 } }
 */
function stnDrillTick() {
  if (TRAIN.inc) return;
  const R = S.drl || (S.drl = { day: -1, done: {}, nextT: 0 });
  if (S.t < R.nextT) return;
  R.nextT = S.t + 2;
  if (R.day !== S.day) {
    R.day = S.day;
    R.done = {};
  }
  const busy =
    (typeof farCityBusy === 'function' && farCityBusy()) || (typeof hrDisaster === 'function' && hrDisaster());
  if (busy) {
    for (const u of S.units)
      if (stnDrillHeld(u)) {
        u.st = 'idle';
        u.oosT = 0;
        u.oosReason = '';
      }
    return;
  }
  const m = gameMinOfDay();
  if (m < STN_DRILL_M0 || m >= STN_DRILL_M1) return;
  const left = ((STN_DRILL_M1 - m) * DAY_LEN) / 1440;
  for (let si = 0; si < S.nst; si++) {
    if (R.done[si]) continue;
    const k = stnDrillOf(si);
    if (!k || !STN_DRILL_HOLD[k]) {
      R.done[si] = 1;
      continue;
    }
    // 那台車在隊才開練；出勤中就等它回來（11:30 前）
    const u = S.units.find(
      (v) =>
        v.si === si &&
        !v.gone &&
        STN_DRILL_CODES[k].includes(v.code) &&
        v.st === 'idle' &&
        (typeof fleetCanRun !== 'function' || fleetCanRun(v)),
    );
    if (!u) continue;
    u.st = 'oos';
    u.oosT = left;
    u.oosReason = STN_DRILL_HOLD[k];
    R.done[si] = 1;
  }
}

/** 報停中的車可以按「復歸」：玩家自己報停保養的、常訓報停的 */
function oosCanReturn(u) {
  return !!u && u.st === 'oos' && !u.gone && (!u.oosReason || u.oosReason === '例行保養' || stnDrillHeld(u));
}
