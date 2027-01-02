// 分隊平面圖：整張俯視圖組合（狀態與人員配置在 stn-plan.js，這裡只負責畫）
// 上方馬路與車庫（車頭朝鐵捲門）、著裝區（每台車乘員一組頭盔防火衣）、一樓兩排房間與走廊、右側樓梯間、二樓寢室與洗衣間
// 出勤時：各房間燈號依案件類別閃、響派遣音、馬路上方廣播案件與地址；人員從所在房間（或二樓床位）沿走廊與樓梯
// 到著裝區穿防火衣戴頭盔，再走到駕駛室旁上車，倒數最後 2 秒車輛駛出。時間取自模擬，畫面只讀不寫
'use strict';

function drawStnView() {
  const cv = /** @type {HTMLCanvasElement | null} */ (document.getElementById('stnView'));
  if (!cv || selStn === null) return;
  const si = selStn;
  const us = stnUnits(si);
  const W = cv.clientWidth || 340,
    geo = stnGeo(si, us),
    H = geo.H;
  const g = cvFit(cv, W, H);
  if (!g) return;
  const t = performance.now() / 1000;
  const st = stnState(si, us);
  const { C, D, Lr } = st;
  const L = stnKindLayout(stnLayout(W, H, stnLevels(geo.slots), geo.top), stnKind(si));
  L.slots = geo.slots;
  L.court = geo.top && stnTopEmpty(si);
  L.topKey = geo.top ? stnTopKey(si) : '';
  const preps = us.filter(stnPrep);
  for (const id of STN_T0.keys()) if (!us.some((u) => u.id === id && stnLeave(u))) STN_T0.delete(id);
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
  const kind = stnKind(si);
  // 有出勤時一律照出勤畫面；其餘每遊戲分鐘才重算一次
  const life = lead
    ? { ...st.life, mode: 'day', gameNight: false, run: 0, tea: false, drink: false, stairRun: false }
    : { ...st.life };
  const F = { ...st.F };
  if (life.gameNight) F.gaming = true;
  if (life.mode === 'night') F.cooking = false;
  const visitor = lead ? null : st.visitor,
    fam = st.visitor && st.visitor.k === 'fam' ? st.visitor : null;
  const vols = st.vols;

  const later = stnBase(g, L, si, {
    used: us.length,
    sky: st.life.hr >= 7 && st.life.hr < 17 ? 'day' : st.life.hr >= 5 && st.life.hr < 19 ? 'dusk' : 'night',
    poster: D.poster,
    mess: D.mess,
    board: D.board,
    vol: D.vol,
    extractor: F.extractor,
    ems: S.gear && S.gear.ems ? S.gear.ems : 0,
  });
  if (later) return;
  stnKindRoad(g, W, kind);
  const bays = stnDrawGarage(g, L, us, D, t);
  stnSweep(g, L, bays);
  stnLamp(g, W - 14, L.gy + 8, lampCol, t);

  // ── 人員配置（stn-plan.js） ──
  const P = stnPlan(L, us, C, D, F, life, bays);
  const { ready, hooks, taken, walkers } = P;
  stnDrawGearRack(g, L, hooks, taken, D, bays);

  // ── 一樓 ──
  const ctx = { t, lead, leadP, lampCol, L: Lr, D, C, ...F, life, visitor };
  const room = (R, title, fn) => {
    fn(g, R, ctx);
    stnLamp(g, R.x + R.w - 6, R.y + 6, lampCol, t + R.x * 0.001);
    g.fillStyle = '#f1f5f9';
    g.font = '600 8px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    stnTxt(g, title, R.x + 4, R.y + 3);
  };
  room(L.desk, '值班台・交誼廳', stnRmDesk);
  room(L.dine, '餐廳・廚房', stnRmDine);
  room(L.office, '辦公室', stnRmOffice);
  room(L.bath, '廁所・澡堂', stnRmBath);
  room(L.comp, '空壓機', stnRmComp);
  room(L.store, '裝備庫房', stnRmStore);
  // 樓梯
  stnRmStair(g, L);
  // ── 二樓 ──
  room(L.boss, '幹部寢室', stnRmBoss);
  room(L.crew, '隊員寢室', () => {});
  room(L.wash, '洗衣間', stnRmWash);
  // ── 三樓 ──
  room(L.gym, '健身房', stnRmGym);
  room(L.brief, '勤教室', stnRmBrief);
  // ── 四樓：大型分隊的特色空間或設施 ──
  if (L.top) {
    const [tn, tf] = stnTopRoom(si);
    room(L.top, tn, tf);
    if (L.cache) room(L.cache, '器材倉儲', () => {});
  }
  stnDrawDorm(g, L, P, si);
  stnAmbBack(g, L, life, t, lead);

  if (life.mode === 'drill') stnDrawDrill(g, L, bays, life, t);
  rbDrawWorn(g, L, W, H, D.rb);
  // ── 待命的人 ──
  const famIn = !!fam && !lead && stnFamTake(fam, ready);
  if (!lead) stnAmbWalk(L, ready, life, t, si);
  life.con = lead ? '' : stnConNow(si, life, L, ready);
  ready.forEach((s, k) => {
    const [x, y, a, pose, rm, walk, item] = s;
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
      walk: !!walk,
      eat: rm === 'dine' && pose === 'sit' && stnMealHour(life),
    });
    if (pose === 'carry') stnAmbCarry(g, x, y, a, item);
  });
  stnDrawConsole(g, L, si, life, ready, t);
  // 協勤的義消：交誼廳電視旁，年紀大的白髮
  const volSpk = [];
  const vx0 = L.desk.x + L.desk.w * 0.48 + 44;
  vols.forEach((v, k) => {
    const vx = vx0 + (k % 2) * 10,
      vy = L.desk.y + 44 + Math.floor(k / 2) * 11;
    if (vx >= L.desk.x + L.desk.w - 6) return;
    stnPerson(g, vx, vy, Math.PI, { i: v.i, t, cloth: 'vol', old: v.old });
    volSpk.push({ x: vx, y: vy, tag: 'vol', rm: 'desk' });
  });
  stnDrawLifeExtras(g, L, life, t);
  stnDrawPets(g, { L, W, life, lead: !!lead, t, si, us, bays, ready, dog: Lr.dog });
  // 洽公標籤畫在貓狗之後，才不會被蓋住
  if (fam) stnDrawFamily(g, L, fam, st.life, famIn, !!lead, t);
  else if (visitor) stnDrawVisitor(g, L, bays, visitor, t);
  stnAmbFront(g, L, P, bays, life, F, t, lead);
  const G = stnGear();
  for (const w of walkers)
    stnPerson(g, w.x, w.y, w.a, {
      i: w.i,
      gear: w.gear,
      walk: w.walk,
      t,
      kit: w.kit,
      G,
      cloth: w.sub ? 'sub' : undefined,
    });
  if (lead) stnDrawBroadcast(g, W, lead, leadInc, preps, lampCol, t);
  if (!stnDrawTurnout(g, L, si, preps, walkers, bays, C, t, ready) && !lead)
    stnDrawTalk(g, L, si, life, ready, volSpk, visitor, C, t, bays, famIn);
  if (fam && lead) stnFamBye(g, L, fam, st.life, leadP);
}

/** 門前的路：柏油、中線，靠車庫這側是禁停的黃網線 */
function stnDrawRoad(g, W) {
  g.fillStyle = '#33383e';
  g.fillRect(0, 0, W, 18);
  for (let i = 0; i < W / 3; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.14)';
    g.fillRect(hsh(i, 681) * W, hsh(i, 682) * 18, 1.4, 1);
  }
  g.fillStyle = '#e0b32e';
  for (let x = -4; x < W; x += 14) g.fillRect(x, 5.6, 8, 1);
  g.strokeStyle = 'rgba(224,179,46,.75)';
  g.lineWidth = 0.9;
  g.strokeRect(8, 11.5, W - 16, 6);
  g.beginPath();
  for (let x = 8; x < W - 14; x += 6) {
    g.moveTo(x, 17.5);
    g.lineTo(x + 6, 11.5);
    g.moveTo(x, 11.5);
    g.lineTo(x + 6, 17.5);
  }
  g.stroke();
}

// 返隊倒車入庫：返隊途中最後約 2.5 格從門外倒車進來，停好前到隊就接著倒完（約 2.5 秒）
const STN_BACK_R = 2.5;
/** @type {Map<number, number>} 車輛回到車庫的時間（performance.now）；只在平面圖開著時記 */
const STN_HOME_T = new Map();
/** @type {Map<number, string>} 上一畫格的在隊狀態 */
const STN_WAS = new Map();
/** 倒車入庫的位移比例（0 = 停好；1 = 還在門外），沒有在倒車時回傳 null */
function stnBackIn(u) {
  const w = stnUnitWhere(u),
    was = STN_WAS.get(u.id);
  STN_WAS.set(u.id, w);
  const now = performance.now();
  if (u.st === 'back') {
    const sp = SPOT[u.si];
    const d = sp && sp.p ? Math.hypot(u.x - sp.p[0], u.y - sp.p[1]) : 99;
    return d < STN_BACK_R ? 0.35 + 0.65 * (d / STN_BACK_R) : null;
  }
  if (w === 'home' && was === 'out') STN_HOME_T.set(u.id, now);
  const t0 = STN_HOME_T.get(u.id);
  if (t0 === undefined || w !== 'home') return null;
  const k = (now - t0) / 2500;
  if (k >= 1) {
    STN_HOME_T.delete(u.id);
    return null;
  }
  return 0.35 * (1 - k) * (1 - k);
}
/** 整裝出勤的車警示燈亮起：LED 燈把車庫一閃一閃照紅，舊式旋轉燈才是兩道紅光繞著掃 */
function stnSweep(g, L, bays) {
  if (!SKYFX.on) return;
  g.save();
  g.beginPath();
  g.rect(6, L.gy, L.W - 12, L.gh);
  g.clip();
  g.globalCompositeOperation = 'lighter';
  const R = STN_GH * 1.5;
  for (const b of bays) {
    if (unitNoLamp(b.u) || !stnPrep(b.u) || stnProg(b.u) > 0.97) continue;
    const y = b.cy - b.sz.L * 0.32,
      F = skyLamps(b.u, tacUidN(b.u.id)),
      gr = g.createRadialGradient(b.cx, y, 2, b.cx, y, R);
    gr.addColorStop(0, 'rgba(255,60,48,.42)');
    gr.addColorStop(1, 'rgba(255,40,36,0)');
    g.fillStyle = gr;
    if (F.an === null) {
      g.globalAlpha = 0.8 * skyLampK(F);
      g.fillRect(b.cx - R, y - R, R * 2, R * 2);
      continue;
    }
    g.globalAlpha = 1;
    for (let k = 0; k < 2; k++) {
      const a = F.an + k * Math.PI;
      g.beginPath();
      g.moveTo(b.cx, y);
      g.arc(b.cx, y, R, a - 0.3, a + 0.3);
      g.fill();
    }
  }
  g.restore();
}
/** 兩層車庫之間的車道：後層的車由這裡繞出去 */
function stnDrawLane(g, W, y) {
  g.fillStyle = '#33383e';
  g.fillRect(4, y, W - 8, STN_LANE);
  g.strokeStyle = 'rgba(224,179,46,.8)';
  g.lineWidth = 1;
  g.setLineDash([8, 6]);
  g.beginPath();
  g.moveTo(74, y + STN_LANE / 2);
  g.lineTo(W - 24, y + STN_LANE / 2);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = '#e2e8f0';
  g.font = '600 8px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText('後層車庫車道', 12, y + STN_LANE / 2);
  g.fillText('▶', W - 20, y + STN_LANE / 2);
}
/** 鐵捲門：關著是一片片門片，打開時捲到上面、外面的光照進來 @param {any} g @param {number} x @param {number} gy @param {number} w @param {number} up 0 關、1 全開 */
function stnDrawShutter(g, x, gy, w, up) {
  const h = 5.4 * (1 - up) + 1.2;
  if (up > 0) {
    g.fillStyle = '#3a4046';
    g.fillRect(x, gy - 2.4, w, 6);
    const gr = g.createLinearGradient(0, gy + 3, 0, gy + 34);
    gr.addColorStop(0, 'rgba(225,238,250,' + (0.2 * up).toFixed(2) + ')');
    gr.addColorStop(1, 'rgba(225,238,250,0)');
    g.fillStyle = gr;
    g.fillRect(x, gy + 3, w, 31);
  }
  g.fillStyle = '#a8adb0';
  g.fillRect(x, gy - 2.4, w, h);
  g.fillStyle = 'rgba(40,46,50,.55)';
  for (let y = 1.1; y < h; y += 1.5) g.fillRect(x, gy - 2.4 + y, w, 0.5);
}
/** 空著的車位：捲門關著（地上放的東西在 stn-shell.js 的 stnPaintFreeBay） */
function stnDrawFreeBays(g, L, from, n, perRow, bw) {
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '600 8px ' + FONT;
  for (let i = from; i < n; i++) {
    const x = 8 + (i % perRow) * bw,
      gy = L.gy + Math.floor(i / perRow) * (STN_GH + STN_LANE);
    stnDrawShutter(g, x + 3, gy, bw - 6, 0);
    g.fillStyle = 'rgba(226,232,240,.7)';
    stnTxt(g, '空位', x + bw / 2, gy + 20);
  }
}
/** 車庫：每輛配屬車一格，車頭朝鐵捲門；車多的分隊分前後兩層，各有鐵捲門。回傳各車位 */
function stnDrawGarage(g, L, us, D, t) {
  const W = L.W,
    n = Math.max(1, us.length, L.slots || 0),
    perRow = Math.ceil(n / L.lv),
    bw = (W - 16) / perRow,
    bh = STN_GH - 16;
  for (let r = 0; r < L.lv; r++) {
    const gy = L.gy + r * (STN_GH + STN_LANE);
    if (r) stnDrawLane(g, W, gy - STN_LANE);
    if (!D.hose) continue;
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(200,210,218,.8)';
    g.beginPath();
    g.moveTo(10, gy + STN_GH - 6);
    g.lineTo(W - 10, gy + STN_GH - 6);
    g.stroke();
  }
  stnDrawFreeBays(g, L, us.length, n, perRow, bw);
  const bays = us.map((u, i) => {
    const r = Math.floor(i / perRow),
      x = 8 + (i % perRow) * bw,
      gy = L.gy + r * (STN_GH + STN_LANE),
      y = gy + 6;
    return {
      u,
      r,
      gy,
      x,
      y,
      bw,
      cx: x + bw / 2,
      cy: y + bh / 2 + 2,
      sz: stnVehSize(u, bh - 14, Math.min(bw - 10, 26)),
    };
  });
  for (const b of bays) {
    const { u, x, y, gy, cx, cy, sz } = b,
      rail = gy + STN_GH - 6,
      top = b.r ? gy - STN_LANE : 0; // 後層的車開到車道為止
    const w = stnUnitWhere(u),
      prep = stnLeave(u),
      back = stnBackIn(u),
      shop = depotNeeds(u);
    const up = prep ? Math.min(1, stnProg(u) * 3.3) : w === 'out' || back !== null || stnSvcKind(u) === 'wash' ? 1 : 0;
    stnDrawShutter(g, x + 3, gy, bw - 6, up);
    const svc = stnSvcKind(u);
    if (svc) {
      g.save();
      g.beginPath();
      g.rect(0, top, W, gy + STN_GH - top);
      g.clip();
      stnDrawSvc(g, b, y + bh - 2, t);
      g.restore();
    } else if ((w !== 'out' && !shop) || prep || back !== null) {
      // 全員上車後才開出車庫（stn-plan.js 的人員在進度 84% 前坐好）
      const pg = prep ? stnProg(u) : 0,
        run = cy - top + bh;
      const out = back !== null ? back * run : pg > 0.86 ? ((pg - 0.86) / 0.14) * run : 0;
      g.save();
      g.beginPath();
      g.rect(0, top, W, gy + STN_GH - top);
      g.clip();
      stnDrawVeh(g, u, cx, cy, sz, t, out, D.hose ? rail : undefined);
      g.restore();
    }
    g.fillStyle = '#f1f5f9';
    // 車位窄時字縮小一點，隔壁的車號才不會連在一起
    g.font = '700 ' + Math.min(8, (bw - 3) / 3.3).toFixed(1) + 'px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    if (shop) {
      // 車在訓練中心保養廠：車位空著
      g.fillStyle = '#fbbf24';
      g.font = '700 8.5px ' + FONT;
      g.textBaseline = 'middle';
      stnTxt(g, String(u.cs).slice(-4), cx, cy - 7);
      const dw = depotWaiting(u) ? '排隊' : '施工',
        full = '🔧 保養廠' + dw;
      // 車位窄時縮成兩個字，才不會和隔壁車位疊在一起
      stnTxt(g, g.measureText(full).width <= bw ? full : '送修' + dw, cx, cy + 6, bw);
    } else if (svc) {
      // 清消、檢修：車身中段標車號與目前在做什麼
      const s = svc === 'wash' ? STN_WASH_TXT[stnWashStage(u)] : '隊上檢修',
        ly = b.cy - (svc === 'wash' ? STN_WASH_OUT * 0.8 : 0);
      stnBox(g, cx - bw * 0.42, ly - 9, bw * 0.84, 19, 'rgba(15,23,42,.88)', 2);
      g.textBaseline = 'middle';
      g.font = '700 ' + Math.min(8, bw * 0.17).toFixed(1) + 'px ' + FONT;
      g.fillStyle = '#e2e8f0';
      stnTxt(g, u.cs, cx, ly - 4, bw * 0.78);
      g.font = '700 ' + Math.min(7, (bw * 0.78) / s.length).toFixed(1) + 'px ' + FONT;
      g.fillStyle = '#7dd3fc';
      stnTxt(g, s, cx, ly + 5);
    } else if (w === 'fix') {
      g.fillStyle = 'rgba(15,23,42,.6)';
      g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      g.fillStyle = '#fbbf24';
      g.font = '700 9px ' + FONT;
      g.textBaseline = 'middle';
      stnTxt(g, rbHeld(u) ? '🔧 換新' : '🔧 維修', cx, cy);
    } else if (back !== null) {
      g.fillStyle = '#fbbf24';
      stnTxt(g, '倒車入庫', cx, y + bh - 3);
    } else if (w === 'out' && !prep) {
      g.fillStyle = '#cbd5e1';
      g.font = '600 8.5px ' + FONT;
      g.textBaseline = 'middle';
      stnTxt(g, String(u.cs).slice(-4), cx, cy - 6);
      g.fillStyle = '#93c5fd';
      stnTxt(g, stnUnitState(u), cx, cy + 6);
      if (D.hose) {
        g.strokeStyle = '#d97706';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(cx + 6, rail);
        g.lineTo(cx + 6, rail - 8);
        g.stroke();
      }
    } else stnTxt(g, String(u.cs).slice(-4), cx, y + bh - 3);
  }
  return bays;
}

/**
 * 著裝區：每位乘員一格個人裝備櫃（帽、衣、鞋），救助編組多一個救助繩包；
 * 顏色跟著局本部裝備線升級；被取走或車在外時空著。義消的橘色防火衣掛最後一格
 */
function stnDrawGearRack(g, L, hooks, taken, D, bays) {
  const key =
    'rack|' +
    JSON.stringify(stnGear()) +
    '|' +
    (D.vol ? 1 : 0) +
    '|' +
    bays.map((b) => b.u.id + b.u.code + stnCrewN(b.u)).join(',') +
    '|' +
    [...taken].sort().join(',');
  stnBlit(g, key, 0, L.cy0 - 1, L.W, L.ch0 + 2, (gg) => stnPaintGearRack(gg, L, hooks, taken, D, bays));
}

function stnPaintGearRack(g, L, hooks, taken, D, bays) {
  const W = L.W,
    y0 = L.cy0 + 2;
  const G = stnGear();
  // 整排鐵櫃的背板與掛鉤
  g.fillStyle = '#3c464e';
  g.fillRect(8, y0 - 1, W - 16, 13.6);
  g.fillStyle = 'rgba(255,255,255,.16)';
  g.fillRect(8, y0 - 1, W - 16, 0.7);
  g.fillStyle = '#2a3239';
  for (let x = 14; x < W - 12; x += 6) g.fillRect(x, y0 + 2, 0.7, 8.6);
  hooks.forEach((hs, bi) => {
    const u = bays[bi].u;
    const cw = Math.min(11, bays[bi].bw / L.lv / hs.length - 1.5);
    hs.forEach((hx, k) => {
      const kit = stnKitOf(u, k),
        K = stnKitLook(kit, G);
      // 櫃體
      g.fillStyle = '#1d242a';
      g.fillRect(hx - cw / 2, y0, cw, 12);
      g.fillStyle = '#66727c';
      g.fillRect(hx - cw / 2, y0 + 4.7, cw, 0.6);
      g.strokeStyle = 'rgba(178,190,198,.85)';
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

/** 派遣廣播：馬路上方報案件類別、地址與出勤車號（太長時捲動） */
function stnDrawBroadcast(g, W, lead, leadInc, preps, lampCol, t) {
  const kn = leadInc && KIND[leadInc.k] ? caseNm(leadInc) : '出勤';
  const addr = leadInc ? (!addrKnown(leadInc) ? '位置確認中' : leadInc.addr || '') : '';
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
