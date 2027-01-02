// 大型場所面板：搶救資料、安檢狀況、駐點醫護、發生過的案件
'use strict';

/** 顯示名稱：沒寫地區的補上 */
const venueName = (m) => (lmkName(m) === m.n ? m.n + '（' + m.near[0] + '）' : lmkName(m));

/** 全市目前最高的雲梯可達樓層 */
const venueLadF = () =>
  S.units.reduce((a, u) => Math.max(a, (u.vstats && u.vstats.ladMaxF) || TAC_LADR[u.code] || 0), 0);

/** 最近的消防栓距離（公尺） */
function venueHydM(m) {
  let b = Infinity;
  for (const h of S.hyd) for (const c of m.cells) b = Math.min(b, Math.abs(h[0] - c[0]) + Math.abs(h[1] - c[1]));
  return b === Infinity ? 0 : Math.round(wspM(b));
}
/** 最近的兩個分隊 */
function venueStns(m) {
  const d = (i) => {
    const g = stnGate(i);
    return Math.hypot(g[0] - m.p[0], g[1] - m.p[1]);
  };
  return Array.from({ length: S.nst }, (_, i) => i)
    .filter((i) => SPOT[i].p && !SFIX[SPOT[i].n])
    .sort((a, b) => d(a) - d(b))
    .slice(0, 2)
    .map((i) => SPOT[i].n + '分隊');
}

function venueHTML(m) {
  const T = venueT(m),
    top = T.top,
    V = venueEnsure();
  const kv = (a, b) => '<div><b>' + a + '</b>' + b + '</div>';
  const col = (c, s) => '<span style="color:var(--' + c + ')">' + s + '</span>';
  let h = '<div class="dh"><b>' + m.ic + ' ' + esc(venueName(m)) + '</b></div>';

  h += showVenueHTML(m);
  h += '<div class="shopg">搶救資料</div><div class="sec-box"><div class="kv">' + kv('規模', T.fl);
  if (top > 1) {
    const f = venueLadF();
    h += kv(
      '雲梯',
      !f
        ? col('amb', '全市沒有雲梯車')
        : f >= top
          ? col('grn', '搆得到頂樓') + '（最高 ' + f + ' 樓）'
          : col('amb', '只到 ' + f + ' 樓') + '，以上要從內部搶救',
    );
  }
  const hy = venueHydM(m);
  if (T.df.length) h += kv('最近的消防栓', hy ? '約 ' + hy + ' 公尺' : col('amb', '附近沒有'));
  h += kv('最近的分隊', venueStns(m).join('、'));
  h += kv('AED', T.aed) + '</div>';
  if (m.k === 'edu')
    h +=
      '<div class="sub" style="margin-top:4px"><b>常見案件</b>　' +
      lmkKinds(m)
        .map((k) => KIND[k].n)
        .join('、') +
      '</div>';
  const K0 = KIND[T.main];
  if (K0 && K0.base)
    h +=
      '<div class="sub" style="margin-top:4px"><b>' +
      K0.n +
      '建議第一波</b>　' +
      K0.base.map((g) => esc(g.l) + ' ' + g.n).join('、') +
      '</div>';
  h += '</div><ul class="sub" style="margin:4px 0 6px;padding-left:18px;line-height:1.6">';
  h += T.plan.map((p) => '<li>' + p + '</li>').join('') + '</ul>';

  if (T.df.length) {
    const I = venueInsp(m),
      st = venueState(m),
      ago = S.day - I.d,
      k = venueKey(m);
    h += '<div class="shopg">安檢狀況</div><div class="sec-box"><div class="kv">';
    h += kv(
      '結果',
      st === 'bad' ? col('red', '有缺失，限期改善中') : st === 'old' ? col('amb', '逾期未檢查') : col('grn', '合格'),
    );
    h += kv('最近檢查', ago <= 0 ? '今天' : ago + ' 天前');
    if (st === 'bad')
      h += kv('缺失', I.def.map((d) => VEN_DEFECT[d]).join('、')) + kv('複查', Math.max(0, I.due - S.day) + ' 天後');
    h += '</div></div>';
    if (st !== 'bad')
      h +=
        '<button data-venchk="' +
        esc(k) +
        '"' +
        (V.q === k || ago <= 0 ? ' disabled' : '') +
        '>' +
        (V.q === k ? '已排明天優先檢查' : '請預防科明天優先檢查') +
        '</button>';
    h +=
      '<div class="sub" style="margin-top:3px">預防科每天自動檢查一處，不佔車輛也不花錢。安檢合格的場所火警處理快一點，有缺失的會慢一點。</div>';
  }

  h += '<div class="shopg">駐點醫護</div>';
  if (!T.rn) h += '<div class="sub">沒有駐點醫護，救護車到之前靠現場員工和 AED。</div>';
  else
    h +=
      '<div class="sec-box"><div class="kv">' +
      kv(T.rn.n, venueNurseOn(m) ? col('grn', '現在有人') : col('amb', '現在沒人')) +
      kv('位置', T.rn.at) +
      kv('時段', T.rn.h.map((x) => String(x).padStart(2, '0') + ':00').join('～')) +
      '</div></div><div class="sub">有人在班時，救護案件會先有人照顧，救護車到場後交接比較快。</div>';

  h += '<div class="shopg">發生過的案件</div>';
  const now = S.inc.filter((i) => i.lm === venueKey(m)),
    L = V.log[venueKey(m)] || [];
  for (const i of now)
    h +=
      '<div class="row" style="padding:3px 0"><span><b style="color:var(--red)">處理中</b> ' +
      esc(i.nm || KIND[i.k].n) +
      '</span><button class="trfold" data-sel="' +
      i.id +
      '">看案件</button></div>';
  for (const r of L)
    h +=
      '<div class="row" style="padding:2px 0"><span>' +
      esc(r.n) +
      ' <span class="sub">第 ' +
      r.d +
      ' 天</span></span><span class="sub">' +
      (r.ok ? '順利結案' : col('red', '處置逾時')) +
      '</span></div>';
  if (!now.length && !L.length) h += '<div class="sub">您上任以來還沒有案件。</div>';
  return h;
}
