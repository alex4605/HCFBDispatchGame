// 戰術指揮：高危攻擊 RTF 聯合救護（孤狼攻擊／高危情境戒護）——熱暖冷區劃、警力編組與可視同步、可行動民眾與傷亡判定
// 接續檔：tac-rtf-spawn.js（警力與車輛的產生、通報、搜索編隊）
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
  // 城鎮韌性演習軍方支援：陸軍常備步兵班與後備步兵班（搭乘開頂／硬頂／機槍盾軍用越野車）
  infantry: { nm: '步兵班', min: 5, max: 7, atk: 0.088, pin: 1.05, spd: 1.25, col: '#65a30d' },
  reserve: { nm: '後備步兵班', min: 5, max: 7, atk: 0.056, pin: 0.78, spd: 1.32, col: '#ca8a04' },
  // 第 12 組：海軍陸戰隊特勤隊（ROCMCSSC），只在複合式恐怖攻擊出動；4~6 人編組＋軍用越野車，攜帶化防裝備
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
