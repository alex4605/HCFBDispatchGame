// 體質的進度（js/sim/trait.js 的 S.tr）整理成台詞看得懂的樣子；只讀狀態

import { opRuntime } from '../opinion/types';

declare function stnName(si: number): string;

export interface TraitFacts {
  /** 三把火：已經燒完幾把、最後一把哪天、有幾把沒處理好 */
  out: number;
  last: number;
  bad: number;
  /** 人形鳳梨：最近旺起來的分隊、哪一天、是不是沒巡視自己旺的 */
  pine: string;
  pineDay: number;
  self: boolean;
  /** 墨菲、火、水屬性：處理好的件數、最近一件叫什麼（日子是 last）、墨菲處理過幾類 */
  n: number;
  nm: string;
  fam: number;
  /** 英雄、鳳凰之子女、救護出身、民力無窮：觀感到第幾階段（0～2）、哪天到的；只靠義消的火場數 */
  up: number;
  upDay: number;
  solo: number;
  /** 剛有人受傷、死亡或大案沒救成：不開體質的玩笑 */
  hush: boolean;
}

export function traitFacts(day: number): TraitFacts {
  const S = opRuntime().S;
  const T = S?.tr;
  const p = T?.pine?.at(-1);
  const near = (d?: number): boolean => !!d && day >= d && day - d <= 1;
  const lod = [...(S?.lod?.cases || []), ...(S?.lod?.hist || [])];
  return {
    out: (T?.ok || 0) + (T?.bad || 0),
    last: T?.last || 0,
    bad: T?.bad || 0,
    pine: p ? stnName(p.si) : '',
    pineDay: p?.day || 0,
    self: !!p?.self,
    n: T?.n || 0,
    nm: T?.nm || '',
    fam: T?.fam?.length || 0,
    up: T?.up || 0,
    upDay: T?.upDay || 0,
    solo: T?.solo || 0,
    hush: near(T?.sad) || lod.some((c) => near(c.day)) || (!!S?.mall?.res?.lost && near(S.mall.res.day)),
  };
}
