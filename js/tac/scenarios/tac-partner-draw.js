// 警察、岸巡搜索人員俯視圖：與 tac-draw-crew.js 同一套人物尺寸與部件，面向 +x
// 員警：深藍制服、螢光黃反光背心、探杖或大聲公；岸巡：橘色勤務服、深藍救生背心、拋繩與救生圈
'use strict';

const TAC_PS_LOOK = {
  pol: { body: '#1e3a8a', hand: '#e3b896', vest: '#d4e83a', edge: '#8a9a1c', bar: '#f4f6f8', tagC: '#1e3a8a', cap: '#172554', brim: '#0b1226', boot: '#0b1020' }, // prettier-ignore
  cga: { body: '#e8702a', hand: '#d6a47f', vest: '#1f2f4d', edge: '#0f1a2e', bar: '#e8edf2', tagC: '#f8fafc', cap: '#1b2a47', brim: '#101a2e', boot: '#1c2740' }, // prettier-ignore
};

/** 救生圈：橘白相間 @param {any} g @param {number} x @param {number} y @param {number} R */
function tacPsRing(g, x, y, R) {
  g.lineWidth = R * 0.52;
  for (let i = 0; i < 8; i++) {
    g.strokeStyle = i % 2 ? '#f8fafc' : '#ea580c';
    g.beginPath();
    g.arc(x, y, R * 0.74, (i * TAU) / 8, ((i + 1) * TAU) / 8);
    g.stroke();
  }
}
/** 搜索人員身上的小東西：肩上無線電、腰間水壺；岸巡是背上的拋繩袋與救生刀 @param {any} g @param {string} ag @param {number} r @param {ReturnType<typeof tacPWho>} w */
function tacPsKit(g, ag, r, w) {
  const { E, R, L } = tacPBrush(g, r),
    s = w.side;
  L([0.08, s * 0.84, -0.34, s * 0.98], 0.07, '#0b0f17');
  R(0.04, s * 0.82 - 0.11, 0.28, 0.22, '#111827', 0.05);
  L([0.3, s * 0.74, 0.5, s * 0.44], 0.05, '#111827');
  if (ag === 'cga') {
    // 拋繩袋與哨子
    R(-0.78, -s * 0.62 - 0.2, 0.44, 0.4, '#dc2626', 0.14);
    L([-0.7, -s * 0.62, -0.42, -s * 0.62], 0.08, '#fde047');
    E(0.56, -s * 0.3, 0.07, 0.07, '#f97316');
  } else if (w.kit < 2) {
    // 水壺或小背包
    E(-0.5, -s * 0.98, 0.17, 0.14, '#4d7c0f');
    E(-0.5, -s * 0.98, 0.07, 0.06, '#1f2937');
  } else R(-1.02, -0.4, 0.4, 0.8, '#26324f', 0.14);
}
/**
 * 搜索人員（已平移、旋轉；+x 為面向）
 * o：step 步伐、act 動作（probe 探杖撥草、call 大聲公喊話、light 手電筒、throw 拋繩、help 蹲下照顧、lead 扶著民眾、look 舉望遠鏡）、T 時間、dark 天黑、id 這個人的固定編號（身形、髮型與配件）
 * @param {any} g @param {string} ag @param {number} r @param {any} o
 */
function tacPsMan(g, ag, r, o) {
  const L = TAC_PS_LOOK[ag] || TAC_PS_LOOK.pol,
    T = o.T || 0,
    act = o.act || '',
    kn = act === 'help',
    w = tacPWho(o.id),
    fine = tacPFine(g, r),
    arm = (/** @type {number} */ s, /** @type {number} */ x, /** @type {number} */ y) =>
      tacPArm(g, r, 0, s * r * 0.8, x * r, y * r, L.body, w.skin, 0.38, ag === 'cga' ? '#f4f6f8' : undefined);
  if (o.id !== undefined) g.scale(w.ht, w.ht * w.wd);
  // 手電筒的光先畫，壓在人物下面
  if (o.dark && !kn && act !== 'throw') {
    const a = Math.sin(T * 1.3) * 0.35,
      R = r * 8,
      gr = g.createRadialGradient(r, 0, r * 0.3, r, 0, R);
    gr.addColorStop(0, 'rgba(254,249,195,.42)');
    gr.addColorStop(1, 'rgba(254,249,195,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(r, 0);
    g.arc(r, 0, R, a - 0.3, a + 0.3);
    g.closePath();
    g.fill();
  }
  tacPShadow(g, r);
  if (kn) {
    g.fillStyle = L.boot;
    for (const [x, y] of [[0.78, 0.42], [-0.72, -0.3]]) {
      g.beginPath();
      g.ellipse(r * x, r * y, r * 0.42, r * 0.23, 0, 0, TAU);
      g.fill();
    } // prettier-ignore
  } else tacPFeet(g, r, o.step || 0, L.boot, null);
  // 工具在手臂下面
  g.lineCap = 'round';
  if (act === 'probe') {
    const y = Math.sin(T * 2.6) * 0.75;
    g.strokeStyle = '#d6b46a';
    g.lineWidth = Math.max(0.9, r * 0.13);
    g.beginPath();
    g.moveTo(r * 0.5, r * 0.4);
    g.lineTo(r * 2.7, r * y);
    g.stroke();
    g.strokeStyle = '#dc2626';
    g.beginPath();
    g.moveTo(r * 2.35, r * (0.4 + (y - 0.4) * 0.84));
    g.lineTo(r * 2.7, r * y);
    g.stroke();
  }
  g.lineCap = 'butt';
  tacPTorso(g, r, L.body, 'rgba(0,0,0,.4)', kn ? 0.9 : 1);
  // 背心與反光條
  g.fillStyle = L.vest;
  scRR(g, -r * 0.62, -r * 0.92, r * 1.16, r * 1.84, r * 0.34);
  g.fill();
  g.strokeStyle = L.edge;
  g.lineWidth = Math.max(0.5, r * 0.08);
  g.stroke();
  g.fillStyle = L.bar;
  for (const s of [-1, 1]) g.fillRect(-r * 0.56, s * r * 0.62 - r * 0.07, r * 1.04, r * 0.14);
  if (ag === 'cga') {
    // 肩上的紅、白、藍斜紋
    ['#c8323a', '#f4f2ea', '#3b74c9'].forEach((c, i) => {
      g.fillStyle = c;
      g.fillRect(r * (0.2 + i * 0.1), -r * 0.5, r * 0.1, r);
    });
  }
  // 背後的識別條（字在這個比例看不清楚，用底色區分）
  g.fillStyle = L.tagC;
  scRR(g, -r * 0.74, -r * 0.4, r * 0.26, r * 0.8, r * 0.06);
  g.fill();
  if (fine && !kn) tacPsKit(g, ag, r, w);
  // 手臂與手上的東西
  if (act === 'probe') {
    arm(1, 0.85, 0.32);
    arm(-1, 0.5, -0.85);
  } else if (act === 'call') {
    arm(-1, 0.8, -0.3);
    arm(1, 0.35, 0.95);
    g.fillStyle = '#f8fafc';
    g.beginPath();
    g.moveTo(r * 0.7, -r * 0.34);
    g.lineTo(r * 1.5, -r * 0.62);
    g.lineTo(r * 1.5, r * 0.18);
    g.lineTo(r * 0.7, -r * 0.1);
    g.closePath();
    g.fill();
    g.fillStyle = '#dc2626';
    g.fillRect(r * 1.42, -r * 0.62, r * 0.14, r * 0.8);
    if (Math.sin(T * 1.7) > 0) {
      g.strokeStyle = 'rgba(248,250,252,.7)';
      g.lineWidth = Math.max(0.6, r * 0.1);
      for (const k of [0.6, 1.05]) {
        g.beginPath();
        g.arc(r * 1.5, -r * 0.22, r * k, -0.5, 0.5);
        g.stroke();
      }
    }
  } else if (act === 'throw') {
    arm(-1, 1.25, -0.35);
    arm(1, 1.1, 0.3);
  } else if (act === 'help') {
    const k = Math.sin(T * 2.2) * 0.08;
    arm(-1, 1.2 + k, -0.24);
    arm(1, 1.2 - k, 0.24);
  } else if (act === 'lead') {
    arm(1, 0.35, 1.5);
    arm(-1, 0.4 + (o.step || 0) * 0.3, -0.98);
  } else if (act === 'look') {
    arm(-1, 0.72, -0.2);
    arm(1, 0.72, 0.2);
    g.fillStyle = '#111827';
    g.fillRect(r * 0.62, -r * 0.26, r * 0.42, r * 0.2);
    g.fillRect(r * 0.62, r * 0.06, r * 0.42, r * 0.2);
  } else {
    const sw = (o.step || 0) * 0.3;
    arm(1, 0.55, 0.62);
    arm(-1, 0.4 + sw, -0.98);
    g.fillStyle = '#111827';
    g.fillRect(r * 0.55, r * 0.5, r * 0.5, r * 0.22); // 手電筒
    g.fillStyle = o.dark ? '#fef9c3' : '#94a3b8';
    g.fillRect(r * 1.02, r * 0.48, r * 0.12, r * 0.26);
  }
  if (o.ring) tacPsRing(g, -r * 0.1, r * 1.05, r * 0.52);
  tacPForm(g, r);
  // 帽子：帽緣下露出頭髮與後頸
  if (fine) {
    const { E } = tacPBrush(g, r);
    E(-0.06, 0, 0.5, 0.49, w.skin);
    E(-0.14, 0, 0.47, 0.49, w.hair);
    tacPHairBack(g, r, w);
  }
  g.fillStyle = L.cap;
  g.beginPath();
  g.arc(r * 0.04, 0, r * 0.5, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.2)';
  g.lineWidth = Math.max(0.5, r * 0.08);
  g.stroke();
  g.fillStyle = L.brim;
  g.beginPath();
  g.ellipse(r * 0.48, 0, r * 0.2, r * 0.38, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#facc15';
  g.beginPath();
  g.arc(r * 0.26, 0, r * 0.1, 0, TAU);
  g.fill();
  tacPGloss(g, r, 0, 0.16);
  skyMan(g, r, false, kn);
}

/** 場外的集合位置：警方在道路一端的警車旁，岸巡從道路另一端走進來，巡防艇在外海側 @param {any} G @param {any} B @param {any} p @returns {[number, number]} */
function tacPsOut(G, B, p) {
  if (p.kd === 'boat') return [G.bx - G.t * 0.9, G.ctr(tacPsOuter(B)[0])[1]];
  const s = TAC_SIDES.find((/** @type {string} */ k) => B.sd[k].road) || 'n',
    b = G.band[s],
    [A, Z] = tacBandSeg(G.band)[s],
    u = p.ag === 'cga' ? Z - 30 : A + 34 + (p.id.endsWith('1') ? 26 : 0);
  return s === 'n' || s === 's' ? [u, b[1] + b[3] * 0.72] : [b[0] + b[2] * 0.72, u];
}
/** 一組人目前的位置與面向 @param {any} G @param {any} B @param {any} p @returns {{ x: number, y: number, a: number, go: boolean }} */
function tacPsPos(G, B, p) {
  const at = (/** @type {number} */ c) => (c < 0 ? tacPsOut(G, B, p) : G.ctr(c)),
    a = at(p.c),
    go = p.mv > 0 && p.nc !== p.c;
  if (!go) return { x: a[0], y: a[1], a: 0, go };
  const b = at(p.nc),
    k = Math.min(1, p.mv);
  return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, a: Math.atan2(b[1] - a[1], b[0] - a[0]), go };
}
/** @param {any} g @param {number} x @param {number} y @param {number} a @param {string} ag @param {number} r @param {any} o */
function tacPsAt2(g, x, y, a, ag, r, o) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  tacPsMan(g, ag, r, o);
  g.restore();
}
/** 名牌 @param {any} g @param {number} x @param {number} y @param {string} s @param {string} col */
function tacPsTag(g, x, y, s, col) {
  g.font = '600 9px ' + FONT;
  const w = g.measureText(s).width + 8;
  g.fillStyle = 'rgba(15,23,42,.82)';
  scRR(g, x - w / 2, y - 7, w, 13, 3);
  g.fill();
  g.fillStyle = col;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(s, x, y);
}
/** 徒步的兩個人 @param {any} g @param {any} G @param {any} B @param {any} p @param {number} T @param {boolean} dark */
function tacPsDrawFoot(g, G, B, p, T, dark) {
  const P = tacPsPos(G, B, p),
    r = tacPR(G.t),
    sea = !!B.water,
    step = P.go ? Math.sin(T * 9) : 0,
    // 每組每人固定的編號
    id0 = 400 + (+p.id.slice(-1) || 0) * 2 + (p.ag === 'cga' ? 20 : 0),
    tool = ['probe', 'call'],
    // 同一組的兩人一人一種裝備
    act = (/** @type {number} */ i) => (sea ? ['light', 'look'][i] : tool[i]);
  if (P.go || p.c < 0) {
    const nx = -Math.sin(P.a),
      ny = Math.cos(P.a),
      esc = p.st === 'esc';
    if (esc) {
      const [sd, who] = tacPkLook(B, p.pk);
      civAt(g, P.x, P.y, P.a, r, { seed: sd, ...who, walk: step, T });
    }
    for (const i of [0, 1]) {
      const s = i ? 1 : -1,
        bk = i ? -r * 0.8 : r * 0.4;
      tacPsAt2(g, P.x + nx * r * 1.75 * s + Math.cos(P.a) * bk, P.y + ny * r * 1.75 * s + Math.sin(P.a) * bk, P.a, p.ag, r, {
        step: i ? -step : step, act: esc && !i ? 'lead' : i || esc ? '' : act(0), T, dark, ring: sea && i, id: id0 + i,
      }); // prettier-ignore
    }
  } else if (p.st === 'throw' && p.vx >= 0) {
    const v = G.ctr(p.vx),
      a = Math.atan2(v[1] - P.y, v[0] - P.x),
      k = Math.min(1, p.wk * 2.2),
      hx = P.x + Math.cos(a) * r * 1.4,
      hy = P.y + Math.sin(a) * r * 1.4,
      ex = hx + (v[0] - hx) * k,
      ey = hy + (v[1] - hy) * k;
    g.strokeStyle = '#fde047';
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(hx, hy);
    g.quadraticCurveTo((hx + ex) / 2 + 6, (hy + ey) / 2 - 8 * (1 - p.wk), ex, ey);
    g.stroke();
    tacPsRing(g, ex, ey, r * 0.9);
    tacPsAt2(g, P.x, P.y, a, p.ag, r, { act: 'throw', T, dark, id: id0 });
    tacPsAt2(g, P.x - Math.sin(a) * r * 2.6, P.y + Math.cos(a) * r * 2.6, a, p.ag, r, { act: 'call', T, id: id0 + 1 });
  } else if (p.st === 'help') {
    tacPsAt2(g, P.x - r * 2.9, P.y + r * 0.6, 0, p.ag, r, { act: 'help', T, id: id0 });
    tacPsAt2(g, P.x + r * 2.6, P.y - r * 2.2, 2.4, p.ag, r, { act: '', T, dark, id: id0 + 1 });
  } else {
    // 分頭在這一格裡來回看；岸邊的人面向水面
    const R = G.r(p.c),
      w = R[2] * 0.3,
      h = R[3] * 0.24,
      busy = p.st === 'look' || p.st === 'shore';
    for (const i of [0, 1]) {
      const ph = T * 0.55 + i * Math.PI,
        x = P.x + (busy ? Math.sin(ph) * w : (i ? 1 : -1) * r * 1.8),
        y = P.y + (sea || !busy ? 0 : Math.sin(ph * 2) * h),
        out = B.water && B.water.roadSide === 's' ? -Math.PI / 2 : Math.PI / 2,
        a = sea || !busy ? out : Math.atan2(Math.cos(ph * 2) * 2 * h, Math.cos(ph) * w);
      tacPsAt2(g, x, y, a, p.ag, r, { step: busy ? Math.sin(T * 7 + i) * 0.7 : 0, act: busy ? act(i) : '', T, dark, ring: sea && !i, id: id0 + i }); // prettier-ignore
    }
  }
  tacPsTag(g, P.x, P.y - r * 3.6, p.cs, TAC_PS_AG[p.ag].col);
}
/** 巡防艇（畫法共用大地圖的 cgaBoat） @param {any} g @param {any} G @param {any} B @param {any} p @param {number} T @param {boolean} dark */
function tacPsDrawBoat(g, G, B, p, T, dark) {
  const P = tacPsPos(G, B, p),
    O = tacPsOuter(B),
    // 停下來接人時維持原本朝向：看目前在往哪一頭走
    a = P.go ? P.a : p.c === O[0] ? 0 : Math.PI,
    L = Math.min(G.t * 0.95, (G.vs || 8) * 14),
    y = P.y + Math.sin(T * 1.1) * 1.5;
  g.save();
  g.translate(P.x, y);
  g.rotate(a);
  if (dark) {
    const s = Math.sin(T * 0.7) * 0.5,
      gr = g.createRadialGradient(L * 0.2, 0, 2, L * 0.2, 0, L * 1.5);
    gr.addColorStop(0, 'rgba(254,249,195,.35)');
    gr.addColorStop(1, 'rgba(254,249,195,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(L * 0.2, 0);
    g.arc(L * 0.2, 0, L * 1.5, s - 0.16, s + 0.16);
    g.closePath();
    g.fill();
  }
  cgaBoat(g, L);
  g.restore();
  tacPsTag(g, P.x, y - L * 0.3, p.cs, TAC_PS_AG.cga.col);
}
/** 疊在平面圖上 @param {any} g @param {any} G @param {any} B @param {number} vf @param {number} T */
function tacPsOverlay(g, G, B, vf, T) {
  if (!B.ps || vf !== 0) return;
  const m = gameMinOfDay(),
    dark = m >= 1080 || m < 330;
  g.save();
  for (const x of B.cells)
    if (x.buoy && x.vic > 0) {
      const p = G.ctr(x.c);
      tacPsRing(g, p[0], p[1] + 2, tacPR(G.t) * 1.5);
    }
  for (const p of B.ps.T) p.kd === 'boat' ? tacPsDrawBoat(g, G, B, p, T, dark) : tacPsDrawFoot(g, G, B, p, T, dark);
  g.restore();
}
