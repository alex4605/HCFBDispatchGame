// 高危攻擊 RTF：警力與車輛的產生、通報、搜索編隊
'use strict';

const TAC_HMMWV_NM = { open: '開頂式', hardtop: '硬頂式', turret: '機槍盾砲塔' };
function tacRtfPickHmmwv(tier) {
  if (tier === 'marine') return 'turret';
  const r = rng();
  if (tier === 'infantry') return r < 0.38 ? 'turret' : r < 0.75 ? 'hardtop' : 'open';
  return r < 0.45 ? 'open' : r < 0.8 ? 'hardtop' : 'turret';
}

function tacRtfSpawnPol(inc, B, tier, silent) {
  const R = B.rtf;
  if (!R || R.pol.length >= R.maxPol) return null;
  const cfg = TAC_POL_TIER[tier] || TAC_POL_TIER.patrol;
  const n = tacRint(cfg.min, cfg.max);
  R.polSeq = (R.polSeq || 0) + 1;
  const id = R.polSeq,
    e = B.ents[0] || { c: 0 };
  const ef = tacEF(B, e),
    pt = tacRtfCellPt(B, e.c);
  const isMil = tier === 'marine' || tier === 'infantry' || tier === 'reserve';
  const hmmwv = isMil ? tacRtfPickHmmwv(tier) : null;
  const p = {
    id,
    tier,
    hmmwv,
    nm: cfg.nm,
    cs: cfg.nm + '-' + id,
    n,
    f: ef,
    c: e.c,
    vf: ef,
    mt: 0,
    state: 'cordon',
    rtfQ: null,
    hp: 1,
    ang: 0,
    baseAng: 0,
    fireT: 0.6 + rng() * 0.8,
    tgtF: -1,
    tgtC: -1,
    tgtK: null,
    swT: 0,
    swMax: 3,
    aidT: 0,
    aidNotified: null,
    carry: 0,
    cvh: 0.75,
    vgx: pt[0],
    vgy: pt[1],
    arrT: S.t,
    blindT: 0,
    supT: 0,
    srT: 0,
    recT: 0,
    mv: 0,
    walk: rng() * 6,
  };
  R.pol.push(p);
  if (!silent) {
    if (tier === 'infantry' || tier === 'reserve') {
      const tag = tier === 'infantry' ? '陸軍聯兵旅支援' : '後備旅動員支援';
      radio(
        inc,
        '聯合作戰指揮',
        tag +
          '：' +
          p.cs +
          '（' +
          n +
          '人）搭乘' +
          (TAC_HMMWV_NM[hmmwv] || '') +
          '悍馬車抵達投入警戒與壓制作業（現場警軍 ' +
          R.pol.length +
          '/' +
          R.maxPol +
          ' 組）。',
      );
    } else {
      radio(
        inc,
        '警方指揮',
        p.cs + '（' + n + '人）到場投入警戒與壓制作業（現場警力 ' + R.pol.length + '/' + R.maxPol + ' 組）。',
      );
      if (tier === 'marine')
        radio(
          inc,
          '警方指揮',
          '國防部同意支援：海軍陸戰隊特勤隊（ROCMCSSC）' +
            n +
            ' 人搭乘機槍盾悍馬車抵達，攜帶化防裝備，編入第 ' +
            R.pol.length +
            ' 組投入攻堅。',
        );
    }
    if (tier !== 'patrol') tacEvt(inc, B, 'milestone', p.cs + '（' + n + '人）到場支援');
  }
  return p;
}

// 警方持續向指揮中心通報（哪裡有倒地民眾／傷勢惡化）
function tacRtfNotify(inc, B, R, p) {
  const seen = [[p.f, p.c]].concat(tacAdj(B, p.f, p.c).filter(([nf]) => nf === p.f));
  for (const [sf, sc] of seen) {
    const x = tacCel(B, sf, sc);
    if (!x || !x.vic) continue;
    if (!x.polRep) {
      x.polRep = 1;
      x.rep = 1;
      x.srch = Math.max(x.srch, 1);
      R.polRepCnt = (R.polRepCnt || 0) + 1;
      const z = tacRtfZone(B, sf, sc);
      const zMsg =
        z === 'hot'
          ? R.mode === 'fist'
            ? '位於衝突熱區內，待快打警力壓制後搶救'
            : '位於熱區交火線內，待威脅壓制後搶救'
          : z === 'warm'
            ? R.mode === 'fist'
              ? '位於黃色警戒暖區，請編成 RTF 由警戒護急救'
              : '位於黃色暖區，請編成 RTF 由警護衛急救'
            : '位於安全冷區，請派救護／員警協助急救搬運';
      radio(inc, p.cs, '通報指揮中心：' + tacNm(B, sf, sc) + '發現 ' + x.vic + ' 名倒地傷患（' + zMsg + '）！');
    } else if (x.vh < 0.48 && !x.polCritRep) {
      x.polCritRep = 1;
      radio(inc, p.cs, '緊急通報指揮中心：' + tacNm(B, sf, sc) + '倒地傷患失血惡化、意識模糊，急需急救與搬運後送！');
    }
  }
}

// 揀選下一個尚未清場的可達房間（排除中庭／不可達格）
function tacRtfPickSweep(B, R, p) {
  const cand = [];
  for (const x of B.cells) {
    if (x.ty !== 'room' || (B.L.N[x.c] && B.L.N[x.c].court)) continue;
    const k = x.f * B.W + x.c;
    if (R.swept.has(k)) continue;
    if (tacRtfSmoky(B, x.f, x.c)) continue; // 煙熱中的空間等消防處理後再清
    const taken = R.pol.some((o) => o !== p && o.tgtK === k && o.state === 'sweep');
    cand.push({ x, k, taken });
  }
  if (!cand.length) return null;
  const pool = cand.some((o) => !o.taken) ? cand.filter((o) => !o.taken) : cand;
  let best = null,
    bestD = 999;
  for (const o of pool) {
    const same = o.x.f === p.f && o.x.c === p.c;
    const pt = same ? null : tacRtfPolPath(B, p.f, p.c, o.x.f, o.x.c);
    if (!same && (!pt || !pt.length)) continue;
    const d = same ? 0 : pt.length;
    if (d < bestD) {
      bestD = d;
      best = o;
    }
  }
  return best;
}

// 平滑更新警方與威脅的 2D 座標與朝向；警組每位組員各自在隊形槽位間平滑移動（單位：人身間距）
// 隊形槽位：x 向前、y 向右；a 為相對組長朝向的視線角，k=1 蹲姿
const TAC_POL_FORM = {
  column: [
    [0, 0, 0],
    [-1, 0.2, -0.5],
    [-2, -0.2, 0.5],
    [-3, 0.2, -0.9],
    [-4, -0.2, 0.9],
    [-4.8, 0, 3.14],
  ], // 縱隊推進：交替警戒左右，殿後回顧
  wedge: [
    [0, 0, 0],
    [-0.8, -0.95, -0.25],
    [-0.8, 0.95, 0.25],
    [-1.6, -1.9, -0.5],
    [-1.6, 1.9, 0.5],
    [-2.3, 0, 3.14],
  ],
  line: [
    [0, 0, 0, 1],
    [-0.1, -1.15, -0.12, 1],
    [-0.1, 1.15, 0.12, 1],
    [-0.3, -2.3, -0.25, 0],
    [-0.3, 2.3, 0.25, 0],
    [-1.3, 0, 3.14, 0],
  ], // 對峙：散開蹲姿
  stack: [
    [0, 0, 0, 1],
    [-0.72, 0.1, 0.35, 0],
    [-1.44, -0.05, -0.35, 0],
    [-2.16, 0.1, 0.35, 0],
    [-2.88, -0.05, 0, 0],
    [-3.6, 0.1, 3.14, 0],
  ], // 破門：貼牆縱列
  diamond: [
    [1, 0, 0],
    [0, -1, -1.57],
    [0, 1, 1.57],
    [-1, 0, 3.14],
    [-0.1, -2, -1.2],
    [-0.1, 2, 1.2],
  ], // 警戒：四面朝外
  escort: [
    [1.1, -0.5, 0],
    [1.1, 0.5, 0.4],
    [-0.9, -0.9, -1.9],
    [-0.9, 0.9, 1.9],
    [-1.6, 0, 3.14],
    [0, -1.4, -1.57],
  ],
  ring: [
    [0.95, 0, 3.14, 1],
    [-0.95, 0, 0, 1],
    [0, -1.5, -1.57],
    [0, 1.5, 1.57],
    [-1.6, -1, 2.4],
    [-1.6, 1, -2.4],
  ], // 急救：兩人跪地包紮、其餘警戒
  carry: [
    [0.55, -0.55, 0],
    [-0.55, -0.55, 0],
    [1.6, 0.6, 0.3],
    [-1.6, 0.6, 3.14],
    [0.4, 1.5, 1.2],
    [-0.6, 1.5, 2],
  ], // 搬運：兩人抬、其餘護送
  split: [
    [0.9, -1, -0.7],
    [0.9, 1, 0.7],
    [-0.3, -1.6, -1.6],
    [-0.3, 1.6, 1.6],
    [0, 0, 0],
    [-1.4, 0, 3.14],
  ],
}; // 清場：分角搜索
const TAC_POL_FST = {
  advance: 'column',
  search: 'split',
  breach: 'stack',
  unbar: 'split',
  engage: 'wedge',
  standoff: 'line',
  escort: 'escort',
  cordon: 'diamond',
  intel: 'diamond',
  clear: 'diamond',
  aid: 'ring',
  carry: 'carry',
  sweep: 'split',
};
const tacAngLerp = (a, b, k) => {
  let d = b - a;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return a + d * k;
};

function tacRtfSyncVis(B, R, dt) {
  const lerp = Math.min(1, dt * 4.8);
  for (const th of R.threats) {
    const pt = tacRtfCellPt(B, th.c);
    // 同一空間有多人時各自錯開站位（互毆兩派常擠在同處）
    if (R.threats.length > 1) {
      pt[0] += (((th.id * 0.618) % 1) - 0.5) * 0.36;
      pt[1] += (((th.id * 0.382 + 0.2) % 1) - 0.5) * 0.3;
    }
    if (th.vf !== th.f || th.vgx === undefined) {
      th.vgx = pt[0];
      th.vgy = pt[1];
      th.vf = th.f;
      continue;
    }
    if (th.swT > 0) th.swT = Math.max(0, th.swT - dt);
    const dx = pt[0] - th.vgx,
      dy = pt[1] - th.vgy;
    th.vgx += dx * lerp;
    th.vgy += dy * lerp;
    if (th.state === 'down' || th.hide) continue;
    const nearP = R.pol.find((p) => p.f === th.f && (p.state === 'engage' || p.state === 'standoff'));
    const rv =
      tacRtfIsBrawl(R.mode) && !nearP
        ? R.threats.find(
            (o) =>
              o.fac !== th.fac &&
              o.state !== 'down' &&
              !o.hide &&
              o.f === th.f &&
              o.vgx !== undefined &&
              Math.hypot(o.vgx - th.vgx, o.vgy - th.vgy) < 1.6,
          )
        : null;
    if (th.swT > 0) {
      /* 揮砍中：維持朝向對手 */
    } else if (nearP && nearP.vgx !== undefined) th.ang = Math.atan2(nearP.vgy - th.vgy, nearP.vgx - th.vgx);
    else if (rv)
      th.ang = Math.atan2(rv.vgy - th.vgy, rv.vgx - th.vgx); // 互毆：面向敵對一方
    else if (Math.hypot(dx, dy) > 0.02) th.ang = Math.atan2(dy, dx);
  }
  for (const p of R.pol) {
    const pt = tacRtfCellPt(B, p.c);
    const slot = ((p.id % 3) - 1) * 0.13,
      slotY = ((Math.floor(p.id / 3) % 2) - 0.5) * 0.11;
    let tx = pt[0] + slot,
      ty = pt[1] + slotY;
    const aimC =
      (p.state === 'engage' || p.state === 'standoff' || p.state === 'breach') &&
      p.tgtF === p.f &&
      p.tgtC >= 0 &&
      p.tgtC !== p.c;
    if (aimC) {
      const tp = tacRtfCellPt(B, p.tgtC);
      tx = pt[0] + (tp[0] - pt[0]) * (p.state === 'breach' ? 0.4 : 0.24) + slot * 0.5;
      ty = pt[1] + (tp[1] - pt[1]) * (p.state === 'breach' ? 0.4 : 0.24) + slotY * 0.5;
    } else if (p.state === 'escort' && p.rtfQ) {
      const q = B.sq.find((x) => x.u === p.rtfQ);
      if (q && q.f === p.f) {
        tx = pt[0] + 0.14;
        ty = pt[1] - 0.1;
      }
    }
    if (p.vf !== p.f || p.vgx === undefined) {
      p.vgx = tx;
      p.vgy = ty;
      p.vf = p.f;
      p.fAng = p.ang || 0;
    } else {
      const dx = tx - p.vgx,
        dy = ty - p.vgy;
      p.vgx += dx * lerp;
      p.vgy += dy * lerp;
      // 移動量 → 步伐相位（停下時腳步漸止）
      const v = (Math.hypot(dx, dy) * lerp) / Math.max(dt, 1e-4);
      p.mv = (p.mv || 0) + (Math.min(1, v * 3) - (p.mv || 0)) * Math.min(1, dt * 6);
      p.walk = (p.walk || 0) + dt * (4 + v * 20) * p.mv;
      if (aimC || ((p.state === 'engage' || p.state === 'standoff') && p.tgtF === p.f && p.tgtC >= 0)) {
        const th = R.threats.find((t) => t.state !== 'down' && !t.hide && t.f === p.tgtF && t.c === p.tgtC);
        const tp = th && th.vgx !== undefined ? [th.vgx, th.vgy] : tacRtfCellPt(B, p.tgtC);
        p.ang = Math.atan2(tp[1] - p.vgy, tp[0] - p.vgx);
      } else if ((p.state === 'sweep' && p.swT > 0) || (p.state === 'search' && p.srT > 0))
        p.ang = (p.baseAng || 0) + Math.sin(S.t * 1.4 + p.id * 1.7) * 0.9;
      else if (Math.hypot(dx, dy) > 0.004) {
        p.ang = Math.atan2(dy, dx);
        p.baseAng = p.ang;
      }
    }
    p.fAng = tacAngLerp(p.fAng === undefined ? p.ang || 0 : p.fAng, p.ang || 0, Math.min(1, dt * 5));
    if (p.recT > 0) p.recT = Math.max(0, p.recT - dt);
    // 組員槽位平滑（隊形切換時各自走位，而非瞬間跳位）
    const F = TAC_POL_FORM[TAC_POL_FST[p.state] || 'diamond'],
      n = Math.min(6, Math.max(1, p.n || 2));
    if (!p.mem || p.mem.length !== n)
      p.mem = Array.from({ length: n }, (_, i) => ({ x: F[i][0], y: F[i][1], a: F[i][2], k: 0 }));
    const km = Math.min(1, dt * 3.2),
      scan =
        p.state === 'sweep' || p.state === 'search' || p.state === 'cordon' || p.state === 'intel'
          ? Math.sin(S.t * 1.1 + p.id)
          : 0;
    for (let i = 0; i < n; i++) {
      const m = p.mem[i],
        s = F[i];
      m.x += (s[0] - m.x) * km;
      m.y += (s[1] - m.y) * km;
      m.a = tacAngLerp(m.a, s[2] + scan * 0.45 * (i % 2 ? 1 : -1), km);
      m.k += ((s[3] || 0) - m.k) * km;
    }
  }
  for (const cv of R.civs || []) {
    if (!tacCvIn(cv)) continue;
    const pt = tacRtfCellPt(B, cv.c);
    const tx = pt[0] + (cv.slotX || 0),
      ty = pt[1] + (cv.slotY || 0);
    if (cv.vf !== cv.f || cv.vgx === undefined) {
      cv.vgx = tx;
      cv.vgy = ty;
      cv.vf = cv.f;
      continue;
    }
    const dx = tx - cv.vgx,
      dy = ty - cv.vgy;
    cv.vgx += dx * lerp;
    cv.vgy += dy * lerp;
    const v = (Math.hypot(dx, dy) * lerp) / Math.max(dt, 1e-4);
    cv.mv = (cv.mv || 0) + (Math.min(1, v * 3.2) - (cv.mv || 0)) * Math.min(1, dt * 6);
    cv.walk = (cv.walk || 0) + dt * (5 + v * 22) * cv.mv;
    if (Math.hypot(dx, dy) > 0.005) cv.ang = Math.atan2(dy, dx);
  }
}
