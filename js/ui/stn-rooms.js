// 分隊平面圖：一樓房間裡會動、會隨時間改變的東西（版面與座位在 stn-layout.js，不會動的傢俱在 stn-fit.js，二、三樓與裝備庫房在 stn-rooms-upper.js）
// 值班台＋交誼廳（含民眾洽公窗口）、餐廳與廚房、辦公室（電腦室）、廁所與澡堂、空壓機室
'use strict';

/** 值班台＋交誼廳：左邊值班櫃台（螢幕、無線電、電話、派遣單印表機、杯子）與民眾洽公窗口，右邊沙發電視 */
function stnRmDesk(g, R, c) {
  const { t, lead, leadP, lampCol, L: lore, C } = c;
  const cw = R.w * 0.44;
  g.fillStyle = '#fde68a';
  g.font = '600 7px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'top';
  stnTxt(g, '洽公窗口', R.x + 18, R.y + 13);
  // 值班櫃台（橫向），值班的人坐在櫃台後方面向窗口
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
  else if (C.subIn) {
    // 隊員全出：役男顧值班台
    stnPerson(g, px, py, -Math.PI / 2, { i: 3, sit: true, t, cloth: 'sub' });
    g.fillStyle = 'rgba(148,163,184,.9)';
    g.font = '600 6.5px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    stnTxt(g, '役男留守', px + 4, py + 10);
  } else {
    g.fillStyle = 'rgba(239,68,68,.85)';
    g.font = '600 7.5px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    stnTxt(g, '無人留守', px + 4, py + 10);
  }
  // 其他在隊的役男：白天站在櫃台旁幫忙（接電話、帶洽公民眾），夜裡去睡了
  const night = !!c.night;
  const extra = night ? 0 : Math.max(0, (C.subIn || 0) - (C.deskN ? 0 : 1));
  for (let k = 0; k < Math.min(3, extra); k++)
    stnPerson(g, px + 10 + k * 8, py + 2 + (k % 2) * 3, -Math.PI / 2 + 0.3, { i: 7 + k * 4, t, cloth: 'sub' });
  // 電視畫面
  g.fillStyle = lead ? 'rgba(239,68,68,.7)' : 'rgba(96,165,250,' + (0.6 + 0.2 * Math.sin(t * 3)).toFixed(2) + ')';
  g.fillRect(R.x + R.w * 0.48 + 5, R.y + 13.4, 28, 2);
}

/** 餐廳與廚房：有人煮飯時的爐火與鍋子、加菜的大盤菜 */
function stnRmDine(g, R, c) {
  const { t } = c,
    kx = R.x + R.w - 12,
    tx = R.x + 8,
    tw = R.w * 0.5;
  for (let k = 0; c.cooking && k < 2; k++) {
    const y = R.y + 18 + k * 9;
    g.fillStyle = 'rgba(80,150,255,' + (0.6 + 0.3 * Math.sin(t * 12 + k)).toFixed(2) + ')';
    g.beginPath();
    g.arc(kx + 4.5, y, 3.3, 0, TAU);
    g.fill();
    g.fillStyle = k ? '#3a4046' : '#a9b3b8';
    g.beginPath();
    g.arc(kx + 4.5, y, 2.7, 0, TAU);
    g.fill();
    g.fillStyle = k ? '#c4662f' : '#d9c48a';
    g.beginPath();
    g.arc(kx + 4.5, y, 2, 0, TAU);
    g.fill();
  }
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
    stnTxt(g, '加菜', tx + tw + 3, R.y + 47);
  }
}

/** 辦公室（常常更像電腦室）：螢幕畫面；有人打遊戲時特別花 */
function stnRmOffice(g, R, c) {
  const { t, D } = c;
  for (let k = 0; k < 3; k++) {
    const dx = R.x + 4 + k * 20;
    if (dx + 16 > R.x + R.w - 12) break;
    const game = (k === 1 && c.gaming) || (c.life && c.life.gameNight);
    g.fillStyle = game
      ? 'hsl(' + Math.round((t * 120) % 360) + ',80%,60%)'
      : D.fresh
        ? 'rgba(125,211,252,.9)'
        : 'rgba(125,179,232,.8)';
    g.fillRect(dx + 4.6, R.y + 12, 7.8, 2);
  }
}

/** 廁所與澡堂：有人洗澡時冒蒸氣 */
function stnRmBath(g, R, c) {
  if (!c.shower) return;
  const t = c.t,
    shx = R.x + R.w - 22,
    shy = R.y + R.h - 22;
  for (let k = 0; k < 3; k++) {
    g.fillStyle = 'rgba(241,245,249,' + (0.16 + 0.08 * Math.sin(t * 2 + k)).toFixed(2) + ')';
    g.beginPath();
    g.arc(shx + 6 + k * 5, shy + 6 + Math.sin(t + k) * 2, 5, 0, Math.PI * 2);
    g.fill();
  }
}

/** 空壓機室：運轉時風扇轉動、亮綠燈 */
function stnRmComp(g, R, c) {
  const bx = R.x + 4,
    by = R.y + 12,
    a = c.compOn ? c.t * 14 : 0.3;
  g.strokeStyle = '#aab3b8';
  g.lineWidth = 1.3;
  g.beginPath();
  for (let k = 0; k < 3; k++) {
    g.moveTo(bx + 9, by + 7);
    g.lineTo(bx + 9 + Math.cos(a + (k * Math.PI * 2) / 3) * 4.5, by + 7 + Math.sin(a + (k * Math.PI * 2) / 3) * 4.5);
  }
  g.stroke();
  g.fillStyle = c.compOn ? '#22c55e' : '#64748b';
  g.fillRect(bx + 15, by + 2.4, 1.8, 1.8);
}
