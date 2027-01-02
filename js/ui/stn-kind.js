// 分隊平面圖的類型差異：機場消防隊、港務消防隊、特搜分隊、成德分隊（與局本部同址）
// 門前路面、地板色調與四樓特色空間依類型不同；一般分隊照舊
'use strict';

/** 四樓的特色空間：[標題, 畫法]；沒有就回傳 null（一般大型分隊由玩家選設施） */
function stnKindTop(kind) {
  if (kind === 'usar') return ['繩索訓練場', stnRmRope];
  if (kind === 'air') return ['瞭望室・塔台熱線', stnRmWatch];
  if (kind === 'port') return ['港區監控室', stnRmPortCctv];
  if (kind === 'hq') return ['空橋・通往局本部', stnRmBridge];
  return null;
}

/** 特搜四樓隔成繩索訓練場與器材倉儲（L.cache） */
function stnKindLayout(L, kind) {
  if (kind !== 'usar' || !L.top) return L;
  const G = L.top,
    w = Math.round(G.w * 0.62);
  L.cache = { x: G.x + w + 2, y: G.y, w: G.w - w - 2, h: G.h };
  L.top = { x: G.x, y: G.y, w, h: G.h };
  L.door.top = L.top.x + w * 0.8;
  L.door.cache = L.cache.x + L.cache.w * 0.7;
  return L;
}

/** 門前路面：機場是機坪滑行道，港務是碼頭岸壁，其餘是一般道路 */
function stnKindRoad(g, W, kind) {
  if (kind === 'air') {
    g.fillStyle = '#3b3a35';
    g.fillRect(0, 0, W, 18);
    g.strokeStyle = 'rgba(250,204,21,.85)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(0, 9);
    g.lineTo(W, 9);
    g.stroke();
    // 滑行道邊燈（藍）
    g.fillStyle = '#60a5fa';
    for (let x = 8; x < W; x += 26) {
      g.fillRect(x, 1.5, 2, 2);
      g.fillRect(x + 13, 14.5, 2, 2);
    }
    return;
  }
  if (kind === 'port') {
    // 上半是海，下半是岸壁與繫船柱
    g.fillStyle = '#0f3b4a';
    g.fillRect(0, 0, W, 10);
    g.strokeStyle = 'rgba(148,210,230,.35)';
    g.lineWidth = 0.6;
    const t = performance.now() / 1000;
    for (let x = 4; x < W; x += 18) {
      g.beginPath();
      g.moveTo(x, 5 + Math.sin(t + x) * 0.8);
      g.quadraticCurveTo(x + 4, 3, x + 8, 5 + Math.sin(t + x) * 0.8);
      g.stroke();
    }
    g.fillStyle = '#4b5057';
    g.fillRect(0, 10, W, 8);
    g.fillStyle = '#facc15';
    g.fillRect(0, 10, W, 1);
    g.fillStyle = '#1f2937';
    for (let x = 16; x < W; x += 44) {
      g.beginPath();
      g.arc(x, 13.5, 2.2, 0, Math.PI * 2);
      g.fill();
    }
    return;
  }
  stnDrawRoad(g, W);
}

/** 機場瞭望室：整面落地窗看跑道、望遠鏡、塔台熱線電話（出勤時亮紅燈） */
function stnRmWatch(g, R, c) {
  const t = c.t || 0;
  // 跑道上偶爾有飛機滑過
  const px = R.x + 6 + ((t * 6) % (R.w - 12));
  g.fillStyle = '#e2e8f0';
  g.fillRect(px - 4, R.y + 18, 8, 1.6);
  g.fillRect(px - 1, R.y + 16, 1.6, 5.6);
  // 塔台熱線（紅色電話）：出勤時閃
  const hot = c.lead && Math.floor(t * 4) % 2 === 0;
  stnBox(g, R.x + R.w * 0.55 + 12, R.y + 31, 7, 5, hot ? '#ef4444' : '#7f1d1d', 1);
  g.fillStyle = '#f1f5f9';
  g.font = '600 6.5px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'top';
  stnTxt(g, '塔台熱線', R.x + R.w * 0.55 + 8, R.y + 38);
}

/** 港區監控室：整面 CCTV（貨櫃橋式起重機、船舶），值班台與海圖 */
function stnRmPortCctv(g, R, c) {
  const t = c.t || 0;
  const cols = Math.max(3, Math.floor((R.w - 10) / 16));
  for (let r = 0; r < 2; r++)
    for (let k = 0; k < cols; k++) {
      const x = R.x + 5 + k * 16,
        y = R.y + 12 + r * 11;
      stnBox(g, x, y, 14, 9, '#0b1220', 1);
      g.fillStyle = '#164e63';
      g.fillRect(x + 1, y + 6, 12, 2);
      const v = (k + r * 3) % 3;
      g.fillStyle = v === 0 ? '#f59e0b' : v === 1 ? '#94a3b8' : '#e2e8f0';
      if (v === 0) {
        // 橋式起重機
        g.fillRect(x + 3, y + 1.5, 1, 5);
        g.fillRect(x + 3, y + 1.5, 8, 1);
      } else {
        // 船
        const sx = x + 2 + ((t * 0.8 + k * 3) % 8);
        g.fillRect(sx, y + 4.6, 5, 1.6);
      }
    }
}

/** 成德分隊：四樓有空橋接到隔壁局本部大樓 */
function stnRmBridge(g, R, c) {
  g.fillStyle = 'rgba(226,232,240,.8)';
  g.font = '600 7px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  stnTxt(g, '→ 局本部', R.x + R.w / 2, R.y + R.h / 2);
  // 公文推車偶爾經過
  const k = ((c.t || 0) * 0.15) % 1;
  stnBox(g, R.x + 8 + k * (R.w - 24), R.y + R.h / 2 + 2.6, 8, 5, '#b9854a', 1);
}

/** 港務消防隊的人力由港務公司自聘，不在本局人事編制：平面圖依車輛數估一班人力 */
function stnPortCrew(si, sh) {
  const us = S.units.filter((u) => u.si === si && !u.gone);
  const out = us.filter((u) => u.st !== 'idle' && u.st !== 'oos').length;
  const staff = us.length * 6,
    on = us.length * 3,
    dep = Math.min(on, out * 3);
  return { ...sh, staff, auth: staff, on, awake: Math.max(0, on - 1), away: 0, dep };
}
