// 改裝中心：同型車批次統計、性能摘要與車輛預覽圖
'use strict';
function garageBatchStats(code, cfg) {
  const list = garageOwnedUnits(code);
  const idle = list.filter((u) => u.st === 'idle');
  let diffN = 0,
    busyN = 0,
    totCost = 0,
    downN = 0;
  /** @type {Set<string>} */
  const down = new Set();
  // 待命車馬上送保養廠；出勤或報停中的車也一併採購，回到待命後自動送廠施工
  for (const u of list) {
    if (!u.cfg) vehInitUnit(u, false, !!u.cafs);
    const want = u.refitCfg || u.cfg;
    if (!vehSameCfg(want, cfg)) {
      diffN++;
      if (u.st !== 'idle') busyN++;
      totCost += vehDiffCost(code, want, cfg);
      const dn = garageChanges(code, want, cfg).filter((c) => c.down);
      if (dn.length) downN++;
      for (const c of dn) down.add(c.n + ' ' + c.a);
    }
  }
  return {
    tot: list.length,
    idleN: idle.length,
    diffN,
    busyN,
    totCost,
    downN,
    downTxt: [...down].slice(0, 3).join('、') + (down.size > 3 ? '等' : ''),
  };
}

function garageUnitSummary(x) {
  if (!x.cfg) vehInitUnit(x, false, !!x.cafs);
  const cls = VEH_CLASSES[x.code],
    b = x.cfg.body,
    st = x.vstats || {},
    sum = [];
  if (!cls.noChassis && b.chassis !== 1) sum.push('Lv.' + b.chassis);
  if (b.pump === 'elec_ctrl') sum.push('穩壓');
  if (b.foam === 'cafs' || b.foam57 === 'cafs_hi' || b.robonoz === 'cafs') sum.push('CAFS');
  else if (b.foam === 'foam') sum.push('泡沫');
  if (b.foamliq_chem === 'f3' || b.foamliq_cafs === 'f3') sum.push('F3');
  else if (b.foamliq_chem === 'arafff') sum.push('AR-AFFF');
  if (b.ladder11 === 'fg3') sum.push('絕緣3節梯');
  else if (b.ladder16 === 'fg2') sum.push('絕緣2節梯');
  if (b.lad21) sum.push(b.lad21 + 'm');
  if (b.lad31) sum.push(b.lad31 + 'm');
  if (b.ladnozzle === 'curtain') sum.push('水簾');
  if (b.arff_turret === 'hret') sum.push('穿刺臂');
  if (b.comp === 'digital') sum.push('數位空壓');
  else if (b.comp === 'elec') sum.push('電動空壓');
  if (b.stretcher === 'elec_lift') sum.push('電擔＋舉升');
  else if (b.stretcher === 'elec') sum.push('電擔');
  if (b.stairchair === 'crawler') sum.push('爬梯機');
  if (b.bus_lift === 'hyd_lift') sum.push('尾門舉升');
  if (b.bus_ac === 'neg_iso') sum.push('負壓空調');
  if (b.bus_o2 === 'manifold') sum.push('集中供氧');
  if (b.medtent === 'neg_tent') sum.push('負壓帳');
  else if (b.medtent === 'tent') sum.push('醫療帳');
  if (b.fan75 === 'mistcannon') sum.push('水霧排煙砲');
  else if (b.fan75 === 'hiflow') sum.push('高風量');
  if (b.det75 === 'pid') sum.push('PID');
  if (b.decon_sys === 'heated_tent') sum.push('加溫除污');
  if (b.cmdmcv === 'wall') sum.push('螢幕牆');
  else if (b.cmd41 === 'tele' || b.cmdmcv === 'tele') sum.push('遙測站');
  if (b.satcom === 'sat') sum.push('衛星');
  else if (b.radio === 'repeater' || b.cmdradio === 'dual_hi') sum.push('中繼');
  if (b.winch === 'elec') sum.push('電絞盤');
  if (b.boatprop === 'jet') sum.push('噴流');
  if (b.robomod === 'sensor') sum.push('高解感測');
  else if (b.robomod === 'endure') sum.push('高續航');
  if (b.robofront === 'plow') sum.push('推鏟');
  else if (b.robofront === 'micro_mist') sum.push('水霧排煙');
  if (b.robocomm === 'lidar_hop') sum.push('光達中繼');
  if (st.cpapOn) sum.push('CPAP');
  if (st.spineVac) sum.push('抽吸擔架');
  if (st.standoffSpec) sum.push('遙測光譜');
  else if (st.identMult > 1.5) sum.push('FTIR');
  if (st.liftAuto) sum.push('自動頂舉');
  if (st.ropeElec) sum.push('電動上升器');
  if (st.lucasOn) sum.push('自動 CPR 機');
  if (st.bloodOn) sum.push('全血');
  else if (st.istatOn) sum.push('血氣分析儀');
  if (st.traumaTac) sum.push('戰術創傷');
  if (st.warmthLv >= 3) sum.push('鋁毯烤燈');
  if (st.hasAed) sum.push('AED');
  if (st.rtfArmor > 0) sum.push('RTF甲');
  if (st.safetyTier === 'adas_pro') sum.push('V2X防撞');
  else if (st.safetyTier === 'adas') sum.push('AEB環景');
  return sum.slice(0, 3).join(' · ');
}

function garageDrawPreview() {
  const cv = /** @type {HTMLCanvasElement} */ (document.getElementById('garPrev'));
  if (!cv || !GAR.draft) return;
  const ctx = cv.getContext('2d');
  if (!ctx) return;
  const code = garageCurCode(),
    cls = VEH_CLASSES[code],
    ev = vehEval(code, GAR.draft);
  const W = cv.width,
    H = cv.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#101419';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,.05)';
  ctx.lineWidth = 1;
  for (let x = 16; x < W; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 12; y < H; y += 12) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  // 指定單車時用那輛車自己的塗裝與車頂配置
  const real = garageCurUnit();
  const fakeU = {
    id: real ? real.id : 0,
    si: real ? real.si : undefined,
    cs: real ? real.cs : '',
    code,
    trainee: !cls.noLvVisual && GAR.prevLv0 ? 1 : 0,
    cfg: GAR.draft,
    vstats: ev ? ev.stats : null,
    cafs: ev && ev.stats.cafs ? 1 : 0,
    foamSys: ev && ev.stats.foamSys ? 1 : 0,
  };
  const scale =
    code === '履'
      ? 26
      : code === '91' || code === '41' || code === '43' || code === '警'
        ? 17
        : code === '16' || code === '艇'
          ? 16.5
          : code === '95'
            ? 11.8
            : 13.5;
  const [vL, vW] = tacVehDim(code, scale, 26, fakeU);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  tacVeh(ctx, fakeU, S.t || 0, Math.min(W - 24, vL), Math.min(H - 14, vW), 0.2);
  ctx.restore();
}
