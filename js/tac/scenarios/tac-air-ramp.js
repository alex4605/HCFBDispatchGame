// 機場停機坪：起落架過熱（先降溫、旅客要不要下機）與加油時燃油外洩（停油、管制火源、鋪泡沫、拖開鄰機）
// 機場四種場景共用的部分也在這裡：版面、旅客離開的計算、按鈕、下一步與結案清單的入口；機艙冒煙見 tac-air-cabin.js，航廈見 tac-terminal.js
'use strict';

Object.assign(TACK, {
  hotbrake: { f: [1, 1], lay: 'yard', yard: 'ramp', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'hotbrake' },
  fuelspill: { f: [1, 1], lay: 'yard', yard: 'ramp', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'fuelspill', njet: 1 },
});
Object.assign(TAC_SCY, { ramp: 1 });
Object.assign(TAC_RK, {
  gear: { n: '主起落架', fk: 0.9, sr: 0.4 },
  bowser: { n: '加油車', fk: 1.5, sr: 0.4 },
  njet: { n: '鄰機', fk: 1.1, sr: 0.8 },
  gse: { n: '地勤車輛', fk: 0.9, sr: 0.4 },
});
Object.assign(TAC_YFU, { gear: 0.9, bowser: 1.5, njet: 1.2, gse: 0.9 });
for (const k of ['gear', 'bowser', 'njet', 'gse']) TAC_OBST.add(k);

/** 版面：客機停在滑行道或機坪上，機翼旁是主起落架；加油的場景多一台加油車、鄰機與地勤車輛 @param {any} T */
function tacRampLay(T, _K, L, add, room, cuts, R) {
  if (T.yard !== 'ramp') return false;
  const { lanes, row } = tacLayKit(L, add, room, cuts),
    y1 = 0.6,
    y2 = y1 + 0.55,
    y3 = y2 + 0.7,
    y4 = y3 + 0.55,
    y5 = y4 + 0.6,
    x0 = 0.55 + R() * 0.4;
  const seq = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ x, /** @type {any[]} */ ps) => {
    lanes(0, x, a, b);
    for (const [k, w] of ps) {
      const n = room(x, a, w, b - a, k);
      if (/fuse|nose|tail/.test(k)) n.walled = 1;
      x += w;
    }
    lanes(x, L.GW, a, b);
  };
  L.GW = 5.4;
  L.var = 'ramp';
  L.varN = T.njet ? '客機停機坪' : T.sc === 'cabin' ? '跑道上' : '滑行道';
  lanes(0, L.GW, 0, y1);
  seq(y1, y2, x0 + 0.9, [
    ['gear', 0.55],
    ['wing', 1.2],
  ]);
  seq(y2, y3, x0, [
    ['nose', 0.5],
    ['fuse', 1.1],
    ['fuse', 1.1],
    ['tail', 0.65],
  ]);
  seq(
    y3,
    y4,
    x0 + 0.9,
    [
      ['gear', 0.55],
      ['wing', 1.2],
    ].concat(T.njet ? [['bowser', 0.75]] : []),
  );
  lanes(0, L.GW, y4, y5);
  if (T.njet) {
    L.GH = y5 + 0.8;
    seq(y5, L.GH, 0.5 + R() * 0.3, [
      ['njet', 2.2],
      ['gse', 0.7],
    ]);
  } else {
    L.GH = y5 + 0.5;
    row(y5, L.GH, () => 'grass', 1, 1.5);
  }
  return true;
}
/** 停機坪四周：三面是滑行道，一面是草坪或鄰近機位 @param {any} B @param {string} s */
function tacRampSides(B, s) {
  B.lk.clear();
  B.cd.clear();
  tacIndusSides(B, {
    e: { road: 4, big: true, nm: '滑行道' },
    w: { road: 4, big: true, nm: '滑行道' },
    n: { road: 4, big: true, nm: s === '草坪' ? '跑道' : '機坪' },
    s: { road: s === '草坪' ? 0 : 4, big: s !== '草坪', nm: s },
  });
}

// ===== 旅客離開（四種場景共用） =====
/** @typedef {{ n: number, n0: number, way: string, t: number, out: number, hurt: number, m: number }} AirPax */
/** @param {number} n @returns {AirPax} */
const airPax = (n) => ({ n, n0: n, way: '', t: 0, out: 0, hurt: 0, m: 0 });
/** 現在會有人跟著走出去的做法：pre 準備幾秒、per 每人幾秒、hurt 幾人裡傷一人（0 不會） @typedef {{ pre: number, per: number, hurt: number }} AirWay */
/** 旅客一個一個離開；傷到人時呼叫 hit @param {AirPax} P @param {AirWay} W @param {number} dt @param {() => void} hit */
function airPaxGo(P, W, dt, hit) {
  if (P.n <= 0) return;
  P.t += dt;
  while (P.n > 0 && P.t >= W.pre + W.per) {
    P.t -= W.per;
    P.n--;
    if (W.hurt && ++P.m >= W.hurt) {
      P.m = 0;
      P.hurt++;
      hit();
    } else P.out++;
  }
}
/** 滑梯扭傷的旅客：人已經在機外，直接交給救護 @param {any} inc @param {any} B */
function airSprain(inc, B) {
  B.vtot++;
  tacPatient(inc, B, 0.82, '滑梯下方');
}
/** 機艙或候機室裡嗆傷走不動的旅客：要派人進去帶 @param {any} B @param {number} f @param {number} c */
function airChoke(B, f, c) {
  const x = tacCel(B, f, c);
  x.vic++;
  x.rep = 1;
  x.vh = Math.min(x.vh || 1, 0.75);
  x.why = 'hurt';
  B.vtot++;
}
/** 現場能動手的小組（救護組不算） @param {any} B */
const airCrew = (B) => B.sq.find((/** @type {any} */ q) => !q.down && !/^(ems|med|vent|boat)$/.test(q.ty));
/** 沒有人親自指揮：由標準作業自己決定 @param {any} B */
const airSop = (B) => !!B.sop || !B.played;

// ===== 起落架過熱 =====
/** 降溫方式：rate 每秒降多少、pre 架設秒數、risk 輪胎爆裂機率（每秒，溫度高時） */
const TAC_BRK = {
  fan: { n: '風扇吹風降溫', rate: 0.013, pre: 6, risk: 0 },
  mist: { n: '水霧間歇降溫', rate: 0.022, pre: 4, risk: 0.008 },
  water: { n: '直接射水降溫', rate: 0.042, pre: 2, risk: 0.07 },
  wait: { n: '不降溫，等它冷', rate: 0.0055, pre: 0, risk: 0 },
};
/** 溫度（0～1）換成攝氏度數，四捨五入到十位 @param {number} t */
const airDeg = (t) => Math.round((150 + t * 550) / 10) * 10;
const TAC_BRK_COOL = 0.35, // 降到這裡就能交回航務
  TAC_BRK_HOT = 0.6; // 高於這個溫度不能從側面靠近

/** @param {any} inc @param {any} B */
function tacBrakeInit(inc, B) {
  tacRampSides(B, '草坪');
  const gs = B.L.N.filter((/** @type {any} */ n) => n.kind === 'gear'),
    g = pick(gs),
    up = g.gy < Math.min(...B.L.N.filter((/** @type {any} */ n) => n.kind === 'fuse').map((/** @type {any} */ n) => n.gy)); // prettier-ignore
  // 輪軸兩側是輪胎碎片會飛出去的方向：起落架外側的車道
  const side = B.L.N.filter(
    (/** @type {any} */ n) =>
      n.ty === 'hall' &&
      Math.abs(n.gx + n.gw / 2 - g.gx - g.gw / 2) < (n.gw + g.gw) / 2 + 0.1 &&
      (up ? Math.abs(n.gy + n.gh - g.gy) < 0.01 : Math.abs(n.gy - g.gy - g.gh) < 0.01),
  ).map((/** @type {any} */ n) => n.c);
  B.of = 0;
  B.oc = g.c;
  B.gear = { c: g.c, side, t: 0.6 + rng() * 0.2, w: 0, m: '', mt: 0, burst: 0, lit: 0, P: airPax(tacRint(88, 176)) };
  B.sc.brief =
    '起落架過熱：客機落地後煞車約 ' +
    airDeg(B.gear.t) +
    ' 度，' +
    tacNm(B, 0, g.c) +
    '在冒煙，機上還有 ' +
    B.gear.P.n +
    ' 位旅客。輪胎隨時會爆，不要從側面靠近；先決定怎麼降溫，再決定旅客要不要下機。用水沖最快，但驟冷可能讓輪胎爆開。';
  return true;
}
/** 選降溫方式或旅客怎麼下機 @param {any} inc @param {any} B @param {string} k */
function tacBrakeDo(inc, B, k) {
  const G = B.gear,
    P = G.P;
  if (k in TAC_BRK) {
    if (G.m === k || G.t <= TAC_BRK_COOL) return;
    G.m = k;
    G.mt = 0;
    radio(
      inc,
      '指揮官',
      {
        fan: '用排煙機對起落架送風，從機頭方向架設，人不要站在輪子兩側。',
        mist: '以水霧間歇降溫，噴一下停一下，人員從機頭或機尾方向靠近。',
        water: '直接對起落架射水降溫！',
        wait: '不降溫，人員退開警戒，等煞車自然冷卻。',
      }[/** @type {'fan'} */ (k)],
    );
    return;
  }
  if (!P.n || P.way === k || P.way === 'slide' || (P.way === 'stairs' && k === 'stay')) return;
  P.way = k;
  P.t = 0;
  radio(
    inc,
    '指揮官',
    k === 'stay'
      ? '請機長讓旅客先留在機上，煞車冷卻後再下機。'
      : k === 'stairs'
        ? '請地勤開接駁梯過來，停在沒有冒煙的那一側，旅客走樓梯下機。'
        : '請機長放逃生滑梯，旅客馬上撤離！',
  );
}
/** 輪胎爆裂 @param {any} inc @param {any} B */
function tacBrakeBurst(inc, B) {
  const G = B.gear;
  G.burst++;
  tacSfx(B, 'glassB');
  const at = B.sq.filter(
      (/** @type {any} */ q) => !q.down && tacIn(q) && (q.c === G.c || G.side.includes(q.c)) && q.ty !== 'robot',
    ),
    hit = at.length ? at : G.m === 'water' && airCrew(B) ? [airCrew(B)] : [];
  radio(
    inc,
    '安全官',
    '輪胎爆開了，碎片往側面飛！' + (hit.length ? hit[0].cs + '被碎片打到。' : '人都在安全的方向，沒有人受傷。'),
  );
  tacEvt(inc, B, 'danger', '輪胎爆裂', 1, [0, G.c]);
  for (const q of hit) {
    if (q.ty === 'robot') continue;
    q.hp -= 0.35 * tacHelmetDmgMult(q);
    if (q.hp < 0.3) tacDown(inc, B, q, '輪胎碎片擊中');
  }
}
/** @param {any} inc @param {any} B @param {number} dt */
function tacBrakeStep(inc, B, dt) {
  const G = B.gear,
    P = G.P,
    x = tacCel(B, 0, G.c),
    burn = x.h > 0.04;
  G.w += dt;
  if (G.lit && !burn && G.t > 0.45) {
    G.t = 0.45;
    radio(inc, '現場', '起落架的火熄了，繼續測溫。');
  }
  if (airSop(B)) {
    if (!G.m && G.w > 5 && airCrew(B)) tacBrakeDo(inc, B, G.t > 0.86 ? 'mist' : 'fan');
    if (!P.way && G.w > 7) tacBrakeDo(inc, B, 'stay');
    if (burn && P.way !== 'slide') tacBrakeDo(inc, B, 'slide');
  }
  if (!burn && G.t > TAC_BRK_COOL) {
    const M = G.m && TAC_BRK[/** @type {'fan'} */ (G.m)];
    // 剛停下來時煞車的熱會繼續往輪圈傳，前半分鐘溫度還會往上
    if (G.w < 26) G.t = Math.min(1, G.t + dt * 0.007);
    if (M && (G.m === 'wait' || airCrew(B))) {
      G.mt += dt;
      if (G.mt >= M.pre) {
        G.t -= dt * M.rate;
        if (G.t > TAC_BRK_HOT && G.burst < 2 && rng() < dt * M.risk) tacBrakeBurst(inc, B);
      }
    }
    if (G.t > 0.8 && G.w > 12 && rng() < dt * 0.05 * (G.t - 0.78)) {
      G.lit = 1;
      x.h = 0.3;
      x.s = 0.5;
      radio(inc, '安全官', '起落架起火了！請機長準備撤離，水線馬上壓制！');
      tacEvt(inc, B, 'danger', '起落架起火', 1, [0, G.c]);
    }
    if (G.t <= TAC_BRK_COOL) {
      radio(inc, '現場', '煞車降到 ' + airDeg(G.t) + ' 度，已經不冒煙，可以交回航務。');
      tacEvt(inc, B, 'milestone', '煞車冷卻');
    }
  }
  if (!P.n) return;
  if (P.way === 'stairs') airPaxGo(P, { pre: 14, per: 0.24, hurt: 0 }, dt, () => {});
  else if (P.way === 'slide') airPaxGo(P, { pre: 3, per: 0.1, hurt: 30 }, dt, () => airSprain(inc, B));
  else if (burn) {
    // 起落架在燒、人還在機上：煙會跑進客艙
    G.k = (G.k || 0) + dt;
    if (G.k > 14 && P.hurt < 3) {
      G.k = 0;
      P.n--;
      P.hurt++;
      airChoke(B, 0, pick(B.L.N.filter((/** @type {any} */ n) => n.kind === 'fuse')).c);
      radio(inc, '機長', '客艙開始有煙，有旅客不舒服，請讓我們撤離！');
      tacEvt(inc, B, 'danger', '客艙進煙', 1);
    }
  } else if (G.t <= TAC_BRK_COOL) {
    P.out += P.n;
    P.n = 0;
    P.way = P.way || 'stay';
    radio(inc, '機長', '收到，煞車冷卻了，旅客照正常程序下機，謝謝你們。');
  }
  if (!P.n && P.way !== 'stay') airPaxSay(inc, B, P);
}
/** 旅客都離開了 @param {any} inc @param {any} B @param {AirPax} P */
function airPaxSay(inc, B, P) {
  radio(
    inc,
    '現場',
    '旅客都離開了，' + (P.n0 - P.hurt) + ' 位平安' + (P.hurt ? '，' + P.hurt + ' 位受傷要處理。' : '。'),
  );
  tacEvt(inc, B, 'milestone', '旅客撤離完成');
}
/** @param {any} B @returns {TacHow | null} */
function tacBrakeHow(B) {
  const G = B.gear,
    P = G.P,
    at = { f: 0, c: G.c },
    burn = tacCel(B, 0, G.c).h > 0.04;
  if (burn && P.n && P.way !== 'slide')
    return { how: '起落架燒起來了，機上還有 ' + P.n + ' 位旅客：到「結構與設施」按「放滑梯」', ...at };
  if (burn) return null;
  if (!G.m && G.t > TAC_BRK_COOL)
    return {
      how:
        '煞車約 ' +
        airDeg(G.t) +
        ' 度，人不要站在輪子兩側：到「結構與設施」按「' +
        (G.t > 0.86 ? '水霧間歇降溫」，快要燒起來了' : '風扇吹風降溫」'),
      ...at,
    };
  if (!P.way && P.n) return { how: '沒有起火時，留在機上比滑梯安全：到「結構與設施」按「旅客先留在機上」', ...at };
  if (G.t > TAC_BRK_COOL && G.m !== 'wait' && !airCrew(B))
    return { how: '已經決定降溫方式，等幫浦組或救助組到場動手', ...at };
  return { how: '降溫中，約 ' + airDeg(G.t) + ' 度，降到 ' + airDeg(TAC_BRK_COOL) + ' 度就能交回航務', ...at };
}

// ===== 加油時燃油外洩 =====
const TAC_SPILL_T = { stop: 5, ign: 6, tow: 12 };
/** @param {any} inc @param {any} B */
function tacSpillInit(inc, B) {
  tacRampSides(B, '鄰近機位');
  const w = B.L.N.find((/** @type {any} */ n) => n.kind === 'bowser');
  for (const n of B.L.N) if (/wing|bowser/.test(n.kind)) tacCel(B, 0, n.c).fuel = 1;
  B.chem = Object.assign({}, TAC_FUEL, { n: '航空燃油（Jet A-1）' });
  B.chemK = 1;
  B.leak = { f: 0, c: w.c, on: 1 };
  B.of = 0;
  B.oc = w.c;
  B.spill = { stop: 0, st: 0, ign: 0, it: 0, foam: 0, fo: 0, tow: 0, tt: 0, w: 0, lit: 0, P: airPax(tacRint(24, 62)) };
  B.sc.brief =
    '加油時燃油外洩：航空燃油流到機坪與機翼下面，還沒有起火，機上已經有 ' +
    B.spill.P.n +
    ' 位旅客，旁邊停著另一架飛機。要做五件事：按緊急停止、管制火源、旅客退回航廈、鋪泡沫、拖開鄰機。拖車也是火源，泡沫鋪好再拖比較安全。';
  return true;
}
/** 流到機坪上的油 @param {any} B */
const airPool = (B) => B.cells.filter((/** @type {any} */ x) => x.pool || (B.leak && x.c === B.leak.c));
/** 能鋪泡沫的小組：先找帶 B 類原液的，沒有就用 CAFS @param {any} B */
const airFoamer = (B) =>
  B.sq.find(tacHasB) || B.sq.find((/** @type {any} */ q) => !q.down && q.ty === 'pump' && q.cafs);
/** @param {any} inc @param {any} B @param {string} k */
function tacSpillDo(inc, B, k) {
  const G = B.spill,
    P = G.P;
  if (k === 'stop' && !G.stop) {
    G.stop = 1;
    radio(inc, '指揮官', '請加油員按緊急停止，把加油車的閥門關掉。');
  } else if (k === 'ign' && !G.ign) {
    G.ign = 1;
    radio(inc, '指揮官', '五十公尺內的車輛、發電機、輔助動力全部關掉，手機不要用，人員往上風處退。');
  } else if (k === 'pax' && !P.way) {
    P.way = 'gate';
    P.t = 0;
    radio(inc, '指揮官', '請空服員帶旅客從空橋走回航廈，行李留在機上。');
  } else if (k === 'foam' && !G.fo) {
    G.fo = 1;
    radio(inc, '指揮官', '油面上鋪泡沫，蓋住油氣，從上風處往前推。');
  } else if (k === 'tow' && !G.tow) {
    G.tow = 1;
    radio(inc, '指揮官', '請地勤把鄰機拖到遠端機位' + (G.foam < 1 && B.leak.on ? '，動作要快！' : '。'));
  }
}
/** 油面被點燃 @param {any} inc @param {any} B */
function tacSpillLit(inc, B) {
  const G = B.spill,
    ps = airPool(B);
  G.lit = 1;
  for (const x of ps.slice(0, 3)) {
    x.fu = Math.max(x.fu, 0.5);
    x.h = 0.35;
    x.s = 0.5;
    x.foam = 0;
  }
  G.foam = Math.min(G.foam, 0.4);
  if (G.P.n > 0 && G.P.way !== 'done')
    airChoke(B, 0, pick(B.L.N.filter((/** @type {any} */ n) => n.kind === 'fuse')).c);
  if (G.P.n > 0) G.P.n--;
  radio(
    inc,
    '安全官',
    '油面燒起來了！' + (G.tow === 1 && G.foam < 1 ? '拖車經過的時候點著的，' : '') + '泡沫馬上壓制！',
  );
  tacEvt(inc, B, 'danger', '外洩燃油起火', 1, [0, B.leak.c]);
}
/** @param {any} inc @param {any} B @param {number} dt */
function tacSpillStep(inc, B, dt) {
  const G = B.spill,
    P = G.P,
    burn = B.cells.some((/** @type {any} */ x) => x.h > 0.04);
  G.w += dt;
  if (airSop(B)) {
    // 標準作業：照順序一件一件做
    const seq = ['stop', 'ign', 'pax', 'foam'];
    for (let i = 0; i < seq.length; i++) if (G.w > 3 + i * 3) tacSpillDo(inc, B, seq[i]);
    if (G.foam >= 1 && !burn) tacSpillDo(inc, B, 'tow');
  }
  if (G.stop === 1 && (G.st += dt) >= TAC_SPILL_T.stop) {
    G.stop = 2;
    if (B.leak.on && rng() < 0.7) {
      B.leak.on = 0;
      radio(inc, '地勤', '加油車停下來了，沒有再漏。');
      tacEvt(inc, B, 'milestone', '停止加油');
    } else if (B.leak.on) radio(inc, '地勤', '緊急停止按了，閥門還是關不緊，請派一組過來止漏！');
  }
  if (G.ign === 1 && (G.it += dt) >= TAC_SPILL_T.ign) {
    G.ign = 2;
    radio(inc, '地勤', '附近的車輛和發電機都關了，沒有火源。');
    tacEvt(inc, B, 'milestone', '火源管制完成');
  }
  if (P.way === 'gate' && P.n > 0) {
    airPaxGo(P, { pre: 3, per: 0.2, hurt: 0 }, dt, () => {});
    if (!P.n) airPaxSay(inc, B, P);
  }
  if (G.tow === 1 && !burn && (G.tt += dt) >= TAC_SPILL_T.tow) {
    G.tow = 2;
    const n = B.L.N.find((/** @type {any} */ m) => m.kind === 'njet');
    if (n) tacCel(B, 0, n.c).fu = 0;
    radio(inc, '地勤', '鄰機已經拖到遠端機位。');
    tacEvt(inc, B, 'milestone', '鄰機拖離');
  }
  // 小組用「防護射水」打的泡沫也算
  if (G.foam < 1) {
    const ps = airPool(B);
    G.foam = Math.max(G.foam, ps.filter((/** @type {any} */ x) => x.foam > S.t).length / Math.max(1, ps.length));
  }
  const q = G.fo && G.foam < 1 && airFoamer(B);
  if (q && !burn) {
    G.foam = Math.min(1, G.foam + dt * (tacHasB(q) ? 0.055 : 0.032));
    foamSpendB(inc, foamUnit(q), 9 * dt);
    const ps = airPool(B);
    ps.forEach(
      (/** @type {any} */ x, /** @type {number} */ i) => (x.foam = i < G.foam * ps.length ? S.t + 900 : x.foam),
    );
    if (G.foam >= 1) {
      radio(inc, q.cs, '油面都蓋住了，持續補泡沫，等油水車來抽。');
      tacEvt(inc, B, 'milestone', '泡沫覆蓋完成');
    }
  }
  // 沒有管制火源、沒有鋪泡沫時，油氣隨時可能被點著；拖車在沒蓋泡沫的油面旁經過更危險
  if (!burn && !G.lit && G.w > 8) {
    const p = 0.0032 * (G.ign === 2 ? 0.15 : 1) * (1 - G.foam * 0.95) * (G.tow === 1 && G.foam < 1 ? 5 : 1);
    if (rng() < dt * p) tacSpillLit(inc, B);
  }
}
/** @param {any} inc @param {any} B @returns {TacHow | null} */
function tacSpillHow(inc, B) {
  const G = B.spill,
    P = G.P,
    at = { f: 0, c: B.leak.c },
    go = (/** @type {string} */ a, /** @type {string} */ n) => ({
      how: a + '：到「結構與設施」按「' + n + '」',
      ...at,
    });
  if (B.cells.some((/** @type {any} */ x) => x.h > 0.04))
    return P.n && !P.way ? go('機上還有旅客', '旅客退回航廈') : null;
  if (!G.stop && B.leak.on) return go('油還在漏', '按緊急停止');
  if (!G.ign) return go('附近的車輛和發電機都可能點著油氣', '管制火源');
  if (!P.way && P.n) return go('機上還有 ' + P.n + ' 位旅客', '旅客退回航廈');
  if (!G.fo) return go('把油氣蓋住，就算有火花也燒不起來', '鋪泡沫');
  if (G.foam < 1)
    return {
      how: airFoamer(B)
        ? '正在鋪泡沫，' + Math.round(G.foam * 100) + '%'
        : tacHasCar(inc, ['57', '機'])
          ? '等泡沫車到了就會開始鋪泡沫' + tacCodeEta(inc, ['57', '機'])
          : '沒有能鋪泡沫的車：按「現場車輛」叫泡沫車',
      ...at,
    };
  if (B.leak.on) return null;
  if (!G.tow) return go('油面已經蓋住，可以動拖車了', '拖開鄰機');
  return { how: G.tow === 1 ? '正在拖開鄰機，再等一下' : '旅客正在走回航廈，再等一下', ...at };
}

// ===== 四種場景共用的入口 =====
/** 側欄按鈕 @param {any} inc @param {any} B @param {string} k */
function tacAirDo(inc, B, k) {
  if (B.gear) tacBrakeDo(inc, B, k);
  else if (B.spill) tacSpillDo(inc, B, k);
  else if (B.cabin) tacCabinDo(inc, B, k);
  else if (B.term) tacTermDo(inc, B, k);
}
/** 每一步 @param {any} inc @param {any} B @param {number} dt */
function tacAirStep(inc, B, dt) {
  if (B.gear) tacBrakeStep(inc, B, dt);
  if (B.spill) tacSpillStep(inc, B, dt);
  if (B.cabin) tacCabinStep(inc, B, dt);
  if (B.term) tacTermStep(inc, B, dt);
}
/** 火還在燒時，比射水更要緊的事 @param {any} inc @param {any} B @returns {TacHow | null} */
function tacAirHow(inc, B) {
  if (B.gear) return tacCel(B, 0, B.gear.c).h > 0.04 ? tacBrakeHow(B) : null;
  if (B.spill) return tacSpillHow(inc, B);
  if (B.cabin) return tacCabinHow(B, true);
  return B.term ? tacTermHow(B, true) : null;
}
/** 旅客還沒全部離開 @param {any} B */
const airPaxOf = (B) => (B.gear || B.spill || B.cabin || B.term || {}).P;
/** 結案清單 @param {any} inc @param {any} B @returns {any[]} */
function tacAirItems(inc, B) {
  const P = airPaxOf(B);
  if (!P) return [];
  const h = B.gear ? tacBrakeHow(B) : B.spill ? tacSpillHow(inc, B) : B.cabin ? tacCabinHow(B) : tacTermHow(B),
    w = h || { how: '旅客正在離開，再等一下' },
    out = [];
  if (B.gear) {
    const ok = B.gear.t <= TAC_BRK_COOL;
    out.push({ ok, tx: ok ? '煞車已冷卻' : '煞車約 ' + airDeg(B.gear.t) + ' 度', ...w });
  }
  if (B.spill) {
    const G = B.spill,
      n = [G.ign === 2, G.foam >= 1, G.tow === 2].filter(Boolean).length;
    out.push({ ok: n === 3, tx: n === 3 ? '油面已控制' : '油面控制 ' + n + '/3', ...w });
  }
  if (B.cabin) {
    const ok = B.cabin.pb === 2;
    out.push({ ok, tx: ok ? '行動電源已放進水桶' : '行動電源還沒處理', ...w });
  }
  out.push({ ok: !P.n, tx: P.n ? '旅客 ' + P.n + ' 位還沒離開' : '旅客都離開了', ...w });
  return out;
}
const airBtn = (/** @type {string} */ k, /** @type {string} */ n, /** @type {string} */ t, /** @type {any} */ on) =>
  ' <button data-tair="' + k + '"' + (on ? ' class="on"' : '') + ' title="' + tacRStr(t) + '">' + n + '</button>';
const airRow = (/** @type {string} */ a, /** @type {string} */ b) =>
  '<div class="row"><span>' + a + '</span><span>' + b + '</span></div>';
/** 旅客那一列 @param {AirPax} P @param {Record<string, string>} st */
const airPaxRow = (P, st) =>
  airRow(
    '旅客',
    (P.n ? P.n + ' 位，' + (st[P.way] || '還在等指示') : '都離開了') + (P.hurt ? '，受傷 ' + P.hurt + ' 位' : ''),
  );
/** 側欄「結構與設施」 @param {any} B */
function tacAirHTML(B) {
  if (B.gear) {
    const G = B.gear,
      P = G.P,
      cool = G.t <= TAC_BRK_COOL,
      b = (/** @type {'fan'} */ k, /** @type {string} */ t) => airBtn(k, TAC_BRK[k].n, t, G.m === k);
    return (
      airRow(
        '煞車溫度',
        '<b style="color:var(--' +
          (G.t > TAC_BRK_HOT ? 'red' : cool ? 'grn' : 'amb') +
          ')">約 ' +
          airDeg(G.t) +
          ' 度</b>' +
          (G.burst ? '，爆 ' + G.burst + ' 條輪胎' : ''),
      ) +
      (cool
        ? ''
        : airRow(
            '降溫',
            b('fan', '架排煙機送風，安全，速度中等') +
              b(/** @type {any} */ ('mist'), '噴一下停一下，比較快，溫度高時有一點爆胎風險') +
              b(/** @type {any} */ ('water'), '最快，但驟冷很容易爆胎，會打傷靠近的人') +
              b(/** @type {any} */ ('wait'), '不用人手，最慢，前半分鐘還會變燙'),
          )) +
      airPaxRow(P, { stay: '先留在機上', stairs: '正在走接駁梯', slide: '正在用滑梯' }) +
      (P.n && P.way !== 'slide'
        ? airRow(
            '怎麼下機',
            (P.way === 'stairs'
              ? ''
              : airBtn('stay', '旅客先留在機上', '沒有起火時最安全；起火了要馬上改', P.way === 'stay')) +
              airBtn('stairs', '接駁梯下機', '不會受傷，約 14 秒後才開始走', P.way === 'stairs') +
              airBtn('slide', '放滑梯', '最快，但會有人扭傷', 0),
          )
        : '')
    );
  }
  if (B.spill) {
    const G = B.spill,
      P = G.P,
      ok = (/** @type {string} */ s) => '<b style="color:var(--grn)">' + s + '</b>',
      st = (/** @type {number} */ v, /** @type {string} */ a, /** @type {string} */ b, /** @type {string} */ btn) =>
        v === 2 ? ok(b) : v ? a : btn;
    return (
      airRow(
        '加油車',
        !B.leak.on
          ? ok('已停止')
          : G.stop === 2
            ? '關不緊，要派人止漏'
            : st(G.stop, '停止中', '', airBtn('stop', '按緊急停止', '請加油員停止加油，約 5 秒', 0)),
      ) +
      airRow(
        '附近火源',
        st(G.ign, '清查中', '已管制', airBtn('ign', '管制火源', '車輛、發電機熄火，約 6 秒；做完起火機率大減', 0)),
      ) +
      airRow(
        '油面泡沫',
        G.foam >= 1
          ? ok('已蓋住')
          : G.fo
            ? Math.round(G.foam * 100) + '%'
            : airBtn('foam', '鋪泡沫', '要有泡沫車在場；蓋住就幾乎不會起火', 0),
      ) +
      airRow(
        '鄰機',
        st(G.tow, '拖離中', '已拖離', airBtn('tow', '拖開鄰機', '約 12 秒；泡沫還沒鋪好就動拖車，容易點著油氣', 0)),
      ) +
      airPaxRow(P, { gate: '正在走空橋回航廈' }) +
      (P.n && !P.way ? airRow('怎麼離開', airBtn('pax', '旅客退回航廈', '從空橋走回去，不會受傷', 0)) : '')
    );
  }
  return B.cabin ? tacCabinHTML(B) : B.term ? tacTermHTML(B) : '';
}

// ===== 繪製 =====
/** 起落架、加油車、鄰機、地勤車輛；機身旁的滑梯與接駁梯 */
function tacRampDraw(g, _G, B, n, x, r, k, dark) {
  const [X, Y, W, H] = r,
    u = Math.min(W, H);
  if (B.T.yard === 'ramp' && /^(wing|nose|fuse|tail)$/.test(k)) {
    airHullDraw(g, B, n, r, k, dark);
    return true;
  }
  if (k === 'gear') {
    // 四個輪子一組的主起落架，越燙越紅
    const t = B.gear && B.gear.c === n.c ? Math.max(0, Math.min(1, (B.gear.t - 0.3) / 0.6)) : 0,
      cx = X + W / 2,
      cy = Y + H / 2;
    g.fillStyle = '#7a8088';
    g.fillRect(cx - u * 0.05, cy - H * 0.42, u * 0.1, H * 0.84);
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        const wx = cx + i * u * 0.2,
          wy = cy + j * u * 0.22,
          flat = B.gear && B.gear.c === n.c && B.gear.burst > (i + 1) / 2 + (j + 1);
        g.fillStyle = dark ? '#141210' : '#23252a';
        scRR(g, wx - u * 0.13, wy - u * 0.1, u * 0.26, u * 0.2, u * 0.05);
        g.fill();
        g.fillStyle = flat
          ? '#4a4038'
          : 'rgb(' + Math.round(110 + 145 * t) + ',' + Math.round(116 - 40 * t) + ',' + Math.round(124 - 90 * t) + ')';
        g.beginPath();
        g.arc(wx, wy, u * 0.06, 0, TAU);
        g.fill();
      }
    if (t > 0.05) {
      g.fillStyle = 'rgba(255,110,50,' + (0.3 * t).toFixed(3) + ')';
      g.beginPath();
      g.arc(cx, cy, u * 0.44, 0, TAU);
      g.fill();
      for (let i = 0; i < 6; i++) {
        const ph = (S.t * 0.25 + i / 6) % 1;
        g.fillStyle = 'rgba(190,188,182,' + (0.34 * t * (1 - ph)).toFixed(3) + ')';
        g.beginPath();
        g.arc(cx + (hsh(i, 3) - 0.3) * u * ph, cy - u * 0.5 * ph, u * (0.07 + 0.14 * ph), 0, TAU);
        g.fill();
      }
    }
    return true;
  }
  if (k === 'bowser' || k === 'gse') {
    const L = W * 0.8,
      h = Math.min(H * 0.56, L * 0.42),
      x0 = X + (W - L) / 2,
      y0 = Y + (H - h) / 2 + (k === 'gse' ? 0 : H * 0.06);
    g.fillStyle = dark ? '#1a1816' : k === 'bowser' ? '#d9dde3' : '#c9a23a';
    scRR(g, x0 + L * 0.24, y0, L * 0.76, h, h * 0.35);
    g.fill();
    g.fillStyle = dark ? '#141210' : k === 'bowser' ? '#2f6fb0' : '#8a6d20';
    scRR(g, x0, y0 + h * 0.06, L * 0.21, h * 0.88, h * 0.14);
    g.fill();
    g.fillStyle = 'rgba(30,40,55,.8)';
    g.fillRect(x0 + L * 0.03, y0 + h * 0.16, L * 0.05, h * 0.68);
    if (k === 'bowser' && !dark) {
      g.fillStyle = '#c8332c';
      g.fillRect(x0 + L * 0.3, y0 + h * 0.42, L * 0.62, h * 0.16);
      // 加油管接到機翼
      g.strokeStyle = '#1f2328';
      g.lineWidth = Math.max(1.5, u * 0.04);
      g.beginPath();
      g.moveTo(x0 + L * 0.3, y0 + h * 0.2);
      g.quadraticCurveTo(X + W * 0.1, Y + H * 0.02, X - W * 0.25, Y + H * 0.25);
      g.stroke();
    }
    return true;
  }
  if (k === 'njet') {
    // 已拖走就只剩空機位的標線
    g.strokeStyle = 'rgba(233,193,59,.5)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(X + 8, Y + H / 2);
    g.lineTo(X + W - 8, Y + H / 2);
    g.stroke();
    const G = B.spill;
    if (G && G.tow === 2) return true;
    const L = Math.min(W * 0.92, H * 2.1),
      off = G && G.tow === 1 ? (G.tt / TAC_SPILL_T.tow) * W * 0.12 : 0;
    g.save();
    g.translate(X + W / 2 - off, Y + H / 2);
    g.scale(L / 64, L / 64);
    civJet(g, 64, AIR_LIV[(n.c + 1) % AIR_LIV.length], false);
    g.restore();
    return true;
  }
  return false;
}
/** 客機機身與機翼：機頭收圓、機尾有水平尾翼，機翼由機身往外往後收窄，下面掛一具發動機 @param {CanvasRenderingContext2D} g @param {any} B @param {any} n @param {number[]} r @param {string} k @param {boolean} dark */
function airHullDraw(g, B, n, r, k, dark) {
  const [X, Y, W, H] = r,
    f = B.L.N.filter((/** @type {any} */ m) => /^(nose|tail)$/.test(m.kind)),
    fwd = f[0].kind === 'nose' ? (f[0].gx < f[1].gx ? 1 : -1) : f[1].gx < f[0].gx ? 1 : -1, // 1：機頭在左邊
    px = (/** @type {number} */ u) => (fwd > 0 ? X + W * u : X + W * (1 - u)), // u 由機頭往機尾
    body = dark ? '#1a1816' : '#dfe3e8',
    metal = dark ? '#1a1816' : '#b8bec7';
  if (k === 'wing') {
    const up = n.gy < f[0].gy, // 機身在下方
      py = (/** @type {number} */ v) => (up ? Y + H * (1 - v) : Y + H * v); // v 由機身往翼尖
    g.fillStyle = metal;
    g.beginPath();
    g.moveTo(px(0.02), py(-0.2));
    g.lineTo(px(0.62), py(0.96));
    g.lineTo(px(0.8), py(0.96));
    g.lineTo(px(0.72), py(-0.2));
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(40,46,54,.45)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(px(0.6), py(-0.05));
    g.lineTo(px(0.75), py(0.9));
    g.stroke();
    g.fillStyle = dark ? '#141210' : '#6d747e';
    scRR(g, Math.min(px(0.06), px(0.34)), py(0.42) - H * 0.09, W * 0.28, H * 0.18, H * 0.08);
    g.fill();
    return;
  }
  const y0 = Y + H * 0.2,
    h = H * 0.6;
  if (k === 'tail') {
    g.fillStyle = metal;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(px(0.35), Y + H * (0.5 + s * 0.22));
      g.lineTo(px(0.78), Y + H * (0.5 + s * 0.62));
      g.lineTo(px(0.94), Y + H * (0.5 + s * 0.62));
      g.lineTo(px(0.8), Y + H * (0.5 + s * 0.12));
      g.closePath();
      g.fill();
    }
  }
  g.fillStyle = body;
  g.beginPath();
  if (k === 'nose') {
    g.moveTo(px(1), y0);
    g.quadraticCurveTo(px(0.25), y0, px(0.12), Y + H * 0.5);
    g.quadraticCurveTo(px(0.25), y0 + h, px(1), y0 + h);
  } else if (k === 'tail') {
    g.moveTo(px(0), y0);
    g.quadraticCurveTo(px(0.55), y0 + h * 0.06, px(0.97), Y + H * 0.46);
    g.lineTo(px(0.97), Y + H * 0.54);
    g.quadraticCurveTo(px(0.55), y0 + h * 0.94, px(0), y0 + h);
  } else g.rect(X, y0, W, h);
  g.closePath();
  g.fill();
  if (dark) return;
  if (k === 'nose') {
    g.fillStyle = 'rgba(30,40,55,.85)';
    g.fillRect(Math.min(px(0.36), px(0.46)), Y + H * 0.36, W * 0.1, H * 0.28);
  } else if (k === 'tail') {
    g.fillStyle = '#c8332c';
    g.fillRect(Math.min(px(0.4), px(0.92)), Y + H * 0.465, W * 0.52, H * 0.07);
  } else {
    // 兩側舷窗與走道
    g.fillStyle = 'rgba(60,90,130,.7)';
    for (let x = X + 6; x < X + W - 4; x += 9) {
      g.fillRect(x, y0 + 3, 4, 3);
      g.fillRect(x, y0 + h - 6, 4, 3);
    }
    g.fillStyle = 'rgba(110,120,134,.28)';
    g.fillRect(X, Y + H * 0.47, W, H * 0.06);
  }
}
/** 機身旁的滑梯（黃）與接駁梯（灰），走出來的旅客畫成小圓點 @param {CanvasRenderingContext2D} g @param {any} B @param {any} n @param {number[]} r */
function airExitDraw(g, B, n, r) {
  const P = airPaxOf(B);
  if (!P || !/^(slide|stairs)$/.test(P.way)) return;
  const [X, Y, W, H] = r,
    sl = P.way === 'slide',
    gy = B.gear ? B.L.N[B.gear.c].gy > n.gy : 1,
    d = gy ? -1 : 1, // 從沒有冒煙的那一側下機
    y0 = gy ? Y + H * 0.2 : Y + H * 0.8,
    len = H * (sl ? 0.75 : 0.62);
  if (!sl && B.L.N.find((/** @type {any} */ m) => m.kind === 'fuse') !== n) return;
  const x0 = X + W * 0.18;
  g.save();
  g.fillStyle = sl ? '#e9c13b' : '#8c939c';
  g.fillRect(x0 - W * 0.05, d > 0 ? y0 : y0 - len, W * 0.1, len);
  g.strokeStyle = 'rgba(0,0,0,.35)';
  g.lineWidth = 1;
  if (!sl)
    for (let i = 1; i < 7; i++) {
      g.beginPath();
      g.moveTo(x0 - W * 0.05, y0 + (d * len * i) / 7);
      g.lineTo(x0 + W * 0.05, y0 + (d * len * i) / 7);
      g.stroke();
    }
  if (P.n > 0 && P.t > (sl ? 3 : 14))
    for (let i = 0; i < 4; i++) {
      const ph = (S.t * (sl ? 0.7 : 0.35) + i / 4) % 1;
      g.fillStyle = ['#e0c3a0', '#8fb3d8', '#d88f8f', '#a9cf98'][i];
      g.beginPath();
      g.arc(x0, y0 + d * len * ph, 3, 0, TAU);
      g.fill();
    }
  g.restore();
}

// ===== 現場人員怎麼說 =====
/** @param {any} _inc @param {any} B @param {string} k */
function tacRampCiv(_inc, B, k) {
  const sc = B.sc && B.sc.k;
  if (sc === 'hotbrake')
    return {
      who: '機上還有 ' + B.gear.P.n + ' 位旅客，都還坐在位子上。',
      fire: tacCel(B, 0, B.gear.c).h > 0.04 ? '輪子燒起來了！' : '還沒有看到火，輪子一直在冒煙。',
      gas: '是煞車燒焦的味道，沒有聞到燃油味。',
      lock: '艙門要請機長開，接駁梯我們可以開過來。',
      layout: '輪子兩邊不要站人，要靠近請從機頭或機尾。',
    }[k];
  if (sc === 'fuelspill')
    return {
      who: B.spill.P.n ? '機上有 ' + B.spill.P.n + ' 位旅客，已經停止登機。' : '旅客都回航廈了。',
      fire: B.spill.lit ? '油面燒起來了！' : '還沒有起火，可是地上都是油。',
      gas: '很濃的燃油味，站久了頭會暈。',
      lock: '機坪沒有鎖，跟著引導車進來就可以。',
      layout: '油從加油車那邊流過來，旁邊還有一架飛機。',
    }[k];
  return undefined;
}

registerTacScenario({
  id: 'airramp',
  priority: 44,
  lay: tacRampLay,
  init: (inc, B, T) =>
    T.sc === 'hotbrake' ? tacBrakeInit(inc, B) : T.sc === 'fuelspill' ? tacSpillInit(inc, B) : false,
  // 輪胎還很燙時，不讓人從側面靠近
  refuse: (B, q, k, _f, c, rt) => {
    const G = B.gear;
    if (!G || k === 'exit' || q.ty === 'robot' || G.t <= TAC_BRK_HOT || tacCel(B, 0, G.c).h > 0.04) return '';
    return c === G.c || rt.some((/** @type {number[]} */ p) => p[1] === G.c || G.side.includes(p[1]))
      ? '拒絕：輪胎隨時會爆，碎片往側面飛；等溫度降下來再靠近'
      : '';
  },
  prog: (B) => {
    const G = B.gear,
      F = B.spill,
      P = airPaxOf(B);
    if ((!G && !F) || B.peak > 0) return null;
    const p = 1 - P.n / P.n0;
    if (G) return 0.7 * Math.min(1, Math.max(0, (0.9 - G.t) / (0.9 - TAC_BRK_COOL))) + 0.3 * p;
    return ((B.leak.on ? 0 : 1) + (F.ign === 2 ? 1 : 0) + F.foam + (F.tow === 2 ? 1 : 0) + p) / 5;
  },
  readyDone: (B) => {
    const G = B.gear,
      F = B.spill;
    if (G) return G.t <= TAC_BRK_COOL && !G.P.n;
    return !F || (F.ign === 2 && F.foam >= 1 && F.tow === 2 && !F.P.n);
  },
  civ: tacRampCiv,
  done: (B) => (B.gear ? '煞車已冷卻，客機交回航務' : B.spill ? '油面已控制，等候清除油污' : ''),
  draw: tacRampDraw,
  overlay: (g, G, B) => {
    if (B.gear || B.cabin) for (const n of B.L.N) if (n.kind === 'fuse') airExitDraw(g, B, n, G.r(n.c));
  },
});
