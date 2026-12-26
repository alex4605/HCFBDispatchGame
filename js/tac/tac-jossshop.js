// 金紙香燭店火警：店裡堆著成箱的鞭炮，火燒到就一箱一箱爆。先守在門外射水等它爆完，急著進去的小組會被炸傷
'use strict';

Object.assign(TACK, {
  jossshop: { f: [3, 4], lay: 'house', k: [1, 1], b: 0, ofF: 0, ofK: 'jossrm', vic: [1, 3], gas: 0.1 },
});
Object.assign(TAC_RK, {
  jossrm: { n: '金紙香燭店', fk: 1.55, sr: 1.4 },
  jossst: { n: '金紙倉庫', fk: 1.5, sr: 1.4 },
});
TAC_KINDS.jossshop = ['bed'];

/** 每隔幾秒爆一箱；門外射水時同時泡濕幾箱 */
const TAC_POP_T = 3.2;
const TAC_POP_WET = 1;

/** 一樓最大間是店面，次大間是金紙倉庫，樓上是住家；要在起火點決定之前呼叫 @param {any} inc @param {any} B @param {(f: number, c: number, k: string) => void} use */
function tacJossFloors(inc, B, use) {
  if (inc.k !== 'jossshop') return;
  const rooms = B.L.N.filter((/** @type {any} */ n) => n.ty === 'room' && !n.court && n.kind !== 'bath').sort(
    (/** @type {any} */ a, /** @type {any} */ b) => b.gw * b.gh - a.gw * a.gh,
  );
  rooms.forEach((/** @type {any} */ n, /** @type {number} */ i) => {
    use(B.bf, n.c, i > 1 ? 'store' : i ? 'jossst' : 'jossrm');
    for (let f = B.bf + 1; f < B.F; f++)
      if (n.kind === 'living') use(f, n.c, f === B.bf + 1 ? 'living' : 'bed');
      else if (n.kind === 'kitchen' && f > B.bf + 1) use(f, n.c, 'bed');
  });
  B.L.nm = '金紙香燭店';
  const n = 12 + Math.floor(rng() * 7);
  B.pop = { c: rooms[0].c, n, n0: n, st: 'run', t: 0, w: 0, hit: 0 };
}

/** 受困者都在樓上；要在受困者決定之後、tacSelfInit 之前呼叫 @param {any} inc @param {any} B */
function tacJossPost(inc, B) {
  if (inc.k !== 'jossshop' || !B.pop) return;
  const o = tacCel(B, B.of, B.oc);
  o.h = Math.max(o.h, 0.5);
  o.s = Math.max(o.s, 0.6);
  const up = B.cells.filter(
    (/** @type {any} */ y) => y.f > B.bf && y.ty === 'room' && /^(bed|living)$/.test(tacK(B, y.f, y.c)),
  );
  for (const x of B.cells) {
    if (x.f !== B.bf || !(x.vic > 0) || !up.length) continue;
    pick(up).vic += x.vic;
    x.vic = 0;
  }
  B.hint = -1;
  for (const x of B.cells) if (x.vic > 0 && B.hint < 0) B.hint = x.f;
  B.intro =
    '金紙香燭店火警：店裡有成箱的鞭炮，火燒到就一箱一箱爆。先守在門外射水，等它爆完再進店裡；樓上有住家，另一組架梯接人。';
}

/** 店裡還有鞭炮會爆 @param {any} B */
const tacPopOn = (B) => !!B.pop && B.pop.n > 0 && B.pop.st !== 'done';

/** 所有小組先守在門外射水 @param {any} inc @param {any} B */
function tacPopHold(inc, B) {
  const P = B.pop;
  if (!P || P.st !== 'run') return;
  P.st = 'hold';
  radio(inc, '指揮官', '店裡有鞭炮，全部先不要進店面！守在門外兩側，從門口和窗戶往裡面灌水。');
}

/** 守在門外時，要走進店面的小組停在門口等爆完 @param {any} B @param {any} q @param {number[] | null | undefined} ns */
const tacPopWait = (B, q, ns) =>
  !!ns &&
  tacPopOn(B) &&
  B.pop.st === 'hold' &&
  ns[0] === B.bf &&
  ns[1] === B.pop.c &&
  q.task !== 'exit' &&
  q.ty !== 'robot';

/** @param {any} inc @param {any} B @param {number} dt */
function tacPopStep(inc, B, dt) {
  const P = B.pop;
  if (!P || P.st === 'done') return;
  const x = tacCel(B, B.bf, P.c);
  P.w += dt;
  if (P.st === 'run' && P.w > 6 && (B.sop || !B.played)) tacPopHold(inc, B);
  if (P.n > 0) {
    // 還在爆：火一直被帶起來，壓不下去
    x.h = Math.max(x.h, 0.24);
    if ((P.t += dt) < TAC_POP_T) return;
    P.t = 0;
    P.n--;
    P.fx = B.t;
    x.h = Math.min(1, x.h + 0.06);
    if (P.n0 - P.n === 1) {
      radio(inc, '現場', '店裡的鞭炮開始爆了，碎屑一直往外噴！');
      tacEvt(inc, B, 'warn', '鞭炮爆炸', 0, [B.bf, P.c]);
    }
    if (P.st === 'hold') P.n = Math.max(0, P.n - TAC_POP_WET);
    else
      for (const q of B.sq)
        if (!q.down && q.f === B.bf && q.c === P.c && q.ty !== 'robot') {
          q.hp -= 0.16;
          if (!P.hit) {
            radio(inc, q.cs, '鞭炮在我們旁邊爆開，有人被炸到！');
            tacEvt(inc, B, 'danger', '小組被鞭炮炸傷', 1, [B.bf, P.c]);
          }
          P.hit++;
        }
    if (P.n > 0) return;
  }
  P.st = 'done';
  radio(inc, '現場', '沒有再爆了，店裡只剩金紙在燒，可以進去收。');
  tacEvt(inc, B, 'milestone', '鞭炮爆完');
}

/** 「下一步」 @param {any} B @returns {TacHow | null} */
function tacPopHow(B) {
  const P = B.pop;
  if (!tacPopOn(B)) return null;
  if (P.st === 'hold') {
    const nm = tacNm(B, B.bf, P.c);
    return {
      how:
        B.sq.some((/** @type {any} */ q) => q.task === 'trans' && q.lc === P.c) ||
        !B.sq.some((/** @type {any} */ q) => !q.down && !tacCan(B, q, 'trans', B.bf, P.c))
          ? '大家先守在門外，等店裡剩下的 ' + P.n + ' 箱鞭炮爆完再進去；有空的小組可以先救樓上的人'
          : '派幫浦組到' + nm + '「過渡射水」，等剩下的 ' + P.n + ' 箱鞭炮爆完再進去',
      f: B.bf,
      c: P.c,
    };
  }
  return { how: '店裡還有 ' + P.n + ' 箱鞭炮會爆：到「結構與設施」按「先守在門外射水」', f: B.bf, c: P.c };
}

/** @param {any} B */
function tacPopHTML(B) {
  const P = B.pop;
  if (!P) return '';
  return (
    '<div class="row"><span>店裡的鞭炮</span><span>' +
    (P.st === 'done' ? '都爆完了' : '還有 ' + P.n + ' 箱' + (P.st === 'hold' ? '，正在門外灌水' : '，進去會被炸傷')) +
    (P.st === 'run' ? ' <button data-tpop="1" title="小組不進店面，鞭炮泡濕得比較快">先守在門外射水</button>' : '') +
    '</span></div>'
  );
}

/** 鞭炮爆開的火花與紅色碎屑；位置用雜湊 @param {CanvasRenderingContext2D} g @param {any} B @param {number[]} r */
function tacPopDraw(g, B, r) {
  const P = B.pop,
    gone = P.n0 - P.n;
  g.save();
  // 地上的紅色碎屑，爆越多越多
  g.fillStyle = 'rgba(196,48,40,.75)';
  for (let i = 0; i < Math.min(70, gone * 6); i++)
    g.fillRect(r[0] + 6 + hsh(i, 41) * (r[2] - 14), r[1] + 6 + hsh(i, 42) * (r[3] - 14), 3, 1.6);
  const a = P.fx === undefined ? 9 : B.t - P.fx;
  if (a < 0.9 && gone) {
    const cx = r[0] + r[2] * (0.2 + 0.6 * hsh(gone, 43)),
      cy = r[1] + r[3] * (0.2 + 0.6 * hsh(gone, 44)),
      R = Math.min(r[2], r[3]) * (0.08 + a * 0.32);
    g.strokeStyle = 'rgba(255,214,110,' + (1 - a / 0.9).toFixed(2) + ')';
    g.lineWidth = 2.5;
    for (let i = 0; i < 12; i++) {
      const t = (i / 12) * TAU + hsh(gone, i);
      g.beginPath();
      g.moveTo(cx + Math.cos(t) * R * 0.45, cy + Math.sin(t) * R * 0.45);
      g.lineTo(cx + Math.cos(t) * R, cy + Math.sin(t) * R);
      g.stroke();
    }
  }
  g.restore();
}
