// 道路上的標線與構造：並排道路間的分隔島與停車格、橋欄杆、車道線、枕木紋與紅線、地下道引道；路面本身在 map-roads.js
'use strict';
/**
 * 平行並排道路接縫：補齊兩路之間的路面；有分隔島處（MEDB）畫緣石＋植栽帶＋行道樹，
 * 寬度足夠時在小路側畫路邊停車格（只在地面一般路段，不在橋、匝道或高架下）；開口處留白供換車道
 */
function roadSeam(x, y, i, c) {
  const a = x + DIR[i][0],
    b = y + DIR[i][1];
  const kA = K(x, y),
    kB = K(a, b);
  const wA = sty(kA).w,
    wB = sty(kB).w,
    hA = (c * wA) / 2,
    hB = (c * wB) / 2;
  const hz = i === 0; // 並排在 x 方向（道路沿 y 延伸）
  const e0 = (hz ? x : y) * c + c / 2 + hA,
    e1 = (hz ? a : b) * c + c / 2 - hB;
  const along = (hz ? y : x) * c;
  const rect = (p0, p1, col, l0, l1) => {
    if (p1 <= p0) return;
    const q0 = l0 === undefined ? 0 : l0,
      q1 = l1 === undefined ? c + 0.4 : l1;
    ctx.fillStyle = col;
    if (hz) ctx.fillRect(p0, along + q0, p1 - p0, q1 - q0);
    else ctx.fillRect(along + q0, p0, q1 - q0, p1 - p0);
  };
  rect(e0, e1, sty(wA <= wB ? kA : kB).col);
  const shut = (MEDB[kA] >> i) & 1;
  if (!shut || c < 8 || e1 - e0 < 1.5) return;
  const ppm = c / 20,
    G = e1 - e0;
  // 分隔島貼大路側（約 2 公尺）；剩餘空間在小路側做路邊停車
  const bigA = wA >= wB;
  const iw = G >= 6 * ppm ? 2 * ppm : Math.max(1, G * 0.7);
  const i0 = G >= 6 * ppm ? (bigA ? e0 + 0.3 * ppm : e1 - 0.3 * ppm - iw) : e0 + (G - iw) / 2,
    i1 = i0 + iw;
  // 開口兩端收圓頭：相鄰格不是分隔島時縮短 1.5 公尺
  const prev = hz ? K(x, y - 1) : K(x - 1, y),
    next = hz ? K(x, y + 1) : K(x + 1, y);
  const shutAt = (kk) => kk >= 0 && kk < N * N && (MEDB[kk] >> i) & 1;
  const l0 = shutAt(prev) ? 0 : 1.5 * ppm,
    l1 = shutAt(next) ? c + 0.4 : c - 1.5 * ppm;
  rect(i0, i1, '#8a867a', l0, l1);
  if (iw > 3) rect(i0 + 0.7, i1 - 0.7, '#3e5537', l0 + 0.7, l1 - 0.7);
  if (c < 34) return;
  // 行道樹：約每 8 公尺一棵，樹冠略超出植栽帶
  const mid = (i0 + i1) / 2,
    tr = Math.max(1.5, Math.min(2.4 * ppm, iw * 1.2));
  for (let t = l0 + 4 * ppm; t < l1 - 2 * ppm; t += 8 * ppm) {
    const px = hz ? mid : along + t,
      py = hz ? along + t : mid;
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.beginPath();
    ctx.arc(px + tr * 0.25, py + tr * 0.3, tr, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#2f5d34';
    ctx.beginPath();
    ctx.arc(px, py, tr, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(120,170,90,.45)';
    ctx.beginPath();
    ctx.arc(px - tr * 0.3, py - tr * 0.3, tr * 0.5, 0, TAU);
    ctx.fill();
  }
  // 路邊停車格：每格完整白實線長方形框（2 公尺深 × 5.5 公尺長、格間 0.5 公尺），只在地面一般道路，橋、匝道、高架下不畫
  const ground = (kk) => RD[kk] !== 6 && RD[kk] !== 7 && !HWL[kk];
  const p0 = bigA ? i1 + 0.3 * ppm : e0 + 0.2 * ppm,
    p1 = bigA ? e1 - 0.2 * ppm : i0 - 0.3 * ppm;
  if (G >= 6 * ppm && p1 - p0 >= 2 * ppm && ground(kA) && ground(kB)) {
    const q0 = bigA ? p1 - 2 * ppm : p0,
      q1 = q0 + 2 * ppm,
      lw = Math.max(0.6, 0.12 * ppm),
      col = 'rgba(236,234,226,.55)',
      sl = 5.5 * ppm,
      pitch = 6 * ppm;
    const n = Math.floor((l1 - l0 - 0.4 * ppm + 0.5 * ppm) / pitch);
    const s0 = l0 + (l1 - l0 - (n * pitch - 0.5 * ppm)) / 2;
    for (let j = 0; j < n; j++) {
      const t0 = s0 + j * pitch,
        t1 = t0 + sl;
      rect(q0, q1, col, t0, t0 + lw);
      rect(q0, q1, col, t1 - lw, t1);
      rect(q0, q0 + lw, col, t0, t1);
      rect(q1 - lw, q1, col, t0, t1);
    }
  }
}
/** 橋欄杆 */
function roadBridgeRail(x, y, k, ds, c) {
  if (RD[k] !== 6 || HWL[k] || TUNS.has(k)) return;
  const s = sty(k),
    w = (c * s.w) / 2 + c * 0.04;
  ctx.fillStyle = 'rgba(200,196,184,.55)';
  if (ds.tn) {
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 1.5;
    for (const o of [-w, w]) {
      ctx.beginPath();
      turnTrace(ds.tn, x * c + c / 2, y * c + c / 2, c, () => o);
      ctx.stroke();
    }
    return;
  }
  const hz = ds.some((d) => DIR[d][0]);
  if (hz) {
    ctx.fillRect(x * c, y * c + c / 2 - w - 1, c + 0.6, 1.5);
    ctx.fillRect(x * c, y * c + c / 2 + w, c + 0.6, 1.5);
  } else {
    ctx.fillRect(x * c + c / 2 - w - 1, y * c, 1.5, c + 0.6);
    ctx.fillRect(x * c + c / 2 + w, y * c, 1.5, c + 0.6);
  }
}
/** 一格的標線：分向線、車道線、邊線與指向線 @param {Set<number>} sigSet 有號誌的路口 */
function roadCellMarks(x, y, k, ds, c, sigSet) {
  const ppm = c / 20;
  // 一格的道路連線數（判斷路口；與路面同一套相鄰格規定）
  const nbr = (x, y) => (x < 0 || y < 0 || x >= N || y >= N || !surf(K(x, y)) ? 0 : roadLinks(x, y).length);
  const s = sty(k);
  if (!s.cl || (ds.length > 2 && s.cl !== 't') || ds.bk) return;
  if (s.cl === 't') {
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(240,200,80,.75)';
    ctx.lineWidth = Math.max(1, c * 0.025);
    roadSeg(x * c, y * c, c, ds);
    if (c >= 34 && (x + y) % 2 === 0) {
      ctx.fillStyle = '#4a8aff';
      for (const o of [-0.32, 0.32]) {
        const hz = ds.some((d) => DIR[d][0]);
        ctx.beginPath();
        ctx.arc(x * c + c / 2 + (hz ? 0 : o * c), y * c + c / 2 + (hz ? o * c : 0), Math.max(1, c * 0.03), 0, TAU);
        ctx.fill();
      }
    }
    return;
  }
  // 直線路段（含路底）才畫車道線與邊線；轉角只畫中線
  const straight =
    ds.length === 1 || (ds.length === 2 && DIR[ds[0]][0] === -DIR[ds[1]][0] && DIR[ds[0]][1] === -DIR[ds[1]][1]);
  const hz = ds.some((d) => DIR[d][0]);
  // 接近路口（相鄰格為三向以上路口）的方向
  const jd = straight ? ds.filter((d) => nbr(x + DIR[d][0], y + DIR[d][1]) >= 3) : [];
  if (s.cl === 'y') {
    // 分向線：黃虛線（線段 4 公尺、間距 6 公尺）；近路口改為雙黃實線（分向限制線）
    if (c >= 34 && jd.length && s.w >= 0.6) {
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(225,190,90,.7)';
      ctx.lineWidth = Math.max(1, c * 0.04);
      roadSeg(x * c, y * c, c, ds);
      ctx.strokeStyle = s.col;
      ctx.lineWidth = Math.max(0.6, c * 0.014);
      roadSeg(x * c, y * c, c, ds);
    } else {
      ctx.strokeStyle = 'rgba(225,190,90,.62)';
      ctx.lineWidth = Math.max(1, Math.min(c * 0.025, 0.15 * ppm + 0.6));
      ctx.setLineDash(c >= 34 ? [4 * ppm, 6 * ppm] : [c * 0.22, c * 0.12]);
      roadSeg(x * c, y * c, c, ds);
    }
  } else {
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(225,190,90,.7)';
    ctx.lineWidth = Math.max(1, c * (c >= 34 ? 0.04 : 0.05));
    roadSeg(x * c, y * c, c, ds);
    ctx.strokeStyle = s.col;
    ctx.lineWidth = Math.max(0.6, c * 0.014);
    roadSeg(x * c, y * c, c, ds);
  }
  ctx.setLineDash([]);
  if (c >= 34 && ds.tn) {
    // 轉角的邊線與車道線：沿曲線往兩側偏移
    const tn = ds.tn,
      [h0, h1] = tn.h(c),
      curve = (off, dash) => {
        ctx.setLineDash(dash ? [4 * ppm, 6 * ppm] : []);
        ctx.beginPath();
        turnTrace(tn, x * c + c / 2, y * c + c / 2, c, off);
        ctx.stroke();
      };
    ctx.strokeStyle = 'rgba(236,234,226,.55)';
    ctx.lineWidth = Math.max(0.8, 0.15 * ppm);
    if (s.eg) for (const sg of [-1, 1]) curve((t) => sg * (h0 + (h1 - h0) * t - s.eg * ppm), false);
    if (s.ln) for (const m of s.ln) for (const sg of [-1, 1]) curve(() => sg * m * ppm, true);
    ctx.setLineDash([]);
  }
  if (c < 34 || !straight) return;
  const hw = (c * s.w) / 2,
    px0 = x * c,
    py0 = y * c,
    mid = hz ? py0 + c / 2 : px0 + c / 2;
  const lw = Math.max(0.8, 0.15 * ppm);
  // 沿路方向的一條線：o 為距中線像素（正負兩側），dash 為虛線
  // 號誌路口前的機車停等區與汽車停止線之間不畫車道線（臨路口端 t0～t1 留白）
  let t0 = c,
    t1 = c;
  for (const d of jd) {
    const jx = x + DIR[d][0],
      jy = y + DIR[d][1];
    if (!sigSet.has(K(jx, jy))) continue;
    let hwX = 0;
    for (let e = 0; e < 4; e++) {
      if (DIR[e][0] * DIR[d][0] + DIR[e][1] * DIR[d][1] !== 0) continue;
      const a = jx + DIR[e][0],
        b = jy + DIR[e][1];
      if (a >= 0 && b >= 0 && a < N && b < N && surf(K(a, b))) hwX = Math.max(hwX, (c * sty(K(a, b)).w) / 2);
    }
    const cut = Math.max(0, hwX + 7.3 * ppm - c / 2);
    if (DIR[d][0] + DIR[d][1] > 0) {
      t0 = c - cut;
      t1 = c;
    } else {
      t0 = 0;
      t1 = cut;
    }
  }
  const line = (o, col, dash) => {
    ctx.fillStyle = col;
    const seg = dash ? 10 * ppm : c;
    const on = dash ? 4 * ppm : c;
    const base = hz ? px0 : py0;
    const put = (a, l) => {
      if (l <= 0) return;
      if (hz) ctx.fillRect(base + a, mid + o - lw / 2, l, lw);
      else ctx.fillRect(mid + o - lw / 2, base + a, lw, l);
    };
    for (let t = 0; t < c; t += seg) {
      const e = t + Math.min(on, c - t);
      // 扣掉留白區段
      put(t, Math.min(e, t0) - t);
      put(Math.max(t, t1), e - Math.max(t, t1));
    }
  };
  // 寬窄漸變的半格：直線標線留白，邊線改沿漸縮斜邊畫
  const hwd = roadTaperHw(x, y, k, ds, c);
  for (const d of ds) {
    if (hwd[d] >= hw - 0.5) continue;
    if (DIR[d][0] + DIR[d][1] > 0) {
      t0 = Math.min(t0, c / 2);
      t1 = c;
    } else {
      t0 = 0;
      t1 = Math.max(t1, c / 2);
    }
    if (!s.eg) continue;
    const dx = DIR[d][0],
      dy = DIR[d][1],
      ccx = px0 + c / 2,
      ccy = py0 + c / 2;
    ctx.strokeStyle = 'rgba(236,234,226,.55)';
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (const sg of [-1, 1]) {
      const o0 = sg * (hw - s.eg * ppm),
        o1 = sg * Math.max(0.5 * ppm, hwd[d] - s.eg * ppm);
      ctx.moveTo(ccx - dy * o0, ccy + dx * o0);
      ctx.lineTo(ccx + (dx * c) / 2 - dy * o1, ccy + (dy * c) / 2 + dx * o1);
    }
    ctx.stroke();
  }
  // 路面邊線（白實線）：區隔車道與路肩／機慢車空間
  if (s.eg) for (const sg of [-1, 1]) line(sg * (hw - s.eg * ppm), 'rgba(236,234,226,.55)', false);
  // 車道線：白虛線；近路口一格改為白實線（禁止變換車道線）
  if (s.ln) for (const m of s.ln) for (const sg of [-1, 1]) line(sg * m * ppm, 'rgba(236,234,226,.55)', !jd.length);
  // 指向線：近路口的進入車道（右側通行）畫直行＋轉向箭頭
  if (s.ln && c >= 60)
    for (const d of jd) {
      const dx = DIR[d][0],
        dy = DIR[d][1];
      const rx = -dy,
        ry = dx;
      const ccx = px0 + c / 2 + dx * 2 * ppm,
        ccy = py0 + c / 2 + dy * 2 * ppm;
      const lanes = [s.ln[0] / 2, (s.ln[0] + (hw / ppm - s.eg)) / 2];
      lanes.forEach((lm, li) => {
        ctx.save();
        ctx.translate(ccx + rx * lm * ppm, ccy + ry * lm * ppm);
        ctx.rotate(Math.atan2(dy, dx));
        ctx.fillStyle = 'rgba(236,234,226,.62)';
        const A = 2.6 * ppm,
          w = 0.18 * ppm;
        ctx.fillRect(-A, -w, A * 1.4, w * 2);
        ctx.beginPath();
        ctx.moveTo(A, 0);
        ctx.lineTo(A * 0.35, -0.55 * ppm);
        ctx.lineTo(A * 0.35, 0.55 * ppm);
        ctx.fill();
        // 內側車道兼左轉、外側車道兼右轉
        const sd = li === 0 ? -1 : 1;
        ctx.fillRect(-A * 0.2, sd > 0 ? 0 : -0.9 * ppm, w * 2, 0.9 * ppm);
        ctx.beginPath();
        ctx.moveTo(-A * 0.2 + w, sd * 1.5 * ppm);
        ctx.lineTo(-A * 0.2 - 0.4 * ppm, sd * 0.8 * ppm);
        ctx.lineTo(-A * 0.2 + 0.4 * ppm + w * 2, sd * 0.8 * ppm);
        ctx.fill();
        ctx.restore();
      });
    }
}
/** 行人穿越道（枕木紋：白色縱向粗線，線寬 0.45 公尺、間距 0.6 公尺，寬 3 公尺）＋市區路口 10 公尺紅線禁停 */
function roadCrosswalk(x, y, k, ds, c) {
  const ppm = c / 20;
  if (ds.length < 3) return;
  const city = inCity(x, y);
  if (!mapUrban(x, y)) return;
  const cx = x * c + c / 2,
    cy = y * c + c / 2;
  const hwAt = (d) => {
    const a = x + DIR[d][0],
      b = y + DIR[d][1];
    return (c * sty(a >= 0 && b >= 0 && a < N && b < N && surf(K(a, b)) ? K(a, b) : k).w) / 2;
  };
  for (const d of ds) {
    const dx = DIR[d][0],
      dy = DIR[d][1];
    // 該臂緊鄰另一個路口（兩路口相距不到一格）時，這一臂不畫穿越道與紅線，避免夾在兩路口之間
    if (roadLinks(x + dx, y + dy).length >= 3) continue;
    const hwO = hwAt(d);
    // 橫交道路半寬：垂直方向兩臂取較寬者
    let hwX = 0;
    for (const e of ds) if (DIR[e][0] * dx + DIR[e][1] * dy === 0) hwX = Math.max(hwX, hwAt(e));
    if (!hwX) hwX = hwAt(d);
    const a0 = hwX + 0.8 * ppm,
      a1 = a0 + 3 * ppm;
    const rect = (b0, b1, l0, l1) => mapSigRect(ctx, cx, cy, dx, dy, b0, b1, l0, l1);
    // 先蓋掉穿越道範圍內延伸過來的中線／車道線
    ctx.fillStyle = sty(k).col;
    rect(a0, a1, -hwO + 0.2 * ppm, hwO - 0.2 * ppm);
    ctx.fillStyle = 'rgba(232,230,222,.5)';
    const bw = 0.45 * ppm,
      pitch = 1.05 * ppm;
    for (let l = -hwO + 0.5 * ppm; l + bw <= hwO - 0.3 * ppm; l += pitch) rect(a0, a1, l, l + bw);
    // 紅線：交岔路口 10 公尺內禁止臨時停車（市區）
    if (city) {
      ctx.fillStyle = 'rgba(220,38,38,.75)';
      const rw = Math.max(0.8, 0.22 * ppm);
      for (const sg of [-1, 1]) rect(hwX, hwX + 10 * ppm, sg * hwO - (sg > 0 ? rw : 0), sg * hwO + (sg < 0 ? rw : 0));
    }
  }
}
/** 鑽過平面國道下方的路：往國道方向漸暗，直行段兩側有擋土牆；國道路面最後才畫，自然蓋住中段 */
function roadUnderDip(x, y, k, ds, c) {
  const hw = (c * sty(k).w) / 2,
    cx = x * c + c / 2,
    cy = y * c + c / 2,
    dark = 'rgba(8,8,6,.42)';
  for (const d of ds) {
    const [dx, dy] = DIR[d],
      nk = K(x + dx, y + dy);
    if (RG[nk] === RGK.UND) ctx.fillStyle = dark;
    else {
      const g = ctx.createLinearGradient(cx + (dx * c) / 2, cy + (dy * c) / 2, cx, cy);
      g.addColorStop(0, 'rgba(8,8,6,0)');
      g.addColorStop(1, dark);
      ctx.fillStyle = g;
    }
    if (dx) ctx.fillRect(dx > 0 ? cx : cx - c / 2, cy - hw, c / 2, hw * 2);
    else ctx.fillRect(cx - hw, dy > 0 ? cy : cy - c / 2, hw * 2, c / 2);
  }
  if (ds.length !== 2 || isTurn(ds)) return;
  ctx.fillStyle = 'rgba(176,170,152,.6)';
  const w = Math.max(1, c * 0.025);
  for (const o of [-hw - w, hw]) DIR[ds[0]][0] ? ctx.fillRect(x * c, cy + o, c, w) : ctx.fillRect(cx + o, y * c, w, c);
}
