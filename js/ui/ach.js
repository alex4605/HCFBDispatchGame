// 成就：跨局累積，存在瀏覽器（不寫進遊戲存檔、沒有獎勵、不影響模擬）
// 多數成就直接讀目前這局的紀錄；結案當下才知道的（救回心跳、歷史災害……）由 achCase 記一筆
// 測試模式（?pause=1）不自動檢查
'use strict';

const ACH_KEY = 'hcfb.ach';
/** d：已解鎖的成就與時間；c：跨局累計的次數 @type {{ d: Record<string, number>, c: Record<string, number>, off: boolean }} */
const ACH = { d: {}, c: {}, off: RNG_QS.get('pause') === '1' };
try {
  const v = JSON.parse(localStorage.getItem(ACH_KEY) || 'null');
  if (v && typeof v === 'object') {
    ACH.d = v.d && typeof v.d === 'object' ? v.d : {};
    ACH.c = v.c && typeof v.c === 'object' ? v.c : {};
  }
} catch {}
function achSave() {
  try {
    localStorage.setItem(ACH_KEY, JSON.stringify({ d: ACH.d, c: ACH.c }));
  } catch {}
}

const achCnt = (k) => ACH.c[k] || 0;
/** 到昨天為止，連續幾天有結案而且沒有逾時 */
function achCleanDays() {
  const by = new Map(statsEnsure().days.map((d) => [d.day, d]));
  let n = 0;
  for (let d = S.day - 1; d > 0; d--, n++) {
    const r = by.get(d);
    if (!r || !r.ok || r.fail) break;
  }
  return n;
}
const achSday = (f) => (S.sday && S.sday.log ? S.sday.log.filter((r) => !r.man && f(r)).length : 0);

/** 只在臨危受命計算 */
const achRb = (f) => () => (legacyRescue() ? f() : 0);

/**
 * n 名稱、d 條件、m 目標值、v 目前的值（達到 m 就解鎖）
 * @type {Array<{ g: string, l: Array<{ id: string, n: string, d: string, m: number | (() => number), v: () => number }> }>}
 */
const ACH_LIST = [
  {
    g: '勤務',
    l: [
      { id: 'first', n: '請問需要消防車還是救護車', d: '完成第一件案件', m: 1, v: () => S.solved },
      { id: 'c100', n: '百件勤務', d: '單局結案 100 件', m: 100, v: () => S.solved },
      { id: 'c500', n: '鈴響不停', d: '單局結案 500 件', m: 500, v: () => S.solved },
      { id: 'week', n: '零逾時的一週', d: '連續 7 天沒有案件逾時', m: 7, v: achCleanDays },
      { id: 'rosc', n: '第一件 ROSC', d: '1 名到院前心肺停止患者恢復心跳、存活到院', m: 1, v: () => achCnt('rosc') },
      { id: 'rosc10', n: 'CPC=1', d: '累計救回 10 名到院前心肺停止患者', m: 10, v: () => achCnt('rosc') },
      { id: 'prank', n: '119 不是玩具', d: '把惡作劇報案人移送警方', m: 1, v: () => achCnt('prank') },
    ],
  },
  {
    g: '火場指揮',
    l: [
      {
        id: 'tr3',
        n: '老傳統',
        d: '通過訓練中心前三關',
        m: 3,
        v: () => TRAIN.pass.slice(0, 3).filter(Boolean).length,
      },
      {
        id: 'trall',
        n: '超越傳統',
        d: '通過訓練中心所有關卡',
        m: () => TRAIN.pass.length,
        v: () => TRAIN.pass.filter(Boolean).length,
      },
      { id: 'tac1', n: '那個穿紅色消防衣帽鞋的人', d: '進入戰術畫面完成一件案件', m: 1, v: () => achCnt('tac') },
      { id: 'tacs', n: '教科書等級', d: '進入戰術畫面，結案評等拿到 S', m: 1, v: () => achCnt('tacS') },
      { id: 'tacs10', n: '十本教科書', d: '累計 10 件拿到 S', m: 10, v: () => achCnt('tacS') },
      { id: 'mayday', n: '一個都不能少', d: '發生 MAYDAY 的火場，全員平安歸隊', m: 1, v: () => achCnt('mayday') },
      { id: 'hist', n: '港都不會忘記', d: '完成一件歷史性災害', m: 1, v: () => achCnt('hist') },
    ],
  },
  {
    g: '經營',
    l: [
      { id: 'd30', n: '滿月', d: '帶領消防局滿 30 天', m: 30, v: () => S.day - 1 },
      {
        id: 'goal3',
        n: '市長的優等生',
        d: '單一年度達成全部施政目標',
        m: 3,
        v: () => (S.term && S.term.log ? S.term.log.reduce((a, r) => Math.max(a, r.met), 0) : 0),
      },
      { id: 'stay', n: '續聘', d: '任期屆滿獲得續聘', m: 1, v: () => (S.term ? S.term.n - 1 : 0) },
      {
        id: 'nolod',
        n: '平安下班',
        d: '做滿一任，沒有人因公殉職或死亡',
        m: 1,
        v: () => (S.term && S.term.n > 1 && !(lodEnsure().tot.lodd | 0) && !(lodEnsure().tot.death | 0) ? 1 : 0),
      },
      { id: 'nst20', n: '補上缺口', d: '擴建到 20 個分隊', m: 20, v: () => S.nst },
      { id: 'nst35', n: '涵蓋全市', d: '擴建到 35 個分隊', m: 35, v: () => S.nst },
      { id: 'nstall', n: '每個街角都有燈', d: '建完所有分隊', m: () => SPOT.length, v: () => S.nst },
      { id: 'ems10', n: '走得更前面', d: '核定 10 項預立醫囑', m: 10, v: guideEmsN },
      { id: 'cert5', n: '人才是根本', d: '開辦 5 種證照課程', m: 5, v: () => Object.keys(certEnsure().open).length },
    ],
  },
  {
    g: '人與城市',
    l: [
      { id: 'pub85', n: '市民的驕傲', d: '民意達到 85', m: 85, v: () => Math.floor(pubGet()) },
      {
        id: 'mor85',
        n: '願意跟你走',
        d: '隊員士氣達到 85',
        m: 85,
        v: () => (S.hr && typeof S.hr.morale === 'number' ? Math.floor(S.hr.morale) : 0),
      },
      { id: 'visit', n: '走動式管理', d: '單局巡視分隊 20 次', m: 20, v: () => (S.visit ? S.visit.tot | 0 : 0) },
      { id: 'don5', n: '謝謝您的愛心', d: '單局受理 5 件捐贈', m: 5, v: () => (S.donDone || []).length },
      { id: 'sday', n: '撐過這一天', d: '特殊日災害拿到 A 評等', m: 1, v: () => achSday((r) => r.grade === 'A') },
      {
        id: 'comp',
        n: '一波接一波',
        d: '複合災害拿到 B 以上評等',
        m: 1,
        v: () => achSday((r) => !!r.comp && (r.grade === 'A' || r.grade === 'B')),
      },
    ],
  },
  {
    g: '臨危受命',
    l: [
      { id: 'rb1', n: '發得動了', d: '臨危受命：完成第一個分隊重建', m: 1, v: achRb(rbStnN) },
      {
        id: 'rbcc',
        n: '俟局長到任',
        d: '臨危受命：第 5 天前完成勤指中心換新',
        m: 1,
        v: achRb(() => (rbEnsure().done[RB_CC] <= 5 ? 1 : 0)),
      },
      {
        id: 'rbmall',
        n: '這次來得及',
        d: '臨危受命：第 30 天的大火，所有人都平安出來',
        m: 1,
        v: achRb(() => (S.mall && S.mall.res && !S.mall.res.lost ? 1 : 0)),
      },
      { id: 'rball', n: '把燈一盞盞打開', d: '臨危受命：分隊全部重建完成', m: NST0, v: achRb(rbStnN) },
    ],
  },
];
const ACH_ALL = ACH_LIST.flatMap((g) => g.l);
const achMax = (a) => (typeof a.m === 'function' ? a.m() : a.m);
const achGot = () => ACH_ALL.filter((a) => ACH.d[a.id]).length;

/** 結案時記一筆（statsRecord 呼叫；訓練案不會進來） @param {any} inc @param {any} ok @param {any} rep 戰術結案報告 */
function achCase(inc, ok, rep) {
  if (ACH.off || !ok) return;
  const add = (k) => (ACH.c[k] = achCnt(k) + 1);
  const Bs = inc.tacS && inc.tacS.length ? inc.tacS : inc.tac ? [inc.tac] : [],
    played = Bs.some((B) => B.played);
  if (inc.pm && inc.pm.ohcaRosc) add('rosc');
  if (KIND[inc.k].hoax && inc.pm && inc.pm.mal && inc.pol === POL_ST.here) add('prank');
  if (inc.hist) add('hist');
  if (played && rep) {
    add('tac');
    if (rep.grade === 'S') add('tacS');
    if (rep.ev.some((e) => e.ty === 'mayday') && !Bs.some((B) => B.lodd)) add('mayday');
  }
  achSave();
}

/** 檢查有沒有新達成的；回傳這次解鎖的成就 */
function achCheck() {
  const got = ACH_ALL.filter((a) => !ACH.d[a.id] && a.v() >= achMax(a));
  if (!got.length) return got;
  for (const a of got) ACH.d[a.id] = Date.now();
  achSave();
  // 讀舊存檔時可能一次達成很多項：併成一則
  if (got.length > 2) uiToast('🏅 解鎖 ' + got.length + ' 項成就', got.map((a) => a.n).join('、'), 'ok', 7000);
  else for (const a of got) uiToast('🏅 成就：' + a.n, a.d, 'ok', 6000);
  return got;
}
let achT = 0;
/** ui() 每次呼叫：約兩秒檢查一次；標題畫面與訓練關卡中不檢查 */
function achTick() {
  if (ACH.off || TITLE.on || TRAIN.inc) return;
  const now = performance.now();
  if (now - achT < 2000) return;
  achT = now;
  achCheck();
}

/** 成就清單 @param {boolean} live 有進行中的局才顯示目前進度 */
function achHTML(live) {
  let h = '';
  for (const g of ACH_LIST) {
    h +=
      '<h3 class="ach-g">' +
      g.g +
      '<span>' +
      g.l.filter((a) => ACH.d[a.id]).length +
      ' / ' +
      g.l.length +
      '</span></h3><ul class="ach-l">';
    for (const a of g.l) {
      const t = ACH.d[a.id],
        m = achMax(a),
        v = !t && live && m > 1 ? Math.max(0, Math.min(m, a.v())) : 0;
      h +=
        '<li class="ach' +
        (t ? ' got' : '') +
        '"><b>' +
        a.n +
        '</b><span>' +
        a.d +
        '</span>' +
        (t
          ? '<em>' + saveStamp(t).slice(0, 10) + ' 達成</em>'
          : v
            ? '<em>' + v + ' / ' + m + '</em><i style="--v:' + Math.round((v / m) * 100) + '%"></i>'
            : '') +
        '</li>';
    }
    h += '</ul>';
  }
  return h;
}
