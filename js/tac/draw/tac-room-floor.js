// 室內地板材質（木地板、磁磚、磨石子、塑膠地磚、水泥、環氧樹脂）、樓梯踏階與天井庭院；家具在 tac-room-plan.js 之後的檔案
'use strict';

/** 材質：c 底色、p 花紋、l 縫的顏色、m 一片多大（公尺） @type {Record<string, { c: string, p: string, l: string, m: number, c2?: string }>} */
const FN_FLOOR = {
  oak: { c: '#5a4633', p: 'wood', l: 'rgba(25,15,8,.34)', m: 0.22 },
  walnut: { c: '#46352a', p: 'wood', l: 'rgba(15,8,4,.4)', m: 0.22 },
  ash: { c: '#615647', p: 'wood', l: 'rgba(30,22,14,.32)', m: 0.25 },
  cream: { c: '#5f5b50', p: 'tile', l: 'rgba(28,26,22,.32)', m: 0.8 },
  greytile: { c: '#4d5254', p: 'tile', l: 'rgba(18,22,24,.36)', m: 0.6 },
  kitch: { c: '#565a57', p: 'check', l: 'rgba(20,24,24,.3)', m: 0.45, c2: 'rgba(22,28,28,.2)' },
  kred: { c: '#5c473d', p: 'tile', l: 'rgba(26,14,10,.38)', m: 0.34 },
  bathb: { c: '#465a63', p: 'tile', l: 'rgba(190,215,225,.16)', m: 0.26 },
  bathp: { c: '#5d5050', p: 'tile', l: 'rgba(235,215,210,.15)', m: 0.26 },
  terra: { c: '#565550', p: 'terra', l: 'rgba(190,170,110,.26)', m: 1.6 },
  terrag: { c: '#4c5550', p: 'terra', l: 'rgba(190,170,110,.24)', m: 1.6 },
  vinyl: { c: '#55605f', p: 'vinyl', l: 'rgba(20,28,28,.16)', m: 1.2 },
  carpet: { c: '#3f4953', p: 'check', l: 'rgba(0,0,0,.12)', m: 0.6, c2: 'rgba(255,255,255,.035)' },
  carpetb: { c: '#4c4540', p: 'check', l: 'rgba(0,0,0,.12)', m: 0.6, c2: 'rgba(255,255,255,.035)' },
  epoxy: { c: '#40524b', p: 'epoxy', l: 'rgba(0,0,0,.2)', m: 3 },
  epoxyg: { c: '#4b5054', p: 'epoxy', l: 'rgba(0,0,0,.2)', m: 3 },
  conc: { c: '#464542', p: 'conc', l: 'rgba(0,0,0,.26)', m: 2.6 },
  mart: { c: '#5f615d', p: 'tile', l: 'rgba(30,32,32,.24)', m: 0.6 },
  market: { c: '#4a4d4c', p: 'tile', l: 'rgba(16,20,20,.34)', m: 0.5 },
  brick: { c: '#5e4136', p: 'brick', l: 'rgba(24,12,8,.36)', m: 0.5 },
};
/** 各種房間可能鋪什麼；同一戶（或同一層沒有分戶的）鋪一樣的 @type {Record<string, string[]>} */
const FN_FLOOR_OF = {
  home: ['oak', 'cream', 'walnut', 'ash', 'cream', 'terra'],
  kitchen: ['kitch', 'kred', 'greytile', 'kitch'],
  bath: ['bathb', 'bathp', 'greytile'],
  work: ['carpet', 'vinyl', 'carpetb', 'greytile'],
  care: ['vinyl', 'vinyl', 'terrag'],
  school: ['terra', 'terrag'],
  shop: ['mart', 'cream', 'ash', 'greytile'],
  market: ['market', 'terra', 'market'],
  plant: ['epoxy', 'epoxyg', 'conc'],
  rough: ['conc'],
  temple: ['brick', 'terra'],
  lobby: ['cream', 'greytile', 'terra'],
  hall: ['terra', 'greytile', 'cream', 'terrag'],
  carpet: ['carpetb', 'carpet'],
};
/** @type {Record<string, string>} */
const FN_FLOOR_KIND = {};
for (const [g, ks] of Object.entries({
  home: 'bed living shrine guard counsel bunk',
  kitchen: 'kitchen pantry',
  bath: 'bath wc',
  work: 'office meet copyrm srvroom dutyrm',
  care: 'ward care clinic nurse act infirm lab prep',
  school: 'class clsrm cramrm',
  shop: 'shop shelf diner snackbar jossrm mess dutyfr',
  market: 'stall food',
  plant: 'machine packrm coldrm cold partsrm liftbay motoshop nh3m',
  temple: 'mainhall sidehall',
  lobby: 'lobby checkin arrive bagclm gatelg',
  carpet: 'guestrm ktv cinehall viplg',
}))
  for (const k of ks.split(' ')) FN_FLOOR_KIND[k] = g;

/** 這一格的地板材質 @param {any} B @param {number} f @param {any} n @param {string} kd */
function fnFloorOf(B, f, n, kd) {
  const g = n.ty === 'hall' ? 'hall' : n.ty === 'stair' ? 'rough' : FN_FLOOR_KIND[kd] || 'rough',
    a = FN_FLOOR_OF[g],
    // 走廊、辦公、醫院整棟一致；住家各戶自己鋪
    k =
      g === 'home' || g === 'kitchen' || g === 'bath' || g === 'shop' ? (n.u === undefined ? 0 : n.u + 1) + f * 13 : 0;
  return FN_FLOOR[a[Math.floor(hsh(fnSite(B) + k, g.length + 41) * a.length) % a.length]];
}
/** 每棟樓一個固定的編號（地點決定，不用亂數） @type {WeakMap<any, number>} */
const FN_SITE = new WeakMap();
/** @param {any} B */
function fnSite(B) {
  let v = FN_SITE.get(B);
  if (v === undefined) {
    const inc = S.inc.find((/** @type {any} */ i) => i.tac === B);
    v = inc ? Math.round(Math.abs(inc.x * 31 + inc.y * 17) * 10) % 9973 : 7;
    FN_SITE.set(B, v);
  }
  return v;
}
/** 地板的底色（門口、開口也用同一個顏色接起來） @param {any} B @param {number} f @param {any} n @param {any} x @param {string} kd @param {boolean} gone */
function fnFloorCol(B, f, n, x, kd, gone) {
  return gone ? '#13110f' : (x.char || 0) > 0.4 ? '#1d1916' : fnFloorOf(B, f, n, kd).c;
}

/** 地板花紋 @param {any} g @param {number[]} r @param {{ c: string, p: string, l: string, m: number, c2?: string }} F @param {number} M @param {number} seed */
function fnFloorPat(g, r, F, M, seed) {
  const [x, y, w, h] = r,
    s = Math.max(4, F.m * M);
  let sd = (seed * 7331 + 977) % 233280;
  const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.lineWidth = 0.9;
  g.strokeStyle = F.l;
  const grid = (/** @type {number} */ a, /** @type {number} */ b) => {
    g.beginPath();
    for (let q = x + a; q < x + w; q += a) {
      g.moveTo(q, y);
      g.lineTo(q, y + h);
    }
    for (let q = y + b; q < y + h; q += b) {
      g.moveTo(x, q);
      g.lineTo(x + w, q);
    }
    g.stroke();
  };
  if (F.p === 'wood') {
    // 長條木地板：沿長邊鋪，每排接縫錯開，少數幾片顏色深淺不同
    const hz = w >= h,
      L = hz ? w : h,
      D = hz ? h : w,
      pl = 1.5 * M;
    for (let a = 0, j = 0; a < D; a += s, j++)
      for (let b = -((j * 0.37) % 1) * pl; b < L; b += pl) {
        const q = rnd();
        if (q > 0.62) continue;
        g.fillStyle = q < 0.3 ? 'rgba(255,220,170,.045)' : 'rgba(0,0,0,.075)';
        if (hz) g.fillRect(x + b, y + a, pl, s);
        else g.fillRect(x + a, y + b, s, pl);
      }
    g.beginPath();
    for (let a = 0, j = 0; a < D; a += s, j++) {
      if (hz) {
        g.moveTo(x, y + a);
        g.lineTo(x + w, y + a);
      } else {
        g.moveTo(x + a, y);
        g.lineTo(x + a, y + h);
      }
      for (let b = -((j * 0.37) % 1) * pl + pl; b < L; b += pl) {
        if (hz) {
          g.moveTo(x + b, y + a);
          g.lineTo(x + b, y + a + s);
        } else {
          g.moveTo(x + a, y + b);
          g.lineTo(x + a + s, y + b);
        }
      }
    }
    g.stroke();
  } else if (F.p === 'check') {
    g.fillStyle = F.c2 || 'rgba(0,0,0,.1)';
    for (let j = 0; j * s < h; j++) for (let i = j % 2; i * s < w; i += 2) g.fillRect(x + i * s, y + j * s, s, s);
    grid(s, s);
  } else if (F.p === 'terra') {
    // 磨石子：碎石點加銅條分格
    const n = Math.min(420, Math.round((w * h) / (0.07 * M * M)));
    for (let k = 0; k < 3; k++) {
      g.fillStyle = ['rgba(232,226,208,.16)', 'rgba(20,20,20,.2)', 'rgba(170,120,90,.18)'][k];
      for (let i = 0; i < n / 3; i++) g.fillRect(x + rnd() * w, y + rnd() * h, 1 + rnd() * 1.3, 1 + rnd());
    }
    grid(s, s);
  } else if (F.p === 'brick') {
    g.beginPath();
    for (let a = 0, j = 0; a < h; a += s * 0.5, j++) {
      g.moveTo(x, y + a);
      g.lineTo(x + w, y + a);
      for (let b = (j % 2) * s * 0.5; b < w; b += s) {
        g.moveTo(x + b, y + a);
        g.lineTo(x + b, y + a + s * 0.5);
      }
    }
    g.stroke();
  } else {
    if (F.p === 'conc' || F.p === 'epoxy') {
      // 水泥與環氧地坪：污漬、胎痕與伸縮縫
      for (let i = 0; i < 7; i++) {
        g.fillStyle = i % 2 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.028)';
        g.beginPath();
        g.ellipse(x + rnd() * w, y + rnd() * h, M * (0.4 + rnd() * 1.1), M * (0.25 + rnd() * 0.7), rnd() * 3, 0, TAU);
        g.fill();
      }
    } else
      for (let i = 0; i < 6; i++) {
        g.fillStyle = i % 2 ? 'rgba(0,0,0,.06)' : 'rgba(255,255,255,.04)';
        g.fillRect(x + Math.floor((rnd() * w) / s) * s, y + Math.floor((rnd() * h) / s) * s, s, s);
      }
    grid(s, s);
  }
  // 牆腳的陰影，讓牆看起來有高度
  g.strokeStyle = 'rgba(0,0,0,.2)';
  g.lineWidth = Math.max(3, M * 0.3);
  g.strokeRect(x, y, w, h);
  g.restore();
}

/** 樓梯間：兩段折返的踏階、中間扶手與轉折平台 @param {any} g @param {number[]} r @param {number} M */
function fnStairDraw(g, r, M) {
  const [x, y, w, h] = r,
    v = h >= w * 0.7, // 踏階往上下排；很扁的樓梯間往左右排
    W = v ? w : h,
    H = v ? h : w,
    pad = W * 0.08,
    land = Math.min(H * 0.2, 1.3 * M),
    st = Math.max(3.5, 0.3 * M);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.translate(x, y);
  if (!v) g.transform(0, 1, 1, 0, 0, 0);
  const n = Math.max(3, Math.floor((H - land * 2) / st)),
    y0 = (H - n * st) / 2,
    fw = (W - pad * 2 - W * 0.06) / 2;
  for (const e of [0, 1]) {
    const fx = pad + e * (fw + W * 0.06);
    for (let i = 0; i < n; i++) {
      // 越高的踏階越亮
      const k = e ? i / n : 1 - i / n;
      g.fillStyle = 'rgba(' + [150, 152, 148].map((c) => Math.round(c * (0.42 + 0.3 * k))).join() + ',.9)';
      g.fillRect(fx, y0 + i * st, fw, st - 1);
      g.fillStyle = 'rgba(232,200,90,.2)'; // 止滑條
      g.fillRect(fx, y0 + i * st + (e ? 0 : st - 2), fw, 1);
    }
  }
  g.fillStyle = 'rgba(0,0,0,.4)';
  g.fillRect(W / 2 - W * 0.03, y0, W * 0.06, n * st);
  g.strokeStyle = 'rgba(176,182,184,.75)';
  g.lineWidth = 1.5;
  g.strokeRect(W / 2 - W * 0.03, y0, W * 0.06, n * st);
  g.restore();
}

/** 天井庭院：鋪面、花台、樹與長椅（露天） @param {any} g @param {number[]} r @param {number} M @param {number} seed @param {boolean} gone */
function fnCourtDraw(g, r, M, seed, gone) {
  const [x, y, w, h] = r,
    R = new FnRoom(r, M, seed, []),
    P = new FnPen(g, M, gone ? 0.7 : 0, 1),
    u = Math.min(w, h),
    deep = Math.min(0.9 * M, u * 0.16);
  g.fillStyle = gone ? '#1c1b19' : '#57564f';
  g.fillRect(x, y, w, h);
  fnFloorPat(g, r, { c: '', p: 'brick', l: 'rgba(20,20,16,.22)', m: 0.7 }, M, seed);
  // 四周排水溝與靠牆花台
  g.strokeStyle = 'rgba(20,24,24,.45)';
  g.lineWidth = Math.max(2, M * 0.12);
  g.strokeRect(x + M * 0.18, y + M * 0.18, w - M * 0.36, h - M * 0.36);
  const bed = (
    /** @type {number} */ bx,
    /** @type {number} */ by,
    /** @type {number} */ bw,
    /** @type {number} */ bh,
  ) => {
    P.box(bx, by, bw, bh, '#8d887a', 0.05);
    P.box(bx + 2, by + 2, bw - 4, bh - 4, '#4a3a2a', 0.04, 1);
    const n = Math.max(2, Math.round((bw * bh) / (M * M * 0.5)));
    for (let i = 0; i < n; i++)
      fnPlant(P, (0.28 + R.rnd() * 0.16) * M, bx + bw * (0.06 + 0.88 * R.rnd()), by + bh * (0.2 + 0.6 * R.rnd()));
  };
  P.sd = (seed * 911 + 13) % 233280;
  if (u < 2.4 * M) {
    // 窄天井：只有幾盆植物、冷氣室外機與水管
    for (let i = 0; i < 3; i++) fnPlant(P, 0.32 * M, x + w * (0.2 + 0.3 * i), y + h * (i % 2 ? 0.25 : 0.72));
    P.box(x + w * 0.08, y + h * 0.42, 0.8 * M, 0.35 * M, '#b9bfbf', 0.03);
  } else {
    const hz = w >= h;
    if (hz) for (const e of [0, 1]) bed(x + w * 0.12, e ? y + h - deep - M * 0.4 : y + M * 0.4, w * 0.76, deep);
    else for (const e of [0, 1]) bed(e ? x + w - deep - M * 0.4 : x + M * 0.4, y + h * 0.12, deep, h * 0.76);
    const n = Math.max(1, Math.min(4, Math.round(Math.max(w, h) / (4.2 * M))));
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) / n,
        cx = x + w * (hz ? a : 0.5),
        cy = y + h * (hz ? 0.5 : a),
        q = Math.min(u * 0.17, 1.1 * M);
      P.box(cx - q * 0.7, cy - q * 0.7, q * 1.4, q * 1.4, '#7f7a6c', 0.05);
      for (let k = 0; k < 7; k++) {
        const t = (k / 7) * TAU;
        P.dot(
          cx + Math.cos(t) * q * 0.5,
          cy + Math.sin(t) * q * 0.5,
          q * 0.52,
          ['#35592f', '#42693a', '#4d7742'][k % 3],
          1,
        );
      }
      P.dot(cx - q * 0.15, cy - q * 0.2, q * 0.5, '#5b8a4c', 1);
      if (i < n - 1) {
        const bx = hz ? x + (w * (i + 1)) / n : x + w * 0.5,
          by = hz ? y + h * 0.5 : y + (h * (i + 1)) / n,
          L = 1.5 * M,
          D = 0.42 * M;
        P.box(bx - (hz ? D : L) / 2, by - (hz ? L : D) / 2, hz ? D : L, hz ? L : D, '#8a6440', 0.03);
      }
    }
  }
  g.fillStyle = 'rgba(236,234,227,.7)';
  g.font = '600 10px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  tacHaloTxt(g, '天井（露天）', x + w / 2, y + h - Math.max(9, M * 0.75));
}
/** 壓在花紋上的字：先描一圈暗邊才看得清楚 @param {any} g @param {string} s @param {number} x @param {number} y */
function tacHaloTxt(g, s, x, y) {
  g.lineWidth = 2.6 * tacCardK();
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(10,11,13,.62)';
  g.strokeText(s, x, y);
  g.fillText(s, x, y);
}
