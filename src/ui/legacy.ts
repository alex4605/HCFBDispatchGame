// 交接漣漪（見 docs/lore.md）：「老局長」三個字隨時間與玩家作為淡出，世界逐漸改談現任局長
// 只讀取存檔狀態推算，不寫入存檔、不消耗模擬亂數

import { opHash, opVolStrength } from '../opinion/helpers';
import { opRuntime } from '../opinion/types';

declare const NST0: number | undefined;
declare function stnName(si: number): string;

/** 玩家在任內做過、會被局裡記住的事 */
export interface LegacyActs {
  day: number;
  /** 增聘派遣員（開局 1 席） */
  disp: number;
  nurse: number;
  cert: boolean;
  emtp: boolean;
  volTier: number;
  /** 親自戰術指揮結案的次數 */
  tac: number;
  newStn: boolean;
  morale: number;
  /** 連任次數（第幾任） */
  term: number;
  /** 帶便當巡視分隊的累計次數 */
  visits: number;
}

/** 續任模式：局長是以前局裡的高階主管，調到外地後被找回來接任（見 docs/lore.md「續任局長」） */
export function legacyBack(): boolean {
  return opRuntime().S?.mode === 'cont';
}

/** 臨危受命：平行世界的港都，局長從缺多年，沒有老局長這個人（見 docs/PLAN-rescue-mode.md） */
export function legacyRescue(): boolean {
  return opRuntime().S?.mode === 'rescue';
}

/** 臨危受命的重建進度（js/sim/rescue-rebuild.js 的 S.rb） */
export interface RescueActs {
  /** 完成重建的分隊數 */
  stn: number;
  /** 最近完工的分隊與完工日（沒有則為空字串與 0） */
  lastName: string;
  lastDay: number;
  /** 勤指中心換新的完工日，還沒換為 0 */
  ccDay: number;
  /** 分隊全部完成的日子，還沒全部完成為 0 */
  allDay: number;
  /** 還在等重建的分隊之一（每天輪流），沒有則為空字串 */
  waitName: string;
  /** 老商場火警（js/sim/rescue-mall-fire.js）：起火日、派人複查的日子（0 為還沒）、結案日（0 為還沒）、有沒有人沒能出來 */
  mallAt: number;
  mallChk: number;
  mallDay: number;
  mallLost: boolean;
}

export function rescueActs(): RescueActs {
  const rt = opRuntime();
  const S = rt.S;
  const nst0 = typeof NST0 === 'number' ? NST0 : 16;
  const rb = S?.rb;
  const done = rb?.done || {};
  const name = (si: number) => (typeof stnName === 'function' ? stnName(si) : (rt.SPOT?.[si]?.n || '') + '分隊');
  let stn = 0;
  let last = -1;
  const wait: number[] = [];
  for (let si = 0; si < nst0; si++) {
    if (done[si]) {
      stn++;
      if (last < 0 || done[si] >= done[last]) last = si;
    } else if (!rb?.on?.some((x) => x.si === si)) wait.push(si);
  }
  const lastDay = last >= 0 ? done[last] : 0;
  const M = S?.mall;
  return {
    mallAt: M?.at || 0,
    mallChk: M?.chk || 0,
    mallDay: M?.res?.day || 0,
    mallLost: Boolean(M?.res?.lost),
    stn,
    lastName: last >= 0 ? name(last) : '',
    lastDay,
    ccDay: done[-1] || 0,
    allDay: stn >= nst0 ? lastDay : 0,
    waitName: wait.length ? name(wait[(S?.day || 1) % wait.length]) : '',
  };
}

/** 讀出目前的作為（沒有存檔時回傳開局狀態） */
export function legacyActs(): LegacyActs {
  const S = opRuntime().S;
  const nst0 = typeof NST0 === 'number' ? NST0 : 16;
  return {
    day: S?.day || 1,
    disp: S?.cc?.disp ?? 1,
    nurse: S?.cc?.nurse ?? 0,
    cert: Boolean(S?.cert?.lastOpen),
    emtp: Boolean(S?.hr?.emtp && S.hr.emtp !== 'keep'),
    volTier: S ? opVolStrength().tier : 0,
    tac: S?.stats?.tot?.tac || 0,
    newStn: (S?.nst || nst0) > nst0,
    morale: S?.hr?.morale ?? 70,
    term: S?.term?.n || 1,
    visits: S?.visit?.tot || 0,
  };
}

/**
 * 世界談論現任局長的程度（0 = 大家還在講老局長，1 = 說到「局長」就是你）
 * 時間佔一半（約 50 天走完），另一半看作為：每做一件會被記住的事 +0.1；連任後直接是 1
 */
export function legacyShift(a: LegacyActs = legacyActs()): number {
  // 沒有老局長的世界：不談「老局長時代」，一律用現任局長的說法
  if (a.term >= 2 || legacyRescue()) return 1;
  const time = Math.min(1, Math.max(0, (a.day - 1) / 50)) * 0.5;
  const deeds = [
    a.disp >= 2,
    a.disp >= 4,
    a.nurse >= 1,
    a.cert,
    a.emtp,
    a.volTier >= 1,
    a.tac >= 1,
    a.tac >= 5,
    a.newStn,
    a.visits >= 5,
  ].filter(Boolean).length;
  return Math.min(1, time + Math.min(0.5, deeds * 0.1));
}

/** 這一則要用現任局長的說法嗎？依 shift 機率決定，同一個 seed 結果固定 */
export function legacyNew(shift: number, seed: string): boolean {
  return opHash('lg|' + seed) / 4294967296 < shift;
}
