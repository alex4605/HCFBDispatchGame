// 戰術小組同步、路徑搜尋、能力判定與下令（由 tac-init.js 拆出）
'use strict';
/** 新到場小組共用的起始狀態：在場外待命、氣瓶與體力全滿、沒有任務；側別以外的差異由呼叫端覆寫 @param {string} side 待命側 */
const tacSquadBase = (side) => ({
  f: -1,
  c: 0,
  nf: -1,
  nc: 0,
  mt: 0,
  tf: -1,
  tc: 0,
  task: 'idle',
  air: 1,
  hp: 1,
  down: 0,
  carry: 0,
  line: 0,
  lt: 0,
  prev: null,
  resc: null,
  low: 0,
  ext: 0,
  wk: 0,
  tside: side,
  side,
  tmv: 0,
  pf: 0,
  len: 0,
  src: null,
  burst: 0,
  ent: null,
  ws: null,
  fat: 0,
});
// 在場作業的車輛 → 戰術小組（新到場加入，離場移除）
function tacSync(inc) {
  const B = inc.tac;
  tacWaveStep(inc, B);
  for (const u of onScene(inc)) {
    // 救護編組：所有案件的 91／95 都下車編組（救護車正在裝載傷患時人員在車上，不編組）
    const isPsychEms = !!(tacEmsSqOn(inc, B) && (u.code === '91' || u.code === '95') && !tacAmbLoading(u));
    if (u.st !== 'work' || (!TAC_SQ[u.code] && !isPsychEms)) continue;
    if (B.sq.some((q) => q.u === u.id)) continue;
    if (u.foot && TAC_SQ[u.code] === 'ladder') continue; // 梯車被擋在外面，用不上
    if (u.wvB !== inc.id && tacWaveHeld(inc, B, u)) continue;
    const ty = isPsychEms ? 'ems' : TAC_SQ[u.code];
    const isAls = isPsychEms ? !!(u.mode === 'ALS' || u.als || u.volEms || (u.mode !== 'BLS' && u.tp)) : false;
    const sq = {
      rookie: u.trainee ? 1 : 0,
      cafs: u.cafs || u.code === '機' ? 1 : 0,
      foam: 0,
      vcfg: u.vstats ? Object.assign({}, u.vstats) : null,
      usar: u.usar ? 1 : 0,
      ma: u.ma || null,
      ck: certTacSq(u, ty),
      als: isAls ? 1 : 0,
      volEms: isPsychEms && u.volEms ? 1 : 0,
      u: u.id,
      cs: u.cs,
      code: u.code,
      ty,
      n: ty === 'robot' ? 1 : isPsychEms ? (u.volEms || isAls ? 3 : 2) : crewOf(u),
      ...tacSquadBase(B.arr),
      cyl: ty === 'pump' ? 1 : 0, // 只有幫浦車帶一組備用瓶（3 支）
    };
    sq.foam = tacFoamUse(B, sq, null) ? 1 : 0;
    B.sq.push(sq);
  }
  tacEpaSync(inc, B);
  tacSdbSync(inc, B);
  tacTcertSync(inc, B);
  // 集結區開設後，新到小組直接在集結區那側整裝待命
  if (B.st && B.st.stage)
    for (const q of B.sq)
      if (!q.seen) {
        q.seen = 1;
        if (q.ty !== 'ladder') q.side = B.st.stage.side;
      }
  tacVolSync(inc, B);
  B.sq = B.sq.filter((q) => {
    if (q.epa || q.vol || q.sdb || q.tcert) return true;
    const u = findUnit(q.u);
    if (
      u &&
      u.inc === inc.id &&
      u.st === 'work' &&
      !(q.ty === 'ems' && !B.psych && tacAmbLoading(u)) &&
      (!B.sec || (u.tsec === B.sec.i && !((u.tsecT || 0) > S.t)))
    )
      return true;
    if (q.down) B.mayday = Math.max(0, B.mayday - 1);
    if (B.sp && B.sp.u === q.u) {
      B.sp.on = 0;
      B.sp.u = null;
    }
    if (q.ty === 'ladder') tacClearAerialBy(B, q.u);
    return false;
  });
}
// 可通行的鄰點：同層經門相通；樓梯間上下樓（含登頂至 RF 屋頂分區）；1F 入口或已開通之架梯窗口通往屋外（機器人禁走梯與登頂）
function tacAdj(B, f, c, opt) {
  const isBot = !!(opt && opt.ty === 'robot'),
    noLad = isBot || !!(opt && opt.noLad);
  if (f === B.F && B.rfCells) {
    const r = tacRoofNb(B, c).map((x) => [B.F, x]);
    if (tacStair(B, c) && !(B.cz && B.cz.has(B.F - 1)) && !(B.sbar && B.sbar[B.F - 1])) r.push([B.F - 1, c]);
    return r;
  }
  const r = tacNb(B, f, c).map((x) => [f, x]);
  if (tacStair(B, c)) {
    // B.sbar：樓梯間路障（以下層樓號為鍵，擋住上下兩層之間的樓梯）
    const ok = (x) => !(B.cz && B.cz.has(x)) && !(B.sbar && B.sbar[Math.min(f, x)]);
    if (f > 0 && ok(f - 1)) r.push([f - 1, c]);
    if (f < B.F - 1 && ok(f + 1)) r.push([f + 1, c]);
    if (f === B.F - 1 && !B.out && B.rfCells && !isBot) r.push([B.F, c]);
  } else if (opt && opt.lift) r.push(...tacLiftHops(B, f, c));
  if (f <= B.bf && B.ents.some((e) => e.c === c && tacEF(B, e) === f && !tacEntShut(e))) r.push([-1, 0]);
  else if (!noLad && f >= B.bf && f < B.F && tacLadderOpenAt(B, f, c).length) r.push([-1, 0]);
  return r;
}
// 室外現場的「實體物件」格（車輛、建物、儲槽、攤位、堆料…）：動線不穿越，只能作為起點或目的地；草地、邊坡、人群、空車格等面狀區域可通行
const TAC_OBST = new Set([
  'car',
  'cab',
  'cargo',
  'tankr',
  'bus',
  'rcar',
  'loco',
  'cont',
  'cfs',
  'tank',
  'island',
  'wash',
  'mart',
  'drum',
  'cylz',
  'paper',
  'metal',
  'plastic',
  'ewaste',
  'gmix',
  'soil',
  'leach',
  'garb',
  'busc',
  'stall',
  'stallr',
  'cars',
  'shack',
  'home',
  'yoff',
  'proc',
  'tankc',
  'rackp',
  'crane',
  'debris',
  'tent',
  'wing',
  'nose',
  'fuse',
  'tail',
  'stage',
  'sink',
  'store',
  'shopf',
  'hut',
]);
const tacObst = (B, c) => {
  const n = B.L.N[c];
  return !!(n && n.ty === 'room' && TAC_OBST.has(n.kind));
};
// 從 (f0,c0) 到 (tf,tc) 的最短路徑（廣度優先，含拓樸版本快取）；回傳整條路徑，不含起點
function tacPath(B, f0, c0, tf, tc, opt) {
  const key = (f, c) => (f < 0 ? -1 : f * B.W + c),
    goal = key(tf, tc),
    start = key(f0, c0);
  if (goal === start) return [];
  const isBot = !!(opt && opt.ty === 'robot'),
    noLad = opt === true || isBot || !!(opt && opt.noLad),
    lift = !!(opt && opt !== true && opt.lift);
  let pv = (B.cz ? B.cz.size : 0) * 31 + (B.ents ? B.ents.length : 0) + (B.sbar ? 7919 : 0) + (B.elOn ? 104729 : 0);
  if (B.ents) for (let i = 0; i < B.ents.length; i++) if (tacEntShut(B.ents[i])) pv += 1024 * (i + 1);
  if (B.ladders && B.ladders.length) {
    let lo = 0;
    for (let i = 0; i < B.ladders.length; i++) {
      const l = B.ladders[i],
        b = tacWinBar(B, l.f, l.c, l.side);
      if (l.ready && (!b || b.type === 'none' || b.cut)) lo += (i + 1) * 131;
    }
    pv += lo * 17 + B.ladders.length * 7;
  }
  if (B._pv !== pv) {
    B._pv = pv;
    B._pc = new Map();
  }
  const modeTag = isBot ? 2 : noLad ? 1 : 0,
    ck = (start * 100003 + goal) * 8 + modeTag + (lift ? 4 : 0),
    hit = B._pc.get(ck);
  if (hit !== undefined) return hit;
  const adjOpt = { ty: isBot ? 'robot' : null, noLad, lift };
  // 室外先找不穿越實體物件的路線（物件格只能當起點或終點），找不到才退回一般最短路徑
  const bfs = (avoid) => {
    const prev = /** @type {Map<number, number[] | null>} */ (new Map([[start, null]])),
      qu = [[f0, c0]];
    let qi = 0;
    while (qi < qu.length) {
      const n = qu[qi++],
        nk = key(n[0], n[1]);
      if (nk === goal) break;
      if (n[0] < 0) continue;
      if (avoid && nk !== start && tacObst(B, n[1])) continue;
      for (const m of tacAdj(B, n[0], n[1], adjOpt)) {
        const k = key(m[0], m[1]);
        if (!prev.has(k)) {
          prev.set(k, n);
          qu.push(m);
        }
      }
    }
    return prev;
  };
  let prev = B.out ? bfs(true) : null;
  if (!prev || !prev.has(goal)) prev = bfs(false);
  if (!prev.has(goal)) {
    B._pc.set(ck, []);
    return [];
  }
  const out = [];
  let cur = tf < 0 ? [-1, 0] : [tf, tc];
  while (key(cur[0], cur[1]) !== start) {
    out.push(cur);
    cur = prev.get(key(cur[0], cur[1])) || [f0, c0];
  }
  out.reverse();
  B._pc.set(ck, out);
  return out;
}
// 換瓶前的任務已經沒有意義（射水目標火已熄）
// 整場已經收尾（B.done）：換好瓶也不再回去接著做
const tacStale = (B, p) =>
  !!B.done || (!!TAC_WET[p.task] && p.task !== 'cover' && p.tf >= 0 && tacCel(B, p.tf, p.tc).h < 0.05);
function tacNext(B, q) {
  {
    const sn = tacScNext(B, q);
    if (sn !== undefined) return sn;
  }
  {
    const rn = tacRetreatNext(B, q);
    if (rn !== undefined) return rn;
  }
  if (q.hf) {
    const hn = tacHoseNext(B, q);
    if (hn !== undefined) return hn;
  }
  if (q.rl) {
    const rn = tacReelNext(B, q);
    if (rn !== undefined) return rn;
  }
  if (q.f === q.tf && q.c === q.tc) return null;
  const xn = tacOutExit(B, q);
  if (xn) return xn;
  if (q.f < 0) {
    if (!q.ent) q.ent = tacBestEnt(B, q.side, q.tf, q.tc, false, q);
    return q.ent ? [tacEF(B, q.ent), q.ent.c] : null;
  }
  return tacPath(B, q.f, q.c, q.tf, q.tc, tacPathOpt(B, q))[0] || tacTrapWay(B, q);
}
/**
 * 出去的路被塌掉的樓層擋住（例如人在地下室、一樓塌了）：沿樓梯間的縫隙爬出去，不然會在裡面等到氣瓶用完
 * @param {any} B @param {any} q @returns {number[] | null} 下一步；沒有被困住就回傳 null
 */
function tacTrapWay(B, q) {
  const opt = tacPathOpt(B, q);
  if (!B.cz || q.f < 0 || q.tf >= 0 || tacPath(B, q.f, q.c, -1, 0, opt).length) return null;
  const cz = B.cz;
  B.cz = undefined;
  const w = tacPath(B, q.f, q.c, -1, 0, opt)[0] || null;
  B.cz = cz;
  const inc = w && S.inc.find((i) => i.tac === B);
  if (inc && tacSayGap(B, 'trap' + q.u, 120)) radio(inc, q.cs, '上面塌了，樓梯間還有縫可以過，我們爬出去。');
  return w;
}
function tacStepTime(B, q, ns) {
  if (q.ty === 'boat') return 1.3 / (q.vcfg && q.vcfg.boatSpd ? q.vcfg.boatSpd : 1);
  const viaLad =
    (q.f < 0 && q.ent && q.ent.isLad) ||
    (ns[0] < 0 &&
      q.f >= 0 &&
      tacLadderOpenAt(B, q.f, q.c).length > 0 &&
      !(q.f <= B.bf && B.ents.some((e) => e.c === q.c && tacEF(B, e) === q.f)));
  const openEdge = (q.f < 0 && q.ent && q.ent.free) || (ns[0] < 0 && B.openPerim);
  let t = viaLad
    ? q.carry
      ? q.escort
        ? 3.5
        : 4.5
      : 2.8
    : openEdge
      ? 0.9
      : q.f < 0 || ns[0] < 0
        ? 1.5
        : ns[0] !== q.f
          ? tacLiftHop(B, q, ns)
            ? tacLiftTime(q.f, ns[0])
            : 2.2
          : 1.8;
  if ((q.ppe === 'A' || q.ppe === 'B' || q.ppe === 'C') && q.vcfg && q.vcfg.hazSpd) t /= q.vcfg.hazSpd;
  const cl = ns[0] >= 0 ? tacCel(B, ns[0], ns[1]) : null;
  if (cl) {
    const tlv = q && q.vcfg ? q.vcfg.ticLv : tacTIC(q) ? 1 : 0;
    const rLidar = q.ty === 'robot' && q.vcfg && q.vcfg.roboComm;
    t *= 1 + cl.s * (rLidar ? 0.15 : tlv >= 3 ? 0.2 : tlv === 2 ? 0.35 : tlv === 1 ? 0.5 : 1.4);
  }
  if (cl && cl.f === B.F && cl.rfKind === 'tank') t *= 1.45; // 屋頂蓄水塔：物理障礙繞行較慢
  if (cl && q.ty !== 'robot') t *= tacLowPost(cl); // 煙層低：蹲低、爬行前進          // 濃煙中摸索前進：有 TIC 較快
  if (q.task === 'attack' && q.line) t *= 1.4;
  if (q.hl && tacHsr(q)) t *= 1.3; // 帶線搜索：拖著水帶前進
  if (q.rl && q.rl.ph === 2) t *= 1.15; // 收線：沿水帶拖出
  if (q.carry && !viaLad) {
    t *= q.escort ? (q.buddyMask ? 1.2 : 1.1) : q.cbed ? tacBedSlow(q) * (B._bedSlowMult || 1) : 1.5;
    if (q.volEms) t *= 0.8;
    if (ns[0] !== q.f && ns[0] >= 0 && q.f >= 0 && B._stairMult && B._stairMult < 1) t *= B._stairMult;
  }
  if (q.carryGas) t *= 1.35;
  if (ns[0] >= 0 && (B.L.N[ns[1]].hole || (q.f >= 0 && B.L.N[q.c].hole)))
    t *= (q.carry ? 5 : 2.5) / (q.vcfg && q.vcfg.ropeMult ? q.vcfg.ropeMult : 1); // 人孔：垂降、以三腳架吊升（電動上升器＋複合三腳架可顯著加速）
  if (q.ty === 'robot') {
    t *=
      1.6 *
      (q.vcfg && q.vcfg.roboComm ? 0.76 : 1) *
      (q.vcfg && q.vcfg.roboFront && cl && cl.rub ? 0.72 : q.vcfg && q.vcfg.roboFront ? 0.88 : 1);
  }
  const gs = hqGearStats();
  if (gs && q.ty !== 'robot' && q.ty !== 'ladder' && q.ty !== 'boat')
    t *= q.ty === 'resc' ? gs.rescue.moveMult : gs.fire.moveMult;
  t *= tacSk(q).t * (q.ck ? q.ck.t : 1); // 能力分級：菜鳥、義消較慢，特搜較快；證照持證比例加成
  if (q.task === 'ritgo') t *= 0.8;
  return t * (1 + (q.fat || 0) * 0.6);
}
