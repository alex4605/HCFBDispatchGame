// 現場畫面主流程 drawScene()：算出共用變數後依序呼叫各 scene-*.js 的繪製函式
'use strict';
function applySwap() {
  const sw = domEl('scenewrap'),
    mw = $('mapwrap'),
    m = /** @type {HTMLElement} */ (document.querySelector('main')),
    r = $('right');
  const want = wantSwap && sw.style.display !== 'none' && !rosterOn;
  if (want === isSwapped) return;
  isSwapped = want;
  if (want) {
    m.insertBefore(sw, r);
    r.insertBefore(mw, $('detail'));
  } else {
    m.insertBefore(mw, r);
    r.insertBefore(sw, $('detail'));
  }
  m.classList.toggle('sw', want);
  size();
  if (want) fit();
}
const SCACHE = { key: '', cv: /** @type {HTMLCanvasElement | null} */ (null) };
function drawScene() {
  const wrap = domEl('scenewrap');
  const inc = findInc(sel);
  // 地圖現場模式：現場直接畫在大地圖上，不另開面板（山火作戰圖仍用面板）
  if (!inc || (scMode === 'map' && !inc.wf)) {
    if (wrap.style.display !== 'none') {
      wrap.style.display = 'none';
      size();
    }
    applySwap();
    return;
  }
  if (wrap.style.display === 'none') {
    wrap.style.display = 'block';
    sizeScene();
  }
  applySwap();
  if (inc.wf) {
    wfScene(inc, sctx);
    return;
  }
  const g = sctx,
    crew = onScene(inc),
    nf = dayNF();
  const ct = Math.max(
    12,
    (isSwapped ? Math.max(46, Math.min(scW / 13, scH / 9)) : Math.min(scW / 11, scH / 7)) * scZoom,
  );
  const HW = Math.max(2, Math.ceil(scW / ct / 2)),
    HH = Math.max(1, Math.ceil(scH / ct / 2));
  const txU = crew.filter((u) => u.st === 'tx' || u.st === 'give' || u.st === 'clean')[0];
  const fx = txU ? txU.x : inc.x,
    fy = txU ? txU.y : inc.y;
  let x0 = Math.round(fx) - HW,
    x1 = Math.round(fx) + HW;
  let y0 = Math.round(fy) - HH,
    y1 = Math.round(fy) + HH;
  const cols = x1 - x0 + 1,
    rows = y1 - y0 + 1;
  const c = ct;
  const ox = (scW - c * cols) / 2,
    oy = (scH - c * rows) / 2;
  const X = (v) => ox + (v - x0) * c,
    Y = (v) => oy + (v - y0) * c;
  const tkey = x0 + ',' + y0 + ',' + cols + ',' + rows + ',' + c.toFixed(2) + ',' + scW + ',' + scH + ',' + S.seed;
  if (SCACHE.key !== tkey) {
    SCACHE.key = tkey;
    const cv = SCACHE.cv || (SCACHE.cv = document.createElement('canvas'));
    cv.width = Math.round(scW * dpr);
    cv.height = Math.round(scH * dpr);
    const tg = cv2d(cv);
    tg.setTransform(dpr, 0, 0, dpr, 0, 0);
    tg.fillStyle = '#0b0b0a';
    tg.fillRect(0, 0, scW, scH);
    for (let x = Math.max(0, x0); x <= Math.min(N - 1, x1); x++)
      for (let y = Math.max(0, y0); y <= Math.min(N - 1, y1); y++) {
        const k = K(x, y),
          t = TR[k],
          r = RD[k],
          sh = SH[k],
          px = X(x),
          py = Y(y);
        tg.fillStyle =
          t === 1
            ? '#0e2436'
            : t === 2
              ? '#18291d'
              : t === 3
                ? '#202836'
                : t === 4
                  ? '#212327'
                  : t === 5
                    ? '#1e2618'
                    : t === 6
                      ? '#142c33'
                      : sh < 0.33
                        ? '#1a1a18'
                        : sh < 0.66
                          ? '#1f1f1c'
                          : '#232320';
        tg.fillRect(px, py, c + 0.6, c + 0.6);
        if (!r && !t && c > 9) {
          tg.fillStyle = 'rgba(0,0,0,.35)';
          tg.fillRect(px + c * 0.78, py, c * 0.22, c + 0.6);
        }
        if (r) {
          tg.fillStyle = RCOL[r];
          tg.fillRect(px, py, c + 0.6, c + 0.6);
          if (r >= 2 && r <= 3 && c > 13) {
            // 分向線：沿相鄰的道路格畫黃線（主幹道雙黃線），路口留白
            const link = [0, 1, 2, 3].filter((i) => {
              const ax = x + DIR[i][0],
                ay = y + DIR[i][1];
              return ax >= 0 && ay >= 0 && ax < N && ay < N && RD[K(ax, ay)] >= 2;
            });
            tg.fillStyle = 'rgba(225,185,70,.42)';
            if (link.length < 3)
              for (const i of link) {
                const X = rdaAx(tg, DIR[i][0] !== 0, c / 20),
                  m = (X.hz ? px : py) + c / 2,
                  l = (X.hz ? py : px) + c / 2,
                  e = m + ((DIR[i][0] + DIR[i][1]) * c) / 2;
                for (const o of r === 3 ? [-1, 1] : [0]) X.rect(m, e, l + o - 0.5, l + o + 0.5);
              }
          }
        }
      }
  }
  if (SCACHE.cv) g.drawImage(SCACHE.cv, 0, 0, scW, scH);
  scWindowLights(g, nf, x0, x1, y0, y1, c, X, Y);
  if (nf > 0) {
    g.fillStyle = 'rgba(10,16,34,' + (0.5 * nf).toFixed(3) + ')';
    g.fillRect(0, 0, scW, scH);
  }
  const eff = sceneLayers(inc, g, c, X, Y, x0, x1, y0, y1, nf, false);
  scHeader(inc, g, KIND[inc.k], crew, nf, eff);
}
// 現場圖層：現場面板與大地圖放大時共用。X、Y 把格座標換成畫布座標，x0~y1 是可見格範圍；onMap 時省略醫院、邊緣指標與抬頭
function sceneLayers(inc, g, c, X, Y, x0, x1, y0, y1, nf, onMap) {
  const prevOnMap = _scOnMap;
  _scOnMap = !!onMap;
  try {
    const d = KIND[inc.k],
      crew = onScene(inc);
    const pumpsV = [],
      ambV = [],
      cmdV = [];
    for (const u of crew) {
      if (u.st !== 'work') continue;
      const cd = u.code;
      if (CODE[cd].cap && cd !== '61') pumpsV.push(u);
      if (isAmbCode(cd)) ambV.push(u);
      if (cd === '41') cmdV.push(u);
    }
    const effNow = d.w ? Math.max(0, effLines(inc) - (inc.burst > 0 ? 1 : 0)) : 0,
      wOK = waterOK(inc);
    const txU = crew.filter((u) => u.st === 'tx' || u.st === 'give' || u.st === 'clean')[0];
    const fx = txU ? txU.x : inc.x,
      fy = txU ? txU.y : inc.y;
    const hAt = wspHookAt(inc);
    const showHyd = !!hAt && hAt[0] >= x0 && hAt[0] <= x1 && hAt[1] >= y0 && hAt[1] <= y1;
    // 災點中心座標；夜間整體壓暗
    const [hx, hy] = incOff(inc),
      cx = X(inc.x + hx) + c / 2,
      cy = Y(inc.y + hy) + c / 2;
    // 迫降客機還沒停妥：現場只有在跑道外側待命的車
    if (ldgWait(inc)) {
      scVehicles(inc, g, d, crew, nf, c, X, Y, cx, cy, onMap);
      scBeaconGlow(g, crew, nf, c, X, Y);
      return effNow;
    }
    // 災點建物與景物
    scSite(inc, g, d, nf, c, X, Y, cx, cy);
    // 警戒圈 / 擔架動線 / 後送方向
    scCordonRing(g, d, c, cx, cy);
    // 水線部署：供水／中繼水帶、消防栓、攻擊水線
    const wr = waterRoles(inc, pumpsV),
      eff = effNow;
    scSupplyHose(inc, g, d, wOK, showHyd, c, X, Y, wr.sup, wr.atk);
    scHydrant(inc, g, showHyd, c, X, Y);
    if (d.w) scWaterJets(inc, g, wOK, c, X, Y, cx, cy, wr.atk, effLines(inc));
    // 射水衝擊處的水花與蒸汽
    scSplash(inc, g, d, effNow, wOK, c, cx, cy);
    // 火勢規模、作業進度與風向（後面多處共用）
    const sev = scBurns(inc) ? scFireSev(inc) : 0.8;
    const prog = Math.min(1, inc.work / inc.dur);
    const [wx, wy] = skyWind(inc);
    // 災點：火焰與濃煙
    scFireSmoke(inc, g, d, c, cx, cy, sev, prog, wx, wy);
    // 車輛
    scVehicles(inc, g, d, crew, nf, c, X, Y, cx, cy, onMap);
    scAlight(g, inc, crew, c, X, Y, cx, cy, !!onMap);
    scBoard(g, inc, crew, c, X, Y, cx, cy, !!onMap);
    scBystander(g, inc, crew, c, X, Y, cx, cy, !!onMap);
    scOhca(g, inc, crew, c, X, Y, cx, cy, !!onMap);
    scOrders(g, inc, crew, c, X, Y, cx, cy, !!onMap);
    // 車輛警示燈地面光暈
    scBeaconGlow(g, crew, nf, c, X, Y);
    // 階段專屬作業特效
    scPhaseFx(inc, g, c, X, Y, cx, cy);
    // 雲梯架設
    scLadder(g, crew, c, X, Y, cx, cy);
    // 警戒帶與三角錐
    scTapeCones(inc, g, c, X, Y);
    // 後送路線
    scTxRoute(g, crew, c, X, Y);
    // 醫院與交接動畫
    if (!onMap) scHospital(g, crew, nf, x0, x1, y0, y1, c, X, Y);
    // 救護待命區
    scEmsStaging(inc, g, ambV, cmdV, c, X, Y);
    // 後送動線
    scTxPath(inc, g, ambV, c, X, Y, cx, cy);
    // 停車位標線
    scParkingBays(inc, g, crew, wOK, x0, x1, y0, y1, showHyd, c, X, Y, cx, cy);
    // ===== 警方人員：依案件性質分層 =====
    scPolice(inc, g, d, c, X, Y, cx, cy);
    // ===== 電力公司工程車與人員（斷電確認後到場） =====
    scPowerTruck(inc, g, c, X, Y);
    scEpaTruck(inc, g, c, X, Y);
    scAgriTruck(inc, g, c, X, Y);
    scDoctorCar(inc, g, c, X, Y);
    // 照明燈塔
    scLightTower(g, crew, nf, c, X, Y, cx, cy);
    // 視野外車輛的邊緣指標
    if (!onMap) scEdgePointers(inc, g, crew, x0, x1, y0, y1, c, cx, cy);
    // ===== 大量傷病患：檢傷帆布、檢傷組、醫療指揮官 =====
    scMci(inc, g, d, c, X, Y, cx, cy);
    // ===== 化災：區劃、插旗、除污走廊、A/B/C 級防護 =====
    scHazmat(inc, g, d, crew, fx, fy, c, X, Y, cx, cy);
    sceneFx(g, inc, d, crew, c, cx, cy);
    sceneRescueFx(g, inc, d, crew, c, X, Y, cx, cy);
    // 空中水柱（畫在車輛與人員之上，避免被遮住）
    scWaterStream(inc, g, c);
    // 救護處置的放大框，疊在警示燈光暈之上
    scOrdZoom(g, inc, crew, c, cx, cy, !!onMap);
    return eff;
  } finally {
    _scOnMap = prevOnMap;
  }
}
