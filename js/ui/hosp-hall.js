// 急診大廳：候診、檢傷、急救室、觀察床與護理站，以及床、推床與躺著的病人（右欄急診俯視圖）
'use strict';

/** 病床（頭朝牆）；有人時躺著病人，旁邊吊點滴 @param {any} G @param {any} b @param {{ c: number } | false | undefined} on */
function hospBed(G, b, on) {
  G.R(b.x, b.y, b.w, b.h, '#94a3b8');
  G.R(b.x + 0.12, b.y + 0.12, b.w - 0.24, b.h - 0.24, '#f1f5f9');
  G.R(b.x + 0.3, b.up ? b.y + 0.2 : b.y + b.h - 0.75, b.w - 0.6, 0.55, '#dbe4ee');
  if (!on) return;
  const id = Math.floor(b.x * 7 + b.y * 3);
  hospPatient(G, { x: b.x + b.w / 2, y: b.y + b.h / 2, a: b.up ? Math.PI / 2 : -Math.PI / 2 }, !!on.c, id);
  // 點滴架
  const y = b.up ? b.y + 0.35 : b.y + b.h - 0.6;
  G.R(b.x + b.w + 0.08, y, 0.26, 0.26, '#64748b');
  G.R(b.x + b.w + 0.12, y + 0.04, 0.18, 0.18, on.c ? '#fca5a5' : '#e0f2fe');
}

/** 推床或醫院的床（a 為腳的方向） @param {any} G @param {{ x: number, y: number, a: number, pat: any }} s @param {boolean} crit @param {string} [body] 床架顏色 */
function hospCot(G, s, crit, body = '#64748b') {
  const g = G.g;
  G.at(s.x, s.y, s.a, 1, () => {
    g.fillStyle = body;
    g.fillRect(-1.05, -0.4, 2.1, 0.8);
    g.fillStyle = s.pat ? '#f8fafc' : '#cbd5e1';
    g.fillRect(-0.95, -0.32, 1.9, 0.64);
  });
  if (s.pat) hospPatient(G, s, crit);
}

const HOSP_PT_GOWN = ['#a9c4dd', '#c5d6b8', '#d8c3d6', '#d9cba6'];
const HOSP_PT_HAIR = ['#3b2f2a', '#8b8f94', '#1c1917', '#d1d5db', '#51372a'];

/** 躺著的病人：頭、肩膀、手臂，腰部以下蓋被子；危急的戴氧氣面罩、貼電擊貼片 @param {any} G @param {{ x: number, y: number, a: number }} s @param {boolean} crit @param {number} [id] */
function hospPatient(G, s, crit, id = 0) {
  const g = G.g,
    skin = '#d9a77f',
    dot = (
      /** @type {number} */ x,
      /** @type {number} */ y,
      /** @type {number} */ rx,
      /** @type {number} */ ry,
      /** @type {string} */ col,
    ) => {
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, TAU);
      g.fill();
    };
  G.at(s.x, s.y, s.a, 1, () => {
    // 呼吸起伏
    const br = Math.sin(G.t * (crit ? 3.2 : 1.7) + id) * 0.012;
    dot(-0.24, 0, 0.27, 0.36 + br, HOSP_PT_GOWN[id % HOSP_PT_GOWN.length]);
    for (const d of [-1, 1]) {
      dot(-0.12, d * 0.36, 0.27, 0.085, skin);
      dot(0.17, d * 0.32, 0.09, 0.08, skin);
    }
    if (crit) {
      g.fillStyle = '#f8fafc';
      g.fillRect(-0.36, 0.06, 0.16, 0.12);
      g.fillRect(-0.14, -0.2, 0.16, 0.12);
    }
    g.fillStyle = crit ? '#f3b4ae' : G.st.sheet;
    g.fillRect(0.06, -0.34, 0.86, 0.68);
    g.fillStyle = 'rgba(255,255,255,.55)';
    g.fillRect(0.06, -0.34, 0.12, 0.68);
    // 被子下的雙腿
    g.fillStyle = 'rgba(15,23,42,.1)';
    g.fillRect(0.24, -0.02, 0.62, 0.04);
    dot(-0.7, 0, 0.23, 0.22, HOSP_PT_HAIR[id % HOSP_PT_HAIR.length]);
    dot(-0.64, 0, 0.18, 0.17, skin);
    if (crit) dot(-0.56, 0, 0.09, 0.1, 'rgba(186,230,253,.95)');
  });
}

/** 護理站：左端是簽紀錄表的位置；各院樣式不同 @param {any} G @param {any} Q */
function hospNurseDesk(G, Q) {
  const { x, y, w, h } = Q.st,
    c = G.st.wood,
    k = G.st.desk;
  G.R(x, y, w, h, 'rgba(255,255,255,.28)');
  G.R(x, y, w, 0.7, c);
  if (k !== 'bar') {
    G.R(x, y, 0.7, h, c);
    G.R(x + w - 0.7, y, 0.7, h, c);
  }
  if (k === 'island') G.R(x, y + h - 0.45, w, 0.45, c);
  if (k === 'bar') {
    // 後方藥櫃與病歷架
    G.R(x + 0.4, y + h - 0.5, w - 0.8, 0.5, '#94a3b8');
    for (let i = 0; i < 7; i++) G.R(x + 0.7 + i * 0.76, y + h - 0.42, 0.56, 0.32, ['#e2e8f0', '#fca5a5', '#93c5fd'][i % 3]); // prettier-ignore
  }
  G.R(x + 0.7, y + 0.1, 0.7, 0.5, '#fafaf5');
  for (let i = 0; i < 3; i++) {
    const cx = x + 2.2 + i * 1.7;
    G.R(cx - 0.5, y + 0.1, 1, 0.45, '#1f2937');
    G.R(cx - 0.4, y + 0.16, 0.8, 0.14, '#7dd3fc');
    if (i < 2 || k === 'island') G.staff(cx, y + 1.3, -Math.PI / 2, i > 1 ? 'doc' : 'nurse', i + 4, { pose: 'hands' });
  }
  G.T('護理站', x + w / 2, k === 'u' ? y + h - 0.2 : y - 0.55, 0.9, '#334155');
}

/** 病房門口牆：靠走道那一側留門 @param {any} G @param {number} x @param {number} y @param {number} w @param {number} gap 門寬（靠右） */
const hospDoorWall = (G, x, y, w, gap) => G.R(x, y, w - gap, 0.2, G.st.wall);

/** 清創室：處置床、縫合推車與洗手槽 @param {any} G @param {any} Q */
function hospAuxRoom(G, Q) {
  const { x, w } = Q.aux,
    y = Q.yB;
  G.R(x, y, w, Q.rh, '#e4ebe6');
  G.R(x, y, 0.2, Q.rh, G.st.wall);
  hospDoorWall(G, x, y + Q.rh, w, 1.6);
  G.R(x + 0.5, y + 0.3, 1.6, 0.6, '#94a3b8');
  G.R(x + 0.8, y + 0.4, 0.9, 0.35, '#e0f2fe');
  G.R(x + w - 1.2, y + 0.4, 0.8, 1.3, '#cbd5e1');
  G.R(x + w - 1.1, y + 0.5, 0.6, 0.3, '#f8fafc');
  hospCot(G, { x: x + w * 0.5, y: y + 2.4, a: 0, pat: 0 }, false, '#7fa8bd');
  G.staff(x + w * 0.5, y + 1.4, Math.PI / 2, 'nurse', 9, { pose: 'hands' });
  G.T(Q.psy ? '治療室' : '清創室', x + w / 2, y - 0.55, 0.9, '#475569');
}

/** 急救室（精神專科為保護室）：開口朝大廳走道，救護推床直接推進去 @param {any} G @param {any} Q @param {Map<any, { c: number } | false>} occ @param {number} t */
function hospResus(G, Q, occ, t) {
  const y = Q.yB,
    n = Q.psy ? '保護室' : '急救室';
  Q.resus.forEach((/** @type {any} */ b, /** @type {number} */ i) => {
    const x = b.x - 1.3;
    G.R(x, y, Q.rw, Q.rh, Q.psy ? '#e6dff0' : '#f3dcd9');
    G.R(x, y, 0.2, Q.rh, G.st.wall);
    G.R(x + 3.4, y, Q.rw - 3.4, 0.2, G.st.wall);
    G.R(x, y + Q.rh, Q.rw, 0.2, G.st.wall);
    hospBed(G, b, occ.get(b));
    G.R(x + Q.rw - 0.75, y + 2.6, 0.5, 0.9, '#334155');
    G.T(n, x + Q.rw / 2 + 0.2, y - 0.55, 0.9, '#a03a33');
    if (!occ.get(b)) return;
    // 急救中：床的兩側都有人，監視器有波形
    const sway = Math.sin(t * 5 + i) * 0.08;
    G.staff(x + 3.6, y + 2 + sway, Math.PI, 'scrub', i + 2, { pose: 'aid' });
    G.staff(x + 0.8, y + 2.8 - sway, 0, 'nurse', i * 3 + 3, { pose: 'hands' });
    G.R(x + Q.rw - 0.7, y + 2.7 + ((t * 0.8) % 0.6), 0.4, 0.1, '#4ade80');
  });
}

/** 各排病床、隔簾、走道與分區標示；沒有床的位置停推車 @param {any} G @param {any} L @param {any} Q @param {Map<any, { c: number } | false>} occ */
function hospBeds(G, L, Q, occ) {
  const x0 = L.hall.x;
  Q.rows.forEach((/** @type {any} */ v, /** @type {number} */ r) => {
    G.R(x0, v.ay - 0.9, L.iw, 1.8, G.st.aisle);
    if (v.up) G.R(x0, v.y - 0.35, L.iw, 0.2, G.st.wall);
    // 第一排被護理站隔開：標示放在床比較多的那一側，不跟護理站的字疊在一起
    const side = G.st.st >= 3;
    const row = Q.beds.filter((/** @type {any} */ b) => b.y === v.y && (r || b.x < Q.st.x === side));
    for (const z of [1, 0]) {
      const xs = row.filter((/** @type {any} */ b) => b.z === z).map((/** @type {any} */ b) => b.x + 0.75);
      // 兩排共用一條走道時，標示分別靠近自己那一排
      if (xs.length) G.T(Q.psy ? '觀察床' : z ? '急診外傷' : '急診內科', (xs[0] + xs[xs.length - 1]) / 2, v.ay + (r ? (v.up ? -0.55 : 0.55) : 0), 0.9, z ? '#9a5b1f' : '#2b5c8a'); // prettier-ignore
    }
  });
  for (const b of Q.beds) {
    G.R(b.x - 0.42, b.y, 0.12, b.h, G.st.cur);
    hospBed(G, b, occ.get(b));
  }
  Q.carts.forEach((/** @type {any} */ b, /** @type {number} */ i) => {
    const k = i % 3;
    G.R(b.x + 0.3, b.y + 0.5, 0.95, 1.4, ['#94a3b8', '#b45309', '#64748b'][k]);
    for (let j = 0; j < 3; j++) G.R(b.x + 0.4, b.y + 0.6 + j * 0.42, 0.75, 0.3, ['#f8fafc', '#fde68a', '#bae6fd'][k]);
  });
}

/** 急診：候診、檢傷、急救室、病床與護理站 @param {any} G @param {any} L @param {any} E @param {any} Q @param {Map<any, { c: number } | false>} occ 各床是誰 @param {number} t */
function hospHall(G, L, E, Q, occ, t) {
  const h = L.hall,
    { wall, floor, aisle } = G.st;
  G.R(h.x - 0.35, h.y - 0.35, h.w + 0.7, h.h + 0.7, wall);
  G.R(h.x, h.y, h.w, h.h, floor);
  G.R(h.x, L.walk - 1, h.w, 2, aisle);
  G.R(L.ex - 0.8, L.walk - 1, 1.65, h.y + h.h - L.walk - 5, aisle);
  hospHallDeco(G, L, Q);
  // 自動門（精神專科是鐵門，見 hospPsyGate）
  if (!Q.psy) G.R(L.door - 1.6, h.y - 0.4, 3.2, 0.5, '#7dd3fc');
  // 候診區（精神專科的門禁比較寬，少一排椅子）
  const nc = Q.psy ? 2 : 3;
  for (let i = 0; i < nc * 3; i++) {
    const x = h.x + 3.2 + (i % nc),
      y = h.y + 0.5 + Math.floor(i / nc) * 1.4;
    G.R(x, y, 0.72, 0.7, G.st.seat);
    if (hsh(i * 7 + E.edBeds, 17) < E.edPct / 110)
      G.man(x + 0.36, y + 0.4, Math.PI / 2, ['#475569', '#7c5a4a', '#4d7c5b'][i % 3], '#3b2f2a', 'sit');
  }
  // 檢傷站
  const dk = Q.desk;
  G.R(dk.x, dk.y, 2.4, 0.9, '#e9a13b');
  G.R(dk.x + 0.6, dk.y + 0.2, 0.7, 0.45, '#1f2937');
  G.staff(dk.x + 1.2, dk.y - 0.6, Math.PI / 2, 'nurse', E.edBeds, { pose: 'hands' });
  G.T('檢傷', dk.x + 1.2, dk.y - 1.45, 0.9, '#8a5a12');
  hospResus(G, Q, occ, t);
  if (Q.aux) hospAuxRoom(G, Q);
  hospBeds(G, L, Q, occ);
  hospNurseDesk(G, Q);
}
