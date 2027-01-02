// 耗材用在哪裡：病人的醫療耗材與醫院補回、水線報廢與消防衣老化、化災防護衣與穿錯防護報廢的消防衣；結案明細
// 不使用亂數（水線報廢的零頭用案件編號雜湊決定）
'use strict';

/** 每位病人的耗材毛額（萬元）：一件代表現實中同時段的許多件 */
const LG_MED = { std: 1.3, crit: 3, ohca: 5, no: 0.5, gore: 0.5 };
/** 消防衣帽鞋與個人配件的老化攤提：每人每天（萬元）；一套約 6 萬、用 5～7 年，和醫療耗材一樣照遊戲的案件規模加權 */
const LG_AGE = 0.0065;
/** 一條水帶（20 m）的價格 */
const LG_HOSE = 0.6;
/** 化災用品：各級防護衣每人一套（含濾毒罐、內襯手套）、除污劑與吸附材一案 */
const LG_PPE = { A: 1.5, B: 0.6, C: 0.2 };
const LG_DECON = 1;
/** 戰略層的化災案件（沒有逐組著裝紀錄）一案用掉多少 */
const LG_CHEM0 = 2.5;
/** 一套消防衣帽鞋 */
const LG_SET = 6;

/** 各急診補回耗材的比例：默契 35→50%、50→60%、75→70%、100→80% @param {number} [v] */
function lgBackRate(v) {
  const x = v === undefined ? syncVal('er') : v;
  if (x <= 50) return Math.max(0.5, 0.6 - ((50 - x) / 15) * 0.1);
  return Math.min(0.8, 0.6 + ((x - 50) / 25) * 0.1);
}
/** 用掉醫療耗材 @param {number} gross 毛額 @param {number} back 醫院補回的比例 @param {number} n 病人數 */
function lgMed(gross, back, n) {
  const r = lgRow();
  r.pt += n;
  r.gross += gross;
  r.back += gross * back;
  lgTake('med', gross * (1 - back));
}
/** 送到醫院的病人：可以跟醫院換 @param {any} u */
function lgMedHosp(u) {
  if (u.ma || u.vol || !u.hpt) return;
  const inc = HOSP_BRIEF.get(u.hpt);
  if (inc && inc.train) return;
  const o = !!(inc && inc.pm && inc.pm.ohca);
  for (const p of u.hpt) lgMed(p.c ? (o ? LG_MED.ohca : LG_MED.crit) : LG_MED.std, lgBackRate(), 1);
}
/** 沒有送醫的救護案件（拒送、現場宣告死亡、現場終止急救）：全部自付 @param {any} inc */
function lgMedStay(inc) {
  const pm = inc.pm || {};
  if (inc.train || !isEmsCase(inc) || KIND[inc.k].hoax || !(pm.noTx || pm.dead || pm.tor)) return;
  if (onScene(inc).some((/** @type {any} */ u) => isAmb(u) && !u.ma)) lgMed(pm.ohca ? LG_MED.ohca : LG_MED.no, 0, 1);
}

/** 今天的消防衣帽鞋老化：依人數，超出市府補助基準的員額已算在「人事負擔」 */
function lgAging() {
  const H = hrEnsure();
  let n = 0;
  for (const s of H.st) if (s) n += s.staff;
  return Math.min(n, H.base) * LG_AGE;
}
/** 出水中的水線每步累計使用時間 @param {any} inc @param {number} eff @param {number} dt */
function lgHoseStep(inc, eff, dt) {
  // 戰術現場沒有瞄子開著（例如化災待命水線）就不算磨耗
  if (inc.tac && !inc.duty) return;
  inc.lnM = (inc.lnM || 0) + (eff * dt) / 6;
}
/** 這一案報廢幾條水帶：打得久、火勢猛、爆管、坍塌都會增加 @param {any} inc */
function lgHoseN(inc) {
  const B = (inc.tacS && inc.tacS[0]) || inc.tac,
    lv = KIND[inc.k].lv || 0,
    e = (inc.lnM || 0) * 0.015 * (1 + lv * 0.35) + (inc.burstN || 0) + (B && B.cz ? 3 : 0);
  return Math.floor(e + hsh(inc.id, 71));
}

/** 換好化災防護衣：用掉一批 @param {any} inc @param {any} q @param {string} lv */
function lgPpeUse(inc, q, lv) {
  if (q.epa || q.ma || !(lv in LG_PPE)) return;
  const P = inc.lgPpe || (inc.lgPpe = {});
  P[lv] = (P[lv] || 0) + q.n;
}
/** 穿消防衣進入溶劑或腐蝕性液體的污染區：滲進布料，整套報廢 @param {any} inc @param {any} B @param {any} q */
function lgRuinCheck(inc, B, q) {
  if (q.lgRn || q.epa || q.ma || q.ty === 'robot' || !B.chem || B.chem.fuel) return;
  const P = tacCP(B.chem);
  if (P.ph !== 'l' || !(P.cor || B.chem.fl)) return;
  q.lgRn = 1;
  const why = B.chem.n + (P.cor ? '腐蝕' : '滲入') + '布料';
  (inc.lgRn || (inc.lgRn = [])).push({ cs: q.cs, n: q.n, why });
  radio(inc, '安全官', q.cs + ' 穿消防衣進入污染區，' + why + '，出來後 ' + q.n + ' 套衣帽鞋要報廢。');
}

/** 結案：結算水線與化災用品，留下這一案的明細 @param {any} inc */
function lgCaseClose(inc) {
  if (inc.train || !KIND[inc.k]) return;
  lgMedStay(inc);
  /** @type {string[]} */
  const T = [];
  let sum = 0;
  const F = inc.fo;
  if (F && F.a + F.b > 0) {
    sum += F.a + F.b;
    if (F.a > 0) T.push('A 類原液 ' + Math.max(1, Math.round(F.A)) + ' L（' + lgWan(F.a) + '）');
    if (F.b > 0) T.push('B 類原液 ' + Math.round(F.B) + ' L（' + lgWan(F.b) + '）');
  }
  const hn = inc.lnM ? lgHoseN(inc) : 0;
  if (hn) {
    const v = lgTake('fire', hn * LG_HOSE);
    sum += v;
    T.push('報廢水帶 ' + hn + ' 條（' + lgWan(v) + '）');
  }
  const B = inc.tac;
  let v = 0;
  if (inc.lgPpe) {
    const p = ['A', 'B', 'C'].filter((k) => inc.lgPpe[k]);
    for (const k of p) v += inc.lgPpe[k] * LG_PPE[/** @type {'A'} */ (k)];
    T.push('防護衣 ' + p.map((k) => k + ' 級 ' + inc.lgPpe[k] + ' 套').join('、'));
  }
  if (B ? B.chem && !B.chem.fuel && (inc.lgPpe || (B.st && B.st.decon)) : EPA_K(inc.k)) {
    v += B ? LG_DECON : LG_CHEM0;
    T.push(B ? '除污劑與吸附材' : '防護衣、濾毒罐與除污劑');
  }
  for (const r of inc.lgRn || []) {
    v += r.n * LG_SET;
    T.push(r.cs + ' 消防衣帽鞋 ' + r.n + ' 套報廢（穿錯防護，' + r.why + '）');
  }
  if (v) {
    v = lgTake('chem', v);
    sum += v;
    T[T.length - 1] += '（化災用品共 ' + lgWan(v) + '）';
  }
  // 整備用品用完了：這些車回去要花時間整理，晚一點才能再出勤
  const slow = inc.lnM && lgOut('fire') ? 1 : v && lgOut('chem') ? 2 : 0;
  if (slow) for (const u of onScene(inc)) if (!isAmb(u) && !u.ma && !u.vol) u.lgW = slow;
  if (!T.length) return;
  const C = lgEnsure().cases;
  C.unshift({ day: S.day, n: inc.nm || KIND[inc.k].n, a: inc.addr, sum, t: T });
  if (C.length > 8) C.length = 8;
}
/** 回到分隊：整備用品用完時先報停整理 @param {any} u @returns {boolean} 是否報停 */
function lgBackIn(u) {
  const w = u.lgW;
  u.lgW = 0;
  if (!lgOut('fb')) u.fbL = undefined; // 補滿車上的原液
  if (!w) return false;
  u.st = 'oos';
  u.oosT = w === 2 ? 60 : 40;
  u.oosReason = w === 2 ? '除污整備（缺耗材）' : '水帶整備（缺耗材）';
  return true;
}
