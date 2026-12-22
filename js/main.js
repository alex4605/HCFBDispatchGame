// @ts-check
// 面板更新、鍵盤與地圖互動、主迴圈（DOM 工具見 js/ui/dom.js；按鈕分派見 js/ui/main-events.js）
'use strict';
let rh = '',
  dh = '',
  hud = '',
  mobTab = 'map';
const isMob = () => isPhone();
function syncMobNav() {
  const app = $('app');
  if (!app) return;
  const eff = mobTab === 'hq' ? 'detail' : mobTab;
  if (app.dataset.mobtab !== eff) app.dataset.mobtab = eff;
  const nav = $('mobNav');
  if (nav) {
    const activeKey = eff === 'detail' && typeof HQ_ID !== 'undefined' && sel === HQ_ID ? 'hq' : eff;
    for (const btn of nav.querySelectorAll('button[data-mobtab]')) {
      btn.classList.toggle('on', btn.dataset.mobtab === activeKey);
    }
  }
}
function setMobTab(tab) {
  mobTab = tab;
  const app = $('app');
  if (app) app.classList.remove('mob-menu-open');
  if (tab === 'hq' && typeof hqFocus === 'function') hqFocus();
  syncMobNav();
  // 切分頁會改變「管理中暫停」是否成立，立即刷新頂欄標示
  if (typeof dirty === 'function') dirty();
  if (isMob()) {
    requestAnimationFrame(() => {
      size();
      if (typeof HQ_ID !== 'undefined' && sel === HQ_ID) {
        if (hqTab === 'cc' && typeof drawCCView === 'function') drawCCView();
        else if (hqTab !== 'cc' && typeof drawHQDeptView === 'function') drawHQDeptView(hqTab);
      }
    });
  }
}
/** 上次捲到畫面內的局處分頁 */
let hqTabSeen = '';
function ui() {
  reindex();
  // 平板：開啟局本部、訓練中心等長頁時加寬右側詳情欄（CSS 只在 821～1280px 生效）
  const mainW = document.querySelector('main');
  const detW =
    (typeof HQ_ID !== 'undefined' && sel === HQ_ID) ||
    (typeof SCHOOL_ID !== 'undefined' && (sel === SCHOOL_ID || sel === POL_TC_ID || sel === MTN_TC_ID));
  if (mainW && mainW.classList.contains('detw') !== detW) {
    mainW.classList.toggle('detw', detW);
    // 上下堆疊版面（821～1024px）：切到長頁時回到頂端，詳情欄就在眼前
    if (detW && !isPhone() && window.innerWidth <= 1024) window.scrollTo(0, 0);
    if (typeof size === 'function') requestAnimationFrame(size);
  }
  const hqp = typeof hqPending === 'function' ? hqPending() : { total: (S.donations || []).length, tip: '' };
  const trfSum = typeof trafficHudSummary === 'function' ? trafficHudSummary() : null;
  const hs =
    S.day +
    '|' +
    Math.floor(S.t) +
    '|' +
    S.money +
    '|' +
    Math.round(S.rep) +
    '|' +
    Math.round(typeof pubGet === 'function' ? pubGet() : 0) +
    '|' +
    S.score +
    '|' +
    hqp.total +
    '|' +
    hqp.tip +
    '|' +
    (trfSum ? trfSum.label : '');
  if (hs !== hud) {
    hud = hs;
    $('hDay').textContent = S.day;
    $('hClock').textContent = gameClock();
    $('hMoney').textContent = fmtMoney(S.money);
    $('hRep').textContent =
      Math.round(S.rep) + (S.repLast && S.t - S.repLast.t < 4 ? ' +' + S.repLast.g.toFixed(1) : '');
    $('hScore').textContent = S.score;
    const hp = $('hPub');
    if (hp && typeof pubGet === 'function') {
      const pv = Math.round(pubGet());
      hp.textContent = String(pv);
      hp.style.color = pv >= 65 ? 'var(--grn)' : pv >= 45 ? '' : 'var(--red)';
      const cp = $('chipPub');
      if (cp)
        cp.title =
          '民意輿情 ' +
          pv +
          '（' +
          pubLabel(pv) +
          '）：市民對消防局的整體觀感，隨日常勤務表現變動；議會關係會慢慢回歸到民意值';
    }
    let fr = 0;
    if (S.ix) for (let i = 0; i < S.nst; i++) fr += S.ix.idle[i];
    $('hIdle').textContent = fr + '/' + S.units.length;
    const ht = $('hTraffic');
    if (ht && trfSum) {
      ht.textContent = trfSum.label;
      ht.style.color = trfSum.color;
    }
    const ct = $('chipTraffic');
    if (ct && trfSum && trfSum.tooltip) ct.title = trfSum.tooltip;
    const bh = $('btnHQ');
    if (bh) {
      bh.textContent = hqp.total ? '局本部 (' + hqp.total + ')' : '局本部';
      bh.classList.toggle('has-don', hqp.total > 0);
      bh.title = hqp.tip
        ? '局本部｜' + hqp.tip + '（點選開啟局本部選單）'
        : '定位並開啟局本部各局處選單（點選地圖上局本部亦可開啟）';
    }
  }
  {
    const hh = $('hHold'),
      hv = !mgmtHeld();
    if (hh && hh.hidden !== hv) hh.hidden = hv;
  }
  {
    const sb = $('btnSday'),
      t = typeof sdayHud === 'function' ? sdayHud() : '';
    if (sb) {
      if (sb.textContent !== t) sb.textContent = t;
      if (sb.hidden !== !t) sb.hidden = !t;
    }
  }
  const b = callsHTML() + relGaugeHTML();
  if (b !== rh) {
    rh = b;
    morph($('calls'), b);
  }
  {
    const mc = $('mobCallCnt');
    if (mc) {
      const cnt = callsN();
      const urg = S.inc.some((i) => i.req || !onScene(i).length);
      mc.hidden = !cnt;
      if (cnt) mc.textContent = cnt > 99 ? '99+' : String(cnt);
      mc.classList.toggle('urg', urg);
    }
    const mh = $('mobHqCnt');
    if (mh) {
      mh.hidden = !hqp.total;
      if (hqp.total) mh.textContent = hqp.total > 99 ? '99+' : String(hqp.total);
    }
    syncMobNav();
  }
  if (!(document.activeElement && document.activeElement.id === 'note')) {
    const c = detailHTML();
    if (c !== dh) {
      const lb = $('logbox');
      const follow = !lb || lb.scrollTop + lb.clientHeight >= lb.scrollHeight - 6;
      dh = c;
      morph($('detail'), c);
      if (typeof selStn !== 'undefined' && selStn !== null && typeof drawStnView === 'function') drawStnView();
      if (typeof drawTCView === 'function') drawTCView();
      if (typeof HQ_ID !== 'undefined' && sel === HQ_ID) {
        if (hqTab === 'cc' && typeof drawCCView === 'function') drawCCView();
        else if (hqTab !== 'cc' && typeof drawHQDeptView === 'function') drawHQDeptView(hqTab);
        // 手機局處分頁為橫向捲動列：切換後把目前局處捲進畫面
        if (hqTab !== hqTabSeen) {
          hqTabSeen = hqTab;
          const on = /** @type {HTMLElement | null} */ (document.querySelector('#detail .hqtab.on'));
          const bar = on && on.parentElement;
          if (on && bar && bar.scrollWidth > bar.clientWidth)
            bar.scrollLeft = Math.max(0, on.offsetLeft - bar.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2);
        }
      }
      const nb = $('logbox');
      if (nb && follow) nb.scrollTop = nb.scrollHeight;
    }
  }
  {
    const rp = $('roster');
    if (rosterOn) {
      const e = rosterHTML();
      if (e !== rsh) {
        rsh = e;
        morph(rp, e);
      }
      rp.classList.add('open');
    } else {
      if (rp.classList.contains('open')) rp.classList.remove('open');
      rsh = '';
    }
  }
  if (typeof opinionUpdate === 'function') opinionUpdate();
  if (typeof guideTick === 'function') guideTick();
  if (typeof dayRepTick === 'function') dayRepTick();
  if (typeof detNavTick === 'function') detNavTick();
}
function center(o) {
  cam.x = (o.x + 0.5) * cell() - cw / 2;
  cam.y = (o.y + 0.5) * cell() - ch / 2;
  clamp();
}

function dirty() {
  rh = dh = rsh = '';
}
// 進線列表在按下時就選取（列表每 0.28 秒重繪，等放開才算點擊容易落空）
function selInc(id) {
  sel = id;
  selU = null;
  const o = /** @type {any} */ (S.inc.find((x) => x.id === sel) || S.duties.find((x) => x.id === sel));
  if (o) {
    if (scMode === 'map' && S.inc.includes(o) && !o.wf) flyTo(o);
    else center(o);
  }
  dirty();
  ui();
}
$('calls').addEventListener('pointerdown', (e) => {
  const g = evEl(e).closest('[data-hq]');
  if (g && e.button === 0) {
    hqFocus(/** @type {HTMLElement} */ (g).dataset.hq);
    if (isMob()) setMobTab('detail');
    ui();
    return;
  }
  const b = evEl(e).closest('[data-sel]');
  if (!b || e.button !== 0) return;
  msg = '';
  selInc(+b.dataset.sel);
  if (isMob()) setMobTab('detail');
});
$('calls').addEventListener('pointerenter', () => {
  callsHover = true;
});
$('calls').addEventListener('pointerleave', () => {
  callsHover = false;
});
// ↑／↓ 在進線案件間切換；空白鍵暫停／繼續（輸入框內不作用）
document.addEventListener('keydown', (e) => {
  const inInput = /INPUT|TEXTAREA|SELECT/.test(evEl(e).tagName);
  if (e.key === 'Escape' && typeof helpOn !== 'undefined' && helpOn) {
    helpClose();
    return;
  }
  if (e.key === 'Escape' && typeof sfxPopOn !== 'undefined' && sfxPopOn) {
    sfxPopClose();
    return;
  }
  if (!inInput && e.key === '?' && typeof helpToggle === 'function') {
    e.preventDefault();
    helpToggle();
    return;
  }
  if (e.key === 'Escape' && typeof garageOn !== 'undefined' && garageOn) {
    garageTryClose();
    return;
  }
  if (e.key === 'Escape' && typeof emsTreeOn !== 'undefined' && emsTreeOn) {
    emsTreeClose();
    return;
  }
  if (e.key === 'Escape' && typeof roeOn !== 'undefined' && roeOn) {
    roeClose();
    return;
  }
  if (typeof garageOn !== 'undefined' && garageOn) {
    if ((e.key === 'r' || e.key === 'R') && !inInput) {
      e.preventDefault();
      garageRotateSel();
    }
    return;
  }
  if (TAC.open || inInput) return;
  if ((e.key === 'r' || e.key === 'R') && typeof roeOpen === 'function') {
    e.preventDefault();
    roeOpen('global');
    return;
  }
  if (e.key === '+' || e.key === '=' || e.key === '-' || e.key === '_') {
    e.preventDefault();
    const up = e.key === '+' || e.key === '=';
    // 新手引導自動加速中按「-」：關掉引導加速，回到自己設定的速度
    if (!up && spdGuideOn()) spdGuideOff();
    else stepSimSpeed(up ? 1 : -1);
    spdSync();
    return;
  }
  if (e.key === ' ' && evEl(e).tagName !== 'BUTTON') {
    e.preventDefault();
    paused = !paused;
    $('btnPause').textContent = paused ? '繼續' : '暫停';
    return;
  }
  if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
  const ids = [...document.querySelectorAll('#calls [data-sel]')].map(
    (x) => +(/** @type {HTMLElement} */ (x).dataset.sel || 0),
  );
  if (!ids.length) return;
  e.preventDefault();
  const i = sel !== null ? ids.indexOf(sel) : -1;
  selInc(ids[i < 0 ? 0 : (i + (e.key === 'ArrowDown' ? 1 : ids.length - 1)) % ids.length]);
});
bindMainClickRouter();
function closeMobMenu() {
  const a = $('app');
  if (a) a.classList.remove('mob-menu-open');
}
if ($('btnMobMenu')) {
  $('btnMobMenu').onclick = (e) => {
    e.stopPropagation();
    const a = $('app');
    if (a) a.classList.toggle('mob-menu-open');
  };
}
if ($('zLeg')) {
  $('zLeg').onclick = () => {
    const m = $('mapwrap');
    if (m) m.classList.toggle('leg-open');
    $('zLeg').classList.toggle('on', !!(m && m.classList.contains('leg-open')));
  };
}
$('btnPause').onclick = (e) => {
  paused = !paused;
  evEl(e).textContent = paused ? '繼續' : '暫停';
};
/** 自動派遣時仍要降速的進線：非一般等級案類、火警升級、特殊日案件、OHCA @param {Incident} inc */
function spdMajor(inc) {
  const d = KIND[inc.k];
  return (d && d.lv >= 1) || (inc.al || 0) >= 2 || !!inc.sd || !!(inc.pm && inc.pm.ohca);
}
/** 新手引導的自動加速倍數（沒有時為 1） */
function spdGuide() {
  return typeof guideFF === 'function' ? guideFF() : 1;
}
/** 新手引導的自動加速是否正在主導目前速度 */
function spdGuideOn() {
  return spdGuide() > getSimSpeed();
}
/** 實際的戰略速度：玩家設定與新手引導自動加速取大者 */
function spdEff() {
  return Math.max(spdGuide(), getSimSpeed());
}
/** 關掉新手引導這一步的自動加速 */
function spdGuideOff() {
  GUIDE.noFF = true;
  guideSave();
  dirty();
}
let spdShown = '';
/** 頂欄速度鈕顯示實際速度（含新手引導自動加速），有變化才更新 */
function spdSync() {
  const b = $('btnSpd');
  if (!b) return;
  const v = spdEff(),
    g = spdGuideOn(),
    k = v + (g ? 'g' : '');
  if (k === spdShown) return;
  const was = spdShown;
  spdShown = k;
  b.textContent = v + '×';
  b.classList.toggle('on', v > 1);
  b.classList.toggle('guide', g);
  b.setAttribute('aria-label', '遊戲速度 ' + v + ' 倍' + (g ? '（新手引導自動加速）' : ''));
  b.title = g
    ? '新手引導正在自動以 ' + v + ' 倍速等待結案；點此或按 - 恢復正常速度'
    : '戰略模式遊戲速度（+／- 鍵）：新進線、現場請求、MAYDAY 或災害時自動回到 1×；派遣員自動派遣時，一般進線不降速';
  if (g && was && !was.endsWith('g'))
    uiToast('新手引導：自動 ' + v + '×', '等待案件結案中，點右上角速度鈕可恢復正常速度', 'info', 3500);
}
$('btnSpd').onclick = () => {
  if (spdGuideOn()) spdGuideOff();
  else stepSimSpeed(1, true);
  spdSync();
};
$('btnHQ').onclick = () => {
  closeMobMenu();
  if (typeof hqFocus === 'function') hqFocus();
  if (isMob()) setMobTab('detail');
};
$('btnTC').onclick = () => {
  closeMobMenu();
  if (typeof tcOpen === 'function') tcOpen();
  if (isMob()) setMobTab('detail');
};
$('btnSday').onclick = () => {
  closeMobMenu();
  if (typeof hqFocus === 'function') hqFocus('mgmt');
  if (isMob()) setMobTab('detail');
};
$('btnRoster').onclick = () => {
  closeMobMenu();
  rosterOn = !rosterOn;
  rsh = '';
  if (rosterOn && isMob()) setMobTab('map');
  ui();
};
$('btnRoe').onclick = () => {
  closeMobMenu();
  if (typeof roeOpen === 'function') roeOpen('global');
};
$('btnSfx').onclick = () => {
  closeMobMenu();
  if (typeof sfxPopToggle === 'function') sfxPopToggle();
};
$('btnHelp').onclick = () => {
  closeMobMenu();
  if (typeof helpToggle === 'function') helpToggle();
};
if (typeof sfxSyncHeaderBtn === 'function') sfxSyncHeaderBtn();
$('btnFs').onclick = () => {
  closeMobMenu();
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(() => {});
};
function setZoom(z) {
  fly = null;
  const mx = cam.x + cw / 2,
    my = cam.y + ch / 2,
    old = cell();
  zoom = Math.max(0.12, Math.min(6, z));
  zoomT = performance.now();
  cam.x = (mx / old) * cell() - cw / 2;
  cam.y = (my / old) * cell() - ch / 2;
  clamp();
}
$('zIn').onclick = () => setZoom(zoom * 1.35);
$('zOut').onclick = () => setZoom(zoom / 1.35);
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
  const inc = S.inc.find((x) => x.id === sel);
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
  if (typeof toggleMapTrafficOn !== 'function') return false;
  const on = toggleMapTrafficOn();
  const zt = $('zTraf');
  if (zt) zt.classList.toggle('on', on);
  if (typeof uiToast === 'function') {
    uiToast(
      '即時路況圖層',
      on ? '已顯示道路即時路況色帶與回堵熱點' : '已隱藏路況色帶（背景路況模擬持續運作）',
      'info',
      2000,
    );
  }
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
    setZoom(zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12));
  },
  { passive: false },
);
/** @type {{ x: number, y: number, cx: number, cy: number, m: number } | null} */
let dg = null;
// 以畫布點 (sx, sy) 為中心縮放（雙指捏合用）
function setZoomAt(z, sx, sy) {
  fly = null;
  const old = cell(),
    wx = cam.x + sx,
    wy = cam.y + sy;
  zoom = Math.max(0.12, Math.min(6, z));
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
  if (best === null && typeof HQ_ID !== 'undefined') {
    const hq = SPOT.find((s) => s.n === '成德'),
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
  // 點到消防學校或緊鄰之警察局訓練中心
  if (
    SCHOOL &&
    best === null &&
    x >= SCHOOL.x0 &&
    x <= SCHOOL.x0 + SCHOOL.w &&
    y >= SCHOOL.y0 &&
    y <= SCHOOL.y0 + SCHOOL.h
  ) {
    sel = SCHOOL_ID;
    selU = null;
    dirty();
    if (isMob()) setMobTab('detail');
    return;
  }
  if (
    typeof POL_TC !== 'undefined' &&
    POL_TC &&
    best === null &&
    x >= POL_TC.x0 &&
    x <= POL_TC.x0 + POL_TC.w &&
    y >= POL_TC.y0 &&
    y <= POL_TC.y0 + POL_TC.h
  ) {
    sel = POL_TC_ID;
    selU = null;
    dirty();
    if (isMob()) setMobTab('detail');
    return;
  }
  if (
    typeof MTN_TC !== 'undefined' &&
    MTN_TC &&
    best === null &&
    x >= MTN_TC.x0 &&
    x <= MTN_TC.x0 + MTN_TC.w &&
    y >= MTN_TC.y0 &&
    y <= MTN_TC.y0 + MTN_TC.h
  ) {
    sel = MTN_TC_ID;
    selU = null;
    dirty();
    if (isMob()) setMobTab('detail');
    return;
  }
  // 點到分隊：右欄顯示分隊平面圖（只看不改）
  if (best === null && typeof stnHit === 'function') {
    const si = stnHit(x, y, c);
    if (si !== null) {
      sel = null;
      selU = null;
      selStn = si;
      dirty();
      ui();
      if (isMob()) setMobTab('detail');
      return;
    }
  }
  if (typeof selStn !== 'undefined') selStn = null;
  sel = best;
  selU = null;
  const bi = S.inc.find((i) => i.id === best);
  if (bi && scMode === 'map' && !bi.wf && c < SC_MAP) flyTo(bi);
  dirty();
  if (best !== null && isMob()) setMobTab('detail');
});
// 地圖現場模式：雙擊放大中的案件進入戰術指揮
cv.addEventListener('dblclick', () => {
  if (cell() < SC_MAP) return;
  const inc = S.inc.find((x) => x.id === sel);
  if (inc && tacHas(inc) && (tacUnlocked() || inc.train)) {
    fly = null;
    tacOpen(inc);
    dirty();
  }
});
function size() {
  const w = $('mapwrap');
  dpr = window.devicePixelRatio || 1;
  mapBgReset();
  cw = w.clientWidth;
  ch = w.clientHeight;
  base = Math.max(13, Math.min(cw, ch) / 25);
  cv.width = Math.round(cw * dpr);
  cv.height = Math.round(ch * dpr);
  if (ctxMain) ctxMain.setTransform(dpr, 0, 0, dpr, 0, 0);
  clamp();
  const swEl = document.getElementById('scenewrap');
  if (swEl && swEl.style.display !== 'none') sizeScene();
}
window.addEventListener('resize', () => {
  size();
  if (TAC.open) sizeTac();
});
// 雙擊現場畫面進入戰術指揮
scv.addEventListener('dblclick', () => {
  const inc = S.inc.find((x) => x.id === sel);
  if (inc && tacHas(inc) && (tacUnlocked() || inc.train)) {
    tacOpen(inc);
    dirty();
  }
});
size();
reset();
size();
// 測試用：?pause=1 載入後先暫停，避免即時畫面迴圈在測試開始前推進模擬
if (RNG_QS.get('pause') === '1') paused = true;
{
  const sv = saveNewest();
  if (sv) {
    msg = '偵測到存檔（第 ' + sv.slot + ' 格：' + saveDesc(sv.v) + '），可到局本部「秘書室」讀取';
    mt = -25;
  }
}
if (typeof registerUiHost === 'function') {
  registerUiHost({
    isTacOpen: () => Boolean(typeof TAC !== 'undefined' && TAC.open),
    getTacGroups: () => (typeof TAC_GRP !== 'undefined' ? TAC_GRP : []),
    syncTacTop: () => {
      if (typeof TAC !== 'undefined' && TAC.open) {
        tTopH = '';
        tacUI();
      }
    },
    isPaused: () => paused,
    isHeatOn: () => Boolean(mapHeatOn),
    isTrafficOn: () => Boolean(typeof mapTrafficOn !== 'undefined' && mapTrafficOn),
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
          urgent: Boolean(inc.req || !onScene(inc).length),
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
      const u = S.units.find((x) => x.id === id);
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
      const inc = S.inc.find((x) => x.id === id);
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
      if (typeof hqFocus === 'function') hqFocus();
    },
    toggleRoster: () => {
      const b = $('btnRoster');
      if (b) b.click();
    },
    openRoe: () => {
      if (typeof roeOpen === 'function') roeOpen();
    },
    openGarage: () => {
      if (typeof garageOpen === 'function') garageOpen();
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
}
let faults = 0;
let frameN = 0;
function loop(ts) {
  const fms = ts - last,
    dt = Math.min(0.05, fms / 1000 || 0);
  last = ts;
  if (fms > 0 && fms < 1000 && typeof inspFrame === 'function') inspFrame(fms);
  try {
    // 戰術畫面開著時整體時間放慢（戰略與戰術共用同一個時鐘）
    if (!paused && !mgmtHeld()) {
      if (TAC.open) step(dt * TAC.spd);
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
    trainStep();
    if (TAC.open) drawTac();
    else {
      flyStep(ts);
      draw();
      if ((++frameN & 1) === 0) {
        drawScene();
        if (typeof HQ_ID !== 'undefined' && sel === HQ_ID) {
          if (hqTab === 'cc' && typeof drawCCView === 'function') drawCCView();
          else if (hqTab !== 'cc' && typeof drawHQDeptView === 'function') drawHQDeptView(hqTab);
        } else if (typeof selStn !== 'undefined' && selStn !== null && typeof drawStnView === 'function') drawStnView();
        else if (typeof drawTCView === 'function') drawTCView();
      }
    }
    if (typeof sirenTick === 'function') sirenTick();
    if (typeof inspTick === 'function') inspTick();
    uiT += dt;
    if (uiT > 0.28) {
      uiT = 0;
      ui();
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
    if (typeof inspErr === 'function') inspErr(err, '主迴圈');
    msg = '系統異常已跳過一次更新（' + faults + '）';
    mt = 0;
    dh = '';
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
// 遊戲迴圈已啟動：移除 index.html 的載入畫面
{
  const boot = document.getElementById('boot');
  if (boot && boot.className !== 'err') boot.remove();
  if (!storageAvailable())
    uiToast(
      '無法使用本機儲存',
      '存檔與設定只保留到關閉分頁。請到局本部「秘書室」匯出存檔檔案，下次再匯入。',
      'warn',
      9000,
    );
}
