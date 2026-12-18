// 局本部 · 秘書室：局長任期、本年度施政目標進度、歷年考核紀錄
'use strict';

function hqTermHTML() {
  if (typeof termEnsure !== 'function') return '';
  const T = termEnsure();
  const M = TERM_MAYORS[T.mayor] || TERM_MAYORS[0];
  const gs = termGoalState(T);
  const left = termDaysLeft(T);
  const ex = termExec(T.y);
  const R = termReturnQuote();
  let h =
    '<div class="shopg">局長任期與施政目標</div><div class="sec-box">' +
    '<div class="sec-h"><b>第 ' +
    T.n +
    ' 任 · 第 ' +
    T.yr +
    ' / ' +
    TERM_YRS +
    ' 年度</b><span class="mono">' +
    (left ? '距年終考核 ' + (left + 1) + ' 天' : '今天結束後考核') +
    '</span></div>' +
    '<div class="sub" style="margin:3px 0 5px">' +
    esc(M.n) +
    '：' +
    esc(M.d) +
    '。一年度 ' +
    TERM_YR +
    ' 天，四個年度考核累計達成率決定是否續聘；本任已達成 ' +
    T.met +
    ' 項。</div><div class="kv">';
  for (const g of gs)
    h +=
      '<div><b>' +
      esc(g.n) +
      (g.k === M.pref ? ' <span class="sub">（市長重點）</span>' : '') +
      '</b><span style="color:' +
      (g.ok ? 'var(--grn)' : 'var(--red)') +
      '">' +
      g.vS +
      ' / 目標 ' +
      (TERM_GOALS[g.k].low ? '≤ ' : '≥ ') +
      g.tS +
      (g.ok ? ' ✓' : '') +
      '</span></div>';
  h +=
    '<div><b>本年度預算執行率</b>' +
    Math.round(ex.rate * 100) +
    '%（收 ' +
    fmtMoney(ex.inc) +
    '、支 ' +
    fmtMoney(ex.out) +
    '）</div>' +
    '<div><b>若今天結算：結餘繳回</b>' +
    (R.ret ? '<span style="color:var(--red)">-' + fmtMoney(R.ret) + '</span>' : '0萬') +
    '（可保留 ' +
    fmtMoney(R.keep) +
    '）</div>' +
    '<div><b>今年年度預算係數</b>×' +
    T.budMul.toFixed(2) +
    '</div></div>' +
    '<div class="sub">年終考核：每達成一項評鑑 +3、議會關係 +2，沒達成各 -3、-2；明年預算 = 0.8 + 0.25×執行率 + 0.05×達成數（' +
    TERM_MUL_MIN +
    '～' +
    TERM_MUL_MAX +
    '）。議會關係低於 ' +
    TERM_FREEZE_POL +
    '：特別預算凍結，年終還會刪減員額。</div>';
  if (T.log.length) {
    h += '<div class="sub" style="margin-top:6px"><b>歷年考核</b></div>';
    for (const r of T.log.slice(0, 6))
      h +=
        '<div class="sub">第 ' +
        r.n +
        ' 任第 ' +
        r.yr +
        ' 年度（第 ' +
        r.day +
        ' 天）：達成 ' +
        r.met +
        '/' +
        r.goals.length +
        '，執行率 ' +
        r.exec +
        '%，明年 ×' +
        r.mul.toFixed(2) +
        (r.ret ? '，繳回 ' + fmtMoney(r.ret) : '') +
        (r.cut ? '，' + esc(r.cut) : '') +
        (r.end === 'stay'
          ? '，<b style="color:var(--grn)">續聘</b>'
          : r.end === 'out'
            ? '，<b style="color:var(--red)">未續聘</b>'
            : '') +
        '</div>';
  }
  return h + '</div>';
}

/** 任期屆滿未續聘的結束畫面標題 */
function termOverTitle() {
  const O = S.term && S.term.out;
  if (!O) return '';
  return O.mayor + '未續聘：任期內施政目標達成 ' + O.met + ' / ' + O.max + ' 項';
}
