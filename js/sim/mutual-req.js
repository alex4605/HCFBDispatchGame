// 外縣市請求我方支援：玩家逐台挑車，完成後加評鑑，並得到 1 點人情（mutual-favor.js）；婉拒沒有後果
// 有哪些類型、多常見、要什麼車在 js/data/mutual-types.js；抽哪一種、核電廠警戒的規則在 mutual-pick.js
'use strict';
/** 哪個縣市來要、要什麼車 @param {string} [k] 指定類型（不給就照權重抽） */
function mrNew(k) {
  const t = MR_TYPE[k || mrPickType()];
  return {
    id: uid++,
    k: t.k,
    from: pick(t.from || MR_FROM),
    n: t.n,
    need: mrNeedOf(t),
    rep: t.rep,
    left: t.left || 120,
    dur: 360 + rng() * 240,
    sent: 0,
    us: [],
  };
}
/** 移除一件請求 */
function mrDrop(r) {
  const L = S.mr || [];
  L.splice(L.indexOf(r), 1);
  if (sel === r.id) sel = null;
}
/** 婉拒（或放著不回） */
function mrDecline(r, late) {
  mrDrop(r);
  if (r.k === 'nuke') mrNukeEnd(false);
  msg = late ? r.from + '的支援請求已由其他縣市承接' : '已婉拒' + r.from + '的支援請求';
}
/** 支援的車全部回來：評鑑照派出比例；派出一半以上得到 1 點人情 */
function mrDone(r) {
  const k = Math.min(1, r.us.length / mrNeedN(r)),
    g = repGain(r.rep * k, '支援外縣市');
  S.score += r.rep * k * 25;
  if (k >= 0.5) maFavorAdd(1);
  msg =
    '支援' +
    r.from +
    '（' +
    r.n +
    '）完成返隊' +
    (r.k === 'nuke' ? '，全員偵檢數值正常' : '') +
    '：評鑑 +' +
    g.toFixed(1) +
    (k >= 0.5 ? '、人情 +1' : '');
  mrDrop(r);
  if (r.k === 'nuke') mrNukeEnd(true);
}
const mrNeedN = (r) => r.need.reduce((a, g) => a + g.n, 0);
/** 收到一件請求 */
function mrAdd(r) {
  (S.mr = S.mr || []).push(r);
  if (r.k === 'nuke' && S.mrNk !== 2) S.mrNk = 1;
  msg = r.from + '消防局請求跨縣市支援：' + r.n + '（點進線案件查看）';
}
function mrStep(dt) {
  S.mr = S.mr || [];
  mrNukeBack();
  mrAfterCall();
  // 本市自己正在受災：其他縣市不會向我們開口，解除後才接著算
  const cur = S.sday && S.sday.cur;
  if (S.mrT === undefined) S.mrT = 420 + rng() * 300;
  else if (!cur || cur.man) S.mrT -= dt;
  if (S.mrT <= 0) {
    S.mrT = 600 + rng() * 420;
    if (!S.mr.some((r) => !r.sent)) {
      mrAdd(mrNew());
    }
  }
  for (const r of S.mr.slice()) {
    if (r.sent) mrLogStep(r);
    if (!r.sent) {
      if (!TAC.open) r.left -= dt;
      if (r.left <= 0) mrDecline(r, true);
    } else if (S.units.filter((u) => r.us.includes(u.id)).every((u) => u.st !== 'away')) mrDone(r);
  }
}
/** 能派去支援的待命車：USAR 只能由特搜分隊出勤，其他依車種；待命車多的分隊排前面 */
function mrCands(g) {
  const idle = S.ix ? S.ix.idle : [];
  return S.units
    .filter(
      (u) =>
        u.st === 'idle' &&
        !u.ma &&
        fleetCanRun(u) &&
        (g.c === 'usar' ? u.usar && u.code !== '99' : u.code === g.c && !u.usar),
    )
    .sort((a, b) => idle[b.si] - idle[a.si]);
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
    if (isAmb(u)) crewUp(u, 'BLS');
    mrDepart(u, r.from);
  }
  r.sent = 1;
  r.us = us.map((u) => u.id);
  r.cs = us.map((u) => (u.usar ? 'usar' : u.code));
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
          (S.ix ? S.ix.idle[u.si] : 0) +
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
    '（派得少就少一點），派出一半以上人情 +1</div>' +
    '<div class="sub" style="margin:6px 0;color:var(--fg2)">' +
    MR_TYPE[r.k].d +
    '</div>';
  if (r.sent)
    return (
      h +
      '<div class="sub" style="margin-top:6px">支援中：' +
      S.units
        .filter((u) => r.us.includes(u.id))
        .map(mrUnitTxt)
        .join('、') +
      '</div>' +
      mrLogHTML(r)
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
