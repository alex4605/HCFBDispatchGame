// 海上射水：海巡巡防艇在外海側，不射水、冷卻或對火射水，由現場指揮官跟海巡協調；船舶火警（B.ship）與岸邊建築火警（B.shore）共用
// 艇在哪一段、什麼時候靠過去接人、照指示還是自己判斷，見 tac-sea-boat.js
// 對火射水能壓外海側的火，但會把煙熱往碼頭側推（船上人員與碼頭上的車組都會受影響），水也全留在船上
'use strict';

/** 三種方式各抵幾條水線的水量 */
const SHIP_CG_WATER = { hold: 0, cool: 0.12, fire: 1.7 };
const SHIP_CG_M = {
  hold: { n: '不射水', d: '只在外海側警戒，準備撈人' },
  cool: { n: '冷卻船殼', d: '水打在船殼外面，減慢鋼板導熱，大多流回海裡' },
  fire: { n: '對火射水', d: '壓外海側的火很快，但煙熱會往碼頭推，水都留在船上' },
};
/** 岸邊建築沒有船殼：冷卻的是外牆與兩側鄰棟 */
const SHORE_CG_M = {
  hold: SHIP_CG_M.hold,
  cool: { n: '冷卻外牆', d: '水打在靠海的外牆與兩側鄰棟，擋住輻射熱' },
  fire: { n: '對火射水', d: '從靠海的窗口打進去，火退得快，但煙熱會往入口這邊推' },
};
/** 有海巡配合的現場：船舶火警或岸邊建築火警的共用狀態（sea 海面在哪一側、quay 陸地側、wt 水載、cg 巡防艇） @param {any} B */
const tacSea = (B) => B.ship || B.shore;
/** @param {any} B @returns {Record<string, { n: string, d: string }>} */
const tacCgM = (B) => (B.ship ? SHIP_CG_M : SHORE_CG_M);
const SHIP_CG_ASK = 28; // 問了之後多久沒回答，艇長自己決定

/** 主甲板以上的火勢 @param {any} B */
const tacShipUp = (B) => B.cells.reduce((s, x) => s + (x.f >= B.bf ? x.h : 0), 0);
/** 還有看得到的火 @param {any} B */
const tacShipLit = (B) => B.cells.some((x) => x.h >= 0.04);
/** 船上有沒有消防人員 @param {any} B */
const tacShipOn = (B) => B.sq.filter((q) => tacIn(q) && !q.down && q.ty !== 'robot').length;
/** 照規矩該怎麼射：船上有人或快歪了就不對火射水 @param {any} B */
function tacShipCgBest(B) {
  const sh = tacSea(B);
  if (sh.wt > 0.6 || !tacShipLit(B)) return 'hold';
  if (tacShipOn(B) || B.cells.some((x) => x.vic > 0))
    return tacShipUp(B) > 0.2 || B.cells.some((x) => x.h > 0.4) ? 'cool' : 'hold';
  return tacShipUp(B) > 1.2 && sh.wt < 0.4 ? 'fire' : B.cells.some((x) => x.h > 0.3) ? 'cool' : 'hold';
}
/** 沒人回答、默契又不夠時艇長怎麼打：看得到火就打，看不到（在水線下）只冷卻船殼；船歪得厲害就停，抽掉一半水才再開 @param {any} B */
function tacShipCgOwn(B) {
  const sh = tacSea(B),
    c = sh.cg,
    raw = syncVal('cga') < 40;
  c.tip = sh.wt > (raw ? 0.75 : 0.6) || (c.tip && sh.wt > 0.38) ? 1 : 0;
  if (c.tip) return 'hold';
  return raw && tacShipUp(B) > 0.08 ? 'fire' : 'cool';
}
/** 換射水方式；by：ply 指揮官指定、ai 戰術 AI、cg 艇長自己決定 @param {any} inc @param {any} B @param {string} m @param {string} by */
function tacShipCgSet(inc, B, m, by) {
  const sh = tacSea(B),
    c = sh.cg;
  if (!c.here || sh.sunk) return false;
  if (tacSeaTow(sh)) {
    if (by === 'ply') msg = '巡防艇正在拖船，拖開之後才能射水';
    return false;
  }
  if (tacShipFilling(sh)) {
    if (by === 'ply') msg = '正在灌水沉船，要停水先按「停止灌水」';
    return false;
  }
  c.by = by;
  c.ask = 0;
  c.ovr = by === 'ply' && m === 'fire' && tacShipOn(B) > 0 ? 1 : 0; // 船上有人還是要打：照指示，不再勸
  c.tgt = undefined; // 要冷卻鄰船的話，之後再指定
  if (m !== 'fire') c.win = 0;
  if (c.m === m) return true;
  c.m = m;
  c.jet = 0;
  c.say = 0;
  if (m === 'fire') c.warnT = 5;
  radio(
    inc,
    by === 'cg' || by === 'auto' ? '海巡' : '現場',
    (by === 'cg' ? '沒收到指示，艇長決定' : by === 'auto' ? '艇長判斷，' : '請海巡') +
      {
        hold: '停止射水，在外海側警戒。',
        cool: B.ship ? '冷卻船殼，不要打進船艙。' : '冷卻靠海的外牆，不要打進窗口。',
        fire: '對火射水。',
      }[m] +
      (m === 'fire'
        ? by === 'cg' || by === 'auto'
          ? '岸上注意煙！'
          : B.ship
            ? '碼頭人員退後、戴好面罩。'
            : '屋內的小組先退出來。'
        : ''),
  );
  tacEvt(
    inc,
    B,
    m === 'fire' && tacShipOn(B) ? 'warn' : 'milestone',
    '海巡' + tacCgM(B)[m].n + (by === 'cg' || by === 'auto' ? '（自行決定）' : ''),
  );
  return true;
}
/** 巡防艇到場：交船員名冊、問要不要射水 @param {any} inc @param {any} B */
function tacShipCgArrive(inc, B) {
  const sh = tacSea(B),
    c = sh.cg;
  c.here = 1;
  c.t0 = S.t;
  if (inc.cgaM) tacShipCgSet(inc, B, inc.cgaM, 'ply'); // 大地圖上已經指定過
  if (B.shore) {
    tacShoreArrive(inc, B);
    return;
  }
  c.ask = inc.cgaM ? 0 : SHIP_CG_ASK * (syncVal('cga') < 40 ? 0.55 : 1);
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
    nb = B.ship ? tacShipNbSort(tacShipNbOn(B).filter((n) => !n.by))[0] : null,
    /** @type {any[][]} */
    opts = [
      B.ship
        ? ['冷卻船殼', '減慢鋼板把熱往上傳，水大多流回海裡']
        : ['冷卻外牆', '擋住往兩側鄰棟的輻射熱，屋內的人不受影響'],
      ['先不射水', '在外海側警戒、準備撈人'],
      B.ship
        ? ['對火射水', '外海側的火退得快；煙熱會往碼頭側' + (on ? '和船上的人' : '') + '推，水都留在船上']
        : ['對火射水', '靠海那一側的火退得快；煙熱會往入口' + (on ? '和屋內的人' : '') + '推'],
    ].map(([n, d], i) => [n, d, (/** @type {any} */ a, /** @type {any} */ b) => tacShipCgSet(a, b, K[i], 'ply')]);
  if (nb)
    opts.push([
      '先拖開' + tacShipNbNm(B, nb),
      '拖的時候不能射水，拖完再決定' + (nb.h > 0.2 ? '；它的船殼已經在發燙' : ''),
      (/** @type {any} */ a, /** @type {any} */ b) => tacShipTow(a, b, 'cg:' + nb.i),
    ]);
  opts.push([
    '交給艇長判斷',
    syncVal('cga') >= SEA_TRUST.hi
      ? '默契夠：會看有沒有人在裡面，自己換方式與位置'
      : '默契還不夠：看到火多半就直接打，不一定會先問有沒有人在裡面',
    (/** @type {any} */ a, /** @type {any} */ b) => tacSeaAuto(a, b),
  ]);
  return tacDecide(
    inc,
    B,
    'shipcg',
    '海巡到了，要不要從海上射水？',
    (B.ship ? '船上' : '屋內') + (on ? '現在有 ' + on + ' 組消防員。' : '現在沒有消防員。') + '之後隨時可以在側欄改。',
    opts,
    nb && nb.h > 0.2 ? 3 : K.indexOf(tacShipCgBest(B)),
  );
}
/** 對火射水時的效果：外海側降溫，煙熱推到碼頭側 @param {any} inc @param {any} B @param {number} dt */
function tacShipCgFire(inc, B, dt) {
  const sh = tacSea(B),
    c = sh.cg,
    N = B.L.N;
  let push = 0;
  // 水砲打得到的高度有限，建築只到四樓；打進窗口的水比打在甲板上少
  const top = B.ship ? B.F : Math.min(B.F, B.bf + SEA_REACH),
    eff = B.ship ? 0.03 : 0.024;
  for (let f = B.bf; f < top; f++) {
    let hot = 0;
    for (const n of N) {
      const x = tacCel(B, f, n.c);
      if (x.h < 0.02) continue;
      hot += x.h;
      if (n.edge.includes(sh.sea)) {
        const w = eff * c.jet * tacSeaNear(B, n.c); // 離艇越近的那一段壓得越快
        x.h = Math.max(0, x.h - dt * w);
        if (B.shore) tacWaterAdd(B, x, dt * w * 20);
      } else if (n.ty === 'hall') x.h = Math.max(0, x.h - dt * 0.012 * c.jet);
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
      tacEvt(inc, B, 'danger', '海上射水把煙熱推向' + (B.ship ? '船上' : '屋內') + '人員', 1);
    }
  }
  return push;
}
/** 碼頭上的煙：平常淡淡的，海上對火射水時整片灌過來；沒退後的車組會嗆傷、疲累 @param {any} inc @param {any} B @param {number} push @param {number} dt */
function tacShipQuay(inc, B, push, dt) {
  const sh = tacSea(B),
    tg = Math.min(1, tacShipUp(B) * 0.05 + push * 0.9) * Math.max(0, 1 - tacShipDist(B) * 3); // 船拖遠了就燻不到碼頭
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
/** 每幀：到場、等指示、射水 @param {any} inc @param {any} B @param {number} dt */
function tacShipCg(inc, B, dt) {
  const sh = tacSea(B),
    c = sh.cg;
  if (!c.here && inc.cga === CGA_ST.here) tacShipCgArrive(inc, B);
  let push = 0;
  if (c.here) {
    c.jet = c.m === 'hold' ? 0 : Math.min(1, (c.jet || 0) + (dt * 0.25) / syncMult('cga')); // 水砲起壓約 4 秒，默契高的快一點
    tacSeaMove(inc, B, dt);
    c.aiT = (c.aiT || 0) - dt;
    if (c.ask > 0) c.ask -= dt;
    // 火滅了還在打只是把船灌沉：艇長自己會停
    const fill = tacShipFilling(sh) && !tacSeaTow(sh);
    if (c.m !== 'hold' && !fill && !tacShipLit(B)) {
      c.m = 'hold';
      c.win = 0;
      radio(inc, '海巡', '看不到火了，我們停止射水，繼續在外海側警戒。');
    }
    tacSeaHeed(inc, B);
    if (fill) {
      c.m = 'fire'; // 沉船戰術：水砲一起往船艙灌
      c.ask = c.win = 0;
    } else if (!tacHistIsPlayerCmd(inc, B)) {
      if (c.aiT <= 0) {
        c.aiT = 4;
        tacShipCgSet(inc, B, tacShipCgBest(B), 'ai');
      }
    } else if (c.by !== 'ply' && c.ask <= 0 && c.aiT <= 0 && tacShipLit(B)) {
      // 沒有人回答：默契高的艇長照規矩來，生疏的看到火就打
      c.aiT = 8;
      tacShipCgSet(
        inc,
        B,
        syncVal('cga') >= SEA_TRUST.hi ? tacShipCgBest(B) : tacShipCgOwn(B),
        c.by === 'auto' ? 'auto' : 'cg',
      );
    } else if (B.ship && !sh.sk) tacShipWin(inc, B, dt);
    if (c.m === 'fire') push = tacShipCgFire(inc, B, dt);
    else if (c.m === 'cool' && c.tgt === undefined)
      // 冷卻船殼：靠海一側的艙間慢慢降溫，機艙也有一點
      for (const n of B.L.N)
        if (n.edge.includes(sh.sea))
          for (let f = B.ship ? 0 : B.bf; f < (B.ship ? B.F : Math.min(B.F, B.bf + SEA_REACH)); f++) {
            const x = tacCel(B, f, n.c);
            if (x.h > 0.25) x.h -= dt * 0.0035 * c.jet * tacSeaNear(B, n.c);
          }
  }
  tacSeaPick(inc, B, dt);
  if (B.ship) tacShipQuay(inc, B, push, dt);
}
