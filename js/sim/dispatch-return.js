// 派遣：返隊、解除任務、現場停車與到場
'use strict';

/** 這一趟後送結束或中斷：目的地、交接倒數與送完返回現場的註記一起清掉，不留到下一件 @param {any} u */
function ambTripEnd(u) {
  u.hTo = undefined;
  u.hcrit = 0;
  u.wait = 0;
  u.clean = 0;
  u.txT = 0;
  u.txS = 0;
  u.retInc = 0;
}
/** 車上有傷患（後送中或交接中）：不能撤回 @param {any} u */
const ambBusy = (u) => isAmb(u) && (u.st === 'tx' || u.st === 'hosp' || u.st === 'give');
function home(u) {
  unpark(u);
  medDrop(u);
  u.lead = false;
  u.jam = 0;
  u.sigWait = 0;
  u.evp = 0;
  u._jamRepAt = undefined;
  u._jamStill0 = undefined;
  u._sigStopT = 0;
  u._sigKey = undefined;
  u._sigRepAt = undefined;
  u.tsec = undefined;
  u.tsecT = 0;
  ambTripEnd(u);
  // 跨縣市支援車隊：任務結束直接返回原縣市（離開轄區）
  // 特殊日義消車（民車／警備車）：任務結束就地解散
  if (u.ma || u.vol) {
    u.gone = 1;
    u.inc = null;
    u.st = 'idle';
    u.path = [];
    return;
  }
  const st = SPOT[u.si],
    at = stnGate(u.si),
    m = modeOf(u.code);
  // 已在分隊原點：直接待命，避免空路徑卡在 back
  if (Math.round(u.x) === at[0] && Math.round(u.y) === at[1]) {
    u.x = at[0];
    u.y = at[1];
    u.path = [];
    u.turn = 0;
    unitBackIn(u);
    return;
  }
  let p = chase(baseF(st, m), u);
  if ((!p || !p.length) && m !== 0) p = chase(baseF(st, 0), u);
  if (!p || !p.length) {
    u.x = at[0];
    u.y = at[1];
    u.path = [];
    u.turn = 0;
    unitBackIn(u);
    return;
  }
  u.path = p;
  orientUnitToPath(u, p);
  u.st = 'back';
  u.turn = 0;
}
function orientUnitToPath(u, p) {
  if (!u || !p || !p.length) return;
  for (let i = 0; i < p.length; i++) {
    const dx = p[i][0] - u.x,
      dy = p[i][1] - u.y;
    if (Math.hypot(dx, dy) > 1e-4) {
      u.hd = Math.atan2(dy, dx);
      return;
    }
  }
}
/** 結案時還有沒有傷患要送：戰術現場的傷患在現場就逐一後送了，剩下的救護車空車返隊 @param {any} inc */
function caseHasPt(inc) {
  const Bs = inc.tacS || (inc.tac ? [inc.tac] : []);
  return !Bs.length || Bs.some((/** @type {any} */ B) => B.pts && B.pts.length > 0);
}
function release(inc, ok) {
  let first = true;
  // 用全部車輛找：onScene 在分區模擬時只回傳該分區的車，會漏掉還在集結區的
  S.units
    .filter((/** @type {any} */ u) => u.inc === inc.id)
    .forEach((/** @type {any} */ u) => {
      if (u.st === 'tx' || u.st === 'give' || u.st === 'clean') {
        u.inc = null;
        return;
      }
      u.inc = null;
      unpark(u);
      if (
        ok &&
        isAmb(u) &&
        KIND[inc.k].carry &&
        !inc.pm.dead &&
        !inc.pm.noTx &&
        !inc.pm.tor &&
        !hospSent(inc) &&
        caseHasPt(inc)
      ) {
        u.hTo = undefined;
        u.hcrit = inc.pm.als || inc.pm.ohca || KIND_SET.needSpecialist.has(inc.k) ? 1 : 0;
        hospBoard(u, inc, first);
        inc.pm.sent = 1;
        first = false;
        emsGoreMark(u, inc);
        emsFarReq(u, inc);
        const tp = toHosp(u).p;
        if (tp && tp.length) {
          u.path = tp;
          orientUnitToPath(u, tp);
          u.st = 'hosp';
          u.turn = 0;
        } else {
          u.path = [];
          u.wait = emsHandoverWait(u);
          u.st = 'give';
          u.turn = 0;
        }
      } else {
        home(u);
        unitBackFuel(u, inc);
      }
    });
}
function parkArms(inc) {
  if (inc.pk) return inc.pk;
  const seen = new Set([K(inc.ax, inc.ay)]),
    Q = [[inc.ax, inc.ay, 0]],
    spots = [],
    par = new Map(),
    // 國道上的案件：車停在國道車道上，不會停到底下或旁邊的平面道路
    hw = cls(inc.ax, inc.ay) === 4;
  let qi = 0;
  while (qi < Q.length && spots.length < 80) {
    const [x, y, dd] = Q[qi++];
    if (dd > 0 && (!hw || cls(x, y) === 4)) {
      const hz = cls(x + 1, y) || cls(x - 1, y),
        vt = cls(x, y + 1) || cls(x, y - 1);
      const dir =
        (hw && hwDir(x, y)) ||
        (hz && !vt ? [1, 0] : !hz && vt ? [0, 1] : Math.abs(x - inc.x) >= Math.abs(y - inc.y) ? [1, 0] : [0, 1]);
      spots.push({ x, y, dir, d: dd, key: x + ',' + y });
    }
    if (dd >= 12) continue;
    for (const dv of DIR) {
      const nx = x + dv[0],
        ny = y + dv[1],
        k2 = K(nx, ny),
        cc = cls(nx, ny);
      if (seen.has(k2) || !cc || inTunnel(k2) || (hw ? cc !== 4 && !HWL[k2] : cc === 4 || cc === 7)) continue;
      seen.add(k2);
      par.set(k2, K(x, y));
      Q.push([nx, ny, dd + 1]);
    }
  }
  if (!spots.length) spots.push({ x: inc.ax, y: inc.ay, dir: [1, 0], d: 0, key: inc.ax + ',' + inc.ay });
  inc.pk = { spots, par, arms: [{ cells: spots.map((p) => [p.x, p.y]), dir: [1, 0], key: 'all' }] };
  return inc.pk;
}
function stagePark(u) {
  const inc = findInc(u.inc);
  if (!inc) return false;
  const pk = parkArms(inc),
    used = new Set(),
    occ = new Map(),
    m = modeOf(u.code);
  for (const v of S.units)
    if (v !== u && v.inc === inc.id && v.arm) {
      used.add(v.arm);
      occ.set(v.arm, (occ.get(v.arm) || 0) + 1);
    }
  const dx = Math.round(Math.cos(u.hd || 0)),
    dy = Math.round(Math.sin(u.hd || 0));
  const ux = Math.round(u.x),
    uy = Math.round(u.y);
  const okSpot = (p) => canEnter(kcls(K(p.x, p.y), m), m);
  let best = null,
    bv = 1e9;
  for (const p of pk.spots) {
    if (used.has(p.key) || !okSpot(p)) continue;
    const back = (p.x - inc.ax) * dx + (p.y - inc.ay) * dy < 0 ? 0 : 0.4;
    const v2 = p.d + Math.abs(p.x - ux) * 0.15 + Math.abs(p.y - uy) * 0.15 + back;
    if (v2 < bv) {
      bv = v2;
      best = p;
    }
  }
  // 車位都滿了：挑停最少車、離現場最近的路段，沿道路前後排開（避免全部疊在同一點）
  let slot = 0;
  if (!best) {
    let bo = 1e9;
    for (const p of pk.spots) {
      if (!okSpot(p)) continue;
      const o = (occ.get(p.key) || 0) * 3 + p.d;
      if (o < bo) {
        bo = o;
        best = p;
      }
    }
    if (best) slot = occ.get(best.key) || 0;
  }
  if (!best || !okSpot(best)) return false;
  u.arm = best.key;
  u.slot = slot;
  const perp = cls(best.x, best.y) === 4 ? [-best.dir[1], best.dir[0]] : [best.dir[1], best.dir[0]];
  let side = Math.sign(perp[0] * (inc.x - best.x) + perp[1] * (inc.y - best.y));
  if (!side) side = -1;
  // 同格第 2 台起：交替停在道路另一側，並沿道路方向前後錯開
  const sd2 = slot % 2 ? -side : side,
    al = slot ? Math.ceil(slot / 2) * 0.3 * (slot % 4 < 2 ? 1 : -1) : 0;
  u.ox = perp[0] * sd2 * 0.26 + best.dir[0] * al;
  u.oy = perp[1] * sd2 * 0.26 + best.dir[1] * al;
  const [hx, hy] = hwOff(best.x, best.y);
  u.ox += hx;
  u.oy += hy;
  const face = Math.sign(best.dir[0] * (inc.x - best.x) + best.dir[1] * (inc.y - best.y)) || 1;
  u.parkHd = Math.atan2(best.dir[1] * face, best.dir[0] * face);
  u.hd = u.parkHd;
  // 由停車點沿 BFS 父節點回溯到進場口，再反轉成行進路徑
  const chain = [];
  let kk = K(best.x, best.y);
  const k0 = K(inc.ax, inc.ay);
  let g2 = 0;
  while (kk !== k0 && kk !== undefined && g2++ < 40) {
    chain.push([(kk / N) | 0, kk % N]);
    kk = pk.par.get(kk);
  }
  const chainOK =
    kk === k0 && !(hx || hy || cls(best.x, best.y) === 4) && chain.every((pt) => canEnter(kcls(K(pt[0], pt[1]), m), m));
  if (!chainOK || Math.round(u.x) !== inc.ax || Math.round(u.y) !== inc.ay) {
    const f2 = field(best.x, best.y, m),
      p2 = chase(f2, u);
    if (!p2 || !p2.length) return false;
    u.path = p2;
    orientUnitToPath(u, p2);
    return true;
  }
  chain.reverse();
  if (!chain.length) return false;
  u.path = chain;
  orientUnitToPath(u, chain);
  return true;
}
function unpark(u) {
  wmpDriveEnd(u);
  u.foot = 0;
  u.wmpG = null;
  u.wmpK = undefined;
  u.slot = null;
  u.arm = null;
  u.parked = 0;
  u.parkHd = undefined;
  u.ox = 0;
  u.oy = 0;
}
function arrive(u) {
  u.st = 'work';
  medDrop(u);
  if (u.parkHd != null) u.hd = u.parkHd;
  u.jam = 0;
  u.sigWait = 0;
  u.evp = 0;
  u._sigStopT = 0;
  u._sigKey = undefined;
  u.at = S.t;
  u.rtn = 0;
  const inc = findInc(u.inc);
  if (!inc) return;
  statsOnArrive(u, inc);
  const lnSaid = boatArrive(u, inc);
  const ems = isEmsCase(inc);
  if (ldgWait(inc)) ldgStage(inc, u);
  else if (!inc.rev) reveal(inc, u);
  else if (!lnSaid) radio(inc, u.cs, ems ? '到達現場。' : '到達現場，加入編組。');
  // 同一分隊只報一次；有火才說進內圈
  if (
    u.lead &&
    !S.units.some((v) => v !== u && v.inc === u.inc && v.lead && v.st === 'work' && stName(v) === stName(u))
  )
    radio(
      inc,
      u.cs,
      // 名稱本來就以「隊」結尾（機場消防隊）的不再加「分隊」
      stName(u)
        .replace(/分隊.*$/, '')
        .replace(/([^隊])$/, '$1分隊') +
        '帶隊官隨車到場，' +
        (ldgWait(inc)
          ? '率隊在跑道外側待命。'
          : (inc.tac ? tacNoFire(inc.tac) : !KIND[inc.k].w)
            ? '在現場帶隊作業。'
            : '率隊進入內圈作業。'),
    );
  if (isAmb(u)) {
    const needALS = inc.need.some((g) => g.als);
    if (ems) {
      // 救護案件非必要不重複報編組人數：僅在危急案缺乏 EMT-P 且現場尚無 ALS 支援時呼叫增援
      if (needALS && !u.tp && !u.volEms) {
        const alsOn = onScene(inc).some((v) => v !== u && isAmb(v) && v.tp && (v.st === 'work' || v.st === 'tx'));
        if (!alsOn) radio(inc, u.cs, '無高級救護技術員，請求 ALS 支援。');
      }
      return;
    }
    if (u.volEms)
      radio(
        inc,
        u.cs,
        (u.code === '95' ? '大傷巴士四人編組' : '三人編組') + '（含鳳凰義消），ALS 編組，就地快速搬運。',
      );
    else if (u.mode === 'ALS')
      radio(inc, u.cs, (u.code === '95' ? '大傷巴士四人編組' : '三人編組') + '，高級救護技術員在車，可執行高級處置。');
    else if (u.tp) radio(inc, u.cs, (u.code === '95' ? '大傷巴士' : '二人編組') + '，車上剛好有高級救護技術員。');
    else {
      const alsOn = onScene(inc).some((v) => v !== u && isAmb(v) && v.tp && (v.st === 'work' || v.st === 'tx'));
      radio(
        inc,
        u.cs,
        (u.code === '95' ? '大傷巴士' : '二人編組') +
          '，無高級救護技術員' +
          (!needALS ? '。' : alsOn ? '，高級處置由現場 ALS 組負責。' : '，無法執行高級處置，請求 ALS 支援。'),
      );
    }
  }
}

/**
 * 一個 ARR 編組目前派得出幾輛：回傳 [有, 需要]
 * @param {any} inc @param {any} pk PKG 的一項
 * @param {Set<number>} [used] 已經算給別的編組的車（連續算多級時共用）
 */
function pkgAvail(inc, pk, used = new Set()) {
  const apInc = isAirportInc(inc),
    opt = { lim: pk.lim, st: pk.st };
  let need = 0,
    got = 0;
  for (const it of pk.l) {
    const codes = ALT[it[0]] || [it[0]];
    need += it[1];
    let n2 = 0;
    for (const u of S.units) {
      if (used.has(u.id) || u.st !== 'idle') continue;
      const arffSub =
        apInc && u.code === '機' && codes.some((c) => c === '11' || c === '16' || c === '57' || c === '51');
      if (codes.indexOf(u.code) < 0 && !arffSub && !(u.usar && codes.indexOf('搜') >= 0)) continue;
      if (!limOK(u, codes, opt, inc)) continue;
      if (it[2] && isAmb(u) && tpFree(u.si) <= 0 && !civHasPhoenix(u.si)) continue;
      if (etaTo(u, inc) === null) continue;
      used.add(u.id);
      n2 += u.code === '95' && codes.indexOf('91') >= 0 ? Math.min(3, it[1] - n2) : 1;
      if (n2 >= it[1]) break;
    }
    got += Math.min(it[1], n2);
  }
  return [got, need];
}
