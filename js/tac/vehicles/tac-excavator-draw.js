// 營建義消的畫面：履帶式怪手（上半身可以迴轉）、挖出來的碎塊堆、指揮手與清料的義消；垃圾掩埋場的挖土機也用同一台
// 接在 tac-excavator.js 之後；只負責畫面，不改模擬狀態
'use strict';

/** 一節油壓缸：深色缸筒與亮面活塞桿 @param {any} g @param {number} s @param {number} x0 @param {number} x1 @param {number} y */
function excRam(g, s, x0, x1, y) {
  const w = s * 0.055,
    m = x0 + (x1 - x0) * 0.58;
  g.fillStyle = '#22262a';
  g.fillRect(x0, y - w, m - x0, w * 2);
  g.fillStyle = '#d3d9dd';
  g.fillRect(m, y - w * 0.5, x1 - m, w);
  g.fillStyle = '#4a4f54';
  for (const x of [x0, x1]) {
    g.beginPath();
    g.arc(x, y, w * 1.15, 0, TAU);
    g.fill();
  }
}
/** 履帶底盤：鏈板、驅動輪與中間的橫樑 @param {any} g @param {number} s */
function excTracks(g, s) {
  const L = s * 1.72,
    w = s * 0.33;
  g.fillStyle = 'rgba(0,0,0,.34)';
  tacRdRR(g, -L / 2 + s * 0.08, -s * 0.52, L, s * 1.28, s * 0.14);
  g.fill();
  wkBox(g, -s * 0.34, -s * 0.36, s * 0.68, s * 0.72, s * 0.08, '#3a3e42', s * 0.03);
  for (const k of [-1, 1]) {
    const y = k * s * 0.5 - w / 2;
    wkBox(g, -L / 2, y, L, w, s * 0.13, '#1b1c1d', s * 0.03);
    g.fillStyle = '#4b4843';
    const n = 15;
    for (let i = 0; i < n; i++)
      g.fillRect(-L / 2 + s * 0.06 + ((L - s * 0.12) * i) / n, y + w * 0.07, s * 0.055, w * 0.86);
    // 沾在鏈板上的泥
    g.fillStyle = 'rgba(132,104,66,.5)';
    for (let i = 0; i < 5; i++)
      g.fillRect(-L / 2 + L * (0.1 + 0.18 * i), y + w * (0.15 + 0.12 * (i % 3)), s * 0.1, w * 0.3);
    g.fillStyle = '#5d6165';
    for (const e of [-1, 1]) {
      g.beginPath();
      g.arc(e * (L / 2 - s * 0.13), y + w / 2, s * 0.07, 0, TAU);
      g.fill();
    }
  }
}
/**
 * 大臂、小臂與挖斗：越往前越細，小臂接在大臂下面，所以先畫
 * @param {any} g @param {number} s @param {number} len 挖斗前緣到車身中心 @param {{ load?: boolean, curl?: number }} o
 */
function excArm(g, s, len, o) {
  const y = s * 0.1,
    x0 = s * 0.3,
    k = x0 + (len - x0) * 0.56, // 肘
    tip = len - s * 0.3,
    e = Math.max(0.6, s * 0.03),
    cu = o.curl || 0;
  // 影子離地高，偏得比車身遠
  g.strokeStyle = 'rgba(0,0,0,.26)';
  g.lineWidth = s * 0.24;
  g.beginPath();
  g.moveTo(x0, y + s * 0.2);
  g.lineTo(k, y + s * 0.32);
  g.lineTo(tip, y + s * 0.14);
  g.stroke();
  // 挖斗：側板、斗齒；收斗時短一點
  const bw = s * 0.52,
    bl = s * (0.36 - 0.1 * cu);
  wkBox(g, tip - s * 0.04, y - bw / 2, bl, bw, s * 0.06, '#3c3f42', e);
  wkBox(g, tip + s * 0.04, y - bw * 0.4, bl - s * 0.1, bw * 0.8, s * 0.04, o.load ? '#7d756a' : '#212427');
  if (o.load) {
    g.fillStyle = '#a59c8e';
    for (let i = 0; i < 5; i++)
      g.fillRect(tip + s * (0.06 + 0.04 * ((i * 3) % 4)), y - bw * 0.34 + i * bw * 0.14, s * 0.09, s * 0.07);
    g.fillStyle = '#8a4f3c';
    g.fillRect(tip + s * 0.09, y + bw * 0.06, s * 0.1, s * 0.07);
  }
  g.fillStyle = '#9aa1a6';
  for (let i = 0; i < 5; i++)
    g.fillRect(tip - s * 0.04 + bl, y - bw * 0.47 + i * bw * 0.205, s * 0.1 * (1 - cu * 0.5), bw * 0.11);
  // 小臂
  g.fillStyle = '#c79212';
  g.beginPath();
  g.moveTo(k - s * 0.14, y - s * 0.12);
  g.lineTo(tip + s * 0.05, y - s * 0.075);
  g.lineTo(tip + s * 0.05, y + s * 0.075);
  g.lineTo(k - s * 0.14, y + s * 0.12);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.5)';
  g.lineWidth = e;
  g.stroke();
  excRam(g, s, k + s * 0.04, tip - s * 0.02, y);
  // 大臂
  g.beginPath();
  g.moveTo(x0 - s * 0.1, y - s * 0.17);
  g.lineTo(k * 0.55 + x0 * 0.45, y - s * 0.19);
  g.lineTo(k + s * 0.06, y - s * 0.11);
  g.lineTo(k + s * 0.06, y + s * 0.11);
  g.lineTo(k * 0.55 + x0 * 0.45, y + s * 0.19);
  g.lineTo(x0 - s * 0.1, y + s * 0.17);
  g.closePath();
  g.fillStyle = '#e8b024';
  g.fill();
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,.22)';
  g.fillRect(x0, y - s * 0.13, (k - x0) * 0.9, s * 0.05);
  // 兩支大臂油壓缸、往前走的油管
  for (const q of [-1, 1]) excRam(g, s, x0 - s * 0.02, x0 + (k - x0) * 0.6, y + q * s * 0.235);
  g.strokeStyle = '#1d1f21';
  g.lineWidth = e * 1.2;
  g.beginPath();
  g.moveTo(x0, y + s * 0.05);
  g.quadraticCurveTo((x0 + k) / 2, y + s * 0.11, k, y + s * 0.03);
  g.stroke();
  g.fillStyle = '#4a4f54';
  g.beginPath();
  g.arc(k - s * 0.02, y, s * 0.075, 0, TAU);
  g.fill();
}
/** 上半身：配重、引擎蓋、走道、駕駛室（看得到裡面戴安全帽的操作手） @param {any} g @param {number} s */
function excHouse(g, s) {
  const e = Math.max(0.6, s * 0.03);
  g.fillStyle = 'rgba(0,0,0,.28)';
  tacRdRR(g, -s * 0.72, -s * 0.44, s * 1.24, s * 1.06, s * 0.14);
  g.fill();
  wkBox(g, -s * 0.66, -s * 0.52, s * 1.14, s * 1.04, s * 0.09, '#e0a820', e);
  // 配重：車尾的圓弧，貼黃黑斜紋
  wkBox(g, -s * 0.84, -s * 0.5, s * 0.3, s, s * 0.14, '#3b3f43', e);
  wkStripe(g, -s * 0.81, -s * 0.34, s * 0.1, s * 0.68, s * 0.03, s * 0.09);
  // 引擎蓋：散熱百葉、排氣管
  wkBox(g, -s * 0.52, -s * 0.44, s * 0.44, s * 0.88, s * 0.05, '#cf9716', e);
  g.fillStyle = 'rgba(0,0,0,.42)';
  for (let i = 0; i < 6; i++) g.fillRect(-s * 0.47, s * (0.1 + i * 0.05), s * 0.28, s * 0.024);
  g.fillStyle = 'rgba(255,255,255,.18)';
  g.fillRect(-s * 0.49, -s * 0.41, s * 0.38, s * 0.05);
  g.fillStyle = '#25282b';
  g.beginPath();
  g.arc(-s * 0.18, -s * 0.28, s * 0.065, 0, TAU);
  g.fill();
  g.fillStyle = '#74797d';
  g.beginPath();
  g.arc(-s * 0.18, -s * 0.28, s * 0.032, 0, TAU);
  g.fill();
  // 右側：油箱、止滑走道與扶手
  wkBox(g, -s * 0.02, s * 0.32, s * 0.42, s * 0.18, s * 0.03, '#565c61', e);
  g.strokeStyle = '#f0d27a';
  g.lineWidth = e;
  g.beginPath();
  g.moveTo(-s * 0.5, s * 0.49);
  g.lineTo(s * 0.42, s * 0.49);
  g.stroke();
  // 駕駛室在大臂左邊
  const [x, y, w, h] = [-s * 0.02, -s * 0.5, s * 0.56, s * 0.42];
  wkBox(g, x, y, w, h, s * 0.07, '#2b3035', e);
  wkBox(g, x + w * 0.1, y + h * 0.13, w * 0.68, h * 0.74, s * 0.04, '#41586a');
  g.fillStyle = '#e07a1f';
  g.beginPath();
  g.ellipse(x + w * 0.38, y + h * 0.5, s * 0.07, s * 0.12, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#f6d33c';
  g.beginPath();
  g.arc(x + w * 0.41, y + h * 0.5, s * 0.075, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(190,222,240,.28)';
  g.beginPath();
  g.moveTo(x + w * 0.5, y + h * 0.13);
  g.lineTo(x + w * 0.72, y + h * 0.13);
  g.lineTo(x + w * 0.44, y + h * 0.87);
  g.lineTo(x + w * 0.22, y + h * 0.87);
  g.closePath();
  g.fill();
  g.fillStyle = '#9fc3d6';
  g.fillRect(x + w * 0.85, y + h * 0.12, w * 0.1, h * 0.76);
  // 工作燈
  g.fillStyle = '#f7efc8';
  for (const q of [y + h * 0.1, s * 0.4]) g.fillRect(s * 0.44, q, s * 0.05, s * 0.09);
}
/**
 * 怪手：手臂朝 +x，原點是迴轉中心；s 約 1.6 公尺。道路現場也可以直接用這一支
 * @param {any} g @param {number} s 大小 @param {number} arm 挖斗前緣到中心（s 的幾倍） @param {number} wk 上半身迴轉的角度
 * @param {{ trk?: number, load?: boolean, curl?: number, T?: number, on?: boolean }} [o] trk 履帶朝向、load 斗裡有料、curl 收斗 0～1、on 發動中（警示燈）
 */
function tacDrawDigger(g, s, arm, wk, o = {}) {
  g.save();
  g.rotate(o.trk || 0);
  excTracks(g, s);
  g.restore();
  g.save();
  g.rotate(wk);
  excArm(g, s, s * arm, o);
  excHouse(g, s);
  skyCar(g, 'exc', s * 1.3, s * 1.04, 2.6);
  // 車頂旋轉警示燈
  const lit = o.on && ((o.T || 0) * 1.4) % 1 < 0.45;
  g.fillStyle = '#1b1e22';
  g.beginPath();
  g.arc(-s * 0.02, s * 0.2, s * 0.06, 0, TAU);
  g.fill();
  g.fillStyle = lit ? '#ffc23a' : '#8a5a10';
  g.beginPath();
  g.arc(-s * 0.02, s * 0.2, s * 0.042, 0, TAU);
  g.fill();
  if (lit) {
    g.fillStyle = 'rgba(255,186,50,.2)';
    g.beginPath();
    g.arc(-s * 0.02, s * 0.2, s * 0.24, 0, TAU);
    g.fill();
  }
  g.restore();
}
/**
 * 挖一斗的動作：伸出去挖、收斗、迴轉到旁邊倒掉、再轉回來
 * @param {number} T @param {number} P 一輪幾秒 @returns {{ sw: number, k: number, load: boolean, curl: number }} sw 迴轉 0～1、k 手臂伸長的比例
 */
function excPose(T, P) {
  const u = (((T / P) % 1) + 1) % 1,
    ez = (/** @type {number} */ a, /** @type {number} */ b) => {
      const q = Math.max(0, Math.min(1, (u - a) / (b - a)));
      return q * q * (3 - 2 * q);
    };
  return {
    sw: ez(0.4, 0.56) - ez(0.68, 0.86),
    k: 1 - 0.22 * ez(0.08, 0.36) + 0.22 * ez(0.84, 1),
    load: u > 0.26 && u < 0.62,
    curl: ez(0.12, 0.36) - ez(0.58, 0.68),
  };
}
/** 營建義消的人：橘色背心、黃色安全帽 @param {any} g @param {number} x @param {number} y @param {number} a @param {number} r @param {string} arms @param {number} seed @param {number} T */
function excMan(g, x, y, a, r, arms, seed, T) {
  civAt(g, x, y, a, r, {
    seed, teen: 0, old: 0, fem: 0, wear: 'work', carry: '', coat: '#46505a', arms, T, gear: { vest: '#f97316', hat: '#f2c230' },
  }); // prettier-ignore
}
/** 怪手的大小；道路畫布的格子比較扁，要放大才不會比小客車還小 @param {any} G */
const excS = (G) => G.t * (G.rs ? 0.34 : 0.24);
const EXC_SWING = 1; // 倒料時迴轉幾弧度
/**
 * 怪手停在哪裡、對著哪裡：露天現場停在旁邊的車道上；建物從道路側開進來，靠邊的瓦礫就壓上去，不佔路邊停車與站點；還沒動工時停在牆外
 * @param {any} G @param {any} B @param {number[] | null} at
 */
function tacExcAt(G, B, at) {
  const s = excS(G),
    r = at ? G.r(at[1]) : [G.bx, G.by, G.bw, G.bh],
    tx = r[0] + r[2] / 2,
    ty = r[1] + r[3] / 2;
  if (at && B.out) {
    let best = null,
      bd = 1e9;
    for (const c of B.L.N[at[1]].nb || []) {
      const h = G.r(c);
      if (!h || B.L.N[c].ty !== 'hall') continue;
      const q = [s * 1.1, s * 0.9].map((v, i) => Math.min(v, h[2 + i] / 2)),
        x = Math.min(Math.max(tx, h[0] + q[0]), h[0] + h[2] - q[0]),
        y = Math.min(Math.max(ty, h[1] + q[1]), h[1] + h[3] - q[1]),
        d = Math.hypot(x - tx, y - ty);
      if (d < bd) ((bd = d), (best = { x, y, tx, ty }));
    }
    // 旁邊沒有車道：壓在瓦礫邊上，不開到別人的屋頂
    return best || { x: tx - Math.max(s * 0.9, Math.min(s * 1.9, r[2] / 2 - s * 0.5)), y: ty, tx, ty };
  }
  const sd = TAC_SIDES.filter((k) => B.sd[k] && B.sd[k].road),
    [d, vx, vy] = (sd.length ? sd : ['s'])
      .map((k) => {
        const v = TAC_SDV[/** @type {'n' | 'e' | 's' | 'w'} */ (k)];
        return [v[0] ? (v[0] < 0 ? tx - G.bx : G.bx + G.bw - tx) : v[1] < 0 ? ty - G.by : G.by + G.bh - ty, v[0], v[1]];
      })
      .sort((a, b) => a[0] - b[0])[0],
    m = at ? Math.min(Math.max(s * 1.8, d - s * 0.9), G.t * 1.1) : d + G.t * 0.35;
  return { x: tx + vx * m, y: ty + vy * m, tx, ty };
}
/** 碎塊往哪一側倒：1 右、-1 左，挑離現場中央近的，不倒到路上 @param {any} G @param {number} x @param {number} y @param {number} hd @param {number} s */
function excDumpSide(G, x, y, hd, s) {
  const d = [1, -1].map((k) =>
    Math.hypot(
      x + Math.cos(hd + k * EXC_SWING) * s * 1.9 - G.bx - G.bw / 2,
      y + Math.sin(hd + k * EXC_SWING) * s * 1.9 - G.by - G.bh / 2,
    ),
  );
  return d[1] < d[0] - 1 ? -1 : 1;
}
/** @param {any} g @param {any} G @param {any} B @param {number} vf @param {number} T */
function tacExcDraw(g, G, B, vf, T) {
  const E = B.exc;
  if (!E || !E.on || (vf !== B.bf && !(E.to && E.to[0] === vf))) return;
  const a = tacExcAt(G, B, E.c >= 0 ? [E.f, E.c] : null),
    b = E.to ? tacExcAt(G, B, E.to) : a,
    go = E.act === 'go',
    p = go ? 1 - Math.max(0, E.t) / TAC_EXC_T.go : 1,
    x = a.x + (b.x - a.x) * p,
    y = a.y + (b.y - a.y) * p,
    s = excS(G),
    r = tacPR(G.t),
    dig = E.act === 'dig',
    // 底下有人時慢慢挖
    c = dig && E.to ? tacCel(B, E.to[0], E.to[1]) : null,
    q = dig ? excPose(T, c && c.vic > 0 ? 15 : 9) : null,
    arm = dig ? Math.max(1.5, Math.min(4.6, Math.hypot(b.tx - x, b.ty - y) / s)) : 1.5,
    hd = Math.atan2(b.ty - y, b.tx - x),
    k = excDumpSide(G, x, y, hd, s),
    mv = go && Math.hypot(b.x - a.x, b.y - a.y) > 2 ? Math.atan2(b.y - a.y, b.x - a.x) : hd;
  g.save();
  g.translate(x, y);
  g.rotate(hd);
  // 挖出來的碎塊堆在旁邊，清得越多堆越大
  const n = E.n + (dig ? 1 : 0);
  if (n && !go) {
    const P = new FnPen(g, r * 2.7, 0, 1),
      w = s * Math.min(1.7, 0.9 + 0.2 * n);
    P.sd = 31 + E.f * 7 + E.c;
    g.save();
    g.rotate(EXC_SWING * k);
    g.translate(s * 1.95, 0);
    ydHeap(P, w, w * 0.8, ['#565048', '#6a6359', '#7d7569'], ['#9a9286', '#85503d', '#6e675c', '#aaa295'], 15, 0.26);
    g.restore();
  }
  tacDrawDigger(g, s, q ? (arm + (2.1 - arm) * q.sw) * q.k : arm, q ? EXC_SWING * k * q.sw : 0, {
    trk: mv - hd,
    load: !!q && q.load,
    curl: q ? q.curl : 0.8,
    T,
    on: true,
  });
  // 指揮手站在另一側前方，面向駕駛室；另一位拿圓鍬清散落的碎塊
  excMan(g, s * 1.15, -k * s * 1.3, Math.atan2(k * s * 1.1, -s * 0.95), r, dig ? 'both' : go ? 'wave' : 'hip', 77, T);
  const a1 = k * 0.35 + (dig ? Math.sin(T * 2.2) * 0.22 : 0);
  g.save();
  g.translate(-s * 0.1, k * s * 1.45);
  g.rotate(a1);
  g.strokeStyle = '#a07a45';
  g.lineWidth = Math.max(0.8, r * 0.16);
  g.beginPath();
  g.moveTo(r * 0.3, 0);
  g.lineTo(r * 2.5, 0);
  g.stroke();
  wkBox(g, r * 2.4, -r * 0.36, r * 0.75, r * 0.72, r * 0.2, '#8d959b', r * 0.08);
  excMan(g, 0, 0, 0, r, 'hands', 131, T);
  g.restore();
  g.restore();
  tacPsTag(g, x, y - s * 2.05, '營建義消', '#f2c230');
}
