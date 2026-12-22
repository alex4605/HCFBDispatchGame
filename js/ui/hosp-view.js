// 急診內部畫面：點地圖上的醫院，右欄顯示急診平面、量能與正在交接的救護車（只看不改）
// 平面沿用大地圖的急診大廳（map-hosp.js），再加上救護車道、後排觀察床與各級醫院的專科空間
'use strict';

/** 右欄正在看哪一間醫院（HOSP 的索引） @type {number | null} */
let selHosp = null;
let selHospHq = false; // 由局本部看板打開：顯示返回鈕

const HOSPV_W = 42.5; // 畫面寬度對應的公尺數
const HOSPV_TOP = 9.4; // 上方救護車道的深度

/** 各級醫院後排的專科空間 @type {Record<string, string[]>} */
const HOSPV_ROOMS = {
  heavy: ['心導管室', '電腦斷層', '手術室', '加護病房'],
  mid: ['電腦斷層', 'X光室', '藥局'],
  basic: ['X光室', '注射室', '藥局'],
  psych: ['會談室', '活動室', '藥局'],
};

/** 平面配置（公尺） @param {any} E 量能 */
function hospvPlan(E) {
  const hall = { x: 0.8, y: HOSPV_TOP, w: HOSPV_W - 1.6, h: 13.4 },
    slots = [],
    bays = [];
  for (let i = 0; i < 5; i++) slots.push(HOSPV_W - 5.4 - i * 7.3);
  for (let i = 0; i < 6; i++) bays.push(3.8 + i * 6.7);
  const L = { W: 42, D: 0, side: 0, slots, bays, hall, aisle: 0, bayX: 0, door: 15.5, laneIn: 6.6, laneOut: 2.5, walk: hall.y + 5.6 }; // prettier-ignore
  const Q = hospRooms(L, E);
  Q.beds.length = Math.min(Q.beds.length, E.edBeds);
  // 前排放不下的床排到後面，一排最多 16 床，床頭相對
  const back = [],
    n = E.edBeds - Q.beds.length,
    rows = Math.ceil(n / 16);
  let y = hall.y + hall.h + 0.4;
  for (let r = 0; r < rows; r++)
    for (let i = 0; i < Math.min(16, n - r * 16); i++)
      back.push({
        x: hall.x + 0.8 + i * 2.5,
        y: y + 1.5 + (r % 2 ? 4.2 : 0) + (r >> 1) * 8,
        w: 1.5,
        h: 2.4,
        up: r % 2,
      });
  if (rows) y += rows * 4 + 0.6;
  return { L, Q, back, backY: hall.y + hall.h + 0.4, roomY: y, H: y + 7.2 };
}

const hospvH = (/** @type {number} */ hi) => Math.round((hospvPlan(hospLoad(hi)).H * 340) / HOSPV_W);

/** 點到哪一間醫院（地圖格座標） @param {number} x @param {number} y @param {number} c */
function hospHit(x, y, c) {
  const pad = Math.max(0, 9 / c - 0.5);
  const i = HOSP.findIndex(
    (H) => x >= H.p[0] - pad && x <= H.p[0] + (H.w || 1) + pad && y >= H.p[1] - pad && y <= H.p[1] + (H.h || 1) + pad,
  );
  return i < 0 ? null : i;
}

/** 這間醫院相關的救護車：院內的與正在送來的 @param {number} hi */
function hospvUnits(hi) {
  const x = HOSP[hi].x,
    here = [],
    way = [];
  for (const u of S.units) {
    if ((u.st === 'give' || u.st === 'clean') && hospIdxOf(u) === hi) here.push(u);
    else if ((u.st === 'hosp' || u.st === 'tx') && u.path && u.path.length) {
      const e = u.path[u.path.length - 1];
      if (e[0] === x[0] && e[1] === x[1]) way.push(u);
    }
  }
  return { here, way };
}

/** 這台車送的是不是危急個案 @param {any} u */
function hospCrit(u) {
  const inc = u.inc != null ? findInc(u.inc) : null;
  return !!(u.hcrit || (inc && inc.pm && (inc.pm.als || inc.pm.ohca)));
}

/** 右欄：急診平面圖與量能 @param {number} hi */
function hospViewHTML(hi) {
  const H = HOSP[hi];
  if (!H) return '';
  const E = hospLoad(hi),
    U = hospvUnits(hi),
    h = hospvH(hi);
  const cell = (/** @type {string} */ a, /** @type {string | number} */ b, sub = '') =>
    '<div><i>' +
    a +
    '</i><b class="mono">' +
    b +
    '</b>' +
    (sub ? '<span class="sub">' + sub + '</span>' : '') +
    '</div>';
  const row = (/** @type {any} */ u, /** @type {string} */ s, /** @type {string} */ cls) =>
    '<div class="stn-u ' + cls + '"><b>' + esc(u.cs) + '</b><span>' + (hospCrit(u) ? '危急個案' : '一般個案') + '</span><span class="stn-st">' + s + '</span></div>'; // prettier-ignore
  let o =
    '<div class="hd">🏥 ' +
    esc(H.n) +
    ' <span class="sub">' +
    E.tierLabel +
    '</span></div>' +
    (selHospHq ? '<button data-hospv="back" class="trfold" style="margin:0 0 6px">🏛 回局本部</button>' : '') +
    '<div class="stnwrap"><canvas id="hospView" width="340" height="' +
    h +
    '" style="display:block;width:100%;height:' +
    h +
    'px"></canvas></div>' +
    '<div class="stn-now' +
    (E.status === 'normal' ? '' : ' hot') +
    '">' +
    (E.edPct >= 70 ? '急診壅塞：救護車到院後，檢傷會等比較久。' : '急診順暢：到院後可以很快接手。') +
    '</div><div class="stn-grid">' +
    cell('急診床', E.edUsed + ' / ' + E.edBeds, E.edPct + '%') +
    cell(
      E.tier === 'psych' ? '保護室' : '急救室',
      E.resusUsed + ' / ' + E.resusCap,
      E.resusAvail ? '可收治' : '占用中',
    ) +
    cell('送醫途中', U.way.length) +
    cell('院內交接', U.here.length) +
    '</div>';
  if (U.here.length || U.way.length) {
    o += '<div class="hd mt">救護車</div><div class="stn-units">';
    for (const u of U.here) o += row(u, hospStage(u).s[2], 'on');
    for (const u of U.way) o += row(u, '送醫途中', 'out');
    o += '</div>';
  }
  return o + '<div class="sub stn-note">收治能力：' + E.caps.map(esc).join('、') + '</div>';
}
