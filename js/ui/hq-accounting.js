// 局本部 · 會計室：公務預算試算、每日收支帳（分科目）、累計收支、預算撥入與保險理賠紀錄
'use strict';
function hqAcctHTML() {
  const F = econFree(),
    nextB = F.b,
    soon = depotAutoSoon();
  const A = S.acct || { days: [], tot: {} },
    crashes = S.crashLog || [],
    blogs = S.budgetLog || [];
  const mny = (v) =>
    '<span class="mono" style="color:' +
    (v > 0 ? 'var(--grn)' : v < 0 ? 'var(--red)' : 'var(--fg3)') +
    '">' +
    (v > 0 ? '+' : '') +
    fmtMoney(v) +
    '</span>';
  let h =
    '<div class="sec-box">' +
    '<div class="sec-h"><b>現有經費</b><span class="mono" style="color:var(--amb);font-size:14px">' +
    fmtMoney(S.money) +
    '</span></div>' +
    '<div class="sec-h" style="margin-top:4px"><b>明日可運用（撥款扣掉每天必付的錢）</b><span class="mono" style="color:' +
    (F.left < 0 ? 'var(--red)' : 'var(--grn)') +
    ';font-size:14px">' +
    (F.left > 0 ? '+' : '') +
    fmtMoney(F.left) +
    '</span></div><div class="sub">訓練、大修、採購與新分隊都從這裡和現有經費支應。</div>' +
    '<div class="kv" style="margin:5px 0 4px">' +
    '<div><b>經常門（人事與業務，固定撥付）</b>' +
    fmtMoney(nextB.recur) +
    '</div>' +
    '<div><b>政策預算基本額度（第 ' +
    (S.day + 1) +
    ' 日）</b>' +
    fmtMoney(nextB.base) +
    (nextB.stBonus ? ' +分隊 ' + fmtMoney(nextB.stBonus) : '') +
    '</div>' +
    '<div><b>評鑑係數（評鑑 ' +
    Math.round(S.rep) +
    '）</b>×' +
    nextB.repFac.toFixed(2) +
    '</div>' +
    '<div><b>議會審議係數（議會關係 ' +
    Math.round(S.hz && S.hz.rel ? S.hz.rel.pol : 50) +
    '）</b>×' +
    (nextB.polFac || 1).toFixed(2) +
    '</div>' +
    '<div><b>民力關係係數（總隊 ' +
    civGlobalMetrics().rel +
    '）</b><span style="color:' +
    ((nextB.civFac || 1) > 1 ? 'var(--grn)' : (nextB.civFac || 1) < 1 ? 'var(--red)' : 'var(--fg)') +
    '">×' +
    (nextB.civFac || 1).toFixed(2) +
    '</span></div>' +
    '<div><b>年度預算係數（去年執行率與施政目標）</b><span style="color:' +
    ((nextB.yrFac || 1) > 1 ? 'var(--grn)' : (nextB.yrFac || 1) < 1 ? 'var(--red)' : 'var(--fg)') +
    '">×' +
    (nextB.yrFac || 1).toFixed(2) +
    '</span> → 合計撥款 ' +
    fmtMoney(nextB.gross) +
    (nextB.capped ? ' <span class="sub">（達市府上限）</span>' : '') +
    '</div>' +
    '<div><b>指揮中心日維護</b>' +
    (nextB.upkeep ? '-' + fmtMoney(nextB.upkeep) : '0萬') +
    '</div>' +
    '<div><b>分隊廳舍維護與折舊</b>' +
    (nextB.bld ? '-' + fmtMoney(nextB.bld) : '0萬') +
    '</div>' +
    '<div><b>分隊業務費（油料、水電、裝備汰換）</b>-' +
    fmtMoney(nextB.ops) +
    '</div>' +
    '<div><b>超勤加班費</b>-' +
    fmtMoney(F.ot) +
    '</div>' +
    '<div><b>車輛例行保養</b>-' +
    fmtMoney(F.maint) +
    '</div>' +
    (F.burden ? '<div><b>人事負擔</b>-' + fmtMoney(F.burden) + '</div>' : '') +
    (F.pay ? '<div><b>本俸調高</b>-' + fmtMoney(F.pay) + '</div>' : '') +
    (F.care ? '<div><b>隊員健康措施</b>-' + fmtMoney(F.care) + '</div>' : '') +
    '<div><b>跨縣市人情</b>' +
    maFavorTxt() +
    '</div>' +
    '</div>' +
    foldTip(
      'acctRule',
      '每日預算怎麼算、年底結餘會不會被收回',
      '撥款分兩部分。經常門付人事與業務，每天固定撥，不受評鑑影響，每個新年度調升 ' +
        Math.round(ECON.recurYr * 100) +
        '%。政策預算看表現：日常案件與公務計入評鑑，評鑑越高撥越多（最高 ×1.35，高於 100 的部分每天淡化 10%）；政策預算基本額度上限 ' +
        fmtMoney(ECON.dailyBaseCap) +
        '、加成後上限 ' +
        fmtMoney(econBudgetCap()) +
        '，親自指揮戰術案件另核發專案獎金。年度預算「用多少、明年編多少」：年終結餘超過約 ' +
        TERM_KEEP_D +
        ' 天份撥款的部分有一半要繳回市庫，執行率太低明年還會縮編（詳見市政府「局長任期」）。',
    ) +
    '</div>';
  if (soon.n)
    h +=
      '<div class="note" style="margin:4px 0">快到大修門檻的車有 ' +
      soon.n +
      ' 輛，估計要 ' +
      fmtMoney(soon.cost) +
      (soon.on ? '，保養廠會自動分批送修，請先留錢。' : '。自動排程已關閉，要自己到保養廠送修。') +
      '</div>';
  h += cityLinkHTML('city', '特別預算', '評鑑夠高時可向市府提案');
  // 每日收支（最近 7 日，分科目）
  h +=
    '<div class="shopg">每日收支帳 <span class="sub">（最近 ' +
    Math.min(7, A.days.length) +
    ' 日；收入綠、支出紅）</span></div>';
  if (!A.days.length)
    h += '<div class="sub" style="padding:6px 8px">尚無收支紀錄：每日結算撥入預算、採購或核發獎金後會開始記帳。</div>';
  else {
    h += '<div class="sec-log">';
    /** @type {string[]} */
    const rows = [];
    for (const d of A.days.slice(0, 7)) {
      const t = acctSum(d.c);
      rows.push(
        '<div class="sec-lr"><span><b>第 ' +
          d.day +
          ' 日</b> <span class="sub">收入 ' +
          fmtMoney(t.inc) +
          ' · 支出 ' +
          fmtMoney(t.out) +
          '</span></span>' +
          mny(t.net) +
          '</div>' +
          '<div class="acct-cats">' +
          Object.keys(d.c)
            .sort((a, b) => Math.abs(d.c[b]) - Math.abs(d.c[a]))
            .map((k) => '<span>' + esc((ACCT_CAT[k] || [k])[0]) + ' ' + mny(d.c[k]) + '</span>')
            .join('') +
          '</div>',
      );
    }
    h += moreList('acctDays', rows, 2, '日');
    h += '</div>';
  }
  // 累計收支（依科目）
  const ks = Object.keys(A.tot);
  if (ks.length) {
    const t = acctSum(A.tot);
    h +=
      '<div class="shopg">累計收支（依科目） <span class="sub">收入 ' +
      fmtMoney(t.inc) +
      ' · 支出 ' +
      fmtMoney(t.out) +
      '</span></div><div class="kv">';
    for (const k of ks.sort((a, b) => Math.abs(A.tot[b]) - Math.abs(A.tot[a])))
      h += '<div><b>' + esc((ACCT_CAT[k] || [k])[0]) + '</b>' + mny(A.tot[k]) + '</div>';
    h += '</div>';
  }
  if (blogs.length) {
    h += '<div class="shopg">每日公務預算撥入紀錄</div><div class="sec-log">';
    /** @type {string[]} */
    const rows = [];
    for (const b of blogs.slice(0, 7)) {
      const cf = b.civFac != null ? b.civFac : 1;
      rows.push(
        '<div class="sec-lr"><span>第 ' +
          b.day +
          ' 日 · 評鑑 ' +
          b.rep +
          '（×' +
          b.repFac.toFixed(2) +
          '）' +
          ' · 民力 <b style="color:' +
          (cf > 1 ? 'var(--grn)' : cf < 1 ? 'var(--red)' : 'var(--fg2)') +
          '">×' +
          cf.toFixed(2) +
          '</b>' +
          (b.capped ? ' · <span class="sub">達上限</span>' : '') +
          (b.upkeep ? ' · 扣維護 ' + fmtMoney(b.upkeep) : '') +
          '</span>' +
          '<span class="mono" style="color:var(--grn)">+' +
          fmtMoney(b.net) +
          '</span></div>',
      );
    }
    h += moreList('acctBud', rows, 3, '日');
    h += '</div>';
  }
  if (crashes.length) {
    h += '<div class="shopg">車輛出勤事故與保險理賠紀錄</div><div class="sec-log">';
    /** @type {string[]} */
    const rows = [];
    for (const c of crashes.slice(0, 8)) {
      rows.push(
        '<div class="sec-lr"><span>第 ' +
          c.day +
          ' 日 · <b style="color:' +
          (c.severe ? 'var(--red)' : 'var(--amb)') +
          '">' +
          esc(c.cs) +
          '</b>（' +
          (c.severe ? '事故報廢' : '報停大修') +
          '）<span class="sub">｜' +
          esc(c.tier) +
          '</span></span>' +
          '<span class="mono" style="color:' +
          (c.comp > 0 ? 'var(--grn)' : 'var(--fg3)') +
          '">' +
          (c.comp > 0 ? '+' + fmtMoney(c.comp) : '0萬') +
          '</span></div>',
      );
    }
    h += moreList('acctCrash', rows, 4, '件');
    h += '</div>';
  }
  return h;
}

/** 特別預算：拿政績（評鑑）去市政府爭取 */
function hqSpbHTML() {
  const Q = spbQuote();
  const last = S.council && S.council.spb;
  return (
    '<div class="shopg">特別預算</div><div class="sec-box"><div class="sub">日常預算只隨年資小幅成長，評鑑係數最高 ×1.35。要更多經費得拿政績去爭取：評鑑 ' +
    SPB_MIN_REP +
    ' 以上可向市府提案，耗用評鑑 ' +
    Q.cost +
    '，每 ' +
    SPB_CD +
    ' 天一次。金額看評鑑、議會關係（×' +
    Q.polF.toFixed(2) +
    '）、上週到場時效（×' +
    Q.kpiF.toFixed(2) +
    '）' +
    (Q.praise > 1 ? '與議會表揚（×1.25）' : '') +
    '。</div><button class="hqnewst" data-spbud="1"' +
    (Q.ok ? '' : ' disabled') +
    '>提案特別預算：預估 +' +
    fmtMoney(Q.amt) +
    (Q.ok ? '' : '（' + Q.why + '）') +
    '</button>' +
    (last ? '<div class="sub">上次核定：第 ' + last.day + ' 天 +' + fmtMoney(last.amt) + '</div>' : '') +
    '</div>'
  );
}
