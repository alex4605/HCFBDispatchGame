// 客機遭劫持的畫面：特勤隊車輛與隊形、攻堅路線、震撼彈閃光、獲釋人質、特勤管制範圍
// 只讀 B.hj，不改模擬狀態；座標用飛機座標（機頭 +x、單位是機身長，見 tac-air-draw.js）
'use strict';

/** 折線上離起點 d 的位置與方向 @param {number[][]} pts @param {number} d @returns {number[]} */
function hjAlong(pts, d) {
  let i = 0;
  for (; i < pts.length - 2; i++) {
    const s = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    if (d <= s) break;
    d -= s;
  }
  const [a, b] = [pts[i], pts[i + 1]],
    s = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
    u = Math.max(0, Math.min(1, d / s));
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, Math.atan2(b[1] - a[1], b[0] - a[0])];
}
const hjLen = (/** @type {number[][]} */ p) =>
  p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);

/** 各隊：人數、走到哪裡；路線最後一段在客艙走道裡 */
const HJ_TEAM = {
  npasog: {
    n: 5,
    nm: '維安特勤隊',
    col: '#c4b5fd',
    veh: [-0.44, -0.33],
    path: [[-0.36, -0.27], [-0.49, -0.27], [-0.49, -0.085], [0.4, -0.085], [0.4, 0], [0.04, 0]], // prettier-ignore
  },
  marine: {
    n: 5,
    nm: '陸戰隊特勤隊',
    col: '#bef264',
    veh: [-0.44, 0.33],
    path: [[-0.36, 0.27], [-0.49, 0.27], [-0.49, 0.085], [-0.345, 0.085], [-0.345, 0], [-0.03, 0]], // prettier-ignore
  },
  swat: {
    n: 4,
    nm: '霹靂小組',
    col: '#93c5fd',
    veh: [0.42, -0.34],
    path: [[0.4, -0.27], [0.53, -0.2], [0.53, 0.08], [0.46, 0.12]], // prettier-ignore
  },
};

/** @param {CanvasRenderingContext2D} g @param {any} G @param {any} B @param {number} _vf @param {number} T */
function tacHijackOver(g, G, B, _vf, T) {
  const H = B.hj,
    A = H && airGeo(G, B);
  if (!A) return;
  const { L, d } = A,
    s0 = airSide(B, A, G),
    half = (G.bh / 2 / L) * 0.94,
    sy = Math.min(1, half / 0.38), // 場地較矮時把外側的車與人往內收
    r = tacPR(G.t) * 0.9,
    talk = H.ph === HJ_PH.talk,
    raid = H.ph === HJ_PH.raid,
    X = (/** @type {number} */ x) => A.x + d * x * L,
    Y = (/** @type {number} */ y) => A.y + d * y * L,
    rot = d < 0 ? Math.PI : 0;
  g.save();
  if (H.ph !== HJ_PH.safe) {
    // 特勤管制範圍
    g.strokeStyle = 'rgba(248,113,113,.85)';
    g.lineWidth = 1.6;
    g.setLineDash([7, 5]);
    scRR(g, A.x - L * 0.53, A.y - L * 0.235, L * 1.06, L * 0.47, L * 0.06);
    g.stroke();
    g.setLineDash([]);
  }
  if (talk && H.relT > 0) {
    // 獲釋的人質從前門出來，沿著機頭外側離開
    const S0 = s0,
      y = (/** @type {number} */ v) => Y(S0 * v);
    g.save();
    g.translate(A.x, A.y);
    g.rotate(rot);
    airStairs(g, L, AIR_DOOR[0], S0, L * 0.15);
    g.restore();
    airFile(g, [[X(0.4), y(0.07)], [X(0.4), y(0.22)], [X(0.3), y(0.34 * sy)]], 5, r * 0.95, 3, { id: 300, off: 0.5, pose: 'cover' }); // prettier-ignore
  }
  for (const k of /** @type {('npasog' | 'marine' | 'swat')[]} */ (['npasog', 'marine', 'swat'])) {
    const D = HJ_TEAM[k];
    if ((k === 'npasog' && !H.saidN) || (k === 'marine' && !H.saidM)) continue;
    // 路線以下機那一側為 +y；霹靂小組從另一側繞過機頭，不擋到接駁巴士
    const pts = D.path.map(([x, y]) => [x, y * s0 * (Math.abs(y) >= 0.2 ? sy : 1)]),
      vy = Y(D.veh[1] * s0 * sy),
      vs = L / 44, // 客機約 44 公尺
      [vl, vw] = k === 'swat' ? [5.5, 2.05] : k === 'npasog' ? [6.4, 2.4] : [4.9, 2.2];
    g.save();
    g.translate(X(D.veh[0]), vy);
    g.rotate(rot);
    tacRtfCar(g, k, vl * vs, vw * vs, 0, 0, k === 'npasog' ? 3 : k === 'marine' ? 5 : 7, T, undefined, 1);
    g.restore();
    // 排成一列前進：攻堅的前半段走到艙門，後半段進客艙；投降時只有維安特勤隊上機
    const gap = (r * 2.5) / L,
      len = hjLen(pts),
      goes = k !== 'marine' || !H.give,
      u = talk ? 0 : raid ? Math.min(1, H.t / (HJ_T.raid * 0.85)) : goes ? 1 : 0,
      lead = (D.n - 1) * gap + (len - (D.n - 1) * gap) * u;
    let lx = 0,
      ly = 0,
      ty = 1e9;
    for (let i = 0; i < D.n; i++) {
      const p = hjAlong(pts, lead - i * gap),
        still = u === 0 || u === 1,
        // 集結時蹲在車旁，輪流往外看
        a = p[2] + rot + (still ? (i % 2 ? 0.5 : -0.4) : 0),
        px = X(p[0]),
        py = Y(p[1]);
      lx += px / D.n;
      ly = i ? Math.max(ly, py) : py;
      ty = Math.min(ty, py);
      g.save();
      g.translate(px, py);
      g.rotate(a);
      tacRtfOfficer(g, k, r, {
        id: 900 + D.n * 31 + i + (k === 'marine' ? 50 : 0),
        pk: tacPolKd(i),
        step: still ? 0 : Math.sin(T * 9 + i * 1.9),
        kneel: u === 0 ? 1 : 0,
        gun: k === 'swat' && i === 0 ? 'shield' : 'rifle',
        light: raid && u > 0.5 && k !== 'swat',
        lead: i === 0,
        cbrn: false,
      });
      g.restore();
    }
    // 集合時名牌放在車的反方向，才不會蓋到車
    hjTag(g, lx, u === 0 && vy > ly ? ty - r * 1.9 - 12 : ly + r * 1.9, D.nm, D.col);
  }
  if (raid) {
    // 攻堅中段：兩個艙門先後閃光
    for (const [i, x] of AIR_DOOR.entries()) {
      const t = H.t - HJ_T.raid * (0.42 + i * 0.05);
      if (t < 0 || t > 1.1) continue;
      const f = 1 - t / 1.1;
      g.fillStyle = 'rgba(255,255,240,' + (f * 0.85).toFixed(2) + ')';
      g.beginPath();
      g.arc(X(x * 0.8), A.y, L * (0.02 + 0.05 * (1 - f)), 0, TAU);
      g.fill();
    }
  }
  if (H.ph === HJ_PH.safe && H.et >= 0) {
    // 機尾的可疑背包與防爆人員
    const bx = X(-0.44),
      by = A.y;
    g.fillStyle = '#3b2f24';
    scRR(g, bx - r * 0.5, by - r * 0.4, r, r * 0.8, r * 0.25);
    g.fill();
    g.strokeStyle = 'rgba(250,204,21,.9)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(bx, by, r * 1.9, 0, TAU);
    g.stroke();
    g.save();
    g.translate(X(-0.39), by);
    g.rotate(rot + Math.PI);
    tacRtfOfficer(g, 'npasog', r, { id: 977, kneel: 1, hands: 1, step: 0 });
    g.restore();
    hjTag(g, bx, by + r * 2.3, '防爆小組', '#fde68a');
  }
  g.restore();
}
/** 隊名小標籤 @param {CanvasRenderingContext2D} g @param {number} x @param {number} y 上緣 @param {string} s @param {string} col */
function hjTag(g, x, y, s, col) {
  g.font = '700 9px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  const w = g.measureText(s).width + 10;
  g.fillStyle = 'rgba(15,23,42,.85)';
  scRR(g, x - w / 2, y, w, 12, 6);
  g.fill();
  g.fillStyle = col;
  g.fillText(s, x, y + 1.5);
}
