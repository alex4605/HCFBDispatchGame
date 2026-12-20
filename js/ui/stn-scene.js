// 分隊平面圖：整張俯視圖組合（stn-rooms.js 的接續檔）
// 上方馬路與車庫（車頭朝鐵捲門）、著裝區（每台車乘員一組頭盔防火衣）、一樓兩排房間與走廊、右側樓梯間、二樓寢室與洗衣間
// 出勤時：各房間燈號依案件類別閃、響派遣音、馬路上方廣播案件與地址；人員從所在房間（或二樓床位）沿走廊與樓梯
// 到著裝區穿防火衣戴頭盔，再走到駕駛室旁上車，倒數最後 2 秒車輛駛出。時間取自模擬，畫面只讀不寫
'use strict';

/** 房間裡的小狀態：時段、煮飯、打電動；加菜金那天桌上多幾道菜；防火衣升級後洗衣間有專用洗衣機 */
function stnRoomFlags(si, C) {
  const hr = typeof civHourNow === 'function' ? civHourNow() : 12;
  const day = hr >= 8 && hr < 18;
  const G = stnGear();
  return {
    night: !day,
    cooking: (hr >= 10 && hr < 12) || (hr >= 16 && hr < 18),
    gaming: C.readyN >= 9,
    feast: typeof stnMealInfo === 'function' && stnMealInfo(si).today,
    extractor: G.fire.suit === 'blend_drd',
  };
}

function drawStnView() {
  const cv = /** @type {HTMLCanvasElement | null} */ (document.getElementById('stnView'));
  if (!cv || selStn === null) return;
  const si = selStn;
  const W = cv.clientWidth || 340,
    H = STN_H;
  const d = window.devicePixelRatio || 1;
  const pw = Math.round(W * d),
    ph = Math.round(H * d);
  if (cv.width !== pw || cv.height !== ph) {
    cv.width = pw;
    cv.height = ph;
  }
  const g = cv.getContext('2d');
  if (!g) return;
  g.setTransform(d, 0, 0, d, 0, 0);
  const t = performance.now() / 1000;
  const us = stnUnits(si),
    C = stnCrew(si),
    Lr = stnLore(si),
    D = stnDecor(si, C);
  const L = stnLayout(W, H);
  const preps = us.filter(stnPrep);
  for (const id of STN_T0.keys()) if (!us.some((u) => u.id === id && stnPrep(u))) STN_T0.delete(id);
  // 最新一筆出勤決定燈號顏色與廣播內容
  let lead = null,
    leadP = 2;
  for (const u of preps) {
    const p = stnProg(u);
    stnTone(u, stnIncOf(u), p);
    if (p < leadP) {
      leadP = p;
      lead = u;
    }
  }
  const leadInc = lead ? stnIncOf(lead) : null;
  const lampCol = lead ? STN_LIGHT[leadInc ? ccCallLight(leadInc) : 'yellow'] : null;
  const floor = D.fresh ? 'rgba(148,197,255,.06)' : 'rgba(255,255,255,.035)';
  const F = stnRoomFlags(si, C);
  const life = stnLife(si, lead);
  if (life.gameNight) F.gaming = true;
  if (life.mode === 'night') F.cooking = false;
  const visitor = lead ? null : stnVisitor(si, life);
  const vols = stnVols(si, life);

  g.fillStyle = '#12161c';
  g.fillRect(0, 0, W, H);
  stnDrawRoad(g, W);
  const bays = stnDrawGarage(g, L, us, D, floor, t);
  stnLamp(g, W - 14, L.gy + 8, lampCol, t);

  // ── 人員配置 ──
  const seats = stnSeats(L);
  const LS = stnLifeSeats(L, life, C.readyN, bays, F.cooking);
  const restN = Math.max(0, C.inSt - C.deskN - C.readyN) + LS.toBed;
  const crewBeds = Math.min(16, Math.max(restN + D.vac + 2, Math.ceil((C.on || 0) * 0.5) + D.vac, 8));
  const beds = stnBedsAll(L, crewBeds);
  // 待命的人坐在哪：依座位優先序；不同時段有人在煮飯、洗澡、灌氣瓶
  const ready = LS.seats;
  F.shower = ready.some((s) => s[3] === 'shower');
  F.compOn = ready.some((s) => s[3] === 'fill') || us.some((u) => u.st === 'back');
  const free = seats.filter((s) => !ready.includes(s) && s[3] !== 'shower' && s[3] !== 'fill');
  // 睡覺的人：幹部寢室先、再隊員寢室
  const isVac = (k) => beds[k][5] === 'crew' && k >= beds.length - D.vac;
  const sleepIdx = [];
  for (let k = 0; k < beds.length && sleepIdx.length < restN; k++) if (!isVac(k)) sleepIdx.push(k);
  const freeBeds = beds.filter((b, k) => !sleepIdx.includes(k) && !isVac(k) && b[5] === 'crew');

  // ── 著裝區與出勤人員 ──
  const hooks = bays.map((b) => {
    const nC = stnCrewN(b.u),
      hs = [];
    for (let k = 0; k < nC; k++) hs.push(b.x + (b.bw * (k + 0.5)) / nC);
    return hs;
  });
  const walkers = [];
  const taken = new Set();
  let fk = 0,
    bk = 0;
  bays.forEach((b, bi) => {
    const u = b.u;
    if (!stnPrep(u)) {
      if (stnUnitWhere(u) === 'out') for (let k = 0; k < hooks[bi].length; k++) taken.add(bi + '|' + k);
      return;
    }
    const p = stnProg(u),
      tier = u.turnTier || 0;
    hooks[bi].forEach((hx, i) => {
      const q = p - i * 0.035;
      if (q > 0.45) taken.add(bi + '|' + i);
      if (q > 0.82) return; // 已上車
      let pts;
      if (tier >= 2)
        pts = [
          [-6, 9],
          [b.x + 4, 9],
          [b.x + 4, L.gearY],
          [hx, L.gearY],
        ];
      else if (tier >= 1 && freeBeds.length) {
        const bd = freeBeds[bk++ % freeBeds.length];
        pts = stnPathFrom(L, [bd[0] + bd[2] / 2, bd[1] + bd[3] / 2], bd[5], hx);
      } else {
        const s = free[fk++ % Math.max(1, free.length)] || [L.desk.x + 40, L.yA + 40, 0, 'stand', 'desk'];
        pts = stnPathFrom(L, s, s[4], hx);
      }
      const side = i % 2 ? -1 : 1,
        cab = [b.cx + side * (b.sz.W / 2 + 4), b.cy - b.sz.L * 0.28];
      let x,
        y,
        a,
        gear = 0,
        walk = false;
      if (q < 0.05) {
        [x, y] = pts[0];
        a = -Math.PI / 2;
      } else if (q < 0.42) {
        [x, y, a] = stnAlong(pts, (q - 0.05) / 0.37);
        walk = true;
      } else if (q < 0.66) {
        [x, y] = [hx, L.gearY];
        a = -Math.PI / 2;
        gear = Math.min(1, (q - 0.42) / 0.2);
      } else {
        [x, y, a] = stnAlong([[hx, L.gearY], [hx + side * 3, L.cy0 - 2], cab], (q - 0.66) / 0.16);
        gear = 1;
        walk = true;
      }
      walkers.push({ x, y, a, gear, walk, i: i + u.id, kit: stnKitOf(u, i) });
    });
  });
  stnDrawGearRack(g, L, hooks, taken, D, bays);

  // ── 一樓 ──
  const ctx = { t, lead, leadP, lampCol, L: Lr, D, C, ...F, life, visitor };
  // 走廊
  g.fillStyle = 'rgba(255,255,255,.02)';
  g.fillRect(6, L.h1Y - 4.5, L.stair.x - 6, 9);
  g.fillRect(6, L.h2Y - 4.5, L.stair.x - 6, 9);
  g.fillRect(6, L.h3Y - 4.5, L.stair.x - 6, 9);
  const room = (R, title, fn, doors, dash) => {
    stnRoom(g, R.x, R.y, R.w, R.h, title, floor, dash);
    for (const dx of doors) stnDoor(g, dx - 5, R.y, 10);
    stnLamp(g, R.x + R.w - 6, R.y + 6, lampCol, t + R.x * 0.001);
    fn(g, R, ctx);
  };
  room(L.desk, '值班台・交誼廳', stnRmDesk, [L.door.desk, L.door.pub]);
  room(L.dine, '餐廳・廚房', stnRmDine, [L.door.dine]);
  room(L.office, '辦公室', stnRmOffice, [L.door.office]);
  room(L.bath, '廁所・澡堂', stnRmBath, [L.door.bath]);
  room(L.comp, '空壓機', stnRmComp, [L.door.comp]);
  room(L.store, '裝備庫房', stnRmStore, [L.door.store]);
  // 樓梯
  stnRoom(g, L.stair.x, L.stair.y, L.stair.w, L.stair.h, '樓梯', floor);
  stnDoor(g, L.stairMid - 5, L.stair.y, 10);
  stnRmStair(g, L.stair, L);
  // ── 二樓 ──
  g.fillStyle = 'rgba(203,213,225,.4)';
  g.font = '600 7.5px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'bottom';
  g.fillText('二樓', 8, L.h2Y - 4.5);
  room(L.boss, '幹部寢室', stnRmBoss, [L.door.boss], true);
  room(L.crew, '隊員寢室', () => {}, [L.door.crew], true);
  room(L.wash, '洗衣間', stnRmWash, [L.door.wash], true);
  // ── 三樓 ──
  g.fillStyle = 'rgba(203,213,225,.4)';
  g.font = '600 7.5px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'bottom';
  g.fillText('三樓', 8, L.h3Y - 4.5);
  room(L.gym, '健身房', stnRmGym, [L.door.gym], true);
  room(L.brief, '勤教室', stnRmBrief, [L.door.brief], true);
  beds.forEach((bd, k) => {
    const [bx, by, bW, bH, top, rm, fem] = bd;
    const vac = isVac(k);
    stnBox(g, bx, by, bW, bH, vac ? '#2a1d1d' : rm === 'boss' ? '#26303d' : '#1e2530', 2);
    g.fillStyle = '#4b5563';
    if (rm === 'crew')
      for (const [ox, oy] of [
        [0, 0],
        [bW - 2, 0],
        [0, bH - 2],
        [bW - 2, bH - 2],
      ])
        g.fillRect(bx + ox, by + oy, 2, 2);
    if (vac) {
      stnBox(g, bx + 1.5, top ? by + 1.5 : by + bH - 6.5, bW - 3, 5, '#5b4a3a', 2.5);
      g.fillStyle = '#f59e0b';
      g.font = '700 6.5px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('缺', bx + bW / 2, by + bH / 2);
      return;
    }
    stnBox(g, bx + 2, top ? by + 1.5 : by + bH - 5, bW - 4, 3.5, '#cbd5e1', 1.5);
    if (sleepIdx.includes(k)) stnSleeper(g, bx, by, bW, bH, top, k + 20, fem);
    else stnBox(g, bx + 2, top ? by + bH - 7 : by + 2, bW - 4, 5, 'rgba(125,160,205,.45)', 1.5);
  });
  // 女寢拉簾
  const fb = beds.find((b) => b[6]);
  if (fb) {
    const cx = fb[0] - 1.5;
    g.strokeStyle = 'rgba(244,114,182,.55)';
    g.lineWidth = 1;
    g.setLineDash([2, 1.5]);
    g.beginPath();
    g.moveTo(cx, L.crew.y + 11);
    g.lineTo(cx, L.crew.y + L.crew.h - 3);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = 'rgba(244,114,182,.8)';
    g.font = '600 6px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('女寢', fb[0] + fb[2] / 2, L.crew.y + L.crew.h / 2);
  }
  // 隊員寢室置物櫃
  const C2 = L.crew,
    lockN = Math.max(2, Math.floor((C2.h - 26) / 8));
  for (let k = 0; k < lockN; k++) stnBox(g, C2.x + C2.w - 10, C2.y + 15 + k * 8, 6, 6.5, '#3b4452', 1);

  // ── 待命的人 ──
  ready.forEach((s, k) => {
    const [x, y, a, pose] = s;
    if (pose === 'shower') {
      stnPerson(g, x, y, a, { i: k + 1, t, col: '#d8b08c' });
      return;
    }
    stnPerson(g, x, y, a, {
      i: k + 1,
      t,
      sit: pose === 'sit' || pose === 'pc' || pose === 'game',
      col: pose === 'cook' ? '#e5e7eb' : undefined,
      cloth: stnCloth(life, pose, k + 1),
      pose,
    });
  });
  // 協勤的義消：交誼廳電視旁，年紀大的白髮
  const vx0 = L.desk.x + L.desk.w * 0.48 + 44;
  vols.forEach((v, k) => {
    const vx = vx0 + (k % 2) * 10,
      vy = L.desk.y + 44 + Math.floor(k / 2) * 11;
    if (vx < L.desk.x + L.desk.w - 6) stnPerson(g, vx, vy, Math.PI, { i: v.i, t, cloth: 'vol', old: v.old });
  });
  if (visitor) stnDrawVisitor(g, L, bays, visitor, t);
  if (Lr.dog) stnDrawDog(g, L, W, lead, t);
  const G = stnGear();
  for (const w of walkers) stnPerson(g, w.x, w.y, w.a, { i: w.i, gear: w.gear, walk: w.walk, t, kit: w.kit, G });
  if (lead) stnDrawBroadcast(g, W, lead, leadInc, preps, lampCol, t);
}

function stnDrawRoad(g, W) {
  g.fillStyle = '#23272e';
  g.fillRect(0, 0, W, 18);
  g.strokeStyle = 'rgba(250,204,21,.45)';
  g.setLineDash([8, 6]);
  g.beginPath();
  g.moveTo(0, 9);
  g.lineTo(W, 9);
  g.stroke();
  g.setLineDash([]);
}

/** 車庫：每輛配屬車一格，車頭朝鐵捲門；回傳各車位 */
function stnDrawGarage(g, L, us, D, floor, t) {
  const W = L.W,
    gy = L.gy,
    gh = L.gh;
  const n = Math.max(1, us.length),
    rows = n > 10 ? 2 : 1,
    perRow = Math.ceil(n / rows),
    bw = (W - 16) / perRow,
    bh = (gh - 16) / rows,
    rail = gy + gh - 6;
  stnRoom(g, 6, gy, W - 12, gh, '', floor);
  g.strokeStyle = 'rgba(0,0,0,.35)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(10, gy + gh - 2);
  g.lineTo(W - 10, gy + gh - 2);
  g.stroke();
  if (D.hose) {
    g.strokeStyle = 'rgba(148,163,184,.55)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(10, rail);
    g.lineTo(W - 10, rail);
    g.stroke();
  }
  const bays = us.map((u, i) => {
    const r = Math.floor(i / perRow),
      c = i % perRow;
    const x = 8 + c * bw,
      y = gy + 6 + r * bh;
    return { u, x, y, bw, cx: x + bw / 2, cy: y + bh / 2 + 2, sz: stnVehSize(u, bh - 14, Math.min(bw - 10, 26)) };
  });
  for (const b of bays) {
    const { u, x, y, cx, cy, sz } = b;
    const w = stnUnitWhere(u),
      prep = stnPrep(u);
    if (y < gy + 10) {
      const up = prep ? Math.min(1, stnProg(u) * 3.3) : w === 'out' ? 1 : 0;
      g.fillStyle = '#8a8a84';
      g.fillRect(x + 3, gy - 2, bw - 6, 4 * (1 - up) + 1);
    }
    g.strokeStyle = 'rgba(250,204,21,.32)';
    g.setLineDash([3, 3]);
    g.strokeRect(x + 2, y + 2, bw - 4, bh - 4);
    g.setLineDash([]);
    if (w !== 'out' || prep) {
      const out = prep && u.turn < 2 ? (1 - u.turn / 2) * (cy + bh) : 0;
      g.save();
      g.beginPath();
      g.rect(0, 0, W, gy + gh);
      g.clip();
      stnDrawVeh(g, u, cx, cy, sz, t, out, D.hose ? rail : undefined);
      g.restore();
    }
    g.fillStyle = 'rgba(226,232,240,.85)';
    g.font = '700 8px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    if (w === 'fix') {
      g.fillStyle = 'rgba(15,23,42,.6)';
      g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      g.fillStyle = '#fbbf24';
      g.font = '700 9px ' + FONT;
      g.textBaseline = 'middle';
      g.fillText('🔧 維修', cx, cy);
    } else if (w === 'out' && !prep) {
      g.fillStyle = 'rgba(148,163,184,.75)';
      g.font = '600 8.5px ' + FONT;
      g.textBaseline = 'middle';
      g.fillText(String(u.cs).slice(-4), cx, cy - 6);
      g.fillStyle = '#7db3e8';
      g.fillText(stnUnitState(u), cx, cy + 6);
      if (stnNewVeh(u) && D.hose) {
        g.strokeStyle = '#d97706';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(cx + 6, rail);
        g.lineTo(cx + 6, rail - 8);
        g.stroke();
      }
    } else g.fillText(String(u.cs).slice(-4), cx, y + bh - 3);
  }
  return bays;
}

/**
 * 著裝區：每位乘員一格個人裝備櫃（帽、衣、鞋），救助編組多一個救助繩包；
 * 顏色跟著局本部裝備線升級；被取走或車在外時空著。義消的橘色防火衣掛最後一格
 */
function stnDrawGearRack(g, L, hooks, taken, D, bays) {
  const W = L.W,
    y0 = L.cy0 + 2;
  const G = stnGear();
  stnRoom(g, 6, L.cy0, W - 12, L.ch0, '', 'rgba(255,255,255,.02)');
  hooks.forEach((hs, bi) => {
    const u = bays[bi].u;
    const cw = Math.min(11, bays[bi].bw / hs.length - 1.5);
    hs.forEach((hx, k) => {
      const kit = stnKitOf(u, k),
        K = stnKitLook(kit, G);
      // 櫃體
      g.fillStyle = '#262c35';
      g.fillRect(hx - cw / 2, y0, cw, 12);
      g.strokeStyle = 'rgba(148,163,184,.3)';
      g.lineWidth = 0.6;
      g.strokeRect(hx - cw / 2 + 0.3, y0 + 0.3, cw - 0.6, 11.4);
      if (taken.has(bi + '|' + k)) return;
      // 頭盔（上層）
      g.fillStyle = K.helmet;
      g.beginPath();
      g.arc(hx - cw * 0.18, y0 + 3, 1.9, 0, Math.PI * 2);
      g.fill();
      if (K.ridge) {
        g.fillStyle = K.ridge;
        g.fillRect(hx - cw * 0.18 - 0.35, y0 + 1.2, 0.7, 3.6);
      }
      // 救助繩包／救護包（上層右）
      if (kit === 'resc') {
        g.fillStyle = '#ea580c';
        g.fillRect(hx + cw * 0.08, y0 + 1.5, 2.6, 3);
      } else if (kit === 'ems') {
        g.fillStyle = '#dc2626';
        g.fillRect(hx + cw * 0.08, y0 + 1.6, 2.8, 2.6);
      }
      // 衣服（中層）
      g.fillStyle = K.coat;
      g.fillRect(hx - cw / 2 + 1.2, y0 + 5.5, cw - 2.4, 3.2);
      g.fillStyle = K.trim;
      g.fillRect(hx - cw / 2 + 1.2, y0 + 7, cw - 2.4, 0.6);
      // 鞋（下層，靴子插在褲管裡）
      g.fillStyle = K.boots === '#14141a' ? '#0b0b0e' : K.boots;
      g.fillRect(hx - 2.2, y0 + 9.4, 1.8, 2);
      g.fillRect(hx + 0.4, y0 + 9.4, 1.8, 2);
    });
  });
  if (D.vol) {
    const hx = W - 13;
    g.fillStyle = '#262c35';
    g.fillRect(hx - 4, y0, 8, 12);
    g.fillStyle = '#f97316';
    g.fillRect(hx - 3, y0 + 5.5, 6, 3.2);
    g.fillStyle = 'rgba(214,255,110,.9)';
    g.fillRect(hx - 3, y0 + 7, 6, 0.6);
    g.fillStyle = '#f97316';
    g.beginPath();
    g.arc(hx - 1, y0 + 3, 1.8, 0, Math.PI * 2);
    g.fill();
  }
}

/** 門口的黑狗「水帶」：平時趴在交誼廳，警鈴一響就衝到車庫門口 */
function stnDrawDog(g, L, W, lead, t) {
  const dx = lead ? W - 30 + Math.sin(t * 6) * 2 : L.desk.x + L.desk.w - 22 + Math.sin(t * 0.7) * 2,
    dy = lead ? L.gy + 8 : L.yA + 52;
  g.fillStyle = '#0b0b0b';
  scRR(g, dx - 6, dy - 2.5, 12, 5, 2.5);
  g.fill();
  g.beginPath();
  g.arc(dx + 6, dy - 1, 2.8, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#0b0b0b';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(dx - 6, dy);
  g.lineTo(dx - 9, dy + Math.sin(t * (lead ? 14 : 3)) * 2);
  g.stroke();
}

/** 派遣廣播：馬路上方報案件類別、地址與出勤車號（太長時捲動） */
function stnDrawBroadcast(g, W, lead, leadInc, preps, lampCol, t) {
  const kn = leadInc && KIND[leadInc.k] ? KIND[leadInc.k].n : '出勤';
  const addr = leadInc
    ? typeof addrKnown === 'function' && !addrKnown(leadInc)
      ? '位置確認中'
      : leadInc.addr || ''
    : '';
  const who = preps.map((u) => String(u.cs).slice(-4)).join('、');
  const txt = '📢 ' + kn + (addr ? '・' + addr : '') + '　' + who + ' 出勤';
  g.font = '700 9.5px ' + FONT;
  const tw = Math.min(W - 12, g.measureText(txt).width + 14);
  const bx = (W - tw) / 2,
    by = 1;
  g.fillStyle = 'rgba(8,10,14,.88)';
  scRR(g, bx, by, tw, 16, 4);
  g.fill();
  g.strokeStyle = lampCol || '#f5b81f';
  g.lineWidth = 1.2;
  g.stroke();
  g.save();
  g.beginPath();
  g.rect(bx + 4, by, tw - 8, 16);
  g.clip();
  g.fillStyle = '#f8fafc';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  const over = g.measureText(txt).width - (tw - 10);
  const sx = over > 0 ? -((t * 22) % (over + 30)) : 0;
  g.fillText(txt, bx + 6 + sx, by + 8.5);
  g.restore();
}
