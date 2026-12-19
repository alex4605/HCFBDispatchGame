// 戰略模式遊戲速度：1×／2×／4×。快轉時以固定步長分多步執行（與新手引導的快轉相同），同一種子結果不變
// 需要玩家決定的事件發生時自動降回 1×：新的 119 進線、現場請求、MAYDAY、特殊日預警與災害開始
// 派遣員開啟自動派遣時（開局即有 1 席），一般進線交給派遣員處理、不降速；嚴重案件（major 判定）仍會降速
// 戰術畫面有自己的速度（TAC.spd），不受這裡影響

export const SIM_SPEEDS = [1, 2, 4] as const;
export type SimSpeed = (typeof SIM_SPEEDS)[number];

let speed: SimSpeed = 1;

/** 目前的戰略速度倍率 */
export function getSimSpeed(): SimSpeed {
  return speed;
}

/** 設定戰略速度（不在清單內的值改用最接近的較低檔位） */
export function setSimSpeed(v: number): SimSpeed {
  let next: SimSpeed = 1;
  for (const s of SIM_SPEEDS) if (v >= s) next = s;
  speed = next;
  return speed;
}

/** 依序切換檔位：dir 為 1 加速、-1 減速；cycle 為真時超過最高檔回到 1× */
export function stepSimSpeed(dir: 1 | -1, cycle = false): SimSpeed {
  const i = SIM_SPEEDS.indexOf(speed);
  let j = i + dir;
  if (j >= SIM_SPEEDS.length) j = cycle ? 0 : SIM_SPEEDS.length - 1;
  if (j < 0) j = 0;
  speed = SIM_SPEEDS[j];
  return speed;
}

export interface SpeedWatchBoard {
  mayday?: number;
}

export interface SpeedWatchInc {
  id: number;
  train?: unknown;
  req?: unknown;
  tac?: SpeedWatchBoard | null;
  tacS?: SpeedWatchBoard[] | null;
}

export interface SpeedWatchState {
  inc: SpeedWatchInc[];
  sday?: { sched?: { hide?: boolean } | null; cur?: unknown } | null;
  /** 派遣員是否開啟自動派遣 */
  autoDispatch?: boolean;
  /** 自動派遣時，哪些新進線仍要降速（嚴重案件）；未提供時一律不降速 */
  major?: (inc: SpeedWatchInc) => boolean;
}

interface Snapshot {
  ids: Set<number>;
  req: Map<number, unknown>;
  md: Map<number, number>;
  sched: unknown;
  cur: unknown;
}

let prev: Snapshot | null = null;

function maydayOf(inc: SpeedWatchInc): number {
  let n = inc.tac && inc.tac.mayday ? inc.tac.mayday : 0;
  if (inc.tacS) for (const b of inc.tacS) n += (b && b.mayday) || 0;
  return n;
}

/** 重設比對基準（讀檔、重新開局後呼叫，避免把整批案件誤判為新進線） */
export function speedWatchReset(): void {
  prev = null;
}

/**
 * 每幀呼叫：與上一幀比對，回傳需要降回 1× 的原因（沒有則為空字串）。
 * 不論目前速度為何都要呼叫，基準才會保持最新。第一次呼叫只建立基準。
 */
export function speedWatch(st: SpeedWatchState): string {
  const ids = new Set<number>();
  const req = new Map<number, unknown>();
  const md = new Map<number, number>();
  let reason = '';
  for (const inc of st.inc) {
    if (inc.train) continue;
    ids.add(inc.id);
    if (inc.req) req.set(inc.id, inc.req);
    const m = maydayOf(inc);
    if (m) md.set(inc.id, m);
    if (!prev || reason) continue;
    if (!prev.ids.has(inc.id)) {
      if (!st.autoDispatch) reason = '新的 119 進線';
      else if (st.major && st.major(inc)) reason = '重大案件進線';
    } else if (inc.req && prev.req.get(inc.id) !== inc.req) reason = '現場請求';
    else if (m > (prev.md.get(inc.id) || 0)) reason = 'MAYDAY';
  }
  const sd = st.sday || null;
  const sched = sd && sd.sched && !sd.sched.hide ? sd.sched : null;
  const cur = (sd && sd.cur) || null;
  if (prev && !reason) {
    if (sched && sched !== prev.sched) reason = '特殊日預警';
    else if (cur && cur !== prev.cur) reason = '災害開始';
  }
  prev = { ids, req, md, sched, cur };
  return reason;
}
