// 送到醫院的病人：上車時記下病情，到院後排出院內動線（急救室、電腦斷層、手術室、心導管室、加護病房、觀察床）
// EMOC 看板、急診內部畫面與大地圖都讀 S.hospPt 這一份；動線在到院當下就排定，時間長短用流水號換算，不用亂數
'use strict';

/** 病情類別：危急時的名稱、非危急時的名稱 @type {Record<string, [string, string]>} */
const HOSP_DEPT = {
  ohca: ['OHCA', 'OHCA'],
  rosc: ['OHCA（已恢復心跳）', 'OHCA（已恢復心跳）'],
  trauma: ['重大外傷', '外傷'],
  burn: ['嚴重燒燙傷', '燒燙傷'],
  gyn: ['婦科急刀', '婦科'],
  cvs: ['主動脈急症', '主動脈急症'],
  cath: ['心肌梗塞', '胸痛'],
  stroke: ['腦中風', '腦中風'],
  ob: ['產婦', '產婦'],
  tox: ['中毒', '中毒'],
  hbo: ['高壓氧個案', '高壓氧個案'],
  psy: ['精神急症', '精神個案'],
  '': ['危急內科', '內科個案'],
};
/** 院內位置的名稱 @type {Record<string, string>} */
const HOSP_LOC = {
  resus: '急救室',
  ct: '電腦斷層',
  or: '手術中',
  cath: '心導管處置中',
  icu: '加護病房',
  ed: '急診觀察',
  obs: '留觀區',
};
/** 各級醫院的手術室、心導管室與加護病床數 @type {Record<string, { or: number, cath: number, icu: number }>} */
const HOSP_CAP = {
  heavy: { or: 2, cath: 1, icu: 8 },
  mid: { or: 1, cath: 0, icu: 4 },
  basic: { or: 0, cath: 0, icu: 0 },
  psych: { or: 0, cath: 0, icu: 0 },
};
/** 這項能力是不是重度級 @param {any} meta @param {'ed' | 'stroke' | 'ami' | 'trauma' | 'icu'} k */
const hospAdv = (meta, k) => meta.tier === 'heavy' || (meta.adv || []).includes(k);

/** 某醫院的手術室、心導管室與加護病床數：中度級另有重度級能力的照重度級算 @param {any} meta */
function hospCap(meta) {
  const c = HOSP_CAP[meta.tier],
    h = HOSP_CAP.heavy;
  return {
    or: hospAdv(meta, 'trauma') ? h.or : c.or,
    cath: hospAdv(meta, 'ami') ? h.cath : c.cath,
    icu: hospAdv(meta, 'icu') ? h.icu : c.icu,
  };
}

/** 各種危急病情看的是哪一項能力，其餘看急診 @type {Record<string, 'stroke' | 'ami' | 'trauma'>} */
const HOSP_ADV_DEPT = { stroke: 'stroke', cath: 'ami', cvs: 'ami', trauma: 'trauma', burn: 'trauma' };

/** 這間醫院有沒有收這類危急病人的重度級能力 @param {any} meta @param {string} d 病情類別 */
const hospTakes = (meta, d) => hospAdv(meta, HOSP_ADV_DEPT[d] || 'ed');

/** 軍醫院：附設野戰外科（FRST）庫房，沒有 DMAT，偶爾收部隊自己送來的病人 */
const HOSP_MILITARY = new Set(['陸軍港都總醫院', '國軍左屯總醫院']);

/** 危急個案的院內動線：[位置, 秒]（一天 360 秒，15 秒約一小時） @type {Record<string, Array<[string, number]>>} */
const HOSP_ROUTE = {
  ohca: [['resus', 14]],
  rosc: [['resus', 12], ['icu', 150]], // prettier-ignore
  trauma: [['resus', 9], ['ct', 18], ['or', 45], ['icu', 150]], // prettier-ignore
  burn: [['resus', 11], ['or', 25], ['icu', 150]], // prettier-ignore
  gyn: [['resus', 7], ['or', 30], ['icu', 45]], // prettier-ignore
  cvs: [['resus', 7], ['ct', 18], ['or', 60], ['icu', 170]], // prettier-ignore
  cath: [['resus', 16], ['cath', 24], ['icu', 100]], // prettier-ignore
  stroke: [['resus', 5], ['ct', 18], ['icu', 100]], // prettier-ignore
  ob: [['resus', 5]],
  tox: [['resus', 12], ['icu', 60]], // prettier-ignore
  hbo: [['resus', 10]],
  '': [['resus', 8], ['ed', 22], ['obs', 25]], // prettier-ignore
};

/** 案件的病情類別 @param {any} inc */
function hospDept(inc) {
  const pm = inc.pm || {},
    M = pm.cc !== undefined ? MED[pm.cc] : null;
  if (pm.ohca || pm.ohcaRosc) return pm.ohcaRosc ? 'rosc' : 'ohca';
  return (M && M.team) || KIND[inc.k].team || (KIND[inc.k].psyHosp ? 'psy' : '');
}

/** 心臟相關的主訴：到院後在檢傷做心電圖 */
const HOSP_ECG_TAGS = ['acs', 'arrhythmia', 'svt', 'wct', 'brady', 'avbHigh', 'syncope'];

/** 要不要在檢傷做心電圖 @param {any} inc @param {string} d */
const hospEcg = (inc, d) => {
  if (d) return d === 'cath' ? 1 : 0;
  if (!inc.pm || inc.pm.cc === undefined) return 0;
  const T = emsCaseTags(inc).tags;
  return HOSP_ECG_TAGS.some((t) => T.has(t)) ? 1 : 0;
};

/** 車上是心肌梗塞或胸痛的病人：先在檢傷做心電圖，不直接推進急救室 @param {any} u */
const hospCath = (u) => !!u.hpt && u.hpt.some((/** @type {any} */ p) => p.d === 'cath');

/** 屬於外傷的病情標籤（emsCaseTags） */
const HOSP_SURG_TAGS = ['minorTrauma', 'traumaMajor', 'fracture', 'crush', 'burn'];

/** 到急診要看外傷（1）還是內科（0）：依科別、病情標籤；沒有診斷的救助案件算外傷 @param {any} inc @param {string} d */
function hospZone(inc, d) {
  if (d) return d === 'trauma' || d === 'burn' ? 1 : 0;
  if (!inc.pm || inc.pm.cc === undefined) return KIND[inc.k].cls === '救護' ? 0 : 1;
  const T = emsCaseTags(inc).tags;
  return HOSP_SURG_TAGS.some((t) => T.has(t)) ? 1 : 0;
}

/**
 * 離開現場時記下車上載的病人（u.hpt）。同一救護案件來兩台車時只有第一台載病人，其他的直接返隊（hospSent）
 * @param {any} u @param {any} inc @param {boolean} first @param {any[] | null} [carry] 戰術現場裝載的傷患
 */
function hospBoard(u, inc, first, carry) {
  if (inc.train || !KIND[inc.k]) {
    u.hpt = undefined;
    return;
  }
  const d = hospDept(inc);
  if (carry) {
    const d2 = d || (KIND[inc.k].cls === '火警' ? 'burn' : 'trauma');
    u.hpt = carry.map((p) => ({ d: d2, c: p.sev === 'red' ? 1 : 0, z: hospZone(inc, d2) }));
  } else if (first) {
    const pm = inc.pm || {};
    u.hpt = [{ d, c: isEmsCritical(inc) || pm.als || KIND_SET.needSpecialist.has(inc.k) ? 1 : 0, z: hospZone(inc, d), ecg: hospEcg(inc, d) }]; // prettier-ignore
  } else u.hpt = isEmsCase(inc) ? [] : [{ d, c: 0, z: hospZone(inc, d) }];
  if (u.hpt) HOSP_BRIEF.set(u.hpt, inc);
  // 長背板、SKED 等包裝跟著病人進急診
  if (u.hpt)
    u.hpt.forEach((/** @type {any} */ x, /** @type {number} */ i) => {
      const pk = emsPack(inc, u.id * 7 + 3 + i, u.vstats);
      if (pk) x.pk = pk;
    });
  // 救護案件的親友與戒護員警跟第一位病人同車
  if (u.hpt && u.hpt.length === 1 && first && KIND[inc.k].cls === '救護') Object.assign(u.hpt[0], emsRiders(inc));
}

/** 救護案件的病人已經由別台車送走：這台車不必再跑一趟醫院 @param {any} inc */
const hospSent = (inc) => !inc.train && isEmsCase(inc) && !!(inc.pm && inc.pm.sent);

/** 車上有沒有危急病人；沒有紀錄（演訓、舊存檔）時看舊的專科處置註記 @param {any} u */
const hospCrit = (u) => (u.hpt ? u.hpt.some((/** @type {any} */ p) => p.c) : !!u.hcrit);

/** 車上病情最重的一位（車上要有病人） @param {any} u */
const hospMainPt = (u) => u.hpt.find((/** @type {any} */ p) => p.c) || u.hpt[0];

/** 病人現在在院內哪裡；t0 為到這裡的時刻，i 為第幾站。已離開急診體系則回傳 null @param {any} p */
function hospPtCur(p) {
  let t0 = p.t;
  for (let i = 0; i < p.pl.length; i++) {
    if (S.t < p.pl[i][1]) return { loc: p.pl[i][0], t0, i };
    t0 = p.pl[i][1];
  }
  return null;
}

/** 某醫院目前在院的病人（含位置） @param {number} hi @returns {Array<{ p: any, loc: string, t0: number, i: number }>} */
function hospPts(hi) {
  const out = [];
  for (const p of S.hospPt || []) {
    if (p.h !== hi) continue;
    const c = hospPtCur(p);
    if (c) out.push({ p, ...c });
  }
  return out;
}

/** 到院：為車上的病人排定動線與床位 @param {any} u @param {number} hi @param {number} T 這次交接的秒數 */
function hospAdmit(u, hi, T) {
  if (!u.hpt || !u.hpt.length || hi < 0 || u.trainee) return;
  lgMedHosp(u);
  const L = (S.hospPt = (S.hospPt || []).filter((p) => hospPtCur(p) || hospPtGone(p)));
  for (const p of L) if (p.u === u.id) p.u = null; // 上一趟的病人與這台車脫鉤
  const meta = emocHospMeta(hi, HOSP[hi] && HOSP[hi].n),
    tier = meta.tier,
    cap = hospCap(meta);
  u.hpt.forEach((/** @type {any} */ v, /** @type {number} */ i) => {
    const n = (S.hospPtN = (S.hospPtN || 0) + 1),
      k = 0.85 + 0.35 * hsh(n, 91),
      here = hospPts(hi);
    // 這一床沒有人躺：找最小的空號；急診床內科、外傷分開編
    const z = v.z ? 1 : 0;
    const free = (/** @type {string} */ loc, /** @type {string} */ f) => {
      let i = 0;
      while (here.some((x) => x.loc === loc && x.p[f] === i && (f !== 'e' || x.p.z === z))) i++;
      return i;
    };
    /** @type {Array<[string, number]>} */
    let route = v.d || !z ? [['ed', 38], ['obs', 25]] : [['ed', 55]]; // prettier-ignore
    if (tier === 'psych')
      route = n % 2 ? [['resus', 30], ['ed', 40]] : [['ed', 55]]; // prettier-ignore
    else if (v.c) {
      route = HOSP_ROUTE[v.d] || HOSP_ROUTE[''];
      // 這裡做不了的處置：穩定後轉到重度級醫院
      if (route.some((r) => r[0] in cap && !cap[/** @type {'or'} */ (r[0])])) route = [['resus', 14]];
      // 中風只做得了初評的醫院：照完電腦斷層就轉院
      else if (v.d === 'stroke' && !hospAdv(meta, 'stroke')) route = route.slice(0, 2);
    }
    // 換好床才出發；同車的下一位隔幾秒再推
    const go = Math.floor((S.t + hospHandGo(u, T) + i * 5) * 100) / 100;
    let t = go;
    L.push({
      n,
      h: hi,
      u: u.id,
      cs: u.cs || u.code,
      d: v.d,
      c: v.c,
      z,
      t: S.t,
      b: free('resus', 'b'),
      e: free('ed', 'e'),
      o: free('obs', 'o'),
      ecg: v.ecg,
      ...(v.kin && { kin: v.kin }),
      ...(v.pk && { pk: v.pk }),
      ...(v.cop && { cop: 1 }),
      T,
      go,
      rush: !i && v.c && route[0][0] === 'resus' && !hospCath(u) ? 1 : 0,
      pl: route.map(([loc, s]) => [loc, +(t += s * k).toFixed(1)]),
    });
  });
  if (L.length > 120) L.splice(0, L.length - 120);
}

/** 留觀的病人在哪一區（依床號由一區排起） @param {any} meta @param {any} p */
function hospObsZone(meta, p) {
  const obs = meta.zones.slice(2);
  let n = p.o % obs.reduce((/** @type {number} */ a, /** @type {number} */ b) => a + b, 0),
    i = 0;
  while (n >= obs[i]) n -= obs[i++];
  return 2 + i;
}

/** 病人的顯示名稱 @param {{ d: string, c: number, z?: number }} p */
const hospPtName = (p) => (!p.d && p.z ? (p.c ? '重大外傷' : '外傷') : (HOSP_DEPT[p.d] || HOSP_DEPT[''])[p.c ? 0 : 1]);

/** 病人位置的顯示名稱 @param {string} loc @param {string} tier @param {number} [z] */
const hospLocName = (loc, tier, z) =>
  tier === 'psych'
    ? loc === 'resus'
      ? '保護室'
      : '觀察床'
    : loc === 'ed'
      ? z
        ? '急診外科'
        : '急診內科'
      : HOSP_LOC[loc] || loc;
