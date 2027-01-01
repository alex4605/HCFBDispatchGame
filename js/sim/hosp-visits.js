// 不經過 119 的急診病人：自己走進來的、民間救護車轉院來的，以及軍醫院偶爾由部隊救護車送來的
// 誰、什麼時候來、睡哪一床、待多久都由時刻與雜湊推算，不存狀態、不用亂數；派遣台看不到，躺上床才算進 EMOC 的占床
'use strict';

/** 到院後各步驟的時刻（秒）：到檢傷台、離開檢傷台、躺上床；車子送來的另有組員回到車上、開走 */
const HOSP_VISIT_T = {
  walk: { tri: 11, go: 17, bed: 38, back: 38, end: 38 },
  car: { tri: 15, go: 20, bed: 41, back: 63, end: 67 },
};
/** 躺在急診床上的時間（秒，15 秒約一小時） */
const HOSP_VISIT_STAY = [45, 85];
/** 平均占掉急診床的比例；這部分本來就算在平常的占床率裡，所以只加減「現在比平均多或少幾人」 */
const HOSP_VISIT_FILL = 0.08;
/** 離開急診的動畫最長播多久（秒） */
const HOSP_GONE_T = 55;

/** 平均同時有幾位這種病人躺在急診 @param {any} meta */
const hospVisitAvg = (meta) => meta.edBeds * HOSP_VISIT_FILL;

/**
 * 這間醫院現在看得到的自行到院病人（含正要進門與剛離床的）
 * @param {number} hi @param {any} meta
 * @returns {Array<{ n: number, vis: 'walk' | 'xfer' | 'mil', z: number, e: number, c: number, t0: number, tb: number, te: number, out: 'home' | 'ward' }>}
 */
function hospVisits(hi, meta) {
  const stay = (HOSP_VISIT_STAY[0] + HOSP_VISIT_STAY[1]) / 2,
    per = stay / hospVisitAvg(meta),
    life = HOSP_VISIT_T.car.bed + HOSP_VISIT_STAY[1],
    psy = meta.tier === 'psych',
    /** @type {any[]} */
    out = [];
  for (let i = Math.floor((S.t - life - HOSP_GONE_T) / per) - 1; i <= S.t / per + 1; i++) {
    const n = i + 4096,
      h = (/** @type {number} */ k) => hsh(n * 17 + hi * 5, k),
      t0 = (i + hsh(hi + 1, 70) + h(71) * 0.5) * per;
    if (S.t < t0) continue;
    const r = h(72),
      mil = HOSP_MILITARY.has(meta.name) && r < 0.02,
      vis = mil ? 'mil' : r < 0.1 ? 'xfer' : 'walk',
      tb = t0 + HOSP_VISIT_T[vis === 'walk' ? 'walk' : 'car'].bed,
      te = tb + HOSP_VISIT_STAY[0] + h(73) * (HOSP_VISIT_STAY[1] - HOSP_VISIT_STAY[0]);
    if (S.t > te + HOSP_GONE_T) continue;
    // 從這一區最後面的床往前排，同時在院的人不會排到同一張；119 送來的從最前面排
    const z = !psy && h(74) < 0.4 ? 1 : 0,
      cap = meta.zones[z ? 0 : 1],
      e = cap - 1 - (n % Math.min(cap, Math.ceil(life / per) + 1)),
      stayIn = h(75) < (vis === 'walk' ? 0.22 : 0.75);
    out.push({ n: (n * 7 + hi * 131) % 9973, vis, z, e, c: 0, t0, tb, te, out: stayIn ? 'ward' : 'home' });
  }
  return out;
}

/** 其中已經躺在急診床上的，格式同 hospPts @param {number} hi @param {any} meta */
const hospVisitBeds = (hi, meta) =>
  hospVisits(hi, meta)
    .filter((v) => S.t >= v.tb && S.t < v.te)
    .map((p) => ({ p, loc: 'ed', t0: p.tb, i: 0 }));

/**
 * 119 送來的病人療程結束後怎麼離開急診體系：home 領藥回家、ward 推去病房、xfer 轉到別家醫院；還沒結束或早就走了回傳 null
 * @param {any} p @returns {{ how: 'home' | 'ward' | 'xfer', t0: number, loc: string } | null}
 */
function hospPtGone(p) {
  const [loc, t0] = p.pl[p.pl.length - 1];
  if (S.t < t0 || S.t > t0 + HOSP_GONE_T) return null;
  if (loc === 'ed' || loc === 'obs') return { how: hsh(p.n, 76) < 0.65 ? 'home' : 'ward', t0, loc };
  // 這裡做不了後續處置的，在急救室穩定或照完電腦斷層後就轉走
  const cap = hospCap(emocHospMeta(p.h, HOSP[p.h] && HOSP[p.h].n)),
    go = loc === 'ct' || (loc === 'resus' && p.c && (HOSP_ROUTE[p.d] || []).some((r) => r[0] in cap && !cap[/** @type {'or'} */ (r[0])])); // prettier-ignore
  return { how: go ? 'xfer' : 'ward', t0, loc };
}
