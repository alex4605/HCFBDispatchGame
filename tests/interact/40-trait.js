// 局長體質（js/sim/trait.js）：開放與選擇、三把火、人形鳳梨、台詞
'use strict';
const { check, createAppSandbox } = require('./harness');

const pick = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  titleOpen('new', true);
  titleAct('start:cont');
  o.locked = !TITLE.on && S.trait === 'fire3' && traitHTML().includes(TRAITS.fire3.n);
  // 做滿一個任期（續聘或卸任）才開放，只通知一次
  o.early = !traitCheck() && !traitOpen();
  termEnsure().n = 2;
  o.open = traitCheck() === true && traitOpen() && traitCheck() === false;
  S.t = 5;
  titleOpen('new', true);
  titleAct('start:cont');
  const h = titleTraitHTML();
  o.page = TITLE.on && TITLE.v === 'trait' && ['luck', 'fire3', 'pine', 'none'].every((k) => h.includes('data-tt="trait:' + k + '"'));
  titleAct('trait:pine');
  o.pine = !TITLE.on && S.mode === 'cont' && S.trait === 'pine';
  // 同一局還沒動過就改選普通智人：不留下前一次的進度；畫面只有名稱與那句話，不說有沒有效果
  titleStart('cont', 1, 'none');
  o.none = S.trait === 'none' && S.tr.pine.length === 0 && traitHTML().includes(TRAITS.none.n) && !traitHTML().includes('＋') && h.includes(TRAITS.none.q) && !h.includes('普通人');
  S.t = 5; titleStart('cont', 1); o.bare = S.trait === undefined && traitHTML() === '';
  titleStart('cont', 1, 'luck');
  o.luck = !!TRAITS[S.trait];
  // 存檔帶著體質；沒有體質的舊存檔讀進來就沒有
  S.tr.ok = 1;
  const a = saveSnapshot();
  const b = JSON.parse(JSON.stringify(a)); delete b.s.trait; delete b.s.tr;
  const id = S.trait;
  saveApply(b); o.old = S.trait === undefined && !traitSpawn();
  saveApply(a); o.save = S.trait === id && S.tr.ok === 1;
  return o;
})()`);
check(
  '131. 局長體質：第一次玩固定三把火，做滿一個任期後開放選擇；存檔保留，舊存檔沒有體質',
  Object.values(pick).every((v) => v === true),
  pick,
);

const fire = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {};
  const days = [];
  for (const m of ['new', 'cont', 'rescue']) {
    S.t = 5;
    titleStart(m, 1, 'fire3');
    S.inc = [];
    for (let i = 0; i < 3; i++) {
      const at = fire3At(i), n = S.inc.length;
      S.t = at - 1; const early = traitSpawn();
      S.t = at + 1; S.day = Math.floor(S.t / DAY_LEN) + 1;
      const hit = traitSpawn(), x = S.inc.at(-1);
      // 上一把還沒結案就不會有下一把
      const busy = i < 2 && (() => { const t = S.t; S.t = fire3At(i + 1) + 1; const r = traitSpawn(); S.t = t; return r; })();
      days.push(!early && hit && !busy && S.inc.length === n + 1 && S.day <= 10 && KIND[x.k].cls === '火警' && inCity(x.x, x.y));
      S.inc = []; traitClose(x, true);
    }
    S.t = DAY_LEN * 11; days.push(!traitSpawn() && S.tr.ok === 3);
  }
  o.days = days.every((v) => v === true) && days.length === 12;
  o.first = (() => { S.mode = 'new'; return Math.floor(fire3At(0) / DAY_LEN) + 1; })() === 4;
  // 特殊日進行中先不燒
  S.t = 5; titleStart('cont', 1, 'fire3'); S.t = fire3At(0) + 1;
  sdayS().cur = { k: 'rain' }; o.sday = !traitSpawn(); S.sday.cur = null;
  // 換不同城市都一樣：火場大型車一定到得了，不會退回成救護案
  let real = 0;
  for (let r = 0; r < 12; r++) {
    S.t = 5; titleStart('cont', 1, 'fire3');
    for (let i = 0; i < 3; i++) { S.inc = []; S.t = fire3At(i) + 1; if (traitSpawn() && S.inc[0].bigOK && FIRE3_KS[i].includes(S.inc[0].k)) real++; }
  }
  o.real = real === 36;
  // 三把都處理好才加士氣與民意
  const end = (bad) => { S.tr.ids = [1, 2, 3]; S.tr.ok = S.tr.bad = 0; const e = hrEnsure().ev, p = pubEnsure().v; for (const id of [1, 2, 3]) traitClose({ id, k: 'fact' }, !(bad && id === 2)); return [hrEnsure().ev - e, S.tr.ok, S.tr.bad]; };
  o.good = String(end(false)) === FIRE3_MOR + ',3,0'; o.bad = String(end(true)) === '0,2,1';
  return o;
})()`);
check(
  '132. 新官上任三把火：三種模式都在 10 天內燒完、一次一把、避開特殊日；全部處理好才加士氣',
  Object.values(fire).every((v) => v === true),
  fire,
);

const pine = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {};
  S.t = 5; titleStart('cont', 1, 'pine'); S.stageAll = 1;
  const near = (si, q) => Math.abs(SPOT[si].x[0] - q[0]) + Math.abs(SPOT[si].x[1] - q[1]) <= PINE_R;
  o.idle = traitSpot(SPAWNC) === null;
  stnAct('visit', 3);
  o.on = pineOn().length === 1 && pineOn()[0].si === 3;
  let n = 0, all = true;
  for (let i = 0; i < 400; i++) { const q = traitSpot(SPAWNC); if (q) { n++; all = all && near(3, q); } }
  o.near = all && Math.abs(n / 400 - PINE_P) < 0.1;
  S.t += DAY_LEN + 1; o.end = pineOn().length === 0;
  // 3 天沒巡視，自己挑一個一般分隊
  S.day = S.tr.vis + PINE_IDLE - 1; traitDaily(); const no = pineOn().length === 0;
  S.day++; traitDaily(); o.self = no && pineOn().length === 1 && !!pineOn()[0].self && stnReg(SPOT[pineOn()[0].si]);
  // 沒有體質的局不消耗亂數
  delete S.trait; const s0 = RNG_ST; traitSpot(SPAWNC); traitDaily(); traitSpawn(); traitVisit(2);
  o.pure = RNG_ST === s0;
  return o;
})()`);
check(
  '133. 行走的人形鳳梨：巡視過的分隊一天內附近案件變多，3 天沒巡視會自己挑分隊；沒有體質時不受影響',
  Object.values(pine).every((v) => v === true),
  pine,
);

const say = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {}, n = [];
  S.t = 5; titleStart('cont', 1, 'fire3'); termEnsure(); S.day = 5;
  Object.assign(S.tr, { ok: 1, last: 5 });
  o.one = secLoreOfDay(5).includes('第一把火');
  o.talk = traitTalk(0).some((l) => l[1] === '不要數！');
  // 剛有大案沒救成：體質的玩笑全部收起來
  S.tr.sad = 5; o.hush = !secLoreOfDay(5).includes('第一把火') && traitTalk(0).length === 0;
  S.day = 7; o.back = traitTalk(0).length > 0;
  S.tr.sad = 0; Object.assign(S.tr, { ok: 3, last: 9 }); S.day = 9; o.good = secLoreOfDay(9).includes('鎮得住');
  Object.assign(S.tr, { ok: 2, bad: 1 }); o.bad = !secLoreOfDay(9).includes('鎮得住') && secLoreOfDay(9).includes('報告');
  // 老局長的問候信：近況信（多次親自指揮）占走雙週，單週的問候還是每一封都輪得到，連續兩週不重複；各局合起來沒有寄不到的信
  o.old = ['new', 'cont'].every((m) => {
    S.t = 5; titleStart(m, 1, 'none'); termEnsure(); S.cc.disp = 4; statsEnsure().tot.tac = 9;
    const seen = new Set();
    for (let g = 0; g < 5; g++) {
      S.seed = 60 + g;
      let last = '';
      for (let d = 6; d < 90; d += 7) {
        S.day = d;
        const l = mailLetters().find((x) => x.k === 'olddir');
        if (!l || l.body === last) return false;
        last = l.body;
        if (l.subj === '問候' || l.subj === '近況') seen.add(l.body);
      }
    }
    n.push(seen.size);
    return seen.size === (m === 'cont' ? 8 : 7);
  });
  o.n = n.join();
  return o;
})()`);
check(
  '134. 體質的台詞跟著進度走，有人受傷或死亡的兩天不開玩笑；老局長的問候信會輪流出現',
  Object.entries(say).every(([k, v]) => k === 'n' || v === true),
  say,
);

const omen = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {};
  const go = (id, m = 'cont') => { S.t = 5; titleStart(m, 1, id); termEnsure(); S.inc = []; };
  // 墨菲定律：時間到才換、一次一件、短期不重複；最嚴重的一級晚一點才有；不含孤狼、恐攻、空難
  go('murphy');
  S.t = S.tr.at - 1; const early = traitSpawn();
  const ks = [], lv = [];
  for (let i = 0; i < 24; i++) {
    S.t = S.tr.at + 1; S.day = 3; S.inc = [];
    if (!traitSpawn()) continue;
    const k = S.inc[0].k; ks.push(k); lv.push(KIND[k].lv);
    S.t = S.tr.at + 1; if (traitSpawn()) o.two = 'bad';
  }
  o.pick = !early && ks.length >= 20 && ks.every((k) => murphyFam(k)) && lv.every((v) => v < 3) && ks.every((k, i) => !ks.slice(Math.max(0, i - MURPHY_NOREP), i).includes(k));
  o.not = !['lonewolf', 'terror', 'airlanding', 'aircraft', 'subchem'].some((k) => murphyFam(k));
  o.kinds = Object.values(MURPHY_KS).flat().every((k) => KIND[k]);
  S.day = 9; let top = 0; for (let i = 0; i < 40; i++) { S.t = S.tr.at + 1; S.inc = []; if (traitSpawn() && KIND[S.inc[0].k].lv === 3) top++; }
  o.top = top > 0;
  // 處理過同一類：下次較快
  S.tr.fam = []; const X = { k: 'crane', dur: 100, log: [] }; traitOnSpawn(X); const d0 = X.dur;
  traitClose({ k: 'collapse' }, true); traitOnSpawn(X);
  o.learn = d0 === 100 && X.dur === 100 * MURPHY_DUR && X.log.length === 1 && S.tr.n === 1;
  // 火、水屬性：只改比例
  const w = (k) => kindW(k, 'city');
  go('none'); const f0 = w('mfire'), e0 = w('ems'), g0 = w('grassfire'), c0 = fiCost(FI_ACT.smoke), s0 = traitSday('wildfire');
  go('flame'); o.flame = Math.abs(w('mfire') / f0 - FLAME_W) < 1e-9 && w('ems') === e0 && fiCost(FI_ACT.smoke) === Math.ceil(FI_ACT.smoke.cost / 2) && c0 === FI_ACT.smoke.cost;
  go('aqua'); rngSeed(5); let n = 0, wet = true;
  for (let i = 0; i < 300; i++) { const q = traitSpot(SPAWNC); if (q) { n++; wet = wet && zoneOf(q[0], q[1]) === 'water'; } }
  o.aqua = wet && n > 9 && n < 55 && w('grassfire') < g0 && w('ems') === e0;
  // 種子固定，20 座城市各 60 天：約一半改成風雨
  let rain = 0; for (let i = 0; i < 1200; i++) { S.seed = 1 + Math.floor(i / 60); S.day = i % 60; if (['typhoon', 'rain'].includes(traitSday('quake'))) rain++; if (traitSday('wildfire') === 'wildfire') o.wf = 'bad'; }
  o.sday = s0 === 'wildfire' && rain > 540 && rain < 660 && traitSday('rain') === 'rain';
  // 台詞：每一種都有開場、閒聊、來信、結局
  o.say = ['murphy', 'flame', 'aqua'].every((id) => {
    go(id); S.day = 2; const a = secLoreOfDay(2); S.day = 4;
    return OMEN_SEC_FIRST.some((l) => l.trait === id && l.t === a) && traitTalk(0).length >= 4 && mailLetters().some((l) => l.k === id + 'a') && lineFirst(TRAIT_EPILOGUE);
  });
  return o;
})()`);
check(
  '135. 墨菲定律、火屬性、水屬性：罕見案件一次一件不重複、同一類越做越快；火警與水域比例變多；台詞齊全',
  Object.values(omen).every((v) => v && v !== 'bad'),
  omen,
);

const self = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {};
  const get = () => ({
    mor: hrEnsure().morale, pub: pubGet(), pol: hazEnsure().rel.pol, sp: syncVal('pol'), se: syncVal('er'), tp: S.tp.slice(0, S.nst).reduce((a, b) => a + b, 0),
    rsc: certTotal('rsc'), ff2: certTotal('ff2'), md: Object.keys(emsProtoEnsure().unlocked).length, money: S.money, n: S.units.length,
    ur: civMetrics('urban').rel, up: civMetrics('urban').volpRate, rp: civMetrics('rural').volpRate, re: civMetrics('rural').etaMax, tgt: hrMoraleTarget().t,
  });
  const go = (id, m = 'cont') => { S.t = 5; titleStart(m, 1, id); return get(); };
  const N = go('none');
  const H = go('hero'), P = go('heir'), M = go('medic'), V = go('vol');
  o.cash = [H, P, M, V].every((x) => x.money === N.money && x.n === N.n);
  o.hero = H.mor > N.mor && H.pub > N.pub + 10 && H.tgt > N.tgt;
  o.heir = P.mor < N.mor && P.tgt < N.tgt && P.sp > N.sp + 15 && P.pol > N.pol && P.ur > N.ur;
  o.medic = M.tp > N.tp * 1.5 && M.md === 5 && M.rsc < N.rsc * 0.6 && M.ff2 < N.ff2 && M.se > N.se && M.tgt < N.tgt;
  o.vol = V.ur > N.ur + 10 && V.up > N.up + 10 && V.rp > N.rp + 10 && V.re < N.re && V.mor < N.mor && V.tgt < N.tgt;
  // 還沒開始就回去改選：同一座城市，不會把兩種體質的底子加在一起
  S.t = 5; titleStart('cont', 1, 'none'); const sd = S.seed; titleStart('cont', 1, 'medic'); titleStart('cont', 1, 'medic'); const a = get();
  titleStart('cont', 1, 'none'); const b = get();
  o.redo = S.seed === sd && a.tp === M.tp && a.md === 5 && b.tp === N.tp && b.md === N.md && b.mor === N.mor;
  // 臨危受命：只在模式的開局上小幅加減
  const r0 = go('none', 'rescue'), r1 = go('hero', 'rescue'), r2 = go('vol', 'rescue');
  o.rescue = r1.pub - r0.pub === SELF_START.hero.pub / 2 && r0.mor - r2.mor === 4.5 && r1.pub < 50;
  // 媒體：好壞都兩倍
  const amp = (id, d) => { go(id); pubEnsure().v = 60; const v = S.pub.v; pubAdd(d, 't'); return S.pub.v - v; };
  o.media = [1, -1].every((d) => Math.abs(amp('hero', d) / amp('none', d) - HERO_MEDIA) < 1e-9);
  // 英雄民意低迷時，壞消息不再加倍；平常的表現分數較高
  const low = (id) => { go(id); pubEnsure().v = 40; pubAdd(-1, 't'); return S.pub.v; };
  o.low = low('hero') === low('none');
  const day = (id) => { go(id); pubEnsure().v = 60; statsEnsure().days = [{ day: S.day - 1, ok: 95, fail: 5 }]; pubDaily(); return S.pub.v; };
  o.base = day('hero') > day('none');
  // 火屬性：火場出勤磨耗減半，保養費不會因為火警多而變貴；其他案件與別的體質照舊
  const wear = (id, k) => { go(id); return traitWearX({ k }); };
  o.wear = wear('flame', 'mfire') === 0.5 && wear('flame', 'ems') === 1 && wear('none', 'mfire') === 1;
  // 多出來的 EMT-P 不另外付加給
  const pay = (id) => { go(id); S.money = 9999; return hrEmtpDaily().pay; };
  o.pay = pay('medic') === pay('none');
  // 沒有體質：什麼都不加，也不消耗亂數
  S.t = 5; titleStart('cont', 1); const s0 = RNG_ST; traitBoot(); selfDaily();
  o.none = RNG_ST === s0 && traitMor() === 0 && traitGrow() === 0 && certTotal('rsc') === N.rsc;
  return o;
})()`);
check(
  '136. 曾經的英雄、鳳凰之子女、救護出身、民力無窮：開局的人脈與底子不同，經費與車輛不變；重選不會疊加',
  Object.values(self).every((v) => v === true),
  self,
);

const grow = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {};
  const go = (id, m = 'cont') => { S.t = 5; titleStart(m, 1, id); termEnsure(); };
  // 觀感：時間會慢慢好，但要一起做過事才換階段；到頂後士氣不再扣
  go('heir'); const m0 = traitMor();
  S.day = 60; o.time = traitMor() > m0 && traitGrow() < 0.4;
  S.visit = { tot: 30 }; selfDaily(); o.need = S.tr.up === 0;
  statsEnsure().tot.tac = 1; selfDaily(); o.up1 = S.tr.up === 1 && S.tr.upDay === 60;
  S.day = 61; selfDaily(); o.up2 = S.tr.up === 2 && Math.abs(traitMor()) < 0.01;
  S.visit.tot = 0; selfDaily(); o.keep = S.tr.up === 2;
  // 民力無窮：兩邊都出力才算；只有義消出力會退步
  go('vol');
  const sq = (v, c) => [{ vol: 1, task: v ? 'attack' : 'idle' }, { ty: 'pump', task: c ? 'attack' : 'idle' }, { ty: 'ems', task: 'treat' }];
  const fire = (v, c) => { const B = { sq: sq(v, c) }, x = { k: 'fact', id: 9, tac: B }; for (let i = 0; i < 30; i++) traitTacStep(x, B, 1); traitClose(x, true); return S.tr.n + '/' + S.tr.solo; };
  o.both = fire(1, 1) === '1/0'; o.solo = fire(1, 0) === '1/1'; o.crew = fire(0, 1) === '1/1';
  S.tr.n = 3; S.tr.solo = 0; const g = traitGrow(); S.tr.solo = 2; o.less = traitGrow() < g;
  // 救護出身：親自指揮的火警才算
  go('medic'); traitClose({ k: 'fact', id: 1 }, true); const n0 = S.tr.n; traitClose({ k: 'fact', id: 2, tac: { sq: [] } }, true); o.medic = n0 === 0 && S.tr.n === 1;
  // 台詞：四種 × 三個模式，開場、閒聊、來信、結局都有；沒有體質時不出現
  o.say = ['hero', 'heir', 'medic', 'vol'].every((id) => ['new', 'cont', 'rescue'].every((m) => {
    go(id, m); S.day = 2;
    const first = m === 'rescue' || SELF_SEC_FIRST.some((l) => l.trait === id && l.t === secLoreOfDay(2));
    S.day = 4;
    const ml = mailLetters().some((l) => l.k === id + 'a');
    return first && ml && traitTalk(0).length >= 4 && !!lineFirst(TRAIT_EPILOGUE);
  }));
  go('hero', 'cont'); S.day = 9; statsEnsure().tot.tac = 2; Object.assign(S.tr, { up: 1, upDay: 9 });
  o.news = secLoreOfDay(9).includes('在現場指揮的樣子');
  S.tr.sad = 9; o.hush = !secLoreOfDay(9).includes('在現場指揮') && traitTalk(0).length === 0;
  go('none'); S.day = 4; o.bare = traitTalk(0).length === 0;
  return o;
})()`);
check(
  '137. 弟兄對局長的觀感：時間、巡視與親自指揮慢慢改變，不會退回；義消與警消要一起做；台詞跟著階段走',
  Object.values(grow).every((v) => v === true),
  grow,
);

const ta = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {};
  const go = (id) => { S.t = 5; titleStart('cont', 1, id); termEnsure(); S.inc = []; };
  const A = (id) => ACH_ALL.find((x) => x.id === id), hit = (id) => A(id).v() >= achMax(A(id));
  const T7 = ['tr_fire3', 'tr_pine', 'tr_flame', 'tr_aqua', 'tr_hero', 'tr_heir', 'tr_none'];
  const fire = (o2) => Object.assign({ id: 9, k: 'warehouse', x: 1, y: 1, t0: S.t }, o2);
  go(); o.off = T7.every((id) => A(id).v() === 0);
  go('fire3'); S.tr.ids = [1, 2, 3];
  traitClose(fire({ id: 1 }), 1); traitClose(fire({ id: 2 }), 1); const two = hit('tr_fire3');
  traitClose(fire({ id: 3 }), 1); o.fire3 = !two && hit('tr_fire3');
  // 人形鳳梨：巡視後一天內、附近、沒有逾時才算；自己跑來的不算
  go('pine'); traitVisit(2);
  const p = SPOT[2].x, near = (dt, dx) => fire({ k: 'ems', x: p[0] + dx, y: p[1], t0: S.t + dt });
  for (let i = 0; i < 4; i++) traitClose(near(9, 3), 1);
  traitClose(near(9, PINE_R + 1), 1); traitClose(near(DAY_LEN + 1, 0), 1); traitClose(near(-1, 0), 1);
  const four = A('tr_pine').v();
  traitClose(near(9, 0), 1); o.pine = four === 4 && hit('tr_pine');
  traitClose(near(9, 0), 0); o.late = !hit('tr_pine');
  S.tr.pine = [{ si: 2, t: S.t, day: S.day, self: 1 }]; for (let i = 0; i < 6; i++) traitClose(near(9, 0), 1);
  o.self = A('tr_pine').v() === 0;
  go('flame'); S.tr.n = 39; traitClose(fire({ k: 'mfire' }), 1); o.flame = hit('tr_flame') && !hit('tr_aqua');
  go('aqua'); S.tr.n = 30; o.aqua = hit('tr_aqua') && !hit('tr_flame');
  o.up = ['hero', 'heir'].every((id) => { go(id); S.tr.up = 1; const a = hit('tr_' + id); S.tr.up = 2; return !a && hit('tr_' + id); });
  // 普通智人：10 天內的大火；達成前名稱與條件都不顯示
  go('none'); traitClose(fire({ k: 'mfire' }), 1); traitClose(fire(), 0); S.day = 11; traitClose(fire(), 1); const no = hit('tr_none');
  S.day = 10; o.hide = !achHTML(true).includes('巧合') && achHTML(true).includes('？？？');
  traitClose(fire(), 1); o.none = !no && hit('tr_none');
  ACH.d.tr_none = 1; o.show = achHTML(true).includes('應該是巧合'); delete ACH.d.tr_none;
  // 體質還沒開放：只看得到三把火的條件
  localStorage.removeItem('hcfb.trait');
  o.lock = traitOpen() ? 'open' : !achHTML(true).includes('水屬性') && achHTML(true).includes('新官上任三把火：');
  return o;
})()`);
check(
  '139. 體質成就：只在那個體質的局計算；人形鳳梨看巡視後一天內附近的案件；普通智人達成前不透露條件',
  Object.values(ta).every((v) => v === true),
  ta,
);
