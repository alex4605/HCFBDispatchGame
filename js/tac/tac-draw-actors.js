// 戰術指揮繪製：受困民眾（消防人員見 tac-draw-crew.js）、ICS 開設站點與桶裝瓦斯鋼瓶俯視圖元
'use strict';
// 俯視受困／待救民眾：依狀態繪製倒地（含四肢、衣物、頭髮、意識揮手與危急警示圈）、臥床（含床墊枕頭棉被）、站立／揮手呼救、蹲姿待救或擔架搬運
// 民眾共用俯視人形（面向 +x；與消防／警察同一基準尺寸）：
// o.arms：'' 自然擺臂／wave 揮手呼救／point 指責／lecture 比手畫腳／open 攤手安撫／headhold 抱頭／crouch 抱膝蹲坐／hands 雙手前伸
// o.hs 髮型（0 短髮、1 長髮、2 馬尾、3 長者白髮）；o.prop 手持物；o.crouch 蹲坐（肩膀較寬、手臂收攏）
function tacCivFig(g, r, o) {
  const sd = Math.abs((o.seed || 0) | 0),
    T = o.T || 0,
    skin = o.skin || '#e8c6ad',
    coat = o.coat || '#64748b',
    pant = o.pant || '#334155';
  const hs = o.hs !== undefined ? o.hs : o.old ? 3 : sd % 4 === 1 ? 1 : sd % 4 === 3 ? 2 : 0,
    hair = hs === 3 ? '#d6d3d1' : o.hair || TAC_VHAIR[sd % TAC_VHAIR.length];
  const wk = o.walk || 0,
    cr = !!o.crouch;
  tacPShadow(g, r, cr ? 1.05 : 1);
  if (wk) {
    g.fillStyle = '#1c1917';
    g.beginPath();
    g.ellipse(wk * r * 0.5, -r * 0.42, r * 0.3, r * 0.19, 0, 0, TAU);
    g.ellipse(-wk * r * 0.5, r * 0.42, r * 0.3, r * 0.19, 0, 0, TAU);
    g.fill();
  }
  const A = (x1, y1, s) => tacPArm(g, r, 0, s * r * 0.8, x1, y1, coat, skin, 0.34);
  const ar = o.arms || '',
    ph = T * 8 + sd;
  if (ar === 'wave') {
    const wv = Math.sin(T * 10 + sd) * 0.55;
    A(r * 1.25, -r * (0.75 - wv), -1);
    A(r * 0.85, r * 0.75, 1);
  } else if (ar === 'point') {
    A(r * 1.75, -r * 0.15, -1);
    A(-r * 0.1, r * 1.05, 1);
  } else if (ar === 'lecture') {
    const w = Math.sin(T * 7 + sd) * 0.35;
    A(r * (1.3 + w), -r * (0.35 - w * 0.4), -1);
    A(r * (1.05 - w), r * 0.55, 1);
  } else if (ar === 'open') {
    A(r * 1.15, -r * 0.75, -1);
    A(r * 1.15, r * 0.75, 1);
  } else if (ar === 'headhold') {
    A(r * 0.35, -r * 0.42, -1);
    A(r * 0.35, r * 0.42, 1);
  } else if (ar === 'crouch') {
    A(r * 0.72, -r * 0.48, -1);
    A(r * 0.72, r * 0.48, 1);
  } else if (ar === 'hands') {
    A(r * 0.95, -r * 0.4, -1);
    A(r * 0.95, r * 0.4, 1);
  } else if (ar === 'punch') {
    const k = Math.max(0, Math.sin(T * 9 + sd));
    A(r * (0.7 + k * 0.9), -r * (0.35 - k * 0.2), -1);
    A(r * (1.3 - k * 0.6), r * 0.32, 1);
  } else if (o.run && wk) {
    const sw = wk * 0.7;
    A(r * (0.55 + sw), -r * 0.7, -1);
    A(r * (0.55 - sw), r * 0.7, 1);
  } // 奔跑：手肘彎曲大幅擺臂
  else {
    const sw = (o.pace ? Math.sin(ph) * 0.35 : 0) + wk * 0.35;
    A(r * (0.45 + sw), -r * 0.98, -1);
    A(r * (0.45 - sw), r * 0.98, 1);
  }
  tacPTorso(g, r, coat, 'rgba(0,0,0,.3)', cr ? 1.04 : 1);
  if (cr) {
    g.fillStyle = pant;
    g.beginPath();
    g.ellipse(r * 0.86, -r * 0.36, r * 0.36, r * 0.24, 0, 0, TAU);
    g.ellipse(r * 0.86, r * 0.36, r * 0.36, r * 0.24, 0, 0, TAU);
    g.fill(); // 蹲坐時膝蓋露在前方
    if (o.arms === 'crouch') {
      g.fillStyle = skin;
      g.beginPath();
      g.arc(r * 1.0, -r * 0.2, r * 0.17, 0, TAU);
      g.arc(r * 1.0, r * 0.2, r * 0.17, 0, TAU);
      g.fill();
    }
  }
  // 衣領／肩線（區分上衣款式：T 恤圓領、襯衫立領、帽 T 帽兜）
  const sty = sd % 3;
  if (sty === 2) {
    g.fillStyle = 'rgba(0,0,0,.22)';
    g.beginPath();
    g.ellipse(-r * 0.4, 0, r * 0.32, r * 0.5, 0, 0, TAU);
    g.fill();
  } else {
    g.strokeStyle = sty ? 'rgba(255,255,255,.4)' : 'rgba(0,0,0,.22)';
    g.lineWidth = Math.max(0.5, r * 0.1);
    g.beginPath();
    g.arc(r * 0.1, 0, r * 0.66, Math.PI * 0.6, Math.PI * 1.4);
    g.stroke();
  }
  // 手持物
  const pr = o.prop;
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
  }
  // 頭部：膚色臉朝前、髮型（短髮／長髮披肩／馬尾／長者白髮略禿）
  if (hs === 1) {
    g.fillStyle = hair;
    g.beginPath();
    g.ellipse(-r * 0.22, 0, r * 0.5, r * 0.6, 0, 0, TAU);
    g.fill();
  } // 長髮披在肩上
  g.fillStyle = skin;
  g.beginPath();
  g.arc(r * 0.12, 0, r * 0.5, 0, TAU);
  g.fill();
  g.fillStyle = hair;
  g.beginPath();
  g.arc(r * 0.04, 0, r * 0.5, Math.PI * 0.52, Math.PI * 1.48);
  g.closePath();
  g.fill();
  if (hs !== 3) {
    g.beginPath();
    g.ellipse(-r * 0.02, 0, r * 0.36, r * 0.47, 0, 0, TAU);
    g.fill();
  } else {
    g.fillStyle = skin;
    g.beginPath();
    g.ellipse(r * 0.02, 0, r * 0.2, r * 0.26, 0, 0, TAU);
    g.fill();
  } // 長者頭頂略禿
  if (hs === 2) {
    g.fillStyle = hair;
    g.beginPath();
    g.ellipse(-r * 0.56, 0, r * 0.2, r * 0.15, 0, 0, TAU);
    g.fill();
  } // 馬尾
  if (o.old) {
    g.strokeStyle = '#78350f';
    g.lineWidth = Math.max(1, r * 0.16);
    g.beginPath();
    g.moveTo(r * 0.2, r * 1.05);
    g.lineTo(r * 1.15, r * 1.2);
    g.stroke();
  } // 拐杖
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
  skyMan(g, r, false, !!o.crouch);
}
const TAC_VSHIRT = ['#5b8fb9', '#c97a63', '#5f9e86', '#c29a4b', '#8d74a8', '#6d8ea0'];
const TAC_VPANT = ['#334155', '#3f3f46', '#475569', '#2e3440'];
const TAC_VHAIR = ['#1f1b18', '#332820', '#4a3c32', '#635a52'];
function tacVicDraw(g, x, y, sc, ang, opt) {
  opt = opt || {};
  const pose = opt.pose || 'lie',
    sd = Math.abs((opt.seed || 0) | 0),
    vh = opt.vh === undefined ? 1 : opt.vh,
    T = opt.T || 0;
  const shirt = opt.coat || TAC_VSHIRT[sd % TAC_VSHIRT.length],
    pant = TAC_VPANT[sd % TAC_VPANT.length],
    hair = TAC_VHAIR[sd % TAC_VHAIR.length],
    skin = '#e8c6ad';
  g.save();
  g.translate(x, y);
  g.rotate(ang || 0);
  if (pose === 'stand' || pose === 'crouch' || pose === 'sit') {
    tacCivFig(g, sc, {
      coat: shirt,
      pant,
      hair,
      skin,
      seed: sd,
      T,
      walk: opt.walk || 0,
      arms: opt.arms || (opt.wave ? 'wave' : pose === 'stand' ? '' : 'crouch'),
      run: opt.run,
      crouch: pose !== 'stand',
      buddyMask: opt.buddyMask,
    });
    g.restore();
    return;
  }
  // 倒地（lie）／臥床（bed）／擔架搬運（carry）／明顯死亡（doa）：人朝 +x（頭在右、腳在左）
  const L = sc;
  if (pose === 'doa') {
    // 明顯死亡：白布覆蓋輪廓＋布摺陰影＋鑑識標記（01）與靜止警戒框
    g.fillStyle = 'rgba(0,0,0,.38)';
    g.beginPath();
    g.ellipse(1, 1.8, L * 1.04, L * 0.5, 0, 0, TAU);
    g.fill();
    // 白布覆蓋本體（頭側微隆、腳側略收）
    g.fillStyle = '#f1f5f9';
    scRR(g, -L * 0.96, -L * 0.42, L * 1.92, L * 0.84, L * 0.34);
    g.fill();
    g.strokeStyle = '#94a3b8';
    g.lineWidth = Math.max(0.8, L * 0.08);
    g.stroke();
    // 頭部覆蓋隆起與自然布褶
    g.fillStyle = '#e2e8f0';
    g.beginPath();
    g.ellipse(L * 0.56, 0, L * 0.26, L * 0.22, 0, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(100,116,139,.48)';
    g.lineWidth = Math.max(0.6, L * 0.06);
    g.beginPath();
    g.moveTo(L * 0.24, -L * 0.34);
    g.quadraticCurveTo(L * 0.16, 0, L * 0.28, L * 0.34);
    g.moveTo(-L * 0.32, -L * 0.36);
    g.quadraticCurveTo(-L * 0.4, 0, -L * 0.26, L * 0.36);
    g.stroke();
    // 鑑識標示牌（警方到場保全或刑案）
    if (opt.pol) {
      g.fillStyle = '#facc15';
      g.fillRect(L * 0.92, -L * 0.62, L * 0.42, L * 0.36);
      g.strokeStyle = '#854d0e';
      g.lineWidth = 0.7;
      g.strokeRect(L * 0.92, -L * 0.62, L * 0.42, L * 0.36);
    }
    g.restore();
    return;
  }
  if (pose === 'bed') {
    // 病床／床墊、枕頭、棉被
    const crit = vh < 0.5,
      pu = 0.5 + 0.5 * Math.sin(T * (crit ? 7 : 3.5) + sd);
    g.fillStyle = 'rgba(0,0,0,.34)';
    scRR(g, -L * 1.08 + 1.5, -L * 0.58 + 1.5, L * 2.18, L * 1.16, L * 0.16);
    g.fill();
    g.fillStyle = '#dce4ec';
    scRR(g, -L * 1.08, -L * 0.58, L * 2.18, L * 1.16, L * 0.16);
    g.fill();
    g.strokeStyle = crit ? 'rgba(239,68,68,' + (0.45 + 0.45 * pu).toFixed(2) + ')' : 'rgba(70,85,105,.65)';
    g.lineWidth = crit ? 1.4 : 0.9;
    g.stroke();
    g.fillStyle = '#f8fafc';
    scRR(g, L * 0.46, -L * 0.42, L * 0.5, L * 0.84, L * 0.12);
    g.fill(); // 枕頭
    // 人體上身與手臂
    g.fillStyle = shirt;
    scRR(g, -L * 0.1, -L * 0.34, L * 0.64, L * 0.68, L * 0.18);
    g.fill();
    g.strokeStyle = shirt;
    g.lineWidth = Math.max(1.5, L * 0.18);
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(L * 0.38, -L * 0.32);
    g.lineTo(-L * 0.05, -L * 0.42);
    g.moveTo(L * 0.38, L * 0.32);
    g.lineTo(-L * 0.05, L * 0.42);
    g.stroke();
    // 棉被覆蓋下半身
    g.fillStyle = '#7ca8c9';
    scRR(g, -L * 0.98, -L * 0.48, L * 1.06, L * 0.96, L * 0.12);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.32)';
    g.fillRect(L * 0.02, -L * 0.48, L * 0.1, L * 0.96); // 被緣摺邊
    // 頭與髮型
    g.fillStyle = skin;
    g.beginPath();
    g.arc(L * 0.68, 0, L * 0.24, 0, TAU);
    g.fill();
    g.fillStyle = hair;
    g.beginPath();
    g.arc(L * 0.72, 0, L * 0.23, -Math.PI * 0.48, Math.PI * 0.48);
    g.closePath();
    g.fill();
    g.lineCap = 'butt';
    g.restore();
    if (vh < 0.95) {
      const bw = Math.max(14, L * 1.7),
        bh = 2.8,
        bx = x - bw / 2,
        by = y + L * 0.72;
      g.fillStyle = 'rgba(0,0,0,.7)';
      g.fillRect(bx, by, bw, bh);
      g.fillStyle = vh > 0.6 ? '#5dcaa5' : vh > 0.35 ? '#f59e0b' : '#ef4444';
      g.fillRect(bx, by, bw * Math.max(0, Math.min(1, vh)), bh);
    }
    return;
  }
  if (pose === 'carry') {
    // 橘色／鋁合金救護擔架＋固定帶＋受困民眾（opt.bed === 'none'：擔架由呼叫端另畫，例如救護車推床）
    if (opt.bed !== 'none') {
      g.fillStyle = 'rgba(0,0,0,.38)';
      scRR(g, -L * 1.05 + 1, -L * 0.52 + 1, L * 2.1, L * 1.04, L * 0.2);
      g.fill();
      g.fillStyle = '#e5e7eb';
      scRR(g, -L * 1.05, -L * 0.52, L * 2.1, L * 1.04, L * 0.2);
      g.fill();
      g.strokeStyle = '#d97706';
      g.lineWidth = Math.max(1.2, L * 0.12);
      g.stroke();
    }
    // 雙腿與上身
    g.strokeStyle = pant;
    g.lineWidth = Math.max(1.4, L * 0.2);
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-L * 0.18, -L * 0.14);
    g.lineTo(-L * 0.82, -L * 0.15);
    g.moveTo(-L * 0.18, L * 0.14);
    g.lineTo(-L * 0.82, L * 0.15);
    g.stroke();
    g.fillStyle = shirt;
    scRR(g, -L * 0.22, -L * 0.3, L * 0.68, L * 0.6, L * 0.18);
    g.fill();
    g.fillStyle = skin;
    g.beginPath();
    g.arc(L * 0.64, 0, L * 0.23, 0, TAU);
    g.fill();
    g.fillStyle = hair;
    g.beginPath();
    g.arc(L * 0.68, 0, L * 0.22, -Math.PI * 0.48, Math.PI * 0.48);
    g.closePath();
    g.fill();
    // 擔架固定帶
    g.fillStyle = 'rgba(30,41,59,.75)';
    g.fillRect(-L * 0.48, -L * 0.44, L * 0.12, L * 0.88);
    g.fillRect(L * 0.12, -L * 0.44, L * 0.12, L * 0.88);
    g.lineCap = 'butt';
    g.restore();
    return;
  }
  // 一般倒地／受困民眾（pose==='lie'）
  const crit = vh < 0.5,
    pu = 0.5 + 0.5 * Math.sin(T * (crit ? 7 : 3.5) + sd);
  g.strokeStyle = crit
    ? 'rgba(239,68,68,' + (0.35 + 0.45 * pu).toFixed(2) + ')'
    : 'rgba(251,191,36,' + (0.22 + 0.32 * pu).toFixed(2) + ')';
  g.lineWidth = Math.max(1.1, L * 0.1);
  g.beginPath();
  g.ellipse(0, 0, L * 1.08, L * 0.66, 0, 0, TAU);
  g.stroke();
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.beginPath();
  g.ellipse(1, 1.5, L * 0.92, L * 0.46, 0, 0, TAU);
  g.fill();
  // 雙腿與鞋子（微彎呈現倒地自然姿態）
  const bent = crit ? 0.16 : 0.08;
  g.strokeStyle = pant;
  g.lineWidth = Math.max(1.6, L * 0.21);
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-L * 0.16, -L * 0.14);
  g.lineTo(-L * 0.54, -L * (0.18 + bent));
  g.lineTo(-L * 0.88, -L * 0.16);
  g.moveTo(-L * 0.16, L * 0.14);
  g.lineTo(-L * 0.52, L * (0.22 + bent));
  g.lineTo(-L * 0.84, L * 0.26);
  g.stroke();
  g.fillStyle = '#1c1917';
  g.beginPath();
  g.arc(-L * 0.92, -L * 0.16, L * 0.1, 0, TAU);
  g.arc(-L * 0.88, L * 0.26, L * 0.1, 0, TAU);
  g.fill();
  // 軀幹與衣領
  g.fillStyle = shirt;
  scRR(g, -L * 0.22, -L * 0.31, L * 0.64, L * 0.62, L * 0.2);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.32)';
  g.lineWidth = 0.7;
  g.stroke();
  // 雙臂與手掌（仍有意識時單手微微晃動求救）
  const wv = !crit ? Math.sin(T * 5 + sd) * 0.16 : 0;
  g.strokeStyle = shirt;
  g.lineWidth = Math.max(1.4, L * 0.16);
  g.beginPath();
  g.moveTo(L * 0.32, -L * 0.28);
  g.lineTo(L * (0.52 + wv), -L * (0.52 - wv * 0.5));
  g.moveTo(L * 0.32, L * 0.28);
  g.lineTo(L * 0.08, L * 0.52);
  g.stroke();
  g.fillStyle = skin;
  g.beginPath();
  g.arc(L * (0.55 + wv), -L * (0.54 - wv * 0.5), L * 0.1, 0, TAU);
  g.arc(L * 0.06, L * 0.54, L * 0.1, 0, TAU);
  g.fill();
  // 頭部與髮型
  g.fillStyle = skin;
  g.beginPath();
  g.arc(L * 0.62, 0, L * 0.25, 0, TAU);
  g.fill();
  g.fillStyle = hair;
  g.beginPath();
  g.arc(L * 0.66, 0, L * 0.24, -Math.PI * 0.52, Math.PI * 0.52);
  g.closePath();
  g.fill();
  g.lineCap = 'butt';
  g.restore();
  // 生命徵象微血條（血量低於 95% 時顯示，方便指揮官判讀優先搶救）
  if (vh < 0.95) {
    const bw = Math.max(14, L * 1.7),
      bh = 2.8,
      bx = x - bw / 2,
      by = y + L * 0.78;
    g.fillStyle = 'rgba(0,0,0,.7)';
    g.fillRect(bx, by, bw, bh);
    g.fillStyle = vh > 0.6 ? '#5dcaa5' : vh > 0.35 ? '#f59e0b' : '#ef4444';
    g.fillRect(bx, by, bw * Math.max(0, Math.min(1, vh)), bh);
  }
}
