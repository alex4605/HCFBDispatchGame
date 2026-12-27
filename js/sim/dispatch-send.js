// 派遣：限定派遣、最近車、警方、派車包、自動派遣、送醫、返隊、到場與停車
// 由 dispatch.js 拆出：載入順序緊接在 dispatch.js 之後（同一個全域範圍，函式與常數照原順序）
// 接續檔：dispatch-return.js（返隊、解除任務、現場停車與到場）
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
    bBus = 2,
    bLast = 1;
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
    // 火警編組要留人的車先不派；全市都沒有別台可派時才動用，不讓現場等不到車
    let hc = !rt ? hrCheck(u, !!als) : null,
      last = 0;
    if (hc && !hc.ok) {
      if (!bLast && best) continue;
      hc = hrCheck(u, !!als, true);
      if (!hc.ok) continue;
      last = 1;
    }
    let e = etaTo(u, inc);
    if (e === null) continue;
    if (hc && hc.delay) e += hc.delay;
    // 機場範圍內勤務優先派遣機場消防隊車輛、港區勤務優先派遣港務消防隊；大量傷患優先派大傷巴士（95）
    const apR = (apInc && u.lim === 'arff') || (portInc && u.lim === 'port') ? 0 : 1,
      busR = mci && u.code === '95' ? 0 : 1;
    if (
      last < bLast ||
      (last === bLast && (apR < bAp || (apR === bAp && (busR < bBus || (busR === bBus && e < bd)))))
    ) {
      bLast = last;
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
  garbtruck: 1,
  busfire: 1,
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
  ktvfire: 1,
  hotelfire: 1,
  ductfire: 1,
  cramfire: 1,
  arcadefire: 1,
  jossshop: 1,
  cinemafire: 1,
  barnfire: 1,
  coldstore: 1,
  garagefire: 1,
  officefire: 1,
  templefire: 1,
  oldhouse: 1,
  skyscraper: 1,
  market: 1,
  nursing: 1,
  dorm: 1,
  airlanding: 1,
  aircraft: 1,
  hotbrake: 1,
  fuelspill: 1,
  cabinsmoke: 1,
  termfire: 1,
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
  if (d.pol || (inc.pm && inc.pm.dead) || psPolAuto(inc)) return true;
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
  const withHealth = citDohCase(inc);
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
              : psPolAuto(inc)
                ? '安民通報，已轉報 110，派出所主動派員協助找人，預估 ' + eta + ' 秒到場。'
                : '安民通報，已轉報 110，警方預估 ' + eta + ' 秒到場。',
  );
  const sn = syncNote(pk) + (withHealth ? syncNote('doh') : '');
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
/** 案件要化災車時先派：同分隊的幫浦車先出動，化災車就沒人開了 @param {any} inc @returns {number} 派出幾輛 */
function sendHaz(inc) {
  if (incNoAutoDisp(inc)) return 0;
  const f = fill(inc, 0),
    i = inc.need.findIndex((/** @type {any} */ g, /** @type {number} */ j) => HAZ_ONLY(g.c) && f[j] < g.n),
    u = i < 0 ? null : nearest(inc, inc.need[i].c, 0);
  if (!u || !send(inc, u, null)) return 0;
  reindex();
  radio(inc, CC_CALLSIGN, '現場疑似有化學品，化災車 ' + u.cs + ' 一併出動。');
  return 1;
}
// 依序派遣到第 to 級：直接按二、三級會先補派較低級別，升級則只派下一級
function sendLv(inc, to) {
  let sent = sendHaz(inc);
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
/** 只缺搬運人手時最後才派的車：指揮車只有兩個人，搜救車有專門任務；只有它們最近也先派幫浦車、警備車 */
const HAND_LAST = new Set(['41', '搜']);
function auto(inc) {
  if (incNoAutoDisp(inc)) return;
  // 機場範圍內的勤務：優先派遣機場消防隊（火警與救助一併呼叫機場消防編組）
  const apInc = isAirportInc(inc);
  if (apInc && !inc.arff && (/火警/.test(KIND[inc.k].cls) || KIND_SET.airOwn.has(inc.k))) {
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
      opt = { lim: apInc ? 'arff' : g.k === 'usar' ? 'usar' : null },
      hand = g.k === 'manpower' ? g.c.filter((/** @type {string} */ c) => !HAND_LAST.has(c)) : [],
      u = (hand.length && nearest(inc, hand, g.als, opt)) || nearest(inc, g.c, g.als, opt);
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
