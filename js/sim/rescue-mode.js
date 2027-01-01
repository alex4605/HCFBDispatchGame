// 臨危受命模式（docs/PLAN-rescue-mode.md）：開局狀態、Lv.0 老車的發動不良與遞補、市府專款負擔的保養
// 老車＝底盤 Lv.0 的正式車輛（u.cfg.body.chassis === 0），隨存檔保存；升級底盤或汰換新車後就不再是老車
'use strict';

const OLD_STALL_P = 0.08; // 老車出勤時發不動的機率（不看車況，只有老車才擲骰）
const OLD_STALL_T = 90; // 發不動後拖回保養廠檢修的秒數
const OLD_RETRY_T = 20; // 沒有同型車可遞補時，重新發動多花的秒數
const OLD_MAINT_COND = 82; // 老車的保養費以一般車隊的平均車況計，多出來的由市府專款負擔
/** 開局的關係與士氣 */
const RESCUE_START = { pub: 35, pol: 35, med: 30, morale: 50 };

/** 這輛是不是還沒換掉的老車 */
const vehOld = (u) => !!(u && u.cfg && u.cfg.body && u.cfg.body.chassis === 0);
/** 可以是老車的車種：有底盤等級，直升機場的機場消防車由機場自己汰換，不在內 */
const vehCanOld = (code) => vehSupports(code) && !VEH_CLASSES[code].noChassis && code !== '機';

/** 開局：全市主力車輛換成 Lv.0、勤指系統老舊、各方信任低 */
function rescueStart() {
  for (const u of S.units) {
    if (!vehCanOld(u.code)) continue;
    const cfg = vehFactoryCfg(u.code, false);
    if (!cfg) continue;
    cfg.body.chassis = 0;
    vehApplyToUnit(u, cfg);
  }
  S.cc.old = 1;
  pubEnsure().v = RESCUE_START.pub;
  Object.assign(hazEnsure().rel, { pol: RESCUE_START.pol, med: RESCUE_START.med });
  hrEnsure().morale = RESCUE_START.morale;
  hrDirty();
}

/** 遞補車與拖車一定發得動，不會連續落空 */
let OLD_SURE = false;
/** @template T @param {() => T} f @returns {T} */
function oldSure(f) {
  const was = OLD_SURE;
  OLD_SURE = true;
  try {
    return f();
  } finally {
    OLD_SURE = was;
  }
}

/**
 * 老車出勤前：擲骰看發不發得動。發不動就改派最近的同型車（一定發得動）；沒有同型車就原車重新發動、晚幾秒出門
 * @returns {{ sub: any, wait: number }} sub：已代替出勤的車；wait：原車多花的秒數
 */
function oldStall(inc, u, mode) {
  const no = { sub: null, wait: 0 };
  if (OLD_SURE || inc.train || !vehOld(u) || rng() >= OLD_STALL_P) return no;
  const st = u.st;
  u.st = 'oos';
  const v = nearest(inc, [u.code], mode === 'ALS', { lim: u.lim || (u.code === '搜' ? 'usar' : null) });
  if (v && v.code === u.code && oldSure(() => send(inc, v, mode))) {
    u.oosT = OLD_STALL_T;
    u.oosReason = '故障送修';
    hrDirty();
    radio(inc, u.cs, '車輛發不動，已由 ' + v.cs + ' 遞補出勤。');
    msg = u.cs + ' 發不動，改由 ' + v.cs + ' 遞補';
    return { sub: v, wait: 0 };
  }
  u.st = st;
  return { sub: null, wait: OLD_RETRY_T };
}

/** 剛下令派 u：實際出門的是哪一輛（老車可能已由別車遞補） */
const sentAs = (inc, u) =>
  u.inc === inc.id ? u : S.units.find((x) => x.inc === inc.id && x.st === 'go' && x.code === u.code) || u;

/** 老車標籤 */
const vehOldTag = (u) =>
  vehOld(u) ? ' <span class="tag oldv" title="底盤 Lv.0：偶爾發不動，由同型車遞補">老車</span>' : '';
