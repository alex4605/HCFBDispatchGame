// 交通恢復的操作畫面：側欄卡片（事故車順序與方法、路肩、車道開放）、道路配置圖上的順序標記、車道名牌與移車動畫
'use strict';

/** 車道標示用的短原因（道路配置圖左側名牌） @param {Incident} inc @param {RoadBoard} B @param {number} l */
function tacRrLaneSt(inc, B, l) {
  const rd = B.traf.rd;
  if (l < 0) {
    const s = rd.sh ? rd.sh.st : 0;
    if (rd.shT) return ['供車輛通行', 'open'];
    const n = tacRdWx(B).filter((w) => w.st === 2).length;
    return [n ? '有 ' + n + ' 台事故車' : ['未確認', '確認中', '可使用', '清理中'][s], s === 2 ? 'ok' : 'shut'];
  }
  if (!tacRdClosed(rd, l)) return ['通行中', 'open'];
  const why = tacRrLaneWhy(inc, B, l);
  return why ? [why, 'shut'] : ['可以開放', 'can'];
}

/**
 * 側欄與道路配置圖共用的操作；回傳要顯示的訊息
 * @param {Incident} inc @param {TacticalState} B @param {string} v 動作:編號
 */
function tacRrDo(inc, B, v) {
  const [k, n] = v.split(':'),
    rd = B.traf && B.traf.rd;
  if (!rd || !tacRdHas(B)) return '';
  tSideH = '';
  if (k === 'pick') return tacRrPick(inc, B, +n);
  if (k === 'first') return tacRrPick(inc, B, +n, 1);
  if (k === 'shd' || k === 'tow') return tacRrSetHow(inc, B, +n, k);
  if (k === 'open') return tacRoadOpenLane(inc, B, +n);
  if (k === 'chk') return tacRrShdCheck(inc, B);
  if (k === 'pass') return tacRrPass(inc, B);
  if (k === 'sop') return tacRrSopTog(B);
  if (k === 'call') return tacRoadTow(inc, B) || '已通知拖吊車';
  if (k === 'hand' && rd.rec === 1) {
    tacRecHand(inc, B);
    return '交通恢復交給警方與拖吊業者';
  }
  return '';
}

/** 事故車一列的狀態文字 @param {Incident} inc @param {RoadBoard} B @param {TacRdWreck} w */
function tacRrWxSt(inc, B, w) {
  const rd = B.traf.rd;
  if (w.st === 3) return '已拖離';
  if (w.st === 2) return '停在' + tacRdShdN(rd);
  if (w.st === 1)
    return (
      ((rd.towX || 0) > 0
        ? '停工中'
        : (w.W || 0) - (w.w || 0) < (w.ap || 0)
          ? '拖吊車就位中'
          : w.do === 'shd'
            ? '移往' + tacRdShdN(rd)
            : '拖離中') +
      ' ' +
      tacRS(w.w)
    );
  return tacRrWhy(inc, B, w) || (w.q > 0 && tacRrWait(inc, B, w)) || '可以移走';
}

/** 卡片固定在側欄最上面：開著道路配置圖，或正在恢復交通；其他時候放在概況頁 @param {Incident} inc @param {TacticalState} B */
const tacRrHead = (inc, B) => (tacRoadOn(inc) && !tacRsOn(B)) || !!(B.traf && B.traf.rd && B.traf.rd.rec === 1);

/** 側欄卡片 @param {Incident} inc @param {RoadBoard} B */
function tacRrHTML(inc, B) {
  if (!tacRrOn(inc, B)) return '';
  const rd = B.traf.rd,
    wx = tacRdWx(B),
    own = rd.cl.filter((l) => l >= 0).length,
    bt = (v, lab, on, dis, ti) =>
      '<button data-rr="' +
      v +
      '"' +
      (on ? ' class="on" aria-pressed="true"' : '') +
      (dis ? ' disabled' : '') +
      (ti ? ' title="' + esc(ti) + '"' : '') +
      '>' +
      lab +
      '</button>';
  const towS =
    rd.tow === 3
      ? '事故車都移走了'
      : rd.tow === 2
        ? '拖吊車待命' + ((rd.bigT || 0) > 0 ? '，大型 ' + tacRS(rd.bigT) + '後到' : '')
        : rd.tow === 1
          ? '拖吊車 ' + tacRS(rd.towT) + '後到'
          : '還沒叫拖吊車';
  let h =
    '<div class="rrc' +
    (rd.rec === 1 ? ' on' : '') +
    '"><div class="rrh"><b>' +
    (rd.rec === 1 ? '恢復交通' : '移車與車道') +
    '</b><span>' +
    (own ? '封閉 ' + own + '／' + rd.ln + ' 車道' : '車道全部開放') +
    ((rd.qL || 0) > 15 ? ' · 回堵 ' + rd.qL + ' m' : '') +
    '</span></div><div class="rrs"><span>' +
    towS +
    '</span>' +
    (rd.tow ? '' : bt('call', '叫拖吊車')) +
    '</div>';
  // 事故車：依順序排在前面，其餘照現場位置
  const L = wx.map((w, i) => ({ w, i })).sort((a, b) => a.w.st - b.w.st || (a.w.q || 99) - (b.w.q || 99) || a.i - b.i);
  for (const { w, i } of L) {
    const how = tacRrHow(inc, B, w),
      why = tacRrShdWhy(inc, B, w),
      cS = tacRrCost(inc, B, w, 'shd'),
      cT = tacRrCost(inc, B, w, 'tow'),
      hard = w.st === 1 ? w.why : w.st ? '' : (how === 'shd' ? cS : cT).why.join('、');
    h +=
      '<div class="rrw' +
      (w.st >= 2 ? ' done' : w.st === 1 ? ' run' : '') +
      '">' +
      (w.st
        ? '<i class="rrq">' + (w.st === 1 ? '…' : '✓') + '</i>'
        : '<button class="rrq' +
          (w.q ? ' on' : '') +
          '" data-rr="pick:' +
          i +
          '" title="' +
          (w.q ? '取消排序' : '排進移車順序') +
          '" aria-label="' +
          esc(tacRdWxN(B, w) + (w.q ? '：第 ' + w.q + ' 台，按一下取消' : '：排進移車順序')) +
          '">' +
          (w.q || '＋') +
          '</button>') +
      '<span class="rrn"><b>' +
      esc(tacRdWxN(B, w)) +
      '</b><small>' +
      tacRdLaneN(rd, w.l) +
      (w.hv ? ' · 大型' : '') +
      ' · ' +
      esc(tacRrWxSt(inc, B, w)) +
      '</small>' +
      (hard ? '<small class="rrd">' + esc(hard) + '</small>' : '') +
      '</span>' +
      (w.st
        ? ''
        : '<span class="rrb">' +
          (w.q > 1 ? bt('first:' + i, '最先', 0, 0, '改成第一台移走') : '') +
          bt(
            'shd:' + i,
            '到' + (rd.shd ? '路肩' : '停車彎') + ' ' + tacRS(cS.T),
            how === 'shd',
            w.hv && !rd.shd,
            why || '先移到旁邊，最快讓出車道' + (cS.why.length ? '。' + cS.why.join('、') : ''),
          ) +
          bt(
            'tow:' + i,
            '拖離 ' + tacRS(cT.T),
            how === 'tow',
            0,
            (w.hv ? '直接吊離現場，較久，作業時要多封一個車道，但不佔路肩' : '直接拖離現場，較久，但不佔路肩') +
              (cT.why.length ? '。' + cT.why.join('、') : ''),
          ) +
          '</span>') +
      '</div>';
  }
  // 路肩
  const s = rd.sh ? rd.sh.st : 0,
    occ = [...new Set(tacRrShdOcc(inc, B).map((o) => o[2]))];
  h +=
    '<div class="rrl"><b>' +
    tacRdShdN(rd) +
    '</b><span>' +
    esc(tacRrLaneSt(inc, B, -1)[0] + (occ.length ? '，停著 ' + occ.length + ' 輛車' : '')) +
    '</span>' +
    (s === 0 ? bt('chk', '派人確認', 0, 0, '確認有沒有油漬、碎片和停放空間') : '') +
    (rd.k === 'fwy' || rd.k === 'viaduct'
      ? bt('pass', rd.shT ? '停止通行' : '供車通行', rd.shT, !rd.shT && !!tacRrPassWhy(inc, B), tacRrPassWhy(inc, B))
      : '') +
    '</div>';
  // 車道：由外側到內側
  for (let l = 0; l < rd.ln; l++) {
    const [t, c] = tacRrLaneSt(inc, B, l);
    h +=
      '<div class="rrl ' +
      c +
      '"><b>' +
      tacRdLaneN(rd, l) +
      '</b><span>' +
      esc(t) +
      '</span>' +
      (tacRdClosed(rd, l) ? bt('open:' + l, '開放', 0, c !== 'can', c === 'can' ? '' : t) : '') +
      '</div>';
  }
  if (rd.rec === 1)
    h +=
      '<div class="rrf">' +
      bt('sop', 'SOP 代排', !rd.sopX, 0, '開著時由 SOP 排順序、開放車道') +
      bt('hand', '交給警方，結案', 0, 0, '交通恢復交給警方與拖吊業者，現在結案') +
      '</div>' +
      '<div class="sub">' +
      (rd.sopX
        ? '由你決定順序與開放時機。'
        : S.t - (rd.recT || 0) < TAC_RR_GRACE
          ? 'SOP ' + tacRS(TAC_RR_GRACE - (S.t - (rd.recT || 0))) + '後開始代排，自己排第一台就由你決定。'
          : 'SOP 正在代排，自己排一台就改由你決定。') +
      '</div>';
  return h + '</div>';
}

// ===== 道路配置圖 =====
/** 移車動畫進度：模擬每秒跳一次，畫面平滑追上 @type {WeakMap<object, number>} */
const TAC_RR_ANI = new WeakMap();
/**
 * 事故車現在畫在哪裡：相對原位的位移（m、車道列），以及拖吊車離事故車多遠
 * @param {RoadBoard} B @param {TacRdWreck} w
 */
function tacRrPose(B, w) {
  if (w.st === 2) return { dx: (w.sx ?? w.x) - w.x, k: 1, far: 0, p: 1 };
  if (w.st !== 1) return { dx: 0, k: 0, far: 0, p: 0 };
  const W = w.W || 1,
    want = 1 - (w.w || 0) / W;
  let p = TAC_RR_ANI.get(w) ?? want;
  p = want < p || want - p > 0.3 ? want : p + (want - p) * 0.06;
  TAC_RR_ANI.set(w, p);
  // 前段倒車進來、中段上架，後段拉走
  const a = (w.ap || W * 0.25) / W,
    go = Math.max(0, ((p - a) / (1 - a) - 0.5) / 0.5),
    e = go * go * (3 - 2 * go);
  return {
    dx: w.do === 'shd' ? ((w.sx ?? w.x) - w.x) * e : -260 * go * go,
    k: w.do === 'shd' ? e : 0,
    far: (w.far || 60) * Math.max(0, 1 - p / a),
    p,
  };
}
/** 事故車的螢幕位置 @param {*} G @param {RoadBoard} B @param {TacRdWreck} w @param {number} x 節點中心（m） */
function tacRrXY(G, B, w, x) {
  const o = tacRrPose(B, w),
    y0 = G.ly(w.l),
    y1 = tacRrShdY(G, B.traf.rd);
  return { x: G.sx(x + o.dx), y: y0 + (y1 - y0) * o.k };
}
/** 路肩（或路邊停車彎）的螢幕 y @param {*} G @param {TacRoad} rd */
const tacRrShdY = (G, rd) => (rd.shd ? G.ly(-1) : G.top - G.lw * 0.5);

/** 路邊停車彎：沒有路肩的道路，確認後畫在車道外側 @param {CanvasRenderingContext2D} g @param {*} G @param {Incident} inc @param {RoadBoard} B */
function tacRrBayDraw(g, G, inc, B) {
  const rd = B.traf.rd;
  if (rd.shd || !tacRrOn(inc, B)) return;
  const [a, b] = tacRrShdSpan(rd),
    x0 = Math.min(G.sx(a), G.sx(b)),
    x1 = Math.max(G.sx(a), G.sx(b)),
    y = G.top - G.lw,
    ok = rd.sh && rd.sh.st === 2;
  g.fillStyle = '#2b2e34';
  g.beginPath();
  g.moveTo(x0 - G.lw, G.top);
  g.lineTo(x0, y);
  g.lineTo(x1, y);
  g.lineTo(x1 + G.lw, G.top);
  g.closePath();
  g.fill();
  g.strokeStyle = ok ? 'rgba(93,202,165,.8)' : 'rgba(236,234,227,.35)';
  g.lineWidth = 1;
  g.setLineDash(ok ? [] : [4, 4]);
  g.stroke();
  g.setLineDash([]);
  if (tacRdWx(B).some((w) => w.st === 2 || (w.st === 1 && w.do === 'shd'))) return;
  g.fillStyle = 'rgba(236,234,227,.6)';
  g.font = '10px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (x1 - x0 > 50) g.fillText('停車彎', (x0 + x1) / 2, y + G.lw / 2);
}

/** 作業中的拖吊車：跟著正在移走的事故車 @param {CanvasRenderingContext2D} g @param {*} G @param {RoadBoard} B @param {number} T */
function tacRrTowDraw(g, G, B, T) {
  const s = G.v.s,
    rd = B.traf.rd,
    inc = findInc(TAC.id);
  // 到場待命的拖吊車停在下游（正在作業的那一種不另外畫）
  if (inc && rd.tow === 2 && !tacRdWx(B).some((w) => w.st === 1 && !w.hv)) {
    const p = tacRdTowWait(inc, B),
      len = Math.max(16, 8 * s),
      wid = Math.max(6, Math.min(G.lw * 0.62, len / 2.6)),
      x = G.sx(p.x),
      y = G.ly(p.ln);
    g.save();
    g.translate(x, y);
    g.rotate(G.sg > 0 ? Math.PI : 0);
    tacRdTowDraw(g, len, wid, T);
    g.restore();
    g.fillStyle = 'rgba(242,194,48,.85)';
    g.font = '9px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillText('拖吊車待命', x, y + wid / 2 + 2);
  }
  for (const w of tacRdWx(B)) {
    if (w.st !== 1) continue;
    const o = tacRrPose(B, w),
      c = tacRrXY(G, B, w, w.x),
      len = Math.max(16, (w.hv ? 11 : 8) * s),
      wid = Math.max(6, Math.min(G.lw * 0.62, len / 2.6)),
      x = G.sx(w.a + o.dx - o.far) - (G.sg * len) / 2 - G.sg * 3;
    g.save();
    g.translate(x, c.y);
    g.rotate(G.sg > 0 ? Math.PI : 0); // 車頭朝下游，車尾對著事故車
    tacRdTowDraw(g, len, wid, T, !!w.hv);
    g.restore();
    if (o.far < 1) {
      g.strokeStyle = '#f2c230';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x + (G.sg * len) / 2, c.y);
      g.lineTo(G.sx(w.a + o.dx) + G.sg * 4, c.y);
      g.stroke();
    }
    g.fillStyle = '#f2c230';
    g.font = '9px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillText(w.hv ? '大型拖吊車' : '拖吊車', x, c.y + wid / 2 + 2);
  }
}

/** 事故車的順序標記：點一下排進順序，再點一次取消 @param {CanvasRenderingContext2D} g @param {*} G @param {Incident} inc @param {RoadBoard} B */
function tacRrBadges(g, G, inc, B) {
  if (!tacRrOn(inc, B)) return;
  const R = isMob() ? 12 : 10,
    /** @type {Array<[number, number]>} */
    put = [];
  const wx = tacRdWx(B),
    L = wx.map((w, i) => ({ w, i })).sort((a, b) => b.w.st - a.w.st); // 移走中的先佔位
  L.forEach(({ w, i }) => {
    if (w.st > 1) return;
    const c = tacRrXY(G, B, w, w.x);
    // 相鄰太近時往旁邊錯開，每個都點得到
    while (put.some((o) => Math.hypot(o[0] - c.x, o[1] - c.y) < R * 2)) c.x += R * 2 + 3;
    put.push([c.x, c.y]);
    g.beginPath();
    g.arc(c.x, c.y, R, 0, Math.PI * 2);
    g.fillStyle = w.st ? 'rgba(20,22,26,.85)' : w.q ? '#f2c230' : 'rgba(20,22,26,.85)';
    g.fill();
    g.lineWidth = 1.5;
    g.strokeStyle = w.st ? 'rgba(242,194,48,.3)' : w.q ? '#111' : 'rgba(236,234,227,.8)';
    g.stroke();
    if (w.st) {
      g.strokeStyle = '#f2c230';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(c.x, c.y, R - 1, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * tacRrPose(B, w).p);
      g.stroke();
      g.lineWidth = 1;
      return;
    }
    g.fillStyle = w.q ? '#111' : '#ecebe3';
    g.font = '700 12px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(w.q ? String(w.q) : '＋', c.x, c.y + 0.5);
    (TAC.rdHits ||= []).push({ t: 'btn', id: 'rr:pick:' + i, x: c.x - R, y: c.y - R, w: R * 2, h: R * 2 });
  });
  g.lineWidth = 1;
}

/** 左側的車道名牌：名稱與狀態，可以開放時點一下就開放 @param {CanvasRenderingContext2D} g @param {*} G @param {Incident} inc @param {RoadBoard} B */
function tacRrTags(g, G, inc, B) {
  const rd = B.traf.rd,
    on = tacRrOn(inc, B),
    mini = tW < 600 || (tacRsRd(rd) && !tacRsFar()); // 看現場時名牌縮短，不蓋住下游的站點
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  for (let l = rd.shd ? -1 : 0; l < rd.ln; l++) {
    const y = G.ly(l),
      h = Math.min(18, G.lw - 2),
      [t, c] = tacRrLaneSt(inc, B, l),
      can = c === 'can',
      nm = mini ? tacRdLaneN(rd, l).slice(0, 2) : tacRdLaneN(rd, l),
      // 窄螢幕只寫重點，原因看側欄
      st = can ? '▶ 開放' : on || c === 'open' ? t : l < 0 ? '' : '封閉中',
      tx = nm + (mini ? ' ' + (st.length > 6 ? (/事故車/.test(st) ? '有事故車' : '封閉中') : st) : '　' + st);
    g.font = (can ? '700 ' : '') + '10px ' + FONT;
    const w = g.measureText(tx).width + 12;
    g.fillStyle = can ? '#5dcaa5' : 'rgba(13,16,21,.82)';
    g.fillRect(6, y - h / 2, w, h);
    g.fillStyle = can ? '#0d1015' : c === 'open' || c === 'ok' ? '#5dcaa5' : '#e0b070';
    g.fillText(tx, 12, y + 0.5);
    if (can) (TAC.rdHits ||= []).push({ t: 'btn', id: 'rr:open:' + l, x: 6, y: y - G.lw / 2, w, h: G.lw });
  }
}
