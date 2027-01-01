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
    const activeKey = eff === 'detail' && sel === HQ_ID ? 'hq' : eff;
    for (const btn of nav.querySelectorAll('button[data-mobtab]')) {
      btn.classList.toggle('on', btn.dataset.mobtab === activeKey);
    }
  }
}
function setMobTab(tab) {
  mobTab = tab;
  const app = $('app');
  if (app) app.classList.remove('mob-menu-open');
  if (tab === 'hq') hqFocus();
  syncMobNav();
  // 切分頁會改變「管理中暫停」是否成立，立即刷新頂欄標示
  dirty();
  if (isMob()) {
    requestAnimationFrame(() => {
      size();
      if (sel === HQ_ID) {
        if (hqTab === 'cc') drawCCView();
        else if (hqTab !== 'cc') drawHQDeptView(hqTab);
      }
    });
  }
}
/** 上次捲到畫面內的局處分頁 */
let hqTabSeen = '';
/** @param {boolean} [under] 戰術畫面蓋在上面：看不到的案件列表與詳情欄先不更新，關閉戰術時補上 */
function ui(under) {
  reindex();
  // 平板：開啟局本部、訓練中心等長頁時加寬右側詳情欄（CSS 只在 821～1280px 生效）
  const mainW = document.querySelector('main');
  const detW = (sel !== null && [HQ_ID, SCHOOL_ID, POL_TC_ID, MTN_TC_ID].includes(sel)) || !!placeSel();
  if (mainW && mainW.classList.contains('detw') !== detW) {
    mainW.classList.toggle('detw', detW);
    // 上下堆疊版面（821～1024px）：切到長頁時回到頂端，詳情欄就在眼前
    if (detW && !isPhone() && window.innerWidth <= 1024) window.scrollTo(0, 0);
    requestAnimationFrame(size);
  }
  const hqp = hqPending();
  const trfSum = trafficHudSummary();
  const hs =
    S.day +
    '|' +
    Math.floor(S.t) +
    '|' +
    S.money +
    '|' +
    Math.round(S.rep) +
    '|' +
    Math.round(pubGet()) +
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
      Math.round(S.rep) + (!isPhone() && S.repLast && S.t - S.repLast.t < 4 ? ' +' + S.repLast.g.toFixed(1) : '');
    $('hScore').textContent = S.score;
    const hp = $('hPub');
    if (hp) {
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
      t = sdayHud();
    if (sb) {
      if (sb.textContent !== t) sb.textContent = t;
      if (sb.hidden !== !t) sb.hidden = !t;
    }
  }
  headerFit();
  if (!under) {
    const b = callsHTML() + '<div class="callft">' + (dutyDrw ? '' : dutiesHTML()) + relGaugeHTML() + '</div>';
    if (b !== rh) {
      rh = b;
      morph($('calls'), b);
    }
  }
  {
    const mc = $('mobCallCnt');
    if (mc) {
      const cnt = callsN();
      const urg = S.inc.some((i) => i.req || incNoUnit(i));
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
    // 供水計畫會在詳情欄第一次用到時建立，所以戰術畫面蓋著時內容仍然要算，只是不更新頁面
    const c = detailHTML();
    if (c !== dh && !under) {
      const lb = $('logbox');
      const follow = !lb || lb.scrollTop + lb.clientHeight >= lb.scrollHeight - 6;
      dh = c;
      morph($('detail'), c);
      if (selStn !== null) drawStnView();
      else if (selHosp !== null) drawHospView();
      drawTCView();
      drawAmbCabins();
      if (sel === HQ_ID) {
        if (hqTab === 'cc') drawCCView();
        else if (hqTab !== 'cc') drawHQDeptView(hqTab);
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
  opinionUpdate();
  guideTick();
  dayRepTick();
  achTick();
  detNavTick();
}
function center(o) {
  flyWait = cw && ch ? null : { x: o.x, y: o.y, still: true };
  cam.x = (o.x + 0.5) * cell() - cw / 2;
  cam.y = (o.y + 0.5) * cell() - ch / 2;
  clamp();
}

function dirty() {
  rh = dh = rsh = '';
}
/** 已經接聽過的案件：每件只在第一次點開時響 @type {WeakSet<object>} */
const callHeard = new WeakSet();
/** 點開案件要響幾聲：同時進線幾通就幾聲；點過、已派遣或訓練案不響 @param {any} inc */
function callRings(inc) {
  if (!inc || inc.train || callHeard.has(inc)) return 0;
  callHeard.add(inc);
  return S.units.some((u) => u.inc === inc.id) ? 0 : inc.calls || 1;
}
/** 點開案件時的電話聲 @param {any} inc */
function callAnswer(inc) {
  const n = callRings(inc);
  if (n) sfxRings(n);
}
// 進線列表在按下時就選取（列表每 0.28 秒重繪，等放開才算點擊容易落空）
function selInc(id) {
  sel = id;
  selU = null;
  const o = /** @type {any} */ (findInc(sel) || S.duties.find((x) => x.id === sel));
  callAnswer(findInc(sel));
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
  if (e.key === 'Escape' && helpOn) {
    helpClose();
    return;
  }
  if (!inInput && e.key === '?') {
    e.preventDefault();
    helpToggle();
    return;
  }
  if (e.key === 'Escape' && garageOn) {
    garageTryClose();
    return;
  }
  if (e.key === 'Escape' && emsTreeOn) {
    emsTreeClose();
    return;
  }
  if (e.key === 'Escape' && WMU.on) {
    wmClose();
    return;
  }
  if (e.key === 'Escape' && borrowOn) {
    borrowClose();
    return;
  }
  if (e.key === 'Escape' && roeOn) {
    roeClose();
    return;
  }
  if (garageOn) {
    if ((e.key === 'r' || e.key === 'R') && !inInput) {
      e.preventDefault();
      garageRotateSel();
    }
    return;
  }
  if (TAC.open || inInput) return;
  if (e.key === 'r' || e.key === 'R') {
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
  return guideFF();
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
  hqFocus();
  if (isMob()) setMobTab('detail');
};
for (const [id, k] of [
  ['btnCity', 'city'],
  ['btnCouncil', 'council'],
  ['btnPol', 'polhq'],
  ['btnDoh', 'doh'],
])
  $(id).onclick = () => {
    closeMobMenu();
    hqFocus(k);
    if (isMob()) setMobTab('detail');
  };
$('btnTC').onclick = () => {
  closeMobMenu();
  tcOpen();
  if (isMob()) setMobTab('detail');
};
$('btnSday').onclick = () => {
  closeMobMenu();
  hqFocus('mgmt');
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
  roeOpen('global');
};
$('btnMenu').onclick = () => {
  closeMobMenu();
  titleOpen('main', true);
};
$('btnHelp').onclick = () => {
  closeMobMenu();
  helpToggle();
};
$('btnFs').onclick = () => {
  closeMobMenu();
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(() => {});
};
