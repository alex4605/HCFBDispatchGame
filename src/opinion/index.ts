// 指揮中心下方即時輿情區的進入點：貼文牆推進、畫面更新與對外匯出（純展示層，不消耗模擬 rng）
import { opinionComments } from './comments';
import {
  OP_CIVIC_COMMENTS,
  OP_MEDIA_GOOD_COMMENTS,
  OP_SEASON_COMMENTS,
  OP_USERS,
  OP_USERS_BY_CAT,
  OP_VOL_COMMENTS,
} from './corpus-comments';
import { OP_CIVIC_NEWS } from './corpus-news';
import { OP_MEDIA_GOOD_NEWS, OP_SEASON_NEWS, OP_VOL_NEWS } from './corpus-news-special';
import { opFeedAdvance, opFeedFill, opFeedStep, opPickReply } from './feed';
import { opinionHeadlines } from './headlines';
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
import { OPINION, opAnalyzeState } from './state';
import {
  opEsc,
  opRuntime,
  registerOpinionHost,
  type OpComment,
  type OpFeedCard,
  type OpReply,
  type OpHeadline,
} from './types';

export { opPlayerComment, opPlayerNews } from './player';
export { opinionHeadlines } from './headlines';
export { opinionComments } from './comments';
export { OPINION, opAnalyzeState, opinionEvent, opinionReset, opinionViral } from './state';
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
  opPickReply,
  registerOpinionHost,
};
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
    OPINION.news = headlines;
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
