// 秘書室：民間／廟宇／企業捐贈的待辦清單與受贈紀錄（由 hq-pages.js 拆出）
'use strict';

/** 捐贈捷徑要去哪：只有一件就直接開交車規劃，多件則到秘書室挑 */
function hqDonGo() {
  const L = S.donations || [];
  return L.length === 1 && L[0].allowCodes.length ? 'data-doncfg="' + L[0].id + '"' : 'data-hqtab="sec"';
}

/** 捐贈待辦清單：每件直接附「規劃交車」與「婉謝」 */
function hqDonHTML() {
  const dons = S.donations || [];
  let h = '<div class="shopg">🎁 捐贈待辦 <span class="sub">（' + dons.length + ' / 8）</span></div>';
  if (!dons.length)
    return (
      h +
      '<div class="sub" style="padding:8px 10px;background:var(--pnl2);border:1px solid var(--line);border-radius:7px;line-height:1.55">目前沒有捐贈案。民意 45 以上開始有廟宇、企業與熱心市民來函，越高越常見；捐什麼車則看評鑑（115／145 以上有機會捐大型救災車）。</div>'
    );
  h += '<div class="sec-list">';
  /** @type {string[]} */
  const cards = [];
  for (const d of dons) {
    if (d.eq || d.lg) {
      cards.push(hqDonGearCard(d));
      continue;
    }
    const codeTxt = d.fixedCode
      ? CODE[d.fixedCode].n + '（捐方指定）'
      : '自選車種（' +
        d.allowCodes
          .slice(0, 4)
          .map((c) => CODE[c].n)
          .join('／') +
        (d.allowCodes.length > 4 ? '…' : '') +
        '）';
    const stTxt =
      d.fixedSt != null
        ? (ST_FULL[SPOT[d.fixedSt].n] || SPOT[d.fixedSt].n + '分隊') + '（捐方指定）'
        : '分隊由局本部選';
    const kCls = d.kind === 'temple' ? 'tm' : d.kind === 'corp' ? 'cp' : 'ct';
    cards.push(
      '<div class="sec-card"><div class="sec-ctop"><div class="sec-ct1"><span class="sec-tag ' +
        kCls +
        '">' +
        d.kindLbl +
        '</span><b>' +
        esc(d.donor) +
        '</b><span class="mono" style="color:var(--amb)" title="超出的部分由局庫補貼">' +
        fmtMoney(d.budget) +
        '</span></div><div class="sub sec-ct2">第 ' +
        d.day +
        ' 日來函 · ' +
        esc(codeTxt) +
        ' · ' +
        esc(stTxt) +
        '</div><div class="sub" style="line-height:1.5;color:var(--fg)">「' +
        esc(d.note) +
        '」</div><div class="row" style="justify-content:flex-start;gap:6px;padding:4px 0 0"><button data-doncfg="' +
        d.id +
        '" class="on">🔧 規劃交車</button><button data-donrej="' +
        d.id +
        '">婉謝</button></div></div></div>',
    );
  }
  return h + moreList('donList', cards, 3, '件') + '</div>';
}

/** 裝備或耗材捐贈的卡片：直接列出可以裝的車，按一下就配發 @param {any} d */
function hqDonGearCard(d) {
  const kCls = d.kind === 'temple' ? 'tm' : d.kind === 'corp' ? 'cp' : 'ct';
  let b;
  if (d.lg)
    b =
      '<button data-dongear="' +
      d.id +
      ':0" class="on">收下，存進' +
      LG_K[d.lg].n +
      '（目前 ' +
      Math.floor(lgDaysOf(d.lg)) +
      ' 天份）</button>';
  else {
    const L = donGearUnits(d).map(
      (u) =>
        '<button data-dongear="' +
        d.id +
        ':' +
        u.id +
        '" title="' +
        CODE[u.code].n +
        '">裝到 ' +
        esc(u.cs) +
        '</button>',
    );
    b =
      '<div class="sub" style="width:100%">' +
      (L.length
        ? '選要裝到哪輛車（只列裝得下、還沒有同級裝備的），剩 ' + d.eq.n + ' 組'
        : '目前沒有裝得下又缺這項裝備的車；可以先到改裝中心騰出空間，或婉謝') +
      '</div>' +
      moreList('donGear' + d.id, L, 6, '輛');
  }
  return (
    '<div class="sec-card"><div class="sec-ctop"><div class="sec-ct1"><span class="sec-tag ' +
    kCls +
    '">' +
    d.kindLbl +
    '</span><b>' +
    esc(d.donor) +
    '</b><span class="mono" style="color:var(--amb)">' +
    fmtMoney(d.budget) +
    '</span></div><div class="sub sec-ct2">第 ' +
    d.day +
    ' 日來函 · ' +
    (d.lg ? '捐贈耗材' : '捐贈裝備 · 剩款捐贈方同意轉作後勤') +
    '</div><div class="sub" style="line-height:1.5;color:var(--fg)">「' +
    esc(d.note) +
    '」</div><div class="row" style="justify-content:flex-start;gap:6px;padding:4px 0 0;flex-wrap:wrap">' +
    b +
    '<button data-donrej="' +
    d.id +
    '">婉謝</button></div></div></div>'
  );
}

/** 近期受贈名錄 */
function hqDonDoneHTML() {
  const done = S.donDone || [];
  let h = '';
  if (done.length) {
    h +=
      '<div class="shopg">近期受贈名錄 <span class="sub">（最近 ' +
      Math.min(6, done.length) +
      ' 筆）</span></div><div class="sec-log">';
    for (const r of done.slice(0, 6)) {
      if (r.gear) {
        h +=
          '<div class="sec-lr"><span>第 ' +
          r.day +
          ' 日 · <b>' +
          esc(r.gear) +
          '</b>' +
          (r.cs ? '（' + esc(r.cs) + '）' : '') +
          '<span class="sub">｜' +
          esc(r.donor) +
          '</span></span><span class="mono">全額受贈</span></div>';
        continue;
      }
      h +=
        '<div class="sec-lr"><span>第 ' +
        r.day +
        ' 日 · <b>' +
        esc(r.cs) +
        '</b>（' +
        CODE[r.code].n +
        ' → ' +
        esc(r.st) +
        '）<span class="sub">｜' +
        esc(r.donor) +
        '</span></span>' +
        '<span class="mono">' +
        (r.copay > 0 ? '補貼 ' + fmtMoney(r.copay) : '全額受贈' + (r.kept ? '，餘款 ' + fmtMoney(r.kept) : '')) +
        '</span></div>';
    }
    h += '</div>';
  }
  return h;
}
