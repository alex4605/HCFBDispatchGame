// 民力運用科：科長建議方針與自動代理執行系統（由 civil.js 拆出）
'use strict';
// ===== 民力運用科科長建議與自動代理系統 =====
const CIV_CHIEF_MODES = [
  { k: 'off', ic: '✋', n: '手動管理', desc: '科長僅每日彙整雙板塊評估與建議，由局長親自決定與動支經費。' },
  {
    k: 'gen',
    ic: '🌱',
    n: '補世代斷層',
    desc: '優先處理鄉間／都市青壯年老化斷層，自動排程招募營、世代傳承典禮、鳳凰專訓與訓練基地。',
  },
  {
    k: 'train',
    ic: '🎯',
    n: '訓練優先',
    desc: '優先拉升專業度與「義消+」轉化率，自動排程基礎複訓、義消+認證、專責分科與個人面罩配發。',
  },
  {
    k: 'rel',
    ic: '🤝',
    n: '關係優先',
    desc: '優先穩固總隊向心力與議會／民間捐贈資源，自動安排幹部座談、感恩餐會、傳承表揚與企業勸募。',
  },
  {
    k: 'bal',
    ic: '⚖️',
    n: '均衡治理',
    desc: '由科長每日動態掃描最急迫缺口（防外洩 → 補關係 → 補世代 → 補訓練）並自動編排。',
  },
];

function civChiefSetMode(mode) {
  const c = civEnsure();
  if (!CIV_CHIEF_MODES.some((m) => m.k === mode)) return '無效的科長治理方向';
  c.chief.mode = mode;
  const def = CIV_CHIEF_MODES.find((m) => m.k === mode);
  msg = '民力運用科：科長治理大方向已設為「' + def.n + '」' + (mode === 'off' ? '（切回手動）' : '（每日自動代理）');
  return '';
}

function civChiefSetReserve(val) {
  const c = civEnsure();
  const n = Math.max(0, Number(val) || 0);
  c.chief.reserve = n;
  msg = '民力運用科：科長自動代理經費安全底線設為 ' + fmtMoney(n);
  return '';
}

function civChiefToggleCrisis() {
  const c = civEnsure();
  c.chief.autoCrisis = c.chief.autoCrisis ? 0 : 1;
  msg =
    '民力運用科：' +
    (c.chief.autoCrisis ? '已授權科長於自動模式下依大方向代批危機與機會事件' : '危機與機會事件改回由局長親自裁示');
  return '';
}

/** 科長即時評估雙板塊現況、推薦大方向與下一步最具體行動 */
function civChiefAdvise(modeOverride) {
  const c = civEnsure();
  const mu = civMetrics('urban');
  const mr = civMetrics('rural');
  const secs = [mr, mu]; // 偏鄉老化與人力吃緊常為優先痛點
  const mode = modeOverride || c.chief.mode || 'off';
  // 診斷最急迫風險與推薦方向
  let urgency = 'ok',
    recMode = 'bal',
    headline = '雙板塊運作平穩，建議視預算穩步精進專責訓練與世代接班。';
  const leakSec = secs.find((m) => m.info >= m.meta.leakThr - 3 && !m.pushMuted);
  const lowRelSec = secs.slice().sort((a, b) => a.rel - b.rel)[0];
  const lowYouthSec = secs.slice().sort((a, b) => a.youth - b.youth)[0];
  const lowProfSec = secs.slice().sort((a, b) => a.prof - b.prof)[0];
  if (leakSec) {
    urgency = leakSec.info >= leakSec.meta.leakThr ? 'danger' : 'warn';
    recMode = 'bal';
    headline =
      leakSec.meta.short +
      '板塊資訊度已達 ' +
      leakSec.info +
      '/' +
      leakSec.meta.leakThr +
      ' 逼近外洩紅線，建議立即辦理資安保密講習防範外洩風波。';
  } else if (lowRelSec.rel <= 42) {
    urgency = lowRelSec.rel <= 34 ? 'danger' : 'warn';
    recMode = 'rel';
    headline =
      lowRelSec.meta.short + '板塊總隊關係偏低（' + lowRelSec.rel + '），易引發幹部反彈與預算損失，建議優先維繫關係。';
  } else if (lowYouthSec.youth <= 38) {
    urgency = lowYouthSec.youth <= 31 ? 'danger' : 'warn';
    recMode = 'gen';
    headline =
      lowYouthSec.meta.short +
      '板塊青壯年僅 ' +
      lowYouthSec.youth +
      '%（義消+上限受壓縮至 ' +
      lowYouthSec.volpCap +
      '%），建議優先補世代斷層。';
  } else if (lowProfSec.prof < 58 || !mu.maskEquipped || !mr.maskEquipped) {
    urgency = lowProfSec.prof < 46 ? 'warn' : 'ok';
    recMode = 'train';
    headline =
      lowProfSec.meta.short + '板塊專業度 ' + lowProfSec.prof + '，建議優先投入訓練與專責分科拉升「義消+」實戰戰力。';
  } else if (lowRelSec.rel < 68) {
    recMode = 'rel';
    headline = '基本戰力與世代結構已穩，建議拉抬總隊關係至 65 以上以解鎖面罩贊助折抵與民間捐贈加成。';
  }

  const effMode = mode === 'off' ? recMode : mode;
  const cand = [];
  const addAct = (sec, k, score, reason) => {
    const def = CIV_ACT.find((x) => x.k === k);
    if (!def || civCdLeft(sec, k) > 0) return;
    const M = CIV_SEC_META[sec];
    cand.push({
      kind: 'act',
      sec,
      k,
      name: M.short + '・' + (sec === 'rural' && def.ruralN ? def.ruralN : def.n),
      cost: def.cost,
      score,
      reason,
    });
  };
  const addTr = (sec, k, score, reason) => {
    const def = CIV_TRAIN.find((x) => x.k === k);
    if (!def || civCdLeft(sec, k) > 0) return;
    const m = civMetrics(sec);
    if (def.once && m.maskEquipped) return;
    if (def.minProf && m.prof < def.minProf) return;
    if (def.spec && (m.specs[def.spec] || 0) >= (CIV_SPEC_MAX[def.spec] || 2)) return;
    const cost = def.k === 'mask_pkg' && m.maskDiscount ? Math.round(def.cost * 0.65) : def.cost;
    cand.push({
      kind: 'train',
      sec,
      k,
      name: m.meta.short + '・' + def.n,
      cost,
      score,
      reason,
    });
  };
  const addProj = (k, score, reason) => {
    const def = CIV_PROJ.find((x) => x.k === k);
    if (!def || (def.once && c.baseBuilt) || civCdLeft('all', k) > 0) return;
    cand.push({ kind: 'proj', k, name: '全市・' + def.n, cost: def.cost, score, reason });
  };

  // 安全防護（全模式共通）：外洩逼近紅線優先資安講習；關係過低先穩住關係避免反彈
  for (const m of secs) {
    const sec = m.meta.k;
    if (m.info >= m.meta.leakThr - 3 && !m.pushMuted)
      addAct(sec, 'infosec', 120 + (m.info - (m.meta.leakThr - 4)) * 5, '資訊度逼近外洩紅線，先做資安保密降溫');
    if (m.rel <= 38) addAct(sec, 'cadre_meet', 105 + (40 - m.rel), '總隊關係過低，避免觸發幹部反彈');
  }

  for (const m of secs) {
    const sec = m.meta.k;
    if (effMode === 'gen') {
      if (m.youth < 62) {
        if (m.rel >= 48) addAct(sec, 'youth_rec', 90 - m.youth * 0.7, '加速補足青壯年比例與義消+上限');
        addAct(sec, 'honor_pass', 82 - m.youth * 0.5 + (m.rel < 52 ? 14 : 0), '溫和推動世代交替並兼顧資深幹部關係');
      }
      if ((m.specs.ems || 0) < CIV_SPEC_MAX.ems)
        addTr(sec, 'spec_ems', 64 - m.youth * 0.3, '鳳凰救護專訓可吸引青壯年加入（青壯 +2%）');
      if (m.prof < 55) addTr(sec, 'basic', 40, '維持基層基本戰力');
    } else if (effMode === 'train') {
      if (!m.maskEquipped && m.prof >= 55)
        addTr(sec, 'mask_pkg', 92 + (m.maskDiscount ? 8 : 0), '已達面罩門檻，配發個人肺力閥大幅拉升義消+戰力');
      if (m.rel >= 48 && m.prof < 78) addTr(sec, 'volp_cert', 84 - m.prof * 0.4, '拉升專業度與義消+認證轉化率');
      if (m.prof < 65) addTr(sec, 'basic', 72 - m.prof * 0.4, '穩健提升專業度且不傷總隊關係');
      const sp = m.specProg || {};
      if ((m.specs.ems || 0) < CIV_SPEC_MAX.ems)
        addTr(
          sec,
          'spec_ems',
          74 - (m.specs.ems || 0) * 5 + (sp.ems || 0) * 0.08,
          '累積鳳凰救護專訓進度，穩步擴充 3 人 ALS 協勤量能',
        );
      if ((m.specs.resc || 0) < CIV_SPEC_MAX.resc && m.rel >= 48)
        addTr(
          sec,
          'spec_resc',
          73 - (m.specs.resc || 0) * 7 + (sp.resc || 0) * 0.08,
          '累積山域／水域／倒塌搜救專訓，編成搜救義消支援',
        );
      if ((m.specs.log || 0) < CIV_SPEC_MAX.log && m.info < m.meta.leakThr - 10)
        addTr(
          sec,
          'spec_log',
          70 - (m.specs.log || 0) * 7 + (sp.log || 0) * 0.08,
          '累積資通後勤專訓，擴充 ICS 幕僚名額與復原區回體效率',
        );
    } else if (effMode === 'rel') {
      if (m.rel < 78) addAct(sec, 'cadre_meet', 86 - m.rel * 0.5, '低成本穩定拉抬總隊關係度');
      if (m.rel < 74 && S.day - (c.lastLeakDay || -99) > 3)
        addAct(sec, 'banquet', 84 - m.rel * 0.45, '大幅拉升總隊與議會關係並開啟捐贈好感');
      if (m.rel < 72) addAct(sec, 'honor_pass', 76 - m.rel * 0.4, '兼顧關係、議會好感與世代傳承');
      if (m.rel >= 55) addAct(sec, 'donor_visit', 68 + (m.rel - 55) * 0.3, '善用高關係與地方人脈爭取民間捐贈');
    } else {
      // 均衡治理：優先防守老化與低專業短板，關係達標後不再過度重複慰勞，並輪動培育三大機能型義消
      const sp = m.specProg || {};
      if (m.youth < 50) {
        const yUrg = (sec === 'rural' && m.youth < 42 ? 8 : 0) + (m.youth < 36 ? 8 : 0);
        if (m.rel >= 48) addAct(sec, 'youth_rec', 90 - m.youth * 0.65 + yUrg, '優先補足老化板塊青壯年結構');
        addAct(sec, 'honor_pass', 82 - m.youth * 0.5 + yUrg * 0.6, '兼顧世代交替與總隊和諧');
      }
      if (m.rel < 62) addAct(sec, 'cadre_meet', 74 - m.rel * 0.55, '拉升關係至 65 解鎖贊助折抵');
      if (!m.maskEquipped && m.prof >= 55) addTr(sec, 'mask_pkg', 86, '配發個人面罩強化義消+實戰能力');
      if (m.prof < 64) addTr(sec, 'basic', 72 - m.prof * 0.42, '穩健補齊專業度短板');
      if (m.rel >= 50 && m.prof < 72) addTr(sec, 'volp_cert', 70 - m.prof * 0.32, '擴大義消+可用比例');
      if ((m.specs.ems || 0) < CIV_SPEC_MAX.ems)
        addTr(sec, 'spec_ems', 65 - (m.specs.ems || 0) * 5 + (sp.ems || 0) * 0.08, '累積培育鳳凰救護協勤');
      if ((m.specs.resc || 0) < CIV_SPEC_MAX.resc && m.rel >= 50)
        addTr(sec, 'spec_resc', 64 - (m.specs.resc || 0) * 7 + (sp.resc || 0) * 0.08, '累積編成山域／水域搜救義消');
      if ((m.specs.log || 0) < CIV_SPEC_MAX.log && m.info < m.meta.leakThr - 12)
        addTr(sec, 'spec_log', 61 - (m.specs.log || 0) * 7 + (sp.log || 0) * 0.08, '累積編成資通／後勤義消');
      if (m.rel >= 62 && m.youth >= 44 && m.prof >= 56) addAct(sec, 'donor_visit', 46, '維繫地方捐贈管道');
    }
  }
  if (!c.baseBuilt && (effMode === 'gen' || effMode === 'bal') && S.money >= 1600 + (c.chief.reserve || 0))
    addProj('base_build', effMode === 'gen' ? 95 : 88, '經費充裕，建置民力戰術基地永久減半自然老化');
  if ((effMode === 'train' || effMode === 'bal') && S.money >= 680 + (c.chief.reserve || 0) + 400)
    addProj('joint_ex', 70, '預算充裕，辦理跨區大型聯防演訓拉升全市戰力');

  cand.sort((a, b) => b.score - a.score || a.cost - b.cost);
  const res = c.chief.reserve || 0;
  // 自動模式挑選不跌破安全底線之最高分項；若皆超標則退回顯示最高分供參考
  const affordPick = cand.find((x) => S.money - x.cost >= res);
  const next = mode !== 'off' ? affordPick || cand[0] || null : cand[0] || null;
  return {
    urgency,
    headline,
    recMode,
    mode: effMode,
    next,
    canAfford: !!(next && S.money - next.cost >= (mode !== 'off' ? res : 0)),
  };
}

/** 執行科長目前建議的單一行動（auto=true 時嚴格遵守安全底線） */
function civChiefExec(auto) {
  const c = civEnsure();
  const adv = civChiefAdvise();
  const nx = adv.next;
  if (!nx) return auto ? '' : '目前無須執行的建議項目';
  const minLeft = auto ? c.chief.reserve || 0 : 0;
  if (S.money - nx.cost < minLeft) return auto ? '' : '經費不足（需 ' + fmtMoney(nx.cost) + '）';
  let err = '';
  if (nx.kind === 'act') err = civRunAct(nx.sec, nx.k);
  else if (nx.kind === 'train') err = civRunTrain(nx.sec, nx.k);
  else if (nx.kind === 'proj') err = civRunProj(nx.k);
  if (!err) {
    const tag = auto ? '科長自動執行：' : '已採納科長建議：';
    c.chief.last = 'D' + S.day + ' ' + tag + nx.name + '（' + fmtMoney(nx.cost) + '）';
    if (auto) civLogAdd('🧭 ' + tag + nx.name + '（' + nx.reason + '）', 'good');
  }
  return err;
}

/** 依治理大方向替待裁示危機／機會評選最適選項 */
function civChiefPickCrisisOpt(cr, mode) {
  const def = cr && CIV_CRISES[cr.type];
  if (!def || !def.opts || !def.opts.length) return null;
  const c = civEnsure();
  const res = c.chief.reserve || 0;
  const scoreOpt = (o) => {
    if (o.cost && S.money - o.cost < res) return -999;
    const fx = o.fx || {};
    let sc = o.tone === 'law' ? 6 : o.tone === 'mid' ? 4 : -6;
    if (mode === 'gen') sc += (fx.youth || 0) * 5 + (fx.rel || 0) * 1.2 + (fx.prof || 0) * 1;
    else if (mode === 'train') sc += (fx.prof || 0) * 4 + (fx.rel || 0) * 1 + (fx.med || 0) * 1.5;
    else if (mode === 'rel') sc += (fx.rel || 0) * 4 + (fx.pol || 0) * 3 + (fx.youth || 0) * 1.5;
    else
      sc += (fx.rel || 0) * 2 + (fx.prof || 0) * 2 + (fx.youth || 0) * 2.5 + (fx.med || 0) * 1.5 + (fx.pol || 0) * 1.5;
    if (fx.info && fx.info > 0) sc -= fx.info * 0.5;
    if (o.cost) sc -= o.cost * 0.015;
    return sc;
  };
  let best = null,
    bs = -1e9;
  for (const o of def.opts) {
    if (o.cost && S.money < o.cost) continue;
    const s = scoreOpt(o);
    if (s > bs) {
      bs = s;
      best = o;
    }
  }
  return bs > -500 ? best : null;
}

/** 每日結算時若已開啟科長自動代理：視設定代批事件並自動排程至多 1 項治理行動 */
function civChiefDaily() {
  const c = civEnsure();
  if (!c.chief || c.chief.mode === 'off') return;
  if (c.crisis && c.chief.autoCrisis) {
    const crTitle = (CIV_CRISES[c.crisis.type] && CIV_CRISES[c.crisis.type].title) || '民力事件';
    const pick = civChiefPickCrisisOpt(c.crisis, c.chief.mode);
    if (pick && !civDecideCrisis(pick.k)) {
      c.chief.last = 'D' + S.day + ' 科長代批「' + crTitle + '」→ ' + pick.t;
      civLogAdd('🧭 科長依大方向代批「' + crTitle + '」：' + pick.t, 'info');
    }
  }
  civChiefExec(true);
}

/** 待辦數量（提供局本部紅點與頂部待辦彙整） */
function civPending() {
  const c = S && S.civ;
  return c && c.crisis ? 1 : 0;
}
