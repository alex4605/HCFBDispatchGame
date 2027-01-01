// 督察室（除錯）：收集系統異常、偵測疑似卡關的案件、記錄效能，供局本部「督察室」頁面檢視與匯出回報
// 盡早載入：window error／unhandledrejection 一開始就開始收集；主迴圈的例外由 main.js 呼叫 inspErr
'use strict';
const INSP_KEY = 'hcfb.insp',
  INSP_MAX = 60;
const INSP = {
  err: /** @type {any[]} */ ([]),
  stuck: /** @type {any[]} */ ([]),
  prog: new Map(),
  fr: { n: 0, sum: 0, max: 0, slow: 0, own: 0, ownMax: 0, by: {} },
  chkT: 0,
  seen: (() => {
    try {
      return JSON.parse(localStorage.getItem(INSP_KEY) || '[]');
    } catch {
      return [];
    }
  })(),
}; // 上次遊玩留下的異常（關閉網頁前未匯出）
// 記錄一筆異常（相同訊息與位置只累計次數）
function inspErr(e, src) {
  const m = String((e && e.message) || e || '未知錯誤').slice(0, 300),
    st = String((e && e.stack) || '')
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
/** @param {number} ms 這一格的間隔 @param {number} work 上一格遊戲自己算了多久 @param {string} where 當時的畫面 */
function inspFrame(ms, work = 0, where = '') {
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
  INSP.fr = { n: 0, sum: 0, max: 0, slow: 0, own: 0, ownMax: 0, by: {} };
  try {
    localStorage.removeItem(INSP_KEY);
  } catch {}
}
