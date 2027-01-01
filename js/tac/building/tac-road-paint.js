// 戰術畫面四周道路的臺灣畫法：人行道、路緣紅黃線、車道線、路口（停等區、待轉區、枕木紋、網狀線）；共用筆法在 js/render/road-art.js
// 車輛停放、消防栓與民眾站位仍以道路帶（G.band）為準，這裡只決定路面怎麼畫
'use strict';

/** 鄰側是這些地物時算郊區：路邊是草溝，沒有人行道 */
const TAC_RURAL = new Set(['農田', '魚塭', '樹林', '山體', '護欄外', '訓練場']);

/**
 * 某側道路的樣子：walk 兩側人行道磚色（空字串為沒有）；alley 巷弄；hwy 國道或交流道；rural 郊區
 * @param {any} B @param {string} s
 */
function tacRoadLook(B, s) {
  const d = B.sd[s],
    out = TAC_SIDES.some((o) => !B.sd[o].road && TAC_RURAL.has(B.sd[o].nm)),
    hwy = d.road === 4 || d.road === 7,
    rural = !hwy && (d.road === 5 || d.road === 6 || out || /山區|鄉道|產業/.test(d.nm)),
    site = /場內|廠內|碼頭道路|工區/.test(d.nm), // 場區自己的道路：沒有號誌、停等區與行道樹
    ind = site || TAC_SIDES.some((o) => B.sd[o].nm === '廠區' || B.sd[o].nm === '貨櫃堆');
  const quay = d.nm === '碼頭' || !!B.ship;
  return {
    hwy,
    rural,
    site,
    quay,
    alley: !hwy && !rural && !quay && d.road === 1,
    walk: hwy || rural || quay || d.road === 1 ? '' : ind ? 'plain' : d.road === 3 ? 'grey' : 'brick',
  };
}

/**
 * 各側道路的斷面（像素）：k0、k1 為車道兩側路緣，in 為靠建物那一側的路緣，wn、wf 為近側與對側人行道寬
 * @param {any} G @param {any} B
 */
function tacRoadCut(G, B) {
  const VS = G.vs || 4,
    /** @type {Record<string, any>} */
    R = {};
  for (const s of TAC_SIDES) {
    if (!B.sd[s].road) continue;
    const b = G.band[s],
      hz = s === 'n' || s === 's',
      v = tacRoadLook(B, s),
      lo = hz ? b[1] : b[0],
      hi = lo + (hz ? b[3] : b[2]),
      up = s === 'n' || s === 'w', // 建物在座標較大的一邊
      wn = v.walk ? Math.max(7, Math.min(22, 1.5 * VS)) : 7,
      wf = v.walk ? Math.max(9, Math.min(40, 2.4 * VS)) : 0;
    R[s] = { s, hz, v, up, wn, wf, d: B.sd[s], lo, hi, k0: up ? lo : lo + wn, k1: up ? hi - wn : hi };
  }
  return R;
}

/** 四周道路整層：路面、人行道、標線；鏡頭停住時存成一張圖 @param {any} g @param {any} G @param {any} B */
function tacRoadLayer(g, G, B) {
  const R = tacRoadCut(G, B),
    sides = Object.values(R);
  for (const r of sides) tacRoadBase(g, G, r);
  for (const r of sides) tacRoadEdge(g, G, r, R);
  for (const r of sides) tacRoadLines(g, G, r, R);
  tacRoadCorners(g, G, R);
  tacRoadAged(g, G, B, R);
  tacStreetDraw(g, G, B, R);
}

/** 與這條路交會的道路：路口的起訖（以對方的車道為準） @param {any} r @param {Record<string, any>} R */
function tacRoadCross(r, R) {
  return (r.hz ? ['w', 'e'] : ['n', 's'])
    .filter((s) => R[s] && !R[s].v.hwy && !R[s].v.quay)
    .map((s) => ({ s, j0: R[s].k0, j1: R[s].k1, r: R[s] }));
}
/** 扣掉路口前後 m 像素的區段 @param {number} a0 @param {number} a1 @param {any[]} J @param {number} m @returns {number[][]} */
function tacRoadKeep(a0, a1, J, m) {
  let segs = [[a0, a1]];
  for (const { j0, j1 } of J) {
    const nx = [];
    for (const [u, v] of segs) {
      if (j0 - m > u) nx.push([u, Math.min(v, j0 - m)]);
      if (j1 + m < v) nx.push([Math.max(u, j1 + m), v]);
    }
    segs = nx;
  }
  return segs;
}
/** 道路帶沿路的起訖 @param {any} G @param {any} r */
function tacRoadSpan(G, r) {
  const b = G.far[r.s];
  return r.hz ? [b[0], b[0] + b[2]] : [b[1], b[1] + b[3]];
}

function tacRoadBase(g, G, r) {
  const X = rdaAx(g, r.hz, G.vs || 4),
    [a0, a1] = tacRoadSpan(G, r),
    col = r.v.quay ? '#4a4a46' : r.d.road === 5 ? '#3d3c37' : r.v.alley ? '#292a2a' : RDA.asph;
  rdaAsphalt(X, a0, a1, r.lo, r.hi, r.s.charCodeAt(0) * 3, r.v.quay ? '#2f302f' : col);
  // 產業道路是水泥路面：每 5 公尺一道伸縮縫
  if (r.d.road === 5) {
    const p = 5 * X.M;
    for (let a = Math.ceil(a0 / p) * p; a < a1; a += p) X.rect(a, a + 1, r.lo, r.hi, 'rgba(15,15,13,.5)');
  }
}

/** 路緣以外：人行道、草溝、護欄、碼頭邊 @param {any} g @param {any} G @param {any} r @param {Record<string, any>} R */
function tacRoadEdge(g, G, r, R) {
  const M = G.vs || 4,
    X = rdaAx(g, r.hz, M),
    [a0, a1] = tacRoadSpan(G, r),
    J = tacRoadCross(r, R),
    pad = 6, // 道路帶與建物外牆之間的空隙
    near = r.up ? r.k1 : r.k0,
    far = r.up ? r.k0 : r.k1,
    sn = r.up ? 1 : -1; // 從近側路緣往建物的方向
  if (r.v.quay) {
    if (r.d.nm === '碼頭') tacQuayEdge(X, a0, a1, far, sn);
    return;
  }
  if (r.v.hwy || r.d.road === 6) {
    // 國道、橋：混凝土護欄，一段一段的接縫
    for (const [l, k] of [
      [far, sn],
      [near + sn * r.wn, -sn],
    ]) {
      const w = Math.max(3, 0.5 * M);
      X.rect(a0, a1, l, l + k * w, '#85837b');
      X.rect(a0, a1, l + k * w * 0.4, l + k * w * 0.6, '#a5a299');
      for (let a = Math.ceil(a0 / (6 * M)) * 6 * M; a < a1; a += 6 * M) X.rect(a, a + 1, l, l + k * w, '#35342f');
    }
    return;
  }
  if (!r.v.walk) {
    if (r.v.alley) {
      // 巷弄：近側是標線型人行道，對側紅線
      for (const [u, v] of tacRoadKeep(a0, a1, J, 1.5 * M))
        rdaGreenWalk(X, u, v, near - sn * 0.7 * M, near + sn * r.wn);
      return;
    }
    // 郊區：路肩外是水泥側溝與草
    for (const [u, v] of tacRoadKeep(a0, a1, J, 0)) {
      X.rect(u, v, near, near + sn * r.wn, '#2b3323');
      rdaGutter(X, u, v, near, sn);
      X.rect(u, v, far, far - sn * 6, '#2b3323');
      rdaGutter(X, u, v, far, -sn);
    }
    return;
  }
  for (const [u, v] of tacRoadKeep(a0, a1, J, 0)) {
    rdaGutter(X, u, v, near, -sn);
    rdaGutter(X, u, v, far, sn);
    rdaWalk(X, u, v, near, near + sn * (r.wn + pad), r.v.walk);
    rdaWalk(X, u, v, far, far - sn * r.wf, r.v.walk);
    // 對側人行道的公共設施帶：行道樹、電線桿、變電箱
    const p = 7 * M,
      l = far - sn * r.wf * 0.34;
    if (M < 4) continue;
    for (let a = Math.ceil((u + 3 * M) / p) * p; a < v - 3 * M; a += p) {
      const h = hsh(Math.round(a / p), r.s.charCodeAt(0));
      if (r.v.walk === 'plain' && h < 0.7) continue;
      rdaProp(X, h < 0.6 ? 't' : h < 0.84 ? 'p' : h < 0.92 ? 'b' : '', a, l, h);
    }
  }
}
/** 碼頭：繫船柱與黃色警示線 @param {any} X @param {number} a0 @param {number} a1 @param {number} far @param {number} sn */
function tacQuayEdge(X, a0, a1, far, sn) {
  rdaLine(X, a0, a1, far + sn * 3, RDA.yel, 0.15);
  X.g.fillStyle = '#4a4a46';
  for (let a = a0 + 20; a < a1; a += 46) {
    const [x, y] = X.pt(a, far + sn * 3);
    X.g.beginPath();
    X.g.arc(x, y, 3.5, 0, TAU);
    X.g.fill();
  }
}

/** 車道線與路口標線 @param {any} g @param {any} G @param {any} r @param {Record<string, any>} R */
function tacRoadLines(g, G, r, R) {
  if (r.v.quay) return;
  const M = G.vs || 4,
    X = rdaAx(g, r.hz, M),
    [a0, a1] = tacRoadSpan(G, r),
    mid = (r.k0 + r.k1) / 2,
    half = (r.k1 - r.k0) / 2,
    hm = half / M;
  if (r.v.hwy) {
    for (const [l, k] of [
      [r.k0, 1],
      [r.k1, -1],
    ])
      rdaLine(X, a0, a1, l + k * 1 * M, RDA.white, 0.2);
    rdaDash(X, a0, a1, mid, RDA.white, 4, 6, 0.15);
    return;
  }
  const J = tacRoadCross(r, R),
    minor = r.d.road === 1 || r.d.road === 5 || hm < 2.6,
    main = r.d.road === 3,
    edge = r.v.walk ? 0 : 0.5;
  // 路緣：路口 10 公尺內紅線；主幹道整段紅線，一般道路其餘畫黃線
  if (!r.v.rural) {
    for (const l of r.v.alley ? [r.up ? r.k0 : r.k1] : [r.k0, r.k1]) {
      const li = l + (l === r.k0 ? 1 : -1) * 0.12 * M;
      for (const [u, v] of tacRoadKeep(a0, a1, J, 0)) rdaCurb(X, u, v, li, main || r.v.alley ? RDA.red : RDA.yel);
      if (!main) for (const q of J) for (const [e, k] of [[q.j0, -1], [q.j1, 1]]) rdaCurb(X, Math.max(a0, Math.min(e, e + k * 10 * M)), Math.min(a1, Math.max(e, e + k * 10 * M)), li, RDA.red); // prettier-ignore
    }
  }
  // 每個路口：枕木紋、停止線、停等區、待轉區；沒有號誌的路口（接巷弄）畫網狀線
  const ends = []; // 車道線的起點
  for (const q of J) {
    const sig = !minor && !r.v.site && q.r.d.road !== 1 && q.r.d.road !== 5;
    for (const [e, k] of [
      [q.j0, -1],
      [q.j1, 1],
    ]) {
      const to = X.right(-k) > 0, // 駛向路口的車走 l 較大的半邊
        s0 = to ? mid + 0.25 * M : r.k0 + 0.3 * M,
        s1 = to ? r.k1 - 0.3 * M : mid - 0.25 * M;
      let z;
      if (sig) {
        rdaZebra(X, e + k * 2.4 * M, e + k * 5.4 * M, r.k0 + 0.4 * M, r.k1 - 0.4 * M);
        if (main && hm >= 3) tacRoadHook(X, e, k, to ? r.k1 - 2.9 * M : r.k0 + 0.5 * M);
        z = rdaStop(X, e, k, s0, s1, 6.6, hm >= 2.8);
      } else if (r.v.site) {
        rdaZebra(X, e + k * 1.2 * M, e + k * 3.8 * M, r.k0 + 0.4 * M, r.k1 - 0.4 * M);
        z = 4.4 * M;
      } else if (minor && !r.v.rural) {
        z = rdaStop(X, e, k, s0, s1, 1, false);
        const [x, y] = X.pt(e + k * 3.6 * M, (s0 + s1) / 2);
        if (hm >= 1.6) rdaText(g, '停', x, y, X.ang(-k), M, RDA.white, 1.3);
      } else z = 1 * M;
      ends.push({ e, k, z, s0, s1, to, sig });
    }
    if (!sig && !minor && !r.v.rural && !r.v.site) rdaNet(X, q.j0, q.j1, r.k0, r.k1);
  }
  if (minor) return tacRoadMinor(X, r, a0, a1, mid, hm);
  // 中線：主幹道雙黃線；一般道路黃虛線，近路口 30 公尺改雙黃線
  const far = Math.max(0, ...ends.map((n) => n.z));
  for (const [u, v] of tacRoadKeep(a0, a1, J, far ? Math.min(far, 6.6 * M) : 0)) {
    if (main) rdaDouble(X, u, v, mid);
    else rdaDash(X, u, v, mid, RDA.yel);
  }
  if (!main)
    for (const n of ends) {
      if (!n.sig) continue;
      const p = n.e + n.k * 6.6 * M,
        q = n.e + n.k * 20 * M;
      X.rect(p, q, mid - 0.2 * M, mid + 0.2 * M, RDA.asph);
      rdaDouble(X, Math.max(a0, Math.min(p, q)), Math.min(a1, Math.max(p, q)), mid);
    }
  // 同向車道：每道約 3.3 公尺，剩下的寬度留給慢車道（快慢車道分隔線為白實線）
  const lanes = main ? Math.max(1, Math.min(3, Math.floor(hm / 3.1))) : 1,
    lw = lanes > 1 ? Math.min(3.4, hm / lanes) : 3.3,
    rest = hm - lanes * lw,
    keep = tacRoadKeep(a0, a1, J, far);
  for (const sg of [-1, 1])
    for (const [u, v] of keep) {
      for (let i = 1; i < lanes; i++) rdaDash(X, u, v, mid + sg * i * lw * M, RDA.white);
      if (rest >= 1.3) rdaLine(X, u, v, mid + sg * lanes * lw * M, RDA.white, 0.12);
      else if (edge) rdaLine(X, u, v, mid + sg * (half - edge * M), RDA.white, 0.15);
    }
  for (const n of ends) if (n.sig) tacRoadGlyphs(X, n, mid, lanes, lw, rest, main, a0, a1);
}
/** 沒有分向線的窄路：郊區產業道路畫路面邊線，巷弄寫「慢」 @param {any} X @param {any} r @param {number} a0 @param {number} a1 @param {number} mid @param {number} hm */
function tacRoadMinor(X, r, a0, a1, mid, hm) {
  const M = X.M;
  if (r.v.rural) {
    for (const l of [r.k0 + 0.4 * M, r.k1 - 0.4 * M]) rdaLine(X, a0, a1, l, RDA.white, 0.12);
    return;
  }
  const p = 34 * M;
  for (let a = Math.ceil(a0 / p) * p + 12 * M; a < a1; a += p) {
    const [x, y] = X.pt(a, mid + X.right(1) * hm * 0.3 * M);
    rdaText(X.g, '慢', x, y, X.ang(1), M, RDA.white, 1.2);
  }
}
/** 機慢車左轉待轉區：枕木紋前方的白框，內有左轉箭頭與機車圖案 @param {any} X @param {number} e @param {number} k @param {number} l */
function tacRoadHook(X, e, k, l) {
  const M = X.M,
    w = rdaLw(M, 0.15),
    a = e + k * 0.2 * M,
    b = e + k * 2 * M,
    h = 2.4 * M,
    x0 = Math.min(a, b),
    x1 = Math.max(a, b);
  X.rect(x0, x1, l, l + w, RDA.white);
  X.rect(x0, x1, l + h - w, l + h, RDA.white);
  X.rect(x0, x0 + w, l, l + h, RDA.white);
  X.rect(x1 - w, x1, l, l + h, RDA.white);
  // 待轉的機車面向橫向道路
  const [x, y] = X.pt((a + b) / 2, l + h / 2);
  rdaMoto(X.g, x, y, X.ang(-k) - Math.PI / 2, M, 0.9);
}
/** 進入路口前的指向線、「禁行機車」與速限標字 @param {any} X @param {any} n @param {number} mid @param {number} lanes @param {number} lw @param {number} rest @param {boolean} main @param {number} a0 @param {number} a1 */
function tacRoadGlyphs(X, n, mid, lanes, lw, rest, main, a0, a1) {
  const { g, M } = X,
    sg = n.to ? 1 : -1,
    ang = X.ang(-n.k),
    at = (/** @type {number} */ m, /** @type {number} */ o) => {
      const a = n.e + n.k * (n.z + m * M);
      return a < a0 || a > a1 ? null : X.pt(a, mid + sg * o * M);
    };
  for (let i = 0; i < lanes; i++) {
    const o = (i + 0.5) * lw,
      p = at(4.5, o);
    if (p) rdaArrow(g, p[0], p[1], ang, M, lanes === 1 ? 'slr' : i === 0 ? 'sl' : i === lanes - 1 ? 'sr' : 's');
    const q = at(15.5, o);
    if (q && lanes > 1 && i === 0) rdaText(g, '禁行機車', q[0], q[1], ang, M, RDA.yel);
    else if (q && !main) rdaText(g, '慢', q[0], q[1], ang, M, RDA.white, 1.4);
    const z = at(27, o);
    if (z && main && i === lanes - 1) rdaText(g, '50', z[0], z[1], ang, M, RDA.yel, 1.7);
  }
  if (rest >= 1.5)
    for (const m of [3, 20]) {
      const p = at(m, lanes * lw + rest / 2);
      if (p) rdaMoto(g, p[0], p[1], ang, M, Math.min(1, rest * 0.5));
    }
}

/** 路口轉角：人行道切圓角，並在接枕木紋的地方鋪警示磚 @param {any} g @param {any} G @param {Record<string, any>} R */
function tacRoadCorners(g, G, R) {
  const M = G.vs || 4;
  for (const h of ['n', 's'])
    for (const v of ['w', 'e']) {
      const a = R[h],
        b = R[v];
      if (!a || !b || !a.v.walk || !b.v.walk) continue;
      for (const [x, sx] of [
        [b.k0, -1],
        [b.k1, 1],
      ])
        for (const [y, sy] of [
          [a.k0, -1],
          [a.k1, 1],
        ]) {
          const nx = sx > 0 === b.up ? b.wn : b.wf,
            ny = sy > 0 === a.up ? a.wn : a.wf,
            r = Math.min(nx, ny, 2.2 * M) * 0.9;
          // 兩條人行道在轉角重疊的方塊重鋪一次，蓋掉交錯的路緣石
          g.fillStyle = RDA_WALK[a.v.walk][0];
          g.fillRect(Math.min(x, x + sx * nx), Math.min(y, y + sy * ny), nx, ny);
          g.fillStyle = RDA.asph;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + sx * r, y);
          g.arc(x + sx * r, y + sy * r, r, -Math.PI / 2 * sy, sx > 0 ? Math.PI : 0, sx * sy > 0); // prettier-ignore
          g.closePath();
          g.fill();
          g.strokeStyle = '#96938a';
          g.lineWidth = Math.max(1.2, 0.18 * M);
          g.beginPath();
          g.arc(x + sx * r, y + sy * r, r, -Math.PI / 2 * sy, sx > 0 ? Math.PI : 0, sx * sy > 0); // prettier-ignore
          g.stroke();
          // 警示磚（圓點磚）：路緣斜坡前
          const q = Math.max(2, 0.6 * M),
            cx = x + sx * r * 0.62,
            cy = y + sy * r * 0.62;
          if (r > q) {
            g.fillStyle = 'rgba(206,164,52,.8)';
            g.fillRect(cx - (sx < 0 ? q : 0), cy - (sy < 0 ? q : 0), q, q);
          }
        }
    }
}
