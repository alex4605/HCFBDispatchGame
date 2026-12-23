// 互動回歸測試 80：醫護、病人與隊員的外觀差異；軍醫院的官兵軍種、衛勤兵、榮民與穿軍服的職員
'use strict';

const { check, createAppSandbox } = require('./harness');

const looks80 = createAppSandbox({ seed: 43 }).run(`(() => {
  const o = {}, ids = Array.from({ length: 400 }, (_, i) => i), r0 = RNG_ST;
  const rate = (a, f) => a.filter(f).length / a.length;
  const st = (n) => hospStyle(n), army = st('陸軍港都總醫院'), navy = st('國軍左屯總醫院'), vgh = st('港都榮總');
  // 護理師多半是女生、髮型多；醫師各院合計約一半女生
  o.hair = HOSP.every((H) => {
    const f = ids.slice(0, 100).map((i) => hospStaffLook('nurse', i, st(H.n))).filter((k) => k.fem);
    return f.length > 70 && new Set(f.map((k) => k.hs)).size >= 8;
  });
  const doc = HOSP.flatMap((H) => ids.slice(0, 60).map((i) => hospStaffLook('doc', i, st(H.n)).fem));
  o.doc = Math.abs(rate(doc, (v) => v) - 0.5) < 0.08;
  // 穿軍服上班的只有軍醫院，而且是少數
  const duty = (s) => rate(ids, (i) => !!hospStaffLook('nurse', i, s).duty);
  o.duty = [army, navy].every((s) => duty(s) > 0.04 && duty(s) < 0.22) && HOSP.every((H) => st(H.n).mil || duty(st(H.n)) === 0);
  // 軍種：左屯陸戰隊最多，陸軍的醫院幾乎都是陸軍
  const mix = (s) => ids.reduce((m, i) => { const k = hospPtLook(s, i).mil; if (k) m[k] = (m[k] || 0) + 1; return m; }, {});
  const a = mix(army), n = mix(navy);
  o.mix = a.army > 10 * ((a.navy || 0) + (a.marine || 0)) * 0.8 && n.marine > n.navy && n.navy > (n.army || 0);
  // 榮民：榮總最多，軍醫院次之
  const vet = (s) => rate(ids, (i) => hospPtLook(s, i).vet);
  o.vet = vet(vgh) > vet(army) && vet(army) > 0.08 && vet(st('大同醫院')) < 0.08;
  const old = ids.filter((i) => hospPtLook(vgh, i).vet).map((i) => civLook(i, hospPtLook(vgh, i)));
  o.vetOld = old.length > 0 && old.every((k) => k.old && k.vet && !k.mil);
  o.oldCiv = ids.every((i) => !hospPtLook(navy, i, { old: 1 }).mil);
  // 體型與年齡層
  const p = ids.map((i) => civLook(i));
  o.wd = rate(p, (k) => k.wd < 0.95) > 0.08 && rate(p, (k) => k.wd > 1.15) > 0.08;
  o.ht = Math.max(...p.map((k) => k.ht)) - Math.min(...p.map((k) => k.ht)) > 0.18;
  o.age = rate(p, (k) => k.old) > 0.1 && rate(p, (k) => k.teen) > 0.03 && rate(p, (k) => !k.old && !k.teen) > 0.5;
  // 候診區：軍醫院偶爾有衛勤兵陪同；其他醫院沒有軍人；每一種都有對話可講
  const pair = (s) => ids.map((i) => hospWaitPair(s, i));
  const med = (s) => rate(pair(s), (v) => v.some((x) => x.o.medic));
  o.med = [army, navy].every((s) => med(s) > 0.1 && med(s) < 0.35) && med(vgh) === 0;
  o.civ = pair(vgh).flat().every((x) => !x.o.mil);
  const tags = new Set([army, navy, vgh].flatMap((s) => pair(s).flat()).map((x) => x.tag));
  tags.delete('milPt');
  o.tags = tags.size === 7 && [...tags].every((k) => hospEdLines(k, {}).length > 4);
  o.missing = [...tags].filter((k) => !hospEdLines(k, {}).length).length === 0;
  // 分隊隊員：衣著、體格與髮型不同，同一個人固定
  const w = ids.map((i) => stnWear(i));
  o.crew = new Set(w.map((x) => x.cut + x.col)).size === STN_DUTY.length && new Set(w.map((x) => x.wd)).size === 4;
  o.same = ids.every((i) => JSON.stringify(stnWear(i)) === JSON.stringify(stnWear(i)) && JSON.stringify(hospStaffLook('doc', i, army)) === JSON.stringify(hospStaffLook('doc', i, army)));
  o.pure = RNG_ST === r0;
  o.ok = Object.values(o).every(Boolean);
  Object.assign(o, { a, n, tags: [...tags].join(), docF: rate(doc, (v) => v), duty: [duty(army), duty(navy)], med: med(army) });
  return o;
})()`);
check(
  '80. 醫護髮型多樣、醫師約半數女性；病人體型與年齡層不同；軍醫院軍種、衛勤兵、榮民與軍服職員',
  looks80.ok,
  looks80,
);
