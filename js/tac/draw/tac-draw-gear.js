// 戰術現場繪圖：手持器材升級後的樣子（熱顯像儀、破壞剪與撐開器、化物辨識光譜儀、救生氣墊）與地圖現場的 LUCAS 自動 CPR 機
// 只畫圖，不影響模擬；改造等級讀小組的 vcfg（車輛改造彙整）
'use strict';

/** 這組手上器材的等級；undefined 表示沒有分級，用原本的畫法
 * @param {TacticalState} B @param {Squad} q @param {string} act 動作 @param {any} pr 作業進度 @returns {number | undefined} */
function tacGearLv(B, q, act, pr) {
  const v = q.vcfg;
  // 熱顯像儀：0 沒有、1 手提、2 高解析、3 全組個人型
  if (act === 'search') return v ? v.ticLv : tacTIC(q) ? 1 : 0;
  // 破壞剪／撐開器：0 油壓（拖動力泵與油管）、1 電池式；幫浦車的簡易器材不分級
  if (act === 'spread' || act === 'cutter') {
    const x = q.f >= 0 ? tacCel(B, q.f, q.c) : null;
    if (v && v.elecTool) return tacRdToolOf(B, q, !!x && tacHeavy(B, x)) === 'elec' ? 1 : 0;
    return q.ty === 'resc' || q.usar ? 0 : undefined;
  }
  // 化物辨識：0 檢知管、1 FTIR／拉曼、2 遙測（隔牆掃隔壁）
  if (act === 'detect' && pr && pr.l === '化災偵檢')
    return v && v.standoffSpec && !q.epa ? 2 : q.epa || (v && v.identMult > 1.5) ? 1 : 0;
  return undefined;
}

/** 氣瓶外觀：標準碳纖、高容輕量碳纖、數位遙測（瓶身、識別環） */
const TAC_CYL_COL = [
  ['#c9d0d8', '#facc15'],
  ['#334155', '#38bdf8'],
  ['#334155', '#4ade80'],
];
/** 這組車上配備決定的穿著：氣瓶、化災防護衣材質、近火防護衣；沒有車輛配備（義消、支援單位）用標準款 @param {any} q */
function tacKitOf(q) {
  const v = q.vcfg || {};
  return { cyl: v.lookCyl || 0, hazMat: v.lookHaz || 0, prox: v.lookProx || 0 };
}
/** 面罩前的肺力閥：標準灰色；個人肺力閥橘色、外接供氣管；輕量化藍色、較小 @param {string} ldv 全市配發等級 */
function tacPValve(g, r, ldv) {
  const own = ldv === 'all_ldv',
    lite = ldv === 'lite_ldv';
  if (own) {
    g.strokeStyle = '#111827';
    g.lineWidth = Math.max(0.5, r * 0.11);
    g.beginPath();
    g.moveTo(r * 0.64, r * 0.04);
    g.quadraticCurveTo(r * 0.82, r * 0.62, r * 0.12, r * 0.74);
    g.stroke();
  }
  g.fillStyle = own ? '#f97316' : lite ? '#38bdf8' : '#64748b';
  g.beginPath();
  g.arc(r * (lite ? 0.62 : 0.64), 0, r * (own ? 0.16 : lite ? 0.1 : 0.12), 0, TAU);
  g.fill();
}

/** 扇形掃描光 @param {string} rgb */
function tacPFan(g, x, y, R, a, half, rgb, al) {
  const gr = g.createRadialGradient(x, y, 0, x, y, R);
  gr.addColorStop(0, 'rgba(' + rgb + ',' + al + ')');
  gr.addColorStop(1, 'rgba(' + rgb + ',0)');
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(x, y);
  g.arc(x, y, R, a - half, a + half);
  g.closePath();
  g.fill();
}

/** 熱顯像儀：等級越高掃得越遠越寬；個人型掛在面罩旁，雙手空出來 */
function tacPTic(g, r, t, lv) {
  if (!lv) return; // 沒有熱顯像儀：只能伸手摸索
  const k = Math.sin(t * 2.6),
    own = lv >= 3,
    hx = own ? r * 0.5 : r * 1.25,
    hy = own ? -r * 0.5 : -r * (0.25 + k * 0.55),
    a = k * 0.5;
  if (lv === 1) tacPFan(g, hx, hy, r * 4, a, 0.35, '253,224,71', 0.22);
  else {
    tacPFan(g, hx, hy, r * (own ? 6.5 : 5.5), a, own ? 0.6 : 0.5, '251,146,60', 0.3);
    tacPFan(g, hx, hy, r * 3, a, 0.22, '254,240,138', 0.28);
  }
  const w = own ? r * 0.3 : r * (lv === 2 ? 0.55 : 0.42),
    h = own ? r * 0.26 : r * (lv === 2 ? 0.52 : 0.36);
  g.fillStyle = lv === 1 ? '#f59e0b' : '#111827';
  scRR(g, hx - r * 0.1, hy - h / 2, w, h, r * 0.08);
  g.fill();
  if (lv === 1) {
    g.fillStyle = '#0f172a';
    g.fillRect(hx + r * 0.22, hy - r * 0.1, r * 0.1, r * 0.2);
    return;
  }
  // 彩色螢幕（面向使用者）
  g.fillStyle = '#f97316';
  g.fillRect(hx - r * 0.06, hy - h * 0.32, w * 0.36, h * 0.64);
  g.fillStyle = '#fef08a';
  g.fillRect(hx - r * 0.03, hy - h * 0.12, w * 0.2, h * 0.26);
}

/** 破壞器材的動力：油壓拖著動力泵與油管；電池式只有握把後的電池與前端照明 */
function tacPJawsPow(g, r, t, lv) {
  if (lv) {
    tacPFan(g, r * 1.5, 0, r * 3.2, 0, 0.42, '224,242,254', 0.34);
    g.fillStyle = '#111827';
    scRR(g, r * 0.5, -r * 0.24, r * 0.36, r * 0.48, r * 0.06);
    g.fill();
    g.fillStyle = '#4ade80';
    for (let i = 0; i < 3; i++) g.fillRect(r * 0.6, r * (-0.17 + i * 0.13), r * 0.15, r * 0.08);
    return;
  }
  // 動力泵：紅色機身隨引擎抖動、排氣；兩條油管接到器材
  const px = -r * 2.6,
    py = r * 1.5,
    j = Math.sin(t * 40) * r * 0.05;
  g.lineWidth = Math.max(0.5, r * 0.11);
  for (const [col, o] of [
    ['#111827', 0],
    ['#b45309', 0.18],
  ]) {
    g.strokeStyle = String(col);
    g.beginPath();
    g.moveTo(r * 0.8, r * (0.2 - Number(o)));
    g.quadraticCurveTo(r * 0.1, r * (1.5 + Number(o)), px, py + r * Number(o));
    g.stroke();
  }
  g.fillStyle = '#b91c1c';
  scRR(g, px - r * 0.95 + j, py - r * 0.45, r * 1.2, r * 0.95, r * 0.12);
  g.fill();
  g.fillStyle = '#1f2937';
  g.fillRect(px - r * 0.75 + j, py - r * 0.25, r * 0.6, r * 0.5);
  for (let i = 0; i < 3; i++) {
    const u = (t * 0.7 + i / 3) % 1;
    g.fillStyle = 'rgba(148,163,184,' + (0.4 * (1 - u)).toFixed(2) + ')';
    g.beginPath();
    g.arc(px - r * (1.1 + u * 1.2), py + Math.sin(i * 2 + t) * r * 0.2, r * (0.15 + u * 0.3), 0, TAU);
    g.fill();
  }
}

/** 化物辨識器材：檢知管抽氣、FTIR 雷射點測、遙測光譜儀架三腳架掃過牆 */
function tacPSpec(g, r, t, lv) {
  if (lv === 0) {
    // 手動抽氣筒＋玻璃檢知管，管內慢慢變色
    const k = 0.5 + 0.5 * Math.sin(t * 2);
    g.fillStyle = '#6b7280';
    g.fillRect(r * (0.75 - k * 0.2), -r * 0.26, r * 0.6, r * 0.28);
    g.fillStyle = '#f8fafc';
    g.fillRect(r * 1.35, -r * 0.17, r * 0.6, r * 0.1);
    g.fillStyle = '#a855f7';
    g.fillRect(r * 1.35, -r * 0.17, r * 0.6 * ((t * 0.12) % 1), r * 0.1);
    return;
  }
  if (lv === 1) {
    const on = Math.floor(t * 5) % 2;
    g.strokeStyle = 'rgba(248,72,66,' + (on ? 0.9 : 0.5) + ')';
    g.lineWidth = Math.max(0.5, r * 0.07);
    g.beginPath();
    g.moveTo(r * 1.7, -r * 0.12);
    g.lineTo(r * 3.1, -r * 0.12);
    g.stroke();
    g.fillStyle = '#ef4444';
    g.beginPath();
    g.arc(r * 3.1, -r * 0.12, r * (0.1 + on * 0.08), 0, TAU);
    g.fill();
    g.fillStyle = '#facc15';
    scRR(g, r * 0.95, -r * 0.38, r * 0.75, r * 0.52, r * 0.1);
    g.fill();
    g.fillStyle = '#0ea5e9';
    g.fillRect(r * 1.03, -r * 0.28, r * 0.34, r * 0.32);
    return;
  }
  const a = Math.sin(t * 0.9) * 1.1,
    x = r * 1.5;
  tacPFan(g, x, 0, r * 13, a, 0.16, '45,212,191', 0.42);
  tacPFan(g, x, 0, r * 13, a - 0.16 * Math.sign(Math.cos(t * 0.9)), 0.03, '204,251,241', 0.6);
  g.strokeStyle = '#374151';
  g.lineWidth = Math.max(0.6, r * 0.14);
  g.beginPath();
  for (let i = 0; i < 3; i++) {
    const b = (i * TAU) / 3 + 0.5;
    g.moveTo(x, 0);
    g.lineTo(x + Math.cos(b) * r * 0.8, Math.sin(b) * r * 0.8);
  }
  g.stroke();
  g.save();
  g.translate(x, 0);
  g.rotate(a);
  g.fillStyle = '#e2e8f0';
  scRR(g, -r * 0.42, -r * 0.36, r * 0.84, r * 0.72, r * 0.12);
  g.fill();
  g.fillStyle = '#0f766e';
  g.fillRect(r * 0.24, -r * 0.22, r * 0.24, r * 0.44);
  g.restore();
}

/** 窗下的救生氣墊：標準橘色單風機、快充雙風機、阻燃銀色表層；架設中隨進度鼓起
 * @param {number} k 充氣 0～1 @param {number} lv 0 標準、1 快充、2 阻燃快充 */
function tacCushDraw(g, x, y, a, k, lv, T) {
  const s = 0.55 + 0.45 * k,
    w = 27 * s,
    h = 20 * s,
    full = k >= 1,
    pu = full ? Math.sin(T * 2) * 0.4 : Math.sin(T * 14) * 1.1;
  g.save();
  g.translate(x, y);
  g.rotate(a);
  // 風機與送風管
  for (const sd of lv ? [-1, 1] : [1]) {
    g.fillStyle = '#475569';
    g.fillRect(w, sd * h * 0.5 - 2, 7, 4);
    g.fillStyle = '#1f2937';
    scRR(g, w + 6, sd * h * 0.5 - 5, 10, 10, 2);
    g.fill();
    g.strokeStyle = '#cbd5e1';
    g.lineWidth = 1.1;
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      const b = T * (full ? 5 : 18) + (i * TAU) / 3;
      g.moveTo(w + 11, sd * h * 0.5);
      g.lineTo(w + 11 + Math.cos(b) * 3.6, sd * h * 0.5 + Math.sin(b) * 3.6);
    }
    g.stroke();
  }
  g.fillStyle = 'rgba(0,0,0,.4)';
  scRR(g, -w + 2, -h + 3, w * 2, h * 2, 6);
  g.fill();
  const c = lv === 2 ? ['#cbd5e1', '#94a3b8', '#dc2626'] : ['#f97316', '#ea580c', '#fef3c7'];
  g.fillStyle = c[1];
  scRR(g, -w - pu, -h - pu, (w + pu) * 2, (h + pu) * 2, 6);
  g.fill();
  g.fillStyle = c[0];
  scRR(g, -w * 0.82, -h * 0.78, w * 1.64, h * 1.56, 4);
  g.fill();
  // 著地中心：同心圓與十字
  g.strokeStyle = c[2];
  g.lineWidth = 1.6;
  g.globalAlpha = 0.35 + 0.65 * k;
  g.beginPath();
  g.arc(0, 0, h * 0.5, 0, TAU);
  g.moveTo(-h * 0.26, 0);
  g.lineTo(h * 0.26, 0);
  g.moveTo(0, -h * 0.26);
  g.lineTo(0, h * 0.26);
  g.stroke();
  g.globalAlpha = 1;
  if (lv === 2) {
    // 阻燃表層的反光斜紋
    g.strokeStyle = 'rgba(255,255,255,.6)';
    g.lineWidth = 1;
    g.beginPath();
    for (let i = -2; i <= 2; i++) {
      g.moveTo(i * w * 0.3 - 3, -h * 0.7);
      g.lineTo(i * w * 0.3 + 3, -h * 0.56);
      g.moveTo(i * w * 0.3 - 3, h * 0.56);
      g.lineTo(i * w * 0.3 + 3, h * 0.7);
    }
    g.stroke();
  }
  g.restore();
}
/** 懸在窗外的受困者下方：架設中或架好的氣墊 @param {any} B */
function tacCushUnder(g, B, x, y, a, T) {
  const inc = S.inc.find((i) => i.tac === B);
  if (!inc) return;
  const q = B.sq.find((/** @type {any} */ s) => s.task === 'cush' && !(s.wkS > 0) && s.wk > 0) || null;
  if (!B.cush && !q) return;
  const b = tacCushBest(inc, q),
    fire = B.cush ? B.cush === 2 : b.fire;
  tacCushDraw(g, x, y, a, B.cush ? 1 : Math.min(0.98, (q ? q.wk : 0) / 15), fire ? 2 : b.spd > 1.1 ? 1 : 0, T);
}

/** LUCAS：跨在胸口的拱架與活塞，每分鐘約 102 下 @param {number} L 傷患比例尺 */
function tacLucasDraw(g, L, T) {
  const k = Math.max(0, Math.sin(T * 10.7)),
    x = L * 0.22;
  g.fillStyle = '#1e3a8a';
  scRR(g, x - L * 0.17, -L * 0.72, L * 0.34, L * 1.44, L * 0.14);
  g.fill();
  g.fillStyle = '#e2e8f0';
  g.beginPath();
  g.arc(x, 0, L * 0.34, 0, TAU);
  g.fill();
  g.fillStyle = '#2563eb';
  g.beginPath();
  g.arc(x, 0, L * (0.23 - k * 0.09), 0, TAU);
  g.fill();
  g.fillStyle = (T * 2) % 1 < 0.6 ? '#4ade80' : '#14532d';
  g.fillRect(x - L * 0.06, -L * 0.6, L * 0.14, L * 0.12);
}
/** 地圖現場的 OHCA 急救：救護車尾一人壓胸一人給氣；有 LUCAS 時機器壓胸，救護員空出手做處置
 * @param {CanvasRenderingContext2D} g @param {any} inc @param {any[]} crew */
function scOhca(g, inc, crew, c, X, Y, onMap) {
  const pm = inc.pm;
  if (c < 40 || !inc.rev || !pm || !pm.ohca || pm.dead) return;
  const u = crew.find((v) => v.st === 'work' && isAmb(v) && !v.load);
  if (!u || S.t - (u.at || 0) < SC_ALIGHT.go) return; // 先下車、拉出推床
  if (scBoardQ(inc, u) >= SC_BOARD.tail) return; // 正推上車（scene-board.js）
  const vis = onMap
      ? mapUnitVisual(u, c)
      : { cx: X(u.x + (u.ox || 0)) + c / 2, cy: Y(u.y + (u.oy || 0)) + c / 2, hd: u.hd || 0 },
    ppm = scPpm(c, onMap),
    len = tacVehDim(u.code, ppm, onMap ? 0 : c * 0.18, u, !!onMap)[0],
    fr = Math.max(2.6, Math.min(7.2, ppm * 0.62)),
    L = fr * 1.95,
    T = tacLightClock(),
    luc = crew.some((v) => v.vstats && v.vstats.lucasOn),
    rosc = !!pm.ohcaRosc;
  g.save();
  g.translate(vis.cx, vis.cy);
  g.rotate(vis.hd);
  g.translate(-len / 2 - L * 2.5, 0);
  // 電擊器放在壓胸那個人的對側，導線接到兩片貼片
  const seed = u.id * 7 + 3,
    aed = [0.1, -1.05];
  civAedBox(g, L, aed);
  tacVicDraw(g, 0, 0, L, 0, { pose: 'carry', bed: 'none', vh: rosc ? 0.7 : 0.2, ...tacEmsWho(inc, seed), cpr: 1, aed, pack: emsPack(inc, seed, u.vstats), T }); // prettier-ignore
  if (luc && !rosc) tacLucasDraw(g, L, T);
  const hand = !luc && !rosc,
    ems = { role: 'ems', t: T };
  // 壓胸的人跪在胸側；有機器或已恢復循環時退開，改做給藥與監測
  tacMan(g, L * (hand ? 0.22 : -0.5), L * 0.5 + fr * (hand ? 1.35 : 1.7), fr, '#f3c43b', -Math.PI / 2, {
    ...ems,
    act: hand ? 'aid' : '',
    pose: 'hands',
    kit: undefined,
    emsR: u.mode === 'ALS' ? 'als' : '',
  });
  tacMan(g, L * 1.1 + fr * 1.35, 0, fr, '#f3c43b', Math.PI, { ...ems, pose: 'hands' });
  g.restore();
}
