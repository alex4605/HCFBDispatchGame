// 互動回歸測試 83～88：高速公路行車、院內走路速度、支援救護車不重複送醫、醫院專科能力、戰術鏡頭、選單與讀檔
'use strict';
const { check, createAppSandbox } = require('./harness');

const road83 = createAppSandbox({ seed: 5 }).run(`(() => {
  S.spawn = 1e9;
  const o = {}, ends = SPOT.filter((s) => s.x), out = [], pv = new Map();
  S.units.filter((u) => u.st === 'idle' && CODE[u.code].s && !isBoat(u.code)).slice(0, 40).forEach((u, i) => {
    const p = chase(baseF(ends[(i * 17 + 5) % ends.length], 0), u);
    if (!p || p.length < 40 || !p.some((q) => q[2])) return;
    u.path = p; u.st = 'back'; u.turn = 0; out.push(u);
  });
  let n = 0, jump = 0, back = 0;
  for (let f = 0; f < 60 * 45; f++) {
    step(1 / 60);
    for (const u of out) {
      if (u.st !== 'back' || !u.path.length) { pv.delete(u.id); continue; }
      const h = !!hwPose(u), v = mapUnitVisual(u, 70), q = { x: (v.cx / 70) * 20, y: (v.cy / 70) * 20, hd: v.hd, h, ux: u.x * 20, uy: u.y * 20 }, p = pv.get(u.id);
      pv.set(u.id, q);
      if (!p || !(h || p.h)) continue;
      const dx = q.x - p.x, dy = q.y - p.y, mv = Math.hypot(q.ux - p.ux, q.uy - p.uy);
      n++;
      if (dx * Math.cos(q.hd) + dy * Math.sin(q.hd) < -0.5) back++;
      if (Math.hypot(dx, dy) > mv * 2.2 + 0.3) jump++;
    }
  }
  return { ok: out.length > 5 && n > 3000 && !jump && !back, cars: out.length, n, jump, back };
})()`);
check('83. 高速公路上的車沿車道平順前進：不左右跳、不倒退', road83.ok, road83);

const hand84 = createAppSandbox({ seed: 23 }).run(`(() => {
  const o = {}, T0 = S.t, T = HAND_BASE, u = S.units.find((x) => isAmb(x));
  o.len = HAND_BASE >= 20 && HAND_CLEAN < HAND_BASE / 2;
  let top = 0;
  const vs = [];
  for (const [hi, d, c] of [[0, '', 0], [0, 'trauma', 1], [1, '', 0], [6, 'psy', 0]]) {
    S.t = T0; S.hospPt = []; HOSP_AT.clear();
    const H = HOSP[hi]; u.st = 'give'; u.x = H.x[0]; u.y = H.x[1]; u.path = [];
    u.hpt = [{ d, c, z: 0 }]; hospAdmit(u, hi, T); HOSP_HAND.set(u, { T, ex: 0, down: 0 }); u.wait = T; hospTick();
    const P = hospvPlan(hospLoad(hi)), a = HOSP_AT.get(u.id), last = [];
    for (let e = 0.1; e < T; e += 0.05) {
      u.wait = T - e; S.t = T0 + e;
      const s = hospStage(u), w = hospCrew(u, a, hospvCar(a, P.L, s), P.L, P.Q, s);
      w.man.forEach((m, i) => {
        const q = last[i];
        if (m && q) { const v = Math.hypot(m.x - q.x, m.y - q.y) / 0.05; if (v > 0.2) vs.push(v); top = Math.max(top, v); }
        last[i] = m;
      });
    }
  }
  vs.sort((a, b) => a - b);
  // 多半是走路的速度；推床轉彎時兩端甩得快一點，沒有瞬移
  o.walk = vs[vs.length >> 1] < 3 && vs[Math.floor(vs.length * 0.9)] < 6.5 && top < 25;
  // 移車停進暫停格後關警示燈，在車道上時開著
  u.st = 'give'; HOSP_HAND.set(u, { T, ex: 0, down: 0 });
  u.wait = T - 1; o.on = !hospParked(u) && !tacLightOff(u);
  u.wait = 1; o.off = hospParked(u) && tacLightOff(u);
  u.st = 'clean'; o.clean = tacLightOff(u);
  u.st = 'idle'; o.ok = Object.values(o).every(Boolean);
  return Object.assign(o, { mid: +vs[vs.length >> 1].toFixed(2), p90: +vs[Math.floor(vs.length * 0.9)].toFixed(2), top: +top.toFixed(1) });
})()`);
check('84. 到院交接：人用走的、交接比清消久；救護車停進暫停格後關警示燈', hand84.ok, hand84);

const amb85 = createAppSandbox({ seed: 9 }).run(`(() => {
  const o = {};
  // 同一位患者派兩台救護車：只有一台送醫，另一台直接返隊，也只登記一位病人
  let runs = 0, twice = 0, homeN = 0;
  S.spawn = 1e9;
  for (let k = 0; k < 6; k++) {
    S.inc.length = 0; S.hospPt = [];
    for (const u of S.units) if (u.st !== 'idle') { u.st = 'idle'; u.inc = null; u.path = []; }
    reindex();
    let inc = null;
    for (let i = 0; i < 20 && !inc; i++) inc = spawn({ k: 'ems' });
    if (!inc) continue;
    inc.dl = inc.left = 1e6; inc.pm.noTx = 0;
    const A = S.units.filter((u) => isAmb(u) && u.st === 'idle').sort((a, b) => etaTo(a, inc) - etaTo(b, inc)).slice(0, 2);
    A.forEach((u, i) => send(inc, u, i ? 'BLS' : 'ALS'));
    const went = new Set();
    for (let i = 0; i < 6000; i++) {
      step(0.1);
      for (const u of A) if (u.st === 'hosp' || u.st === 'give') went.add(u.id);
      if (i > 200 && A.every((u) => u.st === 'idle')) break;
    }
    if (!went.size) continue; // 現場宣告死亡等不送醫的
    runs++;
    if (went.size > 1) twice++; else homeN++;
  }
  o.once = runs > 0 && twice === 0 && homeN === runs;
  // 有專科能力的中度級醫院
  const M = (n) => EMOC_HOSP_META.find((m) => m.name === n), can = (n, d) => hospTakes(M(n), d);
  o.ami = can('大仁醫院', 'cath') && !can('大仁醫院', 'stroke') && hospCap(M('大仁醫院')).cath;
  o.army = ['cath', 'stroke', 'trauma'].every((d) => can('陸軍港都總醫院', d)) && M('陸軍港都總醫院').adv.includes('icu');
  o.stroke = can('小澳醫院', 'stroke') && !can('小澳醫院', 'cath') && can('旗峰醫院', 'stroke') && M('旗峰醫院').adv.includes('icu');
  o.none = !can('張綜合醫院', 'cath') && !can('張綜合醫院', 'stroke');
  // 仍是中度級：不配 Doctor Car
  emsProtoEnsure().unlocked.doctor_car = 2;
  o.dc = HOSP.every((_, i) => !!hospDocCar(i) === (EMOC_HOSP_META[i].tier === 'heavy'));
  // 位置：岡原在市區以北，毅大與旗峰靠山
  const H = (n) => HOSP.find((h) => h.n === n), hill = (h) => { let k = 0; for (let x = -5; x < 8; x++) for (let y = -5; y < 8; y++) if (TR[K(h.p[0] + x, h.p[1] + y)] === 2) k++; return k; };
  o.pos = H('岡原醫院').p[1] < OY && hill(H('毅大醫院')) > 40 && hill(H('旗峰醫院')) > 40 && HOSP.length === EMOC_HOSP_META.length && HOSP.every((h, i) => h.n === EMOC_HOSP_META[i].name);
  o.ok = Object.values(o).every(Boolean);
  return Object.assign(o, { runs, twice });
})()`);
check('85. 同一位患者只由一台救護車送醫；中度級醫院的專科能力與新位置', amb85.ok, amb85);

const cam86 = createAppSandbox({ seed: 86 }).run(`(() => {
  const o = {};
  TRAIN.pass = TRAIN.pass.map(() => true);
  let inc;
  for (let i = 0; i < 20 && !inc; i++) inc = spawn({ k: 'mfire' });
  sendLv(inc, 1); auto(inc);
  for (let i = 0; i < 4000 && !inc.rev; i++) step(0.1);
  tacOpen(inc);
  for (let i = 0; i < 300; i++) step(0.1);
  tW = 1100; tH = 700; drawTac();
  const r0 = RNG_ST, r = tcv.getBoundingClientRect(),
    ev = (type, x, y, m) => tcv.dispatchEvent(Object.assign({ type, clientX: r.left + x, clientY: r.top + y, button: 0, pointerId: 1, pointerType: 'mouse', target: tcv, preventDefault() {}, stopPropagation() {} }, m)),
    drag = (m, x1, y1) => { ev('pointerdown', 600, 300, m); ev('pointermove', (600 + x1) / 2, (300 + y1) / 2, m); ev('pointermove', x1, y1, m); ev('pointerup', x1, y1, m); },
    z0 = tacVz(inc).z;
  tcv.setPointerCapture = tcv.setPointerCapture || (() => {});
  ev('wheel', 600, 300, { deltaX: 0, deltaY: -300, deltaMode: 0 });
  ev('wheel', 600, 300, { deltaX: 0, deltaY: -300, deltaMode: 0 });
  o.zoom = tacVz(inc).z > z0 * 1.2;
  for (const button of [0, 2]) {
    const a = { ...tacVz(inc) };
    drag({ button }, 560, 280);
    const b = tacVz(inc);
    o['pan' + button] = b.x > a.x + 10 && b.y > a.y + 5 && b.z === a.z && !TAC.mnu && !TAC.pin && !TAC.mid;
  }
  // 沒有拖曳的右鍵照樣開選單
  let c = null;
  const ask = tacMenuAsk;
  tacMenuAsk = (...q) => { c = q; };
  ev('pointerdown', 600, 300, { button: 2 }); o.wait = c === null; ev('pointerup', 601, 300, { button: 2 });
  tacMenuAsk = ask;
  o.menu = !!c;
  // 放大後字卡縮小
  o.card = tacCardK() < 1 && tacCardK() * tacVz(inc).z < tacVz(inc).z * 0.95 && mapTagK(150) < mapTagK(40) && mapTagK(40) === 1;
  drawTac();
  // 看全圖後 Shift＋拖曳框選
  tacCamKey({ code: 'Home', key: 'Home' }); drawTac();
  TAC.ms = []; TAC.sq = null;
  ev('pointerdown', 200, 40, { shiftKey: true }); ev('pointermove', 1095, 695, { shiftKey: true }); ev('pointerup', 1095, 695, { shiftKey: true });
  o.box = TAC.ms.length > 0 && !TAC.mid;
  o.pure = RNG_ST === r0;
  o.ok = Object.values(o).every(Boolean);
  return Object.assign(o, { z: +tacVz(inc).z.toFixed(2), n: TAC.ms.length });
})()`);
check('86. 戰術鏡頭：滾輪縮放、左右鍵拖曳移動、右鍵點一下仍開選單、Shift＋拖曳框選；字卡縮小', cam86.ok, cam86);

const menu87 = createAppSandbox({ seed: 87 }).run(`(() => {
  const o = {};
  // 讀取與刪除的確認放在該格上方
  for (let i = 1; i <= SAVE_SLOTS; i++) saveAction('save:' + i);
  o.save = [1, 3].every((i) => {
    saveAction('load:' + i);
    const h = saveHTML(), at = h.indexOf('確定讀取？'), ok = at > (i > 1 ? h.indexOf('第 ' + (i - 1) + ' 格</b>') : 0) && at < h.indexOf('第 ' + i + ' 格</b>');
    saveAction('cancel');
    return ok;
  });
  saveAction('del:2');
  { const h = saveHTML(), at = h.indexOf('確定刪除第 2 格'); o.del = at > h.indexOf('第 1 格</b>') && at < h.indexOf('第 2 格</b>'); }
  saveAction('cancel');
  o.none = !saveHTML().includes('確定讀取？');
  // 大小沒變就不重設地圖畫布（點設施不會閃）
  const draw0 = draw, w0 = cv.width;
  let n = 0;
  size();
  draw = () => n++;
  bgScale = 7; SKY_CACHE.ok = true;
  size(); size();
  o.same = n === 0 && bgScale === 7 && SKY_CACHE.ok && cv.width === w0;
  draw = draw0; mapBgReset();
  // 基地：升旗只在早上一小段時間
  const hrs = []; const T0 = S.t;
  for (let k = 0; k < DAY_LEN; k++) { S.t = T0 + k; if (baseHours().flag) hrs.push(gameMinOfDay() / 60); }
  S.t = T0;
  o.flag = hrs.length > 0 && hrs.length < DAY_LEN * 0.05 && hrs.every((h) => h > 7 && h < 9);
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('87. 讀檔確認在該格上方；版面沒變不重設地圖；基地只在早上升旗', menu87.ok, menu87);

const inj88 = createAppSandbox({ seed: 88 }).run(`(() => {
  const o = {}, p = (k) => LOD_RISK[k].p;
  // 一般案件的職災機率：危險的案類比較高，全部都低於 2.5%
  o.p = p('fire') > p('resc') && p('resc') > p('ems') && Object.keys(LOD_RISK).every((k) => p(k) > 0 && p(k) < 0.025);
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('88. 因公受傷機率：一般案件低於 2.5%，火場高於救護', inj88.ok, inj88);

const sir89 = createAppSandbox({ seed: 89 }).run(`(() => {
  const o = {}, u = S.units.find((x) => x.code === '11'), W = SIREN_TYPE.wail, E = SIREN_TYPE.wailE, lv = tacVehLv;
  tacVehLv = () => 1; o.old = sirenTypeOf(u) === 'wail';
  tacVehLv = () => 2; const ty = S.units.filter((x) => x.code === '11').map(sirenTypeOf); o.neu = ty.every((t) => t === 'wailE' || t === 'wailH') && new Set(ty).size === 2 && sirenTypeOf(u) === sirenTypeOf(u);
  tacVehLv = lv;
  // 整個音域都比機械式高，不是只有頂端尖
  o.high = E.f - E.dev > W.f - W.dev + 150 && E.f + E.dev > W.f + W.dev + 400 && E.cut > W.cut * 2;
  // 第二款：低音也停在高處，頂端和第一款差不多
  const H = SIREN_TYPE.wailH; o.low = H.f - H.dev > E.f - E.dev + 300 && Math.abs(H.f + H.dev - E.f - E.dev) < 100;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('89. 新 11 車（底盤 Lv.2 以上）用較尖銳的電子式 Wail（兩款），舊 11 車維持機械式', sir89.ok, sir89);
