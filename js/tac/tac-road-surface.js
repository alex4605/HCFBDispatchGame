// 道路配置畫面：路面與車道線、交通錐、警車、資訊看板、防撞車與我方車輛
'use strict';
/** 路面、路肩、車道線、比例尺與作業區框線 */
function tacRoadSurface(g, G, W, H, rd) {
  g.fillStyle = '#0d1015';
  g.fillRect(0, 0, W, H);
  // 路面、路肩、車道線、中央分隔
  const x0 = 0,
    x1 = W;
  g.fillStyle = rd.k === 'viaduct' ? '#2a2d33' : '#25282d';
  g.fillRect(x0, G.top, x1, G.bot - G.top);
  if (rd.shd) {
    g.fillStyle = '#2f3237';
    g.fillRect(x0, G.top, x1, G.lw);
  }
  // 封閉車道底色
  for (const l of rd.cl) {
    g.fillStyle = 'rgba(240,160,60,.07)';
    g.fillRect(x0, G.ly(l) - G.lw / 2, x1, G.lw);
  }
  g.strokeStyle = 'rgba(236,234,227,.55)';
  g.lineWidth = 1;
  for (let l = 0; l < rd.ln; l++) {
    const y = G.ly(l) - G.lw / 2;
    g.setLineDash(l === 0 ? [] : [10, 12]);
    g.beginPath();
    g.moveTo(x0, y);
    g.lineTo(x1, y);
    g.stroke();
  }
  g.setLineDash([]);
  const yMid = G.ly(rd.ln - 1) + G.lw / 2;
  if (rd.opp) {
    g.strokeStyle = 'rgba(232,192,64,.85)';
    for (const d of [-1.5, 1.5]) {
      g.beginPath();
      g.moveTo(x0, yMid + 0.15 * G.lw + d);
      g.lineTo(x1, yMid + 0.15 * G.lw + d);
      g.stroke();
    }
    g.strokeStyle = 'rgba(236,234,227,.45)';
    g.setLineDash([10, 12]);
    for (let l = rd.ln + 1; l < rd.ln + rd.opp; l++) {
      const y = G.ly(l) - G.lw / 2;
      g.beginPath();
      g.moveTo(x0, y);
      g.lineTo(x1, y);
      g.stroke();
    }
    g.setLineDash([]);
  } else {
    g.strokeStyle = 'rgba(236,234,227,.55)';
    g.beginPath();
    g.moveTo(x0, yMid);
    g.lineTo(x1, yMid);
    g.stroke();
  }
  // 路外：護欄、騎樓或邊坡
  g.fillStyle = rd.k === 'city' ? '#1f2328' : rd.k === 'mtn' ? '#1c2a1f' : '#181b20';
  g.fillRect(x0, G.top - 18, x1, 18);
  g.fillRect(x0, G.bot, x1, 18);
  g.fillStyle = 'rgba(236,234,227,.45)';
  g.font = '10px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  const edgeN = { city: '騎樓店面', mtn: '邊坡', fwy: '護欄外', viaduct: '高架護欄外' }[rd.k];
  g.fillText(edgeN, 8, G.top - 9);
  g.fillText(rd.opp ? '對向車道外' : edgeN, 8, G.bot + 9);
  // 每 50 m 刻度（不標建議長度，只是比例尺）
  g.fillStyle = 'rgba(236,234,227,.3)';
  g.textAlign = 'center';
  const mL = Math.min(G.mx(0), G.mx(W)),
    mR = Math.max(G.mx(0), G.mx(W));
  for (let m = Math.ceil(mL / 50) * 50; m <= mR; m += 50) {
    const x = G.sx(m);
    g.fillRect(x - 0.5, G.bot + 14, 1, 5);
    g.fillText((m > 0 ? '上游 ' : m < 0 ? '下游 ' : '') + Math.abs(m) + ' m', x, G.bot + 27);
  }
  // 作業區（事故車周邊）
  const zx0 = G.sx(rd.Z),
    zx1 = G.sx(-rd.Z);
  g.strokeStyle = 'rgba(226,86,79,.7)';
  g.setLineDash([4, 4]);
  // 只框本向車道（作業車道與封閉車道），不跨到對向
  const zl = Math.max(-1, ...rd.wk, ...rd.cl.filter((l) => l >= 0)),
    zb = Math.min(G.bot, G.ly(zl) + G.lw / 2);
  if (zl >= 0) g.strokeRect(Math.min(zx0, zx1), G.top + 1, Math.abs(zx1 - zx0), zb - G.top - 2);
  g.setLineDash([]);
}
/** 交通錐：封閉車道邊界與上游收窄 */
function tacRoadCones(g, G, rd, R) {
  const s = G.v.s;
  // 交通錐：封閉車道邊界從作業區下游端一路到預警端，上游端斜向收窄
  const warnX = R.warnX,
    clT = rd.cl.filter((l) => l >= 0),
    taper = 20 + 15 * clT.length,
    cone = (x, y) => {
      g.fillStyle = '#f08a24';
      g.beginPath();
      g.moveTo(x, y - 3.5);
      g.lineTo(x + 3, y + 2.5);
      g.lineTo(x - 3, y + 2.5);
      g.closePath();
      g.fill();
    };
  if (rd.cl.some((l) => l >= 0) && (R.blkU || warnX > rd.Z)) {
    const step = Math.max(6, 14 / s);
    const lanesAll = rd.cl.slice().sort((a, b) => a - b),
      lo = lanesAll[0],
      hi = lanesAll[lanesAll.length - 1],
      yTop = G.ly(lo) - G.lw / 2,
      yBot = G.ly(hi) + G.lw / 2,
      topEdge = lo <= (rd.shd ? -1 : 0),
      botEdge = hi >= rd.ln - 1;
    for (let m = -rd.Z - 10; m <= warnX - taper; m += step) {
      if (!topEdge) cone(G.sx(m), yTop);
      if (!botEdge) cone(G.sx(m), yBot);
    }
    // 收窄：從開放車道那一側斜向佈到封閉車道外緣
    const n = Math.max(4, Math.round(taper / step));
    for (let i = 0; i <= n; i++) {
      const f = i / n,
        m = warnX - taper + taper * f;
      const y = botEdge && !topEdge ? yTop + (yBot - yTop) * f : yBot - (yBot - yTop) * f;
      cone(G.sx(m), y);
    }
  }
}
/** 警車 */
function tacRoadPolice(g, G, inc, B, R, T) {
  const s = G.v.s,
    rd = B.traf.rd,
    warnX = R.warnX;
  // 警方：到場後停在預警端前方路肩或封閉車道
  if (inc.pol === POL_ST.here) {
    g.save();
    const pp = tacRdPolPos(inc, B, warnX),
      pl = pp.ln,
      // 停車警戒：車尾箭頭看板指向開放車道（車身座標轉 180° 時上下顛倒）
      dy = Math.sign(G.ly(rd.ln - 1) - G.ly(pl)) || 1;
    g.translate(G.sx(pp.x), G.ly(pl));
    g.rotate(G.sg > 0 ? Math.PI : 0);
    tacRtfCar(
      g,
      'patrol',
      Math.max(14, 4.96 * s),
      Math.max(6, Math.min(G.lw * 0.62, Math.max(14, 4.96 * s) / 2.4)),
      Math.floor(T * 4),
      0,
      1 + (inc.id | 0) * 7,
      T,
      // 和戰略地圖同一台：國道為紅斑馬，山區、鄉間轄區多派 SUV，其餘為房車
      incHwy(inc) ? 'hwp' : inc.z === 'forest' || inc.z === 'rural' ? 'suv' : 'sedan',
      G.sg > 0 ? -dy : dy,
    );
    g.restore();
  }
}
/** 高公局資訊可變標誌（畫在畫面上游端的路外） */
function tacRoadCms(g, G, W) {
  const cx = G.sg > 0 ? 70 : W - 70;
  g.fillStyle = '#111';
  g.fillRect(cx - 56, G.top - 44, 112, 22);
  g.fillStyle = '#ffb020';
  g.font = '700 10px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('前方事故 車道封閉', cx, G.top - 33);
}
/** 防撞緩衝車（TMA） */
function tacRoadTma(g, G, rd, T) {
  const s = G.v.s;
  const d = TAC.rv.drag && TAC.rv.drag.id === 'tma' ? TAC.rv.drag : null,
    at = tacRdDrawAt(rd, 'tma'),
    m = d ? d.m : at.x,
    l = d ? d.l : at.ln,
    len = Math.max(16, 9 * s),
    wid = Math.max(6, Math.min(G.lw * 0.62, len / 2.6)),
    x = G.sx(m),
    y = G.ly(l);
  if (!d) tacRdMvDraw(g, G, rd, 'tma', x, y, len, wid);
  g.save();
  g.translate(x, y);
  g.rotate((G.sg > 0 ? Math.PI : 0) + ((rd.tmaP.a || 0) * Math.PI) / 180);
  if (d) g.globalAlpha = 0.7;
  tacRdTmaDraw(g, len, wid, Math.floor(T * 3) % 2);
  g.restore();
  g.fillStyle = 'rgba(236,234,227,.85)';
  g.font = '9px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  g.fillText('高公局防撞車・屏障', x, y + wid / 2 + 2);
  TAC.rdHits.push({ t: 'veh', id: 'tma', x: x - len / 2, y: y - wid / 2, w: len, h: wid });
}
/** 我方車輛與車名 */
function tacRoadUnits(g, G, inc, rd, R, T) {
  const s = G.v.s;
  // 我方車輛
  const flash = Math.floor(T * 4) % 2,
    dragId = TAC.rv.drag && TAC.rv.drag.id,
    labs = []; // 已畫的車名位置：相鄰的車錯開上下，避免文字重疊
  for (const u of tacRdUnits(inc)) {
    const p = rd.pos[u.id];
    if (!p) continue;
    const d = dragId === u.id ? TAC.rv.drag : null,
      at = tacRdDrawAt(rd, u.id),
      m = d ? d.m : at.x,
      l = d ? d.l : at.ln,
      dim = tacVehDim(u.code, s, 0, u, true),
      // 車長照實際比例（最短 16 px），車寬不超過車長的 1/2.3，遠看才分得出車頭方向；跟事故車同比例才不會畫得互相重疊
      len = Math.max(16, dim[0]),
      wid = Math.max(6, Math.min(G.lw * 0.62, len / 2.3)),
      x = G.sx(m),
      y = G.ly(l),
      opp = l >= rd.ln,
      role = at.mv ? '' : tacRdRole(rd, p);
    if (!d) tacRdMvDraw(g, G, rd, u.id, x, y, len, wid);
    g.save();
    g.translate(x, y);
    // 車頭朝下游（對向車道反向）；斜停時車頭偏向封閉車道外側
    g.rotate((G.sg > 0 ? Math.PI : 0) + (opp ? Math.PI : 0) + (((at.mv ? at.a : p.a) || 0) * Math.PI) / 180);
    if (d) g.globalAlpha = 0.7;
    tacVehOut(g, u, T, len, wid, 0);
    g.restore();
    // 導引車箭頭燈
    if (role === 'warn' || (R.warnX === p.x && p.x > rd.Z + 30 && !isAmb(u))) {
      g.fillStyle = flash ? 'rgba(255,196,64,.95)' : 'rgba(255,196,64,.35)';
      g.font = '700 11px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(G.sg > 0 ? '◀◀◀' : '▶▶▶', x, y - wid * 0.9);
    }
    g.fillStyle = 'rgba(236,234,227,.85)';
    g.font = '9px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    const lab = u.cs + (at.mv ? '・移車中 ' + tacRS(Math.ceil(rd.mv[u.id].t)) : R.blkU === u ? '・屏障' : ''),
      lw = g.measureText(lab).width + 4;
    let ly = y + wid / 2 + 2;
    while (labs.some((o) => Math.abs(o.x - x) < (o.w + lw) / 2 && Math.abs(o.y - ly) < 10)) ly += 10;
    labs.push({ x, y: ly, w: lw });
    g.fillText(lab, x, ly);
    TAC.rdHits.push({ t: 'veh', id: u.id, x: x - len / 2, y: y - wid / 2, w: len, h: wid });
  }
}
/** 破壞救援的動力管 */
function tacRoadExtrLines(g, G, B, rd) {
  // 破壞救援中：油壓要從救助車拉動力管到事故車，電池式不必
  for (const q of B.sq) {
    const p = q.task === 'extr' && q.f >= 0 && !q.down ? tacRdAt(rd, q.u) : null;
    if (!p || p.mv || (q.ty !== 'resc' && !q.usar)) continue;
    const x = tacCel(B, q.f, q.c),
      ex = G.sx(0),
      ey = G.ly(rd.wk.length ? rd.wk[0] : 0);
    if (tacGearLv(B, q, 'cutter', null) === 0 && x) {
      const px = G.sx(p.x),
        py = G.ly(p.ln);
      for (const [w, col] of [
        [3, '#111827'],
        [1.2, '#f59e0b'],
      ]) {
        g.strokeStyle = String(col);
        g.lineWidth = Number(w);
        g.beginPath();
        g.moveTo(px, py);
        g.quadraticCurveTo((px + ex) / 2, Math.max(py, ey) + G.lw * 0.45, ex, ey);
        g.stroke();
      }
    }
  }
}
