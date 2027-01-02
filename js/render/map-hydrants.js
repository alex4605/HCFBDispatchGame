// 戰略地圖消防栓：分地上式與地下式（依位置決定，不存檔、不影響模擬）
// - 地下式：市區幹道常見，鑄鐵圓蓋埋在車道邊，周圍黃色「消防栓」標線框與紅色禁停線
// - 地上式：郊區、工業區、鄉間常見，人行道邊的紅色立式栓體，兩側出水口
// 遠看是小圓點（地上式實心、地下式空心環）；每格 34 像素以上畫俯視細節，位置靠路緣
const MAP_HYD_CELL_M = 20;

// 位置雜湊（0～1），只用格座標，與模擬亂數無關
function mapHydHash(x, y, s) {
  let h = (x * 73856093) ^ (y * 19349663) ^ (s * 83492791);
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// 'u'：地下式；'a'：地上式
function mapHydType(x, y) {
  const k = K(x, y);
  if (RG[k] === RGK.TWY) return 'u'; // 滑行道旁不能有突出物
  if (TR[k] === 7) return mapHydHash(x, y, 1) < 0.25 ? 'u' : 'a'; // 工業區多地上式
  if (inCity(x, y)) return mapHydHash(x, y, 1) < 0.75 ? 'u' : 'a';
  return mapHydHash(x, y, 1) < 0.3 ? 'u' : 'a';
}
// 消防栓所在路段：路寬方向與擺放的路緣側（回傳路中心到路緣的偏移向量，單位：格）
function mapHydCurb(x, y) {
  const k = K(x, y);
  if (!RD[k]) return null;
  if (RG[k] === RGK.TWY) return twyHydCurb(x, y);
  const road = (a, b) => a >= 0 && b >= 0 && a < N && b < N && RD[K(a, b)];
  const ew = road(x - 1, y) || road(x + 1, y),
    ns = road(x, y - 1) || road(x, y + 1);
  const hw = sty(k).w / 2;
  const side = mapHydHash(x, y, 2) < 0.5 ? -1 : 1;
  const along = (mapHydHash(x, y, 3) - 0.5) * 0.5; // 沿路方向錯開，不都在格中央
  // 東西向道路：栓在南北兩側路緣；南北向（或路口）則在東西兩側
  if (ew && !ns) return { nx: 0, ny: side, ax: 1, ay: 0, hw, along };
  return { nx: side, ny: 0, ax: 0, ay: 1, hw, along };
}

// 案件正在使用這支消防栓（接管中或已接管）
const mapHydInUse = (inc) => !!(wspHookAt(inc) && (inc.hooked || inc.hook > 0));
// 地下式立管頭半長（像素）：立管頂部 T 形分水頭兩端各一個 65 mm 出水口
const mapHydPipeHL = (s) => Math.max(2.4, 0.55 * s);
// 出水口位置（像素）：地上式為栓體兩側；地下式使用中為立管兩端出水口，未使用時為鑄鐵蓋中心
function mapHydOuts(ty, ox, oy, ang, s, use) {
  const ca = Math.cos(ang),
    sa = Math.sin(ang);
  if (ty === 'a') {
    const d = Math.max(1.8, 0.4 * s) * 1.95;
    return [
      [ox + ca * d, oy + sa * d],
      [ox - ca * d, oy - sa * d],
    ];
  }
  const cx = ox - ca * Math.max(5, 1.8 * s) * 0.18, // 蓋（栓口）中心
    cy = oy - sa * Math.max(5, 1.8 * s) * 0.18;
  if (!use) return [[cx, cy]];
  const d = mapHydPipeHL(s);
  return [
    [cx + ca * d, cy + sa * d],
    [cx - ca * d, cy - sa * d],
  ];
}
// 最靠近目標點的出水口（水帶由這裡接出）
function mapHydPickOut(outs, tx, ty) {
  let best = outs[0];
  for (const o of outs) if (Math.hypot(o[0] - tx, o[1] - ty) < Math.hypot(best[0] - tx, best[1] - ty)) best = o;
  return best;
}
// 消防栓俯視幾何（像素，相對於所在格左上角）：栓體中心、朝向、繪製比例與可接水帶的出水口
function mapHydGeom(x, y, c, use) {
  const ty = mapHydType(x, y);
  const ppm = c / MAP_HYD_CELL_M;
  const ex = Math.max(1, Math.min(2.4, 60 / c)) * 1.6; // 實物太小，放大倍數隨縮放遞減
  const s = ppm * ex; // 繪製用每公尺像素
  const cb = mapHydCurb(x, y);
  let ox = c / 2,
    oy = c / 2,
    ang = 0,
    curb = null;
  if (cb) {
    ox += cb.ax * cb.along * c;
    oy += cb.ay * cb.along * c;
    ang = Math.atan2(cb.ay, cb.ax); // 沿路方向
    curb = [ox + cb.nx * cb.hw * c, oy + cb.ny * cb.hw * c];
    // 地上式：人行道上，距路緣約 0.6 公尺；地下式：車道邊，距路緣約 1 公尺
    const off = cb.air
      ? (cb.hw + 0.17) * c // 滑行道：道肩外的草地
      : ty === 'a'
        ? cb.hw * c + 0.6 * ppm + 0.45 * s
        : cb.hw * c - 1.5 * ppm;
    ox += cb.nx * off;
    oy += cb.ny * off;
  }
  return { ty, cb, ox, oy, ang, s, ppm, curb, use: !!use, outs: mapHydOuts(ty, ox, oy, ang, s, use) };
}
// 水帶由消防栓接出的起點折線（絕對像素）：選最靠近下一點 (tx,ty) 的出水口；
// 地上式在人行道上，水帶先下到路緣外約 1 公尺的車道
function mapHydHoseStart(G, bx, by, tx, ty) {
  const o = mapHydPickOut(
    G.outs.map((q) => [bx + q[0], by + q[1]]),
    tx,
    ty,
  );
  const pts = [o];
  if (G.ty === 'a' && G.cb)
    pts.push([
      bx + G.curb[0] + (o[0] - bx - G.ox) - G.cb.nx * G.ppm,
      by + G.curb[1] + (o[1] - by - G.oy) - G.cb.ny * G.ppm,
    ]);
  return pts;
}
// 畫一支消防栓（位置以 mapHydGeom 算好的像素座標，bx、by 為所在格左上角）
function mapHydDrawAt(ctx, G, bx, by) {
  const air = !!(G.cb && G.cb.air); // 滑行道旁沒有路緣禁停線
  if (G.curb && !air)
    mapHydCurbLine(ctx, bx + G.curb[0], by + G.curb[1], G.cb, G.ppm, G.ty === 'a' ? '#dc2626' : '#facc15');
  if (G.ty === 'a') mapHydAbove(ctx, bx + G.ox, by + G.oy, G.s, G.ang);
  else mapHydUnder(ctx, bx + G.ox, by + G.oy, G.s, G.ang, G.use, air);
}

function mapHydrantsDraw(ctx, c, m, x0, x1, y0, y1) {
  const detail = c >= 34;
  // 案件佔用中的消防栓（地下式改畫開蓋＋立管）
  const used = new Set();
  if (detail)
    for (const inc of S.inc)
      if (mapHydInUse(inc)) {
        const at = wspHookAt(inc);
        if (at) used.add(K(at[0], at[1]));
      }
  ctx.save();
  if (!detail) mapHydDots(ctx, c, m, x0, x1, y0, y1);
  else
    for (const h of S.hyd) {
      const x = h[0],
        y = h[1];
      if (x < x0 - 1 || x > x1 + 1 || y < y0 - 1 || y > y1 + 1) continue;
      // 不在道路上（訓練中心、場站內）時 mapHydGeom 回傳格中央
      hwUnder(c, x, y, x0, x1, y0, y1, () => mapHydDrawAt(ctx, mapHydGeom(x, y, c, used.has(K(x, y))), x * c, y * c));
    }
  ctx.restore();
}
/** 遠景的小圓點：地上式實心、地下式空心；同一種併成一條路徑，一次上色 */
function mapHydDots(ctx, c, m, x0, x1, y0, y1) {
  const r = Math.max(1.2, m * 0.11);
  for (const solid of [true, false]) {
    ctx.beginPath();
    for (const [x, y] of S.hyd) {
      if (x < x0 - 1 || x > x1 + 1 || y < y0 - 1 || y > y1 + 1 || (mapHydType(x, y) === 'a') !== solid) continue;
      ctx.moveTo((x + 0.5) * c + r, (y + 0.5) * c);
      ctx.arc((x + 0.5) * c, (y + 0.5) * c, r, 0, TAU);
    }
    if (solid) {
      ctx.fillStyle = C.hyd;
      ctx.fill();
    } else {
      ctx.strokeStyle = C.hyd;
      ctx.lineWidth = Math.max(1, r * 0.55);
      ctx.stroke();
    }
  }
}
// 路緣禁停標線：沿路緣前後各 5 公尺
function mapHydCurbLine(ctx, px, py, cb, ppm, col) {
  const L = 5 * ppm,
    w = Math.max(1, 0.25 * ppm);
  ctx.fillStyle = col;
  if (cb.ax) ctx.fillRect(px - L, py - w / 2, L * 2, w);
  else ctx.fillRect(px - w / 2, py - L, w, L * 2);
}
// 地上式：紅色立式栓體（Ø0.35 m）、圓頂蓋、左右兩個 65 mm 出水口（沿路方向）與栓帽
function mapHydAbove(ctx, x, y, s, ang) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const r = Math.max(1.8, 0.4 * s); // 實物 Ø0.35 m，放大以便辨識
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath();
  ctx.arc(r * 0.35, r * 0.35, r * 1.05, 0, TAU);
  ctx.fill();
  // 出水口
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(-r * 1.75, -r * 0.32, r * 3.5, r * 0.64);
  ctx.fillStyle = '#d4d4d8';
  ctx.fillRect(-r * 1.95, -r * 0.36, r * 0.32, r * 0.72);
  ctx.fillRect(r * 1.63, -r * 0.36, r * 0.32, r * 0.72);
  // 栓體與頂蓋
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  const gd = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r * 0.8);
  gd.addColorStop(0, '#fca5a5');
  gd.addColorStop(1, '#b91c1c');
  ctx.fillStyle = gd;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.68, 0, TAU);
  ctx.fill();
  // 頂部五角操作帽
  ctx.fillStyle = '#7f1d1d';
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU - Math.PI / 2;
    ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * 0.26, Math.sin(a) * r * 0.26);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
// 地下式：黃色標線框（約 1.6 × 1.0 m，框內「栓」字樣）＋鑄鐵圓蓋（Ø0.6 m，格紋）
// use（使用中）：圓蓋掀開擱在框外，栓口插上立管——立管頂部 T 形分水頭（兩端 65 mm 出水口＋黃銅接頭）與開關手輪
// air（滑行道旁）：沒有路面標線框，改成草地上的混凝土座
function mapHydUnder(ctx, x, y, s, ang, use, air = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const bw = Math.max(5, 1.8 * s),
    bh = Math.max(3.4, 1.1 * s);
  if (air) {
    ctx.fillStyle = '#8b8e8c';
    ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
    ctx.fillStyle = '#b91c1c'; // 紅色邊條：遠看認得出是消防栓
    ctx.fillRect(bw / 2 - bw * 0.16, -bh / 2, bw * 0.16, bh);
  } else {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(1, 0.12 * s);
    ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
  }
  const r = Math.max(1.5, 0.3 * s),
    hx = -bw * 0.18; // 栓口中心
  if (use) {
    // 掀開的圓蓋擱在框外（沿路方向另一端）
    mapHydLid(ctx, bw / 2 + r * 1.2, 0, r);
    // 栓室開口
    ctx.fillStyle = '#0b0b0c';
    ctx.beginPath();
    ctx.arc(hx, 0, r * 0.9, 0, TAU);
    ctx.fill();
    // 立管頭：T 形分水管（沿路方向）
    const hl = mapHydPipeHL(s),
      pw = Math.max(0.9, 0.16 * s);
    ctx.fillStyle = 'rgba(0,0,0,.4)';
    ctx.fillRect(hx - hl + pw * 0.6, -pw / 2 + pw * 0.6, hl * 2, pw);
    ctx.fillStyle = '#b8bcc2';
    ctx.fillRect(hx - hl, -pw / 2, hl * 2, pw);
    ctx.fillStyle = '#d6ae4a'; // 兩端黃銅快速接頭
    for (const e of [-1, 1]) ctx.fillRect(hx + e * hl - (e > 0 ? pw * 0.9 : 0), -pw * 0.75, pw * 0.9, pw * 1.5);
    // 立管本體（俯視為圓）與頂部開關手輪
    ctx.fillStyle = '#8f949b';
    ctx.beginPath();
    ctx.arc(hx, 0, pw * 1.1, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = Math.max(0.6, pw * 0.35);
    ctx.beginPath();
    ctx.arc(hx, 0, pw * 1.7, 0, TAU);
    ctx.moveTo(hx - pw * 1.7, 0);
    ctx.lineTo(hx + pw * 1.7, 0);
    ctx.moveTo(hx, -pw * 1.7);
    ctx.lineTo(hx, pw * 1.7);
    ctx.stroke();
  } else mapHydLid(ctx, hx, 0, r);
  // 字樣（夠大才寫）
  if (bh >= 9 && !air) {
    ctx.fillStyle = '#facc15';
    ctx.font = '700 ' + Math.max(6, bh * 0.36) + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.save();
    ctx.translate(bw * 0.2, 0);
    ctx.rotate(-ang); // 字樣保持正向
    ctx.fillText('栓', 0, 0);
    ctx.restore();
  }
  ctx.restore();
}
// 鑄鐵圓蓋（格紋）
function mapHydLid(ctx, x, y, r) {
  ctx.fillStyle = '#3f3f46';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#71717a';
  ctx.lineWidth = Math.max(0.6, r * 0.14);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.82, 0, TAU);
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.72, 0, TAU);
  ctx.clip();
  ctx.strokeStyle = 'rgba(161,161,170,.6)';
  ctx.lineWidth = Math.max(0.4, r * 0.08);
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * r * 0.28, y - r);
    ctx.lineTo(x + i * r * 0.28, y + r);
    ctx.stroke();
  }
  ctx.restore();
}
