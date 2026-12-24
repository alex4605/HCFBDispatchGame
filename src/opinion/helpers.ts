// 輿情系統共用工具函式：確定性雜湊、時段／季節判定、地址淨化、案類歸類與車型識別（零 rng 消耗）

import { SAY_TALK, sayFits, type SayNow } from '../core/say-when';
import { KIND_SET } from '../data/kind-groups';
import { OP_USERS, OP_USERS_BY_CAT } from './corpus-comments';
import {
  opRuntime,
  type OpIncKind,
  type OpIncidentLike,
  type OpKindLike,
  type OpSdayInfo,
  type OpSeasonKey,
  type OpTimeOfDay,
  type OpUnitLabel,
  type OpUnitLike,
  type OpUserPair,
  type OpVolStrength,
} from './types';

export const OP_SEASONS: readonly OpSeasonKey[] = ['spring', 'summer', 'autumn', 'winter'];

/** 確定性 FNV-1a 字串雜湊（零 rng 消耗） */
export function opHash(s: unknown): number {
  let h = 2166136261 >>> 0;
  const str = String(s || '');
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619) >>> 0;
  return h;
}

/** 依模擬時鐘回傳當前生活時段（morning / day / evening / night） */
export function opTimeOfDay(): OpTimeOfDay {
  // 開局 S.t=0 為清晨 06:00；05–10 morning、10–16 day、16–20 evening、其餘 night
  const rt = opRuntime();
  const dayLen = typeof rt.DAY_LEN === 'number' && rt.DAY_LEN > 0 ? rt.DAY_LEN : 360;
  const t = rt.S?.t || 0;
  const f = (((t % dayLen) + dayLen) % dayLen) / dayLen;
  const h = (6 + f * 24) % 24;
  if (h >= 5 && h < 10) return 'morning';
  if (h >= 10 && h < 16) return 'day';
  if (h >= 16 && h < 20) return 'evening';
  return 'night';
}

/** 此刻的時刻與天氣（給時段規則用） */
export function opSayNow(): SayNow {
  const rt = opRuntime();
  const dayLen = typeof rt.DAY_LEN === 'number' && rt.DAY_LEN > 0 ? rt.DAY_LEN : 360;
  const t = rt.S?.t || 0;
  const k = rt.S?.sday?.cur?.k;
  return {
    h: (6 + ((((t % dayLen) + dayLen) % dayLen) / dayLen) * 24) % 24,
    rain: k === 'rain' || k === 'typhoon',
    wind: k === 'typhoon',
  };
}

/** 這則新聞或貼文此刻說得通（core/say-when.ts） */
export const opFits = (text: string): boolean => sayFits(SAY_TALK, text, opSayNow());

/** 依遊戲天數回傳當前換季鍵（每 7 天輪替一季：spring / summer / autumn / winter） */
export function opSeasonKey(): OpSeasonKey {
  const day = Math.max(1, opRuntime().S?.day || 1);
  return OP_SEASONS[Math.floor((day - 1) / 7) % OP_SEASONS.length];
}

/** 讀取當前特殊日狀態（含整備項目 prep 與預警倒數逼近度 approach 0～1） */
export function opSdayInfo(): OpSdayInfo | null {
  const rt = opRuntime();
  const sday = rt.S?.sday;
  const SDAY = rt.SDAY;
  if (!sday || !SDAY) return null;
  const cur = sday.cur;
  if (cur && SDAY[cur.k]) {
    const nm = typeof rt.sdayName === 'function' ? rt.sdayName(cur.k, cur.lv) : SDAY[cur.k].n;
    const now = rt.S?.t || 0;
    const elapsedSec = typeof cur.t0 === 'number' ? Math.max(0, now - cur.t0) : 999;
    return {
      active: true,
      warn: false,
      k: cur.k,
      lv: cur.lv || 0,
      name: nm,
      prep: cur.prep || {},
      approach: 1,
      elapsedSec,
    };
  }
  const sc = sday.sched;
  if (sc && !sc.hide && SDAY[sc.k]) {
    const nm = typeof rt.sdayName === 'function' ? rt.sdayName(sc.k, sc.lv) : SDAY[sc.k].n;
    const lv = sc.lv || 0;
    const now = rt.S?.t || 0;
    const leadArr = SDAY[sc.k].lead;
    const fallbackLead = Array.isArray(leadArr) ? leadArr[lv] || leadArr[0] || 180 : 180;
    const at = typeof sc.at === 'number' ? sc.at : now + fallbackLead * 0.5;
    const remSec = Math.max(0, at - now);
    const totalLead = typeof sc.ann === 'number' && at > sc.ann ? Math.max(1, at - sc.ann) : Math.max(1, fallbackLead);
    const approach = Math.max(0, Math.min(1, 1 - remSec / totalLead));
    return {
      active: false,
      warn: true,
      k: sc.k,
      lv,
      name: nm,
      prep: sc.prep || {},
      approach,
      elapsedSec: 0,
    };
  }
  return null;
}

/** 精簡並淨化地址顯示（去除冗長括號註記、不截斷在未閉合括號，口語留言避免生硬電桿編號） */
export function opShortAddr(addr: unknown, casual?: boolean): string {
  let s = String(addr || '').trim();
  if (!s) return '市區路段';
  const stripped = s
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (stripped.length >= 3) s = stripped;
  else s = s.replace(/[（()）]/g, '').trim();
  if (casual && /^(?:電桿|電箱|路燈)/.test(s)) return '附近路段';
  const maxLen = casual ? 12 : 16;
  if (s.length > maxLen) {
    s = s.slice(0, maxLen);
    const openIdx = Math.max(s.lastIndexOf('（'), s.lastIndexOf('('));
    if (openIdx >= 2) s = s.slice(0, openIdx);
  }
  s = s.replace(/[（(「『、，：:/／\-\s]+$/, '').trim();
  return s || '市區路段';
}

/** 對外的案名：首車到場確認前，新聞與網友只知道大類，不寫出真正案類（與進線清單的「待確認」一致） */
export function opPublicName(inc: OpIncidentLike, Kd: OpKindLike | null | undefined): string {
  if (inc.rev) return inc.nm || Kd?.n || '突發案件';
  const c = String(Kd?.cls || '');
  return c === '火警' ? '火警通報' : c === '救護' || c === '救助' ? `${c}案件` : '突發案件';
}

/** 依案件代號與屬性精準分類（避免爆裂物、化災、公務誤判為救護案件） */
/** 案件的大分類（決定新聞與貼文的說法）；代碼一律完整比對，避免 cook、collapse 被當成 co */
export function opIncKind(inc: OpIncidentLike | null | undefined, Kd: OpKindLike | null | undefined): OpIncKind {
  const k = String(inc?.k || '');
  const cls = String(Kd?.cls || '');
  const nm = String(inc?.nm || Kd?.n || '');
  if (k === 'hazmat' || /爆裂物|防爆/.test(nm)) return 'eod';
  if (KIND_SET.newsViolence.has(k)) return 'viol';
  if (KIND_SET.newsChem.has(k)) return 'chem';
  if (cls === '火警' || Boolean(Kd?.w)) return 'fire';
  if (inc?.pm?.ohca) return 'ohca';
  if (cls === '救助') return 'rescue';
  if (KIND_SET.newsUtility.has(k)) return 'util';
  if (cls === '公務' || KIND_SET.newsDuty.has(k)) return 'duty';
  if (cls === '救護' || inc?.pm?.cc !== undefined) return 'ems';
  return 'other';
}

/** 依話題類別選擇最貼切的社群與帳號，並避免與既有清單撞名 */
export function opPickUserForCat(cat: string, seed: string, usedUsers?: Set<string>): OpUserPair {
  const mapped = OP_USERS_BY_CAT[cat];
  const pool = mapped && mapped.length ? mapped : OP_USERS;
  const base = opHash(seed) % pool.length;
  for (let i = 0; i < pool.length; i++) {
    const pair = pool[(base + i) % pool.length];
    if (!usedUsers || !usedUsers.has(pair[1])) {
      if (usedUsers) usedUsers.add(pair[1]);
      return pair;
    }
  }
  return pool[base];
}

/** 將車輛代碼轉為一般路人看得懂的口語車型稱呼 */
export function opUnitLabel(u: Pick<OpUnitLike, 'code' | 'usar'> | null | undefined): OpUnitLabel {
  const code = String(u?.code || '');
  if (code === '21' || code === '31') return { name: '雲梯車', rare: true, kind: 'ladder' };
  if (code === '51') return { name: '化學災害車', rare: true, kind: 'spec' };
  if (code === '57') return { name: '泡沫消防車', rare: false, kind: 'fire' };
  if (code === '61') return { name: '超大台水庫車', rare: true, kind: 'tanker' };
  if (code === '71') return { name: '救助器材車', rare: false, kind: 'rescue' };
  if (code === '75') return { name: '排煙車', rare: true, kind: 'spec' };
  if (code === '91') return { name: '救護車', rare: false, kind: 'ems' };
  if (code === '95') return { name: '大傷救護巴士', rare: true, kind: 'ems' };
  if (code === '99') return { name: '特搜醫療車', rare: true, kind: 'spec' };
  if (code === '搜' || u?.usar) return { name: '特搜救援車', rare: true, kind: 'spec' };
  if (code === '履') return { name: '載著消防機器人的車', rare: true, kind: 'robot' };
  if (code === '艇') return { name: '拖著橡皮艇的消防車', rare: true, kind: 'boat' };
  if (code === '機') return { name: '螢光黃機場消防車', rare: true, kind: 'arff' };
  if (code === '指') return { name: '行動指揮車', rare: true, kind: 'cmd' };
  if (code === '41' || code === '43' || code === '警') return { name: '消防指揮車', rare: false, kind: 'cmd' };
  if (code === '16') return { name: '小型消防車', rare: false, kind: 'fire' };
  return { name: '消防車', rare: false, kind: 'fire' };
}

/** 查詢移動中車輛當前所在路名（若無明確路名則回退附近路口） */
export function opUnitRoad(u: OpUnitLike | null | undefined): string {
  if (!u || typeof u.x !== 'number' || typeof u.y !== 'number') return '附近路段';
  const onHw = Boolean(u.onHw || (u.path && u.path[0] && u.path[0][2]));
  const roadNameAt = opRuntime().roadNameAt;
  if (typeof roadNameAt === 'function') {
    const raw = roadNameAt(Math.round(u.x), Math.round(u.y), onHw);
    if (raw) {
      const clean = opShortAddr(raw, true);
      if (clean && clean !== '市區路段') return clean;
    }
  }
  return '附近路口';
}

/** 評估義消培育規模與現場活躍度（基線 tier=0，擴編／升級／出勤時升至 tier=1～2） */
export function opVolStrength(): OpVolStrength {
  const S = opRuntime().S;
  let specTot = 0;
  let relSum = 0;
  let profSum = 0;
  let secCnt = 0;
  let baseBuilt = false;
  if (S?.civ) {
    baseBuilt = Boolean(S.civ.baseBuilt);
    const secs = S.civ.sectors;
    if (secs) {
      for (const key of ['urban', 'rural']) {
        const sec = secs[key];
        if (!sec) continue;
        secCnt++;
        relSum += sec.rel || 0;
        profSum += sec.prof || 0;
        if (sec.specs) {
          specTot += (sec.specs.ems || 0) + (sec.specs.resc || 0) + (sec.specs.log || 0);
        }
      }
    }
  }
  const activeVolUnits = Array.isArray(S?.units) ? S.units.filter((u) => u && u.volG).length : 0;
  const avgRel = secCnt ? relSum / secCnt : 0;
  const avgProf = secCnt ? profSum / secCnt : 0;
  let tier: 0 | 1 | 2 = 0;
  if (specTot >= 7 || (avgRel >= 76 && avgProf >= 68) || baseBuilt || activeVolUnits >= 2) tier = 2;
  else if (specTot >= 4 || (avgRel >= 66 && avgProf >= 58) || activeVolUnits > 0) tier = 1;
  return { tier };
}

/** 統計同時處於後送／醫院端救護車數量，反映急診壅塞與救護負荷 */
export function opHospBusyCount(): number {
  const units = opRuntime().S?.units;
  if (!Array.isArray(units)) return 0;
  let cnt = 0;
  for (const u of units) {
    if (!u || u.gone) continue;
    if ((u.code === '91' || u.code === '95') && (u.st === 'tx' || u.st === 'hosp')) cnt++;
  }
  return cnt;
}
