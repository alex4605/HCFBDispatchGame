// 督察室（除錯）：收集系統異常、偵測疑似卡關的案件、記錄效能，供局本部「督察室」頁面檢視與匯出回報
// 盡早載入：window error／unhandledrejection 一開始就開始收集；主迴圈的例外由 main.js 呼叫 inspErr
'use strict';
const INSP_KEY = 'hcfb.insp',
  INSP_MAX = 60;
/** 一次卡頓：間隔、遊戲自己算了多久、原因、當時的畫面與日數 @typedef {{ ms: number, work: number, why: string, where: string, day: number }} SlowFrame */
/** 效能統計；own／by 是遊戲每格運算造成的（part 再分是哪一段最花時間，鍵為「畫面|段落」），etc 是其餘卡頓的原因，top 是最慢的幾次 */
function inspFr() {
  return {
    n: 0,
    sum: 0,
    max: 0,
    slow: 0,
    own: 0,
    ownMax: 0,
    by: /** @type {Record<string, number>} */ ({}),
    part: /** @type {Record<string, number>} */ ({}),
    etc: /** @type {Record<string, number>} */ ({}),
    top: /** @type {SlowFrame[]} */ ([]),
  };
}
/** 只留檔名：雙擊開啟時，錯誤位置會帶著電腦上的資料夾（含使用者名稱），督察報告會交給別人看 @param {string} t */
const inspBase = (t) => t.replace(/(?:file|https?|blob):\/\/[^\s"\\]*\//g, '');
const INSP_TOP = 6; // 最慢的記幾次
const INSP = {
  err: /** @type {any[]} */ ([]),
  stuck: /** @type {any[]} */ ([]),
  prog: new Map(),
  fr: inspFr(),
  /** 剛發生、還在等瀏覽器回報原因的卡頓 @type {{ at: number, r: SlowFrame }[]} */
  wait: [],
  /** 瀏覽器最近回報的點按處理與長時間工作（起訖毫秒） @type {{ a: number, b: number, n: string }[]} */
  ev: [],
  chkT: 0,
  seen: (() => {
    try {
      return JSON.parse(inspBase(localStorage.getItem(INSP_KEY) || '[]'));
    } catch {
      return [];
    }
  })(),
}; // 上次遊玩留下的異常（關閉網頁前未匯出）
// 記錄一筆異常（相同訊息與位置只累計次數）
function inspErr(e, src) {
  const m = inspBase(String((e && e.message) || e || '未知錯誤')).slice(0, 300),
    st = inspBase(String((e && e.stack) || ''))
      .split('\n')
      .slice(0, 6)
      .join('\n');
  const where = st.split('\n').find((l) => /\.js/.test(l)) || '';
  const ctx = S
    ? {
        day: S.day,
        t: Math.round(S.t || 0),
        tac: TAC.open ? ((S.inc || []).find((i) => i.id === TAC.id) || {}).k || '?' : '',
      }
    : {};
  const old = INSP.err.find((x) => x.m === m && x.where === where);
  if (old) {
    old.n++;
    old.last = ctx;
    return;
  }
  INSP.err.unshift({ m, where, st, src: src || '', n: 1, first: ctx, last: ctx, ts: Date.now() });
  if (INSP.err.length > INSP_MAX) INSP.err.length = INSP_MAX;
  try {
    localStorage.setItem(INSP_KEY, JSON.stringify(INSP.err.slice(0, 20)));
  } catch {}
}
window.addEventListener('error', (e) => inspErr(e.error || e.message, 'window'));
window.addEventListener('unhandledrejection', (e) => inspErr(e.reason, 'promise'));
// 每畫格：效能統計；每 2 秒（遊戲時間）檢查案件進度是否停滯
const INSP_STALL = 150; // 現場有車在作業、進度停滯超過此秒數視為疑似卡關
/** 切到別的分頁再回來的那一格不算卡頓 */
let inspHid = false;
if (document.addEventListener)
  document.addEventListener('visibilitychange', () => {
    inspHid = true;
  });
/** 記下一段不在主迴圈裡的工作（點按），卡頓時才說得出原因 @param {string} n @param {number} a 開始 @param {number} b 結束 */
function inspNote(n, a, b) {
  INSP.ev.push({ n, a, b });
  if (INSP.ev.length > 60) INSP.ev.shift();
}
// 點按後的處理時間與超過 50 毫秒的工作由瀏覽器回報，不支援的瀏覽器就歸在「瀏覽器或電腦忙碌」
if (typeof PerformanceObserver !== 'undefined')
  for (const type of PerformanceObserver.supportedEntryTypes || []) {
    if (type !== 'event' && type !== 'longtask') continue;
    new PerformanceObserver((l) => {
      for (const e of /** @type {any[]} */ (l.getEntries()))
        if (type === 'event') inspNote('點按後的處理', e.processingStart, e.processingEnd);
        else inspNote('瀏覽器排版或整理記憶體', e.startTime, e.startTime + e.duration);
    }).observe(/** @type {any} */ ({ type, durationThreshold: 16 }));
  }
const INSP_PART = { sim: '模擬', draw: '畫面繪製', ui: '面板更新' };
/** 卡頓的那段時間裡，佔掉一半以上的是什麼；先看明確的原因，再看籠統的 @param {number} a @param {number} b */
function inspWhy(a, b) {
  for (const n of ['點按後的處理', '瀏覽器排版或整理記憶體']) {
    let t = 0;
    for (const e of INSP.ev) if (e.n === n) t += Math.max(0, Math.min(b, e.b) - Math.max(a, e.a));
    if (t > (b - a) / 2) return n;
  }
  return '瀏覽器或電腦忙碌';
}
/** 原因要等瀏覽器回報，過一秒再歸類 @param {number} now */
function inspSettle(now) {
  while (INSP.wait.length && now - INSP.wait[0].at > 1000) {
    const { at, r } = /** @type {{ at: number, r: SlowFrame }} */ (INSP.wait.shift());
    r.why = inspWhy(at - r.ms, at);
    INSP.fr.etc[r.why] = (INSP.fr.etc[r.why] || 0) + 1;
  }
}
/**
 * @param {number} ms 這一格的間隔 @param {number} work 上一格遊戲自己算了多久 @param {string} where 當時的畫面
 * @param {{ sim: number, draw: number, ui: number }} [part] 上一格各段花了多久 @param {number} [at] 這一格的時間
 */
function inspFrame(ms, work = 0, where = '', part, at = performance.now()) {
  if (INSP.wait.length) inspSettle(at);
  if (inspHid) {
    inspHid = false;
    return;
  }
  const F = INSP.fr;
  F.n++;
  F.sum += ms;
  if (ms > F.max) F.max = ms;
  if (work > F.ownMax) F.ownMax = work;
  if (ms > 50) {
    F.slow++;
    // 遊戲運算佔不到一半的，是瀏覽器或電腦上其他工作造成的
    if (work > ms / 2) {
      F.own++;
      F.by[where] = (F.by[where] || 0) + 1;
    }
    const own = work > ms / 2,
      r = { ms, work, why: '', where, day: S ? S.day : 0 };
    if (own && part) {
      r.why = INSP_PART[part.sim >= part.draw && part.sim >= part.ui ? 'sim' : part.draw >= part.ui ? 'draw' : 'ui'];
      const k = where + '|' + r.why;
      F.part[k] = (F.part[k] || 0) + 1;
    }
    if (!own) INSP.wait.push({ at, r });
    F.top.push(r);
    F.top.sort((a, b) => b.ms - a.ms);
    if (F.top.length > INSP_TOP) F.top.length = INSP_TOP;
  }
}
function inspTick() {
  if (!S || S.t - INSP.chkT < 2) return;
  INSP.chkT = S.t;
  const live = new Set();
  for (const inc of S.inc) {
    live.add(inc.id);
    const on = onScene(inc).filter((u) => u.st === 'work').length;
    let r = INSP.prog.get(inc.id);
    if (!r || ldgWait(inc) || Math.abs((inc.work || 0) - r.w) > 1e-6 || !on) {
      INSP.prog.set(inc.id, { w: inc.work || 0, t: S.t, flag: r && r.flag && on ? r.flag : 0 });
      continue;
    }
    if (!r.flag && S.t - r.t > INSP_STALL) {
      r.flag = 1;
      const B = inc.tac,
        sq = B ? B.sq.filter((q) => !q.gone) : [];
      INSP.stuck.unshift({
        id: inc.id,
        k: inc.k,
        n: inc.n || KIND[inc.k].n,
        day: S.day,
        t: Math.round(S.t),
        stall: Math.round(S.t - r.t),
        work: Math.round(((inc.work || 0) / (inc.dur || 1)) * 100),
        on,
        tac: !!B,
        sc: B && B.sc ? B.sc.k : '',
        idle: sq.filter((q) => q.task === 'idle').length,
        tasks: [...new Set(sq.map((q) => q.task))].join('、'),
        vic: B ? B.cells.reduce((a, x) => a + (x.vic || 0), 0) : 0,
        fire: B ? B.cells.filter((x) => x.h > 0.05).length : 0,
      });
      if (INSP.stuck.length > 30) INSP.stuck.length = 30;
    }
  }
  for (const id of [...INSP.prog.keys()]) if (!live.has(id)) INSP.prog.delete(id);
}
// 匯出督察報告（JSON 檔）
function inspReport() {
  const F = INSP.fr;
  return {
    app: 'hcfb',
    ts: new Date().toISOString(),
    ua: navigator.userAgent,
    seed: S.seed,
    day: S.day,
    t: Math.round(S.t),
    perf: {
      frames: F.n,
      avgMs: F.n ? +(F.sum / F.n).toFixed(2) : 0,
      maxMs: +F.max.toFixed(1),
      slow: F.slow,
      ownSlow: F.own,
      ownMaxMs: +F.ownMax.toFixed(1),
      slowBy: F.by,
      slowPart: F.part,
      slowEtc: F.etc,
      worst: F.top.map((r) => ({ ...r, ms: Math.round(r.ms), work: Math.round(r.work) })),
    },
    inc: S.inc.map((i) => ({
      id: i.id,
      k: i.k,
      work: +((i.work || 0) / (i.dur || 1)).toFixed(2),
      tac: !!i.tac,
      units: onScene(i).length,
    })),
    errors: INSP.err,
    stuck: INSP.stuck,
    prevSession: INSP.seen,
  };
}
function inspExport() {
  const blob = new Blob([JSON.stringify(inspReport(), null, 1)], { type: 'application/json' }),
    a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'hcfb-督察報告-第' + S.day + '日.json';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 500);
}
function inspClear() {
  INSP.err.length = 0;
  INSP.stuck.length = 0;
  INSP.seen = [];
  INSP.fr = inspFr();
  INSP.wait.length = 0;
  try {
    localStorage.removeItem(INSP_KEY);
  } catch {}
}
