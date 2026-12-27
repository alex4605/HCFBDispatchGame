// 局本部 · 民力運用科的分頁：總覽、訓練、活動
'use strict';

function civOverviewHTML() {
  const g = civGlobalMetrics();
  const pol = S.hz && S.hz.rel ? S.hz.rel.pol : 50;
  const med = S.hz && S.hz.rel ? S.hz.rel.med : 50;
  const budPct = Math.round((g.budgetMul - 1) * 100);
  const donPct = Math.round(g.donBonus * 100);
  const gs = hqGearStats().fire;
  const fLine = HQ_GEAR_LINES.fire.items;
  const lbl = (k) => {
    const it = fLine.find((x) => x.k === k);
    const t = it && it.tiers.find((z) => z.id === gs[k]);
    return t ? t.short : '';
  };

  return (
    civChiefHTML() +
    '<div class="civ-grid">' +
    civSectorCardHTML('urban') +
    civSectorCardHTML('rural') +
    '</div>' +
    '<div class="civ-link mono">' +
    '<div><span>全市總隊關係</span><b style="color:' +
    civBarCol(g.rel, 'rel') +
    '">' +
    g.rel +
    '</b></div>' +
    '<div><span>公務預算加成</span><b style="color:' +
    (budPct > 0 ? 'var(--grn)' : budPct < 0 ? 'var(--red)' : 'var(--fg)') +
    '">' +
    (budPct >= 0 ? '+' : '') +
    budPct +
    '%</b></div>' +
    '<div><span>民間捐贈加權</span><b style="color:' +
    (donPct > 0 ? 'var(--grn)' : donPct < 0 ? 'var(--red)' : 'var(--fg)') +
    '">' +
    (donPct >= 0 ? '+' : '') +
    donPct +
    '%' +
    (g.donBoost ? ' 餐會' : '') +
    '</b></div>' +
    '<div><span>議會 / 媒體</span><b>' +
    pol +
    ' / ' +
    med +
    '</b></div>' +
    '</div>' +
    '<div class="shopg">全市中後期大型民力專案 <span class="sub">' +
    (g.baseBuilt
      ? '（✓ 戰術訓練基地已啟用：老化減半・義消+上限 +6%・集結提速 15%・專長訓練 -20%）'
      : '（跨板塊大型資本與聯防演練）') +
    '</span></div><div class="civ-list">' +
    CIV_PROJ.map((d) => {
      const doneOnce = !!(d.once && g.baseBuilt);
      const cd = civCdLeft('all', d.k);
      const why = d.once && !doneOnce ? civBaseWhy() : '';
      const noCash = S.money < d.cost;
      const dis = doneOnce || !!why || cd > 0 || noCash;
      const btnTxt = doneOnce ? '✓ 已建置' : why ? why : cd > 0 ? '冷卻 ' + cd + ' 天' : '核定 ' + fmtMoney(d.cost);
      return (
        '<div class="civ-item"><div class="civ-ih"><div><b>' +
        esc(d.n) +
        '</b><div class="civ-gain">' +
        esc(d.gain) +
        '</div><div class="sub">' +
        esc(d.risk) +
        '</div></div><button data-civproj="' +
        d.k +
        '" class="' +
        (!dis ? 'on' : '') +
        '"' +
        (dis ? ' disabled' : '') +
        '>' +
        btnTxt +
        (d.cd && !dis ? '<span class="sub">冷卻 ' + d.cd + ' 日</span>' : '') +
        '</button></div></div>'
      );
    }).join('') +
    '</div>' +
    hqGearTrackHTML('fire', ['ldv']) +
    '<div class="shopg">現行全市消防防護裝備同步狀態</div>' +
    '<div class="hqstlist">' +
    '<span class="hqst' +
    (gs.helmet !== 'en443' ? ' on' : '') +
    '">頭盔 <i>' +
    lbl('helmet') +
    '</i></span>' +
    '<span class="hqst' +
    (gs.suit !== 'en469' ? ' on' : '') +
    '">消防衣 <i>' +
    lbl('suit') +
    '</i></span>' +
    '<span class="hqst' +
    (gs.boots !== 'f2a' ? ' on' : '') +
    '">消防鞋 <i>' +
    lbl('boots') +
    '</i></span>' +
    '<span class="hqst' +
    (gs.pass !== 'std' ? ' on' : '') +
    '">救命器 <i>' +
    lbl('pass') +
    '</i></span>' +
    '</div>'
  );
}

function civTrainHTML(secKey) {
  const m = civMetrics(secKey);
  const M = m.meta;
  const sp = m.specProg || {};
  const specTxt = (sk, maxLv, extra) => {
    const lv = m.specs[sk] || 0;
    const pr = sp[sk] || 0;
    const base = lv
      ? 'Lv.' + lv + '/' + maxLv + (lv < maxLv && pr > 0 ? '（往 Lv.' + (lv + 1) + '：' + pr + '%）' : '')
      : pr > 0
        ? '籌訓中 ' + pr + '%'
        : '未編成';
    return extra ? base + extra : base;
  };
  const rosterRows = [
    ['義', '#7a6a3a', '一般義消', '常備', '外圍水線、鄰棟防護與乾淨無煙空間初搜'],
    [
      '義+',
      '#4e7c36',
      '火場搶救義消+',
      '占比 ' + m.volpRate + '%（上限 ' + m.volpCap + '%）',
      (m.maskEquipped ? '已配個人面罩／肺力閥 · ' : '') + '可拉幫浦水線入室攻堅、門控與深搜',
    ],
    [
      '鳳凰',
      '#2d6fa3',
      '鳳凰救護義消',
      specTxt(
        'ems',
        CIV_SPEC_MAX.ems,
        m.specs.ems ? ' · 現時協勤約 ' + Math.round(civPhoenixRate(secKey) * 100) + '%' : '',
      ),
      CIV_SPEC_META.ems.desc,
    ],
    ['搜義', '#b97122', '山域／水域搜救義消', specTxt('resc', CIV_SPEC_MAX.resc, ''), CIV_SPEC_META.resc.desc],
    ['資通', '#3e7482', '資通／後勤支援義消', specTxt('log', CIV_SPEC_MAX.log, ''), CIV_SPEC_META.log.desc],
  ];
  const pick = civVolTrainPick(secKey);
  let h = civVolHTML('vol_sec', secKey, pick) + civSecPickerHTML(secKey);
  h += '<div class="shopg">' + M.short + '板塊義消兵力編成（合併戰術動員）</div><div class="civ-roster">';
  for (const [tag, col, name, st, desc] of rosterRows) {
    h +=
      '<div class="civ-rr"><i class="civ-tag" style="background:' +
      col +
      '">' +
      tag +
      '</i><div><b>' +
      name +
      '</b> <span class="mono civ-rst">' +
      st +
      '</span><div class="sub">' +
      desc +
      '</div></div></div>';
  }
  h +=
    '</div><div class="shopg">排程專長訓練與裝備配發 <span class="sub">（經費＋冷卻天數）</span></div><div class="civ-list">';

  for (const d of CIV_TRAIN) {
    const cd = civCdLeft(secKey, d.k);
    const doneOnce = !!(d.once && m.maskEquipped);
    const maxLv = d.spec ? CIV_SPEC_MAX[d.spec] || 2 : 2;
    const maxSpec = !!(d.spec && (m.specs[d.spec] || 0) >= maxLv);
    const lowProf = !!(d.minProf && m.prof < d.minProf);
    const cost = civTrainCost(d, secKey);
    const noCash = S.money < cost;
    const dis = doneOnce || maxSpec || lowProf || cd > 0 || noCash;
    const specLv = d.spec ? m.specs[d.spec] || 0 : 0;
    const specPr = d.spec ? sp[d.spec] || 0 : 0;
    const specStep = d.spec && !maxSpec ? civSpecStep(secKey, d.spec) : 0;
    const btnTxt = doneOnce
      ? '✓ 已配發'
      : maxSpec
        ? '✓ 已滿級'
        : lowProf
          ? '需專業 ' + d.minProf
          : cd > 0
            ? '冷卻 ' + cd + ' 天'
            : '辦理 ' + fmtMoney(cost);
    h +=
      '<div class="civ-item">' +
      '<div class="civ-ih"><div><b>' +
      esc(d.n) +
      '</b>' +
      civVolTag('vol_sec', !!pick && pick.k === d.k) +
      (d.spec && !maxSpec
        ? ' <span class="civ-disc" style="background:rgba(45,111,163,.2);color:#93c5fd">Lv.' +
          specLv +
          '/' +
          maxLv +
          ' · 進度 ' +
          specPr +
          '%（本次 +' +
          specStep +
          '%）</span>'
        : '') +
      (d.k === 'mask_pkg' && m.maskDiscount && !doneOnce ? ' <span class="civ-disc">宮廟／企業贊助 -35%</span>' : '') +
      '<div class="civ-gain">' +
      esc(d.gain) +
      '</div><div class="sub">' +
      esc(d.risk) +
      '</div></div>' +
      '<button data-civtr="' +
      secKey +
      ':' +
      d.k +
      '" class="' +
      (!dis ? 'on' : '') +
      '"' +
      (dis ? ' disabled' : '') +
      '>' +
      btnTxt +
      (d.cd && !dis ? '<span class="sub">冷卻 ' + d.cd + ' 日</span>' : '') +
      '</button></div></div>';
  }
  return h + '</div>';
}

function civActHTML(secKey) {
  const c = civEnsure();
  const M = CIV_SEC_META[secKey];
  const pick = civVolActPick(secKey);
  let h = civVolHTML('vol_chief', secKey, pick) + civSecPickerHTML(secKey);
  h +=
    '<div class="shopg">' +
    M.short +
    '板塊組織活動與世代治理 <span class="sub">（維繫總隊關係・控管資訊紅線）</span></div><div class="civ-list">';
  for (const d of CIV_ACT) {
    const cd = civCdLeft(secKey, d.k);
    const noCash = S.money < d.cost;
    const dis = cd > 0 || noCash;
    const title = secKey === 'rural' && d.ruralN ? d.ruralN : d.n;
    const btnTxt = cd > 0 ? '冷卻 ' + cd + ' 天' : '舉辦 ' + fmtMoney(d.cost);
    h +=
      '<div class="civ-item">' +
      '<div class="civ-ih"><div><b>' +
      esc(title) +
      '</b>' +
      civVolTag('vol_chief', !!pick && pick.k === d.k) +
      '<div class="civ-gain">' +
      esc(d.gain) +
      '</div><div class="sub">' +
      esc(d.risk) +
      '</div></div>' +
      '<button data-civact="' +
      secKey +
      ':' +
      d.k +
      '" class="' +
      (!dis ? 'on' : '') +
      '"' +
      (dis ? ' disabled' : '') +
      '>' +
      btnTxt +
      (!dis ? '<span class="sub">冷卻 ' + d.cd + ' 日</span>' : '') +
      '</button></div></div>';
  }
  h += '</div>';

  if (c.log.length) {
    h += '<div class="shopg">近期民力治理與裁示紀錄</div><div class="sec-log">';
    for (const r of c.log.slice(0, 8)) {
      h +=
        '<div class="sec-lr"><span style="color:' +
        (r.tone === 'warn' ? 'var(--amb)' : 'var(--fg)') +
        '"><b class="mono">D' +
        r.day +
        '</b> ' +
        esc(r.text) +
        '</span></div>';
    }
    h += '</div>';
  }
  return h;
}

/** 民力運用科子頁面按鈕 */
function civSubHTML() {
  const sub = civEnsure().ui.sub || 'ov';
  const b = (k, t) => '<button data-civsub="' + k + '"' + (sub === k ? ' class="on"' : '') + '>' + t + '</button>';
  return (
    '<div class="prev-sub civ-sub">' +
    b('ov', '📊 總覽') +
    b('train', '🎯 訓練分科') +
    b('act', '🤝 活動世代') +
    '</div>'
  );
}

function hqCivilFullHTML() {
  const { sub = 'ov', sec = 'urban' } = civEnsure().ui;
  return civCrisisHTML() + (sub === 'train' ? civTrainHTML(sec) : sub === 'act' ? civActHTML(sec) : civOverviewHTML());
}
