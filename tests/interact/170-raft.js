// 颱風天泛舟受困：第一場颱風中段進線、一局一次、在海邊、不逾時、沒有傷患，接上岸解鎖成就
'use strict';
const { check, createAppSandbox } = require('./harness');

/** @type {Record<string, any>} */
const res = {};
for (const seed of [7, 21, 88])
  res[seed] = createAppSandbox({ seed }).run(`(() => {
  const o = {};
  S.spawn = 9e9; S.cc.dispOn = 0;
  const rafts = () => S.inc.filter((i) => i.k === 'raft');
  const storm = (k, lv) => {
    const s = sdayS(); s.sched = s.cur = s.wrap = null;
    sdaySchedule(k, lv, true); s.sched.at = S.t; sdayBegin();
    let n = 0, max = 0;
    for (let i = 0; i < 1200 && s.cur; i++) {
      S.inc = S.inc.filter((x) => x.k === 'raft'); // 只看泛舟這件
      sdayStep(0.25); S.t += 0.25;
      max = Math.max(max, rafts().length);
    }
    return max;
  };
  o.rainNo = storm('rain', 0) === 0 && !S.sday.raft;
  o.one = storm('typhoon', 0) === 1 && S.sday.raft === 1;
  const i = rafts()[0];
  o.sea = !!shipSeaSide(i.x, i.y) && !!nbRoad(i.x, i.y) && ter(i.x, i.y) !== 3 && zoneOf(i.x, i.y) !== 'airport';
  o.say = i.log.some((e) => e.s.includes('颱風天就是要泛舟啊，不然要幹嘛'));
  o.safe = i.pm.cc === undefined && !i.pm.dead && !i.pm.ohca && !i.pm.trap && !i.sd && !i.need.some((g) => g.k === 'ems');
  S.inc = [i];
  // 放著不管：不倒數、不逾時、不扣分，下一場颱風也不會再來一件
  S.sday.next = 9e9;
  const l0 = i.left, r0 = S.rep;
  for (let n = 0; n < 4000; n++) stepIncident(0, 0.5);
  o.wait = S.inc.includes(i) && i.left === l0 && S.rep === r0 && /不限時/.test(callsHTML());
  o.again = storm('typhoon', 0) === 1 && rafts()[0] === i;
  o.ach0 = ACH_ALL.find((a) => a.id === 'raft').v() === 0;
  // 沒處理完就讀檔：下一場颱風再出現
  const t = JSON.parse(JSON.stringify(S.sday)); raftAfterLoad(t); o.load = t.raft === 0;
  // 派車到場、接人上岸
  S.sday.cur = S.sday.wrap = null; S.inc = [i];
  auto(i); reindex();
  o.sent = onScene(i).some((u) => isBoat(u.code) || u.code === '艇') || onScene(i).length > 0;
  for (const u of onScene(i).slice()) { u.x = i.ax; u.y = i.ay; u.path = []; arrive(u); }
  o.reveal = i.log.some((e) => /沒有人受傷/.test(e.s)) && i.pol !== POL_ST.none;
  for (let n = 0; n < 4000 && S.inc.includes(i); n++) step(0.25);
  o.done = !S.inc.includes(i) && S.sday.raft === 2 && i.log.some((e) => /平安上岸/.test(e.s));
  o.noHurt = i.pm.cc === undefined && !i.log.some((e) => /傷患|落水者|後送/.test(e.s)) && !(S.xq || []).some((q) => q.k === 'shore');
  o.log = i.log.map((e) => e.s);
  S.inc = [];
  o.never = storm('typhoon', 0) === 0 && S.sday.raft === 2;
  const t2 = JSON.parse(JSON.stringify(S.sday)); raftAfterLoad(t2); o.keep = t2.raft === 2;
  o.ach = achCheck().some((a) => a.id === 'raft');
  return o;
})()`);
const ok = Object.values(res).every((r) => Object.entries(r).every(([k, v]) => k === 'log' || v === true));
check('640. 颱風天泛舟受困：一局一次、在海邊、不逾時、沒有人受傷，接上岸解鎖成就', ok, res);
