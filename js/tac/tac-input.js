// 戰術畫面的輸入：指標、雙指縮放、拖曳框選與點擊平面圖
'use strict';

tcv.addEventListener('contextmenu', (e) => e.preventDefault());
// 指令按鈕滑過時，說明列顯示該指令的說明與不可執行的原因
{
  const tb = document.getElementById('tacBot'),
    hv = (k) => {
      if (k !== TAC.hord) {
        TAC.hord = k;
        tBotH = '';
        tacUI();
      }
    };
  tb.addEventListener('mouseover', (e) => {
    const b = evEl(e).closest('[data-tord]');
    hv(b ? b.dataset.tord : null);
  });
  tb.addEventListener('mouseleave', () => hv(null));
}
// 指標事件 → 戰術畫布座標（含寬螢幕放大與雙指縮放）
function tacPt(e) {
  const r = tcv.getBoundingClientRect();
  return viewToWorld(TAC.vz, (e.clientX - r.left) / TAC_UIS, (e.clientY - r.top) / TAC_UIS);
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
tacZoomBtn.title = '還原縮放（兩指捏合縮放、兩指拖曳平移）';
tacZoomBtn.onclick = () => {
  if (TAC.vz) viewClamp(Object.assign(TAC.vz, { z: 1 }), tW, tH);
  tacZoomSync();
};
tcv.parentElement.appendChild(tacZoomBtn);
function tacZoomSync() {
  const z = TAC.vz && viewZoomed(TAC.vz) ? TAC.vz.z : 1;
  const on = z > 1.001;
  if (tacZoomBtn.hidden === on) tacZoomBtn.hidden = !on;
  const t = '🔍 ' + z.toFixed(1) + '× 還原';
  if (on && tacZoomBtn.textContent !== t) tacZoomBtn.textContent = t;
}
function tacZoomBy(f, sx, sy, dx, dy) {
  const inc = S.inc.find((i) => i.id === TAC.id);
  if (!inc || !inc.tac) return;
  if (tacRoadOn(inc)) {
    tacRoadZoom(f);
    return;
  }
  viewZoomAt(tacVz(inc), f, sx, sy, tW, tH, dx, dy);
  tacZoomSync();
}
attachPinch(tcv, {
  start: () => {
    TAC.drag = null;
    TAC.hov = null;
    const inc = S.inc.find((i) => i.id === TAC.id);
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
  const { x, y } = tacPt(e);
  const inc = S.inc.find((i) => i.id === TAC.id);
  if (inc && inc.hist && inc.hist.view === 'ov') {
    if (tacHistPtrMove(inc, x, y)) return;
  }
  if (inc && tacRoadOn(inc) && tacRoadPtr('move', inc, x, y, e)) return;
  if (TAC.drag) {
    TAC.drag.x1 = x;
    TAC.drag.y1 = y;
  }
  if (e.pointerType !== 'touch' && !TAC.pin) TAC.hov = { x, y };
});
tcv.addEventListener('pointerleave', (e) => {
  if (e.pointerType !== 'touch' && !TAC.pin) TAC.hov = null;
});
// 樓層只用按鈕（上方 ▲▼、左側樓層列）或 [ ] 鍵切換；滾輪不換層，避免誤觸
tcv.addEventListener(
  'wheel',
  (e) => {
    if (TAC.open) e.preventDefault();
    const inc = TAC.open && S.inc.find((i) => i.id === TAC.id);
    if (inc && tacRoadOn(inc)) tacRoadZoom(e.deltaY < 0 ? 1.2 : 1 / 1.2);
    else if (inc && e.ctrlKey) {
      // 觸控板捏合（瀏覽器送出 ctrl＋滾輪）：以游標為中心縮放
      const r = tcv.getBoundingClientRect();
      tacZoomBy(Math.exp(-e.deltaY * 0.01), (e.clientX - r.left) / TAC_UIS, (e.clientY - r.top) / TAC_UIS, 0, 0);
    }
  },
  { passive: false },
);
// 畫面點擊：未選指令時左鍵房間＝查看並釘選房況，右鍵或雙擊＝下智慧預設指令；已選指令時左鍵直接下令
tcv.addEventListener('pointerdown', (e) => {
  const inc = S.inc.find((i) => i.id === TAC.id);
  if (!inc || !inc.tac) return;
  const B = inc.tac,
    { x, y } = tacPt(e);
  if (inc.hist && inc.hist.view === 'ov') {
    tacHistPtrDown(inc, x, y, e);
    return;
  }
  // 道路配置模式：拖曳車輛、平移與按鈕，不走一般的點選與框選
  if (tacRoadOn(inc)) {
    tacRoadPtr('down', inc, x, y, e);
    tcv.setPointerCapture(e.pointerId);
    return;
  }
  const hit = TAC.hits.find((h) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h);
  if (inc.hist && inc.hist.view === 'stn') {
    if (hit) tacHistStnCanvasClick(inc, hit);
    return;
  }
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
  if (e.button === 2) {
    TAC.pin = null;
    TAC.lastClk = null;
    tacClick(inc, B, hit, e, x, y);
    return;
  }
  TAC.drag = { x0: x, y0: y, x1: x, y1: y, add: e.shiftKey || e.ctrlKey || e.metaKey, hit };
  tcv.setPointerCapture(e.pointerId);
});
tcv.addEventListener('pointerup', (e) => {
  const inc0 = S.inc.find((i) => i.id === TAC.id);
  if (inc0 && inc0.hist && inc0.hist.view === 'ov') {
    const { x: x0, y: y0 } = tacPt(e);
    if (tacHistPtrUp(inc0, x0, y0)) return;
  }
  if (inc0 && tacRoadOn(inc0)) {
    const p1 = tacPt(e);
    tacRoadPtr('up', inc0, p1.x, p1.y, e);
    return;
  }
  const d = TAC.drag;
  TAC.drag = null;
  if (!d) return;
  const inc = S.inc.find((i) => i.id === TAC.id);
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
    tacClick(inc, B, d.hit, e, d.x0, d.y0);
    return;
  }
  if (d.hit && d.hit.t === 'cell') {
    const now = performance.now(),
      ck = 'c:' + d.hit.f + ',' + d.hit.c;
    if (TAC.lastClk && TAC.lastClk.k === ck && now - TAC.lastClk.t < 360) {
      TAC.lastClk = null;
      TAC.pin = null;
      tacClick(inc, B, d.hit, e, d.x0, d.y0);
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
  tacClick(inc, B, d.hit, e, d.x0, d.y0);
});
tcv.addEventListener('pointercancel', () => {
  TAC.drag = null;
  const inc = S.inc.find((i) => i.id === TAC.id);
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
      const inc = S.inc.find((i) => i.id === TAC.id);
      if (!inc || !inc.hist || inc.hist.view !== 'ov') return;
      tacHistStartDragFromUI(inc, item.dataset.thdrag, e);
    });
  }
  window.addEventListener('pointermove', (e) => {
    if (!TAC.open) return;
    const inc = S.inc.find((i) => i.id === TAC.id);
    if (!inc || !inc.hist || inc.hist.view !== 'ov' || !inc.hist.drag) return;
    const { x, y } = tacPt(e);
    tacHistPtrMove(inc, x, y);
  });
  window.addEventListener('pointerup', (e) => {
    if (!TAC.open) return;
    const inc = S.inc.find((i) => i.id === TAC.id);
    if (!inc || !inc.hist || inc.hist.view !== 'ov' || !inc.hist.drag) return;
    const { x, y } = tacPt(e);
    tacHistPtrUp(inc, x, y);
  });
}
function tacClick(inc, B, hit, e, x, y) {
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
  if (TAC.ord === 'guide' && e.button !== 2) {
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
  let f = -1,
    c = 0,
    side = null;
  if (hit && hit.t === 'roof') {
    qs.forEach((s, i) => tacOrder(inc, s, 'roofres', B.F - 1, 0, i > 0));
    TAC.ord = null;
    TAC.guideTgt = null;
    tBotH = '';
    tacUI();
    return;
  }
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
    let k = e.button === 2 || !TAC.ord ? tacDefault(B, q, f, c) : TAC.ord;
    // 點道路：幫浦／雲梯車移車；排煙組在該側入口做正壓排煙；室內小組撤出（精神急症引導移動至屋外時保留 guide）
    if (side && k === 'guide') {
      /* 保留 guide，目的地為屋外安全區（f=-1） */
    } else if (side && B.exp[side] !== undefined && !B.sd[side].road) k = q.ty === 'pump' || q.vol ? 'cover' : '';
    else if (side && k !== 'truck' && k !== 'cover' && k !== 'guard' && k !== 'force' && k !== 'dctrl')
      k = tacIn(q)
        ? 'exit'
        : (q.ty === 'pump' || q.ty === 'ladder') && side !== q.tside
          ? 'truck'
          : q.ty === 'vent'
            ? 'ppv'
            : k;
    if (k === 'guard' && side) k = 'cover';
    if (k === 'cover' && !side && B.out && f >= 0) k = 'guard'; // 室外場景：點要保護的建物
    if (!k) {
      if (!i) msg = '點鄰棟可下令幫浦組或義消做鄰棟周界防護';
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
      const G = tacGeo(B);
      let bd = 20;
      for (const o of B.L.N[c].nb) {
        const [mx, my] = tacDoorMid(G, c, o),
          d = Math.hypot(mx - x, my - y);
        if (d < bd) {
          bd = d;
          door = o;
        }
      }
      if (door !== null) {
        const a = tacCel(B, f, c),
          b = tacCel(B, f, door);
        if (a.h + a.s * 0.3 > b.h + b.s * 0.3) {
          c2 = door;
          door = c;
        }
      }
    }
    if (tacOrder(inc, q, k, f, c2, i > 0, side, door)) ok++;
  });
  if (ok && inc.hist && tacHistCmdOf(inc, B) === 'ai') {
    tacHistSetCmd(inc, tacHistIdxOf(inc, B), 'player');
  }
  if (qs.length > 1) msg = '下令 ' + ok + ' / ' + qs.length + ' 組';
  TAC.ord = null;
  TAC.guideTgt = null;
  tBotH = tSideH = '';
  tacUI();
}
