// 焦炭、煙燻、騎樓、開口位置、地板花紋與水線路徑
'use strict';

// 漸進焦炭與煙燻／濕痕繪製（第一層：地面焦黑斑紋、炭化裂紋與灰燼；射水積水見 tac-draw-water-loss.js）
function tacCharFloor(g, r, n, x, seed) {
  const ch = x.char || 0,
    st = x.soot || 0;
  if (ch < 0.04 && st < 0.12) return;
  let sd = seed * 6151 + 19381;
  const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
  const [rx, ry, rw, rh] = r,
    u = Math.min(rw, rh);
  g.save();
  g.beginPath();
  g.rect(rx, ry, rw, rh);
  g.clip();
  // 煙燻暗化（包含未起火但受濃煙長期灌入的空間）
  if (st >= 0.12) {
    g.fillStyle = 'rgba(14,13,12,' + Math.min(0.52, st * 0.48).toFixed(3) + ')';
    g.fillRect(rx, ry, rw, rh);
    // 牆緣煙燻陰影框
    g.strokeStyle = 'rgba(8,8,8,' + Math.min(0.65, st * 0.6).toFixed(3) + ')';
    g.lineWidth = Math.max(4, u * 0.14);
    g.strokeRect(rx, ry, rw, rh);
  }
  // 焦炭灼燒暈染與焦黑炭塊斑紋
  if (ch >= 0.08) {
    const cx = rx + rw * (0.3 + rnd() * 0.4),
      cy = ry + rh * (0.3 + rnd() * 0.4),
      rad = Math.max(rw, rh) * (0.32 + ch * 0.68);
    const gr = g.createRadialGradient(cx, cy, rad * 0.08, cx, cy, rad);
    gr.addColorStop(0, 'rgba(10,8,7,' + Math.min(0.92, 0.35 + ch * 0.6).toFixed(3) + ')');
    gr.addColorStop(0.55, 'rgba(24,18,14,' + Math.min(0.78, 0.22 + ch * 0.55).toFixed(3) + ')');
    gr.addColorStop(1, 'rgba(32,24,18,0)');
    g.fillStyle = gr;
    g.fillRect(rx, ry, rw, rh);
    // 不規則焦黑炭塊（多層疊加）
    const np = Math.min(10, 2 + Math.floor(ch * 9));
    for (let i = 0; i < np; i++) {
      const px = rx + rw * (0.12 + 0.76 * rnd()),
        py = ry + rh * (0.12 + 0.76 * rnd()),
        a = u * (0.08 + ch * 0.16 * (0.5 + rnd()));
      g.fillStyle = 'rgba(12,10,9,' + (0.22 + ch * 0.45).toFixed(3) + ')';
      g.beginPath();
      g.ellipse(px, py, a, a * (0.55 + rnd() * 0.5), rnd() * 3, 0, TAU);
      g.fill();
    }
  }
  // 鱷魚皮炭化裂紋（char >= 0.42）
  if (ch >= 0.42) {
    const nc = Math.min(16, 4 + Math.floor((ch - 0.35) * 18));
    g.lineWidth = 1;
    for (let i = 0; i < nc; i++) {
      const x0 = rx + rw * (0.08 + 0.84 * rnd()),
        y0 = ry + rh * (0.08 + 0.84 * rnd()),
        ln = u * (0.09 + 0.14 * rnd()),
        ang = rnd() * TAU;
      const x1 = x0 + Math.cos(ang) * ln,
        y1 = y0 + Math.sin(ang) * ln,
        xm = (x0 + x1) / 2 + (rnd() - 0.5) * 4,
        ym = (y0 + y1) / 2 + (rnd() - 0.5) * 4;
      g.strokeStyle = 'rgba(5,4,4,' + (0.45 + ch * 0.4).toFixed(2) + ')';
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(xm, ym);
      g.lineTo(x1, y1);
      g.stroke();
      g.strokeStyle = 'rgba(128,120,110,' + ((ch - 0.38) * 0.26).toFixed(2) + ')';
      g.beginPath();
      g.moveTo(x0 + 0.8, y0 + 0.8);
      g.lineTo(xm + 0.8, ym + 0.8);
      g.stroke();
    }
  }
  // 灰白灰燼飄屑（char >= 0.62）
  if (ch >= 0.62) {
    const na = Math.min(22, 6 + Math.floor((ch - 0.55) * 30));
    for (let i = 0; i < na; i++) {
      const ax = rx + rw * (0.08 + 0.84 * rnd()),
        ay = ry + rh * (0.08 + 0.84 * rnd());
      g.fillStyle =
        i % 3
          ? 'rgba(155,150,142,' + ((ch - 0.55) * 0.38).toFixed(2) + ')'
          : 'rgba(92,86,78,' + ((ch - 0.55) * 0.34).toFixed(2) + ')';
      g.fillRect(ax, ay, 1.5 + rnd() * 2.5, 1.2 + rnd() * 2);
    }
  }
  g.restore();
}
// 門窗煙燻羽狀暈染（Soot Plumes）：從高焦炭房間的門洞與破窗向外噴吐的扇形煙燻
function tacSootPlumes(g, G, B, vf) {
  if (B.out || vf >= B.F) return;
  const L = B.L,
    t = G.t;
  g.save();
  // 室內門洞煙燻：往相鄰走廊或房間地面扇形滲出
  for (const a of L.N) {
    const xa = tacCel(B, vf, a.c),
      sc = Math.max(xa.char || 0, xa.bd ? xa.soot * 0.75 : 0);
    if (sc < 0.3) continue;
    for (const bc of tacNb(B, vf, a.c)) {
      const xb = tacCel(B, vf, bc);
      if ((xb.char || 0) >= sc - 0.1) continue;
      if (tacShut(B, vf, a.c, bc)) continue;
      const [mx, my] = tacDoorMid(G, a.c, bc),
        cb = G.ctr(bc),
        dx = cb[0] - mx,
        dy = cb[1] - my,
        dl = Math.hypot(dx, dy) || 1,
        ux = dx / dl,
        uy = dy / dl;
      const rad = t * (0.22 + sc * 0.22),
        gr = g.createRadialGradient(mx, my, 2, mx + ux * rad * 0.45, my + uy * rad * 0.45, rad);
      gr.addColorStop(0, 'rgba(10,10,10,' + Math.min(0.62, sc * 0.58).toFixed(3) + ')');
      gr.addColorStop(0.6, 'rgba(18,17,16,' + Math.min(0.32, sc * 0.3).toFixed(3) + ')');
      gr.addColorStop(1, 'rgba(18,17,16,0)');
      const rb = G.r(bc);
      g.save();
      g.beginPath();
      g.rect(rb[0], rb[1], rb[2], rb[3]);
      g.clip();
      g.fillStyle = gr;
      g.beginPath();
      g.arc(mx + ux * rad * 0.3, my + uy * rad * 0.3, rad, 0, TAU);
      g.fill();
      g.restore();
    }
  }
  // 外牆破窗煙燻：窗戶外緣的深灰黑噴煙痕跡
  if (vf >= B.bf)
    for (const n of L.N) {
      if (!n.wins) continue;
      const x = tacCel(B, vf, n.c),
        sc = Math.max(x.char || 0, x.bd ? x.soot * 0.8 : 0);
      if (!x.v || sc < 0.25) continue;
      for (const w of n.wins) {
        const p = tacWinPt(G, n.c, w),
          dv = TAC_SDV[w],
          rad = t * (0.18 + sc * 0.2);
        const gr = g.createRadialGradient(p[0], p[1], 2, p[0] + dv[0] * rad * 0.55, p[1] + dv[1] * rad * 0.55, rad);
        gr.addColorStop(0, 'rgba(10,10,10,' + Math.min(0.65, sc * 0.6).toFixed(3) + ')');
        gr.addColorStop(0.55, 'rgba(22,20,19,' + Math.min(0.35, sc * 0.32).toFixed(3) + ')');
        gr.addColorStop(1, 'rgba(22,20,19,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(p[0] + dv[0] * rad * 0.45, p[1] + dv[1] * rad * 0.45, rad, 0, TAU);
        g.fill();
      }
    }
  g.restore();
}
// 1F 騎樓（Arcade）立面與柱列繪製
function tacArcadeDraw(g, G, B, vf) {
  if (B.out || vf !== B.bf || !B.L.arcade) return;
  const s = B.L.arcade,
    aw = Math.max(10, Math.min(18, G.t * 0.2));
  const rc =
    s === 'n'
      ? [G.bx, G.by - aw - 3, G.bw, aw]
      : s === 's'
        ? [G.bx, G.by + G.bh + 3, G.bw, aw]
        : s === 'w'
          ? [G.bx - aw - 3, G.by, aw, G.bh]
          : [G.bx + G.bw + 3, G.by, aw, G.bh];
  g.save();
  g.fillStyle = 'rgba(115,108,96,.36)';
  g.fillRect(rc[0], rc[1], rc[2], rc[3]);
  g.strokeStyle = 'rgba(195,188,172,.55)';
  g.lineWidth = 1.5;
  g.strokeRect(rc[0], rc[1], rc[2], rc[3]);
  // 騎樓柱列
  const hz = s === 'n' || s === 's',
    len = hz ? rc[2] : rc[3],
    nc = Math.max(3, Math.round(len / (G.t * 0.85)) + 1);
  g.fillStyle = '#bdb6a8';
  for (let i = 0; i < nc; i++) {
    const u = nc === 1 ? 0.5 : i / (nc - 1);
    const px = hz ? rc[0] + u * (rc[2] - 6) : s === 'w' ? rc[0] : rc[0] + rc[2] - 6;
    const py = hz ? (s === 'n' ? rc[1] : rc[1] + rc[3] - 6) : rc[1] + u * (rc[3] - 6);
    g.fillRect(px, py, 6, 6);
  }
  g.fillStyle = 'rgba(236,234,227,.68)';
  g.font = '600 9px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (hz) g.fillText('1F 騎樓', rc[0] + rc[2] / 2, rc[1] + rc[3] / 2);
  else {
    g.translate(rc[0] + rc[2] / 2, rc[1] + rc[3] / 2);
    g.rotate(-Math.PI / 2);
    g.fillText('1F 騎樓', 0, 0);
  }
  g.restore();
}
// 窗戶在某側的外牆位置
function tacWinPt(G, c, s) {
  const r = G.r(c);
  return s === 'n'
    ? [r[0] + r[2] / 2, r[1]]
    : s === 's'
      ? [r[0] + r[2] / 2, r[1] + r[3]]
      : s === 'e'
        ? [r[0] + r[2], r[1] + r[3] / 2]
        : [r[0], r[1] + r[3] / 2];
}
function tacSqPos(B, G, q, i) {
  const vf = TAC.vf;
  /** side：把小組當成站在這一側來算 */
  const at = (f, c, side = q.side) => {
    if (f < 0) {
      if (q.ty === 'ladder') return null;
      // 停車整裝：在自己車側的器材箱前
      if (tacGearing(B, q)) {
        const gp = tacGearCtr(q, tacPR(G.t));
        if (gp) return gp;
      }
      if (q.ty === 'boat' && tacSea(B)) return tacRibAt(G, B); // 已經下水
      if (B.st.decon && q.task === 'decon') {
        const dg = tacDeconGeom(G, B);
        const actIds = tacDeconAct(B);
        const ai = actIds.indexOf(q.u);
        if (ai >= 0 || (!actIds.length && !q.dqw)) {
          const cnt = Math.max(1, actIds.length);
          const off = cnt > 1 ? ((ai >= 0 ? ai : 0) - (cnt - 1) / 2) * (dg.hz ? dg.w * 0.28 : dg.h * 0.28) : 0;
          return dg.hz ? [dg.inX + off, dg.inY] : [dg.inX, dg.inY + off];
        }
        const ws = B.sq.filter((y) => y.task === 'decon' && !actIds.includes(y.u));
        const qi = Math.max(0, ws.indexOf(q));
        return [dg.entX + dg.qDirX * (12 + qi * 18), dg.entY + dg.qDirY * (12 + qi * 18)];
      }
      if (B.st.decon && q.task === 'station' && q.stn === 'decon') {
        const dg = tacDeconGeom(G, B);
        return [dg.opX, dg.opY];
      }
      // 道路現場：站在自己車停的位置旁邊
      if (G.rs && q.task !== 'ask') return tacRsOut(G, B, q, i, side);
      if (
        (q.task === 'trans' || q.task === 'pitchlad') &&
        side === q.ws &&
        (q.lf === vf || vf === B.bf) &&
        q.lc !== undefined
      ) {
        const w = tacWinPt(G, q.lc, q.ws),
          dv = TAC_SDV[q.ws],
          dist = q.task === 'trans' ? 26 : 18;
        return [w[0] + dv[0] * dist + (dv[1] ? (i - 1) * 14 : 0), w[1] + dv[1] * dist + (dv[0] ? (i - 1) * 14 : 0)];
      }
      // 周界防護：靠鄰棟那一頭的屋角外
      const cv = tacCoverOn(B, q) && (!q.vol || side === q.ws) ? tacCoverAt(B, G, q) : null;
      if (cv) return cv;
      // 經由固定雙節梯／雲梯出入口登梯入室：站位於該梯窗口外側
      if (q.tf >= 0 && q.ent && q.ent.isLad && side === q.ent.side) {
        const w = tacWinPt(G, q.ent.c, q.ent.side),
          dv = TAC_SDV[q.ent.side];
        return [w[0] + dv[0] * 22 + (dv[1] ? (i - 1) * 10 : 0), w[1] + dv[1] * 22 + (dv[0] ? (i - 1) * 10 : 0)];
      }
      // 開放式露天場區：沿馬路直接步入最近邊界格，站位對齊該邊界外側
      if (q.tf >= 0 && q.ent && q.ent.free && side === q.ent.side) {
        const ed = tacEDoor(G, q.ent),
          dv = TAC_SDV[q.ent.side];
        return [ed[0] + dv[0] * 18 + (dv[1] ? (i - 1) * 8 : 0), ed[1] + dv[1] * 18 + (dv[0] ? (i - 1) * 8 : 0)];
      }
      // 詢問民眾：站在對方面前
      if (q.task === 'ask' && q.tf < 0 && side === q.ws) {
        const ap = tacAskStand(G, B, q);
        if (ap) return ap;
      }
      if (q.task === 'emsby' && side === q.ws) return tacEmsReadyAt(G, B, q);
      // 屋外待命：站在自己的車旁（面向建物）；車在畫面外就站在該側道路末端
      const tp = TAC.tp && TAC.tp[q.u];
      if (
        tp &&
        side === (q.tside || side) &&
        (q.task === 'idle' || q.task === 'hold' || q.task === 'sky') &&
        !q.prev &&
        !q.refill
      ) {
        const s = q.tside || side,
          hz = s === 'n' || s === 's';
        const Q = tacQuayG(G),
          bk = B.ship && B.ship.back && !B.ship.cut ? 40 : 22, // 碼頭淨空：離纜繩遠一點
          lane = s === 'n' ? Q.by - bk : s === 's' ? Q.by + G.bh + bk : s === 'w' ? Q.bx - bk : Q.bx + G.bw + bk,
          o = ((i % 3) - 1) * 12;
        return hz ? [tp[0] + o, lane] : [lane, tp[1] + o];
      }
      return tacStage(G, side, i, B);
    }
    if (f !== vf) return null;
    const p = G.ctr(c),
      n = B.L.N[c],
      o = G.t * 0.2;
    return [
      p[0] + ((i % 3) - 1) * o,
      p[1] + (Math.floor(i / 3) % 2 ? o : -o * 0.3) + (n.ty === 'stair' ? -G.t * 0.2 : 0),
    ];
  };
  // 正在走去另一側：沿著現場外圍走，走到哪裡跟模擬的進度一致
  const want = q.wkS > 0 ? tacOutWant(B, q) : '';
  if (want) {
    const a = at(-1, 0),
      b = at(-1, 0, want);
    if (a && b) return tacPolyAt(tacPerim(G, a, b), q.wkS / tacWalk(q.side, want));
  }
  const p = at(q.f, q.c);
  if (!q.mt || (q.nf === q.f && q.nc === q.c)) return p;
  if (tacLiftHop(B, q, [q.nf, q.nc]))
    return tacLiftPos(B, G, q, q.mt / tacStepTime(B, q, [q.nf, q.nc]), p || at(q.nf, q.nc) || [0, 0]);
  let n = at(q.nf, q.nc);
  // 經由固定梯窗口撤出時，終點對齊該窗口外側梯端
  if (q.f >= 0 && q.nf < 0 && q.f === vf && !(q.f <= B.bf && B.ents.some((e) => e.c === q.c && tacEF(B, e) === q.f))) {
    const ls = tacLadderOpenAt(B, q.f, q.c);
    if (ls.length) {
      const w = tacWinPt(G, q.c, ls[0].side),
        dv = TAC_SDV[ls[0].side];
      n = [w[0] + dv[0] * 24, w[1] + dv[1] * 24];
    }
  }
  const k0 = Math.min(1, q.mt / tacStepTime(B, q, [q.nf, q.nc])),
    k = k0 * k0 * (3 - 2 * k0); // 緩起緩停
  if (p && n && q.f < 0 !== q.nf < 0) {
    const d = tacDoorVia(B, G, q);
    if (d) return tacPolyAt([p, d, n], k);
  }
  // 室內換到隔壁：從門口走過去，不直接穿牆
  const dr = p && n && q.f >= 0 && q.f === q.nf ? tacDoorway(B, G, q.f, q.c, q.nc) : null;
  if (p && n && dr) return tacPolyAt([p, dr, n], k);
  if (p && n) return [p[0] + (n[0] - p[0]) * k, p[1] + (n[1] - p[1]) * k];
  return p || n;
}
// 地板材質：木地板（臥室、客廳、辦公、病房）、磁磚（廚房、浴室）、水泥（倉庫、廠區、走廊、賣場）
function tacFloorPat(g, r, n, kd) {
  const k = n.ty === 'hall' ? 'hall' : n.ty === 'stair' ? '' : kd || n.kind;
  if (!k) return;
  g.save();
  g.beginPath();
  g.rect(r[0], r[1], r[2], r[3]);
  g.clip();
  g.lineWidth = 1;
  if (
    k === 'bed' ||
    k === 'guestrm' ||
    k === 'living' ||
    k === 'office' ||
    k === 'ward' ||
    k === 'shop' ||
    k === 'care' ||
    k === 'bunk' ||
    /^(shrine|mainhall|sidehall)$/.test(k) ||
    k === 'clinic' ||
    k === 'act'
  ) {
    g.strokeStyle = 'rgba(120,90,60,.22)';
    const hz = r[2] >= r[3];
    for (let a = 7; a < (hz ? r[3] : r[2]); a += 7) {
      g.beginPath();
      if (hz) {
        g.moveTo(r[0], r[1] + a);
        g.lineTo(r[0] + r[2], r[1] + a);
      } else {
        g.moveTo(r[0] + a, r[1]);
        g.lineTo(r[0] + a, r[1] + r[3]);
      }
      g.stroke();
    }
  } else if (k === 'kitchen' || k === 'bath' || k === 'wc' || k === 'pantry' || k === 'lobby' || k === 'nurse') {
    g.strokeStyle = 'rgba(200,210,220,.12)';
    for (let a = 10; a < r[2]; a += 10) {
      g.beginPath();
      g.moveTo(r[0] + a, r[1]);
      g.lineTo(r[0] + a, r[1] + r[3]);
      g.stroke();
    }
    for (let a = 10; a < r[3]; a += 10) {
      g.beginPath();
      g.moveTo(r[0], r[1] + a);
      g.lineTo(r[0] + r[2], r[1] + a);
      g.stroke();
    }
  } else {
    g.fillStyle = 'rgba(255,255,255,.04)';
    for (let k2 = 0; k2 < 18; k2++) {
      const a = ((n.c * 31 + k2 * 17) % 97) / 97,
        b = ((n.c * 13 + k2 * 29) % 89) / 89;
      g.fillRect(r[0] + a * r[2], r[1] + b * r[3], 2, 2);
    }
  }
  g.restore();
}

function tacDoorMid(G, a, b) {
  const ra = G.r(a),
    rb = G.r(b);
  return [
    (Math.max(ra[0], rb[0]) + Math.min(ra[0] + ra[2], rb[0] + rb[2])) / 2,
    (Math.max(ra[1], rb[1]) + Math.min(ra[1] + ra[3], rb[1] + rb[3])) / 2,
  ];
}
/** 兩個相鄰空間之間的門口；露天場區或平面上沒有靠在一起的（跨棟、跨層）回傳 null @param {any} B @param {any} G @param {number} f @param {number} a @param {number} b @returns {number[] | null} */
function tacDoorway(B, G, f, a, b) {
  if (a === b || B.out || f >= B.F) return null;
  const ra = G.r(a),
    rb = G.r(b),
    ox = Math.min(ra[0] + ra[2], rb[0] + rb[2]) - Math.max(ra[0], rb[0]),
    oy = Math.min(ra[1] + ra[3], rb[1] + rb[3]) - Math.max(ra[1], rb[1]),
    e = G.t * 0.12;
  return Math.min(ox, oy) > -e && Math.max(ox, oy) > e ? tacDoorMid(G, a, b) : null;
}
/**
 * 同一層經過好幾個空間的折線：頭尾在空間中央，中間只經過門口（矩形空間裡兩個門口的連線不會穿牆）
 * @param {any} B @param {any} G @param {number[][]} cells 依序經過的 [樓層, 空間] @returns {number[][]}
 */
function tacDoorLine(B, G, cells) {
  /** @type {number[][]} */
  const out = [];
  let ctr = true; // 這個空間的中央要不要畫：頭尾，以及跟前後不相鄰的
  cells.forEach((p, i) => {
    const nx = cells[i + 1],
      d = nx ? tacDoorway(B, G, p[0], p[1], nx[1]) : null;
    if (ctr || !d) out.push(G.ctr(p[1]));
    if (d) out.push(d);
    ctr = !d;
  });
  return out;
}
// 屋外水帶：車 → 垂直拉到牆外通道 → 沿通道（轉角處轉彎）→ 入口門外 → 門口；o 為並排錯開量
function tacHoseOut(B, G, ts, tp, es, d, o, lead) {
  const lane = (s) =>
    s === 'n' ? G.by - 16 - o : s === 's' ? G.by + G.bh + 16 + o : s === 'w' ? G.bx - 16 - o : G.bx + G.bw + 16 + o;
  const hz = (s) => s === 'n' || s === 's',
    pts = [[tp[0], tp[1]]];
  const anchor = lead && (lead[0] !== tp[0] || lead[1] !== tp[1]) ? lead : tp;
  if (anchor !== tp) pts.push([anchor[0], anchor[1]]);
  const onLane = (s, p) => (hz(s) ? [p[0], lane(s)] : [lane(s), p[1]]);
  pts.push(onLane(ts, anchor));
  let cur = ts;
  const turn = (to) => {
    const c = hz(cur) ? [lane(to), lane(cur)] : [lane(cur), lane(to)];
    pts.push(c);
    cur = to;
  };
  if (ts !== es) {
    if (tacOpp(ts, es)) {
      const [p, r] = hz(ts) ? ['e', 'w'] : ['s', 'n'],
        via = B.sd[p].road ? p : B.sd[r].road ? r : tacAlley(B, r) ? r : p;
      turn(via);
    }
    turn(es);
  }
  const dd = hz(es) ? [d[0] + o * 0.6, d[1]] : [d[0], d[1] + o * 0.6];
  pts.push(onLane(es, dd));
  pts.push(dd);
  return pts;
}
const tacPfCol = (pf, a) =>
  (pf >= 0.7 ? 'rgba(125,179,232,' : pf >= 0.4 ? 'rgba(233,161,59,' : 'rgba(226,86,79,') + a + ')';
