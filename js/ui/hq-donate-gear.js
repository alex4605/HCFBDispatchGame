// 秘書室「捐贈待辦」的裝備與耗材卡片：這件裝備用在哪、裝到哪幾輛車最常用到，一次可以配發多輛
'use strict';

/** 每件捐贈目前勾選的車輛編號；沒動過的用建議名單 @type {Record<number, number[]>} */
const DON_SEL = {};

/** 建議名單：最常用得到的前幾輛 @param {any} d */
const donGearBest = (d) =>
  donGearList(d)
    .filter((r) => r.fit >= 0.5 && !r.rsv)
    .slice(0, d.eq.n)
    .map((r) => r.u.id);

/** 目前勾選的車（裝不下的自動拿掉） @param {any} d @returns {number[]} */
function donGearSel(d) {
  const ok = new Set(donGearUnits(d).map((u) => u.id));
  return (DON_SEL[d.id] || donGearBest(d)).filter((x) => ok.has(x)).slice(0, d.eq.n);
}

/** 勾選或取消一輛車：v＝「案號:車輛編號」，「案號:best」回到建議名單 @param {string} v */
function donGearPickUnit(v) {
  const [id, x] = String(v).split(':'),
    d = (S.donations || []).find((y) => y.id === +id);
  if (!d || !d.eq) return;
  if (x === 'best') {
    delete DON_SEL[d.id];
    return;
  }
  const L = donGearSel(d),
    ui = +x;
  if (L.includes(ui)) DON_SEL[d.id] = L.filter((y) => y !== ui);
  else if (d.eq.n === 1) DON_SEL[d.id] = [ui];
  else if (L.length >= d.eq.n) msg = '只有 ' + d.eq.n + ' 組，先取消一輛再選';
  else DON_SEL[d.id] = [...L, ui];
}

/** 這輛車現在的同類裝備名稱 @param {any} u @param {any} e */
function donGearNow(u, e) {
  const cfg = garageBase(u);
  if (!cfg) return '沒有';
  if (e.body) return VEH_BODY[e.body].tiers[cfg.body[e.body]].short;
  const it = cfg.items.find((/** @type {any} */ x) => x.slot === e.slot);
  return it && it.tier !== 'none' ? VEH_ITEMS[e.slot].tiers[it.tier].short : '沒有';
}

const DON_CLS_N = { fire: '火警', ems: '救護', resc: '救助', other: '其他' };

/** 一輛可以裝的車 @param {any} d @param {any} r @param {boolean} on @param {boolean} best */
function donGearRowHTML(d, r, on, best) {
  const u = r.u,
    g = donGearKind(d.eq),
    tag = r.rsv ? '備用車' : best ? '最常用到' : r.fit >= 0.5 ? '用得到' : '較少用到';
  return (
    '<button class="dg-r' +
    (on ? ' on' : '') +
    '" data-donpick="' +
    d.id +
    ':' +
    u.id +
    '" aria-pressed="' +
    on +
    '"><i class="dg-c">' +
    (on ? '✓' : '') +
    '</i><span class="dg-m"><b>' +
    esc(u.cs) +
    '</b> ' +
    CODE[u.code].n +
    '<span class="sub">現在：' +
    donGearNow(u, d.eq) +
    '・每天出勤 ' +
    (r.rate >= 10 ? Math.round(r.rate) : r.rate.toFixed(1)) +
    ' 次' +
    (g && r.n ? '・轄區近 7 天' + DON_CLS_N[g.cls] + ' ' + r.n + ' 件' : '') +
    (u.st === 'idle' ? '' : '・回隊後安裝') +
    '</span></span><span class="dg-t' +
    (r.rsv || (!best && r.fit < 0.5) ? ' lo' : best ? ' hi' : '') +
    '">' +
    tag +
    '</span></button>'
  );
}

/** 裝備的說明、選車清單與配發按鈕 @param {any} d */
function donGearBodyHTML(d) {
  const e = d.eq,
    g = donGearKind(e),
    D = donGearDef(e),
    L = donGearList(d),
    // 救護器材只寫對症時快多少，病情寫在「什麼時候用」
    ems = EMS_GEAR_RULES.find((r) => r.slot === e.slot && r.fx[e.tier] > 0),
    fx = ems ? '用對病情時，處置效率 ' + emsGearPct(ems.fx[e.tier]) : D.desc.replace(/^.*?｜/, ''),
    cars = g
      ? Object.entries(g.fit)
          .filter(([, v]) => v >= 0.8)
          .map(([c]) => CODE[c].n)
      : [];
  let h =
    '<div class="dg-use"><b>' +
    D.n +
    '</b> <span class="mono">× ' +
    e.n +
    '</span>' +
    (e.got && e.got.length ? '<span class="sub">（已配發 ' + e.got.length + ' 組）</span>' : '') +
    '<div>' +
    fx +
    '</div>' +
    (g ? '<div><span class="sub">什麼時候用：</span>' + g.use + '</div>' : '') +
    (cars.length ? '<div><span class="sub">建議裝在：</span>' + [...new Set(cars)].join('、') + '</div>' : '') +
    '</div>';
  if (!L.length)
    return (
      h +
      '<div class="sub">' +
      (e.got && e.got.length
        ? '裝得下的車都有了。'
        : '目前沒有裝得下又缺這項裝備的車；可以先到改裝中心騰出空間，或婉謝。') +
      '</div>'
    );
  const sel = donGearSel(d),
    best = donGearBest(d),
    // 勾選的車如果收在後面，也要看得到
    n = Math.max(6, ...sel.map((x) => L.findIndex((r) => r.u.id === x) + 1));
  h +=
    '<div class="dg-h"><span class="sub">選車：可裝 ' +
    L.length +
    ' 輛，已選 ' +
    sel.length +
    ' / ' +
    e.n +
    '。常出勤、轄區案件多的排前面。</span>' +
    (DON_SEL[d.id] ? '<button class="trfold" data-donpick="' + d.id + ':best">選回建議的車</button>' : '') +
    '</div><div class="dg-l">' +
    moreList(
      'donGear' + d.id,
      L.map((r) => donGearRowHTML(d, r, sel.includes(r.u.id), best.includes(r.u.id))),
      n,
      '輛',
    ) +
    '</div>';
  return h;
}

/** 裝備或耗材捐贈的卡片 @param {any} d */
function hqDonGearCard(d) {
  const kCls = d.kind === 'temple' ? 'tm' : d.kind === 'corp' ? 'cp' : 'ct';
  let b = '',
    act = '';
  if (d.hm)
    act =
      '<button data-dongear="' +
      d.id +
      ':0" class="on">' +
      (d.hm === 'chk'
        ? '接受贊助，本年度健檢不必自付'
        : '收下，抵 ' + Math.round(d.budget / (HR_CARE.wash.day || 1)) + ' 天送洗費用') +
      '</button>';
  else if (d.lg)
    act =
      '<button data-dongear="' +
      d.id +
      ':0" class="on">收下，存進' +
      LG_K[d.lg].n +
      '（目前 ' +
      Math.floor(lgDaysOf(d.lg)) +
      ' 天份）</button>';
  else {
    b = donGearBodyHTML(d);
    const sel = donGearSel(d);
    if (donGearUnits(d).length)
      act =
        '<button data-dongear="' +
        d.id +
        ':' +
        sel.join(',') +
        '" class="on"' +
        (sel.length ? '' : ' disabled') +
        '>' +
        (sel.length ? '🔧 裝到選好的 ' + sel.length + ' 輛' : '先選要裝的車') +
        '</button>';
  }
  const got = d.eq && d.eq.got && d.eq.got.length;
  return (
    '<div class="sec-card"><div class="sec-ctop"><div class="sec-ct1"><span class="sec-tag ' +
    kCls +
    '">' +
    d.kindLbl +
    '</span><b>' +
    esc(d.donor) +
    '</b><span class="mono" style="color:var(--amb)">' +
    fmtMoney(d.budget) +
    '</span></div><div class="sub sec-ct2">第 ' +
    d.day +
    ' 日來函 · ' +
    (d.hm ? '贊助隊員健康' : d.lg ? '捐贈耗材' : '捐贈裝備 · 剩款捐贈方同意轉作後勤') +
    '</div>' +
    donNoteHTML(d) +
    '' +
    b +
    '<div class="row" style="justify-content:flex-start;gap:6px;padding:4px 0 0;flex-wrap:wrap">' +
    act +
    (got
      ? '<button data-dongear="' + d.id + ':end">其餘 ' + d.eq.n + ' 組不裝，結案</button>'
      : '<button data-donrej="' + d.id + '">婉謝</button>') +
    '</div></div></div>'
  );
}
