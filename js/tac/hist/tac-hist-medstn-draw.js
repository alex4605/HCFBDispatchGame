// 歷史火場：醫療站俯視圖——門口二次檢傷、紅黃綠三區的傷患與處置、後送裝載區
// 尺寸一律是公尺乘上比例尺；傷患看起來怎麼樣由檢傷等級、生命值與處置進度決定，只給畫面用
'use strict';

/** 醫療站佔地（公尺）：最寬、最深；門口檢傷與後送區的寬 */
const TAC_MST = { w: 34, h: 12.6, side: 5.4, gap: 0.6, head: 1.45, road: 7.6 };
/** 三區：名稱、帆布、邊線、標題色 @type {ReadonlyArray<[string, string, string, string, string]>} */
const TAC_MST_ZONE = [
  ['red', '紅區 · 立即', '#7f1d1d', '#f87171', '#fecaca'],
  ['yellow', '黃區 · 延遲', '#78520f', '#fbbf24', '#fde68a'],
  ['green', '綠區 · 輕傷', '#14532d', '#34d399', '#a7f3d0'],
];
/** 一位傷患佔的地方（公尺）：擔架含走道；綠區能坐著等 */
const TAC_MST_PITCH = { cot: [2.9, 2], seat: [1.35, 1.6] };

/**
 * 醫療站畫面的比例尺與平移：讓本站分區剛好占滿畫面，南側留 road 公尺看得到大門與救護車
 * @param {any} sp @param {string} stnKey @param {number[]} vm 場地長寬（公尺） @param {number} fit 看得到整個場地的比例尺 @param {number} W @param {number} H
 */
function tacHistMedZoom(sp, stnKey, vm, fit, W, H) {
  const at = (/** @type {number} */ ppm) => {
      const V0 = { ax: 0, ay: 0, aw: vm[0] * ppm, ah: vm[1] * ppm, resM: 0 },
        s = tacHistCoSlots(sp, V0, ppm);
      return [V0, (s && s[stnKey]) || V0];
    },
    [, V1] = at(1),
    w = Math.min(V1.aw, TAC_MST.w + 2),
    h = Math.min(V1.ah, TAC_MST.h + 2),
    ppm = Math.max(fit, Math.min((W - 8) / (w + 2), (H - 4) / (h + TAC_MST.road + 0.4))),
    [V0, V] = at(ppm);
  return { ppm, dx: V0.aw / 2 - (V.ax + V.aw / 2), dy: V0.ah - (V.ay + V.ah) };
}

/** 區裡放得下的位置（中心點） @param {number} x @param {number} y @param {number} w @param {number} h @param {number} px @param {number} py */
function tacMstGrid(x, y, w, h, px, py) {
  const nc = Math.max(1, Math.floor(w / px)),
    nr = Math.max(1, Math.floor(h / py)),
    sx = w / nc;
  return Array.from({ length: nc * nr }, (_, i) => [x + sx * ((i % nc) + 0.5), y + py * (Math.floor(i / nc) + 0.5)]);
}

/** 傷口敷料：白紗布，滲一點血 @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} s */
function tacMstGauze(g, x, y, s) {
  g.fillStyle = '#f8fafc';
  scRR(g, x - s, y - s * 0.75, s * 2, s * 1.5, s * 0.4);
  g.fill();
  g.fillStyle = 'rgba(185,28,28,.75)';
  g.beginPath();
  g.ellipse(x, y, s * 0.5, s * 0.36, 0, 0, TAU);
  g.fill();
}

/** 這位傷患的樣子：傷在哪裡、有沒有氧氣、點滴與監視器 @param {any} p */
function tacMstCare(p) {
  const s = Math.abs(p.id * 7919) % 97,
    done = p.stabilized ? 1 : p.treatProg || 0,
    red = p.sev === 'red';
  return {
    wound: ['head', 'arm', 'leg', 'belly', ''][s % 5],
    foil: s % 3 === 0,
    o2: (red || p.hp < 0.55) && done > 0.15,
    mon: red && done > 0.3,
    iv: p.sev !== 'green' && done > 0.5,
  };
}

/** 空的或躺著人的擔架，頭朝 +x；(x, y) 為中心 @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} ppm @param {any} p @param {{ col: string, clinic?: boolean, sel?: boolean, T: number, bare?: boolean }} o */
function tacHistDrawCot(g, x, y, ppm, p, o) {
  const M = (/** @type {number} */ m) => m * ppm,
    L = M(0.94),
    bx = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ w, /** @type {number} */ h, /** @type {string} */ c, r = 0) => { g.fillStyle = c; scRR(g, M(a), M(b), M(w), M(h), M(r)); g.fill(); }; // prettier-ignore
  g.save();
  g.translate(x, y);
  // 影子、兩支抬桿與帆布
  bx(-1.02, -0.3, 2.1, 0.76, 'rgba(0,0,0,.32)', 0.1);
  for (const s of [-1, 1]) bx(-1.2, s * 0.32 - 0.03, 2.4, 0.06, '#94a3b8', 0.03);
  bx(-1, -0.35, 2, 0.7, o.clinic ? '#e2e8f0' : '#3f4d5f', 0.08);
  g.strokeStyle = o.sel ? '#38bdf8' : p ? o.col : 'rgba(148,163,184,.4)';
  g.lineWidth = o.sel ? 3 : p ? 2 : 1;
  g.stroke();
  bx(0.62, -0.24, 0.32, 0.48, o.clinic ? '#f8fafc' : '#64748b', 0.08);
  if (!p) return g.restore();
  const c = tacMstCare(p);
  g.save();
  g.translate(M(0.04), 0);
  civLie(g, L, civLook(p.id), {
    pale: p.hp < 0.35 ? 1 : 0,
    br: Math.sin(o.T * (p.hp < 0.35 ? 4 : 2) + p.id) * 0.012,
    blanket: c.foil
      ? '#d8b55b'
      : c.wound === 'leg' || c.wound === 'belly'
        ? undefined
        : o.clinic
          ? '#93b4cf'
          : '#8a94a3',
    fold: -0.06,
  });
  const at = { head: [0.74, 0.06], arm: [0.12, 0.38], leg: [-0.5, 0.2], belly: [0.02, -0.02] }[c.wound];
  if (at) tacMstGauze(g, L * at[0], L * at[1], L * 0.1);
  const line = (/** @type {string} */ col, /** @type {number} */ w, /** @type {number[]} */ q) => {
    g.strokeStyle = col;
    g.lineWidth = Math.max(0.7, M(w));
    g.beginPath();
    g.moveTo(M(q[0]), M(q[1]));
    g.quadraticCurveTo(M(q[2]), M(q[3]), M(q[4]), M(q[5]));
    g.stroke();
  };
  if (c.o2) {
    // 氧氣面罩接到擔架旁的氧氣瓶
    line('rgba(186,230,253,.9)', 0.025, [0.52, 0.04, 0.72, 0.5, 0.5, 0.6]);
    bx(0.1, 0.52, 0.5, 0.15, '#15803d', 0.07);
    bx(0.56, 0.555, 0.1, 0.08, '#cbd5e1', 0.02);
    g.fillStyle = 'rgba(125,211,252,.8)';
    g.beginPath();
    g.ellipse(L * 0.53, 0, L * 0.1, L * 0.085, 0, 0, TAU);
    g.fill();
  }
  if (c.mon) {
    // 生理監視器與導線
    line('rgba(15,23,42,.8)', 0.02, [0.2, 0.12, 0.1, 0.5, -0.2, 0.56]);
    bx(-0.5, 0.48, 0.46, 0.3, '#1f2937', 0.04);
    bx(-0.46, 0.52, 0.3, 0.2, '#04140c', 0.02);
    g.strokeStyle = p.hp < 0.35 ? '#f87171' : '#4ade80';
    g.lineWidth = Math.max(0.8, M(0.018));
    g.beginPath();
    for (let i = 0; i <= 12; i++) {
      const u = (i / 12 + o.T * 0.5) % 1;
      g.lineTo(M(-0.45 + (i / 12) * 0.28), M(0.62 - (u > 0.45 && u < 0.55 ? 0.07 : 0)));
    }
    g.stroke();
  }
  if (c.iv) {
    // 點滴架在頭側另一邊
    line('rgba(224,242,254,.85)', 0.018, [0.86, -0.5, 0.3, -0.55, 0.06, -0.34]);
    line('#cbd5e1', 0.03, [0.72, -0.52, 0.86, -0.52, 1, -0.52]);
    bx(0.79, -0.62, 0.14, 0.2, 'rgba(186,230,253,.95)', 0.04);
  }
  // 檢傷卡綁在腳踝；登記完成的打勾
  bx(-0.98, 0.1, 0.13, 0.2, '#f8fafc', 0.02);
  bx(-0.98, 0.22, 0.13, 0.08, o.col, 0.01);
  g.restore();
  if (!o.bare) {
    bx(-1, 0.4, 0.42, 0.07, 'rgba(0,0,0,.5)', 0.02);
    bx(-1, 0.4, 0.42 * Math.max(0.04, Math.min(1, p.hp)), 0.07, p.hp < 0.35 ? '#ef4444' : p.hp < 0.65 ? '#f59e0b' : '#34d399', 0.02); // prettier-ignore
  }
  if (p.pairId) {
    bx(-1.16, -0.58, 0.42, 0.26, '#fbbf24', 0.05);
    g.fillStyle = '#1c1917';
    g.font = '700 ' + Math.max(8, Math.min(11, M(0.22))) + 'px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('P' + p.pairId, M(-0.95), M(-0.45));
  }
  g.restore();
}

/** 綠區：能坐著等的輕傷，披著毯子坐在摺疊凳上；(x, y) 為中心 @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} ppm @param {any} p @param {{ col: string, sel?: boolean, T: number }} o */
function tacHistDrawSeat(g, x, y, ppm, p, o) {
  const r = ppm * 0.36;
  g.save();
  g.translate(x, y);
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.fillRect(-r * 0.8, -r * 1.15, r * 1.8, r * 1.6);
  g.fillStyle = '#475569';
  g.fillRect(-r * 0.9, -r * 1.25, r * 1.8, r * 1.5);
  g.strokeStyle = o.sel ? '#38bdf8' : p ? o.col : 'rgba(148,163,184,.4)';
  g.lineWidth = o.sel ? 3 : 1.2;
  g.strokeRect(-r * 0.9, -r * 1.25, r * 1.8, r * 1.5);
  if (p) {
    const c = tacMstCare(p);
    g.rotate(Math.PI / 2);
    tacCivFig(g, r, { seed: p.id, T: o.T, crouch: 1, arms: c.wound === 'belly' ? 'belly' : c.wound === 'head' ? 'headhold' : 'lap' }); // prettier-ignore
    if (c.foil) {
      // 披在背後的保溫毯
      g.fillStyle = 'rgba(216,181,91,.92)';
      g.beginPath();
      g.ellipse(-r * 0.42, 0, r * 0.42, r * 1.02, 0, Math.PI / 2, Math.PI * 1.5);
      g.fill();
    }
    if (c.wound === 'arm') tacMstGauze(g, r * 0.35, r * 0.8, r * 0.24);
    else if (c.wound === 'leg') tacMstGauze(g, r * 0.95, -r * 0.34, r * 0.24);
    else if (c.wound === 'head') tacMstGauze(g, r * 0.16, -r * 0.14, r * 0.24);
  }
  g.restore();
}

/** 地上的帆布或室內地墊：四角扣環與摺痕 @param {CanvasRenderingContext2D} g @param {number[]} q @param {number} ppm @param {string} fill @param {string} bd @param {boolean} on */
function tacMstTarp(g, q, ppm, fill, bd, on) {
  const [x, y, w, h] = q;
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fillRect(x + ppm * 0.08, y + ppm * 0.1, w, h);
  g.globalAlpha *= 0.66;
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(255,255,255,.045)';
  for (let i = 1; i < 4; i++) g.fillRect(x + (w * i) / 4, y, Math.max(1, ppm * 0.05), h);
  g.fillRect(x, y + h * 0.52, w, Math.max(1, ppm * 0.05));
  g.globalAlpha /= 0.66;
  g.strokeStyle = on ? '#f8fafc' : bd;
  g.lineWidth = on ? 2.4 : 1.6;
  g.strokeRect(x, y, w, h);
  g.fillStyle = '#cbd5e1';
  for (const [a, b] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) { g.beginPath(); g.arc(a, b, Math.max(1.5, ppm * 0.11), 0, TAU); g.fill(); } // prettier-ignore
}

/** 標題條 @param {CanvasRenderingContext2D} g @param {number[]} q @param {number} ppm @param {string} s @param {string} col @param {string} bd */
function tacMstHead(g, q, ppm, s, col, bd) {
  const h = Math.max(18, ppm * 0.9);
  g.fillStyle = 'rgba(15,23,42,.88)';
  g.fillRect(q[0], q[1], q[2], h);
  g.fillStyle = bd;
  g.fillRect(q[0], q[1], q[2], 2.5);
  g.fillStyle = col;
  g.font = '700 12px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  tacTxtFit(g, s, q[0] + q[2] / 2, q[1] + h / 2 + 1, q[2] - 8);
}

/** 站點視圖：treat 站 @param {CanvasRenderingContext2D} g @param {number} W @param {number} H @param {any} inc @param {number} T @param {any} X */
function tacHistStnTreat(g, W, H, inc, T, X) {
  const { HS, stnKey, sp, V0, VS, ppm } = X,
    M = HS.med,
    m = (/** @type {number} */ v) => v * ppm,
    clinic = sp.ty === 'clinic',
    aw = Math.min(VS.aw - m(1.2), m(TAC_MST.w)),
    ah = Math.min(VS.ah - m(1.2), m(TAC_MST.h)),
    ax = VS.ax + (VS.aw - aw) / 2,
    ay = VS.ay + VS.ah - ah - m(0.6),
    side = Math.min(m(TAC_MST.side), aw * 0.18),
    gap = m(TAC_MST.gap),
    fr = ppm * 0.38,
    zw = (aw - side * 2 - gap * 4) / 3,
    top = m(TAC_MST.head),
    ems = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, /** @type {any} */ o) => tacMan(g, x, y, fr, '#f3c43b', a, { role: 'ems', t: T, pose: '', ...o }); // prettier-ignore
  g.save();
  tacMstGate(g, [ax, ay, side, ah], ppm, HS, M, clinic, T, ems);
  TAC_MST_ZONE.forEach(([sev, name, fill, bd, col], zi) => {
    const q = [ax + side + gap + zi * (zw + gap), ay, zw, ah],
      list = M.queue.filter((/** @type {any} */ p) => p.sev === sev),
      green = sev === 'green',
      [px, py] = green ? TAC_MST_PITCH.seat : TAC_MST_PITCH.cot,
      at = tacMstGrid(q[0] + m(0.2), ay + top, zw - m(0.4), ah - top - m(1), m(px), m(py)),
      over = list.length - at.length,
      n = Math.min(at.length, Math.max(list.length, green ? 8 : 4));
    tacMstTarp(g, q, ppm, fill, bd, M.medTab === sev);
    tacMstHead(g, q, ppm, (zw < 150 ? name.slice(0, 2) : name) + '（' + list.length + ' 人）', col, bd);
    for (let i = 0; i < n; i++) {
      const p = list[i] || null,
        [x, y] = at[i],
        sel = !!(p && M.selPid === p.id);
      if (green) tacHistDrawSeat(g, x, y, ppm, p, { col: bd, sel, T });
      else tacHistDrawCot(g, x, y, ppm, p, { col: bd, clinic, sel, T });
      if (p) TAC.hits.push({ t: 'hstn_pat', pid: p.id, sev, x: x - m(px * 0.42), y: y - m(py * 0.42), w: m(px * 0.84), h: m(py * 0.84) }); // prettier-ignore
    }
    // 照護者最後畫：紅區一人顧一位，黃區一人顧兩位，綠區一人來回巡
    if (!green)
      for (let i = 0; i < Math.min(n, list.length); i++) {
        if (sev === 'yellow' && i % 2) continue;
        const lean = Math.sin(T * 1.7 + i * 2) * 0.05;
        ems(at[i][0] + m(0.1 + lean), at[i][1] - m(0.76), Math.PI / 2, {
          pose: 'hands',
          emsR: sev === 'red' ? 'als' : '',
        });
      }
    else if (list.length) {
      const i = Math.floor(T / 5) % Math.min(n, list.length);
      ems(at[i][0], at[i][1] + m(0.84), -Math.PI / 2, { pose: 'hands' });
    }
    // 志工醫療輔助；放不下的人數要講出來
    if (((HS.vol && HS.vol.asg && HS.vol.asg.med) || 0) > zi)
      tacHistDrawVol2D(g, q[0] + m(0.8 + Math.sin(T * 1.5 + zi) * 0.2), ay + ah - m(0.55), 'med', -Math.PI / 2);
    if (over > 0) {
      g.fillStyle = col;
      g.font = '700 11px ' + FONT;
      g.textAlign = 'right';
      g.textBaseline = 'middle';
      g.fillText('另有 ' + over + ' 人', q[0] + zw - 8, ay + ah - m(0.5));
    }
  });
  tacMstLoad(g, [ax + aw - side, ay, side, ah], ppm, inc, V0, stnKey === 'treat2', T, ems);
  g.restore();
}

/** 左側入口：檢傷桌、檢傷官與抬進來排隊的擔架 @param {CanvasRenderingContext2D} g @param {number[]} q @param {number} ppm @param {any} HS @param {any} M @param {boolean} clinic @param {number} T @param {(x: number, y: number, a: number, o: any) => void} ems */
function tacMstGate(g, q, ppm, HS, M, clinic, T, ems) {
  const [x, y, w, h] = q,
    m = (/** @type {number} */ v) => v * ppm,
    cx = x + w / 2;
  tacMstTarp(g, q, ppm, '#1e3a52', '#38bdf8', false);
  tacMstHead(g, q, ppm, '門口二次檢傷', '#bae6fd', '#38bdf8');
  // 檢傷桌：三色檢傷卡與登記板
  const ty = y + m(2.5);
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.fillRect(cx - m(0.85), ty - m(0.2), m(1.8), m(0.7));
  g.fillStyle = '#cbd5e1';
  g.fillRect(cx - m(0.9), ty - m(0.3), m(1.8), m(0.7));
  ['#ef4444', '#facc15', '#22c55e', '#1f2937'].forEach((c, i) => {
    g.fillStyle = c;
    g.fillRect(cx - m(0.76) + m(i * 0.2), ty - m(0.16), m(0.14), m(0.26));
  });
  g.fillStyle = '#f8fafc';
  g.fillRect(cx + m(0.2), ty - m(0.18), m(0.46), m(0.34));
  ems(cx, ty - m(0.72), Math.PI / 2, { pose: 'hands', emsR: 'als' });
  g.fillStyle = '#fde68a';
  g.font = '600 11px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  tacTxtFit(g, '已分流 ' + M.triOfficer.done + ' 人', cx, ty + m(0.4) + 11, w - 8);
  const y0 = ty + m(0.4) + 22 + m(1.05),
    py = m(1.75),
    n = Math.max(1, Math.floor((y + h - y0 - m(0.2)) / py) + 1),
    show = M.intake.slice(0, n);
  show.forEach((/** @type {any} */ p, /** @type {number} */ i) => {
    const yy = y0 + i * py,
      col = p.sev === 'red' ? '#f87171' : p.sev === 'yellow' ? '#fbbf24' : '#34d399';
    tacHistDrawCot(g, cx, yy, ppm, p, { col, clinic, T, bare: true });
    // 排第一的由檢傷員評估，其他的還抬在手上
    if (!i) ems(cx + m(0.1), yy - m(0.74), Math.PI / 2, { pose: 'hands' });
    if (w > m(4.2)) for (const s of [-1, 1]) ems(cx + s * m(1.45), yy, s < 0 ? 0 : Math.PI, { pose: 'hands' });
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fillRect(cx - m(1), yy + m(0.56), m(2), 3);
    g.fillStyle = '#38bdf8';
    g.fillRect(cx - m(1), yy + m(0.56), m(2) * (p.triProg || 0), 3);
  });
  g.font = '600 11px ' + FONT;
  g.textAlign = 'center';
  g.fillStyle = show.length ? '#bae6fd' : '#94a3b8';
  if (!show.length) tacTxtFit(g, '入口暢通，等待傷患', cx, y0, w - 8);
  else if (M.intake.length > show.length) tacTxtFit(g, '門外另有 ' + (M.intake.length - show.length) + ' 人', cx, y + h - 9, w - 8); // prettier-ignore
  // 沒有家屬等候區而闖入風險高：門口外聚集焦急家屬
  if (HS.family && HS.family.intrusionRisk > 0.45) {
    g.fillStyle = '#fca5a5';
    g.font = '700 11px ' + FONT;
    tacTxtFit(g, '⚠ 家屬聚集入口', cx, y + m(0.9) + 12, w - 6);
  }
}

/** 右側：後送官與車輛排程，救護車停在大門前裝載 @param {CanvasRenderingContext2D} g @param {number[]} q @param {number} ppm @param {any} inc @param {any} V0 @param {boolean} two 第二醫療站 @param {number} T @param {(x: number, y: number, a: number, o: any) => void} ems */
function tacMstLoad(g, q, ppm, inc, V0, two, T, ems) {
  const [x, y, w] = q,
    m = (/** @type {number} */ v) => v * ppm,
    cx = x + w / 2;
  tacMstTarp(g, q, ppm, '#173a34', '#34d399', false);
  tacMstHead(g, q, ppm, two ? '後送裝載②' : '後送裝載①', '#6ee7b7', '#34d399');
  ems(cx, y + m(1.9), Math.PI / 2, { pose: 'hands' });
  // 手上的排程板
  g.fillStyle = '#f8fafc';
  g.fillRect(cx - m(0.16), y + m(2.2), m(0.32), m(0.24));
  const txt = (/** @type {string} */ s, /** @type {number} */ yy, /** @type {string} */ c, /** @type {number} */ b) => {
    g.fillStyle = c;
    g.font = b + ' 11px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    tacTxtFit(g, s, cx, yy, w - 8);
  };
  txt('後送官', y + m(2.5) + 12, '#a7f3d0', 600);
  const ambs = tacHistTransportAmbs(inc),
    show = ambs
      .filter((/** @type {any} */ u) => (u.load || 0) > 0)
      .concat(ambs.filter((/** @type {any} */ u) => !((u.load || 0) > 0)))
      .slice(0, 3),
    ly = y + m(2.5) + 34;
  // 救護車停在大門前紅線裝載區（路邊車道，真實車長），裝載中開啟後門
  const curb = V0.ay + V0.ah + m(4.25),
    gx = V0.ax + V0.aw / 2;
  show.forEach((/** @type {any} */ u, /** @type {number} */ i) => {
    const on = (u.load || 0) > 0,
      d = tacVehDim(u.code, ppm, 0, u),
      vx = gx + (i - 1) * m(8.6);
    g.save();
    g.translate(vx, curb);
    tacVehOut(g, u, T, d[0], d[1], 0);
    if (on) tacAmbDoors(g, u, d[0], d[1], 1, 'all');
    g.restore();
    if (on) for (const s of [-1, 1]) ems(vx - d[0] / 2 - m(0.9), curb + s * m(0.62), 0, { pose: 'hands' });
    g.fillStyle = on ? '#fde68a' : '#e2e8f0';
    g.font = '700 11px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillText(u.cs, vx, curb + d[1] / 2 + 3);
    txt(u.cs + (on ? ' 裝載中' : ' 待命'), ly + i * 18, on ? '#fde68a' : '#cbd5e1', 600);
  });
  // 備用擔架、氧氣瓶與耗材箱靠著下緣
  const by = y + q[3] - m(0.55);
  for (let i = 0; i < 3 && w > m(4.8); i++) {
    g.fillStyle = ['#64748b', '#f59e0b', '#475569'][i];
    scRR(g, cx - m(2.2) + m(i * 0.06), by - m(0.3) - m(i * 0.1), m(2), m(0.56), m(0.08));
    g.fill();
  }
  for (let i = 0; i < 4; i++) {
    g.fillStyle = '#15803d';
    g.beginPath();
    g.arc(cx + m(0.35 + i * 0.28), by + m(0.06), m(0.12), 0, TAU);
    g.fill();
    g.fillStyle = '#cbd5e1';
    g.fillRect(cx + m(0.31 + i * 0.28), by + m(0.02), m(0.08), m(0.08));
  }
  g.fillStyle = '#dc2626';
  g.fillRect(cx + m(1.45), by - m(0.3), m(0.62), m(0.5));
  g.fillStyle = '#f8fafc';
  g.fillRect(cx + m(1.72), by - m(0.2), m(0.08), m(0.3));
  g.fillRect(cx + m(1.61), by - m(0.09), m(0.3), m(0.08));
  txt(show.length ? '↓ 門前紅線區裝載' : '沒有可用的救護車', ly + show.length * 18 + 4, '#94a3b8', 600);
}
