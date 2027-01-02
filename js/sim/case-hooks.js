// 特殊案類的共用掛勾：成案、到場揭露、延後成案佇列、結案、逾時、出勤車禍；各案類細節在 case-*.js
// - 鋰電池火警（廢車場、垃圾場、電動機車）：結案後可能復燃，稍後在原地再成案
// - 出勤車禍：依機率在車禍地點成立傷者案件；處理好壞影響士氣
'use strict';

const RELIGHT_P = { site: 0.4, car: 0.25 }; // 鋰電池復燃機率（電池堆／電動機車）
const UCRASH_P = { severe: 0.75, mild: 0.35 }; // 出勤車禍在現場成立傷者案件的機率
const LI_CAR_DLG = [
  ['騎樓下一台電動機車在充電，突然冒煙噴火', '旁邊停了一整排機車，火越燒越大'],
  ['地下室機車停車格有台電動機車起火，一直有爆裂聲', '煙很濃，管理員已經在疏散'],
];

/** makeInc 建立案件時：抽病況、決定是否為非緊急來電、鋰電池變體 @param {any} inc @param {any} d @param {number} [langP] 指定語言不通的機率 */
function caseXSpawn(inc, d, langP) {
  const pm = inc.pm;
  if (d.ccPool && !d.call) {
    const ci = cxPickCc(d.ccPool);
    if (ci >= 0) {
      pm.cc = ci;
      pm.als = MED[ci].lv >= 1;
      pm.ohca = MED[ci].lv === 2;
      cxAlsUp(inc);
    }
  }
  if (d.ns) pm.ns = rng() < d.ns ? 1 : 0;
  // 轉報待命的旅客：一部分休息後好轉、拒絕送醫（危急者一律送）
  if (d.stby && !pm.als) pm.refuse = rng() < 0.25 ? 1 : 0;
  if (d.li) pm.li = 1;
  if (inc.k === 'carfire' && inc.z !== 'airport' && rng() < 0.3) {
    pm.li = 1;
    inc.nm = '電動機車火警（鋰電池）';
    pm.sc = pick(LI_CAR_DLG);
  }
  if (d.shore) pm.shore = 1;
  if (inc.k === 'shorebody') pm.dead = 1;
  if (inc.k === 'ship') shipSpawn(inc);
  else if (KIND_SET.quay.has(inc.k)) quaySpawn(inc);
  chSpawn(inc);
  if (inc.k === 'tree') cxTreeBlock(inc);
  cxLangSpawn(inc, d, langP);
}

/** 到場揭露；回傳 true 表示已處理（不走一般到場無線電） */
function caseXReveal(inc, u) {
  const d = KIND[inc.k];
  const pm = inc.pm;
  if (inc.k === 'schoolfood') cxSchoolReveal(inc, u);
  if (sfReveal(inc, u) || raftReveal(inc, u) || ffReveal(inc, u) || chReveal(inc, u)) return true;
  if (cxLangReveal(inc, u)) return true;
  if (pm.ns && NS_REVEAL[inc.k]) {
    inc.nm = d.n;
    cxNoTx(inc, u, NS_REVEAL[inc.k]);
    return true;
  }
  // 酒醉路倒：單純酒醉、清醒後拒絕送醫，交由警方
  if (inc.k === 'drunkdown' && pm.cc !== undefined && /^酒精中毒$/.test(MED[pm.cc].imp) && rng() < 0.4) {
    cxNoTx(inc, u, '到達現場，當事人酒醉但可對答，無外傷、生命徵象穩定，拒絕送醫，已請警方協助通知家屬。');
    return true;
  }
  if (d.stby && pm.refuse) {
    cxNoTx(
      inc,
      u,
      '到達現場，旅客由' +
        (inc.k === 'hsrmed' ? '站務人員' : '空服員') +
        '以輪椅推出，休息後好轉、生命徵象穩定，拒絕送醫，已請其簽署。',
    );
    return true;
  }
  // 救溺第一時間未尋獲（戰略 AI 處理）：岸際未見溺者，結案後轉岸際搜索
  if (
    KIND_SET.shoreMiss.has(inc.k) &&
    !inc.tac &&
    !inc.train &&
    !inc.sd &&
    rng() < SHORE_MISS_P * (inc.cga === CGA_ST.here ? 0.6 : 1)
  ) {
    pm.swept = 1;
    pm.noTx = 1;
    pm.als = false;
    inc.dur = Math.max(10, Math.round(inc.dur * 0.5));
    radio(inc, u.cs, '到達現場，岸際與水面未見溺者，已標記最後目擊點，完成初期搜索後轉為岸際搜索。');
    return true;
  }
  return false;
}

/** 延後成案佇列（復燃、岸際搜索、車禍傷者） */
function cxQueue(k, x, y, delay, ov) {
  S.xq = S.xq || [];
  S.xq.push({ t: S.t + delay, k, x, y, ov: ov || null });
}
function caseXStep() {
  cxSignStep();
  if (!S.xq || !S.xq.length) return;
  for (let i = S.xq.length - 1; i >= 0; i--) {
    const q = S.xq[i];
    if (S.t < q.t) continue;
    S.xq.splice(i, 1);
    const ni = spawn({ k: q.k, where: (x, y) => Math.abs(x - q.x) + Math.abs(y - q.y) <= 4, ov: q.ov });
    if (ni && q.ov && q.ov.pmx) Object.assign(ni.pm, q.ov.pmx);
    // 由系統或本局車輛自動成案：受理紀錄改為系統訊息（不是民眾來電）
    if (ni && q.ov && q.ov.sys)
      ni.log = q.ov.sys.map((s, j) => ({ w: '台', s, t: j * 2.4, addrLine: j === 0 ? 1 : 0 }));
    if (ni && q.ov && q.ov.msg) msg = q.ov.msg;
  }
}

/** 結案時：復燃、岸際搜索、出勤車禍傷者的士氣 */
function caseXClose(inc) {
  const pm = inc.pm;
  if (inc.k === 'tree' && S.blk) for (const tk in S.blk) if (S.blk[tk] === inc.id) delete S.blk[tk];
  if (inc.train) return;
  if (inc.k === 'ship') shipClose(inc);
  sfClose(inc);
  raftClose(inc);
  ffClose(inc);
  chClose(inc);
  if (pm.li && !pm.relit) {
    const p = KIND[inc.k] && KIND[inc.k].li ? RELIGHT_P.site : RELIGHT_P.car;
    if (rng() < p)
      cxQueue('scrapfire', inc.x, inc.y, 40 + rng() * 50, {
        nm: '鋰電池復燃（' + (inc.addr || '原地') + '）',
        sc: ['剛剛滅掉的電池堆又冒煙了，一直有爆裂聲', '消防車走了之後又燒起來，跟剛才同一個地方'],
        pmx: { relit: 1 },
        msg: '⚠ 鋰電池復燃：' + (inc.addr || '') + '原地再度起火，已成立案件',
      });
  }
  if (pm.swept && !pm.shoreDone) {
    pm.shoreDone = 1;
    cxQueue('shore', inc.x, inc.y, 2, {
      nm: '岸際搜索·溺者未尋獲（' + (inc.addr || '') + '）',
      sys: [
        '（系統）救溺案件溺者未尋獲，自動成立岸際搜索：最後目擊點 ' + (inc.addr || '原地') + '。',
        '（系統）家屬在岸邊等候，請派救生艇與人力持續岸際、水面搜索。',
      ],
      msg: '溺者未尋獲：已成立「岸際搜索」，請持續派員搜索，提早撤收可能引來議員關切',
    });
  }
  if (pm.ucrash) {
    const fast = S.t - inc.t0 < 150;
    hrMorale(fast ? 2 : 1);
  }
}

/** 逾時（沒派或沒做完）時：岸際搜索的議員關切、出勤車禍傷者的士氣 */
function caseXTimeout(inc) {
  if (inc.train) return;
  if (inc.k === 'shore' || sfLong(inc)) cxShorePol(inc, '岸際搜索逾時未完成');
  if (inc.pm.ucrash) hrMorale(-4);
}

/** 出勤車禍：依嚴重度機率在車禍地點成立傷者案件，並先扣一點士氣（同仁受驚） */
function caseXCrash(u, severe) {
  hrMorale(-1);
  lodRiskCrash(u, severe);
  stnRemember(u.si, { f: 'crash', u: u.cs || u.code });
  if (rng() >= (severe ? UCRASH_P.severe : UCRASH_P.mild)) return;
  const trap = severe && rng() < 0.3;
  cxQueue(trap ? 'rtc' : 'ucrash', Math.round(u.x), Math.round(u.y), 1, {
    nm: trap ? '出勤車禍·對方受困' : '出勤車禍·現場傷者',
    sys: [
      '（' + u.cs + ' 回報）出勤途中發生交通事故，對方' + (trap ? '受困車內' : '倒地受傷') + '，請就近派遣。',
      '（系統）已依車輛 GPS 定位事故地點。',
    ],
    pmx: { ucrash: 1 },
    msg: '出勤車禍現場有傷者，已成立案件待派（處理好壞會影響士氣）',
  });
}

// ── 學校集體食物中毒：到場回報人數與檢傷 ──
function cxSchoolReveal(inc, u) {
  const pm = inc.pm;
  if (pm.sfN) return;
  const n = 12 + Math.floor(rng() * 24);
  const red = rng() < 0.3 ? 1 : 0;
  const yel = 2 + Math.floor(n * (0.1 + rng() * 0.1));
  pm.sfN = n;
  radio(
    inc,
    u.cs,
    '到達現場，學校護理師集合有症狀學生共 ' +
      n +
      ' 名，檢傷紅 ' +
      red +
      '、黃 ' +
      yel +
      '、綠 ' +
      (n - red - yel) +
      '，分區後送多家醫院，已通報衛生局、教育局。',
  );
}
