// 車禍的交通恢復（TIM）：事故車一台一台移走、確認路肩、選車道開放，全部開放後才算完成
// 每台事故車的狀態在 rd.wx；亂數只用道路模型自己的 tacRdRng／tacRdHzRng。畫面與側欄在 tac-road-rec-ui.js
// 接續檔：tac-road-reopen.js（拖吊、開放車道、等待交接與報告）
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
/** 請車道上沒有在作業的小組退到路外 @param {RoadBoard} B @param {(c: number) => boolean} at */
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
  !!(tacRdHas(B) && B.sc && B.sc.k === 'mvc' && inc.k !== 'kidcar' && !inc.train && tacRdWx(B).length);

/** 車道名稱：0 靠路肩（外側），往上是內側 @param {TacRoad} rd @param {number} l */
function tacRdLaneN(rd, l) {
  if (l < 0) return tacRdShdN(rd);
  if (l >= rd.ln) return '對向車道';
  if (rd.ln === 1) return '本向車道';
  return l === 0 ? '外側車道' : l === rd.ln - 1 ? '內側車道' : '中線車道';
}
/** 放事故車的地方叫什麼：國道是路肩；市區、山區沒有路肩，用路邊的停車彎 @param {TacRoad} rd */
const tacRdShdN = (rd) => (rd.shd ? rd.shdN || '路肩' : '路邊停車彎');

/** 每台事故車（車頭與車斗算一台）的狀態；舊存檔沒有就當場建立 @param {RoadBoard} B @returns {TacRdWreck[]} */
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
/** 節點屬於哪一台事故車 @param {RoadBoard} B @param {number} c */
const tacRdWxOf = (B, c) => tacRdWx(B).find((w) => w.cs.includes(c));
/** 節點那一台事故車的狀態（0 還在原位、1 移走中、2 在路肩、3 拖離） @param {RoadBoard} B @param {number} c */
const tacRdWxSt = (B, c) => (tacRdWxOf(B, c) || { st: 0 }).st;
/** 事故車的名稱（用車頭的名稱） @param {RoadBoard} B @param {TacRdWreck} w */
const tacRdWxN = (B, w) =>
  tacNm(B, 0, w.cs.find((c) => B.L.N[c].kind !== 'cargo') ?? w.cs[0]).replace(/^車頭/, '大貨車');
/** 事故車已經離開原位（在路肩或拖離） @param {TacticalState} B @param {number} c */
function tacRdGone(B, c) {
  const L = B.traf && B.traf.rd && B.traf.rd.wx;
  return !!L && L.some((w) => w.st > 1 && w.cs.includes(c));
}
/** 還在車道上的事故車 @param {RoadBoard} B */
const tacRdWxLeft = (B) => tacRdWx(B).filter((w) => w.st < 2);

/** 事故車移走後，作業車道只剩還有事故車的車道 @param {RoadBoard} B */
function tacRrWk(B) {
  B.traf.rd.wk = [...new Set(tacRdWxLeft(B).map((w) => w.l))].filter((l) => l >= 0).sort((a, b) => a - b);
}

// ===== 路肩 =====
/** 路肩可以放事故車的範圍（m）：國道從作業區往下游，路邊停車彎只有一小段 @param {TacRoad} rd @returns {[number, number]} */
const tacRrShdSpan = (rd) => (rd.shd ? [-rd.Z - 70, rd.Z - 4] : [-rd.Z - 34, -rd.Z - 8]);
/** 路肩上現在停了什麼：[下游端, 上游端, 名稱] @param {Incident} inc @param {RoadBoard} B @returns {Array<[number, number, string]>} */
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
/** 找得到位置就回傳中心（m），放不下回傳 null @param {Incident} inc @param {RoadBoard} B @param {number} h 半長 */
function tacRrShdSlot(inc, B, h) {
  const [a, b] = tacRrShdSpan(B.traf.rd),
    occ = tacRrShdOcc(inc, B);
  for (let x = b - h; x >= a + h; x -= 1)
    if (!occ.some(([c, d]) => x - h < d + TAC_RD_GAP && x + h > c - TAC_RD_GAP)) return Math.round(x * 10) / 10;
  return null;
}
/** 路肩現在不能放這台車的原因；可以放回傳空字串 @param {Incident} inc @param {RoadBoard} B @param {TacRdWreck} w */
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
/** 派人確認路肩 @param {Incident} inc @param {RoadBoard} B */
function tacRrShdCheck(inc, B) {
  const rd = B.traf.rd,
    n = tacRdShdN(rd);
  if (rd.sh && rd.sh.st) return rd.sh.st === 2 ? n + '已經確認過了' : n + '正在確認';
  const pol = inc.pol === POL_ST.here;
  rd.sh = { st: 1, t: pol ? 4 : 8 };
  radio(inc, '指揮官', (pol ? '請警方' : '派員') + '確認' + n + '能不能停放事故車。');
  return '正在確認' + n;
}
/** 每秒：確認與清理路肩 @param {Incident} inc @param {RoadBoard} B */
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
/** 路肩不能開給民車通行的原因 @param {Incident} inc @param {RoadBoard} B */
function tacRrPassWhy(inc, B) {
  const rd = B.traf.rd;
  if (!rd.shd || (rd.k !== 'fwy' && rd.k !== 'viaduct')) return '只有國道的路肩可以暫時通行';
  if (!rd.cl.some((l) => l >= 0)) return '車道都開放了，不需要用路肩';
  if (inc.pol !== POL_ST.here) return '要等國道警察到場引導';
  if (!rd.sh || rd.sh.st !== 2) return '還沒確認路肩';
  const w = tacRdWx(B).find((w) => (w.sx !== undefined && w.st < 3) || (w.l < 0 && w.st < 2));
  return w ? '路肩停著' + tacRdWxN(B, w) : '';
}
/** 路肩暫時供車輛通行：開或關 @param {Incident} inc @param {RoadBoard} B */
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
/** 這台車現在不能移走的原因（空字串表示可以動） @param {Incident} inc @param {RoadBoard} B @param {TacRdWreck} w */
function tacRrWhy(inc, B, w) {
  const rd = B.traf.rd;
  for (const c of w.cs) {
    const x = tacCel(B, 0, c);
    if ((x.pin || 0) > 0) return '有人受困';
    if (x.vic > 0 || x.hid > 0) return '傷患還在車內';
    if (x.h >= 0.04) return '還在燃燒';
    if (x.emb) return '殘火還沒清';
    if (x.vhz && x.vhz.tr) return '電池熱失控';
    if (B.leak && B.leak.on && B.leak.c === c) return '漏油還沒止住';
    if (B.sq.some((q) => q.f === 0 && q.c === c && !q.down && !TAC_RR_FREE.test(q.task))) return '隊員作業中';
  }
  if (!w.mk) return (w.mT || 0) > 0 ? '標繪中' : '等標繪位置';
  if (!((rd.tow || 0) >= 2)) return rd.tow ? '拖吊車趕赴中' : '還沒叫拖吊車';
  if (w.hv && (rd.bigT || 0) > 0) return '大型拖吊車趕赴中';
  return '';
}
/** 實際會用的方法：指定了就照指定；沒指定時路肩能放就先移到路肩 @param {Incident} inc @param {RoadBoard} B @param {TacRdWreck} w @returns {'shd'|'tow'} */
function tacRrHow(inc, B, w) {
  if (w.how) return w.how;
  return tacRrShdWhy(inc, B, w) ? 'tow' : 'shd';
}
/** 移走這台最快要多久（秒）：評分基準與 SOP 排序用；實際時間另外看停車與動線（tac-road-move.js 的 tacRrCost） @param {RoadBoard} B @param {TacRdWreck} w @param {'shd'|'tow'} how */
const tacRrTime = (B, w, how) => Math.round(TAC_RR_T[w.hv ? 'big' : 'car'][how] * 0.25 + tacRrOwnT(B, w, how).t);

/** 指揮官自己排了順序或開放車道：SOP 不再代排，也算一次親自做的決策 @param {RoadBoard} B */
function tacRrMine(B) {
  const rd = B.traf.rd;
  if (rd.sopX) return '';
  rd.sopX = 1;
  if (!rd.mine) B.decN = (B.decN || 0) + 1;
  rd.mine = 1;
  return '；之後由你排順序，要交回請按「SOP 代排」';
}
/** 排進順序；已經排了就取消 @param {Incident} inc @param {RoadBoard} B @param {number} i @param {number} [first] 插到第一個 */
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
  const w = tacRdHas(B) && tacRdWx(B)[i];
  if (!w || w.st || !tacRdHas(B)) return '';
  if (how === 'shd' && w.hv && !B.traf.rd.shd) return tacRdShdN(B.traf.rd) + '停不下大型車，只能直接拖離';
  w.how = w.how === how ? undefined : how;
  const n = tacRdWxN(B, w);
  if (!w.how) return n + '：移車方法由現場判斷';
  const why = how === 'shd' ? tacRrShdWhy(inc, B, w) : '';
  return n + (how === 'shd' ? '：先移到' + tacRdShdN(B.traf.rd) : '：直接拖離') + (why ? '（' + why + '）' : '');
}

/** 標繪位置與痕跡：車內沒有人之後才能做；警方較快，沒有警方就由隊員拍照 @param {Incident} inc @param {RoadBoard} B */
function tacRrMark(inc, B) {
  const can = (w) =>
    !w.mk &&
    !w.st &&
    w.cs.every((c) => !((tacCel(B, 0, c).pin || 0) > 0) && !(tacCel(B, 0, c).vic > 0) && !(tacCel(B, 0, c).hid > 0));
  const wx = tacRdWx(B);
  let w = wx.find((o) => (o.mT || 0) > 0 && can(o));
  if (!w) {
    w = wx.filter(can).sort((a, b) => (a.q || 99) - (b.q || 99))[0];
    if (!w) return;
    w.mT = inc.pol === POL_ST.here ? 4 : 8;
  }
  if ((w.mT = (w.mT || 0) - 1) > 0) return;
  w.mk = 1;
  // 沒有碰撞的案件（車輛自燃、幼童鎖在車內）不用報事故標繪
  if (wx.every((o) => o.mk || o.st) && B.sc && B.sc.k === 'mvc' && inc.k !== 'kidcar')
    radio(inc, inc.pol === POL_ST.here ? '警方' : '現場', '事故車位置與痕跡都標繪、拍照完成，可以移車。');
}

/** 開始移走一台 @param {Incident} inc @param {RoadBoard} B @param {TacRdWreck} w */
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
  if (w.hv && how === 'tow' && w.l >= 0 && !((rd.big ?? -1) >= 0)) {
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
/** 移走完成 @param {Incident} inc @param {RoadBoard} B @param {TacRdWreck} w */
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
  if (rd.big !== undefined && rd.big >= 0 && !tacRdWx(B).some((o) => o.st === 1 && o.hv)) {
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
