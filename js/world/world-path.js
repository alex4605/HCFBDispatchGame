// 世界：國道路網、最短路徑（堆積、路網層、分隔島）與到達時間場
'use strict';
// 鋪高速公路：遇地面道路或水面成分層交會（HWL），否則為高速公路格
function layHW(x, y, g) {
  const k = K(x, y);
  HG[k] = g;
  if (RD[k] === 7) return;
  if ((RD[k] && RD[k] !== 4) || TR[k] === 1) {
    HWL[k] = 1;
    return;
  }
  RD[k] = 4;
}

let _hpD = 0,
  _hpK = 0; // hpop 結果暫存，避免每次彈出都配置新陣列
// 上浮與下沉都是「先留空位、最後才放」，不必每層交換兩格；取出順序與逐層交換相同
function hpush(h, k, d) {
  h.push(d, k);
  let i = (h.length >> 1) - 1;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (h[p * 2] <= d) break;
    h[i * 2] = h[p * 2];
    h[i * 2 + 1] = h[p * 2 + 1];
    i = p;
  }
  h[i * 2] = d;
  h[i * 2 + 1] = k;
}
function hpop(h) {
  _hpD = h[0];
  _hpK = h[1];
  const k = h.pop(),
    d = h.pop(),
    m = h.length >> 1;
  if (!m) return;
  let i = 0;
  for (;;) {
    let s = 2 * i + 1;
    if (s >= m) break;
    if (s + 1 < m && h[s * 2 + 2] < h[s * 2]) s++;
    if (h[s * 2] >= d) break;
    h[i * 2] = h[s * 2];
    h[i * 2 + 1] = h[s * 2 + 1];
    i = s;
  }
  h[i * 2] = d;
  h[i * 2 + 1] = k;
}
// 路徑場（由目標往外的最短路）：節點 0..NN-1 為地面層，NN 起為分層交會格的高速公路層（只配置分層格，見 HLI／HLC）
// 從高速公路（4）或匝道（7）進入分層格時走高速公路層，其餘走地面層；兩層不互通，所以高架下、地下道不能轉上國道
const NN = N * N,
  HLI = new Int32Array(NN).fill(-1);
let HLC = new Int32Array(0);
// 建圖完成後編列分層格：HLI[格]＝第幾個分層格，HLC[i]＝格索引
function indexLayers() {
  HLI.fill(-1);
  const a = [];
  for (let k = 0; k < NN; k++)
    if (HWL[k]) {
      HLI[k] = a.length;
      a.push(k);
    }
  HLC = Int32Array.from(a);
}
// 分隔島：平行並排的兩條地面道路（兩格都沿同一軸向延伸、沒有橫交道路貫穿）之間不能橫越，
// 只在約每 100 公尺（5 格）留一處開口供換車道／迴轉；MEDB[格] 的第 i 位元＝往 DIR[i] 被分隔島擋住
const MEDB = new Uint8Array(NN);
const medSurf = (x, y) => x >= 0 && y >= 0 && x < N && y < N && RD[K(x, y)] && RD[K(x, y)] !== 4;
function medRaw(x, y, i) {
  const a = x + DIR[i][0],
    b = y + DIR[i][1];
  return medSurf(x, y) && medSurf(a, b) && linkOK(RD[K(x, y)], RD[K(a, b)]);
}
/** 兩格是否為平行並排道路（繪製與尋路共用的相鄰格規定）；其中一條到這裡為止時不算並排，兩格相接成彎道 */
function medParallel(x, y, i) {
  const a = x + DIR[i][0],
    b = y + DIR[i][1];
  const perp = DIR[i][0] ? [2, 3] : [0, 1];
  if (!perp.every((j) => medRaw(x, y, j) && medRaw(a, b, j))) return false;
  return !medRaw(x, y, i ^ 1) && !medRaw(a, b, i);
}
const MED_GAP = 5;
function buildMedians() {
  MEDB.fill(0);
  for (const i of [0, 2]) {
    // i=0：接縫在 x 與 x+1 之間、沿 y 延伸；i=2：接縫在 y 與 y+1 之間、沿 x 延伸
    for (let u = 0; u < N; u++) {
      let run = [];
      const flush = () => {
        const L = run.length;
        run.forEach(([x, y], j) => {
          // 每段至少一處開口：短段開在中間，長段每 5 格開一處
          if (L <= 3 ? j === L >> 1 : j % MED_GAP === 2) return;
          MEDB[K(x, y)] |= 1 << i;
          MEDB[K(x + DIR[i][0], y + DIR[i][1])] |= 1 << (i ^ 1);
        });
        run = [];
      };
      for (let v = 0; v < N; v++) {
        const x = i === 0 ? u : v,
          y = i === 0 ? v : u;
        if (medRaw(x, y, i) && medParallel(x, y, i)) run.push([x, y]);
        else if (run.length) flush();
      }
      if (run.length) flush();
    }
  }
}
// 路徑場節點 → 格索引
const cellOf = (n) => (n < NN ? n : HLC[n - NN]);
/** field 用的堆積：固定的兩個陣列重複使用，不必每次從空陣列長到上萬筆（每條路最多放入一次） */
const FHEAP = { d: new Float32Array(NN * 4), k: new Int32Array(NN * 4) };
/** @param {number} tx @param {number} ty @param {number} mode @param {number} [shut] 到得了但不能穿過的格（隧道火場） */
function field(tx, ty, mode, shut = -1) {
  const M = NN + HLC.length,
    D = new Float32Array(M).fill(INF),
    P = new Int32Array(M).fill(-1),
    k0 = K(tx, ty);
  if (!canEnter(kcls(k0, mode), mode)) return { D, P };
  D[k0] = 0;
  const hd = FHEAP.d,
    hk = FHEAP.k;
  hd[0] = 0;
  hk[0] = k0;
  let m = 1;
  while (m) {
    const d = hd[0],
      n = hk[0];
    // 取出最小的：最後一筆往下沉（順序和 hpop 相同）
    const ld = hd[--m],
      lk = hk[m];
    for (let i = 0; ;) {
      let s = 2 * i + 1;
      if (s + 1 < m && hd[s + 1] < hd[s]) s++;
      if (s >= m || hd[s] >= ld) {
        hd[i] = ld;
        hk[i] = lk;
        break;
      }
      hd[i] = hd[s];
      hk[i] = hk[s];
      i = s;
    }
    if (d > D[n] || n === shut) continue;
    const L = n >= NN,
      k = L ? HLC[n - NN] : n,
      x = (k / N) | 0,
      y = k % N,
      cc = L ? 4 : kcls(k, mode),
      step = Math.fround(d + 1 / MULT[cc]); // 與 Float32 陣列一致，避免被誤判為過時節點
    for (let i = 0; i < 4; i++) {
      const nx = x + DIR[i][0],
        ny = y + DIR[i][1];
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const nk = K(nx, ny);
      let nn = nk,
        nc;
      if (HWL[nk] && (cc === 4 || cc === 7)) {
        nn = NN + HLI[nk];
        nc = 4;
      } else nc = kcls(nk, mode);
      if (!canEnter(nc, mode) || !linkOK(nc, cc)) continue;
      if (!L && nn === nk && (MEDB[k] >> i) & 1) continue; // 地面層不橫越分隔島
      if (step < D[nn]) {
        D[nn] = step;
        P[nn] = n;
        // 放入：往上浮（順序和 hpush 相同）
        let q = m++;
        while (q > 0) {
          const p = (q - 1) >> 1;
          if (hd[p] <= step) break;
          hd[q] = hd[p];
          hk[q] = hk[p];
          q = p;
        }
        hd[q] = step;
        hk[q] = nn;
      }
    }
  }
  return { D, P };
}
function getF(o, m) {
  o.F = o.F || {};
  if (!o.F[m]) o.F[m] = field(o.ax !== undefined ? o.ax : o.x[0], o.ay !== undefined ? o.ay : o.x[1], m, tunShut(o));
  return o.F[m];
}
function baseF(place, m) {
  place.F = place.F || {};
  if (!place.F[m]) place.F[m] = field(place.x[0], place.x[1], m);
  return place.F[m];
}
function etaTo(u, o) {
  const med = medEta(u, o);
  if (med !== null) return med;
  const f = getF(o, modeOf(u.code)),
    d = f.D[K(Math.round(u.x), Math.round(u.y))];
  return d === INF ? null : Math.round(d / CODE[u.code].s);
}
/** 從車子現在的位置照距離圖走到目的地；到不了回傳 null @returns {Unit['path'] | null} */
function chase(f, u) {
  let k = K(Math.round(u.x), Math.round(u.y));
  if (!f) return null;
  if (f.D[k] === INF) {
    if (HWL[k] && f.D[NN + HLI[k]] !== INF) k = NN + HLI[k];
    else return null;
  } // 車在高架上
  /** @type {Unit['path']} */
  const p = [];
  while (f.P[k] >= 0) {
    k = f.P[k];
    const c = cellOf(k);
    p.push(k >= NN ? [(c / N) | 0, c % N, 1] : [(c / N) | 0, c % N]);
  }
  return p;
}
const pathTo = (u, o) => chase(getF(o, modeOf(u.code)), u);
