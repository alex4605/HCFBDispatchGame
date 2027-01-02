'use strict';
const { page, ok } = require('./common');

// 消防戰術物理：延燒與通風的方向性、熄滅與復燃的狀態、水力公式、供水中斷與爆管時的滅火效果
// 直接推進 tacFire 等單一系統，火場擺成固定狀態；種子固定，結果可重現
/** @param {any} b 瀏覽器 */
module.exports = async (b) => {
  const { p, errs } = await page(b);
  const r = await p.evaluate(() => {
    const D = 0.05,
      out = /** @type {any} */ ({});
    const mk = (k, lv) => {
      S.spawn = 999;
      S.inc = [];
      const inc = window.spawnK({ k });
      inc.rev = 1;
      sendLv(inc, lv);
      reindex();
      tacInit(inc);
      return inc;
    };
    /** 同一層有門相通的兩個房間 */
    const pair = (B) => {
      for (const x of B.cells)
        if (x.ty === 'room' && x.f === B.of && !B.L.N[x.c].court)
          for (const o of tacNb(B, x.f, x.c)) {
            const y = tacCel(B, x.f, o);
            if (y.ty === 'room' && !B.L.N[o].court && !tacOpn(B, x.c, o, x.f)) return [x, y];
          }
      return null;
    };
    let inc,
      P = null;
    for (let i = 0; i < 40 && !P; i++) {
      inc = mk('hifire', 2);
      P = pair(inc.tac);
    }
    const B = inc.tac,
      [a, c] = P,
      door = tacDK(B, a.f, a.c, c.c);
    for (const n of B.L.N) n.win = 0; // 窗戶破裂會抽亂數，量測時不要
    for (const n of B.L.N) for (const o of n.wl) B.wmat.set(tacWallKey(n.c, o), 'rc');
    const clean = () => {
      Object.assign(B, { sq: [], spk: null, ext: null, gasL: null, rf: null, ppv: 0, roof: 0, fp: null, ppvT: 0 });
      B.cd = new Set();
      B.lk = new Set();
      B.wd = new Map();
      B.wbr = [];
      for (const x of B.cells)
        Object.assign(x, {
          h: 0, s: 0, gh: 0, o2: 20.9, wet: 0, wmark: 0, bd: 0, fl: 0, fu: x.ty === 'room' ? 1 : 0, fk: 1, fin: undefined,
          v: 0, vv: 0, vic: 0, hid: 0, emb: 0, embT: 0, ovh: 0, pre: 0, dw: 0, wcr: 0, li: 0, deep: 0, cfs: 0, ae: 0, rfPre: 0,
        }); // prettier-ignore
    };
    const shut = () => {
      B.cd.add(door);
      B.dm.set(door, { m: 'steel', st: 'ok', d: 0 });
    };
    /** a 一直猛燒，幾秒後 c 起火（沒有就是 Infinity） */
    const spread = (max = 200) => {
      for (let i = 0; i < max / D; i++) {
        a.h = 1;
        a.fu = 1;
        tacFire(inc, B, D);
        if (c.h > 0) return (i + 1) * D;
      }
      return Infinity;
    };
    // 1) 通風：開著窗燒得最快，門窗全關會缺氧悶燒
    const grow = (set) => {
      clean();
      set();
      a.h = 0.15;
      for (let i = 0; i < 100 / D; i++) tacFire(inc, B, D);
      return { h: a.h, o2: a.o2 };
    };
    out.win = grow(() => (a.v = 1));
    out.open = grow(() => {});
    out.seal = grow(() => {
      for (const o of tacNb(B, a.f, a.c)) {
        const k = tacDK(B, a.f, a.c, o);
        B.cd.add(k);
        B.dm.set(k, { m: 'steel', st: 'ok', d: 0 });
      }
    });
    // 2) 延燒：關著的鐵門擋得住，打濕的房間比較慢
    clean();
    out.spOpen = spread();
    clean();
    shut();
    out.spShut = spread();
    clean();
    c.wmark = 1;
    out.spWet = spread();
    // 3) 煙在空間之間流動，總量不變
    clean();
    B.cells.forEach((x, i) => (x.s = ((i * 37) % 100) / 100));
    const sum = () => B.cells.reduce((q, x) => q + x.s, 0),
      s0 = sum();
    for (let i = 0; i < 200; i++) tacSmokeFlow({ inc, B, dt: D, F: B.F, N: B.cells.length, fp: TAC_FP0 }, 1);
    out.smoke = Math.abs(sum() - s0);
    // 4) 被延燒引燃過的房間，撲滅後要重新受熱才會再燒；和從沒燒過的房間一樣久
    clean();
    spread();
    Object.assign(c, { h: 0, gh: 0, s: 0, wmark: 0, emb: 0, ovh: 1, fu: 1 });
    const pre = c.pre;
    out.again = spread();
    out.pre = pre;
    // 5) 餘燼：又燒起來以後，撲滅時重新計時；處理過的不會復燃
    clean();
    Object.assign(a, { bd: 1, fu: 0.9 });
    const crew = [{ f: a.f, c: a.c, ty: 'pump', task: 'hold' }];
    B.sq = crew;
    tacFire(inc, B, D);
    out.emb0 = a.embT;
    for (let i = 0; i < 100 / D; i++) tacFire(inc, B, D);
    for (let i = 0; i < 60 / D; i++) {
      a.h = 0.15;
      tacFire(inc, B, D);
    }
    a.h = 0;
    tacFire(inc, B, D);
    out.emb1 = [a.emb, a.embT];
    clean();
    Object.assign(a, { bd: 1, fu: 0.9, ovh: 1 });
    const rk = B.rkN || 0;
    for (let i = 0; i < 300 / D; i++) tacFire(inc, B, D);
    out.ovh = [a.h, (B.rkN || 0) - rk];
    // 6) 水力：越長、越高壓力越小；中繼讓壓損減半；供水管線越長送得越少，多一台中繼送得多
    out.pf = [tacPf(5, 0), tacPf(15, 0), tacPf(15, 6), tacPf(15, 6, 0, 1)];
    out.cap = [wspChainCap(100, 1), wspChainCap(400, 1), wspChainCap(400, 2), wspChainCap(400, 1, 30)];
    out.relay = [100, 300, 600, 1000].map((m) => wspRelayNeed(m));
    return out;
  });
  const w = await p.evaluate(() => {
    const D = 0.05,
      out = /** @type {any} */ ({});
    /** 派車到場、接好消防栓的戰術現場 */
    const live = (k, lv) => {
      S.inc = [];
      S.spawn = 999;
      let inc;
      for (let t = 0; t < 40; t++) {
        inc = window.spawnK({ k });
        if (/^hyd/.test(wspSrc(inc).kind) && !wspFate(inc, wspSrc(inc))) break;
        S.inc = [];
      }
      sendLv(inc, lv);
      reindex();
      auto(inc);
      for (let n = 0; n < 20000 && !inc.rev; n++) step(D);
      tacInit(inc);
      for (let t = 0; t < 8000 && !inc.hooked; t++) step(D);
      return inc;
    };
    const inc = live('mfire', 2),
      B = inc.tac,
      q0 = B.sq.find((q) => q.ty === 'pump'),
      rm = B.cells.find((x) => x.f === B.of && x.c === B.oc);
    const first = () => onScene(inc).find((u) => u.st === 'work');
    /** 拿著水線的一組在起火室作業 n 步，水源照 on 供水或中斷；回傳最後讀到的值 */
    const run = (on, prep, act, read, n = 60) => {
      for (const x of B.cells) Object.assign(x, { h: 0, s: 0, gh: 0, emb: 0, bd: 0, deep: 0, cSwp: 0, lay: 1 });
      const set = {
        f: rm.f,
        c: rm.c,
        nf: rm.f,
        nc: rm.c,
        tf: rm.f,
        tc: rm.c,
        task: 'attack',
        hl: 1,
        mt: 0,
        hp: 1,
        air: 1,
      };
      Object.assign(q0, set, { down: 0, burst: 0, wk: 0, rdy: 0, tmv: 0, cSwpK: null, cSwpDone: null });
      B.sq = [q0];
      prep();
      const w = wspOf(inc);
      for (let i = 0; i < n; i++) {
        w.burst = on ? 0 : 99;
        for (const u of onScene(inc)) if (CODE[u.code].cap) u.tank = on ? CODE[u.code].cap : 0;
        const flow = stepWater(inc, D, first()),
          eff = waterOK(inc) ? flow : 0;
        tacLines(inc, B, D);
        B.noW = eff > 0 ? 0 : 1;
        for (const x of B.cells) x.wet = 0;
        act(eff);
      }
      return +read().toFixed(4);
    };
    const both = (...a) => [run(true, ...a), run(false, ...a)];
    // 7) 供水中斷：瞄子沒有水，射水的效果都要停
    out.attack = both(
      () => (rm.h = 0.9),
      (eff) => tacInAttack(inc, B, q0, rm, D, eff, 1),
      () => rm.h,
    );
    out.ext = both(
      () => (B.ext = { f: rm.f, c: rm.c, h: 0.6 }),
      () => tacExtFire(inc, B, D),
      () => B.ext.h,
    );
    B.ext = null;
    out.deep = both(
      () => {
        q0.task = 'overhaul';
        Object.assign(rm, { emb: 1, deep: 1, bd: 1 });
      },
      (eff) => tacInOverhaul(inc, B, q0, rm, D, eff, 1),
      () => rm.emb,
      1300,
    );
    out.sweep = both(
      () => Object.assign(rm, { h: 0.6, gh: 0.8 }),
      () => tacCeilSweep(inc, B, q0, rm, 'k', D, null),
      () => rm.gh,
      30,
    );
    // 鄰棟防護：實際走 tacExpo
    const sd = TAC_SIDES.find((s) => s !== B.arr) || 'e',
      old = Object.assign({}, B.sd[sd]);
    Object.assign(B.sd[sd], { nm: '鄰棟', road: 0 });
    out.cover = both(
      () => {
        B.exp[sd] = 0.9;
        Object.assign(q0, { f: -1, cside: sd, ws: null, task: 'cover' });
      },
      () => tacExpo(inc, B, D),
      () => B.exp[sd],
    );
    Object.assign(B.sd[sd], old);
    // 多組在同一處合力：有水時越多組越快，斷水時幾組都沒有用；深層殘火有沒有水都共用進度
    const room0 = B.sq[0],
      crew = (/** @type {number} */ k) =>
        [0, 1, 2]
          .slice(0, k)
          .map((i) => (i ? Object.assign({}, room0, { u: room0.u + 9000 + i, cs: '合力' + i }) : room0));
    /** k 組一起做 n 步；wet 是有沒有水（eff）；回傳最後的值 */
    const team = (k, wet, task, prep, act, read, n) => {
      for (const x of B.cells) Object.assign(x, { h: 0, s: 0, gh: 0, emb: 0, bd: 0, deep: 0, fuel: 0, pool: 0 });
      B.sq = crew(k);
      B.tw = new Map();
      for (const q of B.sq)
        Object.assign(q, {
          f: rm.f,
          c: rm.c,
          tf: rm.f,
          tc: rm.c,
          task,
          line: 1,
          pf: 1,
          burst: 0,
          down: 0,
          tmv: 0,
          wk: 0,
          n: 3,
        });
      B.noW = wet ? 0 : 1;
      prep();
      let i = 0;
      for (; i < n && read() > 0; i++) {
        S.t += D;
        act(wet);
      }
      return [+read().toFixed(4), i];
    };
    const each = (fn) => (e) => B.sq.forEach((q) => fn(q, e)),
      hot = () => (rm.h = 0.9),
      h = () => rm.h;
    const jobs = {
      attack: [hot, each((q, e) => tacInAttack(inc, B, q, rm, D, e, 1)), h],
      confine: [hot, each((q, e) => tacInConfine(inc, B, q, rm, D, e, 1)), h],
      guard: [hot, each((q, e) => tacInGuard(inc, B, q, rm, D, e)), h],
      cover: [
        () => {
          Object.assign(B.sd[sd], { nm: '鄰棟', road: 0 });
          B.exp[sd] = 0.9;
          for (const q of B.sq) Object.assign(q, { f: -1, cside: sd, ws: null });
        },
        () => tacExpo(inc, B, D),
        () => B.exp[sd],
      ],
    };
    out.team = {};
    for (const [k, [prep, act, read]] of Object.entries(jobs))
      out.team[k] = [1, 0].map((wet) => [1, 2].map((m) => team(m, wet, k, prep, act, read, 40)[0]));
    Object.assign(B.sd[sd], old);
    out.teamDeep = [1, 0].map((wet) =>
      [1, 2].map(
        (m) =>
          team(
            m,
            wet,
            'overhaul',
            () => Object.assign(rm, { emb: 1, deep: 1, bd: 1 }),
            each((q, e) => rm.emb && tacInOverhaul(inc, B, q, rm, D, e, 1)),
            () => rm.emb,
            4000,
          )[1],
      ),
    );
    B.sq = [room0];
    B.noW = 0;
    // 8) 爆管：水線已經少發一條時，剩下的水線不可以再被扣一次
    const i2 = live('fact', 3),
      B2 = i2.tac;
    for (let t = 0; t < 6000 && B2.sq.filter((q) => q.ty === 'pump').length < 5; t++) step(D);
    const ps = B2.sq.filter((q) => q.ty === 'pump').slice(0, 5),
      room = B2.cells.find((x) => x.ty === 'room');
    B2.sq = ps;
    const go = (burst) => {
      let a = [];
      for (let i = 0; i < 6; i++) {
        const w = wspOf(i2);
        w.burst = 0;
        w.chains[0].seg = 10;
        wspSrc(i2).q = LPS * 3.05;
        for (const u of onScene(i2)) if (CODE[u.code].cap) u.tank = CODE[u.code].cap * 0.25;
        i2.burst = burst ? 10 : 0;
        i2.burstT = 99;
        for (const q of ps)
          Object.assign(q, { f: -1, tf: room.f, tc: room.c, task: 'attack', hl: 1, down: 0, tmv: 0, burst: 0 });
        const flow = stepWater(
          i2,
          D,
          onScene(i2).find((u) => u.st === 'work'),
        );
        tacLines(i2, B2, D);
        a = [ps.filter((q) => q.line).length, flow, flowLines(i2)];
      }
      return a;
    };
    out.rec = recLines(i2);
    out.ok = go(0);
    out.burst = go(1);
    // 9) 水箱見底：照實際進水的比例滅火，少到打不出水柱才算中斷
    const calm = (x) => {
      const w = wspOf(x);
      w.burst = w.clog = w.open = 0;
      Object.assign(x, { burst: 0, burstT: 99 });
    };
    const i3 = live('mfire', 2);
    wspOf(i3).chains.length = 1;
    for (const u of S.units) if (u.code === '61' && u.inc === i3.id) u.inc = null;
    reindex();
    out.dry = [1, 0.95, 0.5, 0.05, 0].map((k) => {
      for (const u of onScene(i3)) if (CODE[u.code].cap) u.tank = 0;
      let fl = 0;
      for (let i = 0; i < 20; i++) {
        calm(i3);
        Object.assign(i3, { duty: 1, lines: 1 });
        i3.wsp.chains[0].seg = 10;
        wspSrc(i3).q = 0;
        // 進水取整數，用 k 直接換成要的水量
        wspSrc(i3).q = Math.round(wagUse(i3, 1) * k) / wspShare(i3);
        fl = stepWater(
          i3,
          D,
          onScene(i3).find((u) => u.st === 'work'),
        );
      }
      return [fl * recLines(i3), wspSupply(i3) / wagUse(i3, 1), i3.dry];
    });
    // 10) 水庫車停在接消防栓的現場：送出的水從自己的水箱扣，用完去補水再回來
    const i4 = live('mfire', 2);
    for (const u of S.units) if (u.code === '61' && u.inc === i4.id) u.inc = null;
    wspOf(i4).chains.length = 1;
    reindex();
    const pump = onScene(i4).find((u) => CODE[u.code].cap && u.st === 'work'),
      q9 = inflowOf(i4),
      tk = Object.assign({}, pump, {
        id: 99999,
        code: '61',
        cs: '測試61',
        tank: CODE['61'].cap,
        vstats: null,
        path: [],
      });
    S.units.push(tk);
    reindex();
    out.tkIn = [q9, inflowOf(i4)];
    const all = () =>
      S.units.filter((u) => (u.inc === i4.id || u === tk) && CODE[u.code].cap).reduce((a, u) => a + u.tank, 0);
    const feed = () => {
      calm(i4);
      Object.assign(i4, { duty: 1, lines: 1 });
      i4.wsp.chains[0].seg = 10;
      wspSrc(i4).q = 40;
      const main = Math.round(wspSupply(i4)),
        w0 = all(),
        L0 = i4.wu ? i4.wu.L : 0;
      stepWater(i4, D, pump);
      // 進水＋水箱減少＝打出去的水
      return Math.abs(main * D + w0 - all() - ((i4.wu.L - L0) * 6) / WS_LPM);
    };
    out.err = 0;
    let n = 0;
    for (; n < 20000 && tk.st === 'work'; n++) out.err = Math.max(out.err, feed());
    out.gone = [n * D, tk.tank, tk.st, tk.back === i4.id, inflowOf(i4)];
    i4.wrap = 0;
    i4.dur = 1e9;
    for (let i = 0; i < 20000 && !(tk.st === 'work' && tk.inc === i4.id); i++) step(D);
    out.ret = [tk.st, tk.inc === i4.id, tk.tank];
    // 主水源夠用時，水庫車不出水
    wspSrc(i4).q = 2000;
    for (const u of onScene(i4)) if (CODE[u.code].cap) u.tank = CODE[u.code].cap;
    for (let i = 0; i < 100; i++) {
      calm(i4);
      stepWater(i4, D, pump);
    }
    out.full = tk.tank;
    return out;
  });
  ok(
    '火勢與通風：開窗燒得最快、門窗全關缺氧悶燒；關著的鐵門擋得住、打濕的房間較慢；煙量守恆',
    r.win.h > r.open.h &&
      r.open.h > r.seal.h &&
      r.seal.o2 < r.open.o2 &&
      r.spOpen < 60 &&
      r.spShut === Infinity &&
      r.spWet > r.spOpen * 2 &&
      r.smoke < 1e-6,
    { win: r.win, open: r.open, seal: r.seal, spOpen: r.spOpen, spShut: r.spShut, spWet: r.spWet },
  );
  ok('熄滅後的房間要重新受熱才會再被延燒（不留下起火時的預熱）', r.pre === 0 && r.again > r.spOpen * 0.8, {
    first: r.spOpen,
    again: r.again,
    pre: r.pre,
  });
  ok(
    '餘燼：又燒起來的房間撲滅後重新計時；處理過的不會自己復燃',
    r.emb1[0] === 1 && r.emb1[1] > r.emb0 - 1 && r.ovh[0] === 0 && r.ovh[1] === 0,
    { emb0: r.emb0, emb1: r.emb1, ovh: r.ovh },
  );
  ok(
    '水力：水帶越長、樓層越高水壓越低，中繼回升；供水管線越長送得越少',
    r.pf[0] === 1 &&
      r.pf[1] < r.pf[0] &&
      r.pf[2] < r.pf[1] &&
      r.pf[3] > r.pf[2] &&
      r.cap[1] < r.cap[0] &&
      r.cap[2] > r.cap[1] &&
      r.cap[3] < r.cap[1] &&
      r.relay.join() === '0,1,2,4',
    { pf: r.pf, cap: r.cap.map(Math.round), relay: r.relay },
  );
  ok(
    '供水中斷時射水的效果都停：入室攻擊、外牆室外機、掃射天花板、鄰棟防護不再降溫，深層殘火變慢',
    w.attack[0] < 0.9 &&
      w.attack[1] === 0.9 &&
      w.ext[0] < 0.6 &&
      w.ext[1] >= 0.6 &&
      w.sweep[0] < 0.8 &&
      w.sweep[1] === 0.8 &&
      w.cover[0] < 0.9 &&
      w.cover[1] >= 0.9 &&
      w.deep[0] === 0 &&
      w.deep[1] === 1,
    { attack: w.attack, ext: w.ext, sweep: w.sweep, cover: w.cover, deep: w.deep },
  );
  ok(
    '多組合力：有水時兩組比一組快，斷水時幾組射水都沒有效果；深層殘火沒水時變慢，但仍共用進度',
    Object.values(w.team).every(([on, off]) => on[1] < on[0] && on[0] < 0.9 && off[0] === 0.9 && off[1] === 0.9) &&
      w.teamDeep[0][1] < w.teamDeep[0][0] &&
      w.teamDeep[1][1] < w.teamDeep[1][0] &&
      w.teamDeep[1][0] > w.teamDeep[0][0] * 2,
    { team: w.team, deep: w.teamDeep },
  );
  ok(
    '爆管只少一條水線，剩下的水線照實際條數出水',
    w.burst[0] === w.ok[0] - 1 &&
      w.burst[2] === w.burst[0] &&
      Math.abs(w.burst[1] - Math.min(1.5, w.burst[0] / w.rec)) < 1e-9 &&
      !errs.length,
    { ok: w.ok, burst: w.burst, rec: w.rec, errs: errs.slice(0, 3) },
  );
  ok(
    '水箱見底時照實際進水的比例滅火，少到打不出水柱才中斷',
    Math.abs(w.dry[0][0] - 1) < 1e-9 &&
      [1, 2].every((i) => Math.abs(w.dry[i][0] - w.dry[i][1]) < 1e-9 && w.dry[i][2] === 1) &&
      w.dry[1][0] > 0.9 &&
      w.dry[2][0] < 0.6 &&
      w.dry[3][0] === 0 &&
      w.dry[4][0] === 0,
    w.dry,
  );
  ok(
    '水庫車在接消防栓的現場：送出的水從水箱扣、總量守恆，用完去補水再滿載回來；主水源夠用就不出水',
    w.tkIn[1] > w.tkIn[0] &&
      w.err < 1e-6 &&
      w.gone[1] <= 60 &&
      w.gone[2] === 'fill' &&
      w.gone[3] &&
      w.ret[0] === 'work' &&
      w.ret[1] &&
      w.ret[2] > 11000 &&
      w.full === 12000,
    { tkIn: w.tkIn, err: w.err, gone: w.gone, ret: w.ret, full: w.full },
  );
  await p.close();
};
