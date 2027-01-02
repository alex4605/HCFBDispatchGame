// 指揮車（41）俯視圖：短車鼻廂型車或休旅車兩種民車車體，漆消防紅、加警示燈條與通訊器材；行動指揮車（指）是大車，另在 tac-veh-deck-command.js
'use strict';
/** 指揮車的車體：依車輛編號固定，圖鑑與圖示用廂型車 @param {any} u @returns {'van' | 'suv'} */
const tacCmdKind = (u) => (u && u.id > 0 && hsh(u.id, 147) < 0.5 ? 'suv' : 'van');
/**
 * 幾何（欄位與 tacAmbGeo 相同，車頭朝 +x）：引擎蓋、前擋、前座長度；tail 車尾到車頂後緣、rw 車頂半寬（佔半車寬）、nw 車鼻寬
 * @param {any} u @param {number} L
 */
function tacCmdGeo(u, L) {
  const suv = tacCmdKind(u) === 'suv',
    noseL = L * (suv ? 0.235 : 0.155),
    wsL = L * (suv ? 0.11 : 0.1),
    cabL = noseL + wsL + L * 0.15;
  return { suv, noseL, wsL, cabL, cabX: L / 2 - cabL, tail: L * (suv ? 0.13 : 0.05), rw: suv ? 0.74 : 0.84, nw: 0.68 };
}
/** 車身輪廓：車鼻收圓，休旅車前後輪拱微凸 @param {any} g @param {any} V */
function tacCmdPath(g, V) {
  const { AG, W, hl, hw, noseL, vanXh } = V,
    rr = W * (AG.suv ? 0.17 : 0.13),
    s = hw * (AG.suv ? 0.95 : 1),
    fx = vanXh + noseL * (AG.suv ? 0.45 : 0);
  g.beginPath();
  g.moveTo(-hl + rr, -s);
  if (AG.suv) {
    g.quadraticCurveTo(-hl * 0.6, -hw * 1.04, -hl * 0.34, -s);
    g.lineTo(hl * 0.44, -s);
    g.quadraticCurveTo(hl * 0.63, -hw * 1.04, fx, -s);
  } else g.lineTo(fx, -s);
  g.bezierCurveTo(hl - noseL * 0.2, -s, hl, -hw * (AG.nw + 0.16), hl, -hw * AG.nw * 0.8);
  g.quadraticCurveTo(hl + noseL * 0.05, 0, hl, hw * AG.nw * 0.8);
  g.bezierCurveTo(hl, hw * (AG.nw + 0.16), hl - noseL * 0.2, s, fx, s);
  if (AG.suv) {
    g.quadraticCurveTo(hl * 0.63, hw * 1.04, hl * 0.44, s);
    g.lineTo(-hl * 0.34, s);
    g.quadraticCurveTo(-hl * 0.6, hw * 1.04, -hl + rr, s);
  } else g.lineTo(-hl + rr, s);
  g.quadraticCurveTo(-hl, s, -hl, s - rr);
  g.lineTo(-hl, -s + rr);
  g.quadraticCurveTo(-hl, -s, -hl + rr, -s);
  g.closePath();
}
/** 四邊形（上下對稱）：xa 處半寬 ya、xb 處半寬 yb */
function tacCmdTrap(g, xa, ya, xb, yb, col) {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(xa, -ya);
  g.lineTo(xb, -yb);
  g.lineTo(xb, yb);
  g.lineTo(xa, ya);
  g.closePath();
  g.fill();
}
/** 引擎蓋、頭燈與水箱罩 */
function tacCmdHood(g, V) {
  const { AG, R, W, hl, hw, lv, noseL, vanXh } = V,
    hg = g.createLinearGradient(vanXh, 0, hl, 0);
  hg.addColorStop(0, 'rgba(255,255,255,.1)');
  hg.addColorStop(0.55, 'rgba(0,0,0,0)');
  hg.addColorStop(1, 'rgba(0,0,0,.3)');
  g.fillStyle = hg;
  g.fillRect(vanXh, -hw, noseL + 1, W);
  // 引擎蓋邊縫與壓線
  g.strokeStyle = 'rgba(0,0,0,.32)';
  g.lineWidth = Math.max(0.5, W * 0.016);
  g.beginPath();
  for (const s of [-1, 1]) {
    g.moveTo(vanXh, s * hw * 0.84);
    g.quadraticCurveTo(hl - noseL * 0.3, s * hw * 0.8, hl - noseL * 0.14, s * hw * 0.5);
    g.moveTo(vanXh + noseL * 0.06, s * hw * 0.44);
    g.lineTo(hl - noseL * 0.24, s * hw * 0.32);
  }
  g.stroke();
  R(hl - noseL * 0.09, -hw * 0.42, noseL * 0.09 + 1, hw * 0.84, '#1f2937');
  // 頭燈順著車鼻圓角往後收
  g.fillStyle = lv >= 3 ? '#e0f2fe' : '#fff7d6';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(hl - noseL * 0.03, s * hw * AG.nw * 0.68);
    g.lineTo(hl - noseL * 0.06, s * hw * (AG.nw + 0.02));
    g.lineTo(hl - noseL * 0.42, s * hw * 0.9);
    g.lineTo(hl - noseL * 0.3, s * hw * AG.nw);
    g.closePath();
    g.fill();
  }
}
/** 車窗、車頂、後擋與後照鏡 */
function tacCmdCabin(g, V) {
  const { AG, L, R, W, body, hl, hw, lv, vanXh, vanXw, x0 } = V,
    glass = lv === 0 ? '#24303c' : '#15202c',
    rh = hw * AG.rw,
    wh = hw * (AG.suv ? 0.87 : 0.93),
    rl = vanXw - x0;
  // 一整圈車窗：前擋往後收窄，側窗在車頂兩旁，後擋在車尾
  tacCmdTrap(g, vanXh, wh * 0.96, vanXw, wh * 0.94, glass);
  const back = -hl + L * (AG.suv ? 0.05 : 0.022);
  tacCmdTrap(g, x0, rh * 0.98, back, rh * 0.84, glass);
  for (const s of [-1, 1]) R(x0 + rl * 0.03, s < 0 ? -wh : rh, rl * 0.97, wh - rh, glass);
  // 前擋反光
  g.fillStyle = 'rgba(200,225,245,.24)';
  g.beginPath();
  g.moveTo(vanXh - V.wsL * 0.12, -wh * 0.74);
  g.lineTo(vanXw + V.wsL * 0.1, -wh * 0.7);
  g.lineTo(vanXw + V.wsL * 0.1, -wh * 0.16);
  g.lineTo(vanXh - V.wsL * 0.12, -wh * 0.38);
  g.closePath();
  g.fill();
  // 車頂：與車身同色，中間受光較亮
  g.fillStyle = body;
  scRR(g, x0, -rh, rl, rh * 2, W * (AG.suv ? 0.1 : 0.07));
  g.fill();
  const gr = g.createLinearGradient(0, -rh, 0, rh);
  gr.addColorStop(0, 'rgba(0,0,0,.2)');
  gr.addColorStop(0.3, 'rgba(255,255,255,.1)');
  gr.addColorStop(0.7, 'rgba(255,255,255,.06)');
  gr.addColorStop(1, 'rgba(0,0,0,.24)');
  g.fillStyle = gr;
  g.fill();
  // 車門柱：把側窗分成前座、後座與行李廂
  for (const q of AG.suv ? [0.3, 0.66] : [0.34, 0.72])
    for (const s of [-1, 1]) R(x0 + rl * q, s < 0 ? -wh : rh, Math.max(0.6, L * 0.012), wh - rh, body);
  g.strokeStyle = 'rgba(0,0,0,.2)';
  g.lineWidth = Math.max(0.5, W * 0.014);
  g.beginPath();
  if (AG.suv) {
    // 尾翼
    g.moveTo(x0 + L * 0.03, -rh * 0.9);
    g.lineTo(x0 + L * 0.03, rh * 0.9);
  } else
    for (let i = 1; i < 5; i++) {
      // 廂型車長車頂的加強肋
      g.moveTo(x0 + rl * 0.05, rh * (i * 0.32 - 0.8));
      g.lineTo(x0 + rl * 0.74, rh * (i * 0.32 - 0.8));
    }
  g.stroke();
  for (const s of [-1, 1]) {
    const m = W * 0.13;
    R(vanXw + V.wsL * 0.42, s < 0 ? -hw - m * 0.85 : hw - m * 0.15, m, m, body);
    R(vanXw + V.wsL * 0.42, s < 0 ? -hw - m * 0.85 : hw - m * 0.15, m * 0.3, m, '#1f2937');
  }
}
/** 右側滑門的門縫與滑軌（廂型車） */
function tacCmdSlide(g, V) {
  const { R, W, cabX, hw, L } = V,
    w = L * 0.2;
  for (const x of [cabX - w, cabX]) R(x, hw * 0.94, Math.max(0.6, L * 0.007), hw * 0.06, 'rgba(0,0,0,.5)');
  R(cabX - w * 1.9, hw - Math.max(0.6, W * 0.022), w * 0.9, Math.max(0.6, W * 0.022), '#94a3b8');
}
/** 車頂器材：行李架、工具箱、天線、衛星天線與「指揮」 */
function tacCmdRoof(g, V) {
  const { AG, R, W, bl, hw, look, lv, satcom, vanXw, x0 } = V,
    rh = hw * AG.rw,
    rl = vanXw - x0;
  // 休旅車一律有縱向行李架，廂型車有的有
  if (AG.suv || look.kit === 1)
    for (const s of [-1, 1])
      R(
        x0 + rl * 0.06,
        s * rh * 0.88 - W * 0.014,
        rl * 0.68,
        Math.max(0.7, W * 0.028),
        lv === 0 ? '#85857d' : '#b6bec8',
      );
  if (look.kit === 2 && !satcom) {
    // 車尾一側的工具箱，另一側留給發電機；裝了衛星天線就沒有位置
    R(x0 + rl * 0.06, -rh * 0.6, rl * 0.11, rh * 0.76, lv === 0 ? '#7a7a74' : '#475569');
    R(x0 + rl * 0.075, -rh * 0.5, rl * 0.02, rh * 0.56, 'rgba(255,255,255,.22)');
  }
  // 無線電鞭狀天線：座在車頂兩角，往後倒
  g.strokeStyle = '#d4d8dc';
  g.lineWidth = Math.max(0.6, W * 0.018);
  for (const [q, s] of [
    [0.3, -1],
    [0.42, 1],
  ]) {
    const x = x0 + rl * q;
    g.beginPath();
    g.moveTo(x, s * rh * 0.7);
    g.lineTo(x - W * 0.26, s * rh * 0.77);
    g.stroke();
    g.fillStyle = '#1f2937';
    g.beginPath();
    g.arc(x, s * rh * 0.7, Math.max(0.8, W * 0.032), 0, TAU);
    g.fill();
  }
  if (satcom) {
    const sx = x0 + rl * 0.24,
      r = W * 0.17;
    g.fillStyle = '#f8fafc';
    g.beginPath();
    g.arc(sx, 0, r, 0, TAU);
    g.fill();
    g.strokeStyle = '#0ea5e9';
    g.lineWidth = 0.8;
    g.stroke();
    g.fillStyle = '#cbd5e1';
    g.beginPath();
    g.arc(sx, 0, r * 0.32, 0, TAU);
    g.fill();
  }
  // 廂型車頂長，字放中段；休旅車頂短，字往前靠
  tacDeckText(
    g,
    '指揮',
    x0 + bl * (satcom ? 0.78 : look.kit === 2 ? 0.66 : 0.56),
    0,
    Math.max(5, W * (AG.suv ? 0.24 : 0.28)),
    lv >= 3 ? '#bef264' : '#f3d34a',
  );
}
/** 指揮車不會動的車身與器材 @param {any} g @param {any} V */
function tacVehCmd(g, V) {
  const { AG, L, R, W, body, hl, hw, lv, vanXh } = V;
  g.fillStyle = body;
  tacCmdPath(g, V);
  g.fill();
  g.save();
  tacCmdPath(g, V);
  g.clip();
  tacCmdHood(g, V);
  // 側面反光帶：沿車緣從車尾到前輪，樣式跟著分隊
  const side = tacVehKit(g, W, { ...V, x0: -hl + L * 0.04, bl: vanXh + hl - L * 0.02 }),
    e = AG.suv ? 0.05 : 0.012;
  side.reflect(-hw + W * e);
  side.reflect(hw - W * (e + 0.06));
  g.restore();
  tacCmdCabin(g, V);
  if (!AG.suv) tacCmdSlide(g, V);
  g.strokeStyle = lv >= 3 ? 'rgba(15,23,42,.55)' : 'rgba(0,0,0,.45)';
  g.lineWidth = lv >= 3 ? 0.95 : 0.8;
  tacCmdPath(g, V);
  g.stroke();
  tacCmdRoof(g, V);
  // 舊車漆面褪色
  if (lv === 0)
    for (const [x, y] of [
      [-0.24, -0.5],
      [0.34, 0.2],
    ])
      R(L * x, hw * y, L * 0.11, W * 0.08, 'rgba(60,40,30,.22)');
  // Lv.3 車尾高能見度反光斜紋
  if (lv >= 3)
    for (let k = 0; k < 6; k++)
      R(-hl + 0.4, hw * (k * 0.22 - 0.66), Math.max(1, L * 0.018), hw * 0.22, k % 2 ? '#bef264' : '#f8fafc');
}
