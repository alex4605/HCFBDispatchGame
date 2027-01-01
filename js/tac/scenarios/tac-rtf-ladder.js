// 高危 RTF 的雲梯與梯子救援，以及火煙、路障的繪製
'use strict';

/** 挑可架梯的窗：嫌犯那一層、走得到嫌犯的房間；沒有鐵窗的優先 */
function tacRtfLadSpot(B, t) {
  let best = null;
  for (const n of B.L.N) {
    if (n.ty !== 'room' || !n.wins || !n.wins.length) continue;
    if (!tacRtfReach(B, t.f, n.c, t.f, t.c)) continue;
    for (const side of n.wins) {
      if (tacAlley(B, side)) continue; // 防火巷太窄，架不了梯
      const bar = tacWinBar(B, t.f, n.c, side);
      const sc = (tacWalled(B, side) ? 20 : 0) + (bar && bar.type !== 'none' ? 10 : 0) + (n.c === t.c ? 5 : 0);
      if (!best || sc < best.sc) best = { f: t.f, c: n.c, side, sc };
    }
  }
  return best;
}
function tacRtfLadPlan(inc, B, R, hz, t) {
  const lv = t.f - B.bf;
  const spot = tacRtfLadSpot(B, t);
  if (!spot || lv < 1) return;
  const pump = B.sq.some((q) => q.ty === 'pump' && !q.down && !q.gone);
  if (pump && lv <= TAC_RTF_LAD_REACH.ground) {
    hz.lad = Object.assign(spot, { kind: 'ground', eta: 25 });
    radio(
      inc,
      '警方指揮',
      '向現場消防幫浦車借用雙節梯，由' + tacNm(B, spot.f, spot.c) + '外牆窗口架梯進入（約 25 秒）！',
    );
    tacEvt(inc, B, 'info', '警方借用消防雙節梯');
  } else if (lv <= TAC_RTF_LAD_REACH.assault) {
    const eta = 90 + Math.floor(rng() * 60);
    hz.lad = Object.assign(spot, { kind: 'assault', eta });
    radio(
      inc,
      '警方指揮',
      '請求維安特勤攻堅梯車支援，預計 ' + eta + ' 秒到場，於' + tacNm(B, spot.f, spot.c) + '外牆架梯攻堅！',
    );
    tacEvt(inc, B, 'info', '請求攻堅梯車');
  } else {
    hz.lad = { none: 1 };
    radio(inc, '警方指揮', '嫌犯所在樓層過高，雙節梯與攻堅梯車都架不到，特勤準備破除路障強攻。');
  }
}
function tacRtfLadRaise(inc, B, hz) {
  const L = hz.lad;
  const bar = tacWinBar(B, L.f, L.c, L.side);
  if (bar && bar.type !== 'none') bar.cut = 1;
  B.ladders = B.ladders || [];
  B.ladders.push({
    id: 'pl' + (B._lid = (B._lid || 0) + 1),
    kind: L.kind,
    f: L.f,
    c: L.c,
    side: L.side,
    u: null,
    cs: L.kind === 'assault' ? '攻堅梯車' : '警方',
    ready: 1,
    pol: 1,
  });
  B._pv = -1;
  const x = tacCel(B, L.f, L.c);
  if (x && !x.v) tacOpenWin(inc, B, x, '警方');
  radio(
    inc,
    '警方指揮',
    (L.kind === 'assault' ? '攻堅梯車已就位架梯' : '雙節梯架設完成') + '，攻堅組由' + tacNm(B, L.f, L.c) + '窗口進入！',
  );
  tacEvt(inc, B, 'milestone', L.kind === 'assault' ? '攻堅梯車架梯完成' : '警方借用雙節梯架設完成');
}

// ===== 繪圖：樓梯間路障、攻堅梯車車身、借用雙節梯的幫浦車標示 =====
function tacRtfHazDraw(g, G, B, vf, t) {
  const hz = B.rtf && B.rtf.hz;
  if (!hz) return;
  if (hz.barr && (vf === hz.barr.f || vf === hz.barr.f + 1)) {
    for (const n of B.L.N) {
      if (!tacStair(B, n.c)) continue;
      const r = G.r(n.c);
      if (!r) continue;
      const cx = r[0] + r[2] / 2,
        cy = r[1] + r[3] / 2,
        s = Math.min(r[2], r[3]) * 0.34;
      g.save();
      // 堆疊的桌椅櫃子：幾個歪斜的木色方塊＋紅色叉
      const cols = ['#7c5a3a', '#5b4636', '#8a6a48'];
      for (let k = 0; k < 4; k++) {
        g.fillStyle = cols[k % 3];
        g.save();
        g.translate(cx + (k - 1.5) * s * 0.42, cy + ((k % 2) - 0.5) * s * 0.4);
        g.rotate((k - 1.5) * 0.35);
        g.fillRect(-s * 0.32, -s * 0.22, s * 0.64, s * 0.44);
        g.restore();
      }
      g.strokeStyle = 'rgba(239,68,68,.9)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(cx - s, cy - s);
      g.lineTo(cx + s, cy + s);
      g.moveTo(cx + s, cy - s);
      g.lineTo(cx - s, cy + s);
      g.stroke();
      g.font = '700 9px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillStyle = '#fecaca';
      const w = hz.barr.w || 0;
      g.fillText('🚧樓梯路障' + (w > 0 ? ' 拆除 ' + Math.round(w * 100) + '%' : ''), cx, r[1] - 1);
      if (w > 0) {
        g.fillStyle = 'rgba(15,23,42,.85)';
        g.fillRect(cx - s, cy + s + 3, s * 2, 5);
        g.fillStyle = '#f97316';
        g.fillRect(cx - s, cy + s + 3, s * 2 * w, 5);
      }
      g.restore();
    }
  }
  const L = hz.lad;
  if (!L || L.none) return;
  // 特勤兩人扛著攻堅梯從梯車走到窗下（每層都看得到街道）
  const V = L.veh;
  if (V && L.eta > 0 && V.pkx !== undefined && S.t - V.arrT > 4) {
    const wp = tacWinPt(G, L.c, L.side),
      dv = TAC_SDV[L.side],
      tx = wp[0] + dv[0] * 30,
      ty = wp[1] + dv[1] * 30;
    const u = Math.min(1, (S.t - V.arrT - 4) / 12);
    // 沿建物外圍（封鎖線內側）繞行到窗下，不穿越建物
    const at = tacRtfRingAt(G, [V.pkx, V.pky], [tx, ty], u);
    const px = at[0],
      py = at[1];
    const ang = u < 1 ? at[2] : Math.atan2(-dv[1], -dv[0]);
    const ur = tacPR(G.t),
      ll = 28;
    g.save();
    g.translate(px, py);
    g.rotate(ang);
    g.strokeStyle = '#e2e8f0';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(-ll / 2, -2.5);
    g.lineTo(ll / 2, -2.5);
    g.moveTo(-ll / 2, 2.5);
    g.lineTo(ll / 2, 2.5);
    for (let k = -ll / 2 + 2; k < ll / 2; k += 3.5) {
      g.moveTo(k, -2.5);
      g.lineTo(k, 2.5);
    }
    g.stroke();
    for (const ox of [-ll * 0.38, ll * 0.38]) {
      g.save();
      g.translate(ox, 0);
      tacRtfOfficer(g, 'swat', ur, { step: u < 1 ? Math.sin(S.t * 9 + ox) : 0, gun: null });
      g.restore();
    }
    g.restore();
  }
  if (L.eta > 0) {
    // 架梯中／車輛來的路上：窗口閃爍標示
    if (vf !== L.f) return;
    const wp = tacWinPt(G, L.c, L.side);
    g.save();
    g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 5);
    g.font = '700 9px ' + FONT;
    g.textAlign = 'center';
    g.fillStyle = '#93c5fd';
    g.fillText(
      (L.kind !== 'assault' ? '借用雙節梯 ' : L.veh ? '特勤架設攻堅梯 ' : '攻堅梯車到場 ') + Math.ceil(L.eta) + 's',
      wp[0],
      wp[1] - 10,
    );
    g.restore();
    return;
  }
}

/** 攻堅梯車俯視圖（車頭朝 +x）：深藍車身、駕駛艙與警示燈、車頂長梯滑軌（梯具卸下後只剩空滑軌）、兩側特勤踏板 */
function tacRtfLadTruck(g, len, wid, flash, T, ladOut) {
  const hl = len / 2,
    hw = wid / 2;
  g.fillStyle = 'rgba(0,0,0,.36)';
  scRR(g, -hl + 2, -hw + 2.2, len, wid, wid * 0.12);
  g.fill();
  // 輪胎（三軸）
  g.fillStyle = '#0b0f14';
  for (const x of [hl * 0.6, -hl * 0.35, -hl * 0.65]) {
    g.fillRect(x - len * 0.05, -hw - 1, len * 0.1, 2.2);
    g.fillRect(x - len * 0.05, hw - 1.2, len * 0.1, 2.2);
  }
  // 兩側特勤踏板（灰色防滑鋁板）
  g.fillStyle = '#64748b';
  g.fillRect(-hl * 0.55, -hw - 1.6, len * 0.5, 1.6);
  g.fillRect(-hl * 0.55, hw, len * 0.5, 1.6);
  // 車身
  g.fillStyle = '#16233f';
  scRR(g, -hl, -hw, len, wid, wid * 0.12);
  g.fill();
  // 駕駛艙（前段，較亮的海軍藍）＋擋風玻璃
  g.fillStyle = '#1e3a8a';
  scRR(g, hl * 0.42, -hw, hl * 0.58, wid, wid * 0.14);
  g.fill();
  g.fillStyle = 'rgba(186,230,253,.45)';
  g.fillRect(hl * 0.8, -hw * 0.78, len * 0.045, wid * 0.78);
  // 車頂警示燈條（紅藍交替）
  const on = flash % 2;
  g.fillStyle = on ? '#ef4444' : '#7f1d1d';
  g.fillRect(hl * 0.5, -hw * 0.7, len * 0.035, wid * 0.32);
  g.fillStyle = on ? '#1e3a8a' : '#3b82f6';
  g.fillRect(hl * 0.5, hw * 0.38, len * 0.035, wid * 0.32);
  // 車頂長梯滑軌（兩條銀色導軌），梯具還在車上時畫出踏棍並延伸過車頭（攻堅梯前端）
  g.strokeStyle = '#94a3b8';
  g.lineWidth = 1.1;
  const r0 = -hl * 0.92,
    r1 = ladOut ? hl * 0.4 : hl * 1.08,
    y = hw * 0.34;
  g.beginPath();
  g.moveTo(r0, -y);
  g.lineTo(r1, -y);
  g.moveTo(r0, y);
  g.lineTo(r1, y);
  g.stroke();
  if (!ladOut) {
    g.strokeStyle = '#e2e8f0';
    g.lineWidth = 0.9;
    g.beginPath();
    for (let x = r0 + 2; x < r1; x += Math.max(2.4, len * 0.045)) {
      g.moveTo(x, -y);
      g.lineTo(x, y);
    }
    g.stroke();
  } else {
    // 梯具已卸下：滑軌上的固定座
    g.fillStyle = '#475569';
    for (const x of [-hl * 0.7, -hl * 0.1]) g.fillRect(x - 1, -y - 1, 2, y * 2 + 2);
  }
  // 車尾門與「維安特勤」字樣
  g.fillStyle = '#0f172a';
  g.fillRect(-hl, -hw * 0.8, len * 0.03, wid * 0.8 * 2);
  g.fillStyle = 'rgba(248,250,252,.85)';
  g.font = '700 ' + Math.max(4.5, wid * 0.22).toFixed(1) + 'px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.save();
  g.translate(-hl * 0.45, 0);
  // 車頭朝左時字會倒過來：轉正
  const tf = g.getTransform ? g.getTransform() : null;
  if (tf && tf.a < 0) g.rotate(Math.PI);
  g.fillText('維安特勤', 0, 0);
  g.restore();
}

/** 沿建物外圍矩形（外擴 m）由 a 走到 b，回傳進度 u 時的 [x, y, 前進方向] */
function tacRtfRingAt(G, a, b, u) {
  const m = 22,
    x0 = G.bx - m,
    y0 = G.by - m,
    x1 = G.bx + G.bw + m,
    y1 = G.by + G.bh + m,
    W = x1 - x0,
    H = y1 - y0,
    P = 2 * (W + H);
  const cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  // 投影到外圍矩形上，回傳周長座標（左上角起順時針）
  const proj = (p) => {
    const x = cl(p[0], x0, x1),
      y = cl(p[1], y0, y1);
    const d = [y - y0, x1 - x, y1 - y, x - x0],
      k = d.indexOf(Math.min(...d));
    return k === 0 ? x - x0 : k === 1 ? W + (y - y0) : k === 2 ? W + H + (x1 - x) : 2 * W + H + (y1 - y);
  };
  const at = (sv) => {
    const v = ((sv % P) + P) % P;
    if (v <= W) return [x0 + v, y0];
    if (v <= W + H) return [x1, y0 + v - W];
    if (v <= 2 * W + H) return [x1 - (v - W - H), y1];
    return [x0, y1 - (v - 2 * W - H)];
  };
  const sa = proj(a),
    sb = proj(b);
  let d = (((sb - sa) % P) + P) % P;
  if (d > P / 2) d -= P;
  // 路線：起點 → 外圍矩形 → 沿外圍 → 終點
  const pts = [a, at(sa)];
  const corners = [0, W, W + H, 2 * W + H].map((c) => c);
  const steps = [];
  for (const c of corners)
    for (const cc of [c, c + P, c - P]) {
      const off = cc - sa;
      if ((d > 0 && off > 0 && off < d) || (d < 0 && off < 0 && off > d)) steps.push(off);
    }
  steps.sort((p, q) => (d > 0 ? p - q : q - p));
  for (const off of steps) pts.push(at(sa + off));
  pts.push(at(sb), b);
  let tot = 0;
  const seg = [];
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    seg.push(l);
    tot += l;
  }
  let r = u * tot;
  for (let i = 0; i < seg.length; i++) {
    if (r <= seg[i] || i === seg.length - 1) {
      const f = seg[i] ? Math.min(1, r / seg[i]) : 1,
        p = pts[i],
        q = pts[i + 1];
      return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, Math.atan2(q[1] - p[1], q[0] - p[0])];
    }
    r -= seg[i];
  }
  return [b[0], b[1], 0];
}
