// 船舶火警的海上射水：海巡巡防艇在外海側，不射水、冷卻船殼或對火射水，由現場指揮官跟海巡協調
// 對火射水能壓外海側的火，但會把煙熱往碼頭側推（船上人員與碼頭上的車組都會受影響），水也全留在船上
'use strict';

/** 三種方式各抵幾條水線的水量 */
const SHIP_CG_WATER = { hold: 0, cool: 0.12, fire: 1.7 };
const SHIP_CG_M = {
  hold: { n: '不射水', d: '只在外海側警戒，準備撈人' },
  cool: { n: '冷卻船殼', d: '水打在船殼外面，減慢鋼板導熱，大多流回海裡' },
  fire: { n: '對火射水', d: '壓外海側的火很快，但煙熱會往碼頭推，水都留在船上' },
};
const SHIP_CG_ASK = 28; // 問了之後多久沒回答，艇長自己決定

/** 主甲板以上的火勢 @param {any} B */
const tacShipUp = (B) => B.cells.reduce((s, x) => s + (x.f >= B.bf ? x.h : 0), 0);
/** 還有看得到的火 @param {any} B */
const tacShipLit = (B) => B.cells.some((x) => x.h >= 0.04);
/** 船上有沒有消防人員 @param {any} B */
const tacShipOn = (B) => B.sq.filter((q) => tacIn(q) && !q.down && q.ty !== 'robot').length;
/** 照規矩該怎麼射：船上有人或快歪了就不對火射水 @param {any} B */
function tacShipCgBest(B) {
  const sh = B.ship;
  if (sh.wt > 0.6 || !tacShipLit(B)) return 'hold';
  if (tacShipOn(B) || B.cells.some((x) => x.vic > 0))
    return tacShipUp(B) > 0.2 || B.cells.some((x) => x.h > 0.4) ? 'cool' : 'hold';
  return tacShipUp(B) > 1.2 && sh.wt < 0.4 ? 'fire' : B.cells.some((x) => x.h > 0.3) ? 'cool' : 'hold';
}
/** 沒人回答、默契又不夠時艇長怎麼打：看得到火就打，看不到（在水線下）只冷卻船殼；船歪得厲害就停，抽掉一半水才再開 @param {any} B */
function tacShipCgOwn(B) {
  const sh = B.ship,
    c = sh.cg,
    raw = syncVal('cga') < 40;
  c.tip = sh.wt > (raw ? 0.75 : 0.6) || (c.tip && sh.wt > 0.38) ? 1 : 0;
  if (c.tip) return 'hold';
  return raw && tacShipUp(B) > 0.08 ? 'fire' : 'cool';
}
/** 換射水方式；by：ply 指揮官指定、ai 戰術 AI、cg 艇長自己決定 @param {any} inc @param {any} B @param {string} m @param {string} by */
function tacShipCgSet(inc, B, m, by) {
  const sh = B.ship,
    c = sh.cg;
  if (!c.here || sh.sunk) return false;
  if (sh.nb && sh.nb.by === 'cg' && !sh.nb.gone) {
    if (by === 'ply') msg = '巡防艇正在拖船，拖開之後才能射水';
    return false;
  }
  c.by = by;
  c.ask = 0;
  if (m !== 'fire') c.win = 0;
  if (c.m === m) return true;
  c.m = m;
  c.jet = 0;
  if (m === 'fire') c.warnT = 5;
  radio(
    inc,
    by === 'cg' ? '海巡' : '現場',
    (by === 'cg' ? '沒收到指示，艇長決定' : '請海巡') +
      { hold: '停止射水，在外海側警戒。', cool: '冷卻船殼，不要打進船艙。', fire: '對火射水。' }[m] +
      (m === 'fire' ? (by === 'cg' ? '岸上注意煙！' : '碼頭人員退後、戴好面罩。') : ''),
  );
  tacEvt(
    inc,
    B,
    m === 'fire' && tacShipOn(B) ? 'warn' : 'milestone',
    '海巡' + SHIP_CG_M[m].n + (by === 'cg' ? '（自行決定）' : ''),
  );
  return true;
}
/** 巡防艇到場：交船員名冊、問要不要射水 @param {any} inc @param {any} B */
function tacShipCgArrive(inc, B) {
  const sh = B.ship,
    c = sh.cg;
  c.here = 1;
  if (inc.cgaM) tacShipCgSet(inc, B, inc.cgaM, 'ply'); // 大地圖上已經指定過
  c.ask = inc.cgaM ? 0 : SHIP_CG_ASK * (syncVal('cga') < 40 ? 0.55 : 1);
  c.t0 = S.t;
  const L = B.cells.filter((x) => x.vic > 0 && !x.rep);
  for (const x of L) if (rng() < 0.85) x.rep = 1;
  radio(
    inc,
    '海巡',
    '船員名冊 ' +
      sh.crew.n +
      ' 名、' +
      sh.crew.nat +
      '籍 ' +
      sh.crew.fr +
      ' 名，' +
      (sh.miss
        ? '岸上點到 ' +
          sh.ashore +
          ' 名。' +
          (L.some((x) => x.rep)
            ? '沒下船的床位在' + [...new Set(L.filter((x) => x.rep).map((x) => tacNm(B, x.f, x.c)))].join('、') + '。'
            : '')
        : '岸上都點到了。') +
      (inc.cgaM ? '' : '要不要從海上射水，請指示。'),
  );
  tacEvt(inc, B, 'milestone', '海巡巡防艇就位');
  if (!inc.cgaM && tacShipCgDecide(inc, B)) c.ask = 40; // 等決策，艇長不搶先
}
/** 親自指揮時：海巡到場就問要不要射水，不必自己去側欄找 @param {any} inc @param {any} B */
function tacShipCgDecide(inc, B) {
  const on = tacShipOn(B),
    K = ['cool', 'hold', 'fire'],
    nb = tacShipRaftOn(B) && !B.ship.nb.by ? B.ship.nb : null,
    /** @type {any[][]} */
    opts = [
      ['冷卻船殼', '減慢鋼板把熱往上傳，水大多流回海裡'],
      ['先不射水', '在外海側警戒、準備撈人'],
      ['對火射水', '外海側的火退得快；煙熱會往碼頭側' + (on ? '和船上的人' : '') + '推，水都留在船上'],
    ].map(([n, d], i) => [n, d, (/** @type {any} */ a, /** @type {any} */ b) => tacShipCgSet(a, b, K[i], 'ply')]);
  if (nb)
    opts.push([
      '先拖開隔壁漁船',
      '拖的時候不能射水，拖完再決定' + (nb.h > 0.2 ? '；它的船殼已經在發燙' : ''),
      (/** @type {any} */ a, /** @type {any} */ b) => tacShipTow(a, b, 'cg'),
    ]);
  return tacDecide(
    inc,
    B,
    'shipcg',
    '海巡到了，要不要從海上射水？',
    (on ? '船上現在有 ' + on + ' 組消防員。' : '船上現在沒有消防員。') + '之後隨時可以在側欄改。',
    opts,
    nb && nb.h > 0.2 ? 3 : K.indexOf(tacShipCgBest(B)),
  );
}
/** 對火射水時的效果：外海側降溫，煙熱推到碼頭側 @param {any} inc @param {any} B @param {number} dt */
function tacShipCgFire(inc, B, dt) {
  const sh = B.ship,
    c = sh.cg,
    N = B.L.N;
  let push = 0;
  for (let f = B.bf; f < B.F; f++) {
    let hot = 0;
    for (const n of N) {
      const x = tacCel(B, f, n.c);
      if (x.h < 0.02) continue;
      hot += x.h;
      if (n.edge.includes(sh.sea)) x.h = Math.max(0, x.h - dt * 0.03 * c.jet);
      else if (n.ty === 'hall') x.h = Math.max(0, x.h - dt * 0.012 * c.jet);
    }
    const k = Math.min(1, hot * 0.6) * c.jet;
    push = Math.max(push, k);
    if (k < 0.05) continue;
    for (const n of N) {
      if (n.edge.includes(sh.sea) && !n.edge.includes(sh.quay)) continue;
      const x = tacCel(B, f, n.c);
      if (x.k === 'deck') continue;
      x.s = Math.min(1, x.s + dt * 0.05 * k);
      x.gh = Math.min(0.85, (x.gh || 0) + dt * 0.055 * k);
      if (x.fu > 0 && n.ty === 'room') x.h = Math.min(1, x.h + dt * 0.003 * k);
    }
  }
  if (push > 0.1 && tacShipOn(B)) {
    c.pushT = (c.pushT || 0) + dt;
    c.warnT = (c.warnT || 0) - dt;
    if (c.warnT <= 0) {
      c.warnT = 30;
      const q = B.sq.find((z) => tacIn(z) && !z.down && z.ty !== 'robot');
      radio(inc, q.cs, '海上的水打進來，煙跟熱整個往我們這邊壓！請海巡先停！');
      tacEvt(inc, B, 'danger', '海上射水把煙熱推向船上人員', 1);
    }
  }
  return push;
}
/** 碼頭上的煙：平常淡淡的，海上對火射水時整片灌過來；沒退後的車組會嗆傷、疲累 @param {any} inc @param {any} B @param {number} push @param {number} dt */
function tacShipQuay(inc, B, push, dt) {
  const sh = B.ship,
    tg = Math.min(1, tacShipUp(B) * 0.05 + push * 0.9);
  sh.qs += (tg - sh.qs) * Math.min(1, dt * 0.2);
  if (sh.qs < 0.3) return;
  let n = 0;
  for (const q of B.sq) {
    if (q.f >= 0 || q.down || q.side !== sh.quay || q.ty === 'robot' || q.ty === 'boat' || q.task === 'station')
      continue;
    n++;
    q.fat = Math.min(1.2, q.fat + dt * 0.004 * sh.qs);
    if (q.hp > 0.6) q.hp = Math.max(0.6, q.hp - dt * 0.004 * (sh.qs - 0.25));
  }
  if (n && sh.qs > 0.4 && !(sh.qsT > S.t)) {
    sh.qsT = S.t + 60;
    radio(inc, '安全官', '海上射水把煙熱往碼頭趕，碼頭上 ' + n + ' 組戴面罩、退到車輛後面！');
    tacEvt(inc, B, 'warn', '煙熱灌向碼頭');
  }
}
/** 退到露天甲板或靠海窗邊的人，巡防艇靠過去直接接走 @param {any} inc @param {any} B @param {number} dt */
function tacShipPick(inc, B, dt) {
  const c = B.ship.cg,
    ok = (x) =>
      x.vic > 0 &&
      x.f >= B.bf &&
      (x.k === 'deck' ||
        (B.L.N[x.c].edge.includes(B.ship.sea) &&
          (B.civs || []).some((v) => v.atWin && v.f === x.f && v.c === x.c && v.state !== 'rescued')));
  if (!c.pk || !ok(c.pk.x)) {
    const x = c.m === 'fire' ? null : B.cells.find(ok);
    c.pk = x ? { x, t: 16 } : null;
    if (x) radio(inc, '海巡', '看到' + tacNm(B, x.f, x.c) + '有人，我們靠過去接。');
    return;
  }
  c.pk.t -= dt;
  if (c.pk.t > 0) return;
  const x = c.pk.x,
    n = x.vic;
  for (const v of B.civs || []) if (v.f === x.f && v.c === x.c && v.state !== 'dead') v.state = 'rescued';
  x.vic = 0;
  c.pk = null;
  c.got = (c.got || 0) + n;
  for (let i = 0; i < n; i++) tacPatient(inc, B, x.vh, '海巡', 0, { walk: 1 });
  radio(inc, '海巡', n + ' 名船員接到艇上了，送回碼頭交給救護。');
  tacEvt(inc, B, 'victim', '海巡從外海側接走 ' + n + ' 名船員');
}
/** 每幀：到場、等指示、射水 @param {any} inc @param {any} B @param {number} dt */
function tacShipCg(inc, B, dt) {
  const sh = B.ship,
    c = sh.cg;
  if (!c.here && inc.cga === CGA_ST.here) tacShipCgArrive(inc, B);
  let push = 0;
  if (c.here) {
    c.jet = c.m === 'hold' ? 0 : Math.min(1, (c.jet || 0) + dt * 0.25); // 水砲起壓約 4 秒
    tacShipPick(inc, B, dt);
    c.aiT = (c.aiT || 0) - dt;
    if (c.ask > 0) c.ask -= dt;
    // 火滅了還在打只是把船灌沉：艇長自己會停
    if (c.m !== 'hold' && !tacShipLit(B)) {
      c.m = 'hold';
      c.win = 0;
      radio(inc, '海巡', '看不到火了，我們停止射水，繼續在外海側警戒。');
    }
    if (!tacHistIsPlayerCmd(inc, B)) {
      if (c.aiT <= 0) {
        c.aiT = 4;
        tacShipCgSet(inc, B, tacShipCgBest(B), 'ai');
      }
    } else if (c.by !== 'ply' && c.ask <= 0 && c.aiT <= 0 && tacShipLit(B)) {
      // 沒有人回答：默契高的艇長照規矩來，生疏的看到火就打
      c.aiT = 8;
      tacShipCgSet(inc, B, syncVal('cga') >= 55 ? tacShipCgBest(B) : tacShipCgOwn(B), 'cg');
    } else tacShipWin(inc, B, dt);
    if (c.m === 'fire') push = tacShipCgFire(inc, B, dt);
    else if (c.m === 'cool')
      // 冷卻船殼：靠海一側的艙間慢慢降溫，機艙也有一點
      for (const n of B.L.N)
        if (n.edge.includes(sh.sea))
          for (let f = 0; f < B.F; f++) {
            const x = tacCel(B, f, n.c);
            if (x.h > 0.25) x.h -= dt * 0.0035 * c.jet;
          }
  }
  tacShipQuay(inc, B, push, dt);
}
