// 車禍的交通恢復：拖吊、開放車道、等待交接與報告
'use strict';

/** 每秒：拖吊車到場、標繪、移車、清掃、開放 @param {Incident} inc @param {RoadBoard} B */
function tacRdTowStep(inc, B) {
  const rd = B.traf.rd,
    wx = tacRdWx(B),
    pin = B.cells.some((c) => c && (c.pin || 0) > 0);
  if (pin) rd.pin0 = 1;
  if (wx.length && !rd.tow && inc.k !== 'kidcar') {
    // 車禍一確認就同步叫拖吊車（事故處理不必等救援結束）；其他道路案件等受困者救出後才叫
    const go = tacRrOn(inc, B)
      ? (rd.freeT = (rd.freeT || 0) + 1) > 12
      : rd.pin0 && !pin && (rd.freeT = (rd.freeT || 0) + 1) > 10;
    if (go) tacRoadTow(inc, B);
  }
  // 業者先到了：不必等通知，在下游待命（大型車仍要另外叫大型拖吊車）
  if (rd.early === 1 && !rd.tow && wx.length) tacRdTowEarly(inc, B);
  const go1 = rd.tow === 1 || (rd.bigT || 0) > 0 ? tacRdTowPace(inc, rd) : 1;
  if (go1 < 0.85 && !rd.towJ) {
    rd.towJ = 1;
    radio(inc, '拖吊', '卡在回堵的車陣裡，會晚一點到。請警方引導，或留路肩給我們進來。');
  }
  if (rd.tow === 1 && (rd.towT = (rd.towT || 0) - go1) <= 0) {
    rd.tow = 2;
    radio(inc, '拖吊', '拖吊車到場，在下游待命，要移走的事故車共 ' + tacRdWxLeft(B).length + ' 台。');
  }
  if (rd.bigT && rd.bigT > 0 && (rd.bigT -= go1) <= 0) radio(inc, '大型拖吊', '大型拖吊車到場，可以處理大型車。');
  if (wx.length) tacRrMark(inc, B);
  tacRrShdStep(inc, B);
  const sw = rd.sw || {};
  for (const l in sw) if (sw[l] > 0) sw[l]--;
  // 車道上的車真的都開走了才收交通錐
  if (rd.op && --rd.op.t <= 0) {
    if (tacRdLaneBusy(inc, rd, rd.op.l) && (rd.op.x = (rd.op.x || 0) + 1) < 30) rd.op.t = 1;
    else tacRrOpened(inc, B);
  }
  if (rd.towX && rd.towX > 0) rd.towX--;
  else for (const w of wx) if (w.st === 1 && (w.w = (w.w || 0) - 1) <= 0) tacRrDone(inc, B, w);
  // 一般與大型拖吊車各一輛，照順序接下一台能動的車
  if (rd.tow === 2) {
    // 不走交通恢復的道路案件（汽機車火警等）：沒有人排順序就全部拖離
    if (!tacRrOn(inc, B) && !wx.some((w) => w.q > 0 && !w.st)) wx.filter((w) => !w.st).forEach((w, i) => (w.q = i + 1));
    for (const hv of [0, 1]) {
      if (wx.some((w) => w.st === 1 && w.hv === hv)) continue;
      const L = wx.filter((w) => w.hv === hv && !w.st && w.q > 0).sort((a, b) => a.q - b.q),
        w = L.find((w) => !tacRrWhy(inc, B, w) && !tacRrWait(inc, B, w));
      if (w) tacRrStart(inc, B, w);
    }
  }
  if (rd.rec === 1) tacRecStep(inc, B);
}
/** 要不要先等路肩：指定移到路肩但還不能放，或沒指定、路肩正在確認 @param {Incident} inc @param {RoadBoard} B @param {TacRdWreck} w */
function tacRrWait(inc, B, w) {
  const why = tacRrShdWhy(inc, B, w);
  if (!why || w.how === 'tow') return '';
  if (w.how === 'shd') return why;
  const s = B.traf.rd.sh;
  return s && (s.st === 1 || s.st === 3) && !(w.hv && !B.traf.rd.shd) ? why : '';
}

// ===== 開放車道 =====
/** 節點在哪個車道（-1 為路肩或路外） @param {RoadBoard} B @param {any} n */
function tacRdNodeLn(B, n) {
  const w = tacRdWv(B).find((o) => o.c === n.c);
  if (w) return w.l;
  if (!n.lane || n.shd) return -1;
  if (TAC_RD_STREET[B.L.var || ''] || (B.traf.rd.st || 0) > 3) return 0;
  const l = Math.floor((n.gy + n.gh / 2 - (B.L.var === 'city' ? 0.7 : 0.5)) / 0.8);
  return l >= 0 && l < B.traf.rd.ln ? l : -1;
}
/** 車道還不能開放的原因；可以開放回傳空字串 @param {Incident} inc @param {RoadBoard} B @param {number} l */
function tacRrLaneWhy(inc, B, l) {
  const rd = B.traf.rd,
    wx = tacRdWx(B);
  if (!tacRdClosed(rd, l)) return '已經開放';
  if (rd.op) return rd.op.l === l ? '開放中' : '等' + tacRdLaneN(rd, rd.op.l) + '先開放';
  const n = wx.filter((w) => w.st < 2 && w.l === l).length;
  if (n) return '還有 ' + n + ' 台事故車';
  if (!wx.length && rd.wk.includes(l) && !B.done) return '現場還在處置';
  if (wx.some((w) => w.st === 1 && w.hv && w.do === 'tow' && Math.abs(w.l - l) === 1))
    return '大型拖吊車作業中，要留緩衝';
  if (rd.sw && rd.sw[l] > 0) return '路面清掃中';
  if (l > 0 && l < rd.ln - 1 && tacRdClosed(rd, l - 1) && tacRdClosed(rd, l + 1)) return '兩側車道都還封閉';
  const q = B.sq.filter((q) => tacIn(q) && !q.down && B.L.N[q.c] && tacRdNodeLn(B, B.L.N[q.c]) === l);
  if (q.length) return q.map((x) => x.cs).join('、') + ' 還在車道上';
  return '';
}
/** 停在這個車道的我方車輛 @param {Incident} inc @param {TacRoad} rd @param {number} l */
const tacRrIn = (inc, rd, l) => tacRdUnits(inc).filter((u) => (tacRdAt(rd, u.id) || { ln: -9 }).ln === l);
/**
 * 開放車道：不指定車道時，開離作業車道最遠、已經清空的那一道；我方車輛先移走才開
 * @param {Incident} inc @param {RoadBoard} B @param {number} [l] @param {number} [auto]
 * @returns {string} 結果
 */
function tacRoadOpenLane(inc, B, l, auto) {
  const rd = B.traf.rd,
    own = rd.cl.filter((x) => x >= 0);
  if (!own.length) return '已經全部開放';
  if (l === undefined) {
    const d = (x) => Math.min(99, ...rd.wk.map((w) => Math.abs(w - x)));
    l = own.filter((x) => !tacRrLaneWhy(inc, B, x)).sort((a, b) => d(b) - d(a))[0];
    if (l === undefined) return tacRdLaneN(rd, own[0]) + '不能開放：' + tacRrLaneWhy(inc, B, own[0]);
  }
  const why = tacRrLaneWhy(inc, B, l);
  if (why) return tacRdLaneN(rd, l) + '不能開放：' + why;
  const us = tacRrIn(inc, rd, l);
  // 開放後改停其他封閉車道、路肩，或撤到路外
  for (const u of us) if (rd.pos[u.id].ln === l) delete rd.pos[u.id].man;
  rd.op = { l, t: us.length ? TAC_RR_OPENV : TAC_RR_OPEN };
  const pin = B.cells.some((c) => c && (c.pin || 0) > 0);
  if (pin && !rd.pinO) {
    rd.pinO = 1;
    radio(inc, '安全官', '受困者還沒救出就開放車道，旁邊作業的人員暴露變高，請注意上游來車。');
  }
  return (
    '開放' +
    tacRdLaneN(rd, l) +
    (us.length ? '：先移走 ' + us.map((u) => u.cs).join('、') : '：收交通錐中') +
    (pin ? '（還有受困者，作業人員風險上升）' : '') +
    (auto || rd.rec !== 1 ? '' : tacRrMine(B))
  );
}
/** 開放完成 @param {Incident} inc @param {RoadBoard} B */
function tacRrOpened(inc, B) {
  const rd = B.traf.rd,
    l = rd.op ? rd.op.l : -1;
  rd.op = null;
  rd.cl = rd.cl.filter((x) => x !== l);
  rd.clMan = 1;
  const left = rd.cl.filter((x) => x >= 0).length;
  if (rd.tpl !== 'contra' || !left) rd.tpl = '';
  if (!left) {
    rd.shT = 0;
    if (rd.shd) rd.cl = tacRdWx(B).some((w) => w.st === 2) ? [-1] : [];
  }
  radio(
    inc,
    '現場指揮',
    tacRdLaneN(rd, l) + '恢復通行' + (left ? '，還封閉 ' + left + ' 個車道。' : '，本向車道全部開放。'),
  );
}

// ===== 交通恢復階段 =====
/**
 * 救援都完成、準備結案時呼叫：回傳 true 表示還在恢復交通，先不結案。
 * 沒有人親自指揮時交給警方與拖吊業者善後，和以前一樣直接結案
 * @param {Incident} inc @param {RoadBoard} B
 */
function tacRecWait(inc, B) {
  if (!tacRrOn(inc, B) || inc.hist || B.sec) return false;
  const rd = B.traf.rd;
  if (rd.rec === 2) return false;
  if (rd.rec === 1) return true;
  if (S.side === 'quick' && TAC.open && TAC.id === inc.id) {
    tacRecBegin(inc, B);
    return true;
  }
  if (!B.played || !tacHistIsPlayerCmd(inc, B)) {
    tacRecHand(inc, B, 1);
    return false;
  }
  if (B.dec) return true;
  if (
    tacDecide(
      inc,
      B,
      'rec',
      '救援完成：要不要留下來恢復交通',
      '傷患都已送醫，' + tacRdWxLeft(B).length + ' 台事故車還在車道上，回堵 ' + (rd.qL || 0) + ' 公尺。',
      [
        ['交給警方與拖吊業者', '現在結案，車輛返隊', (inc, B) => tacRecHand(inc, B)],
        ['留下指揮交通恢復', '排拖車順序、逐步開放車道，列入結案評分', (inc, B) => tacRecBegin(inc, B)],
      ],
      0,
    )
  )
    return true;
  tacRecHand(inc, B);
  return false;
}
/** 交給警方善後 @param {Incident} inc @param {RoadBoard} B @param {number} [quiet] */
function tacRecHand(inc, B, quiet) {
  const rd = B.traf.rd;
  if (rd.rec === 2) return;
  rd.hand = rd.rec === 1 ? 2 : 1;
  rd.rec = 2;
  TAC.road = false;
  if (!quiet) radio(inc, '指揮官', '交通恢復交給警方與拖吊業者，消防車輛收拾返隊。');
}
/** 開始恢復交通：人員退出車道、打開道路配置圖 @param {Incident} inc @param {RoadBoard} B */
function tacRecBegin(inc, B) {
  const rd = B.traf.rd;
  rd.rec = 1;
  rd.recT = S.t;
  rd.loss = 0;
  rd.par = tacRecPar(B);
  rd.par0 = rd.cl.filter((l) => l >= 0).length;
  rd.bad = 0;
  tacEvac(inc, B);
  if (!rd.tow) tacRoadTow(inc, B);
  radio(inc, '現場指揮', '傷患都已送醫，人員退出車道。接下來移走事故車、逐步開放車道。');
  tacEvt(inc, B, 'milestone', '開始恢復交通');
  TAC.road = true;
  TAC.rv = null;
  if (isPhone()) TAC.mPane = '';
  if (TAC.ord) TAC.ord = null;
  tTopH = tSideH = '';
}
/**
 * 評分基準：恢復交通開始時一台都還沒移走，照最好的順序做，封閉車道的總時間（車道秒）。
 * 救援期間就先移走幾台，實際時間會比基準短
 * @param {RoadBoard} B
 */
function tacRecPar(B) {
  const rd = B.traf.rd,
    wx = tacRdWx(B).filter((w) => w.l >= 0),
    ls = [...new Set(wx.map((w) => w.l))],
    own = new Set(rd.cl.filter((l) => l >= 0).concat(ls)).size;
  const perm = (a) =>
    a.length < 2 ? [a] : a.flatMap((x, i) => perm(a.filter((_, j) => j !== i)).map((p) => [x, ...p]));
  // 大型車直接吊走時要多封一道
  let big = 0;
  if (ls.length < rd.ln && !rd.shd) for (const w of wx) if (w.hv) big += tacRrTime(B, w, 'tow');
  let best = 1e9;
  for (const p of perm(ls)) {
    // 從拖吊車到場、確認路肩起算
    const clk = [Math.max(5, rd.tow === 1 ? rd.towT || 0 : 0), Math.max(5, rd.bigT || 0)];
    let sum = (own - ls.length) * TAC_RR_OPENV + big,
      room = rd.shd ? 5 : 2;
    for (const l of p) {
      let t = 0;
      for (const w of wx.filter((w) => w.l === l)) {
        clk[w.hv] += tacRrTime(B, w, (!w.hv || rd.shd) && room-- > 0 ? 'shd' : 'tow') + 1;
        t = Math.max(t, clk[w.hv]);
      }
      sum += t + TAC_RR_SWEEP + TAC_RR_OPENV;
    }
    best = Math.min(best, sum);
  }
  return best;
}
/** 每秒：交通恢復階段的計分、SOP 代排、完成判定 @param {Incident} inc @param {RoadBoard} B */
function tacRecStep(inc, B) {
  const rd = B.traf.rd,
    own = rd.cl.filter((l) => l >= 0),
    left = tacRdWxLeft(B);
  rd.loss = (rd.loss || 0) + own.length;
  if (left.some((w) => w.st === 1) && rd.risk && rd.risk.P < 0.5) rd.bad = (rd.bad || 0) + 1;
  if (!own.length && !left.length) {
    rd.rec = 2;
    rd.recE = S.t;
    const n = tacRdWx(B).filter((w) => w.st === 2).length;
    radio(
      inc,
      '指揮官',
      '本向車道全部恢復通行' +
        (n ? '，' + tacRdShdN(rd) + '上的 ' + n + ' 台事故車由拖吊業者陸續載走' : '') +
        '，任務完成。',
    );
    tacEvt(inc, B, 'milestone', '車道全部開放');
    return;
  }
  const t = S.t - (rd.recT || 0);
  // 有工作在跑、也沒有事等指揮官決定：時間可以走快一點（tac-pace.js）
  rd.fast =
    (rd.op || left.some((w) => w.st === 1) || (rd.tow === 1 && left.some((w) => w.q > 0))) &&
    (!rd.sopX || (left.every((w) => w.st || w.q > 0) && !own.some((l) => !tacRrLaneWhy(inc, B, l))))
      ? 1
      : 0;
  if (t % 3 < 1) tacRrClear(B, (c) => tacRdNodeLn(B, B.L.N[c]) >= 0 && !(tacCel(B, 0, c).h >= 0.04));
  if (!TAC.open || TAC.id !== inc.id) {
    // 指揮官離開畫面：交回 SOP；拖太久就由警方善後
    rd.sopX = 0;
    if (t > 300) return tacRecHand(inc, B);
  }
  if (!rd.sopX) {
    if (t >= TAC_RR_GRACE) tacRecSop(inc, B);
    return;
  }
  // 自己排順序時：沒有工作在進行、又沒有排下一台，提醒一次
  const idle = !rd.op && !left.some((w) => w.st === 1 || w.q > 0) && !Object.values(rd.sw || {}).some((v) => v > 0);
  rd.idle = idle ? (rd.idle || 0) + 1 : 0;
  if (rd.idle % 45 === 10)
    radio(
      inc,
      '現場指揮',
      left.length ? '拖吊車在等指示：請選下一台要移走的事故車，或交回 SOP 代排。' : '車道已經清空，請下令開放車道。',
    );
}
/** SOP 代排：先確認路肩，優先清最快能開放的車道，清空就開放 @param {Incident} inc @param {RoadBoard} B */
function tacRecSop(inc, B) {
  const rd = B.traf.rd,
    wx = tacRdWx(B);
  if (!rd.tow) tacRoadTow(inc, B);
  if (!rd.sh || !rd.sh.st) tacRrShdCheck(inc, B);
  if (!wx.some((w) => w.q > 0 && !w.st)) {
    const L = wx.filter((w) => !w.st),
      cost = (l) =>
        L.filter((w) => w.l === l).reduce((a, w) => a + tacRrTime(B, w, w.hv ? 'tow' : 'shd'), 0) +
        (l > 0 && l < rd.ln - 1 ? 100 : 0);
    L.sort((a, b) => cost(a.l) - cost(b.l) || a.x - b.x).forEach((w, i) => (w.q = i + 1));
  }
  const l = rd.cl.find((l) => l >= 0 && !tacRrLaneWhy(inc, B, l));
  if (l !== undefined) tacRoadOpenLane(inc, B, l, 1);
}
/** SOP 代排開關 @param {RoadBoard} B */
function tacRrSopTog(B) {
  const rd = B.traf.rd;
  rd.sopX = rd.sopX ? 0 : 1;
  return rd.sopX ? '拖車順序與開放車道由你決定' : 'SOP 代排拖車順序、開放車道';
}

/** 結案評分：交通恢復（沒做就不列入） @param {Incident} inc @param {TacticalState} B @param {Record<string, number>} sc @param {string[]} notes */
function tacRecRep(inc, B, sc, notes) {
  const rd = B.traf && B.traf.rd;
  if (!rd || !rd.rec) return [];
  // 還沒恢復完就結束：和中途交給警方一樣
  if (rd.rec === 1) rd.hand = 2;
  if (rd.hand) {
    // 快速戰術：中途或一開始就交給警方，這一項只有基本分
    if (rd.hand === 2 && S.side === 'quick') {
      sc.traf = 60;
      notes.push('交通恢復中途交給警方善後，只有基本分');
    }
    return [];
  }
  const hit = rd.towH || 0;
  sc.traf = Math.max(
    0,
    Math.min(100, (((rd.par || 0) + 8 * (rd.par0 || 0)) / Math.max(1, rd.loss || 0)) * 100) -
      hit * 20 -
      Math.min(20, rd.bad || 0),
  );
  if (sc.traf < 80 - hit * 20) notes.push('車道封閉較久：先移走最快能清空一個車道的事故車，清空就開放');
  if ((rd.bad || 0) > 5) notes.push('拖吊作業時上游沒有足夠的屏障或預警');
  if (hit) notes.push('後方來車擦撞拖吊作業區 ' + hit + ' 次');
  return [
    ['恢復通行', tacRF((rd.recE || 0) - (rd.recT || 0))],
    ['最長回堵', (rd.qM || 0) + ' 公尺'],
  ];
}
