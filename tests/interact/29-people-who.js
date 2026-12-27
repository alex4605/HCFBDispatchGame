// 互動回歸測試：現場民眾的年齡、衣著與輔具（tac-who.js）——依場所不同、每次都一樣、從房間到被帶出去是同一個人
'use strict';

const { check, createAppSandbox } = require('./harness');

const who = createAppSandbox({ seed: 47 }).run(`(() => {
  const o = {}, ids = Array.from({ length: 600 }, (_, i) => i * 7 + 1), r0 = RNG_ST;
  const at = (k, x) => ids.map((i) => tacWhoAt(i, k, x)), rate = (a, f) => a.filter(f).length / a.length;
  // 住家：嬰兒、小朋友、青少年、長者都有；工廠與辦公室沒有小孩；長照幾乎都是長者
  const home = at('bed', {}), work = at('machine', {}), care = at('care', {});
  o.home = ['baby', 'kid', 'teen', 'old'].every((k) => rate(home, (w) => w[k]) > 0.02 && rate(home, (w) => w[k]) < 0.35);
  o.work = work.every((w) => !w.kid && !w.baby && !w.teen) && rate(work, (w) => w.wear === 'work') > 0.6;
  o.care = rate(care, (w) => w.old) > 0.85;
  // 深夜多半穿睡衣，白天沒有人穿睡衣
  o.night = rate(at('bed', { night: true }), (w) => w.wear === 'pj') > 0.5 && home.every((w) => w.wear !== 'pj');
  // 行動不便一定看得出原因，而且輪椅、助行器、拐杖、臥床都會出現；走得動的人不會坐輪椅
  const leg = at('bed', { why: 'leg' });
  o.leg = leg.every((w) => w.aid && !w.kid && !w.baby) && new Set(leg.map((w) => w.aid)).size === 4;
  o.walk = [home, work, care].flat().every((w) => !w.aid);
  // 新生兒的嬰兒床只在醫院病房；臥床的人不會抱著嬰兒
  o.crib = at('ward', { bed: 1 }).some((w) => w.crib) && at('bed', { bed: 1 }).every((w) => !w.crib && !w.baby);
  o.uni = at('clsrm', { uni: 1 }).every((w) => w.uni);
  // 房間裡的人被帶走之後，剩下的人還是原本那幾位
  const x = { f: 2, c: 3, vic: 4, bedv: 1, why: 'leg' }, S4 = (y) => Array.from({ length: y.vic }, (_, i) => tacVicKey(y, i).join());
  const all = S4(x), bed = tacVicTake(x, 1, 1); x.vic--; x.bedv--;
  o.k1 = bed[0].join() === all[0] && S4(x).join('|') === all.slice(1).join('|');
  const back = tacVicTake(x, 1, 0); x.vic--;
  o.k2 = back[0].join() === all[3] && S4(x).join('|') === all.slice(1, 3).join('|');
  const lg = tacVicTake(x, 1, 1); x.vic--;
  o.k3 = lg[0][3] === 'leg' && S4(x)[0] === all[2];
  // 半路安置的人排在後面，接手的小組帶走的還是同一位
  const y = { f: 1, c: 1, vic: 1 };
  tacVicPut(y, { pk: lg }); y.vic++;
  o.k4 = tacVicKey(y, 1).join() === lg[0].join() && tacVicTake(y, 1, 0)[0].join() === lg[0].join();
  // 每一種服裝、姿勢與輔具都畫得出來
  const g = document.createElement('canvas').getContext('2d');
  for (const wear of ['', ...Object.keys(CIV_WEAR)]) for (const pose of ['lie', 'bed', 'crib', 'carry', 'stand', 'crouch', 'sit'])
    for (const w of [{}, { kid: 1, tod: 1 }, { baby: 1 }, { aid: 'walker', arms: 'walker' }, { aid: 'crutch' }, { chair: 1, aid: 'chair' }, { arms: 'cover' }])
      tacVicDraw(g, 0, 0, 14, 0, { pose, seed: 9, vh: 0.6, wear, T: 1, ...w });
  o.pure = RNG_ST === r0;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('現場民眾：年齡與衣著依場所、時段而定，行動不便看得出輔具，被帶走後還是同一個人', who.ok, who);

// 實際火場：救護、搜索與自行離開都跑得完，民眾的來處有記錄，畫面畫得出來
const live = createAppSandbox({ seed: 48 }).run(`(() => {
  const o = {}, seen = { pk: 0, asm: 0, aid: 0 };
  for (const k of ['hifire', 'nursing', 'hospfire']) {
    let inc = null;
    for (let t = 0; t < 40 && !inc; t++) { const x = spawn({ k }); if (x && x.k === k) inc = x; }
    inc.rev = 1; sendLv(inc, 3); reindex(); tacInit(inc); tacOpen(inc);
    const B = inc.tac;
    for (const x of B.cells) if (x.vic > 0) { x.srch = 1; for (let i = 0; i < x.vic; i++) if (tacWho(B, tacVicKey(x, i)).aid || tacVicKey(x, i)[4]) seen.aid++; }
    for (let i = 0; i < 9000 && S.inc.includes(inc); i++) {
      step(0.1);
      for (const q of B.sq) if (q.carry && q.pk) { seen.pk++; if (q.pk.length < q.carry) o.short = [q.cs, q.carry, q.pk.length]; }
      if (i % 60 === 0) { TAC.vf = Math.floor(i / 60) % B.F; drawTac(); }
    }
    seen.asm += (B.asm || []).concat(B.by ? B.by.ppl : []).filter((p) => p.pk).length;
    tacClose();
  }
  o.seen = seen;
  o.ok = !o.short && seen.pk > 0 && seen.aid > 0 && seen.asm > 0;
  return o;
})()`);
check('現場民眾：帶出來的人記得來處，自己走出來的站到集合點還是同一位', live.ok, live);
