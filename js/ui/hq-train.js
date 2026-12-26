// 局本部「教育訓練」分頁：證照科技樹（六大分科 × 五階）、選取節點的說明與各分隊持證比例
'use strict';

/** 目前選取的證照節點 */
let CERT_SEL = 'ff2';

/** 節點狀態：init 初任、open 已開辦、avail 可開辦、lock 鎖定 */
function certState(c) {
  if (c.init || c.usar || c.id === 'emtp' || (c.inP && c.pool === 'tp')) return 'init';
  if (certOpened(c.id)) return 'open';
  return certMissing(c.id).length ? 'lock' : 'avail';
}

/** 科技樹節點卡 */
function certNodeHTML(c) {
  const st = certState(c);
  const pct = Math.round(certCityFrac(c.id) * 100);
  const few = st === 'avail' || st === 'lock' ? certTotal(c.id) : 0;
  const C = certEnsure();
  const lv = C.tgt[c.id] || 0;
  const icon = st === 'init' ? '🎓' : st === 'open' ? '📗' : st === 'avail' ? '📘' : '🔒';
  const sub =
    st === 'lock'
      ? '須先開辦 ' +
        certMissing(c.id)
          .map((q) => CERT_BY[q].n)
          .join('、') +
        (few ? ' · 已有 ' + few + ' 人' : '')
      : st === 'avail'
        ? (c.rec ? '特考 ' : '開辦 ') + fmtMoney(c.open || 0) + (few ? ' · 已有 ' + few + ' 人' : '')
        : '持證 ' + pct + '%' + (st === 'open' && c.seats ? ' · ' + CERT_TGT[lv].n : '');
  return (
    '<button class="crt-node ' +
    st +
    (CERT_SEL === c.id ? ' sel' : '') +
    '" data-cert="sel:' +
    c.id +
    '" title="' +
    hrEsc(c.full) +
    '"><b>' +
    icon +
    ' ' +
    hrEsc(c.n) +
    '</b>' +
    (c.ab ? '<i class="crt-ab">' + hrEsc(c.ab) + '</i>' : '') +
    '<span class="crt-bar"><i style="width:' +
    pct +
    '%"></i></span><span class="sub">' +
    hrEsc(sub) +
    '</span></button>'
  );
}

/** 選取節點的詳細資訊與操作 */
function certDetailHTML(c) {
  const st = certState(c);
  const C = certEnsure();
  let h =
    '<div class="crt-det"><div class="row" style="padding:0"><b>' +
    hrEsc(c.full) +
    (c.ab && !c.full.includes(c.ab) ? ' <i class="crt-ab">' + hrEsc(c.ab) + '</i>' : '') +
    '</b>';
  if (c.pre.length) h += '<span class="sub">前置：' + c.pre.map((q) => CERT_BY[q].n).join('、') + '</span>';
  h += '</div><div class="sub" style="margin:2px 0 6px">' + hrEsc(c.d) + '</div>';
  if (c.eff) h += '<div style="margin-bottom:6px">效果：<b>' + hrEsc(c.eff) + '</b>（依分隊持證比例）</div>';
  if (certCityFrac(c.id) < 0.95) {
    const pv = certPreview(c.id);
    if (pv && (pv.n || EMS_PROTO_TREE.some((x) => x.cert === c.id || x.certB === c.id)))
      h += '<div class="sub crt-pv">效果預估（全市持證時）：' + emsPreviewText(pv, '本證照') + '</div>';
  }
  if (c.id === 'emtp') {
    h += hqEmtpPolicyHTML(hqEnsureSt());
  } else if (c.usar) {
    h += hqUsarXHTML();
  } else if (st === 'avail' || st === 'lock') {
    h +=
      '<div class="sub">' +
      (c.rec ? '特考招募每名 ' : '每名送訓 ') +
      fmtMoney(c.cost || 0) +
      (c.rec ? '、到職 ' : '、受訓 ') +
      (c.days || 0) +
      (c.rec ? ' 天（不抽調現有人力）、每日最多 ' : ' 天（離開勤務）、每日最多 ') +
      (c.seats || 0) +
      ' 名' +
      (c.renew ? '、每 ' + c.renew + ' 天複訓' : '') +
      (c.pay ? '、持證加給每人每日 ' + c.pay + ' 萬' : '') +
      '</div>';
    if (!c.rec) h += certWillHTML(c, 0);
    const few = certTotal(c.id);
    if (few)
      h +=
        '<div class="sub">各分隊已零星有 <b class="mono">' +
        few +
        '</b> 人持證（外訓或前單位取得）；開辦課程、納入標準作業後才計入作業加成。</div>';
    h +=
      '<button data-cert="open:' +
      c.id +
      '"' +
      (st === 'lock' || S.money < (c.open || 0) ? ' disabled' : '') +
      '>' +
      (c.rec ? '開辦特考（' : '開辦課程（') +
      fmtMoney(c.open || 0) +
      '）</button>';
  } else if (c.seats && !(c.init && c.pool !== 'tp')) {
    h +=
      '<div class="shopg">' +
      (c.rec ? '招考目標' : '送訓目標') +
      '（全市持證比例）</div><div class="buy hqbuy ems-train">';
    CERT_TGT.forEach((t, i) => {
      h +=
        '<button data-cert="tgt:' +
        c.id +
        ':' +
        i +
        '"' +
        ((C.tgt[c.id] || 0) === i ? ' class="on"' : '') +
        '><b>' +
        t.n +
        '</b><br><span class="sub">' +
        (t.r ? Math.round(t.r * 100) + '%' : c.renew ? '停止送訓與複訓' : '停止送訓') +
        '</span></button>';
    });
    h += '</div>';
    h += certWillHTML(c, CERT_TGT[C.tgt[c.id] || 0].r);
    let inPipe = 0;
    for (const p of C.pipe) if (p.id === c.id) inPipe++;
    h +=
      '<div class="sub">全市持證 ' +
      certTotal(c.id) +
      ' 名（' +
      Math.round(certCityFrac(c.id) * 100) +
      '%）· ' +
      (c.rec ? '特考到職中 ' : '受訓中 ') +
      inPipe +
      ' · 每名 ' +
      fmtMoney(c.cost || 0) +
      '、' +
      (c.days || 0) +
      ' 天' +
      (c.renew
        ? ' · 效期 ' +
          c.renew +
          ' 天' +
          (C.due[c.id] > 0
            ? '，第 ' + C.due[c.id] + ' 天屆滿需付複訓費 ' + fmtMoney(certRefreshFee(c.id))
            : '，屆滿時一次付清全體持證者複訓費（初訓費六成）') +
          '；停辦或付不出則三成持證者失效'
        : '') +
      '</div>';
  }
  // 各分隊持證比例
  if (st === 'init' || st === 'open' || certTotal(c.id) > 0) {
    h += '<table class="hr-tbl"><tr><th>分隊</th><th>持證</th><th>母數</th><th>比例</th></tr>';
    for (let si = 0; si < S.nst; si++) {
      const n = Math.round(certCnt(c.id, si)),
        b = certBase(c, si);
      h +=
        '<tr><td>' +
        hrEsc(SPOT[si].n) +
        '</td><td class="mono">' +
        n +
        '</td><td class="mono">' +
        b +
        '</td><td class="mono">' +
        (b ? Math.round((n / b) * 100) : 0) +
        '%</td></tr>';
    }
    h += '</table>';
  }
  return h + '</div>';
}

/** 訓練中心：證照科技樹分頁 */
function hqTrainHTML() {
  const C = certEnsure();
  const L = C.last;
  const inC = certInClass(),
    seats = certSeats(),
    tp = hrEnsure().tpPipe.length;
  let h =
    '<div class="sub" style="margin-bottom:6px">消防學校畢業即具備七張初任證照（🎓），各分隊也零星有人持有其他證照。開辦進階課程後依目標比例每日送訓，受訓期間人員離開勤務；結訓後提高分隊持證比例，影響作業速度、戰術小組與預立醫囑。今日開班名額 <b class="mono">' +
    certCap() +
    '</b> · 上課中 <b class="mono">' +
    inC +
    ' / ' +
    seats +
    '</b> 席' +
    (tp ? ' · EMT-P 養成 ' + tp + ' 名' : '') +
    (L
      ? ' · 昨日送訓 ' +
        L.sent +
        '、結訓 ' +
        L.grad +
        '、訓練與複訓 ' +
        fmtMoney(L.spend) +
        '、加給 ' +
        fmtMoney(L.pay) +
        (L.lapse ? '、逾期失效 ' + L.lapse : '')
      : '') +
    '</div>' +
    '<div class="sub" style="margin-bottom:6px">🏫 教室：消防學校 ' +
    CERT_SEATS +
    ' 席' +
    (seats > CERT_SEATS ? '，加開教室 +' + (seats - CERT_SEATS) + ' 席' : '') +
    '。' +
    (inC >= seats ? '<b style="color:#fbbf24">席位已滿，有人結訓才能再送訓。</b>' : '') +
    (stnClassN() < STN_FAC_MAX
      ? '在大型分隊四樓設禮堂複合教室（+' +
        CERT_SEATS_CLS +
        ' 席）或救護訓練教室（+' +
        CERT_SEATS_CLS / 2 +
        ' 席），能同時受訓的人更多，各分隊也能多放一些人去上課；最多加 ' +
        CERT_SEATS_CLS * STN_FAC_MAX +
        ' 席。'
      : '加開的教室已達上限。') +
    '</div>';
  const sel = CERT_BY[CERT_SEL] || CERTS[0];
  const tiers = ['基礎', '初階', '進階', '高階', '專精'];
  for (const cat of CERT_CATS) {
    h += '<div class="crt-cat" style="border-color:' + cat.col + '"><b style="color:' + cat.col + '">' + cat.n + '</b>';
    for (let col = 0; col <= 4; col++) {
      const list = CERTS.filter((c) => c.cat === cat.id && c.col === col);
      if (!list.length) continue;
      h +=
        '<div class="crt-row"><span class="crt-tier">' +
        tiers[col] +
        '</span><div class="crt-cell">' +
        list.map(certNodeHTML).join('') +
        '</div></div>';
    }
    if (sel.cat === cat.id) h += certDetailHTML(sel);
    h += '</div>';
  }
  return h;
}

/** 點擊處理：sel 選取、open 開辦、tgt 設定目標 */
function certClick(v) {
  const [act, id, lv] = String(v).split(':');
  if (act === 'sel') CERT_SEL = id;
  else if (act === 'open') {
    const e = certOpen(id);
    if (e) msg = e;
  } else if (act === 'tgt') certSetTgt(id, +lv);
}

/** NAP 節點：特搜擴編政策（由一般分隊轉調） */
function hqUsarXHTML() {
  const H = hrEnsure();
  let h = '<div class="shopg">特搜擴編（由一般分隊轉調）</div><div class="buy hqbuy ems-train">';
  HR_USAR_X.forEach((n, i) => {
    h +=
      '<button data-hrplan="usar:' +
      i +
      '"' +
      (H.usarX === i ? ' class="on"' : '') +
      '><b>' +
      (n ? '+' + n + ' 人' : '不擴編') +
      '</b><br><span class="sub">' +
      (n ? fmtMoney(n * HR_NAP_COST) : '維持現有編制') +
      '</span></button>';
  });
  h += '</div>';
  h +=
    '<div class="sub">已轉調 ' +
    H.usarN +
    ' 人 · NAP 訓練中 ' +
    H.napPipe.length +
    ' 人 · 特搜集結加快 ' +
    Math.round(35 * hrUsarFrac()) +
    '%。每日最多抽調 2 人，從人力最充裕（現員超過需求 85%）的一般分隊轉出，原分隊編制與現員各減一；訓練 ' +
    HR_NAP_DAYS +
    ' 天後編入特一、特二。</div>';
  return h;
}

/** 受訓意願提示：意願上限與目標是否送得滿 */
function certWillHTML(c, tr) {
  if (c.rec || c.usar) return '';
  const w = certWill(c);
  if (w >= 1) return '';
  const pct = Math.round(w * 100);
  return (
    '<div class="sub">受訓意願：約 ' +
    pct +
    '% 人員願意受訓' +
    (/教官|師資/.test(c.n) ? '（帶課責任重，多數人不想接）' : '') +
    '；士氣越高、有專業加給越多人願意' +
    (tr > w ? '。<b style="color:#fbbf24">目前目標超過意願，送訓只會送到約 ' + pct + '%</b>' : '') +
    '</div>'
  );
}
