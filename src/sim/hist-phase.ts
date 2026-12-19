// 歷史性案件分階段開設的規則（純邏輯，不碰全域狀態）
// 真實現場沒有人出門時就知道要「創造歷史」：先以一般多分區事故處置，評估災情後才宣告提升為歷史性案件。
// 周邊空間要先派員勘查、洽詢管理單位同意借用；站點進駐後也需要時間搭設，搭設完成才發揮效果。
// 無線電、訊息與自動配置等副作用留在 js/tac/tac-hist-phase.js。

/** 戰區站點代號 */
export type HistStnKey = 'icp' | 'stage' | 'treat' | 'treat2' | 'rehab' | 'air' | 'media' | 'morgue' | 'family' | 'lz';

/** 空間勘查狀態：0 未勘查、1 勘查中、2 可用、3 婉拒借用 */
export type HistSv = 0 | 1 | 2 | 3;

/** 分階段開設會讀寫的空間欄位 */
export interface HistPhaseSpace {
  id: string;
  ty: string;
  indoor?: boolean | number;
  special?: number;
  size: number;
  stations: string[];
  sv?: HistSv;
  svT?: number;
  svD?: number;
  rdy?: Record<string, number>;
}

/** 宣告前即可開設的站點（一般多分區事故本來就會設） */
export const HIST_PRE: readonly HistStnKey[] = ['icp', 'stage', 'treat', 'rehab'];

/** 各站點搭設所需秒數 */
export const HIST_SETUP_T: Readonly<Record<HistStnKey, number>> = {
  icp: 25,
  stage: 15,
  treat: 60,
  treat2: 60,
  rehab: 35,
  air: 40,
  media: 30,
  morgue: 40,
  family: 35,
  lz: 50,
};

/** 同時外出勘查的人力組數 */
export const HIST_SV_MAX = 2;

/** 背景 AI 案件自動宣告的秒數 */
export const HIST_AUTO_DECLARE_T = 30;

/** 管理單位婉拒借用的理由（依空間類型） */
export const HIST_SV_NO: Readonly<Record<string, string>> = {
  clinic: '診所仍在看診，無法清空',
  hall: '活動中心已出借他用',
  school: '校方尚有學生未疏散',
  shop: '商場業者擔心營業損失',
  stationhall: '車站須維持旅運，僅能提供部分空間',
  terminal: '轉運站須維持發車',
  stadium: '場館管理單位聯繫不上',
};

/** 事故層級：0 = 多分區事故評估中；1 = 已宣告（舊存檔沒有此欄位，視為已宣告） */
export function histLv(h: { lv?: number } | null | undefined): number {
  return !h || h.lv === undefined ? 1 : h.lv;
}

/** 尚未宣告時，此站點是否鎖住 */
export function histLocked(h: { lv?: number } | null | undefined, k: string): boolean {
  return histLv(h) < 1 && !(HIST_PRE as readonly string[]).includes(k);
}

/** 空間勘查狀態（舊存檔沒有此欄位，視為可用） */
export function histSvOf(sp: HistPhaseSpace | null | undefined): HistSv {
  return !sp || sp.sv === undefined ? 2 : sp.sv;
}

/** 站點搭設進度 0..1（沒有紀錄的站點視為已完成） */
export function histRdy(sp: HistPhaseSpace | null | undefined, k: string): number {
  if (!sp || !sp.rdy || sp.rdy[k] === undefined) return 1;
  return sp.rdy[k];
}

/** 勘查所需秒數：室內或有管理單位的空間要洽借，較久 */
export function histSvDur(sp: HistPhaseSpace): number {
  return (sp.indoor ? 38 : 22) + (sp.special ? 8 : 0);
}

/** 搭設所需秒數：診所開醫療站、停車場開集結區有現成設施，較快 */
export function histSetupDur(sp: HistPhaseSpace, k: string): number {
  const base = (HIST_SETUP_T as Record<string, number>)[k] || 30;
  const fit =
    ((k === 'treat' || k === 'treat2') && (sp.ty === 'clinic' || sp.ty === 'stationhall')) ||
    (k === 'stage' && sp.ty === 'parking');
  return base * (fit ? 0.7 : 1);
}

/** 洽借結果：依案件與空間雜湊決定（同一案重玩結果一致），室內／有管理單位的空間可能婉拒 */
export function histSvFail(incId: number | string, sp: HistPhaseSpace): boolean {
  if (!sp.indoor && !sp.special) return false;
  if (sp.stations.length) return false;
  let h = 7;
  const s = String(incId) + ':' + sp.id + ':' + sp.ty;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973;
  return h % 100 < (sp.indoor ? 28 : 18);
}

/** 是否建議宣告歷史性案件 */
export function histEscRec(o: { secs: number; vic: number; staged: number; big: boolean; t: number }): boolean {
  return o.big || o.vic >= 6 || o.staged >= 3 || o.t >= 90;
}

/** 推進一幀時發生的事 */
export type HistPhaseEvent =
  | { t: 'svStart'; sp: HistPhaseSpace }
  | { t: 'svDone'; sp: HistPhaseSpace; fail: boolean }
  | { t: 'built'; sp: HistPhaseSpace; k: string };

/** 開始勘查某空間 */
export function histSvBegin(sp: HistPhaseSpace): void {
  sp.sv = 1;
  sp.svT = 0;
  sp.svD = histSvDur(sp);
}

/** 目前外出勘查的組數 */
export function histSvActive(spaces: readonly HistPhaseSpace[]): number {
  return spaces.filter((s) => s.sv === 1).length;
}

/**
 * 推進勘查倒數、勘查佇列與站點搭設，回傳發生的事件（依序）。
 * 勘查完成只決定成敗；之後的進駐、無線電由呼叫端處理。
 */
export function histPhaseAdvance(
  incId: number | string,
  spaces: HistPhaseSpace[],
  queue: string[],
  dt: number,
): HistPhaseEvent[] {
  const ev: HistPhaseEvent[] = [];
  if (dt <= 0) return ev;
  for (const sp of spaces) {
    if (sp.sv !== 1) continue;
    sp.svT = (sp.svT || 0) + dt;
    if (sp.svT >= (sp.svD || 30)) {
      const fail = histSvFail(incId, sp);
      sp.sv = fail ? 3 : 2;
      sp.svT = sp.svD;
      ev.push({ t: 'svDone', sp, fail });
    }
  }
  while (queue.length && histSvActive(spaces) < HIST_SV_MAX) {
    const id = queue.shift();
    const sp = spaces.find((s) => s.id === id);
    if (sp && histSvOf(sp) === 0) {
      histSvBegin(sp);
      ev.push({ t: 'svStart', sp });
    }
  }
  for (const sp of spaces) {
    if (!sp.rdy) continue;
    for (const k of sp.stations) {
      const r = sp.rdy[k];
      if (r === undefined || r >= 1) continue;
      sp.rdy[k] = Math.min(1, r + dt / histSetupDur(sp, k));
      if (sp.rdy[k] >= 1) ev.push({ t: 'built', sp, k });
    }
  }
  return ev;
}
