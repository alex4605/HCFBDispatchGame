// 外縣市請求支援：類型權重（倒塌少見、大型火警常見、颱風後以風災水災為主）、核電廠警戒與成就、讀檔後重新收到
'use strict';
const { check, createAppSandbox } = require('./harness');

const o = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {};
  S.spawn = 9e9; S.cc.dispOn = 0; S.mr = []; reindex();
  const s = sdayS(); s.next = 9e9; s.sched = s.cur = s.wrap = null; s.log = [];
  const share = () => {
    const n = {}; for (let i = 0; i < 20000; i++) { const k = mrPickType(); n[k] = (n[k] || 0) + 1 / 200; }
    return n;
  };
  const a = (o.平常 = share());
  o.fireTop = a.factory + a.depot + a.tower > 52 && a.collapse > 0.9 && a.collapse < 2.2 && a.nuke > 0.6 && a.nuke < 1.4;
  s.log = [{ k: 'typhoon', lv: 1, man: false, day: S.day }];
  const b = (o.颱風後 = share());
  o.storm = b.wind + b.flood > 35 && b.nuke < 1.4;
  s.log[0].man = true; o.drill = mrAfter() === '';
  s.log[0].man = false; s.log[0].day = S.day - 5; o.gone = mrAfter() === '';
  // 颱風結算當天：很快就有請求，而且一場只提前一次；本市受災期間不來
  s.log = [{ k: 'typhoon', lv: 0, man: false, day: S.day }]; S.mrT = 500;
  mrStep(1); o.soon = S.mrT < 61; S.mrT = 500; mrStep(1); o.once = S.mrT === 499;
  s.cur = { k: 'typhoon' }; mrStep(50); o.hold = S.mrT === 499; s.cur = null; s.log = [];
  // 每一種：開局車隊就派得出來、畫面與回報正常
  o.all = Object.keys(MR_TYPE).filter((k) => {
    const r = mrNew(k); S.mr = [r];
    const ok = !!mrPick(r) && mrHTML(r, '').includes(r.n) && callsHTML().includes(r.n) && MR_TYPE[k].need.every((g) => g[0] === 'usar' || LB[g[0]]);
    S.mr = [];
    return !ok;
  }).join();
  // 核電廠警戒：派出、回報、全部回來才解鎖
  const A = ACH_ALL.find((x) => x.id === 'nuke');
  S.mrNk = undefined;
  const r = mrNew('nuke'); r.dur = 60; mrAdd(r); S.mrT = 9e9;
  o.sent = mrSend(r) && r.us.length === 4 && r.from === '南屏縣' && A.v() === 0;
  let seen = 0, early = 0;
  for (let i = 0; i < 9000 && S.mr.length; i++) {
    step(0.1); S.mrT = 9e9;
    seen = Math.max(seen, (mrHTML(r, '').match(/▸/g) || []).length);
    if (S.mr.length && A.v()) early++;
  }
  o.home = !S.mr.length && seen === 5 && !early && A.v() === 1 && r.us.every((id) => findUnit(id).st !== 'away');
  const w = S.units.find((u) => u.code === '11'); w.code = '95'; const nb = mrNew('nuke').need.map((g) => g.c + g.n).join(); w.code = '11';
  o.bus = nb === '511,951,912' && mrNew('nuke').need.map((g) => g.c + g.n).join() === '511,913';
  // 沒派化災車：不會有化災車的回報
  const q = mrNew('nuke'); q.cs = ['91']; o.logs = !mrLogs(q).some((x) => x[2] === '51') && mrLogs(q).length === 3;
  // 沒做完就讀檔：重新收到；婉拒就結束；完成過的不會被後來的婉拒取消
  S.mrNk = 1; S.mr = []; mrStep(0.1); o.back = S.mr.length === 1 && S.mr[0].k === 'nuke';
  mrDecline(S.mr[0]); mrStep(0.1); o.no = S.mrNk === 0 && !S.mr.length;
  S.mrNk = 2; mrAdd(mrNew('nuke')); mrDecline(S.mr[0]); o.keep = S.mrNk === 2;
  o.save = saveSnapshot().s.mrNk === 2;
  return o;
})()`);
check(
  '173. 外縣市請求支援：大型火警常見、倒塌少見、颱風後以風災水災為主；核電廠警戒 1%，全員平安返隊才解鎖成就',
  o.all === '' && Object.values(o).every((v) => v !== false),
  o,
);
