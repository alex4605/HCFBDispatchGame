// 戰術畫面的輸入：指標、滾輪與雙指縮放、拖曳移動鏡頭、Shift＋拖曳框選與點擊平面圖
'use strict';

tcv.addEventListener('contextmenu', (e) => e.preventDefault());
// 指令按鈕滑過時，說明列顯示該指令的說明與不可執行的原因
{
  const tb = domEl('tacBot'),
    hv = (k) => {
      if (k !== TAC.hord) {
        TAC.hord = k;
        tBotH = '';
        tacUI();
      }
    };
  tb.addEventListener('mouseover', (e) => {
    const b = evEl(e).closest('[data-tord]');
    // 經過按鈕之間的縫隙不清掉，說明文字才不會一直換來換去
    if (b) hv(b.dataset.tord);
    else if (!evEl(e).closest('.tgrps')) hv(null);
  });
  tb.addEventListener('mouseleave', () => hv(null));
}
// 指標事件 → 戰術畫布座標（含寬螢幕放大與雙指縮放）
function tacPt(e) {
  const r = tcv.getBoundingClientRect();
  const inc = findInc(TAC.id),
    sx = (e.clientX - r.left) / TAC_UIS,
    sy = (e.clientY - r.top) / TAC_UIS,
    map = inc && inc.tac && tacMapOn(inc);
  // rail：指在左側樓層列上，不算點到底下的地圖
  return {
    ...viewToWorld(inc && tacRoadOn(inc) ? null : TAC.vz, sx, sy),
    sx,
    sy,
    rail: !!map && sx < tacRailW(inc && inc.tac),
  };
}
// 目前畫面的縮放鍵（換畫面就重置縮放）；道路配置模式有自己的縮放
function tacVzKey(inc) {
  if (!inc || !inc.tac) return '';
  if (inc.hist && inc.hist.view === 'ov') return 'ov';
  if (inc.hist && inc.hist.view === 'stn') return 'stn:' + inc.hist.stnView;
  if (tacRoadOn(inc)) return 'road';
  return 'tac:' + inc.id;
}
function tacVz(inc) {
  const k = tacVzKey(inc);
  if (!TAC.vz || TAC.vz.key !== k) TAC.vz = viewZoomNew(k);
  return TAC.vz;
}
// 縮放時右上角顯示倍率與還原鈕
const tacZoomBtn = document.createElement('button');
tacZoomBtn.id = 'tacZoomBtn';
tacZoomBtn.hidden = true;
tacZoomBtn.title = '看全圖（Home 鍵）；滾輪或 ＋－ 縮放，按住左／右鍵拖曳或 WASD 移動，手機用兩指';
tacZoomBtn.onclick = () => {
  const inc = findInc(TAC.id);
  if (inc && inc.tac) tacCamFit(inc);
  tacZoomSync();
};
domEl('tacMid').appendChild(tacZoomBtn);
function tacZoomSync() {
  const inc = findInc(TAC.id),
    v = inc && inc.tac && !tacRoadOn(inc) ? TAC.vz : null,
    h = v && tacMapOn(inc) ? tacCamHome(inc) : { z: 1, x: 0, y: 0 },
    z = v ? v.z : 1;
  const on = !!v && (Math.abs(z - h.z) > 0.01 || Math.hypot(v.x - h.x, v.y - h.y) > 24);
  if (tacZoomBtn.hidden === on) tacZoomBtn.hidden = !on;
  const t = (Math.abs(z - 1) > 0.05 ? '🔍 ' + z.toFixed(1) + '×　' : '') + '⤢ 看全圖';
  if (on && tacZoomBtn.textContent !== t) tacZoomBtn.textContent = t;
}
function tacZoomBy(f, sx, sy, dx, dy) {
  const inc = findInc(TAC.id);
  if (!inc || !inc.tac) return;
  if (tacRoadOn(inc)) {
    tacRoadZoom(inc, f, sx, sy);
    if (dx || dy) tacRoadPan(inc, -dx, -dy);
    return;
  }
  if (tacMapOn(inc)) tacCamBox(tacVz(inc), inc);
  viewZoomAt(tacVz(inc), f, sx, sy, tW, tH, dx, dy);
  tacZoomSync();
}
attachPinch(tcv, {
  start: () => {
    TAC.drag = null;
    TAC.mid = null;
    if (TAC.rv) TAC.rv.drag = null;
    TAC.hov = null;
    const inc = findInc(TAC.id);
    if (inc && inc.hist) {
      inc.hist.drag = null;
      if (inc.hist.routes) inc.hist.routes._drawing = null;
    }
  },
  move: (f, cx, cy, dx, dy) => {
    const r = tcv.getBoundingClientRect();
    tacZoomBy(f, (cx - r.left) / TAC_UIS, (cy - r.top) / TAC_UIS, dx / TAC_UIS, dy / TAC_UIS);
  },
});
tcv.addEventListener('pointermove', (e) => {
  const { x, y, rail } = tacPt(e);
  const inc = findInc(TAC.id);
  const M = TAC.mid;
  if (M) {
    // 左／右鍵按著要移動超過幾個像素才算拖曳，免得手抖點不到
    if (!M.on && Math.hypot(e.clientX - M.x, e.clientY - M.y) > 5) {
      M.on = true;
      TAC.drag = null;
      TAC.pin = null;
      tcv.style.cursor = 'grabbing';
    }
    if (M.on) {
      tacPan(M.x - e.clientX, M.y - e.clientY);
      M.x = e.clientX;
      M.y = e.clientY;
      return;
    }
  }
  if (inc && inc.hist && inc.hist.view === 'ov') {
    if (tacHistPtrMove(inc, x, y)) return;
  }
  if (inc && tacRoadOn(inc) && tacRoadPtr('move', inc, x, y, e)) return;
  if (TAC.drag) {
    TAC.drag.x1 = x;
    TAC.drag.y1 = y;
  }
  if (e.pointerType !== 'touch' && !TAC.pin) TAC.hov = rail ? null : { x, y };
});
tcv.addEventListener('pointerleave', (e) => {
  if (e.pointerType !== 'touch' && !TAC.pin) TAC.hov = null;
});
// 樓層只用按鈕（上方 ▲▼、左側樓層列）或 [ ] 鍵切換；滾輪只縮放地圖、不換層，避免誤觸
tcv.addEventListener(
  'wheel',
  (e) => {
    if (TAC.open) e.preventDefault();
    const inc = TAC.open && findInc(TAC.id);
    if (!inc) return;
    tacMenuClose();
    // 滾一格的距離各瀏覽器單位不同（像素、行、頁）
    const u = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1,
      dx = e.deltaX * u,
      dy = e.deltaY * u;
    if (e.shiftKey || Math.abs(dx) > Math.abs(dy)) {
      // Shift＋滾輪或觸控板左右滑：橫向移動
      tacPan(dx || dy, 0);
    } else {
      // 以游標為中心縮放；觸控板捏合（帶 Ctrl）每次的量比較小
      const r = tcv.getBoundingClientRect();
      tacZoomBy(
        Math.exp(e.ctrlKey ? -Math.max(-30, Math.min(30, dy)) * 0.01 : -Math.max(-100, Math.min(100, dy)) * 0.0016),
        (e.clientX - r.left) / TAC_UIS,
        (e.clientY - r.top) / TAC_UIS,
        0,
        0,
      );
    }
  },
  { passive: false },
);
// 滑鼠：左鍵只管選取（小組、房況），右鍵只管指示（放開時開選單，第一項是推薦行動）；已用快捷鍵選好指令時，左右鍵都是指定目標
// 左鍵或右鍵按著拖曳是移動鏡頭；Shift＋左鍵拖曳框選小組（Ctrl＋拖曳是加選）
// 觸控：點空間＝查看並釘選房況，連點兩下＝下預設行動
tcv.addEventListener('pointerdown', (e) => {
  const inc = findInc(TAC.id);
  if (!inc || !inc.tac) return;
  const B = inc.tac,
    P = tacPt(e),
    { x, y } = P;
  if (e.button === 1) {
    // 按住滑鼠中鍵拖曳地圖
    e.preventDefault();
    TAC.mid = { x: e.clientX, y: e.clientY, on: true };
    tcv.setPointerCapture(e.pointerId);
    return;
  }
  if (inc.hist && inc.hist.view === 'ov') {
    tacHistPtrDown(inc, x, y, e);
    return;
  }
  // 道路畫布：拖曳車輛與按鈕；道路現場的其餘點選照一般現場
  if (tacRoadOn(inc)) {
    if (TAC.mnu || !tacRsInc(inc)) tacMenuClose();
    if (tacRoadPtr('down', inc, x, y, e) || !tacRsInc(inc)) {
      tcv.setPointerCapture(e.pointerId);
      return;
    }
  }
  const hit = tacHitAt(P);
  // 道路很長：手機在道路現場一指拖曳也是移動鏡頭
  if ((e.pointerType !== 'touch' || tacRsInc(inc)) && !P.rail && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
    TAC.mid = { x: e.clientX, y: e.clientY, on: false };
    tcv.setPointerCapture(e.pointerId);
  }
  if (inc.hist && inc.hist.view === 'stn') {
    if (hit) tacHistStnCanvasClick(inc, hit);
    return;
  }
  if (TAC.touch !== (e.pointerType === 'touch')) {
    TAC.touch = e.pointerType === 'touch';
    tBotH = '';
  }
  // 選單開著時，左鍵點畫面只關選單，不下令
  if (tacMenuClose() && e.button !== 2) return;
  if (P.rail && !hit) return;
  if (e.pointerType === 'touch') {
    TAC.hov = { x, y, pin: 1 };
    if (TAC.mPane === 'tools' || TAC.mPane === 'side') {
      TAC.mPane = '';
      tTopH = tBotH = tSideH = '';
      tacUI();
    }
  }
  if (hit && hit.t === 'flr') {
    TAC.vf = hit.f;
    TAC.pin = null;
    TAC.hov = null;
    return;
  }
  if (
    hit &&
    hit.t === 'psychAct' &&
    TAC.ord === 'guide' &&
    e.button !== 2 &&
    !(TAC.guideTgt && TAC.guideTgt.kind === 'pol' && hit.kind === 'fam')
  ) {
    TAC.guideTgt = { kind: hit.kind, id: hit.id, label: hit.label };
    msg = '已選定引導對象【' + hit.label + '】，請點選目標房間或屋外安全區';
    tBotH = tSideH = '';
    tacUI();
    return;
  }
  if (hit && hit.t === 'sq' && e.button !== 2) {
    if (e.shiftKey || e.ctrlKey || e.metaKey) tacToggle(B, hit.id);
    else tacSel(B, hit.id);
    tBotH = '';
    tacUI();
    return;
  }
  if (e.button === 2) return; // 放開時沒有拖曳才開選單
  TAC.drag = { x0: x, y0: y, x1: x, y1: y, add: e.ctrlKey || e.metaKey, hit };
  tcv.setPointerCapture(e.pointerId);
});
tcv.addEventListener('pointerup', (e) => {
  const inc0 = findInc(TAC.id),
    M = TAC.mid;
  TAC.mid = null;
  if (M && M.on) {
    tcv.style.cursor = '';
    return;
  }
  if (M && e.button === 2) {
    if (!inc0 || !inc0.tac || (inc0.hist && inc0.hist.view === 'stn')) return;
    const { x, y } = tacPt(e);
    if (TAC.ord) {
      TAC.pin = null;
      tacClick(inc0, inc0.tac, tacSpotAt(x, y), x, y);
    } else tacMenuAsk(inc0, e, x, y);
    return;
  }
  if (inc0 && inc0.hist && inc0.hist.view === 'ov') {
    const { x: x0, y: y0 } = tacPt(e);
    if (tacHistPtrUp(inc0, x0, y0)) return;
  }
  if (inc0 && tacRoadOn(inc0)) {
    const p1 = tacPt(e);
    if (tacRoadPtr('up', inc0, p1.x, p1.y, e) || !tacRsInc(inc0)) return;
  }
  const d = TAC.drag;
  TAC.drag = null;
  if (!d) return;
  const inc = findInc(TAC.id);
  if (!inc || !inc.tac) return;
  const B = inc.tac;
  if (Math.hypot(d.x1 - d.x0, d.y1 - d.y0) > 8) {
    // 框選
    const x0 = Math.min(d.x0, d.x1),
      x1 = Math.max(d.x0, d.x1),
      y0 = Math.min(d.y0, d.y1),
      y1 = Math.max(d.y0, d.y1);
    const ids = Object.keys(TAC.sqp || {})
      .map((k) => (/^\d+$/.test(k) ? +k : k))
      .filter((id) => {
        const p = TAC.sqp[id];
        return p && p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1;
      });
    if (d.add) {
      for (const id of ids) if (TAC.ms.indexOf(id) < 0) TAC.ms.push(id);
    } else TAC.ms = ids;
    TAC.sq = TAC.ms[0] || null;
    TAC.ord = null;
    TAC.guideTgt = null;
    TAC.pin = null;
    if (ids.length) msg = '已選取 ' + TAC.ms.length + ' 組';
    tBotH = '';
    tacUI();
    return;
  }
  if (TAC.ord) {
    TAC.pin = null;
    TAC.lastClk = null;
    tacClick(inc, B, d.hit, d.x0, d.y0);
    return;
  }
  // 點違停的車：側欄翻到概況頁的違停卡片
  if (d.hit && d.hit.t === 'ill') {
    TAC.tab = 'ov';
    msg = '違停：在右側「概況」選擇廣播找車主、請警方拖吊或派人推開';
    tSideH = '';
    tacUI();
    return;
  }
  // 點可以詢問的人：開選單，選要問什麼
  if (d.hit && d.hit.t === 'civ') {
    tacMenuAsk(inc, e, d.x0, d.y0);
    return;
  }
  // 選了小組再點門：開這扇門的選單
  if (d.hit && d.hit.t === 'cell' && TAC.sq && tacDrAt(B, d.x0, d.y0, TAC.touch ? TAC_DR_TOUCH : TAC_DR_MOUSE)) {
    tacMenuAsk(inc, e, d.x0, d.y0);
    return;
  }
  // 滑鼠左鍵只管選取：點房間看房況，再點一次或點空地取消（小組在 pointerdown 就選了）；Ctrl＋左鍵等同右鍵
  if (e.pointerType !== 'touch') {
    if (e.ctrlKey) {
      tacMenuAsk(inc, e, d.x0, d.y0);
      return;
    }
    const h = d.hit && d.hit.t === 'cell' ? d.hit : null;
    if (h && !(TAC.pin && TAC.pin.f === h.f && TAC.pin.c === h.c)) {
      TAC.pin = { f: h.f, c: h.c, x: d.x0, y: d.y0 };
      TAC.hov = { x: d.x0, y: d.y0, pin: 1 };
    } else {
      TAC.pin = null;
      TAC.hov = null;
    }
    return;
  }
  if (d.hit && d.hit.t === 'cell') {
    const now = performance.now(),
      ck = 'c:' + d.hit.f + ',' + d.hit.c;
    if (TAC.lastClk && TAC.lastClk.k === ck && now - TAC.lastClk.t < 360) {
      TAC.lastClk = null;
      TAC.pin = null;
      tacClick(inc, B, d.hit, d.x0, d.y0);
      return;
    }
    TAC.lastClk = { k: ck, t: now };
    TAC.pin = { f: d.hit.f, c: d.hit.c, x: d.x0, y: d.y0 };
    TAC.hov = { x: d.x0, y: d.y0, pin: 1 };
    return;
  }
  if (TAC.pin) {
    TAC.pin = null;
    TAC.hov = null;
    TAC.lastClk = null;
    return;
  }
  TAC.lastClk = null;
  tacClick(inc, B, d.hit, d.x0, d.y0);
});
tcv.addEventListener('pointercancel', () => {
  TAC.drag = TAC.mid = null;
  tcv.style.cursor = '';
  const inc = findInc(TAC.id);
  if (inc && inc.hist) {
    inc.hist.drag = null;
    if (inc.hist.routes) inc.hist.routes._drawing = null;
  }
});
// 歷史性案件右側站點調色盤手拉至左側總覽地圖（支援滑鼠與觸控）
{
  const sdEl = document.getElementById('tacSide');
  if (sdEl) {
    sdEl.addEventListener('pointerdown', (e) => {
      if (e.button === 2) return;
      const el = evEl(e);
      if (el.closest('button')) return;
      const item = el.closest('[data-thdrag]');
      if (!item) return;
      const inc = findInc(TAC.id);
      if (!inc || !inc.hist || inc.hist.view !== 'ov') return;
      tacHistStartDragFromUI(inc, item.dataset.thdrag, e);
    });
  }
  window.addEventListener('pointermove', (e) => {
    if (!TAC.open) return;
    const inc = findInc(TAC.id);
    if (!inc || !inc.hist || inc.hist.view !== 'ov' || !inc.hist.drag) return;
    const { x, y } = tacPt(e);
    tacHistPtrMove(inc, x, y);
  });
  window.addEventListener('pointerup', (e) => {
    if (!TAC.open) return;
    const inc = findInc(TAC.id);
    if (!inc || !inc.hist || inc.hist.view !== 'ov' || !inc.hist.drag) return;
    const { x, y } = tacPt(e);
    tacHistPtrUp(inc, x, y);
  });
}
/** 可以詢問的人與違停的車：正要下別的指令時不擋住底下的房間與道路 */
const tacHitAsk = (h) => (h.t === 'ill' ? !TAC.ord : h.t !== 'civ' || !TAC.ord || TAC.ord === 'ask');
/** 指到什麼：樓層列（固定在螢幕上）只比對螢幕座標，其餘比對地圖座標 */
const tacHitAt = (P) =>
  TAC.hits.find((h) => {
    const [x, y] = h.scr ? [P.sx, P.sy] : [P.x, P.y];
    return !!h.scr === P.rail && tacHitAsk(h) && x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h;
  });
// 小組圖示疊在房間上時，以底下的空間為目標
const tacSpotAt = (x, y) =>
  TAC.hits.find(
    (h) =>
      /^(cell|side|psychAct|civ)$/.test(h.t) &&
      tacHitAsk(h) &&
      x >= h.x &&
      x <= h.x + h.w &&
      y >= h.y &&
      y <= h.y + h.h,
  );
// 右鍵：開選單
function tacMenuAsk(inc, e, x, y) {
  const hit = tacSpotAt(x, y);
  const sq = TAC.hits.find((h) => h.t === 'sq' && x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h);
  // 點在小組身上：沒有選取別組時就選這一組；車停在空地上則列小組指令
  if (sq && (!TAC.sq || !hit)) tacSel(inc.tac, sq.id);
  if (!hit && !sq) return;
  // 點在門上：列這扇門能做的事
  const dr = !sq && hit && hit.t === 'cell' ? tacDrAt(inc.tac, x, y, TAC.touch ? TAC_DR_TOUCH : TAC_DR_MOUSE) : null;
  tacMenuOpen(inc, dr || hit || { t: 'sq' }, e, x, y);
  tBotH = '';
  tacUI();
}
function tacClick(inc, B, hit, x, y) {
  const qs = tacSelList(B),
    q = qs[0];
  if (!q) {
    if (hit && hit.t === 'cell') {
      TAC.pin = { f: hit.f, c: hit.c, x, y };
      TAC.hov = { x, y, pin: 1 };
    }
    return;
  }
  // 精神急症「引導移動」兩步驟流程：先選對象（患者／家屬／員警），再點目的地（房間或屋外安全區）
  if (TAC.ord === 'guide') {
    if (hit && hit.t === 'psychAct' && TAC.guideTgt && TAC.guideTgt.kind === 'pol' && hit.kind === 'fam') {
      TAC.guideTgt.holdFam = hit.id;
    } else if (hit && hit.t === 'psychAct') {
      TAC.guideTgt = { kind: hit.kind, id: hit.id, label: hit.label };
      msg = '已選定引導對象【' + hit.label + '】，請點選目標房間或屋外安全區';
      tBotH = tSideH = '';
      tacUI();
      return;
    }
    if (!TAC.guideTgt) {
      msg = '請先點選要引導的對象（畫布上的患者／家屬／員警，或右側欄快速選擇鈕）';
      tBotH = '';
      tacUI();
      return;
    }
  }
  if (TAC.ord === 'ask') {
    if (!hit || hit.t !== 'civ') msg = '請點畫面上標著身分的人（' + (B.out ? '現場' : '建物門口或管理室') + '）';
    else {
      TAC.ord = null;
      tacAskGo(inc, B, hit.id);
    }
    tBotH = tSideH = '';
    tacUI();
    return;
  }
  let f = -1,
    c = 0,
    side = null;
  if (hit && hit.t === 'cell') {
    f = hit.f;
    c = hit.c;
  } else if (hit && hit.t === 'psychAct') {
    f = hit.f;
    c = hit.c;
  } else if (hit && hit.t === 'side') side = hit.s;
  else return;
  let ok = 0;
  qs.forEach((q, i) => {
    const k = TAC.ord ? tacClickOrd(B, q, TAC.ord, side, f) : tacDefOrd(B, q, hit);
    if (!k) {
      if (!i) msg = !TAC.ord ? q.cs + '：在這裡沒有可做的事' : '點鄰棟可下令幫浦組或義消做鄰棟周界防護';
      return;
    }
    // 道路現場：直接停到點的位置（路上任何一處）
    if (k === 'truck' && tacRsOn(B)) {
      const why = tacCan(B, q, 'truck');
      if (why) msg = q.cs + '：' + why.replace(/^拒絕：/, '');
      else if (tacRsTruck(inc, B, q, x, y)) ok++;
      return;
    }
    if ((k === 'truck' || k === 'cover') && !side) {
      if (!i) msg = k === 'truck' ? '移車請點選建物外的道路' : '鄰棟周界防護請點選鄰棟那一側';
      return;
    }
    if (
      TAC_NEEDT[k] &&
      k !== 'truck' &&
      k !== 'cover' &&
      k !== 'guard' &&
      k !== 'guide' &&
      !((k === 'force' || k === 'dctrl') && side) &&
      f < 0
    ) {
      if (!i) msg = '請點選建物內的房間';
      return;
    }
    // 破壞進入／門控進入：點在門附近就指定那扇門（站在較安全的一側）
    let door = null,
      c2 = c;
    if ((k === 'force' || k === 'dctrl') && f >= 0) {
      const d = tacDrAt(B, x, y, TAC_DR_ORD);
      if (d && d.f === f && (d.c === c || d.o === c)) [c2, door] = tacDrSide(B, q, f, d.c, d.o);
    }
    if (tacOrder(inc, q, k, f, c2, i > 0, side, door)) ok++;
  });
  if (ok && inc.hist && tacHistCmdOf(inc, B) === 'ai') {
    tacHistSetCmd(inc, tacHistIdxOf(inc, B), 'player');
  }
  if (qs.length > 1) msg = '下令 ' + ok + ' / ' + qs.length + ' 組';
  // 派過去的組數超過這裡施展得開的：說清楚，但照樣出發（可以當接手的）
  const kd = ok && !q.fch ? q.task : '',
    row = kd && (f >= 0 || kd === 'cover') ? tacTeamRow(B, kd, f, c) : null,
    on = row ? tacTeamOn(B, kd, f, c, side).length : 0;
  if (row && on > row.length)
    msg = (qs.length > 1 ? msg + '。' : '') + '這裡最多 ' + row.length + ' 組有幫助，現在派了 ' + on + ' 組';
  TAC.ord = null;
  TAC.guideTgt = null;
  tBotH = tSideH = '';
  tacUI();
}
