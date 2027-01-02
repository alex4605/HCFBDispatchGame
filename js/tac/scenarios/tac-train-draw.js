// 列車的俯視圖：車頂的冷氣機、集電弓、線槽與車廂間的風擋；車頭有駕駛室、散熱百葉與大燈
// 捷運沒有機車頭，第一節是同色系的駕駛車廂；出軌的車廂歪斜。只負責畫面
'use strict';

/** 每一種車的顏色：車身、車頂、色帶 @type {Record<string, string[]>} */
const TRAIN_COL = {
  loco: ['#c8702a', '#a95a20', '#f0ece4'],
  tra: ['#b3b9bf', '#8d949b', '#2f5fb0'],
  mrt: ['#c3cbd1', '#9aa3aa', '#3a9a6a'],
};
/** 車頂冷氣機：外殼、兩具風扇與側邊百葉 @param {any} g @param {number} x 中心 @param {number} y 中心 @param {number} w @param {number} h */
function trainAc(g, x, y, w, h) {
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.fillRect(x - w / 2 + 1, y - h / 2 + 1.4, w, h);
  wkBox(g, x - w / 2, y - h / 2, w, h, h * 0.1, '#c9ced2', 0.7);
  g.fillStyle = 'rgba(0,0,0,.3)';
  for (let i = 0; i < 5; i++)
    for (const k of [-1, 1])
      g.fillRect(x - w * 0.44 + (w * 0.88 * i) / 5, y + k * h * 0.41 - h * 0.035, w * 0.13, h * 0.07);
  for (const k of [-1, 1]) {
    const cx = x + k * w * 0.23,
      q = Math.min(w * 0.19, h * 0.3);
    g.fillStyle = '#3a4046';
    g.beginPath();
    g.arc(cx, y, q, 0, TAU);
    g.fill();
    g.strokeStyle = '#8d959b';
    g.lineWidth = Math.max(0.5, q * 0.16);
    g.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI + 0.4;
      g.moveTo(cx - Math.cos(a) * q, y - Math.sin(a) * q);
      g.lineTo(cx + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    g.stroke();
  }
}
/** 集電弓：底框、礙子、菱形臂與碰觸電車線的集電舟 @param {any} g @param {number} x @param {number} y @param {number} w 車寬 @param {boolean} on 還有電 */
function trainPanto(g, x, y, w, on) {
  const q = w * 0.36;
  g.strokeStyle = '#3d4247';
  g.lineWidth = Math.max(0.8, w * 0.035);
  g.strokeRect(x - q * 0.9, y - q * 0.62, q * 1.8, q * 1.24);
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      g.fillStyle = '#8a4b36';
      g.beginPath();
      g.arc(x + a * q * 0.9, y + b * q * 0.62, w * 0.045, 0, TAU);
      g.fill();
    }
  g.strokeStyle = on ? '#e9c13b' : '#5b6167';
  g.lineWidth = Math.max(1, w * 0.045);
  g.beginPath();
  for (const b of [-1, 1]) {
    g.moveTo(x - q * 1.05, y + b * q * 0.3);
    g.lineTo(x, y + b * q * 0.72);
    g.lineTo(x + q * 1.05, y + b * q * 0.3);
  }
  g.stroke();
  // 集電舟兩端往下彎
  g.strokeStyle = on ? '#ffe27a' : '#a9afb4';
  g.lineWidth = Math.max(1.2, w * 0.06);
  for (const a of [-1, 1]) {
    g.beginPath();
    g.moveTo(x + a * w * 0.05 - w * 0.04, y - q * 1.12);
    g.lineTo(x + a * w * 0.05, y - q * 0.85);
    g.lineTo(x + a * w * 0.05, y + q * 0.85);
    g.lineTo(x + a * w * 0.05 - w * 0.04, y + q * 1.12);
    g.stroke();
  }
}
/** 一節車：原點在車身左緣、垂直方向的中心，車頭朝 +x（nose > 0 才有車頭） @param {any} g @param {number} len @param {number} w @param {{ c: string[], nose: number, loco: boolean, mrt: boolean, panto: boolean, on: boolean, seed: number, flip: boolean }} o */
function trainCar(g, len, w, o) {
  const h = w / 2,
    [body, roof, band] = o.c,
    x1 = len - o.nose,
    shape = (/** @type {number} */ q) => {
      g.beginPath();
      g.moveTo(q + w * 0.06, -h + q);
      g.lineTo(x1, -h + q);
      if (o.nose) {
        g.quadraticCurveTo(len - q, -h * 0.82 + q, len - q, -h * 0.34);
        g.lineTo(len - q, h * 0.34);
        g.quadraticCurveTo(len - q, h * 0.82 - q, x1, h - q);
      } else {
        g.lineTo(len - w * 0.06 - q, -h + q);
        g.quadraticCurveTo(len - q, -h + q, len - q, -h + w * 0.06 + q);
        g.lineTo(len - q, h - w * 0.06 - q);
        g.quadraticCurveTo(len - q, h - q, len - w * 0.06 - q, h - q);
      }
      g.lineTo(q + w * 0.06, h - q);
      g.quadraticCurveTo(q, h - q, q, h - w * 0.06 - q);
      g.lineTo(q, -h + w * 0.06 + q);
      g.quadraticCurveTo(q, -h + q, q + w * 0.06, -h + q);
      g.closePath();
    };
  g.save();
  g.translate(w * 0.06 * (o.flip ? -1 : 1), w * 0.09 * (o.flip ? -1 : 1));
  shape(0);
  g.fillStyle = 'rgba(0,0,0,.4)';
  g.fill();
  g.restore();
  shape(0);
  g.fillStyle = body;
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.45)';
  g.lineWidth = Math.max(0.7, w * 0.025);
  g.stroke();
  g.save();
  shape(0);
  g.clip();
  // 側牆露出的一線：色帶、車門
  const sw = w * 0.085;
  g.fillStyle = band;
  for (const k of [-1, 1]) g.fillRect(0, k > 0 ? h - sw : -h, len, sw);
  if (!o.loco) {
    g.fillStyle = 'rgba(28,34,42,.75)';
    for (const u of o.mrt ? [0.14, 0.38, 0.62, 0.86] : [0.12, 0.5, 0.88])
      for (const k of [-1, 1]) g.fillRect(len * u - w * 0.18, k > 0 ? h - sw : -h, w * 0.36, sw);
  }
  // 車頂是圓弧：中間亮、兩側暗
  const gr = g.createLinearGradient(0, -h + sw, 0, h - sw);
  gr.addColorStop(0, 'rgba(0,0,0,.34)');
  gr.addColorStop(0.24, 'rgba(255,255,255,.06)');
  gr.addColorStop(0.45, 'rgba(255,255,255,.2)');
  gr.addColorStop(0.76, 'rgba(0,0,0,.04)');
  gr.addColorStop(1, 'rgba(0,0,0,.4)');
  const rw = o.nose ? x1 - w * 0.12 : len;
  for (const f of [roof, gr]) {
    g.fillStyle = f;
    g.fillRect(0, -h + sw, rw, w - sw * 2);
  }
  // 橫向的車頂肋與煤塵
  g.fillStyle = 'rgba(0,0,0,.13)';
  const st = w * 0.3;
  for (let x = st; x < rw - 2; x += st) g.fillRect(x, -h + sw, Math.max(0.6, w * 0.02), w - sw * 2);
  const f = ydRnd(o.seed);
  for (let i = 0; i < 9; i++) {
    g.fillStyle = i % 3 ? 'rgba(50,40,30,.13)' : 'rgba(255,255,255,.07)';
    ydBlob(g, rw * f(), h * (f() - 0.5) * 1.5, w * (0.14 + 0.24 * f()), w * 0.08, f, 7);
    g.fill();
  }
  g.restore();
  const on = o.on;
  if (o.loco) trainLoco(g, x1, w, h);
  else {
    // 線槽沿著車頂走，冷氣機、通風器
    g.fillStyle = '#5f676e';
    g.fillRect(len * 0.06, h * 0.52, len * 0.86 - o.nose, w * 0.045);
    const ac = o.panto ? [0.2, 0.8] : o.nose ? [0.24, 0.62] : [0.27, 0.73];
    for (const u of ac) trainAc(g, len * u, 0, Math.min(len * 0.2, w * 1.1), w * 0.56);
    g.fillStyle = '#767e85';
    for (const u of o.panto ? [0.06, 0.94] : [0.07, 0.5, o.nose ? 0.5 : 0.93])
      wkBox(g, len * u - w * 0.08, -w * 0.1, w * 0.16, w * 0.2, w * 0.04, '#767e85', 0.6);
  }
  if (o.panto) trainPanto(g, o.loco ? x1 * 0.28 : len * 0.5, 0, w, on);
  if (!o.nose) return;
  // 駕駛室：擋風玻璃、雨刷、大燈
  const wx = x1 - w * 0.06;
  g.fillStyle = '#18222e';
  g.beginPath();
  g.moveTo(wx, -h * 0.74);
  g.quadraticCurveTo(wx + o.nose * 0.56, -h * 0.66, wx + o.nose * 0.6, -h * 0.3);
  g.lineTo(wx + o.nose * 0.6, h * 0.3);
  g.quadraticCurveTo(wx + o.nose * 0.56, h * 0.66, wx, h * 0.74);
  g.closePath();
  g.fill();
  g.strokeStyle = body;
  g.lineWidth = Math.max(0.8, w * 0.03);
  g.beginPath();
  g.moveTo(wx, 0);
  g.lineTo(wx + o.nose * 0.6, 0);
  g.stroke();
  g.fillStyle = 'rgba(190,220,240,.25)';
  g.fillRect(wx + o.nose * 0.12, -h * 0.58, o.nose * 0.16, h * 0.44);
  g.fillStyle = '#fbf4d6';
  for (const k of [-1, 1]) g.fillRect(len - w * 0.07, k * h * 0.26 - w * 0.05, w * 0.06, w * 0.1);
}
/** 電力機車的車頂：散熱百葉、電阻器風扇、主斷路器與汽笛 @param {any} g @param {number} L @param {number} w @param {number} h */
function trainLoco(g, L, w, h) {
  for (const u of [0.56, 0.76]) {
    wkBox(g, L * u - w * 0.24, -h * 0.62, w * 0.48, h * 1.24, w * 0.05, '#7c4319', 0.7);
    g.fillStyle = 'rgba(0,0,0,.45)';
    for (let i = 0; i < 9; i++) g.fillRect(L * u - w * 0.2, -h * 0.55 + i * h * 0.126, w * 0.4, h * 0.05);
    g.fillStyle = '#2a2d30';
    g.beginPath();
    g.arc(L * u, 0, w * 0.15, 0, TAU);
    g.fill();
    g.strokeStyle = '#8f979d';
    g.lineWidth = Math.max(0.5, w * 0.02);
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI;
      g.moveTo(L * u - Math.cos(a) * w * 0.15, -Math.sin(a) * w * 0.15);
      g.lineTo(L * u + Math.cos(a) * w * 0.15, Math.sin(a) * w * 0.15);
    }
    g.stroke();
  }
  // 高壓線：集電弓到主斷路器，一節一節的礙子
  g.strokeStyle = '#b9732e';
  g.lineWidth = Math.max(0.8, w * 0.03);
  g.beginPath();
  g.moveTo(L * 0.28, -h * 0.5);
  g.lineTo(L * 0.46, -h * 0.5);
  g.stroke();
  for (const u of [0.38, 0.42, 0.46]) {
    g.fillStyle = '#8a4b36';
    g.beginPath();
    g.arc(L * u, -h * 0.5, w * 0.04, 0, TAU);
    g.fill();
  }
  g.fillStyle = '#d7dbde';
  for (const k of [-1, 1]) g.fillRect(L * 0.9, k * h * 0.5 - w * 0.03, w * 0.16, w * 0.06);
}
/** 一格裡的那一節車 @param {any} g @param {any} B @param {any} n @param {number[]} r @param {string} k @param {boolean} dark */
function tacTrainDraw(g, B, n, r, k, dark) {
  const mates = B.L.N.filter((/** @type {any} */ m) => m.vid && m.vid === n.vid && !!m.drl === !!n.drl).sort(
      (/** @type {any} */ a, /** @type {any} */ b) => a.gx - b.gx,
    ),
    i = mates.indexOf(n),
    first = i === 0,
    last = i === mates.length - 1,
    mrt = B.L.var === 'mrt',
    loco = k === 'loco' && !mrt,
    cab = k === 'loco' && (first || last),
    w = Math.min(r[3] * 0.62, 3.2 * (TAC.vs || 8)),
    a = first ? 4 : 1.5,
    len = r[2] - a - (last ? 4 : 1.5),
    cx = r[0] + a + len / 2,
    cy = r[1] + r[3] / 2,
    m = n.drl ? len * 0.12 : 4,
    c = dark ? ['#221f1c', '#1a1816', '#2b2622'] : TRAIN_COL[loco ? 'loco' : mrt ? 'mrt' : 'tra'];
  tacSprite(
    g,
    'tr' + n.c,
    [r, k, dark, !!B.pwOn, first, last, w].join(),
    [r[0] - m, r[1] - m, r[0] + r[2] + m, r[1] + r[3] + m],
    (q) => {
      q.translate(cx, cy);
      if (n.drl) q.rotate(-0.22);
      if (cab && first) q.rotate(Math.PI);
      // 車廂間的風擋：摺疊的橡膠，兩端各畫一半
      q.fillStyle = '#26282b';
      const gap = [cab && first ? last : first, cab && first ? first : last];
      for (const [e, s] of /** @type {[number, number][]} */ ([[0, -1], [1, 1]])) {
        if (gap[e]) continue;
        q.fillRect(s > 0 ? len / 2 - 1 : -len / 2 - 2.5, -w * 0.24, 3.5, w * 0.48);
      } // prettier-ignore
      q.translate(-len / 2, 0);
      trainCar(q, len, w, {
        c,
        nose: cab ? Math.min(len * 0.2, w * 0.7) : 0,
        loco,
        mrt,
        panto: !mrt && (k === 'loco' || i === 1 || i === mates.length - 2),
        on: !!B.pwOn,
        seed: n.c * 17 + 5,
        flip: cab && first,
      });
    },
  );
}
