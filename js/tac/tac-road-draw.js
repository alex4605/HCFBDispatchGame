// 車禍道路場面：道路配置畫面（橫向道路帶狀，真實比例公尺；縮得很小時車道寬度有下限以便操作，放大時長寬一起放大）
// 拖曳車輛改停車位置、點一下切換斜停、拖曳空白處或 A／D 平移，按鈕、＋－ 鍵或滾輪縮放；上方按鈕選封路範本。
// 畫面不標示建議位置或建議預警長度，只畫出實際的車、交通錐、車流與風險等級。
'use strict';

/** 道路配置模式是否開著（有道路模型才算） @param {Incident} inc */
const tacRoadOn = (inc) => !!(TAC.road && inc && inc.tac && inc.tac.traf && inc.tac.traf.rd);

/** 每公尺幾像素的範圍；一條車道連同車身比例相當於幾公尺寬（車身佔車道 0.62，換算剛好是 2.5 m 的車寬） */
const TAC_RD_ZMIN = 0.6,
  TAC_RD_ZMAX = 30,
  TAC_RD_LANE = 4;

/** 道路視圖狀態：s 每公尺幾像素、c 畫面中心（公尺）、oy 上下移動（像素） @param {TacRoad} rd @param {number} W */
function tacRoadView(rd, W) {
  if (TAC.rv && TAC.rv.W === W) return TAC.rv;
  // 恢復交通時拉近到作業區，看得清楚每一台事故車；平時看到整段上游
  const rec = rd.rec === 1,
    lo = -rd.Z - (rec ? 80 : 90),
    hi = rec ? rd.Z + 75 : Math.min(650, Math.max(tacRdNeed(rd) * 1.15, rd.Z + 160));
  TAC.rv = { W, s: (W * 0.92) / (hi - lo), c: (hi + lo) / 2, oy: 0 };
  return TAC.rv;
}
/** 縮放：畫面上這一點（預設中央）的位置不動，道路與車輛長寬一起變 @param {Incident} inc @param {number} f @param {number} [x] @param {number} [y] */
function tacRoadZoom(inc, f, x = tW / 2, y = tH / 2) {
  const v = TAC.rv,
    T = inc.tac.traf;
  if (!v) return;
  const a = tacRoadGeo(T.rd, T.up, tW, tH),
    m = a.mx(x),
    r = (y - a.top) / a.lw;
  v.s = Math.max(TAC_RD_ZMIN, Math.min(TAC_RD_ZMAX, v.s * f));
  v.c += m - tacRoadGeo(T.rd, T.up, tW, tH).mx(x);
  const b = tacRoadGeo(T.rd, T.up, tW, tH);
  v.oy += y - r * b.lw - b.top;
}
/** 移動（螢幕像素）：左右沿路；放大到上下放不下時，上下看其他車道，放得下時上下也當成沿路 */
function tacRoadPan(inc, dx, dy) {
  if (!TAC.rv) return;
  const T = inc.tac.traf,
    sg = T.up === 'w' ? -1 : 1,
    over = tacRoadGeo(T.rd, T.up, tW, tH).over,
    d = over ? dx : dx + dy;
  if (over) TAC.rv.oy -= dy;
  TAC.rv.c = Math.max(-400, Math.min(1500, TAC.rv.c + (sg * d) / TAC.rv.s));
}

/** 版面幾何：x 公尺 ↔ 螢幕 x，車道 ↔ 螢幕 y @param {TacRoad} rd @param {string} up @param {number} W @param {number} H */
function tacRoadGeo(rd, up, W, H) {
  // 路面位置固定，面板縮放時不重排；真的放不下才往上移
  const PH = TAC.pl ? TAC.pl.h : H,
    v = tacRoadView(rd, W),
    sg = up === 'w' ? -1 : 1, // 上游在左（西）時公尺越大越往左
    lw = Math.max(18, Math.min(28, (PH - 150) / (rd.ln + rd.opp + rd.shd + 1)), v.s * TAC_RD_LANE),
    tall = (rd.ln + rd.opp + rd.shd) * lw + (rd.opp ? 8 : 0),
    hb = Math.max(96, TAC.rdBt || 0) + 8 + (rd.cms ? 44 : rd.shd ? 18 : lw), // 上方按鈕與路外（停車彎）的高度
    over = tall > H - 52 - hb - 32, // 連同路外與刻度，上下放不下
    mid = PH / 2 - tall / 2;
  // 放得下時路面固定在中間；放不下時可以上下移動，兩側路緣都看得到
  v.oy = over ? Math.max(H - 90 - tall - mid, Math.min(hb - mid, v.oy || 0)) : 0;
  const top = over ? mid + v.oy : Math.max(hb, Math.min(H - 84 - tall, mid));
  const sx = (m) => W / 2 + sg * (m - v.c) * v.s,
    mx = (x) => v.c + (x - W / 2) / (sg * v.s),
    row = (l) => (l < 0 ? 0 : l + rd.shd + (l >= rd.ln ? 0.3 : 0)), // 對向車道前留一點中線間隔
    ly = (l) => top + (row(l) + 0.5) * lw,
    yl = (y) => {
      let best = 0,
        bd = 1e9;
      for (let l = rd.shd ? -1 : 0; l < rd.ln + rd.opp; l++) {
        const d = Math.abs(ly(l) - y);
        if (d < bd) {
          bd = d;
          best = l;
        }
      }
      return best;
    };
  return { v, sg, lw, over, top, sx, mx, ly, yl, bot: top + (rd.ln + rd.opp + rd.shd + (rd.opp ? 0.3 : 0)) * lw };
}

/**
 * @param {CanvasRenderingContext2D} g @param {number} W @param {number} H
 * @param {Incident} inc @param {TacticalState} B @param {number} T
 */
function tacRoadDraw(g, W, H, inc, B, T) {
  const rd = B.traf.rd,
    up = B.traf.up,
    G = tacRoadGeo(rd, up, W, H),
    R = tacRoadRisk(inc, B), // 畫面即時重算（拖曳後馬上看到），不影響亂數
    s = G.v.s;
  TAC.hits = [];
  TAC.rdHits = [];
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
  tacSkyRoadGround(g, G, W);
  skyScene(g, 'r' + inc.id);
  // 事故車（邏輯格的車輛節點換算到道路上）：刹車痕、碎片、依分布構造的姿態
  tacRrBayDraw(g, G, inc, B);
  tacRdWreckLayer(g, G, B, T);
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
  // 民車車流（依車流模型動態產生）
  tacRdCivLayer(g, G, inc, B, R, T, W, mL, mR);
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
  // 高公局資訊可變標誌（畫在畫面上游端的路外）
  if (rd.cms) {
    const cx = G.sg > 0 ? 70 : W - 70;
    g.fillStyle = '#111';
    g.fillRect(cx - 56, G.top - 44, 112, 22);
    g.fillStyle = '#ffb020';
    g.font = '700 10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('前方事故 車道封閉', cx, G.top - 33);
  }
  tacRrTowDraw(g, G, B, T);
  // 防撞緩衝車（TMA）
  if (rd.tma === 2 && rd.tmaP) {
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
  tacRdDragDraw(g, G, inc, B);
  tacSkyRoadTop(g, W, G);
  tacRrBadges(g, G, inc, B);
  tacRrTags(g, G, inc, B);
  g.lineWidth = 1; // 前面畫的刹車痕、管線會依倍率加粗
  // 放大後路面會伸到按鈕與狀態列底下：墊一層底色
  if (G.over) {
    g.fillStyle = 'rgba(13,16,21,.88)';
    g.fillRect(0, 0, W, Math.max(96, TAC.rdBt || 0) + 8);
    g.fillRect(0, H - 40, W, 40);
  }
  // 上方：說明、範本、縮放；下方：防護狀態與風險等級
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = '#ecebe3';
  g.font = '600 13px ' + FONT;
  g.fillText(
    '🛣 道路配置｜' +
      { city: '市區道路', mtn: '山區道路', fwy: '國道', viaduct: '國道高架' }[rd.k] +
      ' 速限 ' +
      TAC_RD_VLIM[rd.k] +
      ' km/h' +
      (tacRdNight() ? '・夜間' : '') +
      '｜車流往' +
      (G.sg > 0 ? '左' : '右'),
    12,
    16,
  );
  g.font = '10px ' + FONT;
  g.fillStyle = 'rgba(236,234,227,.6)';
  g.fillText(
    rd.rec === 1
      ? '點事故車上的圓圈排順序；左邊的車道名牌變綠色時，點一下就開放'
      : W < 600
        ? '拖曳車輛改停車位置，點一下切換斜停；拖曳空白處移動'
        : '拖曳車輛改停車位置（可拖到路肩、封閉車道或對向），點一下車輛切換斜停；拖曳空白處或 A／D 移動，滾輪縮放',
    12,
    34,
  );
  let bx = 12,
    by = 48;
  const bh = isMob() ? 32 : 22, // 手指點得到
    // 桌機右欄的「移車與車道」已經有開放車道、拖吊、路肩與結案，圖上不重複放
    side = !isMob() && tacRrOn(inc, B);
  const btn = (lab, id, on, dis) => {
    g.font = '11px ' + FONT;
    const w = g.measureText(lab).width + 16;
    // 窄螢幕：放不下就換行
    if (bx > 12 && bx + w > W - 6) {
      bx = 12;
      by += bh + 4;
    }
    g.fillStyle = on ? 'rgba(93,202,165,.25)' : 'rgba(255,255,255,.06)';
    g.fillRect(bx, by, w, bh);
    g.strokeStyle = on ? 'rgba(93,202,165,.9)' : 'rgba(255,255,255,.25)';
    g.strokeRect(bx + 0.5, by + 0.5, w - 1, bh - 1);
    g.fillStyle = dis ? 'rgba(236,234,227,.3)' : '#ecebe3';
    g.fillText(lab, bx + 8, by + bh / 2);
    if (!dis) TAC.rdHits.push({ t: 'btn', id, x: bx, y: by, w, h: bh });
    bx += w + 6;
  };
  for (const k in TAC_RD_TPL) btn(TAC_RD_TPL[k], 'tpl:' + k, rd.tpl === k, k === 'contra' && !rd.opp);
  bx += 8;
  btn('全部自動配置', 'auto', false, false);
  btn('＋', 'zin', false, false);
  btn('－', 'zout', false, false);
  btn('回到救援現場', 'exit', false, false);
  // 第二列：破壞器材策略（有人被夾住才需要）、逐步開放、拖吊、路肩
  bx = 12;
  by += bh + 4;
  if (!rd.rec && B.cells.some((x) => x.pin > 0)) {
    for (const k in TAC_RD_TOOL) btn('🔧 ' + TAC_RD_TOOL[k], 'tool:' + k, (rd.tool || 'mix') === k, false);
    bx += 8;
  }
  if (!side) btn('開放一個車道', 'open1', false, !rd.cl.some((l) => l >= 0));
  if (!side)
    btn(
      rd.tow === 3 ? '事故車已移走' : rd.tow ? (rd.tow === 1 ? '拖吊車趕赴中' : '拖吊車已到場') : '叫拖吊車',
      'tow',
      false,
      !!rd.tow,
    );
  if (!side && tacRrOn(inc, B)) {
    const sh = rd.sh ? rd.sh.st : 0;
    if (sh !== 2)
      btn(sh ? tacRdShdN(rd) + (sh === 1 ? '確認中' : '清理中') : '確認' + tacRdShdN(rd), 'rr:chk', false, sh > 0);
    else if (rd.k === 'fwy' || rd.k === 'viaduct')
      btn('路肩供車通行', 'rr:pass', !!rd.shT, !rd.shT && !!tacRrPassWhy(inc, B));
    if (rd.rec === 1) {
      btn('SOP 代排', 'rr:sop', !rd.sopX, false);
      btn('交給警方，結案', 'rr:hand', false, false);
    }
  }
  TAC.rdBt = by + bh;
  // 狀態列
  const lvT = ['低', '中', '高'][R.lv];
  const ys = H - 24;
  g.font = '600 12px ' + FONT;
  g.fillStyle = R.lv === 2 ? '#e2564f' : R.lv === 1 ? '#e0a040' : '#5dcaa5';
  const lvS = '二次事故風險：' + (R.n ? lvT + '（車道上 ' + R.n + ' 組）' : '無，沒有人在車道上'),
    lx = 28 + g.measureText(lvS).width;
  g.fillText(lvS, 12, ys);
  g.font = '11px ' + FONT;
  g.fillStyle = 'rgba(236,234,227,.8)';
  const amUp = tacRdUnits(inc).filter((u) => isAmb(u) && rd.pos[u.id] && rd.pos[u.id].x >= -rd.Z),
    mvN = Object.keys(rd.mv || {}).length,
    items = [
      R.tma && !R.blkU
        ? '✓ 屏障：高公局防撞緩衝車'
        : R.blkU
          ? '✓ 屏障車 ' + R.blkU.cs + (Math.abs(rd.pos[R.blkU.id].a || 0) >= 10 ? '（斜停）' : '')
          : '✗ 沒有屏障車',
      R.warnX > rd.Z + 30 ? '✓ 交通錐與導引' : '✗ 上游沒有預警',
      inc.pol === POL_ST.here ? '✓ 警方交管' : inc.pol === POL_ST.going ? '… 警方趕赴中' : '✗ 未請警方',
      mvN ? '… ' + mvN + ' 輛車移車中，停好才算數' : '',
      R.openN ? '⚠ 有車停在開放車道' : '',
      amUp.length ? '⚠ ' + amUp.map((u) => u.cs).join('、') + ' 停在作業區或上游，裝載離場較慢' : '',
      tacRdAllClosed(rd) ? '本向全線封閉' : '',
      rd.shT ? '路肩供車通行' : '',
      rd.qL > 15 ? '回堵 ' + (rd.qL >= 1000 ? (rd.qL / 1000).toFixed(1) + ' km' : rd.qL + ' m') : '',
      rd.tma === 2 ? (R.blkU ? '✓ 防撞緩衝車' : '') : rd.tma === 1 ? '… 高公局防撞車趕赴中' : '',
      rd.hyd && rd.rec !== 1 ? '油壓：救助車停作業區旁' : '',
    ].filter(Boolean);
  // 由下往上最多兩行（窄螢幕），放不下的省略
  /** @type {string[]} */
  const rows = [''];
  let rw = W - lx - 12;
  for (const t of items) {
    const k = rows.length - 1,
      nx = rows[k] ? rows[k] + '　' + t : t;
    if (g.measureText(nx).width <= rw) rows[k] = nx;
    else if (k < 1) {
      rows.push(t);
      rw = W - 24;
    } else break;
  }
  if (rows.length > 1) {
    g.fillStyle = 'rgba(13,16,21,.88)';
    g.fillRect(0, H - 13, W, 13);
    g.fillStyle = 'rgba(236,234,227,.8)';
  }
  rows.forEach((t, i) => g.fillText(t, i ? 12 : lx, ys + i * 15));
}

/**
 * 道路配置畫面的指標事件；回傳 true 表示已處理
 * @param {'down'|'move'|'up'} k @param {Incident} inc @param {number} x @param {number} y @param {PointerEvent} e
 */
function tacRoadPtr(k, inc, x, y, e) {
  const B = inc.tac,
    rd = B.traf.rd,
    G = tacRoadGeo(rd, B.traf.up, tW, tH),
    v = G.v;
  if (k === 'down') {
    const hs = (TAC.rdHits || []).filter((o) => x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h),
      h = hs.find((o) => o.t === 'btn') || hs[0]; // 按鈕在最上層
    if (h && h.t === 'btn') {
      if (h.id === 'auto') {
        tacRoadReset(B);
        msg = '全部車輛交回現場指揮依範本自動配置';
      } else if (h.id === 'zin') tacRoadZoom(inc, 1.3);
      else if (h.id === 'zout') tacRoadZoom(inc, 1 / 1.3);
      else if (h.id === 'exit') {
        TAC.road = false;
        tTopH = '';
        tacUI();
      } else if (h.id.startsWith('tpl:')) {
        rd.clMan = 0;
        const why = tacRoadTpl(B, h.id.slice(4));
        if (why) msg = why;
      } else if (h.id.startsWith('tool:')) tacRoadTool(inc, B, h.id.slice(5));
      else if (h.id.startsWith('rr:')) msg = tacRrDo(inc, B, h.id.slice(3));
      else if (h.id === 'open1') msg = tacRoadOpenLane(inc, B);
      else if (h.id === 'tow') {
        const why = tacRoadTow(inc, B);
        if (why) msg = why;
      }
      return true;
    }
    if (h && h.t === 'veh') {
      const p = tacRdAt(rd, h.id) || rd.pos[h.id];
      v.drag = { id: h.id, m: p.x, l: p.ln, x0: x, y0: y, mv: 0 };
    } else v.drag = { pan: 1, x0: x, y0: y, c0: v.c, oy0: v.oy };
    return true;
  }
  const d = v.drag;
  if (!d) return k === 'move';
  if (k === 'move') {
    if (d.pan) {
      v.c = d.c0 - (x - d.x0) / (G.sg * v.s);
      v.oy = d.oy0 + y - d.y0;
    } else {
      if (Math.hypot(x - d.x0, y - d.y0) > 5) d.mv = 1;
      if (d.mv) {
        d.m = G.mx(x);
        d.l = G.yl(y);
      }
    }
    return true;
  }
  v.drag = null;
  if (d.pan) return true;
  if (d.id === 'tma') {
    // 防撞緩衝車：拖曳改位置、點一下切換斜停
    if (d.mv) rd.tmaP = { x: Math.round(d.m), ln: Math.max(rd.shd ? -1 : 0, Math.min(rd.ln - 1, d.l)), a: rd.tmaP.a };
    else rd.tmaP = { ...rd.tmaP, a: rd.tmaP.a ? 0 : 20 };
    tacRdMoveStep(inc, B, 0);
    msg = '高公局防撞車' + tacRdMvSay(rd, 'tma');
    return true;
  }
  const u = findUnit(d.id);
  if (!u) return true;
  if (d.mv) {
    tacRoadPlace(inc, B, u, d.m, d.l);
    tacRdMoveStep(inc, B, 0);
    const p = rd.pos[u.id],
      // 停到還開著的本向車道：封閉範圍跟著延伸到那條車道
      cl = tacRdCloseTo(B, p.ln);
    msg =
      u.cs +
      '：停到' +
      (p.x > 0 ? '上游 ' : '下游 ') +
      Math.abs(p.x) +
      ' m、' +
      tacRdLaneN(rd, p.ln) +
      tacRdMvSay(rd, u.id) +
      (cl ? '，' + cl : '');
  } else {
    tacRoadAngle(B, u);
    tacRdMoveStep(inc, B, 0);
    msg = u.cs + (rd.pos[u.id].a ? '：改斜停' : '：改順向停') + tacRdMvSay(rd, u.id);
  }
  void e;
  return true;
}

/** 高公局防撞緩衝車（車頭朝 +x）：黃色車頭、白色車斗、車尾黃黑斜紋緩衝墊、車頂箭頭燈板 @param {CanvasRenderingContext2D} g @param {number} len @param {number} wid @param {number} on */
function tacRdTmaDraw(g, len, wid, on) {
  const hl = len / 2,
    hw = wid / 2;
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fillRect(-hl + 2, -hw + 2, len, wid);
  // 車尾緩衝墊（約 1/4 車長）
  const ab = len * 0.26;
  g.save();
  g.beginPath();
  g.rect(-hl, -hw * 0.9, ab, wid * 0.9);
  g.clip();
  g.fillStyle = '#f2c230';
  g.fillRect(-hl, -hw, ab, wid);
  g.strokeStyle = '#111';
  g.lineWidth = Math.max(2, wid * 0.12);
  for (let x = -hl - wid; x < -hl + ab + wid; x += wid * 0.4) {
    g.beginPath();
    g.moveTo(x, -hw);
    g.lineTo(x + wid * 0.5, hw);
    g.stroke();
  }
  g.restore();
  // 車斗與車頭
  g.fillStyle = '#e8e8e2';
  g.fillRect(-hl + ab, -hw, len * 0.5, wid);
  g.fillStyle = '#f2c230';
  g.fillRect(-hl + ab + len * 0.5, -hw, len * 0.24, wid);
  g.fillStyle = '#1e293b';
  g.fillRect(hl - len * 0.1, -hw * 0.75, len * 0.04, wid * 0.75);
  // 箭頭燈板（亮時琥珀色箭頭指向開放車道）
  g.fillStyle = '#111';
  g.fillRect(-hl + ab + len * 0.06, -hw * 0.7, len * 0.3, wid * 0.7);
  g.fillStyle = on ? '#ffb020' : '#5a3a10';
  g.font = '700 ' + Math.max(6, wid * 0.42).toFixed(1) + 'px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('➜', -hl + ab + len * 0.21, 0);
  g.strokeStyle = 'rgba(0,0,0,.6)';
  g.lineWidth = 0.8;
  g.strokeRect(-hl, -hw, len, wid);
}

/** 拖吊車（車頭朝 +x）：橘紅車頭、灰色平台、車尾吊臂 @param {CanvasRenderingContext2D} g @param {number} len @param {number} wid @param {number} T */
function tacRdTowDraw(g, len, wid, T) {
  const hl = len / 2,
    hw = wid / 2;
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fillRect(-hl + 2, -hw + 2, len, wid);
  g.fillStyle = '#6b7280';
  g.fillRect(-hl, -hw, len * 0.7, wid);
  g.fillStyle = '#4b5563';
  for (let i = 1; i < 6; i++) g.fillRect(-hl + (len * 0.7 * i) / 6, -hw, 1, wid);
  g.fillStyle = '#d9480f';
  g.fillRect(-hl + len * 0.7, -hw, len * 0.3, wid);
  g.fillStyle = '#1e293b';
  g.fillRect(hl - len * 0.1, -hw * 0.75, len * 0.04, wid * 0.75);
  // 吊臂與鋼索
  g.strokeStyle = '#f2c230';
  g.lineWidth = Math.max(1.5, wid * 0.12);
  g.beginPath();
  g.moveTo(-hl + len * 0.2, 0);
  g.lineTo(-hl - len * 0.08, 0);
  g.stroke();
  // 車頂黃色警示燈
  g.fillStyle = Math.floor(T * 3) % 2 ? '#ffb020' : '#7a5410';
  g.fillRect(-hl + len * 0.76, -hw * 0.5, len * 0.05, wid * 0.5);
  g.strokeStyle = 'rgba(0,0,0,.6)';
  g.lineWidth = 0.8;
  g.strokeRect(-hl, -hw, len, wid);
}

// ===== 移車中的車 =====
/** 畫面用的位置：模擬每秒跳一次，畫面平滑追上 @type {WeakMap<object, {x:number, ln:number}>} */
const TAC_RM_ANI = new WeakMap();
/** @param {TacRoad} rd @param {string|number} id */
function tacRdDrawAt(rd, id) {
  const a = /** @type {TacRoadPos & {mv:number}} */ (tacRdAt(rd, id));
  const m = rd.mv && rd.mv[id];
  if (!m) return a;
  const o = TAC_RM_ANI.get(m) || { x: a.x, ln: a.ln };
  o.x += (a.x - o.x) * 0.06;
  o.ln += (a.ln - o.ln) * 0.06;
  TAC_RM_ANI.set(m, o);
  return { ...a, x: o.x, ln: o.ln };
}
/** 移車中：虛線框標出要停的位置，箭頭線連過去 @param {CanvasRenderingContext2D} g @param {*} G @param {TacRoad} rd @param {string|number} id @param {number} x @param {number} y @param {number} len @param {number} wid */
function tacRdMvDraw(g, G, rd, id, x, y, len, wid) {
  const m = rd.mv && rd.mv[id],
    p = tacRdGoal(rd, id);
  if (!m || !p) return;
  const tx = G.sx(p.x),
    ty = G.ly(p.ln);
  g.save();
  g.strokeStyle = 'rgba(125,211,252,.85)';
  g.lineWidth = 1.2;
  g.setLineDash([5, 4]);
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(tx, ty);
  g.stroke();
  g.strokeRect(tx - len / 2, ty - wid / 2, len, wid);
  g.restore();
}
/** 訊息用：約幾秒停好、慢在哪裡 @param {TacRoad} rd @param {string|number} id */
function tacRdMvSay(rd, id) {
  const m = rd.mv && rd.mv[id];
  return m ? '，約 ' + tacRS(Math.ceil(m.t)) + '停好' + (m.why ? '（' + m.why + '）' : '') : '';
}
/** 拖曳中：先告訴玩家移過去要多久、為什麼 @param {CanvasRenderingContext2D} g @param {*} G @param {Incident} inc @param {TacticalState} B */
function tacRdDragDraw(g, G, inc, B) {
  const rd = B.traf.rd,
    d = TAC.rv.drag;
  if (!d || d.pan || !d.mv) return;
  const at = tacRdAt(rd, d.id);
  if (!at) return;
  const ln = Math.max(rd.shd ? -1 : 0, Math.min(rd.ln + rd.opp - 1, d.l)),
    c = tacRdMoveT(inc, B, d.id, at, { x: d.m, ln, a: at.a }),
    t1 = '移車約 ' + tacRS(c.T),
    t2 = c.why.join('、');
  g.save();
  g.font = '700 11px ' + FONT;
  const w = Math.max(g.measureText(t1).width, g.measureText(t2).width) + 14,
    h = t2 ? 34 : 20,
    x = Math.max(4, Math.min(tW - w - 4, G.sx(d.m) - w / 2)),
    y = Math.max(4, G.ly(d.l) - G.lw * 0.6 - h - 6);
  g.fillStyle = 'rgba(13,16,21,.92)';
  g.fillRect(x, y, w, h);
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = c.T >= 12 ? '#f0a050' : '#7dd3fc';
  g.fillText(t1, x + 7, y + 10);
  if (t2) {
    g.font = '10px ' + FONT;
    g.fillStyle = 'rgba(236,234,227,.8)';
    g.fillText(t2, x + 7, y + 25);
  }
  g.restore();
}
