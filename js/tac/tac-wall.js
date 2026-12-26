// 戰術指揮：室內牆體系統（隔間材質、防火時效與燒穿）與室內裝潢耐燃等級
// 牆體（相鄰空間共用牆 wl）兩種失效方式，對照建築防火時效的「遮焰性」與「阻熱性」：
// - 燒穿（遮焰性失效）：牆的一側持續猛烈燃燒，累積到防火時效就燒穿成開口，火、煙、熱直接進入鄰室
// - 熱傳導（阻熱性）：燒穿前背面受熱預熱鄰室；RC、磚牆幾乎不傳熱，鐵皮傳熱極快
// 裝潢耐燃等級影響火勢成長、閃燃時機、發煙量與可燃物量（台灣法規：耐燃一級＝不燃材料、二級＝耐火材料、三級＝耐燃材料）
// 室外場景（B.out）的牆照露天規則（tac-fire.js 與 tac-outdoor.js），不使用這裡的材質
'use strict';
// min：防火時效（分鐘，現場時間；猛烈燃燒持續這麼久會燒穿）；cond：背面熱傳導；comb：牆本身可燃；col：繪製顏色
const TAC_WALLM = {
  rc: { n: 'RC 鋼筋混凝土牆', s: 'RC', min: 120, cond: 0.0002, comb: 0, col: '#9a958c' },
  brick: { n: '磚牆', s: '磚', min: 90, cond: 0.00025, comb: 0, col: '#a8735a' },
  fr: { n: '防火時效隔間（阻燃，1 小時）', s: '防火隔間', min: 60, cond: 0.0003, comb: 0, col: '#7db3e8' },
  gyp: { n: '一般石膏板輕隔間（無防火時效）', s: '輕隔間', min: 20, cond: 0.00045, comb: 0, col: '#d6d0c2' },
  glass: { n: '玻璃隔間', s: '玻璃', min: 8, cond: 0.0003, comb: 0, col: '#8fd3e0' },
  wood: { n: '木作夾板隔間（不阻燃）', s: '木作', min: 10, cond: 0.0008, comb: 1, col: '#c98a3a' },
  metal: { n: '鐵皮隔間', s: '鐵皮', min: 25, cond: 0.0016, comb: 0, col: '#b9c2c8' },
  steel: { n: '鋼板艙壁（燒不穿，傳熱快）', s: '鋼板', min: 240, cond: 0.0012, comb: 0, col: '#8fa3ad' },
  foam: { n: '泡沫夾心板（EPS／PU，不阻燃）', s: '夾心板', min: 6, cond: 0.001, comb: 1, col: '#e0a0c8' },
};
// 裝潢：fk 火勢成長、sm 發煙、fo 閃燃門檻（火勢／煙）、fu 額外可燃物
const TAC_FINM = {
  1: { n: '耐燃一級（不燃材料）', s: '耐燃一級', fk: 0.7, sm: 0.8, fo: 0.86, fu: 0 },
  2: { n: '耐燃二級（耐火材料）', s: '耐燃二級', fk: 0.85, sm: 0.9, fo: 0.84, fu: 0 },
  3: { n: '耐燃三級（耐燃材料）', s: '耐燃三級', fk: 1, sm: 1, fo: 0.82, fu: 0 },
  0: { n: '可燃裝潢（木作、壁紙、泡棉）', s: '可燃裝潢', fk: 1.2, sm: 1.3, fo: 0.78, fu: 0.2 },
};
// 各類建物的材質組合：stair 樓梯間牆、unit 分戶牆（不同住戶或房間對走廊）、inner 戶內隔間、fin 裝潢等級權重
const TAC_WALLP = {
  res: {
    stair: { rc: 1 },
    unit: { rc: 1 },
    inner: { brick: 0.5, gyp: 0.35, wood: 0.15 },
    fin: { 1: 0.05, 2: 0.2, 3: 0.45, 0: 0.3 },
  },
  studio: {
    stair: { rc: 1 },
    unit: { wood: 0.4, gyp: 0.45, fr: 0.15 },
    inner: { wood: 0.45, gyp: 0.55 },
    fin: { 3: 0.3, 0: 0.7 },
  },
  house: {
    stair: { brick: 1 },
    unit: { brick: 1 },
    inner: { brick: 0.55, wood: 0.3, gyp: 0.15 },
    fin: { 2: 0.15, 3: 0.45, 0: 0.4 },
  },
  office: {
    stair: { rc: 1 },
    unit: { fr: 0.7, rc: 0.3 },
    inner: { gyp: 0.5, fr: 0.3, glass: 0.2 },
    fin: { 1: 0.4, 2: 0.4, 3: 0.2 },
  },
  care: { stair: { rc: 1 }, unit: { fr: 1 }, inner: { fr: 0.6, gyp: 0.4 }, fin: { 1: 0.5, 2: 0.4, 3: 0.1 } },
  dorm: {
    stair: { rc: 1 },
    unit: { gyp: 0.5, wood: 0.3, fr: 0.2 },
    inner: { gyp: 0.5, wood: 0.5 },
    fin: { 3: 0.4, 0: 0.6 },
  },
  dept: { stair: { rc: 1 }, unit: { fr: 1 }, inner: { gyp: 0.6, glass: 0.4 }, fin: { 1: 0.3, 2: 0.5, 3: 0.2 } },
  plant: {
    stair: { rc: 1 },
    unit: { rc: 0.4, metal: 0.4, fr: 0.2 },
    inner: { rc: 0.3, metal: 0.5, gyp: 0.2 },
    fin: { 3: 0.6, 0: 0.4 },
  },
  tin: {
    stair: { metal: 1 },
    unit: { metal: 0.5, foam: 0.5 },
    inner: { metal: 0.5, foam: 0.5 },
    fin: { 3: 0.3, 0: 0.7 },
  },
  // 貨輪的艙壁都是鋼板；漁船的船員艙多用木作隔開
  ship: { stair: { steel: 1 }, unit: { steel: 1 }, inner: { steel: 1 }, fin: { 1: 0.3, 2: 0.5, 3: 0.2 } },
  boat: { stair: { steel: 1 }, unit: { steel: 1 }, inner: { steel: 0.6, wood: 0.4 }, fin: { 3: 0.5, 0: 0.5 } },
  market: {
    stair: { rc: 1 },
    unit: { rc: 0.4, metal: 0.3, wood: 0.3 },
    inner: { wood: 0.4, metal: 0.4, gyp: 0.2 },
    fin: { 3: 0.4, 0: 0.6 },
  },
};
const TAC_WALLK = {
  skyscraper: 'office',
  campus: 'office',
  polfake: 'office',
  polesc: 'office',
  hospfire: 'care',
  nursing: 'care',
  dorm: 'dorm',
  deptfire: 'dept',
  fact: 'plant',
  chemfire: 'plant',
  warehouse: 'plant',
  coldstore: 'plant',
  solarfire: 'plant',
  tinfire: 'tin',
  farmfire: 'tin',
  market: 'market',
  ktvfire: 'dorm',
  hotelfire: 'care',
  templefire: 'market',
};
function tacWallProf(inc, B) {
  const L = B.L,
    k = inc.k;
  if (B.T && B.T.sc === 'ship') return B.T.ves === 'fish' ? 'boat' : 'ship';
  if (TAC_WALLK[k]) return TAC_WALLK[k];
  if (B.thin) return 'tin';
  if (L.thinW) return L.hv === 'studio_house' || L.cv === 'studio' ? 'studio' : 'dorm';
  if (B.T && B.T.lay === 'house') return 'house';
  if (B.T && B.T.lay === 'open') return 'plant';
  return 'res';
}
// 牆的種類：樓梯間牆、分戶牆、戶內隔間
function tacWallCls(L, a, b) {
  const A = L.N[a],
    Bn = L.N[b];
  if (A.ty === 'stair' || Bn.ty === 'stair') return 'stair';
  if (A.ty !== 'room' || Bn.ty !== 'room') return 'unit';
  if (A.u !== undefined || Bn.u !== undefined) return A.u === Bn.u ? 'inner' : 'unit';
  return A.ofc && Bn.ofc ? 'inner' : A.big || Bn.big ? 'unit' : 'inner';
}
const tacWallKey = (a, b) => Math.min(a, b) * 1000 + Math.max(a, b);
function tacWallInit(inc, B) {
  B.wmat = new Map();
  B.wd = new Map();
  B.wbr = [];
  if (B.out) return;
  // 獨立的亂數（不影響其他初始化的亂數序列）：同一案件重建相同的牆
  let sd = (((inc.id || 1) * 2654435761) ^ ((B.oc || 0) * 97) ^ (B.F * 131)) >>> 0;
  const R = () => {
    sd = (sd + 0x6d2b79f5) >>> 0;
    let t = sd;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pk = (w) => {
    let r = R() * Object.values(w).reduce((a, b) => a + b, 0);
    for (const k in w) {
      r -= w[k];
      if (r <= 0) return k;
    }
    return Object.keys(w)[0];
  };
  const pf = (B.wprof = tacWallProf(inc, B)),
    P = TAC_WALLP[pf];
  // 老舊、經濟狀況差的建物：違規木作隔間與可燃裝潢較多
  const poor = !!B.poor;
  for (const n of B.L.N)
    for (const o of n.wl) {
      if (o < n.c) continue;
      const cls = tacWallCls(B.L, n.c, o);
      let m = pk(P[cls]);
      if (poor && cls !== 'stair' && (m === 'gyp' || m === 'fr') && R() < 0.3) m = 'wood';
      B.wmat.set(tacWallKey(n.c, o), m);
    }
  // 房間裝潢：同一房間各樓層相同（同一棟的標準層），整棟一致性較高
  const fin = {};
  for (const n of B.L.N)
    if (n.ty === 'room') {
      let v = +pk(P.fin);
      if (poor && v >= 2 && R() < 0.3) v = 0;
      fin[n.c] = v;
    }
  for (const x of B.cells) {
    if (x.ty !== 'room' || B.L.N[x.c].court) continue;
    const v = fin[x.c],
      F2 = TAC_FINM[v];
    x.fin = v;
    x.fk *= F2.fk;
    if (x.fu > 0) x.fu += F2.fu;
    // 可燃牆（木作、夾心板）本身也是燃料
    const cw = B.L.N[x.c].wl.filter((o) => TAC_WALLM[B.wmat.get(tacWallKey(x.c, o))].comb).length;
    if (cw && x.fu > 0) {
      x.fu += Math.min(0.3, cw * 0.1);
      x.fk *= 1.1;
    }
  }
}
const tacWallM = (B, a, b) => TAC_WALLM[(B.wmat && B.wmat.get(tacWallKey(a, b))) || 'rc'];
const tacWallSt = (B, f, a, b) => B.wd && B.wd.get(tacDK(B, f, a, b));
// 每幀：燃燒中的空間對它的每道共用牆加熱（在 tacFire 的延燒段呼叫，x.h > .45）
function tacWallHeat(inc, B, dt, dh, x, cc, srcW) {
  const W = B.W,
    nb = B.cells[x.f * W + cc],
    m = tacWallM(B, x.c, cc),
    key = tacDK(B, x.f, x.c, cc);
  let st = B.wd.get(key);
  if (!st) {
    st = { d: 0, br: 0 };
    B.wd.set(key, st);
  }
  const nbW = nb.wet ? 0.18 : (nb.wmark || 0) > 0.4 ? 0.55 : 1,
    hx = Math.min(1, (x.h - 0.4) / 0.6);
  if (!st.br) {
    // 防火時效：以現場分鐘計（TAC_RT 現場秒／遊戲秒）；射水冷卻中的牆面損傷減半
    st.d = Math.min(1, st.d + ((dt * hx * TAC_RT) / (m.min * 60)) * (x.wet ? 0.5 : 1));
    if (st.d >= 1) {
      st.br = 1;
      B.wbr.push({ f: x.f, a: x.c, b: cc });
      radio(
        inc,
        '安全官',
        tacNm(B, x.f, x.c) +
          '與' +
          tacNm(B, x.f, cc) +
          '之間的' +
          m.s +
          (m.comb ? '隔間燒穿' : '牆失去遮焰性') +
          '，火煙竄入鄰室！',
      );
      tacEvt(inc, B, 'warn', tacNm(B, x.f, cc) + '：' + m.s + '燒穿');
    }
  }
  if (nb.fu <= 0) return;
  if (st.br) dh[x.f * W + cc] += dt * 0.0068 * Math.max(0, x.h - 0.45) * srcW * nbW * (nb.gr ? 2.5 : 1);
  else dh[x.f * W + cc] += dt * m.cond * hx * srcW * nbW;
}
// 燒穿的牆：煙與熱煙氣像開口一樣交換
function tacWallSmoke(B, dt) {
  if (!B.wbr || !B.wbr.length) return;
  const W = B.W;
  for (const e of B.wbr) {
    const a = B.cells[e.f * W + e.a],
      b = B.cells[e.f * W + e.b];
    const m = (a.s - b.s) * dt * 0.22;
    a.s -= m;
    b.s += m;
    const mg = ((a.gh || 0) - (b.gh || 0)) * dt * 0.2;
    tacGasFlow(a, b, mg);
  }
}
// 繪製：牆的材質（顏色）與受損（越紅越接近燒穿；燒穿畫成破口）
function tacWallDraw(g, G, B, vf) {
  if (B.out || !B.wmat) return;
  const L = B.L;
  g.save();
  g.lineCap = 'butt';
  for (const n of L.N)
    for (const o of n.wl) {
      if (o < n.c || tacOpn(B, n.c, o, vf)) continue; // 這一層打通的不畫隔間
      const ra = G.r(n.c),
        rb = G.r(o);
      let s = null;
      if (Math.abs(ra[1] + ra[3] - rb[1]) < 2 || Math.abs(rb[1] + rb[3] - ra[1]) < 2) {
        const y = Math.abs(ra[1] + ra[3] - rb[1]) < 2 ? rb[1] : ra[1],
          x0 = Math.max(ra[0], rb[0]),
          x1 = Math.min(ra[0] + ra[2], rb[0] + rb[2]);
        if (x1 - x0 > 4) s = [x0 + 2, y, x1 - 2, y];
      } else if (Math.abs(ra[0] + ra[2] - rb[0]) < 2 || Math.abs(rb[0] + rb[2] - ra[0]) < 2) {
        const x = Math.abs(ra[0] + ra[2] - rb[0]) < 2 ? rb[0] : ra[0],
          y0 = Math.max(ra[1], rb[1]),
          y1 = Math.min(ra[1] + ra[3], rb[1] + rb[3]);
        if (y1 - y0 > 4) s = [x, y0 + 2, x, y1 - 2];
      }
      if (!s) continue;
      const m = tacWallM(B, n.c, o),
        st = tacWallSt(B, vf, n.c, o);
      if (st && st.br) {
        // 燒穿：中段畫成焦黑破口
        const mx = (s[0] + s[2]) / 2,
          my = (s[1] + s[3]) / 2,
          hx = (s[2] - s[0]) * 0.3,
          hy = (s[3] - s[1]) * 0.3;
        g.strokeStyle = m.col;
        g.globalAlpha = 0.6;
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(s[0], s[1]);
        g.lineTo(mx - hx, my - hy);
        g.moveTo(mx + hx, my + hy);
        g.lineTo(s[2], s[3]);
        g.stroke();
        g.globalAlpha = 1;
        g.strokeStyle = '#ff6a3a';
        g.lineWidth = 2;
        g.setLineDash([3, 3]);
        g.beginPath();
        g.moveTo(mx - hx, my - hy);
        g.lineTo(mx + hx, my + hy);
        g.stroke();
        g.setLineDash([]);
        continue;
      }
      g.globalAlpha = 0.85;
      g.strokeStyle = m.col;
      g.lineWidth = m.comb ? 3.5 : 3;
      if (m.comb) g.setLineDash([5, 3]);
      g.beginPath();
      g.moveTo(s[0], s[1]);
      g.lineTo(s[2], s[3]);
      g.stroke();
      g.setLineDash([]);
      if (st && st.d > 0.15) {
        g.globalAlpha = Math.min(0.9, st.d);
        g.strokeStyle = '#ff4a2a';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(s[0], s[1]);
        g.lineTo(s[2], s[3]);
        g.stroke();
      }
    }
  g.restore();
}
// 滑鼠停留資訊：裝潢等級與各道牆的材質、受損
function tacWallRows(B, x) {
  if (B.out || !B.wmat || (x.ty !== 'room' && x.ty !== 'hall')) return [];
  const rows = [];
  if (x.fin !== undefined) {
    const F2 = TAC_FINM[x.fin];
    rows.push(['裝潢　' + F2.n, x.fin === 0 ? '#ffb070' : '#9d9a92']);
  }
  let k = 0;
  for (const o of B.L.N[x.c].wl) {
    if (++k > 4) break;
    const m = tacWallM(B, x.c, o),
      st = tacWallSt(B, x.f, x.c, o);
    rows.push([
      '牆→' +
        tacNm(B, x.f, o) +
        '：' +
        m.s +
        (st && st.br ? '（已燒穿）' : st && st.d > 0.1 ? '（受損 ' + Math.round(st.d * 100) + '%）' : ''),
      st && st.br ? '#ff6a5a' : m.comb ? '#ffb070' : '#9d9a92',
    ]);
  }
  return rows;
}
// 狀況提示：可燃隔間或可燃裝潢
function tacWallHint(B) {
  if (B.out || !B.wmat) return '';
  if (B.ship) return '鋼板艙壁燒不穿，但傳熱很快：起火艙的上層與隔壁都要摸溫度、佈線警戒，海巡冷卻船殼可以減慢。';
  const cnt = {};
  for (const m of B.wmat.values()) cnt[m] = (cnt[m] || 0) + 1;
  const cm = Object.keys(cnt)
    .filter((m) => TAC_WALLM[m].comb)
    .map((m) => TAC_WALLM[m].s);
  if (!cm.length) return '';
  return (
    '建物有' +
    cm.join('、') +
    '隔間（不阻燃）：約 ' +
    Math.min(
      ...Object.keys(cnt)
        .filter((m) => TAC_WALLM[m].comb)
        .map((m) => TAC_WALLM[m].min),
    ) +
    ' 分鐘就會燒穿，起火室兩側鄰室要提前佈線警戒。'
  );
}
