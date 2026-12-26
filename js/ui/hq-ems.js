// @ts-check
// 緊急救護科 UI（EMOC 醫院急診看板、預立醫囑科技樹視窗、五等救護評鑑紀錄）與整合式人員裝備整備頁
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

/** 救護品質五等評價（優秀／良好／普通／缺失／國賠）總覽與逐案稽核清單 */
function hqEmsEvalHTML() {
  const ev = emsEvalEnsure();
  if (!ev) return '<div class="sub">救護評鑑資料載入中…</div>';
  const tot = ev.log.length;
  let h = '<div class="ems-eval-grid">';
  for (const t of EMS_EVAL_TIERS) {
    const cnt = ev.counts[t.key] || 0;
    const on = hqEmsEvalFilter === t.key;
    h +=
      '<button class="ems-eval-box' +
      (on ? ' on' : '') +
      '" data-emsevalf="' +
      (on ? 'all' : t.key) +
      '" title="' +
      t.desc +
      '">' +
      '<span class="ems-eval-lb" style="color:' +
      t.color +
      '">' +
      t.label +
      '</span>' +
      '<b class="mono">' +
      cnt +
      '</b>' +
      '</button>';
  }
  h += '</div>';

  h = hqEmsWkHTML() + h;
  const rows = hqEmsEvalFilter === 'all' ? ev.log : ev.log.filter((r) => r.grade === hqEmsEvalFilter);
  h +=
    '<div class="ems-eval-hd"><span class="sub">累計評核 ' +
    tot +
    ' 件救護案' +
    (hqEmsEvalFilter !== 'all' ? ' · 篩選：' + emsEvalTierOf(hqEmsEvalFilter).label : '') +
    '</span>' +
    (hqEmsEvalFilter !== 'all' ? '<button class="ems-clrbtn" data-emsevalf="all">顯示全部</button>' : '') +
    '</div>';

  if (!rows.length) {
    h +=
      '<div class="note" style="margin-top:4px">' +
      (tot
        ? '此評等目前尚無救護案件紀錄。'
        : '尚無已結案或逾時之救護案件。每件救護任務完成後，系統將依到場時效、EMT-P 編配、OHCA 處置與預立醫囑執行情形自動評定「優秀／良好／普通／缺失／國賠」五等品質紀錄。') +
      '</div>';
    return h;
  }

  h += '<div class="ems-eval-list">';
  /** @type {string[]} */
  const cards = [];
  for (const r of rows.slice(0, 30)) {
    const tier = emsEvalTierOf(r.grade);
    cards.push(
      '<div class="ems-eval-row">' +
        '<div class="ems-eval-top">' +
        '<span class="ems-grade" style="color:' +
        tier.color +
        ';border-color:' +
        tier.color +
        '">' +
        r.label +
        '</span>' +
        '<b class="ems-eval-nm">' +
        esc(r.name) +
        '</b>' +
        '<span class="mono sub" style="margin-left:auto">Day ' +
        r.day +
        ' · ' +
        r.score +
        ' 分</span>' +
        '</div>' +
        '<div class="sub">' +
        esc(r.addr) +
        (r.hosp ? ' · 後送 ' + esc(r.hosp) : '') +
        (r.rosc ? ' · <span style="color:var(--grn)">ROSC</span>' : '') +
        '</div>' +
        (r.orders && r.orders.length
          ? '<div class="sub" style="color:var(--blu)">預立醫囑：' + esc(r.orders.join('、')) + '</div>'
          : '') +
        (r.factors && r.factors.length ? '<div class="ems-eval-fac">' + esc(r.factors.join('；')) + '</div>' : '') +
        hqEmsFuHTML(r) +
        '</div>',
    );
  }
  h += moreList('emsEval', cards, 6, '件');
  h += '</div>';
  return h;
}

/** 和上週比較的小字；up 為數字越大越好 */
function hqEmsWkCmp(now, prev, unit, up) {
  if (prev == null) return '';
  const d = now - prev;
  const col = !d ? 'var(--fg2)' : d > 0 === up ? 'var(--grn)' : 'var(--red)';
  return (
    ' <i style="color:' + col + '">（上週 ' + prev + unit + (d ? (d > 0 === up ? '，進步' : '，退步') : '') + '）</i>'
  );
}

/** 一週檢討的內容；prev 為前一週（沒有則不比較） */
function hqEmsWkBody(w, prev, links) {
  const avg = (x) => (x && x.arrN ? Math.round(x.arr / x.arrN) : null);
  let h =
    '<div class="ems-wk-n"><span>康復 <b style="color:var(--grn)">' +
    w.good +
    '</b></span><span>部分恢復 <b style="color:var(--amb)">' +
    w.part +
    '</b></span><span>不良 <b style="color:var(--red)">' +
    w.bad +
    '</b></span></div>' +
    '<div class="sub">康復率 ' +
    emsWkPct(w) +
    '%' +
    hqEmsWkCmp(emsWkPct(w), prev ? emsWkPct(prev) : null, '%', true) +
    (avg(w) == null ? '' : ' · 平均到場 ' + avg(w) + ' 秒' + hqEmsWkCmp(avg(w), avg(prev), ' 秒', false)) +
    (w.n < 4 || (prev && prev.n < 4) ? ' · 件數少，僅供參考' : '') +
    '</div>';
  const top = emsWkTop(w).slice(0, 3);
  if (!top.length) return h + '<div class="sub">全部康復，沒有要改善的地方。</div>';
  h += '<div class="sub ems-wk-t">沒有完全康復的原因（一件可能有好幾個）</div>';
  for (const [k, n] of top) {
    const c = EMS_WK_CAUSE[k];
    h +=
      '<div class="ems-wk-c"><div><b>' +
      c.n +
      '</b> ' +
      n +
      ' 件' +
      hqEmsWkCmp(n, prev ? prev.cz[k] || 0 : null, ' 件', false) +
      '<br><span class="sub">' +
      c.tip +
      '</span></div>' +
      (links && c.go
        ? '<button ' + (c.go === 'tree' ? 'data-emstree="open"' : 'data-hqtab="' + c.go + '"') + '>' + c.b + '</button>'
        : '') +
      '</div>';
  }
  return h;
}

/** 每週救護品質檢討：最近一週、進行中的一週與較早的紀錄 */
function hqEmsWkHTML() {
  const K = emsWkEnsure();
  const F = emsFuEnsure();
  const L = K.list;
  const left = Math.max(1, EMS_WK_LEN - ((S.day || 1) - K.d0));
  const range = (w) => '第 ' + w.d0 + '～' + w.d1 + ' 天';
  let h = '<div class="ems-fu-box"><div class="shopg">每週救護品質檢討</div>';
  if (L.length) h += '<b>' + range(L[0]) + '</b>' + hqEmsWkBody(L[0], L[1], true);
  h +=
    '<div class="sub">OHCA、心肌梗塞、中風與重大外傷會自動追蹤到院後的結果。本週已知結果 ' +
    K.cur.n +
    ' 件、等待中 ' +
    F.q.length +
    ' 件，' +
    left +
    ' 天後出下一份檢討。</div>';
  if (F.log.length) {
    h += '<details><summary class="sub">最近的個案結果</summary>';
    for (const l of F.log.slice(0, 8))
      h +=
        '<div class="sub"><b style="color:' +
        emsFuColor(l.fu.good) +
        '">●</b> ' +
        esc(l.name) +
        '（第 ' +
        l.day0 +
        ' 天）：' +
        esc(l.fu.txt) +
        '</div>';
    h += '</details>';
  }
  for (let i = 1; i < L.length; i++)
    h +=
      '<details><summary class="sub">' +
      range(L[i]) +
      ' · 康復率 ' +
      emsWkPct(L[i]) +
      '%</summary>' +
      hqEmsWkBody(L[i], L[i + 1], false) +
      '</details>';
  return h + '</div>';
}

/** 評鑑紀錄的到院後結果 */
function hqEmsFuHTML(r) {
  if (r.fuDue) return '<div class="ems-fu-row"><span class="sub">到院結果第 ' + r.fuDue + ' 天得知</span></div>';
  if (!r.fu) return '';
  const col = emsFuColor(r.fu.good);
  return (
    '<div class="ems-fu" style="border-color:' +
    col +
    '"><b style="color:' +
    col +
    '">到院後（第 ' +
    r.fu.day +
    ' 天）</b> ' +
    esc(r.fu.txt) +
    '<br><span class="sub">關鍵：' +
    esc(r.fu.why) +
    '</span></div>'
  );
}

/** 本醫囑能力門檻是否高於全市 EMT-P 能力值 */
function emsSkillShort(id) {
  const r = emsNodeRisk(id);
  return !!r && r.need > emsSkillEnsure().skill;
}

/** 科技樹節點詳情：失誤風險與建議能力門檻 */
function emsSkillReqHTML(id) {
  const r = emsNodeRisk(id);
  if (!r || !r.sev) return '';
  const sk = emsSkillEnsure().skill;
  const short = r.need > sk;
  const sevTxt = ['', '輕微', '輕度', '中度', '重度', '致命'][r.sev];
  const pct = Math.round(emsOrderErrP(r.id, sk, false) * 1000) / 10;
  return (
    '<div><span>失誤風險／建議 EMT-P 能力門檻</span><b style="color:' +
    (short ? 'var(--red)' : 'var(--grn)') +
    '">失誤後果' +
    sevTxt +
    (r.sev >= 4 ? '（可能國賠）' : '') +
    ' · 門檻 ' +
    r.need +
    ' · 目前能力 ' +
    Math.round(sk) +
    ' · 每次執行失誤率約 ' +
    pct +
    '%' +
    (short ? '（能力不足：效果打折且容易出錯）' : '') +
    '</b></div>'
  );
}

/** 車隊與 EMT-P 分頁：全市能力值、訓練負擔與教育訓練等級 */
function hqEmsSkillHTML() {
  const P = emsSkillEnsure();
  const tg = emsSkillTarget();
  const bd = emsSkillBurden();
  const sk = Math.round(P.skill);
  const col = sk >= 70 ? 'var(--grn)' : sk >= 45 ? 'var(--amb)' : 'var(--red)';
  const arrow = tg > sk ? '↗' : tg < sk ? '↘' : '→';
  const shortN = emsSkillOrders().filter((id) => EMS_ORDER_RISK[id][1] > P.skill).length;
  let h = '<div class="shopg">EMT-P 能力值與教育訓練</div>';
  h +=
    '<div class="ems-skill"><div class="ems-skill-hd"><b style="color:' +
    col +
    '">全市 EMT-P 能力值 <span class="mono">' +
    sk +
    '</span></b><span class="sub">' +
    arrow +
    ' 目標 <span class="mono">' +
    tg +
    '</span> · 已核定醫囑訓練負擔 <span class="mono">' +
    bd +
    '</span></span></div>' +
    '<div class="ems-skill-bar"><i style="width:' +
    sk +
    '%;background:' +
    col +
    '"></i><s style="left:' +
    tg +
    '%"></s></div>' +
    '<div class="sub">士氣（積極度）<span class="mono">' +
    Math.round(emsMorale()) +
    '</span>，進步速度 ×<span class="mono">' +
    emsSkillEng().toFixed(2) +
    '</span>' +
    (tg > sk ? '，預估 <span class="mono">' + emsSkillEta() + '</span> 天達目標' : '') +
    '。能力越高進步越慢：60 分以下每日最多 +1.5、60～75 +0.8、75～85 +0.3、85 以上 +0.12；士氣未達 ' +
    EMS_SKILL_TOP_MOR +
    ' 時上限 ' +
    EMS_SKILL_TOP +
    '。</div>' +
    '<div class="sub">核定越多高風險醫囑，維持熟練所需的訓練就越多。能力值低於醫囑門檻時，給藥效果打折且容易出錯，重度失誤將面臨國家賠償。' +
    (shortN ? ' <b style="color:var(--red)">目前有 ' + shortN + ' 項已核定醫囑的門檻高於能力值。</b>' : '') +
    '</div>' +
    '<div class="sub">累計失誤：輕微 ' +
    P.err.minor +
    ' · 中度 ' +
    P.err.mod +
    ' · <b style="color:var(--red)">國賠 ' +
    P.err.sev +
    ' 件（賠償 ' +
    fmtMoney(P.err.paid) +
    '）</b></div></div>';
  h += '<div class="buy hqbuy ems-train">';
  EMS_TRAIN_LV.forEach((lv, i) => {
    h +=
      '<button data-emstrain="' +
      i +
      '"' +
      (P.train === i ? ' class="on"' : '') +
      '><b>' +
      esc(lv.n) +
      '</b> <span class="sub">' +
      (lv.cost ? '每日 ' + fmtMoney(lv.cost) : '免費') +
      '</span><br><span class="sub">' +
      esc(lv.d) +
      '</span></button>';
  });
  h += '</div>';
  return h;
}

/** 緊急救護科主視圖（整合 EMOC、預立醫囑科技樹入口、五等品質評鑑與車隊人員管理） */
function hqEmsFullHTML() {
  const eff = emsProtoEffects();
  const ev = emsEvalEnsure();
  const liabCnt = ev ? ev.counts.liab || 0 : 0;
  let tpTot = 0;
  for (let i = 0; i < S.nst; i++) tpTot += S.tp[i] || 0;

  let h =
    '<button data-emstree="open" class="hqgarbtn ems-tree-launch">' +
    '<span class="hqgar-t">🧬 預立醫囑（Standing Orders 科技樹）</span>' +
    '<span class="hqgar-s">已核定 <b class="mono">' +
    eff.count +
    ' / ' +
    eff.total +
    '</b> 項 · 處置效能最高 +' +
    Math.round((eff.spdMult - 1) * 100) +
    '% · OHCA ROSC 最高 +' +
    Math.round(eff.roscBonus * 100) +
    '%' +
    (' · EMT-P 能力 <b class="mono">' + Math.round(emsSkillEnsure().skill) + '</b>') +
    (' · 衛生局保守度 <b class="mono">' +
      Math.round(emsDohEnsure().c) +
      '</b>（' +
      emsDohLabel(emsDohEnsure().c) +
      '）') +
    (S.emsAdv && S.emsAdv.thx ? ' · 感謝函 <b class="mono">' + S.emsAdv.thx + '</b> 封' : '') +
    (emsOpDaily() ? ' · 系統維運 <b class="mono">' + fmtMoney(emsOpDaily()) + '</b>/日' : '') +
    '</span>' +
    '</button>';

  h += '<div class="ems-seg" role="tablist" aria-label="緊急救護科功能分頁">';
  h += '<button class="' + (hqEmsTab === 'emoc' ? 'on' : '') + '" data-emstab="emoc">EMOC 急診看板</button>';
  h +=
    '<button class="' +
    (hqEmsTab === 'eval' ? 'on' : '') +
    '" data-emstab="eval">五等救護評鑑' +
    (liabCnt ? ' <b style="color:var(--red)">(' + liabCnt + ')</b>' : '') +
    '</button>';
  h += '<button class="' + (hqEmsTab === 'ops' ? 'on' : '') + '" data-emstab="ops">車隊與 EMT-P</button>';
  h += '</div>';

  if (hqEmsTab === 'emoc') {
    h += hqEmocHTML();
  } else if (hqEmsTab === 'eval') {
    h += hqEmsEvalHTML();
  } else {
    hqEnsureSt();
    const gs = hqGearSummary();
    h +=
      '<div class="sub" style="margin-bottom:4px">管理救護車輛（91／95／99）增購與高級救護技術員（EMT-P，全市共 ' +
      tpTot +
      ' 名），EMT-P 特考招募請至訓練中心。</div>';
    h += hqEmsSkillHTML();
    h += '<div class="shopg">選擇配屬分隊</div>' + hqStationSelectHTML(true);
    h += hqVehGridHTML('ems');
    h +=
      '<button data-hqtab="train" class="hqgearlink"><span>🎓 EMT-P 比例政策與進階救護證照（ACLS、PALS、PHTLS、POCUS…）已移至訓練中心</span><span class="mono sub">EMT-P ' +
      tpTot +
      ' 名</span></button>';
    h +=
      '<button data-hqtab="rescue:gear" class="hqgearlink">' +
      '<span>🛡 人員裝備整備（由災害搶救科統籌）</span>' +
      '<span class="mono sub">已升級 ' +
      gs.upg +
      '/' +
      gs.tot +
      ' 項 →</span>' +
      '</button>';
  }
  return h;
}
