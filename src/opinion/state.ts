// 輿情系統的狀態：案件紀錄、被轉傳的現場畫面、目前熱度模式的評估（純展示層，不耗用模擬 rng）
import { KIND_SET } from '../data/kind-groups';
import { opIncKind, opSdayInfo, opShortAddr } from './helpers';
import {
  opRuntime,
  type OpIncidentLike,
  type OpKindLike,
  type OpMode,
  type OpOpinionStore,
  type OpStateAnalysis,
} from './types';

export const OPINION: OpOpinionStore = {
  // 網路即時評論預設收合（只留新聞跑馬燈），玩家按「展開輿情」才顯示
  collapsed: true,
  hist: [],
  arch: [],
  feed: [],
  feedT: -1,
  feedN: 0,
  gates: {},
  newsKey: '',
  feedKey: '',
  built: false,
};

/** 開新局時重置輿情紀錄 */
export function opinionReset(): void {
  OPINION.viral = [];
  OPINION.news = [];
  OPINION.hist.length = 0;
  OPINION.arch.length = 0;
  OPINION.feed.length = 0;
  OPINION.feedT = -1;
  OPINION.gates = {};
  OPINION.newsKey = '';
  OPINION.feedKey = '';
}

/** 記錄案件結案／逾時事件供跑馬燈與網友即時反應 */
export function opinionEvent(
  type: string,
  inc: OpIncidentLike | null | undefined,
  extra?: { pen?: number; rg?: number; [key: string]: unknown } | null,
): void {
  if (!inc || inc.train) return;
  const rt = opRuntime();
  const S = rt.S;
  const Kd: OpKindLike = (rt.KIND && inc.k && rt.KIND[inc.k]) || { n: inc.k || '案件', cls: '其他', lv: 0 };
  const kind = opIncKind(inc, Kd);
  const trap = inc.pm?.trap || 0;
  const pio = inc.pio || 0;
  const leftRatio = inc.max && inc.max > 0 ? (inc.left || 0) / inc.max : 0;
  const pen = extra && typeof extra.pen === 'number' ? extra.pen : 0;
  const rg = extra && typeof extra.rg === 'number' ? extra.rg : 0;
  const ohca = Boolean(inc.pm?.ohca);
  const rosc = Boolean(inc.pm?.ohcaRosc);
  const evtType = String(type || 'close');
  const goodClose =
    evtType === 'close' &&
    !pen &&
    kind !== 'duty' &&
    String(inc.k || '') !== 'hoax' &&
    (rg >= 1.8 || ohca || trap > 0 || leftRatio >= 0.45);
  OPINION.hist.unshift({
    type: evtType,
    t: S?.t || 0,
    day: S?.day || 1,
    name: inc.nm || Kd.n || '案件',
    cls: Kd.cls || '其他',
    k: String(inc.k || ''),
    kind,
    addr: opShortAddr(inc.addr, false),
    lv: Kd.lv || 0,
    ohca,
    rosc,
    trap,
    pio,
    leftRatio,
    pen,
    rg,
    goodClose,
  });
  if (OPINION.hist.length > 10) OPINION.hist.length = 10;
  // 跨天紀錄（隔天後續報導與每週回顧用），保留最近 8 天
  const day = S?.day || 1;
  const h0 = OPINION.hist[0];
  OPINION.arch.push({
    day,
    type: h0.type,
    name: h0.name,
    addr: opShortAddr(inc.addr, true),
    k: h0.k,
    kind: h0.kind,
    lv: h0.lv,
    trap: h0.trap,
    ohca: h0.ohca,
    goodClose: h0.goodClose,
  });
  if (OPINION.arch.length > 40 && OPINION.arch[0].day < day - 8) {
    OPINION.arch = OPINION.arch.filter((a) => a.day >= day - 8);
  }
}

/** 評估當前輿情熱度模式：crisis（重大／特殊日／出包洗版）、local（在地顯眼災情）、calm（平時約 8 成無關日常） */
export function opAnalyzeState(): OpStateAnalysis {
  const rt = opRuntime();
  const S = rt.S || {};
  const sday = opSdayInfo();
  const active = (S.inc || [])
    .filter((i) => !i.train)
    .map((i) => {
      const Kd: OpKindLike = (rt.KIND && i.k && rt.KIND[i.k]) || { n: i.k, cls: '其他', lv: 0 };
      const kind = opIncKind(i, Kd);
      const urg = typeof rt.radioUrgency === 'function' ? rt.radioUrgency(i) : 0;
      const lv = Math.max(Kd.lv || 0, (i.al || 0) | 0);
      const major =
        lv >= 2 ||
        urg >= 2 ||
        kind === 'eod' ||
        kind === 'viol' ||
        (kind === 'fire' && (((i.al || 0) | 0) >= 2 || Boolean(i.pm && (i.pm.trap || 0) > 0)));
      const notable = major || kind === 'fire' || kind === 'chem' || kind === 'ohca' || (kind === 'rescue' && lv >= 1);
      return { inc: i, Kd, kind, urg, lv, major, notable };
    })
    .sort((a, b) => Number(b.major) - Number(a.major) || b.urg - a.urg || b.lv - a.lv || a.inc.id - b.inc.id);

  const now = S.t || 0;
  const recentTimeout = OPINION.hist.find((h) => h.type === 'timeout' && now - h.t <= 260) || null;
  const recentMajorClose =
    OPINION.hist.find((h) => h.type !== 'timeout' && (h.lv >= 1 || h.ohca) && now - h.t <= 180) || null;
  const recentGoodClose = OPINION.hist.find((h) => h.goodClose && now - h.t <= 240) || null;
  const med = S.hz?.rel && typeof S.hz.rel.med === 'number' ? S.hz.rel.med : null;
  const medVal = med !== null ? med : 60;
  // 輿情是民意的可見版本：民意低落時社群一片罵聲；媒體信任低時報導口徑轉負面
  const pubV = S.pub && typeof S.pub.v === 'number' ? S.pub.v : 60;
  const lowRep = pubV < 40;
  const lowMed = med !== null && med <= 30;
  const goodMed = medVal >= 65 && pubV >= 65 && !lowRep && !recentTimeout;
  const hasMajor = active.some((x) => x.major);
  const hasNotable = active.some((x) => x.notable);
  const severeInc = active.some((x) => {
    const al = (x.inc.al || 0) | 0;
    const trap = x.inc.pm?.trap || 0;
    const mci = x.inc.pm?.mci || 0;
    const k = String(x.inc.k || '');
    const catKind = KIND_SET.newsDisaster.has(k);
    // 須達大規模人命威脅／多人受困／大量傷病患，或三級以上極端複合巨災才觸發報平安與捐款文；
    // 一般二級資源回收場、工廠或倉庫火警（無大量受困／傷亡）僅維持火警快訊，不誤觸發捐款潮
    return trap >= 4 || mci >= 6 || (al >= 3 && trap >= 2) || (catKind && (al >= 3 || trap >= 3 || mci >= 4));
  });
  const severeSday = Boolean(
    sday &&
    sday.active &&
    ['quake', 'typhoon', 'rain', 'wildfire'].includes(sday.k) &&
    (sday.lv >= 1 || active.length >= 5),
  );
  const severeMulti = active.filter((x) => ((x.inc.al || 0) | 0) >= 3 || (x.inc.pm?.trap || 0) >= 2).length >= 3;
  // 城鎮韌性演習屬演訓情境，絕不觸發捐款文或官方賑災捐款帳號快訊
  const isResilienceDrill = Boolean(sday && sday.active && sday.k === 'resilience');
  const severe = !isResilienceDrill && Boolean(severeSday || severeInc || severeMulti);

  let mode: OpMode = 'calm';
  if ((sday && sday.active) || hasMajor || recentTimeout || lowRep || lowMed) mode = 'crisis';
  else if (hasNotable || recentMajorClose || (sday && sday.warn)) mode = 'local';

  return {
    mode,
    severe,
    sday,
    active,
    recentTimeout,
    recentMajorClose,
    recentGoodClose,
    med,
    medVal,
    goodMed,
    lowRep,
    lowMed,
  };
}

/** 記錄現場畫面被轉傳（由民意模組在扣分時呼叫） */
export function opinionViral(
  k: string,
  inc?: OpIncidentLike | null,
  post?: { pool?: readonly string[]; pos?: boolean } | null,
): void {
  const S = opRuntime().S;
  const list = OPINION.viral || (OPINION.viral = []);
  list.unshift({
    k,
    t: S?.t || 0,
    addr: inc ? opShortAddr(inc.addr, true) : '',
    name: inc?.nm || '',
    pool: post?.pool,
    pos: post?.pos,
  });
  if (list.length > 8) list.length = 8;
}
