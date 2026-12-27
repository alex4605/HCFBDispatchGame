// 船舶火警（漁船、貨輪）：靠碼頭的一側是舷梯口，外海側只有海巡的巡防艇碰得到
// 版面：船身與碼頭平行，中央通道、一座艙梯，艏艉各一大間；甲板名稱與艙間用途依船型
// 船體狀態在 B.ship（水載、傾斜、海巡的射水方式、船員），每幀更新在 tac-ship-run.js，畫面在 tac-ship-draw.js
'use strict';
Object.assign(TACK, {
  ship: { f: [3, 3], lay: 'corridor', k: [2, 3], b: 1, bfN: 1, ofB: 0, cv: 'ship', sc: 'ship' },
});
Object.assign(TAC_RK, {
  engine: { n: '機艙', fk: 1.4, sr: 1.3 },
  steer: { n: '舵機室', fk: 0.8, sr: 0.7 },
  hold: { n: '貨艙', fk: 1.4, sr: 1.5 },
  fhold: { n: '漁艙', fk: 0.9, sr: 1.2 },
  cabin: { n: '船員艙', fk: 1.15, sr: 1.1 },
  mess: { n: '餐廳', fk: 1.1, sr: 1 },
  gear: { n: '漁具間', fk: 1.5, sr: 1.1 },
  bridge: { n: '駕駛台', fk: 1, sr: 0.8 },
  deck: { n: '露天甲板', fk: 0.3, sr: 0.3 },
});
/** 一條水線全開幾秒會讓船沉（水全部留在船上時） */
const SHIP_CAP = { fish: 85, cargo: 150 };
const SHIP_NM = { fish: '漁船', cargo: '貨輪' };
/** 傾斜幾度：進水越多傾得越快 @param {any} sh */
const tacShipList = (sh) => Math.round(24 * Math.pow(sh.wt, 1.3));
const SHIP_NOGO = 12; // 傾斜到這個角度，不再讓人上船

/** 船型決定樓層、大小與方位（舊存檔沒有船型時看報案內容） @param {any} inc @param {any} T */
function tacShipVar(inc, T) {
  const pm = inc.pm;
  T.ves = pm.ves || (/漁船/.test(T.txt) ? 'fish' : 'cargo');
  T.f = T.ves === 'fish' ? [2, 2] : [3, 4];
  T.sea = pm.seaSd || SHIP_OPP[tacDirOf(inc.ax - inc.x, inc.ay - inc.y)];
  T.qfd = SHIP_OPP[T.sea]; // 版面以碼頭在北建立，再轉到實際方位
}
/** @param {any} D 見 tacLayBlocks */
function tacLayShip(D) {
  const { R, L, SW, K, add, room, cuts, hallRow } = D,
    fish = D.T.ves === 'fish',
    rd = fish ? 0.78 : 0.94,
    ch = fish ? 0.46 : 0.54,
    H = rd * 2 + ch,
    y1 = rd + ch,
    aft = fish ? 0.8 : 1,
    mid = fish ? 2.2 + K * 0.3 : 3 + K * 0.55,
    fore = fish ? 0.95 : 1.3,
    GG = 0.46; // 舷梯口寬
  L.ship = 1;
  L.GH = H;
  L.GW = aft + mid + fore;
  L.nm = SHIP_NM[D.T.ves];
  const sx = aft + mid * (0.44 + R() * 0.2) - SW / 2,
    gx = aft + 0.8 + R() * (mid * 0.3);
  add({ ty: 'stair', gx: sx, gy: y1, gw: SW, gh: rd });
  add({ ty: 'hall', gx, gy: 0, gw: GG, gh: rd, lob: 1 }).gangway = 1;
  hallRow(aft, aft + mid, 0.9, 1.4, rd, ch);
  const band = (a, b, y) => {
    const xs = cuts(a, b, 0.76, 1.25);
    for (let i = 0; i < xs.length - 1; i++) room(xs[i], y, xs[i + 1] - xs[i], rd, 'cabin');
  };
  band(aft, gx, 0);
  band(gx + GG, aft + mid, 0);
  band(aft, sx, y1);
  band(sx + SW, aft + mid, y1);
  room(0, 0, aft, H, 'steer').aft = 1;
  room(aft + mid, 0, fore, H, 'hold').fore = 1;
}
/** 各層甲板的名稱 @param {string} ves @param {number} F */
const tacShipDecks = (ves, F) =>
  ves === 'fish'
    ? ['機艙', '主甲板', '駕駛甲板']
    : ['機艙', '主甲板', ...(F > 4 ? ['下住艙甲板', '上住艙甲板'] : ['住艙甲板']), '駕駛甲板'];
/** 各層艙間用途；艏艉在主甲板以上是露天甲板 @param {any} B @param {any} sh */
function tacShipRooms(B, sh) {
  const fish = sh.ves === 'fish',
    mids = B.L.N.filter((n) => n.ty === 'room' && !n.fore && !n.aft),
    use = (x, k) => {
      x.k = k;
      x.fk = TAC_RK[k].fk;
      if (k === 'hold') x.deep = 1;
      if (k !== 'deck') return;
      x.fu = 0.35;
      x.v = 1;
      x.srch = 1;
      x.sl = 2;
      x.s = 0;
    };
  for (const n of B.L.N) {
    if (n.ty !== 'room') continue;
    for (let f = 0; f < B.F; f++) {
      const x = tacCel(B, f, n.c),
        i = mids.indexOf(n),
        top = f === B.F - 1;
      if (f < B.bf) use(x, n.aft ? 'steer' : n.fore ? (fish ? 'fhold' : 'hold') : 'engine');
      else if (n.fore || (n.aft && f > B.bf)) use(x, 'deck');
      else if (n.aft) use(x, fish ? 'gear' : 'steer');
      else if (top) use(x, i < 2 ? 'bridge' : 'cabin');
      else if (f === B.bf) use(x, i === 0 ? 'mess' : i === 1 && fish ? 'gear' : 'cabin');
      else use(x, 'cabin');
    }
    // 貨艙與機艙之間是水密隔艙，不像地下停車場整層相通
    if (n.fore) {
      n.nbO = n.nb.slice();
      for (const m of B.L.N) if (m !== n && m.nbO) m.nbO = m.nbO.filter((o) => o !== n.c || m.nb.includes(n.c));
    }
  }
}
/** 報案時已經燒了一陣：機艙好幾個隔間在燒，上面一兩間船員艙也燒起來，煙灌滿通道與艙梯 @param {any} B @param {boolean} fish @param {number} pg 進場前已處理的比例 */
function tacShipIgnite(B, fish, pg) {
  const R = rng;
  for (const x of B.cells) {
    x.h = x.s = x.gh = 0;
    x.o2 = 20.9;
  }
  const eng = B.cells.filter((x) => x.f < B.bf && x.k === 'engine'),
    o = pick(eng),
    near = eng.slice().sort((a, b) => tacGd(B, o.c, a.c) - tacGd(B, o.c, b.c)),
    lit = (x, h) => {
      x.h = h * (1 - pg);
      x.s = Math.min(1, h + 0.25);
    };
  near.slice(0, fish ? 3 : 4).forEach((x, i) => lit(x, (fish ? 0.68 : 0.74) - i * 0.13 + R() * 0.08));
  near
    .map((x) => tacCel(B, B.bf, x.c))
    .filter((x) => x.k !== 'deck')
    .slice(0, fish ? 1 : 2)
    .forEach((x, i) => lit(x, 0.42 - i * 0.12 + R() * 0.1));
  for (const n of B.L.N)
    if (n.ty === 'hall') {
      tacCel(B, 0, n.c).s = 0.7;
      tacCel(B, B.bf, n.c).s = 0.35;
    }
  B.of = o.f;
  B.oc = o.c;
}
/** 點名：沒下船的人數（含在窗邊呼救的）、其中幾名外籍、岸上點到幾名 @param {any} sh @param {number} n */
function tacShipMiss(sh, n) {
  sh.miss = n;
  sh.missF = n ? Math.min(n, Math.max(1, Math.round((n * sh.crew.fr) / sh.crew.n))) : 0;
  sh.ashore = sh.crew.n - n;
}
/** @param {Incident} inc @param {any} B @param {any} T @param {Function} put */
function tacShipInit(inc, B, T, put) {
  if (T.sc !== 'ship') return false;
  const pm = inc.pm,
    R = rng,
    fish = T.ves === 'fish',
    N = B.L.N,
    raft = pm.raft === undefined ? fish && R() < 0.4 : pm.raft;
  /** @type {any} */
  const sh = (B.ship = {
    ves: T.ves,
    sea: T.sea,
    quay: T.qfd,
    dk: tacShipDecks(T.ves, B.F),
    cap: SHIP_CAP[T.ves],
    wt: 0,
    ln: 0,
    pump: {},
    nbs: [], // 旁邊的船（tac-ship-raft.js）
    cg: { m: 'hold', by: '', here: 0, u: 0, sec: 'auto', nr: 0 }, // u 沿岸位置、sec 指定哪一段、nr 靠過去接人
    crew: pm.crew || { n: fish ? 6 : 15, fr: fish ? 4 : 12, nat: '印尼' },
    qs: 0,
    warn: 0,
    sunk: 0,
  });
  sh.nbs = tacShipNbInit(fish, sh.crew.n, raft);
  const m = {};
  for (const s of TAC_SIDES)
    m[s] = s === sh.quay ? { road: 2, big: true, nm: '碼頭' } : { road: 0, big: false, nm: '海面' };
  B.arr = sh.quay;
  tacIndusSides(B, m);
  if (B.hyd) B.hyd.side = sh.quay;
  B.ramp = null;
  tacShipRooms(B, sh);
  // 只有船員艙和漁具間會上鎖；駕駛台、餐廳與通往露天甲板的門平常開著
  for (const [k, x] of tacShipLocks(B)) if (x.k !== 'cabin' && x.k !== 'gear') B.lk.delete(k);
  tacShipIgnite(B, fish, Math.min(0.8, inc.work / inc.dur));
  // 沒下船的人：多半在船員艙，也有人在機艙旁的舵機室；外籍船員在前
  const miss = pm.miss === undefined ? R() < 0.4 : pm.miss;
  sh.miss = miss ? tacRint(1, fish ? 2 : 3) : R() < 0.35 ? 1 : 0;
  tacShipMiss(sh, sh.miss);
  const cab = B.cells.filter((x) => x.f >= B.bf && x.h < 0.05 && ['cabin', 'mess', 'bridge'].includes(x.k)),
    st = N.find((n) => n.aft);
  for (let i = 0; i < sh.miss; i++)
    if (i === 0 && R() < 0.3 && st) put(0, st.c, 1, 0.8, 0);
    else {
      const x = pick(cab);
      put(x.f, x.c, 1, 0.92, 0);
    }
  B.L.varN = SHIP_NM[T.ves] + '，船員 ' + sh.crew.n + ' 名、外籍 ' + sh.crew.fr + ' 名';
  B.sc.brief =
    '船舶火警：機艙起火，鋼板會把熱往上層傳。人車只能從碼頭側的舷梯口上船，外海側要靠海巡。' +
    '射進船裡的水排不掉，太多會傾斜、下沉，要一邊抽水。' +
    (fish ? '漁船小，載不了多少水。' : '機艙有 CO₂ 全區放射，人員撤出後可以放射。');
  return true;
}
/** 位置名稱：主甲板 船員艙 3 @param {any} B @param {number} f @param {number} c */
function tacShipNm(B, f, c) {
  const n = B.L.N[c],
    d = tacFlr(B, f);
  if (n.ty === 'stair') return d + ' 艙梯';
  if (n.ty === 'hall') return d + (n.gangway && f === B.bf ? ' 舷梯口' : ' 通道');
  const r = tacShipRm(B, f, c);
  return r.startsWith(d) ? r : d + ' ' + r;
}
/** 上鎖的門與門後的艙間 @param {any} B @returns {[number, any][]} */
function tacShipLocks(B) {
  return [...B.lk].map((k) => {
    const f = Math.floor(k / (B.W * B.W)),
      r = k - f * B.W * B.W,
      p = [Math.floor(r / B.W), r % B.W];
    return [k, tacCel(B, f, p.find((c) => B.L.N[c].ty === 'room') ?? p[0])];
  });
}
/** 最下層的說法：船是水線下的機艙，建物是地下室 @param {any} B */
const tacBsm = (B) => (B.ship ? '機艙' : '地下室');
/** 艙間短名：同一層有好幾間時加編號（圖上也用這個） @param {any} B @param {number} f @param {number} c */
function tacShipRm(B, f, c) {
  const k = tacK(B, f, c),
    L = B.L.N.filter((n) => n.ty === 'room' && tacK(B, f, n.c) === k).sort((a, b) => a.no - b.no);
  return TAC_RK[k].n + (L.length > 1 ? ' ' + (L.findIndex((n) => n.c === c) + 1) : '');
}
/** 船損 0～1：艙間燒掉多少（露天甲板不算） @param {any} B */
function tacShipDmg(B) {
  let a = 0,
    n = 0;
  for (const x of B.cells) {
    if (x.ty !== 'room' || x.k === 'deck') continue;
    a += Math.min(1, Math.max(0, 1 - x.fu, (x.char || 0) * 0.8));
    n++;
  }
  return n ? a / n : 0;
}
