// 道路本身就是現場的案件（國道、山區、市區車禍與國道火燒車）：救援與交通畫在同一張畫布上
// 這裡把邏輯格（B.L.N）換算到道路畫布的座標，做出和 tacGeo 相同形狀的版面物件，現場的人員、水帶、標示都沿用原本的畫法。
// 沿路 1 格＝TAC_RD_M 公尺，和道路模型 rd.pos 同一把尺；車道列照 tacRoadGeo 的車道位置擺。
// 街道類案件（rd.st 1～3）換算在 tac-road-street.js，以人為中心的（rd.ps）另見 tac-road-people.js；
// 邊坡崩塌與路面坍陷（4、5）在 tac-road-slide.js；路中人孔、吊臂倒向道路、隧道（6～8）在 tac-road-yard.js。
// 接續檔：tac-road-scene-draw.js（各圖層）、tac-road-spots.js（集結處與站點的位置）
'use strict';

/** 每公尺幾像素以上才畫得下人員與救援細節；以下只畫編號牌 */
const TAC_RS_NEAR = 8;
/** 一條車道相當於幾公尺寬：格子的車道列是 0.8 格，人員與車輛才有一樣的比例 */
const TAC_RS_LANE = 0.8 * TAC_RD_M;

/** 這條路是不是單一畫布（街道類的道路模型有「路邊停車格」，有 rd.st 的才合併） @param {TacRoad | null | undefined} rd */
const tacRsRd = (rd) => !!rd && (rd.shdN !== '路邊停車格' || !!rd.st);
/** @param {any} B */
const tacRsOn = (B) => !!(B && B.traf && tacRsRd(B.traf.rd));
/** 下游那一頭 @param {any} B */
const tacRsDn = (B) => (B.traf.up === 'w' ? 'e' : 'w');
/** @param {any} inc */
const tacRsInc = (inc) => !!inc && tacRsOn(inc.tac);

/** 版面最下面那一排的高度（相對車道寬）：高架是內側路肩，其餘是邊坡、溪谷或對向的店面 */
const TAC_RS_EDGE = { city: 0.875, mtn: 0.875, fwy: 0.625, viaduct: 0.625 };

/** 第一條車道的上緣（版面會隨機上下鏡射，邊坡或溪谷在上面時比較寬） @param {any} L */
const tacRsY1 = (L) => Math.min(...L.N.map((/** @type {any} */ n) => (n.gy > 0.01 ? n.gy : 9)));
/**
 * 邏輯格的 y → 螢幕 y：路肩、各車道、上下路外各自對齊道路畫布
 * @param {any} R tacRoadGeo @param {TacRoad} rd @param {number} y1 第一條車道的上緣 @param {number} GH @param {number} gy
 */
function tacRsY(R, rd, y1, GH, gy) {
  const yE = y1 + rd.ln * 0.8,
    lane0 = R.ly(0) - R.lw / 2;
  if (gy < y1) return rd.shd ? R.top + (gy / y1) * R.lw : lane0 - (1 - gy / y1) * R.lw * TAC_RS_EDGE[rd.k];
  if (gy <= yE) return lane0 + ((gy - y1) / 0.8) * R.lw;
  return R.bot - (R.ih || 0) + ((gy - yE) / (GH - yE)) * R.lw * TAC_RS_EDGE[rd.k];
}

/** 同 tacGeo 的版面物件；不是單一畫布的案件回傳 null @param {any} B */
function tacRsGeo(B) {
  if (!tacRsOn(B)) return null;
  const rd = B.traf.rd,
    R = tacRoadGeo(rd, B.traf.up, tW, tH),
    L = B.L,
    s = R.v.s,
    t = s * TAC_RD_M,
    mob = tW <= 680,
    bx = tW / 2 + ((-L.GW / 2) * TAC_RD_M - R.sg * R.v.c) * s,
    y1 = tacRsY1(L),
    sy = rd.st ? tacRsStY(B, R) : null,
    // d：從哪一側看這條界線（街道版面中間隔著對向車道）；0 取中間
    fy = (/** @type {number} */ y, d = 0) =>
      !sy ? tacRsY(R, rd, y1, L.GH, y) : d ? sy(y, d) : (sy(y, -1) + sy(y, 1)) / 2,
    by = Math.min(fy(0), fy(L.GH)),
    bw = L.GW * t,
    bh = Math.abs(fy(L.GH) - fy(0)),
    // 以人為中心的案件：店面、民宅裡的人畫在門口的騎樓，不站在屋頂上
    wk = rd.st === 3 ? 0 : (0.3 * R.lw) / 0.8,
    fp = (/** @type {number} */ gy) => (rd.ps ? Math.max(R.top - wk - 7, Math.min(R.bot + wk + 7, fy(gy))) : fy(gy)),
    xy = (/** @type {number} */ gx, /** @type {number} */ gy) => [bx + gx * t, fp(gy)],
    side = { gap: 6, off: 0, alley: false, wall: false },
    far = Math.max(tW, 200);
  TAC.vs = Math.max(4, Math.min(16, s));
  /** @type {any} */
  const band = {
    n: [bx - far, by - 60, bw + far * 2, 60],
    s: [bx - far, by + bh, bw + far * 2, 60],
    w: [bx - far, R.top, far, R.bot - R.top],
    e: [bx + bw, R.top, far, R.bot - R.top],
  };
  return {
    rs: R,
    rd,
    xy,
    t,
    bx,
    by,
    bw,
    bh,
    band,
    far: band,
    sx: 0,
    sw: 0,
    sh: 20,
    mob,
    L,
    vs: TAC.vs,
    nb: { n: side, e: side, s: side, w: side },
    r: (/** @type {number} */ c) => {
      const n = L.N[c],
        x = bx + n.gx * t,
        ya = fy(n.gy, 1),
        yb = fy(n.gy + n.gh, -1);
      return [x, Math.min(ya, yb), n.gw * t, Math.abs(yb - ya)];
    },
    ctr: (/** @type {number} */ c) => {
      const n = L.N[c];
      if (sy) return [bx + (n.gx + n.gw / 2) * t, fp(n.gy + n.gh / 2)];
      return xy(n.gx + n.gw / 2, n.cy !== undefined ? n.cy : n.gy + n.gh / 2);
    },
    fy: () => 20,
    quay: null,
  };
}

/** 道路現場的空車道叫什麼：內側、外側或路肩；國道的路外（邊坡）畫成路肩 @param {any} B @param {any} n */
function tacRsLaneN(B, n) {
  const rd = B.traf.rd;
  if (rd.st) return tacRsStLaneN(B, n);
  if (n.shd || n.kind === 'verge') return n.gy > 1 ? '內側路肩' : '路肩';
  return tacRdLaneN(rd, Math.max(0, Math.min(rd.ln - 1, Math.floor((n.gy - tacRsY1(B.L)) / 0.8 + 0.01))));
}

// ===== 鏡頭 =====
/** 看得清楚人員的倍率：整個作業區放進畫面，手機放不下時以作業區中央為準 @param {TacRoad} rd @param {number} W */
const tacRsNearS = (rd, W) => Math.max(TAC_RS_NEAR + 1, Math.min(18, (W * 0.96) / (2 * rd.Z + 38)));
/** 現在是不是拉遠看整段路 */
const tacRsFar = () => !!TAC.rv && TAC.rv.s < TAC_RS_NEAR;

/** 切換遠近：現場（作業區）或整段路（看得到上游預警與回堵） @param {any} inc @param {boolean} far */
function tacRsLook(inc, far) {
  const rd = inc.tac.traf.rd,
    v = tacRoadView(rd, tW);
  if (far) {
    const lo = -rd.Z - 130, // 左邊留給車道狀態的字
      hi = Math.min(650, Math.max(tacRdNeed(rd) * 1.15, rd.Z + 160));
    v.s = Math.min(TAC_RS_NEAR - 1, (tW * 0.92) / (hi - lo));
    v.c = (hi + lo) / 2;
  } else {
    v.s = tacRsNearS(rd, tW);
    v.c = 0;
  }
  v.oy = 0;
  v.drag = null;
}
/** 鏡頭移到某一格，拉遠時順便拉近 @param {any} inc @param {number} c */
function tacRsSee(inc, c) {
  const B = inc.tac,
    n = B.L.N[c],
    v = tacRoadView(B.traf.rd, tW);
  if (!n) return;
  v.s = Math.max(v.s, tacRsNearS(B.traf.rd, tW));
  v.c = (n.gx + n.gw / 2 - B.L.GW / 2) * TAC_RD_M * (B.traf.up === 'w' ? -1 : 1);
}

/** 上一幀的鏡頭：人員的顯示位置以螢幕像素記錄，鏡頭動了要跟著換算，不然會看到人在地上滑 @type {any} */
let tacRsCam = null;
/** @param {any} inc @param {any} R */
function tacRsFollow(inc, R) {
  const now = { id: inc.id, W: tW, s: R.v.s, c: R.v.c, sg: R.sg, top: R.top, lw: R.lw },
    o = tacRsCam;
  tacRsCam = now;
  if (!o || o.id !== now.id || o.sg !== now.sg) {
    TAC.vis = {};
    return;
  }
  if (o.s === now.s && o.c === now.c && o.top === now.top && o.lw === now.lw && o.W === now.W) return;
  const mv = (/** @type {any} */ p) => {
    p.x = R.sx(o.c + (p.x - o.W / 2) / (o.sg * o.s));
    p.y = now.top + ((p.y - o.top) * now.lw) / o.lw;
  };
  for (const k in TAC.vis || {}) mv(TAC.vis[k]);
  if (TAC.pin) {
    mv(TAC.pin);
    if (TAC.hov && TAC.hov.pin) Object.assign(TAC.hov, { x: TAC.pin.x, y: TAC.pin.y });
  }
}

// ===== 車輛 =====
/**
 * 國道火燒車的受阻車輛：不是事故車、不必拖吊，停在車道裡等火場降溫；往車道的一邊靠，民車從旁邊繞過
 * @param {any} B @returns {{c: number, x: number, h: number, ln: number}[]}
 */
function tacRsStuck(B) {
  const rd = B.traf.rd;
  if (!B.sc || B.sc.k !== 'truck' || !tacRsRd(rd) || rd.rec) return [];
  const wv = tacRdWv(B),
    y1 = tacRsY1(B.L),
    /** @type {{c: number, x: number, h: number, ln: number}[]} */
    out = [];
  B.L.N.forEach((/** @type {any} */ n, /** @type {number} */ c) => {
    if (n.kind !== 'car' || wv.some((w) => w.c === c)) return;
    out.push({ c, ...tacRdWreckBase(B, { c, l: Math.floor((n.gy - y1) / 0.8 + 0.01) }) });
  });
  return out;
}
/** 受阻車輛俯視圖 @param {CanvasRenderingContext2D} g @param {any} G @param {any} B @param {number} T */
function tacRsStuckDraw(g, G, B, T) {
  for (const o of tacRsStuck(B)) {
    const h = tacRdHash(tacRdLook(B.traf.rd), o.c, 8),
      x = tacCel(B, 0, o.c),
      burn = x.h > 0.05,
      col = x.char > 0.4 ? '#2c2522' : TAC_RD_CIVCOL[Math.floor(h * TAC_RD_CIVCOL.length)];
    g.save();
    g.translate(G.sx(o.x), G.ly(o.ln) + G.lw * 0.22);
    g.rotate((G.sg > 0 ? Math.PI : 0) + (h - 0.5) * 0.12);
    tacRdWreckCar(g, 'car', 4.6 * G.v.s, G.lw * 0.45, col, { cf: 0, cr: 0, roll: false }, burn, T);
    g.restore();
  }
}
/** 車身的長寬（像素）：車長照實際比例、車寬不超過車長的 1/2.3，遠看才分得出車頭方向 @param {any} G tacRoadGeo @param {any} u */
function tacRdVehBox(G, u) {
  const len = Math.max(16, tacVehDim(u.code, G.v.s, 0, u, true)[0]);
  return { len, wid: Math.max(6, Math.min(G.lw * 0.62, len / 2.3)) };
}
/**
 * 人員在車的哪一側作業（車頭座標的 y 符號）：挑封閉車道或路肩那一側，兩側都可以時挑靠路外的
 * @param {TacRoad} rd @param {TacRoadPos} p @param {boolean} flip 車頭在螢幕上朝右
 */
function tacRsGearSide(rd, p, flip) {
  const ok = (/** @type {number} */ l) => (l < 0 ? !rd.shd || !rd.shT : l < rd.ln && tacRdClosed(rd, l)),
    up = p.ln >= 0 && ok(p.ln - 1),
    dn = ok(p.ln + 1);
  // 車頭朝左時，車頭座標的 +y 是螢幕上方
  return (up || !dn ? 1 : -1) * (flip ? -1 : 1);
}
/** 駛入：到場後從車流上游（救護車從下游）開進停車位置；回傳還差幾公尺與進度 @param {any} B @param {any} u @param {number} x */
function tacRsArrive(B, u, x) {
  const o = tacAlightTime(
      u,
      B.sq.find((/** @type {any} */ q) => q.u === u.id),
    ),
    ar = Math.min(1, Math.max(0, (S.t - o.t0) / o.arr));
  return { ar, dx: Math.pow(1 - ar, 3) * (x < -B.traf.rd.Z ? -50 : 70) };
}

/**
 * 小組從自己車子停的那一頭進出：車停在作業區中央以下游就走下游端。
 * 市區要靠幫浦車佔消防栓，那一台留在栓的那一側。
 * @param {any} B
 */
function tacRsSides(B) {
  const rd = B.traf.rd,
    up = B.traf.up,
    dn = tacRsDn(B);
  for (const q of B.sq) {
    const p = rd.pos[q.u];
    if (!p || q.tmv > 0 || Math.abs(p.x) < 3 || (B.hyd && q.ty === 'pump' && !rd.st)) continue;
    const s = p.x > 0 ? up : dn;
    if (q.tside === s || (rd.st && tacRsStKeep(B, q, p, s))) continue;
    // 人還在車旁就跟著車，已經進去的等回來時再走那一頭
    if (q.f < 0 && q.side === q.tside && !(q.wkS > 0) && !(q.mt > 0)) q.side = s;
    q.tside = s;
    if (q.xe) delete q.xe; // 正要出來的改走新的那一頭
  }
}

/** 屋外的小組站在哪裡：自己的車旁；沒有車的站在作業區那一頭 @param {any} G @param {any} B @param {any} q @param {number} i @param {string} side */
function tacRsOut(G, B, q, i, side) {
  const P = tacRsSpots(B);
  if (q.task === 'station' && P[q.stn]) return tacRsPt(G, P[q.stn], 0, 0.9);
  if (q.task === 'emsby') return tacRsPt(G, P.ccp, -0.7 - 0.5 * Math.max(0, B.sq.filter((/** @type {any} */ y) => y.task === 'emsby').indexOf(q)), 0); // prettier-ignore
  if (q.carry) return tacRsPt(G, P.ccp, 0.3, 0);
  const c = tacGearCtr(q, tacPR(G.t));
  if (c) return c;
  const R = G.rs,
    ln = G.rd.wk.length ? G.rd.wk[0] : 0,
    e = side === 'w' ? -1 : 1;
  return [
    (e < 0 ? G.bx : G.bx + G.bw) + e * G.t * (0.5 + 0.35 * (i % 4)),
    R.ly(ln) + ((Math.floor(i / 4) % 3) - 1) * R.lw * 0.3,
  ];
}
