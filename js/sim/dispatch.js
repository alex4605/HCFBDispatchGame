// 派遣：編組比對、出動與上下車
'use strict';
function spawnDuty() {
  const t = pick(DUTY.filter((d) => !d.show)),
    cand = [];
  for (let x = OX + 2; x < OX + CITY - 2; x++)
    for (let y = OY + 2; y < OY + CITY - 2; y++) {
      const k = K(x, y);
      if (!RD[k] && !TR[k] && (cls(x + 1, y) || cls(x, y + 1))) cand.push([x, y]);
    }
  if (!cand.length) return;
  const c = pick(cand),
    a = nbRoad(c[0], c[1]);
  if (!a) return;
  S.duties.push({
    id: uid++,
    n: t.n,
    code: t.c,
    dur: t.d,
    rep: t.rep || 2,
    sc: t.sc || 50,
    ev: t.ev || null,
    x: c[0],
    y: c[1],
    ax: a[0],
    ay: a[1],
    left: 75,
    unit: null,
    run: 0,
    addr: pick(RDN) + '路',
  });
}
// 公務勤務可用車種：指定車種優先，無則以功能相近的車代替（小型幫浦↔幫浦、雲梯↔高空作業）
const DUTY_ALT = {
  11: ['11', '16'],
  16: ['16', '11'],
  21: ['21', '31'],
  91: ['91', '95'],
  41: ['41'],
  警: ['警', '43'],
};
/** @param {string} c */
const dutyCodes = (c) => DUTY_ALT[c] || [c];
/** 公務勤務派車：指定車種排前面，其次依距離 @param {any} dd */
function dutyCands(dd) {
  const codes = dutyCodes(dd.code);
  return S.units
    .filter((u) => u.st === 'idle' && !u.lim && codes.indexOf(u.code) >= 0)
    .map((u) => ({ u, e: Math.abs(u.x - dd.x) + Math.abs(u.y - dd.y) + (u.code === dd.code ? 0 : 12) }))
    .sort((a, b) => a.e - b.e)
    .map((o) => o.u);
}
/**
 * 緊急出勤的整裝時間（遊戲秒）：聽到出勤鈴、著裝、上車、繫好安全帶後才開出車庫，白天約 7～11 秒；
 * 夜間（23～06 時）從寢室起床、下樓再著裝，另加 3～7 秒
 */
function turnoutS() {
  const r = rng();
  const h = Math.floor(gameMinOfDay() / 60);
  return 7 + r * 4 + (h >= 23 || h < 6 ? 3 + r * 4 : 0);
}
/** 指派公務勤務：成功回傳車輛 @param {any} dd @param {Unit} u */
function dutySend(dd, u) {
  const p = chase(getF(dd, modeOf(u.code)), u);
  if (!p) return null;
  u.path = p;
  orientUnitToPath(u, p);
  u.st = 'dgo';
  u.turn = 5 + rng() * 4 + sdayHitTurn(u);
  u.duty = dd.id;
  u.inc = null;
  dd.unit = u.id;
  return u;
}
/**
 * 自動派公務：依序嘗試候選車；keep 為真時保留轄區應變量（同分隊須另有同車種待命，或時限將到）
 * @param {any} dd @param {boolean} [keep]
 */
function dutyAutoSend(dd, keep) {
  if (dd.unit) return null;
  const urgent = dd.left < 30;
  for (const u of dutyCands(dd).slice(0, 6)) {
    if (keep && !urgent && !S.units.some((v) => v !== u && v.si === u.si && v.st === 'idle' && v.code === u.code))
      continue;
    if (dutySend(dd, u)) {
      reindex();
      return u;
    }
  }
  return null;
}
function match(g, u) {
  // 特搜醫療組支援 USAR 與大傷（MCI）編組（具大傷包與醫療帳篷），不擔任一般單人救護後送
  if (u.code === '99' && g.k !== 'usar' && g.k !== 'mci') return false;
  if (!g.items || !g.items.length) {
    const ok =
      g.c.indexOf(u.code) >= 0 ||
      (u.usar && g.c.indexOf('搜') >= 0) ||
      (u.code === '95' && g.c.indexOf('91') >= 0) ||
      (u.code === '機' && g.c.some((c) => c === '11' || c === '16' || c === '57' || c === '51'));
    return ok && (!g.als || u.tp);
  }
  const set = eqSet(u);
  for (const i of g.items) if (!set.has(i)) return false;
  return true;
}
const isAmbCode = (c) => c === '91' || c === '95';
const isAmb = (u) => !!(u && isAmbCode(u.code));
/** 一趟能載幾位傷患：救護車 1、大傷巴士 3、其他車不載 */
const ambSeats = (u) => (u.code === '95' ? 3 : isAmb(u) ? 1 : 0);
/** 救護單位：救護車、重型救護車與特搜醫療組（91／95／99） */
const isEmsCode = (c) => isAmbCode(c) || c === '99';
const isEmsUnit = (u) => !!(u && isEmsCode(u.code));
const isAirportInc = (inc) => {
  if (!inc) return false;
  if (inc.z === 'airport') return true;
  if (!AP) return false;
  const ix = Array.isArray(inc.x) ? inc.x[0] : inc.x,
    iy = Array.isArray(inc.x) ? inc.x[1] : inc.y;
  return ix >= AP.x0 && ix <= AP.x1 && iy >= AP.y0 && iy <= AP.y1;
};
// 港區勤務（貨櫃場、碼頭、化學品儲槽）：港務消防隊可派，且優先派遣
const isPortInc = (inc) => {
  if (!inc) return false;
  if (inc.z === 'port') return true;
  const ix = Array.isArray(inc.x) ? inc.x[0] : inc.x,
    iy = Array.isArray(inc.x) ? inc.x[1] : inc.y;
  return typeof ix === 'number' && zoneOf(ix, iy) === 'port';
};
function fill(inc, wk) {
  const r = inc.need.map(() => 0);
  let ex = 0;
  for (const u of onScene(inc)) {
    if (wk && !onDuty(u)) continue;
    let put = 0;
    for (let i = 0; i < inc.need.length; i++)
      if (r[i] < inc.need[i].n && match(inc.need[i], u)) {
        const isE =
          inc.need[i].k === 'ems' ||
          (inc.need[i].c && (inc.need[i].c.indexOf('91') >= 0 || inc.need[i].c.indexOf('95') >= 0));
        const step = u.code === '95' && isE ? Math.min(3, inc.need[i].n - r[i]) : 1;
        r[i] += step;
        put = 1;
      }
    if (!put) ex++;
  }
  r.extra = ex;
  return r;
}
function recLines(inc) {
  const d = KIND[inc.k];
  return d.fire ? Math.max(1, Math.min(6, Math.round((inc.pm.area || 60) / 90) + 1)) : 2;
}
function pumpsOn(inc) {
  let n = 0;
  for (const u of onScene(inc)) if (u.st === 'work' && CODE[u.code].cap) n++;
  return n;
}
function effLines(inc) {
  return Math.max(0, Math.min(inc.lines || 0, wyeOuts(inc)));
}
/** 真的在出水的線數：爆管時少一條；戰術現場已經因為爆管少發一條（inc.brk）就不再扣一次 @param {Incident} inc */
const flowLines = (inc) => Math.max(0, effLines(inc) - (inc.burst > 0 && !(inc.tac && inc.brk) ? 1 : 0));
function crewUp(u, mode) {
  u._eq = null;
  hrDirty();
  u.volEms = 0;
  if (!isAmb(u)) {
    u.mode = null;
    u.tp = false;
    u.crew = 2;
    return true;
  }
  if (mode === 'ALS') {
    if (!u.trainee && tpFree(u.si) <= 0) {
      if (civHasPhoenix(u.si)) {
        u.volEms = 1;
        u.mode = 'ALS';
        u.crew = u.code === '95' ? 4 : 3;
        u.tp = true;
        u.res = false;
        return true;
      }
      msg = SPOT[u.si].n + '分隊已無可派遣的高級救護技術員';
      return false;
    }
    u.mode = 'ALS';
    u.crew = u.code === '95' ? 4 : 3;
    u.tp = true;
    u.res = !u.trainee;
    return true;
  }
  if (!u.trainee && civRollPhoenix(u.si, false)) {
    u.volEms = 1;
    u.mode = 'ALS';
    u.crew = u.code === '95' ? 4 : 3;
    u.tp = true;
    u.res = false;
    return true;
  }
  u.mode = 'BLS';
  u.crew = u.code === '95' ? 3 : 2;
  // 消防役男隨車：一般救護多一名役男幫忙搬運、壓胸（三人編組），分隊至少留一名顧值班台
  u.sub = 0;
  if (u.code === '91' && !u.trainee && stnSubCanRide(u.si) && rng() < 0.6) {
    u.sub = 1;
    u.crew = 3;
  }
  u.tp = rng() < (u.code === '95' ? 0.25 : 0.2);
  u.res = false;
  return true;
}
function crewDown(u) {
  u.docOn = undefined;
  u._eq = null;
  hrDirty();
  u.mode = null;
  u.tp = false;
  u.crew = 0;
  u.res = false;
  u.volEms = 0;
  u.sub = 0;
}
/** 派一台車；aboard：人已在車上（例行外出、從別處抽調），不必再檢查分隊人力 @param {Incident} inc @param {Unit} u @param {string|null} [mode] @param {boolean} [aboard] */
function send(inc, u, mode, aboard) {
  if (u.lim === 'port' && !isPortInc(inc)) {
    msg = u.cs + ' 為港務消防隊，只受理港區勤務';
    return false;
  }
  const p = pathTo(u, inc);
  if (!p) {
    msg =
      u.cs +
      ' 無法進場（' +
      (isBig(u.code) ? '大型車受巷弄或山區道路限制' : isBoat(u.code) ? '無水域或道路可通達' : '無可行路線') +
      '）';
    return false;
  }
  // 救生艇沒有拖車上不了路：同分隊要有一台在隊的警備車、越野警備車或小型消防車
  const tow = boatNeedsTow(u) ? boatTowOf(u) : null;
  if (boatNeedsTow(u) && !tow) {
    msg = u.cs + ' 無拖曳車輛（需同分隊警備車、越野警備車或小型消防車在隊）';
    return false;
  }
  // 例行外出中改派：人已在車上，不必再檢查分隊人力，出發也快
  const rtDiv = u.st !== 'idle' && !!stnRtOf(u);
  // 人力：清醒人員立即出動；不足時喚醒勤中休息人員（停休命令期間另有返隊人員補位），再不足則無法出勤
  const onBoard = rtDiv || !!aboard;
  // 火警編組只影響自動挑哪一隊的車（nearest）；已經指定要派這台就讓它出去，只有救護車那組人照留
  const hc = !onBoard ? hrCheck(u, mode === 'ALS', true) : { ok: true, delay: 0, tier: 0 };
  if (!hc.ok) {
    hrEnsure().noCrewDay = S.day;
    msg = (SPOT[u.si] ? SPOT[u.si].n + '分隊' : u.cs) + '人力不足，' + u.cs + ' 無法出勤（當班人員皆已出勤）';
    return false;
  }
  // 車況：備用車與停駛車不派遣；老舊車出勤前可能故障送修
  if (!fleetCanRun(u)) {
    msg = u.cs + (u.rsv === 1 ? ' 為備用車，未排入派遣' : ' 車況過差停駛中，須大修或汰換');
    return false;
  }
  if (fleetBreak(u)) return false;
  const stall = oldStall(inc, u, mode);
  if (stall.sub) return true;
  if (!crewUp(u, mode)) return false;
  if (rtDiv) stnRtDivert(u);
  fleetWear(u, traitWearX(inc));
  u.path = medSend(u, inc) || p;
  orientUnitToPath(u, u.path);
  u.st = 'go';
  u.tsec = undefined;
  u.tsecT = 0;
  u.turn =
    u.code === '搜'
      ? Math.round((26 + rng() * 18) * (u.vstats ? u.vstats.k9Turn || 1 : 1) * certNapTurn(u))
      : turnoutS() * stnBrigTurn(u);
  if (onBoard) u.turn = 1 + rng();
  if (rtDiv) radio(inc, u.cs, '中斷例行外出，由現地直接前往。');
  u.inc = inc.id;
  u.duty = null;
  u.jam = 0;
  u.sigWait = 0;
  u.evp = 0;
  u._jamRepAt = undefined;
  u._jamStill0 = undefined;
  u._sigStopT = 0;
  u._sigKey = undefined;
  u._sigRepAt = undefined;
  u.lead = LEADC[u.code] && rng() < 0.22;
  u.turnTier = hc.tier || 0; // 分隊出勤動畫：喚醒／召回標示
  if (stall.wait) {
    u.turn += stall.wait;
    radio(inc, u.cs, '車輛一時發不動，重新發動中，會晚一點出門。');
  }
  if (hc.delay) {
    u.turn += hc.delay;
    if (hc.tier === 2)
      radio(
        inc,
        u.cs,
        '當班人力已全數出勤，' +
          (S.hr && S.hr.stop ? '由停休返隊人員補位' : '重大災害電話召回休假人員補位') +
          '，約 ' +
          Math.round(u.turn) +
          ' 秒後出動。',
      );
  }
  if (u.code === '搜') radio(inc, u.cs, '特搜人員與搜救犬集結中，預計 ' + Math.round(u.turn) + ' 秒後出發。');
  if (u.docH != null) radio(inc, u.cs, '先到' + HOSP[u.docH].n + '接醫師、護理師，再前往現場。');
  let cnt = 0;
  for (const v of S.units) if (v.inc === inc.id) cnt++;
  u.off = cnt - 1;
  if (cnt <= 8) radioQueueDispatch(inc, u, (etaTo(u, inc) || 0) + Math.round(u.turn));
  // 車輛一邊離場一邊增派時數字會上上下下，創新高才報
  else if (cnt % 4 === 0 && cnt > (inc.capSay || 0)) {
    inc.capSay = cnt;
    radio(inc, CC_CALLSIGN, '安民通報，已陸續增派，目前編組 ' + cnt + ' 車。');
  }
  statsOnDispatch(u);
  if (tow) boatHitch(inc, u, tow);
  return true;
}
