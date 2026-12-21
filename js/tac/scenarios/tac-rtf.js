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

function tacRtfUnlock(inc, B, q, reason, quiet) {
  if (!q || !q.rtfLock) return;
  const R = B.rtf;
  if (R && q.rtfPol) {
    const p = R.pol.find((x) => x.id === q.rtfPol);
    if (p && p.rtfQ === q.u) {
      p.rtfQ = null;
      p.state = 'cordon';
    }
  }
  q.rtfLock = 0;
  q.rtfPol = null;
  q.rtfPh = null;
  q.rtfT = 0;
  if (q.task === 'rtf') q.task = q.carry ? 'exit' : 'idle';
  if (!quiet && reason) radio(inc, q.cs, reason);
}

function tacRtfInit(inc, B, T, put) {
  const R = rng,
    N = B.L.N,
    rooms = N.filter((n) => n.ty === 'room' && !n.court);
  const pk = (a) => a[Math.floor(R() * a.length)];
  B.lk.clear();
  B.cd.clear();
  const mode = T.rmode || 'active';
  const e0 = B.ents[0] || { c: 0 },
    ef0 = tacEF(B, e0);
  // 選取離入口最遠的房間作為威脅初始位置
  const farD = tacRtfBFS(B, ef0, e0.c);
  const scored = [],
    reachRooms = [];
  for (const x of B.cells) {
    if (x.ty !== 'room' || (N[x.c] && N[x.c].court)) continue;
    const d = farD.get(x.f * B.W + x.c);
    if (d === undefined) continue;
    scored.push({ f: x.f, c: x.c, d });
    reachRooms.push(x);
  }
  scored.sort((a, b) => b.d - a.d);
  const t0 = scored[0] || { f: B.F - 1, c: rooms[rooms.length - 1].c };
  const pt0 = tacRtfCellPt(B, t0.c);
  const threats = [
    {
      id: 1,
      nm: mode === 'active' ? '持械攻擊者' : '武裝持槍嫌犯',
      f: t0.f,
      c: t0.c,
      vf: t0.f,
      vgx: pt0[0],
      vgy: pt0[1],
      ang: Math.PI,
      hp: mode === 'fist' ? 0.45 : mode === 'brawl' ? 0.65 : 1,
      state: 'active',
      mvT: tacRtfIsBrawl(mode) ? 15 : mode === 'active' ? 14 : 26,
      atkT: tacRtfIsBrawl(mode) ? 13 : 10,
      fireT: mode === 'fist' ? 2.6 : mode === 'brawl' ? 2.2 : 1.4,
      mobile: mode === 'standoff' ? 0 : 1,
    },
  ];
  if (tacRtfIsBrawl(mode)) tacRtfBrawlInit(B, T, scored, threats, t0, mode === 'fist');
  // 複合式恐怖攻擊：2～3 名持長槍、著防彈背心的武裝恐怖分子分散據點，同步隨機攻擊
  else if (T.terror) {
    // 攻擊者為複數：一般 2 人、升高 2～3 人、嚴重 3 人、極嚴重 3～4 人（三層以上再加 1 人），分散在不同樓層據點；等級越高火力越強（步槍＋手榴彈）
    const lv = T.rlv || 0,
      fp = [1.2, 1.3, 1.4, 1.7][lv];
    const n = Math.min(5, [2, tacRint(2, 3), 3, tacRint(3, 4)][lv] + (B.F >= 3 && lv >= 3 ? 1 : 0));
    threats[0].nm = lv >= 3 ? '武裝恐怖分子（步槍・手榴彈）' : '武裝恐怖分子（步槍）';
    threats[0].hp = 2.6 + (lv - 2) * 0.4;
    threats[0].fireT = 1.1;
    threats[0].armor = 1;
    threats[0].fp = fp;
    const used = [t0];
    for (let j = 1; j < n; j++) {
      // 優先挑還沒有攻擊者的樓層，且離已有據點最遠的空間
      const free = scored.filter((s) => !used.some((u) => u.f === s.f && u.c === s.c));
      if (!free.length) break;
      const nf = free.filter((s) => !used.some((u) => u.f === s.f)),
        pool = nf.length ? nf : free;
      const t1 = pool
        .slice()
        .sort(
          (a, b) =>
            Math.min(...used.map((u) => (u.f === b.f ? tacGd(B, u.c, b.c) : 9))) -
              Math.min(...used.map((u) => (u.f === a.f ? tacGd(B, u.c, a.c) : 9))) || b.d - a.d,
        )[0];
      used.push(t1);
      const pt1 = tacRtfCellPt(B, t1.c);
      threats.push({
        id: j + 1,
        nm: threats[0].nm,
        f: t1.f,
        c: t1.c,
        vf: t1.f,
        vgx: pt1[0],
        vgy: pt1[1],
        ang: Math.PI,
        hp: 2.3 + (lv - 2) * 0.4,
        armor: 1,
        fp,
        state: 'active',
        mvT: 12 + j * 3,
        atkT: 10 - lv,
        fireT: 1.2,
        mobile: 1,
      });
    }
  }
  // 孤狼多半持槍，少數是持刀隨機砍人（只能近身攻擊，警方仍持槍喝令制止）
  else if (
    mode === 'active' &&
    inc.train !== 6 &&
    (/刀|砍/.test(T.txt || '') || (!/槍/.test(T.txt || '') && R() < 0.2))
  ) {
    threats[0].knife = 1;
    threats[0].nm = '持刀攻擊者';
  } else if (mode === 'active' && inc.train !== 6 && B.F >= 2 && R() < 0.25 + (T.rlv || 0) * 0.1 && scored.length > 4) {
    const t1 = scored[Math.min(scored.length - 1, 3)],
      pt1 = tacRtfCellPt(B, t1.c);
    threats.push({
      id: 2,
      nm: '持械共犯',
      f: t1.f,
      c: t1.c,
      vf: t1.f,
      vgx: pt1[0],
      vgy: pt1[1],
      ang: Math.PI,
      hp: 0.85,
      state: 'active',
      mvT: 18,
      atkT: 12,
      fireT: 1.8,
      mobile: 1,
    });
  }
  for (const th of threats) th.hpM = Math.max(1, th.hp); // 血條以初始血量為滿格（恐攻分子血量 >1）
  if (inc && inc.drillOpfor) {
    for (const th of threats) {
      th.opfor = 1;
      th.armor = 1;
      th.nm = '紅軍假想敵（反特攻演習）';
    }
  }
  if (T.polinj) {
    threats.length = Math.min(threats.length, 2);
    for (const th of threats) {
      th.state = 'down';
      th.hp = 0;
      th.seen = 1;
      th.surr = 0;
    }
  }
  B.rtf = {
    mode,
    polinj: !!T.polinj,
    threats,
    pol: [],
    maxPol: T.polinj ? 2 : mode === 'fist' ? 4 : mode === 'brawl' ? 7 : T.terror ? 12 : 8,
    terror: !!T.terror,
    opfor: !!(inc && inc.drillOpfor),
    drill: !!(inc && inc.drill),
    polSeq: 0,
    nextPolT: T.polinj ? 0 : inc && inc.drillPolFast ? 8 : 16,
    polQ: [],
    polQSeq: 0,
    polWant: 0,
    wave: 2,
    zones: {},
    cleared: T.polinj ? 1 : 0,
    t0: S.t,
    swept: new Set(),
    locks: new Set(),
    smokes: [],
    sprays: [],
    flashes: [],
    marks: [],
    dust: new Map(),
    srchd: new Map(),
    phase: T.polinj ? 'clear' : 'cordon',
    intel: T.polinj ? 100 : 0,
    alarmT: 0,
    sweepTot: reachRooms.length || B.cells.filter((x) => x.ty === 'room' && !(N[x.c] && N[x.c].court)).length,
    sweepDone: T.polinj ? 1 : 0,
    shots: [],
    polRepCnt: 0,
    lastComT: 0,
    civs: [],
    civEscaped: 0,
    civWounded: 0,
    polWounded: 0,
    ffWounded: 0,
    maxPolInj: 2,
  };
  tacRtfZones(B, true);
  // 傷患配置：暖區（可由 RTF 搶救）＋部分在熱區（待警方排除威脅後救出；部分由警方現場發現再通報指揮中心）
  let vt = 0;
  const okRooms = reachRooms.length ? reachRooms : B.cells.filter((x) => x.ty === 'room' && !(N[x.c] && N[x.c].court));
  const warmCells = okRooms.filter((x) => tacRtfZone(B, x.f, x.c) === 'warm');
  const hotCells = okRooms.filter((x) => tacRtfZone(B, x.f, x.c) === 'hot');
  const coldCells = okRooms.filter((x) => tacRtfZone(B, x.f, x.c) === 'cold');
  const nWarm =
    inc.train === 6
      ? 2
      : T.polinj
        ? 1
        : T.terror
          ? tacRint(4, 6) + Math.max(0, B.F - 2)
          : mode === 'active'
            ? tacRint(3, 5) + Math.max(0, B.F - 2)
            : mode === 'fist'
              ? 1
              : tacRint(1, 2) + (B.F >= 4 ? 1 : 0);
  const nHot =
    inc.train === 6
      ? 1
      : T.polinj
        ? 0
        : T.terror
          ? tacRint(2, 3)
          : mode === 'active'
            ? tacRint(1, 2)
            : mode === 'fist'
              ? 1
              : tacRint(1, 2);
  const poolW = warmCells.length ? warmCells : coldCells.length ? coldCells : okRooms;
  const baseH = inc.train === 6 ? 0.8 : T.polinj ? 0.68 : 0.62;
  for (let i = 0; i < nWarm; i++) {
    const x = pk(poolW);
    put(x.f, x.c, 1, baseH + R() * (inc.train === 6 ? 0.08 : 0.22), inc.train === 6 || T.polinj || i < 2 ? 1 : 0);
    if (T.polinj) {
      x.polRep = 1;
      x.srch = 1;
    }
    vt++;
  }
  for (let i = 0; i < nHot && hotCells.length; i++) {
    const x = pk(hotCells);
    put(x.f, x.c, 1, (inc.train === 6 ? 0.82 : 0.68) + R() * (inc.train === 6 ? 0.08 : 0.2), 0);
    vt++;
  }
  if (!vt) {
    const x = poolW[0] || B.cells[0];
    put(x.f, x.c, 1, 0.75, 1);
    vt++;
  }
  // 依情境配置可行走民眾（Run 為主、Hide 為主、Fight 極少）
  tacRtfCivInit(inc, B, B.rtf, mode, okRooms, t0);
  // 初期警力／軍方聯防：城鎮韌性演習期間一定比例的警政單位替換為步兵班／後備步兵班（乘悍馬車）
  if (B.rtf.drill || B.rtf.opfor) {
    tacRtfSpawnPol(inc, B, rng() < 0.45 ? 'reserve' : 'patrol', true);
    tacRtfSpawnPol(inc, B, rng() < 0.55 ? 'infantry' : 'reserve', true);
    if (T.terror) {
      B.rtf.nextPolT = 10;
      tacRtfSpawnPol(inc, B, rng() < 0.6 ? 'infantry' : 'swat', true);
    }
  } else {
    tacRtfSpawnPol(inc, B, 'patrol', true);
    tacRtfSpawnPol(inc, B, 'patrol', true);
    if (T.terror) {
      B.rtf.nextPolT = 10;
      tacRtfSpawnPol(inc, B, 'swat', true);
    } // 恐攻：轄區霹靂小組已同步抵達
  }
  B.of = t0.f;
  B.oc = t0.c;
  B.vtot = vt;
  const cR = B.rtf.civs.filter((c) => c.role === 'run').length,
    cH = B.rtf.civs.filter((c) => c.role === 'hide').length,
    cF = B.rtf.civs.filter((c) => c.role === 'fight').length;
  B.sc.brief =
    (T.polinj
      ? '警方轉報衝突受傷（現場已控場）：轄區員警已隔開衝突並上銬控制滋事者，現場安全無武器威脅；共 ' +
        vt +
        ' 名外傷傷患（頭部撕裂傷／胸口鈍傷／玻璃割傷）待救護組立即進入評估止血並搬運後送。'
      : T.terror
        ? '複合式恐怖攻擊・襲擊區（RTF 聯合救護）：' +
          threats.length +
          ' 名持長槍、著防彈背心的武裝恐怖分子分散於建物內同步攻擊，約 ' +
          vt +
          ' 名槍傷倒地傷患散落各區，另有 ' +
          B.rtf.civs.length +
          ' 名民眾正逃生／躲藏。國安層級全面動員：警力最多 12 組（員警／霹靂小組／NPASOG），第 12 組由國防部支援海軍陸戰隊特勤隊（ROCMCSSC，攜帶化防裝備）搭悍馬車到場。紅色熱區嚴禁消防進入；暖區傷患下達「編成 RTF」隨警進入止血後送。現場可能還有第二枚爆裂物或化學毒劑，注意其他分區回報。'
        : mode === 'fist'
          ? '街頭徒手鬥毆傷患處置（快打控場＋救護）：甲乙兩派共 ' +
            threats.length +
            ' 名（甲方 ' +
            threats.filter((x) => !x.fac).length +
            '、乙方 ' +
            threats.filter((x) => x.fac).length +
            ' 名）仍在現場推擠互毆，' +
            vt +
            ' 名拳腳挫傷／跌傷倒地傷患散落各區！雙方無槍械刀棍，但衝突熱區仍嚴禁消防單獨進入；轄區快打警力將迅速到場以盾牌、警棍與辣椒水隔開壓制，暖區傷患可下達「編成 RTF」由警戒護急救或待控場後接手。'
          : mode === 'brawl'
            ? '持械互毆多傷患（RTF 聯合救護）：甲乙兩派共 ' +
              threats.length +
              ' 人（甲方 ' +
              threats.filter((x) => !x.fac).length +
              '、乙方 ' +
              threats.filter((x) => x.fac).length +
              ' 人）手持' +
              [...new Set(threats.map((x) => x.wpn))].join('、') +
              '仍在互毆，' +
              vt +
              ' 名刀傷／鈍傷倒地傷患散落各區！雙方未持槍，但器械近身揮砍危險；紅色熱區嚴禁消防單獨進入；警方快打部隊（員警／霹靂小組）將進場壓制清場，暖區傷患可下達「編成 RTF」隨警進入止血後送。'
            : mode === 'active'
              ? '孤狼攻擊（RTF 聯合救護）：現場有 ' +
                threats.length +
                ' 名移動中的' +
                (threats[0].knife ? '持刀攻擊者（無槍械，近身砍人）' : '持械威脅') +
                '，約 ' +
                vt +
                ' 名倒地傷患散落各區，另有 ' +
                B.rtf.civs.length +
                ' 名可行動民眾正逃生／躲藏（跑離 ' +
                cR +
                '、躲藏 ' +
                cH +
                (cF ? '、反擊 ' + cF : '') +
                '）。紅色熱區嚴禁消防進入；警力（員警／霹靂小組／NPASOG，最多 8 組）將自主增援壓制並即時通報倒地傷患位置。對黃色暖區傷患可下達「編成 RTF」隨警進入急救；威脅排除後特勤將逐室清場，員警同步協助急救搬運傷患。'
              : '高危情境戒護（RTF 聯合救護）：武裝嫌犯據守 ' +
                tacNm(B, t0.f, t0.c) +
                '，現場共 ' +
                vt +
                ' 名傷患／人質，建物內另有 ' +
                B.rtf.civs.length +
                ' 名民眾避難中（躲藏 ' +
                cH +
                '、跑離 ' +
                cR +
                (cF ? '、反擊 ' + cF : '') +
                '）。初期員警先行持槍對峙封控，待霹靂小組與 NPASOG 到場攻堅壓制，過程中警方會持續通報指揮中心傷患位置；暖區可下達「編成 RTF」隨警急救，威脅排除後特勤將逐室清場、員警協助急救搬運。') +
    (tacRtfIsBrawl(mode)
      ? ''
      : '嫌犯多半沒有制式煙霧彈，常就地取用建物滅火器噴灑乾粉遮蔽視線、按下火警發信機干擾，並躲藏在桌下、櫃內等死角；警方須到最後目擊位置（LKP）逐室搜索。');
  if (T.rlv !== undefined)
    B.sc.brief +=
      '【威脅等級：' +
      TAC_RTF_LVN[T.rlv] +
      '・建物 ' +
      B.F +
      ' 層、每層 ' +
      rooms.length +
      ' 個空間' +
      (threats.length > 1 ? '、攻擊者 ' + threats.length + ' 人' : '') +
      '】';
  return true;
}
