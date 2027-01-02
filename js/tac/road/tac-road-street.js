// 街道類案件（火燒車、槽車、公車、垃圾車、變電箱起火、電線掉落、路樹與招牌倒塌）的單一道路畫布：街道的格子列對到道路畫布、停車位置、兩側停車格與店面、消防栓
// 道路模型 rd.st：1 市區街道、2 工業區道路、3 巷弄、4 邊坡崩塌、5 路面坍陷（4、5 在 tac-road-slide.js）、
// 6 路中人孔、7 吊臂倒向道路、8 隧道（6～8 在 tac-road-yard.js）。
// 街道上的精神危機、酒醉、鬥毆以人為中心（rd.ps），警車與封鎖線在 tac-road-people.js。
// 起火車輛那一側固定畫在上方（靠右停的路邊），版面相反時整張上下翻面（rd.fl）；街道的格子上下是對稱的。
'use strict';

/** 哪些情境用單一畫布 */
const TAC_RS_SC = {
  car: 1,
  tanker: 1,
  garb: 1,
  busf: 1,
  elec: 1,
  crane: 1,
  sink: 1,
  psych: 1,
  rtf: 1,
  pit: 1,
  tunnel: 1,
};
const TAC_RS_STN = { street: 1, ind: 2, alley: 3, slide: 4, sink: 5 };
/** 車道列在格子裡的高度（格）：巷弄較窄 @param {TacRoad} rd */
const tacRsStU = (rd) => (rd.st === 3 ? 0.55 : rd.st === 8 ? 1 : 0.8);
/** 人行道加店面（巷弄是民宅）的高度，相對車道寬 @param {TacRoad} rd */
const tacRsStEdge = (rd) => TAC_RS_SLOPE[rd.st || 0] || (rd.st === 3 ? 1 / 0.55 : 1 / 0.8);

/**
 * 一排一排的格子（由上往下）：k 為 shop 店面民宅、walk 人行道、curb 路邊停車、veh 大型事故車所在的車道、lane 車道
 * @param {any} L @returns {{a: number, b: number, k: string}[]}
 */
function tacRsRows(L) {
  /** @type {Record<string, {a: number, b: number, k: string}>} */
  const o = {};
  for (const n of L.N) {
    const id = n.gy.toFixed(2),
      r = o[id] || (o[id] = { a: n.gy, b: n.gy + n.gh, k: '' });
    if (n.vid !== undefined) r.k = 'veh';
    else if (!r.k) r.k = n.walled ? 'shop' : n.walk ? 'walk' : n.lane ? 'lane' : 'curb';
  }
  return Object.values(o).sort((p, q) => p.a - q.a);
}
/** 掛上道路模型時決定種類與要不要上下翻面 @param {any} B @param {TacRoad} rd */
function tacRsStInit(B, rd) {
  const L = B.L,
    st = tacRsStN(B);
  if (!B.sc || !TAC_RS_SC[B.sc.k] || !st) return;
  if (/^(psych|rtf)$/.test(B.sc.k)) {
    rd.st = st;
    rd.fl = 0;
    rd.ps = 1;
    return;
  }
  if (B.oc === undefined) return;
  if (st > 3) {
    rd.st = st;
    // 邊坡固定在上方：土石由上往下沖
    rd.fl =
      st > 5 ? tacRsYdFlip(B, st) : L.N.some((/** @type {any} */ n) => n.kind === 'slope' && n.gy > L.GH * 0.7) ? 1 : 0;
    return;
  }
  const rows = tacRsRows(L),
    v = rows.findIndex((r) => r.k === 'veh'),
    l = rows.findIndex((r) => r.k === 'lane');
  if (l < 0) return;
  rd.st = st;
  rd.fl = (v >= 0 ? l < v : L.N[B.oc].gy > rows[l].a) ? 1 : 0;
}
/** 這個案件的事故車是不是佔在車道上的大型車 @param {any} B */
const tacRsStBig = (B) => B.traf.rd.st > 3 || B.L.N.some((/** @type {any} */ n) => n.vid !== undefined);

/** 各排在畫面上的上下緣 @param {any} B @param {any} R tacRoadGeo */
function tacRsStBands(B, R) {
  const rd = B.traf.rd;
  if (rd.st > 3) return rd.st > 5 ? tacRsYdBands(B, R) : tacRsSlBands(B, R);
  const H = B.L.GH,
    u = R.lw / tacRsStU(rd);
  let rows = tacRsRows(B.L);
  if (rd.fl) rows = rows.map((r) => ({ a: H - r.b, b: H - r.a, k: r.k })).reverse();
  const big = rows.some((r) => r.k === 'veh'),
    m = rows.findIndex((r) => r.k === (big ? 'veh' : 'lane')),
    /** @type {{a: number, b: number, k: string, y0: number, y1: number}[]} */
    out = [];
  const set = (/** @type {number} */ i, /** @type {number} */ y0, /** @type {number} */ y1) =>
    (out[i] = { ...rows[i], y0, y1 });
  const at = (/** @type {number} */ l) => [R.ly(l) - R.lw / 2, R.ly(l) + R.lw / 2];
  // 以人為中心的案件：車道那一排包含對向車道，人走到路中央不會跳一格
  set(m, at(0)[0], at(rd.ps && rd.opp ? rd.ln : 0)[1]);
  set(m - 1, R.top, R.top + R.lw);
  let y = R.top;
  for (let i = m - 2; i >= 0; i--) {
    const h = (rows[i].b - rows[i].a) * u;
    set(i, y - h, y);
    y -= h;
  }
  let i = m + 1;
  if (big) set(i++, at(1)[0], at(1)[1]);
  set(i++, R.bot - R.ih, R.bot);
  y = R.bot;
  for (; i < rows.length; i++) {
    const h = (rows[i].b - rows[i].a) * u;
    set(i, y, y + h);
    y += h;
  }
  return out;
}
/**
 * 街道版面的換算：同一條界線在上下兩排可能差一條對向車道，所以分「從上面那排看」（d −1）與「從下面那排看」（d 1）
 * @param {any} B @param {any} R @returns {(gy: number, d: number) => number}
 */
function tacRsStY(B, R) {
  const bs = tacRsStBands(B, R),
    H = B.L.GH,
    fl = B.traf.rd.fl;
  return (gy, d) => {
    const y = (fl ? H - gy : gy) + (fl ? -d : d) * 0.004,
      b = bs.find((o) => y <= o.b) || bs[bs.length - 1];
    return b.y0 + ((Math.max(b.a, Math.min(b.b, y)) - b.a) / (b.b - b.a)) * (b.y1 - b.y0);
  };
}

/** 空車道、人行道叫什麼 @param {any} B @param {any} n */
function tacRsStLaneN(B, n) {
  if (n.walk) return '人行道';
  if (n.kind === 'verge') return '護欄外';
  if (B.traf.rd.st > 5) return tacRsYdLaneN(B, n);
  if (B.traf.rd.st > 3) return ['路肩', '車道', '對向車道'][tacRsSlRow(B, n) - 1] || '車道';
  if (B.traf.rd.st === 3) return '巷道';
  const v = B.L.N.find((/** @type {any} */ o) => o.vid !== undefined);
  return v && Math.abs(v.gy - n.gy) > 0.05 ? '對向車道' : '車道';
}

/** 格子裡的車：路邊停放的與佔在車道上的，我方車輛不能停上去 @param {any} B @returns {{x: number, h: number, ln: number}[]} */
function tacRsStObst(B) {
  const rd = B.traf.rd;
  if (!rd.st) return [];
  if (rd.st > 3) return rd.st > 5 ? tacRsYdObst(B) : tacRsSlObst(B);
  const L = B.L,
    row = tacRsRows(L).filter((r) => r.k === 'curb')[rd.fl ? 1 : 0],
    /** @type {{x: number, h: number, ln: number}[]} */
    out = [];
  L.N.forEach((/** @type {any} */ n, /** @type {number} */ c) => {
    const l = n.vid !== undefined ? 0 : row && /^(car|scoot)$/.test(n.kind) && Math.abs(n.gy - row.a) < 0.05 ? -1 : 9;
    if (l < 9) out.push(tacRdWreckBase(B, { c, l }));
  });
  // 倒在路上的路樹、垂到路面的電線：起火那一側的路邊連同本向車道都不能停
  const o = B.L.N[B.oc];
  if (o && !rd.ps && ((o.kind === 'ftree' && !B.treeClr) || o.kind === 'wire'))
    for (const l of [-1, 0]) out.push({ ...tacRdWreckBase(B, { c: o.c, l }), h: TAC_RS_FALL });
  return out;
}

// ===== 停車位置 =====
/** 有水源時佔栓的那一側 @param {any} B */
const tacRsHydS = (B) => (B.hyd && B.sd[B.hyd.side] && B.sd[B.hyd.side].road ? B.hyd.side : '');
/**
 * 街道的自動停車：幫浦車停在自己進出的那一頭，其他車停在火場旁的對向車道或上游；救護車在下游
 * @param {any} B @param {Unit[]} us 還沒有位置的車
 */
function tacRsStAuto(B, us) {
  const rd = B.traf.rd,
    up = B.traf.up,
    Z = rd.Z,
    opp = (rd.opp > 0 && rd.oc) || rd.ln > 1, // 第二條可以停車的車道：對向，或隧道外的內側車道
    o = rd.ln > 1 ? 1 : opp ? rd.ln : 0,
    near = opp && !tacRsStBig(B) ? [[Z - 6, o], [Z - 17, o]] : [], // prettier-ignore
    upL = opp ? [[Z + 7, 0], [Z + 7, o], [Z + 18, o], [Z + 29, o]] : [[Z + 7, 0], [Z + 29, 0]], // prettier-ignore
    dnL = opp ? [[-Z - 7, o], [-Z - 18, o]] : [[-Z - 7, 0]]; // prettier-ignore
  // 對向車道留給警車
  if (rd.ps) {
    near.length = 0;
    upL.splice(0, 9, [Z + 7, 0], [Z + 30, 0], [Z + 41, 0], [Z + 72, 0]);
    dnL.splice(0, 9, [-Z - 45, 0], [-Z - 56, 0]);
  }
  // 已經停好、那一頭也對的車留在原地，後面才到的車補空位，不必每來一台就全部挪一次
  const end = (/** @type {Unit} */ u) => {
      const q = B.sq.find((/** @type {any} */ s) => s.u === u.id),
        s = q && q.ty === 'pump' ? (q.tmv > 0 ? q.tgt : q.tside) : '';
      return !s || s === up ? 1 : -1;
    },
    stay = us.filter((u) => {
      const p = rd.pos[u.id];
      return (
        p && !p.a && (isAmb(u) ? p.x < -Z && !p.ln : p.x > 0 === end(u) > 0 && p.x < Z + 50 && tacRdClosed(rd, p.ln))
      );
    }),
    used = stay.map((u) => rd.pos[u.id]);
  const take = (/** @type {number[][]} */ a) => {
    const p = a.find((e) => !used.some((k) => k.ln === e[1] && Math.abs(k.x - e[0]) < 9)) || a[a.length - 1];
    used.push({ x: p[0], ln: p[1], a: 0 });
    return p;
  };
  let id = stay.filter(isAmb).length;
  for (const u of us) {
    if (stay.includes(u)) continue;
    let p;
    if (isAmb(u)) p = [-Z - 14 - 13 * id++, 0];
    else if (end(u) < 0) p = take(dnL);
    else if (CODE[u.code].cap) p = take(upL);
    else p = take(near.concat(upL));
    rd.pos[u.id] = { x: p[0], ln: p[1], a: 0 };
  }
}
/**
 * 街道的小組從哪一頭進出：幫浦車由現場指揮安排時停在要去的那一頭，玩家拖曳過的跟著車走（停到消防栓那一頭就是佔水）
 * @param {any} B @param {any} q @param {TacRoadPos} p @param {string} s 車子現在停的那一頭 @returns {boolean} true 表示不改
 */
function tacRsStKeep(B, q, p, s) {
  if (q.ty === 'pump' && !p.man) return true;
  return !!tacCanSide(B, q, s);
}
/** 下令移到另一頭時，拖曳過的位置不再算數 @param {any} B @param {any} q @param {TacRoadPos} p */
function tacRsStFree(B, q, p) {
  if (q.tmv > 0 && p.man && q.tgt && (q.tgt === B.traf.up) !== p.x > 0) delete p.man;
}

// ===== 畫面 =====
/** 屋外水帶：從車尾拉到兩條車道中間，沿路中央到作業區邊緣再轉進去，不從停好的車上面過 @param {any} G @param {number[]} tp @param {number[]} out @param {number[]} d @param {number} o 並排錯開 */
function tacRsStHose(G, tp, out, d, o) {
  const R = G.rs,
    y = R.ly(0) + R.lw * (G.rd.opp ? 0.65 : 0.44) + o * 0.5,
    k = Math.min(10, Math.abs(d[0] - out[0]) / 3) * Math.sign(d[0] - out[0]);
  return [tp, out, [out[0] + k, y], [d[0] - k, y], d];
}
/** 靜態停放的民車畫在哪些車道列：上面那排 −1，下面那排用不會撞到的編號 @param {any} G @param {TacRoad} rd */
const tacRsPark = (G, rd) =>
  rd.st
    ? [
        [-1, G.ly(-1), 1],
        [rd.ln + rd.opp + 1, G.bot - G.ih / 2, rd.opp ? -1 : 1],
      ]
    : [[-1, G.ly(-1), 1]];

/** 街道的路面：兩側停車格、分向線、人行道與店面 @param {any} g @param {any} G @param {number} W @param {any} B @param {number} H */
function tacRsStPave(g, G, W, B, H) {
  const rd = B.traf.rd,
    s = G.v.s,
    shop = tacRsStBands(B, G).filter((b) => b.k === 'shop'),
    X = rdaAx(g, true, s),
    u = G.lw / tacRsStU(rd),
    al = rd.st === 3,
    org = G.sx(0),
    yb = G.bot - G.ih;
  X.rect(0, W, G.top, G.bot, '#2a2c2f');
  X.rect(0, W, G.top, G.top + G.lw, '#313438');
  X.rect(0, W, yb, G.bot, '#313438');
  if (!al) {
    // 停車格：車道側白線，隔一段一道
    const p = 6.5 * s * (s < 2 ? 3 : 1);
    for (const [y0, y1] of [
      [G.top + G.lw * 0.3, G.top + G.lw],
      [yb, G.bot - G.ih * 0.3],
    ]) {
      const e = y0 === yb ? yb : y1;
      X.rect(0, W, e - 0.8, e + 0.8, 'rgba(226,224,214,.6)');
      for (let x = ((org % p) + p) % p; x < W; x += p) X.rect(x, x + 1.2, y0, y1, 'rgba(226,224,214,.45)');
    }
    const yMid = G.ly(0) + G.lw / 2 + 0.15 * G.lw;
    for (const d of [-1.6, 1.6]) rdaLine(X, 0, W, yMid + d, RDA.yel, 0.1);
  } else for (const y of [G.top, G.bot]) rdaLine(X, 0, W, y, RDA.white, 0.1);
  // 路外：人行道與店面，巷弄直接是民宅
  const wk = al ? 0 : 0.3 * u,
    C = rdaAx(g, true, Math.max(5, Math.min(G.lw / 3.6, 8)));
  for (const [y, k] of [
    [G.top, -1],
    [G.bot, 1],
  ]) {
    const b = shop[k < 0 ? 0 : 1],
      d = b.y1 - b.y0,
      y2 = y + k * wk;
    if (wk) rdaWalk(C, 0, W, y, y2, rd.st === 2 ? 'plain' : 'brick');
    X.rect(0, W, y2, y2 + k * d, '#2b2925');
    // 店面後面的街廓
    const yo = y2 + k * d;
    X.rect(0, W, yo, yo + k * 1.3 * s, '#24231f');
    if (k < 0 ? yo > 1 : yo < H - 1)
      tacRsSide(g, k, [org, W, yo, H, s], [0, k < 0 ? 0 : yo, W, k < 0 ? yo : H - yo], (q) => {
        tacRsRoofs(q, org, W, yo + k * 1.2 * s, k < 0 ? 0 : H, s, 1);
      });
    if (s < TAC_RS_NEAR) continue;
    // 火場以外的鄰棟：和火場裡的店面同一種屋頂
    const face = k < 0 ? 's' : 'n',
      w = 9 * s,
      z = (B.L.GW * TAC_RD_M) / 2,
      n = Math.ceil(Math.max(Math.abs(G.mx(0)), Math.abs(G.mx(W))) / 9),
      M = Math.min(Math.max(5, TAC.vs || 8), (d - 6) / 11);
    for (let i = -n; i <= n; i++) {
      // 從火場兩端往外一棟接一棟
      if (!i) continue;
      const m = i > 0 ? z + (i - 0.5) * 9 : -z + (i + 0.5) * 9,
        x = G.sx(m) - w / 2;
      if (x > W || x + w < 0) continue;
      tacHistDrawRoofBuilding(g, x + 1, Math.min(y2, y2 + k * d) + 3, w - 2, d - 6, (i + 500) * 37 + (k > 0 ? 5 : 11), {
        ppm: M, face, kind: rd.st === 3 ? 'house' : 'apt', shops: rd.st === 1, awningSide: rd.st === 1 ? face : null, flat: 1,
      }); // prettier-ignore
    }
  }
}

/** 消防栓在道路上的位置（m） @param {any} B */
function tacRsHydX(B) {
  const s = tacRsHydS(B);
  return s ? (s === B.traf.up ? 1 : -1) * (B.traf.rd.Z + 12) : null;
}
/** 消防栓、供水管與名稱：栓在起火那一側的人行道，水帶接到停在同一頭的幫浦車 @param {any} g @param {any} inc @param {any} B @param {any} G @param {number} T */
function tacRsHydDraw(g, inc, B, G, T) {
  const m = B.traf.rd.st && (!tacNoFire(B) || (B.chem && !B.chem.nochem)) ? tacRsHydX(B) : null;
  if (m === null) return;
  const R = G.rs,
    VS = G.vs || 4,
    s = B.hyd.side,
    hAt = wspSrc(inc).at,
    ty = B.hyd.draft ? 'd' : hAt ? mapHydType(hAt[0], hAt[1]) : 'a',
    x = R.sx(m),
    y = R.top + (ty === 'a' ? -0.16 : ty === 'u' ? 0.2 : -0.1) * R.lw,
    sup = B.sq.find((/** @type {any} */ q) => q.ty === 'pump' && q.tside === s && !q.tmv),
    tv = sup && TAC.tv && TAC.tv[sup.u],
    use = !!tv && tv.ar >= 1 && !(tacRdAt(B.traf.rd, sup.u) || { mv: 0 }).mv,
    outs = ty === 'd' ? [[x, y]] : mapHydOuts(ty, x, y, 0, VS * 1.25, use);
  if (ty === 'd') {
    g.fillStyle = '#2563eb';
    g.beginPath();
    g.arc(x, y, 8, 0, TAU);
    g.fill();
    g.fillStyle = '#fff';
    g.font = '600 9px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('吸', x, y);
  } else {
    mapHydCurbLine(g, x, R.top, { ax: 1 }, VS, ty === 'a' ? '#dc2626' : '#facc15');
    if (ty === 'a') mapHydAbove(g, x, y, VS * 1.25, 0);
    else mapHydUnder(g, x, y, VS * 1.25, 0, use);
  }
  if (use) {
    // 沿路緣拉到佔水車旁邊，接在靠消防栓那一側的側後方進水口
    const at = TAC.tp[sup.u],
      r0 = tacVehRear(sup.u, at, 0, 10),
      rx = r0.out[0] - r0.p[0],
      ry = r0.out[1] - r0.p[1],
      sd = (x - r0.p[0]) * -ry + (y - r0.p[1]) * rx >= 0 ? 1 : -1,
      rr = tacVehRear(sup.u, at, sd * tv.wid * 0.36, 10),
      ob = mapHydPickOut(outs, rr.out[0], rr.out[1]),
      yc = R.top + R.lw * 0.97;
    g.strokeStyle = 'rgba(125,179,232,.85)';
    g.lineWidth = 4;
    g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(ob[0], ob[1]);
    g.lineTo(ob[0], yc);
    g.lineTo(rr.out[0], yc);
    g.lineTo(rr.out[0], rr.out[1]);
    g.lineTo(rr.p[0], rr.p[1]);
    g.stroke();
    g.lineCap = 'butt';
    g.lineJoin = 'miter';
    g.fillStyle = WCOL.coupling;
    g.beginPath();
    g.arc(ob[0], ob[1], 2.2, 0, TAU);
    g.fill();
    hoseIntake(g, rr.p[0], rr.p[1], 2.7);
  }
  const tx = tacHydN(B) + ' ' + B.hyd.d + 'm' + (sup ? '' : B.hyd.draft ? '（未吸水）' : '（未佔水）');
  g.font = '600 10px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const w = g.measureText(tx).width + 8,
    ly = y - Math.max(16, VS * 1.6);
  g.fillStyle = 'rgba(18,18,16,.8)';
  g.fillRect(x - w / 2, ly - 7, w, 14);
  g.fillStyle = sup ? '#7db3e8' : '#ff8a80';
  g.fillText(tx, x, ly);
}
