// 各案件類型的現場貼文：每種案件的說法不同，沒有列在這裡的才用 incidents.ts 的通用說法
// 自殺防治、精神急症、自傷與死亡案件只寫「請不要圍觀」與求助資訊，不描述細節
import type { OpMood } from './types';
import { FIRE_KIND_ROWS } from './corpus-kinds-fire';
import { RESCUE_KIND_ROWS } from './corpus-kinds-rescue';

export interface OpKindVars {
  /** 地點 */
  ad: string;
  /** 案件名稱 */
  nm: string;
  /** 這個時段出門買什麼 */
  meal: string;
  /** 半夜／大白天 */
  when: string;
}

export interface OpKindRow {
  ks: readonly string[];
  mood?: OpMood;
  pool: (v: OpKindVars) => string[];
}

const BY_KIND = new Map([...FIRE_KIND_ROWS, ...RESCUE_KIND_ROWS].flatMap((r) => r.ks.map((k) => [k, r] as const)));

/** 這種案件專屬的貼文與語氣；沒有則回傳 null */
export function opKindPosts(k: string, v: OpKindVars): { pool: string[]; mood?: OpMood } | null {
  const r = BY_KIND.get(k);
  return r ? { pool: r.pool(v), mood: r.mood } : null;
}
