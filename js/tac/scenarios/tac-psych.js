// 戰術指揮：精神急症場景引擎（情緒溫度／認知功能／暴力傾向、三類家屬、自主警力、CIT 警消衛合作與 RTF 暴力昇階轉場）
'use strict';

const TAC_PSYCH_FAM_META = {
  perpetrator: {
    nm: '施暴方',
    badge: '⚠ 高危施暴方',
    col: '#dc2626',
    lines: [
      '這是我家務事，外人少管閒事！',
      '敢報警妳試試看！不要拉我！',
      '誰靠近我就打誰，不要多管閒事！',
      '她自己愛頂嘴我才推她一下！',
      '滾出去！這裡沒你們的事！',
    ],
  },
  hostile: {
    nm: '敵意家屬',
    badge: '敵意爭吵',
    col: '#ef4444',
    lines: [
      '你每次都這樣鬧，丟不丟臉！',
      '警察直接把他抓走啦，我受夠了！',
      '講也講不聽，每天都在發脾氣！',
      '鄰居都在看了，你還要鬧多久！',
      '我上輩子欠你的是不是！',
      '不要再演了，快點跟他走！',
      '家裡被你搞得烏煙瘴氣！',
    ],
  },
  agitate: {
    nm: '激化家屬',
    badge: '說教幫倒忙',
    col: '#f59e0b',
    lines: [
      '你不要想那麼多啦，放寬心就好了！',
      '你就是太鑽牛角尖，出去走走曬太陽不就沒事了？',
      '大驚小怪，哪有你講得那麼嚴重！',
      '比你慘的人一大堆，你已經很幸福了知不知道？',
      '你就是抗壓性太差，以前我們還不是這樣撐過來的！',
      '你就是閒著沒事才會整天胡思亂想啦！',
      '叫救護車幹嘛？睡一覺就好了，不要小題大作！',
      '大家都是為你好，你怎麼都聽不進去？',
      '看開一點啦，哪有人像你這樣一直走不出來的？',
    ],
  },
  soothe: {
    nm: '安撫家屬',
    badge: '安撫陪伴',
    col: '#34d399',
    lines: [
      '沒事的，我在你旁邊，慢慢深呼吸…',
      '救護人員是來幫忙的，別害怕。',
      '手給我，我陪你一起去醫院看醫生。',
      '先坐下來喝口水，大家都在聽你說。',
      '你不是一個人，我們都在。',
      '不急，你想講的時候再慢慢講。',
      '放心，去醫院我也會一直陪著你。',
    ],
    walkLines: ['慢慢走沒關係，我一直都在你旁邊。', '我陪你一起上救護車，別害怕。', '手牽著，我們一起去看醫生。'],
  },
};

const TAC_PSYCH_POL_META = {
  watch: {
    nm: '警戒員警',
    badge: '外圍警戒',
    col: '#60a5fa',
    lines: [
      '我們在一旁警戒，現場先交由救護人員主導溝通。',
      '保持警戒視線，不主動刺激患者。',
      '門口已管制，閒雜人等先退開。',
      '（無線電）現場安全，救護正在溝通中。',
      '保持安全距離戒護，有需要隨時支援。',
    ],
    outLines: [
      '門口已實施人員管制，救護人員可安心作業。',
      '外圍警戒正常，路過民眾請勿圍觀。',
      '（無線電）門外戒護中，室內由救護組主導溝通。',
      '已於出入口外戒備，若有突發衝突立即進場處置。',
    ],
  },
  escalate: {
    nm: '昇階員警',
    badge: '⚠ 話說太急',
    col: '#f97316',
    lines: [
      '先生冷靜！冷靜一點！你先冷靜好不好！',
      '手放下來，放下來我們才能幫你啊！',
      '你是不是今天沒吃藥？有沒有吃？',
      '家人都很擔心你，不要再這樣了啦！',
      '這沒什麼大不了的，想開一點就好。',
      '趕快上車，大家都在等你一個人耶。',
      '我是為你好，你怎麼講不聽呢？',
    ],
  },
  deesc: {
    nm: 'CIT 員警',
    badge: 'CIT 協助降階',
    col: '#38bdf8',
    lines: [
      '放輕鬆，我們退後兩步，不逼你。',
      '你有什麼委屈慢慢跟救護人員說，我們保護你安全。',
      '我們不會上銬，只是想確定大家都平安。',
      '我們都把裝備收好，慢慢談，不急。',
      '你安全最重要，我就在旁邊陪你。',
    ],
    walkLines: [
      '我陪你一起走出去，外面很安全，放心。',
      '慢慢走，我幫你擋開旁邊圍觀的人。',
      '我們一起上救護車，有我在別擔心。',
    ],
  },
  hold: {
    nm: '牽制員警',
    badge: '牽制隔離',
    col: '#a78bfa',
    lines: [
      '先生，我們到旁邊談，讓救護人員處理。',
      '請你先站在這裡，不要再靠過去了。',
      '冷靜下來，這裡由警方依法隔離處置！',
      '麻煩先跟我在門外等，不要干擾救護作業。',
      '一直唸只會幫倒忙刺激情緒，先跟我到旁邊冷靜一下。',
    ],
  },
};

const TAC_PSYCH_ORG = [
  {
    id: 'hypoglycemia',
    nm: '低血糖譫妄',
    alsTxt: '指尖血糖 42 mg/dL（重度低血糖誘發躁動與意識混亂），已給氧並準備建立靜脈／補充葡萄糖！',
    blsTxt: '疑似低血糖誘發躁動與意識混亂，需緊急送醫處置！',
  },
  {
    id: 'hypoxia',
    nm: '缺氧性躁動',
    alsTxt: '血氧 SpO₂ 85%、呼吸急促（低血氧誘發譫妄），已給予高濃度氧氣面罩！',
    blsTxt: '血氧偏低疑似缺氧性躁動，已給氧並需儘速送醫！',
  },
  {
    id: 'trauma',
    nm: '疑似頭部外傷意識混亂',
    alsTxt: '額側擦挫傷且瞳孔反應稍遲緩（排除顱內出血前不可當作單純酒醉／精神疾病），需緊急送醫！',
    blsTxt: '發現頭部外傷痕跡合併認知混亂，需緊急送醫鑑別！',
  },
  {
    id: 'delirium',
    nm: '物質／酒癮急性譫妄',
    alsTxt: '心跳 128/分、冒汗震顫、定向感喪失（急性譫妄／戒斷），需保護性約束送醫！',
    blsTxt: '心跳偏快、定向感混亂，疑似急性譫妄需送醫處置！',
  },
  {
    id: 'overdose_med',
    nm: '鎮靜／安眠藥物過量',
    alsTxt: '呼吸速率 9 次/分、SpO₂ 91%、瞳孔縮小嗜睡，已維持呼吸道、給氧並收齊現場藥袋，須緊急送醫洗胃與解毒處置！',
    blsTxt: '疑似大量吞服藥物導致意識嗜睡與呼吸偏慢，已給氧並收齊藥袋，須緊急送醫！',
  },
  {
    id: 'asthma_cardiac',
    nm: '真性心肺急症（氣喘／心因性胸痛）',
    alsTxt:
      '聽診雙側哮鳴音／12 導程心電圖出現缺血性 ST 變化，血氧 90%——屬真性急症絕不可當作過度換氣或裝病，須立即給氧送醫！',
    blsTxt: '血氧 90%、脈搏偏快且呼吸伴隨喘鳴，疑似真性氣喘或心因性胸痛，須立即送醫！',
  },
  {
    id: 'dv_injury',
    nm: '家暴中重度外傷（疑腦震盪／撕裂傷）',
    alsTxt: '頭部腫脹伴頭暈噁心、前臂深部撕裂傷滲血，已完成加壓包紮並通報 113，須送醫進行影像檢查與驗傷！',
    blsTxt: '臉部與前臂明顯挫裂傷併頭暈不適，已止血包紮並通報 113，建議儘速送醫檢查驗傷！',
  },
];

function tacCitProf(k) {
  return (
    TAC_CIT_PROFILES[k] || {
      title: '精神急症態勢（CIT 警消衛）',
      patLbl: '精神急症患者',
      collab: 'nurse',
      collabP: 0.58,
      polMode: 'dispatch',
      canDecline: false,
    }
  );
}

function tacPsychCollabMeta(h) {
  const role = (h && h.role) || 'nurse';
  return (
    TAC_COLLAB_META[role] || {
      nm: '衛生局公衛護理師',
      short: '衛生局公衛師',
      col: '#0d9488',
      bg: 'rgba(17,94,89,.9)',
      fg: '#ccfbf1',
      car: true,
      waitWithPol: true,
      wait: [],
      assess: [],
      done: [],
    }
  );
}

/** 在頂樓、陽台邊，有墜樓危險；住家案件人在自己屋裡，不算 @param {any} B @param {any} pat */
const tacPsychHigh = (B, pat) => pat.f > (B.bf || 0) && !(B.T && B.T.home);

function tacPsychPerp(P) {
  return P && P.dvMode ? P.fams.find((f) => f.type === 'perpetrator') || null : null;
}

function tacPsychPerpSafe(B, P) {
  const perp = tacPsychPerp(P);
  if (!perp) return true;
  return !!(P.perpCuffed || perp.heldBy != null || perp.isolated || tacPsychSameOrAdj(B, perp, P.pat) === 0);
}

function tacPsychCellPt(B, f, c, outSlot) {
  if (f < 0) {
    const sd = B.arr || 's';
    const ent = B.ents && B.ents.find((e) => e.side === sd);
    const ex = ent && ent.pt ? ent.pt[0] : sd === 'n' || sd === 's' ? B.L.GW / 2 : sd === 'w' ? 0 : B.L.GW;
    const ey = ent && ent.pt ? ent.pt[1] : sd === 'w' || sd === 'e' ? B.L.GH / 2 : sd === 'n' ? 0 : B.L.GH;
    const nx = sd === 'w' ? -1 : sd === 'e' ? 1 : 0,
      ny = sd === 'n' ? -1 : sd === 's' ? 1 : 0;
    const tx = sd === 'n' || sd === 's' ? 1 : 0,
      ty = sd === 'w' || sd === 'e' ? 1 : 0;
    const lat = outSlot || 0,
      outD = 0.26;
    return [ex + nx * outD + tx * lat, ey + ny * outD + ty * lat];
  }
  const n = B.L.N[c];
  if (!n) return [B.L.GW / 2, B.L.GH / 2];
  return [n.gx + n.gw / 2, n.gy + n.gh / 2];
}

function tacPsychCompanions(B, P) {
  if (!P || !P.pat) return { fams: [], pol: [] };
  return {
    fams: P.fams.filter((f) => f.type === 'soothe' && !f.boarded && f.f === P.pat.f && f.c === P.pat.c),
    pol: P.pol.filter(
      (p) => p.behavior === 'deesc' && p.holdFam == null && !p.boarded && p.f === P.pat.f && p.c === P.pat.c,
    ),
  };
}

function tacPsychStartNurseAssess(inc, B, P) {
  if (!P || !P.health || P.health.coDone || P.phase === 'rtf' || P.doorLocked) return;
  const h = P.health,
    cm = tacPsychCollabMeta(h);
  h.f = P.pat.f;
  h.c = P.pat.c;
  h.coAssess = 1;
  h.sayCd = 4.5;
  const scNurse = (TAC_PSYCH_SCN[P.scn] || {}).nurse;
  h.speech = scNurse && !h._coAnn ? '我進來會同評估！' + scNurse : '我進來會同救護組一起評估現場狀況與送醫需求！';
  h.speechT = 4.2;
  if (!h._coAnn) {
    h._coAnn = 1;
    radio(inc, h.nm, '收到，我進來' + tacNm(B, P.pat.f, P.pat.c) + '會同救護人員共同評估，確認是否需要送醫。');
    tacEvt(inc, B, 'milestone', cm.nm + '進場會同評估');
  }
}

// 反鎖房門：由患者自行解鎖開門（隔門勸導成功）
function tacPsychUnlockDoor(inc, B, P, byQ) {
  if (!P || !P.doorLocked) return;
  P.doorLocked = 0;
  P.doorUnlockedByTalk = 1;
  for (const k of P.lockKeys || []) {
    B.lk.delete(k);
    B.cd.delete(k);
  }
  P.pat.speech = '好…我相信你們，我把門鎖打開了…';
  P.pat.speechT = 4;
  repGain(0.8, '勸導患者開門', inc);
  radio(
    inc,
    byQ ? byQ.cs : '現場回報',
    '【自行開門】經救護人員耐心隔門勸導，' +
      P.prof.patLbl +
      '情緒趨緩並主動解鎖開門（零財損，評鑑 +0.8）！請進屋接續降階與身體評估。',
  );
  tacEvt(inc, B, 'milestone', '隔門勸導成功，當事人自行解鎖開門');
}

// 反鎖房門：由救助／幫浦消防組破門進入
function tacPsychOnDoorBreak(inc, B, dk, q) {
  const P = B.psych;
  if (!P || !P.doorLocked) return;
  if (P.lockKeys && P.lockKeys.length && !P.lockKeys.includes(dk)) return;
  P.doorLocked = 0;
  P.doorBreached = 1;
  for (const k of P.lockKeys || []) {
    B.lk.delete(k);
    B.cd.delete(k);
  }
  if (P.unresponsive) {
    P.pat.speech = '（意識昏沉，無明顯回應…）';
    P.pat.speechT = 4;
    radio(
      inc,
      q ? q.cs : '現場回報',
      '【破門成功】門鎖已破開！發現' + P.prof.patLbl + '倒臥屋內意識不清，請救護組立即入室執行「身體評估」與緊急送醫！',
    );
    tacEvt(inc, B, 'milestone', '成功破門救治反鎖昏迷患者');
  } else if (P.emo >= 55 && P.phase === 'active') {
    P.emo = Math.min(100, P.emo + 12);
    P.viol = Math.min(100, P.viol + 14);
    P.pat.speech = '你們幹嘛破門！全部退開不要進來！';
    P.pat.speechT = 4.2;
    radio(
      inc,
      q ? q.cs : '現場回報',
      '【破門完成】門鎖已破開，但突發破門驚嚇清醒當事人（情緒升至 ' +
        Math.round(P.emo) +
        '、暴力升至 ' +
        Math.round(P.viol) +
        '），請救護組與警方立即穩控降階！',
    );
    tacEvt(inc, B, 'warn', '破門驚嚇當事人，情緒與暴力短暫上升');
  } else {
    radio(inc, q ? q.cs : '現場回報', '【破門完成】反鎖房門已開通，請救護人員入室接續處置。');
    tacEvt(inc, B, 'milestone', '破門開通反鎖房門');
  }
}

// 安全拒送／交由警方或校方接手結案（無須強制送醫之案類）
function tacPsychDecline(inc, B) {
  const P = B.psych;
  if (!P || P.transported || P.phase === 'rtf') return;
  if (!P.canDeclineNow) {
    msg = '本案臨床評估顯示必須送醫（具器質性急症、強制要件或強制送醫案類），不可簽具拒送！';
    return;
  }
  if (P.doorLocked) {
    msg = '房門仍處於反鎖狀態，請先勸導開門或破門進入完成處置';
    return;
  }
  if (!P.assessed) {
    msg = '請先完成「身體評估」排除器質性急症，才能確認是否可簽具拒送／現場交接';
    return;
  }
  if (P.dvMode && !tacPsychPerpSafe(B, P)) {
    msg = '施暴方尚未隔離！請先請警方牽制隔離施暴方確保受害方安全後再結案';
    return;
  }
  if (P.emo > 50) {
    msg = '當事人情緒溫度仍偏高（' + Math.round(P.emo) + '），請先降階至 50 以下再確認交接／拒送';
    return;
  }
  P.transported = 1;
  P.declined = 1;
  P.resolution = 'decline';
  P.phase = 'done';
  P.pat.state = 'calm';
  B.resc = 1;
  B.noTx = (B.noTx || 0) + 1;
  for (const q of B.sq)
    if (q.task === 'deesc' || q.task === 'assess' || q.task === 'guide' || q.task === 'restrain') {
      q.task = 'idle';
      q.tf = q.f;
      q.tc = q.c;
      q.wk = 0;
      q.psychTgt = null;
    }
  const desc = P.prof.declineDesc || '完成現場身體評估排除急症，簽具拒送結案';
  const eq = B.sq.find((q) => q.ty === 'ems' && !q.down);
  radio(inc, eq ? eq.cs : '現場回報', '【' + P.prof.declineLbl + '】' + desc + '（有效避免不必要送醫，評鑑 +1）！');
  tacEvt(inc, B, 'milestone', P.prof.declineLbl);
  repGain(1, '避免不必要送醫', inc);
  msg = '已完成【' + P.prof.declineLbl + '】安全結案';
}

function tacPsychSameOrAdj(B, a, b) {
  if (!a || !b || a.f < 0 || b.f < 0 || a.f !== b.f) return 0;
  if (a.c === b.c) return 2; // 同室影響最強
  const n = B.L.N[a.c];
  return n && n.nb && n.nb.includes(b.c) ? 1 : 0;
}

function tacPsychGuideTarget(B, tgt) {
  const P = B.psych;
  if (!P || !tgt) return null;
  if (tgt.kind === 'pat') return P.pat;
  if (tgt.kind === 'fam') return P.fams.find((x) => String(x.id) === String(tgt.id)) || null;
  if (tgt.kind === 'pol') return P.pol.find((x) => String(x.id) === String(tgt.id)) || null;
  return null;
}

// 可執行言語降階／引導移動的人員編組（所有玩家可指揮之地面人力，含 11/16/71/救護等；雲梯／機器人／救生艇除外）
function tacPsychHumanSq(q) {
  return !!(q && !q.down && q.ty !== 'robot' && q.ty !== 'ladder' && q.ty !== 'boat');
}

function tacPsychPickGuide(B, code) {
  const P = B.psych;
  if (!P) return;
  const [kind, id] = String(code).split(':');
  if (kind === 'decline') {
    const inc = findInc(TAC.id);
    if (inc) tacPsychDecline(inc, B);
    return;
  }
  if (kind === 'callpol') {
    const inc = findInc(TAC.id);
    if (inc && inc.pol === POL_ST.none) {
      callPol(inc);
      const withH = !!(P.healthPlan && tacPsychCollabMeta(P.healthPlan).waitWithPol);
      msg = withH ? '已轉報 110，警方與衛生局人員將同步趕赴現場' : '已轉報 110，警方巡邏警網正趕赴現場支援';
    }
    return;
  }
  if (kind === 'mate') {
    tacPsychMatePick(B, id);
    return;
  }
  if (kind === 'hold') {
    tacPsychPickHold(B, id);
    return;
  }
  let label;
  if (kind === 'pat') {
    label = P.prof.patLbl || '患者';
  } else if (kind === 'fam') {
    const f = P.fams.find((x) => String(x.id) === String(id));
    if (!f) return;
    label = f.nm + '（' + TAC_PSYCH_FAM_META[f.type].nm + '）';
  } else if (kind === 'pol') {
    const p = P.pol.find((x) => String(x.id) === String(id));
    if (!p) return;
    label = p.cs + '（' + TAC_PSYCH_POL_META[p.behavior].nm + '）';
  } else return;
  // 若目前選取的小組已是可執行引導的人員編組就保留，否則優先自動選取待命救護組或任一待命地面編組
  const curQ = B.sq.find((q) => q.u === TAC.sq);
  if (!tacPsychHumanSq(curQ) || curQ.task === 'station') {
    const eq =
      B.sq.find((q) => q.ty === 'ems' && !q.down && q.task === 'idle') ||
      B.sq.find((q) => tacPsychHumanSq(q) && q.task === 'idle') ||
      B.sq.find((q) => q.ty === 'ems' && !q.down && q.task !== 'station') ||
      B.sq.find((q) => tacPsychHumanSq(q) && q.task !== 'station');
    if (eq) {
      TAC.sq = eq.u;
      TAC.ms = [eq.u];
    }
  }
  TAC.ord = 'guide';
  TAC.guideTgt = { kind, id, label };
  msg = '已選定引導對象【' + label + '】，請點選目標房間或屋外安全區';
}

// 側欄「派員警牽制」：自動挑一組沒在牽制的員警（優先昇階員警），由現場可指揮編組協調前往該名家屬／施暴方身旁
function tacPsychPickHold(B, famId) {
  const P = B.psych,
    inc = findInc(TAC.id);
  if (!P || !inc) return;
  const f = P.fams.find((x) => String(x.id) === String(famId));
  if (!f) return;
  if (f.heldBy != null) {
    msg = f.nm + ' 已有員警牽制中';
    return;
  }
  const p =
    P.pol.find((x) => x.holdFam == null && x.behavior === 'escalate') ||
    P.pol.find((x) => x.holdFam == null && x.behavior === 'watch') ||
    P.pol.find((x) => x.holdFam == null);
  if (!p) {
    msg = '現場沒有可用員警（請先轉報 110 或待警方到場）';
    return;
  }
  const curQ = B.sq.find((q) => q.u === TAC.sq);
  const eq =
    (tacPsychHumanSq(curQ) && curQ.task !== 'station' ? curQ : null) ||
    B.sq.find((q) => q.ty === 'ems' && !q.down && q.task === 'idle') ||
    B.sq.find((q) => tacPsychHumanSq(q) && q.task === 'idle') ||
    B.sq.find((q) => q.ty === 'ems' && !q.down && q.task !== 'station') ||
    B.sq.find((q) => tacPsychHumanSq(q) && q.task !== 'station');
  if (!eq) {
    msg = '需要一組現場可行動編組協調員警';
    return;
  }
  eq._aiGuideTgt = {
    kind: 'pol',
    id: p.id,
    label: p.cs + '（' + TAC_PSYCH_POL_META[p.behavior].nm + '）',
    holdFam: f.id,
  };
  if (tacOrder(inc, eq, 'guide', f.f, f.f < 0 ? 0 : f.c))
    msg = '已請 ' + p.cs + ' 前往牽制隔離' + f.nm + '（' + TAC_PSYCH_FAM_META[f.type].nm + '）';
  TAC.ord = null;
  TAC.guideTgt = null;
}

// 患者手上的器械（決定暴力昇階時救護／警員的受傷機率與嚴重度）
function tacPsychWpn(P) {
  return TAC_PSYCH_WPN[P && P.wpn] || TAC_PSYCH_WPN.fists;
}

// 糟糕結局一：衝動行動（本人來電／自傷危機在情緒失控、被圍逼或失去安撫者時失控）
// 人在高樓且房間有窗 → 跳樓墜落（轉為屋外紅色傷患）；否則就地自傷（轉為止血急救＋擔架後送）
function tacPsychImpulse(inc, B) {
  const P = B.psych,
    pat = P.pat;
  if (!P || P.transported || P.phase !== 'active') return;
  const nd = B.L.N[pat.c];
  const high = tacPsychHigh(B, pat) && nd && nd.wins && nd.wins.length;
  const loc = tacNm(B, pat.f, pat.c);
  P.imp = 100;
  P.emo = Math.max(P.emo, 95);
  if (high) {
    P.transported = 1;
    P.phase = 'done';
    P.resolution = 'jump';
    pat.state = 'fallen';
    pat.f = -1;
    pat.speech = '';
    B.tx = 1;
    tacPatient(inc, B, 0.14 + rng() * 0.12, '現場');
    for (const q of B.sq)
      if (q.task === 'deesc' || q.task === 'assess' || q.task === 'restrain' || q.task === 'guide') {
        q.task = 'idle';
        q.tf = q.f;
        q.tc = q.c;
        q.wk = 0;
        q.psychTgt = null;
      }
    repLose(4, '患者情緒失控', inc);
    radio(
      inc,
      '現場警告',
      '【緊急】患者情緒崩潰，趁隙從' +
        loc +
        '窗邊翻越墜落！樓下已有民眾通報，傷勢危急，救護車立即接手後送（評鑑 -4）！',
    );
    tacEvt(inc, B, 'danger', '患者衝動墜樓（' + loc + '）', 1);
    return;
  }
  P.phase = 'injured';
  pat.state = 'injured';
  P.injT = 0;
  P.viol = Math.min(P.viol, 10);
  P.emo = Math.min(P.emo, 60);
  for (const q of B.sq)
    if (q.task === 'deesc' || q.task === 'restrain' || q.task === 'guide') {
      q.task = 'idle';
      q.tf = q.f;
      q.tc = q.c;
      q.wk = 0;
      q.psychTgt = null;
    }
  repLose(2, '患者情緒失控', inc);
  const w = tacPsychWpn(P);
  radio(
    inc,
    '現場警告',
    '【緊急】患者在' +
      loc +
      '突然以' +
      (w.blade ? w.nm : '身邊物品') +
      '自傷、大量出血！請救護組立即進行「身體評估」止血急救，再擔架後送（評鑑 -2）！',
  );
  tacEvt(inc, B, 'danger', '患者衝動自傷（' + loc + '）', 1);
}
