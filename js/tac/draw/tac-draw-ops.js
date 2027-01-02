// 戰術指揮繪製：車輛旁作業動畫
// (1) 停車整裝：器材箱捲門拉開，隊員在車側取器材、背氣瓶、戴面罩
// (2) 佈線出水：機關員在車尾幫浦操作面板前操作，面板儀表燈亮、引擎排氣
// (3) 充填換瓶：器材箱打開取備用瓶
'use strict';
// 會開器材箱的車種外型
const TAC_CMP_ST = { pump: 1, rescue: 1, tank: 1, hazmat: 1, fan: 1, aerial: 1, platform: 1 };
// 車輛位置與朝向（tacDrawVehicles 每幀寫入 TAC.tv）：bs 為建物方向在車輛座標系（車頭 +x）中的 y 符號
const TAC_BS = { n: -1, s: 1, w: 1, e: -1 };
// 整裝側：預設在建物那一側；那一側緊鄰別台車（例如救護車並排停）就改到另一側，隊員才不會疊在別台車上
function tacGearSides(cars) {
  const lat = (a, b) => (a.vert ? b.x - a.x : -(b.y - a.y)),
    lon = (a, b) => (a.vert ? -(b.y - a.y) : -(b.x - a.x));
  const busy = (a, sg) =>
    cars.some(
      (b) =>
        b !== a &&
        !b.ghost &&
        Math.sign(lat(a, b)) === sg &&
        Math.abs(lat(a, b)) < (a.wid + b.wid) / 2 + 16 &&
        Math.abs(lon(a, b)) < (a.len + b.len) / 2,
    );
  for (const a of cars) {
    const bs = TAC_BS[a.s] || 1;
    a.gs = busy(a, bs) && !busy(a, -bs) ? -bs : bs;
  }
}
function tacVehFrame(v) {
  // rot：道路現場的車可以斜停，照實際角度；其餘車頭一律朝上或朝左
  const rot = v.rot !== undefined,
    ax = rot ? Math.cos(v.rot) : v.vert ? 0 : -1,
    ay = rot ? Math.sin(v.rot) : v.vert ? -1 : 0,
    sx = rot ? -ay : v.vert ? 1 : 0,
    sy = rot ? ax : v.vert ? 0 : -1,
    bs = v.gs || TAC_BS[v.s] || 1;
  return {
    x: v.x,
    y: v.y,
    len: v.len,
    wid: v.wid,
    ax,
    ay,
    sx,
    sy,
    bs,
    // 車輛座標 (fx,fy) → 畫面座標
    at: (fx, fy) => [v.x + ax * fx + sx * fy, v.y + ay * fx + sy * fy],
    ang: Math.atan2(ay, ax),
  };
}
// 小組是否在車旁整裝（尚未整裝完成、還沒入室）
const tacGearing = (B, q) => !tacIn(q) && (!tacReady(q) || tacKitNeed(q)) && q.f < 0 && !q.epa && q.ty !== 'robot';
// 整裝進度 0~1
function tacGearP(B, q) {
  if (!Number.isFinite(q.rdy)) return 1;
  const fb = Math.max(1, tacDressN(B, q) + (q.off ? Math.min(8, (q.offD || 18) / (B.st.stage ? 18 : 12)) : 0));
  const dur = Math.max(1, Number.isFinite(q.rdyDur) && q.rdyDur > 0 ? q.rdyDur : fb);
  return Math.max(0, Math.min(1, 1 - (q.rdy - S.t) / dur));
}
// 車輛駛入與下車的時間（遊戲秒）：t0 開始駛入、arr 駛入多久、out 停妥後全員下車多久。
// 從小組報到（開始整裝）起算：分梯報到的車早就到了外圍，用到場時間算會直接出現在車位上，看不到駛入與下車
// 打開畫面時就在場的不重播（tac-seen.js）
function tacAlightTime(u, q) {
  if (tacHereU(u)) return { t0: -1e9, arr: 1.5, out: 1.5 };
  if (q && Number.isFinite(q.rdy) && q.rdyDur > 0) {
    const len = tacAlightLen(q.rdyDur),
      arr = Math.min(1.5, len * 0.5);
    return { t0: Math.max(q.rdy - q.rdyDur, u && Number.isFinite(u.at) ? u.at : -99), arr, out: (len - arr) * 0.85 };
  }
  return { t0: (u && u.at) ?? -99, arr: 1.5, out: 1.5 };
}
// 第 i 名隊員的下車進度：0 還在車上、1 已走到定位；依序下車，不會同時冒出來
function tacAlightP(u, q, i, n) {
  const o = tacAlightTime(u, q),
    p = (S.t - o.t0 - o.arr) / o.out;
  return Math.max(0, Math.min(1, p * (1 + 0.25 * (n - 1)) - 0.25 * i));
}
// 沿折線走到 e（0～1）的位置與行進方向
function tacPathAt(pts, e) {
  const sl = pts.slice(1).map((b, k) => Math.hypot(b[0] - pts[k][0], b[1] - pts[k][1]));
  let d = e * sl.reduce((a, b) => a + b, 0),
    k = 0;
  while (k < sl.length - 1 && d > sl[k]) d -= sl[k++];
  const a = pts[k],
    b = pts[k + 1],
    r = sl[k] > 0 ? Math.min(1, d / sl[k]) : 1;
  return { x: a[0] + (b[0] - a[0]) * r, y: a[1] + (b[1] - a[1]) * r, a: Math.atan2(b[1] - a[1], b[0] - a[0]) };
}
// 駕駛艙前後門在車長方向的位置（車輛座標系，車頭 +x）
function tacCabDoors(L, W) {
  const hl = L / 2,
    cab = Math.min(L * 0.24, W * 1.15);
  return [hl - cab * 0.45, hl - cab * 0.95];
}
// 整裝時沒有車在畫面上的小組（車停在畫面外、徒步趕來的義消）：以小組位置 p 當成車側，照樣走進來、著裝
function tacGearCar(q, p, fr) {
  const v = TAC.tv && TAC.tv[q.u];
  if (v || !p || !(q.off || q.vol)) return v || null;
  const s = q.tside || q.side,
    w = { x: 0, y: 0, vert: s === 'w' || s === 'e', s, len: fr * 14, wid: 0, gs: 0, ar: 1, foot: 1 },
    o = tacVehFrame(w).at(-w.len * 0.12, (TAC_BS[s] || 1) * fr * 1.6);
  w.x = p[0] - o[0];
  w.y = p[1] - o[1];
  return w;
}
// 車上幫浦是否運轉（有水線由此車供水、或佔用消防栓供水）
function tacPumping(B, u) {
  if (!CODE[u.code] || !CODE[u.code].cap) return false;
  if (B.sq.some((q) => q.line && q.lu === u.id && !q.down)) return true;
  return !!(
    B.hyd &&
    B.sq.some((q) => q.u === u.id && q.ty === 'pump' && q.tside === B.hyd.side && !q.tmv && B.sq.some((y) => y.line))
  );
}
/** 拖艇的車，前後車門在車長方向的位置：小型消防車是駕駛艙，警備車與越野車的車門在車身中段 @param {any} u @param {number} L @param {number} W */
const tacTowDoors = (u, L, W) => (u.code === '16' ? tacCabDoors(L, W) : [L * 0.07, -L * 0.13]);
// 小組整裝時在車側的中心位置（tacSqPos 用）
function tacGearCtr(q, fr) {
  const v = TAC.tv && TAC.tv[q.u];
  if (!v) return null;
  const F = tacVehFrame(v);
  return F.at(-v.len * 0.12, F.bs * (v.wid / 2 + fr * 1.8));
}
// 目前整裝／佈線準備的步驟（含動畫鍵 k 與本步進度 sp）
function tacGearStep(B, q) {
  if (!tacReady(q)) {
    if (!Number.isFinite(q.rdy)) return null;
    const dur = Math.max(1, Number.isFinite(q.rdyDur) && q.rdyDur > 0 ? q.rdyDur : 1);
    return tacDressStep(B, q, tacGearP(B, q) * dur, dur);
  }
  return tacKitNeed(q) ? tacKitProg(B, q) : null;
}
// 救護組各取器材步驟對應的隨身器材（0 急救包、1 AED／監視器、2 氧氣瓶、3 長背板）
const TAC_EMS_KIT = { bag: 0, aed: 1, o2: 2, board: 3 };
// 整裝中的第 i 名隊員：位置、朝向、動作（依目前步驟：下車清點、開側門、背氣瓶、戴面罩、交 passkey、取器材、拿水帶…）
function tacGearMember(B, q, i, n, fr, T, p) {
  const v = tacGearCar(q, p, fr);
  if (!v) return null;
  const F = tacVehFrame(v),
    st = tacGearStep(B, q),
    k = st ? st.k : 'mask',
    sp = st ? st.sp : 1,
    seed = tacUidN(q.u),
    isEms = q.ty === 'ems' || q.ty === 'med',
    scbaCase = !isEms && tacDressScba(B);
  const along = -v.len * 0.12 + (i - (n - 1) / 2) * Math.min(v.len * 0.2, fr * 3.2),
    lat = F.bs * (v.wid / 2 + fr * 1.6);
  // 每名隊員錯開一點，不會整組同步
  const u = Math.max(0, Math.min(1, sp * 1.35 - (i / Math.max(1, n)) * 0.35));
  const ph = (T * 0.35 + i * 0.37 + seed * 0.13) % 1;
  const toTruck = F.ang + (F.bs > 0 ? -Math.PI / 2 : Math.PI / 2),
    away = toTruck + Math.PI,
    rear = F.ang + Math.PI;
  const out = (al, la, a, o) => {
    const [x, y] = F.at(al, la);
    return Object.assign({ x, y, a, act: '', pose: '', scba: false, cyl: null }, o || {});
  };
  // 背氣瓶之後的步驟都已背上 SCBA
  const order = st ? tacGearOrder(B, q) : null;
  const geared = scbaCase && (!order || order.after('back', st));
  const wob = Math.sin(ph * TAU * 2) * fr * 0.3;
  // 車還在駛入：隊員在車上
  if (v.ar !== undefined && v.ar < 1) return { hide: 1 };
  const slot = F.at(along, lat),
    boat = q.ty === 'boat',
    car = boat ? tacBoatCar(q) : null;
  if (car && (car.ar ?? 1) < 1) return { hide: 1 };
  if (v.foot) {
    // 從畫面外沿道路走進來，到定位後才開始著裝
    const e =
      k === 'walk' || (q.vol && k === 'muster' && !tacHere(q.u))
        ? Math.max(0, Math.min(1, sp * (1 + 0.12 * (n - 1)) - 0.12 * i))
        : 1;
    if (e < 1) {
      const far = v.vert ? [slot[0], slot[1] + fr * 24] : [slot[0] + fr * 24, slot[1]],
        w = tacPathAt([far, slot], e);
      return { x: w.x, y: w.y, a: w.a, act: '', pose: '', scba: false, cyl: null, step: Math.sin(T * 9 + i * 1.7) };
    }
  } else if (!tacReady(q)) {
    // 由駕駛艙門依序下車，沿車側走到定位
    const e = tacAlightP(findUnit(q.u), q, i, n);
    if (e <= 0) return { hide: 1 };
    if (e < 1 && boat) {
      // 救生艇的人坐在拖車上：從拖車的車門下來，沿車側走到艇旁；外縣市的艇沒有畫出拖車，由道路那頭走來
      let pts = [v.vert ? [slot[0], slot[1] + fr * 14] : [slot[0] + fr * 14, slot[1]], slot];
      if (car) {
        const C = tacVehFrame(car),
          bs = car.s === v.s ? F.bs : C.bs,
          dx = tacTowDoors(findUnit((findUnit(q.u) || {}).towId), car.len, car.wid)[i % 2];
        pts = [C.at(dx, bs * car.wid * 0.42), C.at(dx, bs * (car.wid / 2 + fr * 1.6)), slot];
      }
      const w = tacPathAt(pts, e);
      return { x: w.x, y: w.y, a: w.a, act: '', pose: '', scba: false, cyl: null, step: Math.sin(T * 9 + i * 1.7) };
    }
    if (e < 1) {
      const dx = tacCabDoors(v.len, v.wid)[i % 2],
        w = tacPathAt([F.at(dx, F.bs * v.wid * 0.42), F.at(dx, lat), slot], e);
      return { x: w.x, y: w.y, a: w.a, act: '', pose: '', scba: false, cyl: null, step: Math.sin(T * 9 + i * 1.7) };
    }
  }
  if (k === 'muster' || k === 'walk') {
    // 車側列隊；隊長站到隊伍外側面向隊員清點
    if (i === 0) return out(along, lat, toTruck, { act: 'radio' });
    return out(along, lat, away);
  }
  if (isEms) {
    // 救護組：輪流到後艙取器材，取到的器材一直帶在身上
    const kits = tacDressSteps(B, q)
      .map((x) => (x ? x[3] : ''))
      .filter(Boolean)
      .filter((x) => TAC_EMS_KIT[x] !== undefined);
    const cur = kits.indexOf(k);
    let kit = -1;
    for (let j = 0; j < kits.length; j++)
      if (j % n === i && (j < cur || cur < 0 || (j === cur && u > 0.55))) kit = TAC_EMS_KIT[kits[j]];
    if (cur >= 0 && cur % n === i && u <= 0.55) return out(-v.len * 0.45, lat * 0.9, rear, { pose: 'hands', kit: -1 }); // 在後艙門前取器材
    return out(along + (cur % n === i ? wob : 0), lat, away, { kit, act: i === 0 && kit < 0 ? 'radio' : '' });
  }
  if (k === 'open') {
    if (i === 0) return out(along, lat + F.bs * fr * 0.8, away, { act: 'radio', cyl: null });
    return out(along, lat - F.bs * fr * 0.3, toTruck, { pose: 'hands' }); // 拉開器材箱捲門
  }
  if (k === 'back') {
    // 先蹲下抓背架，再甩上背
    if (u < 0.5)
      return out(along, lat, toTruck, {
        pose: 'hands',
        cyl: F.at(along + fr * 0.9, F.bs * (v.wid / 2 + fr * 0.6)),
      });
    return out(along, lat, away, { act: 'dress', scba: true });
  }
  if (k === 'mask') return out(along, lat, away, { act: u < 0.7 ? 'mask' : 'dress', scba: geared || scbaCase });
  if (k === 'helm') return out(along, lat, away, { act: 'dress' });
  if (k === 'pass') {
    // 小隊長走向入口管制交 passkey，隊員互相檢查背架
    if (i === 0) return out(along, lat + F.bs * fr * (1 + u * 2.6), away, { act: 'radio', scba: geared });
    return out(along, lat, i % 2 ? toTruck + 0.6 : away, { act: 'dress', scba: geared });
  }
  if (k === 'outrig') {
    // 雲梯車放下四角外伸支撐腳
    const cx = i % 2 ? v.len * 0.32 : -v.len * 0.36;
    return out(cx, lat - F.bs * fr * 0.4, toTruck, { pose: 'hands', scba: geared });
  }
  if (k === 'tool' || k === 'detect') {
    // 前兩名到器材箱取器材，取出後拿在手上；其餘協助搬運
    const TL =
      q.ty === 'resc' && !q.usar ? ['cutter', 'spread'] : k === 'detect' ? ['detect', 'detect'] : ['tool', 'tool'];
    if (i < 2) {
      if (u < 0.5) return out(along, lat - F.bs * fr * 0.3, toTruck, { pose: 'hands', scba: geared });
      return out(along, lat, away, { act: TL[i], scba: geared });
    }
    return out(along + wob, lat, away, { pose: 'carry', scba: geared });
  }
  if (k === 'check') return out(along, lat, away, { act: i === 0 ? 'radio' : 'dress', scba: geared });
  // 佈線準備：隊長拿瞄子、其餘扛水帶；機關員到車尾幫浦出水口接水帶
  if (k === 'hose') {
    if (u < 0.45) return out(along, lat - F.bs * fr * 0.3, toTruck, { pose: 'hands', scba: true });
    return out(along, lat, away, { act: i === 0 ? 'nozzle' : 'hose', scba: true });
  }
  if (k === 'tic') return out(along, lat, away, { act: i === 0 ? 'search' : 'hose', scba: true });
  if (k === 'conn') {
    if (i === n - 1) return out(-v.len * 0.42, lat * 0.85, toTruck, { pose: 'hands', scba: true });
    return out(along, lat, away, { act: i === 0 ? 'nozzle' : 'hose', scba: true });
  }
  return out(along, lat, away, { act: ph < 0.5 ? 'mask' : 'dress', scba: scbaCase });
}
// 步驟先後（判斷某步驟是否已做完）
function tacGearOrder(B, q) {
  const ks = tacDressSteps(B, q)
    .map((x) => (x ? x[3] : ''))
    .filter(Boolean);
  return {
    /** @param {string} key */
    after: (key, st) => {
      if (!tacReady(q)) {
        const a = ks.indexOf(key),
          c = ks.indexOf(st.k);
        return a >= 0 && c > a;
      }
      return true;
    },
  };
}
// 地上的空氣呼吸器（黃色氣瓶＋黑色背架）
function tacScbaProp(g, x, y, r, a, lv = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.fillRect(-r * 0.9 + 1, -r * 0.32 + 1, r * 1.8, r * 0.64);
  g.fillStyle = '#1f2328';
  g.fillRect(-r * 0.95, -r * 0.36, r * 1.9, r * 0.72);
  const [col, ring] = TAC_CYL_COL[lv] || TAC_CYL_COL[0];
  g.fillStyle = col;
  scRR(g, -r * 0.85, -r * 0.26, r * 1.6, r * 0.52, r * 0.25);
  g.fill();
  g.fillStyle = ring;
  g.fillRect(-r * 0.45, -r * 0.26, r * 0.12, r * 0.52);
  if (lv === 2) g.fillRect(-r * 0.2, -r * 0.26, r * 0.12, r * 0.52);
  g.fillStyle = '#9ca3af';
  g.fillRect(r * 0.75, -r * 0.12, r * 0.25, r * 0.24);
  g.restore();
}
// 駕駛艙前後車門向外打開（車輛座標系，整裝側）
function tacCabDoorsOpen(g, L, W, bs, at = tacCabDoors(L, W)) {
  for (const dx of at) {
    const w = W * 0.3;
    g.fillStyle = '#11161d';
    g.fillRect(dx - w / 2, bs > 0 ? W / 2 - W * 0.1 : -W / 2, w, W * 0.1);
    g.fillStyle = '#e5e7eb';
    g.fillRect(dx + w / 2, bs > 0 ? W / 2 : -W / 2 - w, Math.max(1.2, W * 0.09), w);
  }
}
// 車輛座標系內（已平移旋轉、車頭 +x）的作業繪製：救護車自動開門、器材箱、幫浦面板、機關員
function tacVehOps(g, inc, B, u, v, T, fr) {
  if (isAmb(u)) {
    // 已編成徒步救護組（精神急症）時由小組繪製，車門保持關閉
    if (!B.sq.some((q) => q.u === u.id)) {
      tacAmbOps(g, u, v, T, fr);
      // 掀蓋尾門本體畫在擔架與組員上方（裝載時才上掀）
      const DS = TAC_AMB_DS.get(u);
      if (DS && DS.r > 0.01 && tacAmbDoorType(u) === 'lift') tacAmbDoors(g, u, v.len, v.wid, DS.r, 'over');
    }
    return;
  }
  // 拖艇的車：救生艇隊員由這台車下車
  const bq = B.sq.find((q) => q.ty === 'boat' && !tacReady(q) && !tacIn(q) && (findUnit(q.u) || {}).towId === u.id),
    bn = bq ? Math.min(4, bq.n) : 0;
  if (bq && tacAlightP(findUnit(bq.u), bq, bn - 1, bn) < 1) {
    const o = (TAC.tv || {})[bq.u];
    tacCabDoorsOpen(
      g,
      v.len,
      v.wid,
      (o && o.s === v.s && o.gs) || v.gs || TAC_BS[v.s] || 1,
      tacTowDoors(u, v.len, v.wid),
    );
  }
  const st = TAC_VSTYLE[u.code];
  if (!TAC_CMP_ST[st]) return;
  const L = v.len,
    W = v.wid,
    hl = L / 2,
    hw = W / 2,
    bs = v.gs || TAC_BS[v.s] || 1;
  const qs = B.sq.filter((q) => q.u === u.id);
  // 下車中：駕駛艙門打開；全員下車後才拉開器材箱捲門
  const outQ = qs.find((q) => !tacReady(q) && !tacIn(q)),
    outN = outQ ? Math.min(4, outQ.n) : 0,
    outing = !!outQ && tacAlightP(u, outQ, outN - 1, outN) < 1;
  if (outing) tacCabDoorsOpen(g, L, W, bs);
  const gear = !outing && qs.some((q) => tacGearing(B, q)),
    refill = qs.some((q) => !tacIn(q) && q.refill && q.air < 1 && q.f < 0);
  const pump = tacPumping(B, u);
  const R = (x, y, w, h, c) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  // 器材箱捲門：駕駛艙後方到車尾分 3～4 門
  if (gear || refill) {
    const cabL = Math.min(L * 0.24, W * 1.15),
      x0 = -hl + L * 0.05,
      x1 = hl - cabL - L * 0.04,
      nd = L > W * 3.6 ? 4 : 3,
      dw = (x1 - x0) / nd,
      dep = W * 0.24;
    for (let k = 0; k < nd; k++) {
      if (refill && !gear && k !== nd - 1) continue; // 換瓶只開放備用瓶的最後一門
      const cx = x0 + k * dw,
        y0 = bs > 0 ? hw - dep : -hw;
      R(cx + dw * 0.06, y0, dw * 0.88, dep, '#11161d'); // 箱內
      const items = ['#f59e0b', '#cbd5e1', '#e11d48', '#facc15', '#64748b'];
      for (let j = 0; j < 3; j++)
        R(
          cx + dw * (0.12 + j * 0.27),
          y0 + dep * (bs > 0 ? 0.12 : 0.4),
          dw * 0.2,
          dep * 0.48,
          items[(k * 3 + j + u.id) % items.length],
        );
      R(cx + dw * 0.04, bs > 0 ? hw : -hw - W * 0.09, dw * 0.92, W * 0.09, '#a3abb5'); // 放下的踏板
      R(cx + dw * 0.04, bs > 0 ? hw + W * 0.09 : -hw - W * 0.11, dw * 0.92, W * 0.02, 'rgba(0,0,0,.35)');
    }
  }
  // 幫浦運轉：車尾操作面板、儀表燈、出水口水帶、引擎排氣
  if (pump) {
    const px = -hl,
      pw = W * 0.7;
    R(px - W * 0.05, -pw / 2, W * 0.08, pw, '#2b3038');
    for (let k = 0; k < 4; k++) {
      const on = (T * 3 + k * 0.27 + u.id * 0.1) % 1 < 0.7;
      g.fillStyle = k === 3 ? (on ? '#f59e0b' : '#5b4210') : on ? '#4ade80' : '#14532d';
      g.beginPath();
      g.arc(px - W * 0.01, -pw * 0.36 + k * pw * 0.24, Math.max(0.8, W * 0.05), 0, TAU);
      g.fill();
    }
    g.strokeStyle = 'rgba(125,179,232,.9)';
    g.lineWidth = Math.max(1.2, W * 0.1);
    g.beginPath();
    g.moveTo(px, pw * 0.4);
    g.quadraticCurveTo(px - W * 0.35, pw * 0.55, px - W * 0.45, pw * 0.95);
    g.stroke();
    // 排氣（駕駛艙後方，略往外飄）
    for (let k = 0; k < 3; k++) {
      const ph = (T * 1.6 + k / 3) % 1;
      g.fillStyle = 'rgba(120,120,120,' + (0.28 * (1 - ph)).toFixed(2) + ')';
      g.beginPath();
      g.arc(hl * 0.35 - ph * W * 0.4, -bs * (hw + ph * W * 0.9), W * (0.12 + ph * 0.25), 0, TAU);
      g.fill();
    }
    // 機關員：站在面板後方面向車尾操作
    tacMan(g, px - fr * 1.6, 0, fr, '#f3c43b', 0, {
      role: 'fire',
      id: tacPId({ u: u.id }, 7),
      act: 'tool',
      t: T + u.id * 0.3,
    });
  }
}
// 排煙機（俯視，面向 a）：ppv 引擎式正壓送風機（框架、護網、高速葉片殘影、後方引擎）＋往前的送風氣流；
// npv 窗掛式負壓排風機（方框、電源線）＋往外抽出的煙流
function tacFanDraw(g, x, y, s, a, T, kind) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  if (kind === 'ppv') {
    // 送風氣流：錐形擴散、流動的氣流線
    for (let k = 0; k < 10; k++) {
      const u = (T * 1.6 + k / 10) % 1,
        sp = ((k * 7) % 5) / 4 - 0.5;
      g.strokeStyle = 'rgba(203,213,225,' + (0.45 * (1 - u)).toFixed(2) + ')';
      g.lineWidth = 1.2;
      g.beginPath();
      const x0 = s * 1.1 + u * s * 5.2,
        y0 = sp * s * (1.4 + u * 1.6);
      g.moveTo(x0, y0);
      g.lineTo(x0 + s * 0.9, y0 * 1.08);
      g.stroke();
    }
    // 後方引擎與握把
    g.fillStyle = '#ea580c';
    scRR(g, -s * 1.55, -s * 0.5, s * 0.6, s * 1.0, s * 0.15);
    g.fill();
    g.strokeStyle = '#111827';
    g.lineWidth = Math.max(1, s * 0.12);
    g.beginPath();
    g.moveTo(-s * 1.0, -s * 1.15);
    g.lineTo(-s * 1.6, -s * 1.15);
    g.lineTo(-s * 1.6, s * 1.15);
    g.lineTo(-s * 1.0, s * 1.15);
    g.stroke();
  }
  // 外框
  g.fillStyle = kind === 'ppv' ? '#1f2937' : '#374151';
  scRR(g, -s * 1.05, -s * 1.15, s * 2.1, s * 2.3, s * 0.25);
  g.fill();
  g.strokeStyle = kind === 'ppv' ? '#dc2626' : '#facc15';
  g.lineWidth = Math.max(1, s * 0.12);
  g.stroke();
  // 葉片殘影＋實體葉片
  g.fillStyle = 'rgba(203,213,225,.22)';
  g.beginPath();
  g.arc(0, 0, s * 0.9, 0, TAU);
  g.fill();
  g.fillStyle = '#cbd5e1';
  const sp2 = (kind === 'ppv' ? 26 : -18) * T;
  for (let k = 0; k < 5; k++) {
    g.save();
    g.rotate(sp2 + (k * TAU) / 5);
    g.beginPath();
    g.ellipse(s * 0.45, 0, s * 0.42, s * 0.13, 0.35, 0, TAU);
    g.fill();
    g.restore();
  }
  g.fillStyle = '#111827';
  g.beginPath();
  g.arc(0, 0, s * 0.18, 0, TAU);
  g.fill();
  // 護網
  g.strokeStyle = 'rgba(17,24,39,.6)';
  g.lineWidth = 0.6;
  for (const rr of [0.45, 0.85]) {
    g.beginPath();
    g.arc(0, 0, s * rr, 0, TAU);
    g.stroke();
  }
  if (kind === 'npv') {
    // 電源線（往室內拖）
    g.strokeStyle = '#111827';
    g.lineWidth = Math.max(1, s * 0.1);
    g.beginPath();
    g.moveTo(-s * 1.05, s * 0.8);
    g.quadraticCurveTo(-s * 2.2, s * 1.6, -s * 3.4, s * 1.1);
    g.stroke();
    // 往外抽出的濃煙流
    for (let k = 0; k < 6; k++) {
      const u = (T * 1.3 + k / 6) % 1,
        sp = ((k * 5) % 3) - 1;
      g.fillStyle = 'rgba(115,118,124,' + (0.6 * (1 - u)).toFixed(2) + ')';
      g.beginPath();
      g.arc(s * 1.3 + u * s * 5, sp * s * 0.4 * (1 + u * 2), s * (0.4 + u * 1.1), 0, TAU);
      g.fill();
    }
  }
  g.restore();
}
