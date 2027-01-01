// 車禍救助：路上的障礙、追撞風險、每步更新與移車
'use strict';

/** 同一車道上前後車的最小間隔（m） */
const TAC_RD_GAP = 2;
/** 車長（m） @param {Unit} u */
const tacRdLen = (u) => tacVehDim(u.code, 1, 0, u, true)[0];
/** 事故車撞停的位置（m，上游為正）與半長 @param {RoadBoard} B @param {{c:number,l:number}} w */
function tacRdWreckBase(B, w) {
  const n = B.L.N[w.c],
    gx = n.gx + n.gw / 2 - B.L.GW / 2;
  return { x: (B.traf.up === 'w' ? -gx : gx) * TAC_RD_M, h: (n.gw * TAC_RD_M) / 2, ln: w.l };
}
/** 事故車現在的位置：移到路肩後改算路肩的停放位置 @param {RoadBoard} B @param {{c:number,l:number}} w */
function tacRdWreckM(B, w) {
  const m = tacRdWreckBase(B, w),
    o = tacRdWxOf(B, w.c);
  if (o && o.st === 2 && o.sx !== undefined) {
    m.x += o.sx - o.x;
    m.ln = -1;
  }
  return m;
}
/** 作業中的拖吊車位置：各停在正在移走的事故車前方（下游） @param {RoadBoard} B */
function tacRdTowPos(B) {
  return tacRdWx(B)
    .filter((w) => w.st === 1)
    .map((w) => ({ x: w.a - TAC_RD_GAP - 5.5, ln: w.l, h: 5.5, w }));
}
/**
 * 警方（國道警察或轄區警車）停車位置：預警端再往上游 18 m 的路肩或封閉車道；
 * 同一車道那一段有我方車輛（導引車常停在預警端）就往上游讓開
 * @param {Incident} inc @param {RoadBoard} B @param {number} warnX
 */
function tacRdPolPos(inc, B, warnX) {
  const rd = B.traf.rd,
    clT = rd.cl.filter((l) => l >= 0),
    ln = rd.shd && !rd.shT ? -1 : clT.length ? clT[0] : 0,
    h = 2.5;
  let x = warnX + 18;
  const us = tacRdUnits(inc);
  for (let n = 0; n < 8; n++) {
    const hit = us.find((u) => {
      const q = rd.pos[u.id];
      if (!q || q.ln !== ln) return false;
      const k = tacRdLen(u) / 2;
      return x - h < q.x + k + TAC_RD_GAP && x + h > q.x - k - TAC_RD_GAP;
    });
    if (!hit) break;
    x = rd.pos[hit.id].x + tacRdLen(hit) / 2 + TAC_RD_GAP + h;
  }
  return { x: Math.round(x * 10) / 10, ln, h };
}
/** 道路上不能停車的地方：事故車、防撞緩衝車、作業中的拖吊車 @param {RoadBoard} B */
function tacRdObst(B) {
  const rd = B.traf.rd,
    o = /** @type {{x:number, h:number, ln:number}[]} */ ([]);
  for (const w of tacRdWv(B)) if (tacRdWxSt(B, w.c) < 3) o.push(tacRdWreckM(B, w));
  // 正要移到路肩的事故車：先把位置留好
  for (const w of tacRdWx(B)) if (w.st === 1 && w.sx !== undefined) o.push({ x: w.sx, h: w.h, ln: -1 });
  if (rd.tma === 2 && rd.tmaP) o.push({ x: rd.tmaP.x, h: 4.5, ln: rd.tmaP.ln });
  for (const t of tacRdTowPos(B)) o.push({ x: t.x, h: t.h, ln: t.ln });
  return o.concat(tacRsStuck(B), tacRsStObst(B));
}
/**
 * 自動配置的車不重疊：同一車道依車長排開，避開事故車、防撞車、拖吊車與玩家拖過的車；
 * 作業區上游的車往上游讓，其餘往下游讓
 * @param {RoadBoard} B @param {Unit[]} us @param {(u:Unit)=>any} man
 */
function tacRdSpread(B, us, man) {
  const rd = B.traf.rd,
    occ = /** @type {Record<string, number[][]>} */ ({});
  const add = (l, a, b) => (occ[l] || (occ[l] = [])).push([a, b]);
  const hit = (l, a, b) => (occ[l] || []).find(([c, d]) => a < d + TAC_RD_GAP && b > c - TAC_RD_GAP);
  for (const o of tacRdObst(B)) add(o.ln, o.x - o.h, o.x + o.h);
  for (const u of us)
    if (man(u) && rd.pos[u.id]) {
      const p = rd.pos[u.id],
        h = tacRdLen(u) / 2;
      add(p.ln, p.x - h, p.x + h);
    }
  for (const u of us) {
    const p = rd.pos[u.id];
    if (!p || man(u)) continue;
    const h = tacRdLen(u) / 2,
      dir = p.x > rd.Z ? 1 : -1;
    let o,
      n = 0;
    while ((o = hit(p.ln, p.x - h, p.x + h)) && n++ < 60) p.x = dir > 0 ? o[1] + TAC_RD_GAP + h : o[0] - TAC_RD_GAP - h;
    p.x = Math.round(p.x * 10) / 10;
    add(p.ln, p.x - h, p.x + h);
  }
}

/**
 * 二次事故風險：防護係數 P＝1 −（1 − 屏障）（1 − 預警）（1 − 警方交管）
 * @param {Incident} inc @param {RoadBoard} B
 */
function tacRoadRisk(inc, B) {
  const rd = B.traf.rd,
    us = tacRdUnits(inc),
    need = tacRdNeed(rd);
  let blkU = null,
    blkF = 0,
    warnX = rd.Z,
    openN = 0;
  for (const u of us) {
    const p = tacRdAt(rd, u.id);
    if (!p || p.mv) continue; // 還在移車：不能當屏障或預警
    const q = B.sq.find((s) => s.u === u.id && (s.ty === 'pump' || s.ty === 'ladder'));
    const inLane = tacRdClosed(rd, p.ln) || rd.wk.includes(p.ln);
    if (!inLane && p.ln >= 0 && Math.abs(p.x) < rd.Z + 40) openN++; // 停在沒封閉的車道上，下車人員暴露
    if (q && q.tmv) continue;
    // 屏障車要停在車道上（路肩上的車擋不到作業車道）
    if (TAC_RD_BIG.includes(u.code) && p.x > rd.Z + 4 && p.x <= rd.Z + 80 && inLane && p.ln >= 0) {
      const f = Math.abs(p.a || 0) >= 10 ? TAC_RD_PBLKA : TAC_RD_PBLK;
      if (f > blkF) {
        blkF = f;
        blkU = u;
      }
    }
    if (p.x > rd.Z && (tacRdClosed(rd, p.ln) || p.ln < 0) && !isAmb(u)) warnX = Math.max(warnX, p.x);
  }
  // 高公局防撞緩衝車：在作業區上游的封閉車道就是最好的屏障
  const tp = rd.tma === 2 ? tacRdAt(rd, 'tma') : null,
    tma = !!tp && !tp.mv && tp.x > rd.Z && (tacRdClosed(rd, tp.ln) || rd.wk.includes(tp.ln));
  if (tp && tma) {
    blkF = Math.max(blkF, TAC_RD_PTMA);
    warnX = Math.max(warnX, tp.x);
  }
  // 交通錐：屏障車後方約 20 m；有導引車就一路佈到導引車
  const blkA = blkU && tacRdAt(rd, blkU.id);
  if (blkA) warnX = Math.max(warnX, blkA.x + 20);
  if (tp && tma) warnX = Math.max(warnX, tp.x + 20);
  // 回堵時車尾也要預警：沒有警方在車尾疏導，所需長度隨排隊長度往上游延伸
  const needQ = need + (inc.pol === POL_ST.here ? 0 : 0.5 * Math.min(rd.qL || 0, 800));
  const cov = Math.max(0, Math.min(1, (warnX - rd.Z) / needQ + (rd.cms ? 0.35 : 0))),
    warnF = TAC_RD_PWARN * cov,
    polF = inc.pol === POL_ST.here ? TAC_RD_PPOL : 0,
    P = 1 - (1 - blkF) * (1 - warnF) * (1 - polF),
    // 在車道上、或在車道內的事故車旁作業的小組都算；拖吊人員也要防護
    ex = B.sq.filter((q) => tacIn(q) && !q.down && B.L.N[q.c] && tacRdNodeLn(B, B.L.N[q.c]) >= 0),
    towN = (rd.towX || 0) > 0 ? 0 : tacRdWx(B).filter((w) => w.st === 1 && w.l >= 0).length,
    n = ex.length + towN + openN,
    adj = tacRdAdjOpen(rd),
    p1 = TAC_RD_BASE[rd.k] * tacRdFlow() * (tacRdNight() ? 1.4 : 1) * (1 + 0.6 * adj) * (1 - P),
    pTot = n ? 1 - Math.pow(1 - p1, n) : 0;
  return {
    P,
    p1,
    pTot,
    n,
    ex,
    blkU,
    cov,
    warnX,
    pol: polF > 0,
    openN,
    towN,
    tma,
    adj,
    lv: n && (P < 0.5 || pTot > 0.002) ? 2 : pTot > 0.0008 ? 1 : 0,
  };
}

/**
 * 道路模型自己的亂數（存在 rd.sd，可存檔）：不動全域 rng，戰術場面開不開道路模型都不會改變其他案件與戰略層的結果
 * @param {TacRoad} rd
 */
function tacRdRng(rd) {
  let t = (rd.sd = ((rd.sd || 1) + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * 每秒：自動配置、風險、後方來車撞入（每秒固定抽一次道路模型自己的亂數，讓戰術測試穩定）
 * @param {Incident} inc @param {RoadBoard} B
 */
function tacRoadStep(inc, B) {
  const T = B.traf,
    rd = T.rd;
  tacRoadOpsStep(inc, B);
  tacRoadAuto(inc, B);
  if (tacRsRd(rd)) tacRsSides(B);
  tacRdMoveStep(inc, B, 1);
  const R = tacRoadRisk(inc, B);
  // 存檔只留數值（不放車輛與小組物件）
  rd.risk = {
    P: R.P,
    pTot: R.pTot,
    n: R.n,
    blk: R.blkU ? R.blkU.id : null,
    cov: R.cov,
    warnX: R.warnX,
    pol: R.pol,
    openN: R.openN,
    tma: R.tma ? 1 : 0,
    lv: R.lv,
  };
  T.blk = R.blkU || R.tma ? 1 : 0;
  T.ok = R.pol ? 1 : 0;
  const r = tacRdRng(rd);
  if (R.n && R.P < 0.5 && !T.w) {
    T.w = 1;
    radio(
      inc,
      '安全官',
      !R.blkU
        ? '車道上有人員作業，上游（' + TAC_SDN[T.up] + '側）沒有屏障車，請在作業區上游斜停大型車阻擋！'
        : '屏障車已就位，但預警距離不夠，後方來車可能來不及減速，請把導引車往上游拉或請警方交管。',
    );
  }
  if (R.openN && !T.wo) {
    T.wo = 1;
    radio(inc, '安全官', '有車輛停在沒有封閉的車道上，人員上下車很危險，請移到封閉車道或路肩。');
  }
  // 徵兆後補好屏障，或人都退到路肩，就不會撞上
  if (T.nm) tacRoadHit(inc, B, tacNearMissStep(inc, B, 1, R.P >= 0.5 ? [] : R.ex));
  if (!(R.ex.length || R.towN) || r >= R.pTot) return;
  const i = Math.floor((r / R.pTot) * R.n);
  if (i >= R.ex.length && i < R.ex.length + R.towN) {
    // 擦撞拖吊作業區：沒有足夠防護才會撞到，停工重新佈設
    if (R.P >= 0.5) return;
    rd.towX = TAC_RR_HITW;
    rd.towH = (rd.towH || 0) + 1;
    (B.viol || (B.viol = {})).traf = 1;
    radio(inc, '安全官', '後方來車擦撞拖吊作業區，沒有人受傷；拖吊先停工，重新佈設警戒。');
    tacEvt(inc, B, 'warn', '後方來車擦撞拖吊作業區');
    return;
  }
  const q = R.ex[Math.min(R.ex.length - 1, i)];
  if (!q) return; // 撞到的是停在開放車道旁的人員：以示警為主，下一秒再判定
  tacNearMiss(inc, B, q.u);
}

/** 後方來車撞入作業區 @param {Incident} inc @param {RoadBoard} B @param {Squad|null} q */
function tacRoadHit(inc, B, q) {
  if (!q) return;
  const hm = tacHelmetDmgMult(q),
    rd = B.traf.rd;
  q.hp -= 0.45 * hm;
  if (rd) rd.hit = (rd.hit || 0) + 1;
  radio(inc, '安全官', '後方來車衝入作業區，撞及 ' + q.cs + (hm < 1 ? '（頭盔緩衝頭部衝擊）' : '') + '！');
  tacEvt(inc, B, 'danger', '後方來車撞入（' + q.cs + '）', 1);
  (B.viol || (B.viol = {})).traf = 1;
  if (q.hp < 0.3) tacDown(inc, B, q, '遭後方來車撞擊');
}

/**
 * 救護車裝載與離場倍率：停在下游車頭朝外最快；停在作業區內要繞過救援動線；停在上游要倒車穿過作業區
 * @param {TacticalState} B @param {Unit} u
 */
function tacRoadLoadM(B, u) {
  const rd = B && B.traf && B.traf.rd,
    p = rd && tacRdAt(rd, u.id);
  if (!p) return 1;
  return p.x < -rd.Z ? 1 : p.x <= rd.Z ? 1.25 : 1.6;
}

/** 玩家拖曳後放下車輛 @param {Incident} inc @param {RoadBoard} B @param {Unit} u @param {number} x @param {number} ln */
function tacRoadPlace(inc, B, u, x, ln) {
  const rd = B.traf.rd,
    lo = rd.shd ? -1 : 0,
    p0 = rd.pos[u.id];
  const p = {
    x: Math.round(Math.max(-rd.Z - 200, Math.min(600, x))),
    ln: Math.max(lo, Math.min(rd.ln + rd.opp - 1, ln)),
    a: p0 ? p0.a : 0,
    man: 1,
  };
  // 不能疊在事故車、拖吊車上：推到比較近的那一側
  const h = tacRdLen(u) / 2 + TAC_RD_GAP;
  for (let n = 0; n < 12; n++) {
    const o = tacRdObst(B).find((o) => o.ln === p.ln && p.x - h < o.x + o.h - 0.1 && p.x + h > o.x - o.h + 0.1);
    if (!o) break;
    p.x = Math.round((n > 5 || p.x < o.x ? o.x - o.h - h : o.x + o.h + h) * 10) / 10;
  }
  rd.pos[u.id] = p;
  // 拉到上游當屏障的大型車，邏輯格上也移到上游那一側
  const q = B.sq.find((s) => s.u === u.id && (s.ty === 'pump' || s.ty === 'ladder'));
  if (q && tacRdRole(rd, p) === 'blk' && q.tside !== B.traf.up) tacTruck(inc, B, q, B.traf.up, 1);
  B.traf.w = 0;
  B.traf.wo = 0;
}
/** 切換斜停 @param {RoadBoard} B @param {Unit} u */
function tacRoadAngle(B, u) {
  const rd = B.traf.rd,
    p = rd.pos[u.id];
  if (!p) return;
  p.a = p.a ? 0 : 20;
  p.man = 1;
}
/** 全部交回自動配置 @param {RoadBoard} B */
function tacRoadReset(B) {
  const rd = B.traf.rd;
  for (const k in rd.pos) delete rd.pos[k].man;
  rd.noBlk = 0;
}
