// 隊員健康（0～100）：勤休打底，近期搶救負荷、缺員與停休往下扣，裝備、健康措施與搬運設備往上補
// 裝備只減輕搶救負荷，不能抵銷長工時。心理壓力另外計算（ems-stress.js），不重複扣。本模組不呼叫 rng()
'use strict';

const HR_HP_MID = 60; // 中線：高於此值士氣加分，低於此值受傷、請假與猝發疾病增加
const HR_HP_WK = 32 / 30; // 每週勤務超過 40 小時，每小時扣的健康
const HR_HP_STEP = 0.15; // 每天往目標移動的比例
const HR_LOAD_DAY = 8; // 平常的搶救負荷扣分
const HR_LOAD_MAX = 25;
const HR_LOAD_KEEP = 0.6; // 搶救負荷每天留下的比例（約三天散去）
const HR_LOAD_NORM = 0.05; // 平常每位在隊人員累積的負荷量

/** 裝備減輕搶救負荷的比例：線、欄位、等級 @type {Array<[string, string, string, number]>} */
const HR_LOAD_GEAR = [
  ['fire', 'suit', 'blend_drd', 0.15],
  ['fire', 'boots', 'hi3', 0.1],
  ['fire', 'ldv', 'all_ldv', 0.05],
  ['fire', 'ldv', 'lite_ldv', 0.15],
  ['ems', 'boots', 'comp', 0.05],
  ['ems', 'pants', 'fluid', 0.05],
  ['rescue', 'suit', 'goretex', 0.05],
];
const HR_LOAD_CUT = 0.5; // 裝備最多減輕一半

/** 補上健康欄位 @param {any} H */
function hrHealthEnsure(H) {
  if (!(H.hp >= 0)) H.hp = -1; // 第一次讀到時直接取目標值
  if (!(H.load >= 0)) H.load = -1; // 還沒累積：當作平常
  if (!(H.stopD >= 0)) H.stopD = 0;
}

/** 多半是虛驚的火警通報 */
const HR_LOAD_LIGHT = ['smoke', 'smokerep', 'alarm', 'cookodor'];
/** 一件案子的搶救負荷：火警依規模，大型、化災與歷史性更重；救助與救護較輕 @param {Incident} inc */
function hrLoadOf(inc) {
  const K = KIND[inc.k];
  if (!K || K.hoax || inc.train || K.cls === '公務') return 0;
  if (K.cls === '救護') return 0.15;
  if (HR_LOAD_LIGHT.includes(inc.k) || (K.cls === '其他' && !K.big)) return 0.3;
  if (K.cls === '救助') return 0.6;
  let n = 0;
  for (const g of inc.need || []) n += g.n || 0;
  return 1 + Math.min(8, n) * 0.4 + (K.big ? 3 : 0) + (inc.hist ? 8 : 0);
}
/** 結案時累積搶救負荷 @param {Incident} inc */
function hrLoadOnClose(inc) {
  const v = hrLoadOf(inc);
  if (!v) return;
  const H = hrEnsure();
  H.loadNew = (H.loadNew || 0) + hrCareRest(v);
}

/** 裝備減輕搶救負荷的比例（0～0.5） */
function hrGearCut() {
  const G = S.gear || {};
  let c = 0;
  for (const [ln, k, t, v] of HR_LOAD_GEAR) if (G[ln] && G[ln][k] === t) c += v;
  return Math.min(HR_LOAD_CUT, c);
}
/** 搶救負荷扣的健康：累積量除以在隊人力，再依裝備減輕 */
function hrLoadPts() {
  const H = hrEnsure(),
    on = Math.max(1, hrSeatNeed() * hrPlan().r * (1 - hrShortFrac()) * Math.max(1, hrPlan().need || 0));
  const raw = H.load < 0 ? HR_LOAD_DAY : (H.load / on / HR_LOAD_NORM) * HR_LOAD_DAY;
  return Math.min(HR_LOAD_MAX, raw) * (1 - hrGearCut()) * (hrCareOn('wash') ? 0.9 : 1);
}

/** 健康目標與組成（供畫面顯示） */
function hrHealthTarget() {
  const H = hrEnsure();
  const parts = {
    wk: -(hrWeekHours() - 40) * HR_HP_WK,
    load: -hrLoadPts(),
    short: -Math.min(20, hrShortFrac() * 100),
    stop: -Math.min(20, H.stopD * 5),
    care: hrCareHp(),
    lift: hrLiftFleet().hp,
  };
  const t = 100 + parts.wk + parts.load + parts.short + parts.stop + parts.care + parts.lift;
  return { t: Math.max(5, Math.min(100, t)), parts };
}
/** 目前的隊員健康 */
function hrHealth() {
  const H = hrEnsure();
  if (H.hp < 0) H.hp = hrHealthTarget().t;
  return H.hp;
}
/** 健康對士氣的影響：每差 10 點士氣差 1.5 */
const hrHealthMor = () => (hrHealth() - HR_HP_MID) * 0.15;
/** 健康低於中線幾點（受傷、請假、猝發疾病用） */
const hrHealthLow = () => Math.max(0, HR_HP_MID - hrHealth());

/** 每日：搶救負荷散去、停休天數、健康往目標移動 */
function hrHealthDaily() {
  const H = hrEnsure();
  hrHealth();
  const keep = H.load < 0 ? 0 : H.load * HR_LOAD_KEEP;
  H.load = Math.round((keep + (H.loadNew || 0)) * 100) / 100;
  H.loadNew = 0;
  H.stopD = H.stop ? Math.min(4, H.stopD + 1) : Math.max(0, H.stopD - 1);
  H.hp = Math.round((H.hp + (hrHealthTarget().t - H.hp) * HR_HP_STEP) * 10) / 10;
}
