// 分隊平面圖：一樓裝備庫房、二樓寢室與洗衣間、三樓健身房與勤教室、樓梯間（stn-rooms.js 的接續檔）
// 座位（健身、勤教、打掃）在 stn-life.js 依時段與全局狀態決定，這裡只畫房間、器材與床
'use strict';

/** 裝備庫房：水帶架（一捲捲水帶）、備用空氣瓶架、破壞器材與油壓剪、三角錐；義消戰力夠時多一排義消裝備箱 */
function stnRmStore(g, R, c) {
  const { D } = c;
  // 水帶架（左牆）
  const hx = R.x + 3,
    hy = R.y + 12;
  stnBox(g, hx, hy, 9, R.h - 16, '#2a313b', 1);
  for (let k = 0; k < Math.floor((R.h - 18) / 5.5); k++) {
    g.fillStyle = k % 3 === 2 ? '#e5e7eb' : '#cbd5e1';
    g.beginPath();
    g.arc(hx + 4.5, hy + 3.5 + k * 5.5, 2.3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#64748b';
    g.beginPath();
    g.arc(hx + 4.5, hy + 3.5 + k * 5.5, 0.8, 0, Math.PI * 2);
    g.fill();
  }
  // 備用空氣瓶（黃色）
  const bx = hx + 12;
  for (let k = 0; k < 4; k++) {
    if (bx + 3 + k * 4.5 > R.x + R.w - 4) break;
    g.fillStyle = '#eab308';
    g.beginPath();
    g.ellipse(bx + 2 + k * 4.5, R.y + 17, 1.8, 4, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#111';
    g.fillRect(bx + 1.4 + k * 4.5, R.y + 12.4, 1.2, 1.2);
  }
  // 破壞器材（油壓剪橘、斧頭、鐵撬）
  const tx = hx + 13,
    ty = R.y + 26;
  if (tx + 14 < R.x + R.w) {
    stnBox(g, tx, ty, 13, 6, '#ea580c', 1.2);
    g.fillStyle = '#111';
    g.fillRect(tx + 13, ty + 1.5, 3, 1);
    g.fillRect(tx + 13, ty + 3.5, 3, 1);
    g.fillStyle = '#a16207';
    g.fillRect(tx, ty + 9, 12, 1.2);
    g.fillStyle = '#9ca3af';
    g.fillRect(tx + 10, ty + 8, 2.5, 3);
  }
  // 三角錐
  for (let k = 0; k < 2; k++) {
    const cx = R.x + R.w - 6 - k * 6,
      cy = R.y + R.h - 6;
    g.fillStyle = '#f97316';
    g.beginPath();
    g.moveTo(cx, cy - 3);
    g.lineTo(cx + 2.6, cy + 2);
    g.lineTo(cx - 2.6, cy + 2);
    g.closePath();
    g.fill();
  }
  // 火場回來的水帶攤開晾乾
  if (c.life && c.life.afterFire) {
    g.strokeStyle = 'rgba(241,245,249,.75)';
    g.lineWidth = 1.6;
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      g.moveTo(hx + 12, R.y + R.h - 14 + k * 3.5);
      g.lineTo(R.x + R.w - 4, R.y + R.h - 14 + k * 3.5);
      g.stroke();
    }
  }
  // 義消裝備箱
  if (D.vol) {
    g.fillStyle = 'rgba(249,115,22,.75)';
    g.fillRect(tx, R.y + R.h - 9, Math.min(12, R.w - 30), 5);
  }
}

/** 健身房：跑步機、臥推架、啞鈴架、拉單槓、鏡牆、運動地墊 */
function stnRmGym(g, R, c) {
  const { t } = c;
  g.fillStyle = 'rgba(15,23,42,.6)';
  g.fillRect(R.x + 2, R.y + 11, R.w - 4, R.h - 13);
  // 鏡牆（上牆）
  g.fillStyle = 'rgba(186,230,253,.22)';
  g.fillRect(R.x + 34, R.y + 11, R.w - 40, 2);
  // 跑步機兩台（靠左）
  for (let k = 0; k < 2; k++) {
    const x = R.x + 5 + k * 13,
      y = R.y + 16;
    stnBox(g, x, y, 10, 22, '#1f2937', 1.5);
    g.fillStyle = '#374151';
    g.fillRect(x + 2, y + 6, 6, 15);
    // 跑帶紋路（有人跑時流動）
    const run = c.life && c.life.run > k;
    g.fillStyle = 'rgba(148,163,184,.4)';
    for (let j = 0; j < 4; j++) {
      const yy = y + 6 + ((j * 4 + (run ? (t * 18) % 4 : 0)) % 15);
      g.fillRect(x + 2, yy, 6, 0.6);
    }
    stnBox(g, x + 1, y + 1, 8, 4, '#0f172a', 1);
    g.fillStyle = run ? '#22c55e' : '#334155';
    g.fillRect(x + 3, y + 2.2, 4, 1.4);
  }
  // 臥推架與槓鈴
  const bx = R.x + 36,
    by = R.y + 20;
  stnBox(g, bx, by, 7, 18, '#4b5563', 1.5);
  g.fillStyle = '#9ca3af';
  g.fillRect(bx - 8, by + 2, 23, 1.4);
  g.fillStyle = '#111827';
  g.fillRect(bx - 9, by - 0.5, 3, 6.5);
  g.fillRect(bx + 13, by - 0.5, 3, 6.5);
  // 啞鈴架
  const rx = R.x + R.w - 14,
    ry = R.y + 15;
  stnBox(g, rx, ry, 10, R.h - 22, '#2a313b', 1);
  for (let k = 0; k < Math.floor((R.h - 26) / 6); k++) {
    g.fillStyle = '#111827';
    g.fillRect(rx + 1.5, ry + 3 + k * 6, 2, 3);
    g.fillRect(rx + 6.5, ry + 3 + k * 6, 2, 3);
    g.fillStyle = '#6b7280';
    g.fillRect(rx + 3.5, ry + 4 + k * 6, 3, 1);
  }
  // 地墊與拉單槓
  const mx = R.x + 54;
  if (mx + 26 < rx - 2) {
    stnBox(g, mx, R.y + R.h - 16, 26, 11, 'rgba(34,197,94,.22)', 1.5);
    g.strokeStyle = '#9ca3af';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(mx + 2, R.y + 16);
    g.lineTo(mx + 24, R.y + 16);
    g.stroke();
  }
}

/** 勤教室：白板（勤前教育寫重點；AAR 畫火場平面與進攻路線）、投影幕、兩排椅子 */
function stnRmBrief(g, R, c) {
  const life = c.life || {};
  const wx = R.x + R.w * 0.3,
    ww = R.w * 0.55;
  stnBox(g, wx, R.y + 11, ww, 7, '#f1f5f9', 1);
  if (life.mode === 'aar') {
    // 火場平面：房子、進攻箭頭、水線
    g.strokeStyle = '#1e293b';
    g.lineWidth = 0.7;
    g.strokeRect(wx + ww * 0.35, R.y + 12.2, ww * 0.25, 4.6);
    g.strokeStyle = '#dc2626';
    g.beginPath();
    g.moveTo(wx + 3, R.y + 16);
    g.lineTo(wx + ww * 0.35, R.y + 14.5);
    g.stroke();
    g.strokeStyle = '#2563eb';
    g.beginPath();
    g.moveTo(wx + ww - 3, R.y + 16);
    g.lineTo(wx + ww * 0.6, R.y + 14.5);
    g.stroke();
  } else if (life.mode === 'drill' && life.drill === 'case') {
    // 案例回顧：白板上貼心電圖與時間軸
    g.strokeStyle = '#dc2626';
    g.lineWidth = 0.6;
    g.beginPath();
    for (let k = 0; k <= 20; k++) {
      const px = wx + 3 + (k * (ww * 0.6)) / 20;
      const py = R.y + 14.5 - (k % 5 === 2 ? 2.2 : k % 5 === 3 ? -1 : 0);
      if (k) g.lineTo(px, py);
      else g.moveTo(px, py);
    }
    g.stroke();
    g.fillStyle = '#1d4ed8';
    g.fillRect(wx + ww * 0.7, R.y + 13, ww * 0.25, 0.8);
    g.fillRect(wx + ww * 0.7, R.y + 15, ww * 0.18, 0.8);
  } else if (life.mode === 'brief') {
    g.fillStyle = '#1d4ed8';
    for (let k = 0; k < 3; k++) g.fillRect(wx + 3, R.y + 12.5 + k * 1.8, ww * (0.7 - k * 0.15), 0.8);
  }
  // 椅子兩排
  const n = Math.max(3, Math.min(5, Math.floor((R.w - 16) / 12)));
  for (let r = 0; r < 2; r++)
    for (let k = 0; k < n; k++) stnBox(g, R.x + 10 + k * 12, R.y + 30 + r * 15, 7, 6, '#3f4651', 1.5);
  const caseRv = life.mode === 'drill' && life.drill === 'case';
  if (life.mode === 'brief' || life.mode === 'aar' || caseRv) {
    g.fillStyle =
      life.mode === 'aar' ? 'rgba(248,113,113,.9)' : caseRv ? 'rgba(52,211,153,.9)' : 'rgba(147,197,253,.9)';
    g.font = '600 6.5px ' + FONT;
    g.textAlign = 'right';
    g.textBaseline = 'top';
    g.fillText(life.mode === 'aar' ? 'AAR 檢討' : caseRv ? '案例回顧' : '勤前教育', R.x + R.w - 4, R.y + 2);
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
    if (
      Math.abs(yy - L.h1Y) < 6 ||
      Math.abs(yy - L.h2Y) < 6 ||
      Math.abs(yy - L.h3Y) < 6 ||
      (L.top && Math.abs(yy - L.h4Y) < 6)
    )
      continue; // 樓層平台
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
  if (L.top) g.fillText('4F', R.x + R.w / 2, L.h4Y);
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

/** 二樓寢室的床：出缺床位捲起床墊、睡覺的人蓋棉被；女寢拉簾；隊員寢室置物櫃 */
function stnDrawDorm(g, L, P) {
  const { beds, isVac, sleepIdx } = P;
  const vac = beds.map((b, k) => (isVac(k) ? 1 : 0)).join('');
  const key = 'dorm|' + beds.length + '|' + vac + '|' + sleepIdx.join(',');
  stnBlit(g, key, 0, L.y2, L.W, L.hF, (gg) => stnPaintDorm(gg, L, beds, isVac, sleepIdx));
}

function stnPaintDorm(g, L, beds, isVac, sleepIdx) {
  beds.forEach((bd, k) => {
    const [bx, by, bW, bH, top, rm, fem] = bd;
    const vac = isVac(k);
    stnBox(g, bx, by, bW, bH, vac ? '#2a1d1d' : rm === 'boss' ? '#26303d' : '#1e2530', 2);
    g.fillStyle = '#4b5563';
    if (rm === 'crew')
      for (const [ox, oy] of [
        [0, 0],
        [bW - 2, 0],
        [0, bH - 2],
        [bW - 2, bH - 2],
      ])
        g.fillRect(bx + ox, by + oy, 2, 2);
    if (vac) {
      stnBox(g, bx + 1.5, top ? by + 1.5 : by + bH - 6.5, bW - 3, 5, '#5b4a3a', 2.5);
      g.fillStyle = '#f59e0b';
      g.font = '700 6.5px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('缺', bx + bW / 2, by + bH / 2);
      return;
    }
    stnBox(g, bx + 2, top ? by + 1.5 : by + bH - 5, bW - 4, 3.5, '#cbd5e1', 1.5);
    if (sleepIdx.includes(k)) stnSleeper(g, bx, by, bW, bH, top, k + 20, fem);
    else stnBox(g, bx + 2, top ? by + bH - 7 : by + 2, bW - 4, 5, 'rgba(125,160,205,.45)', 1.5);
  });
  // 女寢拉簾
  const fb = beds.find((b) => b[6]);
  if (fb) {
    const cx = fb[0] - 1.5;
    g.strokeStyle = 'rgba(244,114,182,.55)';
    g.lineWidth = 1;
    g.setLineDash([2, 1.5]);
    g.beginPath();
    g.moveTo(cx, L.crew.y + 11);
    g.lineTo(cx, L.crew.y + L.crew.h - 3);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = 'rgba(244,114,182,.8)';
    g.font = '600 6px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('女寢', fb[0] + fb[2] / 2, L.crew.y + L.crew.h / 2);
  }
  // 隊員寢室置物櫃
  const C2 = L.crew,
    lockN = Math.max(2, Math.floor((C2.h - 26) / 8));
  for (let k = 0; k < lockN; k++) stnBox(g, C2.x + C2.w - 10, C2.y + 15 + k * 8, 6, 6.5, '#3b4452', 1);
}
