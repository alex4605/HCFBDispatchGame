// 互動回歸測試 90～96：ARR 補派差額與器材、次級搜索建議、案件地點、未確認案名、新手引導、手機分頁
'use strict';
const { check, createAppSandbox } = require('./harness');

const arr90 = createAppSandbox({ seed: 90 }).run(`(() => {
  const o = {};
  S.spawn = 1e9;
  let i = null;
  for (let n = 0; n < 20 && !i; n++) i = spawn({ k: 'gas' });
  S.inc = [i];
  const cnt = () => onScene(i).length, want = arrFor(i).reduce((a, x) => a + x[1], 0);
  arrSend(i); reindex();
  o.full = cnt() === want && !arrRemain(i).length;
  arrSend(i); reindex();
  o.noDup = cnt() === want;
  const u = onScene(i).find((x) => isAmb(x));
  u.inc = null; u.st = 'idle'; u.path = []; reindex();
  o.diff = JSON.stringify(arrRemain(i).map((x) => x.slice(0, 2))) === '[["91",1]]';
  arrSend(i); reindex();
  o.refill = cnt() === want;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('90. ARR 不重複派車：已派齊就不再派，少一輛只補那一輛', arr90.ok, arr90);

const gear91 = createAppSandbox({ seed: 91 }).run(`(() => {
  const miss = [];
  for (const k in KIND) {
    if (KIND[k].disguise) continue;
    const inv = new Set(arrDefault(k).flatMap((x) => [...invSet(x[0])]));
    for (const it of new Set(phasesFor(k, KIND[k]).flatMap((p) => PHREQ[p] || []))) if (!inv.has(it)) miss.push(KIND[k].n + ' ' + it);
  }
  const kid = phasesFor('kidcall', KIND.kidcall) === PH.med && phasesFor('kidunres', KIND.kidunres) === PH.med;
  return { ok: !miss.length && kid, miss, kid };
})()`);
check('91. 每種案類的預設 ARR 都帶得到流程要用的器材；小朋友報案走救護流程', gear91.ok, gear91);

const s2 = createAppSandbox({ seed: 2 }).run(`(() => {
  TRAIN.pass = TRAIN.pass.map(() => true); S.spawn = 1e9;
  let i = null;
  for (let n = 0; n < 20 && !i; n++) i = spawn({ k: 'mfire' });
  S.inc = [i]; i.dl = i.left = 1e6; sendLv(i, 2);
  for (let t = 0; !i.rev && t < 6000; t++) step(0.1);
  tacOpen(i);
  for (let t = 0; t < 400; t++) step(0.1);
  const B = i.tac, q = B.sq.find((x) => x.ty === 'rescue') || B.sq.find((x) => x.ty === 'pump'), o = {};
  B.sop = 0;
  for (const x of B.cells) { x.h = 0; x.emb = 0; x.vic = 0; x.rep = 0; x.s = 0; x.sl = 1; x.srch = 1; x.hid = 0; }
  B.roofV = 0;
  for (const y of B.sq) { y.task = 'idle'; y.carry = 0; }
  B.sq.filter((y) => y !== q)[0].task = 'rit';
  B.vtot = B.resc + B.lost;
  const a = tacSuggest(i, B, q);
  o.none = !a || a[0] !== 'search2';
  const room = B.cells.find((x) => x.ty === 'room');
  room.hid = 1; B.vtot++;
  const b = tacSuggest(i, B, q);
  o.s2 = !!b && b[0] === 'search2';
  o.ok = Object.values(o).every(Boolean);
  return Object.assign(o, { q: q.ty, a, b });
})()`);
check('92. 初搜做完但人數對不上：建議任務改派次級搜索', s2.ok, s2);

const place93 = createAppSandbox({ seed: 93 }).run(`(() => {
  const o = {}, bad = [];
  S.spawn = 1e9;
  let wet = 0;
  for (const k of ['drown', 'mob', 'kayak', 'fishing', 'shore', 'swift', 'diveacc'])
    for (let n = 0; n < 6; n++) {
      S.inc = [];
      const i = spawn({ k });
      if (!i || i.lm) continue;
      wet++;
      if (!nearWater(i.x, i.y, 3) || !/岸/.test(i.addr)) bad.push(KIND[k].n + ' ' + i.addr);
    }
  o.water = wet > 20 && !bad.length;
  const hw = SPAWNC.filter((c) => zoneOf(c[0], c[1]) === 'hiway');
  o.mile = hw.length > 100 && hw.every((c) => {
    const n = hwName(c[0], c[1]), m = hwMile(n, c[0], c[1]), v = parseFloat(m.km);
    return n === '國道1號' ? v >= 340 && v <= 372 && m.dir[0] === '南下' : v >= 0 && v <= 34 && m.dir[0] === '東向';
  });
  const on = (x, y) => zoneOf(x, y) === 'hiway';
  let home = 0, road = 0;
  for (let n = 0; n < 40; n++) {
    S.inc = [];
    const a = spawn({ k: 'dv', where: on }), b = spawn({ k: 'hiway', where: on });
    if (a && !/國道|台88/.test(a.addr)) home++; else if (a) bad.push(a.addr);
    if (b && /國道|台88/.test(b.addr)) road++;
  }
  o.home = home > 8 && !bad.length;
  o.road = road > 8;
  o.ok = Object.values(o).every(Boolean);
  return Object.assign(o, { bad: bad.slice(0, 5) });
})()`);
check('93. 水域案件在水邊並說出水域名；國道里程合理，住家案件不寫國道', place93.ok, place93);

const guide94 = createAppSandbox({ seed: 94 }).run(`(() => {
  const o = {};
  STAGE_ALL = false; S.day = 1;
  o.sec = !GUIDE_STEPS.find((s) => s.skip).done() && guideList().length === GUIDE_STEPS.length - 1;
  S.spawn = 1e9;
  let i = null;
  for (let n = 0; n < 20 && !i; n++) i = spawn({ k: 'mfire' });
  S.inc = [i]; guideRestart();
  sel = i.id; guideTick();
  o.step2 = GUIDE.i === 1;
  // 引導期間派遣員先等玩家下令；時限用掉三成後照常自動派
  S.cc.disp = 1; S.cc.dispOn = 1;
  o.hold = guideHold(i);
  i.left = i.max * 0.6;
  o.release = !guideHold(i);
  guideTick();
  o.wait = GUIDE.i === 1;
  arrSend(i); reindex(); GUIDE.sent = i.id; guideTick();
  o.step3 = GUIDE.i === 2;
  S.score += 100; guideTick();
  o.own = GUIDE.i === 2;
  S.inc = []; guideTick();
  o.closed = GUIDE.i === 3;
  GUIDE.off = true;
  o.off = !guideHold(i);
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('94. 新手引導由玩家自己的操作推進；沒開放的科室不出現、不算完成', guide94.ok, guide94);

const cls95 = createAppSandbox({ seed: 95 }).run(`(() => {
  const o = {}, real = hqDrawStaff;
  let n = 0;
  hqDrawStaff = () => { n++; };
  const g = document.createElement('canvas').getContext('2d'), away = certAway;
  certAway = () => 0; drawTCClass(g, 340, 200, 1);
  o.empty = n === 2; // 只有教官與助教
  n = 0; certAway = (si) => (si === 0 ? 9 : 0); drawTCClass(g, 340, 200, 1);
  o.nine = n === 11;
  hqDrawStaff = real; certAway = away;
  o.ok = Object.values(o).every(Boolean);
  return Object.assign(o, { n });
})()`);
check('95. 教室坐的人數等於受訓中的人數', cls95.ok, cls95);

const news96 = createAppSandbox({ seed: 96 }).run(`(() => {
  const leak = [], seen = [];
  let shown = 0;
  S.spawn = 1e9;
  for (const k of ['fact', 'warehouse', 'majorind', 'collapse', 'buscrash', 'machine', 'pileup', 'chem']) {
    S.inc = [];
    let i = null;
    for (let n = 0; n < 10 && !i; n++) i = spawn({ k });
    if (!i) continue;
    S.inc = [i]; reindex();
    const txt = () => opinionHeadlines().map((h) => h.text).join('｜');
    i.rev = 0;
    if (txt().includes('「' + caseNm(i) + '」')) leak.push(k);
    i.rev = 1;
    if (txt().includes(caseNm(i))) { shown++; seen.push(k); }
  }
  return { ok: !leak.length && shown >= 3, leak, seen };
})()`);
check('96. 首車到場確認前，新聞跑馬燈不寫出真正案類；確認後才寫', news96.ok, news96);
