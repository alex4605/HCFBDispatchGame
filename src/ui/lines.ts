// 台詞的出現條件（見 docs/lore.md「台詞怎麼寫條件」）：每一句自己帶條件，統一在這裡判斷與挑選
// 只讀狀態、不寫入存檔、不消耗模擬亂數；同一天、同一個種子挑到的句子固定

import type { DutyVoice } from '../opinion/duty';
import { opRuntime } from '../opinion/types';
import { legacyActs, legacyNew, legacyShift, rescueActs } from './legacy';
import type { LegacyActs, RescueActs } from './legacy';
import { traitFacts } from './trait-facts';
import type { TraitFacts } from './trait-facts';

declare function hrVoice(): DutyVoice;

export type GameMode = 'new' | 'cont' | 'rescue';

/** 數值條件：單一數字是剛好等於；[下限, 上限] 含下限、不含上限，省略上限就是以上 */
export type LineRange = number | readonly [min: number, max?: number];

/** 判斷台詞時看得到的狀態 */
export interface LineCtx {
  mode: GameMode;
  /** 局長的體質；沒有體質（含舊存檔）是空字串 */
  trait: string;
  day: number;
  /** 交接漣漪：0 還在談老局長，1 說到局長就是玩家 */
  shift: number;
  /** 玩家做過的事 */
  a: LegacyActs;
  /** 臨危受命的重建進度 */
  r: RescueActs;
  /** 體質的進度 */
  tr: TraitFacts;
  /** 勤休、健康與待遇的現況（js/sim/hr-voice.js） */
  hr: DutyVoice;
}

/** 出現條件：每一項都可以省略，省略就是不限；有寫的要全部符合 */
export interface LineCond {
  mode?: GameMode | readonly GameMode[];
  /** 體質的台詞在有人受傷或死亡的那兩天一律不出現 */
  trait?: string | readonly string[];
  day?: LineRange;
  /** 玩家做過的事（legacyActs 的欄位）：數字用範圍，是非題用 true／false */
  act?: { readonly [K in keyof LegacyActs]?: LegacyActs[K] extends boolean ? boolean : LineRange };
  /** 交接漣漪的範圍 */
  shift?: LineRange;
  /** 隨交接漣漪淡出（old）或浮現（now）的話題，內容是雜湊種子 */
  old?: string;
  now?: string;
  /** 上面寫不出來的條件（例如完工後幾天內） */
  on?: (x: LineCtx) => boolean;
}

/** 一則台詞：條件加內容；內容要帶入數字或名稱時寫成函式 */
export type Line<T> = LineCond & { t: T | ((x: LineCtx) => T) };

/** 目前的狀態；可以指定要問第幾天 */
export function lineCtx(day?: number): LineCtx {
  const S = opRuntime().S;
  const a = legacyActs();
  const m = S?.mode;
  return {
    mode: m === 'cont' || m === 'rescue' ? m : 'new',
    trait: S?.trait || '',
    day: day ?? a.day,
    shift: legacyShift(a),
    a,
    r: rescueActs(),
    tr: traitFacts(day ?? a.day),
    hr: hrVoice(),
  };
}

/** 發生後 n 天內（含當天）；d 是發生日，還沒發生是 0 */
export const lineSince = (x: LineCtx, d: number, n: number): boolean => d > 0 && x.day >= d && x.day - d <= n;

const has = <T>(c: T | readonly T[], v: T): boolean => (Array.isArray(c) ? c.includes(v) : c === v);

function within(c: LineRange, v: number): boolean {
  if (typeof c === 'number') return v === c;
  return v >= c[0] && (c[1] === undefined || v < c[1]);
}

/** 條件是否全部符合 */
export function lineOk(c: LineCond, x: LineCtx): boolean {
  if (c.mode !== undefined && !has(c.mode, x.mode)) return false;
  if (c.trait !== undefined && (x.tr.hush || !has(c.trait, x.trait))) return false;
  if (c.day !== undefined && !within(c.day, x.day)) return false;
  if (c.shift !== undefined && !within(c.shift, x.shift)) return false;
  for (const k in c.act) {
    const want = c.act[k as keyof LegacyActs] as boolean | LineRange;
    const v = x.a[k as keyof LegacyActs];
    if (typeof want === 'boolean' ? v !== want : !within(want, v as number)) return false;
  }
  if (c.old && legacyNew(x.shift, c.old + '|' + x.day)) return false;
  if (c.now && !legacyNew(x.shift, c.now + '|' + x.day)) return false;
  return !c.on || c.on(x);
}

const text = <T>(l: Line<T>, x: LineCtx): T => (typeof l.t === 'function' ? (l.t as (x: LineCtx) => T)(x) : l.t);

/** 符合條件的全部台詞，照原本的順序 */
export function lineAll<T>(ls: readonly Line<T>[], x: LineCtx = lineCtx()): T[] {
  return ls.filter((l) => lineOk(l, x)).map((l) => text(l, x));
}

/** 第一則符合條件的台詞（越特別的寫越前面，通用的放最後）；都不符合回傳 undefined */
export function lineFirst<T>(ls: readonly Line<T>[], x: LineCtx = lineCtx()): T | undefined {
  const l = ls.find((v) => lineOk(v, x));
  return l && text(l, x);
}

/** 整組共用的條件，每則自己寫的優先 */
export function lineGroup<L extends LineCond>(c: LineCond, ls: readonly L[]): L[] {
  return ls.map((l) => ({ ...c, ...l }));
}

/** 「第幾天說什麼」的對照表 → 台詞 */
export function lineDays<T>(c: LineCond, days: Readonly<Record<number, T>>): Line<T>[] {
  return Object.keys(days).map((d) => ({ ...c, day: +d, t: days[+d] }));
}
