// 戰術面板底部：管制牌看板與指揮指令列
'use strict';
// 管制牌看板：依狀態分欄（入室作業、屋外勤務、RIT、換瓶休息、待命、站點後勤）
/** @param {Squad} q */
function tacCat(q) {
  if (q.task === 'station' || q.task === 'fwdgo') return 'stn';
  if (q.down || tacIn(q)) return 'in';
  if (q.task === 'rit' || q.task === 'ritgo') return 'rit';
  if (
    q.ty !== 'ladder' &&
    q.ty !== 'robot' &&
    q.ty !== 'boat' &&
    q.ty !== 'ems' &&
    (q.refill || q.prev || q.air < 1 || (q.fat > 0.5 && q.task === 'idle'))
  )
    return 'rest';
  if (q.task === 'idle' && !q.tmv) return 'idle';
  return 'out';
}
const TAC_COLS = [
  ['in', '入室作業'],
  ['out', '屋外勤務'],
  ['rit', 'RIT'],
  ['rest', '換瓶・休息'],
  ['idle', '待命'],
  ['stn', '站點・後勤'],
];
// 單位看板：攜帶水線（瞄子）
/** @param {TacticalState} B @param {Squad} q */
function tacNoz(B, q) {
  if (q.ty === 'ladder') return q.task === 'master' && q.line ? '雲梯瞄子' : '無';
  if (q.task === 'sky') return '車頂砲塔（朝天瞄）';
  if ((q.ty === 'pump' || q.vol) && (q.line || TAC_WET[q.task])) {
    const cl = q.f >= 0 && typeof tacCel === 'function' ? tacCel(B, q.f, q.c) : null;
    const useFoam = typeof tacFoamUse === 'function' ? tacFoamUse(B, q, cl) : false;
    const sup = q.vol && q.lu ? B.sq.find((x) => x.u === q.lu) : null;
    const nz = useFoam
      ? '🫧 泡沫瞄（ROE）'
      : q.task === 'trans' || q.task === 'cover' || q.task === 'guard' || B.out || q.code === '57'
        ? '2.5 吋瞄子'
        : '1.5 吋瞄子';
    return sup ? nz + '（' + sup.cs + '）' : nz;
  }
  if (q.ty === 'pump' || q.ty === 'resc' || q.ty === 'crew' || q.ty === 'vent')
    return q.ty === 'pump' ? '無' : '滅火器';
  return '無';
}
// 單位看板：攜帶裝備（同步車輛實際改裝器材與目前任務）
const TAC_PORT = [
  ['高解析熱顯像儀＋個人型', '個人型熱顯像儀'],
  ['高解析熱顯像儀', '高解析熱顯像儀'],
  ['熱顯像儀（TIC）', 'TIC'],
  ['RIT 包（高壓快充管＋拖行帶）', '快充 RIT 包'],
  ['RIT 包（備用氣瓶與面罩）', 'RIT 包'],
  ['RIT 快速救援包', 'RIT 包'],
  ['破壞器材組', '破門器具'],
  ['三用敲棒', '三用敲棒'],
  ['電動破壞剪', '電動剪'],
  ['油壓剪', '油壓剪'],
  ['電動撐開器', '電動撐開器'],
  ['油壓撐開器', '油壓撐開器'],
  ['電動軍刀鋸', '電動軍刀鋸'],
  ['軍刀鋸', '軍刀鋸'],
  ['照明索', '照明索'],
  ['光離子化偵測器（PID）', '光離子化偵測器（PID）'],
  ['五用氣體偵測器', '五用氣體偵測器'],
  ['正壓排煙機', '送風機'],
  ['負壓排煙機與排煙管', '排風機'],
  ['SKED 軟式擔架', 'SKED 擔架'],
  ['生命探測器', '生命探測器'],
  ['大傷包', '大傷包'],
  ['醫療帳篷', '醫療帳篷'],
];
/** @param {TacticalState} B @param {Squad} q */
function tacGear(B, q) {
  if (q.ty === 'ladder' || q.ty === 'robot' || q.ty === 'boat') return '';
  if (q.mil) return '圓鍬工具組、簡易急救包、照明（無 SCBA／TIC；體能比照消防菜鳥）';
  if (q.tcert) return '簡易急救包、手電筒（無 TIC）';
  if (q.ty === 'ems') {
    const gs = typeof hqGearStats === 'function' ? hqGearStats().ems : null;
    const eg = [q.als ? 'ALS 進階急救包' : 'BLS 基礎救護包', '血糖血氧機'].concat(
      B.psych ? ['保護性約束帶'] : ['長背板', '頸圈'],
    );
    if (gs && gs.stabVest) eg.unshift('防刺背心');
    return eg.join('、');
  }
  const uObj = typeof S !== 'undefined' && S.units ? S.units.find((x) => x.id === q.u) : null;
  const eq = uObj && typeof carries === 'function' ? carries(uObj) : EQ[q.code] || [],
    g = [];
  for (const [k, n] of TAC_PORT) {
    if (!eq.includes(k)) continue;
    if ((n === 'RIT 包' || n === '快充 RIT 包') && !(q.task === 'rit' || q.task === 'ritgo')) continue;
    if ((n === '送風機' && !(B.ppv && q.task === 'ppv')) || (n === '排風機' && q.task !== 'npv')) continue;
    if (n === '生命探測器' && !(q.task === 'search' || q.task === 'search2' || q.task === 'locate')) continue;
    if (n === 'SKED 擔架' && !(q.task === 'search' || q.task === 'search2' || (q.carry && !q.escort))) continue;
    if (
      (n === '油壓剪' ||
        n === '電動剪' ||
        n === '油壓撐開器' ||
        n === '電動撐開器' ||
        n === '軍刀鋸' ||
        n === '電動軍刀鋸') &&
      q.task !== 'force' &&
      q.task !== 'dctrl' &&
      q.task !== 'extr' &&
      !(q.task === 'pitchlad' && q.ladCut)
    )
      continue;
    g.push(n);
  }
  if (q.escort && q.buddyMask && !g.includes('共生面罩')) g.unshift('共生面罩');
  if (q.task === 'gas' && !g.includes('氣體偵測器')) g.push('氣體偵測器');
  if (tacTIC(q) && !g.some((x) => /TIC/.test(x))) g.unshift('TIC');
  if (!tacTIC(q) && q.ty !== 'med') g.push('無 TIC');
  if (q.vol) g.push('手電筒');
  return g.join('、') || '—';
}
// 單位看板：現行動作（括號內）
/** @param {TacticalState} B @param {Squad} q */
function tacDoing(B, q) {
  if (q.down) return '';
  if (q.tmv) return '移車中';
  if (q.mkT > 0) return '接上肺力閥中';
  if ((!tacIn(q) || q.task === 'fwdref') && q.refill === 'none') return '沒有備用氣瓶，等救助車（71）開設充填區';
  if ((!tacIn(q) || q.task === 'fwdref') && q.refill) return '換瓶中';
  if (q.task === 'dress') return '換裝中';
  if (!tacReady(q)) return q.off ? '整裝、交 passkey 中' : '整裝中';
  if (q.task === 'idle') return q.f >= 0 ? '原地待命' : '';
  if (q.task === 'exit') return q.f >= 0 ? (q.nf !== q.f && q.mt ? '下樓梯中' : '撤出中') : '';
  if (q.carry && q.escort) {
    if (q.escWait) return '高溫阻隔・避熱待援';
    if (q.buddyMask) return q.nf !== q.f && q.mt ? '共生面罩引導下樓中' : '共生面罩通過濃煙中';
    return q.nf !== q.f && q.mt ? '徒步引導下樓中' : '徒步引導撤出中';
  }
  if (q.carry) return q.nf !== q.f && q.mt ? '搬運下樓中' : '搬運中';
  if (q.carryGas) return q.nf !== q.f && q.mt ? '搬離瓦斯桶下樓中' : '搬離瓦斯桶撤出中';
  if (q.task === 'veis') return tacVeisDoing(q);
  if (q.dpK) return q.line && q.pf > 0 ? '門控：開關門脈衝射水（第 ' + (q.dpN + 1) + ' 輪）' : '門控：開門觀察煙況';
  if (q.cSwpK) return '入室前掃射天花板';
  const at = q.f >= 0 && q.f === q.tf && q.c === q.tc;
  if (q.task === 'trans' && q.tHold) return '持線警戒（' + (q.tWhy || '控溫待命') + '）';
  if (q.task === 'sky' || q.task === 'trans' || q.task === 'cover' || (q.ty === 'ladder' && q.task === 'master'))
    return q.line && q.pf > 0 ? '射水中' : '等待出水';
  if (q.ty === 'ladder')
    return q.task === 'aeriallad'
      ? q.ext < 1
        ? '展開直線雲梯中'
        : q.ladCut
          ? '自動剪除鐵窗中'
          : '固定雲梯出入口維持中'
      : q.ext < 1
        ? '架設雲梯中'
        : '作業中';
  if (q.task === 'pitchlad') return q.ladCut ? '自動剪除鐵窗中' : q.side === q.ws ? '架設雙節梯中' : '前往架梯側';
  if ((q.task === 'force' || q.task === 'dctrl') && q.f < 0)
    return q.frc > 0 || q.wk > 0 ? '破壞中' : q.side === q.dside ? '控門中' : '前往入口';
  if (q.task === 'reel' && q.rl)
    return ['前往收線', '關瞄子洩壓', '沿水帶拖出水線', '捲收水帶上車'][q.rl.ph] + (q.rl.door ? '（入口）' : '');
  if (q.tf >= 0 && !at) {
    if (q.f < 0)
      return q.line
        ? q.ent && q.ent.isLad
          ? '拉水線登梯入室'
          : '延伸水線、前往入口'
        : q.ent && q.ent.isLad
          ? '登梯入室中'
          : '前往入口';
    return q.mt && q.nf !== q.f ? '爬樓梯中' : q.knk > 0 ? '敲門呼叫中' : q.frc > 0 ? '破門中' : '移動中';
  }
  const D = {
    attack: q.line && q.pf > 0 ? '射水中' : '等待出水',
    hold: '守線中',
    confine: q.line && q.pf > 0 ? '射水降溫中' : '等待出水',
    guard: '射水中',
    search: '搜索中',
    search2: '搜索中',
    carrygas: '關閉瓦斯閥、準備搬離',
    overhaul: '翻搜中',
    force: '破壞中',
    dctrl: q.dcd ? '控門中' : '關門中',
    vent:
      q.f >= 0 && typeof tacWinBreakNeed === 'function' && tacWinBreakNeed(B, tacCel(B, q.f, q.c), 0)
        ? '破窗排煙中'
        : '開窗排煙中',
    npv: '排煙中',
    hydro: '排煙中',
    gas: '偵測中',
    shore: '支撐中',
    relay: '中繼送水中',
    rit: '待命中',
    ritgo: '救援中',
    vvent: '開孔中',
    stand: '加壓中',
    fwdgo: '設置中',
    fwdref: '換瓶休息中',
    station: '駐守中',
    roofres: '救援中',
    ident: B.eod ? '爆裂物偵檢中' : '偵檢中',
    plug: '止漏中',
    drain: B.pwOn ? '等待電力公司斷電' : '抽水排水中',
    bsrch: q.bCarry && q.bCarry.length ? '載回 ' + q.bCarry.length + ' 人返岸' : '水面搜救中',
    throw: '拋繩救援中',
    trv: '架設橫渡繩中',
    rtf:
      q.hotLagT > 0
        ? '察覺熱區異狀…'
        : q.rtfPh === 'retreat'
          ? '熱區突變・緊急撤退'
          : q.rtfPh === 'treat'
            ? '暖區止血處置中'
            : q.rtfPh === 'out'
              ? '隨警撤回冷區'
              : '隨警進入暖區',
    deesc: '言語降階中',
    assess: '身體評估與要件判定中',
    guide: q.psychTgt ? '引導【' + q.psychTgt.label + '】移動中' : '引導移動中',
    restrain: '保護性約束處置中',
  };
  return D[q.task] || '作業中';
}
/** @param {Incident} inc @param {TacticalState} B @param {Squad} q @param {number} i */
function tacTagHTML(inc, B, q, i) {
  const acc = tacAcc(B),
    tele = !!((q.vcfg && q.vcfg.scbaTele) || (typeof hqGearStats === 'function' && hqGearStats().fire.telePass)),
    showAir = acc || tele,
    inT = tacIn(q) && q.inT ? S.t - q.inT : 0;
  const dn = tacDoing(B, q),
    tName = q.task === 'carry' && q.escort ? '引導撤離' : tacQN(B, q) || q.task;
  const task = q.down
    ? '倒地待救（MAYDAY）'
    : (q.task === 'idle' ? '待命' : q.task === 'station' ? tacStnDef(q.stn).n : tName) +
      (q.prev ? '（換瓶後續行）' : dn ? '（' + dn + '）' : '');
  const noz = tacNoz(B, q),
    gear = tacGear(B, q),
    sk = tacSk(q);
  const offS = TAC.off && TAC.off.some((o) => o.u.id === q.u);
  const loc =
    offS && !tacIn(q) && (q.task === 'idle' || q.ty === 'pump')
      ? '已抵達（畫面外）'
      : q.ty === 'ladder' && q.lf !== undefined && q.task !== 'idle'
        ? '雲梯→' + tacNm(B, q.lf, q.lc)
        : tacIn(q)
          ? tacNm(B, q.f, q.c)
          : q.ty === 'pump' || q.ty === 'ladder'
            ? q.tmv
              ? '移車往' + TAC_SDN[q.tgt] + '側'
              : TAC_SDN[q.tside] + '側'
            : '屋外';
  let air = '';
  const hasAir = q.ty !== 'robot' && q.ty !== 'ladder' && q.ty !== 'boat' && q.ty !== 'ems';
  if (hasAir && tacIn(q) && !q.mk && !B.wild && !B.water && !B.rtf) {
    air = '<span class="sub" title="在安全區，尚未接上肺力閥，不耗氣">面罩未接</span>';
  } else if (hasAir) {
    const airCol = q.air < 0.33 ? 'var(--red)' : q.air < 0.5 ? 'var(--amb)' : 'var(--grn)';
    air = showAir
      ? '<span class="tbar" title="' +
        (tele && !acc ? 'SCBA／數位遙測救命器即時回傳' : '人員管制板監測') +
        '">' +
        '<i style="width:' +
        Math.round(q.air * 100) +
        '%;background:' +
        airCol +
        '"></i></span>' +
        (tele
          ? '<span class="sub" style="color:var(--blu);font-family:var(--mono)" title="數位遙測氣量">' +
            Math.round(q.air * 100) +
            '%</span>'
          : '')
      : '<span class="sub">氣量 ？</span>';
  }
  if (showAir && q.mk && tacIn(q) && q.airK > 1.3)
    air +=
      '<span class="sub" style="color:var(--amb)" title="高溫、破門、爬樓梯、搬運或使用共生面罩共用氣瓶讓耗氣變快">耗氣×' +
      q.airK.toFixed(1) +
      '</span>';
  const pr = typeof tacTaskProg === 'function' ? tacTaskProg(inc, B, q) : null;
  const prHtml = !pr
    ? ''
    : pr.wait
      ? '<div class="mprog"><span class="mwait' +
        (pr.col === '#ef4444' ? ' err' : pr.hold ? ' hold' : '') +
        '">' +
        (pr.hold ? '⏸ ' : '⏳ ') +
        esc(pr.wait) +
        '</span></div>'
      : '<div class="mprog"><span class="mpbar' +
        (pr.pulse ? ' pulse' : '') +
        '"><i style="width:' +
        (pr.p !== undefined ? Math.max(4, Math.round(pr.p * 100)) : 100) +
        '%;background:' +
        (pr.col || '#34d399') +
        '"></i></span>' +
        '<span class="sub">' +
        (pr.step ? '<b class="mstep">' + pr.step + '</b> ' : '') +
        esc(pr.l) +
        (pr.p !== undefined && !pr.pulse ? ' ' + Math.round(pr.p * 100) + '%' : '・進行中') +
        (pr.warn ? ' ⚠' + esc(pr.warn) : '') +
        '</span></div>';
  const emsStab = q.ty === 'ems' && typeof hqGearStats === 'function' && hqGearStats().ems.stabVest;
  const badges = [
    q.ty === 'ems'
      ? '<i class="ppe" style="background:' +
        (q.volEms ? '#0369a1' : q.als ? '#0284c7' : '#2563eb') +
        '" title="' +
        (q.volEms
          ? '鳳凰救護義消第三人協勤：3人 ALS 編組＋就地快速搬運（Scoop & Run）'
          : q.als
            ? '高級救護技術員（ALS 3人編制）'
            : '中級／基礎救護組（BLS 2人編制）') +
        '">' +
        (q.volEms ? '🦅ALS·鳳凰3人' : q.als ? 'ALS' : 'BLS') +
        '</i>'
      : '',
    emsStab
      ? '<i class="ppe" style="background:#0f172a;border:1px solid #38bdf8" title="已配發全市防刺背心：暴力與約束受傷機率 -70%、傷害 -60%">🦺防刺背心</i>'
      : '',
    q.rtfLock
      ? '<i class="ppe" style="background:' +
        (q.rtfPh === 'retreat' ? '#b91c1c' : '#2563eb') +
        '" title="正由警方護衛執行 RTF 任務，返抵冷區或威脅排除後恢復消防控制">' +
        (q.rtfPh === 'retreat' ? '⚡RTF急撤' : '🔒RTF隨警') +
        '</i>'
      : '',
    q.escort && q.carry
      ? q.escWait
        ? '<i class="ppe" style="background:#b91c1c" title="撤離路線皆為高溫區，帶民眾就地避難待援">🔥避熱待援</i>'
        : q.buddyMask
          ? '<i class="ppe" style="background:#0284c7" title="與可行動民眾共用共生面罩通過濃煙，氣瓶消耗加快">🫧共生面罩</i>'
          : '<i class="ppe" style="background:#15803d" title="徒步引導可行動民眾優先沿無煙路線撤離">🚶引導民眾</i>'
      : '',
    B.sop && !q.pc && !q.rtfLock
      ? '<i class="ppe sopb" title="依標準作業（SOP）自動行動；你一下令就歸你指揮">SOP</i>'
      : B.sop && q.pc && !q.rtfLock
        ? '<button class="unsop" data-tunsop="' + q.u + '" title="解除手動接管，交回 SOP 自動指揮">交回SOP</button>'
        : '',
    typeof tacFoamUse === 'function' && tacFoamUse(B, q, q.f >= 0 ? tacCel(B, q.f, q.c) : null)
      ? '<i class="ppe" style="background:#0e7490" title="依 ROE 策略自動出泡沫瞄（可於 ROE 設定頁切換）">🫧泡沫</i>'
      : '',
    q.cafs ? '<i class="ppe" style="background:#2a6a5a" title="CAFS：省水 35% 並依 ROE 自動出泡沫瞄">CAFS</i>' : '',
    q.vcfg && q.vcfg.repeater
      ? '<i class="ppe" style="background:#375a7f" title="車載數位無線電＋中繼台：提升全場指令穩定度">📡中繼</i>'
      : '',
    q.ppe && q.ppe !== 'F' && !q.sdb && (!q.tcert || q.mil) ? '<i class="ppe">' + TAC_PPE[q.ppe].n + '</i>' : '',
    q.cont ? '<i class="ppe cont">污染</i>' : '',
    q.ma ? '<i class="ppe" style="background:#3d5a80">' + maGrp(q.ma).replace(/市消防局|縣消防局/, '') + '</i>' : '',
    q.usar
      ? '<i class="ppe" style="background:#6a4a9a">特搜</i>'
      : (q.sk && q.sk !== 'reg') || q.rookie
        ? '<i class="ppe" style="background:' +
          (q.sk === 'mil'
            ? q.milTier === 'reserve'
              ? '#ca8a04'
              : '#4d7c0f'
            : q.sk === 'tcert'
              ? '#ea580c'
              : q.sk === 'volp'
                ? '#4e7c36'
                : q.sk === 'vol_ems'
                  ? '#2d6fa3'
                  : q.sk === 'vol_resc'
                    ? '#b97122'
                    : q.sk === 'vol_log'
                      ? '#3e7482'
                      : '#7a6a3a') +
          '">' +
          sk.n +
          (q.civMask ? '·面罩' : '') +
          '</i>'
        : '',
  ].join('');
  const gearHtml =
    q.ty === 'robot' || q.ty === 'boat'
      ? ''
      : tacNoFire(B) && !q.line && !B.chem
        ? gear
          ? '<div class="mg"><span class="sub">裝備</span> ' + gear + '</div>'
          : ''
        : '<div class="mg"><span class="sub">水線</span> ' +
          noz +
          (gear ? '　<span class="sub">裝備</span> ' + gear : '') +
          '</div>';
  const fatHtml =
    hasAir && q.fat > 0.4
      ? '<span class="sub" style="color:' +
        (q.fat > 0.7 ? 'var(--red)' : 'var(--amb)') +
        '">疲勞 ' +
        Math.round(q.fat * 100) +
        '%</span>'
      : '';
  return (
    '<div class="mtag ty-' +
    q.ty +
    (q.vol ? (q.sk === 'volp' ? ' volp' : ' vol') : '') +
    (q.u === TAC.sq || TAC.ms.indexOf(q.u) >= 0 ? ' sel' : '') +
    (q.down ? ' dn' : '') +
    (q.task === 'idle' && S.t - (q.seen || 0) < 15 ? ' new' : '') +
    '" data-tsq="' +
    q.u +
    '">' +
    '<div class="mh"><b>' +
    (i < 9 ? i + 1 + ' ' : '') +
    q.cs +
    '</b><span>' +
    badges +
    (TAC_TYN[q.ty] || '') +
    ' ' +
    q.n +
    '人</span></div>' +
    '<div class="mb"><div><span class="sub">任務</span> ' +
    task +
    (q.line ? ' 💧' + (q.burst > 0 ? '燒破' : Math.round(q.pf * 100) + '%') : '') +
    '</div>' +
    prHtml +
    gearHtml +
    '<div class="mf"><span class="sub">' +
    loc +
    '</span>' +
    (inT && showAir ? '<span class="sub">入室 ' + tacRF(inT) + '</span>' : '') +
    air +
    fatHtml +
    '</div></div></div>'
  );
}
// 指令能否下給這一組：回傳不可執行的原因（'' 表示可以）；需點目標的指令只看小組本身，目標相關的限制等點了再判斷
/** @param {TacticalState} B @param {Squad} q @param {string} k */
function tacOrdWhy(B, q, k) {
  if (q.rtfLock) return '該組正由警方護衛執行 RTF 任務，暫時不受消防單獨控制';
  if (/^ppe/.test(k))
    return q.ty === 'ladder' || q.ty === 'robot' || q.ty === 'boat'
      ? '此組不需換裝'
      : tacIn(q)
        ? '人員在室內，需先撤出才能換裝'
        : q.down
          ? '該組已倒地'
          : q.task === 'station'
            ? '駐守站點中，請先撤除站點'
            : '';
  if (k === 'dcool')
    return tacIsBasicVol(q)
      ? '拒絕：' + tacSk(q).n + '限屋外水線，不執行室內門控冷卻（可改派義消+或正職）'
      : q.ty !== 'pump' && q.sk !== 'volp'
        ? '門控冷卻需要幫浦組或義消+（帶水線）'
        : q.sk === 'volp' && !tacVolPump(B) && !(B.sp && B.sp.on)
          ? '現場無停妥之警消幫浦車可供拉水線'
          : tacRefuse(B, q, k);
  if (k === 'veis')
    return q.ty === 'robot'
      ? '機器人無法執行'
      : q.sdb
        ? '自衛消防編組不執行入室搜救'
        : q.tcert
          ? 'T-CERT 防災士僅執行安全區輕搜救'
          : tacIsBasicVol(q)
            ? '拒絕：' + tacSk(q).n + '不執行入室搜救（可改派義消+或正職）'
            : tacIn(q)
              ? '人員要在屋外（由窗口進入）'
              : B.out
                ? '室外場景不適用'
                : '';
  if (tacIsBasicVol(q) && TAC_VOLNO[k])
    return '拒絕：' + tacSk(q).n + '僅負責外圍水線、後勤與乾淨空間初搜，不執行高危任務（可改派義消+或正職）';
  const t = TAC_NEEDT[k],
    pr = (
      B.L.N.find((n) => n.ty === 'room' && n.wins && n.wins.some((w) => B.sd[w].road)) ||
      B.L.N.find((n) => n.ty === 'room')
    ).c;
  let why =
    k === 'truck'
      ? tacCan(B, q, 'truck')
      : k === 'roofres' || k === 'roof'
        ? tacCan(B, q, k, B.F - 1, 0)
        : tacCan(B, q, k, t ? B.bf : -1, t ? pr : 0);
  // 要點目標的指令：試探的空間不合適（例如沒有受困者）時，改找全場有沒有任何可以執行的目標（每組每指令快取 1 秒）
  if (why && t && !/高度|道路|窗|地下|樓梯|搜索|頂樓|房間|請點/.test(why)) {
    const C = TAC.wc || (TAC.wc = {}),
      ck = q.u + '|' + k,
      e = C[ck];
    if (e && Math.abs(S.t - e.t) < 1) why = e.w;
    else {
      for (const x of B.cells)
        if (x.ty !== 'stair' && !tacCan(B, q, k, x.f, x.c)) {
          why = '';
          break;
        }
      C[ck] = { t: S.t, w: why };
    }
  }
  return why && !(t && /高度|道路|窗|地下|樓梯|搜索|頂樓|房間|請點/.test(why)) ? why : tacRefuse(B, q, k);
}
// 水線下方一行：供水車 出水 N kg/cm²（影響原因）
/** @param {Incident} inc @param {TacticalState} B @param {Squad} q @param {number} L */
function tacLineWhy(inc, B, q, L) {
  const sup = q.src === 'sp' ? '連結送水管' : (B.sq.find((x) => x.u === q.lu) || q).cs;
  if (!q.line) return '<div class="tlr"><i>未分到水：可用 ' + L + ' 線已用完（增加幫浦車或接水源）</i></div>';
  const base = q.task === 'trans' || q.task === 'cover' || q.task === 'guard' ? 5 : 7,
    wo = waterOK(inc);
  const kg = wo ? Math.round(base * Math.max(0, q.pf) * 10) / 10 : 0;
  const why = (q.pfR || []).map((r) => r[0]);
  if (!wo) why.unshift('水源見底，射水中斷');
  return (
    '<div class="tlr">' +
    esc(sup) +
    ' 出水 <b>' +
    kg +
    '</b> kg/cm²（' +
    (why.length
      ? why.map((w) => (/−|見底|燒破|沒有|未接/.test(w) ? '<i>' + esc(w) + '</i>' : esc(w))).join('、')
      : '正常') +
    '）</div>'
  );
}
// 指令說明拆成欄位：可執行／目標／效果／注意
function tacDescF(d) {
  d = tacRStr(d);
  const p = d.split('｜');
  return p.length < 3 ? { fx: d } : { who: p[0], tgt: p[1], fx: p[2], note: p[3] || '' };
}
// 指令面板：上方說明列（選取的小組、滑過或選定的指令說明與不可執行原因），下方依類別分組的按鈕
/** @param {Incident} inc @param {TacticalState} B */
function tacCmdHTML(inc, B) {
  const qs = tacSelList(B),
    hzOn = !!B.chem || !!B.eod || tacPPECap(inc).A > 0 || B.sq.some((q) => q.epa || q.ty === 'hazmat');
  /** @type {Record<string, string>} */
  const why = {};
  TAC.cwhy = why;
  const btn = (o) => {
    const k = o[0],
      t = TAC_NEEDT[k],
      on2 = B.out && TAC_OUTN[k];
    let ok = 0,
      r = '';
    for (const q of qs) {
      const w = tacOrdWhy(B, q, k);
      if (!w) ok++;
      else if (!r) r = (qs.length > 1 ? q.cs + '：' : '') + w;
    }
    if (!qs.length) r = '請先選擇小組';
    if (!ok) why[k] = r;
    const cls = (TAC.ord === k ? 'on ' : '') + (ok ? '' : 'dis ') + (t ? 'otg' : 'onw');
    return (
      '<button data-tord="' +
      k +
      '" class="' +
      cls +
      '"><i class="emo">' +
      (TAC_EMO[k] || '') +
      '</i>' +
      (on2 ? on2[0] : o[1]) +
      (qs.length > 1 && ok && ok < qs.length ? ' <i class="cnt">' + ok + '/' + qs.length + '</i>' : '') +
      (o[2] ? ' <span class="key">' + o[2] + '</span>' : '') +
      '</button>'
    );
  };
  let h = '',
    hid = 0;
  /** @type {any[]} 本案顯示中的指令（依群組順序），供手機「常用」列挑選 */
  const shown = [];
  for (const gp of TAC_GRP) {
    if (
      (gp[0] === '化災' && !hzOn) ||
      (gp[0] === '野火' && !B.wild) ||
      (gp[0] === 'RTF' && !(B.rtf && !B.rtf.cleared) && !TAC.allCmd) ||
      (gp[0] === '精神急症' && !B.psych && !TAC.allCmd)
    )
      continue;
    const os = gp[1].filter((o) => TAC.allCmd || TAC.ord === o[0] || tacCmdRel(B, o[0]));
    hid += gp[1].length - os.length;
    if (!os.length) continue;
    shown.push(...os);
    h += '<div class="tgrp"><span class="tgl">' + gp[0] + '</span>' + os.map(btn).join('') + '</div>';
  }
  if (hid || TAC.allCmd)
    h +=
      '<div class="tgrp"><button data-tall="1" class="tmore" title="本案用不到的指令（例如建物案件的化災、救助指令）預設隱藏">' +
      (TAC.allCmd ? '▴ 只顯示本案指令' : '▾ 全部指令（另有 ' + hid + ' 個）') +
      '</button></div>';
  // 手機直式：抽屜預設只列 6 個常用指令（正在選的、SOP 建議的、可下達的優先），其餘收進「全部指令」
  const sug = qs.length === 1 && typeof tacSuggest === 'function' ? tacSuggest(inc, B, qs[0]) : null;
  const rank = (o) => {
    const k = o[0];
    if (TAC.ord === k) return -3;
    if (sug && sug[0] === k) return -2;
    const p = TAC_QUICK.indexOf(k);
    return (why[k] ? 100 : 0) + (p < 0 ? 50 + shown.indexOf(o) : p);
  };
  const quick = shown
    .slice()
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, 6);
  const more = shown.length - quick.length;
  if (quick.length)
    h +=
      '<div class="tgrp tquick mob-only"><span class="tgl">常用</span>' +
      quick.map(btn).join('') +
      (more > 0 || TAC.mAll
        ? '<button data-tmall="1" class="tmore">' + (TAC.mAll ? '▴ 收合' : '▾ 其他 ' + more + ' 個') + '</button>'
        : '') +
      '</div>';
  return (
    '<div class="tinfo">' +
    tacCmdInfo(B, qs, why) +
    '</div><div class="tgrps' +
    (TAC.mAll ? '' : ' mfold') +
    '">' +
    h +
    '</div>'
  );
}
// 手機「常用」列的預設排序：最常下的指令在前
const TAC_QUICK = [
  'attack',
  'search',
  'force',
  'vent',
  'trans',
  'ladder',
  'care',
  'extr',
  'search2',
  'ppv',
  'move',
  'exit',
  'overhaul',
  'confine',
  'rit',
  'stab',
  'cover',
  'sky',
];
// 指令是否和本案有關（無關的預設隱藏；正在執行的任務一定顯示）
/** @param {TacticalState} B @param {string} k */
function tacCmdRel(B, k) {
  if (B.sq.some((q) => q.task === k)) return true;
  const sc = B.sc && B.sc.k,
    has = (f) => B.cells.some(f),
    bld = !B.out,
    nf = tacNoFire(B);
  switch (k) {
    case 'deesc':
    case 'assess':
    case 'guide':
    case 'restrain':
      return !!B.psych;
    case 'cush':
      return sc === 'ledge';
    case 'rope':
      return sc === 'ledge' || has((x) => !!x.ledge && x.vic > 0);
    case 'bsrch':
    case 'throw':
    case 'trv':
      return !!B.water;
    case 'drain':
      return !!(B.water && B.water.mode === 'flood');
    case 'rtf':
      return !!(B.rtf && !B.rtf.cleared);
    case 'clear':
      return has((x) => x.crowd > 0);
    case 'stab':
      return has((x) => x.pin > 0 && !x.rub && !x.stab);
    case 'extr':
      return has((x) => x.pin > 0);
    case 'cvl':
      return !!(B.traf && B.traf.rd) && (tacRdFuelOn(B) || has((x) => !!x.vhz || x.pin > 0));
    case 'care':
      return has((x) => (x.pin > 0 || x.hypo) && x.vic > 0);
    case 'locate':
    case 'shore':
      return has((x) => x.rub);
    case 'zone':
      return !!B.chem || !!B.eod;
    case 'ident':
      return !!B.chem || !!B.eod;
    case 'roofres':
      return bld && B.F > 1 && (!nf || B.roofV > 0);
    case 'dcool':
    case 'veis':
    case 'trans':
    case 'cover':
    case 'hydro':
    case 'vvent':
    case 'roof':
      return !nf && (bld || has((x) => B.L.N[x.c].walled && x.h > 0.05));
    case 'dctrl':
      return (!nf && bld) || sc === 'gas' || has((x) => B.L.N[x.c].walled && x.h > 0.05);
    case 'vent':
    case 'ppv':
    case 'npv':
      return (!nf && bld) || !!B.chem || sc === 'gas' || sc === 'co' || has((x) => B.L.N[x.c].walled && x.h > 0.05);
    case 'extg':
      return sc === 'elec' || sc === 'air' || sc === 'car' || (!nf && bld);
    case 'ladder':
      return B.sq.some((q) => q.ty === 'ladder');
    case 'aeriallad':
      return bld && B.F > 1 && B.sq.some((q) => q.ty === 'ladder');
    case 'pitchlad':
      return bld && B.F > 1;
    case 'master':
      return !nf && B.sq.some((q) => q.ty === 'ladder');
    case 'stand':
      return !nf && !!B.sp;
    case 'relay':
    case 'hyd':
      return !nf || !!B.chem || !!(B.water && B.water.mode === 'flood');
    case 'rit':
      return tacNeedSCBA(B) || has((x) => x.rub);
    case 'gas':
      return (
        (!nf && bld) ||
        !!B.chem ||
        !!B.eod ||
        sc === 'pit' ||
        sc === 'gas' ||
        sc === 'co' ||
        sc === 'lab' ||
        sc === 'pool'
      );
    case 'carrygas':
      return B.gas !== undefined && !!B.gasK && !B.gasX && B.gasOut !== 2;
    case 'search2':
      return (!nf && bld) || has((x) => x.ty === 'room' && x.walled) || !!B.sar;
    case 'hsearch':
      return (!nf && bld) || has((x) => x.h > 0.05);
    case 'reel':
      return !!(B.dl && B.dl.length) || B.sq.some((q) => q.hl);
    case 'confine':
      return (!nf && bld) || !!B.wild || has((x) => x.h > 0.05);
    case 'overhaul':
      return B.peak > 0 || has((x) => x.h > 0.05 || x.emb);
    case 'attack':
    case 'sky':
      return !nf || B.peak > 0 || !!(B.chem && B.chem.fuel) || has((x) => x.h > 0.05 || x.fuel);
    case 'force':
      return bld || has((x) => B.L.N[x.c].walled);
    case 'exit':
      return bld || B.sq.some((q) => tacIn(q));
    default:
      return true;
  }
}
/** @param {Incident} inc @param {TacticalState} B */
function tacGlobHTML(inc, B) {
  let h = '';
  const roe =
    typeof tacRoe === 'function' ? tacRoe(B) : { doorPass: 'close', doorLock: 'lock', entryMode: B.roe || 'force' };
  const lkN = { knock: '敲門', lock: '破鎖', panel: '破板', hold: '待機' }[roe.doorLock] || '破鎖';
  const dpN = roe.doorPass === 'close' ? '隨手關門' : '保持打開';
  h +=
    '<div class="tgrp tglob"><button data-troeopen="1" title="開啟獨立 ROE 作戰規則頁面（本案即時微調／全域預設）">⚙ ROE｜' +
    dpN +
    '・' +
    lkN +
    '</button>' +
    '<button data-tsop="1"' +
    (tacSopOn(inc, B) ? ' class="on"' : '') +
    ' title="到場標準作業（點一下切換：全部 → 安全後勤 → 關）。全部：沒被你下過令的小組自動攻擊、佔水、搜索、編 RIT，你一下令該組就歸你指揮，待命 30 秒後交回 SOP；安全後勤：SOP 只管佔水、救護、RIT，攻擊與搜索都由你下令">🤖 SOP ' +
    (B.sop === 1 ? '全部' : B.sop === 2 ? '安全後勤' : '關') +
    '</button>' +
    (tacAlarmRinging(B) && B.sq.some((q) => q.f >= 0 && !q.down)
      ? '<button data-talarm="1" title="由入室小組按下住警器的靜音鍵，現場不再被警報聲干擾（火大了或被水淹本來就會停）">🔕 關閉住警器</button>'
      : '') +
    '<button data-tord="evac" class="evac" title="所有入室小組立即撤出建物，人員清點">⚠ 全員撤出</button></div>';
  return h;
}
/** @param {TacticalState} B @param {Squad[]} qs @param {Record<string, string>} why */
function tacCmdInfo(B, qs, why) {
  const k = TAC.hord && TAC.hord !== 'evac' ? TAC.hord : TAC.ord,
    o = k && TAC_ORD.find((x) => x[0] === k);
  let sel;
  if (!qs.length) sel = '<span class="sub">未選小組</span>';
  else if (qs.length === 1) {
    const q = qs[0];
    sel = '<b>' + q.cs + '</b> <span class="sub">' + (TAC_TYN[q.ty] || '') + ' ' + q.n + '人</span>';
  } else
    sel =
      '<b>' +
      qs.length +
      ' 組</b> <span class="sub">' +
      qs
        .slice(0, 4)
        .map((q) => q.cs)
        .join('、') +
      (qs.length > 4 ? '…' : '') +
      '</span>';
  sel = '<div class="tisel">' + sel + '</div>';
  if (!o) {
    const tip = !qs.length
      ? '先選小組：點看板上的牌、畫面上的人員或按 1–9；拖曳可框選多組；左鍵點房間可查看房況'
      : TAC.hord === 'evac'
        ? '⚠ 全員撤出：所有入室小組立即撤出建物，人員清點'
        : '點下方指令（<b class="otg">◎</b> 需點目標、<b class="onw">⚡</b> 立即執行）；未選指令時，左鍵房間看房況，右鍵或雙擊下智慧預設指令';
    let sg = '';
    if (qs.length === 1 && qs[0].task === 'idle') {
      const ic = S.inc.find((i) => i.id === TAC.id),
        s = ic && tacSuggest(ic, B, qs[0]);
      if (s) sg = ' <button data-tsug="1" class="sugb">💡 建議：' + esc(s[3]) + '</button>';
    }
    return sel + '<div class="tidesc"><span class="sub">' + tip + '</span>' + sg + '</div>';
  }
  const on2 = B.out && TAC_OUTN[k],
    d = tacDescF(on2 ? on2[1] : o[3]),
    f = (l, v) => (v ? '<span><i>' + l + '</i>' + esc(v) + '</span>' : '');
  const goTxt =
    k === 'guide'
      ? TAC.guideTgt
        ? '▶ ② 已選定【' +
          esc(TAC.guideTgt.label) +
          '】，請點選目標房間或屋外安全區' +
          (TAC.guideTgt.kind === 'pol' ? '；直接點激化／敵意家屬即可讓員警就近牽制' : '') +
          '（Esc 取消）'
        : '▶ ① 請先點選畫布或右側欄之引導對象：患者／家屬／員警（Esc 取消）'
      : '▶ 請點畫面上的目標（Esc 取消）';
  const head =
    (TAC.ord === k && !TAC.hord ? '<b class="go">' + goTxt + '</b>' : '') +
    '<b>' +
    (TAC_EMO[k] || '') +
    ' ' +
    (on2 ? on2[0] : o[1]) +
    '</b>' +
    (o[2] ? ' <span class="key">' + o[2] + '</span>' : '') +
    ' <span class="sub">' +
    (TAC_NEEDT[k] ? '◎ 需點目標' : '⚡ 立即執行') +
    '</span>';
  return (
    sel +
    '<div class="tidesc"><div class="tih">' +
    head +
    (why[k] ? '<span class="no">✕ ' + esc(why[k]) + '</span>' : '') +
    '</div><div class="tif">' +
    f('可執行', d.who) +
    f('目標', d.tgt) +
    f('效果', d.fx) +
    f('注意', d.note) +
    '</div></div>'
  );
}
/** @param {Incident} inc */
function tacBotHTML(inc) {
  if (inc.hist && inc.hist.view === 'ov' && typeof tacHistBotHTML === 'function') return tacHistBotHTML(inc);
  if (inc.hist && inc.hist.view === 'stn' && typeof tacHistStnBotHTML === 'function') return tacHistStnBotHTML(inc);
  const B = inc.tac;
  // 沒有小組的欄位縮窄，讓有小組的欄位寬一點
  /** @type {Array<[Squad, number]>} */
  const indexedSq = B.sq.map((q, i) => /** @type {[Squad, number]} */ ([q, i]));
  /** @type {Array<[string[], Array<[Squad, number]>]>} */
  const cols = TAC_COLS.map((c) => [c, indexedSq.filter((x) => tacCat(x[0]) === c[0])]);
  const idle = tacIdleQ(inc, B),
    sop = tacSopOn(inc, B),
    nS = B.sq.filter((q) => !q.pc).length;
  let h =
    '<div class="tb-board-wrap">' +
    '<div class="msheet-hd mob-only"><b>👥 管制牌看板與 SOP</b><button data-tmpane="board">✕ 關閉</button></div>' +
    '<div class="tbhd">' +
    (idle.length
      ? '<button data-tidle="1" class="pendq" title="依序選取在屋外待命、等你下令的小組">⚑ 待分派 ' +
        idle.length +
        ' 組</button><button data-tsugall="1" title="每組套用畫面建議的任務">💡 全部套用建議</button>'
      : '<span class="sub">沒有待分派的小組</span>') +
    '<span class="sub">' +
    (sop
      ? '🤖 SOP ' + (B.sop === 2 ? '安全後勤' : '自動') + '：' + nS + ' 組 · 你指揮：' + (B.sq.length - nS) + ' 組'
      : '🤖 SOP 關閉：全部由你指揮') +
    '</span><span class="sp"></span>' +
    tacSecMoveHTML(inc, B) +
    tacGlobHTML(inc, B) +
    '<button data-tbmin="1" class="tb-minbtn">' +
    (TAC.bmin ? '▴ 展開看板' : '▾ 收合看板') +
    '</button></div>';
  if (TAC.bmin) {
    const chips = B.sq.map((q, i) => {
      const cls =
        'mchip ty-' +
        q.ty +
        (q.u === TAC.sq || TAC.ms.indexOf(q.u) >= 0 ? ' sel' : '') +
        (q.down ? ' dn' : '') +
        (q.task === 'idle' && S.t - (q.seen || 0) < 15 ? ' new' : '');
      const stTxt = q.down ? 'MAYDAY' : q.task === 'idle' ? '待命' : tacQN(B, q) || q.task;
      const sopTag =
        sop && !q.pc
          ? ' <i>SOP</i>'
          : sop && q.pc
            ? ' <button class="unsop" data-tunsop="' + q.u + '" title="交回 SOP">↩SOP</button>'
            : '';
      return (
        '<span class="' +
        cls +
        '" data-tsq="' +
        q.u +
        '"><b>' +
        (i < 9 ? i + 1 + ' ' : '') +
        q.cs +
        '</b> ' +
        esc(stTxt) +
        sopTag +
        '</span>'
      );
    });
    h += '<div class="tbmini">' + chips.join('') + '</div>';
  } else {
    h +=
      '<div class="tboard" style="--cols:' +
      cols.map((x) => (x[1].length ? 'minmax(0,' + Math.min(3, 1 + x[1].length * 0.25) + 'fr)' : '72px')).join(' ') +
      '">';
    for (const [c, qs] of cols) {
      if (c[0] === 'in') qs.sort((a, b) => b[0].down - a[0].down || b[0].f - a[0].f);
      h +=
        '<div class="tcol c-' +
        c[0] +
        (qs.length ? '' : ' empty') +
        '"><div class="tch2">' +
        c[1] +
        ' <span>' +
        qs.length +
        '</span></div><div class="tcards">' +
        qs.map((x) => tacTagHTML(inc, B, x[0], x[1])).join('') +
        '</div></div>';
    }
    h += '</div>';
  }
  if (!B.sq.length) h += '<div class="sub">尚無可編組的小組到場（幫浦、雲梯、救助、排煙、機器人）。</div>';
  h += '</div>';
  h +=
    '<div class="tb-cmd-wrap">' +
    '<div class="msheet-hd mob-only"><b>⚡ 下達戰術指令</b><button data-tmpane="cmd">✕ 關閉</button></div>' +
    tacCmdHTML(inc, B) +
    '</div>';
  // 手機版常駐底部戰術操作列（目標取消橫幅＋橫向小組滑軌＋4 顆抽屜切換鍵）
  const curOrd = TAC.ord && TAC_ORD.find((x) => x[0] === TAC.ord);
  let tgtBanner = '';
  if (TAC.ord && curOrd) {
    const on2 = B.out && TAC_OUTN[TAC.ord];
    const lbl = (TAC_EMO[TAC.ord] || '') + ' ' + (on2 ? on2[0] : curOrd[1]);
    const stepTxt =
      TAC.ord === 'guide'
        ? TAC.guideTgt
          ? '已選【' + esc(TAC.guideTgt.label) + '】→ 點目的地'
          : '① 先點要引導對象'
        : '請點平面圖目標';
    tgtBanner =
      '<div class="tmob-tgt"><span>🎯 <b>' +
      esc(lbl) +
      '</b> · ' +
      stepTxt +
      '</span><button data-tmcancel="1">✕ 取消</button></div>';
  }
  // 訓練第一關：手機看不到側欄，教官提示改放在底部操作列上方
  const coach = !TAC.ord && inc.train && typeof trainCoach === 'function' ? trainCoach(inc, B) : '';
  if (coach) tgtBanner = '<div class="tmob-coach">🧭 ' + esc(coach) + '</div>';
  else if (!tgtBanner && msg) tgtBanner = '<div class="tmob-msg">' + esc(msg) + '</div>';
  const acc = tacAcc(B);
  const sqStrip =
    (idle.length ? '<button data-tidle="1" class="tmob-idle">⚑待命 ' + idle.length + '</button>' : '') +
    (B.sq.length
      ? B.sq
          .map((q) => {
            const isSel = q.u === TAC.sq || TAC.ms.indexOf(q.u) >= 0;
            const st = q.down ? 'MAYDAY' : q.task === 'idle' ? '待命' : tacQN(B, q) || q.task;
            const hasAir = q.ty !== 'robot' && q.ty !== 'ladder' && q.ty !== 'boat' && q.ty !== 'ems';
            const tele = !!(
              (q.vcfg && q.vcfg.scbaTele) ||
              (typeof hqGearStats === 'function' && hqGearStats().fire.telePass)
            );
            const airCol = q.air < 0.33 ? 'var(--red)' : q.air < 0.5 ? 'var(--amb)' : 'var(--grn)';
            const airBar =
              hasAir && (acc || tele)
                ? '<i class="tmob-air"><b style="width:' +
                  Math.round(q.air * 100) +
                  '%;background:' +
                  airCol +
                  '"></b></i>'
                : '';
            return (
              '<button class="tmob-chip ty-' +
              q.ty +
              (isSel ? ' sel' : '') +
              (q.down ? ' dn' : '') +
              (q.task === 'idle' && S.t - (q.seen || 0) < 15 ? ' new' : '') +
              '" data-tsq="' +
              q.u +
              '"><b>' +
              esc(q.cs) +
              '</b><span>' +
              esc(st) +
              '</span>' +
              airBar +
              '</button>'
            );
          })
          .join('')
      : '<span class="sub" style="padding:4px 6px">等待小組到場…</span>');
  const qsNow = tacSelList(B);
  const mp = TAC.mPane || '';
  h +=
    '<div class="tmob-dock mob-only">' +
    tgtBanner +
    '<div class="tmob-sq">' +
    sqStrip +
    '</div>' +
    '<div class="tmob-bar">' +
    '<button data-tmpane="cmd" class="' +
    (mp === 'cmd' ? 'on' : '') +
    '">⚡ 指令' +
    (qsNow.length ? '<i>' + esc(qsNow.length === 1 ? qsNow[0].cs : qsNow.length + '組') + '</i>' : '') +
    '</button>' +
    '<button data-tmpane="board" class="' +
    (mp === 'board' ? 'on' : '') +
    '">👥 看板' +
    (idle.length ? '<b class="bdg">' + idle.length + '</b>' : '') +
    '</button>' +
    '<button data-tmpane="side" class="' +
    (mp === 'side' ? 'on' : '') +
    (B.dec || B.mayday ? ' alert' : '') +
    '">📊 態勢' +
    (B.dec || B.mayday ? '<b class="bdg urg">!</b>' : '') +
    '</button>' +
    '<button data-tmpane="tools" class="' +
    (mp === 'tools' ? 'on' : '') +
    '">⚙ 工具</button>' +
    '</div></div>';
  return h;
}
