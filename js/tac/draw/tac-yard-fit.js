// 露天現場各區擺什麼，以及畫一格的入口 ydCell：辦公室、機房、商店這類有屋頂的畫成掀開屋頂的平面
'use strict';

const YD_PLA = ['#4f8fb5', '#d9d4c6', '#c9503f', '#6aa35a', '#e0b548', '#8fc0cf', '#3f5f86'];
const YD_PAP = ['#c2a478', '#b08a5a', '#d9ceb4', '#a37c4e', '#e6dfcd'];
const YD_MET = ['#8c9499', '#6d757a', '#a9b1b4', '#8a5a42', '#5a6166', '#b5793f'];
const YD_EW = ['#2f3438', '#c7cbc8', '#3f7f5a', '#4f6f80', '#8d9598', '#d0a63a'];

/** 回收物的一格：北側擋牆、幾捆壓好的、中間一大堆 @param {FnRoom} R @param {any} h heap 的設定 @param {(R: FnRoom) => void} more */
function ydPile(R, h, more) {
  R.wall('block', R.W * 0.97, 0.5, { s: 'n', at: [0.5], off: 0.02, fix: 1 });
  more(R);
  const w = Math.min(R.W * 0.72, 8),
    d = Math.min(R.H * 0.62, 6.5);
  R.mid('heap', 0.5 + (R.rnd() - 0.5) * 0.1, 0.58, w, d, { ...h, force: 1, rd: 1, hard: 1 });
}

Object.assign(FN_FIT, {
  ydplastic(R) {
    for (let i = 0; i < 4; i++) R.wall('bale', 1.1, 0.8, { s: 'nwe', off: i < 2 ? 0.55 : 0.05, cols: ['#a9c4cc', '#8fb0a0', '#c9b98a'], bits: YD_PLA }); // prettier-ignore
    ydPile(R, { base: ['#3a5266', '#47647a', '#5a7a8a'], bits: YD_PLA, n: 14, s: 0.34 }, () => {});
  },
  ydpaper(R) {
    for (let i = 0; i < 4; i++) R.wall('bale', 1.2, 0.85, { s: 'nwe', off: i < 2 ? 0.55 : 0.05, cols: YD_PAP.slice(0, 2), bits: YD_PAP }); // prettier-ignore
    ydPile(R, { base: ['#6a5436', '#806642', '#977a50'], bits: YD_PAP, n: 13, s: 0.42 }, () => {});
  },
  ydmetal(R) {
    R.wall('steel', 2.4, 0.7, { v: 'beam', s: 'nsew', off: 0.55 });
    for (let i = 0; i < 2; i++) R.wall('crush', 2.2, 1.2, { off: 0.1 });
    ydPile(R, { base: ['#3f4548', '#4f565a', '#62696d'], bits: YD_MET, n: 14, s: 0.46 }, () => {});
  },
  ydewaste(R) {
    for (let i = 0; i < 9; i++)
      R.wall('ewst', 0.7, 0.62, { off: i < 4 ? 0.55 : 0.06, at: [R.rnd(), R.rnd(), R.rnd()] });
    ydPile(R, { base: ['#2b3134', '#394144', '#485154'], bits: YD_EW, n: 13, s: 0.32 }, () => {});
  },
  yddrum(R) {
    R.wall('block', R.W * 0.97, 0.5, { s: 'n', at: [0.5], off: 0.02, fix: 1 });
    R.mid('hatchbox', 0.5, 0.55, R.W * 0.9, R.H * 0.8, { flat: 1 });
    R.grid('pallet', 1.15, 1.15, { gx: 0.18, gy: 0.3, mx: 0.35, my: 0.35, head: 0.5, v: 'drum', hard: 1 }, () => (R.rnd() < 0.22 ? { k: 'ibc' } : {})); // prettier-ignore
  },
  ydcylz(R) {
    R.mid('hatchbox', 0.5, 0.52, R.W * 0.92, R.H * 0.84, { flat: 1 });
    R.grid('cage', 1.5, 0.95, { gx: 0.3, gy: 0.5, mx: 0.5, my: 0.5, hard: 1 }, (i, j) => ({ cols: [['#b9bfc2', '#a5adb0'], ['#c9503f', '#b8453a'], ['#4f7f5a', '#5f9068'], ['#c9a63a']][(i + j * 2) % 4] })); // prettier-ignore
  },
  ydsite(R) {
    const a = R.rnd();
    R.mid('sand', a < 0.5 ? 0.27 : 0.72, 0.36, Math.min(2.4, R.W * 0.42), Math.min(1.9, R.H * 0.42), { rd: 1, hard: 1, v: R.rnd() < 0.5 ? 'stone' : '', gap: 0 }); // prettier-ignore
    R.wall('steel', Math.min(3.4, R.W * 0.6), 0.75, { v: 'rebar', s: 'snew', off: 0.15, hard: 1 });
    R.wall('steel', 1.9, 0.95, { v: 'ply', off: 0.15 });
    R.wall('pallet', 1.1, 1.1, { v: 'sack', off: 0.15 });
    R.wall('steel', 2.4, 0.6, { v: 'tube', off: 0.15, hard: 1 });
    if (R.rnd() < 0.55) R.wall('mixer', 1.2, 0.9, { off: 0.2, hard: 1 });
    if (R.rnd() < 0.4) R.wall('porta', 1, 1, { off: 0.1 });
    if (R.rnd() < 0.4) R.wall('gen', 1.3, 0.75, { off: 0.15 });
    if (R.rnd() < 0.5) R.wall('skip', 2, 1.1, { off: 0.15, hard: 1 });
    for (let i = 0; i < 3; i++) R.wall('cone', 0.34, 0.34, { at: [R.rnd(), R.rnd()], off: 0.05 });
  },
  ydscaf(R) {
    R.mid('scaffold', 0.5, 0.42, R.W * 0.98, Math.min(R.H * 0.8, 4), { hard: 1, force: 1 });
    R.wall('steel', 2, 0.5, { v: 'tube', s: 's', off: 0.1, hard: 1 });
    R.wall('cone', 0.34, 0.34, { s: 's', off: 0.05 });
  },
  yddebris(R) {
    const g = { base: ['#54504a', '#625d55', '#736d63'], bits: ['#8f8a80', '#7a756b', '#9a6a52', '#a39d90', '#5f5a52'], n: 15, s: 0.3 }; // prettier-ignore
    R.mid('heap', 0.5, 0.52, R.W * 0.94, R.H * 0.88, { ...g, flat: 1, hard: 1 });
    for (let i = 0; i < 7; i++) R.mid('slab', 0.18 + 0.64 * R.rnd(), 0.2 + 0.6 * R.rnd(), 0.9 + R.rnd() * 1.1, 0.7 + R.rnd() * 0.6, { flat: 1, hard: 1 }); // prettier-ignore
    for (let i = 0; i < 3; i++) R.mid('steel', 0.2 + 0.6 * R.rnd(), 0.2 + 0.6 * R.rnd(), 1.6, 0.16, { flat: 1, hard: 1, v: 'beam', rot: i }); // prettier-ignore
  },
  // 崩塌的土石：整格都是泥，夾著大石頭與斷木
  ydslope(R) {
    R.mid('mud', 0.5, 0.5, R.W, R.H, { flat: 1 });
  },
  ydcrane(R) {
    for (let i = 0; i < 5; i++) R.mid('slab', 0.14 + 0.72 * R.rnd(), 0.16 + 0.68 * R.rnd(), 0.8 + R.rnd() * 0.7, 0.6 + R.rnd() * 0.4, { flat: 1, hard: 1 }); // prettier-ignore
  },
  ydisland(R) {
    R.mid('isle', 0.5, 0.5, Math.min(1.5, R.W * 0.62), R.H * 0.86, { hard: 1, force: 1 });
  },
  ydtank(R) {
    R.mid('hatchbox', 0.5, 0.5, R.W * 0.86, R.H * 0.74, { flat: 1 });
    const c = ['#c9473d', '#d9b43a', '#4f8f56'];
    for (let i = 0; i < 3; i++) R.mid('cap', 0.24 + i * 0.26, 0.42, 0.8, 0.8, { hard: 1, col: c[i] });
    R.wall('pipe', 1.5, 0.16, { s: 's', off: 0.4, at: [0.5], col: '#b9bfc2', hard: 1 });
    R.wall('cone', 0.34, 0.34, { s: 'e', off: 0.1 });
  },
  ydstall(R) {
    // 北側一排攤車，前面是折疊桌，留一條走道
    const d = Math.min(2.5, Math.max(1.5, R.H * 0.3)),
      n = Math.max(1, Math.round((R.W - 0.4) / 2.7)),
      w = (R.W - 0.4) / n - 0.25;
    for (let i = 0; i < n; i++)
      R.mid('mkstall', (0.2 + (i + 0.5) * (w + 0.25)) / R.W, (d / 2 + 0.15) / R.H, w, d, { force: 1 });
    const h = R.H - d - 0.9,
      m = Math.max(1, Math.round(h / 2.1));
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++)
        if (R.rnd() < 0.85) R.mid('fold', (0.2 + (i + 0.5 + (R.rnd() - 0.5) * 0.3) * (w + 0.25)) / R.W, (d + 0.9 + (h * (j + 0.5)) / m) / R.H, 0.95, 0.95, { rd: 1 }); // prettier-ignore
    R.wall('carton', 0.5, 0.45, { s: 'we' });
  },
  ydstallr(R) {
    FN_FIT.ydstall(R);
    for (const q of R.it) if (q.k === 'mkstall') q.o.hot = 1;
    for (let i = 0; i < 3; i++) R.wall('cyl', 0.34, 0.34, { s: 'we', off: 0.06, rd: 1 });
  },
  ydstage(R) {
    R.mid('bigstage', 0.5, 0.5, R.W * 0.94, R.H * 0.9, { force: 1 });
  },
  // 車站月台後方：候車椅、販賣機、售票機
  ydlobby(R) {
    R.wall('seats', 2, 0.5, { off: 0.1 });
    R.wall('seats', 2, 0.5, { off: 0.1 });
    R.wall('vend', 1, 0.7, { off: 0.05 });
    R.wall('bin', 0.5, 0.3);
    R.mid('dot', 0.5, 0.5, 0.9, 0.9, { hard: 1, rd: 1 });
  },
  ydvenue(R) {
    R.wall('barr', R.W * 0.9, 0.16, { s: 'n', off: 0.05, at: [0.5], col: '#8f979b' });
  },
  ydbess(R) {
    R.mid('cbox', 0.5, 0.5, Math.min(R.W * 0.84, 2.6), R.H * 0.9, { v: 'bess', col: '#c3cbcc', hard: 1, force: 1 });
  },
  ydcont(R) {
    const v = R.W > R.H * 1.15;
    R.mid('cbox', 0.5, 0.5, (v ? R.W : R.H) * 0.94, Math.min(v ? R.H * 0.9 : R.W * 0.9, 2.9), { rot: v ? 0 : 1, col: R.pick(['#a5473f', '#2f6f8f', '#3f7f5a', '#c08a2e', '#6a5a8a', '#8a8f96']), hard: 1, force: 1 }); // prettier-ignore
  },
  ydcars(R) {
    R.mid('bays', 0.5, 0.5, R.W * 0.98, R.H * 0.94, { flat: 1, n: Math.max(2, Math.round(R.W / 2.6)) });
  },
  ydtent(R) {
    const c = ['#d9823b', '#3b7dd9', '#4fae6a', '#c44a4a', '#d0b04a'];
    const i = Math.floor(R.rnd() * 5);
    R.mid('tarp', 0.5, 0.2, 2.2, 1.3, { col: R.pick(['#b7a37a', '#7a8f9a', '#8f9a72']), gap: 0 });
    R.mid('tent', 0.28, 0.58, 1.8, 1.8, { col: c[i], gap: 0 });
    R.mid('tent', 0.74, 0.66, 1.55, 1.55, { col: c[(i + 2) % 5], gap: 0 });
    R.mid('camp', 0.52, 0.86, 0.9, 0.9, { flat: 1 });
    for (let j = 0; j < 3; j++) R.wall('carton', 0.45, 0.4, { at: [R.rnd(), R.rnd()] });
  },
  // 有屋頂的：辦公室、加油站商店、廠房、倉儲、鐵皮屋、山屋
  ydmach(R) {
    R.mid('roller', 0.5, 0.5, Math.min(R.W * 0.72, 3.8), Math.min(R.H * 0.56, 2.6), { hard: 1, force: 1 });
    R.wall('panel', 0.9, 0.3);
    R.wall('toolbox', 0.8, 0.45);
    R.wall('pallet', 1, 1);
  },
  ydshack(R) {
    R.wall('shelf', 2, 0.42, { st: 0.2 });
    R.wall('shelf', 2, 0.42, { st: 0.2 });
    R.wall('bench', 1.7, 0.65);
    R.mid('dine', 0.5, 0.5, 1.5, 1.5);
    R.mid('pallet', 0.25, 0.55, 1.1, 1.1);
    R.mid('pallet', 0.76, 0.42, 1.1, 1.1);
    R.wall('carton', 0.6, 0.55);
    R.wall('bikeside', 1.5, 0.42, { off: 0.02 });
    R.wall('washer', 0.6, 0.6);
    for (let i = 0; i < 3; i++) R.wall('carton', 0.5, 0.45);
  },
  ydhut(R) {
    R.wall('mat', R.W * 0.9, 1.7, { s: 'n', off: 0.05, fix: 1, at: [0.5], col: '#8f7a52' });
    R.wall('bench', 1.3, 0.6, { s: 'we' });
    R.wall('offer', 1, 0.6);
  },
});

/** 掀開屋頂的小屋：擺設、地板與牆 @type {Record<string, { fit: string, fl: string, wall: string, in?: number }>} */
const YD_BLDG = {
  yoff: { fit: 'office', fl: 'vinyl', wall: '#a9a698' },
  mart: { fit: 'shelf', fl: 'mart', wall: '#b9b6aa' },
  proc: { fit: 'machine', fl: 'epoxy', wall: '#8f979a' },
  mach: { fit: 'ydmach', fl: 'epoxyg', wall: '#8f979a' },
  store: { fit: 'ware', fl: 'conc', wall: '#9a958a' },
  cfs: { fit: 'ware', fl: 'epoxyg', wall: '#97a0a4' },
  shack: { fit: 'ydshack', fl: 'conc', wall: '#8a9499' },
  hut: { fit: 'ydhut', fl: 'ash', wall: '#8a6440', in: 0.14 },
};
/** 這些用途燒過仍看得到輪廓，不必先鋪一塊黑 */
const YD_NAT = /^(grass|reed|shrub|forest|woods|trail|ravine|cliff|ridge)$/;

/** @param {any} g @param {any} G @param {any} n @param {number[]} r @param {{ fit: string, fl: string, wall: string, in?: number }} D @param {number} b 焦黑程度 @param {boolean} gone @param {number} seed */
function ydBldg(g, G, n, r, D, b, gone, seed) {
  const p = D.in ? Math.min(r[2], r[3]) * D.in : 4,
    q = [r[0] + p, r[1] + p, r[2] - p * 2, r[3] - p * 2],
    M = fnScale(Math.min(q[2], q[3]), G.t, D.fit),
    F = FN_FLOOR[/** @type {'conc'} */ (D.fl)],
    [x, y, w, h] = q;
  // 門開在面向車道的那一側
  /** @type {number[][]} */
  const doors = [];
  for (const c of n.nb) {
    const m = G.r(c);
    if (G.hall && !G.hall.has(c)) continue;
    const d = tacDoorMid(G, n.c, c),
      v = Math.abs(d[1] - r[1]) < 2 || Math.abs(d[1] - r[1] - r[3]) < 2;
    if (!doors.length && m) doors.push(v ? [Math.min(Math.max(d[0], x + M), x + w - M), d[1] < r[1] + 2 ? y : y + h, 0] : [d[0] < r[0] + 2 ? x : x + w, Math.min(Math.max(d[1], y + M), y + h - M), 1]); // prettier-ignore
  }
  g.fillStyle = 'rgba(0,0,0,.34)';
  g.fillRect(x + 3, y + 4, w, h);
  g.fillStyle = gone ? '#1a1816' : fnMix(F.c, b * 0.8, 1);
  g.fillRect(x, y, w, h);
  if (b < 0.7) fnFloorPat(g, q, F, M, seed);
  const ip = [x + 2, y + 2, w - 4, h - 4];
  fnRoomDraw(g, ip, D.fit, seed, b, G.t, doors);
  // 牆與門口
  g.strokeStyle = '#1d1c1a';
  g.lineWidth = 4.5;
  g.strokeRect(x, y, w, h);
  g.strokeStyle = fnMix(D.wall, b * 0.75, 0.9);
  g.lineWidth = 3;
  g.strokeRect(x, y, w, h);
  const o = 0.55 * M;
  for (const d of doors) {
    g.fillStyle = gone ? '#1a1816' : fnMix(F.c, b * 0.8, 1.1);
    if (d[2]) g.fillRect(d[0] - 2.5, d[1] - o, 5, o * 2);
    else g.fillRect(d[0] - o, d[1] - 2.5, o * 2, 5);
  }
}
/** 燒過的草木：焦黑的地、灰燼與殘枝 @param {any} g @param {number[]} r @param {number} M @param {string} k @param {number} seed */
function ydAsh(g, r, M, k, seed) {
  const rnd = ydRnd(seed * 13 + 5),
    px = () => r[0] + r[2] * rnd(),
    py = () => r[1] + r[3] * rnd();
  g.fillStyle = '#211d19';
  g.fillRect(r[0], r[1], r[2], r[3]);
  for (let i = 0; i < 12; i++) {
    g.fillStyle = i % 3 ? 'rgba(132,126,116,.2)' : 'rgba(70,52,36,.3)';
    const q = M * (0.4 + 0.9 * rnd());
    ydBlob(g, px(), py(), q, q * 0.6, rnd, 8);
    g.fill();
  }
  g.strokeStyle = '#0e0c0a';
  g.lineWidth = Math.max(1, M * 0.07);
  g.beginPath();
  const tree = /^(forest|woods|shrub)$/.test(k);
  for (let i = 0; i < (tree ? 9 : 34); i++) {
    const x = px(),
      y = py(),
      q = M * (tree ? 0.6 : 0.2);
    for (let j = 0; j < (tree ? 5 : 2); j++) {
      const a = rnd() * TAU;
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
  }
  g.stroke();
  g.fillStyle = 'rgba(178,172,162,.3)';
  for (let i = 0; i < 30; i++) g.fillRect(px(), py(), 2.2, 1.4);
}
/**
 * 一格裡不會動的東西；沒有新畫法的用途回傳 false（照舊由 tacYardCell 與各情境畫）
 * @param {any} g @param {any} G @param {any} B @param {any} n @param {any} x @param {number[]} r @param {boolean} burnt @param {boolean} dark
 */
function ydCell(g, G, B, n, x, r, burnt, dark) {
  const k = n.kind,
    nat = YD_NAT.test(k),
    // 道路現場裡的鐵皮屋等是路邊房子，照鄰棟畫屋頂
    D = YD_BLDG[k],
    fit = FN_FIT['yd' + k];
  if ((!nat && !D && !fit) || (D && tacStreet(B))) return false;
  const ch = Math.round((x.char || 0) * 20) / 20,
    b = Math.max(ch, burnt ? 0.9 : dark ? 0.62 : 0);
  if (nat && !burnt) return true; // 草木畫在地面那一層
  if (!G.hall)
    G.hall = new Set(B.L.N.filter((/** @type {any} */ m) => m.ty === 'hall').map((/** @type {any} */ m) => m.c));
  tacSprite(
    g,
    'yc' + n.c,
    [r, k, burnt, b].join(),
    [r[0] - 2, r[1] - 2, r[0] + r[2] + 4, r[1] + r[3] + 4],
    (q) => {
      const M = tacPR(G.t) * 2.7,
        seed = Math.floor(hsh(fnSite(B) + n.c * 217 + 31, 53) * 9973);
      if (nat) return ydAsh(q, r, M, k, seed);
      if (D) ydBldg(q, G, n, r, D, b, burnt, seed);
      else fnRoomDraw(q, r, 'yd' + k, seed, b, G.t);
      if (k === 'crane') ydBoom(q, r, M, b);
    },
    true,
  );
  return true;
}
/** 倒下的吊臂斜跨整格 @param {any} g @param {number[]} r @param {number} M @param {number} b */
function ydBoom(g, r, M, b) {
  const P = new FnPen(g, M, b * 0.6, 1),
    a = Math.atan2(-r[3] * 0.5, r[2] * 0.9),
    L = Math.hypot(r[2] * 0.84, r[3] * 0.5);
  g.save();
  g.translate(r[0] + r[2] / 2 + 3, r[1] + r[3] / 2 + 4);
  g.rotate(a);
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.fillRect(-L / 2, -M * 0.4, L, M * 0.8);
  g.translate(-3, -4);
  // 車身倒在吊臂根部，吊臂壓在上面
  g.save();
  g.translate(-L * 0.29, 0);
  raCraneBody(P, L * 0.42);
  g.restore();
  FN_ART.boom(P, L, M * 1.05, {});
  g.restore();
}
