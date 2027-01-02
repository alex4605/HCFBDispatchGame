// 多組合力：同一處做同一件事時共用一份進度；依作業種類與空間大小，後加入的組效果遞減，超過最多組數就沒有幫助
'use strict';

/**
 * 每種作業第 1、2、3… 組各有幾成效果；陣列長度就是最多幾組有幫助。
 * 一列＝不分空間大小；三列＝小（12 m² 以下，浴室、小臥室）、中、大（60 m² 以上，廠房、賣場、露天場區）。
 * 要調難度改這張表就好。
 * @type {Record<string, number[][]>}
 */
const TAC_TEAM = {
  search: [[1], [1, 0.6], [1, 0.8, 0.6, 0.4]],
  attack: [
    [1, 0.3],
    [1, 0.6],
    [1, 0.8, 0.6, 0.4],
  ],
  overhaul: [
    [1, 0.3],
    [1, 0.7],
    [1, 0.8, 0.7, 0.5],
  ],
  shore: [
    [1, 0.4],
    [1, 0.6],
    [1, 0.6, 0.4],
  ],
  dike: [
    [1, 0.4],
    [1, 0.6],
    [1, 0.8, 0.6],
  ],
  neut: [
    [1, 0.4],
    [1, 0.6],
    [1, 0.8, 0.6],
  ],
  clear: [
    [1, 0.5],
    [1, 0.7],
    [1, 0.8, 0.6],
  ],
  extr: [[1, 0.65]],
  stab: [[1, 0.5]],
  tree: [[1, 0.5]],
  force: [[1, 0.3]], // 門口就那麼寬，第二組只能輪流換手
  vvent: [[1, 0.5]],
  plug: [[1, 0.4]],
  zone: [[1, 0.6]],
  cush: [[1, 0.5]],
  extg: [[1, 0.7]],
  beat: [[1, 0.8, 0.6, 0.4]],
  brk: [[1, 0.9, 0.8, 0.6]],
  drain: [[1, 0.9, 0.8]],
  sky: [[1, 0.7]],
  master: [[1, 0.6]],
  trans: [[1, 0.4]],
  cover: [[1, 0.7, 0.4]],
  bsrch: [[1, 0.7]],
  trv: [[1, 0.4]],
  ritgo: [[1, 0.5]],
  locate: [[1]], // 要安靜才聽得到，人多反而干擾
  ident: [[1]],
  gas: [[1]],
  vent: [[1]],
  ladder: [[1]], // 一扇窗只架得下一座梯
  deesc: [[1]], // 同一時間只由一個人跟當事人說話
  assess: [[1]],
  care: [[1]],
};
/** 和別的作業算在一起的：同一間裡的水線不分是攻擊、侷限還是防護 @type {Record<string, string>} */
const TAC_TEAM_AS = {
  confine: 'attack',
  guard: 'attack',
  hydro: 'attack',
  hsearch: 'search',
  search2: 'search',
  dctrl: 'force',
};
/** 每多擠一組，原本的人慢多少；最多慢到幾成 */
const TAC_TEAM_JAM = 0.05,
  TAC_TEAM_JAM_MIN = 0.85;
/** 分得出大小的面積（平方公尺） */
const TAC_TEAM_M2 = [12, 60];

/** 這個空間算小 0、中 1、大 2 @param {any} B @param {number} f @param {number} c */
function tacRoomSz(B, f, c) {
  const n = B.L.N[c];
  if (f === B.F || !n || f < 0) return 2;
  // 浴室、廁所、茶水間這類不管畫多大都當小空間
  if (!B.out && /^(bath|wc|pantry)$/.test(tacK(B, f, c))) return 0;
  const a = n.gw * n.gh * tacMPU({ k: B.k }, B) ** 2;
  // 露天場區旁邊就有空地可以站，最少算中
  return a >= TAC_TEAM_M2[1] ? 2 : a < TAC_TEAM_M2[0] && !(B.out && !n.walled) ? 0 : 1;
}
/** 這項作業在這裡各組的效果 @param {any} B @param {string} k @param {number} f @param {number} c @returns {number[] | null} */
function tacTeamRow(B, k, f, c) {
  const T = TAC_TEAM[TAC_TEAM_AS[k] || k];
  return !T ? null : T.length > 1 ? T[tacRoomSz(B, f, c)] : T[0];
}
/** n 組擠在一起時，每一組再打幾折 @param {number} n @param {number} cap */
const tacTeamJam = (n, cap) => (n > cap ? Math.max(TAC_TEAM_JAM_MIN, 1 - TAC_TEAM_JAM * (n - cap)) : 1);
/** n 組一起的總效果（一組是 1） @param {number[]} row @param {number} n */
const tacTeamSum = (row, n) => row.slice(0, n).reduce((a, w) => a + w, 0) * tacTeamJam(n, row.length);

/** 這一處的合作紀錄：p 進度、m 正在做的各組 @param {any} B @param {string} key */
function tacTeamAt(B, key) {
  const M = B.tw || (B.tw = new Map());
  let e = M.get(key);
  if (!e) M.set(key, (e = { p: 0, m: [] }));
  return e;
}
/**
 * 本組在這裡有幾成效果：速度最快的排第一，同速先到的在前
 * @param {any} inc @param {any} B @param {any} q @param {string} k 作業 @param {string} key 哪一處 @param {number} rate 本組單獨做的速度
 * @param {number} dt @param {number} [f] @param {number} [c] 空間（預設是小組所在）
 */
function tacTeamF(inc, B, q, k, key, rate, dt, f = q.f, c = q.c) {
  const row = tacTeamRow(B, k, f, c);
  if (!row) return 1;
  const e = tacTeamAt(B, key),
    me = e.m.find((/** @type {any} */ y) => y.q === q);
  if (me) {
    me.r = rate;
    me.t = S.t;
    me.k = q.task;
  } else e.m.push({ q, k: q.task, r: rate, t: S.t });
  // 走開、倒地、換別的事的組，這一步沒來報到就不算
  e.m = e.m.filter(
    (/** @type {any} */ y) =>
      S.t - y.t <= dt * 1.5 + 1e-6 && y.k === y.q.task && !y.q.down && !y.q.gone && (y.q === q || B.sq.includes(y.q)),
  );
  const n = e.m.length;
  if (n < 2) {
    q.tmN = 1;
    q.tmX = 0;
    q.tmT = S.t;
    return 1;
  }
  const at = e.m.findIndex((/** @type {any} */ y) => y.q === q);
  let i = 0;
  e.m.forEach((/** @type {any} */ y, /** @type {number} */ j) => {
    if (y.r > rate || (y.r === rate && j < at)) i++;
  });
  q.tmN = n;
  q.tmX = i >= row.length ? 1 : 0;
  q.tmT = S.t;
  if (q.tmX && q.pc && tacSayGap(B, 'tm' + q.u + key, 120))
    radio(inc, q.cs, '這裡最多 ' + row.length + ' 組施展得開，本組先在旁邊待命，有人退出再接手。');
  return (row[i] || 0) * tacTeamJam(n, row.length);
}
/**
 * 共用進度往前推；做完回傳 true，並讓一起做的組待命。q.wk 換算成本組的秒數，進度條照舊用 q.wk／所需秒數
 * @param {any} inc @param {any} B @param {any} q @param {string} k @param {string} key @param {number} dt 已乘上本組效率的秒數
 * @param {number} need 本組單獨做要幾秒 @param {number} step 這一幀的秒數
 * @param {{ f?: number, c?: number, fld?: string, keep?: boolean }} [o] keep：做完時其他組自己會接下一步
 */
function tacTeamWk(inc, B, q, k, key, dt, need, step, o = {}) {
  const fld = o.fld || 'wk',
    w = tacTeamF(inc, B, q, k, key, dt / step / need, step, o.f, o.c),
    e = tacTeamAt(B, key);
  e.p += (dt * w) / need;
  q[fld] = e.p * need;
  if (e.p < 1 - 1e-9) return false;
  q[fld] = 0;
  B.tw.delete(key);
  for (const y of e.m) {
    if (y.q === q) continue;
    y.q[fld] = 0;
    if (!o.keep && y.q.task === q.task) y.q.task = 'idle';
  }
  return true;
}
/** 同一處的代號 @param {string} k @param {number} f @param {number} c */
const tacTeamKey = (k, f, c) => (TAC_TEAM_AS[k] || k) + ':' + f + ':' + c;

/** 走到的時候別組已經做完了 @type {Record<string, (B: any, cl: any, q: any) => any>} */
const TAC_TEAM_DONE = {
  shore: (B, cl) => cl.shore,
  locate: (B, cl) => cl.loc && !cl.hid,
  stab: (B, cl) => cl.stab,
  dike: (B, cl) => cl.dike,
  vent: (B, cl) => cl.v,
  brk: (B, cl) => cl.brk,
  vvent: (B, cl, q) => tacCel(B, B.F - 1, q.vc).vv,
  restrain: (B) => B.psych && B.psych.restrained,
  force: (B, cl, q) =>
    q.dto != null && !B.lk.has(tacDK(B, q.f, q.c, q.dto)) && !B.cd.has(tacDK(B, q.f, q.c, q.dto)) && !q.wk,
};
/** 到定點發現已經做完：待命，不重做一次 @param {any} inc @param {any} B @param {any} q @param {string} k @param {any} cl */
function tacTeamLate(inc, B, q, k, cl) {
  const fn = TAC_TEAM_DONE[k];
  if (!fn || !cl || !fn(B, cl, q)) return false;
  q.task = 'idle';
  q.wk = 0;
  q.dto = null;
  if (q.pc) radio(inc, q.cs, tacNm(B, q.f, q.c) + '的「' + TAC_TASK[k] + '」已經完成，不用再做，本組待命。');
  return true;
}

/** 從屋外對著窗戶或火點做的事，目標記在 lf、lc @type {Record<string, number>} */
const TAC_TEAM_OUT = { sky: 1, trans: 1, master: 1, ladder: 1 };
/** 已經派去這裡做同一件事的組（含還在路上的） @param {any} B @param {string} k @param {number} f @param {number} c @param {string | null} [side] */
function tacTeamOn(B, k, f, c, side) {
  const as = TAC_TEAM_AS[k] || k;
  return B.sq.filter((/** @type {any} */ q) => {
    // 搬運傷者（fch）是各帶各的人，不算在搜索的組數裡
    if (q.down || q.gone || q.fch || (TAC_TEAM_AS[q.task] || q.task) !== as) return false;
    if (side) return q.task === 'cover' ? q.cside === side : q.dside === side;
    return TAC_TEAM_OUT[q.task] ? q.lf === f && q.lc === c : q.tf === f && q.tc === c;
  });
}
/**
 * 派組前的提示：再派這幾組過去有沒有幫助
 * @param {any} B @param {any[]} qs 要派的組 @param {string} k @param {number} f @param {number} c @param {string | null} [side]
 * @returns {{ on: number, cap: number, full: boolean, tx: string } | null} 沒有要提醒的是 null
 */
function tacTeamHint(B, qs, k, f, c, side) {
  const row = tacTeamRow(B, k, f, c);
  if (!row || (side && k !== 'cover' && k !== 'force')) return null;
  const cap = row.length,
    on = tacTeamOn(B, k, f, c, side).filter((q) => !qs.includes(q)).length,
    m = Math.max(1, qs.length);
  if (!on && m < 2) return null;
  const was = on ? tacTeamSum(row, on) : 1,
    gain = tacTeamSum(row, on + m) / was - 1,
    full = on + m > cap;
  let tx;
  if (on >= cap) tx = '已有 ' + on + ' 組，再派沒有幫助';
  else if (full) tx = (on ? '已有 ' + on + ' 組，' : '') + '最多 ' + cap + ' 組有幫助';
  else
    tx = on
      ? '已有 ' + on + ' 組，再派快 ' + Math.round(gain * 100) + '%'
      : m + ' 組一起，速度 ' + (1 + gain).toFixed(1) + ' 倍';
  return { on, cap, full, tx };
}
