// 試玩檢查：電腦代替人玩，抓試玩才會發現的問題。三個項目：
//   play  全部案類交給自動指揮跑到結案
//   chaos 戰術案類隨機亂下令、亂按按鈕，之後交回自動指揮，仍要能結案
//   click 在地圖、分隊、局本部、醫院等管理頁面亂點
// 共同檢查：程式錯誤、無法結案、結案後車輛沒歸隊、同一句話洗版、文字出現 undefined 或 NaN、數值壞掉（NaN）
// 固定種子，同一種子每次結果相同。KINDS=mfire,chem 只跑指定案類；SHARD=1/4 只跑第一份；SEED=2 換種子
'use strict';
const { page, ok, TAC_KINDS, SEED, tacCap } = require('./common');

/** 同一句話（數字不計）在同一案最多出現幾次；亂下令時同一件事本來就會多做幾次 */
const SAY_MAX = { play: 10, chaos: 15, click: 99 };
/** 本來就會一再出現的對話（安全官定期清點人數） */
const SAY_OK = /安民回答|PAR/;

/** 放進頁面的共用工具 */
const TOOLS = (/** @type {{ max: number, ok: string }} */ cfg) => {
  const SAY = new RegExp(cfg.ok),
    BAD = /undefined|NaN|\[object|\bnull\b/;
  /** 找出壞掉的數值 @param {any} o @param {string} at @param {Set<any>} seen @param {string[]} out */
  const nan = (o, at, seen, out) => {
    if (out.length > 3) return;
    if (typeof o === 'number') {
      if (Number.isNaN(o)) out.push(at);
    } else if (o && typeof o === 'object' && !seen.has(o)) {
      seen.add(o);
      if (o instanceof Node) return;
      if (o instanceof Map || o instanceof Set) for (const v of o.values()) nan(v, at + '[]', seen, out);
      else for (const k of Object.keys(o)) nan(o[k], at + '.' + (Array.isArray(o) ? '#' : k), seen, out);
    }
  };
  const w = /** @type {any} */ (window);
  /** 一件案子的紀錄 */
  w.playWatch = () => {
    const seen = new Set(),
      err = new Map(),
      txt = new Map(),
      num = new Set(),
      say = new Map();
    const text = (/** @type {string} */ s, /** @type {string} */ from) => {
      const m = BAD.exec(s);
      if (m) txt.set(from, s.slice(Math.max(0, m.index - 20), m.index + 20));
    };
    return {
      /** @param {string} name @param {() => any} f */
      run(name, f) {
        try {
          return f();
        } catch (e) {
          const er = /** @type {Error} */ (e);
          err.set(er.message, name + '：' + String(er.stack).split('\n').slice(0, 3).join(' ').slice(0, 260));
        }
      },
      text,
      /** @param {any} inc */
      log(inc) {
        for (const l of inc.log) {
          if (seen.has(l)) continue;
          seen.add(l);
          const s = String(l.s);
          text(s, '對話');
          const k = (l.w || '') + ' ' + s.replace(/[0-9]+/g, '#');
          if (!SAY.test(k)) say.set(k, (say.get(k) || 0) + 1);
        }
      },
      /** @param {any} inc */
      nums(inc) {
        /** @type {string[]} */
        const out = [];
        nan(inc, 'inc', new Set(), out);
        for (const u of S.units) if (u.inc === inc.id) nan(u, 'unit', new Set(), out);
        out.forEach((x) => num.add(x));
      },
      get failed() {
        return err.size > 2;
      },
      done: () => {
        /** @type {Record<string, any>} */
        const r = {};
        if (err.size) r.程式錯誤 = [...err.values()];
        if (txt.size) r.文字 = Object.fromEntries(txt);
        if (num.size) r.數值 = [...num];
        const rep = [...say].filter(([, n]) => n > cfg.max).sort((a, b) => b[1] - a[1]);
        if (rep.length) r.洗版 = rep.slice(0, 4).map(([s, n]) => n + ' 次 ' + s.slice(0, 80));
        return r;
      },
    };
  };
  /** 固定順序的隨機數，不動到模擬的亂數 @param {number} s */
  w.playRnd = (s) => () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
};

/** 一件案子從報案到結案 @param {{ k: string, cap: number, chaos: boolean, seed: number }} o */
const ONE = ({ k, cap, chaos, seed }) => {
  const w = /** @type {any} */ (window),
    W = w.playWatch(),
    R = w.playRnd(seed * 7919 + k.length * 131 + 7);
  if (!KIND[k]) return { 沒有這種案類: k };
  S.spawn = 1e9;
  let inc = null;
  for (let i = 0; i < 80 && !(inc && inc.k === k); i++) {
    S.inc = [];
    inc = spawn({ k });
  }
  if (!inc || inc.k !== k) return { 無法產生: 1 };
  const tac = !!TACK[k],
    live = () => S.inc.includes(inc);
  W.run('派遣', () => {
    if (tac) sendLv(inc, 2);
    reindex();
    auto(inc);
  });
  let t = 0;
  if (tac) {
    while (!inc.rev && t++ < 20000 && live() && !W.failed) W.run('模擬', () => step(0.05));
    if (live())
      W.run('接管', () => {
        tacInit(inc);
        if (chaos) tacOpen(inc);
      });
  }
  const dt = tac ? 0.05 : 0.1,
    wild = cap / 4; // 前四分之一亂下令，之後交回自動指揮
  for (t = 0; t < cap && live() && !W.failed; t++) {
    W.run('模擬', () => step(dt));
    const B = inc.tac;
    if (t % 10 === 0) W.log(inc);
    if (t % 400 === 0) W.nums(inc);
    if (inc.req && t % 20 === 0) W.run('回覆請求', () => answer(inc, !chaos || R() < 0.8, false));
    if (!tac && t % 200 === 100 && !onScene(inc).length) W.run('派遣', () => auto(inc));
    if (!B) continue;
    if (chaos && t === wild && B.sop !== 1) B.sop = 1;
    if (chaos && t < wild && t % 60 === 0 && B.sq.length) {
      const q = B.sq[Math.floor(R() * B.sq.length)],
        o = TAC_ORD[Math.floor(R() * TAC_ORD.length)][0],
        c = B.cells[Math.floor(R() * B.cells.length)];
      W.run('下令 ' + o, () => {
        TAC.sq = q.u;
        if (o !== 'truck' && !/^拒絕/.test(tacOrdWhy(B, q, o) || '')) tacOrder(inc, q, o, c.f, c.c, 1);
      });
    }
    if (t % 400 === 0) {
      if (chaos && t < wild) {
        const bt = [...document.querySelectorAll('#tac button:not([disabled])')].filter(
            (x) => !/返回|離開|關閉|結束|放棄/.test(x.textContent || ''),
          ),
          b = /** @type {HTMLElement} */ (bt[Math.floor(R() * bt.length)]);
        if (b) W.run('按 ' + (b.textContent || '').slice(0, 12), () => b.click());
      }
      if (!TAC.open) W.run('開戰術圖', () => tacOpen(inc));
      W.run('畫面', () => {
        drawTac();
        tacUI();
      });
      const el = document.getElementById('tac');
      if (el) W.text(el.innerText, '戰術畫面');
    }
  }
  W.log(inc);
  const r = W.done();
  if (live() && !r.程式錯誤)
    r.沒有結案 = {
      req: inc.req && inc.req.t,
      hand: inc.tac && tacHandWhy(inc, inc.tac),
      sq: inc.tac && inc.tac.sq.slice(0, 12).map((/** @type {any} */ q) => q.ty + ':' + q.task),
      last: inc.log.slice(-2).map((/** @type {any} */ l) => l.s),
    };
  else {
    // 結案後車輛要陸續歸隊
    W.run('關戰術圖', () => tacClose());
    for (t = 0; t < 12000 && S.units.some((u) => u.inc === inc.id); t++) W.run('歸隊', () => step(0.1));
    const left = S.units.filter((u) => u.inc === inc.id).map((u) => u.cs + ' ' + u.st);
    if (left.length) r.沒有歸隊 = left.slice(0, 5);
    Object.assign(r, W.done());
  }
  return r;
};

/** 管理頁面亂點 @param {{ n: number, seed: number }} o */
const CLICK = async ({ n, seed }) => {
  const w = /** @type {any} */ (window),
    W = w.playWatch(),
    R = w.playRnd(seed * 77 + 1),
    kinds = new Set(),
    pick = (/** @type {any[]} */ a) => a[Math.floor(R() * a.length)];
  /** 各部分花的毫秒數，以及最慢的幾顆按鈕 @type {Record<string, number>} */
  const ms = {},
    slow = new Map();
  const lap = (/** @type {string} */ k, /** @type {() => void} */ f) => {
    const t = performance.now();
    f();
    const d = Math.round(performance.now() - t);
    ms[k] = (ms[k] || 0) + d;
    return d;
  };
  const NO = /重新開始|刪除|離開遊戲|匯入|匯出|載入存檔|讀取|回主選單|新遊戲|全螢幕/;
  S.money = 5e4;
  S.cc.dispOn = 1;
  for (let i = 1; i <= n && !W.failed; i++) {
    if (i % 40 === 0) {
      const q = R();
      sel = selStn = selHosp = null;
      if (q < 0.5) selStn = Math.floor(R() * S.nst);
      else if (q < 0.6) selHosp = Math.floor(R() * HOSP.length);
      else if (S.inc.length) sel = pick(S.inc).id;
      lap('選取', () => W.run('選取', () => ui()));
    }
    lap('模擬', () => {
      for (let j = 0; j < 3; j++) W.run('模擬', () => step(0.1));
    });
    /** @type {any[]} */
    let bs = [];
    lap('找按鈕', () => {
      bs = [...document.querySelectorAll('button,[data-hq],[role=tab],summary,select')].filter((e) => {
        const x = /** @type {HTMLButtonElement} */ (e);
        return !x.disabled && x.offsetParent && !NO.test(x.textContent + (x.title || ''));
      });
    });
    const b = pick(bs);
    if (b) {
      const nm = (b.id || '') + (b.textContent || '').trim().slice(0, 14);
      kinds.add(nm);
      const d = lap('點按', () =>
        W.run('按 ' + nm, () => {
          if (b.tagName !== 'SELECT') return b.click();
          b.selectedIndex = Math.floor(R() * b.options.length);
          b.dispatchEvent(new Event('change', { bubbles: true }));
        }),
      );
      slow.set(nm, Math.max(d, slow.get(nm) || 0));
    }
    if (i % 10 === 0) {
      lap('畫面', () => W.run('畫面', () => draw()));
      lap('讀文字', () =>
        W.text(document.body.innerText, '按過「' + (b ? (b.textContent || '').trim().slice(0, 16) : '') + '」之後'),
      );
    }
    if (i % 50 === 0)
      await new Promise((f) => {
        setTimeout(f, 0);
      });
  }
  return { bad: W.done(), kinds: kinds.size, ms, slow: [...slow].sort((x, y) => y[1] - x[1]).slice(0, 6) };
};

/** @param {any} b 瀏覽器 @param {number} seed @param {number} max */
async function open(b, seed, max) {
  const P = await page(b, seed);
  P.p.on('dialog', (/** @type {any} */ d) => d.accept());
  await P.p.evaluate(TOOLS, { max, ok: SAY_OK.source });
  return P;
}

/** @param {any} b 瀏覽器 @param {boolean} chaos */
async function cases(b, chaos) {
  const [i, n] = (process.env.SHARD || '1/1').split('/').map(Number),
    only = (process.env.KINDS || '').split(',').filter(Boolean);
  let list = chaos ? TAC_KINDS : [];
  if (!chaos) {
    const { p } = await open(b, SEED, SAY_MAX.play);
    list = await p.evaluate(() => Object.keys(KIND));
    await p.close();
  }
  list = only.length ? only : list.filter((_, j) => j % n === i - 1);
  const name = chaos ? 'chaos' : 'play';
  for (const k of list) {
    const { p, errs } = await open(b, SEED, SAY_MAX[name]);
    const r = await p.evaluate(ONE, { k, cap: tacCap(k), chaos, seed: SEED });
    if (errs.length) r.頁面錯誤 = [...new Set(errs)].slice(0, 3);
    const bad = Object.keys(r).length > 0;
    ok(
      name + ' ' + k,
      !bad,
      bad ? { ...r, 重現: 'SEED=' + SEED + ' KINDS=' + k + ' node tests/regress.js ' + name } : undefined,
    );
    await p.close();
  }
  ok(name + ' 案類數', list.length > 0, list.length);
}

module.exports = {
  /** @param {any} b */
  play: (b) => cases(b, false),
  /** @param {any} b */
  chaos: (b) => cases(b, true),
  /** @param {any} b */
  click: async (b) => {
    const { p, errs } = await open(b, SEED, SAY_MAX.click);
    const clicks = Number(process.env.CLICKS || 3000);
    const r = await p.evaluate(CLICK, { n: clicks, seed: SEED });
    if (errs.length) r.bad.頁面錯誤 = [...new Set(errs)].slice(0, 3);
    ok('click 管理頁面亂點', !Object.keys(r.bad).length && r.kinds > clicks / 15, r);
    await p.close();
  },
};
