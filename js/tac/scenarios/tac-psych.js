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
    badge: '⚠ 昇階刺激',
    col: '#f97316',
    lines: [
      '喂！冷靜一點，手給我放下來！',
      '再大吼大叫我就要上銬強制帶走了！',
      '站好別動！不要讓我重複第二次！',
      '你是不是又沒吃藥？',
      '鬧夠了沒？跟我們走！',
      '再不配合我就直接壓制了喔！',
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
    (typeof TAC_CIT_PROFILES !== 'undefined' && TAC_CIT_PROFILES[k]) || {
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
    (typeof TAC_COLLAB_META !== 'undefined' && TAC_COLLAB_META[role]) || {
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
  S.rep = Math.min(100, S.rep + 0.8);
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
  S.rep = Math.min(100, S.rep + 1);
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
    const inc = S.inc.find((i) => i.id === TAC.id);
    if (inc) tacPsychDecline(inc, B);
    return;
  }
  if (kind === 'callpol') {
    const inc = S.inc.find((i) => i.id === TAC.id);
    if (inc && inc.pol === 0 && typeof callPol === 'function') {
      callPol(inc);
      const withH = !!(P.healthPlan && tacPsychCollabMeta(P.healthPlan).waitWithPol);
      msg = withH ? '已轉報 110，警方與衛生局人員將同步趕赴現場' : '已轉報 110，警方巡邏警網正趕赴現場支援';
    }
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
    inc = S.inc.find((i) => i.id === TAC.id);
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
  const high = pat.f > (B.bf || 0) && nd && nd.wins && nd.wins.length;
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
    S.rep = Math.max(0, S.rep - 4);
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
  S.rep = Math.max(0, S.rep - 2);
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

function tacPsychStep(inc, B, dt) {
  const P = B.psych;
  if (!P || P.transported) return;
  // 警方到場時，巡邏警網與隨警同步之公衛人員抵達現場
  if (!P.polArrived && P.prof.polMode !== 'none' && inc.pol >= 2) tacPsychArrivePolHealth(inc, B);
  const pat = P.pat;
  // 現場已無可用救護組：自動向指揮中心請求增派救護車
  if (!B.sq.some((q) => q.ty === 'ems' && !q.down)) {
    P.noEmsT = (P.noEmsT || 0) + dt;
    if (P.noEmsT > 15 && !(P.reqAmbT > S.t) && !inc.train && typeof tacReinf === 'function') {
      P.reqAmbT = S.t + 90;
      radio(inc, '現場回報', '現場已無救護人員，當事人需評估與送醫，請求指揮中心增派救護車！');
      tacReinf(inc, B, 'amb');
    }
  } else P.noEmsT = 0;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // 若正處於 RTF 暴力昇階階段，交由 tacRtfStep 運行警方制伏；這裡只同步視覺座標
  if (P.phase === 'rtf') {
    if (B.rtf && B.rtf.threats && B.rtf.threats[0]) {
      const t = B.rtf.threats[0];
      const syncObj = P.rtfTarget === 'perp' && tacPsychPerp(P) ? tacPsychPerp(P) : pat;
      syncObj.f = t.f;
      syncObj.c = t.c;
      if (t.vgx !== undefined) {
        syncObj.vgx = t.vgx;
        syncObj.vgy = t.vgy;
      }
    }
    return;
  }
  // 自傷後：出血等待止血，拖越久評鑑越差
  if (P.phase === 'injured' && !P.bleedCtl) {
    P.injT = (P.injT || 0) + dt;
    if (P.injT > 90 && !P.injLate) {
      P.injLate = 1;
      S.rep = Math.max(0, S.rep - 2);
      radio(inc, '現場警告', '自傷患者出血超過 90 秒未止血，意識逐漸模糊（評鑑 -2）！請盡快派救護組止血急救！');
    }
  }
  if (P.phase === 'injured' && !pat.carried) {
    pat.ang = pat.ang || 0;
    return;
  }

  // 患者已被約束並隨救護搬運／自願步出撤出中（身旁的友善家屬與 CIT 員警同步隨行陪同就醫）
  if (pat.state === 'restrained' || pat.state === 'walking' || pat.carried) {
    const escQ = B.sq.find((q) => q.psychCarry || (q.task === 'guide' && q.psychTgt && q.psychTgt.kind === 'pat'));
    if (escQ && escQ.f >= 0) {
      pat.carried = 1;
      const qp = tacPsychCellPt(B, escQ.f, escQ.c);
      pat.f = escQ.f;
      pat.c = escQ.c;
      pat.vgx += (qp[0] + 0.18 - pat.vgx) * Math.min(1, dt * 6);
      pat.vgy += (qp[1] + 0.14 - pat.vgy) * Math.min(1, dt * 6);
      let fi = 0;
      for (const f of P.fams) {
        if (f.speechT > 0) f.speechT = Math.max(0, f.speechT - dt);
        if (!f.accompanying || f.boarded) continue;
        f.f = pat.f;
        f.c = pat.c;
        const fx = pat.vgx - 0.22 - fi * 0.12,
          fy = pat.vgy + 0.16;
        fi++;
        f.vgx += (fx - f.vgx) * Math.min(1, dt * 6);
        f.vgy += (fy - f.vgy) * Math.min(1, dt * 6);
        f.ang = Math.atan2(pat.vgy - f.vgy, pat.vgx - f.vgx);
        f.sayCd -= dt;
        if (f.sayCd <= 0) {
          f.sayCd = 5.5 + rng() * 3;
          const wl = TAC_PSYCH_FAM_META.soothe.walkLines;
          f.speech = wl[Math.floor(rng() * wl.length)];
          f.speechT = 3.2;
        }
      }
      let pi = 0;
      for (const p of P.pol) {
        if (p.speechT > 0) p.speechT = Math.max(0, p.speechT - dt);
        if (!p.accompanying || p.boarded) continue;
        p.f = pat.f;
        p.c = pat.c;
        const px = pat.vgx + 0.24 + pi * 0.12,
          py = pat.vgy + 0.18;
        pi++;
        p.vgx += (px - p.vgx) * Math.min(1, dt * 6);
        p.vgy += (py - p.vgy) * Math.min(1, dt * 6);
        p.ang = Math.atan2(pat.vgy - p.vgy, pat.vgx - p.vgx);
        p.sayCd -= dt;
        if (p.sayCd <= 0) {
          p.sayCd = 5.5 + rng() * 3;
          const wl = TAC_PSYCH_POL_META.deesc.walkLines;
          p.speech = wl[Math.floor(rng() * wl.length)];
          p.speechT = 3.2;
        }
      }
    }
    if (pat.speechT > 0) pat.speechT = Math.max(0, pat.speechT - dt);
    if (P.health && P.health.speechT > 0) P.health.speechT = Math.max(0, P.health.speechT - dt);
    return;
  }

  // 1) 計算環境對情緒溫度與暴力傾向的動態影響（昏迷反鎖患者不累積情緒與暴力）
  let dEmo = 0,
    dViol = 0;
  if (P.phase === 'active' && !P.unresponsive) {
    const trM = P.isTrain7 ? 0.65 : 1;
    for (const f of P.fams) {
      if (f.type === 'perpetrator' && P.perpCuffed) continue;
      const rel = tacPsychSameOrAdj(B, f, pat);
      if (f.type === 'perpetrator') {
        if (rel > 0) {
          if (f.heldBy != null) {
            dEmo += 0.12;
            dViol -= 0.35;
          } else {
            const w = (rel === 2 ? 1.25 : 0.68) * trM;
            dEmo += 1.05 * w;
            dViol += 1.2 * w;
          }
        } else if (f.heldBy != null) {
          dViol -= 0.55;
        }
      } else if (f.type === 'hostile' && rel > 0) {
        const w = (rel === 2 ? 1 : 0.45) * trM * (f.heldBy != null ? 0.35 : 1);
        dEmo += 0.92 * w;
        dViol += 0.82 * w;
      } else if (f.type === 'agitate' && rel > 0) {
        const w = (rel === 2 ? 1 : 0.4) * trM * (f.heldBy != null ? 0.15 : 1);
        dEmo += 0.68 * w;
        dViol += 0.5 * w;
      } else if (f.type === 'soothe' && rel === 2) {
        dEmo -= 0.58;
        dViol -= 0.34;
      }
    }

    for (const p of P.pol) {
      const rel = tacPsychSameOrAdj(B, p, pat);
      if (p.behavior === 'escalate' && rel > 0) {
        const w = (rel === 2 ? 1 : 0.45) * trM;
        dEmo += 0.85 * w;
        dViol += 0.9 * w;
      } else if (p.behavior === 'deesc' && rel > 0) {
        const w = rel === 2 ? 1 : 0.5;
        dEmo -= 0.52 * w;
        dViol -= 0.38 * w;
      }
    }

    // 協同專業人員（衛生局／自殺防治／校護輔導師）在同層協助緩解
    if (P.health && P.health.f === pat.f && !P.doorLocked) {
      dEmo -= 0.34;
      dViol -= 0.2;
    }

    // 家暴案件：施暴方已上銬或安全隔離時，現場暴力風險自然大幅消退
    if (P.dvMode && tacPsychPerpSafe(B, P)) {
      dViol -= 0.7;
    }

    // 過度圍逼懲罰：患者同室若超過 2 組人員且無正在降階，易造成壓迫
    const sqHere = B.sq.filter(
      (q) =>
        tacIn(q) &&
        !q.down &&
        q.f === pat.f &&
        (q.c === pat.c || (P.doorLocked && P.lockAdj && P.lockAdj.includes(q.c))),
    );
    const sqInRoom = B.sq.filter((q) => tacIn(q) && !q.down && q.f === pat.f && q.c === pat.c);
    if (!P.doorLocked && sqInRoom.length >= 2 && !sqInRoom.some((q) => q.task === 'deesc')) {
      dEmo += 0.48 * trM;
      dViol += 0.4 * trM;
    }

    // 情緒溫度高時自然連動推升暴力傾向；情緒低時緩慢緩和暴力傾向
    if (!P.dvMode) {
      if (P.emo >= 82) dViol += 0.62 * trM;
      else if (P.emo >= 70) dViol += 0.25 * trM;
      else if (P.emo <= 42) dViol -= 0.55;
    } else if (P.perpCuffed) {
      dViol -= 0.8;
    }

    // 正在進行言語降階（含隔門勸導）時，阻斷大部分自然惡化
    const activeDeesc = sqHere.some((q) => q.task === 'deesc');
    if (activeDeesc && dEmo > 0) dEmo *= 0.3;
    if (activeDeesc && dViol > 0) dViol *= 0.25;

    P.emo = clamp(P.emo + dEmo * dt, 5, 100);
    const maxViol = P.dvMode && P.perpCuffed ? 35 : P.prof.polMode === 'none' ? 38 : 100;
    P.viol = clamp(P.viol + dViol * dt, 0, maxViol);
    // 認知功能受極端情緒微幅波動
    const targetCog = clamp(P.cog0 - (P.emo > 75 ? (P.emo - 75) * 0.35 : 0) + (P.emo < 40 ? 4 : 0), 10, 95);
    P.cog += (targetCog - P.cog) * Math.min(1, dt * 0.25);

    pat.state = P.emo <= 42 ? 'calm' : 'agitated';

    // 暴力傾向過高預警與爆發轉場至 RTF
    if (P.viol >= 82 && S.t - P.lastWarnT > 16) {
      P.lastWarnT = S.t;
      radio(
        inc,
        '現場警告',
        P.dvMode
          ? '施暴方情緒與暴力風險已升至 ' +
              Math.round(P.viol) +
              '！請立即以右欄「👮 牽制」或「引導移動」請警方隔離施暴方，否則即將爆發攻擊！'
          : '當事人暴力傾向已升至 ' +
              Math.round(P.viol) +
              '！請立即以「引導移動」隔離敵意／激化家屬與昇階員警，並進行「言語降階」，否則警方將接手強制上銬！',
      );
    }
    const bad = (TAC_PSYCH_SCN[P.scn] || {}).bad || 'attack';
    // 衝動風險：自傷／本人來電／校園危機在情緒極高、被圍逼、員警刺激或安撫者被帶走時累積
    if (!P.isTrain7 && !P.dvMode && (bad === 'impulse' || (bad === 'both' && P.selfHarm))) {
      const escNear = P.pol.some((p) => p.behavior === 'escalate' && tacPsychSameOrAdj(B, p, pat) > 0);
      let dImp =
        P.emo >= 85
          ? 1.5 * (1 + (sqInRoom.length >= 2 ? 0.7 : 0) + (escNear ? 0.6 : 0) + (P.sootheMoved ? 0.5 : 0))
          : P.emo >= 76
            ? 0.45 * (escNear || sqInRoom.length >= 2 ? 2 : 1)
            : 0;
      if (activeDeesc) dImp = -5;
      else if (P.emo < 70) dImp -= 2.4;
      P.imp = clamp((P.imp || 0) + dImp * dt, 0, 100);
      if (P.imp >= 60 && !P.impWarn) {
        P.impWarn = 1;
        radio(
          inc,
          '現場警告',
          '當事人情緒崩潰、出現' +
            (pat.f > (B.bf || 0) ? '往窗邊／欄杆移動' : '拿起利器比劃自己') +
            '的衝動徵兆（衝動風險 ' +
            Math.round(P.imp) +
            '）！請立即派救護組「言語降階」、減少同室人員並讓安撫者留在身旁！',
        );
        tacEvt(inc, B, 'warn', '當事人出現衝動自傷徵兆');
      }
      if (P.imp < 35) P.impWarn = 0;
      if (P.imp >= 100) {
        tacPsychImpulse(inc, B);
        return;
      }
    }
    if (P.viol >= 96) {
      P.outbreakGrace -= dt;
      if (P.outbreakGrace <= 0) {
        if (bad === 'impulse' && !P.isTrain7 && !P.dvMode) {
          tacPsychImpulse(inc, B);
          return;
        }
        const w = tacPsychWpn(P);
        if (P.dvMode && !P.perpCuffed) {
          tacPsychEscalateRTF(
            inc,
            B,
            w.ico +
              ' 施暴方徹底失控，' +
              (P.wpn === 'fists' ? '猛衝推打現場人員' : '抓起' + w.nm + '攻擊受害方與救護人員'),
          );
          return;
        }
        tacPsychEscalateRTF(
          inc,
          B,
          w.ico + ' 患者暴力傾向失控，' + (P.wpn === 'fists' ? '揮拳推撞現場人員' : '抓起' + w.nm + '攻擊現場人員'),
        );
        return;
      }
    }
  }

  // 1b) 激化型家屬與未受牽制之施暴方，被口頭隔離後會再度靠回受害者／患者身邊
  if (P.phase === 'active')
    for (const f of P.fams) {
      if (f.type === 'perpetrator' && P.perpCuffed) {
        f.driftT = 0;
        continue;
      }
      if ((f.type !== 'agitate' && f.type !== 'perpetrator') || f.heldBy != null) {
        f.driftT = 0;
        continue;
      }
      if (tacPsychSameOrAdj(B, f, pat) > 0) {
        f.driftT = 0;
        continue;
      }
      f.driftT += dt;
      if (f.driftT < f.driftAt) continue;
      f.driftT = 0;
      f.driftAt = f.type === 'perpetrator' ? 18 + rng() * 10 : 24 + rng() * 14;
      const nb = ((B.L.N[pat.c] && B.L.N[pat.c].nb) || []).filter((c) => {
        const n = B.L.N[c];
        return n && n.ty !== 'stair';
      });
      const back = P.doorLocked
        ? P.lockAdj && P.lockAdj[0] !== undefined
          ? P.lockAdj[0]
          : pat.c
        : nb.length && rng() < 0.6
          ? nb[Math.floor(rng() * nb.length)]
          : pat.c;
      f.f = pat.f;
      f.c = back;
      f.isolated = 0;
      f.ox = (rng() - 0.5) * 0.5;
      f.oy = (rng() - 0.5) * 0.44;
      if (f.type === 'perpetrator') {
        radio(
          inc,
          '現場警告',
          '⚠ 施暴方不理會口頭勸離，又衝回' + tacNm(B, f.f, f.c) + '威嚇受害者！請點右欄「👮 牽制」請警方就近壓制隔離。',
        );
        tacEvt(inc, B, 'warn', '施暴方再度逼近受害者');
      } else {
        radio(
          inc,
          '現場回報',
          f.nm +
            '（激化家屬）又跑回' +
            tacNm(B, f.f, f.c) +
            '想「開導」當事人，一直說教幫倒忙反而刺激情緒！可用「👮 牽制」讓員警就近看顧。',
        );
        tacEvt(inc, B, 'warn', '激化家屬（' + f.nm + '）再度靠近當事人');
      }
    }
  // 牽制中的員警跟著家屬／施暴方移動
  for (const p of P.pol) {
    if (p.holdFam == null) continue;
    const f = P.fams.find((x) => x.id === p.holdFam);
    if (!f || (f.type === 'perpetrator' && P.perpCuffed)) {
      p.holdFam = null;
      continue;
    }
    if (p.f !== f.f || p.c !== f.c) {
      p.f = f.f;
      p.c = f.c;
      p.ox = (f.ox || 0) + 0.2;
      p.oy = (f.oy || 0) + 0.12;
    }
  }

  // 2) 角色微幅移動、對話泡泡與視覺同步
  if (!P.unresponsive) {
    pat.paceT -= dt;
    if (pat.paceT <= 0) {
      pat.paceT = pat.state === 'calm' ? 4.5 : 1.6 + rng() * 1.4;
      const amp = pat.state === 'calm' ? 0.05 : 0.22;
      pat.paceOx = (rng() - 0.5) * amp * 2;
      pat.paceOy = (rng() - 0.5) * amp * 2;
    }
    const pBase = tacPsychCellPt(B, pat.f, pat.c);
    const ptx = pBase[0] + pat.paceOx,
      pty = pBase[1] + pat.paceOy;
    const pdx = ptx - pat.vgx,
      pdy = pty - pat.vgy;
    if (Math.hypot(pdx, pdy) > 0.01) pat.ang = Math.atan2(pdy, pdx);
    pat.vgx += pdx * Math.min(1, dt * 3.2);
    pat.vgy += pdy * Math.min(1, dt * 3.2);
  }

  if (pat.speechT > 0) pat.speechT = Math.max(0, pat.speechT - dt);
  pat.sayCd -= dt;
  if (pat.sayCd <= 0 && !P.unresponsive) {
    pat.sayCd = 6.5 + rng() * 4.5;
    const sc = TAC_PSYCH_SCN[P.scn] || TAC_PSYCH_SCN.psychosis;
    const confused =
      P.scn === 'dementia' ||
      P.scn === 'diabetic' ||
      P.scn === 'drunk' ||
      P.scn === 'drunk_street' ||
      P.scn === 'overdose';
    const agiNear = P.fams.some((f) => f.type === 'agitate' && f.heldBy == null && tacPsychSameOrAdj(B, f, pat) === 2);
    const hosNear = P.fams.some(
      (f) =>
        (f.type === 'hostile' || f.type === 'perpetrator') &&
        !(f.type === 'perpetrator' && P.perpCuffed) &&
        f.heldBy == null &&
        tacPsychSameOrAdj(B, f, pat) === 2,
    );
    const escNear = P.pol.some((p) => p.behavior === 'escalate' && tacPsychSameOrAdj(B, p, pat) === 2);
    const hasComp = tacPsychCompanions(B, P);
    const withFriendly = hasComp.fams.length + hasComp.pol.length > 0;
    const hRole = P.health ? P.health.role : '';
    const lines = P.doorLocked
      ? P.dvMode
        ? ['門我鎖起來了！警察有把他隔開了我才敢開門…', '他還在門外吼，我不敢開門！', '救護人員，外面現在安全了嗎？']
        : [
            '不要進來！我把門反鎖了，你們全部退後！',
            '不要硬撞門！有話隔著門講就好…',
            '我現在不想見任何人…讓我一個人靜一靜…',
          ]
      : P.phase === 'handover'
        ? ['不要拉我！手銬很緊…', '我不是壞人…為什麼要銬我…', '手好痛…放開我啦…']
        : P.health && P.health.coAssess && rng() < 0.45
          ? hRole === 'school'
            ? ['校護阿姨…老師…我不是故意的…', '量血氧可以，但不要馬上叫我爸進來罵我…']
            : hRole === 'suicide'
              ? ['你是自殺防治中心的關懷員嗎…', '你們真的不會笑我軟弱嗎…']
              : confused
                ? ['你們要幫我量血壓喔…', '頭好暈…不要太大力…', '這是什麼夾在手指上的？']
                : ['你是衛生局的護理師嗎…？', '量一下血氧跟血糖可以，但不要隨便關我…', '你們真的只是來幫忙評估的嗎…']
          : escNear && P.emo >= 55 && rng() < 0.38
            ? confused
              ? ['警察幹嘛這麼兇！我又沒偷東西！', '叫那個大聲的出去！']
              : ['警察不要靠近我！我又沒有犯罪！', '你再兇我就真的不配合了！', '叫警察退開，我只跟救護人員講！']
            : agiNear && P.emo >= 50 && rng() < 0.45
              ? confused
                ? ['不要一直在那邊唸了！我頭很痛！', '你講的我都聽不懂啦，吵死了！']
                : [
                    '你根本不懂我有多痛苦！別再叫我「不要想那麼多」了！',
                    '什麼叫大驚小怪？！叫他閉嘴！',
                    '就是你每次都在說教，我才更崩潰！',
                    '不要再講大道理了，我如果能想開早就想開了！',
                    '叫他出去！我不想再聽他說「都是為我好」！',
                  ]
              : hosNear && P.emo >= 55 && rng() < 0.35
                ? P.dvMode
                  ? ['不要讓他靠近我！拜託請警察把他帶走！', '他剛剛還打我，不要讓他待在這裡！']
                  : confused
                    ? ['你不要一直罵我啦！好吵！', '不要兇我！']
                    : [
                        '都是你在逼我！不要再罵了！',
                        '叫他走開，我一句都不想跟他吵！',
                        '每次都只會怪我，你們乾脆讓我走算了！',
                      ]
                : P.emo >= 75
                  ? sc.hi.concat(confused || P.dvMode ? [] : ['不要再逼我了！你們全部退後！'])
                  : P.emo >= 45
                    ? sc.mid.concat(confused || P.dvMode ? [] : ['我腦袋很亂…先讓我喘口氣好不好…'])
                    : sc.lo.concat(
                        confused
                          ? withFriendly
                            ? ['有你在旁邊我比較不怕了…']
                            : []
                          : withFriendly
                            ? ['謝謝你們願意聽我講…', '有你在旁邊陪我，我安心多了…']
                            : ['謝謝你們沒有一直唸我…', '好，我試著慢慢冷靜下來…'],
                      );
    pat.speech = lines[Math.floor(rng() * lines.length)];
    pat.speechT = 3.4;
  }

  // 家屬／施暴方位置平滑與對話
  let outFamSlot = 0;
  for (const f of P.fams) {
    if (f.boarded || (f.type === 'perpetrator' && P.perpCuffed)) continue;
    const slot = f.f < 0 ? (outFamSlot++ % 2 === 0 ? -0.78 : 0.78) : 0;
    const fb = tacPsychCellPt(B, f.f, f.c, slot);
    const tx = fb[0] + (f.f < 0 ? 0 : f.ox || 0),
      ty = fb[1] + (f.f < 0 ? 0 : f.oy || 0);
    f.vgx += (tx - f.vgx) * Math.min(1, dt * 4.5);
    f.vgy += (ty - f.vgy) * Math.min(1, dt * 4.5);
    if (f.f === pat.f && f.c === pat.c) f.ang = Math.atan2(pat.vgy - f.vgy, pat.vgx - f.vgx);
    if (f.speechT > 0) f.speechT = Math.max(0, f.speechT - dt);
    f.sayCd -= dt;
    if (f.sayCd <= 0 && (tacPsychSameOrAdj(B, f, pat) > 0 || f.type === 'perpetrator')) {
      f.sayCd = 7.5 + rng() * 5;
      const scf = (TAC_PSYCH_SCN[P.scn] || {}).fam || {};
      const arr =
        f.heldBy != null && f.type === 'perpetrator'
          ? ['警察不要推我！我沒動手了！', '好啦我站在這裡行了吧！']
          : f.heldBy != null && f.type === 'hostile'
            ? ['好啦…我不講了，你們處理。', '我只是氣他不聽話…']
            : f.heldBy != null && f.type === 'agitate'
              ? [
                  '警察先生，我是在開導他欸，怎麼叫我出來…',
                  '好啦我不講了，我只是怕他想不開嘛…',
                  '我真的是為他好啊，現在怎麼說不得…',
                ]
              : (scf[f.type] || []).concat(
                  scf[f.type] || [],
                  (TAC_PSYCH_FAM_META[f.type] || TAC_PSYCH_FAM_META.soothe).lines,
                );
      if (arr.length) {
        f.speech = arr[Math.floor(rng() * arr.length)];
        f.speechT = 3.2;
      }
    }
  }

  // 自主警力位置平滑與偶發提示
  for (const p of P.pol) {
    if (p.boarded) continue;
    const pb = tacPsychCellPt(B, p.f, p.c, p.f < 0 ? p.outSlot || -0.36 : 0),
      hf0 = p.holdFam != null && P.fams.find((x) => x.id === p.holdFam);
    let tx = pb[0] + (p.f < 0 ? 0 : p.ox || 0),
      ty = pb[1] + (p.f < 0 ? 0 : p.oy || 0);
    if (hf0 && hf0.f === p.f) {
      const dx = pat.f === hf0.f ? pat.vgx - hf0.vgx : 0,
        dy = pat.f === hf0.f ? pat.vgy - hf0.vgy : 1,
        dl = Math.hypot(dx, dy) || 1,
        st = Math.min(0.3, dl * 0.38);
      tx = hf0.vgx + (dx / dl) * st;
      ty = hf0.vgy + (dy / dl) * st;
    }
    p.vgx += (tx - p.vgx) * Math.min(1, dt * 4.5);
    p.vgy += (ty - p.vgy) * Math.min(1, dt * 4.5);
    const hf = p.holdFam != null && P.fams.find((x) => x.id === p.holdFam);
    if (hf) p.ang = Math.atan2(hf.vgy - p.vgy, hf.vgx - p.vgx);
    else if (p.f === pat.f) p.ang = Math.atan2(pat.vgy - p.vgy, pat.vgx - p.vgx);
    else if (p.f < 0) {
      const sd = B.arr || 's';
      p.ang = sd === 'n' ? Math.PI / 2 : sd === 's' ? -Math.PI / 2 : sd === 'w' ? 0 : Math.PI;
    }
    if (p.speechT > 0) p.speechT = Math.max(0, p.speechT - dt);
    p.sayCd -= dt;
    if (p.sayCd <= 0) {
      p.sayCd = p.behavior === 'escalate' ? 7 + rng() * 4 : 11 + rng() * 6;
      const pm = TAC_PSYCH_POL_META[p.behavior];
      const arr = p.f < 0 && p.behavior === 'watch' && pm.outLines ? pm.outLines : pm.lines;
      if (arr.length && (p.behavior !== 'watch' || rng() < 0.55) && (p.f < 0 || p.f === pat.f)) {
        p.speech = arr[Math.floor(rng() * arr.length)];
        p.speechT = 3.2;
      }
    }
  }

  // 協同專業人員（衛生局公衛師／自殺防治訪視員／校護輔導老師）：平滑移動與狀態對話
  if (P.health) {
    const h = P.health,
      cm = tacPsychCollabMeta(h);
    let htx, hty;
    if (h.coAssess && h.f === pat.f && h.c === pat.c) {
      htx = pat.vgx - 0.26;
      hty = pat.vgy + 0.22;
    } else {
      const hb = tacPsychCellPt(B, h.f, h.c, h.f < 0 ? h.outSlot || 0.54 : 0);
      htx = hb[0] + (h.f < 0 ? 0 : h.ox || 0);
      hty = hb[1] + (h.f < 0 ? 0 : h.oy || 0);
    }
    h.vgx += (htx - h.vgx) * Math.min(1, dt * 4.5);
    h.vgy += (hty - h.vgy) * Math.min(1, dt * 4.5);
    if (h.f === pat.f && h.c === pat.c) h.ang = Math.atan2(pat.vgy - h.vgy, pat.vgx - h.vgx);
    else if (h.f < 0) {
      const sd = B.arr || 's';
      h.ang = sd === 'n' ? Math.PI / 2 : sd === 's' ? -Math.PI / 2 : sd === 'w' ? 0 : Math.PI;
    }
    if (h.speechT > 0) h.speechT = Math.max(0, h.speechT - dt);
    h.sayCd -= dt;
    if (h.sayCd <= 0 && P.phase === 'active') {
      h.sayCd = h.coAssess ? 5.5 + rng() * 3 : 10 + rng() * 5;
      const scN = (TAC_PSYCH_SCN[P.scn] || {}).nurse;
      const lines = h.coAssess
        ? (cm.assess || []).concat(scN ? [scN] : [])
        : h.coDone
          ? cm.done || []
          : (cm.wait || []).concat(scN ? [scN] : []);
      if (lines.length) {
        h.speech = lines[Math.floor(rng() * lines.length)];
        h.speechT = 3.6;
      }
    }
  }
}
