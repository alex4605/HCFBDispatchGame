// 無關民眾（同棟住戶、管理室、廣播）、考場過度換氣、學生制服、公務抽屜與合併派遣、宣導用車、日報關閉、行動指揮車增援
'use strict';
const { createAppSandbox, check } = require('./harness.js');

const by = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = { n: 0, bad: 0, tall: 0, guard: 0, cast: 0, out: 0, rng: true };
  for (let i = 0; i < 6; i++) {
    S.inc = [];
    const inc = spawn({ k: 'cook' });
    if (!inc || inc.k !== 'cook') continue;
    inc.rev = 1;
    tacInit(inc);
    const B = inc.tac;
    if (!B.by || B.by.mode !== 'fire') continue;
    o.n++;
    if (B.F - B.bf >= TAC_BY_GUARD_F) o.tall++; // 五樓以上才有管理室
    // 住戶只是背景：不算受困者，也不影響亂數
    const v = B.pts.length + (B.vtot || 0), r0 = Math.random, s0 = JSON.stringify(S.score);
    for (let t = 0; t < 1200; t++) {
      tacByStep(inc, B, 0.1);
      for (const p of B.by.ppl) if (!(p.gx >= -0.1 && p.gy >= -0.1 && p.gx <= B.L.GW + 0.1 && p.gy <= B.L.GH + 0.1)) o.bad++;
    }
    if (v !== B.pts.length + (B.vtot || 0)) o.rng = false;
    if (B.by.gd && B.by.al.includes(B.of)) o.guard++;
    if (inc.log.some((l) => /大樓管理員/.test(l.s) && /廣播/.test(l.s))) o.cast++;
    if (B.by.ppl.some((p) => p.st === 'out')) o.out++;
    if (JSON.parse(JSON.stringify(B.by)).ppl.length !== B.by.ppl.length) o.bad++;
  }
  return o;
})()`);
check(
  '145. 高樓火警有無關住戶：管理室受信總機亮燈並廣播，住戶下樓聚集，不列入受困人數',
  by.n > 2 && by.bad === 0 && by.rng && by.tall > 2 && by.guard === by.tall && by.cast === by.tall && by.out === by.n,
  by,
);

const psy = createAppSandbox({ seed: 8 }).run(`(() => {
  const o = { floors: [], up: 0, n: 0, nb: 0 };
  for (let i = 0; i < 8; i++) {
    S.inc = [];
    const inc = spawn({ k: 'psych', ov: { sc: ['我哥情緒很激動，一直摔東西', '他沒有拿危險的東西', 0] } });
    if (!inc) continue;
    inc.rev = 1; tacInit(inc);
    const B = inc.tac;
    o.n++; o.floors.push(B.F - B.bf);
    if (B.psych.pat.f > B.bf) o.up++;
    if (B.by && B.by.ppl.length) o.nb++;
  }
  S.inc = [];
  const ex = spawn({ k: 'hypervent', ov: { sc: ['（監考老師）模擬考考到一半，有學生一直喘', '沒有氣喘，說手麻到握不住筆', 0] } });
  ex.rev = 1; tacInit(ex);
  const B = ex.tac, P = B.psych, c = tacCel(B, P.pat.f, P.pat.c);
  o.room = c && c.k; o.uni = B.T.uni; o.fam = P.fams.map((f) => f.nm).join();
  const look = [];
  for (let s = 1; s < 60; s++) for (const fem of [0, 1]) { const l = civLook(s, { uni: 1, fem }); look.push([fem, l.cut, !!l.skirt]); }
  o.f = look.some((l) => l[0] && l[1] === 'unif' && l[2]); o.m = look.some((l) => !l[0] && l[1] === 'unim' && !l[2]);
  return o;
})()`);
check(
  '146. 精神危機在樓上住家、同棟有無關住戶；考試中過度換氣在教室，學生有男女制服',
  psy.n > 5 &&
    psy.up === psy.n &&
    psy.nb > 0 &&
    psy.floors.every((f) => f >= 3) &&
    psy.room === 'clsrm' &&
    !!psy.uni &&
    /導師|同學/.test(psy.fam) &&
    !/母親|父親/.test(psy.fam) &&
    psy.f &&
    psy.m,
  psy,
);

const du = createAppSandbox({ seed: 12 }).run(`(() => {
  const o = {}; S.money = 1e6; S.duties = [];
  const p = SPAWNC[900];
  for (const u of S.units) if (u.code === '警' || u.code === '43') u.lim = 1;
  const r = prevCarDuties('smoke', p[0], p[1], '測試路');
  o.wait = r.n === 2 && r.sent === 0 && S.duties.every((d) => d.pv && d.civ === S.duties[0].civ);
  dutyDrw = false; o.shut = !callsHTML().includes('公務案件') && /待派 1/.test(dutiesHTML()) && !/data-sel/.test(dutiesHTML());
  dutyDrw = true; o.one = (dutiesHTML().match(/data-sel/g) || []).length === 1 && /宣導/.test(dutiesHTML());
  for (const u of S.units) u.lim = 0;
  sel = S.duties[0].id;
  o.btn = /data-dutyall/.test(dutyDetailHTML(S.duties[0], ''));
  o.all = dutySendAll(S.duties[0]) === 2 && S.duties.every((d) => d.unit) && !/data-dutyall/.test(dutyDetailHTML(S.duties[0], ''));
  // 第一輛做完，卡片改看同一場的另一輛
  const b = S.duties[1]; dutyDrop(S.duties[0]); o.keep = sel === b.id; dutyDrop(b); o.end = sel === null;
  prevCarDuties('unattended', p[0], p[1], '測試路'); o.small = S.duties.length === 1;
  return o;
})()`);
check(
  '147. 防火宣導派警備車；同一場多輛合成一張卡、可一次派齊；公務案件是可收合的抽屜',
  Object.values(du).every(Boolean),
  du,
);

const misc = createAppSandbox({ seed: 3 }).run(`(() => {
  const o = {};
  S.day = 5; dayRepDaily(); S.day = 6; dayRepDaily(); const d = S.dayRep.list[0].day;
  DAYREP.closed = false; dayRepAct('close'); o.close = DAYREP.closed && S.dayRep.shut === d;
  dayRepAct('never'); o.never = DAYREP.off === true; dayRepAct('off'); o.back = DAYREP.off === false;
  S.inc = []; const inc = spawn({ k: 'mfire' }); inc.rev = 1; inc.al = 1;
  const u = S.units.find((x) => x.code === '11'); Object.assign(u, { inc: inc.id, st: 'work', path: [], x: inc.x, y: inc.y });
  reindex(); tacInit(inc);
  o.has = /data-treq="mcv"/.test(tacReinfHTML(inc, inc.tac, false));
  tacReinf(inc, inc.tac, 'mcv'); o.mcv = S.units.some((x) => x.code === '指' && x.inc === inc.id);
  return o;
})()`);
check('148. 局長日報可以關閉、可以不再自動顯示；戰術面板可以請求行動指揮車', Object.values(misc).every(Boolean), misc);

const brk = createAppSandbox({ seed: 1 }).run(`(() => {
  const o = {};
  // 瓦斯外洩自動改門控：鐵門較久，進度條要用同一個所需時間，不會先跑到 100% 又繼續破
  let hit = null, full = 0;
  for (let i = 0; i < 8 && !hit; i++) {
    S.inc = [];
    const inc = spawn({ k: 'gas' });
    if (!inc) continue;
    inc.rev = 1; inc.left = inc.max = 99999;
    for (const code of ['16', '71', '91']) {
      const u = S.units.find((x) => x.code === code && x.st === 'idle');
      Object.assign(u, { inc: inc.id, st: 'work', path: [], x: inc.x, y: inc.y });
    }
    reindex(); tacOpen(inc);
    const B = inc.tac;
    for (let t = 0; t < 2400 && !hit && S.inc.includes(inc); t++) {
      step(0.05);
      for (const q of B.sq) {
        if (!(q.frc > 0)) continue;
        const p = tacTaskProg(inc, B, q);
        if (p && p.p >= 1) full++;
        if (q.f >= 0 && q.frc > 3) hit = [inc, B, q];
      }
    }
  }
  o.found = !!hit; o.bar = full === 0;
  const [inc, B, q] = hit;
  q.task = 'idle'; q.tf = q.f; q.tc = q.c;
  q.frP = q.frc;
  for (let t = 0; t < 40; t++) tacBreakIdle(q, 0.05);
  o.clear = !q.frc;
  q.frc = 1; for (let t = 0; t < 60; t++) { q.frc += 0.05; tacBreakIdle(q, 0.05); }
  o.keep = q.frc > 3.9;
  return o;
})()`);
check(
  '149. 破門到一半改做別的事會清掉進度，不再一直顯示破門中；進度條與實際破門時間一致',
  Object.values(brk).every(Boolean),
  brk,
);

const bar = createAppSandbox({ seed: 4 }).run(`(() => {
  const o = {}; S.duties = []; dutyDrw = true;
  for (const [cls, c] of [['火警', '#ef4444'], ['救護', '#3b82f6'], ['救助', '#facc15']]) {
    // 有些案類找不到地點會改成別的案子：換下一種，直到生成的真的是這一類
    let inc = null;
    for (const k in KIND) {
      if (KIND[k].cls !== cls || !TACK[k]) continue;
      S.inc = []; inc = spawn({ k });
      if (inc && KIND[inc.k].cls === cls) break;
      inc = null;
    }
    o[cls] = !!inc && callsHTML().includes('--cl:' + c);
  }
  S.inc = []; prevCarDuties('unattended', SPAWNC[900][0], SPAWNC[900][1], '測試路'); o.duty = callsHTML().includes('--cl:#22c55e');
  return o;
})()`);
check(
  '150. 進線卡片左側燈柱：紅火警、藍救護、黃救助、綠公務',
  Object.keys(bar).length === 4 && Object.values(bar).every(Boolean),
  bar,
);

const gear = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {}, it = (slot, tier) => ({ slot, tier, x: 0, y: 0 });
  const t = (d, ...items) => dutyTime({ dur: 100, ...d }, { cfg: { items } }).t;
  o.none = t({ haz: 1 }) === 100 && t({ fi: 1 }, it('rtfkit', 'iiia')) === 100;
  o.drone = t({ haz: 1 }, it('drone', 'visual')) === 85;
  o.tic = t({ fi: 1 }, it('tic', 'personal')) === 75;
  o.gen = t({ pv: 1, civ: 1 }, it('portgen', 'lfp')) === 75;
  o.both = t({ rt: 'insp' }, it('drone', 'visual'), it('tic', 'hires')) === 72;
  o.miss = t({ fi: 1 }, it('drone', 'ir')) === 100 && t({ ev: null }, it('drone', 'ir')) === 100;
  // 實際派一輛：到場後的作業時間照裝備計算
  const u = S.units.find((v) => v.code === '警' && v.st === 'idle');
  const p = nbRoad(SPAWNC[900][0], SPAWNC[900][1]) ? SPAWNC[900] : SPAWNC.find((q) => nbRoad(q[0], q[1]));
  const a = nbRoad(p[0], p[1]);
  u.cfg.items = [it('portgen', 'lfp')];
  const d = { id: uid++, n: '測試宣導', code: '警', dur: 80, rep: 0.4, sc: 1, x: p[0], y: p[1], ax: a[0], ay: a[1], left: 1e9, unit: null, run: 0, addr: '測試路', pv: 1 };
  u._dp = chase(getF(d, modeOf(u.code)), u);
  dutyAssign(d, u);
  for (let i = 0; i < 8000 && u.st !== 'duty'; i++) step(0.25);
  o.real = u.st === 'duty' && d.run <= 60 && d.run > 59;
  return o;
})()`);
check('151. 警備車的無人機、熱顯像儀、行動電源會縮短對應的公務時間', Object.values(gear).every(Boolean), gear);

const deck = createAppSandbox({ seed: 3 }).run(`(() => {
  const run = hwRuns(0, N - 1, 0, N - 1).runs.filter((r) => r.g !== RGK.HWG);
  let on = 0, miss = 0, cut = 0, free = 0;
  for (const r of run) for (let i = 2; i < r.p.length - 2; i++) { on++; if (!hwOn(r.p[i].x, r.p[i].y)) miss++; }
  // 貼著高架的路口才裁切，其他路口照常畫
  const clip = ctx.clip; let n = 0;
  ctx.clip = (...a) => { n++; return clip.apply(ctx, a); };
  for (const k of trafficSignalNodes()) {
    n = 0;
    const x = (k / N) | 0, y = k % N;
    hwUnder(60, x, y, x - 5, x + 5, y - 5, y + 5, () => {});
    if (hwOn(x + 0.5, y + 0.5)) cut += n > 1 ? 1 : -1000;
    else if (!n) free++;
  }
  ctx.clip = clip;
  const at = SPOT[0].p;
  let lamps = 0;
  hwLamps(1, 0, N - 1, 0, N - 1, () => lamps++);
  return { on: on > 50, miss, cut: cut > 0, free: free > 50, off: !hwOn(at[0] + 0.5, at[1] + 0.5), lamps: lamps > 20 };
})()`);
check(
  '152. 高架橋面蓋住底下的號誌、標線與燈光；高架有自己的路燈',
  deck.on && deck.miss === 0 && deck.cut && deck.free && deck.off && deck.lamps,
  deck,
);

const back = createAppSandbox({ seed: 6 }).run(`(() => {
  const o = {}, u = S.units.find((v) => v.code === '11' && v.st === 'idle'), st = SPOT[u.si].x;
  const go = (x, y, st0) => { u.st = st0; u.inc = null; u.path = []; u.oosT = 0; u.oosAfter = 60; u.x = x; u.y = y; };
  // 現場就在分隊門口：歸隊當下就報停，不會變成待命、拖到下一趟
  go(st[0], st[1], 'work'); home(u);
  o.gate = u.st === 'oos' && u.oosT === 60 && !u.oosAfter;
  go(st[0], st[1], 'back'); unitArrived(u, false);
  o.still = u.st === 'oos' && !u.oosAfter;
  const n = SPOT[(u.si + 1) % S.nst].x;
  go(n[0], n[1], 'work'); home(u);
  o.drive = u.st === 'back' && u.oosAfter === 60;
  for (let i = 0; i < 6000 && u.st === 'back'; i++) step(0.25);
  o.far = u.st === 'oos' && !u.oosAfter;
  // 沒有人受傷就照常待命
  go(st[0], st[1], 'work'); u.oosAfter = 0; home(u); o.ok = u.st === 'idle';
  return o;
})()`);
check('153. 隊員受傷或殉職後，不論現場遠近，車輛歸隊都會報停', Object.values(back).every(Boolean), back);

const tcs = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {}, q = SCHOOL.cells[0], c = 60;
  let still = 0;
  const f0 = tcLotStill; tcLotStill = (...a) => { still++; return f0(...a); };
  const near = () => schoolLive(c, q[0] - 3, q[0] + 3, q[1] - 3, q[1] + 3);
  schoolLive(c, q[0] + 20, q[0] + 30, q[1] + 20, q[1] + 30);
  o.away = still === 0; // 園區不在畫面內就不畫
  near(); near(); const n = still; near(); near();
  o.reuse = n === 2 && still === n; // 倍率沒變就沿用存好的圖
  S.crashLog = [{ severe: 1, cs: '測試11', code: '11' }];
  near(); near(); near();
  o.wreck = still === n + 2; // 多了事故車要重畫
  return o;
})()`);
check('154. 訓練中心不在畫面內不畫，停車場沒有變化時沿用同一張圖', Object.values(tcs).every(Boolean), tcs);

const bases = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  fly = null;
  const bake = (c) => bakeBG(c, 1e9);
  let n = 0;
  const f0 = gridLines; gridLines = (...a) => { n++; return f0(...a); };
  mapBgReset(true);
  bake(5); bake(6); const n2 = n; bake(5);
  o.swap = n2 > 0 && n === n2 && bgScale === 5; // 縮放回剛才的比例：直接換回上一張
  mapBgReset(); bake(6);
  o.reset = n > n2; // 底圖失效後不能拿舊圖充數
  // 道路接法存起來重用，換地圖後重算
  const q = ROUTES.find((r) => r.cells.length > 5).cells[3], a = roadLinks(q[0], q[1]);
  o.links = roadLinks(q[0], q[1]) === a;
  ROUTES = ROUTES.slice();
  const b = roadLinks(q[0], q[1]);
  o.world = b !== a && b.join() === a.join();
  return o;
})()`);
check('155. 底圖縮放來回沿用上一張，換地圖或失效時重畫', Object.values(bases).every(Boolean), bases);

const zm = createAppSandbox({ seed: 8 }).run(`(() => {
  const o = {};
  cw = 900; ch = 700; fly = null;
  // 滾輪縮放：平滑靠近目標，連續滾動累加，總倍率跟一格一格跳相同
  setZoom(1); zoomBy(1.12); zoomBy(1.12);
  o.wait = zoom === 1;
  zoomStep(16); o.part = zoom > 1 && zoom < 1.12 * 1.12;
  let n = 0, up = true;
  while (zoomGo && n++ < 60) { const z = zoom; zoomStep(16); up = up && zoom >= z; }
  o.done = up && n < 30 && Math.abs(zoom - 1.12 * 1.12) < 1e-9;
  zoomBy(2); setZoom(1.5); zoomStep(16); o.cancel = zoom === 1.5; // 直接指定倍率會取消縮放中的目標
  zoomBy(99); while (zoomGo) zoomStep(50); o.lim = zoom === 6;
  // 全市燈火分批備好
  skyLitReset(); skyLitStep(-1); o.part2 = !SKY_LIT; skyLitStep(1e9); o.lit = !!SKY_LIT;
  // 入夜後底圖含夜色，不再每幀疊兩張燈火；白天與分區停電照原本的畫
  const T0 = S.t, D0 = Math.floor(S.t / DAY_LEN) * DAY_LEN;
  S.t = D0 + DAY_LEN * 0.3; o.day = mapLitKey(20) === '';
  S.t = D0 + DAY_LEN * 0.75; o.night = mapLitKey(20) !== '' && mapLitKey(SC_MAP) === '';
  const sd = S.sday; S.sday = { cur: { k: 'outage', t0: S.t } }; o.outage = mapLitKey(20) === ''; S.sday = sd;
  mapBgReset(); zoom = 30 / base; zoomT = -1e9; cam.x = cam.y = 500;
  const c = cell();
  let sharp = false;
  for (let i = 0; i < 200 && !(sharp && MAP_LIT_ON && !mvNext); i++) sharp = mapBaseDraw(c, 0, 40, 0, 40);
  o.base = sharp && MAP_LIT_ON && MAP_VIEW.lit === mapLitKey(c);
  S.t = T0;
  return o;
})()`);
check('156. 滾輪縮放平滑過渡；夜色與燈火合進底圖，縮放時不必每幀重疊', Object.values(zm).every(Boolean), zm);
