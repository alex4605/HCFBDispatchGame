// 建物現場的分組分區擺放：站點放在路邊、不壓到車輛與出入口，交管設在最外圈；只影響畫面（道路現場見 tac-road-spots.js）
'use strict';

/** 站點圖的大小（長、寬）與名牌高、寬，單位是未縮放的圖面 */
const TAC_SS = { w: 46, h: 27, hw: 88, hh: 62, lb: 14, lw: 56, ccp: 84 };
/**
 * 每個站點的位置：lx 名牌中心、a 圖面旋轉、k 縮放、r 佔用範圍（含名牌）
 * @typedef {{ x: number, y: number, lx: number, a: number, k: number, r: number[] }} TacStnSpot
 * @typedef {{ s: string, at: number, dir: number, car: number }} TacCtlSpot 交管點：at 沿路座標、dir 朝現場的方向、car 停不停警車
 * @typedef {{ key: string, geo: string, spots: Record<string, TacStnSpot>, ctl: TacCtlSpot[] }} TacStnPlan
 */
/** @type {WeakMap<any, TacStnPlan>} */
const TAC_SS_PLAN = new WeakMap();

/** 兩個矩形 [x0, y0, x1, y1] 有沒有重疊 @param {number[]} a @param {number[]} b */
const tacSsHit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const tacSsHz = (/** @type {string} */ s) => s === 'n' || s === 's';
/** 以沿路座標與離道路內側（靠建物）的距離換成畫面座標 @param {any} G @param {string} s @param {number} al @param {number} dp */
function tacSsPt(G, s, al, dp) {
  const b = G.band[s];
  return s === 'n'
    ? [al, b[1] + b[3] - dp]
    : s === 's'
      ? [al, b[1] + dp]
      : s === 'w'
        ? [b[0] + b[2] - dp, al]
        : [b[0] + dp, al];
}
/** 這條路上地圖移得到的範圍 @param {any} G @param {string} s */
function tacSsSpan(G, s) {
  const f = G.far[s],
    w = TAC.pl ? TAC.pl.w : tW,
    h = TAC.pl ? TAC.pl.h : tH;
  return tacSsHz(s)
    ? [Math.max(f[0], G.sx + G.sw + 20 - w * 0.34) + 6, Math.min(f[0] + f[2], w * 1.34) - 6]
    : [Math.max(f[1], -h * 0.34) + 6, Math.min(f[1] + f[3], h * 1.34) - 6];
}
/** 煙或化學品往哪裡飄；沒有時回傳 null。只讀已經決定的風向，不在畫面裡抽亂數 @param {any} B */
function tacSsWind(B) {
  const w = B.wind || B.owind;
  return w && (tacSecFire(B) >= 0.04 || (B.chem && !B.chem.nochem && tacLeakOn(B))) ? w.d : null;
}
/** 違停車佔的範圍 @param {any} c @returns {number[]} */
function tacSsCar(c) {
  const v = Math.abs(Math.sin(c.ang)) > 0.7,
    a = (v ? c.wid : c.len) / 2 + 2,
    b = (v ? c.len : c.wid) / 2 + 2;
  return [c.x - a, c.y - b, c.x + a, c.y + b];
}
/** 在入口外備妥擔架的救護組佔的地方 @param {any} G @param {any} B @returns {number[][]} */
function tacSsReady(G, B) {
  const r = tacPR(G.t) * 5;
  return B.sq
    .filter((/** @type {any} */ q) => q.task === 'emsby' && q.ws && G.L.door[q.ws])
    .map((/** @type {any} */ q) => {
      const p = tacEmsReadyAt(G, B, q);
      return [p[0] - r, p[1] - r, p[0] + r, p[1] + r];
    });
}
/** 不能擺站點的地方：車輛、出入口與待命的小組、消防栓、除污站 @param {any} inc @param {any} B @param {any} G @param {any} PL @param {any[]} ill 違停的車 */
function tacSsBlock(inc, B, G, PL, ill) {
  /** @type {number[][]} */
  const out = [],
    /** @param {number} x @param {number} y @param {number} hw @param {number} hh */
    box = (x, y, hw, hh) => out.push([x - hw, y - hh, x + hw, y + hh]),
    r = tacPR(G.t);
  for (const c of PL.cars) {
    box(c.x, c.y, (c.vert ? c.wid : c.len) / 2 + 3, (c.vert ? c.len : c.wid) / 2 + 3);
    // 小組站在自己車旁、靠建物的通道上
    const p = tacSsPt(G, c.s, c.vert ? c.y : c.x, 12);
    if (!B.rtf) box(p[0], p[1], c.vert ? r : 12 + r, c.vert ? 12 + r : r);
  }
  for (const c of ill) out.push(tacSsCar(c));
  for (const s of TAC_SIDES) {
    const e = PL.edge[s],
      hz = tacSsHz(s);
    if (PL.off.some((/** @type {any} */ o) => o.s === s)) box(e[0], e[1], 42, 10);
    if (!B.sd[s].road) continue;
    if (B.rtf) {
      // 警方包圍圈以內不設站
      const [A, Z] = tacBandSeg(G.band)[/** @type {'n'} */ (s)],
        b = G.band[s];
      out.push(hz ? [A, b[1], Z, b[1] + b[3]] : [b[0], A, b[0] + b[2], Z]);
    }
  }
  for (const e of B.ents || []) {
    if (e.isLad || !B.sd[e.side].road) continue;
    const d = tacEDoor(G, e),
      hz = tacSsHz(e.side),
      wait = e.side === B.arr && !e.shop && !e.ramp ? 90 : 0, // 門的右／下方是小組待命的位置
      a = hz ? d[0] : d[1],
      p0 = tacSsPt(G, e.side, a - r * 4, 0),
      p1 = tacSsPt(G, e.side, a + r * 4 + wait, 34);
    out.push([Math.min(p0[0], p1[0]), Math.min(p0[1], p1[1]), Math.max(p0[0], p1[0]), Math.max(p0[1], p1[1])]);
  }
  const by = B.by ? B.by.ppl : B.asm;
  if (by && by.length) {
    // 樓下的民眾：頭尾之間都留給他們
    const n = by.filter((/** @type {any} */ p) => p.st === 'out').length,
      a = tacBySpot(G, B, 1),
      b = tacBySpot(G, B, Math.max(1, n)),
      m = tacSsHz(tacAsmSide(B)) ? [r * 3 + 70, r * 2] : [r * 2, r * 3 + 14];
    if (n)
      // 尾端還有一塊人數的名牌
      out.push([
        Math.min(a[0], b[0]) - m[0],
        Math.min(a[1], b[1]) - m[1],
        Math.max(a[0], b[0]) + m[0],
        Math.max(a[1], b[1]) + m[1],
      ]);
  }
  // 門外可以詢問的人與名牌
  for (const p of tacAskList(inc, B)) {
    const a = p.f < 0 && !p.asm ? tacAskSpot(G, B, p, 0) : null;
    if (a) box(a[0], a[1] + r, 32, r * 2.5 + 8);
  }
  for (const e of tacSsReady(G, B)) out.push(e);
  if (TAC.hydP) box(TAC.hydP[0], TAC.hydP[1], 16, 16);
  if (B.st.decon) {
    const d = tacDeconGeom(G, B);
    box(d.x, d.y, d.w / 2 + 22, d.h / 2 + 22);
  }
  if (B.rtf) {
    const c = tacCorners(G, B.arr)[0];
    if (c) out.push([c[0], c[1], c[0] + c[2], c[1] + c[3]]);
  }
  return out;
}

/** 算出所有站點與交管點 @param {any} inc @param {any} B @param {any} G0 @returns {TacStnPlan} */
function tacStnPlan(inc, B, G0) {
  const G = tacQuayG(G0),
    PL = tacParkPlan(inc, B, G),
    hist = tacIsHistoric(inc, B),
    ill = tacIllegal(G, B, PL.cars),
    keys = TAC_STN.filter(
      (d) =>
        B.st[d.k] &&
        d.k !== 'decon' &&
        d.k !== 'mdecon' &&
        !(d.k === 'fwd' && B.fwd && !B.out) && // 室內的前進指揮所畫在目標樓層的樓梯間旁
        !(inc.hist && d.k !== 'fwd'), // 歷史性案件的站點在總覽的周邊空間，作業區不畫
    ).map((d) => d.k),
    ccp = !inc.hist && (B.pts.length > 0 || onScene(inc).some((/** @type {any} */ u) => u.load > 0)),
    by = B.by ? B.by.ppl : B.asm,
    geo = [G.bx, G.by, G.bw, G.bh, B.arr, hist].join(),
    key = [
      geo,
      keys.join(),
      ccp,
      B.st.decon ? tacDcn(B).side : '',
      TAC.hydP ? TAC.hydP.map(Math.round).join() : '',
      by ? by.filter((/** @type {any} */ p) => p.st === 'out').length : 0,
      tacAskList(inc, B).map((/** @type {any} */ p) => p.id + ':' + p.f).join(), // prettier-ignore
      B.sq.filter((/** @type {any} */ q) => q.task === 'emsby').map((/** @type {any} */ q) => q.u + q.ws).join(), // prettier-ignore
      ill.map((c) => Math.round(c.x) + ',' + Math.round(c.y)).join(),
      PL.off.map((/** @type {any} */ o) => o.s).join(''),
      PL.cars.map((/** @type {any} */ c) => c.u.id + ':' + Math.round(c.x) + ',' + Math.round(c.y)).join(),
    ].join('|'),
    was = TAC_SS_PLAN.get(B);
  if (was && was.key === key) return was;
  /** @type {TacStnPlan} */
  let plan = { key, geo, spots: {}, ctl: [] };
  // 路短、放不下時整套縮小重排
  for (const z of [1, 0.82, 0.66]) {
    plan = { key, geo, spots: {}, ctl: [] };
    if (tacSsLay(inc, B, G, { PL, ill, hist, keys, ccp, plan, z, old: z === 1 && was && was.geo === geo ? was.spots : {} })) break; // prettier-ignore
  }
  TAC_SS_PLAN.set(B, plan);
  return plan;
}
/** 依序擺進 plan；有站點放不到該放的地方時回傳 false @param {any} inc @param {any} B @param {any} G @param {any} o0 */
function tacSsLay(inc, B, G, o0) {
  const { PL, ill, hist, keys, ccp, z, old } = o0,
    /** @type {TacStnPlan} */
    plan = o0.plan,
    roads = TAC_SIDES.filter((s) => B.sd[s] && B.sd[s].road),
    seg = /** @type {Record<string, number[]>} */ (tacBandSeg(G.band)),
    occ = tacSsBlock(inc, B, G, PL, ill),
    /** @type {number[][]} */
    hard = ill
      .map(tacSsCar)
      .concat(B.rtf ? [] : PL.cars.map((/** @type {any} */ c) => tacSsCar({ ...c, ang: c.vert ? Math.PI / 2 : 0 }))),
    wind = tacSsWind(B),
    cx = G.bx + G.bw / 2,
    cy = G.by + G.bh / 2,
    arr = roads.includes(B.arr) ? B.arr : roads[0];
  let good = true;
  if (!arr) return true;
  const [A, Z] = seg[arr],
    hzA = tacSsHz(arr),
    /** @param {string} s */
    wide = (s) => G.band[s][tacSsHz(s) ? 3 : 2],
    k = Math.max(0.6, Math.min(1.1, wide(arr) / (B.sd[arr].big ? 105 : 74))) * (hist ? 0.8 : 1) * z,
    door = B.ents.find((/** @type {any} */ e) => e.side === arr && !e.isLad && !e.back),
    dp = door ? tacEDoor(G, door) : [cx, cy],
    dAt = hzA ? dp[0] : dp[1],
    /** @param {number} al */
    pt = (al) => tacSsPt(G, arr, al, wide(arr) / 2),
    /** 這個站點自己的車 @param {string} n */
    own = (n) => {
      const c = B.st[n] && PL.cars.find((/** @type {any} */ x) => x.u.id === B.st[n].u);
      return c && c.s === arr ? pt(hzA ? c.x : c.y) : null;
    },
    // 沿路兩頭哪一頭在下風處
    lee = wind ? (hzA ? wind[0] : wind[1]) : 0,
    cold = lee < -0.3 ? Z + 30 : lee > 0.3 ? A - 30 : Z + 30,
    vis = [G.sx + G.sw + 10, 20, TAC.pl ? TAC.pl.w : tW, TAC.pl ? TAC.pl.h : tH];
  /**
   * @param {string} n 站點 @param {number[]} to 想放的地方
   * @param {{ far?: number, near?: number, side?: number, min?: (s: string, al: number) => boolean }} [o]
   */
  const put = (n, to, o = {}) => {
    const w = (n === 'ccp' ? TAC_SS.ccp : hist ? TAC_SS.hw : TAC_SS.w) * k,
      h = (hist && n !== 'ccp' ? TAC_SS.hh : TAC_SS.h) * k,
      /** @type {TacStnSpot | null} */
      was1 = old[n];
    if (was1 && !occ.some((r) => tacSsHit(r, was1.r))) {
      plan.spots[n] = was1;
      occ.push(was1.r);
      hard.push(was1.r);
      return;
    }
    /** @type {TacStnSpot | null} */
    let best = null,
      bs = 1e9;
    /** @param {number[][]} no 不能重疊的地方 */
    const look = (no) => {
      for (const s of roads) {
        const hz = tacSsHz(s),
          sp = tacSsSpan(G, s),
          W = wide(s),
          half = w / 2 + 3;
        for (const out of [0, 1]) {
          const dep = out ? W - h / 2 - 4 - (hz && s === 's' ? TAC_SS.lb : 0) : h / 2 + 4 + (hz && s === 'n' ? TAC_SS.lb : 0); // prettier-ignore
          for (let al = sp[0] + half; al <= sp[1] - half - (hz ? 0 : TAC_SS.lb); al += 6) {
            if (o.min && !o.min(s, al)) continue;
            // 建物正面的內側要多留一點給走動的人
            const inF = al > seg[s][0] && al < seg[s][1],
              p = tacSsPt(G, s, al, !out && inF ? Math.min(W - h / 2, dep + 14) : dep),
              lw = TAC_SS.lw,
              // 名牌留在路面上，不伸進建物裡
              lx = hz || W < lw ? p[0] : Math.max(G.band[s][0] + lw / 2, Math.min(G.band[s][0] + W - lw / 2, p[0])),
              r = hz
                ? [p[0] - half, p[1] - h / 2, p[0] + half, p[1] + h / 2 + TAC_SS.lb]
                : [
                    Math.min(p[0] - h / 2, lx - lw / 2),
                    p[1] - half,
                    Math.max(p[0] + h / 2, lx + lw / 2),
                    p[1] + half + TAC_SS.lb,
                  ];
            const dx = p[0] - cx,
              dy = p[1] - cy,
              dn = wind ? (dx * wind[0] + dy * wind[1]) / (Math.hypot(dx, dy) || 1) : 0;
            let c = Math.hypot(p[0] - to[0], p[1] - to[1]) + (s === arr ? 0 : o.side === undefined ? 90 : o.side);
            if (dn > 0.3) c += 170 * dn;
            if (inF && wind && !o.near) c += 60; // 火場正面會掉東西、噴火
            if (!o.far && (r[0] < vis[0] || r[1] < vis[1] || r[2] > vis[2] || r[3] > vis[3])) c += 45;
            if (c >= bs || no.some((q) => tacSsHit(q, r))) continue;
            bs = c;
            // 圖的背面靠路緣
            const top = (s === 'n' || s === 'w') === !!out;
            best = {
              x: p[0],
              y: p[1],
              lx,
              a: hz ? (top || hist ? 0 : Math.PI) : top ? -Math.PI / 2 : Math.PI / 2,
              k,
              r,
            };
          }
        }
      }
    };
    look(occ);
    if (!best) good = false;
    // 路太短、全部排滿：只避開車輛與其他站點
    if (!best && !o.min) look(hard);
    if (!best) return;
    plan.spots[n] = best;
    occ.push(best.r);
    hard.push(best.r);
  };
  const has = (/** @type {string} */ n) => keys.includes(n),
    at = (/** @type {string} */ n) => plan.spots[n] && [plan.spots[n].x, plan.spots[n].y];
  // 傷患這一頭：門口 → 集結處 → 檢傷 → 醫療，越往救護車離開的方向（車頭那邊）越後面
  if (ccp) put('ccp', pt(B.rtf ? A - 60 : Math.max(A, dAt - 90)), { near: 1 });
  if (has('icp')) put('icp', own('icp') || pt(cold), { near: own('icp') ? 1 : 0 });
  // 救助器材車的空壓機就在車上：充填區跟著車
  if (has('air')) put('air', own('air') || at('icp') || pt(cold), { near: 1 });
  if (has('triage')) put('triage', at('ccp') || pt(B.rtf ? A - 60 : Math.max(A, dAt - 110)));
  if (has('treat')) put('treat', at('triage') || at('ccp') || pt(A - 20));
  if (has('rehab')) put('rehab', at('air') || at('icp') || pt(cold));
  // 集結區在車輛進來的那一頭
  if (has('stage')) put('stage', pt(Z + 130), { far: 1 });
  for (const n of ['fwd', 'morgue']) if (has(n)) put(n, pt(A - 60), { far: 1 });
  // 交管與封鎖線：包住全部車輛與站點的最外圈，不擺在路口中間
  for (const s of roads) {
    const hz = tacSsHz(s),
      sp = tacSsSpan(G, s),
      b = G.band[s];
    for (const dir of [1, -1]) {
      let v = dir > 0 ? seg[s][0] - 16 : seg[s][1] + 16;
      const more = (/** @type {number} */ x) => (v = dir > 0 ? Math.min(v, x) : Math.max(v, x));
      for (const q of ['n', 'e', 's', 'w'])
        if (q !== s && tacSsHz(q) !== hz && B.sd[q].road) {
          const o = G.band[q],
            e0 = hz ? o[0] : o[1],
            e1 = hz ? o[0] + o[2] : o[1] + o[3];
          if (dir > 0 ? e1 <= seg[s][0] + 1 : e0 >= seg[s][1] - 1) more(dir > 0 ? e0 - 12 : e1 + 12);
        }
      for (const r of Object.values(plan.spots)
        .map((p) => p.r)
        .concat(tacSsReady(G, B))) {
        if (tacSsHit(r, hz ? [-1e6, b[1], 1e6, b[1] + b[3]] : [b[0], -1e6, b[0] + b[2], 1e6]))
          more(dir > 0 ? r[hz ? 0 : 1] - 12 : r[hz ? 2 : 3] + 12);
      }
      // 路在這一頭就斷了（水邊、山壁）：沒有車會進來
      const f = G.far[s],
        f0 = hz ? f[0] : f[1];
      if (v < f0 + 10 || v > f0 + (hz ? f[2] : f[3]) - 10) continue;
      const at = Math.max(sp[0] + 10, Math.min(sp[1] - 10, v));
      // 警車停在管制點外側擋住來車，每條路一輛
      const car = B.rtf || B.psych || plan.ctl.some((c) => c.s === s) ? 0 : 1, // 高危與精神急症的警車另外畫
        len = car ? 5 * G.vs + 14 : 6,
        x0 = dir > 0 ? at - len : at - 16,
        x1 = dir > 0 ? at + 16 : at + len;
      plan.ctl.push({ s, at, dir, car });
      occ.push(hz ? [x0, b[1], x1, b[1] + b[3]] : [b[0], x0, b[0] + b[2], x1]);
    }
  }
  // 聯訪區在封鎖線外，離傷患遠的那一頭
  if (has('media')) {
    const out = (/** @type {string} */ s, /** @type {number} */ al) =>
      plan.ctl.some((c) => c.s === s && (c.dir > 0 ? al < c.at : al > c.at));
    put('media', pt(Z + 200), { far: 1, side: 0, min: out });
    // 封鎖線外放不下（手機畫面小）：至少離開建物正面
    const off = (/** @type {string} */ s, /** @type {number} */ al) => al < seg[s][0] || al > seg[s][1];
    if (!plan.spots.media) put('media', pt(Z + 200), { far: 1, side: 0, min: off });
    if (!plan.spots.media) put('media', pt(Z + 200), { far: 1, side: 0 });
  }
  return good;
}

/** 畫出站點與名牌 @param {any} g @param {any} inc @param {any} B @param {any} G @param {number} T */
function tacDrawStations(g, inc, B, G, T) {
  const P = tacStnPlan(inc, B, G).spots,
    hist = tacIsHistoric(inc, B),
    ck = tacCardK();
  for (const n in P) {
    const p = P[n];
    g.save();
    g.translate(p.x, p.y);
    g.rotate(p.a);
    if (n === 'ccp') tacCcpMat(g, B, p.k);
    else {
      g.scale(p.k, p.k);
      tacStnDraw(g, n, 0, 0, T, B, inc);
    }
    g.restore();
    const dw = hist && n !== 'ccp' && tacHistStnDown(inc, B, n) ? ' ⚠下風' : '',
      lbl = n === 'ccp' ? '傷患集結 ' + B.pts.length : tacStnLabel(n, inc, B) + dw,
      ly = p.r[3] - TAC_SS.lb;
    g.font = '600 ' + 9.5 * ck + 'px ' + FONT;
    const w = g.measureText(lbl).width + 8 * ck;
    g.fillStyle = dw ? 'rgba(127,29,29,.9)' : 'rgba(18,18,16,.84)';
    scRR(g, p.lx - w / 2, ly, w, 13 * ck, 3 * ck);
    g.fill();
    g.fillStyle = dw ? '#fca5a5' : '#eceae3';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(lbl, p.lx, ly + 6.5 * ck);
  }
}
/** 傷患集結處：路邊鋪一塊墊子，等車的傷患依序排開 @param {any} g @param {any} B @param {number} k */
function tacCcpMat(g, B, k) {
  const w = TAC_SS.ccp * k,
    h = TAC_SS.h * k;
  g.fillStyle = 'rgba(93,202,165,.16)';
  g.fillRect(-w / 2, -h / 2, w, h);
  g.strokeStyle = 'rgba(93,202,165,.7)';
  g.lineWidth = 1;
  g.strokeRect(-w / 2, -h / 2, w, h);
  const n = Math.max(8, Math.ceil(B.pts.length / 3)),
    d = (w - 8) / n;
  B.pts.forEach((/** @type {any} */ p, /** @type {number} */ i) => {
    g.fillStyle = p.sev === 'red' ? '#e2564f' : p.sev === 'yellow' ? '#e9a13b' : '#5dcaa5';
    g.beginPath();
    g.arc(-w / 2 + 4 + ((i % n) + 0.5) * d, (Math.floor(i / n) - 1) * h * 0.3, Math.min(4, d * 0.42), 0, TAU);
    g.fill();
  });
}
