// 新聞跑馬燈：依目前熱度挑選頭條，並以日常新聞補滿
import { opHospNews } from './hospital';
import { opCityNews, opCompNews, opMournNews } from './city-life';
import { opDispatchIssue, opDispatchIssueNews, opFollowUpNews, opWeeklyNews } from './feed';
import { opFits, opHash, opPublicName, opShortAddr, opTimeOfDay } from './helpers';
import { opIncidentHeadline, opOverdispatchInfo } from './incidents';
import { opResilienceNews, opSdayPrepNews } from './incidents-sday';
import { opLoreNews } from './lore';
import { opPlayerNews } from './player';
import {
  opDonationNews,
  opHospBusyNews,
  opEmsAdvNews,
  opMutualAidNews,
  opNewStationNews,
  opPickCivicNews,
  opPickMediaGoodNews,
  opPickVolNews,
} from './social';
import { OPINION, opAnalyzeState } from './state';
import { opRuntime, type OpHeadline } from './types';

/** 產生即時新聞跑馬燈項目（平時約 8 成無關日常新聞，重大災情／特殊日／出包時洗版聚焦） */
export function opinionHeadlines(): OpHeadline[] {
  const rt = opRuntime();
  const S = rt.S;
  if (!S) return [];
  const st = opAnalyzeState();
  const tod = opTimeOfDay();
  const newsSlot = Math.floor((S.t || 0) / 32);
  const fireItems: OpHeadline[] = [];

  const mourn = opMournNews(newsSlot);
  if (mourn) fireItems.push(mourn);
  const comp = opCompNews();
  if (comp) fireItems.push(comp);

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
        indus: `「${st.sday.name}」工業區冒出濃煙與異味，下風處住戶請關閉門窗，勿前往圍觀`,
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
    const nmOd = opPublicName(od.item.inc, od.item.Kd);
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
  const hbNews = opHospBusyNews() || opHospNews(newsSlot, true);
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

  // 3.6 已公告的演唱會：同樣改占一則日常新聞
  const show = rt.showNext ? rt.showNext() : null;
  if (!xdayItem && show && st.mode !== 'crisis' && newsSlot % 2 === 0) {
    const far = ['在地歌迷', '外縣市歌迷', '國內外歌迷'][show.lv];
    const d = show.day - day;
    xdayItem = {
      tag: '演唱會',
      lv: 'info',
      text: show.live
        ? `${show.act}今晚在${show.vn}開唱，${far}湧入，周邊道路車多，請改搭大眾運輸`
        : `${show.act}${d > 0 ? ` ${d} 天後` : '今晚'}在${show.vn}開唱，${far}${show.lv ? '搶訂住宿' : '相約進場'}`,
    };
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
      const newStn = opNewStationNews(st, newsSlot);
      // 背景故事新聞（見 docs/lore.md）讓位給媒體正面報導
      const posPool = [
        newStn,
        mediaGood,
        opPickVolNews(st, newsSlot),
        mediaGood ? null : opLoreNews(newsSlot),
        mediaGood || newStn ? null : opCityNews(newsSlot),
        mediaGood || newStn ? null : opHospNews(newsSlot, false),
        plItem,
      ].filter((x): x is OpHeadline => Boolean(x) && opFits((x as OpHeadline).text));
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
