// 大地圖上的戒護警車：有員警同車的救護車送醫時，警車鳴笛跟在後面；進了院區不停在急診門口，直接開去停車場
// 車子沿救護車實際走過的路跟；只給畫面與警笛用，不存檔、不影響模擬
'use strict';

/** 救護車走過的路（地圖格座標）與進院區的路線；鍵是救護車編號 @type {Map<number, { t: number, pts: number[][], t0: number, way: number[][] | null, T: number }>} */
const ESC_TRAIL = new Map();
const ESC_GAP = 0.56; // 跟車距離（格，約 11 公尺）
const ESC_SPD = 0.42; // 進院區後每秒開幾格

/** 車上有沒有員警同車戒護 @param {any} u */
const escOn = (u) => !!u.hpt && u.hpt.some((/** @type {any} */ p) => p.cop);

/** 巡邏車，車頭朝 +x；lit 為開著警示燈 @param {CanvasRenderingContext2D} g @param {number} len @param {number} wid @param {number} id @param {boolean} lit */
function mapPolCar(g, len, wid, id, lit) {
  const old = PARKED;
  PARKED = !lit;
  tacRtfCar(g, 'patrol', len, wid, (S.t * 6) | 0, 0, id, S.t, 'sedan');
  PARKED = old;
}

/** 員警停車的格子：院區一般車位的最後一格；院區太小沒有車位是 0 @param {ReturnType<typeof hospLay>} L @param {number} hi */
function hospPolStall(L, hi) {
  let y = L.bays[L.bays.length - 1] + 3.6,
    n = 0;
  while (y + 2.8 + 1.2 < L.D - 0.6) {
    y += 2.8;
    n++;
  }
  return y + 1.2 >= L.D - 0.6 || (!n && hospDocCar(hi)) ? 0 : y;
}

/** 沿路線由尾端往回 d 格的位置；路還不夠長是 null @param {number[][]} pts @param {number} d */
function escBack(pts, d) {
  for (let i = pts.length - 1; i > 0; i--) {
    const a = pts[i],
      b = pts[i - 1],
      l = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (l >= d) return { i, x: a[0] + ((b[0] - a[0]) * d) / l, y: a[1] + ((b[1] - a[1]) * d) / l };
    d -= l;
  }
  return null;
}

/** 記下救護車現在的位置；斷掉太久或跳開時重新記 @param {any} u @param {number} c */
function escNote(u, c) {
  const v0 = mapUnitVisual(u, c),
    v = hospInVis(u, v0, c) || v0,
    x = v.cx / c,
    y = v.cy / c;
  let E = ESC_TRAIL.get(u.id);
  const l = E && E.pts[E.pts.length - 1];
  if (!E || !l || E.way || S.t < E.t || S.t - E.t > 3 || Math.hypot(x - l[0], y - l[1]) > 2.5)
    ESC_TRAIL.set(u.id, (E = { t: S.t, pts: [[x, y]], t0: 0, way: null, T: 0 }));
  else if (Math.hypot(x - l[0], y - l[1]) > 0.04) E.pts.push([x, y]);
  E.t = S.t;
  if (E.pts.length > 90) E.pts.splice(0, 30);
  return E;
}

/** 救護車到院：接著剩下的路進院區，經過急診門口開到停車場 @param {any} u @param {any} E @param {number} gap */
function escPark(u, E, gap) {
  const hi = hospIdxOf(u),
    at = escBack(E.pts, gap);
  if (hi < 0 || !at) return false;
  const H = HOSP[hi],
    L = hospLay(H),
    y = hospPolStall(L, hi),
    inn = [[1, HOSP_GATE_Y - 0.3], [6, 3.9], [L.aisle, 3.9], ...(y ? [[L.aisle, y], [L.bayX, y]] : [[L.aisle, L.D - 2]])]; // prettier-ignore
  E.way = [[at.x, at.y], ...E.pts.slice(at.i), ...inn.map((q) => [H.p[0] + q[0] / 20, H.p[1] + q[1] / 20])];
  E.t0 = S.t;
  E.T = hospLen(E.way) / ESC_SPD;
  return true;
}

/** 大地圖：跟在救護車後面的警車，以及已經停在院區的 @param {number} c */
function mapEscortDraw(c) {
  const lod = mapLod(c),
    m = c / 20;
  const draw = (/** @type {number[]} */ q, /** @type {number} */ k, /** @type {number} */ id, /** @type {boolean} */ lit, a = 1) => {
    // 中倍率的路上車輛畫得比實際大，進院區後漸漸變回實際大小；k 為在路上的程度
    const big = lod === 1 ? (mapVehSimpleDim({ code: '91', id }, c)[0] * 0.84) / (4.7 * m) : 1,
      z = 1 + (big - 1) * k;
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.translate(q[0] * c, q[1] * c);
    ctx.rotate(q[2]);
    mapPolCar(ctx, 4.7 * m * z, 1.85 * m * z, id, lit);
    ctx.restore();
  }; // prettier-ignore
  const going = new Set();
  for (const u of S.units) {
    if (!escOn(u)) continue;
    const mv = u.st === 'hosp' || u.st === 'tx',
      gap = lod === 1 ? Math.max(ESC_GAP, (mapVehSimpleDim(u, c)[0] * 1.15) / c) : ESC_GAP;
    if (mv) {
      const E = escNote(u, c),
        at = lod ? escBack(E.pts, gap) : null,
        fr = at && (escBack(E.pts, gap + 0.12) || { x: E.pts[0][0], y: E.pts[0][1] });
      if (at && fr) draw([at.x, at.y, Math.atan2(at.y - fr.y, at.x - fr.x)], 1, u.id, true);
      continue;
    }
    const E = ESC_TRAIL.get(u.id);
    if (!E || (u.st !== 'give' && u.st !== 'clean') || S.t < E.t || (!E.way && !escPark(u, E, gap))) continue;
    const q = (S.t - E.t0) / E.T;
    if (q >= 1 || q < 0) continue;
    going.add(u.id);
    const v = hospAlong(/** @type {number[][]} */ (E.way), q, 0.12);
    if (lod) draw([v.x, v.y, v.hd], Math.max(0, 1 - q * 2.2), u.id, q < 0.85, Math.min(1, (1 - q) * 8 + (hospPolStall(hospLay(HOSP[hospIdxOf(u)]), hospIdxOf(u)) ? 1 : 0))); // prettier-ignore
  }
  for (const id of ESC_TRAIL.keys()) {
    const u = findUnit(id);
    if (!u || !escOn(u)) ESC_TRAIL.delete(id);
  }
  if (!lod) return;
  const full = new Set();
  for (const p of S.hospPt || []) {
    if (!p.cop || going.has(p.u) || full.has(p.h) || !HOSP[p.h] || !hospPtCur(p)) continue;
    const H = HOSP[p.h],
      L = hospLay(H),
      y = hospPolStall(L, p.h);
    full.add(p.h);
    if (y) draw([H.p[0] + L.bayX / 20, H.p[1] + y / 20, 0], 0, p.u || p.n, false);
  }
}

/** 警車的警笛：地圖放大時跟著救護車；打開那間醫院的畫面時，由遠而近到門口，轉進停車場後關掉 @returns {Array<[string, keyof typeof SIREN_TYPE, number, number, number]>} */
function escSirens() {
  const out = /** @type {Array<[string, keyof typeof SIREN_TYPE, number, number, number]>} */ ([]),
    c = cell(),
    cx = (cam.x + cw / 2) / c,
    cy = (cam.y + ch / 2) / c,
    x0 = selHosp !== null && HOSP[selHosp] ? HOSP[selHosp].x : null;
  for (const u of S.units) {
    if (!escOn(u)) continue;
    const mv = u.st === 'hosp' || u.st === 'tx',
      near = c >= SC_MAP ? Math.max(0, 1 - Math.hypot(u.x + 0.5 - cx, u.y + 0.5 - cy) / SIREN_MAP_R) ** 1.7 : 0,
      pan = Math.max(-0.85, Math.min(0.85, (u.x + 0.5 - cx) / SIREN_MAP_R));
    let v = mv ? near : 0,
      amb = 0;
    if (x0 && mv && u.path && u.path.length) {
      // 醫院畫面開著：剩十格路開始聽得到
      const e = u.path[u.path.length - 1];
      if (e[0] === x0[0] && e[1] === x0[1]) amb = Math.max(0, 1 - u.path.length / 10) ** 2;
    } else if (u.st === 'give') {
      const el = hospStage(u).el,
        q = Math.max(0, 1 - el / 6.5);
      v = near * q;
      if (x0 && hospIdxOf(u) === selHosp) {
        v = Math.max(v, q);
        if (el < 1.8) amb = 1;
      }
    }
    v = Math.max(v, amb * 0.85);
    if (v > 0.01) out.push(['esc' + u.id, 'yelp', v * 0.8, (u.id | 0) + 5, near ? pan : 0]);
    if (amb > 0.01 && !near) out.push(['hv' + u.id, 'hilo', amb, u.id | 0, 0]);
  }
  return out;
}
