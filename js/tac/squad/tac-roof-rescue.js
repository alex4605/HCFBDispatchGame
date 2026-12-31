// 上屋頂：避難民眾站在屋頂的哪裡、雲梯靠在哪一段屋頂邊緣、消防員上去把人帶到梯邊再帶下來
// 小組由頂樓樓梯間經屋頂出入口上去（出入口跟著打開，樓梯間的煙往上排）；B.roofV 是還在屋頂上的人數
'use strict';

/** 雲梯上的隊員：上屋頂、把人帶到梯邊、帶下梯各要幾秒（模擬秒） */
const TAC_RF_T = { look: 4, go: 4, back: 4, down: 4 };
/** 小組在屋頂上看一輪、把人整隊帶走要幾秒 */
const TAC_RF_LOOK = 5;

/** 這一格靠著建物的哪幾側 @param {any} B @param {any} n */
const tacRoofSides = (B, n) => ({
  w: n.gx < 0.05,
  n: n.gy < 0.05,
  e: n.gx + n.gw > B.L.GW - 0.05,
  s: n.gy + n.gh > B.L.GH - 0.05,
});

/** 避難民眾站的那一格：離樓梯間遠、雲梯車靠得到的邊緣優先，不站在機組、光電板與缺口上 @param {any} B @returns {number} */
function tacRoofSpot(B) {
  if (B.roofC !== undefined && !tacGone(B, B.F, B.roofC)) return B.roofC;
  const st = tacNearStair(B, B.F - 1, 0),
    walk = B.L.N.filter(
      (/** @type {any} */ n) => B.rfCells[n.c] && n.ty !== 'stair' && !n.court && !tacGone(B, B.F, n.c),
    ),
    val = (/** @type {any} */ n) => {
      const e = /** @type {any} */ (tacRoofSides(B, n)),
        on = TAC_SIDES.filter((s) => e[s]);
      return (
        (B.rfCells[n.c].rfKind === 'open' ? 20 : 0) +
        (on.some((s) => B.sd[s] && B.sd[s].road) ? 8 : on.length ? 3 : 0) +
        Math.min(5, tacGd(B, st, n.c))
      );
    };
  B.roofC = walk.length ? walk.reduce((/** @type {any} */ a, /** @type {any} */ n) => (val(n) > val(a) ? n : a)).c : st;
  return B.roofC;
}

/** 民眾站的位置（平面座標，格） @param {any} B @returns {number[]} */
function tacRoofAt(B) {
  const n = B.L.N[tacRoofSpot(B)];
  return [n.gx + n.gw / 2, n.gy + n.gh / 2];
}
/** 雲梯搭在屋頂邊緣的哪一點：那一側離民眾最近的地方 @param {any} B @param {string} side @returns {number[]} */
function tacRoofEdge(B, side) {
  const [x, y] = tacRoofAt(B),
    { GW, GH } = B.L,
    cl = (/** @type {number} */ v, /** @type {number} */ m) => Math.max(0.3, Math.min(m - 0.3, v));
  return side === 'n'
    ? [cl(x, GW), 0]
    : side === 's'
      ? [cl(x, GW), GH]
      : side === 'w'
        ? [0, cl(y, GH)]
        : [GW, cl(y, GH)];
}

/** 正由雲梯帶下來的人數 @param {any} B */
const tacRoofBusy = (B) =>
  B.sq.reduce((/** @type {number} */ a, /** @type {any} */ q) => a + (q.task === 'roofres' && q.rf ? q.rf.n : 0), 0);
/** 有沒有雲梯已經搭上屋頂在接人 @param {any} B */
const tacRoofLad = (B) =>
  B.sq.some((/** @type {any} */ q) => q.ty === 'ladder' && q.task === 'roofres' && q.ext >= 1 && !q.down);

/** 第一次上到屋頂：打開出入口、回報看到幾個人 @param {any} inc @param {any} B @param {any} q @param {string} how */
function tacRoofFound(inc, B, q, how) {
  if (!B.roof) {
    B.roof = 1;
    radio(inc, q.cs, '屋頂出入口已打開' + (tacNoFire(B) ? '。' : '，樓梯間的煙往上排出。'));
  }
  if (B.roofS) return;
  B.roofS = 1;
  radio(inc, q.cs, how + (B.roofV ? '發現避難民眾 ' + B.roofV + ' 名。' : '屋頂沒有人。'));
}

/** 雲梯組：梯子搭上屋頂邊緣，隊員上去把人一批批帶下來 @param {any} inc @param {any} B @param {any} q @param {number} dt */
function tacRoofLadder(inc, B, q, dt) {
  const R = q.rf || (q.rf = { ph: 'look', t: 0, n: 0 });
  // 屋頂上有小組幫忙整隊、扶到梯邊就比較快
  const help = B.sq.some((/** @type {any} */ o) => o.f === B.F && o.task === 'roofres' && !o.down);
  R.t += dt * (help && R.ph !== 'down' ? 1.8 : 1);
  if (R.t < TAC_RF_T[/** @type {'look'} */ (R.ph)]) return;
  R.t = 0;
  if (R.ph === 'look') {
    tacRoofFound(inc, B, q, '雲梯搭上' + TAC_SDN[q.lside] + '側屋頂邊緣，隊員登上屋頂，');
    R.ph = 'go';
  } else if (R.ph === 'go') {
    const walk = (B.roofH === undefined ? 1 : B.roofH) >= 0.55;
    R.n = Math.min(walk ? 2 : 1, B.roofV - tacRoofBusy(B));
    if (R.n > 0) R.ph = 'back';
  } else if (R.ph === 'back') R.ph = 'down';
  else {
    const amb = (B.roofH === undefined ? 1 : B.roofH) >= 0.55;
    for (let i = Math.min(R.n, B.roofV); i > 0; i--) {
      B.roofV--;
      tacPatient(inc, B, B.roofH, q.cs + ' 由雲梯自屋頂', 0, amb ? { walk: 1 } : null);
    }
    R.n = 0;
    R.ph = 'go';
  }
  if (!B.roofV || (R.ph === 'go' && !(B.roofV - tacRoofBusy(B) > 0))) {
    q.rf = null;
    q.task = 'idle';
  }
}

/** 小組走到屋頂上：看一輪；雲梯在接人就幫忙帶到梯邊，否則帶著人由樓梯下去 @param {any} inc @param {any} B @param {any} q @param {any} _cl @param {number} dt */
function tacInRoofRes(inc, B, q, _cl, dt) {
  q.wk += dt;
  if (q.wk < TAC_RF_LOOK) return;
  q.wk = 0;
  tacRoofFound(inc, B, q, '已登上屋頂，');
  const left = B.roofV - tacRoofBusy(B);
  if (B.roofV > 0 && tacRoofLad(B)) {
    if (!q.rfH) radio(inc, q.cs, '雲梯已就位，協助民眾到梯邊，由雲梯帶下去。');
    q.rfH = 1;
    return;
  }
  q.rfH = 0;
  if (left <= 0) {
    q.task = 'idle';
    return;
  }
  const take = Math.min(left, q.n >= 4 ? 2 : 1),
    amb = (B.roofH === undefined ? 1 : B.roofH) >= 0.55;
  B.roofV -= take;
  q.pk = Array.from({ length: take }, (_, i) => [B.F, 0, B.roofV + i, '', 0]);
  q.carry = take;
  q.cbed = 0;
  q.cvh = B.roofH;
  tacInCarryOut(q, amb, false);
  radio(inc, q.cs, '自屋頂' + (amb ? '徒步引導可行動民眾 ' : '搬運民眾 ') + take + ' 名，由屋頂出入口下樓' + (amb ? '（優先走無煙路線）' : '') + '。'); // prettier-ignore
}

/** 畫屋頂上的民眾，以及正在帶人的雲梯隊員 @param {any} g @param {any} B @param {any} G @param {number} T */
function tacRoofPeople(g, B, G, T) {
  if (!(B.roofV > 0)) return;
  const t = G.t,
    P = (/** @type {number[]} */ p) => [G.bx + p[0] * t, G.by + p[1] * t],
    at = P(tacRoofAt(B)),
    say = (/** @type {string} */ s, /** @type {string} */ col, /** @type {number} */ dy) => {
      g.fillStyle = col;
      g.font = '600 ' + 11 * tacCardK() + 'px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillText(s, at[0], at[1] + dy);
    };
  if (!B.roofS) {
    say('通報：有民眾逃往屋頂（尚未確認）', '#e9a13b', 6);
    return;
  }
  const vic = (
    /** @type {number} */ x,
    /** @type {number} */ y,
    /** @type {number} */ k,
    /** @type {number} */ a,
    /** @type {number} */ wave,
  ) => tacVicDraw(g, x, y, tacPR(t), a, { pose: 'stand', wave, ...tacWho(B, [B.F, 0, k, '', 0]), T });
  const wait = B.roofV - tacRoofBusy(B);
  for (let k = 0; k < wait; k++) vic(at[0] + Math.cos(k * 1.3) * t * 0.22, at[1] + Math.sin(k * 1.3) * t * 0.22, k, k * 1.3, 1); // prettier-ignore
  for (const q of B.sq) {
    if (q.ty !== 'ladder' || q.task !== 'roofres' || !q.rf || !(q.ext >= 1)) continue;
    const R = q.rf,
      e = P(tacRoofEdge(B, q.lside)),
      u = Math.min(1, R.t / TAC_RF_T[/** @type {'go'} */ (R.ph)]),
      k = R.ph === 'go' ? u : R.ph === 'back' ? 1 - u : R.ph === 'look' ? u * 0.3 : 0,
      // 留一步的距離，不和民眾疊在一起
      far = Math.max(0, 1 - (t * 0.3) / Math.max(1, Math.hypot(at[0] - e[0], at[1] - e[1]))),
      x = e[0] + (at[0] - e[0]) * k * far,
      y = e[1] + (at[1] - e[1]) * k * far,
      a = Math.atan2(at[1] - e[1], at[0] - e[0]) + (R.ph === 'back' || R.ph === 'down' ? Math.PI : 0),
      pr = tacPR(t);
    // 下梯時人在梯子上，不畫在屋頂
    if (R.ph !== 'down')
      for (let i = 0; i < R.n; i++) vic(x - Math.cos(a) * pr * (2.4 + i * 2.2), y - Math.sin(a) * pr * (2.4 + i * 2.2), wait + i, a, 0); // prettier-ignore
    if (R.ph !== 'down')
      tacMan(g, x, y, pr, '#e9a13b', a, { role: 'fire', step: R.ph === 'go' || R.ph === 'back' ? Math.sin(T * 9) : 0 });
    tacMan(g, e[0] - Math.cos(a) * 3, e[1] - Math.sin(a) * 3, pr, '#e9a13b', a, { role: 'fire', step: 0 });
  }
  if (wait > 0) say('屋頂避難 ' + wait + ' 名', '#ff5a4a', -t * 0.32);
}
