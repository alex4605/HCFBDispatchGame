// 現場畫面：畫布、人員與擔架圖元、車組動畫、通用特效
'use strict';
const scv = /** @type {HTMLCanvasElement} */ (document.getElementById('sc')),
  sctx = scv.getContext('2d');
let scW = 400,
  scH = 260,
  wantSwap = true,
  isSwapped = false,
  scZoom = 1;
// 現場顯示方式：map＝直接在大地圖放大顯示（預設）、big＝現場面板放大到中央、small＝現場小窗在右欄
let scMode = 'map';
try {
  const v = localStorage.getItem('hcfb.scMode');
  if (v === 'map' || v === 'big' || v === 'small') scMode = v;
} catch {}
wantSwap = scMode === 'big';
function sizeScene() {
  const w = document.getElementById('scenewrap');
  scW = Math.max(180, w.clientWidth - 10);
  scH = isSwapped ? Math.max(220, w.clientHeight - 12) : 260;
  scv.width = Math.round(scW * dpr);
  scv.height = Math.round(scH * dpr);
  scv.style.height = scH + 'px';
  sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function scRR(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function crewOf(u) {
  if (u.code === '91') return u.crew || 2;
  if (u.code === '搜') return 5;
  if (u.code === '41') return 2;
  if (u.code === '指') return 4;
  if (u.code === '艇') return 3;
  return 3;
}
// 現場繪製是否正疊繪於大地圖真實 20m/格 比例層（由 sceneLayers() 設定）
let _scOnMap = false;
/** 現場圖層每公尺像素數：大地圖模式嚴格對齊 20m/格 標線比例，獨立現場面板採 0.09*c */
function scPpm(c, onMap) {
  const om = onMap !== undefined ? onMap : _scOnMap;
  return om ? c / MAP_SIG_CELL_M : c * 0.09;
}
function spark(g, x, y, r, col, n, t, spread) {
  for (let i = 0; i < n; i++) {
    const ph = (t * 0.9 + i * 0.37) % 1;
    g.fillStyle = col.replace('A', (1 - ph).toFixed(2));
    g.beginPath();
    g.arc(x + Math.sin(i * 2.7 + t) * spread * ph, y - ph * r * 2.4, r * (0.3 - ph * 0.18), 0, TAU);
    g.fill();
  }
}
/** 畫面上看得到火焰與濃煙 */
const scBurns = (inc) => !!KIND[inc.k].fire || KIND_SET.visFire.has(inc.k);
/** 火焰與濃煙的大小：一般建築火警看燃燒面積，其他看案類 */
const scFireSev = (inc) =>
  KIND[inc.k].fire
    ? Math.min(1.7, 0.7 + (inc.pm.area || 60) / 300)
    : KIND_SET.smallFire.has(inc.k)
      ? 0.6
      : Math.min(1.5, 0.8 + (KIND[inc.k].lv || 0) * 0.22);
function emsSafe(inc) {
  const d = KIND[inc.k];
  if (d.tac && inc.clr > 0) return false;
  if (d.pol && inc.pol < POL_ST.here) return false;
  if (d.fire) return inc.ph >= 3;
  if (d.k === 'hazmat') return inc.ph >= 3;
  return true;
}
// 現場畫面特效：等待時的雷達圈、到場後紅藍警示光、火警的火星與煙霧
function sceneFx(g, inc, d, crew, c, cx, cy) {
  const T = S.t;
  if (!crew.length) {
    const p = (T * 0.8) % 1;
    g.strokeStyle = 'rgba(233,161,59,' + (0.7 * (1 - p)).toFixed(2) + ')';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(cx, cy, c * (0.4 + p * 1.6), 0, TAU);
    g.stroke();
  } else {
    const a = 0.1 + 0.05 * Math.sin(T * 12),
      on = ((T * 4) | 0) % 2;
    const gr = g.createRadialGradient(cx, cy, c * 0.3, cx, cy, c * 4.5);
    gr.addColorStop(0, (on ? 'rgba(255,60,50,' : 'rgba(70,130,255,') + (a * 2).toFixed(3) + ')');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(cx - c * 4.5, cy - c * 4.5, c * 9, c * 9);
  }
  if (scBurns(inc) && inc.work < inc.dur) {
    const lit = Math.max(0.2, 1 - inc.work / inc.dur);
    for (let i = 0; i < 16; i++) {
      const p = (T * 0.3 + i / 16) % 1,
        sx = cx + Math.sin(i * 12.9 + T * 0.9) * c * (0.5 + p * 0.6),
        sy = cy - c * 0.3 - p * c * 3;
      if (i % 2) {
        g.fillStyle = 'rgba(255,' + (150 + i * 6) + ',60,' + ((1 - p) * 0.8 * lit).toFixed(2) + ')';
        g.beginPath();
        g.arc(sx, sy, Math.max(1, c * 0.045), 0, TAU);
        g.fill();
      } else {
        g.fillStyle = 'rgba(120,116,110,' + ((1 - p) * 0.22 * lit).toFixed(3) + ')';
        g.beginPath();
        g.arc(sx, sy, c * (0.15 + p * 0.4), 0, TAU);
        g.fill();
      }
    }
  }
}
// 現場動畫第二層：救助碎屑
function sceneRescueFx(g, inc, d, crew, c, X, Y, cx, cy) {
  if (c < 11 || !inc.rev) return;
  const T = S.t;
  if (!crew.some((u) => u.st === 'work')) return;
  if (d.cls === '救助') {
    g.fillStyle = 'rgba(150,144,134,.28)';
    for (let i = 0; i < 7; i++) {
      const p = (T * 0.5 + i / 7) % 1;
      g.beginPath();
      g.arc(cx + Math.sin(i * 7.7 + T) * c * 0.6, cy - p * c * 1.4, c * (0.06 + 0.1 * p), 0, TAU);
      g.fill();
    }
  }
}
// 地圖與現場畫面交換位置：選取案件且未開採購面板時才生效
// 晝夜：0 白天、1 深夜（遊戲時間每 DAY_LEN 秒一輪），現場面板與地圖現場模式共用
function dayNF() {
  const dayT = (((S.t % DAY_LEN) + DAY_LEN) % DAY_LEN) / DAY_LEN;
  return Math.max(0, Math.min(1, (dayT - 0.55) / 0.15) - Math.min(1, Math.max(0, (dayT - 0.9) / 0.08)));
}
