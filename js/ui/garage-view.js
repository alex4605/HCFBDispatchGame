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

function garageGridHTML(code, cls, ev, readOnly) {
  const GD = vehGrid(code, GAR.draft.body);
  const selIt = GAR.selSlot ? GAR.draft.items.find((x) => x.slot === GAR.selSlot) : null;
  const selDim = selIt ? vehItemDim(selIt.slot, selIt.tier, selIt.rot) : null;
  const prevCells = new Set();
  let prevOk = false;
  if (selIt && GAR.hover && !readOnly && selDim && selDim.w && selDim.h) {
    const cx = Math.max(0, Math.min(GD.w - selDim.w, GAR.hover.x));
    const cy = Math.max(0, Math.min(GD.h - selDim.h, GAR.hover.y));
    prevOk = vehCanPlace(code, GAR.draft.items, selIt.slot, selIt.tier, cx, cy, selIt.rot, selIt.slot, GAR.draft.body);
    for (let dy = 0; dy < selDim.h; dy++)
      for (let dx = 0; dx < selDim.w; dx++) prevCells.add(cy + dy + ',' + (cx + dx));
  }
  let h =
    '<div class="gsec-h"><b>器材櫃空間配置（2D Grid）</b><span class="sub">' +
    cls.short +
    ' · ' +
    GD.w +
    '×' +
    GD.h +
    ' 格' +
    (readOnly ? ' · 出勤中唯讀' : ' · 點選器材 → 點空位移動，按 R 旋轉') +
    '</span></div>';
  h +=
    '<div class="gtools">' +
    '<button data-gact="rot"' +
    (readOnly || !selIt ? ' disabled' : '') +
    ' title="旋轉 90°（快捷鍵 R）">旋轉 90° (R)</button>' +
    '<button data-gact="pack"' +
    (readOnly ? ' disabled' : '') +
    ' title="自動整理器材至網格">自動排櫃</button>' +
    '<button data-gact="unplace"' +
    (readOnly || !selIt || selIt.x < 0 ? ' disabled' : '') +
    ' title="暫時拿起此器材">暫時拿起</button>' +
    '<button data-gact="factory"' +
    (readOnly ? ' disabled' : '') +
    ' title="恢復出廠標準配備">還原出廠</button>' +
    '<span class="sp"></span>' +
    (selIt
      ? '<span class="sub">已選：<b style="color:var(--amb)">' +
        VEH_ITEMS[selIt.slot].label +
        '</b>（' +
        selDim.w +
        '×' +
        selDim.h +
        '）</span>'
      : '<span class="sub">點擊器材塊可移動或旋轉</span>') +
    '</div>';
  const cellPx = GD.w <= 4 ? 56 : GD.w <= 5 ? 50 : 46;
  h += '<div class="gcab-wrap"><div class="gcab" style="--gw:' + GD.w + ';--gh:' + GD.h + ';--cp:' + cellPx + 'px">';
  for (let y = 0; y < GD.h; y++) {
    for (let x = 0; x < GD.w; x++) {
      const pv = prevCells.has(y + ',' + x);
      h +=
        '<button class="gcell' +
        (pv ? (prevOk ? ' pv-ok' : ' pv-bad') : '') +
        '" style="grid-column:' +
        (x + 1) +
        ';grid-row:' +
        (y + 1) +
        '" data-gcell="' +
        x +
        ',' +
        y +
        '"' +
        (readOnly ? ' disabled' : '') +
        ' aria-label="器材櫃格位 ' +
        (x + 1) +
        ',' +
        (y + 1) +
        '"></button>';
    }
  }
  for (const it of GAR.draft.items) {
    if (it.x < 0 || it.y < 0) continue;
    const meta = VEH_ITEMS[it.slot],
      td = meta && meta.tiers[it.tier];
    if (!td) continue;
    const d = vehItemDim(it.slot, it.tier, it.rot);
    const bad = ev.overlaps.includes(it.slot) || ev.outOfBounds.includes(it.slot);
    const isSel = GAR.selSlot === it.slot;
    h +=
      '<button class="gblk' +
      (isSel ? ' sel' : '') +
      (bad ? ' bad' : '') +
      '" data-gslot="' +
      it.slot +
      '" style="grid-column:' +
      (it.x + 1) +
      ' / span ' +
      d.w +
      ';grid-row:' +
      (it.y + 1) +
      ' / span ' +
      d.h +
      ';--bc:' +
      meta.color +
      '" title="' +
      esc(
        td.n +
          '（' +
          d.w +
          '×' +
          d.h +
          '格｜' +
          td.w +
          'kg｜' +
          (td.pGen ? '+' + td.pGen + 'kW供電' : td.p + 'kW') +
          '）',
      ) +
      '">' +
      '<span class="gblkt">' +
      td.short +
      '</span>' +
      '<span class="gblkm mono">' +
      d.w +
      '×' +
      d.h +
      ' · ' +
      td.w +
      'kg' +
      (td.pGen ? ' · +' + td.pGen + 'kW' : td.p ? ' · ' + td.p + 'kW' : '') +
      '</span>' +
      '</button>';
  }
  h += '</div></div>';
  const unpl = GAR.draft.items.filter((it) => it.x < 0 || it.y < 0);
  if (unpl.length) {
    h +=
      '<div class="gunpl"><div class="gunplh">待放入器材櫃（空間不足或已拿起，點選後再點上方空位放置）：</div><div class="gunplb">';
    for (const it of unpl) {
      const meta = VEH_ITEMS[it.slot],
        td = meta.tiers[it.tier],
        d = vehItemDim(it.slot, it.tier, it.rot);
      h +=
        '<button class="gchip' +
        (GAR.selSlot === it.slot ? ' sel' : '') +
        '" data-gslot="' +
        it.slot +
        '" style="border-color:' +
        meta.color +
        '"><b>' +
        td.short +
        '</b> <span class="mono">' +
        d.w +
        '×' +
        d.h +
        '</span></button>';
    }
    h += '</div></div>';
  }
  h +=
    '<div class="gsec-h" style="margin-top:6px"><b>器材櫃裝備選配與升級</b><span class="sub">選配高階電動／輕量器材可省格減重，但需考量電力與載重</span></div><div class="gitlist">';
  for (const sk of cls.itemKeys) {
    const meta = VEH_ITEMS[sk];
    if (!meta) continue;
    const isReq = vehItemReq(code, sk);
    const curIt = GAR.draft.items.find((x) => x.slot === sk);
    const curTier = curIt ? curIt.tier : 'none';
    h +=
      '<div class="gitrow"><div class="gitlbl"><i style="background:' +
      meta.color +
      '"></i><b>' +
      meta.label +
      '</b><span class="sub">' +
      (isReq ? '必備' : '可選配') +
      '</span></div><div class="gitbtns">';
    for (const tk of meta.order) {
      if (tk === 'none' && isReq) continue;
      if (!vehTierAllowed(code, sk, tk)) continue;
      const t = meta.tiers[tk],
        on = curTier === tk;
      const spec =
        tk === 'none'
          ? '0格 · 0kg'
          : t.gw +
            '×' +
            t.gh +
            '格 · ' +
            t.w +
            'kg · ' +
            (t.pGen ? '+' + t.pGen + 'kW' : t.p ? t.p + 'kW' : '免電') +
            (t.cost ? ' · ' + fmtMoney(t.cost) : '');
      h +=
        '<button class="gitb' +
        (on ? ' on' : '') +
        '" data-gitem="' +
        sk +
        ':' +
        tk +
        '"' +
        (readOnly ? ' disabled' : '') +
        ' title="' +
        esc(t.desc) +
        '"><b>' +
        garLvTag(sk, meta, tk) +
        t.n +
        '</b><span class="mono">' +
        spec +
        '</span></button>';
    }
    h += '</div></div>';
  }
  return h + '</div>';
}

/** 等級並列、非高低之分的選項（閃燈樣式、泡沫液種類、雲梯長度取捨、犬種、推進方式、分支模組）不標等級 */
const GAR_LV_SKIP = new Set([
  'flash',
  'foamliq_chem',
  'foamliq_cafs',
  'lad21',
  'lad31',
  'boatprop',
  'k9',
  'drone',
  'robofront',
  'robonoz',
  'robomod',
]);
const GAR_LV_TXT = ['基本', '進階', '高階', '頂規'];
/** 改裝選項的等級標籤：同一欄位依序為基本／進階／高階（未配置不標） */
function garLvTag(key, grp, tk) {
  if (tk === 'none' || GAR_LV_SKIP.has(key)) return '';
  const ks = grp.order.filter((k) => k !== 'none');
  if (ks.length < 2) return '';
  const i = ks.indexOf(tk);
  return i < 0 ? '' : '<i class="glv glv' + i + '">' + GAR_LV_TXT[Math.min(i, 3)] + '</i>';
}

function garageFootHTML(code, cls, u, ev, isTpl, readOnly) {
  let h = '';
  if (ev.errors.length) h += '<div class="gerr"><b>無法套用：</b> ' + ev.errors.map(esc).join(' · ') + '</div>';
  else if (GAR.notice) h += '<div class="gnote">' + esc(GAR.notice) + '</div>';
  const don = garageCurDon();
  if (don) {
    const baseC = CODE[code].c,
      extraV = typeof vehExtraValue === 'function' ? vehExtraValue(code, ev) : ev.value,
      totC = baseC + extraV,
      copay = Math.max(0, totC - don.budget),
      rem = Math.max(0, don.budget - totC);
    const stLbl = ST_FULL[SPOT[GAR.donSt].n] || SPOT[GAR.donSt].n + '分隊';
    const canAccept = ev.valid && S.money >= copay;
    return (
      h +
      '<div class="gfoot">' +
      '<span class="sub">配屬 <b>' +
      esc(stLbl) +
      '</b>（呼號 <b class="mono">' +
      unitCsNext(GAR.donSt, code) +
      '</b>）· 總價 <b class="mono">' +
      fmtMoney(totC) +
      '</b>（空車 ' +
      fmtMoney(baseC) +
      '＋選配 ' +
      fmtMoney(extraV) +
      '）· ' +
      (copay > 0
        ? '<b style="color:' +
          (S.money < copay ? 'var(--red)' : 'var(--amb)') +
          '">局庫自籌補貼 ' +
          fmtMoney(copay) +
          '</b>'
        : '<b style="color:var(--grn)">捐贈預算全額支應（餘 ' + fmtMoney(rem) + '）</b>') +
      '</span>' +
      '<span class="sp"></span>' +
      '<button data-gact="loadtpl">套用車種範本</button>' +
      '<button data-gact="acceptdon" class="gpri"' +
      (canAccept ? '' : ' disabled') +
      '>' +
      (S.money < copay
        ? '局庫自籌不足（缺 ' + fmtMoney(copay - S.money) + '）'
        : copay > 0
          ? '確認受贈交車（補貼 -' + fmtMoney(copay) + '）'
          : '確認受贈交車（全額受贈）') +
      '</button>' +
      '</div>'
    );
  }
  if (isTpl) {
    const bs = garageBatchStats(code, GAR.draft);
    const sameTpl = vehSameCfg(VEH_STORE.templates[code], GAR.draft);
    const canBatch = ev.valid && bs.diffN > 0 && S.money >= bs.totCost;
    return (
      h +
      '<div class="gfoot">' +
      (sameTpl ? '' : '<span class="gdirty">● 範本尚未儲存</span>') +
      '<span class="sub">範本估值 <b class="mono">' +
      fmtMoney(ev.value) +
      '</b> · 局屬待命 ' +
      cls.short +
      ' ' +
      bs.idleN +
      '/' +
      bs.tot +
      ' 輛（待變更 ' +
      bs.diffN +
      ' 輛）</span>' +
      '<span class="sp"></span>' +
      '<button data-gact="savetpl"' +
      (ev.valid && !sameTpl ? '' : ' disabled') +
      ' class="gpri">儲存為 ' +
      cls.short +
      ' 範本</button>' +
      '<button data-gact="batch"' +
      (canBatch ? '' : ' disabled') +
      ' title="' +
      (bs.diffN === 0
        ? '所有待命同型車皆已符合此範本'
        : S.money < bs.totCost
          ? '經費不足（需 ' + fmtMoney(bs.totCost) + '）'
          : '批次套用至所有待命同型車') +
      '">批次套用至待命車（' +
      bs.diffN +
      ' 輛 · ' +
      fmtMoney(bs.totCost) +
      '）</button>' +
      '</div>'
    );
  }
  const cost = u && u.cfg ? vehDiffCost(code, u.cfg, GAR.draft) : 0;
  const sameU = u && u.cfg ? vehSameCfg(u.cfg, GAR.draft) : true;
  const canApply = !readOnly && ev.valid && !sameU && S.money >= cost;
  return (
    h +
    '<div class="gfoot">' +
    (readOnly || sameU ? '' : '<span class="gdirty">● 未套用變更</span>') +
    '<span class="sub">' +
    (u
      ? readOnly
        ? '<b style="color:var(--amb)">' + esc(u.cs) + ' 目前非待命狀態，須返隊待命後方可進廠改裝</b>'
        : '改裝對象：<b class="mono">' +
          esc(u.cs) +
          '</b>（' +
          esc(stName(u)) +
          '） · 淨費用 <b class="mono">' +
          fmtMoney(cost) +
          '</b>'
      : '此分類尚無現役車輛可改裝') +
    '</span>' +
    '<span class="sp"></span>' +
    '<button data-gact="loadtpl"' +
    (readOnly ? ' disabled' : '') +
    '>載入車種範本</button>' +
    '<button data-gact="unit2tpl"' +
    (ev.valid ? '' : ' disabled') +
    '>存為車種範本</button>' +
    '<button data-gact="applyunit" class="gpri"' +
    (canApply ? '' : ' disabled') +
    '>' +
    (sameU
      ? '已為目前配置'
      : S.money < cost
        ? '經費不足（需 ' + fmtMoney(cost) + '）'
        : '確認改裝此車（-' + fmtMoney(cost) + '）') +
    '</button>' +
    '</div>'
  );
}

function garageHTML() {
  const code = garageCurCode(),
    cls = VEH_CLASSES[code];
  const u = garageCurUnit(),
    don = garageCurDon();
  const isTpl = GAR.mode === 'tpl',
    isDon = !!don;
  const readOnly = !isTpl && !isDon && (!u || u.st !== 'idle');
  if (!GAR.draft) garageLoadDraft();
  const ev = vehEval(code, GAR.draft);
  const st = ev.stats;
  const noGrid = !!cls.noGrid,
    noCh = !!cls.noChassis;
  let topStrip;
  if (isDon) {
    const extraV = typeof vehExtraValue === 'function' ? vehExtraValue(code, ev) : ev.value,
      totC = CODE[code].c + extraV,
      copay = Math.max(0, totC - don.budget);
    topStrip =
      '<div class="gdonbar">' +
      '<span>🎁 <b>民間捐贈交車規劃</b> · ' +
      esc(don.donor) +
      '（' +
      don.kindLbl +
      '）</span>' +
      '<span class="mono">捐贈預算 <b style="color:var(--grn)">' +
      fmtMoney(don.budget) +
      '</b></span>' +
      '<span class="mono">目前總價 <b>' +
      fmtMoney(totC) +
      '</b></span>' +
      '<span class="mono">' +
      (copay > 0
        ? '<b style="color:' +
          (S.money < copay ? 'var(--red)' : 'var(--amb)') +
          '">局庫補貼 ' +
          fmtMoney(copay) +
          '</b>'
        : '<b style="color:var(--grn)">預算充足（餘 ' + fmtMoney(don.budget - totC) + '）</b>') +
      '</span>' +
      '</div>';
  } else {
    topStrip =
      '<div class="gnav"><div class="gmode">' +
      '<button data-gmode="unit" class="' +
      (!isTpl ? 'on' : '') +
      '" title="針對單一現役車輛改裝，立即扣款生效">🔧 單車改裝</button>' +
      '<button data-gmode="tpl" class="' +
      (isTpl ? 'on' : '') +
      '" title="編輯車種標準範本，可自動套用新車或批次改裝">📋 車種範本</button>' +
      '</div><div class="gcatbar">' +
      VEH_CATS.map((ct) => {
        const cnt = isTpl ? garageCatCodes(ct.id).length : garageOwnedUnits(null, ct.id).length;
        return (
          '<button class="gcattab' +
          (GAR.cat === ct.id ? ' on' : '') +
          '" data-gcat="' +
          ct.id +
          '">' +
          ct.label +
          ' <span class="mono">' +
          cnt +
          '</span></button>'
        );
      }).join('') +
      '</div></div>';
  }
  const lvTag = cls.noLvVisual ? '專用構型' : GAR.prevLv0 ? 'Lv.0 訓練車塗裝' : 'Lv.' + st.chassisLv;
  const subMeta = cls.noLvVisual
    ? code === '艇'
      ? st.boatJet
        ? '噴流推進'
        : '螺旋槳推進'
      : st.cafs
        ? 'CAFS 泡沫砲'
        : '2.5 吋渦輪瞄'
    : (st.strobe ? 'LED 爆閃燈' : '傳統警燈') +
      (st.satcom ? ' · 衛星通訊' : st.repeater ? ' · 中繼天線' : '') +
      (st.ladH ? ' · ' + st.ladH + 'm' : '');
  const lvToggle = cls.noLvVisual
    ? ''
    : '<button class="glv0' +
      (GAR.prevLv0 ? ' on' : '') +
      '" data-gact="prevlv0" title="切換檢視訓練中心 Lv.0 舊塗裝與目前改裝 Lv.' +
      st.chassisLv +
      ' 外觀差異">' +
      (GAR.prevLv0 ? '返回 Lv.' + st.chassisLv : '對照 Lv.0') +
      '</button>';
  const prevBox =
    '<div class="gprev"><canvas id="garPrev" width="236" height="72"></canvas><div class="gprev-m"><b>' +
    cls.short +
    ' · ' +
    lvTag +
    '</b><span class="sub">' +
    subMeta +
    '</span>' +
    lvToggle +
    '</div></div>';
  const perfStrip =
    '<div class="gperf-wrap">' +
    prevBox +
    '<div class="gperf">' +
    garagePerfItems(code, cls, st)
      .map((x) => '<span class="gpi">' + x + '</span>')
      .join('') +
    '</div></div>';
  return (
    '<div class="gbox">' +
    '<div class="ghd"><div><span class="hd" style="margin:0">' +
    (isDon ? '局本部秘書室 · 受贈車輛規格規劃中心' : '局本部 · 全車系客製化改裝中心') +
    '</span><div class="sub">' +
    (isDon
      ? '於捐贈預算內自選車體升級與器材櫃裝備；若超出捐贈預算，差額將由局庫經費補貼'
      : '全 20 車系改裝與車種範本 · 2D 器材櫃網格 · 載重／電力硬上限 · Lv.0–Lv.3 俯視圖即時預覽') +
    '</div></div>' +
    '<div class="ghdr">' +
    mgmtRunBtn() +
    '<span class="gmoney">局庫經費 <b class="mono">' +
    fmtMoney(S.money) +
    '</b></span><button data-gclose="1" class="' +
    (GAR.closeArm ? 'garm' : '') +
    '">' +
    (GAR.closeArm ? '放棄變更並關閉' : '關閉 (Esc)') +
    '</button></div></div>' +
    topStrip +
    garageMetricsHTML(ev, noCh, noGrid) +
    perfStrip +
    '<div class="gbody' +
    (noGrid ? ' nogrid' : '') +
    '">' +
    '<aside class="gleft">' +
    garageLeftHTML(code, cls, u, isTpl) +
    '</aside>' +
    '<section class="gmid">' +
    garageBodyHTML(cls, noCh, noGrid, readOnly) +
    '</section>' +
    (noGrid ? '' : '<section class="gright">' + garageGridHTML(code, cls, ev, readOnly) + '</section>') +
    '</div>' +
    garageFootHTML(code, cls, u, ev, isTpl, readOnly) +
    '</div>'
  );
}
