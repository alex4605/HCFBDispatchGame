// 改裝車庫 HTML 與效能指標渲染
'use strict';
function garagePerfItems(code, cls, st) {
  const out = [];
  if (!cls.noChassis) {
    out.push('車速 <b class="mono">×' + st.speedMult.toFixed(2) + '</b>');
    const crPct = Math.round((1 - (st.crashMult != null ? st.crashMult : 1)) * 100);
    out.push('行車安全 <b class="mono">' + (crPct > 0 ? '事故風險 -' + crPct + '%' : '標準') + '</b>');
  }
  if (code === '11' || code === '16' || code === '57' || code === '61' || code === '機') {
    if (code !== '61') out.push('幫浦流量 <b class="mono">×' + st.pumpMult.toFixed(2) + '</b>');
    if (code === '61' || st.supplyMult > 1) out.push('抽水中繼 <b class="mono">×' + st.supplyMult.toFixed(2) + '</b>');
    if (code === '機')
      out.push(
        '機場／化災泡沫 <b class="mono">×' +
          (st.arffPow * (st.foamChemMult || 1)).toFixed(2) +
          '</b>' +
          (st.hret ? ' · 穿刺臂' : '') +
          (st.ecoBonus ? ' · F3環保' : ''),
      );
    else if (code !== '61')
      out.push(
        '滅火系統 <b>' +
          (st.cafs ? 'CAFS 省水 35%' : st.foamSys ? '泡沫系統' : '標準清水') +
          (st.foamChemMult > 1 ? ' · ×' + st.foamChemMult.toFixed(2) : '') +
          (st.ecoBonus ? ' · F3' : '') +
          '</b>',
      );
    if (st.heatRes > 1) out.push('近火防護 <b class="mono">+' + Math.round((st.heatRes - 1) * 100) + '%</b>');
    if (code === '機' && st.detMult > 1) out.push('化物偵檢 <b class="mono">×' + st.detMult.toFixed(2) + '</b>');
    if (code === '11' || code === '16') {
      out.push('掛梯 <b>' + (st.lad11F ? '玻纖絕緣3節(4F)' : st.ladInsul ? '玻纖絕緣2節' : '鋁雙節梯') + '</b>');
      if (st.hasPortFan)
        out.push(
          '正壓排煙 <b class="mono">×' + st.portFanMult.toFixed(2) + '</b>' + (st.portFanQuiet ? ' · 靜音無廢氣' : ''),
        );
      if (st.chainMult > 1) out.push('鏈鋸破拆 <b class="mono">×' + st.chainMult.toFixed(2) + '</b>');
      out.push('破門／剪窗 <b class="mono">×' + st.breakMult.toFixed(2) + ' / ×' + st.cutMult.toFixed(2) + '</b>');
      out.push(
        'SCBA <b class="mono">+' + Math.round((st.airMult - 1) * 100) + '%</b>' + (st.scbaTele ? ' · 遙測' : ''),
      );
      out.push('TIC 搜索 <b class="mono">+' + Math.round((st.srchMult - 1) * 100) + '%</b>');
    }
  } else if (code === '21' || code === '31') {
    out.push('雲梯高度 <b class="mono">' + st.ladH + 'm / ' + st.ladMaxF + 'F</b>');
    out.push('車長 <b class="mono">' + st.ladLen.toFixed(1) + 'm</b>');
    out.push('高空瞄子 <b class="mono">×' + st.ladPow.toFixed(2) + '</b>' + (st.ladShield ? ' · 水簾防護' : ''));
    out.push('氣墊快充 <b class="mono">×' + st.cushSpd.toFixed(2) + '</b>' + (st.cushFire ? ' · 阻燃' : ''));
  } else if (code === '71') {
    out.push(
      '空壓換瓶 <b class="mono">' + st.airRefillTime.toFixed(1) + '秒</b>' + (st.airFatBonus ? ' · 降疲勞' : ''),
    );
    out.push('破壞／頂舉 <b class="mono">×' + st.extrMult.toFixed(2) + '</b>' + (st.liftAuto ? ' · 自動頂舉' : ''));
    out.push(
      '繩索立坑 <b class="mono">×' + st.ropeMult.toFixed(2) + '</b>' + (st.ropeElec ? ' · 電動上升器' : ' · 手動架設'),
    );
    out.push('絞盤牽引 <b class="mono">×' + st.winchMult.toFixed(2) + '</b>');
    if (st.shorMult > 1) out.push('支撐 <b class="mono">×' + st.shorMult.toFixed(2) + '</b>');
    if (st.srchMult > 1) out.push('生探搜救 <b class="mono">×' + st.srchMult.toFixed(2) + '</b>');
    out.push('RIT 救援 <b class="mono">×' + st.ritSpd.toFixed(1) + '</b>（補氣 ' + Math.round(st.ritAir * 100) + '%）');
  } else if (code === '搜') {
    out.push('搜救定位 <b class="mono">×' + st.srchMult.toFixed(2) + '</b>');
    out.push('搜救犬集結 <b class="mono">-' + Math.round((1 - st.k9Turn) * 100) + '%</b> 時間');
    out.push(
      '支撐／破拆頂舉 <b class="mono">×' +
        st.shorMult.toFixed(2) +
        ' / ×' +
        st.extrMult.toFixed(2) +
        '</b>' +
        (st.liftAuto ? ' · 自動頂舉' : ''),
    );
    out.push(
      '繩索立坑 <b class="mono">×' + st.ropeMult.toFixed(2) + '</b>' + (st.ropeElec ? ' · 電動上升器' : ' · 手動架設'),
    );
    out.push('RIT 救援 <b class="mono">×' + st.ritSpd.toFixed(1) + '</b>');
  } else if (code === '51') {
    out.push(
      'ABC 防護 <b class="mono">' +
        (st.hazFire ? '防火薄膜' : '複合') +
        ' · 疲勞 ' +
        Math.round((st.hazFat - 1) * 100) +
        '%</b>',
    );
    out.push(
      '氣體偵測／光譜辨識 <b class="mono">×' +
        st.detMult.toFixed(2) +
        ' / ×' +
        st.identMult.toFixed(2) +
        '</b>' +
        (st.standoffSpec ? ' · 遙測' : ''),
    );
    out.push('除污效率 <b class="mono">×' + st.deconMult.toFixed(2) + '</b>');
  } else if (code === '75') {
    out.push('排煙效率 <b class="mono">×' + st.ventMult.toFixed(2) + '</b>');
    out.push('降溫抑閃燃 <b>' + (st.ventCool ? '水霧冷卻啟用' : '無') + '</b>');
    out.push('隨車偵檢 <b class="mono">×' + st.detMult.toFixed(2) + '</b>');
  } else if (code === '41' || code === '指') {
    out.push('全場指揮協同 <b class="mono">+' + Math.round((st.cmdBonus - 1) * 100) + '%</b>');
    out.push(
      '管制模式 <b>' + (st.cmdWall ? '螢幕牆（+1 幕僚）' : st.teleBoard ? '遙測管制（免等抄表）' : '傳統白板') + '</b>',
    );
    out.push(
      '通訊備援 <b>' +
        (st.satcom ? '衛星通訊＋雙頻中繼' : st.repeater >= 2 ? '數位雙頻高功率中繼' : '標準無線電') +
        '</b>',
    );
    if (st.triSpd > 1) out.push('電子檢傷 <b class="mono">×' + st.triSpd.toFixed(2) + '</b>');
  } else if (code === '91') {
    out.push(
      '裝載／交接 <b class="mono">-' +
        Math.round((1 - st.loadMult) * 100) +
        '% / -' +
        Math.round((1 - st.handoverMult) * 100) +
        '%</b>',
    );
    if (st.stairMult < 1) out.push('爬梯搬運 <b class="mono">-' + Math.round((1 - st.stairMult) * 100) + '%</b> 時間');
    out.push('處置效率 <b class="mono">×' + st.emsSpd.toFixed(2) + '</b>');
    const tags91 = [];
    if (st.spineVac) tags91.push('抽吸擔架');
    if (st.cpapOn) tags91.push('CPAP/HFNC');
    if (st.traumaTac) tags91.push('戰術創傷');
    if (st.lucasOn) tags91.push('LUCAS');
    if (st.coolerOn) tags91.push('保冷箱');
    if (st.bloodTypeOn) tags91.push('血型卡');
    if (st.fluidWarmerOn) tags91.push('輸液加溫');
    if (st.ctrlBoxOn) tags91.push('管藥櫃');
    if (st.warmthLv >= 2) tags91.push('鋁毯');
    out.push(
      '惡化抑制 <b class="mono">-' +
        Math.round((1 - st.emsStab) * 100) +
        '%</b>' +
        (tags91.length ? ' · ' + tags91.join('＋') : ''),
    );
    out.push('照護恢復 <b class="mono">×' + st.rehabBonus.toFixed(2) + '</b>');
  } else if (code === '95') {
    out.push(
      '大傷裝載／交接 <b class="mono">-' +
        Math.round((1 - st.loadMult) * 100) +
        '% / -' +
        Math.round((1 - st.handoverMult) * 100) +
        '%</b>' +
        (st.busLift ? ' · 尾門舉升＋爬梯機' : ''),
    );
    out.push(
      '車廂環境 <b>' +
        (st.negPress ? '負壓隔離空調' : '標準空調') +
        (st.o2Bus ? ' · 集中供氧匯流排' : ' · 獨立氧氣瓶') +
        '</b>',
    );
    out.push('檢傷／處置 <b class="mono">×' + st.triSpd.toFixed(2) + ' / ×' + st.emsSpd.toFixed(2) + '</b>');
    const tags95 = [];
    if (st.spineVac) tags95.push('抽吸擔架');
    if (st.cpapOn) tags95.push('CPAP/HFNC');
    if (st.warmthLv >= 3) tags95.push('鋁毯烤燈');
    if (st.traumaTac) tags95.push('戰術創傷');
    if (st.lucasOn) tags95.push('LUCAS');
    if (st.coolerOn) tags95.push('保冷箱');
    if (st.bloodTypeOn) tags95.push('血型卡');
    if (st.fluidWarmerOn) tags95.push('輸液加溫');
    if (st.ctrlBoxOn) tags95.push('管藥櫃');
    if (st.bloodOn) tags95.push('全血');
    out.push(
      '重症穩定 <b class="mono">-' +
        Math.round((1 - st.emsStab) * 100) +
        '%</b> 惡化' +
        (tags95.length ? ' · ' + tags95.join('＋') : ''),
    );
  } else if (code === '99') {
    out.push('醫療收治 <b class="mono">×' + st.tentMult.toFixed(2) + '</b>' + (st.negPress ? ' · 負壓隔離' : ''));
    out.push('檢傷速度 <b class="mono">×' + st.triSpd.toFixed(2) + '</b>');
    const tags99 = [];
    if (st.spineVac) tags99.push('抽吸擔架');
    if (st.cpapOn) tags99.push('CPAP');
    if (st.warmthLv >= 3) tags99.push('烤燈');
    if (st.traumaTac) tags99.push('戰術創傷');
    if (st.lucasOn) tags99.push('LUCAS');
    if (st.istatOn) tags99.push('i-STAT');
    if (st.coolerOn) tags99.push('保冷箱');
    if (st.bloodTypeOn) tags99.push('血型卡');
    if (st.fluidWarmerOn) tags99.push('輸液加溫');
    if (st.ctrlBoxOn) tags99.push('管藥櫃');
    if (st.bloodOn) tags99.push('全血加溫');
    out.push(
      '重症穩定 <b class="mono">-' +
        Math.round((1 - st.emsStab) * 100) +
        '%</b> 惡化' +
        (tags99.length ? ' · ' + tags99.join('＋') : ''),
    );
  } else if (code === '43' || code === '警') {
    if (code === '43') out.push('絞盤牽引 <b class="mono">×' + st.winchMult.toFixed(2) + '</b>');
    if (st.mistPow > 1) out.push('細水霧滅火 <b class="mono">×' + st.mistPow.toFixed(2) + '</b>');
    if (st.chainMult > 1) out.push('鏈鋸 <b class="mono">×' + st.chainMult.toFixed(2) + '</b>');
    if (st.ropeMult > 1) out.push('繩索立坑 <b class="mono">×' + st.ropeMult.toFixed(2) + '</b>');
    if (st.hasAed) out.push('初期急救 <b>AED＋急救包</b>');
    out.push(
      'RTF 防彈防護 <b class="mono">' +
        (st.rtfArmor ? '-' + Math.round(st.rtfArmor * 100) + '% 傷損' : '未裝備') +
        '</b>',
    );
    if (st.srchMult > 1) out.push('偵搜輔助 <b class="mono">+' + Math.round((st.srchMult - 1) * 100) + '%</b>');
  } else if (code === '艇') {
    out.push('水域搜救速度 <b class="mono">×' + st.boatSpd.toFixed(2) + '</b>');
    out.push(
      '防捲傷安全 <b class="mono">×' + st.boatSafe.toFixed(2) + '</b>' + (st.boatJet ? ' · 噴流推進' : ' · 螺旋槳'),
    );
  } else if (code === '履') {
    out.push('作戰續航 <b class="mono">×' + st.roboEndure.toFixed(2) + '</b>');
    out.push(
      '感測／通訊 <b>' + (st.roboSens ? '高解析熱像' : '標準') + (st.roboComm ? ' · 光達避障＋中繼' : '') + '</b>',
    );
    out.push(
      '車載水砲 <b class="mono">×' + st.roboPow.toFixed(2) + '</b>' + (st.cafs ? ' · CAFS 省水' : ' · 2.5 渦輪瞄'),
    );
    out.push(
      '前掛模組 <b>' + (st.roboFront ? '液壓推鏟／拖鉤' : st.roboVent ? '微型水霧排煙扇' : '無（標準輕量）') + '</b>',
    );
  }
  if (!cls.noChassis && code !== '41' && code !== '指')
    out.push('通訊 <b class="mono">+' + Math.round((st.cmdBonus - 1) * 100) + '%</b>' + (st.repeater ? ' · 中繼' : ''));
  return out;
}

function garageMetricsHTML(ev, noCh, noGrid) {
  if (noCh) return '';
  const wPct = Math.min(100, Math.round((ev.weight / Math.max(1, ev.maxWeight)) * 100));
  const pPct = Math.min(100, Math.round((ev.effPower / Math.max(0.1, ev.maxPower)) * 100));
  const gPct = noGrid ? 0 : Math.min(100, Math.round((ev.usedSlots / Math.max(1, ev.totalSlots)) * 100));
  return (
    '<div class="gmet' +
    (noGrid ? ' two' : '') +
    '">' +
    '<div class="gmcard' +
    (ev.overWeight ? ' over' : '') +
    '">' +
    '<div class="gmh"><span>車體載重上限</span><b class="mono">' +
    ev.weight +
    ' / ' +
    ev.maxWeight +
    ' kg' +
    (ev.overWeight ? ' · 超載' : '') +
    '</b></div>' +
    '<div class="gmbar"><i style="width:' +
    wPct +
    '%;background:' +
    (ev.overWeight ? 'var(--red)' : wPct > 85 ? 'var(--amb)' : 'var(--grn)') +
    '"></i></div>' +
    '</div>' +
    '<div class="gmcard' +
    (ev.overPower ? ' over' : '') +
    '">' +
    '<div class="gmh"><span>電力負載' +
    (ev.pSave ? ' · 智慧配電 -15%' : '') +
    (ev.genPower > 0 ? ' · 外掛 +' + ev.genPower.toFixed(1) + 'kW' : '') +
    '</span><b class="mono">' +
    ev.effPower.toFixed(1) +
    ' / ' +
    ev.maxPower.toFixed(1) +
    ' kW' +
    (ev.overPower ? ' · 超載' : '') +
    '</b></div>' +
    '<div class="gmbar"><i style="width:' +
    pPct +
    '%;background:' +
    (ev.overPower ? 'var(--red)' : pPct > 85 ? 'var(--amb)' : 'var(--blu)') +
    '"></i></div>' +
    '</div>' +
    (noGrid
      ? ''
      : '<div class="gmcard' +
        (ev.unplaced.length || ev.overlaps.length || ev.outOfBounds.length ? ' over' : '') +
        '">' +
        '<div class="gmh"><span>器材櫃空間（' +
        ev.gridW +
        '×' +
        ev.gridH +
        '）</span><b class="mono">' +
        ev.usedSlots +
        ' / ' +
        ev.totalSlots +
        ' 格' +
        (ev.unplaced.length ? ' · 未放 ' + ev.unplaced.length : '') +
        '</b></div>' +
        '<div class="gmbar"><i style="width:' +
        gPct +
        '%;background:' +
        (ev.unplaced.length ? 'var(--red)' : gPct > 85 ? 'var(--amb)' : '#7f66b8') +
        '"></i></div>' +
        '</div>') +
    '</div>'
  );
}

function garageDonLeftHTML(don, code) {
  const sts = typeof econDonationStations === 'function' ? econDonationStations(code) : [0];
  let h =
    '<div class="gdon-side">' +
    '<div class="gdon-tag">' +
    don.kindLbl +
    ' · 第 ' +
    don.day +
    ' 日來函</div>' +
    '<div class="gdon-nm">' +
    esc(don.donor) +
    '</div>' +
    '<div class="sub" style="line-height:1.45">「' +
    esc(don.note) +
    '」</div>' +
    '</div>';
  h +=
    '<div class="ggrpl" style="margin-top:4px">受贈車種' +
    (don.fixedCode ? '（捐方指定）' : '（局本部自選）') +
    '</div>';
  if (don.fixedCode) {
    h +=
      '<div class="gdon-lock"><b>' +
      CODE[code].n +
      '（' +
      code +
      '）</b><span class="mono">' +
      fmtMoney(CODE[code].c) +
      '</span></div>';
  } else {
    h += '<div class="gulist" style="max-height:175px">';
    for (const c of don.allowCodes) {
      if (!vehSupports(c)) continue;
      const d = CODE[c];
      h +=
        '<button class="gurow' +
        (code === c ? ' sel' : '') +
        '" data-gdoncode="' +
        c +
        '">' +
        '<span class="gdot" style="background:' +
        d.col +
        '"></span>' +
        '<b class="mono">' +
        c +
        '</b><span>' +
        d.n +
        '</span>' +
        '<span class="mono" style="color:var(--amb)">' +
        fmtMoney(d.c) +
        '</span></button>';
    }
    h += '</div>';
  }
  h +=
    '<div class="ggrpl" style="margin-top:4px">配屬分隊' +
    (don.fixedSt != null ? '（捐方指定）' : '（局本部自選）') +
    '</div>';
  if (don.fixedSt != null) {
    const nm = ST_FULL[SPOT[don.fixedSt].n] || SPOT[don.fixedSt].n + '分隊';
    h +=
      '<div class="gdon-lock"><b>' +
      esc(nm) +
      '</b><span class="mono">' +
      unitCsNext(don.fixedSt, code) +
      '</span></div>';
  } else {
    h += '<div class="gulist">';
    for (const si of sts) {
      const nm = ST_FULL[SPOT[si].n] || SPOT[si].n + '分隊';
      const curN = ((S.ix && S.ix.bySt[si]) || []).filter((x) => x.code === code).length;
      h +=
        '<button class="gurow' +
        (GAR.donSt === si ? ' sel' : '') +
        '" data-gdonst="' +
        si +
        '">' +
        '<span class="gdot" style="background:' +
        (curN ? 'var(--grn)' : 'var(--amb)') +
        '"></span>' +
        '<b>' +
        esc(nm) +
        '</b><span class="sub">現有 ' +
        curN +
        ' 輛</span>' +
        '<span class="mono sub">' +
        unitCsNext(si, code) +
        '</span></button>';
    }
    h += '</div>';
  }
  return h;
}

function garageLeftHTML(code, cls, u, isTpl) {
  const don = garageCurDon();
  if (don) return garageDonLeftHTML(don, code);
  const catCodes = garageCatCodes(GAR.cat);
  let h = '';
  if (isTpl) {
    h +=
      '<div class="sub" style="margin:2px 0">選擇本分類車種範本編輯，可設為新購車自動套用，或批次改裝所有待命車。</div><div class="gulist">';
    for (const c of catCodes) {
      const cl = VEH_CLASSES[c],
        bs = garageBatchStats(c, VEH_STORE.templates[c] || vehFactoryCfg(c, false));
      const autoOn = !!VEH_STORE.autoApply[c];
      h +=
        '<div class="gtpl' +
        (code === c ? ' sel' : '') +
        '" data-gcls="' +
        c +
        '">' +
        '<div class="row" style="padding:0"><b>' +
        cl.name +
        '</b><span class="mono sub">' +
        (cl.noGrid ? '純升級' : cl.gridW + '×' + cl.gridH) +
        '</span></div>' +
        '<div class="sub">局屬現役 ' +
        bs.tot +
        ' 輛 · 待命 ' +
        bs.idleN +
        ' 輛 · 新車套用 ' +
        (autoOn ? '<span style="color:var(--grn)">開</span>' : '關') +
        '</div>' +
        '</div>';
    }
    h += '</div>';
    const autoCur = !!VEH_STORE.autoApply[code];
    return (
      h +
      '<div class="gauto"><button data-gauto="' +
      code +
      '" class="' +
      (autoCur ? 'on' : '') +
      '">新購 ' +
      cls.short +
      ' 自動套用範本：' +
      (autoCur ? '開啟' : '關閉') +
      '</button></div>'
    );
  }
  const catOwn = garageOwnedUnits(null, GAR.cat);
  if (GAR.filter !== 'all' && !catCodes.includes(GAR.filter)) GAR.filter = 'all';
  h +=
    '<div class="gfilt">' +
    [['all', '全分類 ' + catOwn.length]]
      .concat(catCodes.map((c) => [c, c + ' ' + catOwn.filter((x) => x.code === c).length]))
      .map(
        ([k, lb]) =>
          '<button data-gfilt="' + k + '" class="' + (GAR.filter === k ? 'on' : '') + '">' + lb + '</button>',
      )
      .join('') +
    '</div><div class="gulist">';
  const vis = catOwn.filter((x) => GAR.filter === 'all' || x.code === GAR.filter);
  const bySt = new Map();
  for (const x of vis) {
    const sn = stName(x);
    if (!bySt.has(sn)) bySt.set(sn, []);
    bySt.get(sn).push(x);
  }
  for (const [sn, list] of bySt) {
    h += '<div class="gust">' + esc(sn) + '</div>';
    for (const x of list) {
      const stInfo = ST[x.st] || ['待命', '#5dcaa5'];
      const sum = garageUnitSummary(x);
      h +=
        '<button class="gurow' +
        (u && u.id === x.id ? ' sel' : '') +
        (x.st !== 'idle' ? ' busy' : '') +
        '" data-gunit="' +
        x.id +
        '">' +
        '<span class="gdot" style="background:' +
        stInfo[1] +
        '"></span>' +
        '<b class="mono">' +
        esc(x.cs) +
        '</b>' +
        '<span class="sub">' +
        x.code +
        (sum ? ' · ' + sum : '') +
        '</span>' +
        '<span class="gustat" style="color:' +
        stInfo[1] +
        '">' +
        stInfo[0] +
        '</span>' +
        '</button>';
    }
  }
  if (!vis.length)
    h +=
      '<div class="sub" style="padding:10px;line-height:1.5">此分類目前尚無局屬現役車輛（可於增購介面購買，或切至「車種範本」預先規劃配置）。</div>';
  return h + '</div>';
}

function garageBodyHTML(cls, noCh, noGrid, readOnly) {
  let h =
    '<div class="gsec-h"><b>' +
    (noCh ? '專用模組升級' : noGrid ? '車體與核心設備升級' : '車體本體升級') +
    '</b><span class="sub">' +
    (noGrid ? '本車種採純升級改裝，免排器材櫃網格' : '固定於車體結構，不佔用器材櫃格位') +
    '</span></div>';
  if (!noCh) {
    h +=
      '<div class="ggrp"><div class="ggrpl">底盤與發電機組（影響俯視圖外觀、載重與供電）</div><div class="gopts' +
      (noGrid ? ' g2' : '') +
      '">';
    for (const lv of [1, 2, 3]) {
      const ch = cls.chassis[lv],
        on = GAR.draft.body.chassis === lv;
      h +=
        '<button class="gopt' +
        (on ? ' on' : '') +
        '" data-gbody="chassis:' +
        lv +
        '"' +
        (readOnly ? ' disabled' : '') +
        '>' +
        '<div class="gopth"><b>' +
        '<i class="glv glv' +
        (lv - 1) +
        '">' +
        GAR_LV_TXT[lv - 1] +
        '</i>' +
        ch.n +
        '</b><span class="mono">' +
        (ch.cost ? fmtMoney(ch.cost) : '出廠') +
        '</span></div>' +
        '<div class="sub">載重 ' +
        ch.maxW +
        ' kg · 供電 ' +
        ch.maxP.toFixed(1) +
        ' kW' +
        (ch.pSave ? ' · 全車省電 15%' : '') +
        (ch.spd > 1 ? ' · 車速 +' + Math.round((ch.spd - 1) * 100) + '%' : '') +
        (ch.crashMult && ch.crashMult < 1 ? ' · 事故 -' + Math.round((1 - ch.crashMult) * 100) + '%' : '') +
        '</div>' +
        '</button>';
    }
    h += '</div></div>';
  }
  for (const bk of cls.bodyKeys) {
    const grp = VEH_BODY[bk];
    if (!grp) continue;
    h += '<div class="ggrp"><div class="ggrpl">' + grp.label + '</div><div class="gopts' + (noGrid ? ' g2' : '') + '">';
    for (const tk of grp.order) {
      const t = grp.tiers[tk],
        on = GAR.draft.body[bk] === tk;
      const needPump = !!(t.reqPump && cls.bodyKeys.includes('pump') && GAR.draft.body.pump !== t.reqPump);
      const needFoam = !!(t.reqFoam && cls.bodyKeys.includes('foam') && GAR.draft.body.foam === 'none');
      const specParts = [];
      if (t.w) specParts.push(t.w + ' kg');
      if (t.p) specParts.push(t.p.toFixed(1) + ' kW');
      if (needPump) specParts.push('需先裝配電腦穩壓幫浦');
      if (needFoam) specParts.push('需先加裝泡沫或 CAFS 系統');
      h +=
        '<button class="gopt' +
        (on ? ' on' : '') +
        (needPump || needFoam ? ' req' : '') +
        '" data-gbody="' +
        bk +
        ':' +
        tk +
        '"' +
        (readOnly ? ' disabled' : '') +
        '>' +
        '<div class="gopth"><b>' +
        garLvTag(bk, grp, tk) +
        t.n +
        '</b><span class="mono">' +
        (t.cost ? fmtMoney(t.cost) : t.free ? '免費' : '出廠') +
        '</span></div>' +
        '<div class="sub">' +
        (specParts.length ? specParts.join(' · ') + ' — ' : '') +
        t.desc +
        '</div>' +
        '</button>';
    }
    h += '</div></div>';
  }
  if (noGrid)
    h +=
      '<div class="gtools" style="margin-top:4px"><button data-gact="factory"' +
      (readOnly ? ' disabled' : '') +
      ' title="恢復出廠標準配備">還原出廠配備</button></div>';
  return h;
}
