// 隧道：山區幹道穿過山脊的路段挖成隧道；隧道火警只發生在隧道格（含過港隧道）
// 只在既有的路上做標記，不改道路、不呼叫 rng()：同一種子的道路與分隊位置不變，舊存檔重建地圖也會有
'use strict';
/**
 * 洞口：c 洞口內第一格（隧道格）、a 洞口外的路（救災車停靠的進場格）、n 哪一側
 * @typedef {{ c: number[], a: number[], n: string }} TunMouth
 * @typedef {{ n: string, rt: string, cells: number[][], mouths: TunMouth[], sea?: boolean }} Tunnel
 */
/** 全部的隧道；山區隧道的格子另收在 MTNS @type {Tunnel[]} */
let TUNNELS = [],
  MTNS = new Set();
/** 每座隧道的長度（格）、同一段山路兩座隧道的間隔、全圖最多幾座 */
const TUN_LEN = [4, 9],
  TUN_GAP = 4,
  TUN_MAX = 6;
const TUN_NAMES = ['青雲', '臥龍', '霧稜', '鹿鳴', '石屏', '長嶺'];

/** 路面看不到的格子：在海底或山裡 @param {number} k */
const inTunnel = (k) => TUNS.has(k) || MTNS.has(k);

/** 可以挖成隧道的路：大型車能走、沒有岔路、四周都是山林也沒有設施 @param {number} x @param {number} y */
function tunRoad(x, y) {
  const k = K(x, y);
  if ((RD[k] !== 2 && RD[k] !== 3) || TR[k] !== 2 || HWL[k] || HG[k]) return false;
  let ways = 0,
    bare = 0;
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++) {
      if (!a && !b) continue;
      const u = x + a,
        v = y + b;
      if (u < 1 || v < 1 || u > N - 2 || v > N - 2) return false;
      const j = K(u, v);
      if (RD[j] || HWL[j]) {
        if (!a || !b) ways++;
        continue;
      }
      if (TR[j] === 1 || inFacility(u, v)) return false;
      if (TR[j] !== 2) bare++;
    }
  return ways === 2 && bare <= 1;
}
/** 從一頭走到另一頭的整段山路 @param {number} x @param {number} y @param {Set<number>} seen @returns {number[][]} */
function tunRun(x, y, seen) {
  const run = [[x, y]];
  seen.add(K(x, y));
  for (const back of [false, true])
    for (let at = [x, y]; ;) {
      const d = DIR.find((v) => !seen.has(K(at[0] + v[0], at[1] + v[1])) && tunRoad(at[0] + v[0], at[1] + v[1]));
      if (!d) break;
      at = [at[0] + d[0], at[1] + d[1]];
      seen.add(K(at[0], at[1]));
      if (back) run.unshift(at);
      else run.push(at);
    }
  return run;
}
/** 在山路 [from, to) 挑山脊最高、彎最少的一段，兩端至少各留一格在洞外 @returns {number[]} 起、迄（不含） */
function tunPick(run, from, to) {
  const n = Math.max(TUN_LEN[0], Math.min(TUN_LEN[1], Math.round((to - from) * 0.5)));
  let best = [],
    bs = -1e9;
  for (let i = from + 1; i + n < to; i++) {
    let s = 0;
    for (let j = i; j < i + n; j++) {
      s += reliefH(run[j][0], run[j][1]) / n;
      if (run[j - 1][0] !== run[j + 1][0] && run[j - 1][1] !== run[j + 1][1]) s -= 0.12;
    }
    if (s > bs) {
      bs = s;
      best = [i, i + n];
    }
  }
  return best;
}
/** 洞口在隧道的哪一側 @param {number[]} p @param {number[]} q 另一端 */
const tunSide = (p, q) =>
  Math.abs(p[0] - q[0]) >= Math.abs(p[1] - q[1]) ? (p[0] < q[0] ? '西口' : '東口') : p[1] < q[1] ? '北口' : '南口';

/** 建城最後一步：標出隧道（要在設施都定位之後） */
function buildTunnels() {
  TUNNELS = [];
  MTNS = new Set();
  const seen = new Set(),
    /** @type {number[][][]} */ segs = [];
  for (let x = 2; x < N - 2; x++)
    for (let y = 2; y < N - 2; y++) {
      if (seen.has(K(x, y)) || !tunRoad(x, y)) continue;
      const run = tunRun(x, y, seen),
        L = run.length;
      if (L < TUN_LEN[0] + 2) continue;
      // 夠長的山路分成兩段，各挖一座
      const half = L >= 2 * (TUN_LEN[0] + 2) + TUN_GAP + 6 ? (L >> 1) - TUN_GAP / 2 : 0;
      for (const [a, b] of half
        ? [
            [0, half],
            [L - half, L],
          ]
        : [[0, L]]) {
        const [i, j] = tunPick(run, a, b);
        segs.push(run.slice(i - 1, j + 1));
      }
    }
  segs.sort((a, b) => b.length - a.length || a[0][0] - b[0][0] || a[0][1] - b[0][1]);
  segs.slice(0, TUN_MAX).forEach((g, i) => {
    const cells = g.slice(1, -1),
      p = g[1],
      q = g[g.length - 2],
      on = ROUTES.filter((r) => r.cells.some((c) => c[0] === p[0] && c[1] === p[1])),
      rt = on.find((r) => r.g === RGK.PROV) || on[0]; // 省道與縣道共線時報省道
    TUNNELS.push({
      n: TUN_NAMES[i] + '隧道',
      rt: rt ? (/^台/.test(rt.n) ? rt.n + '線' : rt.n) : '',
      cells,
      mouths: [
        { c: p, a: g[0], n: tunSide(p, q) },
        { c: q, a: g[g.length - 1], n: tunSide(q, p) },
      ],
    });
    for (const c of cells) MTNS.add(K(c[0], c[1]));
  });
  if (TUN.length) {
    const p = TUN[0],
      q = TUN[TUN.length - 1];
    TUNNELS.push({
      n: '過港隧道',
      rt: '',
      cells: TUN,
      sea: true,
      mouths: [
        { c: p, a: [p[0] - 1, p[1]], n: '旗洲端' },
        { c: q, a: [q[0] + 1, q[1]], n: '市區端' },
      ],
    });
  }
}

/** 這個災點是哪座隧道的哪個洞口 @param {number} x @param {number} y @returns {{ T: Tunnel, m: TunMouth } | null} */
function tunMouthAt(x, y) {
  for (const T of TUNNELS) for (const m of T.mouths) if (m.c[0] === x && m.c[1] === y) return { T, m };
  return null;
}
/** 隧道火警燒著的那一格，車子不能穿過火場到另一頭；其他案件回傳 -1 @param {any} o */
const tunShut = (o) => (o && o.k === 'tunnel' && inTunnel(K(o.x, o.y)) ? K(o.x, o.y) : -1);

/** 隧道火警：只發生在隧道格，救災車從離分隊近的那個洞口進場；沒有合適的隧道就不成案 @param {any} [ov] */
function tunSpawn(ov) {
  const bk = spawnBlocked(),
    L = TUNNELS.filter((T) => T.mouths.every((m) => !bk[K(m.c[0], m.c[1])]));
  while (L.length) {
    const T = L.splice(Math.floor(rng() * L.length), 1)[0];
    let best = null,
      bd = INF;
    for (const m of T.mouths) {
      const probe = { k: 'tunnel', x: m.c[0], y: m.c[1], ax: m.a[0], ay: m.a[1] },
        D = getF(probe, 1).D;
      for (let i = 0; i < S.nst; i++) {
        const d = D[K(SPOT[i].x[0], SPOT[i].x[1])];
        if (d < bd) {
          bd = d;
          best = { m, probe };
        }
      }
    }
    if (best) return makeInc('tunnel', best.m.c, best.m.a, T.sea ? 'port' : 'forest', true, best.probe, ov);
  }
  return undefined;
}
