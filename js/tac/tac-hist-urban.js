// @ts-check
// 歷史性案件空間沙盤：俯視都市街廓、聯外幹道、空勤直升機與幾何輔助繪製
'use strict';
// 純確定性雜湊（0..1，不依賴隨機數以確保零閃爍與回歸一致）
function _thHash(a, b, c) {
  let n = ((a | 0) * 374761393 + (b | 0) * 668265263 + (c | 0) * 1442695041) | 0;
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

// 真實比例尺：每公尺像素數（總覽圖依道路寬、站點俯視圖依場地實際尺寸設定；車輛、車格、建物地塊一律以公尺換算）
let TAC_HIST_PPM = 4;
const _thM = (m) => m * TAC_HIST_PPM;
// 取得街道動態車輛對應的單位（找不到時以呼號／車種建立繪圖用替身）
// ===== 空勤直升機俯視圖（以 UH-60M 為準：全長 19.8 m、機身寬 2.4 m、主旋翼半徑 8.2 m、尾旋翼直徑 3.4 m）=====
// 以公尺為單位繪製，ppm 為像素／公尺；機頭朝 +x。spin：0 停機（旋翼靜止）～1 全速（旋翼盤）
function tacHistDrawHeli(g, x, y, ang, ppm, T, spin, alt) {
  const sp = spin === undefined ? 1 : spin;
  const h = alt || 0; // 離地高度（0~1）：影子偏移與縮小
  g.save();
  // 地面影子（高度越高越偏移、越淡）
  g.save();
  g.translate(x + h * ppm * 6, y + h * ppm * 9);
  g.rotate(ang);
  g.scale(ppm, ppm);
  g.fillStyle = 'rgba(0,0,0,' + (0.32 - h * 0.18).toFixed(3) + ')';
  g.beginPath();
  g.ellipse(1.2, 0, 5.4, 1.4, 0, 0, TAU);
  g.fill();
  g.fillRect(-12.5, -0.35, 9, 0.7);
  if (sp > 0.2) {
    g.fillStyle = 'rgba(0,0,0,' + (0.1 - h * 0.05).toFixed(3) + ')';
    g.beginPath();
    g.arc(0.3, 0, 8.2, 0, TAU);
    g.fill();
  }
  g.restore();

  g.translate(x, y);
  g.rotate(ang);
  const sc = 1 + h * 0.12;
  g.scale(ppm * sc, ppm * sc);
  // 尾桁（漸細）
  g.fillStyle = '#e2e8f0';
  g.beginPath();
  g.moveTo(-3.2, -0.6);
  g.lineTo(-12.6, -0.25);
  g.lineTo(-12.6, 0.25);
  g.lineTo(-3.2, 0.6);
  g.closePath();
  g.fill();
  // 尾桁紅色警示帶
  g.fillStyle = '#dc2626';
  g.fillRect(-11.2, -0.29, 1.1, 0.58);
  // 水平安定面
  g.fillStyle = '#cbd5e1';
  g.beginPath();
  g.moveTo(-11.4, -2.2);
  g.lineTo(-12.4, -2.2);
  g.lineTo(-12.6, 2.2);
  g.lineTo(-11.6, 2.2);
  g.closePath();
  g.fill();
  // 垂直尾翼＋尾旋翼（俯視為右側一條葉盤）
  g.fillStyle = '#94a3b8';
  g.fillRect(-13.4, -0.18, 1.4, 0.36);
  g.fillStyle = sp > 0.2 ? 'rgba(226,232,240,.45)' : '#475569';
  g.fillRect(-14.4, 0.32, 3.4, sp > 0.2 ? 0.22 : 0.12);
  // 機身（圓潤機鼻、方形客艙）
  g.fillStyle = '#f8fafc';
  g.beginPath();
  g.moveTo(-3.6, -1.15);
  g.lineTo(4.4, -1.2);
  g.quadraticCurveTo(6.6, -1.05, 6.8, 0);
  g.quadraticCurveTo(6.6, 1.05, 4.4, 1.2);
  g.lineTo(-3.6, 1.15);
  g.quadraticCurveTo(-4.1, 0, -3.6, -1.15);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(15,23,42,.45)';
  g.lineWidth = 0.08;
  g.stroke();
  // 機身側邊紅／藍塗裝條
  g.fillStyle = '#dc2626';
  g.fillRect(-3.4, -1.18, 7.6, 0.32);
  g.fillRect(-3.4, 0.86, 7.6, 0.32);
  g.fillStyle = '#1d4ed8';
  g.fillRect(-3.4, -0.86, 7.4, 0.12);
  g.fillRect(-3.4, 0.74, 7.4, 0.12);
  // 駕駛艙擋風玻璃
  g.fillStyle = '#0c4a6e';
  g.beginPath();
  g.moveTo(4.6, -0.95);
  g.quadraticCurveTo(6.3, -0.8, 6.45, 0);
  g.quadraticCurveTo(6.3, 0.8, 4.6, 0.95);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(186,230,253,.55)';
  g.fillRect(5.0, -0.6, 0.5, 0.35);
  // 雙引擎艙與排氣
  g.fillStyle = '#cbd5e1';
  scRR(g, -1.8, -0.85, 3.6, 0.55, 0.25);
  g.fill();
  scRR(g, -1.8, 0.3, 3.6, 0.55, 0.25);
  g.fill();
  g.fillStyle = '#334155';
  g.fillRect(-2.2, -0.8, 0.4, 0.45);
  g.fillRect(-2.2, 0.35, 0.4, 0.45);
  // 外掛吊掛救生吊車（右前）
  g.fillStyle = '#64748b';
  g.fillRect(2.6, 1.15, 0.9, 0.35);
  // 主旋翼
  g.translate(0.3, 0);
  if (sp > 0.2) {
    g.fillStyle = 'rgba(226,232,240,' + (0.1 + sp * 0.08).toFixed(3) + ')';
    g.beginPath();
    g.arc(0, 0, 8.2, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(241,245,249,.35)';
    g.lineWidth = 0.12;
    g.stroke();
  }
  g.rotate((T || 0) * 22 * sp);
  g.strokeStyle = sp > 0.2 ? 'rgba(241,245,249,.55)' : '#334155';
  g.lineWidth = 0.53;
  g.lineCap = 'round';
  g.beginPath();
  for (let bi = 0; bi < 4; bi++) {
    const ba = (bi * Math.PI) / 2 + (sp > 0.2 ? 0 : 0.3);
    g.moveTo(Math.cos(ba) * 0.5, Math.sin(ba) * 0.5);
    g.lineTo(Math.cos(ba) * 8.2, Math.sin(ba) * 8.2);
  }
  g.stroke();
  g.fillStyle = '#1e293b';
  g.beginPath();
  g.arc(0, 0, 0.55, 0, TAU);
  g.fill();
  g.restore();
}

function _thVehUnit(actor, code) {
  const u =
    S && S.units
      ? S.units.find((x) => (actor.uid !== undefined && x.id === actor.uid) || (actor.cs && x.cs === actor.cs))
      : null;
  return u || { id: actor.uid || 0, code: actor.code || code, cs: actor.cs || '' };
}

// 將畫布座標轉為 8x8 交通空間沙盤格位
function tacHistGridAt(inc, x, y) {
  const G = inc && inc.hist && inc.hist._gridGeo;
  if (!G) return null;
  if (x < G.x || y < G.y || x > G.x + G.w || y > G.y + G.h) return null;
  const maxC = (typeof TAC_HIST_COLS === 'number' ? TAC_HIST_COLS : 8) - 1;
  const maxR = (typeof TAC_HIST_ROWS === 'number' ? TAC_HIST_ROWS : 8) - 1;
  const gx = Math.max(0, Math.min(maxC, Math.floor((x - G.x) / G.cw)));
  const gy = Math.max(0, Math.min(maxR, Math.floor((y - G.y) / G.ch)));
  return { gx, gy };
}

// 計算路徑點（支援在窄馬路上依方向微偏車道）
function tacHistPathPoint(G, path, pVal) {
  if (!path || !path.length) return { x: G.x, y: G.y, ang: 0 };
  if (path.length === 1) {
    return { x: G.x + (path[0][0] + 0.5) * G.cw, y: G.y + (path[0][1] + 0.5) * G.ch, ang: 0 };
  }
  const segF = Math.min(path.length - 1.0001, Math.max(0, pVal * (path.length - 1)));
  const idx = Math.floor(segF);
  const frac = segF - idx;
  const p0 = path[idx],
    p1 = path[idx + 1];
  const x0 = G.x + (p0[0] + 0.5) * G.cw;
  const y0 = G.y + (p0[1] + 0.5) * G.ch;
  const x1 = G.x + (p1[0] + 0.5) * G.cw;
  const y1 = G.y + (p1[1] + 0.5) * G.ch;
  return {
    x: x0 + (x1 - x0) * frac,
    y: y0 + (y1 - y0) * frac,
    ang: Math.atan2(y1 - y0, x1 - x0),
  };
}

// 繪製俯視多層次行道樹（含地面落影、樹冠層次與亮點）
function tacHistDrawTree2D(g, x, y, r, seed) {
  const rad = Math.max(2.5, r);
  g.save();
  // 地面投影
  g.fillStyle = 'rgba(2,6,14,.34)';
  g.beginPath();
  g.arc(x + 1.8, y + 2.1, rad * 1.02, 0, TAU);
  g.fill();
  // 深色底層樹冠
  g.fillStyle = _thHash(seed, 1, 7) > 0.5 ? '#1b4332' : '#1e462f';
  g.beginPath();
  g.arc(x, y, rad, 0, TAU);
  g.fill();
  // 次層叢生葉團
  g.fillStyle = _thHash(seed, 2, 11) > 0.5 ? '#2d6a4f' : '#2f7349';
  for (let i = 0; i < 3; i++) {
    const a = _thHash(seed, i, 19) * TAU;
    g.beginPath();
    g.arc(x + Math.cos(a) * rad * 0.34, y + Math.sin(a) * rad * 0.34, rad * 0.55, 0, TAU);
    g.fill();
  }
  // 左上受光亮面
  g.fillStyle = 'rgba(134,239,172,.32)';
  g.beginPath();
  g.arc(x - rad * 0.28, y - rad * 0.28, rad * 0.42, 0, TAU);
  g.fill();
  g.restore();
}

// 繪製路邊停放民用自小客車或機車（極細俯視剪影）
function tacHistDrawParkedCar(g, x, y, ang, seed, isScooter) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  if (isScooter) {
    const scols = ['#64748b', '#991b1b', '#1d4ed8', '#cbd5e1', '#334155', '#0f766e'];
    // 機車：長 1.9 m × 寬 0.7 m
    const sl = _thM(1.9),
      sw = _thM(0.7);
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillRect(-sl / 2 + sw * 0.2, -sw / 2 + sw * 0.25, sl, sw);
    g.fillStyle = scols[Math.floor(_thHash(seed, 3, 5) * scols.length)];
    scRR(g, -sl / 2, -sw / 2, sl, sw, sw * 0.45);
    g.fill();
    g.fillStyle = '#0f172a';
    g.fillRect(-sl * 0.2, -sw * 0.36, sl * 0.4, sw * 0.72); // 坐墊
    g.fillStyle = '#cbd5e1';
    g.fillRect(sl * 0.36, -sw * 0.5, sl * 0.06, sw); // 把手
    g.restore();
    return;
  }
  const cols = ['#475569', '#64748b', '#334155', '#7f1d1d', '#1e3a5f', '#78716c', '#94a3b8', '#e5e7eb'];
  const col = cols[Math.floor(_thHash(seed, 4, 9) * cols.length)];
  // 自小客車：長 4.6 m × 寬 1.8 m
  const len = _thM(4.6),
    wid = _thM(1.8),
    rr = wid * 0.28;
  g.fillStyle = 'rgba(0,0,0,.36)';
  scRR(g, -len / 2 + wid * 0.15, -wid / 2 + wid * 0.2, len, wid, rr);
  g.fill();
  g.fillStyle = col;
  scRR(g, -len / 2, -wid / 2, len, wid, rr);
  g.fill();
  // 前擋、後擋與車頂
  g.fillStyle = '#0f172a';
  g.fillRect(len * 0.12, -wid / 2 + wid * 0.12, len * 0.17, wid * 0.76);
  g.fillRect(-len * 0.36, -wid / 2 + wid * 0.14, len * 0.11, wid * 0.72);
  g.fillStyle = 'rgba(255,255,255,.16)';
  g.fillRect(-len * 0.24, -wid / 2 + wid * 0.16, len * 0.36, wid * 0.68);
  // 後視鏡
  g.fillStyle = col;
  g.fillRect(len * 0.1, -wid / 2 - wid * 0.1, len * 0.04, wid * 0.1);
  g.fillRect(len * 0.1, wid / 2, len * 0.04, wid * 0.1);
  g.restore();
}

// 繪製完整台灣都市無關建築街廓（多棟民宅公寓＋窄巷道＋停放汽機車＋騎樓遮雨棚＋行道樹）
function tacHistDrawUrbanBlock(g, rx, ry, w, h, seed, opts) {
  if (w < 14 || h < 14) return;
  const o = opts || {};
  g.save();
  g.beginPath();
  g.rect(rx, ry, w, h);
  g.clip();

  // 人行道與地坪鋪面
  g.fillStyle = o.outer ? '#151c26' : '#1a2330';
  g.fillRect(rx, ry, w, h);

  // 鋪面磚縫網格
  g.strokeStyle = 'rgba(148,163,184,.06)';
  g.lineWidth = 0.8;
  g.beginPath();
  for (let x = rx + 12; x < rx + w; x += 12) {
    g.moveTo(x, ry);
    g.lineTo(x, ry + h);
  }
  for (let y = ry + 12; y < ry + h; y += 12) {
    g.moveTo(rx, y);
    g.lineTo(rx + w, y);
  }
  g.stroke();

  // 街廓路緣石外框
  g.strokeStyle = 'rgba(148,163,184,.16)';
  g.lineWidth = 1;
  g.strokeRect(rx + 0.5, ry + 0.5, w - 1, h - 1);

  // 街廓外圈人行道 2 m（招牌與遮雨棚凸出於此）
  const pad = Math.min(Math.min(w, h) * 0.15, Math.max(2.5, TAC_HIST_PPM * 2));
  const ix = rx + pad;
  const iy = ry + pad;
  const iw = w - pad * 2;
  const ih = h - pad * 2;

  // 依真實地塊尺寸切分建物（TAC_HIST_PPM 公尺換算）：沿長邊排列臨街地塊，
  // 透天厝面寬 4.5～6.5 m、公寓 12～20 m、店面大樓 20～28 m，進深 12～18 m；
  // 夠深的街廓背對背兩排，中間留 2 m 防火巷（停放機車）；再更深則中央留出平面停車場（車格 2.5 × 5.5 m）
  const ppm = TAC_HIST_PPM;
  const along = iw >= ih; // true：地塊沿 x 排列、進深沿 y
  const Lp = along ? iw : ih,
    Dp = along ? ih : iw;
  const Dm = Dp / ppm;
  const alleyM = 2,
    maxDepM = 18;
  const rows = Dm >= 20 ? 2 : 1;
  const depM = rows === 2 ? Math.min(maxDepM, (Dm - alleyM) / 2) : Math.min(maxDepM, Dm);
  const depP = depM * ppm;
  const rowOff = rows === 2 ? [0, Dp - depP] : [Dm > maxDepM + 4 ? (Dp - depP) / 2 : 0];
  const maxRow = (typeof TAC_HIST_ROWS === 'number' ? TAC_HIST_ROWS : 8) - 1;
  const faceOf = (ri) =>
    along
      ? rows === 2
        ? ri === 0
          ? 'n'
          : 's'
        : o.gy === maxRow
          ? 'n'
          : 's'
      : rows === 2
        ? ri === 0
          ? 'w'
          : 'e'
        : o.gx === 0
          ? 'e'
          : 'w';
  rowOff.forEach((off, ri) => {
    let pos = 0,
      li = 0;
    while (pos < Lp - 2) {
      const hh = _thHash(seed, 31 + ri, li);
      let fm =
        hh < 0.55
          ? 4.5 + _thHash(seed, 7, li) * 2
          : hh < 0.85
            ? 12 + _thHash(seed, 9, li) * 8
            : 20 + _thHash(seed, 11, li) * 8;
      let fp = fm * ppm;
      const rest = Lp - pos - fp;
      if (rest < 4 * ppm) fp = Lp - pos; // 末段不足一間透天面寬時併入
      const gap = fp > 10 * ppm ? Math.max(1, ppm * 0.4) : Math.max(0.6, ppm * 0.15);
      const dep = depP * (hh < 0.55 ? 1 : 0.86 + _thHash(seed, 13, li) * 0.14);
      const dOff = ri === 1 || (rows === 1 && faceOf(0) === (along ? 'n' : 'w')) ? off + depP - dep : off;
      const bx = along ? ix + pos : ix + dOff,
        by = along ? iy + dOff : iy + pos,
        bw = along ? fp - gap : dep,
        bh = along ? dep : fp - gap;
      tacHistDrawRoofBuilding(g, bx, by, bw, bh, seed * 11 + ri * 97 + li, {
        outer: o.outer,
        face: faceOf(ri),
        kind: hh < 0.55 ? 'house' : hh < 0.85 ? 'apt' : 'tower',
        awningSide: o.shops ? faceOf(ri) : null,
      });
      pos += fp;
      li++;
    }
  });
  // 背對背兩排之間：2 m 防火巷，或更寬時為街廓內平面停車場
  if (rows === 2) {
    const g0 = depP,
      g1 = Dp - depP,
      gm = (g1 - g0) / ppm;
    if (gm > 0.5) {
      g.fillStyle = '#121820';
      if (along) g.fillRect(rx + 1, iy + g0, w - 2, g1 - g0);
      else g.fillRect(ix + g0, ry + 1, g1 - g0, h - 2);
      if (gm >= 5.5) {
        // 平面停車場：車格 2.5 m × 5.5 m，白色車格線，約六成停有車輛
        const sw = 2.5 * ppm,
          sl = 5.5 * ppm,
          n = Math.floor((Lp - 2) / sw),
          s0 = (Lp - n * sw) / 2;
        g.strokeStyle = 'rgba(226,232,240,.5)';
        g.lineWidth = Math.max(0.5, ppm * 0.12);
        for (let k = 0; k < n; k++) {
          const p0 = s0 + k * sw;
          const sx = along ? ix + p0 : ix + g0,
            sy = along ? iy + g0 : iy + p0;
          if (along) g.strokeRect(sx, sy, sw, sl);
          else g.strokeRect(sx, sy, sl, sw);
          if (_thHash(seed, 17, k) < 0.6)
            tacHistDrawParkedCar(
              g,
              along ? sx + sw / 2 : sx + sl / 2,
              along ? sy + sl / 2 : sy + sw / 2,
              along ? Math.PI / 2 : 0,
              seed + 50 + k,
              false,
            );
        }
      } else {
        // 防火巷內停放機車（每 3～5 m 一台）
        let pos = 2 * ppm,
          k = 0;
        while (pos < Lp - 2 * ppm) {
          if (_thHash(seed, 19, k) < 0.55)
            tacHistDrawParkedCar(
              g,
              along ? ix + pos : ix + (g0 + g1) / 2,
              along ? iy + (g0 + g1) / 2 : iy + pos,
              along ? Math.PI / 2 : 0,
              seed + k * 13,
              true,
            );
          pos += (3 + _thHash(seed, 23, k) * 2) * ppm;
          k++;
        }
      }
    }
  }

  // 街廓轉角行道樹（1～2 棵）
  if (w > 26 && h > 26) {
    const tx = o.gx === 0 ? rx + w - 7 : rx + 7;
    const ty = o.gy === 0 ? ry + h - 7 : ry + 7;
    tacHistDrawTree2D(g, tx, ty, Math.min(6.2, Math.min(w, h) * 0.11), seed + 77);
    if (w > 70 && h > 50) {
      tacHistDrawTree2D(g, rx + w - tx + rx, ty, 5.2, seed + 91);
    }
  }

  // 邊界無關街廓柔和降對比遮罩（保持中央戰術區與可設空間為視覺主軸）
  if (o.outer) {
    g.fillStyle = 'rgba(9,14,22,.28)';
    g.fillRect(rx, ry, w, h);
  } else if (o.shops) {
    // 角地民宅商家極淡標示
    const shopNames = ['民宅・五金行', '公寓・藥局', '透天・超商', '社區・早餐店'];
    g.fillStyle = 'rgba(203,213,225,.38)';
    g.font = '600 8px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'bottom';
    tacTxtFit(g, shopNames[(o.gx + o.gy) % shopNames.length], rx + 4, ry + h - 2.5, w - 16);
  }
  g.restore();
}
