// 救護車到現場的下車動畫：駕駛與副駕駛開門下車走到車尾，後座的救護員由後門下來，拉出推床後一起推進現場
// 大地圖、現場畫面與大地圖的醫院門口共用；有平面圖的案件在戰術畫面另有一套（tac-draw-amb.js）。只給畫面用
'use strict';

/** 各段的時刻（到場後幾秒）：下車、拉出推床、往現場走、走到 */
const SC_ALIGHT = { out: 0.3, bed: 1.7, go: 3.1, end: 8.6 };

/** 沿折線走到第幾成的位置與方向 @param {number[][]} pts @param {number} q */
function scAlightAt(pts, q) {
  const v = hospAlong(pts, hosp01(q), 2);
  return { x: v.x, y: v.y, a: v.hd, mv: q > 0 && q < 1 ? 1 : 0 };
}

/** 下車動畫還在不在演；OHCA 在車尾就地急救，拉出推床就結束 @param {any} inc @param {any} u */
const scAlightOn = (inc, u) => {
  const e = S.t - (u.at || 0);
  return e > SC_ALIGHT.out && e < (inc.pm && inc.pm.ohca && inc.rev ? SC_ALIGHT.go : SC_ALIGHT.end);
};

/**
 * @param {CanvasRenderingContext2D} g @param {any} inc @param {any[]} crew @param {number} c
 * @param {(x: number) => number} X @param {(y: number) => number} Y @param {number} cx @param {number} cy 案件位置 @param {boolean} onMap
 */
function scAlight(g, inc, crew, c, X, Y, cx, cy, onMap) {
  if (c < (onMap ? 40 : 20)) return;
  for (const u of crew) {
    if (u.st !== 'work' || !isAmb(u) || u.load > 0 || !scAlightOn(inc, u)) continue;
    scAtCar(g, u, c, X, Y, cx, cy, onMap, (len, wid, ppm, to) =>
      scAlightCrew(g, u, S.t - (u.at || 0), len, wid, ppm, to, false, !!scOrdOn(inc, u)),
    );
  }
}

/**
 * 把畫布移到車子中心、車頭朝 +x；to 為案件位置（車子座標）
 * @param {CanvasRenderingContext2D} g @param {any} u @param {number} c @param {(x: number) => number} X @param {(y: number) => number} Y
 * @param {number} cx @param {number} cy @param {boolean} onMap @param {(len: number, wid: number, ppm: number, to: number[]) => void} fn
 */
function scAtCar(g, u, c, X, Y, cx, cy, onMap, fn) {
  const vis = onMap
      ? mapUnitVisual(u, c)
      : { cx: X(u.x + (u.ox || 0)) + c / 2, cy: Y(u.y + (u.oy || 0)) + c / 2, hd: u.hd || 0 },
    ppm = scPpm(c, onMap),
    [len, wid] = tacVehDim(u.code, ppm, onMap ? 0 : c * 0.18, u, !!onMap),
    dx = cx - vis.cx,
    dy = cy - vis.cy,
    co = Math.cos(vis.hd),
    si = Math.sin(vis.hd);
  g.save();
  g.translate(vis.cx, vis.cy);
  g.rotate(vis.hd);
  fn(len, wid, ppm, [dx * co + dy * si, dy * co - dx * si]);
  g.restore();
}

/** 推床由車尾走到病人那裡的路線與各種尺寸 @param {number} len @param {number} wid @param {number} ppm @param {number[]} to */
function scCotWay(len, wid, ppm, to) {
  const fr = Math.max(2.6, Math.min(7.2, ppm * 0.62)),
    L = fr * 1.95,
    hl = len / 2,
    hw = wid / 2,
    bx = -hl - L * 1.5, // 推床完全拉出車外
    off = hw + fr * 1.3,
    // 由車尾繞過車身走向病人；病人就在車旁時走一小段
    sd = to[1] < 0 ? -1 : 1,
    far = Math.hypot(to[0] - bx, to[1]) || 1,
    k = Math.min(1, (ppm * 16) / far),
    end = [bx + (to[0] - bx) * k, to[1] * k],
    way = [[bx, 0], [bx - L * 0.6, sd * (hw * 0.6 + L * 0.5)], ...(to[0] > -hl ? [[bx, sd * (off + L)]] : []), end]; // prettier-ignore
  return { fr, L, hl, hw, bx, off, way };
}

/** 救護車的推床；on 畫床上的人或東西 @param {CanvasRenderingContext2D} g @param {any} u @param {number} L @param {number} x @param {number} y @param {number} a @param {() => void} on */
function scCot(g, u, L, x, y, a, on) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = 'rgba(0,0,0,.3)';
  scRR(g, -L * 1.05 + 1, -L * 0.48 + 1, L * 2.1, L * 0.96, L * 0.16);
  g.fill();
  g.fillStyle = ((u.cfg && u.cfg.body && u.cfg.body.stretcher) || 'std') === 'std' ? '#ea580c' : '#f5b301';
  scRR(g, -L * 1.05, -L * 0.48, L * 2.1, L * 0.96, L * 0.16);
  g.fill();
  g.fillStyle = '#f8fafc';
  g.fillRect(-L * 0.92, -L * 0.36, L * 1.84, L * 0.72);
  on();
  g.restore();
}

/** 一台車的組員與推床（車頭朝 +x） @param {CanvasRenderingContext2D} g @param {any} u @param {number} e 到場後幾秒 @param {number} len @param {number} wid @param {number} ppm @param {number[]} to 往哪裡走 @param {boolean} [load] 推床上有病人（到醫院） @param {boolean} [stay] 留在現場的推床旁處置（scene-orders.js） */
function scAlightCrew(g, u, e, len, wid, ppm, to, load, stay) {
  const A = SC_ALIGHT,
    { fr, L, hl, hw, bx, off, way } = scCotWay(len, wid, ppm, to),
    q = hosp01((e - A.go) / (A.end - A.go)),
    bed = gateEase(hosp01((e - A.bed) / (A.go - A.bed))),
    T = tacLightClock(),
    step = Math.sin(T * 8),
    p = q > 0 ? scAlightAt(way, q) : { x: bx + (1 - bed) * L * 2.6, y: 0, a: Math.PI, mv: bed > 0 && bed < 1 ? 1 : 0 },
    man = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, /** @type {boolean} */ mv, /** @type {number} */ i) =>
      tacMan(g, x, y, fr, '#f3c43b', a, { role: 'ems', id: tacPId({ u: u.id }, i), emsR: u.mode === 'ALS' && !i ? 'als' : '', step: mv ? step : 0, pose: bed > 0 ? 'hands' : '', kit: undefined, t: T }); // prettier-ignore
  // 走到門口時淡出；在門外處置的不淡出
  if (!stay) g.globalAlpha *= Math.min(1, (1 - q) * 6);
  // 推床：還在車裡的部分不畫
  if (bed > 0) {
    g.save();
    if (q <= 0) {
      g.beginPath();
      g.rect(-hl - L * 12, -hw * 2, L * 12, hw * 4);
      g.clip();
    }
    scCot(g, u, L, p.x, p.y, p.a, () => {
      if (load)
        tacVicDraw(g, 0, 0, L, 0, {
          pose: 'carry',
          bed: 'none',
          vh: 0.7,
          seed: hospPtId(u),
          pack: u.hpt && u.hpt[0] ? u.hpt[0].pk : '',
          cpr: u.hpt && u.hpt[0] && u.hpt[0].d === 'ohca' ? 1 : 0,
          T,
        });
      else {
        // 放在推床上的急救包
        g.fillStyle = '#dc2626';
        g.fillRect(L * 0.1, -L * 0.26, L * 0.5, L * 0.52);
      }
    });
    g.restore();
  }
  // 前座兩人各從自己那一側下車，走到車尾；副駕駛的位置較近，先到的拉推床
  const n = Math.max(2, Math.min(3, u.crew || 2));
  for (let i = 0; i < n; i++) {
    const side = i ? 1 : -1,
      // 推床旁的位置：一人在前面拉、一人在後面推、第三人走在旁邊
      hold = [
        [1.05 * L + fr, 0],
        [-1.05 * L - fr, 0],
        [0, L * 0.5 + fr * 1.1],
      ][i],
      at = [p.x + Math.cos(p.a) * hold[0] - Math.sin(p.a) * hold[1], p.y + Math.sin(p.a) * hold[0] + Math.cos(p.a) * hold[1]], // prettier-ignore
      inn = (e - A.out - (i === 2 ? 0.2 : 0)) / (A.go - A.out - 0.3);
    if (inn <= 0) continue;
    if (inn >= 1) {
      man(at[0], at[1], i === 1 || p.mv ? p.a : p.a + Math.PI, p.mv > 0, i);
      continue;
    }
    // 第三人坐後座，由後門下車
    const v = scAlightAt(i === 2 ? [[-hl + L * 0.4, hw * 0.3], [-hl - fr * 1.5, hw * 0.5], at] : [[hl * 0.42, side * hw * 0.9], [hl * 0.4, side * off], [-hl - fr * 0.6, side * off], at], inn); // prettier-ignore
    g.save();
    if (i === 2) {
      g.beginPath();
      g.rect(-hl - L * 12, -hw * 4, L * 12, hw * 8);
      g.clip();
    }
    man(v.x, v.y, v.a, true, i);
    g.restore();
  }
}
