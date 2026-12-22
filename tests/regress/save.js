'use strict';
const { page, ok, SEED } = require('./common');

/** @param {any} b 瀏覽器 */
module.exports = async (b) => {
  const { p, errs } = await page(b);
  // 同一種子重建地圖必須一致；玩幾天後存檔，在新頁面（不同種子開啟）讀檔，車隊、經費與地圖要完全還原
  const a = await p.evaluate(() => {
    const hs = (o) => {
      const t = JSON.stringify(o);
      let x = 0;
      for (let i = 0; i < t.length; i++) x = (x * 31 + t.charCodeAt(i)) | 0;
      return x;
    };
    const wh = () => hs([Array.from(RD), Array.from(TR), SPOT.map((s) => s.p), HOSP.map((h) => h.p), S.hyd]);
    const w0 = wh(),
      sd = S.seed;
    reset(sd);
    const same = wh() === w0;
    reset(sd);
    localStorage.removeItem(SAVE_KEY);
    S.day = 2;
    S.t = DAY_LEN;
    for (let i = 0; i < 9000; i++) {
      step(0.05);
      if (i % 50 === 0) {
        reindex();
        for (const inc of S.inc) if (!onScene(inc).length) auto(inc);
      }
    }
    const auto1 = !!saveRead();
    // 模擬經營變化：增購車輛、招募
    S.money += 5000;
    const u = addU(3, '16');
    const cs = u.cs;
    S.tp[3] += 2;
    const v = saveSnapshot();
    saveWrite(v);
    const fromLS = JSON.stringify(saveRead()) === JSON.stringify(v);
    const sig = () => ({
      day: S.day,
      money: S.money,
      rep: Math.round(S.rep * 1000),
      nst: S.nst,
      tp: S.tp.join(),
      units: S.units
        .filter(saveKeepUnit)
        .map((u) => u.id + u.cs + u.si + u.code + JSON.stringify(u.cfg || null))
        .sort()
        .join('|'),
      world: wh(),
      seed: S.seed,
    });
    return { same, auto1, fromLS, cs, sig: sig(), raw: JSON.stringify(v) };
  });
  await p.close();
  const q = await page(b, SEED + 77);
  const r = await q.p.evaluate((raw) => {
    const hs = (o) => {
      const t = JSON.stringify(o);
      let x = 0;
      for (let i = 0; i < t.length; i++) x = (x * 31 + t.charCodeAt(i)) | 0;
      return x;
    };
    const wh = () => hs([Array.from(RD), Array.from(TR), SPOT.map((s) => s.p), HOSP.map((h) => h.p), S.hyd]);
    const err = saveApply(JSON.parse(raw));
    const sig = {
      day: S.day,
      money: S.money,
      rep: Math.round(S.rep * 1000),
      nst: S.nst,
      tp: S.tp.join(),
      units: S.units
        .filter(saveKeepUnit)
        .map((u) => u.id + u.cs + u.si + u.code + JSON.stringify(u.cfg || null))
        .sort()
        .join('|'),
      world: wh(),
      seed: S.seed,
    };
    for (let i = 0; i < 2000; i++) step(0.05);
    const bad = saveCheck({ v: 999 });
    return { err, sig, bad, uidOk: S.units.every((u, i, a) => a.findIndex((x) => x.id === u.id) === i) };
  }, a.raw);
  const diff = Object.keys(a.sig).filter((k) => a.sig[k] !== r.sig[k]);
  ok('同一種子重建出相同地圖', a.same, {});
  ok('每日結算自動存檔', a.auto1, {});
  ok(
    '存檔讀檔完整還原（地圖、車隊、經費、評鑑）',
    a.fromLS && !r.err && !diff.length && r.uidOk && !!r.bad && !errs.length && !q.errs.length,
    {
      fromLS: a.fromLS,
      uidOk: r.uidOk,
      bad: r.bad,
      diff,
      err: r.err,
      day: r.sig.day,
      units: r.sig.units.split('|').length,
      errs: errs.concat(q.errs).slice(0, 3),
    },
  );
  await q.p.close();
};
