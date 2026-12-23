// 大地圖放大（每格 34 像素以上）時的設施俯視圖：分隊（車庫、待命車）、機場（航廈空橋、飛機、塔台、滑行道）
'use strict';
// 俯視消防車（長 L、寬 W，車頭朝 +x）；褪色用於除役車
function siteTruck(x, y, a, L, W, col, u) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.fillRect(-L / 2 + 1, -W / 2 + 1.5, L, W);
  ctx.fillStyle = col;
  ctx.fillRect(-L / 2, -W / 2, L, W);
  ctx.fillStyle = 'rgba(20,30,40,.65)';
  ctx.fillRect(L / 2 - L * 0.2, -W / 2 + 1, L * 0.14, W - 2);
  const on = u && (S.t * 3 + u.id) % 1 < 0.5;
  if (u && u.st !== 'idle') {
    ctx.fillStyle = on ? '#ff4a3a' : '#4a8aff';
    ctx.fillRect(L / 2 - L * 0.26, -W / 2, L * 0.05, W);
  }
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  ctx.fillRect(-L / 2 + L * 0.08, -W * 0.12, L * 0.6, W * 0.24);
  ctx.restore();
}
// 出勤準備中（整裝倒數）且畫在車庫內的車輛：大地圖車輛層略過，避免同一台畫兩次
const ST_TURN_U = new Set();
// 各車本次整裝倒數的起始秒數（只供畫面算進度，不寫回模擬狀態）
const ST_TURN0 = new Map();
// 出勤準備：已派遣、倒數未完且仍停在分隊門口
function stPrep(s, u) {
  return u.st === 'go' && u.turn > 0 && Math.abs(u.x - s.x[0]) + Math.abs(u.y - s.x[1]) < 1.5;
}
// 分隊：一格。屋舍在後、車庫門朝向臨路側，待命車停在車庫前坪；旗桿與隊名
// 車庫優先序：主力救災車在前
const ST_BAY = [
  '11',
  '16',
  '57',
  '21',
  '31',
  '71',
  '61',
  '搜',
  '51',
  '75',
  '91',
  '99',
  '41',
  '指',
  '43',
  '警',
  '95',
  '機',
  '艇',
  '履',
];
const stBayPri = (u) => {
  const k = ST_BAY.indexOf(u.code);
  return k < 0 ? 99 : k;
};
function stationSite(s, i, c) {
  const cx = (s.p[0] + 0.5) * c,
    cy = (s.p[1] + 0.5) * c,
    ax = s.x[0] - s.p[0],
    ay = s.x[1] - s.p[1];
  const a = Math.atan2(ay, ax) - Math.PI / 2; // 旋轉後 +y 朝向道路
  const us = S.ix ? S.ix.bySt[i].filter((u) => !u.ma && !u.trainee) : [],
    idle = us.filter((u) => u.st === 'idle');
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(a);
  const h = c / 2;
  ctx.fillStyle = '#3a3833';
  ctx.fillRect(-h, -h, c, c); // 場區鋪面
  // 車庫：挑幾台主力車（幫浦、雲梯、救助、救護…依編制優先序）各佔一個車庫，在隊時車頭露出車庫門，出勤時車庫門關上
  const prep = (u) => stPrep(s, u);
  const at = (u) => u.st === 'idle' || (u.st === 'oos' && !depotNeeds(u)) || prep(u);
  const n = Math.max(2, Math.min(4, Math.ceil(us.length / 2))),
    dw = (c * 0.86) / n,
    doorY = -h * 0.92 + c * 0.5;
  const ord = us.slice().sort((a, b) => stBayPri(a) - stBayPri(b) || a.id - b.id);
  const bay = gateBays(ord, n, (u) => prep(u) || !!gateIn(u), at);
  // 出勤準備進度：0＝剛派遣，1＝出動；最後 2 秒車輛駛出車庫
  const prog = (u) => {
    const t0 = Math.max(ST_TURN0.get(u.id) || 0, u.turn);
    ST_TURN0.set(u.id, t0);
    return t0 > 0 ? 1 - u.turn / t0 : 1;
  };
  const mpx = (dw * 0.72) / 2.5; // 每公尺像素：最寬車（約 2.5 公尺）剛好進車庫門
  bay.forEach((u, k) => {
    if (!at(u)) return;
    const bx = -h * 0.86 + k * dw + dw / 2;
    {
      const [L, W] = tacVehDim(u.code, mpx, 0, u);
      let out = Math.min(L * 0.4, h - doorY - c * 0.04); // 車頭露出約四成
      if (prep(u)) {
        ST_TURN_U.add(u.id);
        const p0 = prog(u);
        if (ord.indexOf(u) >= n) out *= Math.min(1, p0 * 3); // 平常停在裡面的車：先從車庫深處開到門口
        // 駛出車庫：起步慢、越開越快，位置交給出隊動畫接手（map-gate.js）
        if (u.turn < 2) out += Math.pow(1 - u.turn / 2, 1.8) * (h - doorY + L * 0.2);
        const ly = doorY + out - L / 2,
          ca = Math.cos(a),
          sa = Math.sin(a);
        GATE_DOOR.set(u.id, {
          x: s.p[0] + 0.5 + (bx * ca - ly * sa) / c,
          y: s.p[1] + 0.5 + (bx * sa + ly * ca) / c,
          hd: a + Math.PI / 2,
          L: L / c,
        });
      } else if (gateIn(u)) {
        // 借用車位的車倒進車庫深處，不留在門口
        const deep = ord.indexOf(u) >= n ? out + L * 0.05 : 0;
        gateInDraw(u, s, a, c, bx, doorY + out - deep - L / 2, L, Math.min(W, dw * 0.8));
        return;
      }
      ctx.save();
      ctx.translate(bx, doorY + out - L / 2);
      ctx.rotate(Math.PI / 2);
      tacVeh(ctx, u, S.t, L, Math.min(W, dw * 0.8), 0);
      ctx.restore();
    }
  });
  ctx.fillStyle =
    s.kind === 'air' ? '#6a5a2a' : s.kind === 'port' ? '#1d5560' : s.kind === 'usar' ? '#5a4a3a' : '#7a3428';
  ctx.fillRect(-h * 0.92, -h * 0.92, c * 0.92, c * 0.5); // 屋頂（蓋住車身後段）
  ctx.fillStyle = 'rgba(255,255,255,.08)';
  ctx.fillRect(-h * 0.92, -h * 0.92, c * 0.92, c * 0.08);
  for (let k = 0; k < n; k++) {
    const u = bay[k],
      x0 = -h * 0.86 + k * dw + dw * 0.08,
      y0 = doorY - c * 0.06;
    if (u && prep(u)) {
      // 捲門上升（前三成時間捲起）＋門口進度環
      const p = prog(u),
        up = Math.min(1, p * 3.3);
      ctx.fillStyle = '#8a8a84';
      ctx.fillRect(x0, y0, dw * 0.84, c * 0.06 * (1 - up) + c * 0.015);
      stPrepRing(-h * 0.86 + k * dw + dw / 2, doorY - c * 0.17, Math.max(5, dw * 0.26), p, u.turnTier || 0, a);
    } else if (u && at(u)) {
      ctx.fillStyle = '#14120f';
      ctx.fillRect(x0, y0, dw * 0.84, c * 0.015);
    } // 捲門捲起
    else {
      ctx.fillStyle = '#8a8a84';
      ctx.fillRect(x0, y0, dw * 0.84, c * 0.06);
      ctx.strokeStyle = 'rgba(0,0,0,.3)';
      ctx.lineWidth = 1;
      for (let j = 1; j < 3; j++) {
        ctx.beginPath();
        ctx.moveTo(x0, y0 + j * c * 0.02);
        ctx.lineTo(x0 + dw * 0.84, y0 + j * c * 0.02);
        ctx.stroke();
      }
    }
    if (u && u.st === 'oos') {
      ctx.font = Math.max(9, dw * 0.3) + 'px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.save();
      ctx.translate(-h * 0.86 + k * dw + dw / 2, doorY + c * 0.08);
      ctx.rotate(-a);
      ctx.fillText('🔧', 0, 0);
      ctx.restore();
    }
  }
  stSiteRoof(s.kind, c, h);
  // 旗桿
  ctx.fillStyle = '#ddd';
  ctx.fillRect(h * 0.82, -h * 0.2, c * 0.015, c * 0.3);
  ctx.fillStyle = '#c8332c';
  ctx.fillRect(h * 0.83, -h * 0.2, c * 0.08, c * 0.05);
  ctx.restore();
  // 局本部辦公大樓（成德分隊第二格）
  if (s.cells && s.cells[1]) {
    const bx = s.cells[1][0] * c,
      by = s.cells[1][1] * c;
    ctx.fillStyle = '#3a3833';
    ctx.fillRect(bx, by, c, c);
    ctx.fillStyle = '#5d6a7a';
    ctx.fillRect(bx + c * 0.06, by + c * 0.06, c * 0.88, c * 0.88);
    ctx.fillStyle = '#7d8a9a';
    for (let r = 0; r < 4; r++)
      for (let q = 0; q < 4; q++)
        ctx.fillRect(bx + c * 0.12 + q * c * 0.2, by + c * 0.12 + r * c * 0.2, c * 0.12, c * 0.12);
    ctx.fillStyle = '#c8332c';
    ctx.fillRect(bx + c * 0.4, by + c * 0.4, c * 0.2, c * 0.2);
    ctx.fillStyle = '#fff';
    ctx.font = '600 ' + Math.max(9, c * 0.14) + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('局本部', bx + c / 2, by + c / 2);
  }
  ctx.fillStyle = 'rgba(10,10,9,.75)';
  const lb = (ST_FULL[s.n] || s.n + '分隊') + ' · 待命 ' + idle.length;
  ctx.font = '600 11px ' + FONT;
  const tw = ctx.measureText(lb).width + 10;
  rr(cx - tw / 2, cy - h - 17, tw, 15, 3);
  ctx.fill();
  ctx.fillStyle = '#f0c8b8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(lb, cx, cy - h - 9.5);
}
// 出勤準備進度環：灰底、紅色進度；人力不足時標示喚醒（🛏）或召回（🛵）
function stPrepRing(x, y, r, p, tier, a) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-a);
  ctx.fillStyle = 'rgba(10,10,9,.7)';
  ctx.beginPath();
  ctx.arc(0, 0, r + 2, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.2)';
  ctx.lineWidth = Math.max(1.5, r * 0.28);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = tier >= 2 ? '#f59e0b' : '#ff4a3a';
  ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, Math.min(1, p)));
  ctx.stroke();
  if (tier >= 1) {
    ctx.font = Math.max(8, r * 1.1) + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tier >= 2 ? '🛵' : '🛏', 0, 0);
  }
  ctx.restore();
}
// 機場：航廈登機門與空橋、停機坪上的飛機、塔台、滑行道連接線、跑道編號
function airportSite(c, x0, x1, y0, y1) {
  const A = AP;
  if (!A || A.x1 < x0 || A.x0 > x1 || A.y1 < y0 || A.y0 > y1) return;
  const X = (i) => (A.x0 + i) * c,
    Y = (j) => (A.y0 + j) * c;
  // 跑道編號與跑道中線燈
  ctx.fillStyle = 'rgba(240,240,232,.85)';
  ctx.font = '700 ' + Math.max(10, c * 0.3) + 'px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  AL.runways.forEach((r) => {
    ctx.save();
    ctx.translate(X(AL.rx[0]) + c * 1.5, Y(r) + c / 2);
    ctx.rotate(Math.PI / 2);
    ctx.fillText('09', 0, 0);
    ctx.restore();
    ctx.save();
    ctx.translate(X(AL.rx[1]) - c * 0.5, Y(r) + c / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('27', 0, 0);
    ctx.restore();
  });
  // 登機門與空橋、停機坪上的客機：航廈在北、機頭朝北靠橋
  for (let i = AL.term[0]; i <= AL.term[1]; i += 2) {
    const gx = X(i) + c / 2,
      gy = Y(AL.apron[2]);
    ctx.fillStyle = '#8a8f96';
    ctx.fillRect(gx - c * 0.3, gy - c * 0.1, c * 0.1, c * 0.6);
    if (hsh(K(A.x0 + i, A.y0), 5) > 0.2) {
      ctx.save();
      ctx.translate(gx, gy + c * 1.15);
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#e6e8ea';
      ctx.beginPath();
      ctx.ellipse(0, 0, c * 0.85, c * 0.11, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-c * 0.1, 0);
      ctx.lineTo(c * 0.2, -c * 0.75);
      ctx.lineTo(c * 0.38, -c * 0.75);
      ctx.lineTo(c * 0.22, 0);
      ctx.lineTo(c * 0.38, c * 0.75);
      ctx.lineTo(c * 0.2, c * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(c * 0.62, 0);
      ctx.lineTo(c * 0.78, -c * 0.26);
      ctx.lineTo(c * 0.86, -c * 0.26);
      ctx.lineTo(c * 0.8, 0);
      ctx.lineTo(c * 0.86, c * 0.26);
      ctx.lineTo(c * 0.78, c * 0.26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = ['#1a5aa8', '#c8332c', '#2a8a5a'][(hsh(K(A.x0 + i, A.y0), 6) * 3) | 0];
      ctx.fillRect(c * 0.72, -c * 0.03, c * 0.14, c * 0.06);
      ctx.restore();
    }
  }
  // 設施名稱（中倍率以上）
  const lab = (s, i, j) => {
    ctx.font = '600 11px ' + FONT;
    const tw = ctx.measureText(s).width + 10;
    ctx.fillStyle = 'rgba(10,10,9,.75)';
    rr(X(i) - tw / 2, Y(j) - 8, tw, 15, 3);
    ctx.fill();
    ctx.fillStyle = '#e8dca8';
    ctx.fillText(s, X(i), Y(j));
  };
  lab('港都國際機場 航廈', (AL.term[0] + AL.term[1] + 1) / 2, AL.term[2] - 0.6);
  lab('塔台', AL.tower[0] + 0.5, AL.tower[1] - 0.3);
  lab('貨運站', (AL.cargo[0] + AL.cargo[1] + 1) / 2, AL.cargo[2] - 0.4);
  lab('修護棚廠', (AL.hangar[0] + AL.hangar[1] + 1) / 2, AL.hangar[2] - 0.4);
  lab('油庫', (AL.fuel[0] + AL.fuel[1] + 1) / 2, AL.fuel[2] - 0.4);
}
function siteOverlay(c, x0, x1, y0, y1, hospDrawnU) {
  airportSite(c, x0, x1, y0, y1);
  if (ST_TURN0.size) for (const u of S.units) if (!(u.turn > 0)) ST_TURN0.delete(u.id);
  if (ST_TURN0.size > 300) ST_TURN0.clear();
  for (const H of HOSP) {
    if (H.p[0] > x1 + 1 || H.p[0] + (H.w || 1) < x0 - 1 || H.p[1] > y1 + 1 || H.p[1] + (H.h || 1) < y0 - 1) continue;
    hospSite(H, c, hospDrawnU);
  }
  for (let i = 0; i < S.nst; i++) {
    const s = SPOT[i];
    if (!s.p || s.p[0] < x0 - 1 || s.p[0] > x1 + 1 || s.p[1] < y0 - 1 || s.p[1] > y1 + 1) continue;
    stationSite(s, i, c);
  }
}

/** 特殊分隊的屋頂：機場有瞭望塔與黃黑警示帶、港務有雷達桅杆與錨徽、特搜有橘色帶與繩索訓練架（在分隊座標系內畫） */
function stSiteRoof(kind, c, h) {
  const rx = -h * 0.92,
    ry = -h * 0.92,
    rw = c * 0.92,
    rh = c * 0.5;
  if (kind === 'air') {
    // 屋簷黃黑警示帶
    for (let k = 0; k < 12; k++) {
      ctx.fillStyle = k % 2 ? '#111' : '#eab308';
      ctx.fillRect(rx + (k * rw) / 12, ry + rh - c * 0.035, rw / 12, c * 0.035);
    }
    // 瞭望塔：玻璃八角塔頂
    const tx = rx + rw * 0.8,
      ty = ry + rh * 0.38,
      r = c * 0.085;
    ctx.fillStyle = '#3d4a55';
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
      ctx.lineTo(tx + Math.cos(a) * r, ty + Math.sin(a) * r);
    }
    ctx.fill();
    ctx.fillStyle = 'rgba(125,211,252,.75)';
    ctx.beginPath();
    ctx.arc(tx, ty, r * 0.62, 0, Math.PI * 2);
    ctx.fill();
    // 風向袋
    ctx.fillStyle = '#f97316';
    ctx.fillRect(rx + rw * 0.08, ry + rh * 0.2, c * 0.08, c * 0.025);
  } else if (kind === 'port') {
    // 雷達桅杆
    const mx = rx + rw * 0.82,
      my = ry + rh * 0.4;
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(mx - c * 0.01, my - c * 0.01, c * 0.02, c * 0.02);
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate((performance.now() / 1000) * 1.5);
    ctx.fillRect(-c * 0.07, -c * 0.008, c * 0.14, c * 0.016);
    ctx.restore();
    // 錨徽
    const ax = rx + rw * 0.18,
      ay = ry + rh * 0.45;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = Math.max(1, c * 0.012);
    ctx.beginPath();
    ctx.moveTo(ax, ay - c * 0.06);
    ctx.lineTo(ax, ay + c * 0.05);
    ctx.moveTo(ax - c * 0.035, ay - c * 0.03);
    ctx.lineTo(ax + c * 0.035, ay - c * 0.03);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ax, ay + c * 0.01, c * 0.045, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else if (kind === 'usar') {
    // 橘色識別帶
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(rx, ry + rh * 0.55, rw, c * 0.04);
    // 繩索訓練鋼架（俯視：方框與交叉斜撐）
    const fx = rx + rw * 0.72,
      fy = ry + rh * 0.12,
      fw = rw * 0.2,
      fh = rh * 0.34;
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = Math.max(1, c * 0.012);
    ctx.strokeRect(fx, fy, fw, fh);
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + fw, fy + fh);
    ctx.moveTo(fx + fw, fy);
    ctx.lineTo(fx, fy + fh);
    ctx.stroke();
  }
}
