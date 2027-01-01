// 民眾身上與手上帶的東西：包包、購物袋、飲料、機車安全帽、雨傘雨衣、毛毯、寵物籠，以及便帽與口罩
// 由編號決定，只影響畫面；人形本體在 tac-draw-civ.js，樓下的人帶什麼由 tacByCarry 決定
'use strict';

/** 畫在背後或肩上、手還是空著的東西 */
const CIV_STRAP = new Set(['pack', 'cross', 'blanket', 'poncho', 'cube']);
const CIV_BAG = ['#8b5e3c', '#1f2937', '#9f1239', '#c2a878', '#31527a', '#56633a'];
const CIV_SHOP = ['#f8fafc', '#e0574f', '#f2b53c', '#5aa469'];
const CIV_BLANKET = ['#8f4a4a', '#4f6f8f', '#a08a5c', '#6f7f5a'];
const CIV_HELM = ['#f1f5f9', '#1f2937', '#dc2626', '#f472b6', '#60a5fa', '#facc15'];
const CIV_UMB = ['#2b3a55', '#b9385a', '#3f7f6f', '#c9ced6', '#5a4a80', '#d9a12e'];
const CIV_PONCHO = ['#fde047', '#7dd3fc', '#f9a8d4', '#e2e8f0'];
const CIV_CAP = ['#1f2937', '#1e3a8a', '#991b1b', '#e7e5e4', '#3f6212', '#57534e'];

/** 沒有特別指定時帶什麼：多數人空手，學生揹書包，約兩成的人有背包或斜背包 @param {any} k civLook 的結果 @param {any} o tacCivFig 的參數 */
function civCarryOf(k, o) {
  if (o.carry !== undefined) return o.carry;
  if (k.cut === 'rider') return o.crouch || o.low || o.arms ? '' : 'cube';
  // 逃命、打架、抱頭，或已經拿著別的東西的人不畫
  if (o.crouch || o.low || o.arms || o.run || o.sick || o.aid || o.baby || o.gear || o.chair) return '';
  if (k.mil || k.old || k.wear || k.tod) return '';
  return k.teen ? 'pack' : k.sd % 5 === 2 ? (k.kid || k.sd % 2 ? 'pack' : 'cross') : '';
}
/** 便帽的顏色；大多數人沒戴 @param {any} k */
const civCapOf = (k) =>
  k.mil || k.vet || k.teen || k.wear || k.fixed || hsh(k.sd + 1, 331) > (k.fem ? 0.05 : 0.13) ? '' : CIV_CAP[k.sd % CIV_CAP.length]; // prettier-ignore
/** 有沒有戴口罩 @param {any} k */
const civMaskOn = (k) => !k.mil && !k.tod && !k.fixed && k.wear !== 'tank' && hsh(k.sd + 1, 332) < (k.cut === 'scrub' ? 1 : 0.1); // prettier-ignore

/**
 * 畫在身體後面、頭前面的東西
 * @param {CanvasRenderingContext2D} g @param {number} r @param {string} c @param {any} k @param {number} hx 右手的位置 @param {number} hy
 */
function civCarry(g, r, c, k, hx, hy) {
  if (!c) return;
  const { E, R, L } = tacPBrush(g, r),
    q = (/** @type {readonly string[]} */ a) => a[k.sd % a.length];
  hx /= r;
  hy /= r;
  if (c === 'pack') {
    const col = k.teen ? ['#1e3a5f', '#7f1d1d', '#334155', '#166534'][k.sd % 4] : CIV_TOP[(k.sd + 7) % CIV_TOP.length];
    for (const s of [-1, 1]) L([-0.5, s * 0.42, 0.3, s * 0.52], 0.13, col); // 肩帶
    R(-1.1, -0.52, 0.66, 1.04, 'rgba(0,0,0,.28)', 0.2);
    R(-1.08, -0.5, 0.62, 1, col, 0.2);
    R(-1.04, -0.32, 0.2, 0.64, 'rgba(0,0,0,.25)', 0.08);
    L([-0.7, -0.4, -0.7, 0.4], 0.05, 'rgba(255,255,255,.35)');
  } else if (c === 'cross') {
    const s = k.sd % 4 < 2 ? 1 : -1;
    L([0.5, -s * 0.5, -0.5, s * 0.55], 0.11, q(CIV_BAG));
    R(-0.62, s * 0.98 - 0.2, 0.74, 0.42, 'rgba(0,0,0,.3)', 0.12);
    R(-0.6, s * 0.98 - 0.2, 0.7, 0.38, q(CIV_BAG), 0.12);
    R(-0.5, s * 0.98 - 0.02, 0.5, 0.05, 'rgba(255,255,255,.4)', 0.02);
  } else if (c === 'cube') {
    // 外送保溫箱
    R(-1.56, -0.66, 1.2, 1.32, 'rgba(0,0,0,.3)', 0.1);
    R(-1.54, -0.64, 1.16, 1.28, k.coat, 0.1);
    R(-1.42, -0.52, 0.92, 1.04, 'rgba(255,255,255,.2)', 0.06);
    R(-1.1, -0.3, 0.3, 0.6, '#f8fafc', 0.04);
  } else if (c === 'tote' || c === 'valu') {
    // 手提包；逃出來的人抓著裝重要物品的大袋子
    const w = c === 'valu' ? 1.25 : 1;
    L([hx - 0.1, hy - 0.05, hx - 0.05, hy + 0.3], 0.09, 'rgba(0,0,0,.55)');
    R(hx - 0.42 * w, hy + 0.08, 0.84 * w, 0.4 * w, q(CIV_BAG), 0.1);
    R(hx - 0.34 * w, hy + 0.14, 0.68 * w, 0.13 * w, 'rgba(0,0,0,.35)', 0.05);
  } else if (c === 'shop') {
    R(hx - 0.34, hy + 0.06, 0.72, 0.46, 'rgba(0,0,0,.25)', 0.1);
    R(hx - 0.36, hy + 0.04, 0.7, 0.44, q(CIV_SHOP), 0.1);
    E(hx - 0.14, hy + 0.24, 0.15, 0.13, '#6fae4f'); // 青菜
    E(hx + 0.14, hy + 0.24, 0.13, 0.12, '#e8892f');
    L([hx - 0.2, hy + 0.06, hx + 0.16, hy + 0.06], 0.07, 'rgba(0,0,0,.35)');
  } else if (c === 'helm') {
    // 提在手上的機車安全帽
    E(hx + 0.02, hy + 0.3, 0.38, 0.33, 'rgba(0,0,0,.35)');
    E(hx, hy + 0.27, 0.37, 0.32, q(CIV_HELM));
    E(hx + 0.18, hy + 0.27, 0.16, 0.24, 'rgba(15,23,42,.75)');
    E(hx - 0.1, hy + 0.18, 0.12, 0.08, 'rgba(255,255,255,.5)');
  } else if (c === 'drink') {
    // 手搖飲
    E(hx + 0.17, hy - 0.04, 0.19, 0.19, '#f1e3cc');
    E(hx + 0.17, hy - 0.04, 0.12, 0.12, k.sd % 2 ? '#b9783f' : '#a7c26b');
    L([hx + 0.17, hy - 0.04, hx + 0.36, hy - 0.16], 0.09, '#e11d48');
  } else if (c === 'cat') {
    // 寵物外出籠：透氣窗裡看得到貓
    R(hx - 0.58, hy + 0.04, 1.16, 0.74, 'rgba(0,0,0,.3)', 0.14);
    R(hx - 0.6, hy, 1.14, 0.72, k.sd % 2 ? '#7c8ea3' : '#c48b9f', 0.14);
    R(hx - 0.46, hy + 0.14, 0.86, 0.44, '#1f2937', 0.08);
    E(hx - 0.12, hy + 0.36, 0.26, 0.15, k.sd % 3 ? '#d9924a' : '#e5e7eb');
    E(hx + 0.18, hy + 0.36, 0.13, 0.12, k.sd % 3 ? '#d9924a' : '#e5e7eb');
  } else if (c === 'pup') {
    // 抱在懷裡的小型犬
    const f = ['#e9d3b0', '#8a5a34', '#f4f1ea'][k.sd % 3];
    E(0.82, 0.12, 0.27, 0.42, 'rgba(0,0,0,.3)');
    E(0.8, 0.08, 0.25, 0.4, f);
    E(0.94, -0.3, 0.2, 0.19, f);
    for (const s of [-1, 1]) E(0.9 + s * 0.14, -0.28, 0.07, 0.12, '#5b3a22');
    E(1.03, -0.42, 0.05, 0.05, '#111827');
  } else if (c === 'blanket') {
    // 披著毛毯：蓋住兩肩與背
    const col = q(CIV_BLANKET);
    E(-0.16, 0, 0.94, 1.24, 'rgba(0,0,0,.35)');
    E(-0.18, 0, 0.9, 1.2, col);
    for (const y of [-0.72, -0.36, 0.36, 0.72])
      L([-0.82 + Math.abs(y) * 0.2, y, 0.42, y * 0.86], 0.07, 'rgba(255,255,255,.3)');
    L([0.66, -0.5, 0.2, -0.12, 0.2, 0.12, 0.66, 0.5], 0.1, 'rgba(0,0,0,.35)');
  } else if (c === 'poncho') {
    // 輕便雨衣：半透明、下襬寬大
    const col = q(CIV_PONCHO);
    g.save();
    g.globalAlpha *= 0.8;
    E(0, 0, 0.98, 1.34, col);
    g.restore();
    for (const a of [-0.9, -0.3, 0.3, 0.9])
      L([-0.1, a * 0.7, -0.82 + Math.abs(a) * 0.3, a * 1.1], 0.06, 'rgba(255,255,255,.6)');
    L([0.3, 0, 0.94, 0], 0.07, 'rgba(0,0,0,.25)');
  }
}

/** 頭上的東西：口罩、雨衣帽、安全帽、廚師帽 @param {CanvasRenderingContext2D} g @param {number} r @param {string} c @param {any} k */
function civTop(g, r, c, k) {
  const { E, L } = tacPBrush(g, r);
  if (civMaskOn(k)) {
    L([0.12, -0.44, 0.44, -0.24], 0.05, '#e5eef5');
    L([0.12, 0.44, 0.44, 0.24], 0.05, '#e5eef5');
    E(0.46, 0, 0.14, 0.27, ['#bfe3f5', '#f1f5f9', '#374151'][k.sd % 3]);
  }
  if (c === 'poncho') {
    const col = CIV_PONCHO[k.sd % CIV_PONCHO.length];
    E(-0.08, 0, 0.54, 0.54, col);
    E(-0.14, -0.12, 0.2, 0.14, 'rgba(255,255,255,.45)');
  } else if (k.cut === 'rider') {
    E(0.04, 0, 0.55, 0.53, CIV_HELM[k.sd % CIV_HELM.length]);
    E(0.38, 0, 0.2, 0.4, 'rgba(15,23,42,.8)');
    E(-0.1, -0.2, 0.2, 0.12, 'rgba(255,255,255,.5)');
  } else if (k.cut === 'cook') {
    E(-0.02, 0, 0.52, 0.52, '#cbd5e1');
    for (let i = 0; i < 6; i++)
      E(-0.02 + Math.cos(i * 1.047) * 0.27, Math.sin(i * 1.047) * 0.27, 0.25, 0.25, '#f8fafc');
    E(-0.02, 0, 0.2, 0.2, '#eef2f6');
  }
}
/** 撐開的雨傘：蓋在頭上、往手的那一側偏 @param {CanvasRenderingContext2D} g @param {number} r @param {number} sd */
function civUmbrella(g, r, sd) {
  const x = r * 0.12,
    y = r * 0.22,
    R = r * 1.68,
    col = CIV_UMB[sd % CIV_UMB.length];
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785,
      b = a + 0.393;
    if (!i) g.moveTo(x + Math.cos(a) * R, y + Math.sin(a) * R);
    g.quadraticCurveTo(x + Math.cos(b) * R * 0.93, y + Math.sin(b) * R * 0.93, x + Math.cos(a + 0.785) * R, y + Math.sin(a + 0.785) * R); // prettier-ignore
  }
  g.closePath();
  g.fillStyle = col;
  // 稍微透明，看得出傘下有人
  g.save();
  g.globalAlpha *= 0.82;
  g.fill();
  g.restore();
  g.strokeStyle = 'rgba(0,0,0,.35)';
  g.lineWidth = Math.max(0.5, r * 0.07);
  g.stroke();
  // 受光面與傘骨
  g.fillStyle = 'rgba(255,255,255,.14)';
  g.beginPath();
  g.moveTo(x, y);
  g.arc(x, y, R * 0.92, Math.PI, Math.PI * 1.75);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.35)';
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(i * 0.785) * R, y + Math.sin(i * 0.785) * R);
  }
  g.stroke();
  g.fillStyle = '#e5e7eb';
  g.beginPath();
  g.arc(x, y, r * 0.1, 0, TAU);
  g.fill();
}

/**
 * 在樓下或路邊的人帶著什麼、擺什麼姿勢；同一個人從頭到尾都一樣
 * @param {any} B @param {any} p @param {any} w tacByWho 的結果 @param {boolean} wk 走路中
 * @returns {{ carry: string, arms: string }}
 */
function tacByHold(B, p, w, wk) {
  const H = (/** @type {number} */ n) => hsh(p.seed, 890 + n),
    wx = sirenWx(),
    r = H(0),
    own = p.hh >= 0 || !!p.pk; // 從屋裡出來的人
  let carry = '';
  if (w.baby || w.aid) return { carry, arms: '' };
  if (p.kid) return { carry: wx && r < 0.6 ? 'poncho' : '', arms: '' };
  if (wx && r < 0.75) carry = r < (wx.wind ? 0.1 : 0.32) ? 'umb' : 'poncho';
  else if (own && (w.wear === 'pj' || w.wear === 'robe' || w.wear === 'gown' || w.wear === 'tank') && H(1) < 0.4)
    carry = 'blanket';
  else if (own) carry = r < 0.1 ? 'cat' : r < 0.17 ? 'pup' : r < 0.34 ? 'valu' : '';
  else carry = r < 0.14 ? 'shop' : r < 0.26 ? 'drink' : r < 0.42 ? 'helm' : r < 0.54 ? 'tote' : '';
  if (carry === 'pup') return { carry, arms: 'cradle' };
  if (carry === 'umb' || carry === 'drink') return { carry, arms: 'sip' };
  // 手上提著東西的人，另一隻手還能指
  const hand = carry && !CIV_STRAP.has(carry);
  if (wk || p.old || hand) return { carry, arms: '' };
  const arms = ['', 'film', 'point', 'cross', 'phone', 'hip', 'film', 'worry'][Math.floor(H(2) * 8)];
  // 沒帶東西就交給 tacCivFig 決定背包
  return carry ? { carry, arms } : { carry: arms ? '' : /** @type {any} */ (undefined), arms };
}
