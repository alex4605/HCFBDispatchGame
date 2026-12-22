// 指揮中心下方即時輿情區：動態新聞跑馬燈＋網路即時評論主協調模組（純展示層，不消耗模擬 rng）

import {
  OP_CIVIC_COMMENTS,
  OP_MEDIA_GOOD_COMMENTS,
  OP_SEASON_COMMENTS,
  OP_USERS,
  OP_USERS_BY_CAT,
  OP_VOL_COMMENTS,
} from './corpus-comments';
import { opLoreComment, opLoreNews } from './lore';
import { OP_CIVIC_NEWS, OP_MEDIA_GOOD_NEWS, OP_SEASON_NEWS, OP_VOL_NEWS } from './corpus-news';
import {
  OP_REPLY_POOLS,
  opDispatchIssue,
  opDispatchIssueComment,
  opDispatchIssueNews,
  opFeedAdvance,
  opFeedFill,
  opFeedStep,
  opFollowUpNews,
  opPickReply,
  opWeeklyComment,
  opWeeklyNews,
} from './feed';
import {
  OP_SEASONS,
  opHash,
  opHospBusyCount,
  opIncKind,
  opPickUserForCat,
  opSdayInfo,
  opSeasonKey,
  opShortAddr,
  opTimeOfDay,
  opUnitLabel,
  opUnitRoad,
  opVolStrength,
} from './helpers';
import {
  opIncidentComment,
  opIncidentHeadline,
  opOverdispatchComment,
  opOverdispatchInfo,
  opPioneerComment,
  opRareWorkComment,
  opVehicleSightingComment,
} from './incidents';
import {
  opQuakeFloodComments,
  opResilienceNews,
  opSdayComment,
  opSdayPrepComments,
  opSdayPrepNews,
  opSevereDisasterComment,
} from './incidents-sday';
import {
  opBusyCrewComment,
  opDonationComment,
  opDonationNews,
  opFamilyThanksComment,
  opHospBusyComment,
  opHospBusyNews,
  opEmsAdvNews,
  opEmsAdvComment,
  opMutualAidComment,
  opMutualAidNews,
  opNewStationComment,
  opNewStationNews,
  opPickCivicComments,
  opPickCivicNews,
  opPickMediaGoodComment,
  opPickMediaGoodNews,
  opPickVolComment,
  opPickVolNews,
} from './social';
import { opPlayerComment, opPlayerNews } from './player';
export { opPlayerComment, opPlayerNews };
import { opCommunityComment, opFanpageComment, opPlayerMoreComment } from './player-more';
import {
  opEsc,
  opRuntime,
  registerOpinionHost,
  type OpComment,
  type OpFeedCard,
  type OpReply,
  type OpHeadline,
  type OpIncidentLike,
  type OpKindLike,
  type OpMode,
  type OpOpinionStore,
  type OpStateAnalysis,
} from './types';

export {
  OP_USERS,
  OP_USERS_BY_CAT,
  OP_CIVIC_NEWS,
  OP_CIVIC_COMMENTS,
  OP_MEDIA_GOOD_NEWS,
  OP_MEDIA_GOOD_COMMENTS,
  OP_VOL_NEWS,
  OP_VOL_COMMENTS,
  OP_SEASON_NEWS,
  OP_SEASON_COMMENTS,
  OP_SEASONS,
  opHash,
  opTimeOfDay,
  opSeasonKey,
  opSdayInfo,
  opShortAddr,
  opIncKind,
  opPickUserForCat,
  opUnitLabel,
  opUnitRoad,
  opVolStrength,
  opHospBusyCount,
  opOverdispatchInfo,
  opOverdispatchComment,
  opPioneerComment,
  opQuakeFloodComments,
  opRareWorkComment,
  opResilienceNews,
  opIncidentHeadline,
  opIncidentComment,
  opSdayComment,
  opSdayPrepNews,
  opSdayPrepComments,
  opSevereDisasterComment,
  opVehicleSightingComment,
  opPickCivicNews,
  opPickCivicComments,
  opPickMediaGoodNews,
  opPickMediaGoodComment,
  opPickVolNews,
  opPickVolComment,
  opFamilyThanksComment,
  opDonationNews,
  opDonationComment,
  opMutualAidNews,
  opMutualAidComment,
  opHospBusyNews,
  opEmsAdvNews,
  opEmsAdvComment,
  opHospBusyComment,
  opBusyCrewComment,
  opNewStationNews,
  opNewStationComment,
  OP_REPLY_POOLS,
  opPickReply,
  registerOpinionHost,
};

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
    const catKind = /collapse|gasblast|terror|airlanding|derail|mci|skyscraper/.test(k);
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

/** 產生即時新聞跑馬燈項目（平時約 8 成無關日常新聞，重大災情／特殊日／出包時洗版聚焦） */
export function opinionHeadlines(): OpHeadline[] {
  const rt = opRuntime();
  const S = rt.S;
  if (!S) return [];
  const st = opAnalyzeState();
  const tod = opTimeOfDay();
  const newsSlot = Math.floor((S.t || 0) / 32);
  const fireItems: OpHeadline[] = [];

  // 1. 特殊日頭條（已啟用或預警中，含整備開設／機具預置新聞與逼近漸進升溫）
  let sdayPrepHeadlines: OpHeadline[] = [];
  if (st.sday) {
    sdayPrepHeadlines = opSdayPrepNews(st.sday, newsSlot);
    if (st.sday.active) {
      const quakeFresh = st.sday.k === 'quake' && st.sday.elapsedSec <= 45;
      const sdayNewsMap: Record<string, string> = {
        quake: quakeFresh
          ? '港都剛剛發生顯著有感地震！請市民立即趴下、掩護、穩住，遠離吊掛物並防範餘震'
          : `「${st.sday.name}」發生，多處傳出晃動災情，請保持冷靜檢查瓦斯並向家人報平安`,
        typhoon: `「${st.sday.name}」暴風圈籠罩港都，風雨持續增強，沒必要別出門`,
        rain: `「${st.sday.name}」持續強降雨，多處低窪與地下道積水警戒，經過請改道勿硬闖`,
        resilience: `「${st.sday.name}」登場，手機防空警報響起、市區進行疏散演練，聽到警報請靠邊停車`,
        outage: `「${st.sday.name}」造成多處號誌熄滅、電梯傳出受困，過路口請放慢並禮讓`,
        wildfire: `「${st.sday.name}」山區火勢與濃煙擴大，請山邊住戶緊閉門窗並留意疏散通知`,
      };
      fireItems.push({
        tag: st.sday.k === 'resilience' ? '演習快訊' : quakeFresh ? '地震快訊' : '防災快訊',
        lv: 'crit',
        text: sdayNewsMap[st.sday.k] || `「${st.sday.name}」應變中心開設，各分隊加派人手，沒事別往危險區域跑`,
      });
    } else if (st.sday.warn && st.sday.k !== 'quake') {
      const near = st.sday.approach >= 0.55;
      const warnText =
        st.sday.k === 'resilience'
          ? near
            ? `「${st.sday.name}」即將正式展開，屆時全區發送細胞廣播並淨空道路，請市民配合引導`
            : `「${st.sday.name}」預告登場，屆時手機會響細胞廣播警報，先跟家人說一聲免得嚇到`
          : st.sday.k === 'typhoon'
            ? near
              ? `「${st.sday.name}」暴風圈逼近港都，賣場湧現防颱採買潮，晚間是否停班停課成焦點`
              : `「${st.sday.name}」逐漸接近港都海域，路徑仍有變數，陽台雜物跟排水孔先整理好`
            : near
              ? `「${st.sday.name}」迫近港都，各單位人車已就定位，這幾天能不出門就別出門`
              : `「${st.sday.name}」即將來襲，手電筒、飲水跟行動電源先備好`;
      fireItems.push({
        tag: st.sday.k === 'resilience' ? '演習預告' : near ? '逼近警戒' : '防災預警',
        lv: near ? 'crit' : 'warn',
        text: warnText,
      });
    }
    if (st.sday.k === 'resilience') {
      for (const rh of opResilienceNews(st.sday, newsSlot)) {
        fireItems.push(rh);
      }
    }
    for (const ph of sdayPrepHeadlines) {
      fireItems.push(ph);
    }
    if (st.sday.warn && st.sday.k !== 'quake' && st.sday.approach >= 0.7 && fireItems.length < 3) {
      const extraApproachMap: Record<string, string> = {
        typhoon: `「${st.sday.name}」倒數逼近，市場蔬菜跟泡麵被搶購一空，抽水機與沙包陸續送往低窪區`,
        rain: `「${st.sday.name}」雨帶即將壓境，地下道與低窪路段加強巡查，積水路段千萬別硬闖`,
        resilience: `「${st.sday.name}」即將開始，屆時主要幹道暫停通行，要出門的請錯開時段`,
        outage: `「${st.sday.name}」即將影響市區，大樓管委會趕著試車發電機，家中有維生器材者請備妥電源`,
        wildfire: `「${st.sday.name}」高溫乾燥又起陣風，山區加強巡邏，上山請勿用火`,
      };
      fireItems.push({
        tag: '最新動態',
        lv: 'warn',
        text: extraApproachMap[st.sday.k] || `「${st.sday.name}」即將影響港都，出門前先看一下最新消息`,
      });
    }
  }

  // 2. 進行中案件頭條（依模式決定篇幅；平時一般小救護／公務不搶新聞版面）
  if (st.mode === 'crisis') {
    const cap = st.sday && st.sday.active ? 2 : 3;
    const picks = st.active.filter((x) => x.notable || x.major).slice(0, cap);
    for (const item of picks) fireItems.push(opIncidentHeadline(item));
  } else if (st.mode === 'local') {
    const picks = st.active.filter((x) => x.notable).slice(0, 1);
    for (const item of picks) fireItems.push(opIncidentHeadline(item));
  } else if (st.active.length) {
    const top = st.active.find((x) => x.kind !== 'duty');
    if (top && opHash(`calm_hl|${newsSlot}|${S.day || 1}`) % 3 === 0) {
      fireItems.push(opIncidentHeadline(top));
    }
  }

  // 2.2 過度誇張派遣引發街頭側目快訊／跨縣市支援快訊／急診壅塞提醒
  const od = opOverdispatchInfo(st.active);
  if (od && od.cnt >= 5 && fireItems.length < 3) {
    const adOd = opShortAddr(od.item.inc.addr, false);
    const nmOd = od.item.inc.nm || od.item.Kd?.n || '狀況';
    fireItems.push({
      tag: '街頭焦點',
      lv: 'info',
      incId: od.item.inc.id,
      overdispatch: 1,
      text: `${adOd}一起「${nmOd}」出動 ${od.cnt} 輛車，整排停在路邊讓路人看傻眼，周邊車流回堵`,
    });
  }
  const dpIss = opDispatchIssue(OPINION, st.active);
  if (dpIss && fireItems.length < 3) fireItems.push(opDispatchIssueNews(dpIss));
  const maNews = opMutualAidNews(newsSlot);
  if (maNews && fireItems.length < 3) fireItems.push(maNews);
  const hbNews = opHospBusyNews();
  if (hbNews && fireItems.length < 3) fireItems.push(hbNews);
  const advNews = opEmsAdvNews();
  if (advNews && fireItems.length < 3) fireItems.push(advNews);

  // 2.5 嚴重災害期間補上災情互助與官方捐款／物資提醒
  if (st.severe && fireItems.length < 4) {
    fireItems.push({
      tag: '災情匯整',
      lv: 'crit',
      text: '多處傳出災情，請先向家人報平安；想捐款或捐物資請認明官方帳號，小心詐騙',
    });
  }

  // 3. 近期逾時爭議或重大結案
  if (st.recentTimeout) {
    fireItems.push({
      tag: '地方關切',
      lv: 'crit',
      text: `${st.recentTimeout.addr}「${st.recentTimeout.name}」等太久才有車到，民眾要求消防局檢討調度`,
    });
  } else if (st.recentMajorClose && fireItems.length < 2) {
    fireItems.push({
      tag: '後續',
      lv: 'good',
      text: `${st.recentMajorClose.addr}「${st.recentMajorClose.name}」處理完畢，現場解除管制`,
    });
  }

  // 3.5 跨天延續：每週第一天的上週回顧，或前一天案件的後續報導（只在當天前段出現；不佔消防新聞配額，改占一則日常新聞位置）
  const day = S.day || 1;
  const dayLen = typeof rt.DAY_LEN === 'number' && rt.DAY_LEN > 0 ? rt.DAY_LEN : 360;
  const dayFrac = ((((S.t || 0) % dayLen) + dayLen) % dayLen) / dayLen;
  let xdayItem: OpHeadline | null = null;
  if (dayFrac < 0.6 && opHash(`xday|${newsSlot}|${day}`) % 2 === 0) {
    xdayItem = opWeeklyNews(OPINION, day) || opFollowUpNews(OPINION, day, newsSlot);
  }

  // 4. 媒體信任度／評鑑危機、民間捐車、新分隊啟用、正面專題、知名義消人物專訪或嚴重路況
  if (st.lowMed && st.med !== null && fireItems.length < 4) {
    fireItems.push({
      tag: '媒體關注',
      lv: 'warn',
      text: '消防局近日幾起案件處理遭媒體連番追問，外界要求說清楚',
    });
  } else if (st.lowRep && fireItems.length < 4) {
    fireItems.push({
      tag: '地方焦點',
      lv: 'warn',
      text: '市民對消防局觀感下滑，網路抱怨出勤太慢、現場處置看不懂',
    });
  } else if (!fireItems.length || (st.mode === 'local' && fireItems.length < 2)) {
    const donItem = opDonationNews(st, newsSlot);
    const plItem = opPlayerNews(st, OPINION.hist, newsSlot);
    if (plItem && plItem.hot) {
      delete plItem.hot;
      fireItems.push(plItem);
    } else if (donItem) {
      fireItems.push(donItem);
    } else {
      const mediaGood = opPickMediaGoodNews(st, newsSlot);
      // 背景故事新聞（見 docs/lore.md）讓位給媒體正面報導
      const posPool = [
        opNewStationNews(st, newsSlot),
        mediaGood,
        opPickVolNews(st, newsSlot),
        mediaGood ? null : opLoreNews(newsSlot),
        plItem,
      ].filter((x): x is OpHeadline => Boolean(x));
      if (posPool.length) {
        fireItems.push(posPool[(newsSlot + (S.day || 1)) % posPool.length]);
      }
    }
  }
  if (fireItems.length < (st.mode === 'crisis' ? 4 : 1) && typeof rt.trafficHudSummary === 'function') {
    const tr = rt.trafficHudSummary();
    if (tr && (tr.jamCount >= 3 || tr.congestedPct >= 42)) {
      fireItems.push({
        tag: '交通快報',
        lv: 'warn',
        text: `市區${tr.label}，多處路段回堵，聽到警笛請靠邊讓一下`,
      });
    }
  }

  // 5. 依模式配置「無關日常新聞」與「消防相關新聞」配額（總長維持 6 則，平時約 83%～100% 無關日常）
  const totalSlots = 6;
  const sdayWarmCap = st.sday && st.sday.warn ? (st.sday.approach >= 0.7 || sdayPrepHeadlines.length >= 2 ? 3 : 2) : 0;
  const maxFire = st.mode === 'crisis' ? 4 : Math.max(sdayWarmCap, st.mode === 'local' ? 2 : 1);
  const keptFire = fireItems.slice(0, maxFire);
  const civicCount = Math.max(2, totalSlots - keptFire.length);
  const civicItems = opPickCivicNews(civicCount, newsSlot, tod);

  let out: OpHeadline[];
  if (st.mode === 'crisis') {
    out = keptFire.concat(civicItems).slice(0, totalSlots);
  } else {
    out = civicItems.slice();
    if (keptFire.length >= 1) out.splice(Math.min(1, out.length), 0, keptFire[0]);
    if (keptFire.length >= 2) out.splice(Math.min(3, out.length), 0, keptFire[1]);
    if (keptFire.length >= 3) out.splice(Math.min(5, out.length), 0, keptFire[2]);
    out = out.slice(0, totalSlots);
  }
  if (xdayItem && !(st.severe || (st.sday && st.sday.active))) {
    for (let i = out.length - 1; i >= 0; i--) {
      if (out[i].civic) {
        out[i] = xdayItem;
        break;
      }
    }
  }
  return out;
}

/** 產生 4 則貼近台灣社群風格的網路即時評論（平時約 8 成無關日常吐槽，穿插目擊／正面口碑，重大災情湧現報平安與捐款文） */
export function opinionComments(slotOverride?: number): OpComment[] {
  const S = opRuntime().S;
  if (!S) return [];
  const st = opAnalyzeState();
  const tod = opTimeOfDay();
  const slot = typeof slotOverride === 'number' ? slotOverride : Math.floor((S.t || 0) / 16);
  const usedUsers = new Set<string>();
  const fireCards: OpComment[] = [];

  // 0. 地震剛發生瞬間（約 45 秒內）：社群直接全版洗版「地震！」
  if (st.sday && st.sday.active && st.sday.k === 'quake' && st.sday.elapsedSec <= 45) {
    return opQuakeFloodComments(st.sday, slot, usedUsers);
  }

  // 1. 特殊日社群討論（越接近來襲討論數漸進上升，並即時回饋細胞廣播嚇到／義消待命／預置機具）
  let sdayPrepCards: OpComment[] = [];
  if (st.sday) {
    sdayPrepCards = opSdayPrepComments(st.sday, slot, usedUsers);
    for (const pc of sdayPrepCards) fireCards.push(pc);
    if (st.sday.active) {
      fireCards.push(opSdayComment(st.sday, slot, usedUsers, 0));
      if (fireCards.length < 2) fireCards.push(opSdayComment(st.sday, slot, usedUsers, 1));
      if (st.sday.k === 'resilience' && fireCards.length < 3) {
        fireCards.push(opSdayComment(st.sday, slot, usedUsers, 2));
      }
    } else if (st.sday.warn) {
      const app = st.sday.approach;
      if (app >= 0.7) {
        // 迫近倒數：全城熱議即將到來的颱風／特殊日
        fireCards.push(opSdayComment(st.sday, slot, usedUsers, 0));
        if (fireCards.length < 3) fireCards.push(opSdayComment(st.sday, slot, usedUsers, 1));
      } else if (app >= 0.35) {
        // 中期升溫：每輪至少一則討論
        fireCards.push(opSdayComment(st.sday, slot, usedUsers, 0));
      } else if (slot % 2 === 0) {
        // 預警初期：偶爾有人提到
        fireCards.push(opSdayComment(st.sday, slot, usedUsers, 0));
      }
    }
  }

  // 1.5 高互動玩家即時回饋：急救先鋒拿 AED 狂奔／過度誇張派車吐槽／跨縣市支援與特搜出動／特種裝備作業／急診排隊
  const od = opOverdispatchInfo(st.active);
  const pioCard = opPioneerComment(st.active, slot, usedUsers);
  const maCard = opMutualAidComment(slot, usedUsers);
  const rareCard = opRareWorkComment(st.active, slot, usedUsers);
  const hospCard = opHospBusyComment(slot, usedUsers);
  const dpCmtIss = opDispatchIssue(OPINION, st.active);
  if (!st.severe) {
    if (dpCmtIss) fireCards.push(opDispatchIssueComment(dpCmtIss, slot, usedUsers));
    if (maCard && maCard.usarPost) fireCards.unshift(maCard);
    if (pioCard) fireCards.push(pioCard);
    if (od) {
      const odCard = opOverdispatchComment(od, slot, usedUsers);
      if (odCard) fireCards.push(odCard);
    }
    if (maCard && !maCard.usarPost && fireCards.length < 2) fireCards.push(maCard);
    if (rareCard && fireCards.length < 2) fireCards.push(rareCard);
    if (hospCard && fireCards.length < 2) fireCards.push(hospCard);
  }

  // 1.6 現場畫面被拍下轉傳（窗口火煙未射水、臨窗呼救、人員休息、謠言、轉報動保處）
  const vir = opViralComment(slot, usedUsers);
  if (vir) fireCards.unshift(vir);

  // 2. 進行中案件直擊＋路上真實車輛目擊＋重大災情互助／捐款文
  const daySeed = S.day || 1;
  if (st.severe) {
    fireCards.push(opSevereDisasterComment(st, slot, 0, usedUsers));
    fireCards.push(opSevereDisasterComment(st, slot, 1, usedUsers));
    if (fireCards.length < 4 && maCard) fireCards.push(maCard);
    if (fireCards.length < 4 && pioCard) fireCards.push(pioCard);
    if (fireCards.length < 4 && rareCard) fireCards.push(rareCard);
    if (fireCards.length < 4 && st.active.length) {
      fireCards.push(opIncidentComment(st.active[0], slot, 0, usedUsers));
    }
    if (fireCards.length < 4) {
      const sight = opVehicleSightingComment(slot, usedUsers, false);
      if (sight) fireCards.push(sight);
    }
  } else if (st.mode === 'crisis') {
    const picks = st.active.filter((x) => x.major || x.notable).slice(0, 2);
    if (picks.length && fireCards.length < 3) fireCards.push(opIncidentComment(picks[0], slot, 0, usedUsers));
    const sight = opVehicleSightingComment(slot, usedUsers, false);
    if (sight && fireCards.length < 3) fireCards.push(sight);
    if (picks.length > 1 && fireCards.length < 3) fireCards.push(opIncidentComment(picks[1], slot, 1, usedUsers));
  } else if (st.mode === 'local') {
    const picks = st.active.filter((x) => x.notable).slice(0, 1);
    for (let i = 0; i < picks.length && fireCards.length < 2; i++) {
      fireCards.push(opIncidentComment(picks[i], slot, i, usedUsers));
    }
    if (fireCards.length < 2) {
      const plCmt = opPlayerComment(st, OPINION.hist, slot, usedUsers);
      if (plCmt) fireCards.push(plCmt);
    }
    if (fireCards.length < 2) {
      const busyCmt = opBusyCrewComment(slot, usedUsers);
      if (busyCmt) fireCards.push(busyCmt);
    }
    if (fireCards.length < 2) {
      const sight = opVehicleSightingComment(slot, usedUsers, false);
      if (sight) fireCards.push(sight);
    }
  } else if (!fireCards.length) {
    if (st.recentGoodClose) {
      const fthx = opFamilyThanksComment(st.recentGoodClose, slot, usedUsers);
      if (fthx) fireCards.push(fthx);
    }
    if (!fireCards.length) {
      const plCmt = opPlayerComment(st, OPINION.hist, slot, usedUsers);
      if (plCmt && (opHash(`pl_gate|${slot}|${daySeed}`) >>> 9) % 2 === 0) fireCards.push(plCmt);
    }
    if (!fireCards.length && slot % 3 === 0) {
      const wkCmt = opWeeklyComment(OPINION, daySeed, slot, usedUsers);
      if (wkCmt) fireCards.push(wkCmt);
    }
    if (!fireCards.length) {
      const donCmt = opDonationComment(st, slot, usedUsers);
      if (donCmt) fireCards.push(donCmt);
    }
    if (!fireCards.length) {
      const busyCmt = opBusyCrewComment(slot, usedUsers);
      if (busyCmt) fireCards.push(busyCmt);
    }
    if (!fireCards.length) {
      const roll = opHash(`calm_mix|${slot}|${daySeed}`) % 10;
      const sight = roll < 5 ? opVehicleSightingComment(slot, usedUsers, roll < 2) : null;
      if (sight) {
        fireCards.push(sight);
      } else if (st.active.length) {
        const top = st.active.find((x) => x.kind !== 'duty');
        if (top && roll % 2 === 0) fireCards.push(opIncidentComment(top, slot, 0, usedUsers));
      }
    }
    if (!fireCards.length) {
      const mediaGoodCmt = opPickMediaGoodComment(st, slot, usedUsers);
      const posPool = [
        opNewStationComment(st, slot, usedUsers),
        mediaGoodCmt,
        opPickVolComment(st, slot, usedUsers),
        opFanpageComment(slot),
        opCommunityComment(slot),
        opPlayerMoreComment(OPINION.hist, slot, usedUsers),
        mediaGoodCmt ? null : opLoreComment(slot, usedUsers),
      ].filter((x): x is OpComment => Boolean(x));
      if (posPool.length) {
        fireCards.push(posPool[(slot + daySeed) % posPool.length]);
      }
    }
  }

  // 3. 逾時出包／低評鑑檢討 或 家屬感謝／重大結案回饋
  if (st.recentTimeout && fireCards.length < 3) {
    const h0 = st.recentTimeout;
    const pool = [
      `${h0.addr}那件${h0.name}車很晚才到欸，人手真的不夠嗎 QQ`,
      `新聞說${h0.addr}等很久，這種狀況真的會出人命`,
      '剛才是不是案子全擠在一起？分隊車都派光了吧',
    ];
    const [src, user] = opPickUserForCat('fire', `ht|${h0.t}|${slot}`, usedUsers);
    fireCards.push({ src, user, mood: 'neg', text: pool[opHash(`htp|${h0.t}|${slot}`) % pool.length], incId: 0 });
  } else if ((st.lowRep || st.lowMed) && fireCards.length < 3) {
    const pool = [
      '最近消防局上新聞好幾次，到底是車不夠還是人力吃緊 ><',
      '這幾天新聞一直在討論出勤速度，指揮調度壓力應該超大',
      '基層跑來跑去一定很累，希望上面趕快補齊裝備跟人手 QQ',
    ];
    const [src, user] = opPickUserForCat('fire', `lrep|${slot}`, usedUsers);
    fireCards.push({ src, user, mood: 'neg', text: pool[opHash(`lrp|${slot}`) % pool.length], incId: 0 });
  } else if (fireCards.length < 3 && !fireCards.some((c) => c.familyThanks) && opEmsAdvComment(slot, usedUsers)) {
    const adv = opEmsAdvComment(slot, usedUsers);
    if (adv) fireCards.push(adv);
  } else if (
    st.recentGoodClose &&
    !fireCards.some((c) => c.familyThanks) &&
    fireCards.length < (st.mode === 'local' ? 2 : 1)
  ) {
    const fthx = opFamilyThanksComment(st.recentGoodClose, slot, usedUsers);
    if (fthx) fireCards.push(fthx);
  } else if (st.recentMajorClose && fireCards.length < (st.mode === 'local' ? 2 : 1)) {
    const h0 = st.recentMajorClose;
    const pool = [
      `${h0.addr}那個${h0.name}處理完了，這次車來得蠻快的 (´▽｀)`,
      `${h0.addr}那邊解除管制了，路終於通了`,
      '看到消防車在收水帶了，應該沒事了，辛苦啦！',
    ];
    const [src, user] = opPickUserForCat('fire', `hc|${h0.t}|${slot}`, usedUsers);
    fireCards.push({ src, user, mood: 'pos', text: pool[opHash(`hcp|${h0.t}|${slot}`) % pool.length], incId: 0 });
  }

  // 4. 依模式決定「無關日常吐槽」占比（平時 3～4 張日常卡，特殊日迫近漸進升溫，重大災害時全版關心災情與報平安）
  const hasLiveSpecial = Boolean(od || pioCard || maCard || rareCard || hospCard || dpCmtIss || sdayPrepCards.length);
  const calmSpecialCap = st.mode === 'calm' && hasLiveSpecial ? Math.min(2, fireCards.length) : 1;
  const sdayWarnCap =
    st.sday && st.sday.warn
      ? st.sday.approach >= 0.7 || sdayPrepCards.length >= 2 || (sdayPrepCards.length >= 1 && st.sday.approach >= 0.4)
        ? 3
        : 2
      : 0;
  const maxFireCards = st.severe
    ? 4
    : st.mode === 'crisis'
      ? 3
      : Math.max(sdayWarnCap, st.mode === 'local' ? 2 : calmSpecialCap);
  const keptFire = fireCards.slice(0, maxFireCards);
  const civicNeeded = Math.max(st.severe ? 0 : 1, 4 - keptFire.length);
  const civicCards = opPickCivicComments(civicNeeded, slot, tod, usedUsers);

  if (st.mode === 'crisis' || keptFire.length >= 3) return keptFire.concat(civicCards).slice(0, 4);
  const out = civicCards.slice();
  if (keptFire.length >= 1) out.splice(Math.min(1, out.length), 0, keptFire[0]);
  if (keptFire.length >= 2) out.splice(Math.min(3, out.length), 0, keptFire[1]);
  return out.slice(0, 4);
}

/** 決定跑馬燈狀態燈號顏色（crit 紅／warn 琥珀／ok 綠） */
export function opinionStatusLevel(): 'ok' | 'warn' | 'crit' {
  if (!opRuntime().S) return 'ok';
  const st = opAnalyzeState();
  if (st.mode === 'crisis') return 'crit';
  if (st.mode === 'local') return 'warn';
  return 'ok';
}

export function opinionNewsHTML(items: readonly OpHeadline[]): string {
  const seg = items
    .map((it) => {
      const attrs = it.incId ? ` data-opfocus="${it.incId}" role="button" tabindex="0"` : '';
      return `<span class="op-item op-${it.lv}"${attrs}><em class="op-tag">${opEsc(it.tag)}</em>${opEsc(it.text)}</span>`;
    })
    .join('<span class="op-sep" aria-hidden="true">◆</span>');
  const chars = items.reduce((a, x) => a + x.text.length + x.tag.length + 4, 0);
  const dur = Math.max(28, Math.min(82, Math.round(chars * 0.32)));
  return (
    `<div class="op-marquee" style="animation-duration:${dur}s"><div class="op-seg">${seg}` +
    `<span class="op-sep" aria-hidden="true">◆</span></div><div class="op-seg" aria-hidden="true">${seg}` +
    '<span class="op-sep">◆</span></div></div>'
  );
}

export function opinionFeedHTML(comments: ReadonlyArray<OpComment & { replies?: OpReply[]; fresh?: boolean }>): string {
  return comments
    .map((c) => {
      const attrs = c.incId ? ` data-opfocus="${c.incId}" title="點擊定位並查看該起案件"` : '';
      // 只顯示最新一則回覆並把本文收成一行，卡片高度固定，不讓地圖跟著跳動
      const rs = c.replies || [];
      const last = rs.length ? rs[rs.length - 1] : null;
      const reps = last
        ? `<div class="op-rep"><span class="op-ruser">↳ ${opEsc(last.user)}</span>${opEsc(last.text)}` +
          (rs.length > 1 ? `<em class="op-rcnt">${rs.length} 則回覆</em>` : '') +
          '</div>'
        : '';
      return (
        `<article class="op-card op-m-${c.mood}${c.incId ? ' is-link' : ''}${c.fresh ? ' op-new' : ''}${last ? ' has-rep' : ''}"${attrs}>` +
        `<div class="op-chd"><span class="op-src">${opEsc(c.src)}</span><span class="op-user">${opEsc(c.user)}</span>` +
        `<i class="op-mdot" aria-hidden="true"></i></div><div class="op-txt">${opEsc(c.text)}</div>${reps}</article>`
      );
    })
    .join('');
}

/** 推進滾動留言動態：依模式每 4～8 遊戲秒推入一則新留言或回覆，開局／讀檔／時間倒流時重新填滿 */
export function opinionFeedTick(): OpFeedCard[] {
  const S = opRuntime().S;
  if (!S) return OPINION.feed;
  const now = S.t || 0;
  const st = opAnalyzeState();
  const step = opFeedStep(st.mode);
  if (!OPINION.feed.length || OPINION.feedT < 0 || now < OPINION.feedT) {
    opFeedFill(OPINION, opinionComments());
    OPINION.feedT = now;
    return OPINION.feed;
  }
  // 長時間未更新（例如收合或暫停後快轉）最多補 2 步，避免一次洗掉整版
  let n = 0;
  while (now - OPINION.feedT >= step && n < 2) {
    OPINION.feedT += step;
    n++;
    const stepIdx = Math.floor(OPINION.feedT / 4);
    const activeIds = new Set((S.inc || []).map((i) => i.id));
    opFeedAdvance(OPINION, stepIdx, S.day || 1, (k) => opinionComments(100000 + k), activeIds);
  }
  if (now - OPINION.feedT >= step) OPINION.feedT = now;
  return OPINION.feed;
}

/** 更新指揮中心下方的輿情區 DOM（跑馬燈與網友評論分開 diff，避免跑馬燈重置跳動） */
export function opinionUpdate(): void {
  const bar = typeof document !== 'undefined' ? document.getElementById('opinionBar') : null;
  if (!bar) return;
  if (!OPINION.built || !bar.querySelector('.op-track')) {
    bar.innerHTML =
      '<div class="op-news">' +
      '<span class="op-live" id="opLive"><i class="op-dot"></i><span>港都即時新聞</span></span>' +
      '<div class="op-track" id="opTrack"></div>' +
      '<button class="op-tog" id="opTog" data-optog="1" title="收合／展開下方網路即時評論">' +
      (OPINION.collapsed ? '展開輿情 ▴' : '收合評論 ▾') +
      '</button>' +
      '</div>' +
      '<div class="op-feed-wrap">' +
      '<div class="op-flbl"><span>網路即時評論</span><small>港都社群監測</small></div>' +
      '<div class="op-feed" id="opFeed"></div>' +
      '</div>';
    OPINION.built = true;
    OPINION.newsKey = '';
    OPINION.feedKey = '';
  }
  bar.classList.toggle('collapsed', OPINION.collapsed);
  const live = document.getElementById('opLive');
  if (live) {
    live.dataset.lv = opinionStatusLevel();
  }
  const tog = document.getElementById('opTog');
  if (tog) {
    const lbl = OPINION.collapsed ? '展開輿情 ▴' : '收合評論 ▾';
    if (tog.textContent !== lbl) tog.textContent = lbl;
  }

  const headlines = opinionHeadlines();
  const nk = headlines.map((h) => `${h.tag}:${h.lv}:${h.text}`).join('|');
  if (nk !== OPINION.newsKey) {
    OPINION.newsKey = nk;
    const tr = document.getElementById('opTrack');
    if (tr) tr.innerHTML = opinionNewsHTML(headlines);
  }

  const comments = opinionFeedTick();
  if (!OPINION.collapsed) {
    const fk = comments.map((c) => `${c.fid}:${c.user}:${c.replies.length}`).join('|');
    if (fk !== OPINION.feedKey) {
      OPINION.feedKey = fk;
      const fd = document.getElementById('opFeed');
      if (fd) fd.innerHTML = opinionFeedHTML(comments);
    }
  }
}

/** 收合／展開網路即時評論列（保留跑馬燈並重算畫布尺寸） */
export function opinionToggle(): void {
  OPINION.collapsed = !OPINION.collapsed;
  opinionUpdate();
  const resize = opRuntime().size;
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => {
      const fn = opRuntime().size;
      if (typeof fn === 'function') fn();
    });
  } else if (typeof resize === 'function') {
    resize();
  }
}

const OP_VIRAL_POOL: Readonly<Record<string, readonly string[]>> = {
  win: [
    '直播中：{a}那間窗戶一直冒火，消防車都到了怎麼還不射水？？',
    '{a}現場好多人在拍，窗戶火都噴出來了，水線還在拉，急死人',
    '有人知道{a}為什麼消防隊到了還不灑水嗎？看得好焦慮',
  ],
  civ: ['{a}有人在窗邊一直揮手喊救命，拜託快點上去救人 QQ', '剛剛經過{a}，樓上窗口有人在呼救，雲梯車到底在哪'],
  rest: ['{a}現場一堆消防員坐在旁邊休息？裡面不是還在燒嗎', '拍到{a}好多消防員站著沒動，是在等什麼？（不懂就問）'],
  rumor: [
    '聽說{a}那邊死了好幾個人，官方怎麼都不說話？',
    '{a}的影片被剪成「消防隊見死不救」在轉，有沒有人知道實際狀況',
    '記者都在{a}外面等，消防局連個說明都沒有，難怪謠言滿天飛',
  ],
  refer: ['打 119 說家裡有蛇，結果叫我自己找動保處？？消防局不是什麼都管嗎', '119 說我這個不算緊急不派車…真的很無言'],
};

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

/** 最近 200 秒內被轉傳的現場畫面，產出一則負面貼文 */
function opViralComment(slot: number, usedUsers: Set<string>): OpComment | null {
  const S = opRuntime().S;
  const now = S?.t || 0;
  const v = (OPINION.viral || []).find((x) => now - x.t <= 200);
  if (!v) return null;
  const pool = v.pool && v.pool.length ? v.pool : OP_VIRAL_POOL[v.k] || OP_VIRAL_POOL.rumor;
  const text = pool[opHash(`vir|${v.t}|${slot}`) % pool.length].replace(/\{a\}/g, v.addr || '現場');
  const [src, user] = opPickUserForCat('fire', `viru|${v.t}|${slot}`, usedUsers);
  return { src, user, mood: v.pos ? 'pos' : 'neg', text, incId: 0 };
}
