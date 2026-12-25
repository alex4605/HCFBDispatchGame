// 會變化的病人：病因 → 身體狀態（氣道、換氧、循環、腦、體溫）→ 生命徵象
// - 起始生命徵象照主訴資料；之後怎麼走由病因、等待時間、處置對不對決定
// - 任一項狀態見底就是 OHCA，交給既有的 OHCA 模型；全程零 rng()，個別差異用案件編號換算
'use strict';

const PTM_AX = ['air', 'gas', 'circ', 'brain', 'temp'];
/** 每秒回升的速度（處置強度 1、把病壓住之後） */
const PTM_REC = 0.006;
/** 輕症（lv 0）惡化的速度 */
const PTM_MILD = 0.3;
/** 意識分級（AVPU）對應的腦狀態下限 @type {Array<[string, number]>} */
const PTM_AVPU = [
  ['A', 0.85],
  ['V', 0.55],
  ['P', 0.3],
  ['U', -1],
];
const ptmClamp = (/** @type {number} */ v) => Math.max(0, Math.min(1, v));

/** 主訴的病因；心跳停止與明顯死亡沒有病因 @param {any} M @returns {string[]} */
function ptmCauses(M) {
  if (!M || M.lv === 2 || M.dead) return [];
  if (PTM_DX[M.dx]) return PTM_DX[M.dx];
  if (PTM_IMP[M.imp]) return PTM_IMP[M.imp];
  const out = new Set((EMS_MED_TAGS[M.imp] || []).map((/** @type {string} */ t) => PTM_TAG[t]).filter(Boolean));
  return out.size ? [...out].slice(0, 2) : ['stable'];
}

/** 由起始生命徵象換算五項狀態 @param {any} M @returns {Record<string, number>} */
function ptmStart(M) {
  const sys = parseInt(M.bp) || 120,
    kid = /^p[A-Z]/.test(M.dx || '') || /小兒|嬰/.test(M.imp || ''),
    av = { A: 1, V: 0.7, P: 0.45, U: 0.2 }[/** @type {'A'} */ (M.av || 'A')],
    bt = Number(M.bt) || 36.6;
  return {
    air: ptmCauses(M).some((c) => (PTM_CAUSE[c].ax.air || 0) >= 0.7) && M.lv ? 0.7 : 1,
    gas: ptmClamp((M.sp - 55) / 41),
    circ: ptmClamp(kid ? (sys - 20) / 60 : (sys - 35) / 70),
    brain: av || 1,
    temp: ptmClamp(1 - Math.max(0, Math.abs(bt - 37) - 1) / 6),
  };
}

/**
 * 建立病人
 * @param {any} M 主訴資料 @param {number} id 案件編號（個別差異）
 * @returns {PatientState}
 */
function ptmNew(M, id) {
  const s = ptmStart(M);
  return {
    c: ptmCauses(M).slice(),
    k: (0.85 + 0.3 * hsh(id, 53)) * (M.lv ? 1 : PTM_MILD),
    s0: Object.assign({}, s),
    s,
    t: 0,
    e: 0,
    h: 1,
    got: [],
  };
}

/** 處置對這個病因的強度（0 為沒用） @param {string} c @param {string[]} ids */
function ptmRx(c, ids) {
  const rx = PTM_CAUSE[c].rx || {};
  let v = 0;
  for (const id of ids) v += rx[id] || 0;
  return v;
}

/**
 * 推進一段時間
 * @param {PatientState} p @param {number} dt
 * @param {{ care?: number, ids?: string[] }} [tx] care：0 沒人處置、1 基本處置、2 高級處置；ids：已給的醫囑
 */
function ptmStep(p, dt, tx) {
  const care = (tx && tx.care) || 0,
    ids = (tx && tx.ids) || [],
    s = p.s;
  p.t += dt;
  let held = true;
  for (let i = 0; i < p.c.length; i++) {
    const C = PTM_CAUSE[p.c[i]];
    if (C.to && !p.c.includes(C.to[0]) && ptmRx(p.c[i], ids) < 0.5) {
      // 病因會變：沒壓下來就一路累積（基本處置只能拖慢）
      p.e += dt * p.k * (1 - (care ? C.care[0] : 0));
      if (p.e >= C.to[1]) {
        p.c[i] = C.to[0];
        p.e = 0;
        i--;
        continue;
      }
    }
    if (!C.t) continue;
    const stop = (care ? C.care[0] : 0) + (care > 1 ? C.care[1] : 0),
      rx = care ? ptmRx(p.c[i], ids) : 0,
      net = Math.max(0, 1 - stop - rx) * p.k * p.h,
      back = Math.max(0, stop + rx - 1);
    if (net > 0) held = false;
    for (const a in C.ax) s[a] += dt * C.ax[a] * (back * PTM_REC - net / C.t);
  }
  ptmDrag(p, dt, held);
  // 回升不會超過剛好的狀態；沒受影響的項目維持原樣
  for (const a of PTM_AX) s[a] = Math.max(0, Math.min(Math.max(p.s0[a], 0.96), s[a]));
}

/** 狀態互相拖累：缺氧、休克先傷腦，腦傷到底呼吸跟著停；病壓住後慢慢恢復 @param {PatientState} p @param {number} dt @param {boolean} held */
function ptmDrag(p, dt, held) {
  const s = p.s,
    low = (/** @type {number} */ v, /** @type {number} */ th) => Math.max(0, th - v) / th;
  if (held) return;
  const k = dt * 0.006 * p.k;
  s.gas -= k * low(s.air, 0.5);
  s.brain -= k * (low(s.gas, 0.45) + low(s.circ, 0.35) + low(s.temp, 0.35));
  s.circ -= k * (low(s.gas, 0.3) + low(s.brain, 0.2));
  s.gas -= k * low(s.brain, 0.3);
}

/** 給了禁忌的處置：立即下降，之後惡化加快；同一種只算一次 @param {PatientState} p @param {Array<{ id: string, sev: number }>} list */
function ptmHurt(p, list) {
  for (const x of list) {
    if (p.got.includes(x.id)) continue;
    p.got.push(x.id);
    const H = PTM_HARM[x.id] || ['circ', 0, 1 + 0.06 * x.sev];
    p.s[H[0]] = Math.max(0, p.s[H[0]] - H[1]);
    p.h *= H[2];
  }
}

/** 最差的一項狀態 @param {PatientState} p */
const ptmLow = (p) => Math.min(...PTM_AX.map((a) => p.s[a]));

/** 各項狀態中最快見底要幾秒（沒有處置時）；不惡化為 Infinity @param {PatientState} p */
function ptmLeft(p) {
  let t = Infinity;
  for (const c of p.c) {
    const C = PTM_CAUSE[c];
    if (C.t) for (const a in C.ax) t = Math.min(t, (p.s[a] * C.t) / (C.ax[a] * p.k * p.h));
  }
  return t;
}

/** 病因反映在某項生命徵象的方式（取最明顯的一個） @param {PatientState} p @param {string} k */
function ptmSig(p, k) {
  let v = 1,
    d = 0;
  for (const c of p.c) {
    const g = PTM_CAUSE[c].sig;
    if (!g || g[k] === undefined || Math.abs(g[k] - 1) < d) continue;
    d = Math.abs(g[k] - 1);
    v = g[k];
  }
  return v;
}

/**
 * 由起始數值與狀態變化算出目前的生命徵象
 * @param {PatientState} p @param {any} v0 起始生命徵象（vsOf）
 */
function ptmVitals(p, v0) {
  const d = (/** @type {string} */ a) => p.s0[a] - p.s[a],
    bp = String(v0.bp).split('/').map(Number),
    air = d('air') * 0.6 + d('gas'),
    circ = d('circ'),
    brain = d('brain'),
    icp = ptmSig(p, 'sbp') === 1 && !p.c.includes('tbi') ? 0 : ptmSig(p, 'sbp'),
    fSys = Math.max(0.3, 1 - 0.62 * circ + 0.28 * icp * brain);
  let hr = v0.hr + ptmSig(p, 'hr') * (62 * circ + 34 * air) - (icp ? 40 * brain : 0);
  // 缺氧到底，心跳反而變慢
  if (p.s.gas < 0.2) hr -= (0.2 - p.s.gas) * 260;
  const bt = Number(v0.bt),
    btK = ptmSig(p, 'bt') === 1 && !p.c.some((c) => (PTM_CAUSE[c].sig || {}).bt) ? 0 : ptmSig(p, 'bt');
  const now = PTM_AVPU.findIndex(([, m]) => p.s.brain >= m),
    was = PTM_AVPU.findIndex(([, m]) => p.s0.brain >= m);
  // 腦的狀態沒變時照起始紀錄，避免四捨五入造成跳級
  const av = now === was ? v0.av : PTM_AVPU[now][0];
  return Object.assign({}, v0, {
    bt: Number.isFinite(bt) ? (bt + d('temp') * 3.2 * btK).toFixed(1) : v0.bt,
    hr: Math.round(Math.max(22, Math.min(235, hr))),
    bp: Math.round(Math.max(30, bp[0] * fSys)) + '/' + Math.round(Math.max(16, bp[1] * Math.max(0.3, 1 - 0.55 * circ))),
    sp: Math.round(Math.max(45, Math.min(100, v0.sp - 42 * air * ptmSig(p, 'sp')))),
    av,
  });
}

// ===== 接上案件 =====

/** 這一案的病人；沒有主訴資料、OHCA 或明顯死亡時為 null @param {any} inc @returns {PatientState | null} */
function ptmOf(inc) {
  const pm = inc && inc.pm;
  if (!pm || pm.cc === undefined || pm.ohca || pm.dead) return null;
  const M = MED[pm.cc];
  if (!M || M.lv === 2 || M.dead) return null;
  // 改判主訴時換一位：已經等掉的時間要補算
  if (!pm.pt || pm.pt.cc !== pm.cc) {
    pm.pt = Object.assign(ptmNew(M, inc.id), { cc: pm.cc });
    ptmStep(pm.pt, Math.max(0, S.t - inc.t0));
  }
  return pm.pt;
}

/** 目前的處置：等級與已給的醫囑（醫囑每三秒重算一次） @param {any} inc @param {PatientState} p */
function ptmCareOf(inc, p) {
  const units = onScene(inc).filter((u) => (u.st === 'work' || u.st === 'tx') && isAmb(u));
  if (!units.length || !(inc.ph >= 1)) return { care: 0, ids: [] };
  if (!(S.t - (p.rxT || -9) < 3)) {
    p.rxT = S.t;
    const ap = emsAppliedOrders(inc);
    p.rx = ap.ids;
    ptmHurt(p, ap.ciGiven);
  }
  return { care: units.some((u) => u.tp) ? 2 : 1, ids: p.rx || [] };
}

/** 每 tick：推進病人；見底轉為 OHCA @param {any} inc @param {number} dt */
function ptmTick(inc, dt) {
  const p = ptmOf(inc);
  // 到院後由急診接手
  if (!p || onScene(inc).some((u) => u.st === 'give' || u.st === 'clean')) return;
  const tx = ptmCareOf(inc, p);
  ptmStep(p, dt, tx);
  if (ptmLow(p) > 0) return;
  p.z = (p.z || 0) + dt;
  if (tx.care && isEmsCase(inc)) ptmArrest(inc, p);
}

/** 病人惡化到心跳停止：救護人員在場目擊，立即 CPR @param {any} inc @param {PatientState} p */
function ptmArrest(inc, p) {
  const pm = inc.pm;
  pm.ohca = 1;
  pm.als = 1;
  pm.ptmArr = 1;
  initOhcaState(inc);
  pm.ohcaWit = 1;
  pm.ohcaNf = Math.min(60, 1 + (p.z || 0));
  const u = onScene(inc).find((x) => isAmb(x) && (x.st === 'work' || x.st === 'tx'));
  radio(inc, u ? u.cs : '現場', '病人惡化為 OHCA，CPR 中。', { urg: 1 });
}

/** 量一組生命徵象：起始數值加上到目前為止的變化 @param {any} inc @param {any} v0 */
function ptmMeasure(inc, v0) {
  const p = ptmOf(inc);
  return p && v0.hr ? ptmVitals(p, v0) : v0;
}

/** 正在快速惡化、缺人處置的危急病人：建議借車 @param {any} inc */
function ptmUrgent(inc) {
  const p = inc.pm && inc.pm.pt;
  return !!p && !inc.pm.ohca && (inc.ph || 0) >= 1 && ptmLow(p) < 0.45 && ptmLeft(p) < 240;
}
