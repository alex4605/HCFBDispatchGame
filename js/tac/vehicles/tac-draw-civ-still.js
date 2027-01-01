// 現場停著、燒毀、落水的民車：車體一律用 js/tac/road/tac-road-civ.js 的 tacRdCivCar，這裡負責影子、車種與一輛車佔兩格的長車
'use strict';

/** 停著的民車是哪一種：由編號決定，不用亂數 @param {number} id */
function tacCivStillK(id) {
  const h = tacRdHash(id, 17, 5);
  return h < 0.62 ? 'car' : h < 0.84 ? 'suv' : 'van';
}
/** 民車顏色 @param {number} v 0～1 */
const tacCivCol = (v) => TAC_RD_CIVCOL[Math.floor(v * TAC_RD_CIVCOL.length) % TAC_RD_CIVCOL.length];

/**
 * 停著的民車：中心 x,y，車頭朝 a
 * @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} a @param {number} len @param {number} wid
 * @param {{k?: string, col: string, burn?: boolean, flat?: boolean}} o flat 不畫影子
 */
function tacCivStill(g, x, y, a, len, wid, o) {
  if (!o.flat) {
    g.save();
    g.translate(x + wid * 0.09, y + wid * 0.12);
    g.rotate(a);
    g.fillStyle = 'rgba(0,0,0,.35)';
    tacRdRR(g, -len / 2, -wid / 2, len, wid, wid * 0.3);
    g.fill();
    g.restore();
  }
  g.save();
  g.translate(x, y);
  g.rotate(a);
  tacRdCivCar(g, o.k || 'car', len, wid, o.col, { T: 0, h: 0, park: true, burn: o.burn });
  g.restore();
}

/** 一格內的一排汽車：格子寬就橫停（沿車道），格子高就直停（停車格） */
function tacCarRow(g, r, dark, rnd) {
  const VS = TAC.vs || 8,
    vert = r[3] > r[2] * 1.15,
    L2 = vert ? r[3] : r[2],
    W2 = vert ? r[2] : r[3],
    wid = Math.min(W2 * 0.8, 1.8 * VS),
    len = Math.min(L2 * 0.92, 4.5 * VS),
    n2 = Math.max(1, Math.floor(L2 / (len * 1.25)));
  for (let i = 0; i < n2; i++) {
    const v = rnd(),
      o = ((i + 0.5) * L2) / n2;
    tacCivStill(
      g,
      vert ? r[0] + r[2] / 2 : r[0] + o,
      vert ? r[1] + o : r[1] + r[3] / 2,
      vert ? Math.PI / 2 : 0,
      len,
      wid,
      { k: tacCivStillK(Math.floor(v * 9973)), col: tacCivCol(v), burn: !!dark },
    );
  }
}

/**
 * 長車（聯結車、遊覽車、槽車、垃圾車、公車）：依比例尺畫，貼齊同一輛車的另一節（vid），只畫落在這一格的部分
 * @param {CanvasRenderingContext2D} g @param {any} B @param {any} n @param {number[]} r @param {number} realL 這一節的長度（m）
 * @param {{k: string, col: string, all?: number, front?: boolean}} o all 整輛車的長度（m，只有一節時不用給）；front 這一節是車頭
 * @param {any} dark 燒毀
 * @param {((x: number, y: number, len: number, wid: number, toR: boolean) => void) | null} [draw] 疊在車身上的細節；toR 另一節在右邊
 */
function tacLongVeh(g, B, n, r, realL, o, dark, draw) {
  const VS = TAC.vs || 8,
    len = Math.min(r[2] - 4, realL * VS),
    wid = Math.min(r[3] * 0.85, 2.5 * VS),
    pt = n.vid ? B.L.N.find((m) => m !== n && m.vid === n.vid) : null,
    toR = !!pt && pt.gx > n.gx,
    x0 = pt ? (toR ? r[0] + r[2] - len : r[0]) : r[0] + (r[2] - len) / 2,
    y0 = r[1] + (r[3] - wid) / 2,
    cut = !!pt && !!o.all,
    L = cut ? (len * /** @type {number} */ (o.all)) / realL : len,
    // 車頭朝左：這一節是車頭而另一節在右邊，或這一節是車身而另一節（車頭）在左邊
    left = cut && !!o.front === toR,
    cx = !cut ? x0 + len / 2 : toR ? x0 + L / 2 : x0 + len - L / 2;
  g.save();
  g.beginPath();
  // 接縫那一側切齊格線，其餘留出影子
  g.rect(toR || !pt ? x0 - 4 : x0, y0 - 4, len + (pt ? 4 : 8), wid + 8);
  g.clip();
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fillRect(x0 + (toR || !pt ? 2 : 0), y0 + 2, len, wid);
  g.translate(cx, y0 + wid / 2);
  if (left) g.rotate(Math.PI);
  tacRdCivCar(g, o.k, L, wid, o.col, {
    T: 0,
    h: 0,
    park: true,
    burn: !!dark,
    cab: cut ? (L * (o.front ? realL : /** @type {number} */ (o.all) - realL)) / /** @type {number} */ (o.all) : 0,
  });
  g.restore();
  if (!dark && draw) draw(x0, y0, len, wid, toR);
}

/** 槽車的槽體：圓筒狀，兩側暗、中間亮，上面是走道與人孔蓋 @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} l @param {number} w */
function tacTankBody(g, x, y, l, w) {
  const gr = g.createLinearGradient(0, y, 0, y + w);
  gr.addColorStop(0, '#77746d');
  gr.addColorStop(0.45, '#d6d3ca');
  gr.addColorStop(1, '#77746d');
  g.fillStyle = gr;
  scRR(g, x, y, l, w, w * 0.3);
  g.fill();
  g.fillStyle = '#8a8680';
  g.fillRect(x + w * 0.3, y + w * 0.44, l - w * 0.6, w * 0.12);
  for (const f of [0.25, 0.75]) {
    g.fillStyle = '#5d5a54';
    g.beginPath();
    g.arc(x + l * f, y + w / 2, w * 0.14, 0, TAU);
    g.fill();
  }
}
