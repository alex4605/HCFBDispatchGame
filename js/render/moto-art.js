// 機車俯視圖：臺灣常見的速克達。車頭朝 +x、原點在車中央，只負責畫，不讀模擬狀態
// 街上行駛、路邊停放、騎樓、機車行、渡輪、警用機車與車禍倒地的機車都用這一份；縮得很小時自動略過細節
'use strict';

/** 螢幕上的車長（px）以上才畫的細節：trim 飾條與踏板紋、把手後照鏡；small 以下只剩輪廓 */
const MOTO_LOD = { trim: 30, small: 13 };
/** 實車尺寸（公尺）：車長、兩側後照鏡外緣的寬度 */
const MOTO_M = { L: 1.9, W: 0.8 };
/** 民用機車的車色 */
const MOTO_COL = ['#e4e7ea', '#9aa3ad', '#4a515b', '#2f5f9e', '#b03a34', '#7fb5a4', '#d8c9a0', '#5d6f84'];
const MOTO_HELMET = ['#e8e8e4', '#c9402f', '#3a3f47', '#e0b840', '#6f9fc8', '#d98aa0'];
const MOTO_JACKET = ['#45566b', '#7b3f3a', '#5e6b52', '#8a8f96', '#33383f', '#a8894e'];

/** 目前畫布放大幾倍（鏡頭拉近時補上細節） @param {CanvasRenderingContext2D} g */
function motoZoom(g) {
  const m = g.getTransform && g.getTransform();
  return m ? Math.hypot(m.a, m.b) || 1 : 1;
}
/** 由編號取固定的 0～1 @param {number} id @param {number} n */
const motoH = (id, n) => hsh(id | 0, 3100 + n);
/** 依編號取民用車色 @param {number} id */
const motoCol = (id) => MOTO_COL[Math.floor(motoH(id, 0) * MOTO_COL.length)];

/** @param {CanvasRenderingContext2D} g @param {string} col */
function motoRR(g, x, y, w, h, r, col) {
  scRR(g, x, y, w, h, Math.min(r, w / 2, h / 2));
  g.fillStyle = col;
  g.fill();
}
/** @param {CanvasRenderingContext2D} g @param {number[][]} p @param {string} col @param {number} w */
function motoLine(g, p, col, w) {
  g.strokeStyle = col;
  g.lineWidth = w;
  g.beginPath();
  p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
  g.stroke();
}
/** @param {CanvasRenderingContext2D} g @param {string} col */
function motoO(g, x, y, rx, ry, col) {
  g.fillStyle = col;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, TAU);
  g.fill();
}

/** 後車殼：尾端收窄、坐墊下最寬、接踏板處再收 @param {CanvasRenderingContext2D} g */
function motoShellPath(g) {
  g.beginPath();
  g.moveTo(-0.83, -0.06);
  g.bezierCurveTo(-0.78, -0.16, -0.55, -0.2, -0.34, -0.205);
  g.bezierCurveTo(-0.14, -0.205, -0.02, -0.17, 0.04, -0.11);
  g.lineTo(0.04, 0.11);
  g.bezierCurveTo(-0.02, 0.17, -0.14, 0.205, -0.34, 0.205);
  g.bezierCurveTo(-0.55, 0.2, -0.78, 0.16, -0.83, 0.06);
  g.closePath();
}
/** 前擋板與車頭：擋板在腿前最寬，往前收成圓鼻 @param {CanvasRenderingContext2D} g */
function motoNosePath(g) {
  g.beginPath();
  g.moveTo(0.31, -0.2);
  g.quadraticCurveTo(0.36, -0.245, 0.43, -0.215);
  g.bezierCurveTo(0.58, -0.17, 0.72, -0.1, 0.74, 0);
  g.bezierCurveTo(0.72, 0.1, 0.58, 0.17, 0.43, 0.215);
  g.quadraticCurveTo(0.36, 0.245, 0.31, 0.2);
  g.closePath();
}

/** 前輪與土除：跟著龍頭轉 @param {CanvasRenderingContext2D} g @param {string} col @param {number} st */
function motoFrontWheel(g, col, st) {
  g.save();
  g.translate(0.5, 0);
  g.rotate(st);
  motoRR(g, 0, -0.055, 0.45, 0.11, 0.05, '#14161a');
  motoRR(g, 0.02, -0.075, 0.33, 0.15, 0.07, col);
  g.restore();
}
/** 龍頭：把手、煞車拉桿、後照鏡、儀表與頭燈 @param {CanvasRenderingContext2D} g @param {string} col @param {number} st @param {boolean} trim @param {boolean} [lit] */
function motoBars(g, col, st, trim, lit) {
  g.save();
  g.translate(0.42, 0);
  g.rotate(st);
  g.lineCap = 'round';
  for (const s of [-1, 1]) {
    if (trim) {
      motoLine(g, [[0.02, s * 0.17], [0.1, s * 0.33]], '#5b626c', 0.025); // prettier-ignore
      motoLine(g, [[0.03, s * 0.2], [-0.01, s * 0.34]], '#b9c0c8', 0.022); // prettier-ignore
      motoO(g, 0.1, s * 0.345, 0.036, 0.062, '#23272d');
      motoO(g, 0.088, s * 0.345, 0.02, 0.045, '#a9c0d2');
    }
    motoLine(g, [[0.0, s * 0.12], [-0.05, s * 0.23]], '#7b838d', 0.045); // prettier-ignore
    motoLine(g, [[-0.05, s * 0.23], [-0.085, s * 0.34]], '#15171b', 0.062); // prettier-ignore
  }
  g.lineCap = 'butt';
  // 把手蓋、儀表、頭燈
  g.beginPath();
  g.moveTo(-0.07, -0.09);
  g.quadraticCurveTo(0.0, -0.18, 0.08, -0.12);
  g.quadraticCurveTo(0.15, -0.06, 0.15, 0);
  g.quadraticCurveTo(0.15, 0.06, 0.08, 0.12);
  g.quadraticCurveTo(0.0, 0.18, -0.07, 0.09);
  g.closePath();
  g.fillStyle = col;
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.4)';
  g.lineWidth = 0.02;
  g.stroke();
  if (trim) motoRR(g, -0.055, -0.065, 0.075, 0.13, 0.03, '#1d242c');
  motoO(g, 0.115, 0, 0.032, 0.07, lit ? '#fff6d0' : '#dfe6ea');
  g.restore();
}

/** 騎士：腳踩踏板、手扶把手、安全帽 @param {CanvasRenderingContext2D} g @param {number} id @param {number} st @param {boolean} trim */
function motoRider(g, id, st, trim) {
  const jk = MOTO_JACKET[Math.floor(motoH(id, 4) * MOTO_JACKET.length)],
    hat = MOTO_HELMET[Math.floor(motoH(id, 5) * MOTO_HELMET.length)],
    leg = motoH(id, 6) < 0.5 ? '#2c3440' : '#4b4a46';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const s of [-1, 1]) {
    motoLine(g, [[-0.2, s * 0.1], [0.14, s * 0.185], [0.2, s * 0.13]], leg, 0.13); // prettier-ignore
    // 龍頭轉多少，握把就跟著到哪裡
    const hx = 0.42 - 0.065 * Math.cos(st) - s * 0.29 * Math.sin(st),
      hy = s * 0.29 * Math.cos(st) - 0.065 * Math.sin(st);
    motoLine(g, [[-0.12, s * 0.19], [0.1, s * 0.285], [hx, hy]], jk, 0.105); // prettier-ignore
    motoO(g, hx, hy, 0.045, 0.045, '#d2a582');
  }
  g.lineCap = 'butt';
  motoO(g, -0.17, 0, 0.15, 0.235, jk);
  if (trim) motoO(g, -0.21, 0, 0.07, 0.17, 'rgba(255,255,255,.12)');
  motoO(g, -0.06, 0, 0.145, 0.13, hat);
  if (!trim) return;
  g.fillStyle = 'rgba(18,24,32,.85)'; // 鏡片
  g.beginPath();
  g.arc(-0.06, 0, 0.128, -0.75, 0.75);
  g.arc(-0.09, 0, 0.1, 0.6, -0.6, true);
  g.fill();
  motoO(g, -0.1, -0.04, 0.05, 0.035, 'rgba(255,255,255,.4)');
}

/** 車尾的東西：置物箱、外送箱或後扶手 @param {CanvasRenderingContext2D} g @param {string} k @param {boolean} trim */
function motoTail(g, k, trim) {
  if (k === 'food') {
    motoRR(g, -0.98, -0.23, 0.46, 0.46, 0.05, '#d9692c');
    motoLine(g, [[-0.94, -0.19], [-0.56, -0.19], [-0.56, 0.19], [-0.94, 0.19], [-0.94, -0.19]], 'rgba(60,20,0,.45)', 0.022); // prettier-ignore
    if (trim) motoRR(g, -0.79, -0.19, 0.06, 0.38, 0.01, '#f0e7d8');
  } else if (k === 'box') {
    motoRR(g, -0.95, -0.19, 0.34, 0.38, 0.1, '#2e333a');
    motoRR(g, -0.91, -0.15, 0.25, 0.3, 0.08, '#454c55');
    if (trim) motoRR(g, -0.945, -0.1, 0.035, 0.2, 0.015, '#a8322a');
  } else if (trim) {
    g.strokeStyle = '#a9b0b8';
    g.lineWidth = 0.03;
    g.beginPath();
    g.moveTo(-0.55, -0.15);
    g.bezierCurveTo(-0.72, -0.16, -0.84, -0.12, -0.84, 0);
    g.bezierCurveTo(-0.84, 0.12, -0.72, 0.16, -0.55, 0.15);
    g.stroke();
  }
}

/** 燒過的機車：塑膠車殼燒光，剩車架、引擎、輪框與一圈灰燼 @param {CanvasRenderingContext2D} g @param {number} st */
function motoBurnt(g, st) {
  motoO(g, -0.05, 0.02, 0.95, 0.3, 'rgba(10,8,7,.55)');
  motoO(g, -0.3, 0.04, 0.42, 0.2, 'rgba(120,114,106,.28)');
  motoRR(g, -0.9, -0.035, 0.36, 0.07, 0.03, '#6b645c');
  g.lineCap = 'round';
  motoLine(g, [[-0.78, -0.1], [-0.2, -0.13], [0.02, -0.07], [0.46, 0]], '#4a3b31', 0.05); // prettier-ignore
  motoLine(g, [[-0.78, 0.1], [-0.2, 0.13], [0.02, 0.07], [0.46, 0]], '#4a3b31', 0.05); // prettier-ignore
  motoLine(g, [[-0.6, -0.11], [-0.6, 0.11]], '#3b302a', 0.04); // prettier-ignore
  motoRR(g, -0.52, -0.09, 0.28, 0.2, 0.05, '#57504a');
  motoO(g, -0.36, 0.02, 0.06, 0.05, '#857d73');
  g.save();
  g.translate(0.46, 0);
  g.rotate(st);
  motoRR(g, 0.08, -0.035, 0.36, 0.07, 0.03, '#6b645c');
  motoLine(g, [[-0.08, -0.31], [0.02, 0], [-0.08, 0.31]], '#5d5148', 0.04); // prettier-ignore
  g.restore();
  g.lineCap = 'butt';
}

/**
 * 立著的機車（俯視）
 * @param {CanvasRenderingContext2D} g @param {number} len 車長 px @param {number} wid 後照鏡外緣寬 px（比例差太多時會夾住，車不會變形）
 * @param {{id?:number, col?:string, ride?:boolean, brake?:boolean, night?:boolean, burn?:boolean, steer?:number, tail?:string, police?:boolean, lid?:boolean}} o
 *   id 決定配色與配備；ride 有騎士；steer 龍頭角度，沒給時停著的車會隨機往左打；lid 安全帽放在坐墊上
 */
function motoArt(g, len, wid, o) {
  const id = o.id || 0,
    sx = len / MOTO_M.L,
    sy = Math.min(sx * 1.25, Math.max(sx * 0.85, wid / MOTO_M.W)),
    st = o.steer ?? (o.ride || motoH(id, 1) < 0.45 ? 0 : -0.5),
    px = len * motoZoom(g),
    trim = px >= MOTO_LOD.trim,
    col = o.police ? '#f4f6f8' : o.col || motoCol(id);
  g.save();
  g.scale(sx, sy);
  if (o.burn) {
    motoBurnt(g, st);
    g.restore();
    return;
  }
  motoRR(g, -0.84, -0.13, 1.72, 0.42, 0.16, 'rgba(0,0,0,.34)');
  if (px < MOTO_LOD.small) {
    // 很小：輪子、車殼、坐墊、把手
    motoRR(g, -0.94, -0.07, 1.88, 0.14, 0.05, '#14161a');
    motoRR(g, -0.82, -0.2, 0.86, 0.4, 0.14, col);
    motoRR(g, 0.3, -0.2, 0.42, 0.4, 0.16, col);
    motoRR(g, -0.64, -0.12, 0.62, 0.24, 0.08, '#23262b');
    motoRR(g, 0.34, -0.36, 0.08, 0.72, 0.03, '#23262b');
    if (o.ride) motoRider(g, id, 0, false);
    g.restore();
    return;
  }
  g.lineJoin = 'round';
  // 輪子、排氣管、車牌
  motoRR(g, -0.94, -0.06, 0.42, 0.12, 0.05, '#14161a');
  motoFrontWheel(g, col, st);
  if (trim) {
    motoRR(g, -0.82, 0.17, 0.42, 0.085, 0.04, '#7d858e');
    motoRR(g, -0.82, 0.18, 0.07, 0.065, 0.03, '#2a2d31');
    motoRR(g, -0.92, -0.09, 0.05, 0.18, 0.01, '#f0f1ee');
  }
  // 平踏板：兩側露出車身色的邊
  motoRR(g, -0.02, -0.185, 0.42, 0.37, 0.05, col);
  motoRR(g, -0.02, -0.155, 0.4, 0.31, 0.04, '#33383f');
  if (trim && !o.ride)
    for (let i = 0; i < 4; i++) motoRR(g, 0.08 + i * 0.055, -0.125, 0.018, 0.25, 0.005, 'rgba(190,198,208,.35)');
  // 尾燈、後車殼
  motoRR(g, -0.87, -0.1, 0.09, 0.2, 0.03, o.brake ? '#ff4438' : '#9c2620');
  motoShellPath(g);
  g.fillStyle = col;
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.45)';
  g.lineWidth = 0.022;
  g.stroke();
  if (trim) {
    g.lineCap = 'round';
    const sc = o.police ? '#1d4ed8' : motoH(id, 2) < 0.35 ? 'rgba(20,24,30,.55)' : 'rgba(255,255,255,.3)';
    for (const s of [-1, 1]) motoLine(g, [[-0.68, s * 0.145], [-0.34, s * 0.175], [-0.1, s * 0.16]], sc, o.police ? 0.045 : 0.026); // prettier-ignore
    g.lineCap = 'butt';
  }
  // 坐墊：前窄後寬，騎士與後座之間有一階
  g.beginPath();
  g.moveTo(0.02, -0.07);
  g.quadraticCurveTo(-0.14, -0.135, -0.34, -0.135);
  g.quadraticCurveTo(-0.58, -0.135, -0.66, -0.07);
  g.quadraticCurveTo(-0.69, 0, -0.66, 0.07);
  g.quadraticCurveTo(-0.58, 0.135, -0.34, 0.135);
  g.quadraticCurveTo(-0.14, 0.135, 0.02, 0.07);
  g.closePath();
  g.fillStyle = motoH(id, 3) < 0.2 && !o.police ? '#5a4032' : '#22252a';
  g.fill();
  if (trim && !o.ride) {
    motoO(g, -0.2, -0.045, 0.13, 0.03, 'rgba(255,255,255,.13)');
    g.strokeStyle = 'rgba(255,255,255,.2)';
    g.lineWidth = 0.018;
    g.beginPath();
    g.arc(-0.56, 0, 0.19, -0.7, 0.7);
    g.stroke();
  }
  // 車尾置物箱
  if (!o.police) {
    const t = motoH(id, 7);
    motoTail(g, o.tail ?? (o.ride && t < 0.18 ? 'food' : t > 0.72 ? 'box' : ''), trim);
  }
  // 車頭：擋板、方向燈、龍頭
  motoNosePath(g);
  g.fillStyle = col;
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.45)';
  g.lineWidth = 0.022;
  g.stroke();
  if (trim) {
    for (const s of [-1, 1]) motoO(g, 0.57, s * 0.13, 0.05, 0.025, '#e8a53a');
    if (o.police) motoRR(g, 0.57, -0.035, 0.15, 0.07, 0.02, '#1d4ed8');
    else motoLine(g, [[0.6, 0], [0.71, 0]], 'rgba(0,0,0,.3)', 0.02); // prettier-ignore
  }
  motoBars(g, col, st, trim, o.night);
  if (o.ride) motoRider(g, id, st, trim);
  else if (o.lid ?? (!o.police && motoH(id, 8) < 0.22)) {
    motoO(g, -0.13, 0, 0.135, 0.12, MOTO_HELMET[Math.floor(motoH(id, 5) * MOTO_HELMET.length)]);
    motoO(g, -0.17, -0.035, 0.05, 0.035, 'rgba(255,255,255,.4)');
  }
  if (o.night && o.ride) {
    const gr = g.createLinearGradient(0.6, 0, 2.6, 0);
    gr.addColorStop(0, 'rgba(255,244,200,.3)');
    gr.addColorStop(1, 'rgba(255,244,200,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(0.58, -0.08);
    g.lineTo(2.6, -0.6);
    g.lineTo(2.6, 0.6);
    g.lineTo(0.58, 0.08);
    g.closePath();
    g.fill();
  }
  g.restore();
}

/**
 * 倒在地上的機車：從上面看到的是車的側面，輪子在 +y、坐墊在 −y
 * @param {CanvasRenderingContext2D} g @param {number} len 車長 px @param {{id?:number, col?:string, burn?:boolean}} o
 */
function motoDown(g, len, o) {
  const col = o.burn ? '#2c2522' : o.col || motoCol(o.id || 0),
    k = (c) => (o.burn ? '#1c1714' : c);
  g.save();
  g.scale(len / MOTO_M.L, len / MOTO_M.L);
  g.lineJoin = 'round';
  motoO(g, 0, 0.1, 0.92, 0.4, 'rgba(0,0,0,.3)');
  // 輪子：看得到胎、輪框與碟盤
  for (const x of [-0.62, 0.68]) {
    motoO(g, x, 0.28, 0.23, 0.23, '#15171a');
    motoO(g, x, 0.28, 0.14, 0.14, k('#9aa1a9'));
    motoO(g, x, 0.28, 0.1, 0.1, k('#4a5058'));
    motoO(g, x, 0.28, 0.035, 0.035, k('#c5cbd1'));
  }
  // 引擎、排氣管、車底
  motoRR(g, -0.52, 0.1, 0.42, 0.2, 0.06, k('#3c4148'));
  motoRR(g, -0.86, 0.17, 0.46, 0.1, 0.05, k('#8b939c'));
  motoRR(g, -0.14, 0.17, 0.56, 0.1, 0.03, k('#30343a'));
  // 後車殼
  g.beginPath();
  g.moveTo(-0.88, -0.14);
  g.quadraticCurveTo(-0.5, -0.24, -0.06, -0.14);
  g.quadraticCurveTo(0.02, 0.02, -0.02, 0.19);
  g.lineTo(-0.36, 0.14);
  g.quadraticCurveTo(-0.62, -0.02, -0.86, 0.02);
  g.closePath();
  g.fillStyle = col;
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.45)';
  g.lineWidth = 0.022;
  g.stroke();
  motoRR(g, -0.91, -0.13, 0.07, 0.12, 0.02, k('#a8322a'));
  // 坐墊
  g.beginPath();
  g.moveTo(-0.84, -0.17);
  g.quadraticCurveTo(-0.7, -0.33, -0.44, -0.29);
  g.quadraticCurveTo(-0.2, -0.28, -0.02, -0.17);
  g.quadraticCurveTo(-0.4, -0.23, -0.84, -0.17);
  g.closePath();
  g.fillStyle = k('#22252a');
  g.fill();
  // 前擋板、前叉、土除
  motoLine(g, [[0.5, -0.1], [0.66, 0.26]], k('#7b838d'), 0.05); // prettier-ignore
  g.beginPath();
  g.moveTo(0.3, 0.2);
  g.quadraticCurveTo(0.4, -0.1, 0.38, -0.4);
  g.quadraticCurveTo(0.56, -0.42, 0.58, -0.2);
  g.quadraticCurveTo(0.6, 0.04, 0.42, 0.24);
  g.closePath();
  g.fillStyle = col;
  g.fill();
  g.stroke();
  g.strokeStyle = col;
  g.lineWidth = 0.07;
  g.beginPath();
  g.arc(0.68, 0.28, 0.24, -2.5, -0.5);
  g.stroke();
  // 把手、頭燈、後照鏡
  g.lineCap = 'round';
  motoLine(g, [[0.42, -0.4], [0.26, -0.47]], k('#15171b'), 0.065); // prettier-ignore
  motoLine(g, [[0.44, -0.42], [0.42, -0.6]], k('#5b626c'), 0.025); // prettier-ignore
  g.lineCap = 'butt';
  motoO(g, 0.41, -0.63, 0.07, 0.045, k('#23272d'));
  motoO(g, 0.54, -0.34, 0.035, 0.07, k('#f2ecd0'));
  g.restore();
}
/** 立著的機車，指定位置與車頭方向 @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} a @param {number} len @param {Parameters<typeof motoArt>[3]} o */
function motoAt(g, x, y, a, len, o) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  motoArt(g, len, (len * MOTO_M.W) / MOTO_M.L, o);
  g.restore();
}
