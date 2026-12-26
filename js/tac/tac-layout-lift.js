// 電梯：在樓層版面裡放電梯井道，每層位置對齊；車廂位置、火警時回避難層、消防升降機跟著小組走
// 井道（n.ev＝車廂數）沿用天井的規則（n.court：四面是牆、不燃、不搜索），但不通外氣，平面上畫成電梯
'use strict';

/** 一部電梯的井道寬與深（平面格） */
const TAC_EV_W = 0.42;
const TAC_EV_D = 0.5;

/**
 * 這棟樓有幾部電梯：六層以上依法要有，四、五層的公寓約四成有；醫院與長照要推床，兩層以上就有；百貨一定有
 * @param {any} inc @param {any} T @param {number} Fa 地上樓層數
 */
function tacLiftN(inc, T, Fa) {
  if (T.out || T.lay === 'yard' || T.lay === 'house' || T.sc === 'ship' || T.sc === 'collapse') return 0;
  if (T.sc === 'lift') return 1;
  if (inc.k === 'hospfire') return 2;
  if (inc.k === 'nursing') return Fa >= 2 ? 1 : 0;
  if (T.lay === 'open') return T.st === 2 ? 2 : Fa >= 4 ? 1 : 0;
  if (Fa >= 10) return 2;
  if (Fa >= 6) return rng() < 0.3 ? 2 : 1;
  return Fa >= 4 && rng() < 0.4 ? 1 : 0;
}

/** 加一座電梯井道 @param {any} D 見 tacLayBlocks @param {number} n 車廂數 */
function tacLayShaft(D, gx, gy, gw, gh, n) {
  const s = D.room(gx, gy, gw, gh, 'lift');
  s.court = 1;
  s.ev = n;
  s.small = false; // 不當成機房或護理站的小房間
  s.darkRm = 1;
  return s;
}

/** 可以切出井道的位置：房間靠走廊的一角，離樓梯越近越好 @param {any} D @param {number} n */
function tacLiftSpots(D, n) {
  const { N } = D.L,
    E = 1e-6,
    s0 = N[0],
    sx = s0.gx + s0.gw / 2,
    sy = s0.gy + s0.gh / 2,
    ew = TAC_EV_W * n,
    out = [];
  for (const r of N) {
    if (r.ty !== 'room' || r.court || r.walled || r.ofc) continue;
    for (const h of N) {
      if (h.ty !== 'hall' || h.atr) continue;
      // hz：走廊在房間的上方或下方；lo：走廊在座標較小的那一側
      const top = Math.abs(h.gy + h.gh - r.gy) < E,
        bot = Math.abs(r.gy + r.gh - h.gy) < E,
        lf = Math.abs(h.gx + h.gw - r.gx) < E,
        rt = Math.abs(r.gx + r.gw - h.gx) < E,
        hz = top || bot;
      if (!hz && !lf && !rt) continue;
      const a0 = hz ? r.gx : r.gy,
        a1 = a0 + (hz ? r.gw : r.gh),
        o0 = Math.max(a0, hz ? h.gx : h.gy),
        o1 = Math.min(a1, hz ? h.gx + h.gw : h.gy + h.gh),
        len = a1 - a0,
        dep = hz ? r.gh : r.gw;
      if (dep < TAC_EV_D - 0.05 || o1 - o0 < ew - 0.02) continue;
      const whole = !r.uent && r.kind !== 'living' && len < ew + 0.3;
      if (!whole && len < ew + (r.uent ? 0.6 : 0.5)) continue;
      for (const end of whole ? [0] : [0, 1]) {
        const p = end ? a1 - ew : a0,
          w = whole ? len : ew;
        if (!whole && (p < o0 - 0.02 || p + w > o1 + 0.02)) continue;
        // 切掉以後，房間原本靠這段走廊開門的寬度還要夠
        if (!whole && o1 - o0 - ew < 0.3) continue;
        const d0 = hz ? (top ? r.gy : r.gy + r.gh) : lf ? r.gx : r.gx + r.gw,
          cx = hz ? p + w / 2 : d0,
          cy = hz ? d0 : p + w / 2;
        out.push({
          r,
          hz,
          lo: top || lf,
          p,
          w,
          dep,
          end,
          whole,
          d: Math.hypot(cx - sx, cy - sy) + (r.uent ? 0.25 : 0),
        });
      }
    }
  }
  return out.sort((a, b) => a.d - b.d);
}

/** 版面還沒有電梯時，從樓梯旁的房間切出一座 @param {any} D @param {number} n 車廂數 */
function tacLayLift(D, n) {
  if (!n || D.L.N.some((/** @type {any} */ x) => x.ev)) return;
  let k = n,
    s = tacLiftSpots(D, k)[0];
  while (!s && k > 1) s = tacLiftSpots(D, --k)[0];
  if (!s) return;
  const { r, hz, lo, p, w, dep } = s,
    rest = dep - TAC_EV_D,
    sd = rest < 0.4 ? dep : TAC_EV_D, // 後面剩太窄就整條當井道
    r0 = { gx: r.gx, gy: r.gy, gw: r.gw, gh: r.gh };
  const rect = (/** @type {number} */ a, /** @type {number} */ d) => (hz ? [p, r0.gy + a, w, d] : [r0.gx + a, p, d, w]);
  const [x, y, gw, gh] = rect(lo ? 0 : dep - sd, sd);
  if (s.whole) {
    // 整間改成井道；後面還有空間就留成小房間（沿用原本的節點）
    if (sd < dep) {
      [r.gx, r.gy, r.gw, r.gh] = rect(lo ? sd : 0, dep - sd);
      tacLayShaft(D, x, y, gw, gh, k);
    } else Object.assign(r, { kind: 'lift', court: 1, ev: k, small: false, darkRm: 1, u: undefined });
    return;
  }
  if (hz) {
    r.gw -= w;
    if (!s.end) r.gx += w;
  } else {
    r.gh -= w;
    if (!s.end) r.gy += w;
  }
  if (sd < dep) {
    const [bx, by, bw, bh] = rect(lo ? sd : 0, dep - sd),
      b = D.room(bx, by, bw, bh, r.u !== undefined ? 'bath' : 'store');
    if (r.u !== undefined) b.u = r.u;
  }
  tacLayShaft(D, x, y, gw, gh, k);
}

/** 井道門開向哪條走廊（版面鏡射之後呼叫）；lob 為電梯口的走廊，ds 為門在井道的哪一側 @param {any} L */
function tacLiftLobby(L) {
  const E = 1e-6;
  L.ev = [];
  for (const s of L.N) {
    if (!s.ev) continue;
    let best = 0;
    for (const h of L.N) {
      if (h.ty !== 'hall' || h.atr) continue;
      const ox = Math.min(s.gx + s.gw, h.gx + h.gw) - Math.max(s.gx, h.gx),
        oy = Math.min(s.gy + s.gh, h.gy + h.gh) - Math.max(s.gy, h.gy),
        ds =
          ox > 0.2 && Math.abs(h.gy + h.gh - s.gy) < E
            ? 'n'
            : ox > 0.2 && Math.abs(s.gy + s.gh - h.gy) < E
              ? 's'
              : oy > 0.2 && Math.abs(h.gx + h.gw - s.gx) < E
                ? 'w'
                : oy > 0.2 && Math.abs(s.gx + s.gw - h.gx) < E
                  ? 'e'
                  : '';
      const o = Math.max(ox, oy);
      if (ds && o > best) {
        best = o;
        s.lob = h.c;
        s.ds = ds;
      }
    }
    if (best) L.ev.push(s.c);
  }
}

/** 是不是電梯井道 @param {any} B @param {number} c */
const tacIsLift = (B, c) => !!(B.L.N[c] && B.L.N[c].ev);

/**
 * 車廂：f 目前樓層（可帶小數）、to 要去的樓層、st 故障停在樓層間。火警受信後自動回避難層開門停用，
 * 老舊大樓有些沒有這個功能，會停在原本的樓層。用固定雜湊決定，不耗用模擬亂數
 * @param {any} inc @param {any} B
 */
function tacLiftInit(inc, B) {
  B.car = [];
  // 電梯受困：車廂停在受困的那一層（tac-struct.js）
  if (B.lift) {
    B.car.push({ c: B.lift.c, i: 0, f: B.lift.f, to: B.lift.f, st: 1 });
    return;
  }
  const fire = !tacNoFire(B);
  for (const c of B.L.ev || [])
    for (let i = 0; i < B.L.N[c].ev; i++) {
      const h = (/** @type {number} */ k) => hsh(inc.id * 37 + c * 11 + i, 820 + k),
        f = B.bf + Math.floor(h(0) * (B.F - B.bf)),
        old = fire && h(1) < (B.poor ? 0.4 : 0.08);
      B.car.push({ c, i, f, to: old || !fire ? f : B.bf, old: old ? 1 : 0 });
    }
}

/** 車廂移動：平時隨機停靠，火警時回避難層；消防模式的那一部由 tacLiftRide 指定 @param {any} B @param {number} dt */
function tacLiftStep(B, dt) {
  for (const k of B.car || []) {
    const d = k.to - k.f,
      v = 0.8 * dt;
    k.f = Math.abs(d) <= v ? k.to : k.f + Math.sign(d) * v;
  }
}

/** 消防模式用的那一部：第一座井道的第一部 @param {any} B */
const tacLiftFire = (B) => (B.car && B.car[0]) || null;
/** 消防升降機的電梯口 @param {any} B @returns {number} 走廊節點，沒有為 -1 */
const tacLiftLob = (B) => {
  const k = B.elOn && B.L.ev && B.L.ev.length ? B.L.N[B.L.ev[0]].lob : undefined;
  return k === undefined ? -1 : k;
};
/** 小組可不可以搭：從屋外拉著水線、收線時走樓梯；接樓層出水口的水帶包可以帶進電梯 @param {any} q */
const tacLiftCan = (q) => !!q && (!q.line || q.src === 'sp') && !q.hf && !q.rl && q.ty !== 'boat';

/** 俯視圖上的電梯井道：車廂在這一層就畫車廂，不在就看得到井道、導軌與鋼索；門開向電梯口 @param {any} g @param {any} B @param {any} n @param {number[]} r @param {number} vf */
function tacLiftDraw(g, B, n, r, vf) {
  const [x, y, w, h] = r,
    hz = n.ds === 'n' || n.ds === 's', // 門在上下側時，車廂左右並排
    cars = (B.car || []).filter((/** @type {any} */ k) => k.c === n.c),
    m = n.ev,
    u = Math.min(hz ? w / m : w, hz ? h : h / m),
    wall = u * 0.09;
  g.fillStyle = '#5b574f'; // 井道的混凝土牆
  g.fillRect(x, y, w, h);
  for (let i = 0; i < m; i++) {
    const k = cars[i],
      sx = x + (hz ? (w * i) / m : 0) + wall,
      sy = y + (hz ? 0 : (h * i) / m) + wall,
      sw = (hz ? w / m : w) - 2 * wall,
      sh = (hz ? h : h / m) - 2 * wall,
      here = !!k && Math.abs(k.f - vf) < 0.5,
      stop = here && k.f === k.to;
    g.fillStyle = '#0d0e10';
    g.fillRect(sx, sy, sw, sh);
    if (here) tacLiftCar(g, n, sx, sy, sw, sh, u);
    else tacLiftShaft(g, sx, sy, sw, sh, u);
    tacLiftDoor(g, n.ds, sx, sy, sw, sh, wall, stop && k.to === B.bf ? 1 : 0);
    if (i === 0 && B.elev && u > 40) {
      g.fillStyle = B.elOn ? '#ffb35c' : 'rgba(255,179,92,.6)';
      g.font = '600 9px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'top';
      if (!here) g.fillText('消防用', sx + sw / 2, sy + sh * 0.74);
    }
    // 車廂不在這一層：標出它在哪裡
    if (k && u > 26) {
      g.font = '600 ' + Math.max(9, Math.min(12, u * 0.2)) + 'px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const fire = B.elOn && k === tacLiftFire(B),
        go = k.f === k.to ? '' : k.to > k.f ? '▲' : '▼';
      g.fillStyle = k.st ? '#ff8a6a' : fire ? '#ffb35c' : here ? '#23272c' : '#8fb7d8';
      g.fillText((k.st ? '停 ' : '') + tacFlr(B, Math.round(k.f)) + go, sx + sw / 2, sy + sh / 2);
    }
  }
}
/** 車廂：不鏽鋼地板與三面扶手 */
function tacLiftCar(g, n, x, y, w, h, u) {
  const p = u * 0.05;
  g.fillStyle = '#a4abb2';
  g.fillRect(x + p, y + p, w - 2 * p, h - 2 * p);
  g.fillStyle = '#8b939b';
  g.fillRect(x + p * 2.4, y + p * 2.4, w - 4.8 * p, h - 4.8 * p);
  g.strokeStyle = '#e4e8ec';
  g.lineWidth = Math.max(1, u * 0.035);
  const a = x + p * 1.7,
    b = y + p * 1.7,
    c = x + w - p * 1.7,
    d = y + h - p * 1.7,
    pt = {
      n: [a, b, a, d, c, d, c, b],
      s: [a, d, a, b, c, b, c, d],
      w: [a, b, c, b, c, d, a, d],
      e: [c, b, a, b, a, d, c, d],
    }[n.ds] || [a, b, c, b];
  g.beginPath();
  g.moveTo(pt[0], pt[1]);
  for (let i = 2; i < pt.length; i += 2) g.lineTo(pt[i], pt[i + 1]);
  g.stroke();
}
/** 空井道：兩側導軌、中央鋼索 */
function tacLiftShaft(g, x, y, w, h, u) {
  g.strokeStyle = '#4d535a';
  g.lineWidth = Math.max(1, u * 0.05);
  g.beginPath();
  g.moveTo(x + w * 0.05, y + h * 0.3);
  g.lineTo(x + w * 0.16, y + h * 0.3);
  g.moveTo(x + w * 0.95, y + h * 0.3);
  g.lineTo(x + w * 0.84, y + h * 0.3);
  g.stroke();
  g.fillStyle = '#7b828a';
  for (const q of [0.4, 0.5, 0.6]) {
    g.beginPath();
    g.arc(x + w * q, y + h * 0.24, Math.max(0.8, u * 0.025), 0, TAU);
    g.fill();
  }
}
/** 電梯門：兩片對開，開著時縮到兩邊 @param {number} open 0 關、1 開 */
function tacLiftDoor(g, ds, x, y, w, h, wall, open) {
  const hz = ds === 'n' || ds === 's',
    len = (hz ? w : h) * 0.72,
    a = (hz ? x + w / 2 : y + h / 2) - len / 2,
    t = Math.max(2.5, wall * 0.8),
    c = ds === 'n' ? y - wall : ds === 's' ? y + h + wall - t : ds === 'w' ? x - wall : x + w + wall - t,
    half = len / 2,
    pw = open ? half * 0.28 : half - 0.7;
  const box = (/** @type {number} */ p, /** @type {number} */ l) =>
    hz ? g.fillRect(p, c, l, t) : g.fillRect(c, p, t, l);
  g.fillStyle = open ? '#c9ced3' : '#23262a';
  box(a, len);
  g.fillStyle = '#d5dade';
  box(a, pw);
  box(a + len - pw, pw);
}

/** 小組找路的條件：機器人不走梯；可以搭消防升降機時加上 lift @param {any} B @param {any} q */
function tacPathOpt(B, q) {
  const bot = !!q && q.ty === 'robot',
    lift = !!B.elOn && tacLiftCan(q);
  return bot || lift ? { ty: bot ? 'robot' : null, lift } : null;
}
/** 從電梯口搭到別層：消防升降機能到的樓層 @param {any} B @param {number} f @param {number} c @returns {number[][]} */
function tacLiftHops(B, f, c) {
  if (c !== tacLiftLob(B) || !tacElevOK(B, f, f)) return [];
  const r = [];
  for (let k = B.bf; k <= tacElevTop(B); k++) if (k !== f && !(B.cz && B.cz.has(k))) r.push([k, c]);
  return r;
}
/** 這一步是搭電梯換樓層 @param {any} B @param {any} q @param {number[] | null} ns */
const tacLiftHop = (B, q, ns) =>
  !!ns && q.f >= B.bf && ns[0] >= B.bf && ns[0] < B.F && q.f < B.F && ns[0] !== q.f && !tacStair(B, q.c);
/** 搭一趟的秒數：等車廂、進出，加上每層的行程 @param {number} a @param {number} b */
const tacLiftTime = (a, b) => 1.8 + 0.25 * Math.abs(a - b);
/** 小組搭乘中，車廂先來接人再到目的樓層 @param {any} B @param {any} q @param {number} to @param {number} p 這一步的進度 0～1 */
function tacLiftRide(B, q, to, p) {
  const k = tacLiftFire(B);
  if (!k || (k.q && k.q !== q.u && S.t - k.qt < 1)) return; // 同時有別組在搭：跟著同一趟
  if (k.q !== q.u || S.t - k.qt >= 1) k.a = k.f;
  k.q = q.u;
  k.qt = S.t;
  k.f = p < 0.35 ? k.a + ((q.f - k.a) * p) / 0.35 : q.f + ((to - q.f) * (p - 0.35)) / 0.65;
  k.to = p >= 1 ? to : p < 0.35 ? q.f : to;
  if (p >= 1) {
    k.f = to;
    k.q = 0;
  }
}
/** 搭乘中的站位：先走進車廂，到了再走出來；不在畫面這一層回傳 null @param {any} B @param {any} G @param {any} q @param {number} p @param {number[]} hall */
function tacLiftPos(B, G, q, p, hall) {
  const up = p < 0.5,
    r = G.r(B.L.ev[0]);
  if ((up ? q.f : q.nf) !== TAC.vf) return null;
  const n = B.L.N[B.L.ev[0]],
    hz = n.ds === 'n' || n.ds === 's',
    x = hz ? r[0] + r[2] / n.ev / 2 : r[0] + r[2] / 2,
    y = hz ? r[1] + r[3] / 2 : r[1] + r[3] / n.ev / 2,
    k = Math.max(0, Math.min(1, up ? p / 0.35 : (1 - p) / 0.25));
  return [hall[0] + (x - hall[0]) * k, hall[1] + (y - hall[1]) * k];
}
