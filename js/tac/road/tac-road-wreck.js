// 道路配置畫面：事故車的姿態、撞擊變形、刹車痕與散落物
'use strict';

/** 事故分布構造名稱（場景生成時寫在 B.L.crash） */
const TAC_CRASH_N = { scatter: '散落多處', chain: '連環追撞', cluster: '多車纏撞', two: '前後兩處（二次事故）' };

/**
 * 事故車姿態：角度、車頭／車尾變形、撞護欄、翻覆、聯結車折疊。只用道路種子雜湊，不抽亂數
 * @param {RoadBoard} B @param {{c:number,l:number}} w @param {Array<{c:number,l:number,x:number,h:number}>} all
 */
function tacRdWreckPose(B, w, all) {
  const rd = B.traf.rd,
    n = B.L.N[w.c],
    cr = B.L.crash || 'scatter',
    h1 = tacRdHash(tacRdLook(rd), w.c, 1),
    h2 = tacRdHash(tacRdLook(rd), w.c, 2),
    h3 = tacRdHash(tacRdLook(rd), w.c, 3),
    me = all.find((o) => o.c === w.c) || { ...w, x: 0, h: 0 },
    // 同一輛聯結車（車頭＋貨櫃）共用基準角度
    key = n.vid !== undefined && n.vid !== 0 ? Math.round(n.vid * 1e6) : w.c,
    hv = tacRdHash(tacRdLook(rd), key, 4),
    p = { a: 0, cf: 0, cr: 0, roll: false, rail: 0, jack: 0 };
  const same = all.filter((o) => o !== me && o.l === w.l && !(n.vid && B.L.N[o.c].vid === n.vid));
  // 前後 2.5 m 內有車：前面有車 → 車頭撞凹，後面有車 → 車尾被撞
  const dn = same.some((o) => o.x < me.x && me.x - me.h - (o.x + o.h) < 2.5),
    up = same.some((o) => o.x > me.x && o.x - o.h - (me.x + me.h) < 2.5);
  if (cr === 'chain' || cr === 'two') {
    p.a = (hv - 0.5) * 0.14;
    p.cf = dn ? 0.55 + 0.35 * h2 : h2 < 0.3 ? 0.3 : 0;
    p.cr = up ? 0.45 + 0.35 * h3 : 0;
  } else if (cr === 'cluster') {
    p.a = (hv - 0.5) * 0.95;
    p.cf = h2 < 0.65 ? 0.45 + 0.5 * h3 : 0.15;
    p.cr = h3 < 0.35 ? 0.4 : 0;
  } else {
    p.a = (hv - 0.5) * 0.5;
    p.cf = 0.4 + 0.5 * h2;
    // 最外側車道（靠路肩或護欄）的車有一半是撞護欄
    const edge = w.l <= 0 || w.l === rd.ln - 1;
    if (edge && h1 < 0.5) {
      p.rail = w.l <= 0 ? -1 : 1;
      p.a = 0.3 * p.rail;
      p.cf = 0.85;
    }
  }
  if (n.kind === 'cab' && (cr === 'cluster' || cr === 'scatter') && h1 < 0.55) p.jack = (h2 < 0.5 ? -1 : 1) * 0.55;
  if (n.kind === 'cargo') p.cf = 0;
  if (n.kind === 'cab') p.cr = 0;
  p.roll = B.cells.some((x) => x && x.c === w.c && x.vhz && x.vhz.roll);
  return p;
}

/**
 * 事故車俯視圖（車頭朝 +x）
 * @param {CanvasRenderingContext2D} g @param {string} kind @param {number} len @param {number} wid
 * @param {string} col @param {{cf:number,cr:number,roll:boolean}} p @param {boolean} burn @param {number} T
 */
function tacRdWreckCar(g, kind, len, wid, col, p, burn, T) {
  // 機車撞了就倒，從上面看到的是側面
  if (kind === 'scoot') {
    motoDown(g, Math.max(len, wid * 1.6), { col, burn });
    return;
  }
  const hl = len / 2,
    hw = wid / 2,
    f = hl - p.cf * len * 0.16, // 車頭壓縮後的位置
    r = -hl + p.cr * len * 0.12;
  // 車身輪廓：變形端畫成鋸齒
  g.beginPath();
  g.moveTo(r, -hw);
  g.lineTo(f, -hw);
  if (p.cf > 0.2) {
    const n = 4;
    for (let i = 1; i <= n; i++) g.lineTo(f + (i % 2 ? wid * 0.1 : -wid * 0.06) * p.cf, -hw + (wid * i) / n);
  } else g.lineTo(f, hw);
  g.lineTo(r, hw);
  if (p.cr > 0.2) {
    const n = 4;
    for (let i = 1; i <= n; i++) g.lineTo(r + (i % 2 ? -wid * 0.1 : wid * 0.06) * p.cr, hw - (wid * i) / n);
  }
  g.closePath();
  if (!p.roll) {
    // 車體沿用民車的畫法，裁成撞擊後的輪廓；分兩節的長車各畫自己那一節
    const L = f - r,
      front = kind === 'cab' || kind === 'busa',
      bus = kind === 'busa' || kind === 'busc' || kind === 'bus',
      semi = kind === 'cab' || kind === 'cargo' || kind === 'tankr' || kind === 'garb',
      all = kind === 'cab' ? L * 5 : kind === 'busa' ? L * 3.7 : kind === 'busc' ? L * 1.37 : semi ? L * 1.25 + 1 : L;
    g.save();
    g.clip();
    g.save();
    g.translate(front ? f - all / 2 : r + all / 2, 0);
    tacRdCivCar(g, bus ? 'bus' : semi ? 'semi' : kind, all, wid, col, {
      T: 0,
      h: 0,
      park: true,
      burn,
      cab: kind === 'cab' ? L : semi ? L * 0.25 : 0,
    });
    g.restore();
    if (kind === 'garb') {
      g.translate((f + r) / 2, 0);
      tacGarbBody(g, L, wid, { burn });
    }
    if (kind === 'tankr') tacTankBody(g, r, -hw, L, wid, { rear: -1, burn });
    g.restore();
  }
  if (p.roll) {
    // 翻覆：看到底盤、車軸與朝上的輪胎
    g.fillStyle = burn ? '#2c2522' : '#2b2d31';
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.5)';
    g.lineWidth = 0.7;
    g.stroke();
    g.fillStyle = '#3a3633';
    g.fillRect(r + len * 0.08, -hw * 0.35, f - r - len * 0.16, wid * 0.08);
    g.fillRect(r + len * 0.08, hw * 0.27, f - r - len * 0.16, wid * 0.08);
    g.fillStyle = '#121214';
    const ax = kind === 'bus' || kind === 'cargo' ? [0.15, 0.3, 0.82] : [0.18, 0.8];
    for (const a of ax) {
      const x = r + (f - r) * a;
      g.fillRect(x - len * 0.05, -hw - 1, len * 0.1, wid * 0.22);
      g.fillRect(x - len * 0.05, hw - wid * 0.22 + 1, len * 0.1, wid * 0.22);
      g.fillStyle = '#555';
      g.fillRect(x - 0.5, -hw * 0.8, 1, wid * 0.8);
      g.fillStyle = '#121214';
    }
    return;
  }
  if (!burn && p.cf > 0.3 && !['cargo', 'tankr', 'garb', 'busc'].includes(kind)) {
    // 擋風玻璃碎裂
    const cx = kind === 'cab' ? f - len * 0.25 : kind === 'bus' || kind === 'busa' ? f - wid * 0.2 : r + (f - r) * 0.69;
    g.strokeStyle = 'rgba(220,235,245,.75)';
    g.lineWidth = 0.6;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      g.beginPath();
      g.moveTo(cx, 0);
      g.lineTo(cx + Math.cos(a) * len * (kind === 'bus' ? 0.02 : 0.06), Math.sin(a) * hw * 0.7);
      g.stroke();
    }
  }
  if (burn) {
    // 火燒：焦黑加上閃動的火光邊
    g.strokeStyle = Math.floor(T * 6) % 2 ? 'rgba(255,140,40,.9)' : 'rgba(255,90,30,.7)';
    g.lineWidth = 2;
    tacRdRR(g, r, -hw, f - r, wid, kind === 'car' ? Math.min(hw, len * 0.14) : 2);
    g.stroke();
  }
}

/**
 * 事故現場：刹車痕、撞護欄刮痕、碎片、漏油，再畫事故車
 * @param {CanvasRenderingContext2D} g @param {*} G @param {RoadBoard} B @param {number} T
 */
function tacRdWreckLayer(g, G, B, T) {
  const rd = B.traf.rd,
    s = G.v.s;
  // 刹車痕、碎片留在撞停的位置；事故車畫在現在的位置（移往路肩、拖離中）
  const ws = tacRdWv(B),
    all = ws.map((w) => Object.assign({ c: w.c, l: w.l }, tacRdWreckBase(B, w))),
    fs = G.sg > 0 ? -1 : 1, // 車頭方向（螢幕 x）
    base = G.sg > 0 ? Math.PI : 0;
  const poses = ws.map((w) => tacRdWreckPose(B, w, all));
  // 刹車痕：從車尾往上游拖出兩道
  g.lineCap = 'round';
  ws.forEach((w, k) => {
    const n = B.L.N[w.c],
      o = all[k],
      p = poses[k];
    if (n.kind === 'cargo') return;
    const Ls = 10 + 25 * tacRdHash(tacRdLook(rd), w.c, 5),
      y0 = G.ly(w.l),
      x0 = G.sx(o.x + o.h),
      x1 = G.sx(o.x + o.h + Ls),
      dr = Math.sin(p.a) * fs * G.lw * 0.6, // 尾端甩向
      sp = G.lw * 0.18;
    g.strokeStyle = 'rgba(8,8,10,.5)';
    g.lineWidth = Math.max(1, G.lw * 0.07);
    for (const d of [-sp, sp]) {
      g.beginPath();
      g.moveTo(x1, y0 + d);
      g.quadraticCurveTo((x0 + x1) / 2, y0 + d, x0, y0 + d - dr);
      g.stroke();
    }
    if (p.rail) {
      // 護欄刮痕
      const ye = p.rail < 0 ? G.top + 1 : G.ly(rd.ln - 1) + G.lw / 2 - 1;
      g.strokeStyle = 'rgba(200,200,200,.45)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(G.sx(o.x - o.h * 0.3), ye);
      g.lineTo(G.sx(o.x + o.h + 8 + Ls * 0.4), ye);
      g.stroke();
    }
  });
  // 碎片：玻璃、保險桿碎片、尾燈
  ws.forEach((w, k) => {
    const o = all[k],
      p = poses[k];
    if (!(p.cf > 0.25 || p.cr > 0.25)) return;
    // 移走並清掃後就沒有碎片了
    if (tacRdWxSt(B, w.c) > 1 && !(rd.sw && rd.sw[w.l] > 0)) return;
    const xf = G.sx(o.x - o.h * (p.cf > 0.25 ? 1 : -1)),
      y = G.ly(w.l);
    for (let i = 0; i < 9; i++) {
      const a = tacRdHash(tacRdLook(rd), w.c * 31 + i, 6) * Math.PI * 2,
        d = tacRdHash(tacRdLook(rd), w.c * 31 + i, 7) * Math.max(6, o.h * s * 0.8),
        c = i % 3;
      g.fillStyle = c === 0 ? 'rgba(200,225,240,.75)' : c === 1 ? 'rgba(90,90,96,.9)' : 'rgba(200,50,40,.8)';
      g.fillRect(xf + Math.cos(a) * d, y + Math.sin(a) * d * 0.5, 1.6, 1.6);
    }
  });
  // 漏油：第一台事故車下方的油漬
  if (tacRdFuelOn(B) && all[0]) {
    const o = all[0];
    g.fillStyle = 'rgba(40,30,50,.55)';
    g.beginPath();
    g.ellipse(
      G.sx(o.x - o.h * 0.3),
      G.ly(o.l) + G.lw * 0.15,
      Math.max(8, o.h * s * 1.1),
      G.lw * 0.42,
      0.2,
      0,
      Math.PI * 2,
    );
    g.fill();
  }
  // 事故車
  ws.forEach((w, k) => {
    const v = tacRdWxOf(B, w.c);
    if (!v || v.st === 3) return;
    const n = B.L.N[w.c],
      q = tacRrXY(G, B, v, all[k].x),
      p = poses[k],
      // 公車的前段是車身的一部分，不是聯結車的車頭
      kd = n.kind === 'cab' && B.L.N.some((m) => m.vid === n.vid && m.kind === 'busc') ? 'busa' : n.kind,
      i = w.c,
      burn = B.cells.some((x) => x && x.c === i && x.h > 0.05),
      len = Math.max(8, n.gw * TAC_RD_M * s),
      wid = G.lw * (n.kind === 'scoot' ? 0.3 : n.kind === 'car' ? 0.5 : 0.62),
      col =
        kd === 'busa' || kd === 'busc'
          ? '#2f7d6b'
          : n.kind === 'garb'
            ? '#c9a227'
            : n.kind === 'bus'
              ? '#c9a640'
              : n.kind === 'cargo'
                ? '#8a919b'
                : n.kind === 'tankr'
                  ? '#b8bec6'
                  : TAC_RD_CIVCOL[Math.floor(tacRdHash(tacRdLook(rd), i, 8) * TAC_RD_CIVCOL.length)];
    g.save();
    g.translate(q.x, q.y);
    g.rotate(base + p.a + p.jack);
    tacRdWreckCar(g, kd, len, wid, col, p, burn, T);
    g.restore();
    // 事故車外框（紅色虛線）讓玩家看得出哪些是事故車
    g.save();
    g.translate(q.x, q.y);
    g.rotate(base + p.a + p.jack);
    g.strokeStyle = 'rgba(226,86,79,.55)';
    g.setLineDash([3, 3]);
    g.lineWidth = 1;
    g.strokeRect(-len / 2 - 2, -wid / 2 - 2, len + 4, wid + 4);
    g.setLineDash([]);
    g.restore();
    // 道路現場拉近時，名稱由格子標示（tacDrawFloorCells）
    if (s >= 2.5 && n.kind !== 'cargo' && !(tacRsRd(rd) && s >= TAC_RS_NEAR && !rd.rec && v.st < 2)) {
      g.fillStyle = 'rgba(236,234,227,.7)';
      g.font = '9px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillText(tacRdWxN(B, v) + (p.roll ? '・翻覆' : ''), q.x, q.y - wid / 2 - 3);
    }
  });
}

/**
 * 民車車流：依速度分段把「時間等距」的車換算成位置，慢的路段車距自然變短；
 * 回堵時排隊（停走波）、車尾打雙黃燈；封閉車道在收窄前併入隔壁車道；對向車道經過現場會減速看熱鬧
 * @param {CanvasRenderingContext2D} g @param {*} G @param {Incident} inc @param {RoadBoard} B
 * @param {{warnX:number}} R @param {number} T @param {number} W @param {number} mL @param {number} mR
 * @returns {{drawn: Record<number, number[][]>, obs: Record<number, number[][]>}} 畫出的民車與障礙物區段（測試用）
 */
function tacRdCivLayer(g, G, inc, B, R, T, W, mL, mR) {
  const rd = B.traf.rd,
    s = G.v.s,
    v0 = TAC_RD_VLIM[rd.k] / 3.6,
    flow = tacRdFlow(),
    night = tacRdNight(),
    warnX = R.warnX,
    gap = 45 / flow,
    hw = gap / v0,
    allC = tacRdAllClosed(rd);
  // 各車道的障礙物（事故車、我方車、警車、防撞車、拖吊車）
  const obs = /** @type {Record<number, number[][]>} */ ({});
  const add = (l, a, b) => (obs[l] || (obs[l] = [])).push([a, b]);
  // 受阻車輛靠在車道邊，民車從旁邊繞過，不算障礙物
  const stuck = tacRsStuck(B);
  for (const o of tacRdObst(B)) if (!stuck.some((k) => k.x === o.x && k.ln === o.ln)) add(o.ln, o.x - o.h, o.x + o.h);
  for (const u of tacRdUnits(inc)) {
    const p = tacRdAt(rd, u.id);
    if (p) add(p.ln, p.x - tacRdLen(u) / 2, p.x + tacRdLen(u) / 2);
  }
  if (inc.pol === POL_ST.here) {
    const pp = tacRdPolPos(inc, B, warnX);
    add(pp.ln, pp.x - pp.h, pp.x + pp.h);
  }
  // 街道：消防栓旁與傷患集結處、站點的地方不停民車
  if (rd.st) {
    const hx = tacRsHydX(B),
      P = tacRsSpots(B);
    if (hx !== null) add(-1, hx - 4, hx + 4);
    for (const k in P) add(P[k].ln, P[k].x - 4.5, P[k].x + 4.5);
    // 除污站架在作業區那一頭，壓到另一側的停車格
    if (B.st.decon) {
      const e = tacDcn(B).side === B.traf.up ? 1 : -1;
      add(rd.ln + rd.opp + 1, e * (rd.Z + 4) - 4, e * (rd.Z + 4) + 4);
    }
  }
  const hitO = (l, a, b) => (obs[l] || []).some(([c, d]) => a < d + 1.5 && b > c - 1.5);
  const obMax = (l) => Math.max(-1e9, ...(obs[l] || []).map((o) => o[1]));
  /** @type {Record<number, number[][]>} */
  const drawn = {};
  const free = (l, a, b) => !(drawn[l] || []).some(([c, d]) => a < d + 1 && b > c - 1);
  const put = (l, a, b) => (drawn[l] || (drawn[l] = [])).push([a, b]);
  // 全景時路寬比路長放得大：機車至少畫成寬度的 1.7 倍長，不然只剩一個點
  const widOf = (v) => G.lw * (v.k === 'scoot' ? 0.24 : Math.min(0.62, (v.W / 2.5) * 0.62)),
    len = (v) => Math.max(v.L * s, v.L * 2.2, v.k === 'scoot' ? widOf(v) * 1.7 : 0);
  /**
   * @param {number} l @param {number} m @param {number} y @param {number} dir 1 往下游 −1 往上游
   * @param {number} i @param {{brake?:boolean, haz?:boolean, park?:boolean}} st
   */
  const car = (l, m, y, dir, i, st) => {
    const c = tacRdCivPick(rd, l, i),
      L = len(c.v),
      x = G.sx(m);
    if (x < -L || x > W + L) return;
    const hm = L / s / 2;
    if (hitO(l, m - hm, m + hm) || !free(l, m - hm, m + hm)) return;
    put(l, m - hm, m + hm);
    let yy = c.v.k === 'scoot' ? y + (c.h - 0.5) * G.lw * 0.45 : y;
    for (const o of stuck)
      if (o.ln === l) yy -= G.lw * 0.3 * Math.max(0, Math.min(1, 1.6 - Math.abs(m - o.x) / (hm + o.h + 6)));
    g.save();
    g.translate(x, yy);
    g.rotate((G.sg > 0 ? Math.PI : 0) + (dir < 0 ? Math.PI : 0));
    tacRdCivCar(g, c.v.k, L, widOf(c.v), c.col, {
      brake: st.brake,
      haz: st.haz,
      night: night && !st.park,
      park: st.park,
      T,
      h: c.h,
    });
    g.restore();
  };
  /**
   * 車流：segs 依行進順序 [起點 m, 終點 m, 速度 m/s]；回傳每台車的 [m, 序號, 速度]
   * @param {number[][]} segs @param {number} hwS @param {number} off
   */
  const stream = (segs, hwS, off) => {
    const tau = segs.map(([a, b, v]) => Math.abs(b - a) / Math.max(0.3, v)),
      tot = tau.reduce((x, y) => x + y, 0),
      n = Math.ceil(tot / hwS),
      out = [];
    for (let i = 0; i < n; i++) {
      let t = (((T + off + i * hwS) % tot) + tot) % tot,
        k = 0;
      while (k < segs.length - 1 && t > tau[k]) t -= tau[k++];
      const [a, b, v] = segs[k],
        m = a + (b - a) * Math.min(1, t / tau[k]);
      // 序號跟著車走：繞一圈後換一台
      out.push([m, i + Math.floor((T + off + i * hwS) / tot) * n, v]);
    }
    return out;
  };
  const top = mR + 80,
    bot = mL - 80,
    wz = -rd.Z - 25;
  // 路邊停車格：靜態停放的民車
  if (rd.shd && rd.shdN === '路邊停車格') {
    for (const [l, y, dir] of tacRsPark(G, rd))
      for (let m = Math.ceil(bot / 6.5) * 6.5, j = 0; m < top; m += 6.5, j++) {
        const k = Math.round(m / 6.5);
        if (tacRdHash(tacRdLook(rd), l, k) < 0.45 || (rd.st && Math.abs(m) < rd.Z + 3)) continue;
        const c = tacRdCivPick(rd, l, k);
        if (c.v.L > 5.5) continue;
        car(l, m, y, dir, k, { park: true });
      }
  }
  // 本向車道
  const openL = [];
  for (let l = 0; l < rd.ln; l++) if (!tacRdClosed(rd, l)) openL.push(l);
  for (let l = 0; l < rd.ln; l++) {
    const closed = tacRdClosed(rd, l),
      y = G.ly(l),
      mg = Math.max(warnX, obMax(l)) + 4, // 封閉車道的併入點
      tgt = openL.length ? openL.reduce((a, b) => (Math.abs(b - l) < Math.abs(a - l) ? b : a)) : -1,
      v1 = v0 * (rd.cl.length ? 0.8 : 1);
    if ((rd.qL || 0) > 15) {
      // 回堵：從瓶頸往上游排隊，停走波讓車陣微微前後移動
      const hq = Math.max(closed ? mg : warnX + 12, obMax(l) + 3),
        qE = hq + (rd.qL || 0);
      let m = hq,
        j = 0;
      const ids = [];
      while (m < Math.min(qE, top) && j < 400) {
        const c = tacRdCivPick(rd, l, 50000 + j),
          L = c.v.L;
        ids.push([m + L / 2, j]);
        m += L + 2.2;
        j++;
      }
      ids.forEach(([mm, jj], q) => {
        const wv = 1.2 * Math.max(0, Math.sin(T * 0.7 - jj * 0.45));
        car(l, mm - wv, y, 1, 50000 + jj, { brake: wv < 0.6, haz: q >= ids.length - 2 });
      });
      // 回堵車尾後方來車：減速接上車尾
      for (const [mm, i] of stream(
        [
          [top, qE + 70, v1],
          [qE + 70, qE + 4, v1 * 0.45],
        ],
        hw,
        l * 1.7,
      ))
        car(l, mm, y, 1, i, { brake: mm < qE + 70 });
      // 通過瓶頸的車：慢速通過作業區後加速離開
      if (!closed && !allC)
        for (const [mm, i] of stream(
          [
            [hq, wz, v1 * 0.3],
            [wz, bot, v1 * 0.75],
          ],
          Math.max(hw, 20 / (v1 * 0.3)),
          l * 2.3,
        ))
          car(l, mm, y, 1, 90000 + i, { brake: mm > wz });
      continue;
    }
    if (!closed) {
      for (const [mm, i] of stream(
        [
          [top, warnX + 60, v1],
          [warnX + 60, wz, v1 * 0.5],
          [wz, bot, v1 * 0.85],
        ],
        hw,
        l * 1.7,
      ))
        car(l, mm, y, 1, i, { brake: mm < warnX + 60 && mm > wz });
    } else if (tgt >= 0) {
      // 封閉車道：車距拉大（多數早已變換車道），收窄前斜向併入隔壁開放車道
      for (const [mm, i] of stream(
        [
          [top, mg + 50, v1],
          [mg + 50, mg, v1 * 0.5],
        ],
        hw * 2,
        l * 1.1,
      )) {
        const f = Math.max(0, Math.min(1, (mg + 35 - mm) / 35));
        if (f >= 1) continue;
        if (f > 0.5) {
          const c = tacRdCivPick(rd, l, 70000 + i),
            hm = len(c.v) / s / 2;
          if (!free(tgt, mm - hm, mm + hm)) continue;
        }
        car(f > 0.5 ? tgt : l, mm, y + (G.ly(tgt) - y) * f, 1, 70000 + i, { brake: mm < mg + 50 });
      }
    }
  }
  // 路肩暫時供車輛通行：警方引導下慢速通過
  if (rd.shT)
    for (const [mm, i] of stream([[top, bot, v0 * 0.3]], Math.max(hw, 20 / (v0 * 0.3)), 0.6))
      car(-1, mm, G.ly(-1), 1, 120000 + i, { brake: mm > wz && mm < warnX });
  // 對向車道：經過現場減速；借用對向車道時，作業區那一段不畫對向車
  for (let l = rd.ln; l < rd.ln + rd.opp; l++) {
    const y = G.ly(l);
    if (rd.oc) {
      // 對向也封閉：警方還沒到場引導改道前，幾台車停在封鎖線外等
      let m = Math.min(-rd.Z - 24, ...(obs[l] || []).map((o) => o[0] - 8));
      for (let j = 0; j < 4 && inc.pol !== POL_ST.here; j++) {
        const L = tacRdCivPick(rd, l, 50000 + j).v.L;
        car(l, m - L / 2, y, -1, 50000 + j, { brake: true, haz: j > 1 });
        m -= L + 2.2;
      }
      continue;
    }
    for (const [mm, i] of stream(
      [
        [bot, -rd.Z - 40, v0],
        [-rd.Z - 40, rd.Z + 40, v0 * 0.55],
        [rd.Z + 40, top, v0],
      ],
      hw * 1.15,
      l * 2.9,
    )) {
      if (rd.tpl === 'contra' && l === rd.ln && mm > -rd.Z - 40 && mm < warnX + 40) continue;
      car(l, mm, y, -1, i, { brake: mm > -rd.Z - 40 && mm < -rd.Z + 10 });
    }
  }
  return { drawn, obs };
}
