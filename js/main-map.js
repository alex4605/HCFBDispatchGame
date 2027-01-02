// @ts-check
// 地圖縮放與拖曳、現場畫面大小切換、主迴圈（由 main.js 拆出，緊接其後載入）
'use strict';
/** 滾輪與按鈕縮放的目標倍率；0 表示沒有在縮放 */
let zoomGo = 0;
const ZOOM_TAU = 45; // 平滑縮放的時間常數（毫秒）
const zoomLim = (/** @type {number} */ z) => Math.max(0.12, Math.min(6, z));
/** 平滑縮放：連續滾動時目標一路累加 @param {number} k 倍數 */
function zoomBy(k) {
  const z = zoomLim((zoomGo || zoom) * k);
  if (SKY_CALM) return setZoom(z);
  fly = null;
  zoomGo = z;
}
/** 每幀往目標靠近一點 @param {number} ms 距上一幀 */
function zoomStep(ms) {
  if (!zoomGo) return;
  const z = zoomGo,
    r = Math.log(z / zoom);
  if (fly) zoomGo = 0;
  else if (Math.abs(r) < 0.004) setZoom(z);
  else {
    setZoom(zoom * Math.exp(r * (1 - Math.exp(-Math.min(100, ms) / ZOOM_TAU))));
    zoomGo = z;
  }
}
function setZoom(z) {
  fly = null;
  zoomGo = 0;
  const mx = cam.x + cw / 2,
    my = cam.y + ch / 2,
    old = cell();
  zoom = zoomLim(z);
  zoomT = performance.now();
  cam.x = (mx / old) * cell() - cw / 2;
  cam.y = (my / old) * cell() - ch / 2;
  clamp();
}
$('zIn').onclick = () => zoomBy(1.35);
$('zOut').onclick = () => zoomBy(1 / 1.35);
$('zFit').onclick = fit;
// 全市圖收合：只在現場畫面放大（地圖在右欄）時可用，把空間讓給案件詳情與 ARR 派遣
function setMapMin(v) {
  const mainEl = document.querySelector('main');
  if (mainEl) mainEl.classList.toggle('mapc', v);
  size();
}
$('zMin').onclick = () => setMapMin(true);
$('zMax').onclick = () => setMapMin(false);
// 現場顯示方式循環切換：地圖現場 → 現場面板放大 → 現場小窗
const SCM_LB = {
  map: ['◎', '現場顯示：直接在大地圖放大（點按切換為現場面板放大）'],
  big: ['⇄', '現場顯示：現場面板放大到中央（點按切換為右欄小窗）'],
  small: ['▭', '現場顯示：右欄小窗（點按切換為大地圖放大）'],
};
function scModeBtn() {
  const b = $('zSwap');
  b.textContent = SCM_LB[scMode][0];
  b.title = SCM_LB[scMode][1];
  b.setAttribute('aria-label', SCM_LB[scMode][1]);
  b.style.background = scMode === 'small' ? '' : '#2a4a6a';
}
$('zSwap').onclick = () => {
  scMode = scMode === 'map' ? 'big' : scMode === 'big' ? 'small' : 'map';
  wantSwap = scMode === 'big';
  try {
    localStorage.setItem('hcfb.scMode', scMode);
  } catch {}
  scModeBtn();
  drawScene();
  applySwap();
  size();
  const inc = findInc(sel);
  if (inc && scMode === 'map' && !inc.wf) flyTo(inc);
  msg = SCM_LB[scMode][1].split('（')[0];
  dirty();
};
scModeBtn();
if ($('zHeat')) {
  $('zHeat').onclick = () => {
    mapHeatOn = !mapHeatOn;
    $('zHeat').classList.toggle('on', mapHeatOn);
    msg = mapHeatOn ? '地圖案件熱區與分隊負荷圖層已開啟' : '地圖案件熱區圖層已關閉';
    dirty();
    ui();
  };
}
const toggleTrafficLayer = () => {
  const on = toggleMapTrafficOn();
  const zt = $('zTraf');
  if (zt) zt.classList.toggle('on', on);
  uiToast(
    '即時路況圖層',
    on ? '已顯示道路即時路況色帶與回堵熱點' : '已隱藏路況色帶（背景路況模擬持續運作）',
    'info',
    2000,
  );
  dirty();
  ui();
  return on;
};
if ($('zTraf')) $('zTraf').onclick = () => toggleTrafficLayer();
if ($('chipTraffic')) $('chipTraffic').onclick = () => toggleTrafficLayer();
function scSetZoom(z) {
  scZoom = Math.max(0.5, Math.min(3.5, z));
}
$('sIn').onclick = () => scSetZoom(scZoom * 1.25);
$('sOut').onclick = () => scSetZoom(scZoom / 1.25);
$('sFit').onclick = () => {
  scZoom = 1;
};
scv.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    scSetZoom(scZoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
  },
  { passive: false },
);
cv.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12);
  },
  { passive: false },
);
/** @type {{ x: number, y: number, cx: number, cy: number, m: number } | null} */
let dg = null;
// 以畫布點 (sx, sy) 為中心縮放（雙指捏合用）
function setZoomAt(z, sx, sy) {
  fly = null;
  zoomGo = 0;
  const old = cell(),
    wx = cam.x + sx,
    wy = cam.y + sy;
  zoom = zoomLim(z);
  zoomT = performance.now();
  cam.x = (wx / old) * cell() - sx;
  cam.y = (wy / old) * cell() - sy;
  clamp();
}
// 兩指捏合縮放、兩指拖曳平移；一指仍是拖曳地圖與點選案件
attachPinch(cv, {
  start: () => {
    dg = null;
    cv.style.cursor = 'grab';
  },
  move: (f, cx, cy, dx, dy) => {
    const rb = cv.getBoundingClientRect();
    if (!rb.width || !rb.height || !(f > 0)) return; // 捏到一半地圖被收起
    setZoomAt(zoom * f, ((cx - rb.left) / rb.width) * cw, ((cy - rb.top) / rb.height) * ch);
    cam.x -= (dx / rb.width) * cw;
    cam.y -= (dy / rb.height) * ch;
    clamp();
    dirty();
  },
});
cv.addEventListener('pointerdown', (e) => {
  const rb = cv.getBoundingClientRect();
  if (mapOverlayHit(((e.clientX - rb.left) / rb.width) * cw, ((e.clientY - rb.top) / rb.height) * ch)) {
    dg = null;
    dirty();
    return;
  }
  fly = null;
  dg = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, m: 0 };
  cv.setPointerCapture(e.pointerId);
  cv.style.cursor = 'grabbing';
});
cv.addEventListener('pointermove', (e) => {
  if (!dg) return;
  const dx = e.clientX - dg.x,
    dy = e.clientY - dg.y;
  dg.m = Math.max(dg.m, Math.hypot(dx, dy));
  cam.x = dg.cx - dx;
  cam.y = dg.cy - dy;
  clamp();
});
cv.addEventListener('pointerup', (e) => {
  if (!dg) return;
  const mv = dg.m;
  dg = null;
  cv.style.cursor = 'grab';
  if (mv > 6) return;
  const r = cv.getBoundingClientRect(),
    c = cell();
  const x = (((e.clientX - r.left) / r.width) * cw + cam.x) / c,
    y = (((e.clientY - r.top) / r.height) * ch + cam.y) / c;
  if (mapNewStClick(x, y, c)) return;
  /** @type {number | null} */
  let best = null;
  let bd = Math.max(1.4, 22 / c);
  for (const i of S.inc) {
    const d = Math.hypot(i.x + 0.5 - x, i.y + 0.5 - y);
    if (d < bd) {
      bd = d;
      best = i.id;
    }
  }
  for (const i of S.duties) {
    const d = Math.hypot(i.x + 0.5 - x, i.y + 0.5 - y);
    if (d < bd) {
      bd = d;
      best = i.id;
    }
  }
  // 地圖現場模式：點到車輛時選取車輛（案件選取不變）
  if (c >= SC_MAP) {
    const uh = mapUnitHit(x, y);
    if (uh) {
      selU = uh;
      dirty();
      return;
    }
  }
  // 點到局本部（成德分隊／局本部辦公大樓）於右欄開啟各局處選單
  if (best === null) {
    const hq = SPOT.find((s) => s.kind === 'hq'),
      cs = hq && (hq.cells || (hq.p ? [hq.p] : null));
    if (
      cs &&
      cs.some(
        (q) =>
          (x >= q[0] && x <= q[0] + 1 && y >= q[1] && y <= q[1] + 1) ||
          Math.hypot(q[0] + 0.5 - x, q[1] + 0.5 - y) < Math.max(1, 16 / c),
      )
    ) {
      sel = HQ_ID;
      selU = null;
      dirty();
      ui();
      if (isMob()) setMobTab('detail');
      return;
    }
  }
  // 點到消防學校、警察局訓練中心或山域訓練場
  if (best === null)
    for (const [id, F] of /** @type {Array<[number, any]>} */ ([
      [SCHOOL_ID, SCHOOL],
      [POL_TC_ID, POL_TC],
      [MTN_TC_ID, MTN_TC],
    ])) {
      if (!F || x < F.x0 || x > F.x0 + F.w || y < F.y0 || y > F.y0 + F.h) continue;
      sel = id;
      selU = null;
      dirty();
      if (isMob()) setMobTab('detail');
      return;
    }
  // 點到市政府、市議會、警察局或大型場所
  if (best === null && placeHit(x, y)) {
    dirty();
    ui();
    if (isMob()) setMobTab('detail');
    return;
  }
  // 點到分隊：右欄顯示分隊平面圖（只看不改）
  if (best === null) {
    const si = stnHit(x, y, c);
    if (si !== null) {
      sel = null;
      selU = null;
      selStn = si;
      selHosp = null;
      dirty();
      ui();
      if (isMob()) setMobTab('detail');
      return;
    }
  }
  // 點到醫院：右欄顯示急診內部
  const hh = best === null ? hospHit(x, y, c) : null;
  selHosp = hh;
  selHospHq = false;
  selStn = null;
  sel = best;
  selU = null;
  const bi = findInc(best);
  callAnswer(bi);
  if (bi && scMode === 'map' && !bi.wf && c < SC_MAP) flyTo(bi);
  dirty();
  if (hh !== null) ui();
  if ((best !== null || hh !== null) && isMob()) setMobTab('detail');
});
// 地圖現場模式：雙擊放大中的案件進入戰術指揮
cv.addEventListener('dblclick', () => {
  if (cell() < SC_MAP) return;
  const inc = findInc(sel);
  if (inc && tacHas(inc) && (tacUnlocked() || inc.train)) {
    fly = null;
    tacOpen(inc);
    dirty();
  }
});
/** 開機中：城市還沒蓋好，不回應視窗大小變化 */
let booting = false;
/** 地圖畫布配合版面大小；大小沒變就不動，免得白白清掉畫面（點設施時閃一下）。變了就立刻重畫，不留一幀空白 */
/** @param {boolean} [later] 主迴圈接著就會畫地圖，不必先畫一次 */
function size(later) {
  const w = $('mapwrap'),
    d = window.devicePixelRatio || 1;
  // 手機切到別的分頁時地圖隱藏、寬高為 0：只記下看不到，縮放基準、鏡頭與畫布都留著，切回來位置不變
  if (!w.clientWidth || !w.clientHeight) {
    cw = ch = 0;
    return;
  }
  if (d === dpr && w.clientWidth === cw && w.clientHeight === ch && cv.width === Math.round(cw * d)) return;
  if (d !== dpr) mapBgReset();
  SKY_CACHE.ok = false;
  dpr = d;
  cw = w.clientWidth;
  ch = w.clientHeight;
  base = Math.max(13, Math.min(cw, ch) / 25);
  cv.width = Math.round(cw * dpr);
  cv.height = Math.round(ch * dpr);
  if (ctxMain) ctxMain.setTransform(dpr, 0, 0, dpr, 0, 0);
  clamp();
  const swEl = document.getElementById('scenewrap');
  if (swEl && swEl.style.display !== 'none') sizeScene();
  if (S) flyResume();
  if (S && !later) draw();
}
window.addEventListener('resize', () => {
  if (booting) return; // 城市還沒蓋好，開完機會再量一次
  size();
  if (TAC.open) sizeTac();
});
// 雙擊現場畫面進入戰術指揮
scv.addEventListener('dblclick', () => {
  const inc = findInc(sel);
  if (inc && tacHas(inc) && (tacUnlocked() || inc.train)) {
    tacOpen(inc);
    dirty();
  }
});
registerUiHost({
  isTacOpen: () => Boolean(TAC.open),
  getTacGroups: () => TAC_GRP,
  syncTacTop: () => {
    if (TAC.open) {
      tTopH = '';
      tacUI();
    }
  },
  isPaused: () => paused,
  openMenu: (v) => titleOpen(v, true),
  isHeatOn: () => Boolean(mapHeatOn),
  isTrafficOn: () => Boolean(mapTrafficOn),
  getIncidents: () => {
    const out = [];
    for (const inc of S.inc) {
      const kd = KIND[inc.k] || { n: inc.k, c: '' };
      out.push({
        id: inc.id,
        title: inc.nm || inc.n || kd.n || inc.k,
        addr: inc.addr || '',
        cat: kd.c || '',
        lvl: inc.pm?.lvl || 0,
        urgent: Boolean(inc.req || incNoUnit(inc)),
        canTac: Boolean(tacUnlocked() || inc.train),
        isDuty: false,
      });
    }
    for (const d of S.duties) {
      out.push({
        id: d.id,
        title: d.n || '公務勤務',
        addr: d.addr || '',
        cat: '公務',
        lvl: 0,
        urgent: !d.unit,
        canTac: false,
        isDuty: true,
      });
    }
    return out;
  },
  getUnits: () =>
    S.units.map((u) => {
      const stInfo = ST[u.st];
      const codeInfo = CODE[u.code];
      return {
        id: u.id,
        cs: u.cs,
        code: u.code,
        typeName: codeInfo ? codeInfo.n : u.code,
        stationName: SPOT[u.si]?.n || u.stn || '',
        status: u.st,
        statusLabel: stInfo ? stInfo[0] : u.st,
      };
    }),
  selectIncident: (id) => {
    selInc(id);
    if (isMob()) setMobTab('detail');
  },
  selectDuty: (id) => {
    sel = id;
    selU = null;
    const d = S.duties.find((x) => x.id === id);
    if (d) center(d);
    if (isMob()) setMobTab('detail');
    dirty();
    ui();
  },
  focusUnit: (id) => {
    const u = findUnit(id);
    if (!u) return;
    rosterOn = false;
    rsh = '';
    selU = u.id;
    if (isMob()) setMobTab('map');
    center(u);
    dirty();
    ui();
  },
  openTac: (id) => {
    const inc = findInc(id);
    if (!inc || !(tacUnlocked() || inc.train)) return false;
    tacOpen(inc);
    dirty();
    return true;
  },
  togglePause: () => {
    const b = $('btnPause');
    if (b) b.click();
    return paused;
  },
  openHq: () => {
    hqFocus();
  },
  toggleRoster: () => {
    const b = $('btnRoster');
    if (b) b.click();
  },
  openRoe: () => {
    roeOpen();
  },
  openGarage: () => {
    garageOpen();
  },
  toggleHeat: () => {
    const b = $('zHeat');
    if (b) b.click();
    return Boolean(mapHeatOn);
  },
  toggleTraffic: () => toggleTrafficLayer(),
  swapView: () => {
    const b = $('zSwap');
    if (b) b.click();
  },
});
let faults = 0;
/** 上一格遊戲自己花的時間（毫秒）與當時的畫面，供督察室判斷卡頓來源 */
let loopWork = 0,
  loopAt = '';
let frameN = 0,
  warmN = 0;
function loop(ts) {
  const fms = ts - last,
    dt = Math.min(0.05, fms / 1000 || 0);
  last = ts;
  if (fms > 0 && fms < 1000) inspFrame(fms, loopWork, loopAt, FRAME.ms, ts);
  const w0 = performance.now();
  FRAME.t0 = FRAME.at = w0;
  SFX.hush = TSTG.on; // 標題背景的示範現場不出聲
  try {
    frameFit();
    titleStageStep(dt);
    quickStep();
    // 戰術畫面開著時整體時間放慢（戰略與戰術共用同一個時鐘）
    if (!paused && !mgmtHeld()) {
      if (TAC.open) {
        tacPaceTick();
        step(dt * TAC.spd);
      } else if (WMU.on)
        for (let i = wmgRate(); i > 0; i--) step(dt * TAC_PACE.hold); // 規劃水源時放慢；練習場等車時快轉
      else {
        // 快轉拆成多步、每步同樣的 dt，同一種子結果不變（新手引導「等案件結案」也會自動快轉）
        const ff = spdEff();
        for (let i = 0; i < ff; i++) step(dt);
      }
    }
    // 需要玩家決定的事件：戰略速度回到 1×
    const slow = speedWatch({
      inc: S.inc,
      sday: S.sday,
      autoDispatch: !!(S.cc && S.cc.disp > 0 && S.cc.dispOn),
      major: spdMajor,
    });
    if (slow && getSimSpeed() > 1) {
      setSimSpeed(1);
      spdSync();
      uiToast('速度回到 1×', slow, 'info', 2500);
    }
    spdSync();
    if (++warmN % 8 === 0) hospWarm();
    trainStep();
    frameMark('sim');
    if (TAC.open) drawTac();
    else {
      // 手機版切到其他分頁時地圖收起、畫布寬高為 0：不畫地圖，後面的介面更新照常
      if (cw > 0 && ch > 0) {
        flyStep(ts);
        zoomStep(fms);
        draw();
      }
      if (((++frameN & 1) === 0 || FRAME.scene) && !FRAME.wait) {
        drawScene();
        drawDetailScene();
        FRAME.scene = false;
      }
    }
    frameMark('draw');
    sirenTick();
    inspTick();
    uiT += dt;
    // 這一格已經花了不少時間（新案件進線、換地圖底圖）就晚一兩格再更新面板，不擠在同一格
    if (uiT > 0.28 && !TSTG.on && (performance.now() - w0 < 8 || ++FRAME.late > 2)) {
      uiT = FRAME.late = 0;
      ui(TAC.open);
      if (TAC.open) tacUI();
    }
    if (msg) {
      mt += dt;
      if (mt > 5) {
        msg = '';
        mt = 0;
        dh = '';
      }
    } else mt = 0;
  } catch (err) {
    faults++;
    console.error(err);
    inspErr(err, '主迴圈');
    msg = '系統異常已跳過一次更新（' + faults + '）';
    mt = 0;
    dh = '';
  }
  SFX.hush = false;
  frameMark('ui');
  FRAME.t0 = 0;
  loopWork = performance.now() - w0;
  loopAt = TAC.open ? '戰術' : sel === HQ_ID ? '局本部' : selStn !== null ? '分隊' : selHosp !== null ? '醫院' : '地圖';
  requestAnimationFrame(loop);
}
/** 載入畫面後三個階段各有幾步，對應 buildSteps、resetSteps 與 bootSteps 裡的 yield */
const BOOT_N = { city: 9, fleet: 3, title: 2 };
/** 開機的各個步驟 @returns {Generator<[string, string], void>} */
function* bootSteps() {
  size();
  yield* resetSteps();
  mapBgReset(true);
  yield ['title', '佈置示範現場'];
  titleOpen();
  titleStageStep(1 / 60);
  yield ['title', '繪製全市地圖'];
  last = performance.now();
  loop(last);
}
function bootDone() {
  booting = false;
  if (window.hcfbBoot) window.hcfbBoot.done();
  if (!storageAvailable())
    uiToast(
      '無法使用本機儲存',
      '存檔與設定只保留到關閉分頁。請從右上角「⚙ 選單」→「存檔」匯出存檔檔，下次再匯入。',
      'warn',
      9000,
    );
}
/** 一步步開機，步驟之間讓瀏覽器更新載入畫面；離上次更新不久就直接接著做，速度快的電腦不會因此變慢 */
function bootRun() {
  const it = bootSteps(),
    n = { city: 0, fleet: 0, title: 0 };
  let shown = 0;
  const go = () => {
    shown = performance.now();
    for (;;) {
      const r = it.next();
      if (r.done) return bootDone();
      const [k, tx] = /** @type {[string, string]} */ (r.value);
      if (window.hcfbBoot) window.hcfbBoot.stage(k, n[k]++ / BOOT_N[k], tx);
      if (document.hidden || performance.now() - shown < 24) continue;
      // 等畫面真的更新過再做下一步；分頁中途被切到背景時 rAF 不會來，改由計時器接手
      let on = false;
      const next = () => {
        if (on) return;
        on = true;
        go();
      };
      requestAnimationFrame(() => setTimeout(next));
      setTimeout(next, 250);
      return;
    }
  };
  // 第一步之前先讓「程式載入完成」畫出來
  setTimeout(go);
}
if (RNG_QS.get('pause') === '1') {
  // 測試用：?pause=1 一次做完、先暫停、不開標題，避免即時畫面迴圈在測試開始前推進模擬
  size();
  reset();
  mapBgReset(true);
  paused = true;
  requestAnimationFrame(loop);
  bootDone();
} else {
  booting = true;
  bootRun();
}
