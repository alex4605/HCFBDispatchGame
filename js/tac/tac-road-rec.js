// 車禍的交通恢復（TIM）：事故車一台一台移走、確認路肩、選車道開放，全部開放後才算完成
// 每台事故車的狀態在 rd.wx；亂數只用道路模型自己的 tacRdRng／tacRdHzRng。畫面與側欄在 tac-road-rec-ui.js
'use strict';

/** 移車所需時間（秒）：移到路肩、直接拖離；大型車要大型拖吊車 */
const TAC_RR_T = { car: { shd: 12, tow: 24 }, big: { shd: 30, tow: 50 } };
/** 清掃一個車道、收錐開放、有我方車輛要先移走時的開放時間（秒） */
const TAC_RR_SWEEP = 6,
  TAC_RR_OPEN = 2,
  TAC_RR_OPENV = 5;
/** 交通恢復開始後，SOP 等指揮官多久才接手（秒） */
const TAC_RR_GRACE = 12;
/** 拖吊作業被後方來車擦撞：停工多久（秒） */
const TAC_RR_HITW = 15;

/** 這些狀態的小組沒有在作業：移車、開放車道時請他們退出車道 */
const TAC_RR_FREE = /^(idle|hold|guard|exit|move)$/;
/** 請車道上沒有在作業的小組退到路外 @param {TacticalState} B @param {(c: number) => boolean} at */
function tacRrClear(B, at) {
  for (const q of B.sq)
    if (tacIn(q) && !q.down && !q.rtfLock && q.f === 0 && q.task !== 'exit' && TAC_RR_FREE.test(q.task) && at(q.c)) {
      q.task = 'exit';
      q.tf = -1;
      q.tc = 0;
      q.prev = null;
    }
}

/** 這個案件有沒有交通恢復（兒童受困車內是停好的車，訓練關卡由教官收尾） @param {Incident} inc @param {TacticalState} B */
const tacRrOn = (inc, B) =>
  !!(B && B.traf && B.traf.rd && B.sc && B.sc.k === 'mvc' && inc.k !== 'kidcar' && !inc.train && tacRdWx(B).length);

/** 車道名稱：0 靠路肩（外側），往上是內側 @param {TacRoad} rd @param {number} l */
function tacRdLaneN(rd, l) {
  if (l < 0) return tacRdShdN(rd);
  if (l >= rd.ln) return '對向車道';
  if (rd.ln === 1) return '本向車道';
  return l === 0 ? '外側車道' : l === rd.ln - 1 ? '內側車道' : '中線車道';
}
/** 放事故車的地方叫什麼：國道是路肩；市區、山區沒有路肩，用路邊的停車彎 @param {TacRoad} rd */
const tacRdShdN = (rd) => (rd.shd ? rd.shdN || '路肩' : '路邊停車彎');

/** 每台事故車（車頭與車斗算一台）的狀態；舊存檔沒有就當場建立 @param {TacticalState} B @returns {TacRdWreck[]} */
function tacRdWx(B) {
  const rd = B.traf.rd;
  if (rd.wx) return rd.wx;
  /** @type {Map<any, TacRdWreck>} */
  const by = new Map();
  for (const w of tacRdWv(B)) {
    const n = B.L.N[w.c],
      k = n.vid || 'c' + w.c,
      m = tacRdWreckBase(B, w);
    let o = by.get(k);
    if (!o)
      by.set(k, (o = { cs: [], l: w.l, hv: 0, st: rd.tow === 3 ? 3 : 0, q: 0, mk: 0, x: 0, h: 0, a: 1e9, b: -1e9 }));
    o.cs.push(w.c);
    if (/^(cab|cargo|bus|tankr)$/.test(n.kind)) o.hv = 1;
    o.a = Math.min(o.a, m.x - m.h);
    o.b = Math.max(o.b, m.x + m.h);
    o.x = (o.a + o.b) / 2;
    o.h = (o.b - o.a) / 2;
  }
  return (rd.wx = [...by.values()]);
}
/** 節點屬於哪一台事故車 @param {TacticalState} B @param {number} c */
const tacRdWxOf = (B, c) => tacRdWx(B).find((w) => w.cs.includes(c));
/** 事故車的名稱（用車頭的名稱） @param {TacticalState} B @param {TacRdWreck} w */
const tacRdWxN = (B, w) =>
  tacNm(B, 0, w.cs.find((c) => B.L.N[c].kind !== 'cargo') ?? w.cs[0]).replace(/^車頭/, '大貨車');
/** 事故車已經離開原位（在路肩或拖離） @param {TacticalState} B @param {number} c */
function tacRdGone(B, c) {
  const L = B.traf && B.traf.rd && B.traf.rd.wx;
  return !!L && L.some((w) => w.st > 1 && w.cs.includes(c));
}
/** 還在車道上的事故車 @param {TacticalState} B */
const tacRdWxLeft = (B) => tacRdWx(B).filter((w) => w.st < 2);

/** 事故車移走後，作業車道只剩還有事故車的車道 @param {TacticalState} B */
function tacRrWk(B) {
  B.traf.rd.wk = [...new Set(tacRdWxLeft(B).map((w) => w.l))].filter((l) => l >= 0).sort((a, b) => a - b);
}

// ===== 路肩 =====
/** 路肩可以放事故車的範圍（m）：國道從作業區往下游，路邊停車彎只有一小段 @param {TacRoad} rd @returns {[number, number]} */
const tacRrShdSpan = (rd) => (rd.shd ? [-rd.Z - 70, rd.Z - 4] : [-rd.Z - 34, -rd.Z - 8]);
/** 路肩上現在停了什麼：[下游端, 上游端, 名稱] @param {Incident} inc @param {TacticalState} B @returns {Array<[number, number, string]>} */
function tacRrShdOcc(inc, B) {
  const rd = B.traf.rd,
    o = /** @type {Array<[number, number, string]>} */ ([]);
  for (const w of tacRdWx(B))
    if (w.sx !== undefined && w.st < 3) o.push([w.sx - w.h, w.sx + w.h, tacRdWxN(B, w)]);
    else if (w.l < 0 && w.st < 2) o.push([w.a, w.b, tacRdWxN(B, w)]);
  if (!rd.shd) return o;
  for (const u of tacRdUnits(inc)) {
    const p = rd.pos[u.id];
    if (p && p.ln < 0) o.push([p.x - tacRdLen(u) / 2, p.x + tacRdLen(u) / 2, u.cs]);
  }
  if (rd.tma === 2 && rd.tmaP && rd.tmaP.ln < 0) o.push([rd.tmaP.x - 4.5, rd.tmaP.x + 4.5, '防撞緩衝車']);
  return o;
}
/** 找得到位置就回傳中心（m），放不下回傳 null @param {Incident} inc @param {TacticalState} B @param {number} h 半長 */
function tacRrShdSlot(inc, B, h) {
  const [a, b] = tacRrShdSpan(B.traf.rd),
    occ = tacRrShdOcc(inc, B);
  for (let x = b - h; x >= a + h; x -= 1)
    if (!occ.some(([c, d]) => x - h < d + TAC_RD_GAP && x + h > c - TAC_RD_GAP)) return Math.round(x * 10) / 10;
  return null;
}
/** 路肩現在不能放這台車的原因；可以放回傳空字串 @param {Incident} inc @param {TacticalState} B @param {TacRdWreck} w */
function tacRrShdWhy(inc, B, w) {
  const rd = B.traf.rd,
    n = tacRdShdN(rd),
    st = rd.sh ? rd.sh.st : 0;
  if (w.l < 0) return '已經在' + n;
  if (rd.shT) return n + '正供車輛通行';
  if (w.hv && !rd.shd) return n + '停不下大型車';
  if (st === 0) return '還沒確認' + n;
  if (st === 1) return '正在確認' + n;
  if (st === 3) return n + '清理中';
  return tacRrShdSlot(inc, B, w.h) === null ? n + '放不下' : '';
}
/** 派人確認路肩 @param {Incident} inc @param {TacticalState} B */
function tacRrShdCheck(inc, B) {
  const rd = B.traf.rd,
    n = tacRdShdN(rd);
  if (rd.sh && rd.sh.st) return rd.sh.st === 2 ? n + '已經確認過了' : n + '正在確認';
  const pol = inc.pol === POL_ST.here;
  rd.sh = { st: 1, t: pol ? 4 : 8 };
  radio(inc, '指揮官', (pol ? '請警方' : '派員') + '確認' + n + '能不能停放事故車。');
  return '正在確認' + n;
}
/** 每秒：確認與清理路肩 @param {Incident} inc @param {TacticalState} B */
function tacRrShdStep(inc, B) {
  const rd = B.traf.rd,
    s = rd.sh,
    n = tacRdShdN(rd);
  if (!s || s.st === 2 || !(s.st > 0) || --s.t > 0) return;
  if (s.st === 1 && tacRdHzRng(rd) < 0.3) {
    s.st = 3;
    s.t = 8;
    radio(inc, '安全官', n + '有油漬和碎片，先鋪吸油棉清理，清好才能用。');
    return;
  }
  const occ = [...new Set(tacRrShdOcc(inc, B).map((o) => o[2]))];
  s.st = 2;
  radio(inc, '安全官', n + '確認可以使用' + (occ.length ? '，目前停著 ' + occ.length + ' 輛車' : '') + '。');
}
/** 路肩不能開給民車通行的原因 @param {Incident} inc @param {TacticalState} B */
function tacRrPassWhy(inc, B) {
  const rd = B.traf.rd;
  if (!rd.shd || (rd.k !== 'fwy' && rd.k !== 'viaduct')) return '只有國道的路肩可以暫時通行';
  if (!rd.cl.some((l) => l >= 0)) return '車道都開放了，不需要用路肩';
  if (inc.pol !== POL_ST.here) return '要等國道警察到場引導';
  if (!rd.sh || rd.sh.st !== 2) return '還沒確認路肩';
  const w = tacRdWx(B).find((w) => (w.sx !== undefined && w.st < 3) || (w.l < 0 && w.st < 2));
  return w ? '路肩停著' + tacRdWxN(B, w) : '';
}
/** 路肩暫時供車輛通行：開或關 @param {Incident} inc @param {TacticalState} B */
function tacRrPass(inc, B) {
  const rd = B.traf.rd;
  if (rd.shT) {
    rd.shT = 0;
    rd.cl = [...new Set(rd.cl.concat(-1))].sort((a, b) => a - b);
    radio(inc, '指揮官', '路肩停止通行，留給救災車輛與拖吊車。');
    return '路肩已停止通行';
  }
  const why = tacRrPassWhy(inc, B);
  if (why) return why;
  rd.shT = 1;
  rd.cl = rd.cl.filter((l) => l >= 0);
  // 停在路肩的車交回自動配置，改停封閉車道
  for (const k in rd.pos) if (rd.pos[k].ln < 0) delete rd.pos[k].man;
  if (rd.tmaP && rd.tmaP.ln < 0) rd.tmaP.man = 0;
  radio(inc, '國道警察', '路肩暫時供車輛通行，由我們在上游引導，請作業人員不要走到路肩。');
  return '路肩開放通行：回堵會減少，但救災車輛不能再用路肩';
}

// ===== 移走事故車 =====
/** 這台車現在不能移走的原因（空字串表示可以動） @param {Incident} inc @param {TacticalState} B @param {TacRdWreck} w */
function tacRrWhy(inc, B, w) {
  const rd = B.traf.rd;
  for (const c of w.cs) {
    const x = tacCel(B, 0, c);
    if (x.pin > 0) return '有人受困';
    if (x.vic > 0 || x.hid > 0) return '傷患還在車內';
    if (x.h >= 0.04) return '還在燃燒';
    if (x.emb) return '殘火還沒清';
    if (x.vhz && x.vhz.tr) return '電池熱失控';
    if (B.leak && B.leak.on && B.leak.c === c) return '漏油還沒止住';
    if (B.sq.some((q) => q.f === 0 && q.c === c && !q.down && !TAC_RR_FREE.test(q.task))) return '隊員作業中';
  }
  if (!w.mk) return w.mT > 0 ? '標繪中' : '等標繪位置';
  if (!(rd.tow >= 2)) return rd.tow ? '拖吊車趕赴中' : '還沒叫拖吊車';
  if (w.hv && rd.bigT > 0) return '大型拖吊車趕赴中';
  return '';
}
/** 實際會用的方法：指定了就照指定；沒指定時路肩能放就先移到路肩 @param {Incident} inc @param {TacticalState} B @param {TacRdWreck} w @returns {'shd'|'tow'} */
function tacRrHow(inc, B, w) {
  if (w.how) return w.how;
  return tacRrShdWhy(inc, B, w) ? 'tow' : 'shd';
}
/** 移走這台最快要多久（秒）：評分基準與 SOP 排序用；實際時間另外看停車與動線（tac-road-move.js 的 tacRrCost） @param {TacticalState} B @param {TacRdWreck} w @param {'shd'|'tow'} how */
const tacRrTime = (B, w, how) => Math.round(TAC_RR_T[w.hv ? 'big' : 'car'][how] * 0.25 + tacRrOwnT(B, w, how).t);

/** 指揮官自己排了順序或開放車道：SOP 不再代排，也算一次親自做的決策 @param {TacticalState} B */
function tacRrMine(B) {
  const rd = B.traf.rd;
  if (rd.sopX) return '';
  rd.sopX = 1;
  if (!rd.mine) B.decN = (B.decN || 0) + 1;
  rd.mine = 1;
  return '；之後由你排順序，要交回請按「SOP 代排」';
}
/** 排進順序；已經排了就取消 @param {Incident} inc @param {TacticalState} B @param {number} i @param {number} [first] 插到第一個 */
function tacRrPick(inc, B, i, first) {
  const rd = B.traf.rd,
    wx = tacRdWx(B),
    w = wx[i];
  if (!w || w.st) return w ? tacRdWxN(B, w) + (w.st === 1 ? '正在移走' : '已經移走了') : '';
  const L = wx.filter((o) => !o.st && o.q > 0 && o !== w).sort((a, b) => a.q - b.q);
  const off = w.q > 0 && !first;
  w.q = 0;
  if (first) L.unshift(w);
  else if (!off) L.push(w);
  L.forEach((o, k) => (o.q = k + 1));
  const mine = tacRrMine(B),
    why = off ? '' : tacRrWhy(inc, B, w);
  if (!rd.tow && !off) tacRoadTow(inc, B);
  return tacRdWxN(B, w) + (off ? '：取消排序' : '：排第 ' + w.q + ' 台移走') + (why ? '（' + why + '）' : '') + mine;
}
/** 指定移車方法：先移到路肩或直接拖離；再按一次交回自動 @param {Incident} inc @param {TacticalState} B @param {number} i @param {'shd'|'tow'} how */
function tacRrSetHow(inc, B, i, how) {
  const w = tacRdWx(B)[i];
  if (!w || w.st) return '';
  if (how === 'shd' && w.hv && !B.traf.rd.shd) return tacRdShdN(B.traf.rd) + '停不下大型車，只能直接拖離';
  w.how = w.how === how ? undefined : how;
  const n = tacRdWxN(B, w);
  if (!w.how) return n + '：移車方法由現場判斷';
  const why = how === 'shd' ? tacRrShdWhy(inc, B, w) : '';
  return n + (how === 'shd' ? '：先移到' + tacRdShdN(B.traf.rd) : '：直接拖離') + (why ? '（' + why + '）' : '');
}

/** 標繪位置與痕跡：車內沒有人之後才能做；警方較快，沒有警方就由隊員拍照 @param {Incident} inc @param {TacticalState} B */
function tacRrMark(inc, B) {
  const can = (w) =>
    !w.mk &&
    !w.st &&
    w.cs.every((c) => !(tacCel(B, 0, c).pin > 0) && !(tacCel(B, 0, c).vic > 0) && !(tacCel(B, 0, c).hid > 0));
  const wx = tacRdWx(B);
  let w = wx.find((o) => o.mT > 0 && can(o));
  if (!w) {
    w = wx.filter(can).sort((a, b) => (a.q || 99) - (b.q || 99))[0];
    if (!w) return;
    w.mT = inc.pol === POL_ST.here ? 4 : 8;
  }
  if (--w.mT > 0) return;
  w.mk = 1;
  if (wx.every((o) => o.mk || o.st))
    radio(inc, inc.pol === POL_ST.here ? '警方' : '現場', '事故車位置與痕跡都標繪、拍照完成，可以移車。');
}

/** 開始移走一台 @param {Incident} inc @param {TacticalState} B @param {TacRdWreck} w */
function tacRrStart(inc, B, w) {
  const rd = B.traf.rd,
    how = tacRrHow(inc, B, w);
  if (how === 'shd') w.sx = tacRrShdSlot(inc, B, w.h) ?? undefined;
  w.do = how;
  w.st = 1;
  w.q = 0;
  const cost = tacRrCost(inc, B, w, how);
  w.w = w.W = cost.T;
  w.ap = cost.ap;
  w.far = Math.max(20, w.a - tacRdTowWait(inc, B).x);
  w.why = cost.why.join('、');
  tacRrClear(B, (c) => w.cs.includes(c));
  let ex = '';
  // 移到路肩要橫越開放中的車道：短暫攔停來車
  if (how === 'shd') {
    const cross = Array.from({ length: Math.max(0, w.l) }, (_, l) => l).filter((l) => !tacRdClosed(rd, l));
    if (cross.length)
      ex =
        '，' +
        (inc.pol === POL_ST.here ? '警方' : '現場') +
        '短暫攔停' +
        cross.map((l) => tacRdLaneN(rd, l)).join('、') +
        '來車';
  }
  if (w.hv && how === 'tow' && w.l >= 0 && !(rd.big >= 0)) {
    // 大型車直接吊走要伸腳架、轉動吊臂（移到路肩是用拖的，不必）：旁邊有開放車道就暫時多封一道
    const l = [w.l + 1, w.l - 1].find((l) => l >= 0 && l < rd.ln && !tacRdClosed(rd, l));
    if (l !== undefined) {
      rd.big = l;
      rd.cl = [...new Set(rd.cl.concat(l))].sort((a, b) => a - b);
      rd.clMan = 1;
      ex += '，暫時多封' + tacRdLaneN(rd, l);
    }
  }
  radio(
    inc,
    w.hv ? '大型拖吊' : '拖吊',
    '開始移走' +
      tacRdWxN(B, w) +
      (how === 'shd' ? '，先移到' + tacRdShdN(rd) : '，直接拖離現場') +
      ex +
      (w.why ? '（' + w.why + '）' : '') +
      '。',
  );
}
/** 移走完成 @param {Incident} inc @param {TacticalState} B @param {TacRdWreck} w */
function tacRrDone(inc, B, w) {
  const rd = B.traf.rd;
  w.st = w.do === 'shd' ? 2 : 3;
  tacRrWk(B);
  const free = w.l >= 0 && !tacRdWxLeft(B).some((o) => o.l === w.l);
  if (free) (rd.sw || (rd.sw = {}))[w.l] = TAC_RR_SWEEP;
  radio(
    inc,
    w.hv ? '大型拖吊' : '拖吊',
    tacRdWxN(B, w) +
      (w.st === 2 ? '已移到' + tacRdShdN(rd) : '已拖離') +
      (free ? '，' + tacRdLaneN(rd, w.l) + '沒有事故車了，清掃後可以開放。' : '。'),
  );
  if (rd.big >= 0 && !tacRdWx(B).some((o) => o.st === 1 && o.hv)) {
    const l = rd.big;
    rd.big = -1;
    // 只是暫時封的車道：沒有車停在上面就直接還給車流
    if (!tacRdWxLeft(B).some((o) => o.l === l) && tacRdClosed(rd, l) && !rd.op) rd.op = { l, t: TAC_RR_OPEN };
  }
  if (!tacRdWxLeft(B).length) {
    rd.tow = 3;
    syncOp(incHwy(inc) ? 'fwb' : 'pol');
  }
}

/** 每秒：拖吊車到場、標繪、移車、清掃、開放 @param {Incident} inc @param {TacticalState} B */
function tacRdTowStep(inc, B) {
  const rd = B.traf.rd,
    wx = tacRdWx(B),
    pin = B.cells.some((c) => c && c.pin > 0);
  if (pin) rd.pin0 = 1;
  if (wx.length && !rd.tow && inc.k !== 'kidcar') {
    // 車禍一確認就同步叫拖吊車（事故處理不必等救援結束）；其他道路案件等受困者救出後才叫
    const go = tacRrOn(inc, B)
      ? (rd.freeT = (rd.freeT || 0) + 1) > 12
      : rd.pin0 && !pin && (rd.freeT = (rd.freeT || 0) + 1) > 10;
    if (go) tacRoadTow(inc, B, 1);
  }
  // 業者先到了：不必等通知，在下游待命（大型車仍要另外叫大型拖吊車）
  if (rd.early === 1 && !rd.tow && wx.length) tacRdTowEarly(inc, B);
  const go1 = rd.tow === 1 || rd.bigT > 0 ? tacRdTowPace(inc, rd) : 1;
  if (go1 < 0.85 && !rd.towJ) {
    rd.towJ = 1;
    radio(inc, '拖吊', '卡在回堵的車陣裡，會晚一點到。請警方引導，或留路肩給我們進來。');
  }
  if (rd.tow === 1 && (rd.towT -= go1) <= 0) {
    rd.tow = 2;
    radio(inc, '拖吊', '拖吊車到場，在下游待命，要移走的事故車共 ' + tacRdWxLeft(B).length + ' 台。');
  }
  if (rd.bigT > 0 && (rd.bigT -= go1) <= 0) radio(inc, '大型拖吊', '大型拖吊車到場，可以處理大型車。');
  if (wx.length) tacRrMark(inc, B);
  tacRrShdStep(inc, B);
  for (const l in rd.sw || {}) if (rd.sw[l] > 0) rd.sw[l]--;
  // 車道上的車真的都開走了才收交通錐
  if (rd.op && --rd.op.t <= 0) {
    if (tacRdLaneBusy(inc, rd, rd.op.l) && (rd.op.x = (rd.op.x || 0) + 1) < 30) rd.op.t = 1;
    else tacRrOpened(inc, B);
  }
  if (rd.towX > 0) rd.towX--;
  else for (const w of wx) if (w.st === 1 && --w.w <= 0) tacRrDone(inc, B, w);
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
/** 要不要先等路肩：指定移到路肩但還不能放，或沒指定、路肩正在確認 @param {Incident} inc @param {TacticalState} B @param {TacRdWreck} w */
function tacRrWait(inc, B, w) {
  const why = tacRrShdWhy(inc, B, w);
  if (!why || w.how === 'tow') return '';
  if (w.how === 'shd') return why;
  const s = B.traf.rd.sh;
  return s && (s.st === 1 || s.st === 3) && !(w.hv && !B.traf.rd.shd) ? why : '';
}

// ===== 開放車道 =====
/** 節點在哪個車道（-1 為路肩或路外） @param {TacticalState} B @param {any} n */
function tacRdNodeLn(B, n) {
  const w = tacRdWv(B).find((o) => o.c === n.c);
  if (w) return w.l;
  if (!n.lane || n.shd) return -1;
  if (TAC_RD_STREET[B.L.var]) return 0;
  const l = Math.floor((n.gy + n.gh / 2 - (B.L.var === 'city' ? 0.7 : 0.5)) / 0.8);
  return l >= 0 && l < B.traf.rd.ln ? l : -1;
}
/** 車道還不能開放的原因；可以開放回傳空字串 @param {Incident} inc @param {TacticalState} B @param {number} l */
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
 * @param {Incident} inc @param {TacticalState} B @param {number} [l] @param {number} [auto]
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
  const pin = B.cells.some((c) => c && c.pin > 0);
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
/** 開放完成 @param {Incident} inc @param {TacticalState} B */
function tacRrOpened(inc, B) {
  const rd = B.traf.rd,
    l = rd.op.l;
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
 * @param {Incident} inc @param {TacticalState} B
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
/** 交給警方善後 @param {Incident} inc @param {TacticalState} B @param {number} [quiet] */
function tacRecHand(inc, B, quiet) {
  const rd = B.traf.rd;
  if (rd.rec === 2) return;
  rd.hand = rd.rec === 1 ? 2 : 1;
  rd.rec = 2;
  TAC.road = false;
  if (!quiet) radio(inc, '指揮官', '交通恢復交給警方與拖吊業者，消防車輛收拾返隊。');
}
/** 開始恢復交通：人員退出車道、打開道路配置圖 @param {Incident} inc @param {TacticalState} B */
function tacRecBegin(inc, B) {
  const rd = B.traf.rd;
  rd.rec = 1;
  rd.recT = S.t;
  rd.loss = 0;
  rd.par = tacRecPar(B);
  rd.par0 = rd.cl.filter((l) => l >= 0).length;
  rd.bad = 0;
  tacEvac(inc, B);
  if (!rd.tow) tacRoadTow(inc, B, 1);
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
 * @param {TacticalState} B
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
/** 每秒：交通恢復階段的計分、SOP 代排、完成判定 @param {Incident} inc @param {TacticalState} B */
function tacRecStep(inc, B) {
  const rd = B.traf.rd,
    own = rd.cl.filter((l) => l >= 0),
    left = tacRdWxLeft(B);
  rd.loss += own.length;
  if (left.some((w) => w.st === 1) && rd.risk && rd.risk.P < 0.5) rd.bad++;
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
  const t = S.t - rd.recT;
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
/** SOP 代排：先確認路肩，優先清最快能開放的車道，清空就開放 @param {Incident} inc @param {TacticalState} B */
function tacRecSop(inc, B) {
  const rd = B.traf.rd,
    wx = tacRdWx(B);
  if (!rd.tow) tacRoadTow(inc, B, 1);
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
/** SOP 代排開關 @param {TacticalState} B */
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
    Math.min(100, ((rd.par + 8 * rd.par0) / Math.max(1, rd.loss)) * 100) - hit * 20 - Math.min(20, rd.bad),
  );
  if (sc.traf < 80 - hit * 20) notes.push('車道封閉較久：先移走最快能清空一個車道的事故車，清空就開放');
  if (rd.bad > 5) notes.push('拖吊作業時上游沒有足夠的屏障或預警');
  if (hit) notes.push('後方來車擦撞拖吊作業區 ' + hit + ' 次');
  return [
    ['恢復通行', tacRF(rd.recE - rd.recT)],
    ['最長回堵', (rd.qM || 0) + ' 公尺'],
  ];
}
