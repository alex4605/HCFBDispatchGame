// 會計室帳務：所有經費收支依科目記帳（每日分科目小計，保留最近 15 日；另記累計總額）
// 呼叫端先自行增減 S.money，再呼叫 acctLog(科目, 金額)；收入為正、支出為負（萬元）

export type AcctDirection = '收入' | '支出' | '收支';

export type AcctCategoryKey =
  | 'budget'
  | 'special'
  | 'bonus'
  | 'ins'
  | 'sday'
  | 'show'
  | 'upkeep'
  | 'veh'
  | 'gear'
  | 'staff'
  | 'station'
  | 'fine'
  | 'prev'
  | 'civil'
  | 'don'
  | 'comp'
  | 'emsTrain'
  | 'emsOp'
  | 'emsLiab'
  | 'ot'
  | 'hire'
  | 'emtpTrain'
  | 'emtpPay'
  | 'maint'
  | 'ovh'
  | 'train'
  | 'certPay'
  | 'psy'
  | 'pub'
  | 'staffBurden'
  | 'basePay'
  | 'care'
  | 'bld'
  | 'ops'
  | 'ret'
  | 'drill'
  | 'depot'
  | 'lgXfer'
  | 'lgEmg';

export interface AcctDayRow {
  day: number;
  c: Record<string, number>;
}

export interface AcctState {
  days: AcctDayRow[];
  tot: Record<string, number>;
}

export interface AcctHostState {
  day: number;
  acct?: AcctState;
}

export interface AcctSummary {
  inc: number;
  out: number;
  net: number;
}

export const ACCT_CAT: Readonly<Record<AcctCategoryKey, readonly [string, AcctDirection]>> = {
  budget: ['公務預算撥款', '收入'],
  special: ['特別預算（政績爭取）', '收入'],
  bonus: ['戰術專案獎金', '收入'],
  ins: ['車損保險理賠', '收入'],
  sday: ['特殊日整備／災害準備金', '收支'],
  show: ['演唱會整備／協力金', '收支'],
  upkeep: ['指揮中心日維護', '支出'],
  veh: ['購車與改裝', '支出'],
  gear: ['裝備採購', '支出'],
  staff: ['增聘人力', '支出'],
  station: ['新設分隊', '支出'],
  fine: ['危險物品罰鍰', '收入'],
  prev: ['火災預防宣導', '支出'],
  civil: ['民力訓練與活動', '支出'],
  don: ['受贈車自籌補貼', '支出'],
  comp: ['因公傷亡賠償／撫卹', '支出'],
  emsTrain: ['EMT-P 教育訓練', '支出'],
  emsOp: ['進階救護系統維運', '支出'],
  emsLiab: ['救護國家賠償', '支出'],
  ot: ['超勤加班費', '支出'],
  hire: ['新進人員訓練', '支出'],
  emtpTrain: ['EMT-P 養成訓練', '支出'],
  emtpPay: ['EMT-P 專業加給', '支出'],
  maint: ['車輛維護保養', '支出'],
  ovh: ['車輛大修延役', '支出'],
  train: ['證照訓練與複訓', '支出'],
  certPay: ['證照專業加給', '支出'],
  psy: ['心理支持方案', '支出'],
  pub: ['新聞發言人', '支出'],
  staffBurden: ['人事負擔（裝備、保險、訓練攤提）', '支出'],
  basePay: ['本俸調高', '支出'],
  care: ['隊員健康措施', '支出'],
  bld: ['分隊廳舍維護與折舊', '支出'],
  ops: ['分隊業務費（油料、水電、裝備汰換）', '支出'],
  ret: ['年度結餘繳回市庫', '支出'],
  drill: ['跨單位聯合演練', '支出'],
  depot: ['訓練中心保養廠擴建工程', '支出'],
  lgXfer: ['撥入後勤專款', '支出'],
  lgEmg: ['後勤緊急採購', '支出'],
};

export const ACCT_KEEP = 15;

let stateGetter: (() => AcctHostState | null) | null = null;

/** 註冊帳務模組讀取全域遊戲狀態 S 的存取器（由 world.js 的 reset() 呼叫） */
export function registerAcctState(getter: () => AcctHostState | null): void {
  stateGetter = getter;
}

/** 記錄單筆收支分錄（忽略 0 或非有限數值） */
export function acctLog(cat: string, amt: number): void {
  if (!amt || !Number.isFinite(amt)) return;
  const st = stateGetter ? stateGetter() : null;
  if (!st) return;
  const A: AcctState = st.acct || (st.acct = { days: [], tot: {} });
  let d = A.days[0];
  if (!d || d.day !== st.day) {
    d = { day: st.day, c: {} };
    A.days.unshift(d);
    if (A.days.length > ACCT_KEEP) A.days.length = ACCT_KEEP;
  }
  d.c[cat] = (d.c[cat] || 0) + amt;
  A.tot[cat] = (A.tot[cat] || 0) + amt;
}

/** 計算指定日（或累計）的收入、支出與淨額合計 */
export function acctSum(c: Record<string, number> | null | undefined): AcctSummary {
  let inc = 0;
  let out = 0;
  if (c) {
    for (const k in c) {
      const v = c[k];
      if (!Number.isFinite(v)) continue;
      if (v > 0) inc += v;
      else out -= v;
    }
  }
  return { inc, out, net: inc - out };
}
