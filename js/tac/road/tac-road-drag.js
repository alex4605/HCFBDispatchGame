// 車禍道路場面：拖曳車輛、緩撞車與拖吊車、移車動畫
'use strict';

/**
 * 道路畫布的指標事件；回傳 true 表示已處理。道路現場沒點到按鈕或車輛時回傳 false，交給一般的點選、下令與拖曳
 * @param {'down'|'move'|'up'} k @param {Incident} inc @param {number} x @param {number} y @param {PointerEvent} e
 */
function tacRoadPtr(k, inc, x, y, e) {
  const B = inc.tac,
    rd = B.traf.rd,
    G = tacRoadGeo(rd, B.traf.up, tW, tH),
    v = G.v,
    rs = tacRsRd(rd);
  if (k === 'down') {
    const hs = (TAC.rdHits || []).filter((o) => x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h),
      h = hs.find((o) => o.t === 'btn') || hs[0]; // 按鈕在最上層
    // 右鍵下令、正在選目標、框選，或點到站在車旁的小組：照一般現場處理
    if (
      rs &&
      (e.button === 2 ||
        !h ||
        (h.t !== 'btn' && (!!TAC.ord || e.shiftKey || e.ctrlKey || e.metaKey || tacRsSqAt(x, y))))
    )
      return false;
    if (h && h.t === 'btn') {
      if (h.id === 'auto') {
        tacRoadReset(B);
        msg = '全部車輛交回現場指揮依範本自動配置';
      } else if (h.id === 'zin') tacRoadZoom(inc, 1.3);
      else if (h.id === 'zout') tacRoadZoom(inc, 1 / 1.3);
      else if (h.id === 'near' || h.id === 'far') tacRsLook(inc, h.id === 'far');
      else if (h.id === 'exit') {
        TAC.road = false;
        tTopH = '';
        tacUI();
      } else if (h.id.startsWith('tpl:')) {
        rd.clMan = 0;
        const why = tacRoadTpl(B, h.id.slice(4));
        if (why) msg = why;
      } else if (h.id.startsWith('tool:')) tacRoadTool(inc, B, h.id.slice(5));
      else if (h.id.startsWith('rr:')) msg = tacRrDo(inc, B, h.id.slice(3));
      else if (h.id === 'open1') msg = tacRoadOpenLane(inc, B);
      else if (h.id === 'tow') {
        const why = tacRoadTow(inc, B);
        if (why) msg = why;
      }
      return true;
    }
    if (h && h.t === 'veh') {
      const p = tacRdAt(rd, h.id) || rd.pos[h.id];
      v.drag = { id: h.id, m: p.x, l: p.ln, x0: x, y0: y, mv: 0 };
    } else v.drag = { pan: 1, x0: x, y0: y, c0: v.c, oy0: v.oy };
    return true;
  }
  const d = v.drag;
  if (!d) return k === 'move' && !rs;
  if (k === 'move') {
    if (d.pan) {
      v.c = d.c0 - (x - d.x0) / (G.sg * v.s);
      v.oy = d.oy0 + y - d.y0;
    } else {
      if (Math.hypot(x - d.x0, y - d.y0) > 5) d.mv = 1;
      if (d.mv) {
        d.m = G.mx(x);
        d.l = G.yl(y);
      }
    }
    return true;
  }
  v.drag = null;
  if (d.pan) return true;
  if (d.id === 'tma') {
    // 防撞緩衝車：拖曳改位置、點一下切換斜停
    if (d.mv) rd.tmaP = { x: Math.round(d.m), ln: Math.max(rd.shd ? -1 : 0, Math.min(rd.ln - 1, d.l)), a: rd.tmaP.a };
    else rd.tmaP = { ...rd.tmaP, a: rd.tmaP.a ? 0 : 20 };
    tacRdMoveStep(inc, B, 0);
    msg = '高公局防撞車' + tacRdMvSay(rd, 'tma');
    return true;
  }
  const u = findUnit(d.id);
  if (!u) return true;
  const q = rs ? B.sq.find((/** @type {any} */ o) => o.u === u.id) : null;
  if (d.mv) msg = tacRdDrop(inc, B, u, d.m, d.l);
  else if (q && TAC.sq !== q.u) {
    // 道路現場：點車先選小組，再點一次才切換斜停
    tacSel(B, q.u);
    tBotH = '';
    tacUI();
  } else {
    tacRoadAngle(B, u);
    tacRdMoveStep(inc, B, 0);
    msg = u.cs + (rd.pos[u.id].a ? '：改斜停' : '：改順向停') + tacRdMvSay(rd, u.id);
  }
  return true;
}
/** 點到畫在車外的小組（人員或編號牌） @param {number} x @param {number} y */
const tacRsSqAt = (x, y) =>
  TAC.hits.some((h) => h.t === 'sq' && !h.veh && x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h);

/** 把車停到道路上的位置；回傳要顯示的訊息 @param {Incident} inc @param {TacticalState} B @param {Unit} u @param {number} m @param {number} l */
function tacRdDrop(inc, B, u, m, l) {
  const rd = B.traf.rd;
  tacRoadPlace(inc, B, u, m, l);
  tacRdMoveStep(inc, B, 0);
  const p = rd.pos[u.id],
    // 停到還開著的本向車道：封閉範圍跟著延伸到那條車道
    cl = tacRdCloseTo(B, p.ln);
  return (
    u.cs +
    '：停到' +
    (p.x > 0 ? '上游 ' : '下游 ') +
    Math.abs(p.x) +
    ' m、' +
    tacRdLaneN(rd, p.ln) +
    tacRdMvSay(rd, u.id) +
    (cl ? '，' + cl : '')
  );
}

/** 高公局防撞緩衝車（車頭朝 +x）：黃色車頭、白色車斗、車尾黃黑斜紋緩衝墊、車頂箭頭燈板 @param {CanvasRenderingContext2D} g @param {number} len @param {number} wid @param {number} on */
function tacRdTmaDraw(g, len, wid, on) {
  const hl = len / 2,
    hw = wid / 2;
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fillRect(-hl + 2, -hw + 2, len, wid);
  // 車尾緩衝墊（約 1/4 車長）
  const ab = len * 0.26;
  g.save();
  g.beginPath();
  g.rect(-hl, -hw * 0.9, ab, wid * 0.9);
  g.clip();
  g.fillStyle = '#f2c230';
  g.fillRect(-hl, -hw, ab, wid);
  g.strokeStyle = '#111';
  g.lineWidth = Math.max(2, wid * 0.12);
  for (let x = -hl - wid; x < -hl + ab + wid; x += wid * 0.4) {
    g.beginPath();
    g.moveTo(x, -hw);
    g.lineTo(x + wid * 0.5, hw);
    g.stroke();
  }
  g.restore();
  // 車斗與車頭
  g.fillStyle = '#e8e8e2';
  g.fillRect(-hl + ab, -hw, len * 0.5, wid);
  g.fillStyle = '#f2c230';
  g.fillRect(-hl + ab + len * 0.5, -hw, len * 0.24, wid);
  g.fillStyle = '#1e293b';
  g.fillRect(hl - len * 0.1, -hw * 0.75, len * 0.04, wid * 0.75);
  // 箭頭燈板（亮時琥珀色箭頭指向開放車道）
  g.fillStyle = '#111';
  g.fillRect(-hl + ab + len * 0.06, -hw * 0.7, len * 0.3, wid * 0.7);
  g.fillStyle = on ? '#ffb020' : '#5a3a10';
  g.font = '700 ' + Math.max(6, wid * 0.42).toFixed(1) + 'px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('➜', -hl + ab + len * 0.21, 0);
  g.strokeStyle = 'rgba(0,0,0,.6)';
  g.lineWidth = 0.8;
  g.strokeRect(-hl, -hw, len, wid);
}

/** 拖吊車（車頭朝 +x）：橘紅車頭、灰色平台、車尾吊臂 @param {CanvasRenderingContext2D} g @param {number} len @param {number} wid @param {number} T */
function tacRdTowDraw(g, len, wid, T) {
  const hl = len / 2,
    hw = wid / 2;
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fillRect(-hl + 2, -hw + 2, len, wid);
  g.fillStyle = '#6b7280';
  g.fillRect(-hl, -hw, len * 0.7, wid);
  g.fillStyle = '#4b5563';
  for (let i = 1; i < 6; i++) g.fillRect(-hl + (len * 0.7 * i) / 6, -hw, 1, wid);
  g.fillStyle = '#d9480f';
  g.fillRect(-hl + len * 0.7, -hw, len * 0.3, wid);
  g.fillStyle = '#1e293b';
  g.fillRect(hl - len * 0.1, -hw * 0.75, len * 0.04, wid * 0.75);
  // 吊臂與鋼索
  g.strokeStyle = '#f2c230';
  g.lineWidth = Math.max(1.5, wid * 0.12);
  g.beginPath();
  g.moveTo(-hl + len * 0.2, 0);
  g.lineTo(-hl - len * 0.08, 0);
  g.stroke();
  // 車頂黃色警示燈
  g.fillStyle = Math.floor(T * 3) % 2 ? '#ffb020' : '#7a5410';
  g.fillRect(-hl + len * 0.76, -hw * 0.5, len * 0.05, wid * 0.5);
  g.strokeStyle = 'rgba(0,0,0,.6)';
  g.lineWidth = 0.8;
  g.strokeRect(-hl, -hw, len, wid);
}

// ===== 移車中的車 =====
/** 畫面用的位置：模擬每秒跳一次，畫面平滑追上 @type {WeakMap<object, {x:number, ln:number}>} */
const TAC_RM_ANI = new WeakMap();
/** @param {TacRoad} rd @param {string|number} id */
function tacRdDrawAt(rd, id) {
  const a = /** @type {TacRoadPos & {mv:number}} */ (tacRdAt(rd, id));
  const m = rd.mv && rd.mv[id];
  if (!m) return a;
  const o = TAC_RM_ANI.get(m) || { x: a.x, ln: a.ln };
  o.x += (a.x - o.x) * 0.06;
  o.ln += (a.ln - o.ln) * 0.06;
  TAC_RM_ANI.set(m, o);
  return { ...a, x: o.x, ln: o.ln };
}
/** 移車中：虛線框標出要停的位置，箭頭線連過去 @param {CanvasRenderingContext2D} g @param {*} G @param {TacRoad} rd @param {string|number} id @param {number} x @param {number} y @param {number} len @param {number} wid */
function tacRdMvDraw(g, G, rd, id, x, y, len, wid) {
  const m = rd.mv && rd.mv[id],
    p = tacRdGoal(rd, id);
  if (!m || !p) return;
  const tx = G.sx(p.x),
    ty = G.ly(p.ln);
  g.save();
  g.strokeStyle = 'rgba(125,211,252,.85)';
  g.lineWidth = 1.2;
  g.setLineDash([5, 4]);
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(tx, ty);
  g.stroke();
  g.strokeRect(tx - len / 2, ty - wid / 2, len, wid);
  g.restore();
}
/** 訊息用：約幾秒停好、慢在哪裡 @param {TacRoad} rd @param {string|number} id */
function tacRdMvSay(rd, id) {
  const m = rd.mv && rd.mv[id];
  return m ? '，約 ' + tacRS(Math.ceil(m.t)) + '停好' + (m.why ? '（' + m.why + '）' : '') : '';
}
/** 拖曳中：先告訴玩家移過去要多久、為什麼 @param {CanvasRenderingContext2D} g @param {*} G @param {Incident} inc @param {TacticalState} B */
function tacRdDragDraw(g, G, inc, B) {
  const rd = B.traf.rd,
    d = TAC.rv.drag;
  if (!d || d.pan || !d.mv) return;
  const at = tacRdAt(rd, d.id);
  if (!at) return;
  const ln = Math.max(rd.shd ? -1 : 0, Math.min(rd.ln + rd.opp - 1, d.l)),
    c = tacRdMoveT(inc, B, d.id, at, { x: d.m, ln, a: at.a }),
    t1 = '移車約 ' + tacRS(c.T),
    t2 = c.why.join('、');
  g.save();
  g.font = '700 11px ' + FONT;
  const w = Math.max(g.measureText(t1).width, g.measureText(t2).width) + 14,
    h = t2 ? 34 : 20,
    x = Math.max(4, Math.min(tW - w - 4, G.sx(d.m) - w / 2)),
    y = Math.max(4, G.ly(d.l) - G.lw * 0.6 - h - 6);
  g.fillStyle = 'rgba(13,16,21,.92)';
  g.fillRect(x, y, w, h);
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = c.T >= 12 ? '#f0a050' : '#7dd3fc';
  g.fillText(t1, x + 7, y + 10);
  if (t2) {
    g.font = '10px ' + FONT;
    g.fillStyle = 'rgba(236,234,227,.8)';
    g.fillText(t2, x + 7, y + 25);
  }
  g.restore();
}
