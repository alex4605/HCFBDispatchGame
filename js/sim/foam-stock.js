// 泡沫原液：A 類（一般火、CAFS，0.5%）與 B 類（油料與化學火，3%）的用量、車上帶多少、桶裝原液補給
// 現場時間：遊戲 1 秒＝現場 10 秒，所以現場 1 分鐘＝6 模擬秒。不使用亂數
'use strict';

/** 沒開現場圖的案件打泡沫的時間比例，讓原液用量和開現場圖時差不多（用水的比例另見 WAG_STRAT） */
const FOAM_STRAT = 0.2;
/** 混合比 */
const FOAM_MIX = { A: 0.005, B: 0.03 };
/** A 類原液單價（萬元／公升） */
const FOAM_A_P = 0.016;
/**
 * B 類原液：n 名稱、p 單價（萬元／公升）、m 對油料與化學火的壓制倍率上限；car 為依各車配方採購
 * @type {Record<string, { n: string, p?: number, m?: number, d: string }>}
 */
const LG_FOAM = {
  car: { n: '依各車配方', d: '每輛車補它改裝時選的配方' },
  afff: { n: '只買 AFFF', p: 0.014, m: 1, d: '最便宜；抗醇、無氟車也改灌 AFFF，沒有額外壓制力與環保加分' },
  arafff: { n: '最高 AR-AFFF', p: 0.0175, m: 1.25, d: '無氟車改灌 AR-AFFF，沒有環保加分' },
  f3: { n: 'F3 無氟', p: 0.024, m: 9, d: '' },
};
/** 桶裝原液：車上剩不到幾成就通知補給、送到要幾秒、一次每車幾公升 */
const FOAM_DRUM = { low: 0.2, T: 90, L: 300 };

/** 這輛車的 B 類配方等級，受全市採購的種類限制 @param {any} v 車輛數值（vstats 或 vcfg） */
function foamGrade(v) {
  const ks = ['afff', 'arafff', 'f3'],
    own = Math.max(0, ks.indexOf((v && v.foamLiq) || 'afff')),
    G = lgEnsure().foam;
  return ks[G === 'car' ? own : Math.min(own, ks.indexOf(G))];
}
/** 泡沫配方對油料與化學火的壓制倍率 @param {any} v */
const foamChem = (v) => Math.min((v && v.foamChemMult) || 1, LG_FOAM[foamGrade(v)].m || 1);

/** 車上帶幾公升 B 類原液：57 為 600、機場車 1,500；幫浦車的 CAFS 用 A 類，選了 B 類配方才另帶 100 @param {any} u 車輛或戰術小組 */
function foamCap(u) {
  if (u.code === '57') return 600;
  if (u.code === '機') return 1500;
  const v = u.vstats || u.vcfg;
  return v && v.foamSys && v.foamLiq && v.foamLiq !== 'afff' ? 100 : 0;
}
/** 車上還有幾公升 B 類原液 @param {any} u */
const foamLeft = (u) => (u.fbL === undefined ? foamCap(u) : u.fbL);
/** 小組開的車；測試或協力單位沒有對應車輛時用小組本身 @param {any} q */
const foamUnit = (q) => findUnit(q.u) || q;
/** 不是外縣市、義消的車，用量才算我們的帳 @param {any} u */
const foamOurs = (u) => !u.ma && !u.vol;

/**
 * 現在會打出哪一類泡沫：油料火用 B 類，B 類用完或沒帶時 CAFS 仍可打 A 類（對油料效果差很多）；庫存用完回傳 ''
 * @param {any} q 小組 @param {boolean} oil 燒的是油料或易燃液體 @returns {'A'|'B'|''}
 */
function foamKindOf(q, oil) {
  if (oil && foamLeft(foamUnit(q)) > 0) return 'B';
  if (oil && !(q.cafs && q.code !== '機')) return '';
  return lgOut('fa') ? '' : 'A';
}
/** 這輛車現在出的是哪一類泡沫（戰略地圖的水線顏色）；清水回傳空字串 @param {any} inc @param {any} u @returns {'A'|'B'|''} */
function foamOfUnit(inc, u) {
  const B = inc.tac;
  if (B) {
    const q = B.sq.find((/** @type {any} */ x) => x.u === u.id && x.line && x.pf > 0),
      cl = q && tacJetCell(B, q);
    if (cl) return tacFoamK(B, q, cl);
  }
  if (!wagFoamOn(inc)) return '';
  if (KIND_SET.foam.has(inc.k) && inc.k !== 'evfire' && foamLeft(u) > 0) return 'B';
  return u.cafs && u.code !== '機' && !lgOut('fa') ? 'A' : '';
}
/** 一案的原液帳：公升與金額 @param {any} inc @returns {{ A: number, B: number, a: number, b: number }} */
const foamBill = (inc) => inc.fo || (inc.fo = { A: 0, B: 0, a: 0, b: 0 });

/** 打掉 B 類原液 @param {any} inc @param {any} u 車輛 @param {number} L 公升 */
function foamSpendB(inc, u, L) {
  const n = Math.min(L, foamLeft(u)),
    g = foamGrade(u.vstats || u.vcfg),
    O = foamBill(inc);
  if (!(n > 0)) return;
  u.fbL = foamLeft(u) - n;
  O.B += n;
  inc.fbAt = S.t;
  if (g === 'f3') inc.fbEco = 1;
  if (!inc.train && foamOurs(u)) O.b += lgTake('fb', n * (LG_FOAM[g].p || 0));
  if (u.fbL > 0) return;
  radio(
    inc,
    u.cs,
    '車上泡沫原液用完，' + (u.cafs && u.code !== '機' ? '改打 A 類 CAFS，壓不住油面。' : '改打清水，等桶裝原液。'),
  );
}
/** 一條水線打 B 類泡沫 dt 秒 @param {any} inc @param {any} u @param {number} dt @param {number} [k] 相當於幾條線 */
const foamLineB = (inc, u, dt, k = 1) => foamSpendB(inc, u, ((950 * FOAM_MIX.B) / 6) * dt * k);

/**
 * 每步：一般火的 A 類用量跟著用水量走；戰略層的油料火由泡沫車打 B 類；桶裝原液補給
 * @param {any} inc @param {number} use 目前用水（遊戲流量單位） @param {number} eff 出水中的水線數 @param {number} dt
 */
function foamStep(inc, use, eff, dt) {
  const us = onScene(inc).filter((/** @type {any} */ u) => u.st === 'work' && CODE[u.code].cap && u.code !== '61');
  if (eff > 0 && wagFoamOn(inc) && us.length) {
    if (!inc.tac && KIND_SET.foam.has(inc.k) && inc.k !== 'evfire') {
      const fu = us.filter((/** @type {any} */ u) => foamLeft(u) > 0).slice(0, eff);
      for (const u of fu) foamLineB(inc, u, dt * FOAM_STRAT);
    }
    // 用水量 × CAFS 車的比例 × 0.5%；正在打 B 類的那一刻不重複算
    const cn = us.filter((/** @type {any} */ u) => u.cafs && foamOurs(u)).length / us.length;
    if (cn && inc.fbAt !== S.t && !lgOut('fa')) {
      const L = ((use * WS_LPM) / 6) * dt * cn * FOAM_MIX.A * (inc.tac ? 1 : FOAM_STRAT / WAG_STRAT),
        O = foamBill(inc);
      O.A += L;
      if (!inc.train) O.a += lgTake('fa', L * FOAM_A_P);
    }
  }
  if (inc.fo && inc.fo.B > 0) foamDrum(inc, us);
}
/** 桶裝原液：車上快用完時由後勤送一批到現場 @param {any} inc @param {any[]} us */
function foamDrum(inc, us) {
  const low = us.filter((u) => foamCap(u) && foamLeft(u) <= foamCap(u) * FOAM_DRUM.low);
  if (!inc.fbD) {
    if (!low.length || lgOut('fb')) return;
    inc.fbD = S.t + FOAM_DRUM.T;
    radio(inc, '後勤', '車上原液快用完，桶裝原液已送出，約 ' + Math.round(FOAM_DRUM.T / 6) + ' 分鐘到（現場時間）。');
    return;
  }
  if (S.t < inc.fbD) return;
  inc.fbD = 0;
  if (!low.length) return;
  for (const u of low) u.fbL = Math.min(foamCap(u), foamLeft(u) + FOAM_DRUM.L);
  radio(inc, '後勤', '桶裝泡沫原液送到，' + low.map((u) => u.cs).join('、') + '補充完成，可以恢復打泡沫。');
}
