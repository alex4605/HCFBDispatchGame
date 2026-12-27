// 機艙冒煙返航：飛機停在跑道上，旅客用滑梯（快、會扭傷）或接駁梯（慢、煙裡待比較久）離開；
// 火滅了行動電源還會再燒，要有人進客艙把它放進水桶
'use strict';

Object.assign(TACK, {
  cabinsmoke: { f: [1, 1], lay: 'yard', yard: 'ramp', k: [3, 3], b: 0, out: 1, sc: 'cabin' },
});

/** @param {any} _inc @param {any} B @param {Function} put */
function tacCabinInit(_inc, B, put) {
  tacRampSides(B, '草坪');
  const fs = B.L.N.filter((/** @type {any} */ n) => n.kind === 'fuse'),
    o = pick(fs),
    x = tacCel(B, 0, o.c);
  for (const n of fs) {
    // 客艙要逐排看過：有人可能昏倒在廁所裡
    const y = tacCel(B, 0, n.c);
    y.sl = 0;
    y.srch = 0;
    y.s = n === o ? 0.6 : 0.35;
  }
  x.h = 0.2;
  x.li = 1;
  B.of = 0;
  B.oc = o.c;
  B.hint = 0;
  // pb：0 還在座位上、2 已放進水桶
  B.cabin = { c: o.c, w: 0, pb: 0, bt: 0, rt: 0, row: tacRint(8, 32), re: 0, P: airPax(tacRint(96, 178)) };
  if (rng() < 0.4) {
    const y = tacCel(B, 0, pick(fs).c);
    put(0, y.c, 1, 0.6);
    y.vic--;
    y.hid++;
    B.cabin.faint = 1;
  }
  B.sc.brief =
    '機艙冒煙返航：第 ' +
    B.cabin.row +
    ' 排的行動電源起火，' +
    tacNm(B, 0, o.c) +
    '還在冒煙，機上有 ' +
    B.cabin.P.n +
    ' 位旅客。先決定怎麼下機：滑梯快但會有人扭傷，接駁梯不會跌倒但要在煙裡多等。火滅了之後行動電源還會再燒，要派人把它放進水桶。';
  return true;
}
/** @param {any} inc @param {any} B @param {string} k */
function tacCabinDo(inc, B, k) {
  const P = B.cabin.P;
  if (!P.n || P.way === 'slide' || P.way === k || !/^(slide|stairs)$/.test(k)) return;
  P.way = k;
  P.t = 0;
  radio(
    inc,
    '指揮官',
    k === 'slide'
      ? '請機長放逃生滑梯，旅客不要拿行李，滑下來就往上風處走。'
      : '請地勤開接駁梯過來，組員打開艙門排煙，旅客摀住口鼻排隊下機。',
  );
}
/** 客艙裡有旅客嗆倒 @param {any} inc @param {any} B @param {string} say */
function tacCabinChoke(inc, B, say) {
  const G = B.cabin;
  if (G.P.hurt >= 4 || G.P.n <= 0) return;
  G.P.n--;
  G.P.hurt++;
  airChoke(B, 0, G.c);
  radio(inc, '空服員', say);
  tacEvt(inc, B, 'danger', '客艙有旅客嗆傷', 1, [0, G.c]);
}
/** @param {any} inc @param {any} B @param {number} dt */
function tacCabinStep(inc, B, dt) {
  const G = B.cabin,
    P = G.P,
    x = tacCel(B, 0, G.c),
    burn = x.h > 0.04;
  G.w += dt;
  if (airSop(B) && !P.way && G.w > 6) tacCabinDo(inc, B, 'slide');
  if (P.n > 0) {
    if (P.way === 'slide') airPaxGo(P, { pre: 3, per: 0.1, hurt: 28 }, dt, () => airSprain(inc, B));
    else if (P.way === 'stairs') airPaxGo(P, { pre: 11, per: 0.2, hurt: 0 }, dt, () => {});
    if (!P.n) airPaxSay(inc, B, P);
    else if (P.way !== 'slide' && x.s > 0.2 && (G.k = (G.k || 0) + dt) >= 13) {
      G.k = 0;
      tacCabinChoke(
        inc,
        B,
        P.way ? '客艙煙很濃，還在排隊的旅客有人嗆倒了！' : '客艙都是煙，有旅客倒下來了，到底要不要放滑梯？',
      );
    }
  }
  if (G.pb === 2) return;
  const q = B.sq.find((/** @type {any} */ s) => !s.down && s.f === 0 && s.c === G.c && !/^(ems|med)$/.test(s.ty));
  if (burn) return;
  if (q) {
    G.bt += dt;
    if (G.bt >= 4) {
      G.pb = 2;
      x.li = 0;
      radio(inc, q.cs, '第 ' + G.row + ' 排找到行動電源，已經放進水桶帶下飛機。');
      tacEvt(inc, B, 'milestone', '行動電源放進水桶');
    }
    return;
  }
  // 沒有人處理：電池裡還在反應，過一陣子又燒起來
  G.rt += dt;
  if (G.rt >= 26 && G.re < 3) {
    G.rt = 0;
    G.re++;
    x.h = 0.16;
    x.fu = Math.max(x.fu, 0.4);
    x.s = Math.max(x.s, 0.5);
    radio(inc, '安全官', '第 ' + G.row + ' 排又冒火了，行動電源還在燒！');
    tacEvt(inc, B, 'danger', '行動電源復燃', 1, [0, G.c]);
  }
  if (!airSop(B) || (G.ai = (G.ai || 0) - dt) > 0) return;
  G.ai = 5;
  if (B.sq.some((/** @type {any} */ s) => !s.down && s.tf === 0 && s.tc === G.c && s.task !== 'idle')) return;
  const s = B.sq.find(
    (/** @type {any} */ z) =>
      !z.down && (z.ty === 'resc' || z.ty === 'pump') && (z.task === 'idle' || z.task === 'hold'),
  );
  if (s) tacOrder(inc, s, x.sl < 1 ? 'search' : 'move', 0, G.c, 1);
}
/** @param {any} B @param {boolean} [fire] @returns {TacHow | null} */
function tacCabinHow(B, fire) {
  const G = B.cabin,
    P = G.P,
    at = { f: 0, c: G.c },
    nm = tacNm(B, 0, G.c);
  if (P.n && !P.way)
    return {
      how: '客艙有煙，' + P.n + ' 位旅客還在機上：到「結構與設施」按「放滑梯」；沒有火、煙不濃時才等「接駁梯下機」',
      ...at,
    };
  if (fire || (G.pb === 2 && !P.n)) return null;
  if (tacCel(B, 0, G.c).h > 0.04) return { how: '先把' + nm + '的火滅掉，才能處理行動電源', ...at };
  if (G.pb === 2) return null;
  if (B.sq.some((/** @type {any} */ q) => !q.down && q.f === 0 && q.c === G.c))
    return { how: '小組正在第 ' + G.row + ' 排找行動電源，再幾秒就好', ...at };
  return {
    how:
      '行動電源在第 ' +
      G.row +
      ' 排，不處理會再燒：派一組到' +
      nm +
      '「' +
      tacBN(B, tacCel(B, 0, G.c).sl < 1 ? 'search' : 'move') +
      '」，到了就會放進水桶',
    ...at,
  };
}
/** @param {any} B */
function tacCabinHTML(B) {
  const G = B.cabin,
    P = G.P;
  return (
    airRow(
      '行動電源',
      G.pb === 2
        ? '<b style="color:var(--grn)">已放進水桶</b>'
        : '第 ' + G.row + ' 排，還沒處理' + (G.re ? '（復燃 ' + G.re + ' 次）' : ''),
    ) +
    airPaxRow(P, { stairs: '正在走接駁梯', slide: '正在用滑梯' }) +
    (P.n && P.way !== 'slide'
      ? airRow(
          '怎麼下機',
          airBtn('slide', '放滑梯', '最快，但會有人扭傷', 0) +
            airBtn('stairs', '接駁梯下機', '約 11 秒後才開始走，煙濃時會有人嗆傷', P.way === 'stairs'),
        )
      : '')
  );
}

registerTacScenario({
  id: 'aircabin',
  priority: 45,
  init: (inc, B, T, put) => (T.sc === 'cabin' ? tacCabinInit(inc, B, put) : false),
  readyDone: (B) => !B.cabin || (B.cabin.pb === 2 && !B.cabin.P.n),
  civ: (_inc, B, k) =>
    B.cabin
      ? {
          who: B.cabin.P.n ? '機上還有 ' + B.cabin.P.n + ' 位旅客！' : '旅客都下來了，' + (B.cabin.faint ? '好像有一位剛剛去廁所。' : '組員正在點名。'), // prettier-ignore
          fire: '是第 ' + B.cabin.row + ' 排的行動電源，我們用滅火器噴過，還是一直冒煙。',
          gas: '是塑膠和電池燒焦的味道，很嗆。',
          lock: '艙門都可以開，滑梯也準備好了。',
          layout: '前後都有艙門，第 ' + B.cabin.row + ' 排在' + tacNm(B, 0, B.cabin.c) + '。',
        }[k]
      : undefined,
  done: (B) => (B.cabin ? '旅客撤離、行動電源已處理' : ''),
});
