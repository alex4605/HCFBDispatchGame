// 戰術畫面請求增援、升級警戒與戰術選擇
'use strict';

// ===== 戰術畫面請求增援 =====
const TAC_REQ = [
  ['pump', '幫浦車', ['11', '16', '機']],
  ['ladder', '雲梯車', ['21', '31']],
  ['resc', '救助車', ['71', '搜']],
  ['vent', '排煙車', ['75']],
  ['hazmat', '化災車', ['51', '機']],
  ['foam', '泡沫車', ['機', '57']],
  ['boat', '救生艇', ['艇']],
  ['amb', '救護車', ['91', '95']],
  ['cmd', '指揮車', ['41']],
  ['mcv', '行動指揮車', ['指']],
  ['tank', '水庫車', ['61']],
];
function tacReinf(inc, B, k) {
  if (incNoAutoDisp(inc)) return;
  if (inc.train) {
    msg = '訓練關卡僅使用消防學校訓中編組，不派遣外勤分隊';
    return;
  }
  const r = TAC_REQ.find((x) => x[0] === k);
  if (!r) return;
  const codes = /** @type {string[]} */ (r[2]);
  // AI 代叫：玩家讓同型車走過就不補；玩家自己叫就重新開放
  if (tacAIRun) {
    if (relBlock(inc, codes)) return;
  } else relClear(inc, codes);
  const wantA = k === 'amb' && B.pts.some((p) => p.sev === 'red');
  const u = nearest(inc, r[2], wantA) || nearest(inc, r[2], false);
  // 沒有待命的：打開調車清單，從別的案件、休假人員、義消或鄰縣挑
  if (!u) {
    // AI 代叫時不要自己跳出視窗，用無線電提醒一次
    if (tacAIRun) {
      if (!(B.noU || (B.noU = {}))[k]) radio(inc, '受理', r[1] + '都不在隊，要用的話請按「現場車輛」逐台挑車。');
      B.noU[k] = 1;
      return;
    }
    borrowOpen(inc, k);
    return;
  }
  const canAls = tpFree(u.si) > 0 || civHasPhoenix(u.si);
  if (send(inc, u, k === 'amb' ? (wantA && canAls ? 'ALS' : 'BLS') : null)) {
    reindex();
    const cs = sentAs(inc, u).cs;
    radio(inc, '受理', '現場請求增援' + r[1] + '，' + cs + ' 出動。');
    tacEvt(inc, B, 'milestone', '請求增援 ' + cs);
  }
}
// 戰術畫面火警分級升級（直接升至二級或三級火警）
function tacLvStart(inc) {
  const al = inc.al | 0;
  // 手動單派進入戰術畫面時若已有 >=3 車（現場＋途中），視為具一級規模，避免升級二級時重複派發一級編組
  if (al < 1 && S.units.filter((u) => u.inc === inc.id).length >= 3) return 1;
  return al;
}
function tacLvAvail(inc, to) {
  const from = tacLvStart(inc);
  if (!inc || inc.train || to <= from || to > 3) return [0, 0];
  let got = 0,
    need = 0;
  const used = new Set();
  for (let L = from + 1; L <= to; L++) {
    if (!PKG[L - 1]) continue;
    const [g, n] = pkgAvail(inc, PKG[L - 1], used);
    got += g;
    need += n;
  }
  return [got, need];
}
function tacUpgradeLv(inc, B, to) {
  if (!inc || inc.train) {
    msg = '訓練關卡僅使用消防學校訓中編組，不派遣外勤火警編組';
    return false;
  }
  const al = inc.al | 0;
  if (to <= al) {
    msg = '目前已達' + LVN[al] + '火警編組';
    return false;
  }
  if (to > 3) return false;
  const start = tacLvStart(inc);
  if (al < 1 && start >= 1) inc.al = 1;
  const sent = sendLv(inc, to);
  if (!sent) {
    msg = '目前無可用或可進場的車輛可升級至' + LVN[to] + '火警';
    return false;
  }
  reindex();
  tacEvt(inc, B, 'milestone', '火警升級至' + LVN[inc.al] + '（加派 ' + sent + ' 車）');
  msg = '已升級至' + LVN[inc.al] + '火警（出動 ' + sent + ' 車）';
  return true;
}
// ===== 戰略因素：預防宣導、列管、車輛改裝與個人裝備在本案的實際作用 =====
const tacPct = (m) => (m >= 1 ? '+' : '−') + Math.round(Math.abs(m - 1) * 100) + '%';
function tacStrat(inc, B) {
  const sq = B.sq || [];
  const key = sq.length + '|' + (B.fiEsc || 0) + '|' + (B.chemK || 0);
  if (B.strat && B.stratK === key) return B.strat;
  /** @type {Array<{g: string, n: string, fx: string}>} */
  const L = [];
  const fx = inc.fiFx || [];
  // 預防科
  if (B.fiAlarm) L.push({ g: '預防', n: '🔔 住警器宣導', fx: '提早發現：起始火勢與煙層較小' });
  if (B.fiEsc)
    L.push({
      g: '預防',
      n: inc.hzDemo && !fx.includes('escape') ? '🏅 自主管理示範場所' : '🏃 火場逃生宣導',
      fx: B.fiEsc + ' 人已自行避難，受困人數減少',
    });
  if (B.hzFx && B.hzFx.length) {
    for (const h of B.hzFx) L.push({ g: '預防', n: h.n, fx: h.fx });
  } else if (inc.hzInfo && B.chem && B.chemK)
    L.push({ g: '預防', n: '📋 列管資料（檢查合格）', fx: '化學品已辨識，免化物辨識' });
  else if (inc.hzSite && !inc.hzInfo) L.push({ g: '預防', n: '⚠ 列管資料逾期／不良', fx: '危險物品種類需到場確認' });
  // 車輛改裝（到場車輛）
  for (const q of sq) {
    const v = q.vcfg;
    if (!v) continue;
    const t = [];
    if (v.cmdBonus > 1) t.push('指揮效率 ' + tacPct(v.cmdBonus));
    if (v.repeater >= 2 || v.satcom) t.push(v.satcom ? '衛星通訊' : '無線電中繼');
    if (v.airFatBonus > 0) t.push('現場充填，疲勞恢復 +' + Math.round(v.airFatBonus * 100) + '%');
    if (v.ritSpd > 1) t.push('RIT 拖救 ' + tacPct(v.ritSpd));
    if (v.scbaTele) t.push('SCBA 遙測');
    if (v.rtfArmor > 0) t.push('RTF 防護 −' + Math.round(v.rtfArmor * 100) + '% 傷害');
    if (t.length) L.push({ g: '車輛', n: '🚒 ' + q.cs, fx: t.join('、') });
  }
  // 個人裝備（依到場小組類型）
  const gs = hqGearStats();
  if (gs) {
    const has = (ty) =>
      sq.some((q) => (ty === 'fire' ? q.ty !== 'ems' && q.ty !== 'resc' && q.ty !== 'robot' : q.ty === ty));
    const f = gs.fire,
      r = gs.rescue,
      e = gs.ems;
    if (has('fire')) {
      const t = [];
      if (f.cmdMult > 1) t.push('指揮 ' + tacPct(f.cmdMult));
      if (f.fireDmgMult < 1) t.push('熱傷害 ' + tacPct(f.fireDmgMult));
      if (f.fatMult < 1) t.push('疲勞 ' + tacPct(f.fatMult));
      if (f.ritDragMult > 1) t.push('拖救 ' + tacPct(f.ritDragMult));
      if (f.telePass) t.push('遙測 PASS');
      if (f.maskTime < 3) t.push('著面罩 ' + f.maskTime + ' 秒');
      if (f.airMult > 1) t.push('氣量 ' + tacPct(f.airMult));
      if (t.length) L.push({ g: '裝備', n: '🧑‍🚒 消防衣帽', fx: t.join('、') });
    }
    if (has('resc')) {
      const t = [];
      if (r.workMult > 1) t.push('作業 ' + tacPct(r.workMult));
      if (r.dmgMult < 1) t.push('傷害 ' + tacPct(r.dmgMult));
      if (r.fatMult < 1) t.push('疲勞 ' + tacPct(r.fatMult));
      if (t.length) L.push({ g: '裝備', n: '⛑ 救助裝備', fx: t.join('、') });
    }
    if (has('ems')) {
      const t = [];
      if (e.spdMult > 1) t.push('救護作業 ' + tacPct(e.spdMult));
      if (e.stabVest) t.push('防刺背心');
      if (e.helmetDmgMult < 1) t.push('頭部傷害 ' + tacPct(e.helmetDmgMult));
      if (t.length) L.push({ g: '裝備', n: '🩺 救護裝備', fx: t.join('、') });
    }
  }
  B.stratK = key;
  return (B.strat = L);
}
// 戰術側欄：戰略因素（預設收合，只顯示項數）
function tacStratHTML(inc, B) {
  const L = tacStrat(inc, B);
  if (!L.length) return '';
  const op = !!TAC.stratOp;
  return (
    '<div class="note strat-box"><button class="trfold" data-tstrat="1" style="float:right">' +
    (op ? '▴ 收合' : '▾ 展開') +
    '</button><b>⚙ 戰略因素 ' +
    L.length +
    ' 項</b>' +
    (op
      ? L.map((x) => '<div class="strat-row"><span>' + x.n + '</span><i>' + esc(x.fx) + '</i></div>').join('')
      : '<span class="sub"> ' + [...new Set(L.map((x) => x.g))].join('・') + '</span>') +
    '</div>'
  );
}
