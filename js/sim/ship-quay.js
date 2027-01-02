// 港區事故（KIND_SET.quay）也用這裡的碼頭與船；以下是船舶火警的地點與船：一定靠在海邊的碼頭；漁港是漁船，商港是貨輪。船員人數、外籍船員與報案內容都在成案時決定
'use strict';

/** 海面方向 → 碼頭方向（船身和碼頭平行，碼頭在海的對面） @type {Record<string, string>} */
const SHIP_OPP = { n: 's', s: 'n', e: 'w', w: 'e' };
const SHIP_NAT = ['印尼', '越南', '菲律賓'];

/** 各格查過的結果：0 還沒查、1 不是海、2 是海；地圖重建（spawnCands）時清掉 */
let SEAC = new Uint8Array(NN);
/** 這一格是不是海（河道與湖泊不算） @param {number} x @param {number} y */
function seaCell(x, y) {
  if (x < 0 || y < 0 || x >= N || y >= N) return false;
  const k = K(x, y);
  if (!SEAC[k]) SEAC[k] = TR[k] === 1 && !RD[k] && waterName(x, y) === '海岸' ? 2 : 1;
  return SEAC[k] === 2;
}
/** 旁邊的海面方向；同時有好幾面時，挑背對道路的那一面（車停碼頭、船在外側） @param {number} x @param {number} y */
function shipSeaSide(x, y) {
  let r = '';
  for (const s of TAC_SIDES) {
    const v = TAC_SDV[s];
    if (!seaCell(x + v[0], y + v[1])) continue;
    if (RD[K(x - v[0], y - v[1])]) return s;
    r = r || s;
  }
  return r;
}
/** 附近兩格內是漁港 @param {number} x @param {number} y */
function shipAtFishPort(x, y) {
  for (let dx = -2; dx <= 2; dx++)
    for (let dy = -2; dy <= 2; dy++)
      if (x + dx >= 0 && y + dy >= 0 && x + dx < N && y + dy < N && FPORT.has(K(x + dx, y + dy))) return true;
  return false;
}
/** 船身蓋到的三格都是海：不會壓在旁邊的道路或防波堤上 @param {number} x @param {number} y */
function shipBerth(x, y) {
  const v = TAC_SDV[shipSeaSide(x, y)];
  return !!v && [-1, 0, 1].every((k) => seaCell(x + v[0] + v[1] * k, y + v[1] + v[0] * k));
}
/** 候選災點裡可以靠船的格：漁港與商港各約一半 @param {number[][]} cand @returns {number[][]} */
function shipCands(cand) {
  const sea = cand.filter((c) => shipSeaSide(c[0], c[1]) && nbRoad(c[0], c[1])),
    // 漁船短，商港的貨輪要整段碼頭外都是水
    fish = sea.filter((c) => shipAtFishPort(c[0], c[1])),
    port = sea.filter((c) => ter(c[0], c[1]) === 3 && !shipAtFishPort(c[0], c[1]) && shipBerth(c[0], c[1]));
  if (!fish.length && !port.length) return sea;
  return !port.length || (fish.length && rng() < 0.5) ? fish : port;
}

/** 港區事故的船：貨輪靠在商港的長碼頭；渡輪、落海車輛、油污在哪個碼頭都可以 @type {Record<string, string>} */
const QUAY_VES = { crewsick: 'cargo', holdgas: 'cargo', cranehit: 'cargo', dgbox: 'yard', ferryhit: 'ferry' };
/** 港區事故的候選地點；渡輪優先在渡輪站附近 @param {string} k @param {number[][]} cand @returns {number[][]} */
function quayCands(k, cand) {
  const sea = cand.filter((c) => shipSeaSide(c[0], c[1]) && nbRoad(c[0], c[1])),
    port = sea.filter((c) => ter(c[0], c[1]) === 3 && !shipAtFishPort(c[0], c[1])),
    long = port.filter((c) => shipBerth(c[0], c[1]));
  if (k === 'ferryhit') {
    const P = LMK.filter((m) => m.k === 'ferry').map((m) => [m.x0, m.y0]),
      near = sea.filter((c) => P.some((p) => Math.abs(p[0] - c[0]) + Math.abs(p[1] - c[1]) <= 4)),
      wide = near.filter((c) => shipBerth(c[0], c[1]));
    return wide.length ? wide : near.length ? near : long.length ? long : sea;
  }
  if (!QUAY_VES[k]) return sea;
  return long.length ? long : port.length ? port : sea;
}
/** 這一格適不適合這種港區事故（快速戰術挑地點用） @type {{ src: any, m: Record<string, Set<number>> }} */
const QUAY_OK = { src: null, m: {} };
/** @param {string} k @param {number} x @param {number} y */
function quayOK(k, x, y) {
  if (QUAY_OK.src !== SPAWNC) Object.assign(QUAY_OK, { src: SPAWNC, m: {} });
  QUAY_OK.m[k] = QUAY_OK.m[k] || new Set(quayCands(k, SPAWNC).map((c) => K(c[0], c[1])));
  return QUAY_OK.m[k].has(K(x, y));
}
/** 成案時決定靠在哪一側、什麼船 @param {Incident} inc */
function quaySpawn(inc) {
  const pm = inc.pm;
  pm.seaSd = shipSeaSide(inc.x, inc.y) || SHIP_OPP[tacDirOf(inc.ax - inc.x, inc.ay - inc.y)];
  if (QUAY_VES[inc.k]) pm.ves = QUAY_VES[inc.k];
  if (inc.k !== 'ferryhit') shipAddr(inc);
}

/** 報案內容：fish 漁船、cargo 貨輪；第三欄 1 表示報案時就說有人沒出來，第四欄 1 表示旁邊綁著別的船 @type {Record<string, any[]>} */
const SHIP_DLG = {
  fish: [
    ['漁港這邊一艘漁船在燒，機艙一直冒黑煙', '船上好像還有外籍漁工在睡覺，沒看到人出來', 1],
    ['碼頭有艘漁船機艙起火，火已經燒到駕駛台了', '旁邊還綁著別的船，怕會一起燒', 0, 1],
    ['我是船長，我的漁船機艙冒煙，滅火器噴了沒用', '漁工都上岸了，船上還有柴油', 0],
    ['漁港有漁船失火，煙好大', '有漁工說他朋友還在下面艙間，講話我聽不太懂', 1],
  ],
  cargo: [
    ['碼頭有艘貨輪機艙起火，煙從煙囪旁邊一直冒出來', '船員有的跑下來了，還有人在下面艙間', 1],
    ['港區這艘貨船住艙在冒黑煙', '船上大部分是外籍船員，英文我也講不清楚，有幾個沒看到', 1],
    ['我是船務代理，貨輪靠泊中機艙失火', '船長說人都到甲板集合了，正在點名', 0],
    ['看到貨船甲板有火光，一直有煙飄到碼頭上來', '船員拿水管在噴，壓不下來', 0],
  ],
};
/** 報案說的地點：哪個漁港、幾號碼頭；原本的地址放在後面 @param {Incident} inc */
function shipAddr(inc) {
  if (inc.lm || inc.addrKind === 'lmk') return;
  const v = FVIL.slice().sort(
      (a, b) => Math.hypot(a.p[0] - inc.x, a.p[1] - inc.y) - Math.hypot(b.p[0] - inc.x, b.p[1] - inc.y),
    )[0],
    cue =
      shipAtFishPort(inc.x, inc.y) && v
        ? v.n + '碼頭'
        : '商港 ' + (1 + Math.floor(hsh(inc.x, inc.y) * 120)) + ' 號碼頭';
  inc.addr = cue + '（' + inc.addr + '）';
  inc.addrCue = cue;
  inc.addrKind = 'lmk_near';
}
/** 碼頭旁看得到那艘船；船員急病的貨輪在外海錨地，改成進港才會靠過來 @param {any} inc */
function quayShipOn(inc) {
  if (inc.k === 'ship') return true;
  const pm = inc.pm || {};
  if (!pm.ves || pm.ves === 'yard') return false;
  return inc.k !== 'crewsick' || !!(pm.ch && pm.ch.m === 'pilot' && pm.ch.ok);
}
/** 災點在地圖上的偏移：船靠在碼頭外的水面，國道案件在車道上 @param {any} inc @returns {number[]} */
function incOff(inc) {
  const v = quayShipOn(inc) && TAC_SDV[inc.pm.seaSd];
  return v ? [v[0] * 0.95, v[1] * 0.95] : hwOff(inc.x, inc.y);
}
/** 成案時決定船型、方位與船員 @param {Incident} inc */
function shipSpawn(inc) {
  const pm = inc.pm,
    sea = shipSeaSide(inc.x, inc.y) || SHIP_OPP[tacDirOf(inc.ax - inc.x, inc.ay - inc.y)];
  pm.ves = shipAtFishPort(inc.x, inc.y) ? 'fish' : 'cargo';
  pm.seaSd = sea;
  shipAddr(inc);
  const D = pick(SHIP_DLG[pm.ves]),
    fish = pm.ves === 'fish',
    n = fish ? 5 + Math.floor(rng() * 4) : 13 + Math.floor(rng() * 7);
  pm.sc = [D[0], D[1]];
  pm.miss = D[2];
  pm.raft = fish && (D[3] || rng() < 0.35) ? 1 : 0;
  pm.crew = { n, fr: Math.round(n * (fish ? 0.6 + rng() * 0.2 : 0.75 + rng() * 0.2)), nat: pick(SHIP_NAT) };
  inc.nm = fish ? '船舶火警（漁船）' : '船舶火警（貨輪）';
}
