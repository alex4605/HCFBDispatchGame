// 2027-01-02 夜間打磨：無線電回報與現場一致、SOP 不重複派工、結案後的空車、瓦斯氣爆後的濃度
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const HEAD = `
  S.spawn = S.dspawn = 9e9;
  const LOG = [];
  const r0 = radio;
  radio = function (i, cs, s) { const n = i.log.length; const v = r0.apply(this, arguments); for (const e of i.log.slice(n)) LOG.push(e.s); return v; };
  const mk = (k) => { let inc; for (let i = 0; i < 80 && !(inc && inc.k === k); i++) inc = spawn({ k }); S.inc = [inc]; return inc; };
  const arrive = (k) => { const inc = mk(k); sendLv(inc, 2); reindex(); auto(inc); for (let n = 0; !inc.rev && n < 20000; n++) step(0.05); tacInit(inc); return [inc, inc.tac]; };
  const play = (inc, n = 48000) => { for (let t = 0; t < n && S.inc.includes(inc); t++) { step(0.05); if (inc.req && t % 20 === 0) answer(inc, true, false); } };`;

{
  const r = createAppSandbox({ seed: 2 }).run(`(() => {${HEAD}
    const [inc, B] = arrive('psych');
    LOG.length = 0;
    play(inc);
    const n = (re) => LOG.filter((s) => re.test(s)).length;
    return { closed: !S.inc.includes(inc), sweep: n(/初期搜索/), assess: n(/身體評估完成/), rit: n(/RIT/), resc: B.resc, end: LOG.filter((s) => s.includes('處置完成')).join() };
  })()`);
  check('570. 精神急症：不逐層搜索、不編 RIT，身體評估只做一次，結案句沒有多餘標點', r.closed && !r.sweep && !r.rit && r.assess <= 1 && !/。，|）。，/.test(r.end), r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 1 }).run(`(() => {${HEAD}
    const [inc, B] = arrive('drown');
    LOG.length = 0;
    play(inc);
    return { tx: B.tx, closed: !S.inc.includes(inc), ghost: S.units.filter((u) => u.st === 'hosp' && u.hpt && u.hpt.length).length };
  })()`);
  check('571. 戰術現場的傷患都後送之後結案：剩下的救護車空車返隊，不會載著不存在的病人去醫院', r.closed && r.ghost <= r.tx, r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 1 }).run(`(() => {${HEAD}
    const [inc, B] = arrive('rtc');
    LOG.length = 0;
    play(inc);
    const say = (q, k) => { LOG.length = 0; tacFlrSay(inc, B, q, k, '測試。'); return LOG.length; };
    const q = { cs: '甲16', f: 0 };
    return { door: LOG.filter((s) => s.includes('隨手關門')).length, gap: LOG.filter((s) => /[\\u4e00-\\u9fff] [A-Z][\\u4e00-\\u9fff]/.test(s)), say: [say(q, 'x'), say({ cs: '乙16', f: 0 }, 'x'), say({ cs: '丙16', f: 0, pc: 1 }, 'x')] };
  })()`);
  check('572. 戶外沒有門可以關；場所代號後面留空格；同一層的完成回報只由一組說，玩家下令的小組照樣回報', !r.door && !r.gap.length && r.say.join() === '1,0,1', r); // prettier-ignore
}
{
  const r = createAppSandbox({ seed: 1 }).run(`(() => {${HEAD}
    const [inc, B] = arrive('mfire');
    const was = B.role.safety;
    B.role.safety = 0; LOG.length = 0; radio(inc, '安全官', '屋頂下陷。');
    B.role.safety = 1; radio(inc, '安全官', '屋頂下陷。');
    B.role.safety = was;
    return LOG.slice(-2);
  })()`);
  check('573. 安全官還沒指派時，觀察由現場指揮回報', r[0].includes('現場指揮') && r[1].includes('安全官'), r);
}
