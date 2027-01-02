// 案件進線 spawn()
'use strict';
// 案件候選災點快取：地圖生成（含消防學校）後呼叫
let SPAWNC = [];
function spawnCands() {
  SPAWNC = [];
  ZONEC = new Array(NN).fill('');
  SEAC = new Uint8Array(NN);
  for (let x = 1; x < N - 1; x++)
    for (let y = 1; y < N - 1; y++) {
      const k = K(x, y);
      if (RD[k] || TR[k] === 1) continue;
      let near = false;
      for (let i = 0; i < 4; i++)
        if (cls(x + DIR[i][0], y + DIR[i][1])) {
          near = true;
          break;
        }
      if (near && !inFacility(x, y)) SPAWNC.push([x, y]);
    }
}
/** 機場圍牆內的草坪、跑道邊：不是航廈、機坪、貨運站等有人作業的地方，一般案件不會發生在這裡 */
const airGrass = (/** @type {number[]} */ c) => onAirport(c[0], c[1]) && !CROP[K(c[0], c[1])];
/**
 * 抽到機場草坪時，改到航廈、機坪、貨運站、棚廠或油庫；場內都有案件了就改到機場外
 * （迫降的飛機由 air-landing.js 自己選跑道旁的草地，不經過這裡）
 * @param {number[]} c 抽到的災點 @param {Uint8Array} bk 不能再出案的格 @param {string | null} k 指定的案類
 */
function airSnap(c, bk, k) {
  if (!airGrass(c)) return c;
  const free = SPAWNC.filter((q) => !bk[K(q[0], q[1])] && nbRoad(q[0], q[1])),
    ap = free.filter((q) => onAirport(q[0], q[1]) && CROP[K(q[0], q[1])]),
    fit = k ? ap.filter((q) => (AIRPORT_SUB[CROP[K(q[0], q[1])]] || []).includes(k)) : ap;
  if (fit.length || ap.length) return pick(fit.length ? fit : ap);
  return nearestOf(free, c) || c;
}
/** 離 c 最近的機場外災點 @param {number[][]} L @param {number[]} c @returns {number[] | null} */
function nearestOf(L, c) {
  let b = null,
    bd = Infinity;
  for (const q of L) {
    const d = Math.abs(q[0] - c[0]) + Math.abs(q[1] - c[1]);
    if (d < bd && !onAirport(q[0], q[1])) {
      b = q;
      bd = d;
    }
  }
  return b;
}
/** 鄰近已有案件、不能再出案的格（逐案件畫出範圍，不必每個候選格比對所有案件） @returns {Uint8Array} */
function spawnBlocked() {
  const bk = new Uint8Array(NN);
  for (const i of S.inc) {
    const r = i.foot ? 5 : 3;
    for (let x = Math.max(0, Math.floor(i.x - r) + 1); x < i.x + r && x < N; x++)
      for (let y = Math.max(0, Math.floor(i.y - r) + 1); y < i.y + r && y < N; y++) bk[K(x, y)] = 1;
  }
  return bk;
}
// o（特殊日用）：{k 指定案類, where(x,y) 限定位置, ov 報案對話／參數覆寫, ldg 航空器案件一定是等待迫降}
function spawn(o) {
  // 隧道火警一定在隧道裡，指定的位置不適用
  if (o && o.k === 'tunnel') return tunSpawn(o.ov);
  // 候選災點（臨路的非道路陸地格）在地圖生成後快取一次，這裡只排除鄰近已有案件的格
  const bk = spawnBlocked();
  let cand = SPAWNC.filter((c) => !bk[K(c[0], c[1])]);
  if (o && o.where) {
    const c2 = cand.filter((c) => o.where(c[0], c[1]));
    if (c2.length) cand = c2;
  } else if (o && o.k === 'ship') {
    // 船舶火警一定在海邊的碼頭
    const c2 = shipCands(cand);
    if (c2.length) cand = c2;
  } else if (o && KIND_SET.quay.has(o.k)) {
    // 港區事故一定在靠海的碼頭；貨輪的案件在商港
    const c2 = quayCands(o.k, cand);
    if (c2.length) cand = c2;
  } else if (o && KIND_SET.farmCar.has(o.k)) {
    // 車輛跌落農田、魚塭：一定在路邊的田或魚塭
    const c2 = farmCarCands(o.k, cand);
    if (!c2.length) return;
    cand = c2;
  } else if (o && KIND[o.k] && KIND[o.k].z === 'water' && o.k !== 'flood') {
    // 指定水域案類但沒指定位置：一定挑臨水的災點
    const c2 = cand.filter((c) => zoneOf(c[0], c[1]) === 'water');
    if (c2.length) cand = c2;
  } else if (o && KIND[o.k] && KIND[o.k].z === 'airport') {
    // 航空器案件一定在機場管制區內，機場消防隊才會出動；有專屬地點的（航廈、機坪）就在那裡
    const c2 = cand.filter((c) => zoneOf(c[0], c[1]) === 'airport'),
      c3 = c2.filter((c) => (AIRPORT_SUB[CROP[K(c[0], c[1])]] || []).includes(/** @type {string} */ (o.k)));
    if (c2.length) cand = c3.length ? c3 : c2;
  } else if (o && KIND[o.k] && KIND[o.k].z === 'hiway' && KIND[o.k].road) {
    // 國道的車禍、火燒車一定發生在國道上
    const c2 = cand.filter((c) => zoneOf(c[0], c[1]) === 'hiway');
    if (c2.length) cand = c2;
  } else if (o && KIND[o.k] && (KIND[o.k].z === 'rural' || o.k === 'altsick' || o.k === 'paraglide')) {
    // 掩埋場、田裡噴藥只在鄉間（掩埋場還要大車進得去）；高山不適、飛行傘掛樹只在山區
    const c2 = cand.filter((c) => zoneOf(c[0], c[1]) === KIND[o.k].z);
    if (c2.length) cand = c2;
  }
  // 特殊日等強制指定非機場案類時，避免落在機場管制區內
  if (o && o.k && POOL.airport && POOL.airport[3] && !POOL.airport[3].includes(o.k)) {
    const nonAp = cand.filter((c) => zoneOf(c[0], c[1]) !== 'airport');
    if (nonAp.length) cand = nonAp;
    else if (cand.length) {
      // 指定的範圍整塊都在機場裡：改到機場外最近的地方
      const q = nearestOf(
        SPAWNC.filter((c) => !bk[K(c[0], c[1])] && nbRoad(c[0], c[1])),
        cand[0],
      );
      if (q) cand = [q];
    }
  }
  if (!cand.length) return;
  // 鄉間人口稀少：候選點落在市區外時多半重抽（附近有自家分隊時機率較高）
  const spot = o ? null : traitSpot(cand);
  let c = spot || pick(cand);
  if (!o && !spot) {
    for (let t = 0; t < 6 && !inCity(c[0], c[1]); t++) {
      const near = SPOT.some((s, i) => i < S.nst && Math.abs(s.p[0] - c[0]) + Math.abs(s.p[1] - c[1]) < 26);
      if (rng() < (near ? 0.4 : 0.14)) break;
      c = pick(cand);
    }
  }
  c = airSnap(c, bk, o ? o.k : null);
  let a = nbRoad(c[0], c[1]);
  if (!a) {
    // 抽到旁邊只有山裡隧道的格子時重抽，案件不能無聲消失
    cand = cand.filter((q) => nbRoad(q[0], q[1]));
    if (!cand.length) return;
    c = pick(cand);
    a = nbRoad(c[0], c[1]);
  }
  if (!a) return;
  const z = zoneOf(c[0], c[1]);
  const probe = { ax: a[0], ay: a[1] };
  const fs = getF(probe, 0);
  let ok = false;
  for (let i = 0; i < S.nst; i++)
    if (fs.D[K(stnGate(i)[0], stnGate(i)[1])] !== INF) {
      ok = true;
      break;
    }
  if (!ok) return;
  const fb = getF(probe, 1);
  let bigOK = false;
  for (let i = 0; i < S.nst; i++)
    if (fb.D[K(stnGate(i)[0], stnGate(i)[1])] !== INF) {
      bigOK = true;
      break;
    }
  // 有些漁港大車進不去：換一個碼頭，不要變成別的案件
  if (o && (o.k === 'ship' || KIND_SET.quay.has(o.k)) && !bigOK && (o.re || 0) < 8)
    return spawn({ ...o, re: (o.re || 0) + 1 });
  if (o) {
    // 指定要大車才處理得了的案類、卻抽到大車進不去的巷弄：換個地點，真的找不到才改成一般救護
    const tries = o.tries || 0;
    if (!bigOK && kindNeedsBig(o.k) && tries < 8) return spawn({ ...o, tries: tries + 1 });
    const k = !bigOK && kindNeedsBig(o.k) ? 'ems' : o.k;
    const L = z === 'airport' && bigOK ? ldgPlan(k, o) : null;
    if (L && L.c && L.a) return makeInc(k, L.c, L.a, z, bigOK, {}, L.ov, L.ldg);
    const hw = hwSpot(k, z, c, a);
    return makeInc(k, c, hw, z, bigOK || hw !== a, hw === a ? probe : {}, L ? L.ov : k === o.k ? o.ov : null);
  }
  // 案類組成不隨天數改變：一律使用完整候選池，依實際發生率權重抽選（spawn-freq.js）
  let pool = ((bigOK ? POOL : POOLB)[z] || POOL.city)[3] || ['ems'];
  if (z === 'airport' && pool.length > 1) {
    const sub = AIRPORT_SUB[CROP[K(c[0], c[1])]];
    if (sub) {
      const sp = pool.filter((k) => sub.includes(k));
      if (sp.length) pool = sp;
    }
  }
  if (!pool.length) return;
  const k = pickKindW(pool, z);
  if (k === 'tunnel') return tunSpawn();
  if (fiCut(k, c)) return;
  if (k === 'ship' || KIND_SET.quay.has(k) || KIND_SET.farmCar.has(k)) return spawn({ k });
  {
    const hi = hazSpawn(k);
    if (hi) return hi;
  }
  {
    const li = lmkSpawn(k, !!KIND[k].lmkOnly);
    if (li) return li;
    // 只在特定地標進線的案類（高鐵行控轉報）：找不到地標就不成案
    if (KIND[k].lmkOnly) return;
  }
  const L = z === 'airport' && bigOK ? ldgPlan(k, null) : null;
  if (L && L.c && L.a) return makeInc(k, L.c, L.a, z, bigOK, {}, L.ov, L.ldg);
  const hw = hwSpot(k, z, c, a);
  return makeInc(k, c, hw, z, bigOK || hw !== a, hw === a ? probe : {}, L ? L.ov : null);
}
/** 國道案件的現場在國道車道上，不是旁邊的平面道路 @param {string} k @param {string} z @param {number[]} c @param {number[]} a */
function hwSpot(k, z, c, a) {
  if (!incNoHyd({ k, z })) return a;
  for (const [dx, dy] of DIR) {
    const p = [c[0] + dx, c[1] + dy];
    if (cls(p[0], p[1]) === 4 || cls(p[0], p[1]) === 7) return p;
  }
  return a;
}
// 建立一件案件並加入進線列表（spawn 與消防學校訓練共用）；c 為災點格、a 為臨路進場格
// 水源常數：中繼車上限、吸水供水量（L/s，受幫浦吸水能力限制，比消防栓少）
const WATER_RELAY_MAX = 2,
  DRAFT_IN = 380;
// 附近的水域（河道、湖泊、海、魚塭，或湖泊地標）：回傳最近一格與名稱、到現場的路徑
function nearWater(x, y, r) {
  let b = null;
  for (let dx = -r; dx <= r; dx++)
    for (let dy = -r; dy <= r; dy++) {
      const d = Math.abs(dx) + Math.abs(dy);
      if (d > r || (b && d >= b.d)) continue;
      const xx = x + dx,
        yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
      const k = K(xx, yy),
        lm = lmkAt(xx, yy);
      const nm = TR[k] === 6 ? '魚塭' : TR[k] === 1 ? waterName(xx, yy) : lm && lm.m.k === 'lake' ? lm.m.n : null;
      if (nm) b = { x: xx, y: yy, d, nm };
    }
  if (!b) return null;
  const p = [];
  let cx = b.x,
    cy = b.y;
  while (cx !== x || cy !== y) {
    if (cx !== x) cx += Math.sign(x - cx);
    else cy += Math.sign(y - cy);
    p.push([cx, cy]);
  }
  b.p = p;
  return b;
}
// 依戰術模式多組實測平均完成時間校正電腦（戰略自動）處置耗時倍率（案類的 cal 欄位；非戰術案件依案類與等級對齊）
// 歷史性案件若由電腦自動處置（不進戰術指揮）時的大幅拉長倍率與最低基準工時
const HIST_AUTO_DUR_MULT = 3.6;
const HIST_AUTO_MIN_DUR = 340;

function stratCalDur(k, d, baseDur, isHist, isTrain) {
  let mul = KIND[k] && KIND[k].cal;
  if (mul == null) {
    // 無戰術面板的案類：依同案類／等級的戰術耗時中位比例對齊
    const lv = d && d.lv ? d.lv : 0;
    if (d && d.cls === '救護') mul = lv >= 1 ? 1.65 : 1.42;
    else if (d && d.cls === '公務') mul = 1.2;
    else if (d && d.cls === '救助') mul = 1.55;
    else mul = 1.45;
  }
  let out = Math.max(8, Math.round(baseDur * mul));
  if (isHist && !isTrain) {
    out = Math.max(HIST_AUTO_MIN_DUR, Math.round(out * HIST_AUTO_DUR_MULT));
  }
  return out;
}
