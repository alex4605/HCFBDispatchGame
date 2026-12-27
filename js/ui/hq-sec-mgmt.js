// 局本部秘書室與災害管理科：各分三個子頁面（data-hqtab="sec:mail" 這種寫法可以直接開到子頁面）
'use strict';

/** 秘書室子頁面：don 捐贈待辦、mail 局長信箱（含日報）、goal 施政目標（含發言人） @type {'don' | 'mail' | 'goal'} */
let hqSecTab = 'don';
/** 災害管理科子頁面：new 成立新分隊、lg 後勤整備、sync 外部默契（含特殊日演練） @type {'new' | 'lg' | 'sync'} */
let hqMgmtTab = 'new';

/** 切到科室的子頁面；沒指定就維持上次看的那一頁 @param {string} tb @param {string} [sub] */
function hqSubTab(tb, sub) {
  if (tb === 'sec' && (sub === 'don' || sub === 'mail' || sub === 'goal')) hqSecTab = sub;
  if (tb === 'mgmt' && (sub === 'new' || sub === 'lg' || sub === 'sync')) hqMgmtTab = sub;
  if (tb === 'acct' && sub) hqAhSub = sub === 'hr' ? 'hr' : 'acct';
}

/** 子頁面按鈕列 @param {string} tb @param {string} name @param {string} cur @param {[string, string, string][]} L [代碼, 名稱, 提醒] */
const hqSegHTML = (tb, name, cur, L) =>
  '<div class="ems-seg" role="tablist" aria-label="' +
  name +
  '功能分頁">' +
  L.map(
    ([k, n, bdg]) =>
      '<button role="tab" aria-selected="' +
      (k === cur) +
      '" class="' +
      (k === cur ? 'on' : '') +
      '" data-hqtab="' +
      tb +
      ':' +
      k +
      '">' +
      n +
      (bdg ? ' <b style="color:var(--amb)">' + bdg + '</b>' : '') +
      '</button>',
  ).join('') +
  '</div>';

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

/** 切換科室或子頁面後回到最上面，內容換了才看得到 */
function hqTop() {
  const d = document.getElementById('detail');
  if (d) d.scrollTop = 0;
}

/**
 * 有子頁面的科室：按鈕排在科室按鈕正下方，內容接著出現，辦公室俯視圖移到最後
 * @returns {string} 沒有子頁面（或科室還沒開放）時是空字串
 */
function hqSubSegHTML() {
  if (stageLocked(hqTab)) return '';
  if (hqTab === 'sec') return hqSecSegHTML();
  if (hqTab === 'mgmt') return hqMgmtSegHTML();
  if (hqTab === 'ems') return hqEmsSegHTML();
  if (hqTab === 'rescue') return hqRescSegHTML();
  return hqTab === 'civil' ? civSubHTML() : '';
}

// ①-B 秘書室：有捐贈待辦時先列待辦，主秘的話排在後面
function hqSecHTML() {
  if (hqSecTab === 'don')
    return (S.donations || []).length ? secDonHTML() + secChiefHTML() : secChiefHTML() + secDonHTML();
  return secChiefHTML() + (hqSecTab === 'mail' ? secMailPageHTML() : secGoalHTML());
}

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
    wip = stnWips().length;
  return hqSegHTML('mgmt', '災害管理科', hqMgmtTab, [
    ['new', '成立新分隊', wip ? '(施工 ' + wip + ')' : ''],
    ['lg', '後勤整備', low ? '⚠' : ''],
    ['sync', '外部默契', ''],
  ]);
}

// ⑤ 災害管理科：特殊日有動靜時，每個子頁面都置頂；平時的演練放在外部默契
function hqMgmtHTML() {
  return (
    (sdayShown() ? sdayHQHTML() : '') +
    (hqMgmtTab === 'lg' ? lgHTML() : hqMgmtTab === 'sync' ? mgmtSyncHTML() : mgmtNewHTML())
  );
}

/** 災害管理科：外部默契與特殊日演練 */
const mgmtSyncHTML = () => syncHTML() + (sdayShown() ? '' : sdayHQHTML());

/** 災害管理科：重建、成立新分隊與到場時間 */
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
  h += hqKpiHTML() + '<div class="shopg">已成立的新分隊</div><div class="hqstlist">';
  for (let i = NST0; i < S.nst; i++)
    h += '<span class="hqst on">' + SPOT[i].n + '分隊 <i>' + STN_SIZES[stnSize(i)].n + '</i></span>';
  if (S.nst === NST0) h += '<span class="sub">還沒有新成立的分隊。</span>';
  return h + '</div>';
}
