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
    (q.refill || q.prev || q.air < TAC_SWAP || (q.rst && q.task === 'idle'))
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
/** 車頂砲塔現在打的是清水還是哪一種泡沫 @param {any} B @param {any} q */
function tacSkyNm(B, q) {
  const k = tacFoamK(B, q, tacJetCell(B, q));
  if (!k) return '車頂砲塔（清水）';
  return '🫧 泡沫砲塔（' + (k === 'B' ? 'B 類泡沫' : 'A 類' + (wagKind(q) === 'CAFS' ? ' CAFS' : '泡沫')) + '）';
}
// 單位看板：攜帶水線（瞄子）
/** @param {TacticalState} B @param {Squad} q */
function tacNoz(B, q) {
  if (q.ty === 'ladder') return q.task === 'master' && q.line ? '雲梯瞄子' : '無';
  if (q.task === 'sky') return tacSkyNm(B, q);
  if ((q.ty === 'pump' || q.vol) && (q.line || TAC_WET[q.task])) {
    const cl = q.f >= 0 ? tacCel(B, q.f, q.c) : null;
    const useFoam = tacFoamUse(B, q, cl);
    const sup = q.vol && q.lu ? B.sq.find((x) => x.u === q.lu) : null;
    const nz = useFoam
      ? '🫧 泡沫瞄'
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
    const gs = hqGearStats().ems;
    const eg = [q.als ? 'ALS 進階急救包' : 'BLS 基礎救護包', '血糖血氧機'].concat(
      B.psych ? ['保護性約束帶'] : ['長背板', '頸圈'],
    );
    if (gs && gs.stabVest) eg.unshift('防刺背心');
    return eg.join('、');
  }
  const uObj = S && S.units ? findUnit(q.u) : null;
  const eq = uObj ? carries(uObj) : EQ[q.code] || [],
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
/** 正在下樓梯（走出門口、上樓都不算） @param {Squad} q */
const tacDownStair = (q) => q.mt > 0 && q.nf >= 0 && q.nf < q.f;
// 單位看板：現行動作（括號內）
/** @param {TacticalState} B @param {Squad} q */
function tacDoing(B, q) {
  if (q.down) return '';
  if (q.tmv) return '移車中';
  if (q.mate && !B.psych) return tacEmsMateSay(B, q);
  if ((q.mkT || 0) > 0) return '接上肺力閥中';
  if ((!tacIn(q) || q.task === 'fwdref') && q.refill === 'none')
    return TAC.B && TAC.B.st.air ? '等空瓶灌好' : '沒有備用氣瓶，等救助車（71）開設充填區';
  if ((!tacIn(q) || q.task === 'fwdref') && q.refill) return '換瓶中';
  if (q.task === 'dress') return '換裝中';
  if (!tacReady(q)) return q.off ? '整裝、交 passkey 中' : '整裝中';
  if (q.task === 'idle') return q.f >= 0 ? '原地待命' : '';
  if (q.task === 'exit') return q.f >= 0 ? (tacDownStair(q) ? '下樓梯中' : '撤出中') : '';
  if (q.carry && q.escort) {
    if (q.escWait) return '高溫阻隔・避熱待援';
    if (q.buddyMask) return tacDownStair(q) ? '共生面罩引導下樓中' : '共生面罩通過濃煙中';
    return tacDownStair(q) ? '徒步引導下樓中' : '徒步引導撤出中';
  }
  if (q.carry) return tacDownStair(q) ? '搬運下樓中' : '搬運中';
  if (q.carryGas) return tacDownStair(q) ? '搬離瓦斯桶下樓中' : '搬離瓦斯桶撤出中';
  if (q.task === 'veis') return tacVeisDoing(q);
  if (q.dpK)
    return q.line && q.pf > 0 ? '門控：開關門脈衝射水（第 ' + ((q.dpN || 0) + 1) + ' 輪）' : '門控：開門觀察煙況';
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
  if (q.task === 'ask' && q.f < 0 && q.tf < 0) return (q.wkS || 0) > 0 ? '走過去詢問' : '詢問中';
  if (q.task === 'push' && q.f < 0) return (q.wkS || 0) > 0 ? '走過去推車' : '推車中';
  if (q.task === 'emsby')
    return tacEmsReadySet(q) ? '擔架備妥' : q.f >= 0 ? '走出來中' : (q.wkS || 0) > 0 ? '推擔架過去' : '備妥擔架中';
  if (q.task === 'pitchlad') return q.ladCut ? '自動剪除鐵窗中' : q.side === q.ws ? '架設雙節梯中' : '前往架梯側';
  if ((q.task === 'force' || q.task === 'dctrl') && q.f < 0)
    return (q.frc || 0) > 0 || q.wk > 0 ? '破壞中' : q.side === q.dside ? '控門中' : '前往入口';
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
    return q.mt && q.nf !== q.f ? '爬樓梯中' : (q.knk || 0) > 0 ? '敲門呼叫中' : (q.frc || 0) > 0 ? '破門中' : '移動中';
  }
  const D = {
    attack: q.line && q.pf > 0 ? '射水中' : '等待出水',
    hold: '守線中',
    confine: q.line && q.pf > 0 ? '射水降溫中' : '等待出水',
    guard: '射水中',
    search: q.fch ? '準備搬運' : '搜索中',
    search2: '搜索中',
    carrygas: '關閉瓦斯閥、準備搬離',
    ask: '詢問中',
    overhaul: '翻搜中',
    force: '破壞中',
    dctrl: q.dcd ? '控門中' : '關門中',
    vent: q.f >= 0 && tacWinBreakNeed(B, tacCel(B, q.f, q.c), 0) ? '破窗排煙中' : '開窗排煙中',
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
    plug: B.lift ? '電梯斷電中' : '止漏中',
    drain: B.pwOn ? '等待電力公司斷電' : '抽水排水中',
    bsrch: q.bCarry && q.bCarry.length ? '載回 ' + q.bCarry.length + ' 人返岸' : '水面搜救中',
    throw: '拋繩救援中',
    trv: '架設橫渡繩中',
    rtf:
      (q.hotLagT || 0) > 0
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
/** 小組的水線與裝備一行文字：桌面版小組牌只留任務、進度與位置，細節放滑鼠提示與「已選」欄 @param {TacticalState} B @param {Squad} q */
function tacTagTip(B, q) {
  if (q.ty === 'robot' || q.ty === 'boat') return '';
  const wet = !tacNoFire(B) || q.line || B.chem,
    gear = tacGear(B, q);
  return [wet ? '水線 ' + String(tacNoz(B, q)).replace(/<[^>]*>/g, '') : '', gear ? '裝備 ' + gear : '']
    .filter(Boolean)
    .join('　');
}
/** @param {Incident} inc @param {TacticalState} B @param {Squad} q @param {number} i */
function tacTagHTML(inc, B, q, i) {
  const acc = tacAcc(B),
    tele = !!((q.vcfg && q.vcfg.scbaTele) || hqGearStats().fire.telePass),
    showAir = acc || tele,
    inT = tacIn(q) && q.inT ? S.t - q.inT : 0;
  const dn = tacDoing(B, q),
    tName = q.task === 'carry' && q.escort ? '引導撤離' : tacQN(B, q) || q.task;
  const task = q.down
    ? '倒地待救（MAYDAY）'
    : (q.task === 'idle' ? tacRibDoing(B, q) || '待命' : q.task === 'station' ? tacStnNm(q.stn || '') : tName) +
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
              ? '移車往' + TAC_SDN[q.tgt || q.tside] + '側'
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
  if (showAir && q.mk && tacIn(q) && (q.airK || 0) > 1.3)
    air +=
      '<span class="sub" style="color:var(--amb)" title="高溫、破門、爬樓梯、搬運或使用共生面罩共用氣瓶讓耗氣變快">耗氣×' +
      (q.airK || 1).toFixed(1) +
      '</span>';
  const pr = tacTaskProg(inc, B, q);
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
        esc(pr.s || pr.l) +
        (pr.p !== undefined && !pr.pulse ? ' ' + Math.round(pr.p * 100) + '%' : '・進行中') +
        (pr.warn ? ' ⚠' + esc(pr.warn) : '') +
        '</span></div>';
  const emsStab = q.ty === 'ems' && hqGearStats().ems.stabVest;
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
    q.mate ? '<i class="ppe" style="background:#0e6b8c" title="兩人分頭作業中">👥分頭</i>' : '',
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
    tacFoamUse(B, q, tacJetCell(B, q) || (q.f >= 0 ? tacCel(B, q.f, q.c) : null))
      ? '<i class="ppe" style="background:#0e7490" title="依 ROE 策略自動出泡沫（可於 ROE 設定頁切換）">🫧泡沫</i>'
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
          tacNzChip(inc, B, q) +
          (gear ? '　<span class="sub">裝備</span> ' + gear : '') +
          '</div>';
  const shyHtml =
    hasAir && tacShy(inc, q)
      ? ' <span class="sub" style="color:var(--amb)" title="士氣低落：休息比較久，接到入室命令會拖約 1 分鐘；有人受困時照常行動">士氣低</span>'
      : '';
  const fatHtml =
    hasAir && q.fat > 0.4
      ? '<span class="sub" style="color:' +
        (q.fat > 0.7 ? 'var(--red)' : 'var(--amb)') +
        '" title="疲勞降到 30% 以下才算休息夠">' +
        (q.rst && !tacIn(q) ? '休息中 ' : '疲勞 ') +
        Math.round(q.fat * 100) +
        '%</span>' +
        shyHtml
      : shyHtml;
  return (
    '<div class="mtag ty-' +
    q.ty +
    (q.vol ? (q.sk === 'volp' ? ' volp' : ' vol') : '') +
    (q.u === TAC.sq || TAC.ms.indexOf(q.u) >= 0 ? ' sel' : '') +
    (q.down ? ' dn' : '') +
    (q.task === 'idle' && S.t - (q.seen || 0) < 15 ? ' new' : '') +
    '" data-tsq="' +
    q.u +
    '" title="' +
    esc(tacTagTip(B, q)) +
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
