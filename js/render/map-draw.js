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
  // 底框跟著文字與比例線較寬的那個
  const lb = '20m（1格） · 綠段 3.4m 車道';
  ctx.font = '600 10px ' + FONT;
  const bw = Math.max(barPx + 24, ctx.measureText(lb).width + 16);
  ctx.fillStyle = 'rgba(10,11,13,.8)';
  rr(x - 8, y - 24, bw, 32, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.16)';
  ctx.lineWidth = 1;
  rr(x - 8, y - 24, bw, 32, 5);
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
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(lb, x, y - 13);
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
  if (!SKY_LIT) skyLitStep(dayNF() > 0 ? 10 : 3);
  if (!mapSkyCached(c, fa) && !mapFlySheet(c, x0, x1, y0, y1, fa)) {
    const sharp = mapBaseDraw(c, x0, x1, y0, y1);
    mapSkyGround(c, x0, x1, y0, y1, fa, MAP_LIT_ON);
    mapSkyStore(c, fa, sharp);
  }
  mapFlareDraw(c, x0, x1, y0, y1);
  siteLive(c, x0, x1, y0, y1);
  mapShowDraw(c, x0, x1, y0, y1);
  ferryDraw(c);
  if (mapHeatOn) drawHeatmap(c, x0, x1, y0, y1);
  trafficDrawMap(ctx, c, x0, x1, y0, y1);
  mapSignalsDraw(ctx, c, x0, x1, y0, y1);
  mapFlashDraw(ctx, c, x0, x1, y0, y1);
  routeShields(c, x0, x1, y0, y1);
  if (c < 40) mapLabels(c);
  mapHydrantsDraw(ctx, c, m, x0, x1, y0, y1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const far = mapLod(c) === 0,
    hospDrawnU = new Set();
  mapSitesDraw(c, m, far, x0, x1, y0, y1, hospDrawnU);
  mapNewStDraw(c, m, far);
  mapDutiesDraw(c, m);
  mapShowTag(c);
  hazDrawMap(ctx, c);
  mallDrawMap(ctx, c);
  fiDrawMap(ctx, c);
  sdayDrawMap(ctx, c, x0, x1, y0, y1);
  tacSecDrawMap(ctx, c);
  wfDrawMap(ctx, c);
  mapLandingDraw(c, false);
  const { live, liveU } = mapLiveScenes(c, fa, x0, x1, y0, y1);
  mapIncsDraw(c, m, fa, live);
  mapUnitsDraw(c, m, fa, far, liveU, hospDrawnU);
  mapEscortDraw(c);
  epaDraw(ctx, c);
  cgaDraw(ctx, c);
  mapLandingDraw(c, true);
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
  // 標題畫面的背景不放比例尺、小地圖這些操作用的東西
  if (fa >= 1 && !TSTG.on) {
    mapEdgeTags(c);
    mapScaleBar(c);
    miniMap(c);
  }
  const lg = $('legend');
  if (lg) {
    const v = fa >= 1 ? 'none' : '';
    if (lg.style.display !== v) lg.style.display = v;
  }
}
