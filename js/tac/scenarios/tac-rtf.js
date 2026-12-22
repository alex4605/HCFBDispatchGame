// 戰術指揮：高危攻擊 RTF 聯合救護（孤狼攻擊／高危情境戒護）——熱暖冷區劃、警力編組與可視同步、可行動民眾與傷亡判定
'use strict';
Object.assign(TACK, {
  lonewolf: {
    f: [1, 2],
    lay: 'open',
    k: [3, 4],
    b: 0,
    nofire: 1,
    sc: 'rtf',
    rmode: 'active',
    kinds: ['lobby', 'shop', 'office', 'store', 'food', 'shelf'],
  },
  tactical: { f: [2, 4], lay: 'corridor', k: [3, 3], b: 0, nofire: 1, sc: 'rtf', rmode: 'standoff' },
});
Object.assign(TAC_TASK, { rtf: '編成 RTF' });

// ===== 高危情境威脅等級（0～3 級）：每案依機率抽定，不隨遊戲天數提高；訓練關卡固定 0 級 =====
// 一般（維持原機率）70%、升高（少見）20%、嚴重（罕見）8%、極嚴重（非常罕見）2%
// 等級越高：樓層越多、每層空間越多（K 越寬）；恐攻攻擊者越多、火力越強（fp：開火頻率與命中率倍率）
const TAC_RTF_LVW = [0.7, 0.2, 0.08, 0.02];
function tacRtfLv(inc) {
  if (inc.train) return 0;
  if (inc.rlv === undefined) {
    // 同一案件只抽一次（tacVar 會被多次呼叫）
    let u = rng(),
      lv = 0;
    while (lv < 3 && u >= TAC_RTF_LVW[lv]) {
      u -= TAC_RTF_LVW[lv];
      lv++;
    }
    inc.rlv = lv;
  }
  return inc.rlv;
}
const TAC_RTF_LAY = {
  lonewolf: [
    { f: [1, 2], k: [3, 4] },
    { f: [2, 2], k: [4, 4] },
    { f: [2, 3], k: [4, 5] },
    { f: [3, 4], k: [5, 6], st: 2 },
  ],
  tactical: [
    { f: [2, 4], k: [3, 3] },
    { f: [3, 4], k: [3, 4] },
    { f: [3, 5], k: [4, 4] },
    { f: [4, 6], k: [4, 5] },
  ],
  terror: [
    { f: [1, 2], k: [3, 4] },
    { f: [2, 2], k: [4, 4] },
    { f: [2, 3], k: [4, 5] },
    { f: [3, 4], k: [5, 6], st: 2 },
  ],
};
const TAC_RTF_LVN = ['一般', '升高', '嚴重', '極嚴重'];
function tacRtfScale(inc, T) {
  const s = TAC_RTF_LAY[inc.k];
  if (!s || T.sc !== 'rtf') return;
  const lv = tacRtfLv(inc);
  Object.assign(T, s[lv]);
  T.rlv = lv;
}

// 持械互毆：兩派人馬（甲方／乙方）各 2～4 人，手持依場景而異的近身器械，彼此纏鬥；不開槍
const TAC_RTF_MELEE = {
  csite: ['鋼筋', '鐵鎚', '鋼管', '圓鍬'],
  ktv: ['酒瓶', '球棒', '西瓜刀', '椅子'],
  nightmkt: ['西瓜刀', '球棒', '棍棒', '安全帽'],
  road: ['球棒', '西瓜刀', '棍棒', '安全帽'],
  plaza: ['棍棒', '西瓜刀', '球棒', '旗桿'],
  shop: ['棍棒', '西瓜刀', '球棒', '酒瓶'],
};
// 器械外觀：長度（人身比例）、粗細、顏色、刃
const TAC_RTF_WPN = {
  鋼筋: { l: 2.4, w: 0.16, c: '#8b5a3c' },
  鋼管: { l: 2.1, w: 0.24, c: '#9ca3af' },
  鐵鎚: { l: 1.5, w: 0.18, c: '#7c5a3a', head: '#4b5563' },
  圓鍬: { l: 2.3, w: 0.18, c: '#7c5a3a', head: '#6b7280' },
  酒瓶: { l: 1, w: 0.34, c: '#2f6b3a' },
  球棒: { l: 1.9, w: 0.32, c: '#b08a5a', taper: 1 },
  西瓜刀: { l: 1.6, w: 0.22, c: '#e5e7eb', blade: 1 },
  棍棒: { l: 1.9, w: 0.26, c: '#6b4a2a' },
  安全帽: { l: 0.9, w: 0.6, c: '#eab308', round: 1 },
  椅子: { l: 1, w: 0.8, c: '#7a3a2a', box: 1 },
  旗桿: { l: 2.6, w: 0.14, c: '#a16207' },
};
const tacRtfIsBrawl = (m) => m === 'brawl' || m === 'fist';
// 兩派人數依空間多寡 4～7 人（徒手鬥毆 3～5 人）；同一派聚在一起、兩派相鄰（正在互毆）
function tacRtfBrawlInit(B, T, scored, threats, t0, isFist) {
  const pool = TAC_RTF_MELEE[T.site] || TAC_RTF_MELEE.shop,
    R = rng;
  const near = scored
    .slice()
    .sort((a, b) => Math.abs(a.d - t0.d) - Math.abs(b.d - t0.d) || (a.f === t0.f ? 0 : 1))
    .slice(0, 6);
  const nA = isFist ? 2 + (R() < 0.45 ? 1 : 0) : 2 + Math.floor(R() * 2) + (scored.length > 8 && R() < 0.5 ? 1 : 0),
    nB = isFist ? 1 + Math.floor(R() * 2) : 2 + Math.floor(R() * 2);
  threats.length = 0;
  let id = 1;
  for (let fac = 0; fac < 2; fac++)
    for (let j = 0; j < (fac ? nB : nA); j++) {
      const cell = near[Math.min(near.length - 1, fac * 2 + Math.floor(j / 2))] || t0,
        pt = tacRtfCellPt(B, cell.c),
        wpn = isFist ? '' : pool[Math.floor(R() * pool.length)];
      threats.push({
        id: id++,
        fac,
        unarmed: isFist ? 1 : 0,
        wpn,
        nm: (fac ? '乙方' : '甲方') + (isFist ? '滋事男子' : '持' + wpn + '男子'),
        f: cell.f,
        c: cell.c,
        vf: cell.f,
        vgx: pt[0],
        vgy: pt[1],
        ang: fac ? 0 : Math.PI,
        hp: isFist ? 0.42 + R() * 0.14 : 0.55 + R() * 0.15,
        state: 'active',
        mvT: isFist ? 7 + R() * 6 : 8 + R() * 8,
        atkT: isFist ? 11 + R() * 6 : 10 + R() * 6,
        fireT: isFist ? 1.6 + R() : 1.5 + R(),
        mobile: 1,
        hat: !isFist && T.site === 'csite' && R() < 0.6,
      });
    }
}

// 自主警力／軍方編組（絕不放進 B.sq，完全由現場警政／軍方自主調度，不受玩家控制）
const TAC_POL_TIER = {
  patrol: { nm: '員警', min: 2, max: 4, atk: 0.034, pin: 0.55, spd: 1.6, col: '#3b82f6' },
  swat: { nm: '霹靂小組', min: 4, max: 6, atk: 0.072, pin: 0.9, spd: 1.35, col: '#1d4ed8' },
  npasog: { nm: 'NPASOG', min: 4, max: 6, atk: 0.115, pin: 1.25, spd: 1.2, col: '#6366f1' },
  // 城鎮韌性演習軍方支援：陸軍常備步兵班與後備步兵班（搭乘開頂／硬頂／機槍盾悍馬車）
  infantry: { nm: '步兵班', min: 5, max: 7, atk: 0.088, pin: 1.05, spd: 1.25, col: '#65a30d' },
  reserve: { nm: '後備步兵班', min: 5, max: 7, atk: 0.056, pin: 0.78, spd: 1.32, col: '#ca8a04' },
  // 第 12 組：海軍陸戰隊特勤隊（ROCMCSSC），只在複合式恐怖攻擊出動；4~6 人編組＋軍用悍馬車，攜帶化防裝備
  marine: { nm: '陸戰隊特勤隊', min: 4, max: 6, atk: 0.13, pin: 1.35, spd: 1.15, col: '#4d7c0f' },
};

// ===== RTF 區域計算（Hot / Warm / Cold）與警力編組 =====
function tacRtfBFS(B, sf, sc) {
  const W = B.W,
    d = new Map(),
    q = [[sf, sc, 0]];
  d.set(sf * W + sc, 0);
  for (let i = 0; i < q.length; i++) {
    const [f, c, dist] = q[i];
    for (const [nf, nc] of tacAdj(B, f, c)) {
      const nk = nf * W + nc;
      if (d.has(nk)) continue;
      d.set(nk, dist + 1);
      q.push([nf, nc, dist + 1]);
    }
  }
  return d;
}

function tacRtfZones(B, instant) {
  const R = B.rtf;
  if (!R) return;
  const act = R.threats.filter((t) => t.state !== 'down');
  const z = {};
  if (!act.length) {
    for (const x of B.cells) z[x.f * B.W + x.c] = 'cold';
    R.zones = z;
    R.knownZones = Object.assign({}, z);
    R.zoneLag = {};
    return;
  }
  const maps = act.map((t) => ({ t, d: tacRtfBFS(B, t.f, t.c) }));
  for (const x of B.cells) {
    const k = x.f * B.W + x.c;
    let lv = 'cold';
    for (const { t, d } of maps) {
      const dist = d.get(k);
      if (x.f === t.f && dist !== undefined && dist <= 1) {
        lv = 'hot';
        break;
      }
      if (dist !== undefined && (x.f === t.f ? dist <= 4 : Math.abs(x.f - t.f) <= 1 && dist <= 4)) lv = 'warm';
      else if (x.f === t.f) lv = 'warm';
    }
    z[k] = lv;
  }
  R.zones = z;
  // 已知情資區劃：初始化時同步；嫌犯移動導致區劃變動時具 2~4 秒情資同步延遲（非上帝視角秒知）
  if (instant || !R.knownZones) {
    R.knownZones = Object.assign({}, z);
    R.zoneLag = {};
    return;
  }
  if (!R.zoneLag) R.zoneLag = {};
  for (const k in z) {
    const kz = R.knownZones[k] || 'cold',
      nz = z[k];
    if (kz === nz) {
      delete R.zoneLag[k];
      continue;
    }
    const ex = R.zoneLag[k];
    if (!ex || ex.target !== nz) {
      R.zoneLag[k] = { target: nz, t: 2.0 + rng() * 2.0 };
    }
  }
}

// 真實威脅區劃（物理／嫌犯開火與隊員實際涉險判定）
const tacRtfZone = (B, f, c) => {
  if (!B.rtf || f < 0) return 'cold';
  return (B.rtf.zones && B.rtf.zones[f * B.W + c]) || 'cold';
};
// 指揮端與消防編組「已知」區劃（受 2~4 秒情資傳遞與現場辨識延遲影響）
const tacRtfKnownZone = (B, f, c) => {
  if (!B.rtf || f < 0) return 'cold';
  const R = B.rtf;
  if (R.knownZones && R.knownZones[f * B.W + c]) return R.knownZones[f * B.W + c];
  return tacRtfZone(B, f, c);
};
// 立即同步特定空間（及同層相鄰）的真實熱區到已知情資（例：遭開火或隊員察覺突變）
function tacRtfRevealZone(B, f, c) {
  const R = B.rtf;
  if (!R || !R.zones || f < 0) return;
  if (!R.knownZones) R.knownZones = Object.assign({}, R.zones);
  if (!R.zoneLag) R.zoneLag = {};
  if (!R.justHot) R.justHot = new Map();
  const pts = [[f, c]].concat(tacAdj(B, f, c).filter(([nf]) => nf === f));
  for (const [pf, pc] of pts) {
    const k = pf * B.W + pc,
      nz = R.zones[k] || 'cold',
      old = R.knownZones[k] || 'cold';
    R.knownZones[k] = nz;
    delete R.zoneLag[k];
    if (nz === 'hot' && old !== 'hot') R.justHot.set(k, 5);
  }
}

function tacRtfCellPt(B, c) {
  const n = B.L.N[c];
  if (!n) return [0, 0];
  return [n.gx + n.gw / 2, n.cy !== undefined ? n.cy : n.gy + n.gh / 2];
}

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
    if (cv.state === 'escaped' || cv.state === 'down') continue;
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
