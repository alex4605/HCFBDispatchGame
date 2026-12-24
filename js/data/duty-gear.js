// 公務勤務的裝備加成：車上帶著合用的器材，到場後的作業時間縮短（警備車為主，越野警備車、指揮車帶了也算）
'use strict';
/** 器材 → 各級縮短的比例 @type {Record<string, Record<string, number>>} */
const DUTY_GEAR = {
  drone: { visual: 0.15, ir: 0.2, ai_sar: 0.25, relay_sar: 0.25 },
  tic: { hand: 0.1, hires: 0.15, personal: 0.25 },
  portgen: { inverter: 0.15, lfp: 0.25 },
};
const DUTY_GEAR_N = { drone: '無人機', tic: '熱顯像儀', portgen: '行動電源' };
/** 勤務類型 → 用得上的器材 @type {Record<string, { n: string, g: string[] }>} */
const DUTY_GEAR_USE = {
  check: { n: '檢查', g: ['drone', 'tic'] },
  water: { n: '水源調查', g: ['drone'] },
  fi: { n: '火災調查', g: ['tic'] },
  edu: { n: '宣導活動', g: ['portgen'] },
};
/** 分隊例行外出（STN_RT）屬於哪一類 */
const DUTY_GEAR_RT = {
  water: 'water',
  mtnw: 'water',
  insp: 'check',
  port: 'check',
  edu: 'edu',
  show: 'edu',
  farm: 'edu',
};
/** 車上各項器材能縮短多少 @param {any} cfg @returns {Record<string, number>} */
function dutyGearOf(cfg) {
  /** @type {Record<string, number>} */
  const o = {};
  for (const it of (cfg && cfg.items) || []) {
    const v = DUTY_GEAR[it.slot] && DUTY_GEAR[it.slot][it.tier];
    if (v) o[it.slot] = v;
  }
  return o;
}
/** 某一類勤務總共縮短的比例：不同器材相乘 @param {string} kind @param {Record<string, number>} gear */
const dutyGearCut = (kind, gear) => 1 - DUTY_GEAR_USE[kind].g.reduce((a, g) => a * (1 - (gear[g] || 0)), 1);
/** 這件公務屬於哪一類；沒有用得上的器材回傳 null @param {any} d @returns {string | null} */
function dutyGearKind(d) {
  if (d.fi) return 'fi';
  if (d.haz) return 'check';
  if (d.rt) return DUTY_GEAR_RT[d.rt] || null;
  return d.pv || d.civ ? 'edu' : null;
}
/**
 * 這輛車執行這件公務要多少秒，以及派上用場的器材
 * @param {any} d @param {any} u @returns {{ t: number, by: string }}
 */
function dutyTime(d, u) {
  const kind = dutyGearKind(d),
    gear = kind ? dutyGearOf(u.cfg) : {};
  if (!kind) return { t: d.dur, by: '' };
  return {
    t: Math.round(d.dur * (1 - dutyGearCut(kind, gear))),
    by: DUTY_GEAR_USE[kind].g
      .filter((g) => gear[g])
      .map((g) => DUTY_GEAR_N[g])
      .join('、'),
  };
}
