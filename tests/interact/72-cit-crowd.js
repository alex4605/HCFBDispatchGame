// CIT 現場的旁人：依場所出現、看得到當事人才影響情緒、可以勸離與詢問，且不耗用模擬亂數
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const r = createAppSandbox({ seed: 9 }).run(`(() => {
  const o = {};
  const mk = (k, ok) => {
    for (let i = 0; i < 80; i++) {
      S.inc = [];
      const inc = spawn({ k });
      if (!inc || inc.k !== k) continue;
      inc.rev = 1; S.spawn = 9e9; S.t = DAY_LEN * (0.5 + 1); inc.t0 = S.t;
      tacInit(inc);
      const B = inc.tac, P = B.psych;
      P.doorLocked = 0; P.unresponsive = 0; P.fams.length = 0; P.pol.length = 0; P.health = null; P.phase = 'active';
      for (const n of B.L.N[P.pat.c].nb) B.cd.delete(tacDK(B, P.pat.f, P.pat.c, n));
      tacCrowdInit(inc, B);
      if (!ok || ok(B)) return [inc, B, P, P.crowd];
    }
    throw new Error('找不到可用的現場 ' + k);
  };
  const all = (C) => { for (const p of C.ppl) Object.assign(p, { st: 'look', c: p.to.c, gx: p.to.x, gy: p.to.y, wp: [] }); };
  const run = (inc, B, s) => { for (let t = 0; t < s; t += 0.1) { S.t += 0.1; tacCrowdStep(inc, B, 0.1); } };
  // 各場所的旁人
  let [inc, B, P, C] = mk('drunk', (b) => b.psych.crowd.ppl.length >= 4);
  o['街頭是路人'] = C.k === 'street' && C.ppl.every((p) => p.nm === '路人');
  o['不站車道'] = C.ppl.every((p) => B.L.N[p.to.c].walk);
  o['彼此不重疊'] = C.ppl.every((p, i) => C.ppl.every((q, j) => i === j || Math.hypot(p.to.x - q.to.x, p.to.y - q.to.y) >= 0.3));
  all(C);
  o['圍觀影響有上限'] = tacCrowdEmo(B) > 0 && tacCrowdEmo(B) <= TAC_CROWD_CAP;
  P.doorLocked = 1;
  o['看不到就沒有影響'] = tacCrowdEmo(B) === 0;
  P.doorLocked = 0;
  // 沒有員警就不能請員警勸離
  o['沒有員警不能勸離'] = !tacCrowdClear(inc, B, 'pol', true) && !C.act;
  P.pol.push({ id: 7, cs: '測試1', behavior: 'watch', f: P.pat.f, c: P.pat.c, holdFam: null });
  P.pat.carried = 0; const e0 = P.emo;
  o['請員警勸離'] = tacCrowdClear(inc, B, 'pol', true) && !!C.act;
  run(inc, B, 2);
  o['勸離要花時間'] = C.ppl.every((p) => p.st !== 'gone' && !p.bye);
  run(inc, B, 60);
  o['勸離後散開'] = C.ppl.every((p) => p.st === 'gone') && tacCrowdEmo(B) === 0 && P.emo === e0;
  // 喝斥型員警：旁人散開，當事人更激動
  [inc, B, P, C] = mk('drunk', (b) => b.psych.crowd.ppl.length >= 3); all(C); P.emo = 60;
  P.pol.push({ id: 7, cs: '測試1', behavior: 'escalate', f: P.pat.f, c: P.pat.c, holdFam: null });
  tacCrowdClear(inc, B, 'pol', true); run(inc, B, 6);
  o['喝斥讓當事人激動'] = P.emo === 65;
  // 牽制家屬中的員警不能分身
  [inc, B, P, C] = mk('drunk', (b) => b.psych.crowd.ppl.length >= 3); all(C);
  P.pol.push({ id: 7, cs: '測試1', behavior: 'watch', f: P.pat.f, c: P.pat.c, holdFam: 1 });
  o['牽制中不能勸離'] = !tacCrowdClear(inc, B, 'pol', true);
  // 校園：老師可以帶開
  [inc, B, P, C] = mk('campus', (b) => b.psych.crowd.ppl.length >= 3); all(C);
  o['校園有老師'] = C.ppl.filter((p) => p.lead).length === 1;
  o['老師帶開'] = tacCrowdWho(B).lead === '老師' && tacCrowdClear(inc, B, 'lead', true);
  run(inc, B, 70);
  o['學生離開'] = C.ppl.every((p) => p.st === 'gone');
  // 失控時旁人自己跑開
  [inc, B, P, C] = mk('campus', (b) => b.psych.crowd.ppl.length >= 3); all(C); P.phase = 'rtf';
  run(inc, B, 25);
  o['失控時跑開'] = C.ppl.every((p) => p.st === 'gone');
  // 住家：鄰居；知道狀況的人可以問，問到後記下來
  [inc, B, P, C] = mk('psych', (b) => !b.out && b.psych.crowd.ppl.length >= 1); all(C);
  o['住家是鄰居或旁人'] = C.k === 'home' || C.k === 'office';
  C.ppl[0].know = 1;
  const p = tacAskList(inc, B).find((x) => x.ty === 'look');
  o['旁人問得到'] = !!p && tacAskLeft(p).join() === 'tell';
  tacAsk(inc, B, p, 'tell', '測試');
  o['問到誘因'] = C.know === 1 && !tacAskLeft(p).length;
  // 訓練關卡沒有旁人
  inc.train = 5; tacCrowdInit(inc, B);
  o['訓練沒有旁人'] = P.crowd.ppl.length === 0;
  inc.train = 0;
  // 不耗用模擬亂數
  const old = rng; let n = 0;
  rng = () => { n++; return old(); };
  tacCrowdInit(inc, B); run(inc, B, 60); tacCrowdHTML(B);
  rng = old;
  o['不耗用亂數'] = n === 0;
  return o;
})()`);
for (const k in r) check('旁人：' + k, r[k] === true, JSON.stringify(r[k]));
