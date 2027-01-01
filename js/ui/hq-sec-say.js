// 主任秘書這次要說什麼：待辦 → 老局長的故事 → 局裡現在的狀況 → 小提示
// 只讀狀態與日數、點擊次數，不消耗模擬亂數、不寫入存檔
'use strict';

/** 各組輪流排成一份，連續幾天才不會都在講同一個科室 @type {{ tab: string, t: string }[]} */
const SEC_TIP_LIST = (() => {
  const all = SEC_TIP_SETS.flatMap(([tab, L]) => L.map((t, i) => ({ tab, t, at: (i + 0.5) / L.length })));
  return all.sort((a, b) => a.at - b.at).map(({ tab, t }) => ({ tab, t }));
})();
const SEC_TIPS = SEC_TIP_LIST.map((x) => x.t);

/** 科室還沒開放就不提它的事 @param {string} tab */
const secTabOpen = (tab) => !tab || !stageLocked(tab.split(':')[0]);

/** 評估局裡現況用的幾個數字 */
const secRel = (/** @type {string} */ k) => Math.round(relGaugeVal(k));
/** 昨天與今天因派遣席滿線而延後的案件數 */
const secLate = () => ccLateN(S.day - 1) + ccLateN(S.day);
/** 急診占床九成以上的醫院數 */
const secFullEds = () => emocSnapshot().hospitals.filter((/** @type {any} */ h) => h.edPct >= 90).length;
/** 昨天結案的案件數；有任何一件沒處理好就回傳 0 */
function secCleanDay() {
  const d = statsEnsure().days.find((/** @type {any} */ x) => x.day === S.day - 1);
  return d && !d.fail ? d.ok : 0;
}

/**
 * 看局裡現況說的話：越急的寫越前面；沉重的日子（hush）只說第一則
 * @type {(TextLine & { tab?: string })[]}
 */
const SEC_NOW_LINES = [
  {
    on: (x) => x.tr.hush,
    t: '這兩天局裡很安靜。該辦的公文我先處理，您如果想去隊上坐一坐，不用事先通知，他們會知道您為什麼來。',
  },
  {
    tab: 'cc',
    on: () => secLate() > 0,
    t: () =>
      '勤指中心這兩天有 ' +
      secLate() +
      ' 件案子，因為每一席都在忙，等了一陣子才派車。' +
      (S.cc.disp < ccSeatsWant()
        ? '以現在的分隊數，開到 ' + ccSeatsWant() + ' 席會比較穩。'
        : '席次夠了，應該只是剛好撞在一起。'),
  },
  {
    tab: 'mgmt',
    on: () => !!(S.sday && S.sday.cur),
    t: () =>
      '現在是「' + sdayEvName(S.sday.cur) + '」期間，電話只會越來越多。輕的案子排後面沒關係，留幾輛車在手上最要緊。',
  },
  {
    tab: 'mgmt',
    on: () => !!(S.sday && !S.sday.cur && S.sday.sched && !S.sday.sched.hide),
    t: () => '「' + sdayEvName(S.sday.sched) + '」的預報出來了。趁現在還沒事，該整備的整備、該請義消待命的先打電話。',
  },
  {
    tab: 'council',
    on: () => secRel('pol') < 30,
    t: () =>
      '議會關係剩 ' + secRel('pol') + ' 了，低於 20 特別預算會被凍結。質詢有問必答，答應過的事記得做到，會慢慢回來的。',
  },
  {
    tab: 'acct:hr',
    on: () => secRel('mor') < 60,
    t: () =>
      '士氣剩 ' +
      secRel('mor') +
      '。這種時候先走的，往往是最有能力的那幾個。勤休、本俸、健康措施，會計人事室那邊都能調整。',
  },
  {
    tab: 'acct:hr',
    on: () => hrVoice().hp < 50,
    t: () =>
      '隊員健康剩 ' +
      hrVoice().hp +
      ' 了。' +
      (hrVoice().fires ? '最近火場太密集，' : '') +
      '再這樣下去會有人倒下。可以先開健檢或恢復假，長久還是要看勤休方案。',
  },
  {
    tab: 'acct:hr',
    on: () => hrVoice().plan === 'less' && hrShortFrac() > 1 - HR_PLAN_KEEP,
    t: () => '現員不到需求編制的九成，現在又在減班，隊上排假已經很吃力。要嘛趕快補人，要嘛先改回勤一休一。',
  },
  {
    tab: 'acct:hr',
    on: () => hrVoice().anonUp,
    t: () => '這個禮拜諮商室的使用人次變多了。我們不知道是誰，也不應該知道。能說的是，有人去了。',
  },
  {
    tab: 'sec',
    on: () => secRel('med') < 35,
    t: () =>
      '媒體關係只有 ' + secRel('med') + '，壞消息會被放大。大案子記得開聯訪處，我們自己先說，總比別人替我們說好。',
  },
  {
    tab: 'sec',
    on: () => secRel('pub') < 40,
    t: () => '民意剩 ' + secRel('pub') + '。市民記得的不是我們救了幾件，是他那一次等了多久。先把到場時間顧好。',
  },
  {
    tab: 'civil',
    on: () => secRel('vol') < 35,
    t: () => '義消那邊的關係只剩 ' + secRel('vol') + '。總隊長不會明講，但動員的時候，來的人會變少。',
  },
  {
    on: () => depotState().q.length >= 3,
    t: () => {
      const D = depotState();
      return (
        '保養廠 ' +
        D.bays +
        ' 個車位都滿了，門口還排著 ' +
        D.q.length +
        ' 輛。' +
        (S.depotBuild ? '擴建已經在施工，再撐一下。' : '急著要用的車先別送改裝；長期都這樣，就要考慮擴建了。')
      );
    },
  },
  {
    tab: 'ems',
    on: () => secFullEds() >= 4,
    t: () =>
      '現在有 ' + secFullEds() + ' 家急診占床超過九成，救護車會卡在門口等床。輕症盡量分散，一家一家看 EMOC 比較快。',
  },
  {
    tab: 'sec',
    on: () => {
      const l = termDaysLeft(undefined);
      return l > 0 && l <= 4 && termReturnQuote().ret > 200;
    },
    t: () =>
      '再 ' +
      (termDaysLeft(undefined) + 1) +
      ' 天年度就結束了。照現在的結餘，大約要繳回 ' +
      fmtMoney(termReturnQuote().ret) +
      '。有本來就打算買的車、想開的課，可以趁現在。',
  },
  {
    on: () => secCleanDay() >= 12 && S.day % 3 === 0,
    t: () =>
      '昨天 ' + secCleanDay() + ' 件案子，一件都沒漏。交班的時候沒有人特別提起，不過我看到指揮科長多泡了一壺咖啡。',
  },
];

/** 此刻適用、科室也開放的現況話題 */
function secNowLines() {
  const x = lineCtx();
  const L = SEC_NOW_LINES.filter(
    (l) => (x.tr.hush || !l.tab || l.tab === 'council' || secTabOpen(l.tab)) && lineOk(l, x),
  );
  return (x.tr.hush ? L.slice(0, 1) : L).map((l) => ({ tab: l.tab || '', t: lineAll([l])[0] }));
}

/** 看時間的招呼 */
function secGreet() {
  const h = gameMinOfDay() / 60;
  if (hourIn(h, 5, 9)) return '局長早。';
  if (hourIn(h, 12, 13.5)) return '便當放您桌上了。';
  if (hourIn(h, 18, 20)) return '該吃晚飯了，局長。';
  if (hourIn(h, 22, 29)) return '這麼晚了，您辛苦了。';
  return '';
}

/** 局長信箱（老局長任內設立）：隊員寫給局長的信，依目前狀態產生（見 src/ui/mailbox.ts） */
function secMailHTML() {
  const L = mailLetters();
  if (!L.length) return '';
  const ic = { ask: '✉️', thanks: '💌', worry: '⚠️', old: '🎣', fam: '✉️' };
  return (
    '<div class="shopg">📮 局長信箱 <span class="sub">' +
    esc(mailHeader()) +
    '</span></div><div class="mailbox">' +
    L.map(
      (m) =>
        '<div class="mail ' +
        m.tone +
        '"><div class="mail-hd"><b>' +
        ic[m.tone] +
        ' ' +
        esc(m.subj) +
        '</b><span class="sub">' +
        esc(m.from) +
        '</span></div><div class="mail-bd">' +
        esc(m.body) +
        '</div>' +
        (m.go
          ? m.go.tab
            ? '<button class="mail-go trfold" data-hqtab="' + esc(m.go.tab) + '">→ ' + esc(m.go.label) + '</button>'
            : '<div class="mail-go sub">→ ' + esc(m.go.label) + '</div>'
          : '') +
        '</div>',
    ).join('') +
    '</div>'
  );
}

/** 「下一則」按了幾次（與日數相加決定顯示哪一則） */
let SEC_TIP_OFF = 0;

/** 主任秘書這次要說的話：有待辦先提醒，沒事就分享 Tip */
function secChiefSay() {
  if (S.money < 0) return { h: '局長，經費已經是赤字了，會計人事室那邊請您先看一下支出。', tip: false };
  const lod = lodPending();
  if (lod)
    return {
      h: '局長，督察室有 <b class="mono">' + lod + '</b> 件因公傷亡案等您處理，逾期議會和媒體都會追問。',
      tip: false,
    };
  const C = S.council;
  if (C && C.cur && !C.cur.ans && S.day <= C.cur.due)
    return { h: '局長，議會這週的質詢還沒回覆，請到市議會回一下，逾期會被當成低調帶過。', tip: false };
  const sg = stageChiefSay();
  if (sg) return { h: esc(sg), tip: false };
  const th = termChiefHint();
  if (th) return { h: th, tip: false };
  const dons = (S.donations || []).length;
  if (dons)
    return {
      h:
        '局長，目前有 <b class="mono">' +
        dons +
        '</b> 件民間捐贈案等著辦理，捐贈者在等回覆，請盡早到「捐贈待辦」處理。',
      tip: false,
    };
  const lg = secLegacySay();
  if (lg && !SEC_TIP_OFF) return { h: '🗂 ' + esc(lg), tip: false, lore: true };
  const lore = secLoreOfDay(S.day | 0);
  if (lore && !SEC_TIP_OFF) return { h: '🗂 ' + esc(lore), tip: false, lore: true };
  if (legacyRescue() && rbLeft())
    return {
      h: '局長，還有 <b class="mono">' + rbLeft() + '</b> 個重建額度沒用，災害管理科那邊列了各分隊的狀況。',
      tip: false,
    };
  // 先說局裡現在的狀況，說完了才輪到小提示
  const now = secNowLines();
  if (SEC_TIP_OFF < now.length)
    return { h: '📌 ' + esc(now[SEC_TIP_OFF].t), tip: false, now: true, tab: now[SEC_TIP_OFF].tab };
  const ok = SEC_TIP_LIST.map((_, i) => i).filter((i) => secTabOpen(SEC_TIP_LIST[i].tab));
  const i = ok[((S.day | 0) + SEC_TIP_OFF - now.length) % ok.length];
  return { h: secGreet() + esc(SEC_TIPS[i]), tip: true, i, tab: SEC_TIP_LIST[i].tab };
}

/** 這句話說的科室：給一顆直接過去的按鈕（秘書室就在眼前，不用） @param {string | undefined} tab 可帶子頁面，例如 acct:hr */
function secGoHTML(tab) {
  const T = tab && tab !== 'sec' && HQ_TABS.find((t) => t[0] === tab.split(':')[0]);
  return T ? '<button class="trfold" data-hqtab="' + tab + '">→ ' + esc(T[2]) + '</button> ' : '';
}

/** 秘書室頁首：主任秘書立繪與對話 */
function secChiefHTML() {
  const s = secChiefSay();
  return portraitHqBannerHTML(
    'sec_chief',
    s.tip ? '💡 ' + s.h : s.h,
    s.lore
      ? '交接閒談 · <button data-sectip="next" class="trfold">看小提示 ▸</button>'
      : s.now
        ? '局裡現況 · ' + secGoHTML(s.tab) + '<button data-sectip="next" class="trfold">還有什麼事 ▸</button>'
        : s.tip
          ? '小提示 ' +
            ((s.i || 0) + 1) +
            ' / ' +
            SEC_TIPS.length +
            ' · ' +
            secGoHTML(s.tab) +
            '<button data-sectip="next" class="trfold">下一則 ▸</button>'
          : '',
    { sz: 64 },
  );
}

/** 「下一則」 */
function secTipNext() {
  SEC_TIP_OFF++;
}
