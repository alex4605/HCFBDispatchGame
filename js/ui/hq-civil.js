// 局本部 · 民力運用科介面：雙板塊（都市／鄉間）四維參數儀表板、三～四難危機裁量、訓練與專責分科、活動與世代治理
// 接續檔：hq-civil-pages.js（總覽、訓練、活動）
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
    ('<div style="display:flex;gap:8px;align-items:center;margin:4px 0 6px">' +
      portraitHqAvatarSVG(portraitCivCrisisRole(cr.type), 56) +
      '<div style="min-width:0;flex:1"><div class="civ-cr-title" style="margin:0">' +
      esc(def.title) +
      '</div><div class="sub civ-cr-desc" style="margin:2px 0 0">' +
      esc(def.desc(secM.short)) +
      '</div></div></div>') +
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
    ('<div style="display:flex;gap:8px;align-items:center;margin:4px 0 6px">' +
      portraitHqAvatarSVG('civ_chief', 56) +
      '<div style="min-width:0;flex:1;font-size:12px;line-height:1.5"><b>科長評估：</b>' +
      esc(adv.headline) +
      '</div></div>') +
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
