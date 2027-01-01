// 船艇俯視圖：海巡巡防艇與消防救生艇（充氣艇）。船頭朝 +x、原點在船中央，只負責畫，不讀模擬狀態
// 大地圖、戰術畫面與拖車上的艇共用；船身縮得很小時自動略過欄杆、人員等細節
'use strict';

/** 船身多長（px）以上才畫細節、才畫人 */
const BOAT_LOD = { deck: 34, crew: 60 };

/** 艇上人員（俯視）：救生衣、頭盔、往前伸的手臂 @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} r 頭盔半徑 @param {number} a 面向 @param {string} vest @param {string} hat */
function boatCrew(g, x, y, r, a, vest, hat) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = 'rgba(0,0,0,.28)';
  g.beginPath();
  g.ellipse(-r * 0.2, r * 0.35, r * 1.1, r * 1.55, 0, 0, TAU);
  g.fill();
  const el = (/** @type {number} */ px, /** @type {number} */ py, /** @type {number} */ rx, /** @type {number} */ ry, /** @type {string} */ c) => { g.fillStyle = c; g.beginPath(); g.ellipse(px * r, py * r, rx * r, ry * r, 0, 0, TAU); g.fill(); }; // prettier-ignore
  // 手臂：手肘往外彎，前端是手套
  g.lineCap = 'round';
  for (const [w, c] of /** @type {[number, string][]} */ ([[0.74, 'rgba(0,0,0,.4)'], [0.54, '#22303f']])) {
    g.strokeStyle = c;
    g.lineWidth = r * w;
    g.beginPath();
    for (const s of [-1, 1]) {
      g.moveTo(r * 0.05, s * r * 1.12);
      g.quadraticCurveTo(r * 0.95, s * r * 1.28, r * 1.36, s * r * 0.52);
    }
    g.stroke();
  } // prettier-ignore
  g.lineCap = 'butt';
  for (const s of [-1, 1]) el(1.4, s * 0.48, 0.27, 0.27, '#e2b48f');
  // 乾式防寒衣的肩膀、救生衣、反光條與背後的救生刀
  el(-0.1, 0, 0.9, 1.5, '#22303f');
  el(-0.1, 0, 0.84, 1.2, vest);
  el(0.0, -0.78, 0.34, 0.24, 'rgba(255,255,255,.22)');
  el(0.0, 0.78, 0.34, 0.24, 'rgba(255,255,255,.14)');
  g.fillStyle = 'rgba(255,255,255,.8)';
  g.fillRect(-r * 0.74, -r * 0.94, r * 0.2, r * 1.88);
  for (const s of [-1, 1]) g.fillRect(-r * 0.6, s * r * 0.62 - r * 0.07, r * 1.1, r * 0.14);
  // 頭盔：盔影、受光面、盔側通風孔與面鏡
  el(-0.02, 0.04, 0.9, 0.86, 'rgba(0,0,0,.35)');
  el(0.12, 0, 0.8, 0.76, hat);
  el(0.58, 0, 0.26, 0.52, 'rgba(15,23,42,.72)');
  for (const s of [-1, 1]) el(-0.02, s * 0.4, 0.2, 0.06, 'rgba(0,0,0,.35)');
  el(-0.08, -0.26, 0.26, 0.16, 'rgba(255,255,255,.4)');
  g.strokeStyle = 'rgba(10,16,22,.55)';
  g.lineWidth = Math.max(0.4, r * 0.1);
  g.beginPath();
  g.ellipse(r * 0.12, 0, r * 0.8, r * 0.76, 0, 0, TAU);
  g.stroke();
  g.restore();
}
/** 船尾的水花：sp 0～1（怠速到全速） @param {CanvasRenderingContext2D} g @param {number} x 船尾位置 @param {number} L @param {number} W @param {number} sp @param {number} T */
function boatWake(g, x, L, W, sp, T) {
  if (sp <= 0.02) return;
  const n = L * (0.25 + sp * 0.75);
  g.fillStyle = 'rgba(214,232,244,' + (0.16 + sp * 0.2).toFixed(2) + ')';
  g.beginPath();
  g.moveTo(x, -W * 0.26);
  g.quadraticCurveTo(x - n * 0.5, -W * 0.2, x - n, -W * (0.3 + sp * 0.3));
  g.lineTo(x - n * 0.8, 0);
  g.lineTo(x - n, W * (0.3 + sp * 0.3));
  g.quadraticCurveTo(x - n * 0.5, W * 0.2, x, W * 0.26);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(240,248,252,.6)';
  for (let i = 0; i < 7; i++) {
    const p = (T * (0.7 + sp) + i / 7) % 1;
    g.globalAlpha = 1 - p;
    g.beginPath();
    g.arc(x - p * n * 0.8, Math.sin(i * 7.3) * W * (0.12 + p * 0.3), L * 0.012 * (1 + p), 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
}
/** 巡防艇的船殼路徑；o 往外擴 @param {CanvasRenderingContext2D} g @param {number} L @param {number} w @param {number} o */
function cgaHullPath(g, L, w, o) {
  const h = w / 2 + o,
    e = L / 2 + o;
  g.beginPath();
  g.moveTo(-e, -h * 0.84);
  g.lineTo(-L * 0.3, -h);
  g.lineTo(L * 0.16, -h);
  g.bezierCurveTo(L * 0.34, -h * 0.94, L * 0.45, -h * 0.42, e, 0);
  g.bezierCurveTo(L * 0.45, h * 0.42, L * 0.34, h * 0.94, L * 0.16, h);
  g.lineTo(-L * 0.3, h);
  g.lineTo(-e, h * 0.84);
  g.closePath();
}
/** 水砲在艇上的位置（船身座標，L 為 1）：前甲板一具、駕駛艙頂一具 @type {Array<[number, number]>} */
const CGA_GUN = [
  [0.27, 0],
  [-0.02, 0],
];
/** 海巡巡防艇：白色船身、紅白藍斜紋、駕駛艙、雷達桅、後甲板小艇、兩具水砲
 * @param {CanvasRenderingContext2D} g @param {number} L 船長（px）
 * @param {{ aim?: number[], jet?: number, sp?: number, T?: number, crew?: number }} [o] aim 兩具水砲的角度（船身座標）、jet 出水量、sp 航速 0～1、crew 0 不畫人 */
function cgaBoat(g, L, o) {
  const w = L * 0.3,
    O = o || {},
    aim = O.aim || [0, 0],
    fine = L >= BOAT_LOD.deck,
    R = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, /** @type {number} */ b, /** @type {string} */ c) => {
      g.fillStyle = c;
      g.fillRect(x * L, y * w, a * L, b * w);
    }; // prettier-ignore
  g.save();
  if (fine) boatWake(g, -L / 2, L, w, O.sp || 0, O.T || 0);
  // 船殼：深色護舷、白色船身、灰綠防滑甲板
  if (fine) {
    cgaHullPath(g, L, w, L * 0.014);
    g.fillStyle = '#1d2a36';
    g.fill();
  }
  cgaHullPath(g, L, w, 0);
  g.fillStyle = '#eef0ec';
  g.fill();
  g.strokeStyle = 'rgba(20,34,48,.7)';
  g.lineWidth = Math.max(0.6, L * 0.008);
  g.stroke();
  // 海巡識別：船艏往後斜的紅白藍三道
  g.save();
  g.clip();
  ['#c8323a', '#f4f2ea', '#1f4f9a'].forEach((c, i) => {
    const x = L * (0.33 - i * 0.034);
    g.fillStyle = c;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(x, s * w * 0.56);
      g.lineTo(x + L * 0.034, s * w * 0.56);
      g.lineTo(x + L * 0.004, s * w * (fine ? 0.3 : 0));
      g.lineTo(x - L * 0.03, s * w * (fine ? 0.3 : 0));
      g.closePath();
      g.fill();
    }
  });
  g.restore();
  if (!fine) {
    R(-0.22, -0.3, 0.34, 0.6, '#c9cfd2');
    R(0.05, -0.26, 0.06, 0.52, '#22394a');
    R(-0.46, -0.28, 0.18, 0.56, '#7d8a8c');
    R(-0.08, -0.13, 0.04, 0.26, Math.floor(S.t * 4) % 2 ? '#4a8ae0' : '#e2564f');
    g.restore();
    return;
  }
  cgaHullPath(g, L * 0.94, w * 0.76, 0);
  g.fillStyle = '#8f9c9a';
  g.fill();
  // 前甲板：錨機、艙蓋、繫纜樁
  R(0.38, -0.05, 0.035, 0.1, '#39434a');
  R(0.18, -0.13, 0.05, 0.26, '#a9b4b2');
  for (const s of [-1, 1]) {
    R(0.33, s * 0.17 - 0.03, 0.018, 0.06, '#20282e');
    R(-0.47, s * 0.33 - 0.03, 0.018, 0.06, '#20282e');
  }
  // 後甲板：吊放的小艇、船尾主機艙口
  R(-0.475, -0.3, 0.05, 0.6, '#6f7c7b');
  g.fillStyle = '#e0672a';
  scRR(g, -L * 0.42, -w * 0.2, L * 0.15, w * 0.4, w * 0.16);
  g.fill();
  g.fillStyle = '#3a444b';
  scRR(g, -L * 0.4, -w * 0.1, L * 0.1, w * 0.2, w * 0.07);
  g.fill();
  R(-0.27, -0.28, 0.012, 0.56, '#4d5a5e'); // 吊架橫樑
  // 船艙與駕駛台：前擋、側窗、頂上的冷氣與救生筏
  g.fillStyle = 'rgba(0,0,0,.24)';
  scRR(g, -L * 0.245, -w * 0.31, L * 0.36, w * 0.68, w * 0.06);
  g.fill();
  g.fillStyle = '#dfe3e1';
  scRR(g, -L * 0.25, -w * 0.33, L * 0.36, w * 0.66, w * 0.06);
  g.fill();
  g.fillStyle = '#1b3344';
  g.beginPath();
  g.moveTo(L * 0.065, -w * 0.28);
  g.lineTo(L * 0.108, -w * 0.22);
  g.lineTo(L * 0.108, w * 0.22);
  g.lineTo(L * 0.065, w * 0.28);
  g.closePath();
  g.fill();
  R(-0.05, -0.325, 0.1, 0.04, '#1b3344');
  R(-0.05, 0.285, 0.1, 0.04, '#1b3344');
  R(-0.115, -0.25, 0.165, 0.5, '#f3f4f0');
  for (const s of [-1, 1]) {
    g.fillStyle = '#fafafa';
    g.strokeStyle = '#a7b0b0';
    g.lineWidth = Math.max(0.4, L * 0.004);
    scRR(g, -L * 0.235, s * w * 0.2 - w * 0.06, L * 0.07, w * 0.12, w * 0.05);
    g.fill();
    g.stroke();
  }
  // 雷達（轉動）與警示燈
  g.save();
  g.translate(-L * 0.135, 0);
  g.fillStyle = '#5b676c';
  g.beginPath();
  g.arc(0, 0, w * 0.075, 0, TAU);
  g.fill();
  g.rotate((O.T || 0) * 2.2);
  g.fillStyle = '#e9ecea';
  g.fillRect(-L * 0.008, -w * 0.17, L * 0.016, w * 0.34);
  g.restore();
  const f = Math.floor(S.t * 4) % 2;
  R(-0.085, -0.2, 0.022, 0.13, f ? '#e2564f' : '#5c2020');
  R(-0.085, 0.07, 0.022, 0.13, f ? '#1f3560' : '#4a8ae0');
  // 欄杆
  g.strokeStyle = 'rgba(245,248,248,.85)';
  g.lineWidth = Math.max(0.5, L * 0.005);
  cgaHullPath(g, L * 0.97, w * 0.9, 0);
  g.stroke();
  const men = L >= BOAT_LOD.crew && O.crew !== 0;
  if (men) {
    const r = L * 0.017;
    boatCrew(g, L * CGA_GUN[0][0] - Math.cos(aim[0]) * L * 0.035, -Math.sin(aim[0]) * L * 0.035, r, aim[0], '#e8672a', '#f2f2ee');
    boatCrew(g, -L * 0.3, w * 0.34, r, 1.2, '#e8672a', '#26415c');
    boatCrew(g, L * 0.12, -w * 0.36, r, -0.9, '#e8672a', '#26415c');
  } // prettier-ignore
  // 水砲
  CGA_GUN.forEach((p, i) => {
    g.save();
    g.translate(p[0] * L, p[1] * w);
    g.fillStyle = '#39424a';
    g.beginPath();
    g.arc(0, 0, w * 0.085, 0, TAU);
    g.fill();
    g.rotate(aim[i]);
    g.fillStyle = '#c23a30';
    g.fillRect(-L * 0.012, -w * 0.04, L * 0.05, w * 0.08);
    g.fillStyle = '#d6ae4a';
    g.fillRect(L * 0.036, -w * 0.05, L * 0.014, w * 0.1);
    g.restore();
  });
  g.restore();
}
/** 充氣艇的外框：兩側浮筒在艇艏收攏上翹 @param {CanvasRenderingContext2D} g @param {number} L @param {number} W */
function ribPath(g, L, W) {
  const h = W / 2;
  g.beginPath();
  g.moveTo(-L * 0.47, -h * 0.72);
  g.quadraticCurveTo(-L * 0.47, -h, -L * 0.38, -h);
  g.lineTo(L * 0.18, -h);
  g.bezierCurveTo(L * 0.38, -h * 0.96, L * 0.5, -h * 0.5, L * 0.5, 0);
  g.bezierCurveTo(L * 0.5, h * 0.5, L * 0.38, h * 0.96, L * 0.18, h);
  g.lineTo(-L * 0.38, h);
  g.quadraticCurveTo(-L * 0.47, h, -L * 0.47, h * 0.72);
  g.closePath();
}
/** 消防救生艇：橘紅浮筒、接縫與把手繩、鋁底板、橫板座、燃油箱、船外機（或噴流推進），艇上 crew 人、救起 pt 人
 * @param {CanvasRenderingContext2D} g @param {number} L 艇長（px）
 * @param {{ crew?: number, pt?: number, sp?: number, T?: number, jet?: number, dry?: number }} [o] sp 航速 0～1、jet 1 噴流推進、dry 1 在拖車上（沒有水花、船外機翹起） */
function ribBoat(g, L, o) {
  const O = o || {},
    W = L * 0.44,
    t = W * 0.21, // 浮筒粗細
    fine = L >= 22;
  g.save();
  if (!O.dry) {
    boatWake(g, -L * 0.48, L, W, O.sp || 0, O.T || 0);
    g.save();
    g.scale(1.07, 1.12);
    ribPath(g, L, W);
    g.fillStyle = 'rgba(205,228,242,.24)';
    g.fill();
    g.restore();
  }
  // 船外機：外殼、支架與螺旋槳水流；噴流推進的機身在艇內
  if (O.jet) {
    g.fillStyle = '#4b5661';
    g.fillRect(-L * 0.52, -W * 0.09, L * 0.08, W * 0.18);
  } else {
    g.fillStyle = '#5b6671';
    g.fillRect(-L * 0.5, -W * 0.07, L * 0.06, W * 0.14);
    g.fillStyle = '#15191e';
    scRR(g, -L * (O.dry ? 0.6 : 0.585), -W * 0.13, L * 0.11, W * 0.26, W * 0.07);
    g.fill();
    g.fillStyle = '#d8dde1';
    g.fillRect(-L * 0.55, -W * 0.13, L * 0.014, W * 0.26);
  }
  ribPath(g, L, W);
  g.fillStyle = '#e4551f';
  g.fill();
  g.strokeStyle = '#7d2a0e';
  g.lineWidth = Math.max(0.6, L * 0.014);
  g.stroke();
  // 艇內：鋁底板
  g.save();
  g.translate(-L * 0.035, 0);
  ribPath(g, L - t * 2.1, W - t * 2);
  g.restore();
  g.fillStyle = '#7f8a92';
  g.fill();
  g.strokeStyle = 'rgba(30,20,14,.45)';
  g.lineWidth = Math.max(0.5, L * 0.01);
  g.stroke();
  if (fine) {
    g.save();
    g.clip();
    g.strokeStyle = 'rgba(40,48,56,.35)';
    g.beginPath();
    for (let x = -0.4; x < 0.4; x += 0.07) {
      g.moveTo(x * L, -W / 2);
      g.lineTo(x * L, W / 2);
    }
    g.stroke();
    g.restore();
    // 浮筒高光與接縫
    g.strokeStyle = 'rgba(255,205,170,.6)';
    g.lineWidth = Math.max(0.6, t * 0.2);
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(-L * 0.37, s * (W / 2 - t * 0.42));
      g.lineTo(L * 0.18, s * (W / 2 - t * 0.42));
      g.quadraticCurveTo(L * 0.35, s * W * 0.38, L * 0.43, s * W * 0.18);
      g.stroke();
    }
    g.fillStyle = '#f3efe4';
    for (const x of [-0.24, 0.04]) for (const s of [-1, 1]) g.fillRect(x * L, s * (W / 2 - t / 2) - t / 2, L * 0.03, t);
    // 把手繩：沿浮筒外側一段一段垂下
    g.strokeStyle = '#f7e9b0';
    g.lineWidth = Math.max(0.5, L * 0.008);
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(-L * 0.36, s * W * 0.49);
      for (let i = 0; i < 5; i++) {
        const x = -L * 0.36 + i * L * 0.11;
        g.quadraticCurveTo(x + L * 0.055, s * W * 0.545, x + L * 0.11, s * W * 0.49);
      }
      g.stroke();
    }
    // 艉板、橫板座、燃油箱、艏繩
    g.fillStyle = '#39434b';
    g.fillRect(-L * 0.445, -W * 0.3, L * 0.03, W * 0.6);
    g.fillStyle = '#b9c2c8';
    g.fillRect(-L * 0.1, -W * 0.29, L * 0.055, W * 0.58);
    g.fillStyle = '#b3261e';
    scRR(g, -L * 0.395, W * 0.1, L * 0.085, W * 0.17, W * 0.03);
    g.fill();
    g.strokeStyle = '#efe6cf';
    g.beginPath();
    g.arc(L * 0.33, 0, W * 0.075, 0, TAU);
    g.stroke();
    if (O.dry) {
      // 收在艇裡的槳
      g.strokeStyle = '#d9c38c';
      g.lineWidth = Math.max(0.6, L * 0.012);
      g.beginPath();
      g.moveTo(-L * 0.3, -W * 0.16);
      g.lineTo(L * 0.22, -W * 0.1);
      g.stroke();
      g.fillStyle = '#e9b23a';
      g.fillRect(L * 0.18, -W * 0.15, L * 0.09, W * 0.09);
    }
  }
  const r = L * 0.054;
  // 救起的人躺在艇中間、裹保暖毯，頭朝艏
  if (O.pt) {
    g.fillStyle = '#d9b43c';
    scRR(g, -L * 0.13, -W * 0.13, L * 0.27, W * 0.26, W * 0.1);
    g.fill();
    g.fillStyle = '#c99a78';
    g.beginPath();
    g.arc(L * 0.175, 0, r * 0.75, 0, TAU);
    g.fill();
    g.fillStyle = '#2b211c';
    g.beginPath();
    g.arc(L * 0.19, 0, r * 0.62, -1.4, 1.4);
    g.fill();
  }
  /** 操舵手在艉部、另外兩員分坐左右前方 @type {Array<[number, number, number]>} */
  const seat = [
    [-0.32, -0.12, 0.12],
    [0.1, 0.2, O.pt ? -2.2 : 0.25],
    [0.2, -0.19, O.pt ? 2.6 : -0.2],
  ];
  for (let i = 0; i < Math.min(3, O.crew || 0); i++)
    boatCrew(g, seat[i][0] * L, seat[i][1] * W, r, seat[i][2], '#f2c230', i ? '#f4f4f0' : '#d23c2e');
  g.restore();
}
