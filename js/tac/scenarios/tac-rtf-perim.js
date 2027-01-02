// 戰術指揮：高危 RTF 外圍部署繪製（封鎖線、三角錐、警車停放規劃與畫面外車輛提示）
// 由 tacRtfOverlay（tac-rtf-draw.js）呼叫；本檔只讀取 B.rtf 繪圖
'use strict';
/** 封鎖線：黃黑警戒膠帶繞現場一圈 @param {any} g @param {any} G @param {number} T */
function tacRtfTape(g, G, T) {
  // 1) 封鎖線（黃黑警戒膠帶，柱間微垂並隨風擺動）
  const m = 14,
    x0 = G.bx - m,
    y0 = G.by - m,
    x1 = G.bx + G.bw + m,
    y1 = G.by + G.bh + m;
  const posts = [
    [x0, y0],
    [(x0 + x1) / 2, y0],
    [x1, y0],
    [x1, (y0 + y1) / 2],
    [x1, y1],
    [(x0 + x1) / 2, y1],
    [x0, y1],
    [x0, (y0 + y1) / 2],
  ];
  const tape = (dash, off, col, w) => {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.setLineDash(dash);
    g.lineDashOffset = off;
    g.beginPath();
    for (let i = 0; i < posts.length; i++) {
      const a = posts[i],
        b = posts[(i + 1) % posts.length],
        sag = 2 + Math.sin(T * 1.8 + i) * 1.2;
      const nx = -(b[1] - a[1]),
        ny = b[0] - a[0],
        l = Math.hypot(nx, ny) || 1;
      if (i === 0) g.moveTo(a[0], a[1]);
      g.quadraticCurveTo((a[0] + b[0]) / 2 + (nx / l) * sag, (a[1] + b[1]) / 2 + (ny / l) * sag, b[0], b[1]);
    }
    g.stroke();
  };
  tape([], 0, '#facc15', 3.2);
  tape([5, 7], 0, '#111827', 3.2);
  g.setLineDash([]);
  for (const [px, py] of posts) {
    g.fillStyle = '#e5e7eb';
    g.beginPath();
    g.arc(px, py, 2.6, 0, TAU);
    g.fill();
    g.fillStyle = '#111827';
    g.beginPath();
    g.arc(px, py, 1.2, 0, TAU);
    g.fill();
  }
  g.fillStyle = 'rgba(17,24,39,.85)';
  g.font = '700 8px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const tl = '警戒線　禁止進入',
    tw = g.measureText(tl).width + 8;
  for (const [lx, ly] of [
    [(x0 + x1) / 2 - 60, y0],
    [(x0 + x1) / 2 + 60, y1],
  ]) {
    g.fillStyle = '#facc15';
    g.fillRect(lx - tw / 2, ly - 5.5, tw, 11);
    g.fillStyle = '#111827';
    g.fillText(tl, lx, ly);
  }
}
/** 道路兩端的三角錐與交管員警 @param {any} g @param {any} B @param {any} bd @param {any} seg @param {string[]} roadSides @param {number} ur @param {number} T */
function tacRtfRoadEnds(g, B, bd, seg, roadSides, ur, T) {
  // 2) 道路兩端：三角錐管制＋交管員警（揮動指揮棒）
  for (const s of roadSides) {
    const [A, Z] = seg[s],
      b = bd[s],
      hz = s === 'n' || s === 's';
    for (const [end, dir] of [
      [A + 10, 1],
      [Z - 10, -1],
    ]) {
      for (let j = 0; j < 4; j++) {
        const w = hz ? b[3] : b[2],
          o = w * (0.18 + j * 0.2);
        const cx = hz ? end : b[0] + o,
          cy = hz ? b[1] + o : end;
        g.fillStyle = '#f97316';
        g.beginPath();
        g.arc(cx, cy, 3.2, 0, TAU);
        g.fill();
        g.strokeStyle = '#fff';
        g.lineWidth = 1;
        g.beginPath();
        g.arc(cx, cy, 1.8, 0, TAU);
        g.stroke();
      }
      const ox = hz ? end + dir * 12 : b[0] + (hz ? 0 : b[2] * 0.5),
        oy = hz ? b[1] + b[3] * 0.5 : end + dir * 12;
      const fa = hz ? (dir > 0 ? Math.PI : 0) : dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      g.save();
      g.translate(ox, oy);
      g.rotate(fa);
      tacRtfOfficer(g, 'patrol', ur * 0.95, {
        id: 60 + roadSides.indexOf(s) * 2 + (dir > 0 ? 1 : 0),
        viz: 1,
        step: 0,
        gun: null,
      });
      const wv = Math.sin(T * 4) * 0.7;
      g.strokeStyle = 'rgba(251,146,60,.95)';
      g.lineWidth = 2.2;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(ur * 0.8, ur * 0.7);
      g.lineTo(ur * 0.8 + Math.cos(wv) * ur * 2.2, ur * 0.7 + Math.sin(wv) * ur * 2.2);
      g.stroke();
      g.lineCap = 'butt';
      g.restore();
    }
  }
}
// ===== 外圍部署：黃黑警戒膠帶封鎖線、三角錐、警車（車門開啟＋車門後掩蔽警戒）、霹靂／NPASOG 特勤車、交管員警 =====
function tacRtfDrawPerimeter(g, G, B, R, T) {
  const bd = G.band,
    ur = tacPR(G.t);
  const flash = Math.floor(tacLightClock() * 6) % 2;
  const bcx = G.bx + G.bw / 2,
    bcy = G.by + G.bh / 2;
  g.save();
  if (G.rs) tacRsTape(g, G, T);
  else tacRtfTape(g, G, T);
  const roadSides = TAC_SIDES.filter((s) => B.sd[s] && B.sd[s].road);
  if (!roadSides.length) {
    g.restore();
    return;
  }
  const seg = tacBandSeg(bd);
  if (!G.rs) tacRtfRoadEnds(g, B, bd, seg, roadSides, ur, T);
  // 3) 各警組的車輛：固定車位（不重疊），裝甲越重越靠近現場；車位不足時，裝甲較輕的車輛移到畫面外
  const PL = tacRtfPerimPlan(G, B, R, roadSides, seg);
  for (const it of PL.on) {
    const p = it.p,
      van = p.tier !== 'patrol',
      len = it.len,
      wid = it.wid,
      i = p.id;
    // 車位換手（裝甲車到場後警車讓位）時平滑移動；初次到場從道路端駛入（約 1.5 秒遊戲時間，減速停車）
    const ar = Math.min(1, Math.max(0, (S.t - (p.arrT || -99)) / 1.5)),
      ease = 1 - Math.pow(1 - ar, 3);
    if (!G.rs && (p.pkx === undefined || p.pkS !== it.s)) {
      const hz = it.s === 'n' || it.s === 's',
        now = p.pkx === undefined && ar >= 1,
        e = i % 2 ? seg[it.s][1] + len : seg[it.s][0] - len;
      // 打開畫面時就在場、或已經到場一陣子的，直接停在車位上
      const on = now || tacHere(p);
      if (TAC.here) TAC.here.delete(p);
      p.pkx = hz && !on ? e : it.x;
      p.pky = hz || on ? it.y : e;
      p.pkS = it.s;
    }
    const kk = ar < 1 ? ease * 0.25 + 0.02 : 0.12;
    p.pkx += (it.x - p.pkx) * kk;
    p.pky += (it.y - p.pky) * kk;
    const cx = p.pkx,
      cy = p.pky,
      rot = it.rot,
      parked = Math.hypot(it.x - cx, it.y - cy) < 2;
    // 建物在車的哪一側（+1：車輛右側）
    const toB = [bcx - cx, bcy - cy],
      rx = -Math.sin(rot),
      ry = Math.cos(rot),
      bSide = toB[0] * rx + toB[1] * ry > 0 ? 1 : -1;
    g.save();
    g.translate(cx, cy);
    g.rotate(rot);
    if (p.tier === 'aladder') tacRtfLadTruck(g, len, wid, flash, T, S.t - (p.arrT || 0) > 4);
    else tacRtfCar(g, p.tier, len, wid, flash, parked ? bSide : 0, p.id, T, p.hmmwv, bSide);
    g.restore();
    if (!parked || p.tier === 'aladder') continue;
    // 4) 車旁戒護：員警蹲在開啟的車門後持槍警戒；特勤／步兵／後備留一名隊員於車旁持步槍警戒
    const isMil = p.tier === 'marine' || p.tier === 'infantry' || p.tier === 'reserve';
    const ga = Math.atan2(bcy - cy, bcx - cx) + Math.sin(T * 1.2 + i) * 0.12;
    const dx = van ? -len * 0.05 : len * 0.02,
      dy = bSide * (wid * 0.5 + (van ? ur * 1.8 : wid * 0.32)); // 員警蹲在開啟車門與車身之間
    const gx = cx + dx * Math.cos(rot) - dy * Math.sin(rot),
      gy = cy + dx * Math.sin(rot) + dy * Math.cos(rot);
    g.save();
    g.translate(gx, gy);
    g.rotate(ga);
    tacRtfOfficer(g, van ? p.tier : 'patrol', ur, {
      kneel: !van || isMil ? 1 : 0,
      gun: R.mode === 'fist' ? 'baton' : van ? (R.mode === 'brawl' ? 'baton' : 'rifle') : 'pistol',
      light: false,
      bv: van && tacRtfIsBrawl(R.mode),
      cbrn: !!R.terror,
    });
    g.restore();
  }
  for (const p of PL.off) {
    p.pkx = undefined;
    if (TAC.here) TAC.here.delete(p); // 之後排到車位才開進來
  }
  // 畫面外的警用／軍用車輛：在第一條道路末端（車位之外）標示數量與車種
  if (PL.off.length) {
    const s = roadSides[0],
      b = bd[s],
      hz = s === 'n' || s === 's',
      [, Z] = seg[s];
    const cnt = {};
    for (const p of PL.off) cnt[p.tier] = (cnt[p.tier] || 0) + 1;
    const l1 = '🚓 畫面外 ' + PL.off.length + ' 輛',
      l2 = Object.keys(cnt)
        .map(
          (k) =>
            (({
              patrol: '巡邏',
              swat: '霹靂',
              npasog: '裝甲',
              infantry: '步兵悍馬',
              reserve: '後備悍馬',
              marine: '悍馬',
              aladder: '攻堅梯車',
            })[k] || k) + cnt[k],
        )
        .join(' ');
    g.font = '700 8.5px ' + FONT;
    const w1 = g.measureText(l1).width;
    g.font = '600 7.5px ' + FONT;
    const tw = Math.max(w1, g.measureText(l2).width) + 8;
    const lx = hz ? Z - tw - 6 : b[0] + b[2] / 2 - tw / 2,
      ly = hz ? b[1] + b[3] / 2 - 11 : Z - 30;
    g.fillStyle = 'rgba(15,23,42,.88)';
    scRR(g, lx, ly, tw, 22, 3);
    g.fill();
    g.strokeStyle = 'rgba(96,165,250,.7)';
    g.lineWidth = 0.8;
    g.stroke();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#bfdbfe';
    g.font = '700 8.5px ' + FONT;
    g.fillText(l1, lx + tw / 2, ly + 6.5);
    g.fillStyle = '#93c5fd';
    g.font = '600 7.5px ' + FONT;
    g.fillText(l2, lx + tw / 2, ly + 16);
  }
  // 5) 冷區消防／救護集結點（消防車輛停於畫面外）
  {
    const cr = G.rs ? null : tacCorners(G, B.arr)[0];
    if (cr) {
      g.fillStyle = 'rgba(234,179,8,.14)';
      g.fillRect(cr[0] + 3, cr[1] + 3, cr[2] - 6, cr[3] - 6);
      g.strokeStyle = 'rgba(250,204,21,.7)';
      g.lineWidth = 1.4;
      g.setLineDash([4, 3]);
      g.strokeRect(cr[0] + 3, cr[1] + 3, cr[2] - 6, cr[3] - 6);
      g.setLineDash([]);
      g.fillStyle = '#fde047';
      g.font = '700 9px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.fillText('🚒 冷區集結點', cr[0] + cr[2] / 2, cr[1] + 5);
      g.fillStyle = 'rgba(254,240,138,.8)';
      g.font = '500 8px ' + FONT;
      g.fillText('消防車停畫面外', cr[0] + cr[2] / 2, cr[1] + 16);
    }
  }
  g.restore();
}

// 外圍警用／軍用車輛停車規劃：每條道路依車道寬切出固定車位（等間距、不重疊），車位依「離建物中心遠近」排序；
// 車輛依裝甲等級（陸戰悍馬＞步兵悍馬／維安裝甲車＞後備悍馬／霹靂廂型車＞巡邏車）再依到場先後分配，排不下的移到畫面外
const TAC_POL_ARMOR = { aladder: 5, marine: 4, infantry: 3, npasog: 3, reserve: 2, swat: 2, patrol: 1 };
const TAC_POL_VD = {
  patrol: [5, 2],
  swat: [6, 2.3],
  npasog: [6.2, 2.6],
  infantry: [4.9, 2.3],
  reserve: [4.9, 2.3],
  marine: [4.9, 2.3],
  aladder: [8.2, 2.5],
}; // 實車長寬（公尺）
function tacRtfPerimPlan(G, B, R, roadSides, seg) {
  const bd = G.band,
    VS = G.vs || 8,
    bcx = G.bx + G.bw / 2,
    bcy = G.by + G.bh / 2,
    pitch = 6.2 * VS + 10,
    laneW = 2.6 * VS + 5,
    slots = [];
  for (const s of roadSides) {
    const [A, Z] = seg[s],
      b = bd[s],
      hz = s === 'n' || s === 's',
      bw = hz ? b[3] : b[2];
    const a0 = A + 30,
      a1 = Z - (s === roadSides[0] ? (hz ? 100 : 58) : 30),
      n = Math.max(0, Math.floor((a1 - a0) / pitch)),
      rows = Math.max(1, Math.min(2, Math.floor((bw - 4) / laneW)));
    if (!n) continue;
    const pad = (a1 - a0 - n * pitch) / 2,
      ctr = hz ? bcx : bcy;
    // 靠建物那一側的車道為第 0 排
    const near = s === 'n' ? b[1] + b[3] : s === 's' ? b[1] : s === 'w' ? b[0] + b[2] : b[0],
      dir = s === 'n' || s === 'w' ? -1 : 1;
    for (let r = 0; r < rows; r++)
      for (let k = 0; k < n; k++) {
        const along = a0 + pad + (k + 0.5) * pitch,
          off = near + dir * (laneW * (r + 0.5) + 2);
        slots.push({ s, r, k, x: hz ? along : off, y: hz ? off : along, d: Math.abs(along - ctr) + r * 1e4 });
      }
  }
  slots.sort((a, b) => a.d - b.d);
  // 攻堅梯車到場後跟警車一起停外圍（排在最靠近現場的車位）
  const lv = R.hz && R.hz.lad && R.hz.lad.veh;
  const ord = (lv ? R.pol.concat([lv]) : R.pol.slice()).sort(
    (a, b) => (TAC_POL_ARMOR[b.tier] || 1) - (TAC_POL_ARMOR[a.tier] || 1) || a.id - b.id,
  );
  if (G.rs) return tacRsRtfCars(G, B, ord);
  const on = [],
    off = [];
  ord.forEach((p, i) => {
    const sl = slots[i];
    if (!sl) {
      off.push(p);
      return;
    }
    const VD = TAC_POL_VD[p.tier] || TAC_POL_VD.patrol,
      hz = sl.s === 'n' || sl.s === 's';
    on.push({
      p,
      s: sl.s,
      x: sl.x,
      y: sl.y,
      len: VD[0] * VS,
      wid: VD[1] * VS,
      rot: hz ? (p.id % 2 ? Math.PI : 0) : p.id % 2 ? -Math.PI / 2 : Math.PI / 2,
    });
  });
  return { on, off };
}
