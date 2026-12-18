// ═══════════════════════════════════════════════════════════════
// 救護評鑑「追蹤後續」：玩家標記個案，1～2 日後回報到院後的結果（出院、神經預後、死亡等）
// 結果由案件 id 雜湊決定（不消耗 rng()），讓處置品質與預後連在一起，作為學習回饋
// ═══════════════════════════════════════════════════════════════

/** 同時追蹤上限 */
const EMS_FU_MAX = 6;

/** 評等對預後的基礎影響 */
const EMS_FU_GRADE = { exc: 0.12, good: 0.06, norm: 0, def: -0.12, liab: -0.25 };

function emsFuEnsure() {
  if (!S.emsFu || typeof S.emsFu !== 'object') S.emsFu = { q: [], log: [], done: 0 };
  if (!Array.isArray(S.emsFu.q)) S.emsFu.q = [];
  if (!Array.isArray(S.emsFu.log)) S.emsFu.log = [];
  return S.emsFu;
}

/** @param {number} id */
function emsFuRec(id) {
  const ev = emsEvalEnsure();
  return ev.log.find((r) => r && r.id === id) || null;
}

/** 本紀錄可否追蹤（未分流、有到院、資料足夠） */
function emsFuCan(r) {
  return !!(r && r.ok && !r.diverted && r.hosp && Array.isArray(r.tags) && !r.fu);
}

/** 標記追蹤：1～2 日後回報 */
function emsFuAdd(id) {
  const F = emsFuEnsure();
  const r = emsFuRec(id);
  if (!emsFuCan(r)) return '此紀錄無法追蹤（分流、未送醫或已追蹤）';
  if (F.q.some((x) => x.id === id)) return '已在追蹤中';
  if (F.q.length >= EMS_FU_MAX) return '同時最多追蹤 ' + EMS_FU_MAX + ' 案';
  const due = (S.day || 1) + 1 + (emsIdHash(id, 77) < 0.5 ? 0 : 1);
  // 存一份案件摘要：評鑑清單只留最近 80 件，追蹤期間可能被擠掉
  F.q.push({ id, due, r: Object.assign({}, r) });
  r.fuDue = due;
  return '已追蹤「' + r.name + '」，Day ' + due + ' 回報後續';
}

/** 取消追蹤 */
function emsFuDel(id) {
  const F = emsFuEnsure();
  F.q = F.q.filter((x) => x.id !== id);
  const r = emsFuRec(id);
  if (r) delete r.fuDue;
}

/** 依標籤找主要病類 */
function emsFuCat(r) {
  const t = r.tags || [];
  if (r.ohca) return 'ohca';
  if (t.includes('acs') || t.includes('wellens')) return 'acs';
  if (t.includes('stroke')) return 'stroke';
  if (['hemorrhage', 'traumaMajor', 'chestShock', 'medBleed', 'pph', 'snHemo', 'crush'].some((x) => t.includes(x)))
    return 'trauma';
  if (t.includes('burn')) return 'burn';
  if (t.some((x) => /^fracture|^openFx/.test(x))) return 'fx';
  if (t.includes('agitation') || t.includes('withdrawal')) return 'psych';
  // 依標籤分類（crit、age 只是嚴重度／族群標記，不代表病類）
  const cats = t.filter((x) => x !== 'crit' && x !== 'age').map((x) => EMS_TAG_CAT[x]);
  if (cats.includes('trauma')) return 'fx';
  const c = cats.find((x) => x === 'resp' || x === 'cardiac' || x === 'neuro');
  if (c) return c;
  return (r.lv || 0) >= 1 || r.crit ? 'crit' : 'minor';
}

/**
 * 依紀錄推算後續結果（同一案件結果固定）
 * @returns {{ txt: string, good: 0 | 1 | 2, why: string }} good：0 不良、1 部分恢復、2 良好
 */
function emsFuOutcome(r) {
  const h = emsIdHash(r.id, 91);
  const g = EMS_FU_GRADE[r.grade] || 0;
  const ids = r.ids || [];
  const err = r.err ? r.err.sev || 0 : 0;
  const cat = emsFuCat(r);
  const d = 2 + Math.floor(emsIdHash(r.id, 92) * 8);
  if (cat === 'ohca') {
    if (!r.rosc) return { txt: '到院後持續急救無效，急診宣告死亡', good: 0, why: '到院前未恢復自發循環' };
    let p = (r.sv || 0.3) * 0.9 + g * 0.6;
    if (r.htFix) p += 0.15;
    if (ids.includes('ecpr')) p += 0.1;
    if (ids.includes('ttm') || ids.includes('norepi')) p += 0.06;
    if (h < Math.max(0.05, 1 - p - 0.25))
      return { txt: '加護病房第 ' + d + ' 天多重器官衰竭死亡', good: 0, why: '缺氧時間長、復甦後照護不足' };
    if (h < 1 - p)
      return {
        txt: '存活出院，神經預後 CPC 3（需長期照護）',
        good: 1,
        why: r.htFix ? '可逆病因已處理，但腦缺氧時間偏長' : '自發循環恢復，但腦缺氧時間偏長',
      };
    return {
      txt: '住院 ' + (d + 7) + ' 天後存活出院，神經預後 CPC 1（可回歸生活）',
      good: 2,
      why: r.htFix ? '早期找出並處理可逆病因' : '早期去顫與高品質 CPR',
    };
  }
  const base = {
    acs: 0.7,
    stroke: 0.55,
    trauma: 0.65,
    burn: 0.7,
    fx: 0.9,
    psych: 0.9,
    resp: 0.8,
    cardiac: 0.78,
    neuro: 0.8,
    crit: 0.78,
    minor: 0.97,
  }[cat];
  const p = Math.max(0.05, Math.min(0.98, base + g + Math.min(0.1, ids.length * 0.03) - err * 0.08));
  const ok = h < p;
  const part = !ok && h < p + (1 - p) * 0.6;
  const why = ok
    ? ids.length
      ? '現場處置（' + (r.orders || []).slice(0, 2).join('、') + '）爭取到時間'
      : r.grade === 'exc' || r.grade === 'good'
        ? '到場迅速、送醫及時'
        : '病況本身不重'
    : err
      ? '現場處置失誤：' + (r.err ? r.err.name : '')
      : r.grade === 'def' || r.grade === 'liab'
        ? '時效或處置有缺失'
        : '病況本身嚴重';
  /** @type {Record<string, [string, string, string]>} 良好／部分／不良 */
  const T = {
    acs: [
      '心導管打通阻塞血管，住院 ' + d + ' 天出院',
      '心導管後心臟功能下降，需心臟復健',
      '心因性休克，加護病房治療中死亡',
    ],
    stroke: [
      '急性治療後肢體無力明顯改善，' + (d + 5) + ' 天出院（mRS 1）',
      '轉復健病房，仍有單側無力（mRS 3）',
      '大範圍腦梗塞，重度失能（mRS 5）',
    ],
    trauma: ['手術止血順利，住院 ' + (d + 3) + ' 天出院', '多次手術後轉普通病房，需長期復健', '失血性休克，手術中不治'],
    burn: [
      '燒燙傷中心清創植皮，' + (d + 10) + ' 天出院',
      '多次植皮手術，關節攣縮需復健',
      '大面積燒傷併敗血症，加護病房治療中死亡',
    ],
    fx: ['骨折復位固定，住院 ' + d + ' 天出院', '手術後傷口感染，延長住院', '合併內出血未及早發現，轉加護病房'],
    psych: ['急診評估後轉精神科門診追蹤', '強制住院治療', '再次發作，家屬再度報案'],
    resp: ['急診治療後呼吸改善，' + d + ' 天出院', '插管住加護病房 ' + d + ' 天後拔管', '呼吸衰竭，加護病房治療中死亡'],
    cardiac: [
      '心律穩定後出院，門診追蹤',
      '住院調整藥物 ' + (d + 3) + ' 天，心臟功能下降',
      '病況惡化，加護病房治療中死亡',
    ],
    neuro: ['意識恢復，' + d + ' 天出院', '意識部分恢復，轉呼吸照護病房', '意識未恢復，家屬簽署 DNR'],
    crit: ['急診處置後住院 ' + d + ' 天出院', '住院期間併發症，延長住院', '病況惡化，住院中死亡'],
    minor: ['急診處置後當日離院', '急診留觀一晚後離院', '急診留觀後轉住院'],
  };
  const row = T[cat] || T.crit;
  if (ok) return { txt: row[0], good: 2, why };
  if (part || cat === 'minor') return { txt: row[1], good: 1, why };
  return { txt: row[2], good: 0, why };
}

/** 預後顏色：良好綠、部分恢復黃、不良紅 */
const emsFuColor = (good) => (good === 2 ? 'var(--grn)' : good === 1 ? 'var(--amb)' : 'var(--red)');

/** 每日：到期的追蹤回報結果 */
function emsFuDaily() {
  if (!S.emsFu || !S.emsFu.q || !S.emsFu.q.length) return;
  const F = emsFuEnsure();
  const day = S.day || 1;
  const keep = [];
  for (const x of F.q) {
    if (x.due > day) {
      keep.push(x);
      continue;
    }
    const live = emsFuRec(x.id);
    const r = live || x.r;
    if (!r) continue;
    const o = emsFuOutcome(r);
    const fu = { day, txt: o.txt, good: o.good, why: o.why };
    if (live) {
      live.fu = fu;
      delete live.fuDue;
    }
    F.log.unshift({ id: x.id, name: r.name, day0: r.day, grade: r.grade, fu });
    if (F.log.length > 12) F.log.length = 12;
    F.done++;
    if (typeof uiToast === 'function')
      uiToast('個案追蹤：' + r.name, o.txt, o.good === 2 ? 'ok' : o.good === 1 ? 'info' : 'warn');
  }
  F.q = keep;
}
