// 航廈：候機室在空側、報到大廳在陸側，中間是商店與餐廳，兩條長廊從頭通到尾
// 航廈火警的旅客可以走陸側大廳（馬上能走，有煙會嗆傷）或開登機門到停機坪（要等塔台淨空，不會嗆傷）；空調不關，煙會被送到別的地方
// 機場的火警警報、地下室濃煙與電梯受困也用同一個格局
'use strict';

Object.assign(TACK, {
  termfire: { f: [2, 3], lay: 'term', k: [3, 4], b: 0, vic: [0, 1], ofF: 1 },
});
Object.assign(TAC_RK, {
  gatelg: { n: '候機室', fk: 1, sr: 1.1 },
  dutyfr: { n: '免稅店', fk: 1.3, sr: 0.9 },
  checkin: { n: '報到櫃檯', fk: 0.8, sr: 1.1 },
  arrive: { n: '接機大廳', fk: 0.6, sr: 1.1 },
  bagclm: { n: '行李提領區', fk: 0.8, sr: 1.2 },
  viplg: { n: '貴賓室', fk: 1.1, sr: 1 },
});
TAC_KINDS.termfire = ['shop', 'food', 'office'];
/** 會改用航廈格局的一般案件 @type {Record<string, any>} */
const TAC_TERM_VAR = { alarm: { f: [2, 3] }, smoke: { f: [2, 3] }, lift: { f: [3, 3] } };

/** 機場航廈裡的案件換成航廈格局 @param {any} inc @param {any} T */
function tacTermVar(inc, T) {
  if (inc.z === 'airport' && TAC_TERM_VAR[inc.k]) Object.assign(T, TAC_TERM_VAR[inc.k], { lay: 'term', unit: 0 });
}
/** @param {any} D 見 tacLayBlocks */
function tacLayTerm(D) {
  const { K, R, L, SW, add, room, cuts, hallRow } = D,
    ga = 0.95,
    ch = 0.46,
    mid = 0.95 + R() * 0.1,
    y1 = ga,
    y2 = y1 + ch,
    y3 = y2 + mid,
    y4 = y3 + ch;
  L.GW = 5 + K * 0.3;
  L.GH = y4 + 0.95;
  L.nm = '航廈';
  // 樓梯在中間那一排的一端，上下都通到長廊
  add({ ty: 'stair', gx: 0, gy: y2, gw: SW, gh: mid });
  // 空側：候機室，中間留一段空橋口
  const xj = L.GW * (0.42 + R() * 0.16),
    side = (
      /** @type {number} */ a,
      /** @type {number} */ b,
      /** @type {number} */ y,
      /** @type {number} */ h,
      /** @type {number} */ z,
    ) => {
      const xs = cuts(a, b, 1.05, 1.6);
      for (let i = 0; i < xs.length - 1; i++) room(xs[i], y, xs[i + 1] - xs[i], h, 'shop').tz = z;
    };
  side(0, xj - 0.22, 0, ga, 0);
  add({ ty: 'hall', gx: xj - 0.22, gy: 0, gw: 0.44, gh: ga, lob: 1 });
  side(xj + 0.22, L.GW, 0, ga, 0);
  hallRow(0, L.GW, 1.1, 1.6, y1, ch);
  // 中間一排：商店、安檢通道、餐廳
  const xs = L.GW * (0.36 + R() * 0.12),
    midRow = (/** @type {number} */ a, /** @type {number} */ b) => {
      const c = cuts(a, b, 0.8, 1.35);
      for (let i = 0; i < c.length - 1; i++) room(c[i], y2, c[i + 1] - c[i], mid, 'shop').tz = 1;
    };
  midRow(SW, xs);
  add({ ty: 'hall', gx: xs, gy: y2, gw: 0.5, gh: mid });
  midRow(xs + 0.5, L.GW - SW);
  add({ ty: 'stair', gx: L.GW - SW, gy: y2, gw: SW, gh: mid });
  hallRow(0, L.GW, 1.1, 1.6, y3, ch);
  // 陸側：報到大廳，中間是大門
  const xd = L.GW * (0.44 + R() * 0.12);
  side(0, xd - 0.25, y4, L.GH - y4, 2);
  add({ ty: 'hall', gx: xd - 0.25, gy: y4, gw: 0.5, gh: L.GH - y4, lob: 1 });
  side(xd + 0.25, L.GW, y4, L.GH - y4, 2);
}
/** 各樓層用途：一樓入境、二樓出境、三樓餐廳與貴賓室；要在起火點決定之前呼叫 @param {any} inc @param {any} B @param {any} T @param {(f: number, c: number, k: string) => void} use */
function tacTermFloors(inc, B, T, use) {
  if (T.lay !== 'term') return;
  const rooms = B.L.N.filter(
    (/** @type {any} */ n) => n.ty === 'room' && !n.court && !n.ev && !/^(bath|wc)$/.test(n.kind),
  );
  for (let f = B.bf; f < B.F; f++)
    rooms.forEach((/** @type {any} */ n, /** @type {number} */ i) =>
      use(
        f,
        n.c,
        n.tz === undefined
          ? 'office'
          : f === B.bf
            ? ['bagclm', i % 2 ? 'shop' : 'office', 'arrive'][n.tz]
            : f === B.bf + 1
              ? ['gatelg', i % 2 ? 'dutyfr' : 'food', 'checkin'][n.tz]
              : [i % 2 ? 'viplg' : 'gatelg', 'food', i % 2 ? 'office' : 'shop'][n.tz],
      ),
    );
  if (inc.k !== 'termfire') return;
  const t = tacTxt(inc),
    f = B.F - B.bf > 2 && /餐廳/.test(t) ? 2 : 1,
    k = /免稅店/.test(t) ? 'dutyfr' : 'food',
    has = rooms.filter((/** @type {any} */ n) => n.tz === 1);
  T.ofF = f;
  T.ofK = k;
  if (has.length && !has.some((/** @type {any} */ n) => tacK(B, B.bf + f, n.c) === k)) use(B.bf + f, pick(has).c, k);
  const lg = rooms.filter((/** @type {any} */ n) => n.tz === 0).map((/** @type {any} */ n) => n.c);
  B.term = { f: B.bf + f, lg, w: 0, ac: 0, at: 0, P: airPax(tacRint(120, 260)) };
  B.intro =
    '航廈火警：' +
    tacFlr(B, B.term.f) +
    '還有 ' +
    B.term.P.n +
    ' 位旅客。走陸側大廳馬上能走，長廊有煙時會有人嗆傷；開登機門到停機坪要等塔台淨空，但不會嗆傷。空調沒關，煙會被送到其他地方。';
}
/** 旅客要走的長廊有沒有煙 @param {any} B */
const tacTermSmoky = (B) =>
  B.cells.some((/** @type {any} */ x) => x.f === B.term.f && x.ty === 'hall' && x.s > 0.25) ||
  tacCel(B, B.of, B.oc).h > 0.35;
/** @param {any} inc @param {any} B @param {string} k */
function tacTermDo(inc, B, k) {
  const G = B.term,
    P = G.P;
  if (k === 'ac') {
    if (G.ac) return;
    G.ac = 1;
    radio(inc, '指揮官', '請航廈中控把空調關掉，改成火警排煙模式。');
    return;
  }
  if (!P.n || P.way === k || !/^(land|apron)$/.test(k)) return;
  P.way = k;
  P.t = 0;
  radio(
    inc,
    '指揮官',
    k === 'land'
      ? '請航警和地勤帶旅客往報到大廳走，行李先留著，不要搭電扶梯。'
      : '請塔台淨空附近機位，地勤打開登機門，旅客從空橋樓梯下到停機坪集合。',
  );
}
/** @param {any} inc @param {any} B @param {number} dt */
function tacTermStep(inc, B, dt) {
  const G = B.term,
    P = G.P,
    x = tacCel(B, B.of, B.oc),
    sop = airSop(B),
    smoky = tacTermSmoky(B);
  G.w += dt;
  if (sop && G.w > 5) tacTermDo(inc, B, 'ac');
  if (sop && G.w > 7 && !P.way) tacTermDo(inc, B, smoky ? 'apron' : 'land');
  if (G.ac === 1 && (G.at += dt) >= 4) {
    G.ac = 2;
    radio(inc, '航廈中控', '空調關了，排煙閘門打開，煙不會再往候機室送。');
    tacEvt(inc, B, 'milestone', '關閉空調');
  }
  // 空調還開著：煙順著風管跑到同一層的其他地方
  if (G.ac < 2 && x.h > 0.15)
    for (const y of B.cells) if (y.f === G.f && y.ty !== 'stair' && y.s < 0.5) y.s = Math.min(0.5, y.s + dt * 0.006);
  if (!P.n) return;
  const hit = (/** @type {string} */ s) => {
    airChoke(B, G.f, pick(G.lg));
    radio(inc, '航警', s);
    tacEvt(inc, B, 'danger', '旅客嗆傷', 1);
  };
  if (P.way === 'land')
    airPaxGo(P, { pre: 1, per: 0.1, hurt: smoky && P.hurt < 5 ? 40 : 0 }, dt, () =>
      hit('長廊煙很濃，有旅客走到一半嗆倒了！'),
    );
  else if (P.way === 'apron') airPaxGo(P, { pre: 9, per: 0.13, hurt: 0 }, dt, () => {});
  else if (smoky && P.hurt < 3 && (G.k = (G.k || 0) + dt) >= 13) {
    G.k = 0;
    P.n--;
    P.hurt++;
    hit('旅客不知道往哪裡走，有人在候機室嗆倒了！');
  }
  if (!P.n) airPaxSay(inc, B, P);
}
/** @param {any} B @param {boolean} [fire] @returns {TacHow | null} */
function tacTermHow(B, fire) {
  const G = B.term,
    P = G.P,
    at = { f: G.f, c: G.lg[0] };
  if (P.n && !P.way)
    return {
      how:
        tacFlr(B, G.f) +
        '還有 ' +
        P.n +
        ' 位旅客，' +
        (tacTermSmoky(B)
          ? '長廊有煙：到「結構與設施」按「開登機門到停機坪」'
          : '長廊還沒有煙：到「結構與設施」按「走陸側大廳」'),
      ...at,
    };
  if (!G.ac && tacCel(B, B.of, B.oc).h > 0.15)
    return { how: '空調還在把煙往候機室送：到「結構與設施」按「關空調」', ...at };
  return fire || !P.n ? null : { how: '旅客正在離開，再等一下', ...at };
}
/** @param {any} B */
function tacTermHTML(B) {
  const G = B.term,
    P = G.P;
  return (
    airRow(
      '航廈空調',
      G.ac === 2
        ? '<b style="color:var(--grn)">已關閉</b>'
        : G.ac
          ? '關閉中'
          : airBtn('ac', '關空調', '約 4 秒；不關的話煙會被送到同一層的其他地方', 0),
    ) +
    airPaxRow(P, { land: '正在走陸側大廳', apron: P.t < 9 ? '等塔台淨空機坪' : '正在下到停機坪' }) +
    (P.n
      ? airRow(
          '往哪裡走',
          airBtn('land', '走陸側大廳', '馬上就能走；長廊有煙時會有人嗆傷', P.way === 'land') +
            airBtn('apron', '開登機門到停機坪', '要等塔台淨空，約 9 秒後才開始走，不會嗆傷', P.way === 'apron'),
        )
      : '')
  );
}
/** 候機室的連排座椅：兩排背對背一組，前面留走道；坐著的旅客和腳邊的行李 @param {CanvasRenderingContext2D} g @param {any} B @param {number[]} r0 @param {string} kd @param {number} f @param {number} c @param {boolean} dark @param {number} t 每格像素 */
function tacTermSeats(g, B, r0, kd, f, c, dark, t) {
  const [X, Y, W, H] = r0,
    r = tacPR(t) * 0.84, // 和現場其他人同一個比例
    pitch = r * 2.5,
    nx = Math.max(2, Math.floor((W * 0.86) / pitch)),
    sets = kd === 'gatelg' ? Math.max(1, Math.floor((H * 0.84) / (r * 7))) : 1,
    G = B.term && B.term.f === f && B.term.lg.includes(c) ? B.term : null,
    // 電梯受困時航廈照常營運；其他警報的旅客已經離開
    full = G ? Math.min(0.95, Math.max(0.45, G.P.n0 / (G.lg.length * nx * sets * 2))) * (G.P.n / G.P.n0) : B.k === 'lift' ? 0.45 : 0, // prettier-ignore
    x0 = X + (W - nx * pitch) / 2,
    men = [];
  for (let j = 0; j < sets; j++) {
    const y0 = Y + H * 0.12 + ((j + 0.5) * H * 0.84) / sets;
    g.fillStyle = dark ? '#151311' : '#1f2932';
    g.fillRect(x0, y0 - r * 0.14, nx * pitch, r * 0.28); // 椅背中間的橫樑
    for (let i = 0; i < nx; i++)
      for (const s of [-1, 1]) {
        const x = x0 + (i + 0.5) * pitch,
          y = y0 + s * r * 1.15,
          k = c * 29 + j * 40 + i * 2 + (s > 0 ? 1 : 0);
        g.fillStyle = dark ? '#1b1916' : kd === 'viplg' ? '#6d5a3c' : i % 6 === 5 ? '#4b6a58' : '#3f5872';
        scRR(g, x - pitch * 0.43, y - r * 0.85, pitch * 0.86, r * 1.7, r * 0.3);
        g.fill();
        g.fillStyle = dark ? '#151311' : kd === 'viplg' ? '#4d3f2a' : '#2b3f54';
        g.fillRect(x - pitch * 0.43, s > 0 ? y - r * 0.85 : y + r * 0.5, pitch * 0.86, r * 0.35);
        if (dark || hsh(k, 17) >= full) continue;
        men.push([k, x, y, s]);
      }
  }
  for (const [k, x, y, s] of men) {
    if (hsh(k, 18) < 0.3) {
      // 隨身行李箱
      g.fillStyle = ['#7d3b3b', '#33506e', '#2b2f36', '#4b6a4a', '#8a6a34'][k % 5];
      scRR(g, x + pitch * 0.18, y + s * r * 1.25 - r * 0.4, r * 0.62, r * 0.8, r * 0.14);
      g.fill();
      g.fillStyle = 'rgba(230,234,238,.6)';
      g.fillRect(x + pitch * 0.18 + r * 0.2, y + s * r * 1.25 - r * 0.1, r * 0.22, r * 0.2);
    }
    airMan(g, k, x, y, (s * Math.PI) / 2, r, hsh(k, 19) < 0.35 ? 'phone' : 'sit');
  }
}
/** 正在疏散的旅客：從候機室走出來，經安檢通道往陸側大廳，或往空橋口下到停機坪 @param {CanvasRenderingContext2D} g @param {any} G @param {any} B @param {number} vf */
function tacTermWalk(g, G, B, vf) {
  const E = B.term,
    P = E && E.P;
  if (!P || vf !== E.f || P.n <= 0 || !P.way || (P.way === 'apron' && P.t + P.out < 9)) return;
  const lg = B.L.N.filter((/** @type {any} */ n) => n.tz === 0),
    lob = B.L.N.filter((/** @type {any} */ n) => n.lob),
    air = lob.find((/** @type {any} */ n) => Math.abs(n.gy - lg[0].gy) < 0.01),
    land = lob.find((/** @type {any} */ n) => n !== air),
    mid = B.L.N.find((/** @type {any} */ n) => n.ty === 'hall' && !n.lob && n.gh > 0.7);
  if (!air || !land || !mid) return;
  const ctr = (/** @type {any} */ n) => G.ctr(n.c),
    dn = land.gy > air.gy ? 1 : -1, // 陸側在畫面上的方向
    row = (/** @type {any} */ n, /** @type {number} */ s) => {
      const r = G.r(n.c);
      return s > 0 ? r[1] + r[3] : r[1];
    },
    y1 = row(air, dn) + dn * G.t * 0.23, // 空側長廊
    y2 = row(mid, dn) + dn * G.t * 0.23, // 陸側長廊
    r = tacPR(G.t) * 0.84,
    smoky = tacTermSmoky(B),
    each = Math.max(1, Math.min(P.way === 'land' ? 7 : 4, Math.ceil(P.n / lg.length / 4)));
  lg.forEach((/** @type {any} */ n, /** @type {number} */ i) => {
    const d = B.L.N.find((/** @type {any} */ m) => m.ty === 'hall' && !m.lob && n.nb.includes(m.c)),
      a = G.r(n.c),
      b = d ? G.r(d.c) : a,
      x = (Math.max(a[0], b[0]) + Math.min(a[0] + a[2], b[0] + b[2])) / 2; // 門在兩邊重疊的中間
    const end =
      P.way === 'land'
        ? [[ctr(mid)[0], y1], [ctr(mid)[0], y2], [ctr(land)[0], y2], [ctr(land)[0], row(land, dn) - dn * 4]] // prettier-ignore
        : [[ctr(air)[0], y1], [ctr(air)[0], row(air, -dn) + dn * 4]]; // prettier-ignore
    airFile(g, [[x, row(n, dn) - dn * r * 2], [x, y1], ...end], each, r, smoky ? 3.4 : 2.8, { id: i * 40, off: 1.1, pose: smoky && P.way === 'land' ? 'cover' : '' }); // prettier-ignore
  });
}
/** 房間裡的陳設：候機座椅、報到櫃檯、行李轉盤；起火樓層的候機室畫出還沒離開的旅客 @param {CanvasRenderingContext2D} g @param {any} B @param {number[]} r @param {string} kd @param {number} f @param {number} c @param {boolean} dark @param {number} t 每格像素 */
function tacTermDraw(g, B, r, kd, f, c, dark, t) {
  const [X, Y, W, H] = r,
    u = Math.min(W, H);
  if (kd === 'gatelg' || kd === 'viplg' || kd === 'arrive') {
    tacTermSeats(g, B, r, kd, f, c, dark, t);
  } else if (kd === 'checkin') {
    if (B.k === 'lift' && !dark)
      // 照常營運：櫃檯前有人排隊
      for (let i = 0; i < Math.floor(W / 34); i++)
        for (let j = 0; j < 1 + Math.floor(hsh(c * 7 + i, 20) * 3); j++)
          airMan(g, c * 31 + i * 5 + j, X + W * 0.12 + i * 34, Y + H * 0.4 - j * tacPR(t) * 2.3, Math.PI / 2, tacPR(t) * 0.84, 'stand'); // prettier-ignore
    // 一排櫃檯與行李輸送帶
    g.fillStyle = dark ? '#1b1916' : '#59636e';
    g.fillRect(X + W * 0.08, Y + H * 0.62, W * 0.84, u * 0.08);
    const n = Math.max(2, Math.floor(W / 22));
    for (let i = 0; i < n; i++) {
      g.fillStyle = dark ? '#1b1916' : '#2f6fb0';
      g.fillRect(X + W * 0.1 + (i * W * 0.8) / n, Y + H * 0.45, (W * 0.8) / n - 5, u * 0.12);
    }
  } else if (kd === 'bagclm') {
    g.strokeStyle = dark ? '#1b1916' : '#4b525a';
    g.lineWidth = u * 0.11;
    scRR(g, X + W * 0.2, Y + H * 0.36, W * 0.6, H * 0.38, u * 0.16);
    g.stroke();
    if (!dark)
      for (let i = 0; i < 5; i++) {
        const ph = (S.t * 0.05 + i / 5) % 1;
        g.fillStyle = ['#a5473f', '#3f6da5', '#5c8a4a', '#b08a3a', '#6b5a8a'][i];
        g.fillRect(X + W * (0.22 + 0.54 * ph) - 3, Y + H * (i % 2 ? 0.74 : 0.36) - 3, 7, 6);
      }
  } else if (kd === 'dutyfr')
    for (let j = 0; j < 3; j++) {
      g.fillStyle = dark ? '#1b1916' : ['#8c5a7a', '#5a7a8c', '#8c7a4a'][j];
      g.fillRect(X + W * 0.14, Y + H * (0.32 + j * 0.2), W * 0.72, u * 0.08);
    }
}

registerTacScenario({
  id: 'airterm',
  priority: 84,
  readyDone: (/** @type {any} */ B) => !B.term || !B.term.P.n,
  overlay: (g, G, B, vf) => tacTermWalk(g, G, B, vf),
});
