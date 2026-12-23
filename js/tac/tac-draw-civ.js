// 民眾俯視人形（不戴頭盔的人都用這一套）：外觀由編號決定，站著、坐著、走路與手持物；躺著的人在 tac-draw-lying.js
// 戰術現場、醫院俯視圖、分隊訪客與歷史性案件的站點共用；只讀不寫，也不用模擬亂數
'use strict';

const CIV_SKIN = ['#ecc9ae', '#e3b896', '#d6a47f', '#c08c66'];
const CIV_HAIR = ['#1f1b18', '#332820', '#4a3527', '#6b4a33', '#141212'];
const CIV_GRAY = ['#d6d3d1', '#a8a29e', '#e7e5e4'];
const CIV_TOP = ['#5b8fb9', '#c97a63', '#5f9e86', '#c29a4b', '#8d74a8', '#e5e7eb', '#475569', '#b45d7a', '#3f6f5f', '#d9d2c0', '#7a8b3f', '#9a4a3f']; // prettier-ignore
const CIV_PANT = ['#334155', '#3f3f46', '#475569', '#2e3440', '#5b5344', '#7c8797'];
/** 上衣款式：短袖、橫條短袖、帽 T、襯衫、格紋襯衫、敞開的外套 */
const CIV_CUT = ['tee', 'stripe', 'hood', 'shirt', 'plaid', 'open'];
/** 沒穿裝備的軍人：陸軍與陸戰隊為綠色系數位迷彩，海軍為藍灰色 @type {Record<string, { tee: string, cap: string, pal: string[] }>} */
const CIV_MIL = {
  army: { tee: '#4b5a35', cap: '#4c5e34', pal: ['#5f7440', '#3d4c29', '#7d734c', '#2b3222', '#4c5e34'] },
  navy: { tee: '#27405f', cap: '#2f4a6b', pal: ['#4a6b8c', '#2b4763', '#8fa3b5', '#1d3047', '#3c5a78'] },
};

/**
 * 一位民眾的外觀：由編號決定，同一個人每次都長一樣
 * @param {number} seed @param {any} [o] 可指定 coat、pant、skin、hair、hs、old、kid、mil
 */
function civLook(seed, o = {}) {
  const sd = Math.abs(seed | 0),
    q = (/** @type {number} */ k, /** @type {readonly any[]} */ a) => a[Math.floor(hsh(sd + 1, 300 + k) * a.length)],
    mil = CIV_MIL[o.mil],
    old = !!o.old || (!mil && !o.kid && o.old === undefined && hsh(sd + 1, 311) < 0.2),
    fem = hsh(sd + 1, 312) < (mil ? 0.15 : 0.5);
  const hs = mil
    ? fem
      ? 'bun'
      : 'buzz'
    : o.hs || (old ? q(3, fem ? ['curl', 'bun'] : ['bald', 'short']) : q(3, fem ? ['long', 'pony', 'bob', 'bun'] : ['short', 'part', 'short', 'buzz'])); // prettier-ignore
  return {
    sd,
    mil,
    old,
    fem,
    hs,
    kid: !!o.kid,
    skin: o.skin || q(0, CIV_SKIN),
    hair: o.hair || (old ? q(1, CIV_GRAY) : q(1, CIV_HAIR)),
    coat: mil ? mil.pal[0] : o.coat || q(2, CIV_TOP),
    pant: mil ? mil.pal[1] : o.pant || q(4, CIV_PANT),
    cut: mil ? 'mil' : o.cut || q(5, CIV_CUT),
    glass: !mil && hsh(sd + 1, 313) < 0.28,
  };
}

/** 頭：耳朵、鼻尖、髮型與髮流；面向 +x，中心在 (cx, 0) @param {CanvasRenderingContext2D} g @param {number} r @param {any} k civLook 的結果 @param {number} [cx] @param {string} [cap] 小帽顏色 */
function civHead(g, r, k, cx = r * 0.06, cap = '') {
  const el = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, /** @type {number} */ b, /** @type {string} */ c) => { g.fillStyle = c; g.beginPath(); g.ellipse(cx + x * r, y * r, a * r, b * r, 0, 0, TAU); g.fill(); }; // prettier-ignore
  const { hs, hair, skin } = k;
  // 後方的頭髮：披肩、馬尾、包頭
  if (hs === 'long') el(-0.3, 0, 0.46, 0.58, hair);
  else if (hs === 'pony') el(-0.66, 0, 0.3, 0.15, hair);
  else if (hs === 'bun') el(-0.55, 0, 0.21, 0.23, hair);
  // 耳朵、臉與鼻尖
  if (hs !== 'long' && hs !== 'bob') {
    el(0.04, -0.47, 0.11, 0.08, skin);
    el(0.04, 0.47, 0.11, 0.08, skin);
  }
  el(0.05, 0, 0.47, 0.44, skin);
  el(0.5, 0, 0.08, 0.07, skin);
  if (k.glass && !cap) {
    g.strokeStyle = 'rgba(15,23,42,.85)';
    g.lineWidth = r * 0.09;
    g.beginPath();
    g.moveTo(cx + r * 0.1, -r * 0.43);
    g.lineTo(cx + r * 0.45, -r * 0.24);
    g.lineTo(cx + r * 0.45, r * 0.24);
    g.lineTo(cx + r * 0.1, r * 0.43);
    g.stroke();
  }
  if (cap) {
    // 小帽：帽簷朝前
    el(0.4, 0, 0.3, 0.3, 'rgba(0,0,0,.35)');
    el(0.36, 0, 0.3, 0.29, cap);
    el(-0.03, 0, 0.47, 0.45, cap);
    el(-0.05, 0, 0.3, 0.29, 'rgba(255,255,255,.12)');
    return;
  }
  if (hs === 'bald') {
    // 頭頂稀疏，只剩後腦一圈
    g.fillStyle = hair;
    g.beginPath();
    g.arc(cx, 0, r * 0.47, Math.PI * 0.48, Math.PI * 1.52);
    g.arc(cx + r * 0.06, 0, r * 0.31, Math.PI * 1.5, Math.PI * 0.5, true);
    g.closePath();
    g.fill();
    el(0.02, -0.1, 0.1, 0.08, 'rgba(255,255,255,.3)');
    return;
  }
  if (hs === 'buzz') {
    // 平頭：看得到頭皮
    el(-0.05, 0, 0.43, 0.43, hair);
    g.save();
    g.globalAlpha *= 0.3;
    el(-0.02, 0, 0.27, 0.27, skin);
    g.restore();
    return;
  }
  if (hs === 'curl') {
    for (let i = 0; i < 8; i++) el(-0.06 + Math.cos(i * 0.785) * 0.3, Math.sin(i * 0.785) * 0.32, 0.18, 0.18, hair);
    el(-0.06, 0, 0.3, 0.32, hair);
    el(-0.12, -0.12, 0.12, 0.1, 'rgba(255,255,255,.28)');
    return;
  }
  el(-0.06, 0, 0.44, hs === 'bob' ? 0.52 : 0.46, hair);
  // 髮線與光澤
  g.strokeStyle = 'rgba(255,255,255,.2)';
  g.lineWidth = r * 0.08;
  g.beginPath();
  if (hs === 'part') {
    g.moveTo(cx + r * 0.3, -r * 0.16);
    g.lineTo(cx - r * 0.3, -r * 0.18);
  } else if (hs === 'short') g.arc(cx - r * 0.08, 0, r * 0.26, Math.PI * 1.05, Math.PI * 1.6);
  else {
    g.moveTo(cx + r * 0.32, 0);
    g.lineTo(cx - r * 0.42, 0);
  }
  g.stroke();
}

/** 上衣的款式（先裁切在軀幹範圍內） @param {CanvasRenderingContext2D} g @param {number} r @param {any} k @param {number} [z] 軀幹放大倍率 */
function civCloth(g, r, k, z = 1) {
  const R = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {string} */ c) => { g.fillStyle = c; g.fillRect(x * r, y * r, w * r, h * r); }; // prettier-ignore
  tacPClip(
    g,
    r,
    () => {
      if (k.cut === 'mil') tacPCamo(g, -r, -r * 1.2, r * 2, r * 2.4, k.mil.pal, r * 0.28);
      else if (k.cut === 'stripe')
        for (let i = -4; i < 5; i += 2) R(-1, i * 0.27 - 0.13, 2, 0.24, 'rgba(255,255,255,.42)');
      else if (k.cut === 'plaid') {
        for (let i = -3; i < 4; i++) R(-1, i * 0.36 - 0.06, 2, 0.12, 'rgba(0,0,0,.26)');
        for (let i = -2; i < 3; i++) R(i * 0.34 - 0.05, -1.2, 0.1, 2.4, 'rgba(255,255,255,.3)');
      } else if (k.cut === 'open') {
        // 外套敞開，露出裡面的淺色上衣
        R(0.12, -0.3, 0.8, 0.6, '#e9e4d8');
        R(0.1, -0.36, 0.8, 0.08, 'rgba(0,0,0,.3)');
        R(0.1, 0.28, 0.8, 0.08, 'rgba(0,0,0,.3)');
      } else if (k.cut === 'shirt') {
        R(0.2, -0.05, 0.7, 0.1, 'rgba(255,255,255,.55)');
        R(0.3, 0.34, 0.24, 0.3, 'rgba(0,0,0,.16)');
      }
      // 肩膀受光、背側較暗
      R(-1, -1.2, 0.5, 2.4, 'rgba(0,0,0,.13)');
    },
    z,
  );
  if (k.cut === 'hood') {
    g.fillStyle = 'rgba(0,0,0,.24)';
    g.beginPath();
    g.ellipse(-r * 0.44, 0, r * 0.32, r * 0.52, 0, 0, TAU);
    g.fill();
    return;
  }
  g.strokeStyle = k.cut === 'shirt' || k.cut === 'plaid' ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.26)';
  g.lineWidth = r * 0.1;
  g.beginPath();
  g.arc(r * 0.08, 0, r * 0.6, Math.PI * 0.62, Math.PI * 1.38);
  g.stroke();
}

/** 手臂姿勢：兩手的終點（左、右），單位為 r @param {any} o @param {number} T @param {number} sd @returns {number[]} */
function civArms(o, T, sd) {
  const ar = o.arms || '',
    wk = o.walk || 0;
  if (ar === 'wave') return [1.25, Math.sin(T * 10 + sd) * 0.55 - 0.75, 0.85, 0.75];
  if (ar === 'both') return [0.95, -1.05 + Math.sin(T * 9 + sd) * 0.25, 0.95, 1.05 - Math.sin(T * 9 + sd) * 0.25];
  if (ar === 'point') return [1.75, -0.15, -0.1, 1.05];
  if (ar === 'lecture') {
    const w = Math.sin(T * 7 + sd) * 0.35;
    return [1.3 + w, w * 0.4 - 0.35, 1.05 - w, 0.55];
  }
  if (ar === 'open') return [1.15, -0.75, 1.15, 0.75];
  if (ar === 'headhold') return [0.35, -0.42, 0.35, 0.42];
  if (ar === 'crouch') return [0.72, -0.48, 0.72, 0.48];
  if (ar === 'lap') return [0.8, -0.26, 0.8, 0.26];
  if (ar === 'belly') return [0.62, 0.02, 0.6, 0.24];
  if (ar === 'hands') return [0.95, -0.4, 0.95, 0.4];
  if (ar === 'phone') return [0.78, -0.12, 0.74, 0.16];
  if (ar === 'punch') {
    const k = Math.max(0, Math.sin(T * 9 + sd));
    return [0.7 + k * 0.9, k * 0.2 - 0.35, 1.3 - k * 0.6, 0.32];
  }
  if (o.run && wk) return [0.55 + wk * 0.7, -0.7, 0.55 - wk * 0.7, 0.7]; // 奔跑：手肘彎曲大幅擺臂
  const sw = (o.pace ? Math.sin(T * 8 + sd) * 0.35 : 0) + wk * 0.35;
  return [0.45 + sw, -0.98, 0.45 - sw, 0.98];
}

/** 民眾手上的東西 @param {CanvasRenderingContext2D} g @param {number} r @param {string} pr @param {string} skin */
function civProp(g, r, pr, skin) {
  if (pr === 'glass') {
    g.fillStyle = '#bae6fd';
    g.beginPath();
    g.moveTo(r * 1.05, r * 0.62);
    g.lineTo(r * 1.55, r * 0.5);
    g.lineTo(r * 1.2, r * 0.95);
    g.closePath();
    g.fill();
    g.strokeStyle = '#e0f2fe';
    g.lineWidth = 0.7;
    g.stroke();
  } else if (pr === 'knife' || pr === 'blade') {
    g.strokeStyle = '#3f2a1d';
    g.lineWidth = Math.max(1.4, r * 0.22);
    g.beginPath();
    g.moveTo(r * 1.05, r * 0.9);
    g.lineTo(r * 1.3, r * 0.9);
    g.stroke();
    g.fillStyle = '#e5e7eb';
    g.beginPath();
    g.moveTo(r * 1.3, r * 0.78);
    g.lineTo(r * (pr === 'knife' ? 2.15 : 1.75), r * 0.88);
    g.lineTo(r * 1.3, r * 1.02);
    g.closePath();
    g.fill();
  } else if (pr === 'bat') {
    g.strokeStyle = '#b45309';
    g.lineCap = 'round';
    g.lineWidth = Math.max(1.6, r * 0.3);
    g.beginPath();
    g.moveTo(r * 1.0, r * 0.9);
    g.lineTo(r * 2.2, r * 0.45);
    g.stroke();
    g.lineCap = 'butt';
  } else if (pr === 'bottle') {
    g.fillStyle = '#15803d';
    g.beginPath();
    g.ellipse(r * 1.45, r * 0.85, r * 0.42, r * 0.2, -0.2, 0, TAU);
    g.fill();
    g.fillStyle = '#bbf7d0';
    g.fillRect(r * 1.82, r * 0.72, r * 0.22, r * 0.14);
  } else if (pr === 'chair') {
    g.strokeStyle = '#64748b';
    g.lineWidth = Math.max(1, r * 0.16);
    g.strokeRect(r * 1.0, -r * 0.5, r * 0.95, r * 1.0);
    g.beginPath();
    g.moveTo(r * 1.0, -r * 0.5);
    g.lineTo(r * 1.95, r * 0.5);
    g.stroke();
  } else if (pr === 'baby') {
    g.fillStyle = '#fde68a';
    g.beginPath();
    g.ellipse(r * 0.62, 0, r * 0.42, r * 0.6, 0, 0, TAU);
    g.fill();
    g.fillStyle = skin;
    g.beginPath();
    g.arc(r * 0.66, -r * 0.22, r * 0.2, 0, TAU);
    g.fill();
  } else if (pr === 'phone') {
    g.fillStyle = '#111827';
    g.fillRect(r * 0.72, -r * 0.16, r * 0.34, r * 0.24);
    g.fillStyle = '#93c5fd';
    g.fillRect(r * 0.77, -r * 0.12, r * 0.24, r * 0.16);
  }
}

/** 看得出來的不舒服：口罩、手臂吊帶、頭上紗布 @param {CanvasRenderingContext2D} g @param {number} r @param {string} c @param {any} k */
function civSick(g, r, c, k) {
  if (c === 'mask') {
    g.fillStyle = '#bfe3f5';
    g.beginPath();
    g.ellipse(r * 0.5, 0, r * 0.13, r * 0.28, 0, 0, TAU);
    g.fill();
  } else if (c === 'head') {
    g.strokeStyle = '#f8fafc';
    g.lineWidth = r * 0.2;
    g.beginPath();
    g.moveTo(r * 0.16, -r * 0.43);
    g.lineTo(-r * 0.06, r * 0.44);
    g.stroke();
    g.fillStyle = '#d9534a';
    g.fillRect(r * 0.08, -r * 0.3, r * 0.13, r * 0.13);
  } else if (c === 'sling') {
    tacPArm(g, r, r * 0.05, r * 0.8, r * 0.62, r * 0.12, '#f1f5f9', k.skin, 0.42);
    g.strokeStyle = '#cbd5e1';
    g.lineWidth = r * 0.12;
    g.beginPath();
    g.moveTo(r * 0.6, r * 0.12);
    g.lineTo(-r * 0.35, -r * 0.5);
    g.stroke();
  }
}

/**
 * 站著、坐著或走路的民眾（面向 +x；與消防、警察同一基準尺寸）
 * @param {CanvasRenderingContext2D} g @param {number} r
 * @param {any} o arms 手臂姿勢（見 civArms）、prop 手持物、crouch 蹲坐、walk 步伐、sick 看得出來的不舒服（見 civSick）、cap 戴小帽，其餘見 civLook
 */
function tacCivFig(g, r, o) {
  const T = o.T || 0,
    k = civLook(o.seed || 0, o),
    cr = !!o.crouch,
    wk = o.walk || 0,
    z = cr ? 1.04 : k.fem ? 0.95 : 1;
  if (k.kid) r *= 0.74;
  tacPShadow(g, r, cr ? 1.05 : 1);
  if (cr) {
    // 坐著或蹲著：大腿往前、膝蓋與鞋尖露在前方
    for (const s of [-1, 1]) {
      tacPArm(g, r, r * 0.1, s * r * 0.38, r * 0.92, s * r * 0.34, k.pant, '', 0.44);
      g.fillStyle = '#1c1917';
      g.beginPath();
      g.ellipse(r * 1.18, s * r * 0.32, r * 0.2, r * 0.15, 0, 0, TAU);
      g.fill();
    }
  } else tacPFeet(g, r, wk, k.mil ? '#14110f' : k.sd % 3 ? '#1c1917' : '#e5e7eb', null);
  const a = civArms(o, T, k.sd),
    short = k.cut === 'tee' || k.cut === 'stripe';
  for (const s of [-1, 1]) {
    if (s > 0 && o.sick === 'sling') continue;
    const x = a[s < 0 ? 0 : 2] * r,
      y = a[s < 0 ? 1 : 3] * r,
      y0 = s * r * 0.8;
    tacPArm(g, r, 0, y0, x, y, short ? k.skin : k.coat, k.skin, short ? 0.27 : 0.34);
    if (short) tacPArm(g, r, 0, y0, x * 0.42, y0 + (y - y0) * 0.42, k.coat, '', 0.38);
  }
  tacPTorso(g, r, k.coat, 'rgba(0,0,0,.3)', z);
  civCloth(g, r, k, z);
  if (o.sick === 'sling') civSick(g, r, 'sling', k);
  // 背包或斜背包（逃命、打架、抱頭時不畫）
  if (!cr && !k.mil && !k.old && !o.arms && !o.run && !o.sick && k.sd % 5 === 2) {
    g.fillStyle = CIV_TOP[(k.sd + 7) % CIV_TOP.length];
    scRR(g, -r * 1.08, -r * 0.5, r * 0.62, r, r * 0.2);
    g.fill();
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.fillRect(-r * 0.94, -r * 0.34, r * 0.12, r * 0.68);
  }
  if (o.prop) civProp(g, r, o.prop, k.skin);
  civHead(g, r, k, r * 0.06, o.cap && k.mil ? k.mil.cap : '');
  if (o.sick && o.sick !== 'sling') civSick(g, r, o.sick, k);
  if (o.old && !cr) {
    // 拐杖
    g.strokeStyle = '#78350f';
    g.lineWidth = Math.max(1, r * 0.16);
    g.beginPath();
    g.moveTo(r * 0.2, r * 1.05);
    g.lineTo(r * 1.15, r * 1.2);
    g.stroke();
  }
  if (o.buddyMask) {
    g.fillStyle = '#38bdf8';
    g.beginPath();
    g.arc(r * 0.58, 0, r * 0.28, 0, TAU);
    g.fill();
    g.strokeStyle = '#e0f2fe';
    g.lineWidth = Math.max(0.9, r * 0.14);
    g.stroke();
    g.strokeStyle = 'rgba(56,189,248,.85)';
    g.lineWidth = 1.1;
    g.beginPath();
    g.arc(r * 0.14, 0, r * 0.85, 0, TAU);
    g.stroke();
  }
  skyMan(g, r, false, cr);
}

/** 在 (x, y) 畫一位民眾，a 為面向 @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} a @param {number} r @param {any} o 見 tacCivFig */
function civAt(g, x, y, a, r, o) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  tacCivFig(g, r, o);
  g.restore();
}
