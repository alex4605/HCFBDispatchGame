// 分隊平面圖：一樓裝備庫房、二樓寢室與洗衣間、三樓健身房與勤教室、樓梯間（stn-rooms.js 的接續檔）
// 座位（健身、勤教、打掃）在 stn-life.js 依時段與全局狀態決定；不會動的傢俱與床在 stn-fit.js、stn-fit-upper.js，這裡只畫會變的部分
'use strict';

/** 裝備庫房：火場回來的水帶攤開晾乾 */
function stnRmStore(g, R, c) {
  if (!c.life || !c.life.afterFire) return;
  for (let k = 0; k < 3; k++) {
    const y = R.y + R.h - 17 + k * 3.4;
    g.strokeStyle = k === 1 ? '#b3473a' : '#e6e1d2';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(R.x + 15, y);
    g.lineTo(R.x + R.w - 4, y);
    g.stroke();
  }
}

/** 健身房：有人跑步時跑帶流動、儀表亮燈 */
function stnRmGym(g, R, c) {
  for (let k = 0; k < 2; k++) {
    const x = R.x + 5 + k * 13,
      y = R.y + 16,
      run = c.life && c.life.run > k;
    g.fillStyle = 'rgba(170,185,195,.5)';
    for (let j = 0; j < 4; j++) g.fillRect(x + 2, y + 6 + ((j * 4 + (run ? (c.t * 18) % 4 : 0)) % 15), 6.6, 0.6);
    g.fillStyle = run ? '#22c55e' : '#5b6b76';
    g.fillRect(x + 3, y + 2, 4, 1.4);
  }
}

/** 勤教室：白板上的內容（勤前教育寫重點；AAR 畫火場平面與進攻路線） */
function stnRmBrief(g, R, c) {
  const life = c.life || {};
  const wx = R.x + R.w * 0.3,
    ww = R.w * 0.55;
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
  const caseRv = life.mode === 'drill' && life.drill === 'case';
  if (life.mode === 'brief' || life.mode === 'aar' || caseRv) {
    g.fillStyle =
      life.mode === 'aar' ? 'rgba(248,113,113,.9)' : caseRv ? 'rgba(52,211,153,.9)' : 'rgba(147,197,253,.9)';
    g.font = '600 6.5px ' + FONT;
    g.textAlign = 'right';
    g.textBaseline = 'top';
    stnTxt(g, life.mode === 'aar' ? 'AAR 檢討' : caseRv ? '案例回顧' : '勤前教育', R.x + R.w - 4, R.y + 2);
  }
}

/** 幹部寢室：書桌的檯燈 */
function stnRmBoss(g, R, c) {
  const x = R.x + R.w - 10,
    y = R.y + R.h - 8.5;
  if (c.night) {
    const gr = g.createRadialGradient(x, y, 1, x, y, 20);
    gr.addColorStop(0, 'rgba(253,224,120,.42)');
    gr.addColorStop(1, 'rgba(253,224,120,0)');
    g.fillStyle = gr;
    g.fillRect(R.x + 2, R.y + R.h - 30, R.w - 4, 28);
  }
  g.fillStyle = c.night ? '#fff3c4' : '#d9c48a';
  g.beginPath();
  g.arc(x, y, 1.5, 0, Math.PI * 2);
  g.fill();
}

/** 洗衣間：滾筒轉動、晾衣架上的防火衣（跟著裝備線升級變色） */
function stnRmWash(g, R, c) {
  const { t } = c,
    n = c.extractor ? 1 : 2;
  const spin = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r, /** @type {string} */ col, /** @type {number} */ a, /** @type {number} */ len) => { g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); g.arc(x, y, r, a, a + len); g.stroke(); }; // prettier-ignore
  for (let k = 0; k < n; k++) spin(R.x + 9.5 + k * 13, R.y + 18, 2.2, 'rgba(160,205,255,.9)', t * 6 + k, 2);
  if (c.extractor) spin(R.x + 24, R.y + 18.6, 3, '#f59e0b', t * 9, 2.4);
  const y = R.y + R.h - 14;
  for (let k = 0; k < Math.floor((R.w - 8) / 9); k++) {
    const x = R.x + 5.5 + k * 9,
      K = stnKitLook(k % 3 === 1 ? 'resc' : 'fire');
    g.fillStyle = k % 3 === 2 ? '#2b4a7a' : K.coat;
    g.beginPath();
    g.moveTo(x + 2, y);
    g.lineTo(x + 5, y);
    g.lineTo(x + 7.6, y + 2.4);
    g.lineTo(x + 6.4, y + 4);
    g.lineTo(x + 5.8, y + 9);
    g.lineTo(x + 1.2, y + 9);
    g.lineTo(x + 0.6, y + 4);
    g.lineTo(x - 0.6, y + 2.4);
    g.fill();
    if (k % 3 === 2) continue;
    g.fillStyle = K.trim;
    g.fillRect(x + 1.2, y + 6.2, 4.6, 0.9);
  }
  if (c.life && c.life.afterFire) {
    g.fillStyle = '#fbbf24';
    g.font = '600 6px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    stnTxt(g, '火場衣物清洗中', R.x + 4, R.y + 26);
  }
}

/** 樓梯間的樓層牌與標題（踏階、救護背心櫃在 stn-shell.js） */
function stnRmStair(g, L) {
  const x = L.stairMid;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '700 8px ' + FONT;
  for (const f of stnFloors(L)) {
    stnBox(g, x - 8, f.hy - 5, 16, 10, '#1f6b46', 1.6);
    g.fillStyle = '#f1f5f9';
    g.fillText(f.n, x, f.hy + 0.4);
  }
  g.font = '600 8px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'top';
  stnTxt(g, '樓梯', L.stair.x + 4, L.stair.y + 3);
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

/** 二樓寢室的床（畫法在 stn-fit-upper.js 的 stnPaintDorm），人員變動時才重畫 */
function stnDrawDorm(g, L, P, si) {
  const { beds, isVac, sleepIdx } = P;
  const vac = beds.map((b, k) => (isVac(k) ? 1 : 0)).join('');
  const key = 'dorm|' + si + '|' + beds.length + '|' + vac + '|' + sleepIdx.join(',');
  stnBlit(g, key, 0, L.y2, L.W, L.hF, (gg) => stnPaintDorm(gg, L, beds, isVac, sleepIdx, si));
}
