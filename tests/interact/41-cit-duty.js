// CIT 現場只畫一個當事人、約束俯視圖、非火場室內燈、義消活動用車與公務案件區、診所報案、歷史性案件叫支援
'use strict';
const { check, createAppSandbox } = require('./harness');

const clinic = createAppSandbox({ seed: 11 }).run(`(() => {
  const o = {}, bad = [], ks = [...KIND_SET.staffCall];
  for (const k of ks) for (let i = 0; i < 40; i++) {
    const n = spawn({ k }); if (!n) continue;
    const t = n.log.map((l) => l.s).join();
    if (n.pm.lang || n.pm.unk || /我好怕|他看起來很不舒服|深呼吸|先不要緊張|如果他狀況|里程碑|路燈編號|電桿/.test(t) || !/號/.test(n.addr) && n.z !== 'airport') bad.push(k + t);
  }
  o.kinds = ks.length === 3 && ks.every((k) => KIND[k]);
  o.staff = bad.length === 0;
  return Object.assign(o, bad.length ? { bad: bad[0] } : {});
})()`);
check(
  '141. 診所報案由醫護人員說明：不需要通譯、說得出門牌，不出現慌張的民眾台詞',
  clinic.kinds && clinic.staff,
  clinic,
);

const duty = createAppSandbox({ seed: 12 }).run(`(() => {
  const o = {}; S.money = 1e6; S.duties = []; const idle = S.units.filter((u) => u.code === '警' && u.st === 'idle').length;
  const e = civRunAct('urban', 'donor_visit'), a = S.duties.slice();
  o.one = !e && a.length === 1 && a[0].code === '警' && !!a[0].unit;
  civRunProj('joint_ex'); const j = S.duties.filter((d) => d.civ !== a[0].civ);
  o.four = j.length === 4 && new Set(j.map((d) => d.civ)).size === 1;
  o.go = S.units.filter((u) => u.st === 'dgo').length === Math.min(5, idle);
  dutyDrw = true; const h = callsHTML(), i = h.indexOf('公務案件');
  o.split = i > h.indexOf('進線案件') && (h.slice(i).match(/data-sel/g) || []).length === 2 && callsN() === S.inc.length + (S.mr || []).length;
  // 沒有警備車：時限到了自行取消，不扣評鑑
  for (const u of S.units) if (u.st === 'idle' && (u.code === '警' || u.code === '43')) u.st = 'oos';
  S.duties = []; civCarDuties('all', CIV_PROJ[0], '測試'); const r = S.rep; for (const d of S.duties) d.left = 0.01;
  o.wait = S.duties.length === 4 && S.duties.every((d) => !d.unit); stepDuties(0.05); o.free = S.duties.length === 0 && S.rep === r;
  o.none = !callsHTML().includes('公務案件');
  return o;
})()`);
check(
  '142. 義消活動依規模派出不同數量的警備車；公務案件另列一區，沒車可派不扣評鑑',
  Object.values(duty).every(Boolean),
  duty,
);

const cit = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {}, inc = spawn({ k: 'psych' }); inc.rev = 1; inc.pow = 0;
  const u = S.units.find((x) => x.code === '91'); Object.assign(u, { inc: inc.id, st: 'work', path: [], x: inc.x, y: inc.y }); reindex();
  tacOpen(inc); const B = inc.tac, P = B.psych, q = B.sq.find((x) => x.ty === 'ems');
  Object.assign(q, { f: P.pat.f, c: P.pat.c, tf: P.pat.f, tc: P.pat.c, task: 'restrain', wk: 3, psychNeed: 6, n: 4 }); TAC.vf = P.pat.f;
  const L0 = tacVicDraw, S0 = tacPsychStretcher, C0 = tacPsychDrawCiv; let vic = 0, str = [], seed = (P.pat.seed = 777);
  tacVicDraw = (g, x, y, s, a, op = {}) => { if (op.pose === 'carry') vic++; }; tacPsychStretcher = (g, x, y, L, a, op) => str.push([x, y, op.tie]);
  let civ = 0; tacPsychDrawCiv = (g, x, y, r, a, op) => { if (op.seed === seed) civ++; };
  const shot = () => { vic = 0; civ = 0; str = []; tW = 1000; tH = 700; TAC.vis = {}; drawTac(); return [vic, civ, str.length]; };
  o.tie = String(shot()) === '0,0,1' && Math.abs(str[0][2] - 0.5) < 0.01;
  // 約束完成後抬走：編組已經到別的房間、甚至走出屋外，畫面上仍只有擔架上那一個
  P.restrained = 1; P.pat.state = 'restrained'; Object.assign(q, { psychCarry: 1, carry: 1, escort: 0, task: 'exit' });
  o.carry = String(shot()) === '0,0,1' && str[0][2] === 1 && Math.hypot(str[0][0] - TAC.sqp[q.u][0], str[0][1] - TAC.sqp[q.u][1]) < 1;
  q.f = -1; shot(); o.out = String(shot()) === '0,0,1' && Math.hypot(str[0][0] - TAC.sqp[q.u][0], str[0][1] - TAC.sqp[q.u][1]) < 1;
  // 自願步出：同樣只有一個人走在旁邊
  P.restrained = 0; P.pat.state = 'walking'; q.escort = 1; q.f = P.pat.f; o.walk = String(shot()) === '0,1,0';
  tacVicDraw = L0; tacPsychStretcher = S0; tacPsychDrawCiv = C0;
  // 室內燈：有電時走道與部分房間亮著，斷電全暗；火警現場不套用
  const lit = () => B.L.N.filter((n) => tacRoomLit(inc, B, B.bf || 0, n.c)).length;
  o.lit = lit() > 0 && lit() <= B.L.N.length; inc.pow = 2; o.dark = lit() === 0; inc.pow = 0;
  const f = spawn({ k: 'mfire' }); f.rev = 1; tacInit(f); o.fire = !f.tac.L.N.some((n) => tacRoomLit(f, f.tac, 0, n.c));
  return o;
})()`);
check(
  '143. 精神急症現場：約束、抬擔架、步出就醫都只畫一個當事人；非火場有電時室內有燈',
  Object.values(cit).every(Boolean),
  cit,
);

const hist = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {}, k = Object.keys(TACK).find((x) => TACK[x].secs);
  const inc = spawn({ k }); inc.rev = 1; for (const u of S.units.filter((x) => x.st === 'idle').slice(0, 6)) Object.assign(u, { inc: inc.id, st: 'work', path: [], x: inc.x, y: inc.y });
  reindex(); tacOpen(inc); if (!inc.hist) tacHistDeclare(inc);
  if (!inc.hist) return { no: k + false };
  inc.hist.view = 'ov'; tacHistEnsure(inc).ovTab = 'cmd'; TAC.flTab = 'call'; const h = tacFleetHTML(inc), pan = (x) => x.includes('data-tmpane="fleet"');
  o.btn = pan(tacHistSideHTML(inc)) && h.includes('data-treq="amb"') && h.includes('data-text="pol"');
  inc.hist.view = 'stn'; inc.hist.stnView = 'icp'; o.icp = pan(tacHistStnSideHTML(inc)) && tacFleetHTML(inc).includes('data-treq="amb"');
  inc.hist.view = 'ov'; const n = S.units.filter((u) => u.inc === inc.id).length;
  // 正在看的分區已收尾，其他分區還在作業時仍能叫車
  const Bs = tacHistBoards(inc); if (Bs.length > 1) inc.tac.done = 1; tacReinf(inc, tacHistRefBoard(inc), 'amb');
  o.call = S.units.filter((u) => u.inc === inc.id).length === n + 1;
  return o;
})()`);
check('144. 歷史性案件的總指揮面板與指揮站都能請求支援', Object.values(hist).every(Boolean), hist);
