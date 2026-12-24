// 互動回歸測試 109～114：到院交接、急診車道、急診俯視圖
'use strict';

const { check, createAppSandbox } = require('./harness');

// 到院交接的畫面：流程順序、壅塞時間全在檢傷、移車讓出車道、離院動畫；純畫面不動模擬
const hosp109 = createAppSandbox({ seed: 12 }).run(`(() => {
  const o = {};
  const A = S.units.filter((u) => isAmb(u)).slice(0, 2);
  const H = HOSP[0], L0 = hospLay(H);
  const put = (u) => { u.st = 'give'; u.x = H.x[0]; u.y = H.x[1]; u.path = []; u.turn = 0; };
  // 走一趟流程：基本 10 秒＋壅塞 8 秒
  const u = A[0];
  put(u); hospHandStart(u, 18, 8, 0);
  hospTick();
  const seq = [], at = {}, a = HOSP_AT.get(u.id);
  for (let e = 0; e <= 18; e += 0.1) {
    u.wait = 18 - e;
    const s = hospStage(u), p = hospCar(u, a, L0, s);
    if (seq[seq.length - 1] !== s.k) seq.push(s.k);
    (at[s.k] = at[s.k] || []).push([p.x, p.y]);
  }
  o.seq = seq.join() === 'arr,off,tri,doc,sign,end';
  o.jam = Math.abs(at.tri.length * 0.1 - 9.3) < 0.3 && Math.abs(at.off.length * 0.1 - 2.6) < 0.3;
  o.move = at.tri.every((p) => p[0] === L0.slots[0]) && at.sign.every((p) => p[0] === L0.bayX);
  // 前車還在檢傷：後車停後面一格；前車移走後，新來的車可以停進同一格
  u.wait = 12;
  put(A[1]); hospHandStart(A[1], 18, 8, 0); A[1].wait = 18; hospTick();
  const behind = HOSP_AT.get(A[1].id).slot;
  A[1].st = 'idle'; hospTick(); u.wait = 1; put(A[1]); hospTick();
  o.free = behind === 1 && HOSP_AT.get(A[1].id).slot === 0 && HOSP_AT.get(A[1].id).bay !== a.bay;
  // 離院
  u.st = 'back'; u.path = [[H.x[0] - 1, H.x[1]]]; hospTick();
  o.out = HOSP_OUT.has(u.id) && !HOSP_AT.has(u.id);
  // 每間醫院都畫得出來、車位都在院區內，而且不動模擬狀態
  const s0 = JSON.stringify(S.units), r0 = RNG_ST;
  o.all = HOSP.every((h) => {
    const L = hospLay(h), staff = hospStaffBody;
    // 大地圖只畫車輛進出，不畫院內的人
    let ppl = 0;
    hospStaffBody = () => ppl++;
    hospSite(h, 60, new Set()); hospIcons(20);
    hospStaffBody = staff;
    if (ppl) return false;
    return L.slots.length >= 3 && L.bays.length >= 3 &&
      L.slots.every((x) => x > 2 && x < L.side) && L.bays.every((y) => y + 1.5 < L.D) &&
      L.hall.y + L.hall.h <= L.D;
  });
  o.pure = JSON.stringify(S.units) === s0 && RNG_ST === r0;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('109. 到院交接畫面依流程走；壅塞時間在檢傷；移車讓出急診車道；純畫面', hosp109.ok, hosp109);

// 急診車道的轉入與轉出：由南北兩邊都直接彎進入口、不開過頭；離院先上馬路再跟著實際路線，不穿越街廓
const lane110 = createAppSandbox({ seed: 13 }).run(`(() => {
  const o = { in: true, out: true, jump: true };
  const u = S.units.find((x) => isAmb(x));
  HOSP.forEach((H, hi) => {
    for (const from of [-1, 1]) {
      HOSP_AT.clear(); HOSP_OUT.clear(); HOSP_IN.clear(); _MAP_VEH_VIS.delete(u.id);
      u.st = 'hosp'; u.x = H.x[0]; u.hd = from < 0 ? Math.PI / 2 : -Math.PI / 2; u.path = [[H.x[0], H.x[1]]];
      let last = null, end = null;
      const see = (x, y, d) => { if (last && Math.hypot(x - last[0], y - last[1]) > d) o.jump = false; last = [x, y]; };
      for (let r = 1; r >= 0; r -= 0.05) {
        S.t += 0.05; u.y = H.x[1] + from * r; hospTick();
        const g = hospInVis(u, mapUnitVisual(u, 60), 60);
        if (!g) continue;
        end = [g.cx / 3 - H.p[0] * 20, g.cy / 3 - H.p[1] * 20, g.hd];
        see(end[0], end[1], 4);
        // 北來的車不會先開到入口以南再折返
        if (from < 0 && end[1] > HOSP_GATE_Y + 0.5) o.in = false;
      }
      if (!end || Math.abs(end[1] - HOSP_GATE_Y) > 0.6 || Math.abs(end[2]) > 0.2) o.in = false;
      u.x = H.x[0]; u.y = H.x[1]; u.path = []; u.st = 'give'; u.wait = 1; hospTick();
      const a = HOSP_AT.get(u.id);
      if (Math.abs(a.sy - HOSP_GATE_Y) > 0.6 || HOSP_IN.has(u.id)) o.in = false;
      // 離院往北或往南
      u.st = 'back'; last = null;
      u.path = [[H.x[0], H.x[1] + from * 3]];
      for (let i = 0; i < 200; i++) {
        S.t += 0.05; if (i > 5) u.y += from * 0.06; hospTick();
        const q = HOSP_OUT.get(u.id);
        if (!q) break;
        const p = hospCarOut(q, hospLay(H));
        see(p.x, p.y, 6);
        if (p.x < H.w * 20 && p.x > 0.5 && p.y < 0) o.out = false;
        if (i === 199) o.out = false;
      }
    }
  });
  o.ok = o.in && o.out && o.jump;
  return o;
})()`);
check('110. 救護車由馬路直接彎進急診車道、離院轉上馬路跟著實際路線，沒有瞬移', lane110.ok, lane110);

// 急診內部畫面：點醫院開右欄、各級配置、床位與量能一致、交接中的組員與看板入口；純畫面
const er111 = createAppSandbox({ seed: 14 }).run(`(() => {
  const o = {};
  const A = S.units.filter((x) => isAmb(x)).slice(0, 3);
  o.hit = HOSP.every((H, i) => hospHit(H.p[0] + 0.5, H.p[1] + 0.5, 20) === i) && hospHit(HOSP[0].p[0] - 4, HOSP[0].p[1] - 4, 60) === null;
  const kinds = new Set(), len = [];
  o.beds = HOSP.every((H, i) => {
    const E = hospLoad(i), P = hospvPlan(E), Q = P.Q, n = Q.beds.length;
    kinds.add(HOSPV_ROOMS[E.tier].join());
    const M = hospOccupy(P.Q, E, i, []);
    // 床都在院內、不互相重疊、不蓋到護理站；規模越大圖越長
    const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    len.push([E.edBeds, P.H]);
    return n === E.edBeds && Q.beds.filter((b) => M.get(b)).length === E.edUsed &&
      Q.beds.every((b, k) => b.x > 0.6 && b.x + b.w < P.L.ex - 0.8 && !hit(b, Q.st) && Q.beds.every((c, j) => j <= k || !hit(b, c)));
  });
  o.kinds = kinds.size === 4;
  len.sort((a, b) => a[0] - b[0]);
  o.size = len.every((v, i) => !i || v[1] >= len[i - 1][1]) && len[len.length - 1][1] > len[0][1] * 1.3;
  // 三台車在不同階段
  const H = HOSP[0];
  A.forEach((u, i) => { u.st = 'give'; u.x = H.x[0]; u.y = H.x[1]; u.path = []; hospHandStart(u, 10, 0, 0); u.wait = 9.5 - i * 3.5; });
  hospTick();
  sel = null; selU = null; selStn = null; selHosp = 0;
  const s0 = JSON.stringify(S.units), r0 = RNG_ST;
  const h = detailHTML();
  o.html = h.includes('hospView') && A.every((u) => h.includes(u.cs)) && h.includes('重度') && /院內交接<\\/i><b class="mono">3</.test(h);
  const L = hospvPlan(hospLoad(0)).L;
  o.car = A.every((u) => { for (let p = 0; p <= 1; p += 0.05) for (const k of ['arr', 'off', 'tri', 'doc', 'sign', 'end']) { const c = hospvCar(HOSP_AT.get(u.id), L, { k, p }); if (!c || !isFinite(c.x + c.y + c.hd) || c.y > HOSPV_TOP - 1 || c.x > HOSPV_W) return false; } return true; });
  for (let i = 0; i < HOSP.length; i++) { selHosp = i; drawHospView(); }
  o.pure = JSON.stringify(S.units) === s0 && RNG_ST === r0;
  // 開了別的頁面就收起來
  selHosp = 0; sel = HQ_ID; detailHTML(); o.close = selHosp === null; sel = null;
  // 對話：危急個案不開玩笑
  o.talk = hospEmsLines('sign', true, false).length === 0 && hospEmsLines('tri', false, true) !== hospEmsLines('tri', false, false) &&
    !hospEdLines('nurse', { psy: false, busy: false, crit: true }).some((l) => l[0].includes('乖乖')) && hospEdLines('nurse', { psy: true, busy: false, crit: false }).length > 0;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('111. 急診內部畫面：點醫院開啟、床數與量能一致、四種配置、組員對話；純畫面', er111.ok, er111);

// 送到醫院的病人：上車記病情、到院排動線、離開急救室後床位釋出，看板與院內畫面讀同一份；精神專科單一出入口
const pt112 = createAppSandbox({ seed: 21 }).run(`(() => {
  const o = {};
  const A = S.units.filter((x) => isAmb(x)).slice(0, 4);
  const E = (i) => { hospSnap = null; return emocSnapshot().hospitals[i]; };
  // 上車：危急分類與第二台支援車
  const c = { k: Object.keys(KIND).find((k) => KIND[k].cls === '救護' && !KIND[k].team), pm: { ohca: 1 }, vit: {} };
  hospBoard(A[0], c, true); hospBoard(A[1], c, false);
  o.board = A[0].hpt.length === 1 && A[0].hpt[0].d === 'ohca' && hospCrit(A[0]) && A[1].hpt.length === 0 && !hospCrit(A[1]);
  hospBoard(A[2], { k: c.k, train: 1 }, true);
  o.train = A[2].hpt === undefined;
  // 到院：不用亂數
  const base = E(0), r0 = RNG_ST;
  const put = (u, h, d, cr) => { u.hpt = [{ d, c: cr }]; hospAdmit(u, h, 9); return S.hospPt[S.hospPt.length - 1]; };
  const p = put(A[0], 0, 'trauma', 1), g = put(A[1], 0, 'gyn', 1), e = put(A[2], 0, '', 0);
  o.rng = RNG_ST === r0;
  o.first = E(0).resusUsed === 2 && p.b !== g.b && hospPtCur(p).loc === 'resus' && hospPtCur(e).loc === 'ed';
  // 時間往後走：急救室 → 電腦斷層 → 手術室 → 加護病房 → 出院
  const t0 = S.t, seen = [];
  let sync = true;
  for (let k = 0; k < 1200; k++) {
    S.t = t0 + k * 0.25;
    const q = hospPtCur(p), x = E(0), n = (l) => hospPts(0).filter((v) => v.loc === l).length;
    if (q && seen[seen.length - 1] !== q.loc) seen.push(q.loc);
    if (x.or !== n('or') || x.icu !== Math.min(x.icuCap, n('icu') + emocIcuBase(0, x.icuCap)) || x.ct !== n('ct') || x.resusUsed < Math.min(2, n('resus'))) sync = false;
    if (k === 160) { selHosp = 0; sel = selU = selStn = null; const h = detailHTML(); o.panel = h.includes('手術中') && h.includes('重大外傷') && (UI_FOLD.emoc0 = true, hqEmocHTML()).includes('手術室'); UI_FOLD.emoc0 = false; drawHospView(); }
  }
  o.sync = sync;
  o.route = seen.join() === 'resus,ct,or,icu' && hospPtCur(p) === null;
  S.t = t0;
  // 一般級醫院沒有手術室：在急救室穩定後轉院
  o.basic = put(A[3], EMOC_HOSP_META.findIndex((m) => m.tier === 'basic'), 'trauma', 1).pl.map((x) => x[0]).join() === 'resus' && put(A[3], 5, 'trauma', 1).pl.some((x) => x[0] === 'or');
  // 精神專科：進出都經過門禁中線，且只有一個門
  const u = A[3], E6 = hospLoad(6), P = hospvPlan(E6);
  put(u, 6, 'psy', 0);
  let gate = 0, wall = true;
  const Z = hospStarts({ T: HAND_BASE, ex: 0, down: 0 });
  for (const k of ['off', 'end']) {
    let last = null;
    for (let i = 0; i <= 200; i++) {
      const w = hospCrew(u, { slot: 0, bay: 0 }, { x: 30, y: 6.6, hd: 0, mv: 0 }, P.L, P.Q, { k, p: i / 200, t0: Z, el: Z[k] + ((k === 'off' ? Z.tri : Z.T) - Z[k]) * (i / 200) });
      const m = w.man[0];
      if (!m) continue;
      if (last && (last.y - P.L.hall.y) * (m.y - P.L.hall.y) < 0) { gate++; if (Math.abs(m.x - P.L.door) > 1.3) wall = false; }
      last = m;
    }
  }
  o.gate = gate === 2 && wall;
  const st0 = JSON.stringify([S.units, S.hospPt]), r1 = RNG_ST;
  for (let i = 0; i < HOSP.length; i++) { selHosp = i; drawHospView(); }
  o.pure = JSON.stringify([S.units, S.hospPt]) === st0 && RNG_ST === r1;
  o.seen = seen.join(); o.n = gate;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('112. 院內病人動線：急救室→斷層→手術→加護，看板同步；精神專科單一出入口；純畫面', pt112.ok, pt112);

// 院內人員與急診醫局：各院都有醫局且不蓋到檢傷與急救室；Doctor Car 核定後才有待命組，出勤時只剩上班的人；純畫面
const st113 = createAppSandbox({ seed: 22 }).run(`(() => {
  const o = {};
  const run = (hi) => {
    const P = hospvPlan(hospLoad(hi)), who = [];
    const G = { st: P.st, R() {}, T() {}, man() {}, staff: (x, y, a, role, id, op) => who.push({ x, y, role, id, dc: op.dc || 0 }) };
    const r = hospOffice(G, P.Q, hi, 3);
    return { P, who, r, b: P.Q.office };
  };
  const all = HOSP.map((_, i) => run(i));
  o.staffed = all.every((v) => v.who.some((w) => w.role === 'nurse') && v.who.some((w) => w.role === 'doc') && !v.who.some((w) => w.dc));
  o.box = all.every((v) => v.b.y > v.P.L.walk && v.P.Q.resus.every((q) => q.x - 1.3 >= v.b.x + v.b.w - 0.01 || q.x - 1.3 + v.P.Q.rw <= v.b.x + 0.01) && v.who.every((w) => w.x > v.b.x && w.x < v.b.x + v.b.w));
  // 各院布局、制服都不同
  o.style = new Set(all.map((v) => [v.P.st.mir, v.P.st.st, v.P.st.desk, v.P.st.rin, v.P.st.rev].join())).size === HOSP.length &&
    new Set(all.map((v) => v.P.st.scrub + v.P.st.fl + v.P.st.few + v.P.st.porter)).size === HOSP.length && Object.keys(HOSP_STYLE).every((n) => EMOC_HOSP_META.some((m) => m.name === n));
  const hv = EMOC_HOSP_META.findIndex((m) => m.tier === 'heavy');
  emsProtoEnsure().unlocked.doctor_car = 2;
  o.only = HOSP.every((_, i) => !!hospDocCar(i) === (EMOC_HOSP_META[i].tier === 'heavy'));
  const a = run(hv);
  o.standby = hospDocCar(hv) === 1 && a.who.filter((w) => w.dc).length === 2 && a.who.filter((w) => !w.dc).length >= 3;
  const inc = { id: 99991, k: 'x' };
  S.inc.push(inc); emsDcEnsure().busy[hv] = inc.id;
  const b = run(hv);
  o.out = hospDocCar(hv) === 2 && !b.who.some((w) => w.dc) && b.who.length >= 3;
  S.inc.pop();
  o.back = hospDocCar(hv) === 1;
  const s0 = JSON.stringify([S.units, S.emsDc, S.emsProto]), r0 = RNG_ST;
  for (let i = 0; i < HOSP.length; i++) { selHosp = i; drawHospView(); }
  o.pure = JSON.stringify([S.units, S.emsDc, S.emsProto]) === s0 && RNG_ST === r0;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('113. 急診醫局與 Doctor Car 待命組：各院有醫師護理師、核定才待命、出勤時不在；純畫面', st113.ok, st113);

// 急診俯視圖的到院流程：一般個案在檢傷換床、由傳送員送內科或外傷；危急個案直接進急救室過床，不經過檢傷格
const vw114 = createAppSandbox({ seed: 23 }).run(`(() => {
  const o = {};
  const tag = (k, cc) => hospZone({ k, pm: { cc } }, '');
  const ix = (n) => Object.keys(MED).find((i) => MED[i].imp === n);
  o.zone = tag('ems', ix('單純外傷')) === 1 && tag('ems', ix('疑似手腕骨折')) === 1 && tag('ems', ix('發熱待查')) === 0 && tag('ems', ix('疑似闌尾炎')) === 0;
  const u = S.units.find((x) => isAmb(x));
  const T = HAND_BASE, T0 = S.t;
  const go = (hi, d, c, z) => {
    S.t = T0; S.hospPt = []; HOSP_AT.clear();
    const H = HOSP[hi]; u.st = 'give'; u.x = H.x[0]; u.y = H.x[1]; u.path = [];
    u.hpt = [{ d, c, z }]; hospAdmit(u, hi, T); HOSP_HAND.set(u, { T, ex: 0, down: 0 }); u.wait = T; hospTick();
    const E = hospLoad(hi), P = hospvPlan(E), a = HOSP_AT.get(u.id), f = [];
    for (let e = T * 0.1; e < T * 0.98; e += 0.05) {
      u.wait = T - e; S.t = T0 + e;
      const s = hospStage(u), car = hospvCar(a, P.L, s), w = hospCrew(u, a, car, P.L, P.Q, s);
      const crews = [{ u, a, s }], occ = hospOccupy(P.Q, E, hi, crews), tr = hospTrips(P, hi, crews);
      // 病人只會在一個地方：救護推床、醫院的床、過床途中，或已經躺在床位上
      const bed = hospBedFor(u, 0, P.Q).src, lie = occ.get(bed) ? 1 : 0;
      f.push({ k: s.k, w, gone: S.t >= S.hospPt[0].pl[0][1], n: (w.st && w.st.pat ? 1 : 0) + (w.bed && w.bed.pat ? 1 : 0) + (w.pat ? 1 : 0) + tr.filter((v) => v.bed.pat || v.pat).length + lie, tr,
        por: w.staff.some((x) => x[3] === 'porter') });
    }
    return { P, f, bed: hospBedFor(u, 0, P.Q), lane: hospLane(P.Q, Math.max(0, a.slot)) };
  };
  // 離開第一站之後改由轉床動畫（hospMoves）畫
  const one = (r) => r.f.every((x) => x.n === 1 || x.gone);
  const surg = go(0, '', 0, 1), med = go(0, '', 0, 0), rush = go(0, 'trauma', 1, 1);
  o.one = [surg, med, rush].every(one);
  o.side = surg.bed.z === 1 && med.bed.z === 0 && !surg.bed.rs && !med.bed.rs;
  o.swap = surg.f.some((x) => x.k === 'tri' && x.w.pat) && surg.f.some((x) => x.k === 'doc' && x.tr.some((v) => v.bed.pat && v.mv && v.man.length));
  o.rush = rush.P.Q.resus.includes(rush.bed.src) && !rush.f.some((x) => x.por || x.tr.length) && rush.f.some((x) => x.k === 'tri' && x.w.pat) &&
    rush.f.filter((x) => x.w.pat).every((x) => x.w.st.y > rush.P.L.walk - 0.5);
  // 沒有瞬移：推床與病人每 0.05 秒最多移動 3 公尺
  o.jump = [surg, med, rush].every((r) => r.f.every((x, i) => { const y = r.f[i - 1]; return !i || !x.w.st || !y.w.st || Math.hypot(x.w.st.x - y.w.st.x, x.w.st.y - y.w.st.y) < 3; }));
  const psy = go(6, 'psy', 0, 0);
  o.psy = one(psy) && psy.lane.x > psy.P.L.door + HOSP_GATE_W + 1.5;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('114. 急診俯視圖：檢傷換床、傳送員送內科或外傷、危急直接進急救室，病人不重複不瞬移', vw114.ok, vw114);
