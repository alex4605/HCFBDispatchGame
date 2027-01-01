// 消防學校（楠林）、警察局訓練中心與田埔山域訓練場：地圖園區細節（放大時）與現場動態動畫（由 school.js 拆出）
'use strict';
// CROP 代碼：
// 13 教學大樓＋訓練高塔、14 教室宿舍、15 操場（含火災模擬屋）、16／17 臨路一排：保養廠＋舊車／事故車停車場（17 為訓練案件位置）
// 18 警訓主大樓／室內靶場、19 警訓戰術模擬場／警車區
// 20 山域防火線演練區、21 山坡建物防護模擬屋、22 山域大傷集結與停機坪、23 山域演訓整備車道
function schoolDetail(k, cp, px, py, c) {
  if (cp === 16 || cp === 17) {
    // 臨路一排：保養廠＋除役舊車／事故車停車場複合區（2 格寬，建物與車輛在 school-closeup.js 的 tcLive 畫）
    ctx.fillStyle = '#3a3936';
    ctx.fillRect(px, py, c + 0.6, c + 0.6);
    return;
  }
  if (cp === 13) {
    // 教學大樓與合建的訓練高塔
    tcClassTower(px, py, c);
    return;
  }
  if (cp === 14) {
    // 教室與宿舍：長條建物
    ctx.fillStyle = '#3f4a58';
    ctx.fillRect(px + c * 0.04, py + c * 0.15, c * 0.92, c * 0.7);
    ctx.fillStyle = 'rgba(255,255,255,.07)';
    ctx.fillRect(px + c * 0.04, py + c * 0.15, c * 0.92, c * 0.08);
    ctx.fillStyle = 'rgba(180,200,230,.25)';
    for (let i = 0; i < 5; i++) ctx.fillRect(px + c * (0.1 + i * 0.17), py + c * 0.4, c * 0.08, c * 0.1);
    return;
  }
  if (cp === 15) {
    // 操場：柏油、白線、消防栓
    ctx.fillStyle = '#34343a';
    ctx.fillRect(px, py, c + 0.6, c + 0.6);
    ctx.strokeStyle = 'rgba(235,235,230,.35)';
    ctx.lineWidth = Math.max(1, c * 0.02);
    ctx.strokeRect(px + c * 0.08, py + c * 0.08, c * 0.84, c * 0.84);
    ctx.beginPath();
    ctx.moveTo(px + c * 0.5, py + c * 0.08);
    ctx.lineTo(px + c * 0.5, py + c * 0.92);
    ctx.stroke();
    if (hsh(k, 4) > 0.5) {
      ctx.fillStyle = '#c8332c';
      ctx.beginPath();
      ctx.arc(px + c * 0.15, py + c * 0.15, c * 0.05, 0, TAU);
      ctx.fill();
    }
    tcBurnHouseDraw(k, c);
    return;
  }
  if (cp === 18 || cp === 19) {
    polTrainCell(cp, px, py, c);
    return;
  }
  if (cp === 20) {
    // 田埔山域訓練場：山林防火線演練區（林木＋泥土防火帶）
    ctx.fillStyle = '#2d462e';
    ctx.fillRect(px, py, c + 0.6, c + 0.6);
    ctx.fillStyle = '#6b533b';
    ctx.fillRect(px + c * 0.08, py + c * 0.44, c * 0.84, c * 0.18);
    ctx.fillStyle = '#1f3622';
    for (const [tx, ty] of [
      [0.2, 0.22],
      [0.5, 0.18],
      [0.8, 0.24],
      [0.25, 0.8],
      [0.72, 0.78],
    ]) {
      ctx.beginPath();
      ctx.arc(px + c * tx, py + c * ty, c * 0.12, 0, TAU);
      ctx.fill();
    }
    return;
  }
  if (cp === 21) {
    // 田埔山域訓練場：山坡建物防護模擬屋（WUI 示範聚落）
    ctx.fillStyle = '#354a34';
    ctx.fillRect(px, py, c + 0.6, c + 0.6);
    ctx.fillStyle = '#5c4b3b';
    ctx.fillRect(px + c * 0.12, py + c * 0.14, c * 0.76, c * 0.72);
    ctx.fillStyle = '#8b4a36';
    ctx.fillRect(px + c * 0.18, py + c * 0.2, c * 0.64, c * 0.6);
    ctx.strokeStyle = 'rgba(125,211,252,.65)';
    ctx.lineWidth = Math.max(1, c * 0.025);
    ctx.strokeRect(px + c * 0.14, py + c * 0.16, c * 0.72, c * 0.68);
    return;
  }
  if (cp === 22) {
    // 田埔山域訓練場：山域大傷集結場與直升機停機坪
    ctx.fillStyle = '#343b38';
    ctx.fillRect(px, py, c + 0.6, c + 0.6);
    ctx.strokeStyle = 'rgba(250,204,21,.75)';
    ctx.lineWidth = Math.max(1, c * 0.03);
    ctx.beginPath();
    ctx.arc(px + c * 0.5, py + c * 0.5, c * 0.34, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.font = '700 ' + Math.max(9, c * 0.28) + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('H', px + c * 0.5, py + c * 0.52);
    return;
  }
  if (cp === 23) {
    // 田埔山域訓練場：演訓整備車道與大傷醫療帳區
    ctx.fillStyle = '#373a3c';
    ctx.fillRect(px, py, c + 0.6, c + 0.6);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(px + c * 0.1, py + c * 0.12, c * 0.36, c * 0.28);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(px + c * 0.24, py + c * 0.18, c * 0.08, c * 0.16);
    ctx.fillRect(px + c * 0.2, py + c * 0.22, c * 0.16, c * 0.08);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(px + c * 0.56, py + c * 0.16, c * 0.32, c * 0.22);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(px + c * 0.56, py + c * 0.54, c * 0.32, c * 0.22);
  }
}

// 地圖現場模式：學員操演、訓練塔冒煙、警訓 CQB 與田埔山域訓練場演練動畫
/** 園區有沒有任何一格在畫面內（含外圍一格，煙與人員會稍微超出） */
const siteSeen = (/** @type {any} */ P, x0, x1, y0, y1) =>
  !!(P && P.cells) &&
  P.cells.some((/** @type {number[]} */ q) => q[0] >= x0 - 1 && q[0] <= x1 + 1 && q[1] >= y0 - 1 && q[1] <= y1 + 1);
/** 三個訓練場的動態：不在畫面內的不畫 */
function schoolLive(c, x0, x1, y0, y1) {
  if (c < MAP_LOD_MID) return;
  const tc = siteSeen(SCHOOL, x0, x1, y0, y1),
    pol = siteSeen(POL_TC, x0, x1, y0, y1),
    mtn = siteSeen(MTN_TC, x0, x1, y0, y1);
  if (tc || pol || mtn) lodArt(c, () => schoolLiveArt(c, tc, pol, mtn));
}
function schoolLiveArt(c, tc, pol, mtn) {
  const T = S.t,
    r = Math.max(2.5, c * 0.05);
  if (tc) tcLive(c, T);
  if (pol) polTrainLive(c, T);
  if (mtn) {
    const wu = MTN_TC && MTN_TC.cells.find((q) => CROP[K(q[0], q[1])] === 21);
    if (wu) {
      // 建物防護水霧演練動畫
      ctx.fillStyle = 'rgba(186,230,253,.45)';
      for (let i = 0; i < 5; i++) {
        const p2 = (T * 1.6 + i / 5) % 1;
        ctx.beginPath();
        ctx.arc(wu[0] * c + c * (0.2 + p2 * 0.6), wu[1] * c + c * 0.16, r * (0.45 + p2 * 0.7), 0, TAU);
        ctx.fill();
      }
    }
  }
}
