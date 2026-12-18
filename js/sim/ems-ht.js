// ═══════════════════════════════════════════════════════════════
// 5H5T 病因：多數 OHCA 為心因性、現場分不出來；少數有線索可「疑似」某個可逆病因，才有對應藥物可給
// 全部零 rng()（依案號雜湊），不改變其他亂數序列；由 ems-ohca.js 與 ems-proto.js 呼叫
// ═══════════════════════════════════════════════════════════════
'use strict';

/**
 * 病因規格：p 內科成人 OHCA 的發生比例、clue 有現場線索的機率、tags 疑似後加上的病況標籤、
 * fix 能處理此病因的醫囑（給到就算對因處置）、rev 可逆（沒處理 ROSC 偏低、不宜 TOR）
 * @type {Record<string, {n: string, p: number, clue: number, tags: string[], fix: string[], rev: boolean, txt: string}>}
 */
const EMS_OHCA_HT = {
  cardiac: { n: '心因性', p: 0.7, clue: 0, tags: [], fix: [], rev: false, txt: '' },
  hyperk: {
    n: '高血鉀',
    p: 0.07,
    clue: 0.65,
    tags: ['hyperk'],
    fix: ['calcium_gluconate', 'sodium_bicarb', 'ri_d50w'],
    rev: true,
    txt: '家屬說患者在洗腎、今天沒去，左手有動靜脈廔管',
  },
  ccb: {
    n: '鈣離子阻斷劑中毒',
    p: 0.025,
    clue: 0.5,
    tags: ['ccbOd'],
    fix: ['calcium_gluconate', 'ri_d50w'],
    rev: true,
    txt: '床邊散落整排降血壓藥（鈣離子阻斷劑）空藥殼',
  },
  bb: {
    n: '乙型阻斷劑中毒',
    p: 0.015,
    clue: 0.5,
    tags: ['bbOd'],
    fix: ['glucagon', 'calcium_gluconate'],
    rev: true,
    txt: '床邊有乙型阻斷劑空藥袋，家屬說他最近情緒很差',
  },
  opioid: {
    n: '鴉片類中毒',
    p: 0.02,
    clue: 0.55,
    tags: ['opioid'],
    fix: ['naloxone'],
    rev: true,
    txt: '身旁有針筒與藥包，瞳孔針狀',
  },
  hypogly: {
    n: '低血糖',
    p: 0.03,
    clue: 0.5,
    tags: ['hypogly'],
    fix: ['d50w_gluc'],
    rev: true,
    txt: '家屬說他有打胰島素，今天都沒吃東西',
  },
  bleed: {
    n: '低血容（消化道出血）',
    p: 0.04,
    clue: 0.7,
    tags: ['medBleed'],
    fix: ['ltowb'],
    rev: true,
    txt: '地上有大量咖啡色嘔吐物，褲子沾滿黑便',
  },
  pe: {
    n: '肺栓塞',
    p: 0.04,
    clue: 0.35,
    tags: [],
    fix: ['ecpr'],
    rev: false,
    txt: '上週剛開完骨科手術，這幾天一直喘、小腿腫',
  },
  hypoxia: {
    n: '缺氧',
    p: 0.055,
    clue: 0.9,
    tags: [],
    fix: [],
    rev: false,
    txt: '被發現時嘴唇發紫，家屬說他先前喘得很厲害',
  },
  trauma: { n: '創傷（低血容／張力性氣胸）', p: 0, clue: 1, tags: [], fix: [], rev: false, txt: '' },
};

/** 決定本案真實病因（玩家看不到，只能從線索推測） */
function emsOhcaPickCause(inc, imp, kid) {
  if (inc.k === 'traumaohca' || /創傷|外傷|墜落|車禍/.test(imp)) return 'trauma';
  if (/溺|縊|上吊|噎|異物/.test(imp) || kid) return 'hypoxia';
  let h = emsIdHash(inc.id, 71);
  for (const k in EMS_OHCA_HT) {
    h -= EMS_OHCA_HT[k].p;
    if (h < 0) return k;
  }
  return 'cardiac';
}

/** 本案病因規格（未初始化視為心因性） */
function emsOhcaCause(inc) {
  const k = (inc && inc.pm && inc.pm.ohcaHT) || 'cardiac';
  return Object.assign({ k }, EMS_OHCA_HT[k] || EMS_OHCA_HT.cardiac);
}

/**
 * 救護人員接手時判斷病因（只判一次）：有線索才可能「疑似」；EMT-P 能力越高越容易想到。
 * 沒線索時：POCT 驗出血鉀、血糖機驗出低血糖、POCUS 看到右心擴大或腹腔積液。
 * @param {Incident} inc @param {Unit[]} emsList
 */
function emsOhcaCauseCheck(inc, emsList) {
  const pm = inc.pm;
  if (!pm || pm.ohcaCauseChk || !pm.ohcaHT) return;
  pm.ohcaCauseChk = 1;
  const c = emsOhcaCause(inc);
  if (c.k === 'cardiac' || c.k === 'trauma') return;
  const als = emsList.some((u) => u.tp);
  const skill = typeof emsSkillEnsure === 'function' ? emsSkillEnsure().skill : 50;
  const clue = emsIdHash(inc.id, 72) < c.clue;
  const h = emsIdHash(inc.id, 73);
  let how = '';
  if (clue && h < (als ? 0.5 + skill / 200 : 0.35)) how = c.txt;
  else if (als && c.k === 'hyperk' && emsProtoHas('poct')) how = 'POCT 血鉀 8.' + Math.floor(h * 9);
  else if (c.k === 'hypogly' && h < 0.85) how = '血糖機測得 32 mg/dL';
  else if (als && (c.k === 'pe' || c.k === 'bleed') && emsProtoHas('rush_pocus'))
    how = c.k === 'pe' ? 'POCUS 右心室明顯擴大' : 'POCUS 腹腔大量積液';
  if (!how) return;
  pm.ohcaCauseSeen = 1;
  const cs = (emsList[0] && emsList[0].cs) || '現場';
  radio(inc, cs, '研判疑似' + c.n + '：' + how + '。');
}

/** 已疑似病因時加上的病況標籤 */
function emsOhcaCauseTags(inc) {
  const pm = inc && inc.pm;
  return pm && pm.ohcaCauseSeen ? emsOhcaCause(inc).tags : [];
}

/** 本案是否已針對疑似的可逆病因給藥 @param {string[]} ids 已套用醫囑 */
function emsOhcaCauseFixed(inc, ids) {
  const c = emsOhcaCause(inc);
  return !!(inc.pm && inc.pm.ohcaCauseSeen && c.fix.some((id) => ids.includes(id)));
}
