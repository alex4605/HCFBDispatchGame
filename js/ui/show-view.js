// 演唱會的操作畫面：上方列、活動卡（災害管理科「大型活動」與場館面板共用）
'use strict';

const SHOW_PH_N = ['進場', '演出中', '散場', '收尾'];

/** 上方列：當天顯示時段，其他日子不佔位置 @returns {string} */
function showHud() {
  const x = showNext();
  if (!x || x.day !== S.day) return '';
  const ph = showPhase(x);
  return ph < 0 ? '🎤 今晚演唱會' : '🎤 演唱會' + SHOW_PH_N[ph];
}
/** 點上方列：移到場館並打開面板 */
function showGo() {
  const x = showNext(),
    m = x && showVenue(x);
  if (!m) return;
  placePick(m);
  center({ x: m.p[0], y: m.p[1] });
}
/** 事前準備的按鈕 @param {any} x */
function showPrepHTML(x) {
  let h = '<div class="buy hqbuy">';
  for (const k in SHOW_PREP) {
    const P = SHOW_PREP[k],
      c = showPrepCost(k, x),
      on = !!x.prep[k];
    if (!c) continue;
    h +=
      '<button data-showprep="' +
      k +
      '"' +
      (on || x.live || S.money < c ? ' disabled' : '') +
      (on ? ' class="on"' : '') +
      '><b>' +
      P.n +
      '</b> <span class="sub">' +
      (on ? '已安排' : fmtMoney(c)) +
      '</span><br><span class="sub">' +
      P.d +
      '</span></button>';
  }
  return h + '</div>';
}
/** 下一場的活動卡 @param {any} x */
function showCardHTML(x) {
  const V = SHOW_LV[x.lv],
    L = x.live,
    ph = showPhase(x),
    kv = (/** @type {string} */ a, /** @type {string} */ b) => '<div><b>' + a + '</b>' + b + '</div>',
    d = x.day - S.day;
  let h =
    '<div class="sec-box"><div><b>🎤 ' +
    esc(showName(x)) +
    '</b></div><div class="kv">' +
    kv('等級', V.n + '（' + V.d + '）') +
    kv('場館', esc(x.vn)) +
    kv(
      '觀眾',
      '約 ' + x.ppl.toLocaleString('en-US') + ' 人，外地觀眾約 ' + Math.round(V.far * 10) + ' 成', // prettier-ignore
    ) +
    kv('時間', (d ? '第 ' + x.day + ' 天（' + d + ' 天後）' : '今天') + '，14:00 進場、19:00 開演、22:00 散場') +
    kv('順利落幕', '協力金最多 ' + fmtMoney(V.pay) + '，評鑑與民意也會提高');
  if (L) {
    const now = S.inc.filter((i) => i.show === x.id).length;
    h += kv(
      '目前',
      '<span style="color:var(--amb)">' +
        (L.stop && ph === 2 ? '演出中止，提前散場' : SHOW_PH_N[Math.max(0, ph)]) +
        '</span>，結案 ' +
        L.ok +
        '、逾時 ' +
        L.fail +
        (now ? '、處理中 ' + now : '') +
        (L.med ? '、現場自行處理 ' + L.med : ''),
    );
  }
  h += '</div></div>';
  h +=
    '<div class="sub" style="margin:4px 0">' +
    (L
      ? '活動已開始，事前準備不能再更動。散場時推擠風險最高，附近的車先別派太遠。'
      : '14:00 進場前都可以安排。遇到颱風等災害會延期，已安排的準備保留。') +
    '</div>';
  return h + showPrepHTML(x);
}
/** 最近幾場的結果 */
function showLogHTML() {
  const L = S.show ? S.show.log : [];
  if (!L.length) return '';
  return (
    '<div class="shopg">最近的場次</div>' +
    L.map(
      (/** @type {any} */ r) =>
        '<div class="row" style="padding:2px 0"><span>' +
        esc(showName(r)) +
        ' <span class="sub">第 ' +
        r.day +
        ' 天 · ' +
        SHOW_LV[r.lv].n +
        ' · ' +
        esc(r.vn) +
        (r.stop ? ' · 中途取消' : '') +
        '</span></span><span class="sub">' +
        (r.n ? r.ok + '/' + r.n + ' 件' : '沒有出勤') +
        (r.med ? ' · 現場處理 ' + r.med : '') +
        ' · 評等 <b style="color:var(--' +
        (r.grade < 'C' ? 'grn' : 'amb') +
        ')">' +
        r.grade +
        '</b>' +
        (r.money ? ' · +' + fmtMoney(r.money) : '') +
        '</span></div>',
    ).join('')
  );
}
/** 災害管理科：大型活動 */
function showHTML() {
  const x = showNext();
  return (
    '<div class="shopg">下一場演唱會</div>' +
    (x
      ? showCardHTML(x)
      : '<div class="sub">目前沒有公告的場次。一般場次 2 天前公告，台灣知名 3 天前，國際知名 5 天前。</div>') +
    showLogHTML()
  );
}
/** 場館面板：這裡有演唱會才顯示 @param {any} m */
function showVenueHTML(m) {
  const x = showNext();
  return x && x.v === m.k ? '<div class="shopg">即將舉辦的活動</div>' + showCardHTML(x) : '';
}
