// @ts-check
// 緊急救護科 UI（EMOC 醫院急診看板、預立醫囑科技樹視窗、五等救護評鑑紀錄）與整合式人員裝備整備頁
// 接續檔：hq-ems-review.js（評核、週報、追蹤與救護技能）
'use strict';

/** @type {'emoc' | 'ops' | 'eval'} */
let hqEmsTab = 'emoc';
/** @type {'all' | 'exc' | 'good' | 'norm' | 'def' | 'liab'} */
let hqEmsEvalFilter = 'all';
/** @type {'all' | 'fire' | 'rescue' | 'ems'} */
let hqGearTab = 'all';
/** @type {'fleet' | 'buy' | 'gear'} */
let hqRescTab = 'fleet';

/** 統計三線人員裝備（消防・救助・救護）整體升級進度，供統一條目摘要顯示 */
function hqGearSummary() {
  const gs = hqGearStore();
  let upg = 0;
  let tot = 0;
  for (const lk of ['fire', 'rescue', 'ems']) {
    const ln = HQ_GEAR_LINES[lk];
    if (!ln) continue;
    for (const it of ln.items) {
      tot++;
      const curId = (gs[lk] && gs[lk][it.k]) || it.tiers[0].id;
      if (curId !== it.tiers[0].id) upg++;
    }
  }
  return { upg, tot };
}

/** 整合式「人員裝備整備」頁（將災害搶救與緊急救護之個人裝備統一收納至單一條目） */
function hqGearUnifiedHTML() {
  const sum = hqGearSummary();
  let h =
    '<div class="sub" style="margin-bottom:6px">統一管理全市消防、救助與救護人員之個人防護裝備升級（目前已完成升級 <b class="mono" style="color:var(--fg)">' +
    sum.upg +
    ' / ' +
    sum.tot +
    '</b> 項，升級後全市人員俯視圖與實戰能力同步更新）。</div>';
  h += '<div class="ems-seg" role="tablist" aria-label="裝備線篩選">';
  /** @type {Array<['all' | 'fire' | 'rescue' | 'ems', string]>} */
  const tabs = [
    ['all', '全部裝備線'],
    ['fire', '消防裝備'],
    ['rescue', '救助裝備'],
    ['ems', '救護裝備'],
  ];
  for (const [k, lb] of tabs) {
    h += '<button class="' + (hqGearTab === k ? 'on' : '') + '" data-geartab="' + k + '">' + lb + '</button>';
  }
  h += '</div>';
  if (hqGearTab === 'all' || hqGearTab === 'fire') h += hqGearTrackHTML('fire');
  if (hqGearTab === 'all' || hqGearTab === 'rescue') h += hqGearTrackHTML('rescue');
  if (hqGearTab === 'all' || hqGearTab === 'ems') h += hqGearTrackHTML('ems');
  return h;
}

/** 看板上一間醫院的手術室、心導管室、加護病房與危急病人動態 @param {any} hs */
function hqEmocPtHTML(hs) {
  const crit = hs.pts.filter((/** @type {any} */ x) => x.p.c);
  let h = '';
  if (hs.orCap)
    h +=
      '<div class="sub mono">手術室 ' +
      hs.or +
      '/' +
      hs.orCap +
      (hs.cathCap ? ' · 心導管室 ' + hs.cath + '/' + hs.cathCap : '') +
      ' · 加護病房 ' +
      hs.icu +
      '/' +
      hs.icuCap +
      '</div>';
  // 還在急救或處置中的排前面，最多三位
  const rank = (/** @type {any} */ x) => ['resus', 'ct', 'or', 'cath', 'icu', 'ed', 'obs'].indexOf(x.loc);
  for (const x of crit.sort((/** @type {any} */ a, /** @type {any} */ b) => rank(a) - rank(b)).slice(0, 3))
    h +=
      '<div class="sub">· ' +
      hospPtName(x.p) +
      '（' +
      esc(x.p.cs) +
      '）：' +
      hospLocName(x.loc, hs.tier, x.p.z) +
      '</div>';
  if (crit.length > 3) h += '<div class="sub">· 另有 ' + (crit.length - 3) + ' 名危急病人在院</div>';
  return h && '<div style="margin-top:4px">' + h + '</div>';
}

/** EMOC 緊急醫療應變中心各院急診即時看板 */
function hqEmocHTML() {
  const snap = emocSnapshot();
  if (!snap) return '<div class="sub">EMOC 資料載入中…</div>';
  let h = '<div class="emoc-kpi">';
  h +=
    '<div><span>重度急救室</span><b class="mono">' +
    snap.heavyResusUsed +
    ' / ' +
    snap.heavyResusCap +
    '</b></div>' +
    '<div><span>全市急救室</span><b class="mono">' +
    snap.totResusUsed +
    ' / ' +
    snap.totResusCap +
    '</b></div>' +
    '<div><span>救護後送／交接</span><b class="mono">' +
    snap.inboundTot +
    ' / ' +
    snap.handoverTot +
    '</b></div>' +
    '<div><span>滿載通報</span><b class="mono" style="color:' +
    (snap.fullCount ? 'var(--red)' : 'var(--grn)') +
    '">' +
    snap.fullCount +
    ' / ' +
    snap.hospitals.length +
    ' 院</b></div>';
  h += '</div>';

  h += '<div class="emoc-list">';
  for (const hs of snap.hospitals) {
    let bays = '';
    for (let i = 0; i < hs.resusCap; i++) {
      const occ = i < hs.resusUsed;
      bays +=
        '<span class="emoc-bay' +
        (occ ? ' occ' : '') +
        '" title="' +
        (occ ? '急救室占用中' : '急救室空置可收治') +
        '">' +
        (occ ? '占用' : '空床') +
        '</span>';
    }
    const barCol = hs.status === 'full' ? 'var(--red)' : hs.status === 'busy' ? 'var(--amb)' : 'var(--grn)';
    // 一院一列：名稱、狀態、急救室與急診佔床；點開才列床位、危急病人與能力
    const op = !!UI_FOLD['emoc' + hs.idx],
      crit = hs.pts.filter((/** @type {any} */ x) => x.p.c).length;
    const head =
      '<div class="emoc-card ' +
      hs.status +
      '">' +
      '<div class="emoc-hd"><button class="emoc-nm" data-fold="emoc' +
      hs.idx +
      '" aria-expanded="' +
      op +
      '" title="' +
      (op ? '收合' : '展開床位、危急病人與能力') +
      '"><b>' +
      (op ? '▾ ' : '▸ ') +
      hs.name +
      '</b><span class="emoc-tier ' +
      hs.tier +
      '">' +
      hs.tierLabel.replace('急救責任醫院', '') +
      '</span></button>' +
      '<span class="emoc-st ' +
      hs.status +
      '">' +
      hs.statusLabel +
      '</span>' +
      '<button data-hospv="' +
      hs.idx +
      '">看急診</button>' +
      '</div>';
    if (!op) {
      h +=
        head +
        '<div class="emoc-line sub mono"><span>急救 <b' +
        (hs.resusUsed >= hs.resusCap ? ' style="color:var(--red)"' : '') +
        '>' +
        hs.resusUsed +
        '/' +
        hs.resusCap +
        '</b>' +
        (hs.resusOverflow ? '＋' + hs.resusOverflow : '') +
        '</span><span class="emoc-bar" title="' +
        hs.zones.map((z) => z.n + ' ' + z.used + '/' + z.cap).join(' · ') +
        '"><i style="width:' +
        hs.edPct +
        '%;background:' +
        barCol +
        '"></i></span><span>急診 ' +
        hs.edUsed +
        '/' +
        hs.edBeds +
        '</span>' +
        (hs.inbound + hs.handover ? '<span>後送 ' + hs.inbound + '・交接 ' + hs.handover + '</span>' : '') +
        (crit ? '<span style="color:var(--amb)">危急 ' + crit + '</span>' : '') +
        '</div></div>';
      continue;
    }
    h +=
      head +
      '<div class="emoc-row">' +
      '<div class="emoc-resus"><span class="sub">急救室（' +
      hs.resusUsed +
      '/' +
      hs.resusCap +
      (hs.resusOverflow ? ' · 待床 +' + hs.resusOverflow : '') +
      '）</span><div class="emoc-bays">' +
      bays +
      '</div></div>' +
      '<div class="emoc-ed">' +
      '<div class="emoc-edhd"><span class="sub">急診佔床</span><span class="mono">' +
      hs.edUsed +
      '/' +
      hs.edBeds +
      '（' +
      hs.edPct +
      '%）</span></div>' +
      '<div class="emoc-bar"><i style="width:' +
      hs.edPct +
      '%;background:' +
      barCol +
      '"></i></div>' +
      '<div class="sub mono">' +
      hs.zones.map((z) => z.n.replace('急診', '') + ' ' + z.used + '/' + z.cap).join(' · ') +
      '</div>' +
      '</div>' +
      '</div>' +
      hqEmocPtHTML(hs) +
      '<div class="emoc-ft">' +
      '<span class="sub mono">後送中 ' +
      hs.inbound +
      (hs.inboundCrit ? '（危急 ' + hs.inboundCrit + '）' : '') +
      ' · 院內交接 ' +
      hs.handover +
      '</span>' +
      '<span class="emoc-caps">' +
      hs.caps.join(' · ') +
      '</span>' +
      '</div>' +
      '</div>';
  }
  h += '</div>';
  h +=
    '<div class="sub" style="margin-top:6px">重度急救責任醫院配置 2 間急救室並具心導管／腦中風／重大創傷與 ECPR 量能；中度與一般級配置 1 間急救室，部分中度級醫院另有重度級能力（各院右下角標示）。</div>';
  h += lgMedHTML();
  {
    const X = emsXEnsure();
    h +=
      '<div class="shopg">轉送與交接</div><div class="ems-skill"><div class="sub">院際轉送由民間救護車執行；消防救護車遭拒收改送 <b class="mono">' +
      X.ref +
      '</b> 件 · 昨日急診壓床延誤 <b class="mono">' +
      (X.offDay || 0) +
      '</b> 秒 · TOR 現場終止急救 <b class="mono">' +
      (X.tor || 0) +
      '</b> 件</div>';
    for (const l of X.refLog.slice(-3).reverse())
      h +=
        '<div class="sub">· 第 ' +
        l.day +
        ' 天 ' +
        hrEsc(l.from) +
        '拒收（' +
        hrEsc(l.why) +
        '）→ ' +
        hrEsc(l.to) +
        '</div>';
    h +=
      '<div class="buy hqbuy ems-train" style="margin-top:4px"><button data-emsx="coord:1"' +
      (X.coord ? ' class="on"' : '') +
      '><b>EMOC 分流協調員' +
      (X.coord ? '（上線中）' : '') +
      '</b> <span class="sub">每日 ' +
      fmtMoney(EMSX_COORD_COST) +
      '</span><br><span class="sub">急診滿床時協調分流，壓床交接延誤減半</span></button></div></div>';
  }
  return h;
}
