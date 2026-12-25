// 外縣市請求我方支援：玩家逐台挑車。鄰縣來要的優先是上次借給我們的車種，還了就銷帳；婉拒不扣分，但下次來得慢、來得少
'use strict';
const MR_FROM = ['府城市', '南屏縣', '嘉義縣', '後山縣', '中都市', '洄瀾縣', '雲野縣'];
const MR_TYPE = [
  ['大樓火災', [['11', 2]], 6],
  [
    '工廠火警',
    [
      ['11', 1],
      ['61', 1],
    ],
    5,
  ],
  ['建物倒塌', [['usar', 2]], 8],
  [
    '山林火警',
    [
      ['11', 2],
      ['71', 1],
    ],
    7,
  ],
  ['大量傷病患', [['91', 2]], 5],
];
/** 哪個縣市來要：欠著人情的鄰縣比較常開口 */
function mrNew() {
  const owed = Object.keys(MA_CTY).filter((c) => maOweN(c)),
    base = { id: uid++, left: 120, dur: 360 + rng() * 240, sent: 0, us: [] };
  if (owed.length && rng() < 0.7) {
    const cty = pick(owed),
      need = maAskNeed(cty),
      c = need[0].c;
    return Object.assign(base, {
      from: MA_CTY[cty],
      cty,
      n: MA_ASK[c === 'usar' ? '搜' : c] || '大樓火災',
      need,
      rep: 5,
    });
  }
  const t = pick(MR_TYPE),
    from = pick(MR_FROM);
  return Object.assign(base, {
    from,
    cty: Object.keys(MA_CTY).find((c) => MA_CTY[c] === from),
    n: t[0],
    need: t[1].map((x) => ({ c: x[0], n: x[1] })),
    rep: t[2],
  });
}
/** 這件請求是不是來討人情的 */
const mrIsDebt = (r) => !!r.cty && maOweN(r.cty) > 0;
/** 移除一件請求 */
function mrDrop(r) {
  S.mr.splice(S.mr.indexOf(r), 1);
  if (sel === r.id) sel = null;
}
/** 婉拒（或放著不回）：欠著人情時，對方會記得 */
function mrDecline(r, late) {
  const debt = mrIsDebt(r);
  if (debt) maLed(r.cty).no++;
  mrDrop(r);
  msg =
    (late ? r.from + '等不到回覆，另外找了別的縣市' : '已婉拒' + r.from + '的支援請求') +
    (debt ? '。人情還欠著，下次他們會來得更慢、更少' : '');
}
/** 支援的車全部回來：評鑑照派出比例，人情銷帳 */
function mrDone(r) {
  const us = S.units.filter((u) => r.us.includes(u.id)),
    k = Math.min(1, r.us.length / mrNeedN(r)),
    g = repGain(r.rep * k, '支援外縣市'),
    debt = mrIsDebt(r);
  S.score += r.rep * k * 25;
  if (r.cty)
    maPay(
      r.cty,
      us.map((u) => u.code),
    );
  msg =
    '支援' +
    r.from +
    '（' +
    r.n +
    '）完成返隊：評鑑 +' +
    g.toFixed(1) +
    (r.cty ? '；人情帳：' + (debt && !maOweN(r.cty) ? '還清了' : maLedTxt(r.cty)) : '');
  mrDrop(r);
}
const mrNeedN = (r) => r.need.reduce((a, g) => a + g.n, 0);
function mrStep(dt) {
  S.mr = S.mr || [];
  S.mrT = S.mrT === undefined ? 420 + rng() * 300 : S.mrT - dt;
  if (S.mrT <= 0) {
    S.mrT = 600 + rng() * 420;
    if (!S.mr.some((r) => !r.sent)) {
      const r = mrNew();
      S.mr.push(r);
      msg =
        r.from + '消防局請求跨縣市支援：' + r.n + (mrIsDebt(r) ? '，希望我們還上次的人情' : '') + '（點進線案件查看）';
    }
  }
  for (const r of S.mr.slice()) {
    if (!r.sent) {
      if (!TAC.open) r.left -= dt;
      if (r.left <= 0) mrDecline(r, true);
    } else if (S.units.filter((u) => r.us.includes(u.id)).every((u) => u.st !== 'away')) mrDone(r);
  }
}
/** 能派去支援的待命車：USAR 只能由特搜分隊出勤，其他依車種；待命車多的分隊排前面 */
function mrCands(g) {
  return S.units
    .filter(
      (u) =>
        u.st === 'idle' &&
        !u.ma &&
        fleetCanRun(u) &&
        (g.c === 'usar' ? u.usar && u.code !== '99' : u.code === g.c && !u.usar),
    )
    .sort((a, b) => S.ix.idle[b.si] - S.ix.idle[a.si]);
}
/** 照對方要的車種挑滿；不夠回傳 null */
function mrPick(r) {
  const out = [];
  for (const g of r.need) {
    const c = mrCands(g)
      .filter((u) => !out.includes(u))
      .slice(0, g.n);
    if (c.length < g.n) return null;
    out.push(...c);
  }
  return out;
}
/** 目前勾選的車：玩家沒動過就用自動挑的 */
function mrSel(r) {
  if (!r.pick) return mrPick(r) || r.need.flatMap((g) => mrCands(g).slice(0, g.n));
  return r.pick.map(findUnit).filter((u) => u && u.st === 'idle');
}
/** 勾選或取消一台 */
function mrToggle(r, id) {
  const ids = mrSel(r).map((u) => u.id);
  r.pick = ids.includes(id) ? ids.filter((x) => x !== id) : ids.concat(id);
}
function mrSend(r) {
  const us = mrSel(r);
  if (!us.length) {
    msg = '沒有勾選車輛，無法派出支援';
    return false;
  }
  for (const u of us) {
    u.awayT = r.dur;
    u.awayTo = r.from;
    if (u.code === '91') crewUp(u, 'BLS');
    mrDepart(u, r.from);
  }
  r.sent = 1;
  r.us = us.map((u) => u.id);
  msg =
    '已派 ' +
    us.map((u) => u.cs).join('、') +
    ' 支援' +
    r.from +
    '：整裝後由' +
    (mrSide(r.from) === 'e' ? '東界' : '北界國道') +
    '出轄區，支援約 ' +
    Math.round(r.dur / 60) +
    ' 分鐘';
  return true;
}
/** 對方要的一種車：可以逐台勾選 */
function mrNeedHTML(r, g, sel) {
  const cs = mrCands(g),
    on = cs.filter((u) => sel.includes(u));
  return (
    '<div class="sub" style="margin-top:6px">' +
    (g.c === 'usar' ? 'USAR（特搜分隊）' : CODE[g.c].n) +
    ' ' +
    on.length +
    '/' +
    g.n +
    '</div><div class="row" style="padding:0;gap:4px;justify-content:flex-start;flex-wrap:wrap">' +
    (on
      .concat(cs.filter((u) => !on.includes(u)))
      .slice(0, Math.max(6, on.length))
      .map(
        (u) =>
          '<button data-mrtog="' +
          r.id +
          ':' +
          u.id +
          '"' +
          (on.includes(u) ? ' class="on"' : '') +
          ' title="該分隊待命 ' +
          S.ix.idle[u.si] +
          ' 車">' +
          u.cs +
          '</button>',
      )
      .join('') || '<span class="sub" style="color:var(--red)">目前沒有待命的</span>') +
    '</div>'
  );
}
/** 支援中的車現在在哪裡 */
function mrUnitTxt(u) {
  if (u.st !== 'away') return u.cs + '（已返隊）';
  if (u.awPh === 'out') return u.cs + (u.turn > 0 ? '（整裝中）' : '（前往轄區邊界）');
  return u.cs + (u.awPh === 'in' ? '（返隊途中）' : '（剩 ' + fmt(u.awayT) + '）');
}
function mrHTML(r, mm) {
  let h =
    mm +
    '<div class="hd">跨縣市支援請求</div><div style="font-size:15px">' +
    r.from +
    '消防局 · ' +
    r.n +
    '</div><div class="sub" style="margin:6px 0">支援約 ' +
    Math.round(r.dur / 60) +
    ' 分鐘' +
    (r.sent ? '' : ' · 回覆時限 ' + fmt(r.left)) +
    ' · 評鑑 +' +
    r.rep +
    '（派得少就少一點）</div>' +
    (r.cty
      ? '<div class="sub">人情帳：<b>' +
        maLedTxt(r.cty) +
        '</b>' +
        (mrIsDebt(r) ? '。可以婉拒，但下次他們會來得更慢、更少。' : '') +
        '</div>'
      : '');
  if (r.sent)
    return (
      h +
      '<div class="sub" style="margin-top:6px">支援中：' +
      S.units
        .filter((u) => r.us.includes(u.id))
        .map(mrUnitTxt)
        .join('、') +
      '</div>'
    );
  const us = mrSel(r);
  h += r.need.map((g) => mrNeedHTML(r, g, us)).join('');
  return (
    h +
    '<div class="row" style="gap:6px;margin-top:8px"><button data-mrsend="' +
    r.id +
    '"' +
    (us.length ? ' class="on"' : ' disabled') +
    '>派出 ' +
    us.length +
    ' 車</button><button data-mrno="' +
    r.id +
    '">婉拒</button></div>'
  );
}
