// 戰術畫面：ICS 架構圖（站點與職務節點、開設狀態）（由 tac-view.js 拆出）
'use strict';
// ===== 歷史性案件（重大複合／分區／大傷型）清單與判定 =====
// 架構分層：戰略模式 -> 一般戰術模式（簡易檢傷區／醫療區）／歷史性案件模式（分區指揮、複合式災難、大量傷病患、正式檢傷站與醫療站）
const TAC_HIST_KINDS = {
  mci: 1,
  buscrash: 1,
  derail: 1,
  airlanding: 1,
  terror: 1,
  gasblast: 1,
  collapse: 1,
  majorind: 1,
  foodpois: 1,
  crowd: 1,
  stampede: 1,
  subchem: 1,
  tunnel: 1,
  tanker: 1,
  maritime: 1,
};
function tacIsHistoric(inc, B) {
  if (inc && (TAC_HIST_KINDS[inc.k] || (inc.tacS && inc.tacS.length > 1))) return true;
  if (inc && typeof TACK !== 'undefined' && TACK[inc.k] && (TACK[inc.k].secs || TACK[inc.k].mci || TACK[inc.k].terror))
    return true;
  if (B && B.T && (B.T.mci || B.T.secs || B.T.terror)) return true;
  return false;
}
function tacStnLabel(k, inc, B) {
  const hist = tacIsHistoric(inc, B);
  if (k === 'triage') return hist ? '檢傷站' : '檢傷區';
  if (k === 'treat') return hist ? '醫療站' : '醫療區';
  if (k === 'media') return hist ? '聯訪處' : '聯訪區';
  const def = typeof tacStnDef === 'function' ? tacStnDef(k) : null;
  return def ? def.n : k;
}
// ===== ICS 架構圖 =====
// 節點：s 站點（data-tstn）、r 職務（data-trole）
const ICS_TREE = {
  top: { s: 'icp', n: '指揮站', sub: '現場指揮官', ic: '🚩' },
  staff: [
    { r: 'safety', n: '安全官', ic: '🦺' },
    { s: 'media', n: '聯訪處', sub: '新聞發布', ic: '🎙' },
  ],
  secs: [
    {
      n: '作業組',
      ic: '🔥',
      items: [
        { r: 'water', n: '水源組長', ic: '💧' },
        { r: 'search', n: '搜救組長', ic: '🔦' },
        { s: 'fwd', n: '前進指揮所', ic: '⛺' },
        { s: 'decon', n: '除污站', chem: 1, ic: '🚿' },
        { s: 'mdecon', n: '大量除污', chem: 1, ic: '🌧' },
      ],
    },
    {
      n: '後勤組',
      ic: '📦',
      items: [
        { s: 'stage', n: '待命集結區', ic: '🅿' },
        { s: 'air', n: '氣瓶充填區', ic: '🫧' },
        { s: 'rehab', n: '後勤照護區', ic: '🥤' },
      ],
    },
    {
      n: '救護組',
      ic: '🚑',
      items: [
        { r: 'ems', n: '救護組長', ic: '⛑' },
        { s: 'triage', n: '檢傷區', sub: '檢傷官', ic: '🏷' },
        { s: 'treat', n: '醫療區', ic: '🩺' },
        { s: 'morgue', n: '遺體暫置處', sub: '黑色標籤', hist: 1, ic: '🕯' },
      ],
    },
  ],
};
function tacIcsNode(inc, B, nd, cls) {
  const slots = tacRoleSlots(inc, B),
    used = tacStaffUsed(B);
  const hist = tacIsHistoric(inc, B);
  const name = nd.s === 'triage' || nd.s === 'treat' || nd.s === 'media' ? tacStnLabel(nd.s, inc, B) : nd.n;
  let on,
    st,
    dis = '',
    tip,
    attr;
  if (nd.s) {
    const o = B.st[nd.s],
      def = tacStnDef(nd.s);
    on = !!o;
    attr = 'data-tstn="' + nd.s + '"';
    tip = tacRStr(def.fx);
    if (!hist && (nd.s === 'triage' || nd.s === 'treat')) {
      tip = tip.replace(/檢傷站/g, '檢傷區').replace(/醫療站/g, '醫療區');
    }
    if (o) {
      const u = S.units.find((x) => x.id === o.u);
      st =
        (o.staff
          ? '幕僚'
          : u
            ? u.cs + (def.drv ? ' 司機' : '')
            : nd.s === 'media' || nd.s === 'morgue'
              ? '警方／幕僚'
              : '') || '開設中';
    } else {
      const r = tacStnPick(inc, B, nd.s);
      st = r.why
        ? r.why.replace(/^需要/, '需 ')
        : hist
          ? '可開設'
          : nd.s === 'triage' || nd.s === 'treat'
            ? '可劃設'
            : '可開設';
      if (r.why) dis = ' disabled';
    }
  } else {
    const r = TAC_ROLE.find((x) => x.k === nd.r);
    on = !!B.role[nd.r];
    attr = 'data-trole="' + nd.r + '"';
    tip = !hist && nd.r === 'ems' ? r.fx.replace(/醫療站/g, '醫療區') : r.fx;
    st = on ? '已指派' : !B.st.icp ? '需開設指揮站' : used >= slots ? '幕僚已滿' : '可指派';
    if (!on && used >= slots) dis = ' disabled';
  }
  const stc = on ? 'on' : dis ? 'no' : 'av';
  return (
    '<button class="icsr ' +
    stc +
    (cls ? ' ' + cls : '') +
    '" ' +
    attr +
    dis +
    ' title="' +
    esc(tip) +
    '"><span class="ic">' +
    (nd.ic || '') +
    '</span><b>' +
    name +
    (nd.sub ? '<small>' + nd.sub + '</small>' : '') +
    '</b><i>' +
    esc(st) +
    '</i></button>'
  );
}
const tacIcsOn = (B, nd) => (nd.s ? !!B.st[nd.s] : !!B.role[nd.r]);
function tacIcsHTML(inc, B) {
  const slots = tacRoleSlots(inc, B),
    used = tacStaffUsed(B),
    T = ICS_TREE,
    nf = tacNoFire(B),
    needAir = tacNeedSCBA(B),
    hist = tacIsHistoric(inc, B);
  const show = (n) =>
    (!n.hist || hist) &&
    (!n.chem || B.chem) &&
    (!nf || tacIcsOn(B, n) || (n.r !== 'water' && n.s !== 'fwd' && (n.s !== 'air' || needAir)));
  const all = [T.top, ...T.staff, ...T.secs.flatMap((s) => s.items.filter(show))],
    onN = all.filter((n) => tacIcsOn(B, n)).length;
  const logB = Math.min(2, B.volLog || 0);
  const icpOn = !!B.st.icp;
  let h =
    '<div class="hd mt">ICS 編組 <span class="sub">' +
    (hist ? '🏛 歷史性案件 · ' : '一般戰術 · ') +
    '已開設 ' +
    onN +
    ' / ' +
    all.length +
    '　·　幕僚 ' +
    used +
    ' / ' +
    slots +
    (logB > 0 ? (icpOn ? '（含資通義消 +' + logB + '）' : '（資通義消已待命，開站後 +' + logB + '）') : '') +
    '</span></div>';
  if (logB > 0) {
    h +=
      '<div class="sub" style="margin:2px 0 5px;color:#7dd3fc">📡 資通後勤義消在勤：' +
      esc((B.volLogNames || []).join('、') || '資通幕僚') +
      (icpOn
        ? '（ICS 幕僚 +' + logB + ' · 復原加速 ×1.3 · 無線電中繼）'
        : '（開指揮站後幕僚 +' + logB + ' · 復原加速 ×1.3 · 無線電中繼）') +
      '</div>';
  }
  h +=
    '<div class="icsleg"><span class="on">運作中</span><span class="av">可開設／指派</span><span class="no">條件不足</span><span class="sub">點一列開設／撤除</span></div><div class="ics2">';
  h += tacIcsNode(inc, B, T.top, 'top');
  h +=
    '<div class="icsg"><div class="icsgh">🧭 指揮幕僚<span>' +
    T.staff.filter((n) => tacIcsOn(B, n)).length +
    ' / ' +
    T.staff.length +
    '</span></div>' +
    T.staff.map((n) => tacIcsNode(inc, B, n)).join('') +
    '</div>';
  for (const s of T.secs) {
    const it = s.items.filter(show);
    const ic = s.n === '作業組' ? (B.water ? '🌊' : B.rtf ? '🛡️' : B.chem && nf ? '☣️' : nf ? '⚙️' : s.ic) : s.ic;
    h +=
      '<div class="icsg"><div class="icsgh">' +
      ic +
      ' ' +
      s.n +
      '<span>' +
      it.filter((n) => tacIcsOn(B, n)).length +
      ' / ' +
      it.length +
      '</span></div>' +
      it.map((n) => tacIcsNode(inc, B, n)).join('') +
      '</div>';
  }
  h += '</div>';
  if (!slots)
    h +=
      '<div class="sub">開設指揮站後，指揮車提供 2 名幕僚、行動指揮車（MCV）提供 4 名幕僚，可指派安全官與各組長。</div>';
  return h;
}
