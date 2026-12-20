// 分隊平面圖：一樓裝備庫房、三樓健身房與勤教室（stn-rooms.js 的接續檔）
// 座位（健身、勤教、打掃）在 stn-life.js 依時段與全局狀態決定，這裡只畫房間與器材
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
  } else if (life.mode === 'brief') {
    g.fillStyle = '#1d4ed8';
    for (let k = 0; k < 3; k++) g.fillRect(wx + 3, R.y + 12.5 + k * 1.8, ww * (0.7 - k * 0.15), 0.8);
  }
  // 椅子兩排
  const n = Math.max(3, Math.min(5, Math.floor((R.w - 16) / 12)));
  for (let r = 0; r < 2; r++)
    for (let k = 0; k < n; k++) stnBox(g, R.x + 10 + k * 12, R.y + 30 + r * 15, 7, 6, '#3f4651', 1.5);
  if (life.mode === 'brief' || life.mode === 'aar') {
    g.fillStyle = life.mode === 'aar' ? 'rgba(248,113,113,.9)' : 'rgba(147,197,253,.9)';
    g.font = '600 6.5px ' + FONT;
    g.textAlign = 'right';
    g.textBaseline = 'top';
    g.fillText(life.mode === 'aar' ? 'AAR 檢討' : '勤前教育', R.x + R.w - 4, R.y + 2);
  }
}

/** 勤教室座位（兩排，面向白板），第一個是站在白板前帶的人 */
function stnBriefSeats(L) {
  const R = L.brief;
  const s = [[R.x + R.w * 0.3 - 6, R.y + 22, Math.PI / 2, 'stand', 'brief']];
  const n = Math.max(3, Math.min(5, Math.floor((R.w - 16) / 12)));
  for (let r = 0; r < 2; r++)
    for (let k = 0; k < n; k++) s.push([R.x + 13.5 + k * 12, R.y + 31 + r * 15, -Math.PI / 2, 'sit', 'brief']);
  return s;
}

/** 健身房位置：跑步機兩台、臥推、地墊兩個 */
function stnGymSeats(L) {
  const R = L.gym;
  return [
    [R.x + 10, R.y + 30, -Math.PI / 2, 'run', 'gym'],
    [R.x + 39.5, R.y + 30, -Math.PI / 2, 'lift', 'gym'],
    [R.x + 23, R.y + 30, -Math.PI / 2, 'run', 'gym'],
    [R.x + 60, R.y + R.h - 10, -Math.PI / 2, 'stretch', 'gym'],
    [R.x + 72, R.y + R.h - 10, -Math.PI / 2, 'stretch', 'gym'],
  ];
}
