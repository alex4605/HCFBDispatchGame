// @ts-check
// 救護案件五等品質評價（到場時效、處置、OHCA 救活度）
'use strict';

// ═══════════════════════════════════════════════════════════════
// 救護案件五等品質評價系統（優秀 · 良好 · 普通 · 缺失 · 國賠）
// ═══════════════════════════════════════════════════════════════

const EMS_EVAL_TIERS = [
  { key: 'exc', label: '優秀', color: '#5dcaa5', min: 86, desc: '處置精準迅速，符合高標準到院前醫療品質' },
  { key: 'good', label: '良好', color: '#7db3e8', min: 70, desc: '處置完善合規，病患獲得適切照護' },
  { key: 'norm', label: '普通', color: '#9d9a92', min: 52, desc: '完成基本救護流程，尚有精進空間' },
  { key: 'def', label: '缺失', color: '#e9a13b', min: 30, desc: '時效、人力編配或處置流程出現明顯疏漏' },
  { key: 'liab', label: '國賠', color: '#e2564f', min: 0, desc: '重大延誤或危急處置失當，面臨國家賠償與究責風險' },
];

/** 確保 S.emsEval 結構存在（自動隨存檔持久化） */
function emsEvalEnsure() {
  if (!S.emsEval || typeof S.emsEval !== 'object') {
    S.emsEval = {
      counts: { exc: 0, good: 0, norm: 0, def: 0, liab: 0 },
      log: [],
    };
  }
  if (!S.emsEval.counts) S.emsEval.counts = { exc: 0, good: 0, norm: 0, def: 0, liab: 0 };
  for (const t of EMS_EVAL_TIERS) {
    if (typeof S.emsEval.counts[t.key] !== 'number') S.emsEval.counts[t.key] = 0;
  }
  if (!Array.isArray(S.emsEval.log)) S.emsEval.log = [];
  return S.emsEval;
}

/** 首車到場時間標準（秒）：[很快, 快, 尚可, 過慢, 很快加分, 快加分, 尚可加分, 過慢扣分] */
const EMS_ARR_STD = [20, 30, 45, 57, 10, 7, 3, -5];
const EMS_ARR_CRIT = [18, 28, 40, 50, 10, 6, 2, -8];

/** 依評等代號取得規格 */
function emsEvalTierOf(key) {
  return EMS_EVAL_TIERS.find((t) => t.key === key) || EMS_EVAL_TIERS[2];
}

/** 依分數對映五等品質評價 */
function emsEvalTierFromScore(score) {
  for (const t of EMS_EVAL_TIERS) {
    if (score >= t.min) return t;
  }
  return EMS_EVAL_TIERS[EMS_EVAL_TIERS.length - 1];
}

/**
 * 評估單一救護案件並寫入五等評價紀錄（優秀／良好／普通／缺失／國賠）
 * 預留可擴充欄位（score, factors, orders, missingEquip, hosp, rosc, diverted）供後續醫療紀錄深度稽核使用
 * @param {Incident} inc
 * @param {number | boolean} ok
 * @param {{ diverted?: boolean }} [opt]
 */
function emsEvaluateCase(inc, ok, opt) {
  if (!inc || inc.train) return null;
  const Kd = KIND[inc.k];
  const isEms = (Kd && Kd.cls === '救護') || (inc.pm && (inc.pm.cc !== undefined || inc.pm.ohca));
  if (!isEms || (Kd && Kd.prank)) return null;
  if (inc.emsRating) return inc.emsRating;

  const opts = opt || {};
  const isOhca = !!(inc.pm && inc.pm.ohca);
  const isCrit = isEmsCritical(inc) || isOhca || !!(inc.pm && inc.pm.als);
  const needAls = isOhca || !!(inc.pm && inc.pm.als) || (inc.need || []).some((g) => g.als);
  const units = onScene(inc);
  const hasAls = units.some((u) => isEmsUnit(u) && u.tp);
  const applied = emsAppliedOrders(inc, units);

  let hospName = '';
  {
    const hf = hospFor(inc.ax, inc.ay, inc);
    if (hf && hf.h) hospName = hf.h.n;
  }
  if (inc.pm && inc.pm.noTx) hospName = '免送醫（簽署拒送）';

  /** @type {string[]} */
  const factors = [];
  /** @type {string[]} 可以改善的原因（EMS_WK_CAUSE 的鍵），供每週救護品質檢討統計 */
  const cz = [];
  let score = 64;
  /** @type {{ id: string, name: string, sev: number, near?: number } | null} */
  let err = null;

  if (opts.diverted) {
    score = 84;
    factors.push('分流護理師正確衛教分流，節省救護車資源');
    if (inc.max > 0 && inc.left / inc.max >= 0.55) {
      score += 6;
      factors.push('受理分流即時');
    }
    hospName = '衛教自行就醫';
  } else if (!ok) {
    if (isOhca) {
      score = 10;
      factors.push('OHCA 案件逾時未完成搶救，構成重大國家賠償風險');
    } else if (isCrit) {
      score = 18;
      factors.push('危急救護個案延誤逾時，面臨國家賠償與督察究責');
    } else if (!inc.rev) {
      score = 24;
      factors.push('未派車到場即逾時，重大勤務疏失');
    } else {
      score = 38;
      factors.push('一般救護案件逾時，處置時效缺失');
    }
  } else {
    // 時效：看首車到場時間（危急個案標準較嚴），接近時限才結案另扣分
    const rem = inc.max > 0 ? inc.left / inc.max : 0.4;
    const arr = inc.tArr && inc.tArr >= inc.t0 ? inc.tArr - inc.t0 : 0;
    const T = isCrit ? EMS_ARR_CRIT : EMS_ARR_STD;
    if (arr > 0) {
      const pts = arr <= T[0] ? T[4] : arr <= T[1] ? T[5] : arr <= T[2] ? T[6] : arr > T[3] ? T[7] : 0;
      score += pts;
      if (pts < 0) cz.push('late');
      factors.push(
        (isCrit ? '危急個案' : '') +
          (pts >= T[5] ? '到場迅速' : pts > 0 ? '到場時效尚可' : pts < 0 ? '到場偏慢' : '到場時效普通') +
          '（首車 ' +
          Math.round(arr) +
          ' 秒）',
      );
    }
    if (lgOut('med')) {
      score -= 4;
      factors.push('醫療耗材用完，只能用替代品處置');
    }
    if (rem < 0.1) {
      score -= 10;
      factors.push('接近時限結案，反應偏慢');
    }

    if (needAls) {
      if (hasAls) {
        score += 8;
        factors.push('EMT-P 到場執行高級救命術');
      } else {
        score -= 14;
        cz.push('noAls');
        factors.push('危急案缺乏 EMT-P 支援');
      }
    }

    if (isOhca) {
      // 救活度（ems-ohca.js）：依目擊、心律、壓胸時間分級，評鑑看的是「該救的有沒有救、救不回的有沒有正確處理」
      const g = emsOhcaGrade(inc);
      if (inc.dai === 'cpr' && inc.daiRef) factors.push('已啟動 DA-CPR，但報案人不敢或無法壓胸');
      else if (inc.dai === 'cpr') {
        score += 8;
        factors.push('線上 DA-CPR 指導得宜');
      }
      if (inc.pio === 2) {
        score += inc.pioAed ? 8 : 6;
        factors.push(inc.pioAed ? 'CPR志願者帶 AED 提前介入' : 'CPR志願者提前接手 CPR');
      }
      if (inc.pm.ohcaRosc) {
        const add = g.k === 'high' ? 12 : g.k === 'mid' ? 16 : 20;
        score += add;
        factors.push(
          '病患成功恢復自發性循環（ROSC）' + (g.k === 'low' || g.k === 'futile' ? '，救回救活度' + g.n + '的個案' : ''),
        );
      } else if (inc.pm.tor) {
        score += 6;
        factors.push('救活度' + g.n + '（未目擊或久未壓胸、不可電擊），依 TOR 規則現場終止急救，救護車提早回勤');
      } else if (g.k === 'high') {
        factors.push('救活度高（目擊、可電擊、旁人立即壓胸）的 OHCA 未能救回，須個案檢討');
      } else if (g.k === 'mid') {
        factors.push('救活度中等的 OHCA 未能救回');
      } else if (g.k === 'futile' || g.k === 'low') {
        factors.push('救活度' + g.n + '（未目擊或久未壓胸、不可電擊），未救回不列缺失');
      }
      if (inc.pm.ohcaCauseSeen) {
        const c = emsOhcaCause(inc);
        if (inc.pm.ohcaCauseFix) {
          score += 6;
          factors.push('找出可逆病因（疑似' + c.n + '）並對因給藥');
        } else if (c.rev) factors.push('研判疑似' + c.n + '，但未核定對應藥物，無法對因處置');
      }
      if (inc.dc === DOC_ST.here && (g.k === 'high' || g.k === 'mid')) {
        score += 3;
        factors.push('Doctor Car 投入救活度' + g.n + '的個案');
      }
      if (inc.pm.ohcaEcpr && inc.pm.ohcaRosc) {
        score += 6;
        factors.push('ECPR 選案正確（目擊、可電擊、旁人立即壓胸），葉克膜接上後恢復循環');
      }
      if (inc.dai !== 'cpr' && inc.pio !== 2 && !inc.pm.ptmArr) {
        score -= 22;
        cz.push('noCpr');
        factors.push('OHCA 未實施 DA-CPR 且無CPR志願者介入，延誤黃金時間');
      }
    }

    // 對症套用預立醫囑：依病況等級給分（不因開出醫囑數量灌分）
    if (applied.orders.length) {
      score += applied.lv >= 2 ? 8 : applied.lv >= 1 ? 6 : 3;
      factors.push('對症套用預立醫囑：' + applied.orders.slice(0, 3).join('、'));
    }
    if (applied.doc) {
      score += 3;
      factors.push(
        '醫師到場（' +
          (inc.msu === DOC_ST.here ? '行動中風救護車' : inc.dc === DOC_ST.here ? 'Doctor Car' : '特搜醫療組') +
          '）直接授權處置' +
          (applied.docFix ? '，並在現場更正初判' : ''),
      );
    }
    if (applied.noDoc && applied.noDoc.length)
      factors.push('須醫師或 MSU 到場才能執行：' + applied.noDoc.slice(0, 2).join('、'));
    if (applied.olmc && applied.olmc.length)
      factors.push('線上醫療指導：EMT-P 電話請示醫師後執行「' + applied.olmc.slice(0, 2).join('、') + '」，處置較慢');
    if (applied.noMedic && applied.noMedic.length) {
      factors.push('已核定「' + applied.noMedic[0] + '」但現場無 EMT-P，依規定不得執行');
    }
    if (applied.missingEquip && applied.missingEquip.length) {
      const m0 = applied.missingEquip[0];
      cz.push('gear');
      factors.push('已核定「' + m0.name + '」但到場救護車未裝配「' + m0.equip + '」未能啟動');
    }
    score += emsGearScore(applied.gear, factors);
    // 品質加成：僅計本案實際發揮的訓練與醫囑節點
    if (applied.qual > 0) score += Math.min(6, Math.round(applied.qual * 0.17));

    // 差分診斷：看出禁忌並避開加分；沒看出來照一般流程給藥，過半機率釀成處置失誤
    if (applied.tags.includes('nat')) {
      score += 4;
      factors.push('傷勢與說法不符，依兒少權益保障法 24 小時內完成責任通報');
    }
    if (applied.held.length) {
      score += 4;
      factors.push('依差分診斷避開禁忌：' + applied.held.slice(0, 2).join('、'));
    }
    // 現場判讀：已開設判讀複訓的 EMT-P 判讀正確加分；未複訓判錯扣分；只有 EMT-2 時交醫療指導醫師群組判讀
    const rd = applied.read;
    if (rd.mis && rd.rev) {
      score += 3;
      factors.push(
        'EMT-P 完成判讀複訓，正確判讀（避免誤判為「' + (EMS_DX_READ_N[EMS_DX_MISREAD[rd.dx][0]] || '') + '」）',
      );
    } else if (rd.read !== rd.dx && rd.src !== 'tele') {
      score -= 3;
      factors.push(
        (rd.src === 'tp' ? 'EMT-P 未經判讀複訓' : '現場 EMT') +
          '判讀為「' +
          (EMS_DX_READ_N[rd.read] || rd.read) +
          '」，到院後醫師更正',
      );
    } else if (rd.src === 'tele') factors.push('現場無 EMT-P，12 導程上傳醫療指導醫師群組判讀為急性心肌梗塞');
    if (applied.misHeld.length) factors.push('誤判禁忌而暫緩：' + applied.misHeld.slice(0, 2).join('、'));
    if (applied.missed.length) {
      score -= 4;
      factors.push('依初判處置，漏給：' + applied.missed.slice(0, 2).join('、'));
    }
    if ((rd.read !== rd.dx && rd.src !== 'tele') || applied.missed.length || applied.misHeld.length) cz.push('dx');
    // 傳染病：升級防護、救護車終期消毒；潛水傷害：改送高壓氧中心
    const dn = EMS_DX_DOWN[rd.dx];
    if (dn && rd.read !== rd.dx && /^if/.test(rd.dx)) {
      score -= 3;
      factors.push('未及早辨識傳染病，救護人員未升級防護而暴露（需追蹤與預防性投藥）');
    } else if (dn && rd.read !== rd.dx) factors.push('未及時辨識潛水傷害，到院後再轉送高壓氧中心');
    else if (dn) factors.push((/^if/.test(rd.dx) ? '升級防護（N95／隔離衣），' : '') + dn[1]);
    // 小兒差分：PHPLS／PALS 持證比例（小兒評估三角、身長色帶給藥）
    if (applied.peds) {
      const cov = emsPedsCov(units);
      if (cov > 0.05) {
        score += Math.round(4 * cov);
        factors.push('小兒評估三角與身長色帶給藥（PHPLS／PALS 持證 ' + Math.round(cov * 100) + '%）');
      }
    }
    // EMT-P 能力不足之給藥／處置失誤
    emsPracAdd(applied.ids);
    err = applied.ids.length ? emsRollOrderErrors(applied.ids, applied.doc) : null;
    // 小兒依體重換算劑量：沒有小兒救命術訓練時容易算錯
    if (!err && applied.peds && applied.ids.length && emsPedsCov(units) < 0.3 && rng() < 0.12)
      err = { id: applied.ids[0], name: applied.orders[0] + '（小兒劑量換算）', sev: 2 };
    if (applied.ciGiven.length && rng() < 0.55) {
      const c = applied.ciGiven.reduce((a, b) => (b.sev > a.sev ? b : a));
      if (!err || c.sev >= err.sev) err = { id: c.id, name: c.name + '（禁忌：' + c.why + '）', sev: c.sev };
    }
    if (err) {
      const P = emsSkillEnsure();
      cz.push('err');
      if (err.sev >= 4) {
        score = Math.min(score, 22);
        factors.push(
          '「' + err.name + '」嚴重處置失誤造成病患傷害，家屬提起國家賠償（EMT-P 能力值 ' + Math.round(P.skill) + '）',
        );
      } else if (err.sev === 3) {
        score -= 18;
        factors.push(
          '「' +
            err.name +
            (err.near ? '」處置失誤，及時發現而沒有造成傷害' : '」處置失誤導致病況惡化') +
            '（EMT-P 能力值 ' +
            Math.round(P.skill) +
            '）',
        );
      } else {
        score -= 8;
        factors.push('「' + err.name + '」給藥流程瑕疵（劑量或紀錄不符）');
      }
    }
  }

  // OHCA 結果依救活度設上限：可救的沒救回須檢討（最多良好）；救活度低的未救回、或正確 TOR 不受限
  if (ok && !opts.diverted && inc.pm && inc.pm.ohca && !inc.pm.ohcaRosc && !inc.pm.tor) {
    const gk = emsOhcaGrade(inc).k;
    if (gk === 'high') score = Math.min(score, 72);
    else if (gk === 'mid') score = Math.min(score, 82);
  }
  score = Math.max(0, Math.min(100, Math.round(score)));
  const tier = emsEvalTierFromScore(score);
  if (err) emsApplyOrderError(inc, err);

  const rec = {
    id: inc.id,
    day: S.day || 1,
    t: Math.round(S.t || 0),
    name: inc.nm || (Kd ? Kd.n : '救護案件'),
    addr: inc.addr || '',
    grade: tier.key,
    label: tier.label,
    score,
    ok: !!ok,
    crit: isCrit,
    ohca: isOhca,
    rosc: !!(inc.pm && inc.pm.ohcaRosc),
    hosp: hospName,
    orders: applied.orders.slice(0, 4),
    missingEquip: applied.missingEquip.slice(0, 3),
    factors,
    diverted: !!opts.diverted,
    err: err ? { name: err.name, sev: err.sev } : null,
    cz,
    arr: inc.tArr && inc.tArr >= inc.t0 ? Math.round(inc.tArr - inc.t0) : 0,
    tor: !!(inc.pm && inc.pm.tor),
    // 升級前效果預估與後續追蹤用：主訴、標籤、現場作業秒數、OHCA 救活度與病因
    k: inc.k,
    cc: inc.pm && inc.pm.cc !== undefined ? inc.pm.cc : undefined,
    tags: applied.tags,
    lv: applied.lv,
    ids: applied.ids.slice(),
    mult: applied.mult,
    sys: applied.sysRaw,
    ord: applied.ordRaw,
    sc: inc.tArr && S.t > inc.tArr ? Math.round(S.t - inc.tArr) : 0,
    sv: isOhca && inc.pm.ohcaSvR !== undefined ? Math.round(inc.pm.ohcaSvR * 100) / 100 : undefined,
    ht: isOhca && inc.pm.ohcaHT ? inc.pm.ohcaHT : undefined,
    htFix: isOhca ? !!inc.pm.ohcaCauseFix : undefined,
  };

  inc.emsRating = rec;
  if (ok && !err && !opts.diverted) emsAdvOnSuccess(inc, applied);
  const ev = emsEvalEnsure();
  ev.counts[tier.key] = (ev.counts[tier.key] || 0) + 1;
  ev.log.unshift(rec);
  if (ev.log.length > 80) ev.log.length = 80;
  emsFuAuto(rec);
  return rec;
}

/** 最近 n 日已完成救護案件（有到場、未分流）的評鑑紀錄 */
function emsEvalRecent(days) {
  const d0 = (S.day || 1) - (days || 7);
  return emsEvalEnsure().log.filter((r) => r && r.day > d0 && r.ok && !r.diverted && Array.isArray(r.tags));
}

/** 當時的處置倍率再加 g 時，現場作業省下的秒數 */
function emsPrevSec(r, g) {
  const m = r.mult || 1;
  return r.sc > 0 && g > 0 ? r.sc * (1 - m / (m + g)) : 0;
}

/** 扣掉單案加成上限後，再加 g 實際還能增加多少（v 為當時已有的加總） */
function emsCapLeft(v, g, cap) {
  return Math.min(cap, (v || 0) + g) - Math.min(cap, v || 0);
}

/**
 * 升級前效果預估：以最近 7 日實際案件回推「如果當時已有此項」
 * @param {string} id 醫囑樹節點
 * @returns {{ n: number, tot: number, sec: number, rosc: number, ht: number } | null}
 */
function emsProtoPreview(id) {
  const node = emsProtoNode(id);
  if (!node) return null;
  const recs = emsEvalRecent(7);
  if (!recs.length) return { n: 0, tot: 0, sec: 0, rosc: 0, ht: 0 };
  // 須醫師到場的項目不列入預估（多數案件沒有醫師）；尚缺前置判讀能力的也不算
  const ords = emsNodeOwnOrders(node).filter((o) => EMS_ORDER_IND[o.id] && (!o.need || emsProtoHas(o.need)));
  const b = node.parts || !ords.length ? node.bonus || {} : {};
  let n = 0;
  let sec = 0;
  let rosc = 0;
  let ht = 0;
  for (const r of recs) {
    let raw = 0,
      ro = 0,
      g = 0;
    const hit = [];
    for (const o of ords) {
      const ind = EMS_ORDER_IND[o.id];
      const m = (ind.minLv || 0) > (r.lv || 0) ? [] : ind.tags.filter((t) => r.tags.includes(t));
      if (!m.length) continue;
      hit.push(o.id);
      raw += emsOrderGain(o, m);
      ro += (o.bonus && o.bonus.rosc) || 0;
    }
    if (hit.length) g = emsCapLeft(r.ord, raw, EMS_ORDER_SPD_CAP);
    // 系統面訓練：須 EMT-P 到場，以危急或高級救護案件估算
    const sysHit = !!(b.spd || b.qual) && (r.crit || (r.lv || 0) >= 1);
    if (sysHit) g += emsCapLeft(r.sys, b.spd || 0, EMS_SYS_SPD_CAP);
    if (!hit.length && !sysHit) continue;
    n++;
    sec += emsPrevSec(r, g);
    if (r.ohca && !r.rosc && r.sv !== undefined) {
      if (ro) rosc += Math.min(0.5, r.sv * 2 * ro);
      // 可逆病因：本項是對因處置且當時沒處理到
      const c = r.ht && EMS_OHCA_HT[r.ht];
      if (c && c.rev && !r.htFix && c.fix.some((x) => hit.includes(x))) {
        ht++;
        rosc += Math.min(0.5, r.sv * 0.9 + 0.05);
      }
    }
  }
  return { n, tot: recs.length, sec: n ? sec / n : 0, rosc, ht };
}

/**
 * 證照效果預估（救護案件）：作業加速類與醫囑熟練度類
 * @param {string} cid
 * @returns {{ n: number, tot: number, sec: number, ord: number } | null}
 */
function certPreview(cid) {
  const c = CERT_BY[cid];
  if (!c) return null;
  const recs = emsEvalRecent(7);
  const nodes = emsProtoIdx()
    .list.map((x) => x.o)
    .filter((x) => x.cert === cid || x.certB === cid);
  let n = 0;
  let sec = 0;
  let ord = 0;
  for (const r of recs) {
    const Kd = KIND[r.k];
    let w = 0;
    if (c.fx && Kd) {
      const fake = /** @type {any} */ ({ k: r.k, pm: { cc: r.cc } });
      for (const f of c.fx) if (f.w > w && certFxHit(f, fake, Kd)) w = f.w;
    }
    const used = nodes.some((x) => (r.ids || []).includes(x.id));
    if (!w && !used) continue;
    n++;
    if (used) ord++;
    // 醫囑熟練度：開放門檻證照未開放時效果僅五成，加成證照最多 +25%
    sec += emsPrevSec(r, w + (used ? emsCapLeft(r.ord, 0.03, EMS_ORDER_SPD_CAP) : 0));
  }
  return { n, tot: recs.length, sec: n ? sec / n : 0, ord };
}

/** 預估結果文字 */
function emsPreviewText(p, what) {
  if (!p) return '';
  if (!p.tot) return '最近 7 日尚無完成的救護案件可供估算';
  if (!p.n) return '最近 7 日 ' + p.tot + ' 件救護案件中，沒有適用' + what + '的個案';
  const bits = ['最近 7 日 ' + p.tot + ' 件中有 <b>' + p.n + '</b> 件適用'];
  if (p.sec >= 1) bits.push('平均每案現場快約 <b>' + Math.round(p.sec) + '</b> 秒');
  if (p.rosc >= 0.05) bits.push('預估多救回 <b>' + p.rosc.toFixed(1) + '</b> 人（ROSC）');
  if (p.ht) bits.push(p.ht + ' 件 OHCA 有此項可處理的可逆病因');
  if (p.ord) bits.push(p.ord + ' 件用到相關醫囑');
  return bits.join('，');
}
