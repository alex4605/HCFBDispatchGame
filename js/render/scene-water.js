// 現場畫面：水線部署（供水水帶、中繼水帶、攻擊水線與射水、分水器、消防栓、水花）
// 水帶依實際進度鋪設：佔水接管期間逐步展開（未充水為扁平灰帶），接管完成才充水流動
// 由 drawScene() 依序呼叫；參數皆為 drawScene 內算好的區域變數
'use strict';
const WCOL = {
  dry: 'rgba(120,116,104,.85)',
  wet: 'rgba(60,150,125,.75)',
  flow: '#8fe3c4',
  // CAFS 偏白、B 類泡沫偏乳黃
  foamWet: { A: 'rgba(150,168,186,.85)', B: 'rgba(190,140,60,.8)' },
  foamFlow: { A: 'rgba(255,255,255,.97)', B: 'rgba(255,232,176,.97)' },
  foamEdge: { A: 'rgba(214,226,238,.45)', B: 'rgba(240,206,140,.42)' },
  jetWet: 'rgba(70,130,190,.75)',
  jetFlow: 'rgba(200,230,255,.95)',
  edge: 'rgba(8,16,20,.6)',
  coupling: '#d6ae4a',
};
// 車輛在現場畫面上的中心座標（含停車偏移）
const scPos = (u, c, X, Y) => [X(u.x + (u.ox || 0)) + c / 2, Y(u.y + (u.oy || 0)) + c / 2];
// 車輛車尾出水／進水口座標與向車尾後方延伸的導引點（車頭為 +hd、車尾為 -hd）
function scVehRear(u, c, X, Y, extMul, latMul) {
  const [ux, uy] = scPos(u, c, X, Y);
  const [L, W2] = tacVehDim(u.code, c * 0.09, c * 0.18, u);
  const hd = u.hd || 0;
  const rx = -Math.cos(hd),
    ry = -Math.sin(hd);
  const lx = -ry,
    ly = rx;
  const lat = (latMul || 0) * W2;
  const p = [ux + rx * (L * 0.5) + lx * lat, uy + ry * (L * 0.5) + ly * lat];
  const ext = (extMul === undefined ? 0.32 : extMul) * c;
  const out = [p[0] + rx * ext, p[1] + ry * ext];
  return { p, out, rx, ry };
}
// 取折線前段（比例 f）
function polyCut(pts, f) {
  if (f >= 1 || pts.length < 2) return pts;
  let tot = 0;
  const seg = [];
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    seg.push(l);
    tot += l;
  }
  let rem = tot * Math.max(0, f);
  const out = [pts[0]];
  for (let i = 1; i < pts.length && rem > 0; i++) {
    if (seg[i - 1] <= rem) {
      out.push(pts[i]);
      rem -= seg[i - 1];
    } else {
      const k = rem / seg[i - 1],
        A = pts[i - 1],
        B = pts[i];
      out.push([A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k]);
      rem = 0;
    }
  }
  return out;
}
// 畫一條水帶：dry 為未充水的扁平帶；充水後加粗並以虛線表現水流方向
function hoseLine(g, pts, c, wet, speed) {
  if (pts.length < 2) return;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.setLineDash([]);
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.strokeStyle = WCOL.edge;
  g.lineWidth = Math.max(wet ? 3 : 2, c * (wet ? 0.2 : 0.12));
  g.stroke();
  g.strokeStyle = wet ? WCOL.wet : WCOL.dry;
  g.lineWidth = Math.max(wet ? 2 : 1.2, c * (wet ? 0.12 : 0.06));
  g.stroke();
  if (wet) {
    g.strokeStyle = WCOL.flow;
    g.lineWidth = Math.max(1, c * 0.045);
    g.setLineDash([c * 0.45, c * 0.3]);
    g.lineDashOffset = -(S.t * (speed || 26)) % (c * 0.75);
    g.stroke();
    g.setLineDash([]);
  }
  g.lineCap = 'butt';
  g.lineJoin = 'miter';
}
function coupling(g, p, c) {
  g.fillStyle = WCOL.coupling;
  g.beginPath();
  g.arc(p[0], p[1], Math.max(1.5, c * 0.06), 0, TAU);
  g.fill();
}
// 佔水接管進度 0~1：接管完成為 1；倒數中依剩餘秒數；尚未開始為 0
const hookProg = (inc) => (inc.hooked ? 1 : inc.hook > 0 ? 1 - inc.hook / HOOKT : 0);

// 由車尾延伸的三次貝茲曲線點列（首尾皆沿車尾軸線接出／接入）
function rearCubicPts(A, B, steps) {
  const pts = [];
  for (let s = 0; s <= steps; s++) {
    const q = s / steps,
      v = 1 - q;
    const x = v * v * v * A.p[0] + 3 * v * v * q * A.out[0] + 3 * v * q * q * B.out[0] + q * q * q * B.p[0];
    const y = v * v * v * A.p[1] + 3 * v * v * q * A.out[1] + 3 * v * q * q * B.out[1] + q * q * q * B.p[1];
    pts.push([x, y]);
  }
  return pts;
}

function scSupplyHose(inc, g, d, wOK, showHyd, c, X, Y, sup, atk) {
  // 供水：消防栓→佔水車尾（→中繼車尾）→攻擊車尾；水庫車尾→攻擊車尾
  const wk = d.w ? wspSrc(inc).kind : '';
  if (!d.w || wk === 'shuttle') return;
  const prog = hookProg(inc),
    wet = !!inc.hooked;
  if (wk === 'fill') {
    const tk = onScene(inc).filter((u) => u.st === 'work' && u.code === '61');
    if (!tk.length || !atk.length || prog <= 0) return;
    tk.forEach((t, i) => {
      const a = atk[i % atk.length],
        A = scVehRear(t, c, X, Y, 0.42, 0),
        B = scVehRear(a, c, X, Y, 0.42, -0.18);
      const pts = rearCubicPts(A, B, 12);
      hoseLine(g, polyCut(pts, prog), c, wet && t.tank > 0);
      coupling(g, A.p, c);
      if (prog >= 1) coupling(g, B.p, c);
    });
    return;
  }
  const at = wspHookAt(inc);
  if (!at || !sup.length) return;
  // 路徑：消防栓出水口→路緣→道路→車尾延伸點→佔水車側後方進水口（水帶來的那一側）
  const hx = X(at[0]),
    hyy = Y(at[1]);
  const HG = mapHydGeom(at[0], at[1], c, mapHydInUse(inc));
  const mid = (inc.wsp && inc.wsp.sel ? [] : inc.hp || []).map((q) => [X(q[0]) + c / 2, Y(q[1]) + c / 2]);
  const R0 = scVehRear(sup[0], c, X, Y, 0.34, 0);
  const prev = mid.length ? mid[mid.length - 1] : [hx + HG.ox, hyy + HG.oy];
  const side = (prev[0] - R0.p[0]) * -R0.ry + (prev[1] - R0.p[1]) * R0.rx >= 0 ? 1 : -1;
  const supR = scVehRear(sup[0], c, X, Y, 0.34, 0.3 * side);
  const nxt = mid.length ? mid[0] : supR.out;
  const pts = mapHydHoseStart(HG, hx, hyy, nxt[0], nxt[1]);
  for (const q of mid) pts.push(q);
  pts.push(supR.out, supR.p);
  const laid = polyCut(pts, prog);
  hoseLine(g, laid, c, wet, 26);
  if (prog > 0) {
    // 栓端接頭依消防栓實際比例，不蓋住立管
    g.fillStyle = WCOL.coupling;
    g.beginPath();
    g.arc(pts[0][0], pts[0][1], Math.max(1.2, 0.14 * HG.s), 0, TAU);
    g.fill();
  }
  if (prog >= 1) hoseIntake(g, supR.p[0], supR.p[1], Math.max(1.8, c * 0.07));
  // 水壓脈衝：充水後由消防栓流向現場
  if (wet && laid.length > 1) {
    let tot = 0;
    const seg = [];
    for (let i = 1; i < laid.length; i++) {
      const l = Math.hypot(laid[i][0] - laid[i - 1][0], laid[i][1] - laid[i - 1][1]);
      seg.push(l);
      tot += l;
    }
    g.fillStyle = 'rgba(220,255,240,.85)';
    for (let k = 0; k < 4; k++) {
      let dist = ((S.t * 0.35 + k / 4) % 1) * tot,
        i = 0;
      while (i < seg.length - 1 && dist > seg[i]) {
        dist -= seg[i];
        i++;
      }
      const f = seg[i] ? dist / seg[i] : 0,
        P0 = laid[i],
        P1 = laid[i + 1] || P0;
      g.beginPath();
      g.arc(P0[0] + (P1[0] - P0[0]) * f, P0[1] + (P1[1] - P0[1]) * f, Math.max(1.5, c * 0.06), 0, TAU);
      g.fill();
    }
  }
  // 中繼：佔水車尾→中繼車尾…→第一輛攻擊車尾（車輛不同時才畫）
  const chain = sup.slice();
  if (atk[0] && chain.indexOf(atk[0]) < 0) chain.push(atk[0]);
  for (let i = 0; i + 1 < chain.length; i++) {
    const A = scVehRear(chain[i], c, X, Y, 0.38, 0.16),
      B = scVehRear(chain[i + 1], c, X, Y, 0.38, -0.16);
    const cp = rearCubicPts(A, B, 10);
    hoseLine(g, polyCut(cp, prog), c, wet, 22);
    coupling(g, A.p, c);
    if (prog >= 1) coupling(g, B.p, c);
  }
}

// 佔水車進水口：車尾角落的進水口座（深灰）＋黃銅快速接頭（現場面板、大地圖與戰術模式共用）
function hoseIntake(g, x, y, r) {
  g.fillStyle = '#2b2d31';
  g.beginPath();
  g.arc(x, y, r * 1.35, 0, TAU);
  g.fill();
  g.fillStyle = WCOL.coupling;
  g.beginPath();
  g.arc(x, y, r * 0.85, 0, TAU);
  g.fill();
  g.fillStyle = '#3a3a3a';
  g.beginPath();
  g.arc(x, y, r * 0.4, 0, TAU);
  g.fill();
}

function scHydrant(inc, g, showHyd, c, X, Y) {
  // 消防栓：畫出地上式／地下式本體（地下式使用中為開蓋＋立管），接管完成時外圈脈動並標出供水量
  const at = wspHookAt(inc);
  if (!showHyd || !at) return;
  const HG = mapHydGeom(at[0], at[1], c, mapHydInUse(inc)),
    bx = X(at[0]),
    by = Y(at[1]);
  // 畫在水帶之上，水帶看起來由出水口接出（大地圖上 mapHydrantsDraw 已畫過底圖，這裡再疊一次栓體）
  mapHydDrawAt(g, HG, bx, by);
  const hx = bx + HG.ox,
    hy = by + HG.oy;
  if (inc.hooked) {
    const pr = (S.t * 0.8) % 1;
    g.strokeStyle = 'rgba(125,179,232,' + (0.6 * (1 - pr)).toFixed(2) + ')';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(hx, hy, c * (0.1 + pr * 0.4), 0, TAU);
    g.stroke();
    if (c >= 15) {
      g.fillStyle = '#7db3e8';
      g.font = '600 ' + c * 0.22 + 'px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(wspLpm(inflowOf(inc)) + ' L/min', hx, hy - c * 0.36);
    }
  }
}

function scWaterJets(inc, g, wOK, c, X, Y, cx, cy, atk, laid) {
  // 攻擊水線：每條線由車輛車尾接出並沿車尾延伸後彎向火點，充水後才射水；爆管的那一線停水
  // 第一次看這件案件時，已經在出水的水線視為早已鋪好，不重播鋪設動畫
  const first = !inc.jl,
    T = inc.jl || (inc.jl = []),
    J = (inc._jets = []);
  while (T.length < laid) T.push(first && inc.fl.w ? S.t - 10 : S.t);
  T.length = Math.min(T.length, laid);
  for (let li = 0; li < laid && atk.length; li++) {
    const a = atk[li % atk.length],
      foam = foamOfUnit(inc, a);
    const sameIdx = Math.floor(li / atk.length);
    const latMul = sameIdx === 0 ? 0.14 : sameIdx === 1 ? -0.18 : 0;
    const ar = scVehRear(a, c, X, Y, 0.42, latMul);
    const [ax, ay] = ar.p;
    const [c1x, c1y] = ar.out;
    const off = li - (laid - 1) / 2,
      tgx = cx + off * c * 0.3,
      tgy = cy + c * 0.22;
    const st = S.t - Math.max(T[li], a.at || 0),
      lay = Math.max(0, Math.min(1, st / 2.5));
    const bst = inc.burst > 0 && li === laid - 1,
      flow = lay >= 1 && wOK && !bst && !(inc.dry && !inc.wr);
    const sw = flow ? Math.sin(S.t * 4 + li * 1.9) * c * 0.05 : 0;
    const c2x = c1x + (tgx - c1x) * 0.55 + off * c * 0.2 + sw,
      c2y = c1y + (tgy - c1y) * 0.55 + off * c * 0.2 - sw;
    const full0 = Math.hypot(tgx - ax, tgy - ay),
      end = (full0 > 0 ? Math.max(0.55, 1 - (c * 1.3) / full0) : 0.55) * lay;
    const evalC = (q) => {
      const v = 1 - q;
      return [
        v * v * v * ax + 3 * v * v * q * c1x + 3 * v * q * q * c2x + q * q * q * tgx,
        v * v * v * ay + 3 * v * v * q * c1y + 3 * v * q * q * c2y + q * q * q * tgy,
      ];
    };
    const pts = [];
    for (let s = 0; s <= 16; s++) pts.push(evalC((end * s) / 16));
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.setLineDash([]);
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let s = 1; s < pts.length; s++) g.lineTo(pts[s][0], pts[s][1]);
    g.strokeStyle = WCOL.edge;
    g.lineWidth = Math.max(2.5, c * 0.15);
    g.stroke();
    g.strokeStyle = !flow ? WCOL.dry : foam ? WCOL.foamWet[foam] : WCOL.jetWet;
    g.lineWidth = Math.max(1.6, c * (flow ? 0.08 : 0.05));
    g.stroke();
    if (flow) {
      g.strokeStyle = foam ? WCOL.foamFlow[foam] : WCOL.jetFlow;
      g.lineWidth = Math.max(1, c * 0.04);
      g.setLineDash([c * 0.32, c * 0.2]);
      g.lineDashOffset = -(S.t * 40 + li * 7) % (c * 0.52);
      g.stroke();
      g.setLineDash([]);
    }
    coupling(g, [ax, ay], c);
    // 瞄子位置：停在距火點約 1.3 格處（距離不足時取水線 55%），之後由水柱接到火點
    const [nx, ny] = evalC(end);
    coupling(g, [nx, ny], c);
    if (flow) J.push([nx, ny, tgx, tgy - c * 0.22, foam, li, S.t - T[li] - 2.5]);
    if (bst) {
      const [bx, by] = evalC(0.45);
      g.fillStyle = 'rgba(40,75,110,.3)';
      g.beginPath();
      g.ellipse(bx, by + c * 0.06, c * 0.45, c * 0.2, 0, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(200,228,255,.8)';
      for (let k = 0; k < 9; k++) {
        const p = (S.t * 1.6 + k / 9) % 1,
          an = -Math.PI / 2 + ((k % 3) - 1) * 0.45;
        g.beginPath();
        g.arc(
          bx + Math.cos(an) * c * 0.5 * p,
          by + Math.sin(an) * c * 0.5 * p + p * p * c * 0.55,
          Math.max(1, c * 0.04),
          0,
          TAU,
        );
        g.fill();
      }
      g.strokeStyle = 'rgba(226,86,79,' + (0.5 + 0.4 * Math.sin(S.t * 8)).toFixed(2) + ')';
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(bx, by, c * 0.3, 0, TAU);
      g.stroke();
    }
    g.lineCap = 'butt';
    g.lineJoin = 'miter';
  }
  // 分水器（大轉小）：分出來的線多半由最後一輛車拉，畫在車尾延伸出去與火點之間
  const wyA = wyeOn(inc) && laid > 1 && atk[(laid - 1) % atk.length];
  if (wyA) {
    const ar0 = scVehRear(wyA, c, X, Y, 0.48, 0),
      mx = (ar0.out[0] + cx) / 2,
      my = (ar0.out[1] + cy) / 2;
    g.fillStyle = '#f0c53a';
    scRR(g, mx - c * 0.08, my - c * 0.06, c * 0.16, c * 0.12, c * 0.02);
    g.fill();
  }
}

function scWaterStream(inc, g, c) {
  // 空中水柱：由瞄子拋向火點，開水後約 1 秒內射程逐漸拉長
  const J = inc._jets;
  if (!J || !J.length) return;
  g.lineCap = 'round';
  for (const [nx, ny, tx, ty, foam, li, age] of J) {
    const reach = Math.max(0, Math.min(1, age / 1)),
      ex = nx + (tx - nx) * reach,
      ey = ny + (ty - ny) * reach;
    const lift = Math.hypot(tx - nx, ty - ny) * 0.35,
      qx = (nx + ex) / 2 + Math.sin(S.t * 3 + li) * c * 0.04,
      qy = (ny + ey) / 2 - lift * reach;
    g.beginPath();
    g.moveTo(nx, ny);
    g.quadraticCurveTo(qx, qy, ex, ey);
    g.strokeStyle = foam ? WCOL.foamEdge[foam] : 'rgba(170,215,255,.35)';
    g.lineWidth = Math.max(2, c * (foam ? 0.13 : 0.1));
    g.stroke();
    g.strokeStyle = foam ? WCOL.foamFlow[foam] : 'rgba(225,242,255,.9)';
    g.lineWidth = Math.max(1, c * (foam ? 0.06 : 0.035));
    g.setLineDash(foam ? [c * 0.26, c * 0.06] : [c * 0.22, c * 0.14]);
    g.lineDashOffset = -(S.t * 60 + li * 9) % (c * 0.36);
    g.stroke();
    g.setLineDash([]);
    if (reach >= 1) {
      g.fillStyle = foam ? WCOL.foamFlow[foam] : 'rgba(225,242,255,.7)';
      for (let k = 0; k < 4; k++) {
        const p = (S.t * 2 + k / 4 + li * 0.3) % 1;
        g.beginPath();
        g.arc(
          ex + Math.cos(k * 1.7 + li) * c * 0.25 * p,
          ey + Math.sin(k * 1.7 + li) * c * 0.12 * p - c * 0.1 * p,
          Math.max(1, c * 0.04 * (1 - p)),
          0,
          TAU,
        );
        g.fill();
      }
    }
  }
  g.lineCap = 'butt';
}
/** 火點四周地上的泡沫：原液用得越多蓋得越廣；CAFS 白、B 類乳黃 */
function scFoamGround(inc, g, c, cx, cy) {
  const F = inc.fo;
  if (!F) return;
  for (const [k, n] of /** @type {['A' | 'B', number][]} */ ([
    ['B', Math.min(1, F.B / 120)],
    ['A', Math.min(1, F.A / 60)],
  ])) {
    if (n < 0.04) continue;
    const bs = [],
      sd = tacUidN(inc.id) + (k === 'A' ? 5 : 0);
    for (let i = 0; i < 16; i++) {
      if (hsh(i + sd, 101) > 0.25 + n * 0.75) continue;
      const an = hsh(i + sd, 102) * TAU,
        d = c * (0.28 + 0.45 * hsh(i + sd, 103)) * (0.5 + 0.5 * n);
      bs.push([
        cx + Math.cos(an) * d,
        cy + c * 0.16 + Math.sin(an) * d * 0.5,
        c * (0.04 + 0.06 * hsh(i + sd, 104)) * (0.6 + 0.4 * n),
      ]);
    }
    tacFoamPass(g, bs, 'rgba(70,82,96,.35)', 0.1, 0.3, 1.05);
    tacFoamPass(g, bs, k === 'A' ? 'rgba(246,249,250,.88)' : 'rgba(246,234,200,.85)', 0, 0, 0.92);
  }
}
function scSplash(inc, g, d, effNow, wOK, c, cx, cy) {
  scFoamGround(inc, g, c, cx, cy);
  // 射水衝擊處的水花與蒸汽
  if (d.w && effNow > 0 && wOK && !(inc.dry && !inc.wr)) {
    g.fillStyle = 'rgba(40,75,110,.22)';
    g.beginPath();
    g.ellipse(cx, cy, c * (0.55 + 0.3 * Math.min(1, inc.work / inc.dur)), c * 0.5, 0, 0, TAU);
    g.fill();
    // 從正上方看：水花往四周濺開，蒸汽往上升所以越來越大，並順風飄
    for (let i = 0; i < 6; i++) {
      const ph = (S.t * 1.3 + i / 6) % 1,
        a = i * 2.4 + Math.floor(S.t * 1.3 + i / 6);
      g.fillStyle = 'rgba(215,235,255,' + (0.45 * (1 - ph)).toFixed(2) + ')';
      g.beginPath();
      g.arc(cx + Math.cos(a) * ph * c * 0.34, cy + Math.sin(a) * ph * c * 0.34, c * 0.045 * (1 - ph * 0.5), 0, TAU);
      g.fill();
    }
    const [wx, wy] = skyWind(inc),
      al = g.globalAlpha,
      im = skySpr('235,240,245', 0.7);
    for (let i = 0; i < 4; i++) {
      const ph = (S.t * 0.4 + i * 0.25) % 1,
        r = c * (0.16 + ph * 0.42);
      g.globalAlpha = al * 0.45 * (1 - ph) * Math.min(1, ph * 6);
      skyPut(g, im, cx + Math.cos(i * 1.6) * c * 0.2 + wx * ph * c * 0.8, cy + Math.sin(i * 1.6) * c * 0.2 + wy * ph * c * 0.8, r); // prettier-ignore
    }
    g.globalAlpha = al;
  }
}
