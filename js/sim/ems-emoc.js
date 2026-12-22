// @ts-check
// 緊急救護科 EMOC：各院急診與急救室量能監控（由 ems-proto.js 拆出）
'use strict';

/**
 * 港都市 7 家醫院（6 家急救責任醫院＋1 家精神專科）分級與量能設定（對應 config.js HNAME / HSIZE）
 * - 重度急救責任醫院：2 間急救室（可同時收治 2 名危急／OHCA 個案），具心導管／腦中風／重大創傷／ECPR 量能
 * - 中度急救責任醫院：1 間急救室，具一般急診／中度創傷／中風初評量能
 * - 一般級急救責任醫院：1 間急救室，以一般急診與初級處置為主
 */
const EMOC_HOSP_META = [
  {
    name: '港醫附設醫院',
    tier: 'heavy',
    tierLabel: '重度急救責任醫院',
    tierShort: '重度',
    resusCap: 2,
    edBeds: 36,
    baseLoad: 0.56,
    phase: 0.2,
    caps: ['心導管 PCI', '腦中風', '重大創傷', 'ECPR'],
  },
  {
    name: '大仁醫院',
    tier: 'basic',
    tierLabel: '一般級急救責任醫院',
    tierShort: '一般',
    resusCap: 1,
    edBeds: 12,
    baseLoad: 0.4,
    phase: 1.4,
    caps: ['一般急診', '初級處置'],
  },
  {
    name: '港都榮總',
    tier: 'heavy',
    tierLabel: '重度急救責任醫院',
    tierShort: '重度',
    resusCap: 2,
    edBeds: 40,
    baseLoad: 0.61,
    phase: 2.3,
    caps: ['心導管 PCI', '腦中風', '重大創傷', 'ECPR'],
  },
  {
    name: '小澳醫院',
    tier: 'mid',
    tierLabel: '中度急救責任醫院',
    tierShort: '中度',
    resusCap: 1,
    edBeds: 22,
    baseLoad: 0.48,
    phase: 3.1,
    caps: ['一般急診', '中度創傷', '中風初評'],
  },
  {
    name: '港都長青',
    tier: 'heavy',
    tierLabel: '重度急救責任醫院',
    tierShort: '重度',
    resusCap: 2,
    edBeds: 38,
    baseLoad: 0.58,
    phase: 4.5,
    caps: ['心導管 PCI', '腦中風', '重大創傷', 'ECPR'],
  },
  {
    name: '張綜合醫院',
    tier: 'mid',
    tierLabel: '中度急救責任醫院',
    tierShort: '中度',
    resusCap: 1,
    edBeds: 24,
    baseLoad: 0.5,
    phase: 5.3,
    caps: ['一般急診', '中度創傷', '婦產科'],
  },
  {
    name: '勝旋醫院',
    tier: 'psych',
    tierLabel: '精神專科醫院',
    tierShort: '精神',
    resusCap: 1,
    edBeds: 10,
    baseLoad: 0.42,
    phase: 6.1,
    caps: ['精神急診', '保護室'],
  },
];

/** 依座標找出最接近的醫院索引（供 EMOC 計算各院後送與交接量能，零 rng() 呼叫） */
function emocNearestHospIdx(x, y) {
  if (!HOSP.length) return -1;
  let best = 0;
  let bd = 1e18;
  for (let i = 0; i < HOSP.length; i++) {
    const h = HOSP[i];
    const hp = h.p || [h.x, h.y];
    const d = Math.hypot(hp[0] - x, hp[1] - y);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

/** 依醫院名稱或索引取得 EMOC 醫院基本規格 */
function emocHospMeta(idx, name) {
  if (name) {
    const found = EMOC_HOSP_META.find((m) => m.name === name);
    if (found) return found;
  }
  return EMOC_HOSP_META[idx] || EMOC_HOSP_META[1];
}

/**
 * 計算即時 EMOC 全市醫院急診態勢（純確定性計算，不消耗 rng()，完整維持模擬重現性）
 */
function emocSnapshot() {
  const list = HOSP.length ? HOSP : EMOC_HOSP_META.map((m, i) => ({ n: m.name, x: i * 10, y: 0 }));
  const dayLen = DAY_LEN > 0 ? DAY_LEN : 480;
  const dayFrac = (((S.t % dayLen) + dayLen) % dayLen) / dayLen;
  // 模擬真實急診時段負荷曲線：白天緩升、傍晚至夜間 (17:00~22:30) 壅塞高峰、凌晨低谷
  const diurnal = 0.14 * Math.sin((dayFrac - 0.34) * Math.PI * 2) + 0.06 * Math.sin((dayFrac - 0.72) * Math.PI * 4);
  const sdaySurge = S.sday && S.sday.cur ? 0.14 : 0;

  const inbound = list.map(() => 0);
  const inboundCrit = list.map(() => 0);
  const txCrit = list.map(() => 0);
  const handover = list.map(() => 0);
  const handoverCrit = list.map(() => 0);
  // 現場直接後送的車才計入占床估算；一般送醫途中的車只列入後送數，不提前占床
  const load = list.map(() => 0);

  const incById = new Map();
  for (const inc of S.inc || []) incById.set(inc.id, inc);

  for (const u of S.units || []) {
    if (!isEmsCode(u.code)) continue;
    if ((u.st === 'tx' || u.st === 'hosp') && u.path && u.path.length) {
      const last = u.path[u.path.length - 1];
      const hi = emocNearestHospIdx(last[0], last[1]);
      if (hi >= 0 && hi < list.length) {
        inbound[hi]++;
        const inc = u.inc != null ? incById.get(u.inc) : null,
          crit = inc && (isEmsCritical(inc) || (inc.pm && (inc.pm.ohca || inc.pm.als)));
        if (u.st === 'tx') {
          load[hi] += crit ? 0.13 : 0.07;
          if (crit) txCrit[hi]++;
        }
        if (crit || hospCrit(u)) inboundCrit[hi]++;
      }
    } else if (u.st === 'give' || u.st === 'clean') {
      const hi = emocNearestHospIdx(u.x, u.y);
      if (hi >= 0 && hi < list.length) {
        handover[hi]++;
        load[hi] += 0.05;
        if (u.st === 'give') {
          const inc = u.inc != null ? incById.get(u.inc) : null;
          if (inc && (isEmsCritical(inc) || (inc.pm && (inc.pm.ohca || inc.pm.als)))) {
            load[hi] += 0.06;
            if (!(S.hospPt || []).some((p) => p.u === u.id)) handoverCrit[hi]++;
          }
        }
      }
    }
  }

  let totResusUsed = 0;
  let totResusCap = 0;
  let inboundTot = 0;
  let handoverTot = 0;
  let fullCount = 0;
  let heavyResusUsed = 0;
  let heavyResusCap = 0;

  const hospitals = list.map((h, idx) => {
    const meta = emocHospMeta(idx, h.n);
    const wave = 0.05 * Math.sin(dayFrac * Math.PI * 2 + meta.phase + (S.day || 1) * 0.7);
    const pts = hospPts(idx);
    const at = (/** @type {string} */ loc) => pts.filter((x) => x.loc === loc).length;
    const cap = HOSP_CAP[meta.tier];
    const edRatio = Math.max(0.2, Math.min(1, meta.baseLoad + diurnal + wave + sdaySurge + load[idx]));
    const edPct = Math.round(edRatio * 100);
    const edUsed = Math.min(meta.edBeds, Math.max(1, at('ed'), Math.round(meta.edBeds * edRatio)));

    // 急救室占用：救護車送來、還躺在急救室的病人 + 現場直接後送而預留的床 + 高峰時段自行就醫的急重症
    const liveCrit = at('resus') + txCrit[idx] + handoverCrit[idx];
    const ambientCrit =
      edPct >= 82
        ? 1
        : meta.tier === 'heavy' && edPct >= 66 && (S.day + idx + Math.floor(dayFrac * 6)) % 2 === 0
          ? 1
          : 0;
    const rawResus = liveCrit + ambientCrit;
    const resusUsed = Math.min(meta.resusCap, rawResus);
    const resusOverflow = Math.max(0, rawResus - meta.resusCap);

    let status = 'normal';
    let statusLabel = '正常收治';
    if (resusUsed >= meta.resusCap || edPct >= 92) {
      status = 'full';
      statusLabel = resusUsed >= meta.resusCap ? '急救室滿載' : '滿載通報';
      fullCount++;
    } else if (edPct >= 75 || (meta.resusCap > 1 && resusUsed === meta.resusCap - 1 && edPct >= 64)) {
      status = 'busy';
      statusLabel = '急診壅塞';
    }

    totResusUsed += resusUsed;
    totResusCap += meta.resusCap;
    if (meta.tier === 'heavy') {
      heavyResusUsed += resusUsed;
      heavyResusCap += meta.resusCap;
    }
    inboundTot += inbound[idx];
    handoverTot += handover[idx];

    return {
      idx,
      name: h.n || meta.name,
      tier: meta.tier,
      tierLabel: meta.tierLabel,
      tierShort: meta.tierShort,
      resusCap: meta.resusCap,
      resusUsed,
      resusAvail: Math.max(0, meta.resusCap - resusUsed),
      resusOverflow,
      edBeds: meta.edBeds,
      edUsed,
      edPct,
      inbound: inbound[idx],
      inboundCrit: inboundCrit[idx],
      handover: handover[idx],
      ct: at('ct'),
      or: at('or'),
      orCap: cap.or,
      cath: at('cath'),
      cathCap: cap.cath,
      icu: at('icu'),
      icuCap: cap.icu,
      pts,
      caps: meta.caps,
      status,
      statusLabel,
    };
  });

  return {
    hospitals,
    totResusUsed,
    totResusCap,
    heavyResusUsed,
    heavyResusCap,
    inboundTot,
    handoverTot,
    fullCount,
  };
}
