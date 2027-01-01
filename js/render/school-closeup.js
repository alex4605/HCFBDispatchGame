// 訓練中心近看俯視圖（地圖放大時）：
// 臨路那一排（2 格寬）畫成「保養廠＋除役舊車／事故車停車場」複合區：臨路半邊是保養廠（車從路上直接進廠），
// 內側半邊停舊車與撞壞的車（撞太慘的蓋帆布）；教學大樓與訓練高塔合建在塔格；火災模擬屋移到操場上靠複合區的一側。
// 操場上的人平常穿運動服體能訓練、攀塔穿救助吊帶與頭盔，只有滅火訓練才著全套消防衣，水線從一台舊車拉出來。
// 只改畫面，不動 CROP 與 SCHOOL.burn（模擬不變）；擺放用格子雜湊，不用模擬亂數
'use strict';
/** 除役舊車的車種（依格子雜湊挑） */
const TC_OLD_CODES = ['11', '21', '61', '16', '11', '71', '91', '31', '11', '75'];
const TC_DEPOT_V = 0.5; // 複合區臨路半邊是保養廠（深度比例）

/** 臨路複合區的座標框：len 沿路長度（格）、side 臨路方向 */
function tcLotFrame() {
  if (!SCHOOL || !SCHOOL.cells) return null;
  if (SCHOOL.lotFrame !== undefined) return SCHOOL.lotFrame;
  const row = SCHOOL.cells.filter((q) => {
    const cp = CROP[K(q[0], q[1])];
    return cp === 16 || cp === 17;
  });
  if (!row.length) return (SCHOOL.lotFrame = null);
  const xs = row.map((q) => q[0]),
    ys = row.map((q) => q[1]),
    x0 = Math.min(...xs),
    y0 = Math.min(...ys),
    side = SCHOOL.side || 's',
    hz = side === 'n' || side === 's',
    len = hz ? Math.max(...xs) - x0 + 1 : Math.max(...ys) - y0 + 1;
  return (SCHOOL.lotFrame = { x0, y0, len, side });
}
/** 局部座標 (u 沿路, v 由路往內)（格）→ 地圖格座標 */
function tcLotMap(F, u, v) {
  if (F.side === 'n') return [F.x0 + u, F.y0 + v];
  if (F.side === 's') return [F.x0 + F.len - u, F.y0 + 1 - v];
  if (F.side === 'w') return [F.x0 + v, F.y0 + F.len - u];
  return [F.x0 + 1 - v, F.y0 + u];
}
/** 把畫布切到複合區局部座標（單位：像素，u 向右、v 向下） */
function tcLotXf(F, c) {
  if (F.side === 'n') ctx.transform(1, 0, 0, 1, F.x0 * c, F.y0 * c);
  else if (F.side === 's') ctx.transform(-1, 0, 0, -1, (F.x0 + F.len) * c, (F.y0 + 1) * c);
  else if (F.side === 'w') ctx.transform(0, -1, 1, 0, F.x0 * c, (F.y0 + F.len) * c);
  else ctx.transform(0, 1, -1, 0, (F.x0 + 1) * c, F.y0 * c);
}
/** 不跟著轉向的文字（標在局部座標的位置） */
function tcLotLabel(F, c, u, v, s, col, sz) {
  const [x, y] = tcLotMap(F, u, v);
  ctx.fillStyle = col;
  ctx.font = '700 ' + Math.max(7, c * sz) + 'px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x * c, y * c);
}

/** 保養廠（剖面俯視，屋頂拿掉）：車位（3～9 個，看擴建等級）與舉升機、內牆工具櫃、尾端辦公室與料件庫，捲門朝路全開 */
function tcDepotDraw(F, c) {
  const L = F.len * c,
    h = TC_DEPOT_V * c,
    bayL = L * 0.8,
    N = depotBays(),
    bw = bayL / N;
  ctx.fillStyle = '#3b3f45';
  ctx.fillRect(0, 0, L, h);
  ctx.fillStyle = '#9aa3ad';
  ctx.fillRect(0, h - c * 0.035, L, c * 0.035);
  ctx.fillRect(0, 0, c * 0.025, h);
  ctx.fillRect(L - c * 0.025, 0, c * 0.025, h);
  ctx.fillRect(bayL, 0, c * 0.02, h);
  ctx.fillStyle = '#6b7280';
  for (let i = 0; i < N; i++) ctx.fillRect(i * bw + bw * 0.12, 0, bw * 0.76, c * 0.018);
  ctx.strokeStyle = 'rgba(250,204,21,.6)';
  ctx.lineWidth = Math.max(1, c * 0.006);
  for (let i = 0; i <= N; i++) {
    ctx.beginPath();
    ctx.moveTo(i * bw + c * 0.02, c * 0.03);
    ctx.lineTo(i * bw + c * 0.02, h - c * 0.05);
    ctx.stroke();
  }
  for (let i = 0; i < N; i++) {
    const cx = (i + 0.5) * bw;
    ctx.fillStyle = '#2563eb';
    for (const sx of [-1, 1])
      for (const sy of [0.12, 0.38]) ctx.fillRect(cx + sx * bw * 0.3 - c * 0.012, c * sy, c * 0.024, c * 0.03);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(cx - bw * 0.4, h - c * 0.07, bw * 0.3, c * 0.03);
    ctx.fillStyle = '#78716c';
    ctx.fillRect(cx + bw * 0.1, h - c * 0.065, bw * 0.3, c * 0.025);
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    ctx.beginPath();
    ctx.ellipse(cx, c * 0.28, Math.min(c * 0.05, bw * 0.25), c * 0.03, 0.4, 0, TAU);
    ctx.fill();
  }
  // 尾端辦公室與料件庫：辦公桌、輪胎堆
  ctx.fillStyle = '#4b5563';
  ctx.fillRect(bayL + c * 0.02, 0, L - bayL - c * 0.045, h - c * 0.035);
  ctx.fillStyle = '#a47b4a';
  ctx.fillRect(bayL + c * 0.08, c * 0.06, c * 0.16, c * 0.06);
  ctx.fillStyle = '#111';
  for (let k = 0; k < 4; k++) {
    ctx.beginPath();
    ctx.arc(bayL + c * 0.12 + (k % 2) * c * 0.09, c * 0.25 + (k >> 1) * c * 0.09, c * 0.035, 0, TAU);
    ctx.fill();
  }
}
/** 停車場車位（局部座標 [u, v]，車身沿 v）：一格寬約 5 個，複合區 2 格就有 10 個 */
function tcLotSlots(F) {
  if (!SCHOOL) return [];
  if (SCHOOL.lotSlots) return SCHOOL.lotSlots;
  const n = Math.max(3, Math.floor(F.len / 0.19)),
    w = F.len / n,
    out = [];
  for (let i = 0; i < n; i++) out.push([(i + 0.5) * w, TC_DEPOT_V + (1 - TC_DEPOT_V) * 0.5]);
  return (SCHOOL.lotSlots = out);
}
/**
 * 停車場裡的車：開局有幾台除役舊車，本局報廢的車照先後停進來（先停空格，再換掉除役舊車）；
 * 離火災模擬屋最近的那格固定停舊 11 車（水線車）
 */
function tcLotCars(F) {
  const slots = tcLotSlots(F),
    hose = tcHoseSlot(F),
    base = SCHOOL && SCHOOL.burn ? K(SCHOOL.burn[0], SCHOOL.burn[1]) : 0;
  const free = [],
    used = [],
    cars = [];
  slots.forEach((_, i) => {
    if (i !== hose) (hsh(base + i * 17, i + 40) < 0.35 ? used : free).push(i);
  });
  const order = free.concat(used),
    mine = new Map(scrapLotParked(order.length).map((q) => [order[q.i], q.r]));
  slots.forEach((p, i) => {
    const r = mine.get(i),
      h = i * 7 + base + i * 17;
    if (r) {
      const rh = [...String(r.cs)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
      cars.push({ p, code: r.code, r, wreck: !!r.crash, tarp: !!r.crash && rh % 3 === 0, h: rh });
    } else if (i === hose) cars.push({ p, code: '11', old: true, h });
    else if (used.includes(i))
      cars.push({ p, code: TC_OLD_CODES[(hsh(base + i * 17, i + 70) * TC_OLD_CODES.length) | 0], old: true, h });
  });
  return cars;
}
/** 畫一台停放的車（局部座標，車頭朝路）：舊車褪色生鏽、事故車凹陷焦黑、撞太慘的蓋帆布 */
function tcCar(car, c) {
  const ppm = c / 35;
  const r = car.r;
  // 本局報廢的車照原本的樣子畫；除役舊車與舊存檔接上的事故車沒有外觀紀錄，畫成 Lv.0
  const u =
    r && r.id
      ? {
          code: r.code,
          id: r.id,
          si: r.si,
          cs: r.cs,
          st: 'oos',
          cfg: r.body && { body: r.body },
          vstats: { chassisLv: r.lv, ladLen: r.len },
        }
      : { code: car.code, id: -100 - (car.h % 50), st: 'oos', trainee: 1 };
  let [L, W] = tacVehDim(car.code, ppm * 1.15, 0, u);
  L = Math.min(L, c * (1 - TC_DEPOT_V) * 0.88);
  W = Math.min(W, c * 0.16);
  ctx.save();
  ctx.translate(car.p[0] * c, car.p[1] * c);
  ctx.rotate(-Math.PI / 2 + (car.wreck ? ((car.h % 7) - 3) * 0.03 : 0));
  if (car.tarp) {
    // 帆布：藍色防水布蓋住整台車，邊緣綁繩、皺褶
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.fillRect(-L / 2 + 1, -W / 2 + 1, L, W);
    ctx.fillStyle = '#2b5c8f';
    ctx.beginPath();
    ctx.moveTo(-L / 2 - 1, -W / 2);
    ctx.quadraticCurveTo(0, -W / 2 - 2, L / 2 + 1, -W / 2 + 1);
    ctx.lineTo(L / 2 + 2, W / 2);
    ctx.quadraticCurveTo(0, W / 2 + 2.5, -L / 2 - 1, W / 2 - 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.18)';
    ctx.lineWidth = 0.7;
    for (let k = 1; k < 5; k++) {
      ctx.beginPath();
      ctx.moveTo(-L / 2 + (k * L) / 5, -W / 2);
      ctx.quadraticCurveTo(-L / 2 + (k * L) / 5 + 2, 0, -L / 2 + (k * L) / 5 - 1, W / 2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#d6b36a';
    ctx.lineWidth = 0.8;
    for (const f of [0.22, 0.78]) {
      ctx.beginPath();
      ctx.moveTo(-L / 2 + L * f, -W / 2 - 1.5);
      ctx.lineTo(-L / 2 + L * f, W / 2 + 1.5);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  tacVeh(ctx, u, 0, L, W, 0);
  if (car.wreck) {
    ctx.fillStyle = 'rgba(20,16,14,.7)';
    ctx.beginPath();
    ctx.moveTo(L / 2, -W / 2);
    ctx.lineTo(L / 2 - L * 0.22, -W / 2);
    ctx.lineTo(L / 2 - L * 0.12, 0);
    ctx.lineTo(L / 2 - L * 0.26, W / 2);
    ctx.lineTo(L / 2, W / 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath();
    ctx.ellipse(-L * 0.05, W * 0.1, L * 0.18, W * 0.3, 0.3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(203,213,225,.8)';
    for (let k = 0; k < 6; k++) ctx.fillRect(L / 2 + 1 + (k % 3) * 1.4, -W / 2 + k * (W / 6), 0.9, 0.9);
  } else {
    ctx.fillStyle = 'rgba(120,100,70,.28)';
    ctx.fillRect(-L / 2, -W / 2, L, W);
    ctx.fillStyle = 'rgba(110,60,30,.45)';
    ctx.fillRect(-L * 0.2, W * 0.2, L * 0.12, W * 0.2);
  }
  ctx.restore();
}
/** 保養廠施工中的車（舉升機上、車頭朝路），依送修原因分階段施工（veh-service.js） */
function tcDepotCars(F, c, T) {
  const D = depotState();
  const ppm = c / 35,
    bw = (F.len * c * 0.8) / D.bays;
  D.on.forEach((u, i) => {
    if (!u) return;
    const x = (i + 0.5) * bw,
      y = TC_DEPOT_V * c * 0.5;
    let [L, W] = tacVehDim(u.code, ppm * 1.1, 0, u);
    L = Math.min(L, TC_DEPOT_V * c * 0.82);
    W = Math.min(W, c * 0.13, bw * 0.6);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-Math.PI / 2);
    tacVeh(ctx, Object.assign({}, u, { st: 'oos' }), S.t, L, W, 0);
    svcWork(ctx, u, L, W, T, depotProg(u), Math.min(c / 110, (bw - W) / 2 / 9), (bw - W) / 2);
    ctx.restore();
  });
  return D;
}
/** 臨路複合區不會動的部分：保養廠、停車場地面與車位線、停放的車 */
function tcLotStill(F, c) {
  ctx.save();
  tcLotXf(F, c);
  tcDepotDraw(F, c);
  const v0 = TC_DEPOT_V * c;
  ctx.fillStyle = '#3a3936';
  ctx.fillRect(0, v0, F.len * c, c - v0);
  const slots = tcLotSlots(F),
    sw = (F.len / slots.length) * c;
  ctx.strokeStyle = 'rgba(230,220,180,.3)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= slots.length; i++) {
    ctx.beginPath();
    ctx.moveTo(i * sw, v0 + c * 0.04);
    ctx.lineTo(i * sw, c * 0.97);
    ctx.stroke();
  }
  const cars = tcLotCars(F);
  for (const car of cars) tcCar(car, c);
  ctx.restore();
  // 放大到看得清楚時，在車位尾端標本局報廢車的車號
  if (sw < 30) return;
  for (const car of cars) if (car.r) tcLotLabel(F, c, car.p[0], 0.955, car.r.cs, 'rgba(253,230,138,.9)', 0.04);
}
/** 不會動的部分存成一張圖，每幀只貼圖 @type {{ cv: HTMLCanvasElement | null, F: any, key: string, last: string }} */
const TC_STILL = { cv: null, F: null, key: '', last: '' };
/** 畫不會動的部分：倍率、保養廠車位數與報廢車沒變就沿用；縮放途中每幀倍率都不同，直接畫不存 */
function tcLotStillDraw(F, c) {
  const M = TC_STILL,
    key = [c, dpr, depotBays(), ...scrapLotList().map((r) => r.n + r.cs + r.code)].join();
  if (M.F !== F || M.key !== key) {
    const same = M.last === key;
    M.last = key;
    if (!same) return tcLotStill(F, c);
    const hz = F.side === 'n' || F.side === 's',
      cv = M.cv || (M.cv = document.createElement('canvas'));
    cv.width = Math.ceil((hz ? F.len : 1) * c * dpr);
    cv.height = Math.ceil((hz ? 1 : F.len) * c * dpr);
    const g = ctx,
      q = cv2d(cv);
    q.setTransform(dpr, 0, 0, dpr, -F.x0 * c * dpr, -F.y0 * c * dpr);
    ctxSwap(q);
    try {
      lodArt(c, () => tcLotStill(F, c));
    } finally {
      ctxSwap(g);
    }
    M.F = F;
    M.key = key;
  }
  // 對齊螢幕像素，貼圖才不會糊
  const at = (/** @type {number} */ v, /** @type {number} */ o) => Math.round((v * c - o) * dpr) / dpr + o,
    cv = /** @type {HTMLCanvasElement} */ (M.cv);
  lodRaw(() => ctx.drawImage(cv, at(F.x0, cam.x), at(F.y0, cam.y), cv.width / dpr, cv.height / dpr));
}
/** 臨路複合區（tcLive 每幀畫）：不會動的部分、保養廠施工中的車與字卡 */
function tcLotDraw(c, T) {
  const F = tcLotFrame();
  if (!F) return;
  tcLotStillDraw(F, c);
  ctx.save();
  tcLotXf(F, c);
  const D = tcDepotCars(F, c, T);
  ctx.restore();
  tcLotLabel(F, c, F.len * 0.9, TC_DEPOT_V * 0.62, '保養廠', 'rgba(253,230,138,.95)', 0.065);
  if (D && D.q.length)
    tcLotLabel(F, c, F.len * 0.9, TC_DEPOT_V * 0.85, '排隊 ' + D.q.length + ' 輛', 'rgba(252,165,165,.95)', 0.05);
}

/** 火災模擬屋：擺在離臨路複合區最近的操場格、靠複合區那一側（回傳格、地圖像素中心與邊長） */
function tcBurnHouse(c) {
  if (!SCHOOL || !SCHOOL.cells || !SCHOOL.burn) return null;
  const yard = SCHOOL.cells.filter((q) => CROP[K(q[0], q[1])] === 15);
  if (!yard.length) return null;
  const b = SCHOOL.burn;
  const q = yard.reduce((a, p) =>
    Math.hypot(p[0] - b[0], p[1] - b[1]) < Math.hypot(a[0] - b[0], a[1] - b[1]) ? p : a,
  );
  const dx = Math.sign(b[0] - q[0]),
    dy = Math.sign(b[1] - q[1]);
  // 靠複合區那一側；斜對角時擺在角落，留在格內
  const ox = Math.max(0.22, Math.min(0.78, 0.5 + dx * 0.28 + (dy && !dx ? 0.18 : 0))),
    oy = Math.max(0.22, Math.min(0.78, 0.5 + dy * 0.28 + (dx && !dy ? 0.18 : 0)));
  return {
    q,
    x: (q[0] + ox) * c,
    y: (q[1] + oy) * c,
    s: c * 0.3,
  };
}
/** 離火災模擬屋最近的停車位（水線車） */
function tcHoseSlot(F) {
  if (!SCHOOL) return -1;
  if (SCHOOL.hoseSlot !== undefined) return SCHOOL.hoseSlot;
  const B = tcBurnHouse(1);
  if (!B) return (SCHOOL.hoseSlot = -1);
  let best = -1,
    bd = 1e9;
  tcLotSlots(F).forEach((p, i) => {
    const [x, y] = tcLotMap(F, p[0], p[1]);
    const d = Math.hypot(x - B.x, y - B.y);
    if (d < bd) {
      bd = d;
      best = i;
    }
  });
  return (SCHOOL.hoseSlot = best);
}
/** 操場格（schoolDetail 背景層）：火災模擬屋（水泥屋、燻黑窗口） */
function tcBurnHouseDraw(k, c) {
  const B = tcBurnHouse(c);
  if (!B || K(B.q[0], B.q[1]) !== k) return;
  const s = B.s,
    x = B.x - s / 2,
    y = B.y - s / 2;
  ctx.fillStyle = 'rgba(0,0,0,.3)';
  ctx.fillRect(x + s * 0.08, y + s * 0.08, s, s);
  ctx.fillStyle = '#55504a';
  ctx.fillRect(x, y, s, s);
  ctx.fillStyle = '#2a2522';
  for (const [a, b] of [
    [0.12, 0.14],
    [0.58, 0.14],
    [0.12, 0.6],
    [0.58, 0.6],
  ])
    ctx.fillRect(x + s * a, y + s * b, s * 0.3, s * 0.22);
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.fillRect(x + s * 0.1, y, s * 0.35, s * 0.1);
}
/** 塔格（schoolDetail 背景層）：教學大樓（教室、宿舍）與合建的訓練高塔 */
function tcClassTower(px, py, c) {
  ctx.fillStyle = '#2c3036';
  ctx.fillRect(px, py, c + 0.6, c + 0.6);
  // 教學大樓：L 形屋頂、採光窗、屋頂空調機
  ctx.fillStyle = '#3f4a58';
  ctx.fillRect(px + c * 0.05, py + c * 0.08, c * 0.58, c * 0.86);
  ctx.fillRect(px + c * 0.05, py + c * 0.48, c * 0.9, c * 0.46);
  ctx.fillStyle = 'rgba(255,255,255,.07)';
  ctx.fillRect(px + c * 0.05, py + c * 0.08, c * 0.58, c * 0.05);
  ctx.fillStyle = 'rgba(180,200,230,.28)';
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < 4; i++) ctx.fillRect(px + c * (0.1 + i * 0.13), py + c * (0.2 + r * 0.16), c * 0.07, c * 0.05);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(px + c * 0.72, py + c * 0.58, c * 0.14, c * 0.1);
  // 訓練高塔：比大樓高（陰影長）、外掛梯、頂樓紅色繩索救助吊桿
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.fillRect(px + c * 0.72, py + c * 0.14, c * 0.26, c * 0.3);
  ctx.fillStyle = '#7a756d';
  ctx.fillRect(px + c * 0.66, py + c * 0.06, c * 0.24, c * 0.3);
  ctx.fillStyle = '#5a5650';
  ctx.fillRect(px + c * 0.7, py + c * 0.1, c * 0.16, c * 0.22);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(px + c * 0.84, py + c * 0.07, c * 0.04, c * 0.12);
  ctx.strokeStyle = '#c8c0a8';
  ctx.lineWidth = Math.max(1, c * 0.012);
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(px + c * 0.9, py + c * (0.08 + i * 0.05));
    ctx.lineTo(px + c * 0.96, py + c * (0.08 + i * 0.05));
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(226,232,240,.85)';
  ctx.font = '700 ' + Math.max(7, c * 0.07) + 'px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('教學大樓', px + c * 0.35, py + c * 0.78);
  ctx.fillText('訓練塔', px + c * 0.78, py + c * 0.42);
}

/** 一個學員／教官（地圖比例的俯視小人） */
function tcPerson(x, y, ang, c, o) {
  const s = c / 110;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  stnPerson(ctx, 0, 0, ang, o);
  ctx.restore();
}
/** 操場：穿運動服跑步的學員與拿板夾的教官；滅火訓練小組全套消防衣，水線從舊車拉到火災模擬屋；訓練塔攀爬穿救助吊帶與頭盔 */
function tcYardLife(c, T) {
  if (!SCHOOL) return;
  const yard = SCHOOL.cells.filter((q) => CROP[K(q[0], q[1])] === 15);
  if (!yard.length) return;
  const xs = yard.map((q) => q[0]),
    ys = yard.map((q) => q[1]),
    x0 = Math.min(...xs) * c + c * 0.08,
    y0 = Math.min(...ys) * c + c * 0.08,
    x1 = (Math.max(...xs) + 1) * c - c * 0.08,
    y1 = (Math.max(...ys) + 1) * c - c * 0.08;
  const per = 2 * (x1 - x0 + (y1 - y0));
  const along = (d) => {
    d = ((d % per) + per) % per;
    if (d < x1 - x0) return [x0 + d, y0, 0];
    if ((d -= x1 - x0) < y1 - y0) return [x1, y0 + d, Math.PI / 2];
    if ((d -= y1 - y0) < x1 - x0) return [x1 - d, y1, Math.PI];
    d -= x1 - x0;
    return [x0, y1 - d, -Math.PI / 2];
  };
  // 體能：運動服跑操場，兩人一排
  for (let i = 0; i < 8; i++) {
    const [x, y, a] = along(T * c * 0.2 + Math.floor(i / 2) * c * 0.1);
    const off = (i % 2 ? 1 : -1) * c * 0.02;
    tcPerson(x + Math.sin(a) * off, y - Math.cos(a) * off, a, c, { i, t: T, cloth: 'gym', pose: 'run' });
  }
  tcPerson(x0 + c * 0.1, y0 + c * 0.1, Math.PI / 4, c, { i: 31, t: T, col: '#1e3a5f', pose: 'board' });
  // 滅火訓練：全套消防衣的小組沿水線推進，水線從停車場那台舊車拉到火災模擬屋
  const F = tcLotFrame(),
    B = tcBurnHouse(c);
  const hs = F && B ? tcHoseSlot(F) : -1;
  if (F && B && hs >= 0) {
    const sp = tcLotSlots(F)[hs];
    const [tx, ty] = tcLotMap(F, sp[0], sp[1]);
    const ax = tx * c,
      ay = ty * c;
    const ph = (T * 0.25) % 1,
      ext = Math.min(1, ph * 2.2);
    const ex = ax + (B.x - ax) * 0.7 * ext,
      ey = ay + (B.y - ay) * 0.7 * ext;
    ctx.strokeStyle = '#e8e2cf';
    ctx.lineWidth = Math.max(1, c * 0.012);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo((ax + ex) / 2 + c * 0.05, (ay + ey) / 2, ex, ey);
    ctx.stroke();
    const ang = Math.atan2(B.y - ay, B.x - ax);
    for (let i = 0; i < 3; i++) {
      const f = 1 - i * 0.14;
      tcPerson(ax + (ex - ax) * f + c * 0.03, ay + (ey - ay) * f, ang, c, {
        i: i + 11,
        t: T,
        gear: 1,
        kit: i ? 'fire' : 'lead',
        walk: ph < 0.45,
      });
    }
    if (ph > 0.45) {
      ctx.fillStyle = 'rgba(200,225,250,.55)';
      for (let i = 0; i < 6; i++) {
        const p2 = (T * 2 + i / 6) % 1;
        ctx.beginPath();
        ctx.arc(ex + (B.x - ex) * p2, ey + (B.y - ey) * p2, Math.max(1.4, c * 0.016) * (0.5 + p2), 0, TAU);
        ctx.fill();
      }
    }
    // 模擬屋窗口冒煙（射水後轉淡）
    for (let i = 0; i < 4; i++) {
      const p2 = (T * 0.5 + i / 4) % 1;
      ctx.fillStyle = 'rgba(120,120,125,' + ((ph > 0.45 ? 0.22 : 0.45) * (1 - p2)).toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(B.x + p2 * c * 0.15, B.y - B.s * 0.3 - p2 * c * 0.3, c * (0.04 + p2 * 0.09), 0, TAU);
      ctx.fill();
    }
    tcPerson(ex + c * 0.08, ey + c * 0.08, ang - Math.PI / 2, c, { i: 32, t: T, col: '#1e3a5f', pose: 'point' });
  }
  // 訓練高塔外掛梯：救助吊帶與頭盔（不穿全套消防衣）上下攀爬
  const tw = SCHOOL.cells.find((p) => CROP[K(p[0], p[1])] === 13);
  if (tw)
    for (let i = 0; i < 2; i++) {
      const k = (Math.sin(T * 0.6 + i * 1.7) + 1) / 2;
      tcPerson(tw[0] * c + c * 0.93, tw[1] * c + c * (0.09 + k * 0.24), -Math.PI / 2, c, {
        i: 20 + i,
        t: T,
        gear: 1,
        kit: 'resc',
      });
    }
}
/** 訓練中心動態（schoolLive 呼叫） */
function tcLive(c, T) {
  if (!SCHOOL || !SCHOOL.cells) return;
  tcLotDraw(c, T);
  tcYardLife(c, T);
}
