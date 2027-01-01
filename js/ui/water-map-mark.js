// 水源部署圖上的東西怎麼畫：消防栓（地上式、地下式與狀況）、水帶與硬管、護橋、抽水幫浦、車輛角色
'use strict';
/** 器材圖示：器材盤與圖上用同一張（24×24 的 SVG 內容） @type {Record<string, string>} */
const WM_ICO = {
  // 硬管：粗黑螺紋管，兩頭金屬接頭
  hard:
    '<path d="M3 21L21 3" stroke="#0c0e10" stroke-width="11"/><path d="M3 21L21 3" stroke="#6b767f" stroke-width="8.500"/><path d="M5.500 18.500L18.500 5.500" stroke="#14181b" stroke-width="8.500" stroke-dasharray="1.800 1.800"/>' +
    '<path d="M0 17.500l6.500 6.500M17.500 0L24 6.500" stroke="#0c0e10" stroke-width="5.500"/><path d="M.5 18l5.500 5.500M18 .5L23.500 6" stroke="#e0b24a" stroke-width="3.500"/>',
  // 一般水帶：捲起來的藍色扁水帶
  hose: '<circle cx="11" cy="11" r="8.500" fill="none" stroke="#58b6ff" stroke-width="3"/><circle cx="11" cy="11" r="4" fill="none" stroke="#8fd0ff" stroke-width="2.500"/><path d="M11 19.500h9" stroke="#58b6ff" stroke-width="3"/><path d="M19.500 17h3.500v5h-3.500z" fill="#e0b24a"/>',
  // 護橋：黃黑斜坡，中間的溝讓水帶穿過
  ramp: '<path d="M1 18L7 9h10l6 9z" fill="#e8c13a" stroke="#1b1b18"/><path d="M4 18l4-9h2.500l-2.500 9zM16 18l-2.500-9H16l4 9z" fill="#1b1b18"/><circle cx="12" cy="15" r="3" fill="#58b6ff" stroke="#0c1a26"/>',
  // 抽水幫浦：可以搬的引擎箱，一根吸水管伸進水裡
  port: '<path d="M1 21q2.500-3 5 0t5 0 5 0 6 0" fill="none" stroke="#3f9be0" stroke-width="2"/><path d="M8 11H4v9" fill="none" stroke="#15191c" stroke-width="3.500"/><path d="M8 11H4v9" fill="none" stroke="#8b979f" stroke-width="1.500"/><path d="M8 4h13v11H8z" fill="#d1462f" stroke="#0c0e10"/><circle cx="14.500" cy="9.500" r="3.500" fill="#f3efe2" stroke="#0c0e10"/><path d="M14.500 9.500V6.500M14.500 9.500l2.500 1.500M14.500 9.500l-2.500 1.500" stroke="#0c0e10"/>',
};
/** @param {string} k @param {number} [s] */
const wmIcoSVG = (k, s = 24) =>
  '<svg xmlns="http://www.w3.org/2000/svg" width="' +
  s +
  '" height="' +
  s +
  '" viewBox="0 0 24 24">' +
  WM_ICO[k] +
  '</svg>';
/** @type {Record<string, HTMLImageElement>} */
const wmImgs = {};
/** 畫一個器材圖示 @param {CanvasRenderingContext2D} g @param {string} k @param {number} x 中心 @param {number} y @param {number} s 邊長 */
function wmIcon(g, k, x, y, s) {
  const im = (wmImgs[k] ||= Object.assign(new Image(), {
    src: 'data:image/svg+xml,' + encodeURIComponent(wmIcoSVG(k, 96)),
  }));
  if (im.complete && im.naturalWidth) g.drawImage(im, x - s / 2, y - s / 2, s, s);
}

/** 消防栓在畫面上的樣子與位置（在路邊，不在路中央） @param {number[]} h @param {boolean} [use] */
function wmHydGeo(h, use) {
  const c = WMV.c,
    bx = wmX(h[0] - 0.5),
    by = wmY(h[1] - 0.5),
    G = mapHydGeom(h[0], h[1], c, use);
  return { G, bx, by, x: bx + G.ox, y: by + G.oy };
}
const wmHydName = (h) => (mapHydType(h[0], h[1]) === 'u' ? '地下式' : '地上式');
/** 這支栓在這一案的水源資料（候選水源才有） @param {Incident} inc @param {number[]} h */
const wmHydSrc = (inc, h) => wspOf(inc).src.find((v) => v.at && /^hyd/.test(v.kind) && wmpSameC(v.at, h));
/** 這支栓現在為什麼不能接；可以接就回傳空字串 @param {Incident} inc @param {number[]} h */
function wmHydWhy(inc, h) {
  if (incNoHyd(inc)) return '這支消防栓在平面道路，水帶不能沿匝道拉上國道';
  const s = wmHydSrc(inc, h);
  if (!s || !s.chk || !wspNoUse(s)) return '';
  if (s.flt !== 'blk') return '這支消防栓' + wspFltNm(s) + '，不能用';
  if (inc.train || inc.pol === POL_ST.here) return '警察正在移車，還要約 ' + Math.ceil(s.clrT || 0) + ' 秒';
  return '有車壓在消防栓上，等警察到場移車' + (inc.polT > 0 ? '（約 ' + Math.ceil(inc.polT) + ' 秒到）' : '');
}
/** 消防栓：地上式是紅色立柱，地下式是黃框圓蓋；有狀況的打叉並寫原因 */
function wmHydDraw(g, inc, h, c) {
  const s = wmHydSrc(inc, h),
    f = s && s.chk && s.flt ? s.flt : '',
    W = wmpOf(inc),
    used = W.lines.some((l) => l.from.t === 'hyd' && wmpSameC(l.cells[0], h)),
    { G, bx, by, x, y } = wmHydGeo(h, used),
    no = s ? wspMark(wspCands(inc).indexOf(s)) : '',
    bad = !!s && !!f && wspNoUse(s),
    r = Math.max(9, c * 0.17);
  g.save();
  // 底盤：遠看也找得到，藍色可以接、紅色不能用
  g.fillStyle = bad ? 'rgba(150,52,42,.85)' : used ? 'rgba(38,120,190,.95)' : 'rgba(20,60,96,.85)';
  g.strokeStyle = bad ? '#ff9a7a' : '#8fd0ff';
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  g.stroke();
  if (c >= 60) mapHydDrawAt(g, G, bx, by);
  else if (G.ty === 'a') mapHydAbove(g, x, y, r * 0.95, G.ang);
  else mapHydUnder(g, x, y, r * 0.8, G.ang, used);
  if (f === 'blk') wmParked(g, x, y, Math.max(18, c * 0.3), G.ang);
  if (f === 'bury') {
    g.fillStyle = '#3b3b3d';
    g.beginPath();
    g.ellipse(x, y, r * 0.95, r * 0.7, G.ang, 0, TAU);
    g.fill();
  }
  if (bad && f !== 'blk') {
    g.strokeStyle = '#ff6a55';
    g.lineWidth = 2.5;
    g.beginPath();
    for (const d of [-1, 1]) {
      g.moveTo(x - r * 0.6, y - r * 0.6 * d);
      g.lineTo(x + r * 0.6, y + r * 0.6 * d);
    }
    g.stroke();
  }
  g.restore();
  const wait =
      s && f === 'blk' && (inc.train || inc.pol === POL_ST.here) ? '，移車中 ' + Math.ceil(s.clrT || 0) + ' 秒' : '',
    t = f ? no + wmHydName(h) + '・' + WS_FLT_NM[f] + wait : no || c >= 60 ? no + wmHydName(h) : '';
  if (t && !(used && !f)) wmLabel(g, t, x, y + r + 10, bad ? '#ffb3a1' : '#ecebe3');
}
/** 壓在消防栓上的違停車 */
function wmParked(g, x, y, len, ang) {
  const w = len * 0.45;
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  g.fillStyle = '#c9ccd0';
  g.strokeStyle = '#1b1d20';
  g.lineWidth = 1;
  g.beginPath();
  g.roundRect(-len / 2, -w / 2, len, w, w * 0.3);
  g.fill();
  g.stroke();
  g.fillStyle = '#26333f';
  g.fillRect(-len * 0.28, -w * 0.38, len * 0.13, w * 0.76);
  g.fillRect(len * 0.12, -w * 0.38, len * 0.16, w * 0.76);
  g.restore();
}
/** 深底小字；跟這一幀已經寫好的字疊到就上下讓開。回傳佔的框 */
function wmLabel(g, t, x, y, col, bg = 'rgba(10,12,14,.8)') {
  g.font = '600 11px ' + FONT;
  const w = g.measureText(t).width + 8;
  // 靠邊的字往內移，不切掉；畫面外的不動
  if (WMU.w && x > 0 && x < WMU.w) x = Math.max(w / 2 + 2, Math.min(WMU.w - w / 2 - 2, x));
  const b = { x: x - w / 2, y: y - 8, w, h: 16 },
    hit = (dy) =>
      WMU.boxes.some((o) => b.x < o.x + o.w && o.x < b.x + w && b.y + dy < o.y + o.h && o.y < b.y + dy + b.h);
  const dy = [0, 17, -17, 34, -34, 51, -51, 68, -68].find((v) => !hit(v)) || 0;
  b.y += dy;
  WMU.boxes.push(b);
  g.fillStyle = bg;
  g.fillRect(b.x, b.y, w, 16);
  wmText(g, t, x, y + dy, 11, col);
  return b;
}

/** 一條水帶在畫面上的走線：從栓的出水口或車子接出，到車子或水帶頭 @param {Incident} inc @param {WaterMapLine} l @returns {number[][]} */
function wmLinePx(inc, l) {
  const W = wmpOf(inc),
    from = l.from.t === 'car' ? findUnit(l.from.id) : null,
    // 接到火場的水帶，最後一段接進攻擊車
    end = !l.to ? null : l.to.t === 'car' ? findUnit(l.to.id) : wmAtkOf(inc, l),
    n0 = l.cells.length,
    p = wmpPts(l),
    near = (a, b) => [a[0] + (b[0] - a[0]) * 0.35, a[1] + (b[1] - a[1]) * 0.35],
    // 接在車頭或車尾：一頭進、另一頭出，看得出水是穿過這台車
    hook = (u, q) => {
      const c = wmAt(inc, u),
        h = wmHeading(inc, W, u),
        s = (q[0] - c[0]) * Math.cos(h) + (q[1] - c[1]) * Math.sin(h) < 0 ? -0.15 : 0.15;
      return [c[0] + Math.cos(h) * s, c[1] + Math.sin(h) * s];
    },
    a0 = p[1],
    b0 = p[n0 - 2];
  // 自動接的線一路拉到火場門口，會超過停在前面的攻擊車：畫到攻擊車就好，不要拉過頭再折回來
  if (end && l.to && l.to.t === 'fire') {
    const c = wmpAt(inc, end),
      d = p.map((q) => Math.hypot(q[0] - c[0], q[1] - c[1])),
      j = d.indexOf(Math.min(...d));
    if (j >= 1) p.length = j + 1;
  }
  if (from && n0 > 1) p[0] = near(p[0], a0);
  if (end && n0 > 1 && l.to && l.to.t === 'car') p[p.length - 1] = near(p[p.length - 1], b0);
  // 車就停在栓旁：直接從出水口拉到車上
  const at = wmpInlet(l) && n0 === 1 ? [] : wmBendLine(p);
  if (from) at.unshift(hook(from, a0 || at[0]));
  if (end) at.push(at.length ? hook(end, l.to && l.to.t === 'car' && b0 ? b0 : at.at(-1)) : wmAt(inc, end));
  const o = at.map((q) => [wmX(q[0]), wmY(q[1])]);
  if (l.from.t !== 'hyd') return o;
  const { G, bx, by } = wmHydGeo(l.cells[0], true),
    n = o[0] || [bx, by];
  return [...mapHydHoseStart(G, bx, by, n[0], n[1]), ...o];
}
/** 沿走線一段距離的點與方向 @param {number[][]} p @param {number} t 0～1 */
function wmAlong(p, t) {
  const d = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1]));
  let s = d.reduce((a, v) => a + v, 0) * t,
    i = 0;
  while (i < d.length - 1 && s > d[i]) s -= d[i++];
  const f = d[i] ? s / d[i] : 0,
    a = p[i],
    b = p[i + 1] || a;
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[1] - a[1], b[0] - a[0])];
}
/** 一條水帶：虛線是還沒接通，藍色有水在流（亮點往火場跑）；硬管是粗黑螺紋管 */
function wmLineDraw(g, inc, W, l) {
  const p = wmLinePx(inc, l),
    src = W.lines.includes(l) ? wmpOwner(W, l) : [],
    at = wspOf(inc)
      .chains.map((v, i) => (src.includes(v.src) ? i : -1))
      .filter((i) => i >= 0),
    k = at.some((i) => (wmpLeft(inc, i) ?? -1) >= 0),
    wet = at.some((i) => wmpWet(inc, i)),
    hard = l.hose === 'hard',
    w = hard ? 7 : l.hose === 'ldh' ? 6 : 3.5;
  const stroke = (lw, col, dash = [], off = 0) => {
    g.lineWidth = lw;
    g.strokeStyle = col;
    g.setLineDash(dash);
    g.lineDashOffset = off;
    g.beginPath();
    p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
    g.stroke();
  };
  g.save();
  g.lineJoin = 'round';
  g.lineCap = hard ? 'butt' : 'round';
  stroke(w + 3, 'rgba(0,0,0,.65)');
  if (hard) {
    stroke(w, '#59636b');
    stroke(w, '#15191c', [2, 2.5]);
  } else stroke(w, wet ? '#3f9be0' : k ? '#c9d3da' : '#e8dfc4', at.length ? [] : [7, 6]);
  if (wet) stroke(2, '#dff2ff', [3, 15], -performance.now() / 45);
  g.restore();
  // 接頭
  for (const q of [p[0], l.to ? null : p.at(-1)])
    if (q) {
      g.fillStyle = '#e0b24a';
      g.beginPath();
      g.arc(q[0], q[1], 3, 0, TAU);
      g.fill();
    }
  if (!l.to && !(WMU.drag && WMU.drag.line === l)) {
    const e = p[p.length - 1];
    wmTag(g, e[0], e[1], '⚠ 還沒接上：拖這一頭到車或攻擊車', '#c8332c', 6);
  }
  if (wmpInlet(l)) return;
  if (p.length < 2 || l.cells.length < 2) return;
  const [mx, my] = wmAlong(p, 0.3);
  wmLabel(g, wmpLen(l) + ' m・' + wmpUse(l) + ' 條', mx + 34, my - 14, '#cfe6f8');
}
/** 消防栓怎麼進水的小牌，點一下可以換 @param {CanvasRenderingContext2D} g @param {Incident} inc @param {WaterMap} W */
function wmInletsDraw(g, inc, W) {
  WMU.chips = [];
  for (const l of W.lines) {
    if (!wmpInlet(l)) continue;
    const { x, y } = wmHydGeo(l.cells[0], true),
      hard = l.hose === 'hard',
      r = Math.max(9, WMV.c * 0.17),
      u = findUnit(l.to.id),
      up = !!u && wmY(wmAt(inc, u)[1]) >= y, // 車在下面就把牌子放上面，不蓋住車和出水點
      b = wmLabel(
        g,
        '　 ' + wmHydName(l.cells[0]) + '・' + (hard ? '硬管加壓抽水' : '自然進水') + ' ⇄',
        x,
        up ? y - r - 12 : y + r + 12,
        '#ffffff',
        hard ? 'rgba(150,84,20,.95)' : 'rgba(30,92,146,.95)',
      );
    wmIcon(g, hard ? 'hard' : 'hose', b.x + 9, b.y + 8, 13);
    WMU.chips.push({ ...b, l });
  }
}
/** 護橋蓋在水帶上：順著水帶一塊一塊排，幾塊就是護住幾個車道；中間的溝看得到水帶 */
function wmRampAt(g, x, y, ang, n, c) {
  const s = Math.max(9, c * 0.17);
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  for (let i = 0; i < n; i++) {
    const a = (i - n / 2) * s;
    g.fillStyle = '#e8c13a';
    g.strokeStyle = '#1b1b18';
    g.lineWidth = 1;
    g.fillRect(a, -s * 0.95, s - 1, s * 1.9);
    g.strokeRect(a, -s * 0.95, s - 1, s * 1.9);
    g.fillStyle = '#1b1b18';
    for (const d of [-0.78, 0.52]) g.fillRect(a + 1, s * d, s - 3, s * 0.26);
    g.fillStyle = '#58b6ff';
    g.fillRect(a, -s * 0.14, s - 1, s * 0.28);
  }
  g.restore();
}
/** 水帶橫越車道的地方：鋪了幾組、有沒有車要過；拿著護橋時把能放的地方都框出來 */
function wmRampsDraw(g, inc, W, c) {
  const D = WMU.drag,
    hold = !!D && D.moved && (D.tool === 'ramp' || !!D.ramp),
    q = hold ? wmCell(D.x, D.y) : null,
    aim = q ? wmpNearCross(WMU.cross, q[0], q[1]) : null;
  for (const o of WMU.cross) {
    const lift = D && D.moved && D.ramp && wmpSameC(D.ramp, o.at),
      have = lift ? 0 : o.have,
      due = o.cars.length > 0;
    if (!have && !hold && !due) continue;
    const [px, py, ang] = o.pts[0],
      x = wmX(px),
      y = wmY(py),
      s = Math.max(9, c * 0.17),
      col = o === aim ? '#7dffb0' : o.ldh ? '#ff8a70' : '#ffd84d';
    if (hold || (due && have < o.need)) {
      g.save();
      g.translate(x, y);
      g.rotate(ang);
      g.strokeStyle = col;
      g.lineWidth = o === aim ? 3 : 2;
      g.setLineDash([4, 3]);
      g.strokeRect((-s * o.need) / 2 - 2, -s - 2, s * o.need + 4, s * 2 + 4);
      g.restore();
    }
    for (const v of have ? o.pts : []) wmRampAt(g, wmX(v[0]), wmY(v[1]), v[2], have, c);
    const t = !have && !due ? '' : wmRampSay(o, have);
    if (t) wmLabel(g, t, x, y - s - 14, have >= o.need ? '#b9f5c9' : '#ffe38a');
  }
}
/** 一處護橋的說明 @param {WaterCross} o @param {number} have */
function wmRampSay(o, have) {
  if (o.ldh) return '這種水帶太粗，護橋蓋不住';
  const due = o.cars.length ? o.cars.length + ' 台車要過' : '';
  if (have >= o.need) return '✓ 可通行' + (o.pass ? '・已過 ' + o.pass + ' 台' : due ? '・' + due : '');
  return (
    (have ? '護橋 ' + have + '/' + o.need : '⚠ ' + due + '，要護橋 ' + o.need + ' 組') + (have && due ? '・' + due : '')
  );
}
/** 抽水幫浦畫在靠水那一側的岸邊，不跟停在同一格的車疊在一起；回傳 [x, y, 水在哪個方向] @param {number[]} p @returns {[number, number, number[] | undefined]} */
function wmPortAt(p) {
  const d = DIR.find(([a, b]) => wmpWater(p[0] + a, p[1] + b));
  return [wmX(p[0] + (d ? d[0] * 0.42 : 0)), wmY(p[1] + (d ? d[1] * 0.42 : 0)), d];
}
/** 抽水幫浦：引擎箱，吸水管伸進旁邊的水裡 */
function wmPortDraw(g, p, c) {
  const [x, y, d] = wmPortAt(p);
  if (d) {
    const px = [
      [x, y],
      [x + d[0] * c * 0.7, y + d[1] * c * 0.7],
    ];
    for (const [w, col, dash] of /** @type {[number, string, number[]][]} */ ([
      [9, '#0c0e10', []],
      [6, '#59636b', []],
      [6, '#15191c', [2, 2.5]],
    ])) {
      g.lineWidth = w;
      g.strokeStyle = col;
      g.setLineDash(dash);
      g.beginPath();
      g.moveTo(px[0][0], px[0][1]);
      g.lineTo(px[1][0], px[1][1]);
      g.stroke();
    }
    g.setLineDash([]);
  }
  wmIcon(g, 'port', x, y, Math.max(26, c * 0.5));
  wmLabel(g, '抽水幫浦', x, y + Math.max(13, c * 0.25) + 9, '#ecebe3');
}

/** 車在供水線上做什麼：名稱與顏色；不在線上回傳 null @param {WaterMap} W @param {Unit} u @returns {[string, string] | null} */
function wmRole(W, u) {
  const from = W.lines.filter((l) => l.to && l.to.t === 'car' && l.to.id === u.id),
    out = W.lines.some((l) => l.from.t === 'car' && l.from.id === u.id);
  if (from.some((l) => l.from.t === 'hyd')) return ['佔水', '#1f6fb0'];
  if (from.some((l) => l.from.t !== 'car')) return ['取水', '#1d8576'];
  if (from.length) return ['中繼加壓', '#b0601a'];
  return out ? ['取水', '#1d8576'] : null;
}
/** 中繼車：車後面一圈橘光，出水那頭有往前的箭頭，表示在這裡重新加壓 */
function wmBoost(g, inc, W, u, x, y, len) {
  const l = W.lines.find((v) => v.from.t === 'car' && v.from.id === u.id);
  g.strokeStyle = '#ffa640';
  g.lineWidth = 2.5;
  g.beginPath();
  g.arc(x, y, len * 0.72, 0, TAU);
  g.stroke();
  if (!l) return;
  const p = wmLinePx(inc, l);
  if (p.length < 2) return;
  const L = p.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
  g.lineWidth = 3;
  g.strokeStyle = '#ffa640';
  for (let i = 0; i < 3; i++) {
    const [ax, ay, a] = wmAlong(p, Math.min(1, (len * 0.4 + i * 9) / Math.max(1, L)));
    g.save();
    g.translate(ax, ay);
    g.rotate(a);
    g.beginPath();
    g.moveTo(-4, -6);
    g.lineTo(2, 0);
    g.lineTo(-4, 6);
    g.stroke();
    g.restore();
  }
}
/** 拉著水帶時，把接得上的車和火場圈起來；手指碰到的那個變綠並寫出會發生什麼 */
function wmAimDraw(g, inc) {
  const D = WMU.drag;
  if (!D || !D.moved || !D.line) return;
  const to = wmTarget(inc, D.line, wmCell(D.x, D.y)),
    ring = (x, y, on, t) => {
      g.strokeStyle = on ? '#7dffb0' : 'rgba(125,255,176,.5)';
      g.lineWidth = on ? 3 : 1.5;
      g.setLineDash(on ? [] : [4, 4]);
      g.beginPath();
      g.arc(x, y, Math.max(16, WMV.c * 0.32), 0, TAU);
      g.stroke();
      g.setLineDash([]);
      if (on) wmLabel(g, t, x, y - Math.max(16, WMV.c * 0.32) - 10, '#c9ffdc');
    };
  for (const u of wmpUnits(inc)) {
    if (D.line.from.t === 'car' && D.line.from.id === u.id) continue;
    const p = wmAt(inc, u),
      on = !!to && to.id === u.id;
    ring(
      wmX(p[0]),
      wmY(p[1]),
      on,
      '放手接到' +
        (on && to.t === 'fire' ? '攻擊車 ' : ' ') +
        u.cs +
        (D.line.from.t === 'car' && on && to.t === 'car' ? '（中繼加壓）' : ''),
    );
  }
  ring(wmX(inc.x), wmY(inc.y), !!to && to.t === 'fire' && !to.id, '放手接到火場');
}
