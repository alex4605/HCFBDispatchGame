// 動物報案：沒人受傷由派遣員轉報農業局、有人受傷仍由本局出勤，指揮官可留下自己處理
'use strict';

const { check, createAppSandbox } = require('./harness.js');

const r = createAppSandbox({ seed: 5 }).run(`(() => {
  const KS = Object.keys(KIND).filter((k) => KIND[k].refer);
  // 照遊戲進線的方式成案，抽到指定的有無受傷為止
  const mk = (k, hurt) => {
    for (let i = 0; i < 200; i++) {
      const inc = spawn({ k });
      if (inc && !!inc.pm.special === hurt) return inc;
      if (inc) S.inc.splice(S.inc.indexOf(inc), 1);
    }
  };
  const live = (x) => S.inc.includes(x);
  // 只更新這一件，走真正的逐幀更新
  const run = (x, sec) => { for (let t = 0; t < sec && live(x); t++) { S.t += 1; stepIncident(S.inc.indexOf(x), 1); } };
  const said = (x) => x.log.filter((l) => l.w === '台').map((l) => l.s).join('');
  const o = { ks: KS.sort().join() };
  S.inc = [];
  o.each = KS.map((k) => {
    const a = mk(k, false), sv = S.solved, h = referHTML(a);
    const text = /幫您轉過去/.test(said(a)) && !/派(人|車)/.test(said(a)) && /轉報農業局/.test(h) && /留下由本局出勤/.test(h);
    run(a, REFER_T - 3); const wait = live(a);
    run(a, 6); const gone = !live(a) && S.solved === sv + 1;
    const b = mk(k, true), hb = referHTML(b);
    run(b, REFER_T + 20);
    const kept = live(b) && /由本局出勤/.test(hb) && !/<button/.test(hb) && /馬上派救護車/.test(said(b));
    const amb = b.need.some((g) => g.k === 'ems') && b.need.some((g) => g.k === 'rescue');
    S.inc = [];
    return [k, text, wait, gone, kept, amb].join();
  });
  // 按「留下」後不再轉出；直接派車也一樣
  const c = mk('animal', false); INC_CLICK.keep('1', c); run(c, REFER_T + 20); o.keep = live(c);
  S.inc = [];
  const e = mk('snake', false), u = S.units.find((x) => x.st === 'idle'); u.inc = e.id; run(e, REFER_T + 20); o.sent = live(e); u.inc = null;
  S.inc = [];
  // 代理派遣：地址確認後，沒受傷的不派車，有人受傷的派
  const f = mk('animal', false), g = mk('animal', true);
  f.addrAt = g.addrAt = 0;
  stratT = 0; stratAI(1);
  o.ai = !S.units.some((x) => x.inc === f.id) && S.units.some((x) => x.inc === g.id);
  // 增聘派遣員：不論士氣高低，沒受傷的都不派車、時間到轉出；指揮官留下的才派
  const cc0 = S.cc;
  hrEnsure();
  o.cc = [90, 60, 30].map((m) => KS.every((k) => {
    S.inc = []; for (const x of S.units) { x.inc = null; x.st = 'idle'; }
    S.cc = { disp: 3, dispOn: 1, nurse: 0, t: 0 }; S.hr.morale = m;
    const a = mk(k, false);
    let sent = 0;
    for (let t = 0; t < REFER_T + 8 && live(a); t++) { S.t += 1; stepCC(1); sent += S.units.filter((x) => x.inc === a.id).length; stepIncident(S.inc.indexOf(a), 1); }
    const b = mk(k, false); INC_CLICK.keep('1', b);
    for (let t = 0; t < 40; t++) { S.t += 1; stepCC(1); }
    return !live(a) && !sent && S.units.some((x) => x.inc === b.id);
  })).join();
  S.cc = cc0;
  // 有人受傷：現場有傷患要處置；農業局主辦，消防人員在場配合；消防還沒到農業局也會自己做完
  o.hurt = KS.map((k) => {
    S.inc = []; for (const x of S.units) { x.inc = null; x.st = 'idle'; }
    const a = mk(k, true), pt = !!MED[a.pm.cc] && a.phs.includes('到院交接');
    const v = S.units.find((x) => x.code === '71');
    v.inc = a.id; v.st = 'work'; reindex();
    for (let t = 0; t < 150; t++) agriStep(a, 1);
    const L = a.log.map((l) => l.s).join('');
    const b = mk(k, true);
    for (let t = 0; t < 200; t++) agriStep(b, 1);
    return [k, pt, a.agr.st === 3 && /由我們處理/.test(L) && /配合農業局作業完成/.test(L), b.agr.st === 3].join();
  });
  S.inc = []; for (const x of S.units) { x.inc = null; x.st = 'idle'; }
  reindex();
  // 路樹倒塌不是動物案件，仍由指揮官決定要不要轉報
  const w = mk('tree', false); run(w, REFER_T + 20); o.tree = live(w) && /轉報養工處/.test(referHTML(w));
  o.bee = MED[35].imp; o.snake = MED[medIdxByImp('出血性毒蛇咬傷')].imp;
  return o;
})()`);
check(
  '345. 動物報案：沒人受傷轉報農業局、有人受傷出動救護與救助、可留下自己處理，代理派遣也照辦',
  r.ks === 'animal,bee,snake' &&
    r.each.every((x) => /(,true){5}$/.test(x)) &&
    r.keep &&
    r.sent &&
    r.ai &&
    r.tree &&
    r.cc === 'true,true,true' &&
    r.hurt.every((x) => /(,true){3}$/.test(x)),
  r,
);
