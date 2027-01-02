// 局本部秘書室與災害管理科：各分三個子頁面（data-hqtab="sec:mail" 這種寫法可以直接開到子頁面）
'use strict';

/** 秘書室子頁面：don 捐贈待辦、mail 局長信箱（含日報）、goal 施政目標（含發言人） @type {'don' | 'mail' | 'goal'} */
let hqSecTab = 'don';
/** 災害管理科子頁面：new 分隊興建與擴建、lg 後勤整備、sync 外部默契（含特殊日演練）、show 大型活動 @type {'new' | 'lg' | 'sync' | 'show'} */
let hqMgmtTab = 'new';

/** 指揮中心子頁面：ppl 派遣人力、arr ARR 派遣編組 @type {'ppl' | 'arr'} */
let hqCcTab = 'ppl';

/** 切到科室的子頁面；沒指定就維持上次看的那一頁 @param {string} tb @param {string} [sub] */
function hqSubTab(tb, sub) {
  if (tb === 'cc' && (sub === 'ppl' || sub === 'arr')) hqCcTab = sub;
  if (tb === 'sec' && (sub === 'don' || sub === 'mail' || sub === 'goal')) hqSecTab = sub;
  if (tb === 'mgmt' && (sub === 'new' || sub === 'lg' || sub === 'sync' || sub === 'show')) hqMgmtTab = sub;
  if (tb === 'acct' || tb === 'hr') hqAhSub = tb === 'hr' || sub === 'hr' ? 'hr' : 'acct';
  if (tb === 'rescue') hqRescTab = sub === 'gear' ? sub : 'buy';
  if (tb === 'ems' && (sub === 'emoc' || sub === 'eval' || sub === 'ops')) hqEmsTab = sub;
  if (tb === 'prev' && (sub === 'haz' || sub === 'fi')) prevSub = sub;
  if (tb === 'insp' && (sub === 'stats' || sub === 'lod' || sub === 'diag')) inspSub = sub;
  if (tb === 'civil' && (sub === 'ov' || sub === 'train' || sub === 'act')) civEnsure().ui.sub = sub;
}

/**
 * 業務分類按鈕列（各科室與保養廠共用）
 * @param {string} tb @param {string} name @param {string} cur
 * @param {[string, string, string, number?][]} L [代碼, 名稱, 提醒, 1 為紅色提醒]
 * @param {string} [attr] 按鈕的 data- 名稱；預設 hqtab，值是「科室:分類」，其他名稱的值只有分類代碼
 */
const hqSegHTML = (tb, name, cur, L, attr) =>
  '<div class="ems-seg" role="tablist" aria-label="' +
  name +
  '業務分類">' +
  L.map(
    ([k, n, bdg, red]) =>
      '<button role="tab" aria-selected="' +
      (k === cur) +
      '" class="' +
      (k === cur ? 'on' : '') +
      '" data-' +
      (attr ? attr + '="' + k : 'hqtab="' + tb + ':' + k) +
      '">' +
      n +
      (bdg ? ' <b style="color:var(--' + (red ? 'red' : 'amb') + ')">' + bdg + '</b>' : '') +
      '</button>',
  ).join('') +
  '</div>';
/** 有件數才顯示的提醒 @param {number} n */
const segN = (n) => (n ? '(' + n + ')' : '');

/** 秘書室子頁面按鈕 */
function hqSecSegHTML() {
  const dn = (S.donations || []).length,
    gs = termGoalState(termEnsure()).filter((g) => !g.na),
    ok = gs.filter((g) => g.ok).length,
    mail = mailLetters().length;
  return hqSegHTML('sec', '秘書室', hqSecTab, [
    ['don', '捐贈待辦', dn ? '(' + dn + ')' : ''],
    ['mail', '局長信箱', mail ? '(' + mail + ')' : ''],
    ['goal', '施政目標', gs.length ? '(' + ok + '/' + gs.length + ')' : ''],
  ]);
}

/**
 * 換科室後回到最上面；直接開到某個業務分類時捲到分類按鈕，內容才在眼前
 * @param {boolean} [seg] 捲到業務分類
 * @param {boolean} [stay] 同一科換分類：還看得到按鈕就不動
 */
function hqTop(seg, stay) {
  const d = document.getElementById('detail');
  if (!d) return;
  if (!seg) {
    d.scrollTop = 0;
    return;
  }
  requestAnimationFrame(() => {
    /** @type {HTMLElement | null} */
    const bar = d.querySelector('.ems-seg'),
      /** @type {HTMLElement | null} */
      top = d.querySelector('.dtop');
    if (!bar) return;
    const pin = top && getComputedStyle(top).position === 'sticky' ? top.offsetHeight : 0,
      y = d.scrollTop + bar.getBoundingClientRect().top - d.getBoundingClientRect().top - pin - 4;
    if (!stay || d.scrollTop > y) d.scrollTop = y;
  });
}

/** 目前科室的業務分類按鈕，排在主管建議下面 @returns {string} 科室還沒開放時是空字串 */
function hqSubSegHTML() {
  if (stageLocked(hqTab)) return '';
  if (hqTab === 'cc')
    return hqSegHTML('cc', '救災救護指揮中心', hqCcTab, [
      ['ppl', '派遣人力', S.cc && S.cc.dispOn ? '' : '自動派遣暫停'],
      ['arr', 'ARR 派遣編組', segN(Object.keys(S.arr || {}).length)],
    ]);
  if (hqTab === 'sec') return hqSecSegHTML();
  if (hqTab === 'acct')
    return hqSegHTML('acct', '會計人事科', hqAhSub, [
      ['acct', '會計', ''],
      ['hr', '人事', ''],
    ]);
  if (hqTab === 'mgmt') return hqMgmtSegHTML();
  if (hqTab === 'ems') return hqEmsSegHTML();
  if (hqTab === 'rescue') return hqRescSegHTML();
  if (hqTab === 'prev') return hqPrevSegHTML();
  if (hqTab === 'insp') return hqInspSegHTML();
  return hqTab === 'civil' ? civSubHTML() : '';
}

// ①-B 秘書室
const hqSecHTML = () => (hqSecTab === 'don' ? secDonHTML() : hqSecTab === 'mail' ? secMailPageHTML() : secGoalHTML());

/** 秘書室：捐贈待辦與受贈名錄 */
function secDonHTML() {
  return (
    hqDonHTML() +
    '<div class="sub" style="margin:6px 0">民意越高，民間越願意捐（目前每天約 <b>' +
    Math.round(econDonChance() * 100) +
    '%</b> 會有來函）。</div>' +
    hqDonDoneHTML()
  );
}

/** 秘書室：局長信箱與局長日報 */
const secMailPageHTML = () =>
  (secMailHTML() || '<div class="shopg">📮 局長信箱</div><div class="sub">今天沒有新的信。</div>') + dayRepHqHTML();

/** 秘書室：施政目標進度、新聞發言人、局長的體質與科室開放 */
function secGoalHTML() {
  const gs = termGoalState(termEnsure());
  let h = '<div class="shopg">今年的施政目標</div><div class="sec-box"><div class="kv">';
  for (const g of gs)
    h +=
      '<div><b>' +
      esc(g.n) +
      '</b><span style="color:' +
      (g.na ? 'var(--fg2)' : g.ok ? 'var(--grn)' : 'var(--amb)') +
      '">' +
      g.vS +
      ' / ' +
      (TERM_GOALS[g.k].low ? '≤ ' : '≥ ') +
      g.tS +
      (g.ok && !g.na ? ' ✓' : '') +
      '</span></div>';
  h += '</div>' + cityLinkHTML('city', '年終結算', '還有 ' + (termDaysLeft(undefined) + 1) + ' 天') + '</div>';
  const P = pubEnsure();
  h += '<div class="shopg">新聞發言人</div><div class="buy hqbuy ems-train">';
  for (const k in PUB_SPK) {
    const o = PUB_SPK[k];
    h +=
      '<button data-pubspk="' +
      k +
      '"' +
      (String(P.spk) === k ? ' class="on"' : '') +
      '><b>' +
      o.n +
      '</b> <span class="sub">' +
      (o.cost ? '每日 ' + fmtMoney(o.cost) : '免費') +
      '</span><br><span class="sub">' +
      o.d +
      '</span></button>';
  }
  h +=
    '</div><div class="sub" style="margin-bottom:6px">重大案件現場開設聯訪處可避免謠言；累計謠言 ' +
    P.rum +
    ' 則。媒體關係越差，負面消息對民意的衝擊越大。</div>';
  return h + traitHTML() + stageSecHTML();
}

/** 特殊日已預警、進行中或收尾中 */
const sdayShown = () => !!(S.sday && (S.sday.cur || S.sday.wrap || (S.sday.sched && !S.sday.sched.hide)));

/** 災害管理科子頁面按鈕 */
function hqMgmtSegHTML() {
  const low = lgLow().length,
    wip = stnWips().length + stnExpWips().length,
    sh = showNext();
  return hqSegHTML('mgmt', '災害管理科', hqMgmtTab, [
    ['new', '分隊興建', wip ? '(施工 ' + wip + ')' : ''],
    ['lg', '後勤整備', low ? '⚠' : ''],
    ['sync', '外部默契', ''],
    ['show', '大型活動', sh ? (sh.day === S.day ? '(今天)' : '(' + (sh.day - S.day) + ' 天後)') : ''],
  ]);
}

// ⑤ 災害管理科：特殊日有動靜時，每個子頁面都置頂；平時的演練放在外部默契
function hqMgmtHTML() {
  return (
    (sdayShown() ? sdayHQHTML() : '') +
    (hqMgmtTab === 'lg'
      ? lgHTML()
      : hqMgmtTab === 'sync'
        ? mgmtSyncHTML()
        : hqMgmtTab === 'show'
          ? showHTML()
          : mgmtNewHTML())
  );
}

/** 災害管理科：外部默契與特殊日演練 */
const mgmtSyncHTML = () => syncHTML() + (sdayShown() ? '' : sdayHQHTML());

/** 災害管理科：重建、成立新分隊、既有分隊擴建與到場時間 */
function mgmtNewHTML() {
  let h =
    rbMgmtHTML() +
    '<div class="sub" style="margin-bottom:6px">目前已成立 <b>' +
    S.nst +
    '</b> / ' +
    SPOT.length +
    ' 個分隊；每增設 1 個分隊每日撥款約 +' +
    fmtMoney(ECON.stBonus + ECON.recurSt) +
    '（政策預算上限 ' +
    fmtMoney(econBudgetCap()) +
    '），日常進線頻率同步依分隊數成比例提升，目前 <b>×' +
    spawnFreq().toFixed(2) +
    '</b>。</div>' +
    newStHTML();
  if (S.nst >= SPOT.length)
    h +=
      '<div class="note" style="color:var(--grn);border-color:rgba(93,202,165,.35);background:rgba(93,202,165,.08)">全市規劃之 ' +
      SPOT.length +
      ' 個分隊皆已成立完畢！</div>';
  h += stnExpMgmtHTML() + hqKpiHTML() + '<div class="shopg">已成立的新分隊</div><div class="hqstlist">';
  for (let i = NST0; i < S.nst; i++)
    h += '<span class="hqst on">' + SPOT[i].n + '分隊 <i>' + STN_SIZES[stnSize(i)].n + '</i></span>';
  if (S.nst === NST0) h += '<span class="sub">還沒有新成立的分隊。</span>';
  return h + '</div>';
}
