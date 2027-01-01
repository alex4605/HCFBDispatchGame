// 民眾俯視人形（不戴頭盔的人都用這一套）：外觀由編號決定，站著、坐著、走路與手持物；躺著的人在 tac-draw-lying.js
// 戰術現場、醫院俯視圖、分隊訪客與歷史性案件的站點共用；只讀不寫，也不用模擬亂數
'use strict';

const CIV_SKIN = ['#ecc9ae', '#e3b896', '#d6a47f', '#c08c66'];
const CIV_HAIR = ['#1f1b18', '#332820', '#4a3527', '#6b4a33', '#141212'];
const CIV_GRAY = ['#d6d3d1', '#a8a29e', '#e7e5e4'];
const CIV_TOP = ['#5b8fb9', '#c97a63', '#5f9e86', '#c29a4b', '#8d74a8', '#e5e7eb', '#475569', '#b45d7a', '#3f6f5f', '#d9d2c0', '#7a8b3f', '#9a4a3f']; // prettier-ignore
const CIV_PANT = ['#334155', '#3f3f46', '#475569', '#2e3440', '#5b5344', '#7c8797'];
/**
 * 學校制服：各校的領子與下身顏色；女生水手領配百褶裙，男生白襯衫配領帶與長褲，體育服是撞色短袖
 * @type {ReadonlyArray<{ col: string, low: string, tie: string, pe: string }>}
 */
const CIV_UNI = [
  { col: '#1f3a68', low: '#22314f', tie: '#c0392b', pe: '#2563a8' },
  { col: '#7a2331', low: '#5b2a35', tie: '#7a2331', pe: '#a8323e' },
  { col: '#24594a', low: '#27493f', tie: '#d1a03a', pe: '#2f7d5f' },
  { col: '#3b3f4a', low: '#3f4654', tie: '#2f6f9f', pe: '#e08a2b' },
];
/** 上衣款式：短袖、橫條短袖、帽 T、襯衫、格紋襯衫、敞開的外套、POLO 衫；女性、長者與場合服裝在 tac-draw-civ-wear.js */
const CIV_CUT = ['tee', 'stripe', 'hood', 'shirt', 'plaid', 'open', 'polo'];
/** 女性與男性的髮型（見 civHead） */
const CIV_HS_F = ['long', 'pony', 'bob', 'bun', 'high', 'braid', 'twin', 'half', 'clip', 'bangs', 'perm', 'pixie'];
const CIV_HS_M = ['short', 'part', 'short', 'buzz', 'crop', 'mop'];
/** 染過的頭髮與髮圈的顏色 */
const CIV_DYE = ['#7a4a2a', '#8f5f3a', '#5f2a2a', '#3f3a5a', '#a9763f'];
const CIV_TIE = ['#e11d48', '#2563eb', '#f59e0b', '#10b981', '#f8fafc', '#a855f7'];
/** 沒穿裝備的軍人：陸軍綠色迷彩、海軍藍灰迷彩、陸戰隊深綠帶土黃 @type {Record<string, { tee: string, cap: string, pal: string[] }>} */
const CIV_MIL = {
  army: { tee: '#4b5a35', cap: '#4c5e34', pal: ['#5f7440', '#3d4c29', '#7d734c', '#2b3222', '#4c5e34'] },
  navy: { tee: '#27405f', cap: '#2f4a6b', pal: ['#4a6b8c', '#2b4763', '#8fa3b5', '#1d3047', '#3c5a78'] },
  marine: { tee: '#8a7a55', cap: '#3a472a', pal: ['#46552f', '#a08f62', '#262d1c', '#6b6a3e', '#34401f'] },
};
/** 榮民：榮民帽，常穿夾克或背心 */
const CIV_VET = { cap: '#1e3a5f', coat: ['#b8a47e', '#5f6b52', '#6b5a48', '#48566b'], cut: ['open', 'vest', 'shirt'] };

/**
 * 一位民眾的外觀：由編號決定，同一個人每次都長一樣
 * @param {number} seed @param {any} [o] 可指定 coat、pant、skin、hair、hs、fem、old、teen、kid、mil、vet
 *   uni 穿制服的學生（1 依編號決定制服或體育服，'pe' 一定是體育服；school 指定學校配色）
 *   wear 場合服裝（見 CIV_WEAR）、tod 一到三歲的幼童
 *   （年紀沒指定時：約兩成長者、少數學生，其餘是青壯年與中年；ht 身高、wd 胖瘦的倍率）
 */
function civLook(seed, o = {}) {
  const sd = Math.abs(seed | 0),
    H = (/** @type {number} */ k) => hsh(sd + 1, 300 + k),
    q = (/** @type {number} */ k, /** @type {readonly any[]} */ a) => a[Math.floor(H(k) * a.length)],
    mil = CIV_MIL[o.mil],
    vet = !!o.vet && !mil && !o.kid,
    old = vet || !!o.old || (!mil && !o.kid && o.old === undefined && H(11) < 0.2),
    teen = !mil && !old && !o.kid && (o.uni ? true : o.teen === undefined ? !o.coat && H(14) < 0.09 : !!o.teen),
    fem = o.fem === undefined ? H(12) < (vet ? 0.06 : mil ? 0.15 : 0.5) : !!o.fem,
    mid = !mil && !old && !teen && !o.kid && H(15) < 0.35,
    // 胖瘦：瘦、一般、壯、胖；軍人與學生多半精實
    w = H(16),
    wd = o.kid ? 0.92 + w * 0.16 : mil || teen ? 0.9 + w * 0.2 : w < 0.17 ? 0.85 : w < 0.6 ? 1 : w < 0.84 ? 1.1 : 1.21,
    ht = o.tod ? 0.52 : o.kid ? 0.62 + H(17) * 0.2 : (old ? 0.88 : fem ? 0.9 : 0.96) + H(17) * 0.13;
  const hs = mil
    ? fem
      ? q(3, ['bun', 'pixie'])
      : 'buzz'
    : o.hs || q(3, old ? (fem ? ['curl', 'bun', 'pixie', 'curl'] : ['bald', 'short', 'balding', 'crop']) : o.kid || teen ? (fem ? ['twin', 'pony', 'bangs', 'braid', 'bob'] : ['short', 'mop', 'crop']) : mid && !fem ? ['short', 'part', 'balding', 'crop'] : fem ? CIV_HS_F : CIV_HS_M); // prettier-ignore
  const pe = teen && (o.uni === 'pe' || H(18) < 0.25),
    un = CIV_UNI[(o.school === undefined ? sd : o.school) % CIV_UNI.length];
  const k = {
    un,
    skirt: teen && fem && !pe && !o.wear,
    sd,
    mil,
    vet,
    old,
    teen,
    fem,
    hs,
    wd,
    ht,
    kid: !!o.kid,
    tod: !!o.tod,
    tie: q(8, CIV_TIE),
    skin: o.skin || q(0, CIV_SKIN),
    hair: o.hair || (old ? q(1, CIV_GRAY) : !mil && !teen && !o.kid && H(9) < (fem ? 0.3 : 0.1) ? q(10, CIV_DYE) : q(1, CIV_HAIR)), // prettier-ignore
    coat: mil ? mil.pal[0] : o.coat || (vet ? q(2, CIV_VET.coat) : teen ? (pe ? un.pe : q(2, ['#f1f5f9', '#e8eef5', '#f3f1ea'])) : q(2, CIV_TOP)), // prettier-ignore
    pant: mil ? mil.pal[1] : o.pant || (teen ? un.low : q(4, CIV_PANT)),
    cut: mil ? 'mil' : o.cut || (vet ? q(5, CIV_VET.cut) : teen ? (pe ? 'pe' : fem ? 'unif' : 'unim') : old ? q(5, fem ? CIV_CUT_OLD_F : CIV_CUT_OLD_M) : q(5, fem ? CIV_CUT_F : CIV_CUT)), // prettier-ignore
    glass: !mil && !o.tod && H(13) < (old || mid ? 0.4 : 0.25),
  };
  // 呼叫端指定衣著的（管理員、站務等）不另外戴帽子、口罩
  return civWearOn({ ...k, fixed: !!o.coat || !!o.gear }, o, q);
}

/** 頭髮蓋住耳朵的髮型 */
const CIV_EARLESS = new Set(['long', 'bob', 'half', 'clip', 'bangs', 'perm']);

/** 頭：耳朵、鼻尖、髮型與髮流；面向 +x，中心在 (cx, 0) @param {CanvasRenderingContext2D} g @param {number} r @param {any} k civLook 的結果 @param {number} [cx] @param {string} [cap] 小帽顏色 */
function civHead(g, r, k, cx = r * 0.06, cap = '') {
  const el = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, /** @type {number} */ b, /** @type {string} */ c) => { g.fillStyle = c; g.beginPath(); g.ellipse(cx + x * r, y * r, a * r, b * r, 0, 0, TAU); g.fill(); }; // prettier-ignore
  const { hs, hair, skin } = k;
  // 後方的頭髮：披肩、馬尾、包頭
  if (hs === 'long') el(-0.3, 0, 0.46, 0.58, hair);
  else if (hs === 'pony') el(-0.66, 0, 0.3, 0.15, hair);
  else if (hs === 'bun') el(-0.55, 0, 0.21, 0.23, hair);
  else if (hs === 'half') el(-0.28, 0, 0.44, 0.54, hair);
  else if (hs === 'high') {
    el(-0.68, 0, 0.36, 0.19, hair);
    el(-0.42, 0, 0.08, 0.17, k.tie);
  } else if (hs === 'braid') {
    for (let i = 0; i < 4; i++) el(-0.52 - i * 0.17, 0.05 * (i % 2 ? 1 : -1), 0.13, 0.12 - i * 0.01, hair);
    el(-1.16, 0, 0.06, 0.09, k.tie);
  } else if (hs === 'twin')
    for (const s of [-1, 1]) {
      el(-0.42, s * 0.52, 0.27, 0.14, hair);
      el(-0.22, s * 0.45, 0.07, 0.11, k.tie);
    }
  // 耳朵、臉與鼻尖
  if (!CIV_EARLESS.has(hs)) {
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
    // 小帽：帽簷朝前；榮民帽前面有金色帽徽
    el(0.4, 0, 0.3, 0.3, 'rgba(0,0,0,.35)');
    el(0.36, 0, 0.3, 0.29, cap);
    el(-0.03, 0, 0.47, 0.45, cap);
    el(-0.05, 0, 0.3, 0.29, 'rgba(255,255,255,.12)');
    if (k.vet) el(0.24, 0, 0.07, 0.2, '#facc15');
    return;
  }
  if (hs === 'balding') {
    // 頭頂微禿，兩側還有頭髮
    el(-0.06, 0, 0.44, 0.46, hair);
    el(0.0, 0, 0.27, 0.2, skin);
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
  if (hs === 'curl' || hs === 'perm') {
    if (hs === 'perm') el(-0.18, 0, 0.42, 0.56, hair);
    for (let i = 0; i < 8; i++) el(-0.06 + Math.cos(i * 0.785) * 0.3, Math.sin(i * 0.785) * 0.32, 0.18, 0.18, hair);
    el(-0.06, 0, 0.3, 0.32, hair);
    el(-0.12, -0.12, 0.12, 0.1, 'rgba(255,255,255,.28)');
    return;
  }
  // 帽型的頭髮：短髮露額頭、鮑伯與瀏海蓋得比較多
  if (hs === 'crop') el(-0.12, 0, 0.38, 0.42, hair);
  else if (hs === 'pixie') el(-0.07, 0, 0.41, 0.44, hair);
  else el(-0.06, 0, 0.44, hs === 'bob' || hs === 'clip' || hs === 'bangs' ? 0.53 : 0.46, hair);
  if (hs === 'bangs') el(0.24, 0, 0.19, 0.36, hair);
  if (hs === 'mop') for (let i = 0; i < 5; i++) el(0.26 - Math.abs(i - 2) * 0.05, (i - 2) * 0.17, 0.12, 0.11, hair);
  if (hs === 'half') {
    el(-0.34, 0, 0.17, 0.17, hair);
    el(-0.22, 0, 0.05, 0.14, k.tie);
  } else if (hs === 'clip') {
    // 鯊魚夾
    el(-0.46, 0, 0.16, 0.2, hair);
    el(-0.44, 0, 0.07, 0.24, k.tie);
  }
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
      } else if (k.cut === 'vest') {
        // 襯衫外面套背心
        for (const s of [-1, 1]) R(-0.6, s * 0.92 - 0.2, 1.2, 0.4, '#e7e2d6');
        R(0.2, -0.04, 0.7, 0.08, 'rgba(0,0,0,.3)');
      } else if (k.cut === 'unim') {
        // 男生制服：白襯衫、衣領、領帶、胸前口袋與學號
        R(0.12, -0.36, 0.14, 0.72, '#cfd8e3');
        R(0.24, -0.1, 0.62, 0.2, k.un.tie);
        R(0.36, 0.34, 0.26, 0.3, 'rgba(30,41,59,.18)');
        R(0.4, -0.62, 0.1, 0.3, k.un.col);
      } else if (k.cut === 'unif') {
        // 女生制服：水手領披到背後，兩道白邊，胸前蝴蝶結
        R(-0.62, -0.62, 0.86, 1.24, k.un.col);
        R(-0.52, -0.54, 0.07, 1.08, 'rgba(255,255,255,.85)');
        R(-0.4, -0.54, 0.05, 1.08, 'rgba(255,255,255,.6)');
      } else if (k.cut === 'pe') {
        // 體育服：肩線與袖子撞色、胸前橫條與號碼
        for (const s of [-1, 1]) R(-0.7, s * 0.86 - 0.3, 1.4, 0.6, '#f1f5f9');
        R(0.3, -0.5, 0.1, 1, 'rgba(255,255,255,.85)');
        R(-0.5, -0.24, 0.12, 0.48, 'rgba(255,255,255,.75)');
      } else if (k.cut === 'shirt') {
        R(0.2, -0.05, 0.7, 0.1, 'rgba(255,255,255,.55)');
        R(0.3, 0.34, 0.24, 0.3, 'rgba(0,0,0,.16)');
      } else civWearTop(g, r, k, R);
      // 肩膀受光、背側較暗
      R(-1, -1.2, 0.5, 2.4, 'rgba(0,0,0,.13)');
    },
    z,
  );
  if (k.cut === 'unif') {
    // 蝴蝶結畫在軀幹外緣，頭擋不到
    g.fillStyle = k.un.tie;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(r * 0.7, 0);
      g.lineTo(r * 0.92, s * r * 0.34);
      g.lineTo(r * 0.56, s * r * 0.3);
      g.closePath();
      g.fill();
    }
  }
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

/** 短袖的款式 */
const CIV_SHORT = new Set([
  'scrub',
  'jersey',
  'tee',
  'stripe',
  'unim',
  'unif',
  'pe',
  'polo',
  'dress',
  'flor',
  'gown',
  'apron',
  'tank',
]);

/** 裙襬：比肩膀寬一點，走路時擺動；制服是百褶裙，洋裝、浴袍與病人服只有幾道摺 @param {CanvasRenderingContext2D} g @param {number} r @param {any} k @param {number} dx 往前的位移（坐著時蓋住大腿） @param {number} wk */
function civSkirt(g, r, k, dx, wk) {
  g.save();
  g.translate(dx + wk * r * 0.06, 0);
  g.fillStyle = k.skc || k.un.low;
  g.beginPath();
  g.ellipse(0, 0, r * 1.1, r * 1.42, 0, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.4)';
  g.lineWidth = Math.max(0.4, r * 0.07);
  g.beginPath();
  const n = k.skc ? 6 : 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.2;
    g.moveTo(Math.cos(a) * r * 0.74, Math.sin(a) * r * 1.02);
    g.lineTo(Math.cos(a) * r * 1.09, Math.sin(a) * r * 1.4);
  }
  g.stroke();
  g.restore();
}

/** 鞋子的顏色：拖鞋、軍靴、深色鞋或白鞋 @param {any} k */
const civShoe = (k) => (k.mil ? '#14110f' : k.foot || (k.sd % 3 ? '#1c1917' : '#e5e7eb'));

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
  if (ar === 'up') return [0.55, -1.25, 0.55, 1.25];
  if (ar === 'open') return [1.15, -0.75, 1.15, 0.75];
  if (ar === 'headhold') return [0.35, -0.42, 0.35, 0.42];
  if (ar === 'crouch') return [0.72, -0.48, 0.72, 0.48];
  if (ar === 'lap') return [0.8, -0.26, 0.8, 0.26];
  if (ar === 'belly') return [0.62, 0.02, 0.6, 0.24];
  if (ar === 'hands') return [0.95, -0.4, 0.95, 0.4];
  if (ar === 'cradle') return [0.72, -0.22, 0.66, 0.42];
  if (ar === 'cover') return [0.62, -0.06, 0.5, 0.7];
  if (ar === 'walker') return [0.95, -0.86, 0.95, 0.86];
  if (ar === 'sweep') return [1.2, -0.25 - Math.sin(T * 2.6 + sd) * 0.5, 0.5, 0.9];
  if (ar === 'film') return [1.16, -0.24 + Math.sin(T * 0.9 + sd) * 0.05, 1.16, 0.24 + Math.sin(T * 0.9 + sd) * 0.05];
  if (ar === 'cross') return [0.84, 0.3, 0.92, -0.26];
  if (ar === 'hip') return [-0.12, -1.5, -0.12, 1.5];
  if (ar === 'sip') return [0.45 + wk * 0.35, -0.98, 0.98, 0.5];
  if (ar === 'worry') return [0.6, -0.16, 0.5, 0.95];
  if (ar === 'phone') return [0.78, -0.12, 0.74, 0.16];
  if (ar === 'punch') {
    const k = Math.max(0, Math.sin(T * 9 + sd));
    return [0.7 + k * 0.9, k * 0.2 - 0.35, 1.3 - k * 0.6, 0.32];
  }
  if (o.run && wk) return [0.55 + wk * 0.7, -0.7, 0.55 - wk * 0.7, 0.7]; // 奔跑：手肘彎曲大幅擺臂
  const sw = (o.pace ? Math.sin(T * 8 + sd) * 0.35 : 0) + wk * 0.35;
  return [0.45 + sw, -0.98, 0.45 - sw, 0.98];
}

/** 民眾手上的東西 @param {CanvasRenderingContext2D} g @param {number} r @param {string} pr @param {number} sd 外觀編號 */
function civProp(g, r, pr, sd) {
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
    civBaby(g, r * 0.86, r * 0.1, -Math.PI / 2, r * 0.62, sd);
  } else if (pr === 'film') {
    // 橫拿手機錄影
    g.fillStyle = '#111827';
    g.fillRect(r * 1.2, -r * 0.3, r * 0.14, r * 0.6);
    g.fillStyle = '#93c5fd';
    g.fillRect(r * 1.17, -r * 0.24, r * 0.06, r * 0.48);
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

/** 抱頭或摀嘴：前臂與手蓋在頭上，要畫在頭之後 @param {CanvasRenderingContext2D} g @param {number} r @param {any} k @param {boolean} short 短袖 @param {boolean} one 只有一隻手摀著嘴 */
function civOnHead(g, r, k, short, one) {
  const c = short ? k.skin : k.coat;
  if (one) tacPArm(g, r, r * 0.55, -r * 0.72, r * 0.6, -r * 0.1, c, k.skin, 0.26);
  else for (const s of [-1, 1]) tacPArm(g, r, r * 0.42, s * r * 0.98, -r * 0.08, s * r * 0.3, c, k.skin, 0.27);
}

/** 輪椅：兩側大輪、椅背與腳踏板 @param {CanvasRenderingContext2D} g @param {number} r */
function civChair(g, r) {
  const R = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {string} */ c) => { g.fillStyle = c; scRR(g, x * r, y * r, w * r, h * r, r * 0.08); g.fill(); }; // prettier-ignore
  R(-0.95, -1.05, 1.9, 2.1, '#334155');
  R(1.0, -0.6, 0.35, 1.2, '#64748b');
  for (const s of [-1, 1]) {
    R(-1.0, s * 1.22 - 0.1, 1.7, 0.2, '#0f172a');
    R(-1.45, s * 0.72 - 0.06, 0.5, 0.12, '#94a3b8');
  }
  R(-1.05, -1.0, 0.2, 2.0, '#1e293b');
}

/** 衛勤兵左臂的紅十字臂章 @param {CanvasRenderingContext2D} g @param {number} r @param {number} x @param {number} y */
function civBand(g, r, x, y) {
  g.fillStyle = '#f8fafc';
  g.fillRect(x - r * 0.2, y - r * 0.24, r * 0.4, r * 0.48);
  g.fillStyle = '#dc2626';
  g.fillRect(x - r * 0.05, y - r * 0.17, r * 0.1, r * 0.34);
  g.fillRect(x - r * 0.15, y - r * 0.06, r * 0.3, r * 0.12);
}

/** 衛勤兵背後的急救包 @param {CanvasRenderingContext2D} g @param {number} r */
function civMedBag(g, r) {
  g.fillStyle = '#3f4a2c';
  scRR(g, -r * 1.12, -r * 0.5, r * 0.6, r, r * 0.14);
  g.fill();
  civBand(g, r, -r * 0.82, 0);
}

/**
 * 站著、坐著或走路的民眾（面向 +x；與消防、警察同一基準尺寸）
 * @param {CanvasRenderingContext2D} g @param {number} r
 * @param {any} o arms 手臂姿勢（見 civArms）、prop 手持物、crouch 蹲坐、low 在煙裡壓低（0–2，見 tac-draw-low.js）、walk 步伐、sick 看得出來的不舒服（見 civSick）、cap 戴小帽、hatC 便帽顏色、chair 坐輪椅、aid 輔具（walker 助行器、crutch 拐杖與石膏）、baby 抱著嬰兒、carry 帶著的東西（見 tac-draw-civ-carry.js，空字串是空手）、medic 衛勤兵（臂章與急救包）、gear 防災士穿戴的東西（見 tcertWho），其餘見 civLook
 */
function tacCivFig(g, r, o) {
  const T = o.T || 0,
    k = civLook(o.seed || 0, o),
    cr = !!o.crouch,
    wk = o.walk || 0,
    z = cr ? 1.04 : k.fem ? 0.95 : 1,
    wd = k.wd;
  r *= k.ht;
  // 坐輪椅、用助行器的人彎不下去；蹲著的已經夠低
  const lo = cr || o.chair || o.aid ? 0 : o.low || 0;
  if (o.chair) civChair(g, r);
  if (lo) tacPLowShadow(g, r, lo);
  else tacPShadow(g, r, (cr ? 1.05 : 1) * wd);
  if (cr) {
    // 坐著或蹲著：大腿往前、膝蓋與鞋尖露在前方
    for (const s of [-1, 1]) {
      tacPArm(g, r, r * 0.1, s * r * 0.38, r * 0.92, s * r * 0.34, k.bare ? k.skin : k.pant, '', 0.44);
      g.fillStyle = k.foot || '#1c1917';
      g.beginPath();
      g.ellipse(r * 1.18, s * r * 0.32, r * 0.2, r * 0.15, 0, 0, TAU);
      g.fill();
    }
  } else if (lo) tacPLowLegs(g, r, lo, wk, k.bare ? k.skin : k.pant, civShoe(k));
  else tacPFeet(g, r, wk, civShoe(k), null);
  if (o.chair) civLap(g, r, k.sd);
  else if (o.aid === 'walker') civWalker(g, r);
  else if (o.aid === 'crutch') civCrutch(g, r);
  // 壓低走時一手摀住口鼻；爬行時雙手撐地
  const muf = lo > 0.3 && lo <= 1.5 && !o.arms && !o.baby && !o.buddyMask,
    a =
      lo > 1.5 && !o.baby
        ? [0.85 + wk * 0.42, -0.72, 0.85 - wk * 0.42, 0.72]
        : civArms(o.baby && !o.arms ? { ...o, arms: 'cradle' } : muf ? { ...o, arms: 'cover' } : o, T, k.sd),
    short = CIV_SHORT.has(k.cut);
  if (k.skirt) civSkirt(g, r * z, k, cr ? r * 0.3 : 0, wk);
  for (const s of [-1, 1]) {
    if (s > 0 && o.sick === 'sling') continue;
    const x = a[s < 0 ? 0 : 2] * r,
      y = a[s < 0 ? 1 : 3] * r,
      y0 = s * r * 0.8 * wd;
    tacPArm(
      g,
      r,
      0,
      y0,
      x,
      y + s * r * (wd - 1) * 0.7,
      short ? k.skin : k.coat,
      o.gear && o.gear.kit === 'glove' ? '#f1f5f9' : k.skin,
      short ? 0.27 : 0.34,
    );
    if (short) tacPArm(g, r, 0, y0, x * 0.42, y0 + (y - y0) * 0.42, k.coat, '', 0.38);
    if (o.arms === 'hip') tacPArm(g, r, x, y, r * 0.3, s * r * 0.95, short ? k.skin : k.coat, k.skin, 0.26);
    if (o.medic && s < 0) civBand(g, r, x * 0.35, y0 + (y - y0) * 0.35);
  }
  // 胖的人肚子也比較前面
  tacPLowBody(g, r, lo, () => {
    g.save();
    g.translate((wd - 1) * r * 0.25, 0);
    g.scale(1 + (wd - 1) * 1.1, wd);
    tacPTorso(g, r, k.coat, 'rgba(0,0,0,.3)', z);
    civCloth(g, r, k, z);
    g.restore();
  });
  if (o.medic) civMedBag(g, r);
  if (o.gear) tcertBody(g, r, o.gear, k, a[0] * r, a[1] * r);
  if (o.sick === 'sling') civSick(g, r, 'sling', k);
  const carry = civCarryOf(k, o);
  civCarry(g, r, carry, k, a[2] * r, a[3] * r);
  if (o.baby) civProp(g, r, 'baby', k.sd);
  if (o.prop) civProp(g, r, o.prop, k.sd);
  if (o.arms === 'film') civProp(g, r, 'film', k.sd);
  tacPLowHead(g, r, lo, () => {
    civHead(
      g,
      r * civHeadK(k),
      k,
      r * 0.06,
      k.vet ? CIV_VET.cap : o.cap && k.mil ? k.mil.cap : o.hatC || (carry === 'poncho' ? '' : civCapOf(k)),
    );
    if (!o.sick && !o.buddyMask && !muf && o.arms !== 'cover') civTop(g, r * civHeadK(k), carry, k);
    if (o.arms === 'headhold' || o.arms === 'worry') civOnHead(g, r, k, short, o.arms === 'worry');
    if (o.gear && o.gear.hat) tcertHat(g, r, o.gear.hat);
    if (o.sick && o.sick !== 'sling') civSick(g, r, o.sick, k);
    if (o.arms === 'cover' || muf) civMuffle(g, r, k);
  });
  if ((o.old || (k.vet && k.sd % 2)) && !cr && lo <= 1 && !o.aid && !o.baby) {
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
  if (carry === 'umb') civUmbrella(g, r, k.sd);
  skyMan(g, r, !!(o.gear && o.gear.vest), cr);
}

/** 在 (x, y) 畫一位民眾，a 為面向 @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} a @param {number} r @param {any} o 見 tacCivFig */
function civAt(g, x, y, a, r, o) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  tacCivFig(g, r, o);
  g.restore();
}
