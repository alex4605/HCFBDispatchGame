// 大地圖放大（每格 34 像素以上）時的路口號誌俯視圖，依臺灣設置方式：
// - 行車號誌設於路口「遠端」：每個進入方向在對角（遠端右側）轉角立一支號誌桿，懸臂伸到該方向車道上方，
//   橫式燈頭（由內而外紅、黃、綠）面向停等車輛；依 trafficSignalLamp 亮燈（綠燈最後 2.5 秒轉黃）
// - 行人穿越道兩端有行人號誌（小紅人／小綠人，綠燈將盡時閃爍）
// - 路面：枕木紋行人穿越道外側為機車停等區（機慢車停止線在前、汽車停止線在後），
//   路口右前方行人穿越道前設機車待轉區
// - 停電區號誌全暗；V2X 緊急優先（EVP）啟動時燈頭旁亮青色優先燈
// 鄉間與次要道路的閃光號誌（mapFlashDraw）用同款號誌桿與懸臂，掛一燈式燈頭：幹道閃黃、支道閃紅
// 比例：一格約 20 公尺（市區幹道路寬 0.78 格 ≈ 15.6 公尺，雙向四車道含機慢車空間）
const MAP_SIG_CELL_M = 20;
// 四個進入方向：行進向量（東向車從西臂進入路口）與所屬號誌軸
/** @type {[number, number, 'ew' | 'ns'][]} */
const MAP_SIG_APPROACH = [
  [1, 0, 'ew'],
  [-1, 0, 'ew'],
  [0, 1, 'ns'],
  [0, -1, 'ns'],
];
const MAP_SIG_LAMP = { red: '#ff3b30', yellow: '#ffc107', green: '#22e07a' };
const MAP_SIG_RGB = { red: '255,59,48', yellow: '255,193,7', green: '34,224,122' };
const MAP_MARK = 'rgba(236,234,226,.8)'; // 白色標線

// 路口幾何：各方向道路半寬（像素）與某方向是否有路
function mapSigJunction(x, y, c) {
  const k = K(x, y);
  // 路口的一臂：地面道路、且不是被分隔島隔開的並排路
  const road = (dx, dy) => {
    const a = x + dx,
      b = y + dy;
    const kk = a >= 0 && b >= 0 && a < N && b < N ? K(a, b) : -1;
    if (kk < 0 || !RD[kk] || RD[kk] === 4) return -1;
    const d = DIR.findIndex((v) => v[0] === dx && v[1] === dy);
    return d >= 0 && (MEDB[k] >> d) & 1 ? -1 : kk;
  };
  const kE = road(1, 0) >= 0 ? road(1, 0) : road(-1, 0),
    kS = road(0, 1) >= 0 ? road(0, 1) : road(0, -1);
  return {
    road: (dx, dy) => road(dx, dy) >= 0,
    // 機車可行駛的臂：國道匝道（7）禁行機車，不畫機車停等區與待轉區
    moto: (dx, dy) => road(dx, dy) >= 0 && RD[road(dx, dy)] !== 7 && RD[k] !== 7,
    hwEW: ((kE >= 0 ? sty(kE) : sty(k)).w * c) / 2,
    hwNS: ((kS >= 0 ? sty(kS) : sty(k)).w * c) / 2,
  };
}
// 依行進方向 (dx,dy) 畫一個以「沿路 a、右側 l」表示的矩形（a0~a1、l0~l1，像素，相對路口中心）
function mapSigRect(ctx, cx, cy, dx, dy, a0, a1, l0, l1) {
  const rx = -dy,
    ry = dx;
  const xa = cx + dx * a0 + rx * l0,
    xb = cx + dx * a1 + rx * l1,
    ya = cy + dy * a0 + ry * l0,
    yb = cy + dy * a1 + ry * l1;
  ctx.fillRect(Math.min(xa, xb), Math.min(ya, yb), Math.abs(xb - xa), Math.abs(yb - ya));
}
// 路面文字（字頭朝路口，來車讀得到）；a 為距路口中心沿路距離（負值＝進入側）
function mapSigText(ctx, cx, cy, dx, dy, a, l, txt, sz) {
  ctx.save();
  ctx.translate(cx + dx * a - dy * l, cy + dy * a + dx * l);
  ctx.rotate(Math.atan2(dy, dx) + Math.PI / 2);
  ctx.fillStyle = 'rgba(236,234,226,.72)';
  ctx.font = '700 ' + sz + 'px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(txt, 0, 0);
  ctx.restore();
}
// 遠端號誌桿＋懸臂＋燈頭。slots：[顏色鍵, 是否亮]（由內而外）；回傳燈頭位置
function mapSigPole(ctx, cx, cy, dx, dy, hwOwn, hwX, ppm, slots) {
  const rx = -dy,
    ry = dx;
  // 桿位：遠端右側轉角人行道（越過橫交道路後約 1 公尺、路緣外 1.2 公尺）
  const fa = hwX + 1 * ppm;
  const px = cx + dx * fa + rx * (hwOwn + 1.2 * ppm),
    py = cy + dy * fa + ry * (hwOwn + 1.2 * ppm);
  // 燈頭懸在本向車道（路中心到右側路緣之間）延伸線上方
  const hx = cx + dx * fa + rx * hwOwn * 0.42,
    hy = cy + dy * fa + ry * hwOwn * 0.42;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,.35)';
  ctx.lineWidth = Math.max(1, 0.25 * ppm);
  ctx.beginPath();
  ctx.moveTo(px + 0.6 * ppm, py + 0.6 * ppm);
  ctx.lineTo(hx + 0.6 * ppm, hy + 0.6 * ppm);
  ctx.stroke();
  ctx.strokeStyle = '#8a8f96';
  ctx.lineWidth = Math.max(1, 0.22 * ppm);
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.fillStyle = '#6b7078';
  ctx.beginPath();
  ctx.arc(px, py, Math.max(1.2, 0.3 * ppm), 0, TAU);
  ctx.fill();
  // 燈箱：沿懸臂（垂直行進方向）擺放，每燈約 0.45 公尺
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(Math.atan2(ry, rx));
  const n = slots.length,
    step = Math.max(1.4, 0.5 * ppm),
    bl = Math.max(2.4, step * n + 0.1 * ppm),
    bw = Math.max(1.6, 0.55 * ppm);
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.fillRect(-bl / 2 + 0.4 * ppm, -bw / 2 + 0.4 * ppm, bl, bw);
  ctx.fillStyle = '#16181b';
  ctx.fillRect(-bl / 2, -bw / 2, bl, bw);
  // 遮光罩（朝來車那一側的黃框線，臺灣燈頭常見黃色背板）
  ctx.fillStyle = 'rgba(234,179,8,.55)';
  ctx.fillRect(-bl / 2, bw / 2 - Math.max(0.5, 0.08 * ppm), bl, Math.max(0.5, 0.08 * ppm));
  for (let i = 0; i < n; i++) {
    const [col, on] = slots[i];
    ctx.fillStyle = on ? MAP_SIG_LAMP[col] : 'rgba(70,70,70,.9)';
    ctx.beginPath();
    ctx.arc(-bl / 2 + step * (i + 0.5) + 0.05 * ppm, 0, Math.max(0.8, bw * 0.36), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // 亮燈光暈投向停等車輛（進入方向）
  const lit = slots.find((s) => s[1]);
  if (lit) {
    const gx = hx - dx * 1.6 * ppm,
      gy = hy - dy * 1.6 * ppm,
      gr = Math.max(3, 2.2 * ppm);
    const gd = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
    gd.addColorStop(0, 'rgba(' + MAP_SIG_RGB[lit[0]] + ',.4)');
    gd.addColorStop(1, 'rgba(' + MAP_SIG_RGB[lit[0]] + ',0)');
    ctx.fillStyle = gd;
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, TAU);
    ctx.fill();
  }
  return { hx, hy, px, py };
}
// 機車圖示（俯視，車頭朝 ang）
function mapSigMoto(ctx, x, y, ang, s, col) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  // 路面漆的圖案：前後輪、車身、把手，同一個顏色
  ctx.scale(s, s);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.rect(-0.95, -0.07, 0.28, 0.14);
  ctx.rect(0.66, -0.07, 0.3, 0.14);
  ctx.moveTo(-0.67, -0.12);
  ctx.quadraticCurveTo(-0.3, -0.3, 0.04, -0.13);
  ctx.lineTo(0.3, -0.13);
  ctx.lineTo(0.24, -0.42);
  ctx.lineTo(0.36, -0.42);
  ctx.quadraticCurveTo(0.6, -0.2, 0.66, 0);
  ctx.quadraticCurveTo(0.6, 0.2, 0.36, 0.42);
  ctx.lineTo(0.24, 0.42);
  ctx.lineTo(0.3, 0.13);
  ctx.lineTo(0.04, 0.13);
  ctx.quadraticCurveTo(-0.3, 0.3, -0.67, 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** 一個號誌路口：停止線、停等區、待轉區、號誌桿與行人號誌 */
function mapSignalNode(ctx, c, k, x, y, ppm) {
  const cx = (x + 0.5) * c,
    cy = (y + 0.5) * c;
  const J = mapSigJunction(x, y, c);
  const lamps = { ew: trafficSignalLamp(k, 'ew'), ns: trafficSignalLamp(k, 'ns') };
  for (const [dx, dy, ax] of MAP_SIG_APPROACH) {
    const L = lamps[ax];
    const hwOwn = ax === 'ew' ? J.hwEW : J.hwNS, // 本向道路半寬
      hwX = ax === 'ew' ? J.hwNS : J.hwEW; // 交叉道路半寬
    const inArm = J.road(-dx, -dy), // 進入臂
      outArm = J.road(dx, dy); // 遠端（離開）臂
    if (inArm) {
      // 路面：機車停等區（行人穿越道外 0.5～3.5 公尺）＋汽車停止線
      const mS = hwX + 4.3 * ppm,
        cS = hwX + 7.3 * ppm,
        lw = Math.max(1, 0.4 * ppm),
        l0 = 0.2 * ppm,
        l1 = hwOwn - 0.3 * ppm;
      ctx.fillStyle = MAP_MARK;
      mapSigRect(ctx, cx, cy, dx, dy, -cS - lw / 2, -cS + lw / 2, l0, l1); // 汽車停止線
      const moto = J.moto(-dx, -dy);
      if (moto) mapSigRect(ctx, cx, cy, dx, dy, -mS - lw / 2, -mS + lw / 2, l0, l1); // 機慢車停止線
      const sw = Math.max(0.8, 0.15 * ppm);
      if (moto) {
        mapSigRect(ctx, cx, cy, dx, dy, -cS, -mS, l1 - sw, l1); // 停等區兩側框線
        mapSigRect(ctx, cx, cy, dx, dy, -cS, -mS, l0, l0 + sw);
      }
      if (moto) {
        for (const f of [0.35, 0.72])
          mapSigMoto(
            ctx,
            cx - dx * (mS + cS) * 0.5 - dy * hwOwn * f,
            cy - dy * (mS + cS) * 0.5 + dx * hwOwn * f,
            Math.atan2(dy, dx),
            0.9 * ppm,
            'rgba(236,234,226,.7)',
          );
      }
    }
    if (inArm && outArm) {
      // 機車待轉區：路口右前方、遠端行人穿越道前，位於本向外側車道延伸線上（面向左轉後方向）
      const a0 = hwX - 3.2 * ppm,
        a1 = hwX - 0.6 * ppm,
        l0 = hwOwn - 3.2 * ppm,
        l1 = hwOwn - 0.4 * ppm;
      if (J.moto(-dx, -dy) && J.moto(dx, dy) && (J.moto(-dy, dx) || J.moto(dy, -dx))) {
        const sw = Math.max(0.8, 0.15 * ppm);
        ctx.fillStyle = MAP_MARK;
        mapSigRect(ctx, cx, cy, dx, dy, a0, a1, l0, l0 + sw);
        mapSigRect(ctx, cx, cy, dx, dy, a0, a1, l1 - sw, l1);
        mapSigRect(ctx, cx, cy, dx, dy, a0, a0 + sw, l0, l1);
        mapSigRect(ctx, cx, cy, dx, dy, a1 - sw, a1, l0, l1);
        const mx = (a0 + a1) / 2,
          ml = (l0 + l1) / 2;
        mapSigMoto(
          ctx,
          cx + dx * mx - dy * ml,
          cy + dy * mx + dx * ml,
          Math.atan2(-dx, dy),
          0.8 * ppm,
          'rgba(236,234,226,.7)',
        );
      }
    }
    if (!outArm && !inArm) continue;
    // 行車號誌：遠端右側桿，橫式三燈（由內而外紅、黃、綠）
    const st = L.s === 'evp' ? 'green' : L.s;
    if (inArm) {
      const H = mapSigPole(ctx, cx, cy, dx, dy, hwOwn, hwX, ppm, [
        ['red', st === 'red'],
        ['yellow', st === 'yellow'],
        ['green', st === 'green'],
      ]);
      if (L.s === 'evp' && ((S.t * 4) | 0) % 2 === 0) {
        // V2X 緊急優先：燈頭旁青色優先燈閃爍
        ctx.fillStyle = '#5eead4';
        ctx.beginPath();
        ctx.arc(H.hx + dy * 1.4 * ppm, H.hy - dx * 1.4 * ppm, Math.max(1, 0.22 * ppm), 0, TAU);
        ctx.fill();
      }
      // 倒數計時器（燈頭旁，臺灣常見綠燈／紅燈秒數）
      if ((L.s === 'green' || L.s === 'red') && c >= 110) {
        const tx = H.hx - dy * 1.6 * ppm,
          ty = H.hy + dx * 1.6 * ppm;
        const sec = String(Math.ceil(L.left));
        ctx.font = '700 ' + Math.max(7, 0.75 * ppm) + 'px ' + FONT;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const tw = ctx.measureText(sec).width + 3;
        ctx.fillStyle = '#0b0b0c';
        ctx.fillRect(tx - tw / 2, ty - 0.5 * ppm, tw, ppm);
        ctx.fillStyle = L.s === 'green' ? '#4ade80' : '#f87171';
        ctx.fillText(sec, tx, ty + 0.03 * ppm);
      }
    }
    // 行人號誌：遠端臂行人穿越道兩端（行人與橫交方向同時通行）
    if (outArm) {
      const O = lamps[ax === 'ew' ? 'ns' : 'ew'];
      const go = O.s === 'green' || O.s === 'evp',
        blink = go && O.left < 6 && ((S.t * 2.5) | 0) % 2 === 1;
      const a = hwX + 2.3 * ppm;
      for (const sgn of [-1, 1]) {
        const l = sgn * (hwOwn + 0.7 * ppm);
        const qx = cx + dx * a - dy * l,
          qy = cy + dy * a + dx * l;
        const bs = Math.max(1.6, 0.5 * ppm);
        ctx.fillStyle = '#6b7078';
        ctx.beginPath();
        ctx.arc(qx, qy, Math.max(0.8, 0.16 * ppm), 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#16181b';
        ctx.fillRect(qx - bs / 2, qy - bs / 2, bs, bs);
        if (L.s !== 'outage' && !blink) {
          ctx.fillStyle = go ? '#22e07a' : '#ff3b30';
          ctx.beginPath();
          ctx.arc(qx, qy, bs * 0.32, 0, TAU);
          ctx.fill();
        }
      }
    }
  }
  // 停電：路口中央交通錐提醒（號誌全暗，車輛須自行停等）
  if (lamps.ew.s === 'outage') {
    ctx.fillStyle = '#f97316';
    for (const [ox, oy] of [
      [-1, -1],
      [1, 1],
    ]) {
      ctx.beginPath();
      ctx.arc(cx + ox * 1.2 * ppm, cy + oy * 1.2 * ppm, Math.max(1, 0.35 * ppm), 0, TAU);
      ctx.fill();
    }
  }
}
/** 各組路口目前畫面範圍內有哪些 [格, x, y]；鏡頭沒動就沿用，不必每格把全市路口掃一遍 @type {WeakMap<object, { at: number[], L: number[][] }>} */
const MAP_SIG_VIS = new WeakMap();
/** @param {readonly number[]} nodes @returns {number[][]} */
function mapSigVis(nodes, x0, x1, y0, y1) {
  const V = MAP_SIG_VIS.get(nodes),
    n = nodes.length;
  if (V && V.at[0] === x0 && V.at[1] === x1 && V.at[2] === y0 && V.at[3] === y1 && V.at[4] === n) return V.L;
  const L = /** @type {number[][]} */ ([]);
  for (const k of nodes) {
    const x = (k / N) | 0,
      y = k % N;
    if (x < x0 - 1 || x > x1 + 1 || y < y0 - 1 || y > y1 + 1 || onAirport(x, y)) continue;
    L.push([k, x, y]);
  }
  MAP_SIG_VIS.set(nodes, { at: [x0, x1, y0, y1, n], L });
  return L;
}
/** 逐一畫出畫面範圍內的路口（機場內不畫；國道高架下的部分由 hwUnder 裁掉） @param {(k: number, x: number, y: number) => void} draw */
function mapSigEach(ctx, nodes, c, x0, x1, y0, y1, draw) {
  ctx.save();
  for (const [k, x, y] of mapSigVis(nodes, x0, x1, y0, y1)) {
    hwUnder(c, x, y, x0, x1, y0, y1, () => draw(k, x, y));
  }
  ctx.restore();
}
function mapSignalsDraw(ctx, c, x0, x1, y0, y1) {
  if (c < SC_MAP) return;
  const nodes = trafficSignalNodes();
  if (!nodes.length) return;
  const ppm = c / MAP_SIG_CELL_M;
  mapSigEach(ctx, nodes, c, x0, x1, y0, y1, (k, x, y) => mapSignalNode(ctx, c, k, x, y, ppm));
}

// ===== 閃光號誌（鄉間與市區次要道路路口）=====
// 臺灣特種閃光號誌：與行車號誌相同的遠端號誌桿與懸臂，掛一燈式燈頭；
// 幹道方向閃光黃燈（路面「慢」字，減速慢行）、支道方向閃光紅燈（停止線與「停」字，停車再開）。
// 多數小路口不設號誌，由路況系統決定哪些路口設置。
/** 一個閃光號誌路口 */
function mapFlashNode(ctx, c, k, x, y, ppm, on) {
  const main = trafficFlashMain(k);
  const cx = (x + 0.5) * c,
    cy = (y + 0.5) * c;
  const J = mapSigJunction(x, y, c);
  // 有行人穿越道（市區、鄉鎮路口）時停止線與路面字退到穿越道外側
  const xw = mapUrban(x, y);
  for (const [dx, dy, ax] of MAP_SIG_APPROACH) {
    if (!J.road(-dx, -dy)) continue;
    const yel = ax === main;
    const hwOwn = ax === 'ew' ? J.hwEW : J.hwNS,
      hwX = ax === 'ew' ? J.hwNS : J.hwEW;
    if (!yel) {
      // 支道：停止線＋「停」字
      const back = hwX + (xw ? 4.3 : 1.5) * ppm,
        lw = Math.max(1, 0.4 * ppm);
      ctx.fillStyle = MAP_MARK;
      mapSigRect(ctx, cx, cy, dx, dy, -back - lw / 2, -back + lw / 2, 0.1 * ppm, hwOwn - 0.3 * ppm);
      if (c >= 60) mapSigText(ctx, cx, cy, dx, dy, -back - 2.4 * ppm, hwOwn * 0.5, '停', Math.max(7, 1.8 * ppm));
    } else if (c >= 60) {
      // 幹道：「慢」字
      mapSigText(ctx, cx, cy, dx, dy, -hwX - (xw ? 6.5 : 4) * ppm, hwOwn * 0.5, '慢', Math.max(7, 1.8 * ppm));
    }
    mapSigPole(ctx, cx, cy, dx, dy, hwOwn, hwX, ppm, [[yel ? 'yellow' : 'red', on]]);
  }
}
function mapFlashDraw(ctx, c, x0, x1, y0, y1) {
  if (c < SC_MAP) return;
  const nodes = trafficFlashNodes();
  if (!nodes.length) return;
  const ppm = c / MAP_SIG_CELL_M;
  const on = ((S.t * 1.6) | 0) % 2 === 0; // 約每秒閃一次
  mapSigEach(ctx, nodes, c, x0, x1, y0, y1, (k, x, y) => mapFlashNode(ctx, c, k, x, y, ppm, on));
}
