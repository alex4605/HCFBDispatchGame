// 派遣：限定派遣、最近車、警方、派車包、自動派遣、送醫、返隊、到場與停車
// 由 dispatch.js 拆出：載入順序緊接在 dispatch.js 之後（同一個全域範圍，函式與常數照原順序）
'use strict';

// 限定派遣：u.lim 為 'arff'（機場消防隊）、'port'（港務消防隊，只派港區）或 'usar'（特一特二）的車，只在 opt.lim 相符、機場範圍內勤務（arff）或 USAR 需求時才派；opt.st 限定分隊
function limOK(u, codes, opt, inc) {
  if (opt && opt.st && SPOT[u.si].n !== opt.st) return false;
  if (!u.lim) return true;
  // 港務消防隊：不論編組或手動呼叫，一律只派港區勤務
  if (u.lim === 'port') return isPortInc(inc);
  if (opt && opt.lim === u.lim) return true;
  if (u.lim === 'arff' && isAirportInc(inc)) return true;
  return u.lim === 'usar' && codes.indexOf('搜') >= 0;
}
function nearest(inc, codes, als, opt) {
  const apInc = isAirportInc(inc),
    portInc = isPortInc(inc),
    mci = !!(inc && ((KIND[inc.k] && KIND[inc.k].mci) || (inc.tac && inc.tac.pts && inc.tac.pts.length >= 3)));
  let best = null,
    bd = INF,
    bAp = 2,
    bBus = 2;
  for (const u of S.units) {
    const arffSub = apInc && u.code === '機' && codes.some((c) => c === '11' || c === '16' || c === '57' || c === '51');
    if (inc && inc.rel && inc.rel[u.id]) continue; // 玩家剛讓它離場
    // 例行外出中的車可以直接改派（人已在車上）
    const rt = u.st !== 'idle' && !!stnRtOf(u);
    if ((u.st !== 'idle' && !rt) || (codes.indexOf(u.code) < 0 && !arffSub && !(u.usar && codes.indexOf('搜') >= 0)))
      continue;
    if (!limOK(u, codes, opt, inc)) continue;
    if (als && isAmb(u) && tpFree(u.si) <= 0 && !civHasPhoenix(u.si)) continue;
    if (!fleetCanRun(u)) continue;
    if (boatNeedsTow(u) && !boatTowOf(u)) continue;
    const hc = !rt ? hrCheck(u, !!als) : null;
    if (hc && !hc.ok) continue;
    let e = etaTo(u, inc);
    if (e === null) continue;
    if (hc && hc.delay) e += hc.delay;
    // 機場範圍內勤務優先派遣機場消防隊車輛、港區勤務優先派遣港務消防隊；大量傷患優先派大傷巴士（95）
    const apR = (apInc && u.lim === 'arff') || (portInc && u.lim === 'port') ? 0 : 1,
      busR = mci && u.code === '95' ? 0 : 1;
    if (apR < bAp || (apR === bAp && (busR < bBus || (busR === bBus && e < bd)))) {
      bAp = apR;
      bBus = busR;
      bd = e;
      best = u;
    }
  }
  return best;
}
// 案件對應的警方任務分層：tac 高危武力／doa 明顯死亡保全／psych 行為戒護／traffic 交通疏導／cordon 外圍警戒疏導
const POL_PSY_K = {
  psych: 1,
  crisis: 1,
  suicall: 1,
  selfharm: 1,
  dv: 1,
  overdose: 1,
  drunk: 1,
  campus: 1,
  polinj: 1,
  polsta: 1,
  polesc: 1,
  polfake: 1,
};
const POL_TRAF_K = {
  rtc: 1,
  hiway: 1,
  pileup: 1,
  buscrash: 1,
  train: 1,
  derail: 1,
  transit: 1,
  sinkhole: 1,
  tanker: 1,
  truckfire: 1,
  carfire: 1,
  tunnel: 1,
  polrtc: 1,
  moto: 1,
};
const POL_CORDON_K = {
  crowd: 1,
  mci: 1,
  hazmat: 1,
  forced: 1,
  subchem: 1,
  nightmkt: 1,
  gasblast: 1,
  dustexp: 1,
  chem: 1,
  chemfire: 1,
  majorind: 1,
  deptfire: 1,
  hospfire: 1,
  skyscraper: 1,
  market: 1,
  nursing: 1,
  dorm: 1,
  airlanding: 1,
  aircraft: 1,
};
function polRoleOf(inc) {
  if (!inc) return '';
  const d = KIND[inc.k] || {};
  if (d.tac) return 'tac';
  if (inc.k === 'doa' || inc.k === 'doacrime' || inc.k === 'odor' || (inc.pm && inc.pm.dead)) return 'doa';
  if (POL_PSY_K[inc.k]) return 'psych';
  if (d.road || POL_TRAF_K[inc.k]) return 'traffic';
  if (POL_CORDON_K[inc.k] || d.pol || d.police || (d.fire && inc.pm && inc.pm.lvl >= 2)) return 'cordon';
  return '';
}
function polNeedsAuto(inc) {
  if (!inc) return false;
  const d = KIND[inc.k] || {};
  if (d.police) return false;
  if (d.pol || (inc.pm && inc.pm.dead)) return true;
  if (POL_TRAF_K[inc.k] || POL_CORDON_K[inc.k]) return true;
  if (d.fire && inc.pm && inc.pm.lvl >= 2) return true;
  return false;
}
/** 轉報 110：手動按鈕與編組／首車自動轉報共用 @param {Incident} inc @param {number} [r] 到場快慢（0～1），省略時抽 */
function callPol(inc, r) {
  if (inc.pol !== POL_ST.none) return;
  inc.pol = POL_ST.going;
  // 國道案件由國道警察負責（各自的協作默契）
  const hwy = KIND[inc.k] && KIND[inc.k].z === 'hiway',
    pk = hwy ? 'hwp' : 'pol';
  inc.polT = (25 + (r === undefined ? rng() : r) * 20) * (inc.drillPolFast ? 0.5 : 1) * syncMult(pk);
  const role = polRoleOf(inc);
  const withHealth =
    inc.k === 'psych' || inc.k === 'crisis' || inc.k === 'suicall' || inc.k === 'selfharm' || inc.k === 'overdose';
  const eta = Math.ceil(inc.polT);
  radio(
    inc,
    CC_CALLSIGN,
    withHealth
      ? '安民通報，已轉報 110，警方與衛生局公衛／自殺防治人員預估 ' + eta + ' 秒同步到場。'
      : inc.k === 'dv'
        ? '安民通報，已轉報 110（家暴緊急通報），警方預估 ' + eta + ' 秒到場協助隔離施暴方。'
        : role === 'doa'
          ? '安民通報，已轉報 110（明顯死亡現場保全），警方預估 ' + eta + ' 秒到場拉設封鎖線並接手相驗程序。'
          : role === 'traffic'
            ? hwy
              ? '安民通報，已通報國道警察，預估 ' + eta + ' 秒到場管制上游車流與車尾警戒。'
              : '安民通報，已轉報 110，轄區派出所與交通分隊預估 ' + eta + ' 秒到場協助交通疏導與車道警戒。'
            : role === 'cordon'
              ? '安民通報，已轉報 110，警方預估 ' + eta + ' 秒到場協助外圍警戒與人潮疏導。'
              : '安民通報，已轉報 110，警方預估 ' + eta + ' 秒到場。',
  );
  const sn = syncNote(pk);
  if (sn) radio(inc, CC_CALLSIGN, '安民補充' + sn + '。');
}
// 急救先鋒（志願 CPR／AED 人員）：依人口密度決定響應機率與到場時間
function callPioneer(inc) {
  if (!inc || inc.pio !== 0) return;
  const z = inc.z,
    dense = z === 'city' || z === 'airport' || z === 'port';
  const nBon = S.cc && S.cc.nurse >= 2 && S.cc.nurseOn ? 0.15 : 0;
  const prob = Math.min(0.95, (dense ? 0.78 : z === 'forest' ? 0.18 : 0.42) + nBon);
  if (rng() < prob) {
    inc.pio = 1;
    inc.pioT = dense ? 9 + rng() * 14 : 20 + rng() * 22;
    inc.pioAed = rng() < (dense ? 0.62 : 0.35) ? 1 : 0;
    // 志願者不一定就在附近：約三成要繞路、找停車或等電梯，可能比救護車還晚到
    if (rng() < 0.22) inc.pioT += 20 + rng() * 30;
    radio(
      inc,
      CC_CALLSIGN,
      '安民通報，已推播「急救先鋒」，附近有志願 CPR 人員接單前往（預估 ' +
        Math.ceil(inc.pioT) +
        ' 秒' +
        (inc.pioAed ? '，攜帶 AED' : '') +
        '）。',
    );
  } else {
    inc.pio = -1;
    radio(inc, CC_CALLSIGN, '安民通報，已推播「急救先鋒」，目前周邊暫無志願人員接單。');
  }
}
function sendPkg(inc, p) {
  let n = 0;
  for (const item of p.l) {
    const c = item[0],
      q = item[1],
      als = item[2],
      codes = ALT[c] || [c];
    for (let i = 0; i < q; i++) {
      const u = nearest(inc, codes, als, { lim: p.lim, st: p.st });
      if (!u) {
        msg = '無可用或可進場的' + LB[c] + (als ? '（含 EMT-P）' : '') + (p.st ? '（' + p.st + '）' : '');
        break;
      }
      if (send(inc, u, isAmb(u) ? (als ? 'ALS' : 'BLS') : null)) n++;
    }
  }
  if (p.pol && n) callPol(inc);
  return n;
}
const LVN = ['', '一級', '二級', '三級'];
// 累計編組：把 al+1 ~ i+1 級尚未派遣的車組合併（同車種同 ALS 需求相加）
function lvPk(i, al) {
  const m = new Map();
  for (let j = al; j <= i; j++)
    for (const it of PKG[j].l) {
      const k = it[0] + '|' + (it[2] ? 1 : 0),
        o = m.get(k);
      if (o) o[1] += it[1];
      else m.set(k, it.slice());
    }
  const b = PKG[i];
  return { g: b.g, n: b.n, cls: b.cls, l: Array.from(m.values()) };
}
// 依序派遣到第 to 級：直接按二、三級會先補派較低級別，升級則只派下一級
function sendLv(inc, to) {
  let sent = 0;
  for (let L = (inc.al | 0) + 1; L <= to; L++) {
    const n = sendPkg(inc, PKG[L - 1]);
    if (!n) break;
    inc.al = L;
    sent += n;
    radio(inc, CC_CALLSIGN, '各分隊注意，安民下達' + LVN[L] + '火警編組出動，共 ' + n + ' 車。');
  }
  return sent;
}
function incNoAutoDisp(inc) {
  if (!inc) return false;
  if (inc.handed || inc.wrap > 0) return true;
  // 分區指揮的案件：正在看的那一區收尾了，其他區還在作業就照樣能叫支援
  const Bs = inc.tacS && inc.tacS.length ? inc.tacS : inc.tac ? [inc.tac] : [];
  return Bs.length > 0 && Bs.every((/** @type {any} */ B) => B.handed || B.done);
}
/** 只有化災車（或機場化學車）能補的需求 @param {string[]} c */
const HAZ_ONLY = (c) => c.includes('51') && c.every((x) => x === '51' || x === '機');
function auto(inc) {
  if (incNoAutoDisp(inc)) return;
  // 機場範圍內的勤務：優先派遣機場消防隊（火警與救助一併呼叫機場消防編組）
  const apInc = isAirportInc(inc);
  if (apInc && !inc.arff && (/火警/.test(KIND[inc.k].cls) || inc.k === 'aircraft' || inc.k === 'airlanding')) {
    inc.arff = 1;
    const p = PKG.find((x) => x.tag === 'arff');
    if (p && sendPkg(inc, p)) {
      reindex();
      radio(inc, CC_CALLSIGN, '機場消防隊注意，安民派遣機場範圍內案件，請優先出動。');
    }
  }
  relAmbBack(inc);
  const skip = new Set();
  for (let pass = 0; pass < 14; pass++) {
    const f = fill(inc, 0);
    const lack = (/** @type {number} */ i) => !skip.has(i) && f[i] + relN(inc, inc.need[i]) < inc.need[i].n;
    // 化災車全市只有兩三輛：和幫浦車同分隊時人手先留給它，不要被幫浦車派光
    let idx = inc.need.findIndex((/** @type {any} */ g, /** @type {number} */ i) => HAZ_ONLY(g.c) && lack(i));
    if (idx < 0) idx = inc.need.findIndex((/** @type {any} */ _, /** @type {number} */ i) => lack(i));
    if (idx < 0) break;
    // 自動派遣：機場內案件優先動用機場消防隊；USAR 需求可動用特一特二
    const g = inc.need[idx],
      u = nearest(inc, g.c, g.als, { lim: apInc ? 'arff' : g.k === 'usar' ? 'usar' : null });
    if (!u) {
      skip.add(idx);
      continue;
    }
    // 派出後要重建車輛索引，否則下一輪的 fill() 看不到剛派的車，會一直重複派
    if (!send(inc, u, isAmb(u) ? (g.als ? 'ALS' : 'BLS') : null)) {
      skip.add(idx);
      continue;
    }
    reindex();
  }
}
// 精神專科可收的個案：精神／危機／自殺意念且無生命危險（有外傷、中毒或危急徵象一律送綜合醫院急診）
const PSY_HOSP_K = new Set(['psych', 'crisis', 'suicall']);
function psyHospOk(inc) {
  if (!inc || !PSY_HOSP_K.has(inc.k)) return false;
  const pm = inc.pm || {};
  if (pm.dead || pm.ohca || pm.als) return false;
  return !isEmsCritical(inc);
}
// 後送醫院：取車程最短者；面板顯示與實際後送共用
// 精神專科（HPSY）只收 psyHospOk 個案，且車程在最近綜合醫院 1.5 倍內才優先送專科
function hospFor(x, y, inc) {
  const psyOk = psyHospOk(inc);
  let b = null,
    bd = INF,
    pb = null,
    pd = INF;
  const k = K(x, y);
  for (const h of HOSP) {
    const D = baseF(h, 0).D;
    let dd = D[k];
    if (dd === INF && HWL[k]) dd = D[NN + HLI[k]]; // 車在高架上：看高架層的距離
    if (HPSY.has(h.n)) {
      if (psyOk && dd < pd) {
        pd = dd;
        pb = h;
      }
      continue;
    }
    if (dd < bd) {
      bd = dd;
      b = h;
    }
  }
  if (pb && pd < INF && pd <= bd * 1.5) return { h: pb, d: pd };
  return { h: b, d: bd };
}
function toHosp(u) {
  // 醫院拒收後改送指定的重度級醫院
  const dh = emsRedirDest(u);
  const inc = !dh && u.inc != null ? findInc(u.inc) : null;
  const h = dh || hospFor(Math.round(u.x), Math.round(u.y), inc).h;
  return { h, p: h ? chase(baseF(h, 0), u) : null };
}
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
  u.hTo = undefined;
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
    m = modeOf(u.code);
  // 已在分隊原點：直接待命，避免空路徑卡在 back
  if (Math.round(u.x) === st.x[0] && Math.round(u.y) === st.x[1]) {
    u.x = st.x[0];
    u.y = st.x[1];
    u.path = [];
    u.turn = 0;
    unitBackIn(u);
    return;
  }
  let p = chase(baseF(st, m), u);
  if ((!p || !p.length) && m !== 0) p = chase(baseF(st, 0), u);
  if (!p || !p.length) {
    u.x = st.x[0];
    u.y = st.x[1];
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
function release(inc, ok) {
  let first = true;
  onScene(inc)
    .slice()
    .forEach((u) => {
      if (u.st === 'tx' || u.st === 'give' || u.st === 'clean') {
        u.inc = null;
        return;
      }
      u.inc = null;
      unpark(u);
      if (ok && isAmb(u) && KIND[inc.k].carry && !inc.pm.dead && !inc.pm.noTx && !hospSent(inc)) {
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
      if (seen.has(k2) || !cc || (hw ? cc !== 4 && !HWL[k2] : cc === 4 || cc === 7)) continue;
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
  if (u.lead) {
    const ic = findInc(u.inc);
    if (ic) radio(ic, u.cs, stName(u).replace(/分隊.*$/, '') + '分隊帶隊官隨車到場，率隊進入內圈作業。');
  }
  const inc = findInc(u.inc);
  if (!inc) return;
  statsOnArrive(u, inc);
  const lnSaid = boatArrive(u, inc);
  const ems = isEmsCase(inc);
  if (!inc.rev) reveal(inc, u);
  else if (!lnSaid) radio(inc, u.cs, ems ? '到達現場。' : '到達現場，加入編組。');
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
