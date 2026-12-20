// 分隊平面圖：房間配置、家具與座位（stn-draw.js 的接續檔，畫面由 stn-scene.js 組合）
// 一樓前排：值班台＋交誼廳（含民眾洽公窗口）、餐廳與廚房；一樓後排：辦公室（電腦室）、廁所與澡堂、空壓機室
// 一樓後排另有裝備庫房；二樓：幹部寢室、隊員寢室、洗衣間；三樓：健身房、勤教室（stn-rooms2.js）
// 右側樓梯間貫穿各層，各層有走廊接到樓梯
// 座位格式 [x, y, 面向角度, 姿勢]；姿勢：sit 坐、stand 站、cook 煮飯、pc 打電腦、game 打遊戲、shower 洗澡、fill 灌氣瓶
'use strict';

/** 版面（依畫布寬高計算，各房間 {x, y, w, h} 與門的位置） */
function stnLayout(W, H) {
  const gy = 20,
    gh = 112,
    cy0 = gy + gh + 2, // 著裝區
    ch0 = 22,
    yA = cy0 + ch0 + 4, // 一樓前排
    hA = 88,
    h1 = yA + hA, // 一樓走廊
    yB = h1 + 9, // 一樓後排
    hB = 52,
    h2 = yB + hB + 14, // 二樓走廊
    y2 = h2 + 9,
    hF = 78,
    h3 = y2 + hF + 14, // 三樓走廊
    y3 = h3 + 9,
    hG = H - y3 - 3;
  const sw = Math.max(40, W * 0.13),
    sx = W - 6 - sw,
    x0 = 6,
    IW = sx - x0 - 2;
  const R = (x, y, w, h) => ({ x, y, w, h });
  const L = {
    W,
    H,
    gy,
    gh,
    cy0,
    ch0,
    gearY: cy0 + 17,
    yA,
    hA,
    h1Y: h1 + 4.5,
    yB,
    hB,
    h2Y: h2 + 4.5,
    y2,
    hF,
    h3Y: h3 + 4.5,
    y3,
    hG,
    stair: R(sx, yA, sw, H - 3 - yA),
    desk: R(x0, yA, IW * 0.56, hA),
    dine: R(x0 + IW * 0.56 + 2, yA, IW * 0.44 - 2, hA),
    office: R(x0, yB, IW * 0.31, hB),
    bath: R(x0 + IW * 0.31 + 2, yB, IW * 0.27 - 2, hB),
    comp: R(x0 + IW * 0.58 + 2, yB, IW * 0.19 - 2, hB),
    store: R(x0 + IW * 0.77 + 2, yB, IW * 0.23 - 2, hB),
    boss: R(x0, y2, IW * 0.26, hF),
    crew: R(x0 + IW * 0.26 + 2, y2, IW * 0.52 - 2, hF),
    wash: R(x0 + IW * 0.78 + 2, y2, IW * 0.22 - 2, hF),
    gym: R(x0, y3, IW * 0.56, hG),
    brief: R(x0 + IW * 0.56 + 2, y3, IW * 0.44 - 2, hG),
  };
  L.stairMid = sx + sw / 2;
  // 門（在房間上牆）：前排通著裝區，後排通一樓走廊，二樓通二樓走廊
  L.door = {
    desk: L.desk.x + L.desk.w * 0.72,
    pub: L.desk.x + 10,
    dine: L.dine.x + L.dine.w * 0.3,
    office: L.office.x + L.office.w * 0.75,
    bath: L.bath.x + 10,
    comp: L.comp.x + L.comp.w * 0.5,
    boss: L.boss.x + L.boss.w * 0.7,
    crew: L.crew.x + L.crew.w * 0.5,
    wash: L.wash.x + L.wash.w * 0.4,
    store: L.store.x + L.store.w * 0.5,
    gym: L.gym.x + L.gym.w * 0.8,
    brief: L.brief.x + L.brief.w * 0.3,
  };
  return L;
}

/**
 * 一樓待命人員的位置，依優先序：交誼廳沙發、餐桌、辦公室電腦、煮飯、交誼廳單人椅、空壓機、澡堂、站著聊天
 * 每個位置附上所在房間（出勤時從房間門口走出去）
 */
function stnSeats(L) {
  const s = [];
  const D = L.desk,
    N = L.dine,
    O = L.office;
  const lx = D.x + D.w * 0.48; // 交誼廳區起點
  for (let k = 0; k < 3; k++) s.push([lx + 10 + k * 10, D.y + D.h - 16, -Math.PI / 2, 'sit', 'desk']);
  const tx = N.x + 8,
    tw = N.w * 0.5;
  for (let k = 0; k < 3; k++) {
    s.push([tx + 6 + k * (tw / 3), N.y + 38, Math.PI / 2, 'sit', 'dine']);
    s.push([tx + 6 + k * (tw / 3), N.y + 64, -Math.PI / 2, 'sit', 'dine']);
  }
  s.push([O.x + 12, O.y + 22, -Math.PI / 2, 'pc', 'office']);
  s.push([O.x + 32, O.y + 22, -Math.PI / 2, 'game', 'office']);
  s.push([N.x + N.w - 16, N.y + 24, 0, 'cook', 'dine']);
  s.push([D.x + D.w - 10, D.y + 34, Math.PI, 'sit', 'desk']);
  s.push([L.comp.x + L.comp.w * 0.5, L.comp.y + L.hB - 14, -Math.PI / 2, 'fill', 'comp']);
  s.push([L.bath.x + L.bath.w - 12, L.bath.y + L.hB - 13, 0, 'shower', 'bath']);
  for (let k = 0; k < 6; k++)
    s.push([lx + 8 + (k % 3) * 12, D.y + 30 + Math.floor(k / 3) * 12, -Math.PI / 2 + (k - 2.5) * 0.3, 'stand', 'desk']);
  for (let k = 0; k < 4; k++) s.push([N.x + 10 + k * 10, N.y + N.h - 10, -Math.PI / 2, 'stand', 'dine']);
  return s;
}

/** 二樓床位：幹部寢室單人床（附書桌），隊員寢室雙層床沿上下兩面牆排；回傳 [x, y, 寬, 高, 枕頭在上, 房間] */
function stnBedsAll(L, crewN) {
  const out = [];
  const B = L.boss;
  for (let k = 0; k < 2; k++) out.push([B.x + 5 + k * 15, B.y + 13, 12, Math.min(26, B.h - 30), true, 'boss']);
  const C = L.crew;
  const per = Math.max(2, Math.ceil(crewN / 2)),
    gap = 3,
    bw = Math.max(9, Math.min(14, (C.w - 20) / per - gap)),
    bh = Math.max(16, Math.min(26, (C.h - 24) / 2));
  for (let k = 0; k < crewN; k++) {
    const row = Math.floor(k / per),
      c = k % per;
    if (row > 1) break;
    // 人數夠時最靠窗的一排床是女寢（拉簾隔開）
    const fem = per >= 3 && c === per - 1;
    out.push([C.x + 5 + c * (bw + gap), row ? C.y + C.h - bh - 4 : C.y + 13, bw, bh, !row, 'crew', fem]);
  }
  return out;
}

/** 出勤路線：從座位或床位走到房門、走廊、樓梯，再到著裝區的掛鉤 */
function stnPathFrom(L, src, room, hookX) {
  const d = L.door[room];
  const toGear = [
    [L.stairMid, L.yA + 2],
    [L.stairMid, L.gearY],
    [hookX, L.gearY],
  ];
  if (room === 'desk' || room === 'dine')
    return [
      [src[0], src[1]],
      [d, src[1]],
      [d, L.yA],
      [d, L.gearY],
      [hookX, L.gearY],
    ];
  if (room === 'office' || room === 'bath' || room === 'comp' || room === 'store')
    return [[src[0], src[1]], [d, src[1]], [d, L.yB], [d, L.h1Y], [L.stairMid, L.h1Y], ...toGear];
  if (room === 'gym' || room === 'brief')
    return [[src[0], src[1]], [d, src[1]], [d, L.y3], [d, L.h3Y], [L.stairMid, L.h3Y], ...toGear];
  // 二樓
  return [[src[0], src[1]], [d, src[1]], [d, L.y2], [d, L.h2Y], [L.stairMid, L.h2Y], ...toGear];
}

// ── 各房間家具 ──

/** 值班台＋交誼廳：左邊值班櫃台（螢幕、無線電、電話、派遣單印表機、杯子）與民眾洽公窗口，右邊沙發電視 */
function stnRmDesk(g, R, c) {
  const { t, lead, leadP, lampCol, L: lore, D, C } = c;
  const cw = R.w * 0.44;
  // 洽公區（門與櫃台之間）
  g.fillStyle = 'rgba(250,204,21,.06)';
  g.fillRect(R.x + 2, R.y + 12, cw - 2, 11);
  g.fillStyle = 'rgba(250,204,21,.55)';
  g.font = '600 7px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'top';
  g.fillText('洽公窗口', R.x + 18, R.y + 14);
  // 值班櫃台（橫向），值班的人坐在櫃台後方面向窗口
  stnBox(g, R.x + 3, R.y + 23, cw - 4, 9, '#2a313b', 2);
  for (let k = 0; k < 2; k++) {
    const mx = R.x + 8 + k * 13;
    stnBox(g, mx, R.y + 24, 11, 3.5, '#0d1117', 1);
    g.fillStyle = lead ? lampCol : k ? 'rgba(52,211,153,.7)' : 'rgba(125,179,232,.8)';
    g.fillRect(mx + 1, R.y + 24.7, 9, 2);
  }
  stnBox(g, R.x + 34, R.y + 25, 7, 5, '#111827', 1);
  g.fillStyle = lead && Math.sin(t * 7) > 0 ? '#22c55e' : '#14532d';
  g.fillRect(R.x + 36, R.y + 26.5, 2, 2);
  // 派遣單印表機：出勤時吐出派遣單
  stnBox(g, R.x + cw - 14, R.y + 24, 10, 7, '#cbd5e1', 1.5);
  const paper = lead ? Math.min(1, leadP * 3) : 0;
  if (paper > 0) {
    g.fillStyle = '#f8fafc';
    g.fillRect(R.x + cw - 12, R.y + 31, 6, 1 + paper * 8);
  }
  const cups = lore.cup ? 2 : 1;
  for (let k = 0; k < cups; k++) {
    const cx = R.x + cw - 20 - k * 5;
    g.fillStyle = k === 1 ? '#e9a13b' : '#e2e8f0';
    g.beginPath();
    g.arc(cx, R.y + 27.5, 1.9, 0, Math.PI * 2);
    g.fill();
  }
  // 值班椅與值班的人
  const px = R.x + 20,
    py = R.y + 40;
  g.fillStyle = '#334155';
  g.beginPath();
  g.arc(px, py + 1, 4.5, 0, Math.PI * 2);
  g.fill();
  if (C.deskN) stnPerson(g, px, py, -Math.PI / 2, { i: 0, sit: true, t });
  else {
    g.fillStyle = 'rgba(239,68,68,.85)';
    g.font = '600 7.5px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('無人留守', px + 4, py + 10);
  }
  // 勤務表與證照白板
  stnBox(g, R.x + 4, R.y + R.h - 14, 18, 10, '#e5e7eb', 1);
  g.fillStyle = '#64748b';
  for (let k = 0; k < 3; k++) g.fillRect(R.x + 6, R.y + R.h - 12 + k * 2.8, 14, 0.8);
  if (D.board) {
    stnBox(g, R.x + 25, R.y + R.h - 14, 18, 10, '#f1f5f9', 1);
    g.fillStyle = '#1d4ed8';
    for (let k = 0; k < 3; k++) g.fillRect(R.x + 27, R.y + R.h - 12 + k * 2.8, 11 - k * 3, 1);
    g.fillStyle = '#f59e0b';
    g.font = '7px ' + FONT;
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    g.fillText('★', R.x + 42, R.y + R.h - 9);
  }
  // 交誼廳：隔間矮櫃、電視、沙發、茶几、單人椅
  const lx = R.x + R.w * 0.48;
  g.fillStyle = 'rgba(203,213,225,.18)';
  g.fillRect(lx - 4, R.y + 30, 2, R.h - 34);
  stnBox(g, lx + 4, R.y + 13, 30, 3.2, '#0b0f14', 1);
  g.fillStyle = lead ? 'rgba(239,68,68,.3)' : 'rgba(96,165,250,' + (0.35 + 0.15 * Math.sin(t * 3)).toFixed(2) + ')';
  g.fillRect(lx + 5, R.y + 13.6, 28, 2);
  stnBox(g, lx + 4, R.y + R.h - 21, 34, 12, '#475569', 3);
  stnBox(g, lx + 4, R.y + R.h - 13, 34, 4, '#334155', 2);
  stnBox(g, lx + 10, R.y + R.h - 36, 20, 8, '#6b4f36', 1.5);
  g.fillStyle = '#111';
  g.fillRect(lx + 13, R.y + R.h - 33.5, 5, 1.4);
  stnBox(g, R.x + R.w - 16, R.y + 28, 11, 12, '#475569', 3);
  if (D.poster) {
    const ppx = lx + 38,
      ppy = R.y + 11;
    if (ppx + 13 < R.x + R.w - 12) {
      stnBox(g, ppx, ppy, 13, 8, '#fef3c7', 0.5);
      g.fillStyle = '#dc2626';
      g.fillRect(ppx + 2, ppy + 2.5, 8, 3);
    }
    stnPlant(g, R.x + R.w - 8, R.y + R.h - 8);
  } else if (D.mess) {
    stnBox(g, R.x + R.w - 18, R.y + R.h - 14, 10, 8, '#8b6b3d', 1);
    stnBox(g, R.x + R.w - 15, R.y + R.h - 20, 8, 6, '#a07c48', 1);
    stnBox(g, lx + 22, R.y + R.h - 33, 5, 3.5, '#d6d3d1', 1);
  }
}

/** 餐廳與廚房：右側流理台（瓦斯爐、水槽、電鍋）、冰箱，左側餐桌 */
function stnRmDine(g, R, c) {
  const { t, D } = c;
  const kx = R.x + R.w - 12;
  stnBox(g, kx, R.y + 12, 9, R.h - 30, '#3f4651', 1.5);
  // 瓦斯爐兩口（有人煮飯時有火）
  for (let k = 0; k < 2; k++) {
    g.strokeStyle = '#111';
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(kx + 4.5, R.y + 18 + k * 9, 2.8, 0, Math.PI * 2);
    g.stroke();
    if (c.cooking) {
      g.fillStyle = 'rgba(59,130,246,' + (0.5 + 0.3 * Math.sin(t * 12 + k)).toFixed(2) + ')';
      g.beginPath();
      g.arc(kx + 4.5, R.y + 18 + k * 9, 1.8, 0, Math.PI * 2);
      g.fill();
    }
  }
  stnBox(g, kx + 1, R.y + 38, 7, 8, '#94a3b8', 1.5); // 水槽
  g.fillStyle = '#e2e8f0';
  g.beginPath();
  g.arc(kx + 4.5, R.y + 52, 2.5, 0, Math.PI * 2); // 電鍋
  g.fill();
  stnBox(g, kx - 1, R.y + R.h - 16, 11, 13, '#cbd5e1', 1.5); // 冰箱
  g.fillStyle = '#94a3b8';
  g.fillRect(kx, R.y + R.h - 10, 9, 0.8);
  // 餐桌與椅子、桌上的菜
  const tx = R.x + 8,
    tw = R.w * 0.5;
  stnBox(g, tx, R.y + 44, tw, 14, '#7c5a3c', 2);
  for (let k = 0; k < 3; k++) {
    for (const yy of [R.y + 36, R.y + 64]) stnBox(g, tx + 2.5 + k * (tw / 3), yy - 3, 7, 6, '#4b3a2a', 1.5);
    g.fillStyle = D.mess ? '#d6d3d1' : '#f1f5f9';
    g.beginPath();
    g.arc(tx + 6 + k * (tw / 3), R.y + 51, 2.6, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#ef4444';
  g.beginPath();
  g.arc(tx + tw / 2, R.y + 51, 1.6, 0, Math.PI * 2);
  g.fill();
  // 局長發了加菜金：桌上多了大盤菜（整隻雞、一鍋湯）和飲料
  if (c.feast) {
    g.fillStyle = '#f8fafc';
    g.beginPath();
    g.ellipse(tx + tw * 0.33, R.y + 49, 4.5, 2.8, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#c2410c';
    g.beginPath();
    g.ellipse(tx + tw * 0.33, R.y + 49, 3, 1.8, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#94a3b8';
    g.beginPath();
    g.arc(tx + tw * 0.68, R.y + 49.5, 3.6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fde68a';
    g.beginPath();
    g.arc(tx + tw * 0.68, R.y + 49.5, 2.6, 0, Math.PI * 2);
    g.fill();
    for (let k = 0; k < 4; k++) {
      g.fillStyle = k % 2 ? '#a16207' : '#16a34a';
      g.fillRect(tx + 4 + k * (tw / 4), R.y + 55, 1.6, 2.2);
    }
    g.fillStyle = 'rgba(250,204,21,.9)';
    g.font = '600 6.5px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText('加菜', tx + tw + 3, R.y + 47);
  }
}

/** 辦公室（常常更像電腦室）：靠牆電腦桌、檔案櫃、印表機；有人打遊戲時螢幕特別花 */
function stnRmOffice(g, R, c) {
  const { t, D } = c;
  for (let k = 0; k < 3; k++) {
    const dx = R.x + 4 + k * 20;
    if (dx + 16 > R.x + R.w - 12) break;
    stnBox(g, dx, R.y + 11, 17, 7, '#3f4651', 1.5);
    stnBox(g, dx + 4, R.y + 11.5, 9, 3, '#0d1117', 0.8);
    const game = (k === 1 && c.gaming) || (c.life && c.life.gameNight);
    g.fillStyle = game
      ? 'hsl(' + Math.round((t * 120) % 360) + ',80%,60%)'
      : D.fresh
        ? 'rgba(125,211,252,.85)'
        : 'rgba(125,179,232,.55)';
    g.fillRect(dx + 4.6, R.y + 12, 7.8, 2);
    g.fillStyle = '#1f2937';
    g.fillRect(dx + 3, R.y + 15.5, 11, 2);
  }
  stnBox(g, R.x + R.w - 10, R.y + 11, 7, 18, '#525b68', 1); // 檔案櫃
  g.fillStyle = '#94a3b8';
  for (let k = 0; k < 3; k++) g.fillRect(R.x + R.w - 8, R.y + 14 + k * 5.5, 3, 0.8);
  stnBox(g, R.x + R.w - 11, R.y + R.h - 12, 9, 7, '#cbd5e1', 1.5); // 印表機
}

/** 廁所與澡堂：隔間馬桶、洗手台與鏡子、淋浴間（有人洗澡時冒蒸氣） */
function stnRmBath(g, R, c) {
  const { t } = c;
  const stalls = Math.max(2, Math.min(4, Math.floor((R.w - 10) / 12)));
  for (let k = 0; k < stalls; k++) {
    const sx = R.x + 3 + k * 12;
    g.strokeStyle = 'rgba(203,213,225,.25)';
    g.lineWidth = 0.8;
    g.strokeRect(sx + 0.5, R.y + 10.5, 11, 13);
    g.fillStyle = '#e2e8f0';
    g.beginPath();
    g.ellipse(sx + 6, R.y + 15, 2.6, 3.4, 0, 0, Math.PI * 2);
    g.fill();
  }
  // 洗手台
  stnBox(g, R.x + 3, R.y + R.h - 9, 18, 5, '#cbd5e1', 1.5);
  g.fillStyle = 'rgba(125,211,252,.4)';
  g.fillRect(R.x + 3, R.y + R.h - 4, 18, 1);
  // 淋浴間（磁磚格）
  const shx = R.x + R.w - 22,
    shy = R.y + R.h - 22;
  g.fillStyle = 'rgba(148,197,255,.12)';
  g.fillRect(shx, shy, 20, 20);
  g.strokeStyle = 'rgba(148,197,255,.18)';
  g.lineWidth = 0.5;
  for (let k = 1; k < 4; k++) {
    g.beginPath();
    g.moveTo(shx + k * 5, shy);
    g.lineTo(shx + k * 5, shy + 20);
    g.moveTo(shx, shy + k * 5);
    g.lineTo(shx + 20, shy + k * 5);
    g.stroke();
  }
  if (c.shower) {
    for (let k = 0; k < 3; k++) {
      g.fillStyle = 'rgba(241,245,249,' + (0.1 + 0.06 * Math.sin(t * 2 + k)).toFixed(2) + ')';
      g.beginPath();
      g.arc(shx + 6 + k * 5, shy + 6 + Math.sin(t + k) * 2, 5, 0, Math.PI * 2);
      g.fill();
    }
  }
}

/** 空壓機室：落地式空壓機（運轉時風扇轉動）、儲氣鋼瓶組、灌氣防護籠 */
function stnRmComp(g, R, c) {
  const { t } = c;
  const bx = R.x + 4,
    by = R.y + 12;
  stnBox(g, bx, by, 18, 14, '#475569', 2);
  g.strokeStyle = '#1f2937';
  g.lineWidth = 1;
  g.beginPath();
  g.arc(bx + 9, by + 7, 5, 0, Math.PI * 2);
  g.stroke();
  const a = c.compOn ? t * 14 : 0.3;
  g.beginPath();
  for (let k = 0; k < 3; k++) {
    g.moveTo(bx + 9, by + 7);
    g.lineTo(bx + 9 + Math.cos(a + (k * Math.PI * 2) / 3) * 4.5, by + 7 + Math.sin(a + (k * Math.PI * 2) / 3) * 4.5);
  }
  g.stroke();
  g.fillStyle = c.compOn ? '#22c55e' : '#64748b';
  g.fillRect(bx + 15, by + 2, 2, 2);
  // 儲氣鋼瓶組
  for (let k = 0; k < 4; k++) {
    const cx = R.x + R.w - 6 - (k % 2) * 6,
      cy = R.y + 14 + Math.floor(k / 2) * 6;
    if (cx < bx + 24) continue;
    g.fillStyle = '#9ca3af';
    g.beginPath();
    g.arc(cx, cy, 2.6, 0, Math.PI * 2);
    g.fill();
  }
  // 灌氣防護籠
  g.strokeStyle = 'rgba(250,204,21,.55)';
  g.lineWidth = 0.8;
  g.strokeRect(bx + 0.5, R.y + R.h - 12.5, 14, 9);
  g.fillStyle = '#d4a017';
  for (let k = 0; k < 2; k++) {
    g.beginPath();
    g.arc(bx + 4 + k * 6, R.y + R.h - 8, 2.2, 0, Math.PI * 2);
    g.fill();
  }
}

/** 幹部寢室：兩張單人床、書桌與檯燈 */
function stnRmBoss(g, R, c) {
  stnBox(g, R.x + 4, R.y + R.h - 12, R.w - 8, 8, '#5b4630', 1.5);
  g.fillStyle = c.night ? 'rgba(253,224,71,.7)' : 'rgba(253,224,71,.25)';
  g.beginPath();
  g.arc(R.x + R.w - 9, R.y + R.h - 8, 2, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#e2e8f0';
  g.fillRect(R.x + 8, R.y + R.h - 10, 6, 4);
}

/** 洗衣間：家用洗衣機、防火衣專用洗衣機（巡視核撥後才有）、晾衣架上的防火衣 */
function stnRmWash(g, R, c) {
  const { t } = c;
  const n = c.extractor ? 1 : 2;
  for (let k = 0; k < n; k++) {
    const wx = R.x + 4 + k * 13,
      wy = R.y + 12;
    stnBox(g, wx, wy, 11, 11, '#e5e7eb', 1.5);
    g.fillStyle = '#334155';
    g.beginPath();
    g.arc(wx + 5.5, wy + 5.5, 3.4, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(148,197,255,.8)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.arc(wx + 5.5, wy + 5.5, 2.2, t * 6 + k, t * 6 + k + 2);
    g.stroke();
  }
  if (c.extractor) {
    const wx = R.x + 17,
      wy = R.y + 11;
    stnBox(g, wx, wy, 14, 14, '#9ca3af', 2);
    g.fillStyle = '#1f2937';
    g.beginPath();
    g.arc(wx + 7, wy + 7, 4.6, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#f59e0b';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(wx + 7, wy + 7, 3, t * 9, t * 9 + 2.4);
    g.stroke();
  }
  if (c.life && c.life.afterFire) {
    g.fillStyle = 'rgba(251,191,36,.9)';
    g.font = '600 6px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText('火場衣物清洗中', R.x + 4, R.y + 27);
  }
  // 晾衣架與防火衣
  g.strokeStyle = 'rgba(203,213,225,.4)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(R.x + 4, R.y + R.h - 14);
  g.lineTo(R.x + R.w - 4, R.y + R.h - 14);
  g.stroke();
  for (let k = 0; k < Math.floor((R.w - 8) / 9); k++) {
    g.fillStyle = k % 3 === 2 ? '#2b4a7a' : stnKitLook(k % 3 === 1 ? 'resc' : 'fire').coat;
    g.beginPath();
    g.moveTo(R.x + 6 + k * 9, R.y + R.h - 14);
    g.lineTo(R.x + 12 + k * 9, R.y + R.h - 14);
    g.lineTo(R.x + 11 + k * 9, R.y + R.h - 7);
    g.lineTo(R.x + 7 + k * 9, R.y + R.h - 7);
    g.fill();
  }
}

/** 樓梯間：踏階、樓層標示 */
function stnRmStair(g, R, L) {
  // 樓梯旁一排救護背心櫃與救護頭盔（跟著救護裝備線升級變化）
  const K = stnKitLook('ems');
  const vy0 = R.y + 14,
    vy1 = L.h1Y - 8;
  for (let vy = vy0; vy + 9 <= vy1; vy += 10) {
    stnBox(g, R.x + 2, vy, 10, 9, '#2a313b', 1);
    g.fillStyle = K.coat;
    g.fillRect(R.x + 3.5, vy + 1.5, 4.5, 6);
    g.fillStyle = K.trim;
    g.fillRect(R.x + 3.5, vy + 4, 4.5, 0.8);
    g.fillStyle = K.helmet;
    g.beginPath();
    g.arc(R.x + 9.8, vy + 4.5, 1.7, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = 'rgba(203,213,225,.22)';
  g.lineWidth = 1;
  for (let yy = R.y + 14; yy < R.y + R.h - 6; yy += 6) {
    if (Math.abs(yy - L.h1Y) < 6 || Math.abs(yy - L.h2Y) < 6 || Math.abs(yy - L.h3Y) < 6) continue; // 樓層平台
    g.beginPath();
    g.moveTo(R.x + (yy < L.h1Y ? 15 : 6), yy);
    g.lineTo(R.x + R.w - 6, yy);
    g.stroke();
  }
  g.fillStyle = 'rgba(203,213,225,.5)';
  g.font = '7.5px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('1F', R.x + R.w / 2, L.h1Y);
  g.fillText('2F', R.x + R.w / 2, L.h2Y);
  g.fillText('3F', R.x + R.w / 2, L.h3Y);
}

/** 盆栽 */
function stnPlant(g, x, y) {
  g.fillStyle = '#16a34a';
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.3;
    g.beginPath();
    g.ellipse(x + Math.cos(a) * 2.5, y + Math.sin(a) * 2.5, 2.4, 1.3, a, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#92400e';
  g.beginPath();
  g.arc(x, y, 1.6, 0, Math.PI * 2);
  g.fill();
}
