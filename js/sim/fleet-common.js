// 車隊規格共通化：同車種同配件的車越多，零件庫存與技師熟練度越好，保養費與送修天數越低；
// 另含「新設分隊依車輛模板編列購車預算」與「民間捐贈額度隨車隊平均造價成長」
'use strict';

const FLEET_COMMON_COST = 0.3; // 維護費最多省 30%
const FLEET_COMMON_TIME = 0.25; // 送修時間最多快 25%
// 折扣隨同規格車數遞減成長：1 輛無折扣、4 輛享一半、16 輛享四分之三（1 − 1/√n）

/** 算過的配件規格鍵：同樣配備的車只排序一次 @type {Map<string, string>} */
const FLEET_KEY = new Map();
/** 配件規格鍵：只看底盤、車體選配與器材等級，不看器材擺放位置 @param {any} u */
function fleetPartsKey(u) {
  if (!u || !u.cfg) return u ? u.code + '|' : '';
  const raw = u.code + JSON.stringify(u.cfg);
  let k = FLEET_KEY.get(raw);
  if (k === undefined) {
    if (FLEET_KEY.size > 400) FLEET_KEY.clear();
    FLEET_KEY.set(raw, (k = fleetKeyOf(u.code, u.cfg)));
  }
  return k;
}
/** @param {string} code @param {any} c 車輛配備 */
function fleetKeyOf(code, c) {
  const body = Object.keys(c.body || {})
    .sort()
    .map((k) => k + '=' + c.body[k])
    .join(',');
  const items = (c.items || [])
    .filter((it) => it.tier !== 'none')
    .map((it) => it.slot + '=' + it.tier)
    .sort()
    .join(',');
  return code + '|' + body + '|' + items;
}

/** 全市各規格車輛數：同規格算 1、同車種不同配件算 0.5（底盤與共用件仍可互通） */
function fleetCommonMap() {
  const byKey = {},
    byCode = {};
  for (const u of S.units) {
    if (!fleetCounted(u)) continue;
    const k = fleetPartsKey(u);
    byKey[k] = (byKey[k] || 0) + 1;
    byCode[u.code] = (byCode[u.code] || 0) + 1;
  }
  return { byKey, byCode };
}

/** 單車的有效同規格數（含自己） @param {any} u @param {any} [m] */
function fleetCommonN(u, m) {
  const M = m || fleetCommonMap();
  const same = M.byKey[fleetPartsKey(u)] || 1;
  const code = M.byCode[u.code] || same;
  return same + (code - same) * 0.5;
}

/** 共通化折扣：cost 乘維護費，time 乘送修時間 @param {any} u @param {any} [m] */
function fleetCommonFac(u, m) {
  const n = Math.max(1, fleetCommonN(u, m));
  const k = 1 - 1 / Math.sqrt(n);
  return { n, cost: 1 - FLEET_COMMON_COST * k, time: 1 - FLEET_COMMON_TIME * k };
}

/** 送修時間套用共通化折扣 @param {any} u @param {number} sec */
function fleetRepairT(u, sec) {
  return Math.round(sec * fleetCommonFac(u).time);
}

// ===== 新設分隊：基本配車依車輛模板編列預算 =====
/** 新設分隊 i 的基本配車 @param {number} i */
function econNewStationCodes(i) {
  const p = SPOT[i];
  const codes = ['11', '91', '警'];
  if (p && (SABS[p.n] || SABSN[p.n])) codes.push('43');
  return codes;
}

/** 車種模板超出出廠標配的選配費（未開啟自動套用則為 0） @param {string} code */
function econTplExtra(code) {
  if (!vehSupports(code) || !VEH_STORE.autoApply[code]) return 0;
  // 與局本部購車同一套算法：出廠標配 → 模板的價差
  return Math.max(0, Math.round(vehDiffCost(code, vehFactoryCfg(code, false), vehGetTemplate(code))));
}

/** 新設分隊總預算：廳舍（依規模）＋四樓設施＋依模板加購的配車選配 @param {number} [i] @param {string} [z] 規模 @param {string} [fac] 四樓設施 */
function econNewStationCost(i, z, fac) {
  const si = i != null ? i : S.nst;
  const extra = econNewStationCodes(si).reduce((s, c) => s + econTplExtra(c), 0);
  const base = STN_SIZES[z || 'M'].cost,
    top = fac ? STN_FAC[fac].cost : 0;
  return { base, top, extra, total: base + top + extra };
}

// ===== 民間捐贈：額度隨車隊平均造價（模板與改裝水準）成長 =====
/** 車隊平均造價倍率（帳面值 ÷ 空車基準價），1～1.8 */
function econFleetPremium() {
  let s = 0,
    n = 0;
  for (const u of S.units) {
    if (!fleetCounted(u)) continue;
    const base = (CODE[u.code] && CODE[u.code].c) || 0;
    if (base <= 0) continue;
    s += vehTotalValue(u) / base;
    n++;
  }
  return n ? Math.max(1, Math.min(1.8, s / n)) : 1;
}

function garageOwnedUnits(code, cat) {
  return S.units.filter(
    (u) =>
      !u.ma &&
      !u.trainee &&
      !u.gone &&
      vehSupports(u.code) &&
      (!code || u.code === code) &&
      (!cat || VEH_CLASSES[u.code].cat === cat),
  );
}

/** 這輛車的現況：已採購、等著送廠的改裝也算 @param {Unit | null} u */
const garageBase = (u) => (u ? u.refitCfg || u.cfg || null : null);
