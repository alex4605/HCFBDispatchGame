// 互動回歸測試 412：救護車車內畫面（amb-cabin.js）——各類個案的步驟、去程座位、醫師連線的時機，且不影響模擬
'use strict';

const { check, createAppSandbox } = require('./harness');

const cab = createAppSandbox({ seed: 11 }).run(`(() => {
  paused = true;
  const o = {}, P = emsProtoEnsure().unlocked;
  const c = SPAWNC.map((c) => ({ c, a: nbRoad(c[0], c[1]) })).find((x) => x.a);
  const amb = S.units.find((u) => isAmb(u) && u.code === '91');
  const mk = (cc, k = 'ems') => {
    const i = makeInc(k, c.c, c.a, 'city', true, { ax: c.a[0], ay: c.a[1] });
    Object.assign(i.pm, { cc, ohca: false, als: true });
    i.log = []; S.inc = [i]; i.rev = 1; i.work = 0;
    Object.assign(amb, { inc: i.id, st: 'work', at: S.t - 9, x: i.ax, y: i.ay, path: [], tp: 1, txT: 0, crew: 3, mode: 'ALS', volEms: 0 });
    reindex(); return i;
  };
  const dx = (d) => MED.findIndex((m) => m.dx === d), imp = (n) => MED.findIndex((m) => m.imp === n);
  // 送醫一路演完，回傳出現過的步驟；中途塞車（剩下的路變長）也不倒退
  const drive = (i) => {
    amb.st = 'tx';
    const seen = [], idx = [];
    for (let k = 0; k <= 90; k++) {
      amb.txT = k * 0.5; amb.path = Array.from({ length: Math.round((90 - k) * 0.8) + (k === 40 ? 12 : 0) }, () => [0, 0]);
      const s = ambcState(i); idx.push(s.i + s.p);
      if (!seen.includes(s.k)) seen.push(s.k);
    }
    return { seen: seen.join(), fwd: idx.every((v, i) => !i || v >= idx[i - 1] - 1e-9) };
  };
  for (const id of ['stemi_read', 'ntg_sl', 'basic_diag', 'epi_im', 'txa']) P[id] = 2;
  for (const n of EMS_PROTO_TREE) if ((n.parts || []).some((x) => x.id === 'aspirin_po')) P[n.id] = 2;
  delete P.tele5g;
  // 去程：前座兩人、後座一人；ALS 先備器材，兩人編組後座沒人。有 5G 救護車才看得到車內，外縣市支援的車沒有
  const ant = mk(dx('stemiAnt'));
  ant.rev = 0; amb.st = 'go'; amb.path = [[0, 0], [0, 0]];
  const G = ambcState(ant);
  o.no5g = ambcPanelHTML(ant) === '' && ambcUnitHTML(amb) === '';
  P.tele5g = 1; amb.ma = '台南市'; o.ma = ambcUnitHTML(amb) === ''; delete amb.ma;
  o.go = G.k === 'go' && G.back === 1 && G.prep2 && ambcPanelHTML(ant).includes('id="ambCabin"') && ambcUnitHTML(amb).includes('id="ambCabin"');
  delete P.tele5g;
  Object.assign(amb, { crew: 2, mode: 'BLS' });
  o.go2 = ambcState(ant).back === 0 && !ambcState(ant).prep2;
  Object.assign(amb, { crew: 3, mode: 'ALS', st: 'work', path: [] }); ant.rev = 1;
  emsAppliedOrders(ant); // 熟練度等欄位第一次用到才補上，先補好再比對
  const seed0 = JSON.stringify(S), r0 = RNG_ST;
  o.wait = ambcState(ant).k === 'wait';
  ant.work = ant.dur * 0.55;
  o.load = ambcState(ant).k === 'load' && !ambcState(ant).drive;
  ant.work = 0;
  o.pure = JSON.stringify(S) === seed0 && RNG_ST === r0;
  // 胸痛：每一步都演到；沒有 5G 時不透露沒報過的數字
  const a = drive(ant);
  o.acs = a.seen === 'lead,acq,send,read,rx,call,watch' && a.fwd;
  ant.pm.vs2 = { hr: 104, bp: '138/84', sp: 88, bt: '36.4', av: 'A' };
  o.hide = ambcState(ant).vs === null; P.tele5g = 1; o.show = ambcState(ant).vs.bp.length > 3;
  // 用藥照實際醫囑；預立醫囑由 EMT-P 給、醫師不連線，線上醫療指導才連線
  const A = { ...ambcState(ant), k: 'rx', i: 5, p: 0.7 };
  o.rx = A.ids.includes('aspirin_po') && A.ids.includes('ntg_sl') && !ambcDocOn(A) && ambcNote(A).includes('預立醫囑') && !ambcInfoHTML(A, false).includes('ambc-tag');
  P.epi_im = 1;
  const an = mk(dx('alAna')), B = ambcState(an), rx = { ...B, k: 'rx', i: B.steps.findIndex((x) => x.k === 'rx'), p: 0.7 };
  o.olmc = (rx.ords.filter((x) => x.ask).length === 1 && ambcDocOn(rx) && ambcInfoHTML(rx, false).includes('視訊中') && !ambcDocOn({ ...rx, k: 'vs' }));
  // 右心室梗塞合併低血壓不給 NTG，要講出來；沒有判讀複訓時不透露對錯
  const rv = mk(dx('stemiRv')); rv.pm.vs1 = { hr: 48, bp: '84/52', sp: 94, bt: '36.1', av: 'A' };
  const R = ambcState(rv);
  o.rv = !R.ids.includes('ntg_sl') && R.held.length === 1 && ambcNote({ ...R, k: 'rx' }).includes('有禁忌');
  delete P.stemi_read; o.tp = !/梗塞/.test(ambcState(rv).say); P.stemi_read = 2;
  // 中風只有現場判讀：不傳心電圖、醫師不連線
  const st = mk(imp('疑似急性腦中風')), sv = drive(st).seen;
  o.stroke = /^vs,ask/.test(sv) && sv.includes('card') && sv.includes('form') && !/send|read/.test(sv) && !ambcState(st).ords.some((x) => x.ask);
  // OHCA：可電擊才有電擊；恢復心跳後換成另一套，不再壓胸
  const oh = mk(imp('到院前心跳停止')); Object.assign(oh.pm, { ohca: true, ohcaStage: 'cpr_shock', ohcaRhythm: 'vf', ohcaShockable: 1 });
  o.vf = /^cpr,check,shock/.test(drive(oh).seen) && ambcState(oh).ty === 'ohca';
  Object.assign(oh.pm, { ohcaRhythm: 'asystole', ohcaShockable: 0 }); o.asys = !ambcState(oh).steps.some((x) => x.k === 'shock');
  oh.pm.ohcaRosc = 1; oh.pm.roscVs = { hr: 90, bp: '100/60', sp: 95, bt: '36', av: 'V', etco2: 36 };
  o.rosc = ambcState(oh).ty === 'rosc' && !ambcPressing(ambcState(oh));
  // 重大創傷、急產、外傷；急產在現場就接生
  o.trauma = /^look,stop,warm,iv/.test(drive(mk(dx('trPelvis'), 'majortrauma')).seen);
  const bi = mk(imp('到院前分娩'), 'birth'); bi.work = bi.dur * 0.3;
  o.birth = ambcState(bi).k === 'push'; bi.work = bi.dur * 0.5; o.dry = ambcState(bi).k === 'dry';
  o.birthTx = /^baby,mom/.test(drive(bi).seen);
  o.inj = /^stop,wrap,vs/.test(drive(mk(imp('四肢外傷'))).seen);
  // 明顯死亡不顯示
  o.doa = ambcState(mk(imp('明顯死亡，不予急救'), 'doa')) === null;
  // 車廂格局：改裝與底盤反映在畫面上；有人坐頭側（給氣、扶頭頸）時監視電擊器移到座椅
  const f0 = ambcFit({ cfg: { body: { chassis: 1 }, items: [] } }), f3 = ambcFit({ cfg: { body: { chassis: 3, stretcher: 'elec_lift' }, items: [{ slot: 'monitor', tier: 'portable' }, { slot: 'vent', tier: 'multi' }, { slot: 'cooler', tier: 'none' }] } });
  o.fit = f0.bed === 'std' && !f0.gear.length && f3.lv === 3 && f3.bed === 'elec_lift' && f3.mon === 'portable' && f3.gear.join() === 'vent';
  const sit = { ...A, men: 2 };
  o.head = !ambcAtHead(sit) && ambcAtHead({ ...sit, ty: 'ohca' }) && !ambcAtHead({ ...sit, ty: 'ohca', men: 1 }) && ambcMonAt(sit)[0] !== ambcMonAt({ ...sit, ty: 'ohca' })[0];
  // 同行親友在問病史那一步說話；員警在後座
  const kin = { r: '太太', fem: 1, old: 0, back: 0, call: 1 }, K = { ...A, ty: 'med', k: 'ask', i: 1, kin, cop: false, said: '早上就開始不舒服' };
  o.kin = ambcTalkOf({ ...K, p: 0.5 })[1] === '早上就開始不舒服' && ambcTalkOf({ ...K, p: 0.9 })[0] === 'kin' && ambcTalkOf({ ...K, p: 0.2 })[0] === 'man' &&
    ambcWith(K).includes('副駕駛座：太太') && ambcWith({ ...K, cop: true }).includes('員警') && ambcNote(K).includes('太太');
  // 每一種主訴的每一步都畫得出來、都有說明
  const g = document.createElement('canvas');
  Object.defineProperty(g, 'clientWidth', { value: 340 });
  const bad = [];
  MED.forEach((m, cc) => {
    if (m.dead) return;
    const s = ambcState(mk(cc));
    if (!s) return bad.push(m.imp);
    s.steps.forEach((x, i) => {
      const q = { ...s, i, k: x.k, p: 0.7 };
      if (!ambcNote(q) || /undefined|null/.test(ambcNote(q) + ambcRows(q).join())) bad.push(m.imp + x.k);
      if (cc % 9 === 0 || m.lv > 1 || cc > 108 && cc < 118) ambcPaint(g, q, 3.3);
    });
  });
  o.all = !bad.length; if (bad.length) o.bad = bad.slice(0, 5).join();
  ambcPaint(g, { ...A, k: 'wait', i: -1, p: 0 }, 1); ambcPaint(g, G, 1);
  // 傷處表的診斷都真的存在，打錯字會漏掉
  o.names = Object.keys(AMBC_HURT).every((n) => MED.some((m) => m.imp === n));
  // 示範：點步驟會跳過去，暫停時停在那裡
  o.demo = ambcDemoHTML().includes('ambCabinDemo');
  ambcDemoAct('play'); ambcDemoAct('4');
  o.jump = ambcDemoState(999).k === 'read' && ambcDemoState(5).k === 'read';
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('412. 救護車車內畫面：各類個案逐步演、去程座位、只有線上醫療指導才連線醫師、不影響模擬', cab.ok, cab);
