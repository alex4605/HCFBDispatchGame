// 會變化的病人：病因 → 身體狀態 → 生命徵象；等得久第二組生命徵象較差，給錯處置真的掉
'use strict';
const { check, createAppSandbox } = require('./harness.js');

// 1. 182 種主訴都有病因；誤讀的每一對至少在惡化速度、走向或對處置的反應其中一項不同
const cover = createAppSandbox({ seed: 3 }).run(`(() => {
  const o = { n: 0, noCause: [], bad: [], groups: {}, pairs: 0, same: [] };
  const run = (M, sec, ids, care) => {
    const p = ptmNew(M, 7);
    const c = care === undefined ? (ids ? 2 : 0) : care;
    for (let i = 0; i < sec * 5; i++) ptmStep(p, 0.2, { care: c, ids: ids || [] });
    // drop：受影響最深的那一項掉了多少（不看本來就偏低、與這個病因無關的項目）
    const drop = Math.max(...Object.keys(p.s).map((a) => p.s0[a] - p.s[a]));
    return { low: ptmLow(p), drop, v: ptmVitals(p, { hr: M.hr, bp: M.bp, sp: M.sp, bt: M.bt, av: M.av }) };
  };
  const prof = (M) => {
    const all = Object.keys(EMS_ORDER_IND).filter((k) => EMS_ORDER_IND[k].tags.some((t) => (EMS_MED_TAGS[M.imp] || []).includes(t)));
    const a = run(M, 60), b = run(M, 60, all);
    return { spd: Math.round(a.drop * 40), hr: Math.round(a.v.hr - M.hr), bp: Math.round(parseInt(a.v.bp) - parseInt(M.bp)), sp: a.v.sp - M.sp, rx: Math.round((a.drop - b.drop) * 40) };
  };
  for (const M of MED) {
    if (M.lv === 2 || M.dead) continue;
    o.n++;
    const cs = ptmCauses(M);
    if (!cs.length) o.noCause.push(M.imp);
    for (const c of cs) {
      if (!PTM_CAUSE[c]) o.bad.push(c);
      else o.groups[PTM_CAUSE[c].g] = (o.groups[PTM_CAUSE[c].g] || 0) + 1;
    }
  }
  // 現場誤讀：把真正的病況與誤讀出的病況各跑一次，看得出差別才算分得出來
  for (const dx of Object.keys(EMS_DX_MISREAD)) {
    const M = MED.find((m) => m.dx === dx);
    const read = EMS_DX_MISREAD[dx][0];
    const M2 = MED.find((m) => m.dx === read);
    const c2 = PTM_DX[read];
    if (!M || !c2) { o.same.push(dx + '(無病因)'); continue; }
    o.pairs++;
    const a = prof(M), b = prof(Object.assign({}, M2 || M, { dx: read, imp: (M2 || M).imp }));
    if (a.spd === b.spd && a.hr === b.hr && a.bp === b.bp && a.sp === b.sp && a.rx === b.rx) o.same.push(dx + '→' + read);
  }
  // 氣胸一定比肺炎急
  const ptx = MED.find((m) => m.dx === 'trTension'), pne = MED.find((m) => m.imp === '疑似吸入性肺炎');
  o.ptx = prof(ptx).spd; o.pneu = prof(pne).spd;
  // 肺炎給氧有用、張力性氣胸給氧沒用但胸腔減壓立刻回升
  // 同樣是高級救護員在場，只差有沒有這一項處置
  const dec = (M, ids) => Math.round((run(M, 300, [], 2).drop - run(M, 300, ids, 2).drop) * 1000);
  o.ptxO2 = dec(ptx, ['hfnc']); o.ptxNd = dec(ptx, ['needle_decomp', 'finger_decomp']);
  o.pneuO2 = dec(pne, ['hfnc', 'cpap_bipap']); o.pneuNd = dec(pne, ['needle_decomp']);
  return o;
})()`);
check(
  '177. 病人模型：每種主訴都有病因、分屬企劃的病因類別，氣胸一定比肺炎急，給氧與胸腔減壓的反應不同',
  cover.n >= 170 &&
    !cover.noCause.length &&
    !cover.bad.length &&
    Object.keys(cover.groups).length >= 14 &&
    cover.ptx > cover.pneu &&
    cover.ptxNd > cover.ptxO2 * 3 &&
    cover.pneuO2 > cover.pneuNd * 3,
  cover,
);
check('177.5. 病人模型：現場誤讀的每一對都分得出差別（惡化速度、生命徵象走向或對處置的反應）', cover.pairs >= 25 && !cover.same.length, { pairs: cover.pairs, same: cover.same }); // prettier-ignore

// 2. 等得久的病人第二組生命徵象確實比較差；處置對了會回來，禁忌處置真的掉
const live = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {};
  const M = MED.find((m) => m.imp === '急性肺水腫');
  const wait = (sec, care, ids) => {
    const p = ptmNew(M, 11);
    for (let i = 0; i < sec * 5; i++) ptmStep(p, 0.2, { care, ids: ids || [] });
    return ptmVitals(p, { hr: M.hr, bp: M.bp, sp: M.sp, bt: M.bt, av: M.av });
  };
  o.sp0 = M.sp; o.sp1 = wait(60, 0).sp; o.sp5 = wait(300, 0).sp; o.spRx = wait(300, 2, ['cpap_bipap', 'ntg_sl']).sp;
  // 誤讀成心肌梗塞給了抗血小板：主動脈剝離的出血更快
  const A = MED.find((m) => m.dx === 'ad');
  const p1 = ptmNew(A, 3), p2 = ptmNew(A, 3);
  ptmHurt(p2, [{ id: 'aspirin_po', sev: 4 }]);
  for (let i = 0; i < 1500; i++) { ptmStep(p1, 0.2, { care: 1, ids: [] }); ptmStep(p2, 0.2, { care: 1, ids: [] }); }
  o.ok = +ptmLow(p1).toFixed(2); o.harm = +ptmLow(p2).toFixed(2);
  // 病因會變：單純氣胸拖久了變成張力性氣胸
  const P = MED.find((m) => m.imp === '疑似氣胸'), pp = ptmNew(P, 5);
  for (let i = 0; i < 1200; i++) ptmStep(pp, 0.2, { care: 1, ids: [] });
  o.became = pp.c.join('+');
  return o;
})()`);
check(
  '178. 會變化的病人：等得久第二組生命徵象較差、對症處置回得來、給了禁忌藥真的掉、單純氣胸拖成張力性氣胸',
  live.sp1 < live.sp0 && live.sp5 < live.sp1 && live.spRx > live.sp5 && live.harm < live.ok - 0.05 && live.became.includes('tension'), // prettier-ignore
  live,
);

// 3. 接到案件上：等得久的真的比較差，一般救護不增加點擊，惡化到心跳停止會接上既有 OHCA 模型
const game = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  const mk = () => { const i = spawnK({ k: 'ems' }); i.pm.cc = MED.findIndex((m) => m.imp === '急性肺水腫'); i.pm.als = 1; i.pm.ohca = 0; i.pm.dead = 0; i.pm.pt = null; return i; };
  const fast = mk(), slow = mk();
  for (let t = 0; t < 400; t++) step(0.1);
  // 一台車先到，另一台案件晾著
  o.hasPt = !!(fast.pm.pt && slow.pm.pt) && fast.pm.pt.c.includes('edema');
  const early = Object.assign({}, fast.pm.pt.s);
  for (let t = 0; t < 2000; t++) step(0.1);
  o.worse = fast.pm.pt.s.gas < early.gas || !!fast.pm.ohca;
  // 惡化到見底：接上既有 OHCA 模型（五態、救活度），且不列為「未實施 DA-CPR」缺失
  const i2 = mk();
  i2.rev = 1; i2.ph = 2;
  const u = S.units.find((x) => isAmb(x) && x.st === 'idle');
  send(i2, u); u.st = 'work'; u.tp = 1; reindex();
  for (const a of ['air', 'gas', 'circ', 'brain', 'temp']) ptmOf(i2).s[a] = 0;
  ptmTick(i2, 0.1);
  o.arrest = !!i2.pm.ohca && !!i2.pm.ptmArr && ohcaStageOf(i2) !== '' && i2.pm.ohcaWit === 1;
  o.clicks = $('det') ? ($('det').innerHTML.match(/data-/g) || []).length : 0;
  return o;
})()`);
check('179. 會變化的病人接上案件：等得久的病人狀態確實變差，惡化至心跳停止時接上既有 OHCA 模型（現場目擊、立即 CPR）', game.hasPt && game.worse && game.arrest, game); // prettier-ignore

// 4. 戰術現場：受傷就開始倒數，不是搬到集結處才算；檢傷貼標與醫療處置壓得下來
const tac = createAppSandbox({ seed: 12 }).run(`(() => {
  const inc = spawnK({ k: 'rtc' });
  for (let t = 0; t < 300; t++) step(0.1);
  tacOpen(inc);
  const B = inc.tac;
  const cells = B.cells.filter((x) => x.vic > 0 && !(x.pin > 0));
  if (!cells.length) return { skip: 1 };
  const x = cells[0];
  x.vh = 0.7; x.triT = 0;
  const v0 = x.vh;
  for (let t = 0; t < 600; t++) tacRescStep(inc, B, 0.2);
  const fell = v0 - x.vh;
  x.vh = 0.7; x.triT = S.t;
  for (let t = 0; t < 600; t++) tacRescStep(inc, B, 0.2);
  const tagged = 0.7 - x.vh;
  x.vh = 0.7; x.triT = 0; x.careT = S.t + 1e6;
  for (let t = 0; t < 600; t++) tacRescStep(inc, B, 0.2);
  return { fell: +fell.toFixed(3), tagged: +tagged.toFixed(3), cared: +(0.7 - x.vh).toFixed(3) };
})()`);
check('180. 戰術現場：沒被夾住的待救者在原地也會倒數，貼過檢傷標掉得較慢，醫療處置中會回穩', !!tac.skip || (tac.fell > 0 && tac.tagged < tac.fell && tac.cared < 0), tac); // prettier-ignore
