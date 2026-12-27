// 船舶火警旁邊的船：漁港裡並排綁著 1～3 艘漁船，從靠起火船那艘開始一艘一艘烤到起火；商港是前後船席的貨輪
// 船員不在、引擎是冷的，沒辦法馬上開走：請海巡或救生艇拖（一艘拖船一次只拖一艘）、先射水冷卻，或聯絡船主
// 巡防艇拖船的時候不能射水，先拖哪艘、先冷卻哪艘由指揮官選；側欄與畫面見 tac-ship-raft-draw.js
'use strict';

/** 拖一艘漁船要幾秒；own 是船主自己發動引擎開走 */
const SHIP_TOW = { cg: { n: '巡防艇', t: 20 }, boat: { n: '救生艇', t: 38 }, own: { n: '船主', t: 30 } };
/** in 拖中間那艘要先鬆開外側的船，多花幾倍時間；big 巡防艇拖貨輪的秒數；call 漁船船主、crew 貨輪船員多久會到 */
const SHIP_NB = { in: 1.6, big: 45, call: 50, crew: 25 };

/** 旁邊的船（含已經拖走的） @param {any} sh @returns {any[]} */
function tacShipNbs(sh) {
  if (sh.nb) {
    sh.nbs = [{ k: 'raft', i: 0, p: 0, burn: 0, ...sh.nb }]; // 舊存檔只有一艘
    sh.nb = null;
  }
  return sh.nbs || [];
}
/** 開場時旁邊有哪些船。數量由船員人數推出來，不多抽亂數 @param {boolean} fish @param {number} n 船員人數 @param {any} raft 漁船是否並排綁著 */
function tacShipNbInit(fish, n, raft) {
  const K = fish ? (raft ? ['raft', 'raft', 'raft'].slice(0, 1 + (n % 3)) : []) : [n & 1 && 'bow', n & 2 && 'stern'];
  return K.filter(Boolean).map((k, i) => ({ k, i, h: 0, burn: 0, p: i }));
}
/** 還在旁邊的 @param {any} B */
const tacShipNbOn = (B) => tacShipNbs(B.ship).filter((n) => !n.gone);
/** 還並排綁著的漁船，由內往外 @param {any} B */
const tacShipRafts = (B) => tacShipNbOn(B).filter((n) => n.k === 'raft');
/** 起火船外側還綁著船 @param {any} B */
const tacShipRaftOn = (B) => !B.ship.sunk && tacShipRafts(B).length > 0;
/** 名稱 @param {any} B @param {any} n */
const tacShipNbNm = (B, n) =>
  n.k === 'bow' ? '前方船席的貨輪'
    : n.k === 'stern' ? '後方船席的貨輪'
      : tacShipNbs(B.ship).filter((x) => x.k === 'raft').length > 1 ? '併靠第 ' + (n.i + 1) + ' 艘漁船' : '隔壁漁船'; // prettier-ignore

/** 外海側的火有多大（機艙隔著水線，影響小） @param {any} B */
const tacShipSeaHot = (B) =>
  B.cells.reduce((s, x) => s + (B.L.N[x.c].edge.includes(B.ship.sea) ? Math.max(0, x.h - 0.1) : 0) * (x.f < B.bf ? 0.25 : 1), 0); // prettier-ignore
/** 靠船頭或船艉那一端的火有多大 @param {any} B @param {string} k */
function tacShipEndHot(B, k) {
  const f = B.L.N.find((/** @type {any} */ n) => n.fore),
    d = Math.sign(tacSeaU(B, f.c)) * (k === 'bow' ? 1 : -1);
  let s = 0;
  for (const x of B.cells)
    s += Math.max(0, x.h - 0.1) * Math.pow(Math.max(0, (1 + d * tacSeaU(B, x.c)) / 2), 1.5) * (x.f < B.bf ? 0.25 : 1);
  return s * Math.max(0, 1 - tacShipDist(B) * 4);
}
/** 這艘船每秒被烤熱多少 @param {any} B @param {any} n */
function tacShipNbHeat(B, n) {
  if (n.k !== 'raft') return tacShipEndHot(B, n.k) * 0.003;
  const L = tacShipRafts(B),
    j = L.indexOf(n);
  // 最靠近的直接被起火船烤；外面的由隔壁那艘傳過去
  return (
    tacShipSeaHot(B) * (j ? 0.003 : 0.02) + (j ? L[j - 1].burn * 0.035 : 0) + (L[j + 1] ? L[j + 1].burn * 0.02 : 0)
  );
}
/** 這艘船分到多少冷卻水：巡防艇全力約 1，加上碼頭的消防車與船員自己拉的水帶 @param {any} B @param {any} n */
function tacShipNbCool(B, n) {
  const sh = B.ship,
    c = sh.cg,
    near = n.k === 'raft' && tacShipRafts(B)[0] === n;
  let k = (sh.ck && sh.ck[n.i]) || 0;
  if (n.own) k += 0.35;
  if (c.here && c.jet > 0.3)
    if (c.m === 'fire') k += near ? 0.75 : 0;
    else if (c.m === 'cool') k += c.tgt === n.i ? 1 : c.tgt === undefined && n.k === 'raft' ? (near ? 1 : 0.4) : 0;
  return k;
}

/** 現場能拖船的消防救生艇 @param {any} B */
const tacShipTowBoat = (B) => B.sq.find((q) => q.ty === 'boat' && !q.down && !q.gone && !q.carry);
/** 最需要先處理的：燒得最兇，其次最燙；一樣燙先處理外面的，比較好拖 @param {any[]} L */
const tacShipNbSort = (L) => L.slice().sort((a, b) => b.burn - a.burn || b.h - a.h || b.i - a.i);
/** 能不能請這艘船去拖；不行就回傳原因 @param {any} B @param {string} k cg 巡防艇、boat 救生艇 @param {any} n */
function tacShipTowWhy(B, k, n) {
  const sh = B.ship;
  if (!n || n.gone) return '旁邊沒有船要拖';
  if (n.by) return tacShipNbNm(B, n) + '已經在離開了';
  if (k === 'boat' && n.k !== 'raft') return '救生艇馬力不夠，拖不動貨輪';
  if (k === 'cg' ? !sh.cg.here : !tacShipTowBoat(B)) return k === 'cg' ? '海巡巡防艇還沒到' : '現場沒有救生艇';
  if (tacSeaTowBy(sh, k)) return SHIP_TOW[/** @type {'cg' | 'boat'} */ (k)].n + '正在拖別的船，一次只能拖一艘';
  return '';
}
/** 解纜拖開 @param {any} inc @param {any} B @param {string} v cg 巡防艇、boat 救生艇；「cg:1」指定哪一艘，沒指定就拖最危險的 @param {number} [quiet] */
function tacShipTow(inc, B, v, quiet) {
  const sh = B.ship,
    [k, i] = v.split(':'),
    n = i === undefined ? tacShipNbSort(tacShipNbOn(B).filter((x) => !x.by))[0] : tacShipNbs(sh)[+i],
    w = tacShipTowWhy(B, k, n);
  if (w) {
    if (!quiet) msg = w;
    return false;
  }
  const L = tacShipRafts(B),
    inn = n.k === 'raft' && L.indexOf(n) < L.length - 1;
  n.by = k;
  n.t = n.t0 =
    (n.k === 'raft' ? SHIP_TOW[/** @type {'cg' | 'boat'} */ (k)].t * (inn ? SHIP_NB.in : 1) : SHIP_NB.big) *
    (k === 'cg' ? syncMult('cga') : 1);
  n.side = inn ? 1 : 0;
  if (k === 'cg') {
    sh.cg.m = 'hold';
    sh.cg.jet = 0;
    sh.cg.ask = 0;
  }
  radio(
    inc,
    k === 'cg' ? '海巡' : tacShipTowBoat(B).cs,
    '收到，解開' +
      tacShipNbNm(B, n) +
      '的纜繩，拖到外面去。' +
      (inn ? '它外側還綁著船，要先鬆開，會比較久。' : '') +
      (k === 'cg' ? '拖的時候不能射水。' : ''),
  );
  return true;
}
/** 聯絡船主：漁船船主回來發動引擎自己開走；貨輪主機要好幾個小時才能發動，船員只能拉水帶自保 @param {any} inc @param {any} B */
function tacShipOwnCall(inc, B) {
  const sh = B.ship,
    L = tacShipNbOn(B);
  if (sh.own || !L.length || sh.sunk) return false;
  const raft = L[0].k === 'raft';
  sh.own = { t: raft ? SHIP_NB.call : SHIP_NB.crew };
  radio(
    inc,
    '現場',
    raft
      ? '請漁會聯絡旁邊' + (L.length > 1 ? '幾艘漁船' : '漁船') + '的船主，回來把船開走。'
      : '請港務通知前後船席的船員，在甲板上拉水帶冷卻自己的船。',
  );
  return true;
}
/** 船主到了：從最外面那艘開始，一次開走一艘；已經起火或太燙的不敢上去 @param {any} inc @param {any} B @param {number} dt */
function tacShipOwn(inc, B, dt) {
  const o = B.ship.own,
    L = tacShipNbOn(B);
  if (!o || !L.length) return;
  if (o.t > 0) {
    o.t -= dt;
    if (o.t > 0) return;
    if (L[0].k === 'raft') radio(inc, '現場', '船主到了，從最外面那艘開始發動引擎，一艘一艘開走。');
    else radio(inc, '現場', '旁邊貨輪的船員開始在甲板上射水，冷卻自己的船。');
  }
  if (L[0].k !== 'raft') {
    for (const n of L) n.own = 1;
    return;
  }
  const n = L.filter((x) => !x.by).pop();
  if (!n || n.burn || n.h > 0.6 || L.some((x) => x.by === 'own')) return;
  if (L.indexOf(n) < L.length - 1) return; // 外側還有船正在拖，擋著出不去
  n.by = 'own';
  n.t = n.t0 = SHIP_TOW.own.t;
}
/** 拖開或自己開走了 @param {any} inc @param {any} B @param {any} n */
function tacShipNbGone(inc, B, n) {
  n.gone = 1;
  n.goneT = S.t;
  const nm = tacShipNbNm(B, n);
  radio(
    inc,
    n.by === 'cg' ? '海巡' : n.by === 'own' ? '船主' : '救生艇',
    n.by === 'own'
      ? nm + '發動了，我開到外面去。'
      : n.burn
        ? nm + '拖到外面了，我們在外海把它的火打掉。'
        : nm + '拖開了，沒有燒到。',
  );
  tacEvt(inc, B, 'milestone', nm + (n.by === 'own' ? '開走' : '拖開') + (n.burn ? '（已經燒到）' : ''));
}
/** 每幀：烤熱、起火、拖開 @param {any} inc @param {any} B @param {number} dt */
function tacShipRaft(inc, B, dt) {
  const sh = B.ship,
    over = sh.sunk || !tacShipLit(B); // 起火船的火滅了：現場的水全部轉過來打鄰船
  tacShipOwn(inc, B, dt);
  for (const n of tacShipNbOn(B)) {
    n.p = tacSeaStepU(n.p, n.k === 'raft' ? tacShipRafts(B).indexOf(n) : 0, dt * 0.2); // 裡面的船拖走後，外面的靠過來
    if (n.by) {
      n.t -= dt;
      if (n.t <= 0) {
        tacShipNbGone(inc, B, n);
        continue;
      }
    }
    const k = tacShipNbCool(B, n),
      nm = tacShipNbNm(B, n);
    if (!n.burn) {
      const heat = over ? 0 : tacShipNbHeat(B, n) * Math.max(0.12, 1 - 0.7 * k);
      n.h = Math.max(0, n.h + dt * (heat - 0.0012 - 0.004 * k));
      if (n.h > 0.35 && !n.say) {
        n.say = 1;
        radio(inc, '船長', nm + '的船殼都燙了，快把它拖開或先射水，不然會一起燒！');
        tacEvt(inc, B, 'warn', nm + '船殼發燙');
      }
      if (n.h >= 1) {
        n.burn = n.pk = 0.15;
        if (n.by === 'own') n.by = ''; // 來不及開走，船主下船
        radio(inc, '安全官', nm + '也燒起來了！');
        tacEvt(inc, B, 'danger', '火延燒到' + nm, 1);
      }
      continue;
    }
    n.burn = Math.min(1, n.burn + dt * (over ? -0.02 : 0.006 - 0.014 * k));
    n.pk = Math.max(n.pk || 0, n.burn);
    if (n.burn <= 0) {
      n.burn = 0;
      n.h = 0.4;
      radio(inc, '現場', nm + '的火打掉了，繼續射水降溫。');
      tacEvt(inc, B, 'milestone', nm + '火勢撲滅');
    } else if (!over) tacShipNbBack(B, n, dt);
  }
  if (sh.cg.tgt !== undefined && (!tacShipNbs(sh)[sh.cg.tgt] || tacShipNbs(sh)[sh.cg.tgt].gone)) sh.cg.tgt = undefined;
}
/** 兩艘一起燒，熱也會烤回來 @param {any} B @param {any} nb @param {number} dt */
function tacShipNbBack(B, nb, dt) {
  if (nb.k === 'raft' && tacShipRafts(B)[0] !== nb) return;
  for (const n of B.L.N) {
    if (n.ty !== 'room' || !(nb.k === 'raft' ? n.edge.includes(B.ship.sea) : nb.k === 'bow' ? n.fore : n.aft)) continue;
    const x = tacCel(B, B.bf, n.c);
    if (x.fu > 0 && x.k !== 'deck') x.h = Math.min(1, x.h + dt * 0.003 * nb.burn);
  }
}
/** 自動編組：先聯絡船主；漁船發燙就拖，貨輪先靠水冷卻、真的燙了才拖 @param {any} inc @param {any} B */
function tacShipRaftAI(inc, B) {
  if (B.ship.sunk || !tacShipLit(B)) return;
  if (S.t - B.t0 > 10) tacShipOwnCall(inc, B);
  for (const n of tacShipNbSort(tacShipNbOn(B).filter((x) => !x.by))) {
    if (!n.burn && n.h < (n.k === 'raft' ? 0.3 : 0.6)) continue;
    if (B.ship.cg.pk || !tacShipTow(inc, B, 'cg:' + n.i, 1)) tacShipTow(inc, B, 'boat:' + n.i, 1);
  }
}
/** 沉船戰術：先把外側綁著的漁船拖開，由外往內 @param {any} inc @param {any} B */
function tacShipRaftClear(inc, B) {
  const n = tacShipRafts(B)
    .filter((x) => !x.by)
    .pop();
  if (n && !tacShipTow(inc, B, 'cg:' + n.i, 1)) tacShipTow(inc, B, 'boat:' + n.i, 1);
}
/** 請巡防艇改冷卻某一艘鄰船 @param {any} inc @param {any} B @param {number} i */
function tacShipCgTgt(inc, B, i) {
  const n = tacShipNbs(B.ship)[i];
  if (!n || n.gone || !tacShipCgSet(inc, B, 'cool', 'ply')) return false;
  B.ship.cg.tgt = i;
  radio(inc, '海巡', '收到，水砲轉過去冷卻' + tacShipNbNm(B, n) + '。');
  return true;
}
/** 親自指揮時：第一次有鄰船發燙，問先怎麼處理 @param {any} inc @param {any} B */
function tacShipNbAsk(inc, B) {
  const sh = B.ship,
    n = tacShipNbSort(tacShipNbOn(B).filter((x) => !x.by))[0];
  if (sh.sunk || sh.sk || !n || (!n.burn && n.h < 0.35) || !tacShipLit(B) || tacShipNbCool(B, n) > 0.3) return;
  const /** @type {any[][]} */ opts = [],
    nm = tacShipNbNm(B, n);
  for (const k of ['cg', 'boat'])
    if (!tacShipTowWhy(B, k, n))
      opts.push([
        k === 'cg' ? '請海巡先拖它' : '派救生艇先拖它',
        k === 'cg' ? '拖的時候巡防艇不能射水' : '馬力小，比較久',
        (/** @type {any} */ a, /** @type {any} */ b) => tacShipTow(a, b, k + ':' + n.i),
      ]);
  if (tacShipCoolPick(B))
    opts.push([
      '消防車先冷卻它',
      '不必等船，撥一輛車從碼頭射水；它還是留在旁邊',
      (/** @type {any} */ a, /** @type {any} */ b) => tacShipCoolGo(a, b, n.i),
    ]);
  if (!opts.length) return;
  opts.push(['先不管，集中救起火船', '繼續烤下去會起火']);
  tacDecide(
    inc,
    B,
    'shipnb',
    nm + (n.burn ? '燒起來了' : '的船殼發燙') + '，怎麼處理？',
    '船員不在、引擎是冷的，沒辦法馬上開走。' + (tacShipNbOn(B).length > 1 ? '一艘拖船一次只能拖一艘。' : ''),
    opts,
    0,
  );
}
/** 評等：燒到幾艘、多嚴重 @param {any} B @param {Record<string, number>} sc @param {string[]} notes */
function tacShipNbGrade(B, sc, notes) {
  const L = tacShipNbs(B.ship).filter((n) => n.pk);
  if (!L.length) return;
  sc.loss = Math.max(0, sc.loss - Math.min(40, Math.round(10 + 15 * Math.max(...L.map((n) => n.pk)) + 6 * (L.length - 1)))); // prettier-ignore
  notes.push(
    '火燒到旁邊' +
      (L.length > 1 ? ' ' + L.length + ' 艘' : '的') +
      (L[0].k === 'raft' ? '漁船' : '貨輪') +
      '：船殼發燙時先請船拖開，或派消防車從碼頭冷卻',
  );
}
/** 報告的摘要列 @param {any} B @returns {string[][]} */
function tacShipNbSum(B) {
  const L = tacShipNbs(B.ship);
  if (!L.length) return [];
  const b = L.filter((n) => n.pk).length,
    g = L.filter((n) => n.gone && !n.pk).length;
  return [
    [
      L[0].k === 'raft' ? '併靠漁船' : '前後船席',
      L.length + ' 艘：' + (b ? '燒到 ' + b + ' 艘' : '都沒燒到') + (g ? '，移開 ' + g + ' 艘' : ''),
    ],
  ];
}
