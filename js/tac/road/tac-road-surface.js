// 道路配置畫面：路面與車道線、交通錐、警車、資訊看板、防撞車與我方車輛
'use strict';
/** 路面、路肩、車道線、比例尺與作業區框線 */
function tacRoadSurface(g, G, W, H, rd, B) {
  g.fillStyle = '#0d1015';
  g.fillRect(0, 0, W, H);
  // 路面、路肩、車道線、中央分隔
  const x0 = 0,
    x1 = W;
  if (rd.st && rd.st < 4) tacRsStPave(g, G, W, B, H);
  else tacRoadPave(g, G, W, rd, H);
  // 封閉車道底色
  for (const l of rd.cl) {
    g.fillStyle = 'rgba(240,160,60,.07)';
    g.fillRect(x0, G.ly(l) - G.lw / 2, x1, G.lw);
  }
  g.font = '10px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  const edgeN = rd.st
      ? ['', '騎樓店面', '廠房', '民宅', '邊坡', '騎樓店面', '騎樓店面', '騎樓店面', '山體'][rd.st]
      : { city: '騎樓店面', mtn: '邊坡', fwy: '護欄外', viaduct: '高架護欄外' }[rd.k],
    edge = (/** @type {string} */ tx, /** @type {number} */ y) => {
      g.fillStyle = 'rgba(13,16,21,.72)';
      g.fillRect(4, y - 7, g.measureText(tx).width + 8, 14);
      g.fillStyle = 'rgba(236,234,227,.75)';
      g.fillText(tx, 8, y);
    };
  edge(edgeN, G.top - 9);
  edge(rd.st === 4 ? '溪谷' : rd.st === 7 ? '工地' : rd.opp && !rd.st ? '對向車道外' : edgeN, G.bot + 9);
  // 上方按鈕與下方狀態列後面壓暗，字才看得清楚
  const tp = Math.min((TAC.rdBt || 96) + 10, Math.max(0, G.top - 4)),
    bt = Math.min(44, Math.max(0, H - G.bot - 4));
  for (const [y, h, k] of [
    [0, tp, 0],
    [H - bt, bt, 1],
  ]) {
    if (h < 8) continue;
    const q = g.createLinearGradient(0, y, 0, y + h);
    q.addColorStop(k, 'rgba(13,16,21,.86)');
    q.addColorStop(k ? 0.35 : 0.75, 'rgba(13,16,21,.66)');
    q.addColorStop(1 - k, 'rgba(13,16,21,0)');
    g.fillStyle = q;
    g.fillRect(0, y, W, h);
  }
  // 每 50 m 刻度（不標建議長度，只是比例尺）；手機拉遠時隔幾格才寫字，不會疊在一起
  const every = G.v.s * 50 >= 62 ? 50 : G.v.s * 100 >= 62 ? 100 : 200;
  g.fillStyle = 'rgba(236,234,227,.45)';
  g.textAlign = 'center';
  const mL = Math.min(G.mx(0), G.mx(W)),
    mR = Math.max(G.mx(0), G.mx(W));
  for (let m = Math.ceil(mL / 50) * 50; m <= mR; m += 50) {
    const x = G.sx(m);
    g.fillRect(x - 0.5, G.bot + 14, 1, 5);
    if (m % every) continue;
    g.fillText((m > 0 ? '上游 ' : m < 0 ? '下游 ' : '') + Math.abs(m) + ' m', x, G.bot + 27);
  }
  // 作業區（事故車周邊）
  const zx0 = G.sx(rd.Z),
    zx1 = G.sx(-rd.Z);
  g.strokeStyle = 'rgba(226,86,79,.7)';
  g.setLineDash([4, 4]);
  // 只框本向車道（作業車道與封閉車道），不跨到對向
  const zl = Math.max(-1, ...rd.wk, ...rd.cl.filter((l) => l >= 0)),
    zb = rd.oc ? G.bot : Math.min(G.bot, G.ly(zl) + G.lw / 2);
  if (zl >= 0) g.strokeRect(Math.min(zx0, zx1), G.top + 1, Math.abs(zx1 - zx0), zb - G.top - 2);
  g.setLineDash([]);
}
/** 路外兩側存好的圖 @type {Record<string, { cv: HTMLCanvasElement, key: string }>} */
const RS_SIDE = {};
/** 路外的景物自己存一張圖：天色每一格都在變的清晨傍晚，路面要重畫，這兩側不用 @param {any} g @param {number} k 哪一側 @param {any[]} sub @param {number[]} b 範圍 @param {(q: any) => void} draw */
function tacRsSide(g, k, sub, b, draw) {
  const m = g.getTransform ? g.getTransform() : null;
  if (b[2] < 2 || b[3] < 2) return;
  if (!m || !(m.a > 0) || m.b || m.c) return draw(g);
  const C = RS_SIDE[k] || (RS_SIDE[k] = { cv: tacStillCv(), key: '' }),
    key = [m.a, m.d, sub].join('|');
  if (C.key !== key) {
    C.key = key;
    C.cv.width = Math.ceil(b[2] * m.a);
    C.cv.height = Math.ceil(b[3] * m.d);
    const q = cv2d(C.cv);
    q.setTransform(m.a, 0, 0, m.d, -b[0] * m.a, -b[1] * m.d);
    draw(q);
  }
  g.drawImage(C.cv, b[0], b[1], C.cv.width / m.a, C.cv.height / m.d);
}
/** 路外的草坡與樹：位置跟著里程走，捲動時不會跳動；高架橋下是遠遠的田與樹，壓得很暗
 * @param {any} g @param {number} org 0 公尺在哪 @param {number} W @param {number} y0 路邊 @param {number} y1 畫面邊 @param {number} s 每公尺幾像素 @param {string} k */
function tacRsLand(g, org, W, y0, y1, s, k) {
  const a = Math.min(y0, y1),
    h = Math.abs(y1 - y0),
    sg = y1 < y0 ? -1 : 1,
    M = Math.max(4, s),
    c = M * 4;
  g.save();
  g.beginPath();
  g.rect(0, a, W, h);
  g.clip();
  g.fillStyle = k === 'mtn' ? '#26351f' : '#2f3d25';
  g.fillRect(0, a, W, h);
  for (let j = 0; j * c < h; j++)
    for (let i = Math.floor(-org / c) - 1; org + i * c < W + c; i++) {
      const rnd = ydRnd(Math.abs(i * 7919 + j * 104729 + sg * 31) % 99991),
        x = org + i * c,
        y = y0 + sg * (j + 0.35 + 0.6 * rnd()) * c;
      g.fillStyle = rnd() < 0.5 ? 'rgba(110,125,65,.14)' : 'rgba(8,14,5,.18)';
      ydBlob(g, x + c * rnd(), y, c * (0.4 + 0.4 * rnd()), c * 0.4, rnd, 8);
      g.fill();
      ydTufts(g, [x, y - c / 2, c, c], 26, M * 0.36, ['#55683a', '#45582f'], rnd);
      // 靠路邊只有草，越往外樹越密
      const n = j < 1 ? 0 : k === 'mtn' ? 3 : j < 3 ? (rnd() < 0.3 ? 1 : 0) : 2;
      for (let q = 0; q < n; q++) ydTree(g, x + c * rnd(), y + c * (rnd() - 0.5), M * (0.8 + 0.6 * rnd()), rnd, Math.floor(rnd() * 3)); // prettier-ignore
    }
  g.fillStyle = k === 'viaduct' ? 'rgba(8,11,15,.74)' : 'rgba(8,10,13,.3)';
  g.fillRect(0, a, W, h);
  g.restore();
}
/** 市區道路兩旁的房子：第一排面向道路，屋後隔著防火巷再一排 @param {any} g @param {number} org @param {number} W @param {number} y0 人行道外緣 @param {number} y1 畫面邊 @param {number} s @param {number} [j0] 從第幾排開始，0 是臨路的店面 */
function tacRsRoofs(g, org, W, y0, y1, s, j0 = 0) {
  const a = Math.min(y0, y1),
    h = Math.abs(y1 - y0),
    sg = y1 < y0 ? -1 : 1,
    M = Math.max(4, s),
    c = 12 * M,
    at = (/** @type {number} */ i, /** @type {number} */ j) => org + (i + 0.4 * hsh(i * 31 + j * 7 + sg, 41)) * c;
  g.save();
  g.beginPath();
  g.rect(0, a, W, h);
  g.clip();
  g.fillStyle = '#262522';
  g.fillRect(0, a, W, h);
  // 看整段路時只畫靠路的兩排，其餘留暗底
  for (let j = j0, o = 0; o < h && j < (s < 4 ? 2 : 9); j++) {
    const d = (11 + 4 * hsh(j + sg * 3, 17)) * M,
      near = j % 2 === 0,
      y = sg > 0 ? y0 + o : y0 - o - d;
    for (let i = Math.floor(-org / c) - 2; org + i * c < W + c; i++) {
      const x = at(i, j),
        w = at(i + 1, j) - x - 0.4 * M,
        sd = Math.abs(i * 613 + j * 97 + (sg > 0 ? 5000 : 0)) % 9973;
      if (x > W || x + w < 0) continue;
      tacHistDrawRoofBuilding(g, x, y, w, d, sd, { ppm: M, face: near === sg > 0 ? 'n' : 's', kind: hsh(sd, 3) < 0.5 ? 'apt' : 'house', shops: !j, awningSide: j ? null : sg > 0 ? 'n' : 's' }); // prettier-ignore
    }
    o += d + (near ? 2 : 6) * M;
  }
  g.fillStyle = 'rgba(10,11,14,.36)';
  g.fillRect(0, a, W, h);
  g.restore();
}
/** 鋪面與標線：車道線、分向限制線、標字，路外依道路種類畫人行道、側溝或護欄 @param {any} g @param {any} G @param {number} W @param {any} rd @param {number} H */
function tacRoadPave(g, G, W, rd, H) {
  const s = G.v.s,
    X = rdaAx(g, true, s),
    city = rd.k === 'city',
    fwy = rd.k === 'fwy' || rd.k === 'viaduct',
    K = G.lw / 3.6, // 橫向每公尺幾像素：縮小時車道寬有下限，標字與箭頭跟著車道寬走
    yMid = G.ly(rd.ln - 1) + G.lw / 2,
    // 捲動時標線跟著路走
    org = G.sx(0),
    dash = (/** @type {number} */ y, /** @type {number} */ m) => {
      g.save();
      g.translate(org, 0);
      rdaDash(X, -org, W - org, y, RDA.white, 4, 6, m);
      g.restore();
    },
    line = (/** @type {number} */ y, /** @type {string} */ c, /** @type {number} */ m) => rdaLine(X, 0, W, y, c, m);
  X.rect(0, W, G.top, G.bot, rd.k === 'viaduct' ? '#2f3236' : '#2a2c2f');
  if (rd.shd) X.rect(0, W, G.top, G.top + G.lw, '#313438');
  // 車道線；最外側是路面邊線（市區路緣有人行道，免設）
  for (let l = 1; l < rd.ln; l++) dash(G.ly(l) - G.lw / 2, 0.15);
  if (rd.shd || !city) line(G.ly(0) - G.lw / 2 + (rd.shd ? 0 : 0.5 * K), RDA.white, 0.2);
  if (rd.opp) {
    for (const d of [-1.6, 1.6]) line(yMid + 0.15 * G.lw + d, RDA.yel, 0.1);
    for (let l = rd.ln + 1; l < rd.ln + rd.opp; l++) dash(G.ly(l) - G.lw / 2, 0.15);
  } else line(yMid - 0.4 * K, fwy ? RDA.white : RDA.yel, 0.2);
  // 路外
  const strip = tacRsRd(rd) ? Math.max(18, G.lw * 0.9) : 18;
  for (const [y, k] of [
    [G.top, -1],
    [G.bot, 1],
  ]) {
    const C = rdaAx(g, true, Math.max(5, Math.min(K, 8)));
    if (city) {
      // 人行道固定寬度，後面是店面
      const wk = Math.min(strip, 24);
      rdaWalk(C, 0, W, y, y + k * wk, 'brick');
      tacRsSide(g, k, [org, W, y, H, s], [0, k < 0 ? 0 : y, W, k < 0 ? y : H - y], (q) =>
        tacRsRoofs(q, org, W, y + k * wk, k < 0 ? 0 : H, s),
      );
      X.rect(0, W, y - k * 2.5, y - k * 0.5, RDA.red);
    } else {
      tacRsSide(g, k, [org, W, y, H, s, rd.k], [0, k < 0 ? 0 : y, W, k < 0 ? y : H - y], (q) =>
        tacRsLand(q, org, W, y, k < 0 ? 0 : H, s, rd.k),
      );
      if (rd.k === 'mtn' && k < 0) {
        // 山側：水泥側溝
        X.rect(0, W, y, y - 5, '#6a685f');
        X.rect(0, W, y - 1.5, y - 3.5, '#1f201c');
      } else {
        X.rect(0, W, y, y + k * 4, '#85837b');
        X.rect(0, W, y + k * 1.5, y + k * 2.5, '#b0ada3');
      }
      const p = 6 * s * (s < 2 ? 3 : 1);
      for (let x = org % p; x < W; x += p) X.rect(x, x + 1, y, y + k * 4, '#2c2b27');
    }
  }
  // 標字與指向線：沿路每隔一段重複
  const st = Math.max(70, 330 / s),
    dn = G.sg > 0 ? Math.PI : 0, // 本向車流往下游
    m0 = Math.min(G.mx(0), G.mx(W)),
    m1 = Math.max(G.mx(0), G.mx(W));
  for (let m = Math.ceil(m0 / st) * st; m <= m1; m += st)
    for (let l = 0; l < rd.ln + rd.opp; l++) {
      const op = l >= rd.ln,
        i = op ? l - rd.ln : rd.ln - 1 - l, // 0 為最靠中線的內側車道
        n = op ? rd.opp : rd.ln,
        a = op ? dn + Math.PI : dn,
        x = G.sx(m + st * 0.3),
        y = G.ly(l),
        x2 = G.sx(m + st * 0.78);
      rdaArrow(g, x, y, a, K, 's');
      if (city && n > 1 && i === 0) rdaText(g, '禁行機車', x2, y, a, K, 'rgba(234,188,58,.5)', 1.5);
      else if (city && i === n - 1) rdaMoto(g, x2, y, a, K, 1.5);
      else if (rd.k === 'mtn' && i === 0) rdaText(g, '慢', x2, y, a, K, RDA.white, 2);
    }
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
  if (!rd.oc && rd.cl.some((l) => l >= 0) && (R.blkU || warnX > rd.Z)) {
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
  // 箭頭燈板指向還開放的那一側；兩側都通或都不通就不指
  const ln = Math.round(l),
    own = Array.from({ length: rd.ln }, (_, i) => i).filter((i) => i !== ln && !tacRdClosed(rd, i)),
    hi = own.some((i) => i > ln),
    dir = hi === own.some((i) => i < ln) ? 0 : (hi ? 1 : -1) * Math.sign(G.ly(1) - G.ly(0)) * (G.sg > 0 ? -1 : 1);
  g.save();
  g.translate(x, y);
  g.rotate((G.sg > 0 ? Math.PI : 0) + ((rd.tmaP.a || 0) * Math.PI) / 180);
  if (d) g.globalAlpha = 0.7;
  tacRdTmaDraw(g, len, wid, Math.floor(T * 3) % 2, dir);
  g.restore();
  g.fillStyle = 'rgba(236,234,227,.85)';
  g.font = '9px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  g.fillText('高公局防撞車・屏障', x, y + wid / 2 + 2);
  (TAC.rdHits ||= []).push({ t: 'veh', id: 'tma', x: x - len / 2, y: y - wid / 2, w: len, h: wid });
}
/** 我方車輛與車名 */
function tacRoadUnits(g, G, inc, rd, R, T) {
  const s = G.v.s;
  // 我方車輛
  const rs = tacRsRd(rd),
    near = rs && s >= TAC_RS_NEAR,
    flash = Math.floor(T * 4) % 2,
    dragId = TAC.rv.drag && TAC.rv.drag.id,
    labs = []; // 已畫的車名位置：相鄰的車錯開上下，避免文字重疊
  if (rs) {
    TAC.tp = {};
    TAC.tv = {};
    TAC.off = [];
    TAC.lblPre = [];
  }
  for (const u of tacRdUnits(inc)) {
    const p = rd.pos[u.id];
    if (!p) continue;
    const d = dragId === u.id ? TAC.rv.drag : null,
      at = tacRdDrawAt(rd, u.id),
      // 剛到場：沿道路開進停車位置
      go = rs && !d && !at.mv ? tacRsArrive(inc.tac, u, at.x) : { ar: 1, dx: 0 },
      m = d ? d.m : at.x,
      l = d ? d.l : at.ln,
      { len, wid } = tacRdVehBox(G, u),
      x = G.sx(m + go.dx),
      y = G.ly(l),
      opp = l >= rd.ln,
      rot = (G.sg > 0 ? Math.PI : 0) + (opp ? Math.PI : 0) + (((at.mv ? at.a : p.a) || 0) * Math.PI) / 180,
      role = at.mv ? '' : tacRdRole(rd, p);
    if (!d) tacRdMvDraw(g, G, rd, u.id, x, y, len, wid);
    g.save();
    g.translate(x, y);
    // 車頭朝下游（對向車道反向）；斜停時車頭偏向封閉車道外側
    g.rotate(rot);
    if (d) g.globalAlpha = 0.7;
    tacVehOut(g, u, T, len, wid, go.ar < 1 ? 0.6 : 0);
    if (rs) {
      const v = { x: G.sx(m), y, vert: false, rot, s: m > 0 ? 'e' : 'w', len, wid, gs: tacRsGearSide(rd, p, G.sg > 0 === opp), ar: go.ar }; // prettier-ignore
      TAC.tp[u.id] = [x, y];
      (TAC.tv ||= {})[u.id] = v;
      if (near && go.ar >= 1 && !at.mv && !d) tacVehOps(g, inc, inc.tac, u, v, T, tacPR(s * TAC_RD_M));
    }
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
    // 道路現場：人員站在哪一側，車名就寫在另一側
    const above = near && (((TAC.tv || {})[u.id] || {}).gs || 0) * (G.sg > 0 === opp ? -1 : 1) < 0;
    let ly = above ? y - wid / 2 - 12 : y + wid / 2 + 2;
    // 拉遠時車很密：只寫屏障車、移車中、拖曳中與選取的車
    if (!rs || near || d || at.mv || R.blkU === u || TAC.sq === u.id) {
      while (labs.some((o) => Math.abs(o.x - x) < (o.w + lw) / 2 && Math.abs(o.y - ly) < 10)) ly += above ? -10 : 10;
      labs.push({ x, y: ly, w: lw });
      if (rs) (TAC.lblPre ||= []).push([x - lw / 2, ly, lw, 10]);
      g.fillText(lab, x, ly);
    }
    (TAC.rdHits ||= []).push({ t: 'veh', id: u.id, x: x - len / 2, y: y - wid / 2, w: len, h: wid });
  }
}
/** 破壞救援的動力管 */
function tacRoadExtrLines(g, G, B, rd) {
  // 破壞救援中：油壓要從救助車拉動力管到事故車，電池式不必
  for (const q of B.sq) {
    const p = q.task === 'extr' && q.f >= 0 && !q.down ? tacRdAt(rd, q.u) : null;
    if (!p || p.mv || (q.ty !== 'resc' && !q.usar)) continue;
    const x = tacCel(B, q.f, q.c),
      // 道路現場拉到正在破壞的那一台車
      S0 = tacRsGeo(B),
      [ex, ey] = S0 ? S0.ctr(q.c) : [G.sx(0), G.ly(rd.wk.length ? rd.wk[0] : 0)];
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
