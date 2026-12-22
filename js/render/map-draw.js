// 戰略地圖：比例尺、主繪製、案件標籤、鏡頭飛行、邊緣提示、小地圖、點選判定、夜間與地名
// 由 map.js 拆出：載入順序緊接在 map.js 之後（同一個全域範圍，函式與常數照原順序）
'use strict';

// 戰略地圖最底部真實比例尺（最放大現場模式下顯示於左下角，對齊 20m/格 與 3.4m 車道標線）
function mapScaleBar(c) {
  const ppm = c / MAP_SIG_CELL_M;
  const barM = 20,
    barPx = barM * ppm,
    lanePx = 3.4 * ppm;
  const x = 14,
    y = ch - 18;
  ctx.save();
  ctx.fillStyle = 'rgba(10,11,13,.8)';
  rr(x - 8, y - 24, Math.max(barPx + 24, 128), 32, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.16)';
  ctx.lineWidth = 1;
  rr(x - 8, y - 24, Math.max(barPx + 24, 128), 32, 5);
  ctx.stroke();
  // 20m 比例線＋3.4m 車道標線刻段
  ctx.strokeStyle = '#e6e3db';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y - 4);
  ctx.lineTo(x, y);
  ctx.lineTo(x + barPx, y);
  ctx.lineTo(x + barPx, y - 4);
  ctx.stroke();
  ctx.fillStyle = '#38d39f';
  ctx.fillRect(x, y - 2.2, lanePx, 2.2);
  ctx.fillStyle = '#e6e3db';
  ctx.font = '600 10px ' + FONT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('20m（1格） · 綠段 3.4m 車道', x, y - 13);
  ctx.restore();
}
/** 中倍率簡化車輛的長寬（像素） */
function mapVehSimpleDim(u, c) {
  const st = TAC_VSTYLE[u.code] || 'pump';
  const longV = st === 'aerial' || st === 'platform' || st === 'tank' || st === 'bus' || st === 'arff';
  const shortV = st === 'amb' || st === 'cmd' || st === 'util' || st === 'util4' || st === 'robot';
  const sw = Math.max(9.5, Math.min(13.5, 8.2 + (c - MAP_LOD_MID) * 0.14));
  return [sw * (longV ? 2.75 : shortV ? 2.05 : 2.38), sw];
}
function draw() {
  const c = cell(),
    m = Math.min(c, 44); // m：標記尺寸上限，放大時地圖細節變多但圖示不再無限放大
  ctx.fillStyle = '#0b0b0a';
  ctx.fillRect(0, 0, cw, ch);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  const x0 = Math.max(0, Math.floor(cam.x / c)),
    x1 = Math.min(N - 1, Math.ceil((cam.x + cw) / c));
  const y0 = Math.max(0, Math.floor(cam.y / c)),
    y1 = Math.min(N - 1, Math.ceil((cam.y + ch) / c));
  // 現場模式：門檻前 SC_FADE 像素開始淡入，到門檻時完全取代一般標記
  const fa = Math.max(0, Math.min(1, (c - SC_MAP + SC_FADE) / SC_FADE));
  if (!mapSkyCached(c, fa)) {
    const sharp = mapBaseDraw(c, x0, x1, y0, y1);
    mapSkyGround(c, x0, x1, y0, y1, fa);
    mapSkyStore(c, fa, sharp);
  }
  mapFlareDraw(c, x0, x1, y0, y1);
  if (mapHeatOn) drawHeatmap(c, x0, x1, y0, y1);
  trafficDrawMap(ctx, c, x0, x1, y0, y1);
  mapSignalsDraw(ctx, c, x0, x1, y0, y1);
  mapFlashDraw(ctx, c, x0, x1, y0, y1);
  routeShields(c, x0, x1, y0, y1);
  if (c < 40) mapLabels(c);
  mapHydrantsDraw(ctx, c, m, x0, x1, y0, y1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const box = (x0, y0, w, h, col, t, sub, subOut) => {
    const pad = Math.min(2, c * 0.12),
      px = x0 * c + pad,
      py = y0 * c + pad,
      pw = Math.max(2, w * c - pad * 2),
      ph = Math.max(2, h * c - pad * 2);
    const s2 = Math.min(pw, ph),
      cx = px + pw / 2,
      cy = py + ph / 2;
    ctx.fillStyle = col;
    rr(px, py, pw, ph, Math.max(1.5, Math.min(s2 * 0.2, m * 0.2)));
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.28)';
    ctx.lineWidth = 1;
    ctx.stroke();
    const inSub = !!(sub && !subOut && c >= 22 && pw >= 32 && s2 >= 18);
    if (s2 >= 10) {
      ctx.fillStyle = '#fff';
      ctx.font = '500 ' + Math.min(s2 * (t.length > 1 ? 0.36 : 0.44), m * 0.76) + 'px ' + FONT;
      ctx.fillText(t, cx, cy - (inSub ? s2 * 0.11 : 0));
    }
    if (inSub) {
      ctx.fillStyle = 'rgba(235,240,248,.92)';
      ctx.font = '400 ' + Math.max(9.5, Math.min(m * 0.3, pw / Math.max(2.6, sub.length * 1.05))) + 'px ' + FONT;
      ctx.fillText(sub, cx, cy + s2 * 0.3);
    } else if (sub && c >= 26) {
      ctx.fillStyle = '#b9b5ac';
      ctx.font = '400 ' + Math.max(9.5, m * 0.28) + 'px ' + FONT;
      ctx.fillText(sub, cx, py + ph + Math.max(7, m * 0.28));
    }
  };
  // 消防學校（楠林）與緊鄰之警訓中心（依實際佔地格數繪製，隨縮放等比例縮放）
  if (SCHOOL) {
    schoolLive(c);
    if (c < 34) box(SCHOOL.x0, SCHOOL.y0, SCHOOL.w || 2, SCHOOL.h || 2, '#6a4fb0', '校', '訓練中心');
    if (sel === SCHOOL_ID) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      rr(SCHOOL.x0 * c - 2, SCHOOL.y0 * c - 2, (SCHOOL.w || 2) * c + 4, (SCHOOL.h || 2) * c + 4, Math.max(3, m * 0.2));
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  if (POL_TC) {
    if (c < 34) box(POL_TC.x0, POL_TC.y0, POL_TC.w || 1, POL_TC.h || 2, '#1d4ed8', '警', '');
    if (sel === POL_TC_ID) {
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      rr(POL_TC.x0 * c - 2, POL_TC.y0 * c - 2, (POL_TC.w || 1) * c + 4, (POL_TC.h || 2) * c + 4, Math.max(3, m * 0.2));
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  if (MTN_TC) {
    if (c < 34) box(MTN_TC.x0, MTN_TC.y0, MTN_TC.w || 2, MTN_TC.h || 2, '#2f7d4a', '山', '山域訓練場');
    if (sel === MTN_TC_ID) {
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      rr(MTN_TC.x0 * c - 2, MTN_TC.y0 * c - 2, (MTN_TC.w || 2) * c + 4, (MTN_TC.h || 2) * c + 4, Math.max(3, m * 0.2));
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  // 放大後：分隊、醫院、機場與地標改畫俯視圖（map-sites.js），否則依實際格數等比例縮放繪製
  drawTHSR(c, x0, x1, y0, y1);
  if (c >= 34) lmkLabels(c, x0, x1, y0, y1);
  if (c < 34) for (const lm of LMK) box(lm.x0, lm.y0, lm.w || 1, lm.h || 1, lm.col, lm.ic, lm.n);
  const hospDrawnU = new Set();
  ST_TURN_U.clear();
  gateTick();
  hospTick();
  if (c >= 34) siteOverlay(c, x0, x1, y0, y1, hospDrawnU);
  if (c < 34) HOSP.forEach((h) => box(h.p[0], h.p[1], h.w || 1, h.h || 1, '#1a6bb8', '醫', h.n));
  if (c < 34) hospIcons(c);
  if (c < 34)
    for (let i = 0; i < S.nst; i++) {
      const s = SPOT[i];
      if (s.cells && s.cells[1]) box(s.cells[1][0], s.cells[1][1], 1, 1, '#4d5d72', '局', '局本部', 1);
      box(
        s.p[0],
        s.p[1],
        1,
        1,
        s.kind === 'air' ? '#b8902a' : s.kind === 'port' ? '#1f7a8c' : '#a8431f',
        s.n,
        (s.cells ? '局本部 · ' : '') + '待 ' + (S.ix ? S.ix.idle[i] : 0),
        1,
      );
    }
  if (sel === HQ_ID) {
    const hq = SPOT.find((s) => s.kind === 'hq'),
      cs = hq && (hq.cells || (hq.p ? [hq.p] : null));
    if (cs && cs.length) {
      const hx0 = Math.min(...cs.map((q) => q[0])),
        hy0 = Math.min(...cs.map((q) => q[1]));
      const hx1 = Math.max(...cs.map((q) => q[0])) + 1,
        hy1 = Math.max(...cs.map((q) => q[1])) + 1;
      ctx.strokeStyle = '#e9a13b';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 4]);
      rr(hx0 * c - 2, hy0 * c - 2, (hx1 - hx0) * c + 4, (hy1 - hy0) * c + 4, Math.max(3, m * 0.2));
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  for (const d of S.duties) {
    const x = (d.x + 0.5) * c,
      y = (d.y + 0.5) * c;
    ctx.fillStyle = d.unit ? '#7f77dd' : '#46443f';
    ctx.beginPath();
    ctx.arc(x, y, Math.max(4, m * 0.33), 0, TAU);
    ctx.fill();
    if (c >= 13) {
      ctx.fillStyle = '#eceae3';
      ctx.font = '500 ' + m * 0.3 + 'px ' + FONT;
      ctx.fillText('公', x, y);
    }
    if (sel === d.id) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(x, y, m * 0.66, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  hazDrawMap(ctx, c);
  fiDrawMap(ctx, c);
  sdayDrawMap(ctx, c, x0, x1, y0, y1);
  tacSecDrawMap(ctx, c);
  wfDrawMap(ctx, c);
  // 放大到門檻以上：畫面內的案件直接在地圖上畫出現場圖層（車輛、水線、人員、火煙），與現場面板共用繪製
  const live = new Set(),
    liveU = new Set();
  mapSkyFires(c, x0, x1, y0, y1, fa);
  if (fa > 0) {
    const X = (v) => v * c,
      nf = dayNF() * fa;
    if (nf > 0.01) mapNight(c, x0, x1, y0, y1, nf);
    const g = fontCap(ctx, 15);
    for (const inc of S.inc) {
      if (inc.wf || inc.x < x0 - 3 || inc.x > x1 + 3 || inc.y < y0 - 3 || inc.y > y1 + 3) continue;
      live.add(inc.id);
      for (const u of onScene(inc)) if (u.st !== 'idle' && u.st !== 'oos' && u.st !== 'back') liveU.add(u.id);
      ctx.save();
      ctx.globalAlpha = fa;
      try {
        sceneLayers(inc, g, c, X, X, x0, x1, y0, y1, nf, true);
      } catch (e) {
        console.error(e);
      }
      ctx.restore();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
    }
  }
  for (const inc of S.inc) {
    const d = KIND[inc.k];
    if (!addrKnown(inc)) {
      // 報案人尚未報出地址前：以基地台模糊定位圈顯示大致區域，避免提早洩露精確座標
      const jx = (((inc.id * 37) % 7) - 3) * 0.45,
        jy = (((inc.id * 53) % 7) - 3) * 0.45;
      const fx = (inc.x + 0.5 + jx) * c,
        fy = (inc.y + 0.5 + jy) * c,
        fr2 = Math.max(18, c * 3.2),
        pl = 0.5 + 0.5 * Math.sin(S.t * 4.5);
      ctx.save();
      ctx.fillStyle = 'rgba(233,161,59,' + (0.06 + 0.05 * pl) + ')';
      ctx.beginPath();
      ctx.arc(fx, fy, fr2, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = sel === inc.id ? '#fff' : 'rgba(233,161,59,.75)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(fx, fy, fr2, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      if (c >= 9) {
        ctx.fillStyle = '#f6c97a';
        ctx.font = '500 ' + Math.max(10, m * 0.32) + 'px ' + FONT;
        ctx.fillText('📍 定位中', fx, fy);
      }
      ctx.restore();
      continue;
    }
    if (live.has(inc.id) && fa >= 1) {
      mapIncTag(inc, d, c, m);
      continue;
    }
    // 改接水源後沒有原本的道路路徑，不畫
    const hAt = inc.rev && inc.hp && inc.hooked && !(inc.wsp && inc.wsp.sel) ? wspHookAt(inc) : null;
    if (hAt) {
      ctx.strokeStyle = 'rgba(93,202,165,.85)';
      ctx.lineWidth = Math.max(1.5, m * 0.12);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // 由消防栓沿道路接到進場口（hp 已依序由栓往進場口排列）
      ctx.beginPath();
      if (c >= 34) {
        // 近看：由消防栓本體的出水口（地上式在人行道上，先下到路緣外的車道）接出
        const bx = hAt[0] * c,
          by = hAt[1] * c,
          nx = inc.hp[0] ? (inc.hp[0][0] + 0.5) * c : bx + c / 2,
          ny = inc.hp[0] ? (inc.hp[0][1] + 0.5) * c : by + c / 2;
        const st = mapHydHoseStart(mapHydGeom(hAt[0], hAt[1], c, true), bx, by, nx, ny);
        ctx.moveTo(st[0][0], st[0][1]);
        for (let i = 1; i < st.length; i++) ctx.lineTo(st[i][0], st[i][1]);
      } else ctx.moveTo((hAt[0] + 0.5) * c, (hAt[1] + 0.5) * c);
      for (const p of inc.hp) ctx.lineTo((p[0] + 0.5) * c, (p[1] + 0.5) * c);
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
    const cx = (inc.x + 0.5) * c,
      cy = (inc.y + 0.5) * c,
      pl = 0.5 + 0.5 * Math.sin(S.t * 4.5);
    const col = inc.rev ? d.col : C.unk;
    const sz = inc.rev && d.fire ? Math.min(1.8, 0.85 + inc.pm.area / 420) : 0.85;
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.16 + 0.14 * pl;
    ctx.beginPath();
    ctx.arc(cx, cy, m * sz, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(4, m * 0.38), 0, TAU);
    ctx.fill();
    if (c >= 12) {
      ctx.fillStyle = '#100f0e';
      ctx.font = '500 ' + m * 0.42 + 'px ' + FONT;
      ctx.fillText(inc.rev ? d.ch : '？', cx, cy);
    }
    const rad = Math.max(6, m * 0.55);
    ctx.strokeStyle = 'rgba(255,255,255,.12)';
    ctx.lineWidth = Math.max(1.5, m * 0.09);
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, TAU);
    ctx.stroke();
    const fr = Math.max(0, Math.min(1, inc.work > 0 ? inc.work / inc.dur : inc.left / inc.max));
    ctx.strokeStyle = col;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, -Math.PI / 2, -Math.PI / 2 + TAU * fr);
    ctx.stroke();
    if (inc.rev && c >= 16 && (inc.pm.trap > 0 || inc.pm.lvl > 1)) {
      const lb = (inc.pm.lvl > 1 ? '第' + inc.pm.lvl + '報 ' : '') + (inc.pm.trap > 0 ? '困' + inc.pm.trap : '');
      ctx.font = '500 ' + m * 0.28 + 'px ' + FONT;
      const tw = ctx.measureText(lb).width + 7;
      ctx.fillStyle = 'rgba(0,0,0,.8)';
      rr(cx - tw / 2, cy - m * 1.02, tw, m * 0.34, 3);
      ctx.fill();
      ctx.fillStyle = '#f0dcdc';
      ctx.fillText(lb, cx, cy - m * 0.85);
    }
    if (sel === inc.id) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(cx, cy, rad * 1.6, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  const vehLod = mapVehLod(c);
  skyScene(ctx, 'map' + c);
  for (const u of S.units) {
    // 回隊中：俯視圖由分隊那層畫倒車入庫，縮小時圖示滑進分隊
    const gi = c < 34 ? gateInVis(u, c) : null;
    if (!gi && (u.st === 'idle' || u.st === 'oos' || (u.st === 'away' && !mrOnRoad(u)))) {
      _MAP_VEH_VIS.delete(u.id);
      continue;
    }
    if (hospDrawnU.has(u.id) || ST_TURN_U.has(u.id) || (fa >= 1 && liveU.has(u.id))) continue;
    // 整裝出動中（分隊門口倒數未完）：車還在車庫裡，跑完出勤進度環才出現在馬路上
    if (mapInGarage(u)) continue;
    const vis0 = gi || mapUnitVisual(u, c),
      gt = gi || hospInVis(u, vis0, c) || gateOutVis(u, vis0, c),
      vis = gt || vis0;
    const cx = vis.cx,
      cy = vis.cy,
      uhd = vis.hd;
    const wk = K(Math.round(u.x), Math.round(u.y)),
      afloat = !RD[wk] && TR[wk] === 1;
    const mv = MAP_MOVING_ST.has(u.st),
      lightOn = MAP_LIGHT_ST.has(u.st);
    const fadeOut = (fa > 0 && liveU.has(u.id) ? 1 - fa : 1) * (gt ? gt.a : 1),
      gk = gt ? gt.k : 1;
    if (fadeOut <= 0.01) continue;
    ctx.save();
    if (fadeOut < 1) ctx.globalAlpha = fadeOut;
    if (lightOn) mapSkyBeacon(u, cx, cy, c);
    let badgeDx = 0,
      badgeDy = 0,
      labelY = 0;
    if (vehLod === 2) {
      // 最放大（c >= SC_MAP）：車輛細節俯視圖，嚴格對齊 20m/格 真實道路標線比例與平滑車頭方向
      const ppm = c / MAP_SIG_CELL_M;
      const [vl, vw] = tacVehDim(u.code, ppm, 0, u, true);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(uhd);
      if (gk !== 1) ctx.scale(gk, gk);
      if (afloat) {
        mapVehSimple(ctx, u, S.t, vl, vw, mv, lightOn, true);
      } else {
        tacVeh(ctx, u, S.t, vl, vw, mv ? 0.75 : 0);
        skyVeh(ctx, u, vl, vw, lightOn);
      }
      ctx.restore();
      labelY = cy + Math.max(vw * 0.72 + 5, 10);
    } else if (vehLod === 1) {
      // 次放大（20 <= c < SC_MAP）：車輛簡化俯視圖、面朝方向、尺寸固定清晰不用對齊車道
      const [sl, sw] = mapVehSimpleDim(u, c);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(uhd);
      if (gk !== 1) ctx.scale(gk, gk);
      mapVehSimple(ctx, u, S.t, sl, sw, mv, lightOn, afloat);
      if (!afloat) skyVeh(ctx, u, sl, sw, lightOn);
      ctx.restore();
      badgeDx = Math.max(8, sl * 0.34);
      badgeDy = -Math.max(11, sw * 0.85 + 5);
      labelY = cy + Math.max(sw * 0.72 + 5, 11);
    } else {
      // 次次放大（c < 20）：車輛 CAD 圖標固定橫放不旋轉，內含車輛呼號（數字代碼）
      const bw = Math.max(16, Math.min(26, c * 1.42 + 4)),
        bh = Math.max(10.5, Math.min(15, c * 0.72 + 4));
      ctx.save();
      ctx.translate(cx, cy);
      if (gk !== 1) ctx.scale(gk, gk);
      mapVehCadIcon(ctx, u, S.t, bw, bh, lightOn);
      ctx.restore();
      badgeDx = bw * 0.5 + 1;
      badgeDy = -bh * 0.5 - 5;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // 「塞」「綠」「燈」僅顯示於沒有實體紅綠燈的圖層（vehLod < 2，即 c < SC_MAP）
    if (vehLod < 2) {
      if (u.jam && u.jam >= 2 && c >= 10) {
        ctx.fillStyle = 'rgba(240,90,84,.92)';
        rr(cx + badgeDx, cy + badgeDy, 13, 12, 3);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '700 8.5px ' + FONT;
        ctx.fillText('塞', cx + badgeDx + 6.5, cy + badgeDy + 6);
      } else if (u.evp && (c >= 14 || (mapTrafficOn && c >= 10))) {
        ctx.fillStyle = 'rgba(56,211,159,.92)';
        rr(cx + badgeDx, cy + badgeDy, 13, 12, 3);
        ctx.fill();
        ctx.fillStyle = '#072219';
        ctx.font = '700 8.5px ' + FONT;
        ctx.fillText('綠', cx + badgeDx + 6.5, cy + badgeDy + 6);
      } else if (u.sigWait === 2 && u.st !== 'go' && u.st !== 'tx' && u.st !== 'hosp' && c >= 14) {
        ctx.fillStyle = 'rgba(226,86,79,.88)';
        rr(cx + badgeDx, cy + badgeDy, 13, 12, 3);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '700 8.5px ' + FONT;
        ctx.fillText('燈', cx + badgeDx + 6.5, cy + badgeDy + 6);
      }
    }
    if (selU === u.id) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(m * 0.38, 12), 0, TAU);
      ctx.stroke();
    }
    // 次放大與最放大皆顯示完整車輛呼號；次次放大已在橫向 CAD 圖標內顯示呼號數字代碼
    if (vehLod >= 1) {
      const lb = u.cs + (u.mode ? ' ' + u.mode : '');
      const fsz = vehLod === 2 ? 10.5 : Math.max(9.5, Math.min(11, c * 0.32));
      ctx.font = '600 ' + fsz + 'px ' + FONT;
      const tw = ctx.measureText(lb).width + 6;
      const th = Math.round(fsz + 4);
      ctx.fillStyle = 'rgba(0,0,0,.8)';
      rr(cx - tw / 2, labelY, tw, th, 3);
      ctx.fill();
      ctx.fillStyle = '#ece9e1';
      ctx.fillText(lb, cx, labelY + th / 2);
    }
    ctx.restore();
  }
  skySceneEnd();
  epaDraw(ctx, c);
  // 地圖現場模式：選取中的車輛外框
  if (fa >= 1 && selU && liveU.has(selU)) {
    const u = findUnit(selU);
    if (u) {
      const [ux, uy] = mapUnitPos(u, c);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(ux, uy, Math.max(16, (5.5 * c) / MAP_SIG_CELL_M), 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  ctx.restore();
  mapSkyWeather();
  mapSkyQuake();
  EDGE.length = 0;
  if (fa >= 1) {
    mapEdgeTags(c, x0, x1, y0, y1);
    mapScaleBar(c);
    miniMap(c);
  }
  const lg = $('legend');
  if (lg) {
    const v = fa >= 1 ? 'none' : '';
    if (lg.style.display !== v) lg.style.display = v;
  }
}
