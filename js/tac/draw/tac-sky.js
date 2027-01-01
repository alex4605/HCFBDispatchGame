// 戰術現場的夜晚與雨天：室外變暗，由路燈、車頭燈、警示燈、窗內燈光與火光照亮；雨天有雨絲、漣漪與濕地反光
// 只負責畫面：天色與雨勢沿用大地圖（dayNF、sirenWx、skyBolt），不用 rng()、不改遊戲狀態；室內不受影響
'use strict';
/** 發光圓點 @param {number} a 透明度 @param {number} [ry] 直向半徑（濕地倒影拉長用） */
function tacSkyGlow(g, rgb, x, y, r, a, ry) {
  if (a < 0.01) return;
  const h = ry || r;
  g.globalAlpha = Math.min(1, a);
  g.drawImage(skySpr(rgb, 0.7), x - r, y - h, r * 2, h * 2);
}
/** 夜色與雨天的陰暗：蓋在這一塊上 @param {number} n 全黑時的濃度 @param {number} d 白天下大雨時的濃度 */
function tacSkyDim(g, n, d, x, y, w, h) {
  const nf = dayNF(),
    wx = sirenWx();
  g.fillStyle = 'rgba(3,7,18,' + (n * nf + d * (wx ? wx.rain : 0) * (1 - nf)).toFixed(3) + ')';
  g.fillRect(x, y, w, h);
}
/** 一盞燈：地上的光暈、燈頭；雨中多一圈被雨霧散開的光與濕地倒影 */
function tacSkyLamp(g, x, y, r, a) {
  const nf = dayNF();
  tacSkyGlow(g, '255,190,110', x, y, r, a * nf);
  tacSkyGlow(g, '255,236,200', x, y, r * 0.1, nf);
  const wx = sirenWx();
  if (!wx) return;
  tacSkyGlow(g, '255,206,150', x, y, r * 0.42, 0.4 * wx.rain * nf);
  tacSkyGlow(g, '255,200,130', x, y + r * 0.35, r * 0.11, 0.55 * nf, r * 0.55);
}
/** 只留室外：扣掉建物內部；露天場區與屋頂整片都算室外 */
function tacSkyClip(g, B, G, vf) {
  const v = tacVr();
  g.beginPath();
  g.rect(v.x, v.y, v.w, v.h);
  if (!B.out && vf < B.F) g.rect(G.bx, G.by, G.bw, G.bh);
  g.clip('evenodd');
}
/** 這輛車的警示燈此刻多亮（熄燈狀態為 0） @param {number | string} id */
function tacSkyLampK(id) {
  const u = S.units.find((x) => String(x.id) === String(id));
  return u && tacLightOff(u) ? 0 : skyLampK(skyLamps(u, tacUidN(id)));
}
/** 停妥或行進中車輛的車頭燈與警示燈 @param {boolean} wet 濕地倒影 */
function tacSkyVehLights(g, nf, wet) {
  const tvs = TAC.tv || {};
  for (const id in tvs) {
    const v = tvs[id],
      hx = v.vert ? 0 : -1,
      hy = v.vert ? -1 : 0,
      L = Math.min(150, v.len * 1.7);
    g.globalAlpha = 0.75 * nf;
    g.save();
    g.translate(v.x + (hx * v.len) / 2, v.y + (hy * v.len) / 2);
    g.rotate(v.vert ? -Math.PI / 2 : Math.PI);
    g.drawImage(skyBeam(), 0, -v.wid * 1.5, L, v.wid * 3);
    g.restore();
    const k = tacSkyLampK(id),
      rgb = '255,46,40';
    tacSkyGlow(g, rgb, v.x, v.y, v.len * 1.1, 0.5 * k * nf);
    if (wet) tacSkyGlow(g, rgb, v.x, v.y + v.wid, v.wid * 0.7, 0.5 * k * nf, v.wid * 2.6);
  }
}
/** 地面（畫在四周道路之後）：變暗、路燈。鏡頭停著時和四周道路存成同一張圖，不可以放會動的東西 */
function tacSkyGround(g, inc, B, G) {
  const nf = dayNF(),
    wx = sirenWx(),
    v = tacVr();
  if (nf < 0.02 && !wx) return;
  g.save();
  tacSkyDim(g, 0.5, 0.16, v.x, v.y, v.w, v.h);
  g.globalCompositeOperation = 'lighter';
  // 路燈：道路外側每隔一段一盞；停電時不亮
  if (nf > 0.02 && !skyDark(inc.x, inc.y))
    for (const s of TAC_SIDES) {
      if (!B.sd[s].road) continue;
      const b = G.band[s],
        f = G.far[s],
        hz = s === 'n' || s === 's',
        len = hz ? f[0] + f[2] - b[0] : f[1] + f[3] - b[1];
      for (let a = 60 - 170 * 4; a < len; a += 170) {
        if (a < (hz ? f[0] - b[0] : f[1] - b[1])) continue;
        const x = hz ? b[0] + a : s === 'w' ? b[0] + 6 : b[0] + b[2] - 6,
          y = hz ? (s === 'n' ? b[1] + 6 : b[1] + b[3] - 6) : b[1] + a;
        tacSkyLamp(g, x, y, 62, 0.42);
      }
    }
  g.restore();
}
/** 地面上的車頭燈與警示燈（畫在車輛之前），一直在閃，逐格畫 */
function tacSkyGroundVeh(g) {
  const nf = dayNF(),
    wx = sirenWx();
  if (nf < 0.02 && !wx) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  tacSkyVehLights(g, Math.max(nf, wx ? 0.35 : 0), !!wx);
  g.restore();
}
/** 這個現場的室內還有沒有電：電力公司已斷電或整區停電就沒有（B.pwOn 是「帶電危險」場景的旗標，不代表室內有沒有電） */
const tacPowerOn = (inc) => inc.pow !== 2 && !skyDark(inc.x, inc.y);
/**
 * 房間的燈是不是亮著（只看沒有火的室內現場）：走道與樓梯多半亮著，房間約一半；隊員搜索過的房間會順手開燈
 * @param {any} inc @param {any} B @param {number} vf @param {number} c
 */
function tacRoomLit(inc, B, vf, c) {
  if (B.out || vf >= B.F || !tacNoFire(B) || !tacPowerOn(inc)) return false;
  const x = tacCel(B, vf, c);
  if (!x || x.h > 0.02 || x.s > 0.3 || (x.char || 0) > 0.2) return false;
  return x.srch >= 1 || hsh(c * 7 + vf, 33) > (x.ty === 'room' ? 0.45 : 0.15);
}
/** 沒有火的室內現場：亮著的房間有天花板燈，住家偏黃、辦公與公共空間偏白；沒開燈的房間夜裡比較暗 */
function tacRoomLights(g, inc, B, G, vf) {
  if (B.out || vf >= B.F || !tacNoFire(B)) return;
  const nf = dayNF();
  g.save();
  for (const n of B.L.N) {
    // 塌掉的房間沒有天花板，也就沒有燈
    if (tacWallGone(B, vf, tacCel(B, vf, n.c))) continue;
    const r = G.r(n.c);
    if (!tacRoomLit(inc, B, vf, n.c)) {
      if (nf > 0.02) {
        g.fillStyle = 'rgba(3,7,18,' + (0.34 * nf).toFixed(3) + ')';
        g.fillRect(r[0], r[1], r[2], r[3]);
      }
      continue;
    }
    const kd = n.ty === 'room' ? tacK(B, vf, n.c) : n.ty,
      cool = n.ty !== 'room' || !/^(bed|living|kitchen|bath|shrine|home|ktv|guestrm|bunk|care|counsel)$/.test(kd || ''),
      rgb = cool ? '226,238,255' : '255,214,150',
      cx = r[0] + r[2] / 2,
      cy = r[1] + r[3] / 2,
      long = r[2] > r[3];
    g.save();
    g.beginPath();
    g.rect(r[0], r[1], r[2], r[3]);
    g.clip();
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = 'rgba(' + rgb + ',' + (0.05 + 0.05 * nf).toFixed(3) + ')';
    g.fillRect(r[0], r[1], r[2], r[3]);
    tacSkyGlow(g, rgb, cx, cy, r[2] * 0.62, 0.2 + 0.24 * nf, r[3] * 0.62);
    // 燈具：日光燈管或圓形吸頂燈
    g.globalAlpha = 0.26;
    g.fillStyle = 'rgb(' + rgb + ')';
    const s = G.t * 0.045;
    if (cool)
      g.fillRect(cx - (long ? s * 3.2 : s * 0.4), cy - (long ? s * 0.4 : s * 3.2), long ? s * 6.4 : s * 0.8, long ? s * 0.8 : s * 6.4); // prettier-ignore
    else {
      g.beginPath();
      g.arc(cx, cy, s, 0, TAU);
      g.fill();
    }
    g.restore();
  }
  g.restore();
}
/** 樓層畫好之後：露天場區變暗、窗光、外牆被警示燈映紅 */
function tacSkyLight(g, B, G, vf) {
  const nf = dayNF();
  if (nf < 0.02) return;
  const t = G.t,
    open = B.out || vf >= B.F;
  g.save();
  if (open) tacSkyDim(g, 0.4, 0, G.bx, G.by, G.bw, G.bh);
  g.globalCompositeOperation = 'lighter';
  if (open) {
    // 露天火點自己照亮周圍
    if (vf < B.F)
      for (const n of B.L.N) {
        const h = tacCel(B, vf, n.c).h;
        if (h < 0.08) continue;
        const c = G.ctr(n.c),
          fl = 0.85 + 0.15 * Math.sin(S.t * 11 + n.c * 2.3);
        tacSkyGlow(g, '255,120,40', c[0], c[1], t * (0.8 + 0.8 * h), 0.5 * h * nf * fl);
      }
  } else {
    // 牆外一圈：警示燈映在外牆上
    g.save();
    g.beginPath();
    g.rect(G.bx - 9, G.by - 9, G.bw + 18, G.bh + 18);
    g.rect(G.bx + 4, G.by + 4, G.bw - 8, G.bh - 8);
    g.clip('evenodd');
    const tvs = TAC.tv || {};
    for (const id in tvs) {
      const v = tvs[id];
      tacSkyGlow(g, '255,40,36', v.x, v.y, v.len * 1.9, 0.75 * tacSkyLampK(id) * nf);
    }
    g.restore();
    // 窗外：起火戶是跳動的橘光，其他有電的房間是淡黃燈光
    g.save();
    tacSkyClip(g, B, G, vf);
    const inc = findInc(TAC.id),
      nofire = tacNoFire(B),
      pow = !!inc && tacPowerOn(inc) && vf >= B.bf;
    for (const n of B.L.N) {
      if (!n.wins || vf < B.bf) continue;
      const x = tacCel(B, vf, n.c),
        h = x.h;
      if (nofire && inc && !tacRoomLit(inc, B, vf, n.c)) continue;
      if (h < 0.1 && !nofire && !(pow && x.s < 0.3 && (x.char || 0) < 0.2 && hsh(n.c * 7 + vf, 33) > 0.45)) continue;
      const fl = 0.8 + 0.2 * Math.sin(S.t * 12 + n.c * 2.3);
      for (const s of n.wins) {
        const p = tacWinPt(G, n.c, s),
          d = TAC_SDV[s];
        if (h >= 0.1)
          tacSkyGlow(
            g,
            '255,112,36',
            p[0] + d[0] * t * 0.2,
            p[1] + d[1] * t * 0.2,
            t * (0.4 + 0.45 * h),
            0.8 * fl * nf,
          );
        else tacSkyGlow(g, '255,220,150', p[0] + d[0] * 6, p[1] + d[1] * 6, t * 0.36, 0.4 * nf);
      }
    }
    g.restore();
  }
  g.restore();
}
/** 雨絲與漣漪；呼叫端先設好裁切範圍 @param {{rain: number, wind: number}} wx */
function tacSkyRain(g, wx, x0, y0, x1, y1) {
  const T = skyClock();
  // 漣漪：每個位置輪流出現
  g.lineWidth = 1;
  const n = Math.round(((x1 - x0) * (y1 - y0) * wx.rain) / 9000);
  for (let i = 0; i < n; i++) {
    const ph = (T * 1.5 + hsh(i, 71)) % 1,
      k = Math.floor(T * 1.5 + hsh(i, 71)),
      r = 1 + 6 * ph;
    g.strokeStyle = 'rgba(186,210,238,' + (0.38 * (1 - ph)).toFixed(3) + ')';
    g.beginPath();
    g.ellipse(x0 + (x1 - x0) * hsh(i + k * 97, 72), y0 + (y1 - y0) * hsh(i + k * 97, 73), r, r * 0.6, 0, 0, TAU);
    g.stroke();
  }
  skyRainFall(g, wx, T, x0, y0, x1, y1, 0.2 + 0.45 * wx.rain, 0.3);
}
/** 人車之後、樓層列之前：雨 */
function tacSkyWeather(g, B, G, vf) {
  const wx = sirenWx();
  if (!wx) return;
  g.save();
  tacSkyClip(g, B, G, vf);
  tacSkyRain(g, wx, tacVr().x, tacVr().y, tacVr().x + tacVr().w, tacVr().y + tacVr().h);
  g.restore();
}
// ===== 道路事故（路面為橫向長條，沒有建物）=====
/** @param {{top: number, bot: number}} G */
function tacSkyRoadGround(g, G, W) {
  if (dayNF() < 0.02 && !sirenWx()) return;
  g.save();
  tacSkyDim(g, 0.45, 0.16, 0, G.top - 18, W, G.bot - G.top + 36);
  g.globalCompositeOperation = 'lighter';
  for (let x = 90; x < W; x += 230) tacSkyLamp(g, x, G.top - 6, 84, 0.36);
  g.restore();
}
function tacSkyRoadTop(g, W, G) {
  const nf = dayNF(),
    wx = sirenWx();
  g.save();
  if (nf > 0.02) {
    g.globalCompositeOperation = 'lighter';
    for (const h of TAC.rdHits || [])
      if (h.t === 'veh' && h.id !== 'tma')
        tacSkyGlow(g, '255,46,40', h.x + h.w / 2, h.y + h.h / 2, h.w * 1.3, 0.45 * tacSkyLampK(h.id) * nf);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }
  if (wx) {
    g.beginPath();
    g.rect(0, G.top - 18, W, G.bot - G.top + 36);
    g.clip();
    tacSkyRain(g, wx, 0, G.top - 18, W, G.bot + 18);
  }
  g.restore();
}
