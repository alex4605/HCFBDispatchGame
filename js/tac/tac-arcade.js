// 騎樓機車連環火警：機車一台一台燒過去，煙往樓上灌，唯一的出口就在火場。先把旁邊的機車拉開，火才不會一直變大
'use strict';

Object.assign(TACK, {
  arcadefire: { f: [4, 5], lay: 'house', k: [1, 1], b: 0, ofF: 0, ofK: 'arcade', vic: [2, 4], gas: 0.1 },
});
Object.assign(TAC_RK, { arcade: { n: '騎樓機車停放區', fk: 1.5, sr: 1.3 } });
TAC_KINDS.arcadefire = ['bed'];

/** 拉開要幾秒、每隔幾秒多燒一台 */
const TAC_MROW_T = { pull: 7, next: 5 };

/** 一樓最大間是騎樓，其餘是關著的店面，樓上是住家；要在起火點決定之前呼叫 @param {any} inc @param {any} B @param {(f: number, c: number, k: string) => void} use */
function tacArcadeFloors(inc, B, use) {
  if (inc.k !== 'arcadefire') return;
  const rooms = B.L.N.filter((/** @type {any} */ n) => n.ty === 'room' && !n.court && n.kind !== 'bath').sort(
    (/** @type {any} */ a, /** @type {any} */ b) => b.gw * b.gh - a.gw * a.gh,
  );
  rooms.forEach((/** @type {any} */ n, /** @type {number} */ i) => {
    use(B.bf, n.c, i > 1 ? 'store' : i ? 'shop' : 'arcade');
    for (let f = B.bf + 1; f < B.F; f++)
      if (n.kind === 'living') use(f, n.c, f === B.bf + 1 ? 'living' : 'bed');
      else if (n.kind === 'kitchen' && f > B.bf + 1) use(f, n.c, 'bed');
  });
  B.L.nm = '騎樓與樓上住家';
  B.mrow = { c: rooms[0].c, n: 9 + Math.floor(rng() * 6), hot: 2, st: 'run', t: 0, w: 0 };
}

/** 煙已經往樓梯間灌，受困者都在樓上；要在受困者決定之後、tacSelfInit 之前呼叫 @param {any} inc @param {any} B */
function tacArcadePost(inc, B) {
  if (inc.k !== 'arcadefire' || !B.mrow) return;
  const o = tacCel(B, B.of, B.oc);
  o.h = Math.max(o.h, 0.6);
  o.s = Math.max(o.s, 0.7);
  for (const x of B.cells) if (x.ty === 'stair' || (x.ty === 'hall' && x.f === B.of)) x.s = Math.max(x.s, 0.35);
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
    '騎樓機車連環火警：機車一台接一台燒，煙往樓上灌，樓梯出口就在火場旁邊。先把旁邊還沒燒的機車拉開，一組射水，另一組架梯從窗戶接人。';
}

/** 把還沒燒到的機車拉開 @param {any} inc @param {any} B */
function tacMrowPull(inc, B) {
  const M = B.mrow;
  if (!M || M.st !== 'run') return;
  M.st = 'pull';
  M.t = TAC_MROW_T.pull;
  radio(inc, '指揮官', '警察和鄰居幫忙，把旁邊還沒燒到的機車拉開，空出一段距離！');
}

/** 燒到第六台：火舌捲進旁邊的店面，樓梯間的煙也更濃 @param {any} inc @param {any} B */
function tacMrowJump(inc, B) {
  const s = B.cells.find((/** @type {any} */ y) => y.f === B.bf && tacK(B, y.f, y.c) === 'shop');
  for (const y of B.cells) if (y.ty === 'stair') y.s = Math.max(y.s, 0.7);
  if (!s || s.h > 0.2 || s.wet) return;
  s.h = 0.35;
  s.s = Math.max(s.s, 0.5);
  radio(inc, '現場', '火舌捲進旁邊的店面了，' + tacNm(B, s.f, s.c) + '也燒起來了！');
  tacEvt(inc, B, 'warn', '機車的火燒進店面', 0, [s.f, s.c]);
}

/** @param {any} inc @param {any} B @param {number} dt */
function tacMrowStep(inc, B, dt) {
  const M = B.mrow;
  if (!M || M.st === 'done') return;
  const x = tacCel(B, B.bf, M.c);
  M.w += dt;
  if (M.st === 'run' && M.w > 5 && (B.sop || !B.played)) tacMrowPull(inc, B);
  if (x.h < 0.04) {
    M.st = 'done';
    return;
  }
  // 火還大的時候才會燒到下一台；每多一台，火勢就往上加
  if (x.h > 0.2 && M.hot < M.n && (M.nx = (M.nx || 0) + dt) >= TAC_MROW_T.next) {
    M.nx = 0;
    M.hot++;
    x.h = Math.min(1, x.h + 0.13);
    x.fu = Math.min(1.2, (x.fu || 0) + 0.06);
    if (M.hot === 5) radio(inc, '現場', '已經燒到第五台了，油箱一個接一個在噴火！');
    if (M.hot === 6) tacMrowJump(inc, B);
    if (M.hot === M.n) {
      radio(inc, '現場', '整排 ' + M.n + ' 台機車都燒起來了！');
      tacEvt(inc, B, 'warn', '整排機車都燒起來', 0, [B.bf, M.c]);
    }
  }
  if (M.st !== 'pull' || (M.t -= dt) > 0) return;
  M.st = 'done';
  radio(
    inc,
    '現場',
    M.hot < M.n
      ? '機車拉開了，保住 ' + (M.n - M.hot) + ' 台，火不會再往旁邊燒了。'
      : '來不及了，整排機車都已經燒起來。',
  );
  if (M.hot < M.n) tacEvt(inc, B, 'milestone', '機車拉開，火不再往旁邊燒');
}

/** 「下一步」 @param {any} B @returns {TacHow | null} */
function tacMrowHow(B) {
  const M = B.mrow;
  if (!M || M.st !== 'run' || M.hot >= M.n) return null;
  return {
    how: '機車一台接一台在燒（' + M.hot + '／' + M.n + ' 台）：到「結構與設施」按「拉開旁邊的機車」',
    f: B.bf,
    c: M.c,
  };
}

/** @param {any} B */
function tacMrowHTML(B) {
  const M = B.mrow;
  if (!M) return '';
  return (
    '<div class="row"><span>騎樓機車</span><span>燒了 ' +
    M.hot +
    '／' +
    M.n +
    ' 台' +
    (M.st === 'pull' ? '，正在拉開（' + Math.ceil(M.t) + ' 秒）' : M.st === 'done' ? '，不會再增加' : '') +
    (M.st === 'run' && M.hot < M.n
      ? ' <button data-tmrow="1" title="約 7 秒；沒拉開每 5 秒會多燒一台">拉開旁邊的機車</button>'
      : '') +
    '</span></div>'
  );
}

/** 騎樓停的一排機車（俯視）：燒到的變黑帶火，拉開後中間空一段 @param {CanvasRenderingContext2D} g @param {any} B @param {number[]} r */
function tacMrowDraw(g, B, r) {
  const M = B.mrow,
    hz = r[2] >= r[3],
    len = (hz ? r[2] : r[3]) - 16,
    dp = hz ? r[3] : r[2],
    gap = M.st === 'done' && M.hot < M.n ? len * 0.12 : 0,
    st = (len - gap) / M.n,
    ml = Math.min(dp * 0.4, st * 2.6);
  for (let i = 0; i < M.n; i++) {
    const a = 8 + st * (i + 0.5) + (i >= M.hot ? gap : 0),
      b = dp * 0.5,
      x = r[0] + (hz ? a : b),
      y = r[1] + (hz ? b : a),
      burn = i < M.hot;
    g.save();
    g.translate(x, y);
    if (!hz) g.rotate(Math.PI / 2);
    g.fillStyle = burn ? '#17130f' : ['#8c3b32', '#3d5a7d', '#6f7479', '#c9b458'][(i * 3) % 4];
    g.beginPath();
    g.ellipse(0, 0, st * 0.24, ml * 0.4, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#101112';
    g.fillRect(-st * 0.08, -ml * 0.55, st * 0.16, ml * 0.24);
    g.fillRect(-st * 0.08, ml * 0.31, st * 0.16, ml * 0.24);
    g.fillRect(-st * 0.32, -ml * 0.28, st * 0.64, ml * 0.06);
    g.restore();
  }
}
