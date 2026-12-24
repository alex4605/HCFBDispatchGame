// 急診內部畫面：點地圖上的醫院，右欄顯示急診平面、量能與正在交接的救護車（只看不改）
// 平面配置在這裡（像分隊平面圖一樣的直向長條），繪製在 hosp-scene.js
'use strict';

/** 右欄正在看哪一間醫院（HOSP 的索引） @type {number | null} */
let selHosp = null;
let selHospHq = false; // 由局本部看板打開：顯示返回鈕

const HOSPV_W = 24; // 畫面寬度對應的公尺數；各院比例相同，規模大的圖就比較長
const HOSPV_TOP = 12.4; // 上方暫停格與救護車道的深度
const HOSPV_DC_BAY = 6; // 最裡面那一格是 Doctor Car 的
const HOSPV_PX = 340; // 右欄的畫布寬度

/** 各級醫院後排的專科空間，一列一組 @type {Record<string, string[][]>} */
const HOSPV_ROOMS = {
  heavy: [['心導管室', '電腦斷層'], ['手術室', '藥局'], ['加護病房']], // prettier-ignore
  mid: [['電腦斷層', 'X光室', '藥局'], ['手術室', '加護病房']], // prettier-ignore
  midCath: [['心導管室', '電腦斷層', 'X光室'], ['手術室', '加護病房', '藥局']], // prettier-ignore
  // 另有重度級加護病房的中度級醫院：8 床在一樓放不下，搬到二樓
  midUp: [['電腦斷層', 'X光室'], ['手術室', '藥局']], // prettier-ignore
  midCathUp: [['心導管室', '電腦斷層', 'X光室'], ['手術室', '藥局']], // prettier-ignore
  basic: [['X光室', '注射室', '藥局']],
  psych: [['會談室', '活動室', '藥局']],
};

/** 一列裡面不是平分時的寬度比例 @type {Record<string, Record<string, number>>} */
const HOSPV_ROOM_K = {
  midCath: { 手術室: 0.95, 加護病房: 1.25, 藥局: 0.8 },
  midCathUp: { 手術室: 2 },
};

/** 用哪一種後排配置 @param {any} E */
const hospvKind = (E) =>
  E.tier === 'mid'
    ? 'mid' + (E.cathCap ? 'Cath' : '') + (E.icuCap > 4 ? 'Up' : '')
    : HOSPV_ROOMS[E.tier]
      ? E.tier
      : 'basic';

/** 配置只跟是哪間醫院與床數有關，算過就留著 @type {Map<string, ReturnType<typeof hospvPlanNew>>} */
const HOSPV_PLAN = new Map();
function hospvPlan(E) {
  const k = E.name + '/' + E.resusCap + '/' + E.edBeds;
  let P = HOSPV_PLAN.get(k);
  if (!P) HOSPV_PLAN.set(k, (P = hospvPlanNew(E)));
  return P;
}

/**
 * 平面配置（公尺），由上往下：暫停格與車道、候診與檢傷、急救室與醫局、各排病床、專科空間；右側主走道貫穿（鏡射的醫院在左側）
 * L 車道與大廳外框，Q 大廳隔間；床的 ay 為床尾走道、z 為分區（1 外科、0 內科、2 起為留觀區）、rs 為 1 是急救室
 * @param {any} E 量能
 */
function hospvPlanNew(E) {
  const style = hospStyle(E.name),
    psy = E.tier === 'psych',
    x0 = 0.6,
    y0 = HOSPV_TOP,
    iw = 21.1, // 主走道以外可以用的寬度
    ex = x0 + 21.95,
    door = 8,
    walk = y0 + 5.9,
    rw = 5.4,
    rh = 5,
    yB = walk + 1.6;
  const slots = [18.6, 11.8, 5, -1.8, -8.6],
    bays = [0, 1, 2, 3, 4, 5, HOSPV_DC_BAY].map((i) => 2.2 + i * 3.3);
  // 檢傷區兩格：救護推床停左邊、醫院空床在右邊；精神專科排在門禁後面
  const lx = door + (psy ? 5.6 : 3.4),
    lanes = [[lx, y0 + 2.3], [lx + 3, y0 + 2.3]]; // prettier-ignore
  // 急救室、急診醫局與清創室（重度級沒有剩餘空間就不放）
  const rw0 = E.resusCap * rw,
    aux = iw - rw0 - 10 > 3 ? iw - rw0 - 10 : 0,
    r0 = style.rin ? x0 : x0 + iw - rw0,
    ox = style.rin ? r0 + rw0 : x0 + aux,
    office = { x: ox, y: yB, w: iw - rw0 - aux, h: rh },
    resus = [];
  for (let i = 0; i < E.resusCap; i++) resus.push({ rs: 1, x: r0 + i * rw + 1.3, y: yB + 1.5, w: 1.7, h: 2.5, up: 0 });
  // 病床：第一排夾著護理站，之後每排 9 床，兩排共用一條走道；留觀區各自從新的一排開始
  const beds = [],
    carts = [],
    rows = [],
    zones = emocZones(emocHospMeta(-1, E.name)),
    pitch = 2.33;
  const addRow = () => {
    const r = rows.length,
      y0 = yB + rh + 2.3,
      y = r ? y0 + 2.9 + ((r - 1) >> 1) * 7.8 + (r % 2 ? 0 : 4.9) : y0;
    rows.push({ y, ay: r % 2 ? y + 3.65 : y - 1.25, up: r % 2, n: 0 });
  };
  const put = () => {
    const r = rows.length - 1,
      { n: i, ...v } = rows[r];
    rows[r].n++;
    return { x: x0 + 0.2 + i * pitch + (!r && i >= style.st ? 7.05 : 0), w: 1.5, h: 2.4, ...v };
  };
  const full = () => rows[rows.length - 1].n >= (rows.length > 1 ? 9 : 6);
  const rest = () => {
    while (!full()) carts.push(put());
  };
  addRow();
  for (const v of zones) {
    if (v.z > 1 && rows[rows.length - 1].n) {
      rest();
      addRow();
    }
    for (let i = 0; i < v.cap; i++) {
      if (full()) addRow();
      beds.push({ ...put(), z: v.z });
    }
  }
  rest();
  const st = { x: x0 + 0.2 + style.st * pitch, y: rows[0].y - 0.2, w: 6.6, h: 2.6 };
  // 專科空間：一列一到三間，前面各留一條走道
  const last = rows[rows.length - 1],
    kind = hospvKind(E),
    names = HOSPV_ROOMS[kind].map((v) => (style.rev ? v.slice().reverse() : v)),
    roomY = Math.max(last.y + 2.4, last.ay) + 1.5;
  if (style.rev) names.reverse();
  const rooms = names.flatMap((v, k) => {
    const ws = v.map((n) => (HOSPV_ROOM_K[kind] || {})[n] || 1),
      sum = ws.reduce((a, b) => a + b, 0);
    let x = x0;
    return v.map((n, i) => {
      const w = (ws[i] / sum) * iw;
      x += w;
      return { n, x: x - w, y: roomY + k * 7, w };
    });
  });
  const bottom = rooms[rooms.length - 1].y + 5.6;
  return {
    st: style,
    rooms,
    icuUp: kind.endsWith('Up'), // 加護病房在二樓
    L: {
      icuUp: kind.endsWith('Up'),
      slots,
      bays,
      hall: { x: x0, y: y0, w: HOSPV_W - 2 * x0, h: bottom - y0 },
      iw,
      ex,
      door,
      laneIn: 10,
      laneOut: 7.6,
      walk,
    },
    Q: { st0: style, walk, ex, psy, rw, rh, yB, resus, beds, zones, carts, rows, st, office, aux: aux && { x: style.rin ? x0 + iw - aux : x0, w: aux }, lanes, desk: { x: lx + 6.2, y: y0 + 1.9 } }, // prettier-ignore
    H: bottom + 0.6,
  };
}

/** 點到哪一間醫院（地圖格座標） @param {number} x @param {number} y @param {number} c */
function hospHit(x, y, c) {
  const pad = Math.max(0, 9 / c - 0.5);
  const i = HOSP.findIndex(
    (H) => x >= H.p[0] - pad && x <= H.p[0] + (H.w || 1) + pad && y >= H.p[1] - pad && y <= H.p[1] + (H.h || 1) + pad,
  );
  return i < 0 ? null : i;
}

/** 這間醫院相關的車：院內的、正在送來的、來接醫師的特搜醫療組 @param {number} hi */
function hospvUnits(hi) {
  const x = HOSP[hi].x,
    here = [],
    way = [],
    med = [];
  for (const u of S.units) {
    if ((u.st === 'give' || u.st === 'clean') && hospIdxOf(u) === hi) here.push(u);
    else if (u.docH === hi) med.push(u);
    else if ((u.st === 'hosp' || u.st === 'tx') && u.path && u.path.length) {
      const e = u.path[u.path.length - 1];
      if (e[0] === x[0] && e[1] === x[1]) way.push(u);
    }
  }
  return { here, way, med };
}

/** 車上載的是誰 @param {any} u */
function hospvLoadName(u) {
  if (u.code === '99') return '特搜醫療組';
  if (!u.hpt) return u.hcrit ? '危急個案' : '一般個案';
  if (!u.hpt.length) return '隨車支援';
  const p = hospMainPt(u);
  return hospPtName(p) + (u.hpt.length > 1 ? ' 等 ' + u.hpt.length + ' 人' : '');
}

/** 推床由專科空間走到主走道的路徑 @param {any} P hospvPlan */
function hospvWay(P) {
  const nm = /** @type {Record<string, string>} */ ({
    or: '手術室',
    ct: '電腦斷層',
    cath: '心導管室',
    icu: '加護病房',
  });
  return (/** @type {string} */ loc) => {
    const r = P.rooms.find((/** @type {any} */ x) => x.n === nm[loc]),
      x = r && r.x + r.w * 0.8;
    if (loc === 'icu' && P.icuUp) return [hospLiftAt(P.L)];
    return r ? [[x, r.y + 3.2], [x, r.y - 0.7], [P.L.ex, r.y - 0.7]] : null; // prettier-ignore
  };
}

/** 右欄：急診平面圖與量能 @param {number} hi */
function hospViewHTML(hi) {
  const H = HOSP[hi];
  if (!H) return '';
  const E = hospLoad(hi),
    U = hospvUnits(hi),
    h = Math.round((hospvPlan(E).H * HOSPV_PX) / HOSPV_W),
    dc = hospDocCar(hi);
  const cell = (/** @type {string} */ a, /** @type {string | number} */ b, sub = '') =>
    '<div><i>' +
    a +
    '</i><b class="mono">' +
    b +
    '</b>' +
    (sub ? '<span class="sub">' + sub + '</span>' : '') +
    '</div>';
  const row = (/** @type {any} */ u, /** @type {string} */ s, /** @type {string} */ cls) =>
    '<div class="stn-u ' + cls + '"><b>' + esc(u.cs) + '</b><span>' + hospvLoadName(u) + '</span><span class="stn-st">' + s + '</span></div>'; // prettier-ignore
  let o =
    '<div class="hd">🏥 ' +
    esc(H.n) +
    ' <span class="sub">' +
    E.tierLabel +
    '</span></div>' +
    (selHospHq ? '<button data-hospv="back" class="trfold" style="margin:0 0 6px">🏛 回局本部</button>' : '') +
    '<div class="stnwrap"><canvas id="hospView" width="' +
    HOSPV_PX +
    '" height="' +
    h +
    '" style="aspect-ratio:' +
    HOSPV_PX +
    '/' +
    h +
    '"></canvas></div>' +
    '<div class="stn-now' +
    (E.status === 'normal' ? '' : ' hot') +
    '">' +
    (!E.resusAvail
      ? (E.tier === 'psych' ? '保護室' : '急救室') + '滿床：危急病人送來要等床，交接會比較久。'
      : E.edPct >= 70
        ? '急診壅塞：救護車到院後，檢傷會等比較久。'
        : '急診順暢：到院後可以很快接手。') +
    '</div><div class="stn-grid">' +
    cell('急診床', E.edUsed + ' / ' + E.edBeds, E.edPct + '%') +
    (E.zones.length > 1 ? E.zones.map((/** @type {any} */ z) => cell(z.n, z.used + ' / ' + z.cap)).join('') : '') +
    cell(
      E.tier === 'psych' ? '保護室' : '急救室',
      E.resusUsed + ' / ' + E.resusCap,
      E.resusAvail ? '可收治' : '占用中',
    ) +
    cell('送醫途中', U.way.length) +
    cell('院內交接', U.here.length) +
    (E.orCap
      ? cell('手術室', E.or + ' / ' + E.orCap, E.or > E.orCap ? '已加開' : E.or ? '手術中' : '待命') +
        cell(
          hospvPlan(E).icuUp ? '加護病房（二樓）' : '加護病房',
          E.icu + ' / ' + E.icuCap,
          E.cathCap ? '心導管室 ' + E.cath + ' / ' + E.cathCap : '',
        )
      : '') +
    (dc ? cell('Doctor Car', ['', '待命中', '出勤中', '出動中'][dc], dc === 1 ? '醫師、護理師各一' : '') : '') +
    '</div>';
  o += hospActHTML(hi);
  if (U.here.length || U.way.length || U.med.length) {
    o += '<div class="hd mt">救護車</div><div class="stn-units">';
    for (const u of U.here) o += row(u, hospStage(u).s[2], 'on');
    for (const u of U.way) o += row(u, '送醫途中', 'out');
    for (const u of U.med) o += row(u, unitStName(u), 'out');
    o += '</div>';
  }
  // 送來的病人現在在哪：危急的排前面
  const pts = E.pts.slice().sort((a, b) => b.p.c - a.p.c || b.p.t - a.p.t);
  if (pts.length) {
    o += '<div class="hd mt">送來的病人（' + pts.length + '）</div><div class="stn-units">';
    for (const { p, loc } of pts.slice(0, 8))
      o += '<div class="stn-u ' + (p.c ? 'out' : 'on') + '"><b>' + hospPtName(p) + '</b><span>' + esc(p.cs) + ' 送達</span><span class="stn-st">' + hospLocName(loc, E.tier, p.z) + '</span></div>'; // prettier-ignore
    o += '</div>';
    if (pts.length > 8) o += '<div class="sub">另有 ' + (pts.length - 8) + ' 人在院。</div>';
  }
  const ln = hospLearnText(hi, E);
  return o + '<div class="sub stn-note">收治能力：' + E.caps.map(esc).join('、') + (ln ? '。今天有' + ln : '') + '</div>'; // prettier-ignore
}
