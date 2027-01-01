// 戰略地圖即時繪製、覆蓋層、小地圖與互動命中
'use strict';
let mapHeatOn = false;
function drawHeatmap(c, x0, x1, y0, y1) {
  const st = S.stats;
  if (!st) return;
  const pts = st.heat || [];
  ctx.save();
  if (pts.length) {
    const rad = Math.max(c * 4.5, 22);
    for (const p of pts) {
      if (p.x < x0 - 6 || p.x > x1 + 6 || p.y < y0 - 6 || p.y > y1 + 6) continue;
      const px = (p.x + 0.5) * c,
        py = (p.y + 0.5) * c;
      const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
      if (p.fail) {
        g.addColorStop(0, 'rgba(255,68,68,.38)');
        g.addColorStop(0.5, 'rgba(226,86,79,.16)');
        g.addColorStop(1, 'rgba(226,86,79,0)');
      } else if (p.cls === 'fire') {
        g.addColorStop(0, 'rgba(249,115,22,.28)');
        g.addColorStop(0.55, 'rgba(233,161,59,.10)');
        g.addColorStop(1, 'rgba(233,161,59,0)');
      } else if (p.cls === 'ems') {
        g.addColorStop(0, 'rgba(93,202,165,.24)');
        g.addColorStop(0.55, 'rgba(93,202,165,.08)');
        g.addColorStop(1, 'rgba(93,202,165,0)');
      } else {
        g.addColorStop(0, 'rgba(233,161,59,.24)');
        g.addColorStop(0.55, 'rgba(233,161,59,.08)');
        g.addColorStop(1, 'rgba(233,161,59,0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, TAU);
      ctx.fill();
      if (p.fail) {
        ctx.strokeStyle = 'rgba(255,90,90,.65)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(4, c * 0.7), 0, TAU);
        ctx.stroke();
      }
    }
  }
  // 縮小時於高負荷分隊旁顯示出勤次數徽章，輔助增車／設站評估
  if (c < MAP_LOD_MID && st.st) {
    let sum = 0,
      cnt = 0;
    for (let i = 0; i < S.nst; i++) {
      const r = st.st[i];
      if (r && r.disp) {
        sum += r.disp;
        cnt++;
      }
    }
    const avg = cnt ? sum / cnt : 0;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 ' + Math.max(9, Math.min(11, c * 0.5)) + 'px ' + FONT;
    for (let i = 0; i < S.nst; i++) {
      const r = st.st[i];
      if (!r || !r.disp) continue;
      const s = SPOT[i],
        busy = r.disp >= Math.max(6, avg * 1.35);
      const bx = (s.p[0] + 0.5) * c,
        by = s.p[1] * c - Math.max(8, c * 0.45);
      const lb = (busy ? '🔥' : '') + r.disp + '次';
      const tw = ctx.measureText(lb).width + 8;
      ctx.fillStyle = busy ? 'rgba(180,83,9,.92)' : 'rgba(28,36,48,.86)';
      rr(bx - tw / 2, by - 7, tw, 14, 4);
      ctx.fill();
      ctx.fillStyle = busy ? '#fff4d6' : '#cbd5e1';
      ctx.fillText(lb, bx, by);
    }
  }
  ctx.restore();
}
// 行駛中的勤務狀態（出勤、公務、返隊、送醫、後送、補水）：開頭燈
const MAP_MOVING_ST = new Set(['go', 'dgo', 'back', 'hosp', 'tx', 'fill']);
// 開警示燈的狀態：與路況系統的鳴笛車一致（出勤、送醫、後送）加上現場作業；返隊、公務、補水途中不開
const MAP_LIGHT_ST = new Set(['go', 'hosp', 'tx', 'work']);
// 依所在道路真實幾何與標線計算右側車道中心偏移（公尺，垂直於行進方向右側）
// 考量行進方向前後格，避免直行穿越寬幹道交會口時被橫交路寬拉偏而左右彈跳
function mapLaneOffsetM(x, y, u, hdOverride) {
  const rx = Math.max(0, Math.min(N - 1, Math.round(x))),
    ry = Math.max(0, Math.min(N - 1, Math.round(y)));
  const k = K(rx, ry);
  if (!RD[k] && !HWL[k]) return 0;
  if (!RD[k] && TR[k] === 1) return 0;
  const onHw = Boolean((u && u.path && u.path[0] && u.path[0][2]) || (isHW(k) && !surf(k)));
  if (onHw) {
    const g = HG[k] || RGK.HWE;
    const w = g === RGK.EXP ? 0.74 : g === RGK.HWG ? 0.86 : 0.88;
    // 國道／快速道路：虛線在 ±0.17w、護欄在 ±0.46w，鳴笛車走偏內側、一般車走外側，均完全落於右側車道標線內
    const laneFrac = u && MAP_LIGHT_ST.has(u.st) ? 0.27 : 0.35;
    return laneFrac * w * MAP_SIG_CELL_M;
  }
  let s = sty(k);
  if (!s || !s.cl || s.cl === 't') return 0; // 產業道路、窄巷、匝道、滑行道居中行駛
  // 路口判斷：若車輛沿某軸線直行穿過較寬的橫交幹道，沿用本向道路寬度避免路口瞬間橫移
  const hd = hdOverride !== undefined ? hdOverride : u && u.hd ? u.hd : 0;
  const ax = Math.abs(Math.cos(hd)) >= Math.abs(Math.sin(hd)) ? (Math.cos(hd) >= 0 ? 1 : -1) : 0;
  const ay = ax === 0 ? (Math.sin(hd) >= 0 ? 1 : -1) : 0;
  const inB = (a, b) => a >= 0 && b >= 0 && a < N && b < N;
  const hasCross =
    (inB(rx - ay, ry + ax) && surf(K(rx - ay, ry + ax))) || (inB(rx + ay, ry - ax) && surf(K(rx + ay, ry - ax)));
  if (hasCross) {
    const sb = inB(rx - ax, ry - ay) && surf(K(rx - ax, ry - ay)) ? sty(K(rx - ax, ry - ay)) : null;
    const sf = inB(rx + ax, ry + ay) && surf(K(rx + ax, ry + ay)) ? sty(K(rx + ax, ry + ay)) : null;
    if (sb && sf && sb.w < s.w && sf.w < s.w) {
      s = sb.w >= sf.w ? sb : sf;
      if (!s.cl || s.cl === 't') return 0;
    }
  }
  const hwM = s.w * (MAP_SIG_CELL_M / 2);
  const edgeM = hwM - (s.eg || 0);
  if (s.ln && s.ln.length) {
    // 四線道（CITY_MAIN / PROV）：與 map-bg.js 車道箭頭公式完全一致
    const inner = s.ln[0] / 2;
    const outer = (s.ln[0] + edgeM) / 2;
    return u && MAP_LIGHT_ST.has(u.st) ? inner : outer;
  }
  // 雙線道（CNTY / CITY / TWN）：單向右側車道中心
  return Math.max(0, edgeM / 2);
}
// 僅供畫面繪製用的平滑姿態快取（不修改 S.units 模擬狀態，完全不影響確定性與存檔）
const _MAP_VEH_VIS = new Map();
function mapLaneOffsetAt(gx, gy, u, hd, useLane) {
  if (!useLane || !MAP_MOVING_ST.has(u.st) || u.ox || u.oy) return 0;
  return mapLaneOffsetM(gx, gy, u, hd) / MAP_SIG_CELL_M;
}
/** 計算雙車道轉角二次貝茲過彎圓角（右轉緊貼內側、左轉平滑大弧，車頭嚴格貼合切線方向） */
function mapEvalCornerArc(arc, t, useLane) {
  const { p1, d1, d2, R } = arc;
  const off1 = useLane ? arc.off1 : 0;
  const off2 = useLane ? arc.off2 : 0;
  // 台灣靠右行駛：行進方向右側法向量為 (-dy, dx)
  const n1x = -d1[1],
    n1y = d1[0];
  const n2x = -d2[1],
    n2y = d2[0];
  const ax = p1[0] - d1[0] * R + n1x * off1;
  const ay = p1[1] - d1[1] * R + n1y * off1;
  const bx = p1[0] + d2[0] * R + n2x * off2;
  const by = p1[1] + d2[1] * R + n2y * off2;
  // 控制點 C 為入彎車道中心線與出彎車道中心線的交點（夾過大偏移防銳角外衝）
  const det = d1[0] * d2[1] - d1[1] * d2[0];
  let cx = p1[0] + (n1x * off1 + n2x * off2) * 0.5;
  let cy = p1[1] + (n1y * off1 + n2y * off2) * 0.5;
  if (Math.abs(det) > 0.15) {
    const s = ((bx - ax) * d2[1] - (by - ay) * d2[0]) / det;
    const sc = Math.max(0.05, Math.min(R * 1.9, s));
    cx = ax + d1[0] * sc;
    cy = ay + d1[1] * sc;
  }
  const omt = 1 - t;
  const wx = omt * omt * ax + 2 * omt * t * cx + t * t * bx;
  const wy = omt * omt * ay + 2 * omt * t * cy + t * t * by;
  const tx = 2 * omt * (cx - ax) + 2 * t * (bx - cx);
  const ty = 2 * omt * (cy - ay) + 2 * t * (by - cy);
  const hd = Math.hypot(tx, ty) > 1e-4 ? Math.atan2(ty, tx) : Math.atan2(d2[1], d2[0]);
  return { wx, wy, hd };
}
function mapLookaheadHd(u) {
  const baseHd = u.hd || 0;
  if (!MAP_MOVING_ST.has(u.st) || !u.path || !u.path.length) return baseHd;
  let px = u.x,
    py = u.y,
    rem = 0.72;
  for (let i = 0; i < u.path.length && rem > 0; i++) {
    const pt = u.path[i];
    const dx = pt[0] - px,
      dy = pt[1] - py,
      d = Math.hypot(dx, dy);
    if (d <= 1e-4) continue;
    if (d >= rem) {
      const lx = px + (dx / d) * rem,
        ly = py + (dy / d) * rem;
      const tdx = lx - u.x,
        tdy = ly - u.y;
      return Math.hypot(tdx, tdy) > 1e-4 ? Math.atan2(tdy, tdx) : baseHd;
    }
    px = pt[0];
    py = pt[1];
    rem -= d;
  }
  const tdx = px - u.x,
    tdy = py - u.y;
  return Math.hypot(tdx, tdy) > 1e-4 ? Math.atan2(tdy, tdx) : baseHd;
}
/** 正在拖著這台艇走的車；沒有被拖著走回傳 null @param {any} u */
function mapTowOf(u) {
  const t = u.towBy && MAP_MOVING_ST.has(u.st) ? findUnit(u.towBy) : null;
  return t && t.st === u.st && t.inc === u.inc ? t : null;
}
/**
 * 被拖著走的艇：像拖車架一樣跟在拖車畫出來的位置後面，由拖車拉著轉向。
 * 不能自己照格子定位：拖車在高速公路上貼著平滑曲線走，艇若跟著一格一格的走向就會前後左右跳
 * @param {any} u @param {any} tow @param {number} c
 */
function mapTowedVisual(u, tow, c) {
  const a = mapUnitVisual(tow, c),
    ax = a.cx / c - 0.5,
    ay = a.cy / c - 0.5,
    // 兩車中心的距離（格）：車尾接艇頭；低倍率是圖示，只錯開一點
    D = c >= MAP_LOD_MID ? (gateRoadDim(tow, c)[0] + gateRoadDim(u, c)[0]) / 2 / c + 0.03 : 0.35,
    v = _MAP_VEH_VIS.get(u.id);
  let hd = a.hd,
    r = D;
  if (v && v.tow === tow.id && S.t >= v.t && S.t - v.t <= 1.5) {
    const dx = ax - v.x - v.ox,
      dy = ay - v.y - v.oy,
      d = Math.hypot(dx, dy);
    if (d > 1e-4 && d < 2.5) {
      hd = Math.atan2(dy, dx);
      // 只拉不推：拖車匯入曲線時稍微後退，艇留在原地等它往前
      r = Math.min(D, Math.max(D - 0.2, d));
    }
  }
  const x = ax - Math.cos(hd) * r,
    y = ay - Math.sin(hd) * r;
  _MAP_VEH_VIS.set(u.id, {
    ox: x - u.x,
    oy: y - u.y,
    hd,
    t: S.t,
    x: u.x,
    y: u.y,
    arc: null,
    hw: false,
    out: false,
    lane: -1,
    ex: 0,
    ey: 0,
    tow: tow.id,
  });
  return { cx: (x + 0.5) * c, cy: (y + 0.5) * c, hd };
}
// 計算車輛平滑繪製座標與車頭角（轉角採車道對齊貝茲圓弧過彎，直線精準貼合車道，無瞬間彈跳與側滑）
function mapUnitVisual(u, c) {
  const tow = mapTowOf(u);
  if (tow) return mapTowedVisual(u, tow, c);
  const now = S.t;
  const moving = MAP_MOVING_ST.has(u.st) && !u.ox && !u.oy;
  const useLane = c >= MAP_LOD_ALIGN || Boolean(u.ox || u.oy);
  let vis = _MAP_VEH_VIS.get(u.id);
  const reset = !vis || now < vis.t || now - vis.t > 1.5 || Math.hypot(u.x - vis.x, u.y - vis.y) > 2.5;
  if (reset) {
    vis = {
      ox: u.ox || 0,
      oy: u.oy || 0,
      hd: u.hd || 0,
      t: now,
      x: u.x,
      y: u.y,
      arc: null,
      hw: false,
      out: false,
      lane: -1,
      ex: 0,
      ey: 0,
    };
    _MAP_VEH_VIS.set(u.id, vis);
  }

  // 高速公路與平面道路的轉角都畫成連續曲線：位置與車頭跟著曲線走，不另外算過彎弧
  const hw = moving ? hwPose(u) || turnPose(u) : null;
  // 偵測即將進入或剛通過的轉角並維護過彎貝茲弧
  const p0 = u.path && u.path.length >= 1 ? u.path[0] : null;
  const p1 = u.path && u.path.length >= 2 ? u.path[1] : null;
  if (hw) vis.arc = null;
  else if (moving && p0 && p1) {
    const d1x0 = p0[0] - u.x,
      d1y0 = p0[1] - u.y,
      l1 = Math.hypot(d1x0, d1y0);
    const d2x0 = p1[0] - p0[0],
      d2y0 = p1[1] - p0[1],
      l2 = Math.hypot(d2x0, d2y0);
    if (l1 > 0.02 && l2 > 0.02) {
      const d1x = d1x0 / l1,
        d1y = d1y0 / l1;
      const d2x = d2x0 / l2,
        d2y = d2y0 / l2;
      const cross = d1x * d2y - d1y * d2x;
      if (Math.abs(cross) > 0.15) {
        const hd1 = Math.atan2(d1y, d1x),
          hd2 = Math.atan2(d2y, d2x);
        const R = Math.min(0.44, Math.max(0.24, Math.min(l2, 1) * 0.44));
        if (!vis.arc || vis.arc.p1[0] !== p0[0] || vis.arc.p1[1] !== p0[1]) {
          vis.arc = {
            p1: [p0[0], p0[1]],
            d1: [d1x, d1y],
            d2: [d2x, d2y],
            R,
            off1: mapLaneOffsetAt(p0[0] - d1x, p0[1] - d1y, u, hd1, true),
            off2: mapLaneOffsetAt(p0[0] + d2x, p0[1] + d2y, u, hd2, true),
          };
        }
      }
    }
  } else if (!moving) {
    vis.arc = null;
  }

  let thd = u.hd || 0;
  let tox = u.ox || 0,
    toy = u.oy || 0;
  let inTurn = false;

  if (moving && vis.arc) {
    const { p1: cp, d2, R } = vis.arc;
    const vx = u.x - cp[0],
      vy = u.y - cp[1];
    const distC = Math.hypot(vx, vy);
    const onEnter = p0 && p0[0] === cp[0] && p0[1] === cp[1];
    const alongExit = vx * d2[0] + vy * d2[1];
    const perpExit = Math.abs(vx * -d2[1] + vy * d2[0]);
    if (onEnter && distC <= R) {
      const t = 0.5 * (1 - distC / R);
      const ev = mapEvalCornerArc(vis.arc, t, useLane);
      tox = ev.wx - u.x;
      toy = ev.wy - u.y;
      thd = ev.hd;
      inTurn = true;
    } else if (!onEnter && alongExit >= -0.05 && alongExit <= R && perpExit <= 0.35) {
      const t = Math.min(1, 0.5 * (1 + Math.max(0, alongExit) / R));
      const ev = mapEvalCornerArc(vis.arc, t, useLane);
      tox = ev.wx - u.x;
      toy = ev.wy - u.y;
      thd = ev.hd;
      inTurn = true;
    } else if (!onEnter && (alongExit > R || distC > R + 0.5)) {
      vis.arc = null;
    }
  }

  // 上下高速公路時的落差隨行駛距離慢慢收掉，停著的車不會自己滑動
  const near = Math.exp(-Math.hypot(u.x - vis.x, u.y - vis.y) * 0.7);
  if (hw) {
    // 路線一格一格轉折、曲線是平滑的，兩者的差距隨時在變：直接貼著曲線走
    const offC = mapLaneOffsetAt(u.x, u.y, u, hw.hd, useLane);
    if (reset || vis.lane < 0) vis.lane = offC;
    vis.lane += (offC - vis.lane) * (1 - near);
    thd = hw.hd;
    tox = hw.x - u.x - Math.sin(thd) * vis.lane;
    toy = hw.y - u.y + Math.cos(thd) * vis.lane;
    if (!vis.hw) {
      vis.hw = true;
      vis.ex = reset ? 0 : vis.x + vis.ox - u.x - tox;
      vis.ey = reset ? 0 : vis.y + vis.oy - u.y - toy;
    }
    vis.ex *= near;
    vis.ey *= near;
    tox += vis.ex;
    toy += vis.ey;
  } else if (!inTurn) {
    thd = moving ? (u.hd !== undefined ? u.hd : mapLookaheadHd(u)) : u.hd || 0;
    if (moving) {
      const offC = mapLaneOffsetAt(u.x, u.y, u, thd, useLane);
      if (offC > 0) {
        tox = -Math.sin(thd) * offC;
        toy = Math.cos(thd) * offC;
      }
    }
  }

  if (!hw) {
    if (vis.hw) vis.out = true;
    if (Math.hypot(tox - vis.ox, toy - vis.oy) < 0.06) vis.out = false;
    vis.hw = false;
    vis.lane = -1;
  }
  if (reset) {
    vis.ox = tox;
    vis.oy = toy;
    vis.hd = thd;
  } else {
    const dt = now - vis.t;
    if (dt > 0) {
      const da = Math.atan2(Math.sin(thd - vis.hd), Math.cos(thd - vis.hd));
      vis.hd += da * (1 - Math.exp(-dt * (inTurn ? 15 : 10)));
      const aOff = hw ? 1 : vis.out ? 1 - near : 1 - Math.exp(-dt * (inTurn ? 13 : 6));
      vis.ox += (tox - vis.ox) * aOff;
      vis.oy += (toy - vis.oy) * aOff;
      vis.t = now;
      vis.x = u.x;
      vis.y = u.y;
    }
  }
  return { cx: (u.x + 0.5 + vis.ox) * c, cy: (u.y + 0.5 + vis.oy) * c, hd: vis.hd };
}
// 計算車輛於戰略地圖畫布的實際中心座標（含停車偏移或右側車道對齊）
function mapUnitPos(u, c) {
  const v = mapUnitVisual(u, c);
  return [v.cx, v.cy];
}
// CAD 圖標配色（固定三類）：救護相關＝紅條/白底、救助相關＝紅條/黃底、其他＝黃條/紅底
const MAP_CAD_RESCUE = new Set(['71', '搜', '艇']);
function mapCadPalette(code) {
  if (isAmbCode(code) || code === '99') {
    return { bg: '#f4f6f8', bar: '#d92d20', fg: '#111418' };
  }
  if (MAP_CAD_RESCUE.has(code)) {
    return { bg: '#f5c438', bar: '#d92d20', fg: '#14120e' };
  }
  return { bg: '#d92d20', bar: '#f5c438', fg: '#ffffff' };
}
// 次次放大（低倍率）：固定水平橫向 CAD 圖標＋呼號數字代碼（不隨車頭旋轉）
function mapVehCadIcon(g, u, t, bw, bh, lightOn) {
  const pal = mapCadPalette(u.code);
  const rad = Math.max(2, bh * 0.22);
  const x0 = -bw / 2,
    y0 = -bh / 2;
  const barW = Math.max(2.6, bw * 0.2);
  g.fillStyle = 'rgba(0,0,0,.52)';
  rr(x0 + 0.8, y0 + 1, bw, bh, rad);
  g.fill();
  g.fillStyle = pal.bg;
  rr(x0, y0, bw, bh, rad);
  g.fill();
  // 左側識別色條（救護：紅條/白底、救助：紅條/黃底、其他：黃條/紅底）
  g.save();
  rr(x0, y0, bw, bh, rad);
  g.clip();
  g.fillStyle = pal.bar;
  g.fillRect(x0, y0, barW, bh);
  g.restore();
  g.strokeStyle = 'rgba(12,14,18,.88)';
  g.lineWidth = 1;
  rr(x0, y0, bw, bh, rad);
  g.stroke();
  // 呼號數字／代碼居中顯示於色條右側區域
  g.fillStyle = pal.fg;
  g.font = '700 ' + Math.max(8, Math.min(11, bh * 0.72)) + 'px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(u.code, barW * 0.45, 0.5);
  // 警示燈閃爍點（右上角）
  if (lightOn) {
    const fl = ((t * 6) | 0) % 2;
    g.fillStyle = fl ? '#ff3b30' : '#3b82f6';
    g.beginPath();
    g.arc(bw / 2 - 2.2, -bh / 2 + 2.2, Math.max(1.8, bh * 0.16), 0, TAU);
    g.fill();
  }
}
// 次放大（中倍率）：簡化俯視車輛造型（依 u.hd 面朝方向，尺寸固定清晰不壓縮到車道寬）
function mapVehSimple(g, u, t, L, W, mv, lightOn, afloat) {
  const col = (CODE[u.code] && CODE[u.code].col) || '#e2564f';
  const st = TAC_VSTYLE[u.code] || 'pump';
  const hl = L / 2,
    hw = W / 2;
  if (afloat || st === 'boat') {
    ribBoat(g, L, { crew: afloat ? 3 : 0, sp: afloat && mv ? 0.8 : 0, T: t, dry: afloat ? 0 : 1 });
    if (lightOn) {
      g.fillStyle = ((t * 6) | 0) % 2 ? '#ff2d26' : '#3b82f6';
      g.beginPath();
      g.arc(hl * 0.15, 0, Math.max(1.6, W * 0.18), 0, TAU);
      g.fill();
    }
    return;
  }
  const rad = Math.max(1.8, W * 0.22);
  // 地面微影
  g.fillStyle = 'rgba(0,0,0,.42)';
  rr(-hl + 1, -hw + 1.2, L, W, rad);
  g.fill();
  // 行駛頭燈短光束（強化車頭方向辨識）
  if (mv) {
    g.fillStyle = 'rgba(255,244,196,.26)';
    g.beginPath();
    g.moveTo(hl, -hw * 0.65);
    g.lineTo(hl + L * 0.34, -hw * 1.05);
    g.lineTo(hl + L * 0.34, hw * 1.05);
    g.lineTo(hl, hw * 0.65);
    g.closePath();
    g.fill();
  }
  // 車身底色（救護白車紅帶，其餘用車種主色）
  const isAmbV = st === 'amb' || st === 'bus';
  g.fillStyle = isAmbV ? '#eef2f6' : col;
  rr(-hl, -hw, L, W, rad);
  g.fill();
  g.strokeStyle = 'rgba(10,12,16,.82)';
  g.lineWidth = 1;
  rr(-hl, -hw, L, W, rad);
  g.stroke();
  // 前擋風玻璃（固定在車頭 +x 側，一眼看出面朝方向）
  const wsX = hl * 0.34,
    wsW = Math.max(2.4, L * 0.18);
  g.fillStyle = '#182230';
  g.fillRect(wsX, -hw * 0.78, wsW, W * 0.78);
  // 車頭白燈點
  g.fillStyle = '#fff5cc';
  g.fillRect(hl - 1.4, -hw * 0.74, 1.4, Math.max(1.5, W * 0.22));
  g.fillRect(hl - 1.4, hw * 0.52, 1.4, Math.max(1.5, W * 0.22));
  // 車種簡化辨識細節
  if (isAmbV) {
    g.fillStyle = '#dc2626';
    g.fillRect(-hl + 1.2, -hw * 0.88, L * 0.64, Math.max(1.2, W * 0.14));
    g.fillRect(-hl + 1.2, hw * 0.74, L * 0.64, Math.max(1.2, W * 0.14));
    const cx2 = -hl * 0.22,
      cs = Math.max(2.4, W * 0.28);
    g.fillRect(cx2 - cs * 0.25, -cs * 0.8, cs * 0.5, cs * 1.6);
    g.fillRect(cx2 - cs * 0.8, -cs * 0.25, cs * 1.6, cs * 0.5);
  } else if (st === 'aerial' || st === 'platform') {
    g.fillStyle = '#d4d8de';
    g.fillRect(-hl * 0.85, -hw * 0.28, L * 0.72, W * 0.28);
    g.fillStyle = '#64748b';
    g.fillRect(-hl * 0.75, -hw * 0.12, L * 0.56, W * 0.12);
  } else if (st === 'tank') {
    g.fillStyle = 'rgba(15,23,42,.38)';
    rr(-hl * 0.85, -hw * 0.7, L * 0.58, W * 0.7, 1.5);
    g.fill();
  } else if (st === 'rescue') {
    g.fillStyle = '#facc15';
    g.fillRect(-hl * 0.78, -hw * 0.86, L * 0.5, Math.max(1.2, W * 0.14));
    g.fillRect(-hl * 0.78, hw * 0.72, L * 0.5, Math.max(1.2, W * 0.14));
  } else if (st === 'cmd') {
    g.fillStyle = '#f8fafc';
    g.fillRect(-hl * 0.65, -hw * 0.55, L * 0.42, W * 0.55);
  } else if (st === 'hazmat') {
    g.fillStyle = '#facc15';
    g.fillRect(-hl * 0.6, -hw * 0.5, L * 0.36, W * 0.5);
  } else {
    g.fillStyle = 'rgba(255,255,255,.26)';
    g.fillRect(-hl * 0.72, -hw * 0.68, L * 0.46, W * 0.68);
  }
  // 車頂警示燈條：與戰術畫面相同的閃爍序列（依燈具等級；爆閃加入白光）
  if (lightOn) {
    const lx = wsX - Math.max(1.6, L * 0.09);
    const lp = mapLightPat(u, st, performance.now() / 1000 + u.id * 0.37);
    const sw = Math.max(1.8, L * 0.08),
      sh = (hw * 0.68) / lp.n;
    for (let k = 0; k < lp.n; k++) {
      g.fillStyle = lp.L[k] ? lp.col[k] : '#5b1414';
      g.fillRect(lx, -hw * 0.04 - (k + 1) * sh, sw, sh);
      g.fillStyle = lp.R[k] ? lp.col[k] : '#5b1414';
      g.fillRect(lx, hw * 0.04 + k * sh, sw, sh);
    }
  }
}
/** 戰略地圖車輛的車頂燈號（沿用戰術畫面 tacLightPat；舊式旋轉燈以左右交替表示） */
function mapLightPat(u, st, t) {
  const lv = tacVehLv(u);
  const cfg = u.cfg && u.cfg.body ? u.cfg.body : null;
  const strobe = !!((u.vstats && u.vstats.strobe) || (cfg && cfg.light === 'strobe'));
  if (lv === 0 && !strobe) {
    const on = (t * 2.2) % 1 < 0.5;
    return { n: 1, L: [on], R: [!on], col: ['#ff2d26'] };
  }
  return tacLightPat(st === 'amb' || st === 'bus', lv, strobe, t, vehFlashMode(u));
}
/** 已派遣但仍在自家分隊整裝倒數（尚未駛出車庫） @param {Unit} u */
function mapInGarage(u) {
  const sp = u.st === 'go' && u.turn > 0 ? SPOT[u.si] : null;
  return !!(sp && sp.x && Math.abs(u.x - sp.x[0]) + Math.abs(u.y - sp.x[1]) < 1.5);
}
