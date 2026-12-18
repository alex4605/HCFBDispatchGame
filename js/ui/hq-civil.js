// 局本部 · 民力運用科介面：雙板塊（都市／鄉間）四維參數儀表板、三～四難危機裁量、訓練與專責分科、活動與世代治理
'use strict';

function civBarCol(v, kind) {
  if (kind === 'info') return v >= 76 ? 'var(--red)' : v >= 68 ? 'var(--amb)' : 'var(--blu)';
  if (kind === 'rel') return v >= 65 ? 'var(--grn)' : v >= 35 ? 'var(--amb)' : 'var(--red)';
  return v >= 65 ? 'var(--grn)' : v >= 42 ? 'var(--amb)' : 'var(--red)';
}

function civCrisisHTML() {
  const c = civEnsure();
  if (!c.crisis) return '';
  const cr = c.crisis;
  const def = CIV_CRISES[cr.type];
  if (!def) return '';
  const secM = CIV_SEC_META[cr.sec] || CIV_SEC_META.urban;
  const age = Math.max(0, S.day - cr.day);
  const optsHTML = def.opts
    .map((o) => {
      const cls = o.tone === 'law' ? 'on' : o.tone === 'mid' ? 'hz-mid' : 'hz-risk';
      const noCash = !!(o.cost && S.money < o.cost);
      return (
        '<button class="' +
        cls +
        '" data-civcr="' +
        o.k +
        '"' +
        (noCash ? ' disabled title="經費不足"' : '') +
        '><b>' +
        esc(o.t) +
        (o.cost ? ' <span class="mono">（' + fmtMoney(o.cost) + '）</span>' : '') +
        '</b><span class="sub">' +
        esc(o.sub) +
        '</span></button>'
      );
    })
    .join('');
  return (
    '<div class="sec-box hz-dlg civ-crisis' +
    (def.good ? ' civ-good' : '') +
    '">' +
    '<div class="sec-h"><b>' +
    (def.good ? '✨ ' : '⚠ ') +
    esc(def.tag) +
    ' · ' +
    secM.ic +
    ' ' +
    secM.short +
    '板塊</b><span class="sub" style="color:' +
    (def.good ? 'var(--grn)' : age >= 2 ? 'var(--red)' : 'var(--amb)') +
    '">' +
    (def.good
      ? '機會 · ' + Math.max(0, 3 - age) + ' 日內回覆（逾期失效，不扣分）'
      : age >= 2
        ? '已逾期 ' + age + ' 日（持續失分）'
        : '第 ' + cr.day + ' 日急件 · 請裁示') +
    '</span></div>' +
    (typeof portraitHqAvatarSVG === 'function' && typeof portraitCivCrisisRole === 'function'
      ? '<div style="display:flex;gap:8px;align-items:center;margin:4px 0 6px">' +
        portraitHqAvatarSVG(portraitCivCrisisRole(cr.type), 56) +
        '<div style="min-width:0;flex:1"><div class="civ-cr-title" style="margin:0">' +
        esc(def.title) +
        '</div><div class="sub civ-cr-desc" style="margin:2px 0 0">' +
        esc(def.desc(secM.short)) +
        '</div></div></div>'
      : '<div class="civ-cr-title">' +
        esc(def.title) +
        '</div><div class="sub civ-cr-desc">' +
        esc(def.desc(secM.short)) +
        '</div>') +
    '<div class="hz-opts">' +
    optsHTML +
    '</div></div>'
  );
}

function civSectorCardHTML(secKey) {
  const m = civMetrics(secKey);
  const M = m.meta;
  const infoThr = M.leakThr;
  const meter = (lbl, val, kind, extra) => {
    const col = civBarCol(val, kind);
    const thrMark =
      kind === 'info'
        ? '<em class="civ-thr" style="left:' + infoThr + '%" title="資訊外洩警戒紅線（' + infoThr + '）"></em>'
        : '';
    return (
      '<div class="civ-m">' +
      '<span class="civ-ml">' +
      lbl +
      '</span>' +
      '<span class="civ-bar"><i style="width:' +
      val +
      '%;background:' +
      col +
      '"></i>' +
      thrMark +
      '</span>' +
      '<span class="mono civ-mv" style="color:' +
      col +
      '">' +
      val +
      '</span>' +
      (extra ? '<span class="civ-mtag">' + extra + '</span>' : '') +
      '</div>'
    );
  };
  const infoTag =
    m.leakRisk === 'high'
      ? '<b style="color:var(--red)">外洩紅線</b>'
      : m.leakRisk === 'warn'
        ? '<b style="color:var(--amb)">逼近紅線</b>'
        : m.pushMuted
          ? '<b style="color:var(--blu)">停推中</b>'
          : '';
  const relTag = m.relWarn
    ? '<b style="color:var(--red)">失衡</b>'
    : m.rel >= 65
      ? '<b style="color:var(--grn)">贊助資格</b>'
      : '';
  const profTag = m.prof >= 55 ? '<b style="color:var(--grn)">達面罩線</b>' : '';
  const specTxt = ['ems', 'resc', 'log']
    .map((k) => {
      const lv = m.specs[k] || 0;
      const sm = CIV_SPEC_META[k];
      return (
        '<span class="civ-sp' +
        (lv > 0 ? ' on' : '') +
        '"' +
        (lv > 0 ? ' style="border-color:' + sm.col + ';color:#eaf2f8"' : '') +
        '>' +
        sm.tag +
        ' Lv.' +
        lv +
        '</span>'
      );
    })
    .join('');

  return (
    '<div class="civ-sec">' +
    '<div class="civ-sech"><b>' +
    M.ic +
    ' ' +
    M.n +
    '</b><span class="mono civ-vp' +
    (m.capped ? ' cap' : '') +
    '" title="義消+ 實質占比 / 青壯年結構上限">義消+ ' +
    m.volpRate +
    '% / 上限 ' +
    m.volpCap +
    '%</span></div>' +
    meter('總隊關係', m.rel, 'rel', relTag) +
    meter('專業度　', m.prof, 'prof', profTag) +
    meter('資訊度　', m.info, 'info', infoTag) +
    '<div class="civ-m">' +
    '<span class="civ-ml">年齡結構</span>' +
    '<span class="civ-bar civ-agebar"><i style="width:' +
    m.youth +
    '%;background:#4aa3df"></i><b style="width:' +
    m.senior +
    '%;background:#b8843c"></b></span>' +
    '<span class="mono civ-mv" style="color:' +
    (m.ageWarn ? 'var(--red)' : 'var(--fg)') +
    '">青' +
    m.youth +
    '%</span>' +
    '<span class="civ-mtag">' +
    (m.ageWarn ? '<b style="color:var(--red)">斷層警戒</b>' : '老' + m.senior + '%') +
    '</span>' +
    '</div>' +
    '<div class="civ-kpis">' +
    '<span>集結 <b class="mono">' +
    m.etaMin +
    '–' +
    m.etaMax +
    's</b></span>' +
    '<span>' +
    (m.isDay ? '日間出勤' : '夜間出勤') +
    ' <b class="mono">×' +
    m.daytimeMul.toFixed(2) +
    '</b></span>' +
    '<span>個人面罩 <b style="color:' +
    (m.maskEquipped ? 'var(--grn)' : 'var(--fg2)') +
    '">' +
    (m.maskEquipped ? '已配發' : '未配發') +
    '</b></span>' +
    '</div>' +
    '<div class="civ-splist">' +
    specTxt +
    '</div>' +
    '<div class="sub civ-secd">' +
    esc(M.desc) +
    '</div>' +
    '</div>'
  );
}

function civSecPickerHTML(secKey) {
  const m = civMetrics(secKey);
  const btn = (k) => {
    const M = CIV_SEC_META[k];
    const x = civMetrics(k);
    return (
      '<button data-civsec="' +
      k +
      '" class="' +
      (secKey === k ? 'on' : '') +
      '">' +
      M.ic +
      ' ' +
      M.short +
      '板塊 <span class="mono">義消+ ' +
      x.volpRate +
      '%</span></button>'
    );
  };
  return (
    '<div class="civ-pick">' +
    btn('urban') +
    btn('rural') +
    '</div>' +
    '<div class="civ-mini mono">' +
    '<span>關係 <b style="color:' +
    civBarCol(m.rel, 'rel') +
    '">' +
    m.rel +
    '</b></span>' +
    '<span>專業 <b style="color:' +
    civBarCol(m.prof, 'prof') +
    '">' +
    m.prof +
    '</b></span>' +
    '<span>資訊 <b style="color:' +
    civBarCol(m.info, 'info') +
    '">' +
    m.info +
    '</b>/' +
    m.meta.leakThr +
    '</span>' +
    '<span>青壯 <b>' +
    m.youth +
    '%</b></span>' +
    '<span>義消+ <b>' +
    m.volpRate +
    '/' +
    m.volpCap +
    '%</b></span>' +
    '</div>'
  );
}

function civChiefHTML() {
  if (typeof civChiefAdvise !== 'function') return '';
  const c = civEnsure();
  const ch = c.chief;
  const adv = civChiefAdvise();
  const modeBtns = CIV_CHIEF_MODES.map(
    (m) =>
      '<button data-civmode="' +
      m.k +
      '" class="' +
      (ch.mode === m.k ? 'on' : '') +
      '" title="' +
      esc(m.desc) +
      '">' +
      m.ic +
      ' ' +
      esc(m.n) +
      (adv.recMode === m.k && ch.mode === 'off' ? ' ★' : '') +
      '</button>',
  ).join('');
  const resBtns = [200, 400, 800]
    .map(
      (v) =>
        '<button data-civres="' +
        v +
        '" class="' +
        (ch.reserve === v ? 'on' : '') +
        '">留存 ' +
        fmtMoney(v) +
        '</button>',
    )
    .join('');
  const nx = adv.next;
  const canRunNow = !!(nx && S.money >= nx.cost);
  const urgCol = adv.urgency === 'danger' ? 'var(--red)' : adv.urgency === 'warn' ? 'var(--amb)' : 'var(--grn)';
  const curDef = CIV_CHIEF_MODES.find((m) => m.k === ch.mode) || CIV_CHIEF_MODES[0];
  return (
    '<div class="sec-box" style="margin-bottom:10px;border-color:' +
    (ch.mode !== 'off' ? 'rgba(93,202,165,.45)' : 'var(--line2)') +
    '">' +
    '<div class="sec-h"><b>🧭 民力運用科科長建議' +
    (ch.mode !== 'off' ? ' · 自動代理中（' + esc(curDef.n) + '）' : ' · 手動管理') +
    '</b><span class="sub" style="color:' +
    urgCol +
    '">' +
    (adv.urgency === 'danger' ? '⚠ 急需處置' : adv.urgency === 'warn' ? '● 建議關注' : '✓ 運作穩健') +
    '</span></div>' +
    (typeof portraitHqAvatarSVG === 'function'
      ? '<div style="display:flex;gap:8px;align-items:center;margin:4px 0 6px">' +
        portraitHqAvatarSVG('civ_chief', 56) +
        '<div style="min-width:0;flex:1;font-size:12px;line-height:1.5"><b>科長評估：</b>' +
        esc(adv.headline) +
        '</div></div>'
      : '<div style="font-size:12px;margin:4px 0 6px;line-height:1.5"><b>科長評估：</b>' +
        esc(adv.headline) +
        '</div>') +
    (nx
      ? '<div class="row" style="padding:5px 7px;margin:4px 0 6px;border-radius:5px;background:rgba(255,255,255,.04);gap:8px;align-items:center">' +
        '<div style="min-width:0;flex:1"><b>建議下一步：' +
        esc(nx.name) +
        '</b> <span class="mono" style="color:var(--amb)">' +
        fmtMoney(nx.cost) +
        '</span><div class="sub">' +
        esc(nx.reason) +
        '</div></div>' +
        '<button data-civchief="exec" class="' +
        (canRunNow ? 'on' : '') +
        '"' +
        (canRunNow ? '' : ' disabled title="經費不足"') +
        '>立即採納執行</button></div>'
      : '<div class="sub" style="margin:4px 0 6px">目前各項目皆在冷卻或已達階段目標，無須立即支出。</div>') +
    '<div class="sub" style="margin:4px 0 3px">設定科長治理大方向（選非「手動」即每日自動依方向編排，★ 為科長目前最建議方向）：</div>' +
    '<div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px">' +
    modeBtns +
    '</div>' +
    '<div class="sub" style="margin-bottom:5px">' +
    esc(curDef.desc) +
    '</div>' +
    '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:space-between">' +
    '<div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap"><span class="sub">自動代理安全底線</span>' +
    resBtns +
    '</div>' +
    '<button data-civchief="crisis" class="' +
    (ch.autoCrisis ? 'on' : '') +
    '" title="開啟後，若已設定自動大方向，待裁示危機／機會亦由科長依大方向代批">' +
    (ch.autoCrisis ? '✓ 危機事件自動代批' : '危機事件由局長親批') +
    '</button>' +
    '</div>' +
    (ch.last ? '<div class="sub" style="margin-top:5px;color:#93c5fd">最近動作：' + esc(ch.last) + '</div>' : '') +
    '</div>'
  );
}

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
    (g.baseBuilt ? '（✓ 戰術訓練基地已啟用：老化減半・義消+上限 +6%・集結提速 15%）' : '（跨板塊大型資本與聯防演練）') +
    '</span></div><div class="civ-list">' +
    CIV_PROJ.map((d) => {
      const doneOnce = !!(d.once && g.baseBuilt);
      const cd = civCdLeft('all', d.k);
      const noCash = S.money < d.cost;
      const dis = doneOnce || cd > 0 || noCash;
      const btnTxt = doneOnce ? '✓ 已建置' : cd > 0 ? '冷卻 ' + cd + ' 天' : '核定 ' + fmtMoney(d.cost);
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
        typeof CIV_SPEC_MAX !== 'undefined' ? CIV_SPEC_MAX.ems : 3,
        m.specs.ems
          ? ' · 現時協勤約 ' +
              Math.round((typeof civPhoenixRate === 'function' ? civPhoenixRate(secKey) : 0.25) * 100) +
              '%'
          : '',
      ),
      CIV_SPEC_META.ems.desc,
    ],
    [
      '搜義',
      '#b97122',
      '山域／水域搜救義消',
      specTxt('resc', typeof CIV_SPEC_MAX !== 'undefined' ? CIV_SPEC_MAX.resc : 2, ''),
      CIV_SPEC_META.resc.desc,
    ],
    [
      '資通',
      '#3e7482',
      '資通／後勤支援義消',
      specTxt('log', typeof CIV_SPEC_MAX !== 'undefined' ? CIV_SPEC_MAX.log : 2, ''),
      CIV_SPEC_META.log.desc,
    ],
  ];
  let h = civSecPickerHTML(secKey);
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
    const maxLv = d.spec && typeof CIV_SPEC_MAX !== 'undefined' ? CIV_SPEC_MAX[d.spec] || 2 : 2;
    const maxSpec = !!(d.spec && (m.specs[d.spec] || 0) >= maxLv);
    const lowProf = !!(d.minProf && m.prof < d.minProf);
    const cost = d.k === 'mask_pkg' ? m.maskCost : d.cost;
    const noCash = S.money < cost;
    const dis = doneOnce || maxSpec || lowProf || cd > 0 || noCash;
    const specLv = d.spec ? m.specs[d.spec] || 0 : 0;
    const specPr = d.spec ? sp[d.spec] || 0 : 0;
    const specStep = d.spec && !maxSpec && typeof civSpecStep === 'function' ? civSpecStep(secKey, d.spec) : 0;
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
  let h = civSecPickerHTML(secKey);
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
      '</b><div class="civ-gain">' +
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

function hqCivilFullHTML() {
  const c = civEnsure();
  const sub = c.ui.sub || 'ov';
  const sec = c.ui.sec || 'urban';
  const b = (k, t) => '<button data-civsub="' + k + '"' + (sub === k ? ' class="on"' : '') + '>' + t + '</button>';
  return (
    civCrisisHTML() +
    '<div class="prev-sub civ-sub">' +
    b('ov', '📊 總覽與雙板塊') +
    b('train', '🎯 訓練與專責分科') +
    b('act', '🤝 活動與世代治理') +
    '</div>' +
    (sub === 'train' ? civTrainHTML(sec) : sub === 'act' ? civActHTML(sec) : civOverviewHTML())
  );
}
