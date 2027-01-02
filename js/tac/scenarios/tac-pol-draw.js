// 戰術指揮：警察／軍方人員與車輛俯視圖（員警、霹靂小組、NPASOG、陸戰隊特勤隊；巡邏車、警用速克達、霹靂廂型車、維安裝甲車、軍用越野車）
// 人物與消防／民眾共用 tac-draw-crew.js 的基準尺寸與部件；車頭／人物面向 +x
'use strict';
// 六層武裝／維安人員外觀：員警、霹靂小組、NPASOG、陸戰隊特勤隊、陸軍步兵班、後備步兵班
const TAC_POL_LOOK = {
  patrol: { body: '#1e3a8a', glove: '#d6b49a', tag: '#2563eb', nm: '警' },
  swat: { body: '#1c2742', glove: '#111827', tag: '#1e40af', nm: '霹靂' },
  npasog: { body: '#17181c', glove: '#0b0b0d', tag: '#4338ca', nm: 'NPASOG' },
  marine: { body: '#4a5a36', glove: '#3f3a2c', tag: '#4d7c0f', nm: '陸戰特勤' },
  infantry: { body: '#4d6136', glove: '#3d372a', tag: '#65a30d', nm: '步兵班' },
  reserve: { body: '#5a633b', glove: '#4b4333', tag: '#ca8a04', nm: '後備步兵' },
};
const TAC_MARINE_CAMO = ['#5b6b3c', '#3d4a2a', '#7a6f4a', '#2a2f22', '#4f5d33'];
const TAC_INF_CAMO = ['#5f7440', '#3d4c29', '#7d734c', '#2b3222', '#4c5e34'];
const TAC_RES_CAMO = ['#636b43', '#495232', '#8a7a52', '#3a3f28', '#566039'];

// 俯視單一警員／軍方人員（已平移、旋轉到該員位置與朝向；+x 為面向）
// o：step 步伐、kneel 蹲姿、gun shield|rifle|baton|pistol、hands 雙手前伸、light 槍燈、laser 雷射、rec 後座力、id 這個人的固定編號（身形）、pk 背負裝備（見 tacPolPack）、viz 反光背心、bv 互毆時霹靂改穿巡邏裝、saw 班用機槍
// 國軍制式防護面具（俯視：面罩＋雙側濾毒罐）
function tacGasMask(g, r) {
  g.fillStyle = '#16181a';
  g.beginPath();
  g.ellipse(r * 0.58, 0, r * 0.2, r * 0.4, 0, 0, TAU);
  g.fill();
  for (const y of [-1, 1]) {
    g.fillStyle = '#2b2f2a';
    g.beginPath();
    g.arc(r * 0.6, y * r * 0.46, r * 0.17, 0, TAU);
    g.fill();
    g.fillStyle = '#55604a';
    g.beginPath();
    g.arc(r * 0.6, y * r * 0.46, r * 0.08, 0, TAU);
    g.fill();
  }
}

function tacRtfOfficer(g, tier, ur, o) {
  if (o.bv) tier = 'patrol';
  if (!TAC_POL_LOOK[tier]) tier = 'patrol';
  const L = TAC_POL_LOOK[tier],
    r = ur,
    k = o.kneel || 0,
    bs = o.low ? 1 : 1 - k * 0.12,
    rc = (o.rec || 0) * r * 0.4,
    isMar = tier === 'marine',
    isInf = tier === 'infantry',
    isRes = tier === 'reserve',
    mil = isMar || isInf || isRes;
  const lo = o.low || 0,
    fine = tacPFine(g, r),
    w = tacPWho(o.id);
  if (o.id !== undefined) g.scale(w.ht, w.ht * w.wd);
  if (lo) tacPLowShadow(g, r, lo);
  else tacPShadow(g, r);
  // 腳：蹲姿單膝前伸；行走時左右腳交替；煙裡壓低時見 tac-draw-low.js
  const boot = isRes ? '#3f3424' : mil ? '#5c4a32' : '#0b1020';
  g.fillStyle = boot;
  if (lo) tacPLowLegs(g, r, lo, o.step || 0, isMar ? '#4f5d33' : isInf ? '#536738' : isRes ? '#5f6840' : L.body, boot);
  else if (k > 0.5) {
    g.beginPath();
    g.ellipse(r * 0.78, r * 0.42, r * 0.46, r * 0.24, 0, 0, TAU);
    g.fill();
    g.beginPath();
    g.ellipse(-r * 0.72, -r * 0.3, r * 0.36, r * 0.22, 0, 0, TAU);
    g.fill();
  } else tacPFeet(g, r, o.step || 0, boot);
  // 槍燈／手電筒光錐
  if (o.light) {
    const gr = g.createRadialGradient(r, 0, r * 0.3, r, 0, r * 7.5);
    gr.addColorStop(0, 'rgba(254,249,195,.3)');
    gr.addColorStop(1, 'rgba(254,249,195,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(r * 1.4, 0);
    g.arc(r * 1.4, 0, r * 7.5, -0.3, 0.3);
    g.closePath();
    g.fill();
  }
  tacPLowBody(g, r, lo, () => tacPolBody(g, r, tier, L, bs, o, w, fine));
  // 手臂與裝備
  const armCol = isMar ? '#4f5d33' : isInf ? '#536738' : isRes ? '#5f6840' : L.body;
  const arm = (x0, y0, x1, y1) => tacPArm(g, r, x0, y0, x1, y1, armCol, tier === 'patrol' ? w.skin : L.glove, 0.38);
  if (o.gun === 'shield') {
    arm(r * 0.1, -r * 0.7, r * 0.85, -r * 0.35);
    arm(r * 0.1, r * 0.7, r * 0.7, r * 0.5);
    tacPolShield(g, r, fine);
  } else if (o.gun === 'rifle') {
    arm(r * 0.05, -r * 0.6, r * 1.25 - rc, r * 0.08);
    arm(r * 0.1, r * 0.6, r * 0.5 - rc, r * 0.32);
    const ln = tier === 'npasog' ? 2.3 : o.saw ? 2.45 : mil ? 2.2 : 1.95;
    tacPolRifle(g, r, tier, ln, rc, !!o.saw, fine);
    if (o.laser) {
      g.strokeStyle = 'rgba(74,222,128,.55)';
      g.lineWidth = 0.9;
      g.beginPath();
      g.moveTo(r * 2.2 - rc, r * 0.12);
      g.lineTo(r * 8, r * 0.12);
      g.stroke();
    }
  } else if (o.gun === 'baton') {
    arm(r * 0.1, -r * 0.62, r * 0.7, -r * 0.75);
    arm(r * 0.1, r * 0.62, r * 0.85 - rc, r * 0.3);
    g.strokeStyle = '#111827';
    g.lineWidth = r * 0.2;
    g.beginPath();
    g.moveTo(r * 0.85 - rc, r * 0.3);
    g.lineTo(r * 2.05 - rc, r * 0.05);
    g.stroke();
    g.fillStyle = '#facc15';
    g.fillRect(-r * 0.35, -r * 0.95, r * 0.35, r * 0.2);
  } // 腰間電擊槍
  else if (o.gun === 'pistol') {
    arm(r * 0.1, -r * 0.62, r * 1.0 - rc, -r * 0.05);
    arm(r * 0.1, r * 0.62, r * 1.0 - rc, r * 0.05);
    g.fillStyle = '#0b0f17';
    g.fillRect(r * 1.0 - rc, -r * 0.1, r * 0.5, r * 0.2);
  } else if (o.hands && o.cpr) {
    const k = Math.abs(Math.sin(o.cpr * 9)) * 0.18;
    arm(0, -r * 0.62, r * (1.2 - k), -r * 0.08);
    arm(0, r * 0.62, r * (1.2 - k), r * 0.08);
  } // 胸外按壓
  else if (o.hands) {
    arm(0, -r * 0.62, r * 0.95, -r * 0.4);
    arm(0, r * 0.62, r * 0.95, r * 0.4);
  } else if (lo > 1) tacPLowArms(g, r, o.step || 0, armCol, L.glove, 0.38);
  else {
    const sw = (o.step || 0) * r * 0.45;
    arm(0, -r * 0.72, r * 0.5 + sw, -r * 1.02);
    arm(0, r * 0.72, r * 0.5 - sw, r * 1.02);
  }
  // 開火槍口焰（後座力期間）
  if (o.flash && (o.gun === 'rifle' || o.gun === 'pistol')) {
    const mx = o.gun === 'rifle' ? r * (tier === 'npasog' ? 2.66 : o.saw ? 2.45 : mil ? 2.2 : 1.95) - rc : r * 1.5 - rc,
      my = o.gun === 'rifle' ? r * 0.12 : 0;
    g.fillStyle = 'rgba(253,224,71,.9)';
    g.beginPath();
    for (let k = 0; k < 8; k++) {
      const an = (k * Math.PI) / 4,
        rr = k % 2 ? r * 0.18 : r * 0.5;
      g.lineTo(mx + r * 0.25 + Math.cos(an) * rr, my + Math.sin(an) * rr);
    }
    g.closePath();
    g.fill();
    g.fillStyle = '#fff7ed';
    g.beginPath();
    g.arc(mx + r * 0.22, my, r * 0.14, 0, TAU);
    g.fill();
  }
  // 隊長／班長回報：肩上無線電訊號
  if (o.radio && Math.floor(o.radio * 2.5) % 3 !== 2) {
    g.strokeStyle = mil ? 'rgba(190,242,100,.82)' : 'rgba(125,211,252,.75)';
    g.lineWidth = Math.max(0.5, r * 0.08);
    for (const k of [1, 1.6]) {
      g.beginPath();
      g.arc(-r * 0.05, -r * 0.95, r * 0.3 * k, -2.4, -0.7);
      g.stroke();
    }
  }
  tacPLowHead(g, r, lo, () => tacPolHead(g, r, tier, o, w, fine));
  skyMan(g, r);
}

/** 軍警的軀幹：制服、背心與背上、腰間的裝備 @param {CanvasRenderingContext2D} g @param {number} r @param {string} tier @param {any} L 見 TAC_POL_LOOK @param {number} bs 蹲姿的左右縮放 @param {any} o @param {ReturnType<typeof tacPWho>} w @param {boolean} fine */
function tacPolBody(g, r, tier, L, bs, o, w, fine) {
  const isMar = tier === 'marine',
    isInf = tier === 'infantry',
    isRes = tier === 'reserve',
    mil = isMar || isInf || isRes;
  // 軀幹（制服／戰術服／數位迷彩）
  tacPTorso(g, r, L.body, 'rgba(0,0,0,.4)', bs);
  if (mil) {
    const pal = isMar ? TAC_MARINE_CAMO : isInf ? TAC_INF_CAMO : TAC_RES_CAMO;
    tacPClip(g, r, () => tacPCamo(g, -r, -r * 1.2, r * 2, r * 2.4, pal, Math.max(0.8, r * 0.26)), bs);
  }
  tacPRim(g, r, mil ? 'rgba(206,214,170,.3)' : 'rgba(148,172,214,.45)', bs);
  // 背心
  if (tier === 'patrol') {
    g.fillStyle = '#1f2430';
    scRR(g, -r * 0.6, -r * 0.94 * bs, r * 1.12, r * 1.88 * bs, r * 0.32);
    g.fill();
    g.strokeStyle = 'rgba(148,163,184,.4)';
    g.lineWidth = Math.max(0.5, r * 0.08);
    g.stroke();
    g.fillStyle = '#e5e7eb';
    g.fillRect(-r * 0.52, -r * 0.72 * bs, r * 0.2, r * 1.44 * bs); // 背後「警察 POLICE」反光識別條
    g.fillStyle = '#facc15';
    g.beginPath();
    g.arc(r * 0.3, -r * 0.36, r * 0.13, 0, TAU);
    g.fill(); // 胸前警徽
    g.fillStyle = '#0b0f17';
    if (fine) tacPolDuty(g, r, w, !!o.viz, !!o.gun);
    else if (o.viz) {
      g.fillStyle = '#d9ec3c';
      scRR(g, -r * 0.6, -r * 0.94 * bs, r * 1.12, r * 1.88 * bs, r * 0.32);
      g.fill();
    } else g.fillRect(-r * 0.12, -r * 1.02 * bs, r * 0.3, r * 0.22);
  } // 肩上無線電
  else {
    // 背包、破門槌這些畫在背心後面
    if (fine && o.id !== undefined) tacPolPack(g, r, tier, o.pk === undefined ? w.kit % 2 : o.pk);
    const pc =
        tier === 'swat' ? '#111a2e' : tier === 'npasog' ? '#3a3b40' : isInf ? '#4c5834' : isRes ? '#525937' : '#4b5536',
      pouch =
        tier === 'swat' ? '#1f2a44' : tier === 'npasog' ? '#26272b' : isInf ? '#857452' : isRes ? '#6e6542' : '#7a6a48';
    g.fillStyle = pc;
    scRR(g, -r * 0.64, -r * 1.0 * bs, r * 1.24, r * 2.0 * bs, r * 0.26);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.5)';
    g.lineWidth = Math.max(0.5, r * 0.09);
    g.stroke();
    g.fillStyle = pouch;
    for (let j = -1; j <= 1; j++) (scRR(g, r * 0.2, j * r * 0.5 - r * 0.17, r * 0.32, r * 0.34, r * 0.06), g.fill()); // 胸前彈匣袋
    g.fillStyle =
      tier === 'swat' ? '#e5e7eb' : tier === 'npasog' ? '#6b7280' : isInf ? '#3a4626' : isRes ? '#42482c' : '#3d4a2a';
    g.fillRect(-r * 0.5, -r * 0.5 * bs, r * 0.36, r * 1.0 * bs); // 背後識別片／水袋／雜物袋
    if (tier === 'npasog') {
      g.fillStyle = '#9ca3af';
      g.fillRect(-r * 0.44, -r * 0.2, r * 0.22, r * 0.4);
    } // 紅外線識別章
    if (isMar) {
      g.fillStyle = '#1f2a14';
      g.fillRect(-r * 0.46, -r * 0.86 * bs, r * 0.18, r * 0.18);
      g.fillStyle = '#e5e7eb';
      g.fillRect(-r * 0.44, -r * 0.84 * bs, r * 0.06, r * 0.14);
      // 化防裝備：後腰防毒面具袋（含備用濾罐）、左後腰化學偵檢紙／解毒針袋（沙色、紅條）
      g.fillStyle = '#3b4a24';
      scRR(g, -r * 0.92, r * 0.18 * bs, r * 0.46, r * 0.66 * bs, r * 0.14);
      g.fill();
      g.strokeStyle = 'rgba(0,0,0,.5)';
      g.lineWidth = Math.max(0.5, r * 0.07);
      g.stroke();
      g.fillStyle = '#1b1f17';
      g.beginPath();
      g.arc(-r * 0.69, r * 0.51 * bs, r * 0.16, 0, TAU);
      g.fill();
      g.fillStyle = '#4b5a2e';
      g.beginPath();
      g.arc(-r * 0.69, r * 0.51 * bs, r * 0.08, 0, TAU);
      g.fill();
      g.fillStyle = '#d6c38a';
      scRR(g, -r * 0.9, -r * 0.72 * bs, r * 0.4, r * 0.4 * bs, r * 0.08);
      g.fill();
      g.fillStyle = '#b91c1c';
      g.fillRect(-r * 0.86, -r * 0.56 * bs, r * 0.32, r * 0.08);
    } else if (isInf) {
      // 陸軍步兵班：後腰戰術水袋＋小雜物包；班長附細長肩部背負式無線電天線
      g.fillStyle = '#6f6244';
      scRR(g, -r * 0.86, -r * 0.46 * bs, r * 0.34, r * 0.92 * bs, r * 0.1);
      g.fill();
      if (o.radio || o.lead) {
        const sw = Math.sin((o.step || 0) * 1.6) * r * 0.18;
        g.strokeStyle = '#1f2937';
        g.lineWidth = Math.max(0.6, r * 0.07);
        g.beginPath();
        g.moveTo(-r * 0.35, -r * 0.78 * bs);
        g.lineTo(-r * 1.45, -r * 1.05 * bs + sw);
        g.stroke();
      }
    } else if (isRes) {
      // 後備步兵班：後腰水壺袋＋左肩顯眼黃橘「後備」動員臂章識別帶
      g.fillStyle = '#484f30';
      scRR(g, -r * 0.86, -r * 0.42 * bs, r * 0.32, r * 0.84 * bs, r * 0.1);
      g.fill();
      g.fillStyle = '#eab308';
      scRR(g, -r * 0.18, -r * 1.08 * bs, r * 0.44, r * 0.24 * bs, r * 0.06);
      g.fill();
      g.strokeStyle = '#713f12';
      g.lineWidth = Math.max(0.45, r * 0.06);
      g.stroke();
    }
  }
}

/** 軍警的頭：警帽、戰術盔、國軍迷彩鋼盔、後備識別盔 @param {CanvasRenderingContext2D} g @param {number} r @param {string} tier @param {any} o @param {ReturnType<typeof tacPWho>} w @param {boolean} fine */
function tacPolHead(g, r, tier, o, w, fine) {
  const isMar = tier === 'marine',
    isInf = tier === 'infantry',
    isRes = tier === 'reserve',
    mil = isMar || isInf || isRes;
  // 頭部：警帽／戰術盔／國軍迷彩鋼盔／後備識別盔
  if (tier === 'patrol') {
    if (fine) {
      // 後頸與頭髮；女警綁包頭或馬尾
      const { E } = tacPBrush(g, r);
      E(-0.1, 0, 0.5, 0.5, w.skin);
      E(-0.2, 0, 0.44, 0.46, w.hair);
      tacPHairBack(g, r, w);
    }
    g.fillStyle = '#1d2f63';
    g.beginPath();
    g.arc(r * 0.04, 0, r * 0.5, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.15)';
    g.lineWidth = Math.max(0.5, r * 0.08);
    g.stroke();
    g.fillStyle = '#0b1226';
    g.beginPath();
    g.ellipse(r * 0.46, 0, r * 0.18, r * 0.38, 0, 0, TAU);
    g.fill(); // 帽簷
    g.fillStyle = '#facc15';
    g.beginPath();
    g.arc(r * 0.28, 0, r * 0.11, 0, TAU);
    g.fill(); // 帽徽
    tacPGloss(g, r, 0, 0.16);
  } else {
    const hc =
      tier === 'swat' ? '#1f2c4d' : tier === 'npasog' ? '#1c1c20' : isInf ? '#55663a' : isRes ? '#5c643c' : '#5a6440';
    g.fillStyle = hc;
    g.beginPath();
    g.arc(r * 0.04, 0, r * 0.56, 0, TAU);
    g.fill();
    if (mil) {
      const hpal = isMar ? TAC_MARINE_CAMO : isInf ? TAC_INF_CAMO : TAC_RES_CAMO;
      tacPolClip(g, r * 0.04, 0, r * 0.56, () =>
        tacPCamo(g, -r * 0.6, -r * 0.6, r * 1.3, r * 1.2, hpal, Math.max(0.7, r * 0.22)),
      );
    }
    g.strokeStyle = 'rgba(255,255,255,.18)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.arc(r * 0.04, 0, r * 0.56, 0, TAU);
    g.stroke();
    tacPGloss(g, r, 0.05, mil ? 0.13 : 0.2);
    if (fine && !isRes) {
      // 盔側導軌與後方魔鬼氈識別片
      const { R } = tacPBrush(g, r);
      for (const s of [-1, 1]) R(-0.24, s * 0.5 - 0.05, 0.5, 0.1, '#0b0f17', 0.03);
      R(-0.46, -0.13, 0.14, 0.26, tier === 'swat' ? '#dbe3ee' : mil ? '#2c3420' : '#4b5563', 0.03);
    }
    if (!isRes) {
      g.fillStyle = '#0b0f17';
      g.beginPath();
      g.arc(0, -r * 0.58, r * 0.18, 0, TAU);
      g.arc(0, r * 0.58, r * 0.18, 0, TAU);
      g.fill(); // 耳罩通訊（後備鋼盔為傳統全罩耳廓無外露耳罩）
    }
    if (tier === 'npasog') {
      g.fillStyle = '#0b0b0d';
      scRR(g, r * 0.34, -r * 0.3, r * 0.2, r * 0.6, r * 0.06);
      g.fill(); // 雙眼夜視鏡：橋接座＋左右兩支鏡筒
      for (const y of [-0.19, 0.19]) {
        g.fillStyle = '#151518';
        g.fillRect(r * 0.5, y * r - r * 0.12, r * 0.3, r * 0.24);
        g.fillStyle = '#22c55e';
        g.fillRect(r * 0.78, y * r - r * 0.08, r * 0.07, r * 0.16);
      }
    } else if (isMar) {
      if (o.cbrn) tacGasMask(g, r);
      g.fillStyle = '#1f2a14';
      g.fillRect(r * 0.36, -r * 0.14, r * 0.3, r * 0.28);
      g.fillStyle = '#22c55e';
      g.fillRect(r * 0.62, -r * 0.08, r * 0.08, r * 0.16);
    } else if (isInf) {
      if (o.cbrn) tacGasMask(g, r);
      // 陸軍步兵班：戰術風鏡綁於盔前＋後方微光貓眼條
      g.fillStyle = '#111827';
      scRR(g, r * 0.34, -r * 0.34, r * 0.24, r * 0.68, r * 0.08);
      g.fill();
      g.strokeStyle = '#64748b';
      g.lineWidth = Math.max(0.45, r * 0.06);
      g.stroke();
      g.fillStyle = '#a3e635';
      g.fillRect(-r * 0.48, -r * 0.18, r * 0.1, r * 0.12);
      g.fillRect(-r * 0.48, r * 0.06, r * 0.1, r * 0.12);
    } else if (isRes) {
      if (o.cbrn) tacGasMask(g, r);
      // 後備步兵班：傳統盔帶＋顯眼金黃識別條於盔後
      g.strokeStyle = '#272d1b';
      g.lineWidth = Math.max(0.7, r * 0.1);
      g.beginPath();
      g.arc(r * 0.04, 0, r * 0.46, -1.3, 1.3);
      g.stroke();
      g.fillStyle = '#facc15';
      g.fillRect(-r * 0.49, -r * 0.24, r * 0.14, r * 0.48);
    } else {
      g.fillStyle = '#0f172a';
      g.fillRect(r * 0.38, -r * 0.34, r * 0.22, r * 0.68);
    }
  }
}
