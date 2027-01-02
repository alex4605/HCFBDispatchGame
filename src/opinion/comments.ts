// 網路即時評論：依目前熱度挑選貼文，並以日常閒聊補滿
import { opHospComment } from './hospital';
import { opCityComment, opCompComment, opMournComment } from './city-life';
import { opDispatchIssue, opDispatchIssueComment, opWeeklyComment } from './feed';
import { opFits, opHash, opPickUserForCat, opTimeOfDay } from './helpers';
import {
  opIncidentComment,
  opOverdispatchComment,
  opOverdispatchInfo,
  opPioneerComment,
  opRareWorkComment,
  opVehicleSightingComment,
} from './incidents';
import { opQuakeFloodComments, opSdayComment, opSdayPrepComments, opSevereDisasterComment } from './incidents-sday';
import { opLoreComment } from './lore';
import { opPlayerComment } from './player';
import { opCommunityComment, opFanpageComment, opPlayerMoreComment } from './player-more';
import {
  opBusyCrewComment,
  opDonationComment,
  opFamilyThanksComment,
  opHospBusyComment,
  opEmsAdvComment,
  opMutualAidComment,
  opNewStationComment,
  opPickCivicComments,
  opPickMediaGoodComment,
  opPickVolComment,
} from './social';
import { OPINION, opAnalyzeState } from './state';
import { opRuntime, type OpComment } from './types';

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
  refer: ['打 119 說家裡有蛇，結果叫我轉給農業局？？消防局不是什麼都管嗎', '119 說我這個不算緊急不派車…真的很無言'],
};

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

  // 1.5 高互動玩家即時回饋：CPR志願者拿 AED 狂奔／過度誇張派車吐槽／跨縣市支援與特搜出動／特種裝備作業／急診排隊
  const od = opOverdispatchInfo(st.active);
  const pioCard = opPioneerComment(st.active, slot, usedUsers);
  const maCard = opMutualAidComment(slot, usedUsers);
  const rareCard = opRareWorkComment(st.active, slot, usedUsers);
  const hospCard = opHospBusyComment(slot, usedUsers) || opHospComment(slot, true, usedUsers);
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

  const compCard = opCompComment(slot, usedUsers);
  if (compCard) fireCards.unshift(compCard);
  const mournCard = opMournComment(slot, usedUsers);
  if (mournCard) fireCards.unshift(mournCard);

  // 1.6 現場畫面被拍下轉傳（窗口火煙未射水、臨窗呼救、人員休息、謠言、轉報農業局）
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
      const newStn = opNewStationComment(st, slot, usedUsers);
      const posPool = [
        newStn,
        mediaGoodCmt,
        opPickVolComment(st, slot, usedUsers),
        opFanpageComment(slot),
        opCommunityComment(slot),
        opPlayerMoreComment(OPINION.hist, slot, usedUsers),
        mediaGoodCmt ? null : opLoreComment(slot, usedUsers),
        mediaGoodCmt || newStn ? null : opCityComment(slot, usedUsers),
        mediaGoodCmt || newStn ? null : opHospComment(slot, false, usedUsers),
      ].filter((x): x is OpComment => Boolean(x) && opFits((x as OpComment).text));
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
