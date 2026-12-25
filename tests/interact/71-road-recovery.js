// 車禍的交通恢復：移走事故車的順序與條件、確認路肩、開放車道、路肩通行、評分、交給警方、舊存檔
'use strict';
const { check, createAppSandbox } = require('./harness');

/** 共用：打開快速戰術車禍，t 秒數推進 */
const HEAD = `
  const go = (id, seed) => { titleOpen('quick'); quickStart(id, seed); const inc = findInc(QT.inc); return [inc, inc.tac, inc.tac.traf.rd]; };
  const run = (n, stop) => { let i = 0; for (; i < n && !(stop && stop()); i++) step(0.05); return i; };
  const own = (rd) => rd.cl.filter((l) => l >= 0).length;
  // 人都救出、火滅、漏油止住、小組退出：只剩移車
  const clear = (inc, B) => {
    for (const c of B.cells) if (c) { c.pin = c.vic = c.hid = c.h = c.emb = 0; c.vhz = undefined; }
    if (B.leak) B.leak.on = 0;
    for (const q of B.sq) { q.task = 'idle'; q.f = -1; }
  };
  const tick = (inc, B, n, stop) => { let i = 0; for (; i < n && !(stop && stop()); i++) tacRdTowStep(inc, B); return i; };
`;

const rule = createAppSandbox({ seed: 7 }).run(`(() => {${HEAD}
  const o = {}, [inc, B, rd] = go('hwy', 5), wx = tacRdWx(B);
  // 靠右行駛：車流往西，路肩在北側（行進方向右手邊）
  o.side = B.traf.up === 'e' && tacRoadGeo(rd, 'e', 1000, 700).sg === 1;
  o.units = wx.length === 4 && wx.filter((w) => w.hv).length === 3 && wx.every((w) => w.cs.length >= 1);
  run(300);
  // 有人受困、還沒標繪、車還沒到都不能移；其他車可以先排
  const i0 = wx.findIndex((w) => w.cs.some((c) => tacCel(B, 0, c).pin > 0));
  o.pin = i0 >= 0 && tacRrWhy(inc, B, wx[i0]) === '有人受困';
  rd.tow = 2; rd.bigT = 0;
  tacRrDo(inc, B, 'pick:' + i0);
  tick(inc, B, 30);
  o.pinStay = wx[i0].st === 0 && wx[i0].q === 1 && B.cells.some((c) => c && c.pin > 0);
  // 事故車旁的小組要算進二次事故風險
  const q = B.sq.find((q) => !q.down);
  q.f = 0; q.c = wx[0].cs[0];
  o.risk = tacRoadRisk(inc, B).ex.includes(q);
  clear(inc, B);
  tacRrDo(inc, B, 'pick:' + i0);
  // 順序：排隊、插到最前面、取消
  tacRrDo(inc, B, 'pick:0'); tacRrDo(inc, B, 'pick:1'); tacRrDo(inc, B, 'pick:2'); tacRrDo(inc, B, 'first:2');
  o.order = wx.map((w) => w.q).join() === '2,3,1,0';
  tacRrDo(inc, B, 'pick:0');
  o.cancel = wx.map((w) => w.q).join() === '0,2,1,0';
  // 路肩：沒確認不能放；確認過才移過去，不和我方車輛重疊
  o.shNo = tacRrShdWhy(inc, B, wx[1]) === '還沒確認路肩' && tacRrHow(inc, B, wx[1]) === 'tow';
  tacRrDo(inc, B, 'shd:1'); tacRrDo(inc, B, 'chk');
  tick(inc, B, 40, () => rd.sh.st === 2);
  o.shOk = rd.sh.st === 2 && tacRrHow(inc, B, wx[1]) === 'shd';
  tick(inc, B, 120, () => wx[1].st === 2);
  o.moved = wx[1].st === 2 && tacRdWreckM(B, { c: wx[1].cs[0], l: wx[1].l }).ln === -1 &&
    tacRrShdOcc(inc, B).filter((a) => a[0] < wx[1].sx + wx[1].h && a[1] > wx[1].sx - wx[1].h).length === 1;
  // 車道：還有事故車就不能開，並說得出原因；有人在車道上也不能開
  const l = wx[0].l;
  o.laneNo = /還有 1 台事故車/.test(tacRoadOpenLane(inc, B, l));
  q.f = 0; q.c = wx[0].cs[0];
  wx.filter((w) => w.l === l && w.st < 2).forEach((w) => { w.st = 3; });
  rd.sw = {}; tacRrWk(B);
  o.crew = tacRoadOpenLane(inc, B, l).includes(q.cs);
  q.f = -1;
  const r = tacRoadOpenLane(inc, B, l);
  tick(inc, B, 10, () => !rd.op);
  tacRoadAuto(inc, B);
  o.opened = /^開放/.test(r) && !tacRdClosed(rd, l) && !tacRdUnits(inc).some((u) => rd.pos[u.id] && rd.pos[u.id].ln === l);
  // 封路範本：移走後作業車道只剩還有事故車的
  o.wk = !rd.wk.includes(l);
  return o;
})()`);
check(
  '213. 移走事故車：靠右行駛、有人受困不能移、事故車旁的人算進風險、排序與插隊、路肩確認後才能停放、車道清空且沒人才開放',
  Object.values(rule).every((v) => v === true),
  rule,
);

const flow = createAppSandbox({ seed: 7 }).run(`(() => {${HEAD}
  const o = {}, [inc, B, rd] = go('rtc', 2);
  B.decN = 2; // 親自做過決策，才會計成績
  run(9000, () => rd.rec === 1);
  // 救援完成後先恢復交通，不會馬上結案；開著道路配置圖
  o.rec = rd.rec === 1 && !B.done && TAC.road && own(rd) > 0;
  o.ui = tacSideHTML(inc).includes('恢復交通') && /待開放 \\d 車道/.test(tacCloseHTML(inc, B)) && !B.hOK;
  o.pace = tacPaceWant(inc) === TAC_PACE.rec;
  // 沒有動作：SOP 代排到全部開放
  run(9000, () => B.report);
  o.end = rd.rec === 2 && own(rd) === 0 && tacRdWx(B).every((w) => w.st > 1);
  o.score = B.report.sc.traf >= 60 && B.report.sc.traf <= 100 && B.report.sum.some((x) => x[0] === '恢復通行');
  // 自己排：不代排，要自己開放
  const [i2, B2, r2] = go('rtc', 4);
  run(9000, () => r2.rec === 1);
  tacRrDo(i2, B2, 'pick:0'); tacRrDo(i2, B2, 'pick:1');
  run(1600);
  o.mine = r2.sopX === 1 && B2.decN >= 1 && tacRdWx(B2).every((w) => w.st > 1) && r2.rec === 1 && own(r2) > 0;
  for (let k = 0; k < 6 && own(r2); k++) { tacRoadOpenLane(i2, B2); run(200); }
  o.mineEnd = r2.rec === 2 && run(200, () => B2.done) < 200;
  // 中途交給警方：只有基本分
  const [i3, B3, r3] = go('hwy', 2);
  B3.decN = 2;
  run(9000, () => r3.rec === 1);
  tacRrDo(i3, B3, 'hand');
  run(600, () => B3.report);
  o.hand = !!B3.report && B3.report.sc.traf === 60;
  return o;
})()`);
check(
  '214. 恢復交通：救援完成後才開始、SOP 代排到全部開放、自己排就不代排、交給警方可以先結案、列入評分',
  Object.values(flow).every((v) => v === true),
  flow,
);

const road = createAppSandbox({ seed: 7 }).run(`(() => {${HEAD}
  const o = {}, [inc, B, rd] = go('hwy', 6);
  run(200);
  // 回堵：借用對向 > 單車道 …… 封越多越塞；警方引導改道會少一點；路肩通行再少一點
  const qOf = (cl, pol, shT, tpl) => {
    const s = [rd.cl, rd.qv, rd.shT, rd.tpl, inc.pol];
    rd.cl = cl; rd.qv = 0; rd.shT = shT || 0; rd.tpl = tpl || ''; inc.pol = pol ? POL_ST.here : POL_ST.going;
    for (let i = 0; i < 120; i++) tacRdQueue(inc, B);
    const q = rd.qL; [rd.cl, rd.qv, rd.shT, rd.tpl, inc.pol] = s; return q;
  };
  const all = Array.from({ length: rd.ln }, (_, i) => i);
  o.queue = [0, 1].every((p) => qOf([0], p) < qOf(all, p, 0, 'contra') && qOf(all, p, 0, 'contra') < qOf(all, p));
  o.police = qOf(all, 1) < qOf(all, 0);
  o.shQ = qOf(all, 1, 1) < qOf(all, 1);
  // 路肩通行：要警方到場、路肩確認過；開了之後不能停事故車與我方車輛
  inc.pol = POL_ST.going;
  o.passNo = /國道警察/.test(tacRrPass(inc, B)) && !rd.shT;
  inc.pol = POL_ST.here; rd.sh = { st: 2, t: 0 };
  tacRrPass(inc, B); tacRoadAuto(inc, B);
  o.pass = rd.shT === 1 && !rd.cl.includes(-1) && /供車輛通行/.test(tacRrShdWhy(inc, B, tacRdWx(B)[0]) + '供車輛通行') &&
    tacRrShdWhy(inc, B, tacRdWx(B)[0]) !== '' && !Object.values(rd.pos).some((p) => p.ln < 0);
  tacRrPass(inc, B);
  o.passOff = !rd.shT && rd.cl.includes(-1);
  // 大型車：要大型拖吊車，移走時暫時多封一道，做完還回去
  const [i2, B2, r2] = go('rtc', 3);
  run(100); clear(i2, B2);
  const w = tacRdWx(B2)[0];
  r2.tow = 2; r2.bigT = 20; w.mk = 1; r2.cl = [w.l]; r2.tpl = '';
  tacRrDo(i2, B2, 'pick:0');
  tick(i2, B2, 5);
  o.bigWait = w.hv === 1 && w.st === 0 && tacRrWhy(i2, B2, w) === '大型拖吊車趕赴中';
  o.bayNo = /停不下大型車/.test(tacRrDo(i2, B2, 'shd:0') + tacRrShdWhy(i2, B2, w));
  tick(i2, B2, 40, () => w.st === 1);
  o.big = w.st === 1 && own(r2) === 2;
  tick(i2, B2, 120, () => w.st === 3 && !r2.op);
  o.bigBack = own(r2) === 1 && r2.cl.includes(w.l);
  // 拖吊作業區沒有防護：被擦撞就停工，扣分
  const [i3, B3, r3] = go('hwy', 2);
  run(100); clear(i3, B3);
  r3.tow = 2; r3.risk = { P: 0.1, pTot: 1, n: 1, ex: [], towN: 1, openN: 0 };
  o.hit0 = !r3.towX;
  const R = tacRoadRisk; const f = r3.risk; tacRoadRisk = () => f;
  for (let i = 0; i < 3 && !r3.towX; i++) tacRoadStep(i3, B3);
  tacRoadRisk = R;
  o.hit = r3.towX > 0 && r3.towH === 1;
  return o;
})()`);
check(
  '215. 車道與拖吊：回堵依封閉與警方引導、國道路肩供車通行、大型車要大型拖吊車並暫時多封一道、拖吊作業區被擦撞會停工',
  Object.values(road).every((v) => v === true),
  road,
);

const career = createAppSandbox({ seed: 43 }).run(`(() => {${HEAD}
  const o = {};
  S.spawn = 999;
  const mk = () => {
    let inc; for (let i = 0; i < 20 && !inc; i++) inc = spawnK({ k: 'rtc' });
    sendLv(inc, 1); reindex(); auto(inc); run(20000, () => inc.rev);
    return inc;
  };
  // 沒有人指揮：和以前一樣，救完就結案，不進入交通恢復
  const a = mk(); tacOpen(a); tacClose();
  const A = a.tac;
  run(16000, () => A.done);
  o.ai = !A.done || (A.traf.rd.rec === 2 && A.traf.rd.hand === 1 && A.traf.rd.recT === undefined);
  // 生涯模式親自指揮：跳出決策，沒選就交給警方；選留下就開始恢復
  const b = mk(); tacOpen(b);
  const B = b.tac, rd = B.traf.rd;
  B.played = 1;
  run(16000, () => B.dec && B.dec.id === 'rec');
  o.ask = !!B.dec && B.dec.id === 'rec' && B.dec.def === 0 && !B.done;
  const save = JSON.stringify(b.tac);
  if (B.dec) tacDecPick(b, B, 1);
  o.stay = rd.rec === 1 && !B.done;
  o.json = JSON.parse(JSON.stringify(B.traf)).rd.wx.length === tacRdWx(B).length;
  tacRrDo(b, B, 'hand');
  run(200, () => B.done);
  o.done = B.done && rd.hand === 2;
  // 舊存檔：沒有每台事故車的資料；已經拖完的不會又出現
  const L = JSON.parse(save).traf;
  delete L.rd.wx; L.rd.tow = 3; L.rd.wk = [0];
  const keep = B.traf; B.traf = L;
  o.old = tacRdWx(B).every((w) => w.st === 3) && !tacRdObst(B).some((x) => x.ln >= 0 && x.h < 9 && x.w);
  B.traf = keep;
  return o;
})()`);
check(
  '216. 交通恢復與生涯模式：沒人指揮時照舊結案、親自指揮時預設交給警方也可以留下、舊存檔沒有逐台資料也能接續',
  Object.values(career).every((v) => v === true),
  career,
);
