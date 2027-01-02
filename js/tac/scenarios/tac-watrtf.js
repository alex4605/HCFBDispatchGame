// 戰術指揮：水域救助（SWR）與高危攻擊（RTF）整合調度——初始化、步進、指令、任務、SOP、面板與繪製入口
'use strict';

// ===== 初始化與每幀更新調度 =====
function tacWatRtfInit(inc, B, T, put) {
  if (T.sc === 'water') return tacWaterInit(inc, B, T, put);
  if (T.sc === 'rtf') return tacRtfInit(inc, B, T, put);
  return false;
}

function tacWatRtfStep(inc, B, dt) {
  if (B.water) {
    tacWaterStep(inc, B, dt);
    return;
  }
  if (B.rtf) tacRtfStep(inc, B, dt);
}

// ===== 能力檢查、拒絕規則與下令 =====
function tacWatRtfCan(B, q, k, f, c) {
  if (q.rtfLock) return '該組正由警方護衛執行 RTF 任務，暫時不受消防單獨控制';
  if (q.tcert && (k === 'throw' || k === 'trv' || k === 'bsrch'))
    return 'T-CERT 防災士未受水域救援訓練，拋繩與橫渡請交由消防水域救援人員';
  if (q.ty === 'boat') {
    if (k === 'exit' || k === 'idle') return '';
    if (k === 'bsrch') {
      if (f !== undefined && f >= 0 && !B.L.N[c].water && !B.L.N[c].launch) return '請選擇水域格子執行水面搜救';
      return '';
    }
    return '救生艇僅能執行「水面搜救」或撤離返岸';
  }
  if (k === 'bsrch') return '只有救生艇可以執行水面搜救';
  if (k === 'throw') {
    if (!B.water) return '此現場非水域救助';
    if (q.ty === 'robot' || q.ty === 'ladder') return '該組無法執行拋繩救援';
    if (f !== undefined && f >= 0) {
      const x = tacCel(B, 0, c);
      if (!B.L.N[c].water) return '請選擇水域格子執行拋繩救援';
      if (tacWAdjShore(B, c) === null) return '該水域距離岸邊過遠，拋繩無法觸及，請派救生艇或先架設橫渡繩索';
      if (x && x.sub) return '水下失聯者無法岸際拋繩，請派救生艇執行水面搜救';
    }
    return '';
  }
  if (k === 'trv') {
    if (!B.water) return '此現場非水域救助';
    if (q.ty !== 'resc' && !q.usar && q.ty !== 'pump') return '須由救助組或幫浦組架設橫渡繩索';
    if (f !== undefined && f >= 0) {
      const n = B.L.N[c];
      if (!n.bar && !n.tetra) return '橫渡繩索須以沙洲或消波塊為錨點目標';
      if (tacCel(B, 0, c).rope) return '該處已架設橫渡繩索';
    }
    return '';
  }
  if (k === 'rtf') {
    if (!B.rtf) return '此現場非高危 RTF 情境';
    if (B.rtf.cleared) return '現場威脅已排除，可直接進行一般搜救';
    if (q.ty === 'robot' || q.ty === 'ladder' || q.ty === 'boat') return '該組無法編成 RTF';
    if (f !== undefined && f >= 0) {
      const z = tacRtfKnownZone(B, f, c);
      if (z === 'hot') return '該區域為已知熱區（威脅活動中），RTF 僅能進入暖區';
      if (z === 'cold') return '該區域為冷區，可直接搜救不須編成 RTF';
      if (!tacRtfTeamReach(B, q, f, c)) return TAC_RTF_CUT;
    }
    const avail = B.rtf.pol.find((p) => !p.rtfQ);
    if (!avail) return '目前現場警力皆在護衛中，請等候增援警力到場或現有 RTF 返回冷區';
    return '';
  }
  return null;
}

function tacWatRtfRefuse(B, q, k, f, c, rt) {
  if (B.water && q.ty !== 'boat' && k !== 'exit' && k !== 'throw' && k !== 'trv') {
    if (!tacWCanLand(B, c))
      return (
        '拒絕：' + tacNm(B, 0, c) + '為深水／急流不可徒步涉水，請派遣救生艇（水面搜救）、岸際拋繩救援，或先架設橫渡繩索'
      );
    // 場外人員：由其所在側（無則抵達側）的任一入口出發，只要有一條陸路可達即可
    const sd = q.side || q.tside || B.arr;
    const es =
      q.f >= 0 ? [{ c: q.c }] : B.ents.filter((e) => e.side === sd).concat(B.ents.filter((e) => e.side !== sd));
    if (
      !es.some(
        (e) =>
          e.c === c || (tacWCanLand(B, e.c) && tacWatRtfPath(B, 0, e.c, 0, c, (ff, cc) => tacWCanLand(B, cc)).length),
      )
    )
      return '拒絕：前往' + tacNm(B, 0, c) + '須經過深水／急流不可徒步涉水，請派遣救生艇或先架設橫渡繩索';
  }
  // 架梯是在屋外作業：窗內不是熱區就可以架，之後由 RTF 隨警爬梯進去
  if (B.rtf && !B.rtf.cleared && (k === 'pitchlad' || k === 'aeriallad'))
    return tacRtfKnownZone(B, f, c) === 'hot' ? '拒絕：' + tacNm(B, f, c) + '在熱區，窗邊架梯會暴露在火線下' : '';
  if (B.rtf && !B.rtf.cleared && k !== 'exit' && k !== 'rtf' && k !== 'rit' && k !== 'stage') {
    // 消防編組會拒絕進入「已知的」熱區與暖區；若剛因嫌犯移動變熱區而尚未同步情資，將於推進後 2~4 秒察覺並急撤
    const hot = rt.find((p) => tacRtfKnownZone(B, p[0], p[1]) === 'hot');
    if (hot)
      return (
        '拒絕：' + tacNm(B, hot[0], hot[1]) + '為已知高危熱區（威脅活動中），消防人員不得進入，須由警方先行壓制排除'
      );
    const warm = rt.find((p) => tacRtfKnownZone(B, p[0], p[1]) === 'warm');
    if (warm)
      return (
        '拒絕：' +
        tacNm(B, warm[0], warm[1]) +
        '為暖區仍有潛在威脅，請下達「編成 RTF」由警方護衛進入，或待警方排除威脅後再搜救'
      );
  }
  return '';
}

function tacWatRtfOrder(inc, B, q, k, f, c, quiet) {
  if (k === 'rtf') {
    const R = B.rtf;
    if (!R || R.cleared) return false;
    // 挑選優先待命（cordon）且未護衛的警組，其次任何未護衛警組
    const pol = R.pol.find((p) => !p.rtfQ && p.state === 'cordon') || R.pol.find((p) => !p.rtfQ);
    if (!pol) {
      if (!quiet) tacNo(inc, q, '目前無可用警力可護衛 RTF，請待警方增援或現有 RTF 返隊');
      return false;
    }
    // 若使用者未指明格子或目標為冷區，自動鎖定最近的已知暖區傷患格
    let tf = f,
      tc = c;
    if (tf === undefined || tf < 0 || tacRtfKnownZone(B, tf, tc) !== 'warm') {
      const wvs = B.cells.filter((x) => x.vic > 0 && tacRtfKnownZone(B, x.f, x.c) === 'warm'),
        wv = wvs.find((x) => tacRtfTeamReach(B, q, x.f, x.c));
      if (!wv) {
        if (!quiet) tacNo(inc, q, wvs.length ? TAC_RTF_CUT : '暖區目前沒有待救傷患');
        return false;
      }
      tf = wv.f;
      tc = wv.c;
    } else if (!tacRtfTeamReach(B, q, tf, tc)) {
      if (!quiet) tacNo(inc, q, TAC_RTF_CUT);
      return false;
    }
    q.prev = null;
    q.wk = 0;
    q.task = 'rtf';
    q.tf = tf;
    q.tc = tc;
    q.rtfLock = 1;
    q.rtfPol = pol.id;
    q.rtfPh = 'in';
    q.rtfT = 0;
    q.ent = q.f < 0 ? tacBestEnt(B, q.side, tf, tc, false) : null;
    pol.rtfQ = q.u;
    pol.state = 'escort';
    if (q.f >= 0) {
      pol.f = q.f;
      pol.c = q.c;
    }
    if (!quiet) {
      radio(
        inc,
        q.cs,
        '與警方 ' +
          pol.cs +
          '（' +
          pol.nm +
          ' ' +
          pol.n +
          '人）編成 RTF 進入' +
          tacNm(B, tf, tc) +
          '救援（隨警任務期間暫時由警方節奏控制）。',
      );
      tacEvt(inc, B, 'milestone', q.cs + ' 編成 RTF 隨警進場');
    }
    return true;
  }
  if (k === 'throw') {
    if (q.tcert) {
      if (!quiet) tacNo(inc, q, 'T-CERT 防災士未受水域救援訓練，請交由消防水域救援人員');
      return false;
    }
    const shoreC = tacWAdjShore(B, c);
    if (shoreC === null) {
      if (!quiet) tacNo(inc, q, '該水域距離岸邊過遠，無法岸際拋繩');
      return false;
    }
    q.prev = null;
    q.wk = 0;
    q.task = 'throw';
    q.tf = 0;
    q.tc = shoreC;
    q.wTgt = c;
    q.wP = 0;
    q.ent = q.f < 0 ? B.ents[0] || null : null;
    if (!quiet) radio(inc, q.cs, '前往岸際' + tacNm(B, 0, shoreC) + '對' + tacNm(B, 0, c) + '實施拋繩救援。');
    return true;
  }
  if (k === 'trv') {
    const shoreC = tacWAdjShore(B, c);
    const anchor = shoreC !== null ? shoreC : (B.L.N.find((n) => n.shore && !n.lane) || B.L.N[B.ents[0].c]).c;
    q.prev = null;
    q.wk = 0;
    q.task = 'trv';
    q.tf = 0;
    q.tc = anchor;
    q.wTgt = c;
    q.wP = 0;
    q.ent = q.f < 0 ? B.ents[0] || null : null;
    if (!quiet) radio(inc, q.cs, '前往' + tacNm(B, 0, anchor) + '架設橫渡繩索至' + tacNm(B, 0, c) + '。');
    return true;
  }
  return null;
}

// ===== 任務執行（bsrch / throw / trv / rtf） =====
function tacWatRtfTask(inc, B, q, k, cl, dt) {
  if (k === 'bsrch') {
    if (!cl) return;
    // 若已載滿 2 名或目標格沒人且車上有人：直接開回北岸交接
    if ((q.bCarry && q.bCarry.length >= 2) || (q.bCarry && q.bCarry.length > 0 && !cl.vic)) {
      q.tf = -1;
      q.tc = 0;
      q.task = 'exit';
      return;
    }
    // 偵測周圍水下失聯者（噴流推進艇可快速貼近並安全打撈）
    const bSpd = q.vcfg && q.vcfg.boatSpd ? q.vcfg.boatSpd : 1;
    for (const mc of [cl.c].concat(B.L.N[cl.c].nb)) {
      const y = tacCel(B, 0, mc);
      if (y && y.sub) {
        const r = (mc === cl.c ? 0.22 : 0.12) * bSpd * (B.water.wit ? 1.3 : 1); // wit：岸上問到目擊民眾
        // 進度記在失聯者的位置上，兩艘艇一起找會累加
        y.sbP = (y.sbP || 0) + dt * r * tacTeamF(inc, B, q, 'bsrch', 'bsrch:' + mc, r, dt);
        q.wP = y.sbP;
        if (y.sbP >= 1) {
          q.wP = y.sbP = 0;
          y.sub = 0;
          y.hid = 0;
          y.rep = 1;
          radio(inc, q.cs, '水面／水下搜救發現失聯者於' + tacNm(B, 0, mc) + '，立刻拉上救生艇！');
          tacEvt(inc, B, 'milestone', '救生艇尋獲水下失聯者');
          if (mc !== cl.c) {
            q.tf = 0;
            q.tc = mc;
            return;
          }
        }
      }
    }
    if (cl.vic > 0 && !cl.sub) {
      q.wP = (q.wP || 0) + dt * 0.34 * bSpd * (q.vcfg && q.vcfg.boatSafe ? q.vcfg.boatSafe : 1);
      if (q.wP >= 1) {
        q.wP = 0;
        cl.vic--;
        q.bCarry = q.bCarry || [];
        q.bCarry.push({ vh: cl.vh });
        if (!cl.vic) {
          cl.sl = 2;
          cl.srch = 1;
          cl.drift = 0;
        }
        radio(
          inc,
          q.cs,
          '救生艇於' +
            tacNm(B, 0, cl.c) +
            '拉起 1 名落水者（艇上 ' +
            q.bCarry.length +
            ' 名）' +
            (cl.vic ? '，繼續搶救同處人員。' : '，準備返岸交由救護後送。'),
        );
        if (!cl.vic || q.bCarry.length >= 2) {
          q.tf = -1;
          q.tc = 0;
          q.task = 'exit';
        }
      }
    } else if (!cl.vic && !cl.sub) {
      cl.sl = 2;
      cl.srch = 1;
      // 自動接續搜尋下一格有傷患或未搜深水格
      const nxt = B.cells.find((x) => x.vic > 0 && B.L.N[x.c].water);
      if (nxt) {
        q.tf = 0;
        q.tc = nxt.c;
      } else {
        q.tf = -1;
        q.tc = 0;
        q.task = 'exit';
      }
    }
    return;
  }

  if (k === 'throw') {
    const tgt = tacCel(B, 0, q.wTgt);
    if (!tgt || !tgt.vic || tgt.sub || tacWAdjShore(B, q.wTgt) === null) {
      q.task = 'idle';
      q.tf = -1;
      q.tc = 0;
      return;
    }
    q.wP = (q.wP || 0) + dt * (q.ty === 'resc' || q.usar ? 0.28 : 0.2);
    if (q.wP >= 1) {
      q.wP = 0;
      q.pk = tacVicTake(tgt, 1, 1);
      tgt.vic--;
      if (!tgt.vic) {
        tgt.sl = 2;
        tgt.srch = 1;
        tgt.drift = 0;
      }
      q.carry = 1;
      q.cvh = tgt.vh;
      q.task = 'carry';
      q.tf = -1;
      q.tc = 0;
      radio(inc, q.cs, '岸際拋繩成功將' + tacNm(B, 0, tgt.c) + '落水者拉回岸邊，護送至救護區！');
    }
    return;
  }

  if (k === 'trv') {
    const tgt = tacCel(B, 0, q.wTgt);
    if (!tgt || tgt.rope) {
      q.task = 'idle';
      return;
    }
    const need = 1 / (q.ty === 'resc' || q.usar ? 0.16 : 0.1),
      ok = tacTeamWk(inc, B, q, 'trv', 'trv:' + q.wTgt, dt, need, dt, { fld: 'wP' });
    q.wP /= need;
    if (ok) {
      tgt.rope = 1;
      B.water.ropes.push({ a: q.c, b: tgt.c });
      // 若中間隔了一格急流／碎浪也一併標記橫渡可通行
      for (const m of B.L.N[q.c].nb) if (B.L.N[m].nb.includes(tgt.c)) tacCel(B, 0, m).rope = 1;
      radio(
        inc,
        q.cs,
        '橫渡繩索架設完成（' + tacNm(B, 0, q.c) + ' ⇄ ' + tacNm(B, 0, tgt.c) + '），人員可安全上島／上消波塊救援！',
      );
      tacEvt(inc, B, 'milestone', '橫渡繩索系統架設完成');
      if (tgt.vic > 0) {
        q.task = 'search';
        q.tf = 0;
        q.tc = tgt.c;
      } else q.task = 'idle';
    }
    return;
  }

  if (k === 'rtf') {
    if (!B.rtf || B.rtf.cleared) {
      tacRtfUnlock(inc, B, q, '現場已安全，解除 RTF 鎖控。', false);
      return;
    }
    if (q.rtfPh === 'retreat' || q.rtfPh === 'out') {
      q.tf = -1;
      q.tc = 0;
      return;
    }
    if (!cl) return;
    // 若此格已知為熱區且不在突變延遲中才直接撤退；剛由暖區突變為熱區時交由 tacRtfSquadHotDelay 經 2~4 秒辨識延遲再急撤
    if (tacRtfZone(B, cl.f, cl.c) === 'hot' && tacRtfKnownZone(B, cl.f, cl.c) === 'hot' && !(q.hotLagT > 0)) {
      q.rtfPh = 'retreat';
      q.tf = -1;
      q.tc = 0;
      radio(inc, q.cs, '目標區域已轉為熱區，隨警急撤回冷區！');
      return;
    }
    if (cl.vic > 0) {
      q.rtfPh = 'treat';
      q.rtfT = (q.rtfT || 0) + dt * (q.ty === 'med' || q.usar ? 0.38 : 0.28);
      if (q.rtfT >= 1) {
        q.rtfT = 0;
        q.pk = tacVicTake(cl, 1, 1);
        cl.vic--;
        const vh = Math.min(1, cl.vh + 0.18); // 戰術止血帶與快速檢傷穩住傷勢
        if (!cl.vic) {
          cl.sl = 2;
          cl.srch = 1;
        }
        q.carry = 1;
        q.cvh = vh;
        q.rtfPh = 'out';
        q.tf = -1;
        q.tc = 0;
        radio(inc, q.cs, '暖區完成緊急止血處置，隨警將傷患搬運撤回冷區！');
      }
    } else {
      cl.sl = 2;
      cl.srch = 1;
      const nearW = B.cells.find(
        (x) =>
          x.vic > 0 && x.f === cl.f && tacRtfKnownZone(B, x.f, x.c) === 'warm' && tacPath(B, q.f, q.c, x.f, x.c).length,
      );
      if (nearW) {
        q.tf = nearW.f;
        q.tc = nearW.c;
        q.rtfPh = 'in';
      } else {
        q.rtfPh = 'out';
        q.tf = -1;
        q.tc = 0;
      }
    }
  }
}

// 戶外交接（救生艇靠岸卸載多名落水者 ＋ RTF 返抵冷區自動解除鎖控）
function tacWatRtfOutside(inc, B, q) {
  if (q.bCarry && q.bCarry.length) {
    while (q.bCarry.length) {
      const c0 = q.bCarry.shift();
      tacPatient(inc, B, c0.vh, q.cs);
    }
    radio(inc, q.cs, '救生艇返抵岸邊，已將獲救人員交由救護組處置。');
    if (q.task === 'exit') q.task = 'idle';
  }
  if (q.rtfLock && q.f < 0 && (q.rtfPh === 'out' || q.rtfPh === 'retreat' || q.task === 'exit' || q.task === 'idle')) {
    tacRtfUnlock(inc, B, q, 'RTF 任務完成返抵冷區，解除警方鎖控並恢復消防指揮權。', false);
  }
}

// ===== 戰術 AI（SOP 自動模式支援水域與 RTF） =====
function tacWatRtfAI(inc, B, free, take) {
  if (B.water) {
    const vics = B.cells.filter((x) => x.vic > 0);
    if (!vics.length) return;
    // 1) 救生艇自動水面搜救
    const boats = free.filter((q) => q.ty === 'boat');
    for (const b of boats) {
      const tgt = vics.find((x) => x.sub) || vics.find((x) => B.L.N[x.c].water && !tacWCanLand(B, x.c)) || vics[0];
      if (tgt && tacOrder(inc, b, 'bsrch', 0, tgt.c, 1)) {
        take(b);
        radio(inc, b.cs, '救生艇下水執行水面搜救。');
      }
    }
    // 若有水下／離岸傷患且現場與在途都無救生艇，自動請求增援救生艇
    const needBoat = vics.some(
      (x) => x.sub || (B.L.N[x.c].water && tacWAdjShore(B, x.c) === null && !B.L.N[x.c].bar && !B.L.N[x.c].tetra),
    );
    if (
      needBoat &&
      !B.reqBoat &&
      !B.sq.some((q) => q.ty === 'boat') &&
      !S.units.some((u) => u.inc === inc.id && u.code === '艇')
    ) {
      B.reqBoat = 1;
      tacReinf(inc, B, 'boat');
    }
    // 2) 沙洲／消波塊受困：架設橫渡繩索，或已架設時派人上去救
    for (const x of vics) {
      const n = B.L.N[x.c];
      if ((n.bar || n.tetra) && !x.rope && !B.sq.some((q) => q.task === 'trv' && q.wTgt === x.c)) {
        const r = free.find((q) => q.ty === 'resc' || q.usar || q.ty === 'pump');
        if (r && tacOrder(inc, r, 'trv', 0, x.c, 1)) {
          take(r);
          continue;
        }
      }
      if ((n.bar || n.tetra) && x.rope && !B.sq.some((q) => q.task === 'search' && q.tc === x.c)) {
        const r = free.find((q) => q.ty !== 'boat' && q.ty !== 'robot' && q.ty !== 'ladder' && !q.tcert);
        if (r && tacOrder(inc, r, 'search', 0, x.c, 1)) {
          take(r);
          continue;
        }
      }
      // 3) 近岸漂流者：岸際拋繩救援
      if (!x.sub && tacWAdjShore(B, x.c) !== null && !B.sq.some((q) => q.task === 'throw' && q.wTgt === x.c)) {
        const r = free.find((q) => q.ty !== 'boat' && q.ty !== 'robot' && q.ty !== 'ladder' && !q.tcert);
        if (r && tacOrder(inc, r, 'throw', 0, x.c, 1)) take(r);
      }
    }
    return;
  }

  if (B.rtf) {
    if (!B.rtf.cleared) {
      // 暖區傷患：若有可用警力，自動編成 RTF 進場搶救（依已知情資區劃決策）
      const wVics = B.cells.filter((x) => x.vic > 0 && tacRtfKnownZone(B, x.f, x.c) === 'warm');
      for (const x of wVics) {
        if (B.sq.some((q) => q.task === 'rtf' && q.tf === x.f && q.tc === x.c)) continue;
        if (!B.rtf.pol.some((p) => !p.rtfQ)) break;
        const r = free.find(
          (q) =>
            q.ty !== 'robot' && q.ty !== 'ladder' && q.ty !== 'boat' && !q.rtfLock && tacRtfTeamReach(B, q, x.f, x.c),
        );
        if (r && tacOrder(inc, r, 'rtf', x.f, x.c, 1)) take(r);
      }
      // 樓梯被路障封死：派救助組架梯，不必空等警方拆完
      const cut = B.cells.find((x) => x.vic > 0 && tacRtfKnownZone(B, x.f, x.c) !== 'hot');
      const lq = cut && free.find((q) => tacRtfLadWin(B, q, cut)),
        lw = lq && tacRtfLadWin(B, lq, cut);
      if (lw && tacOrder(inc, lq, 'pitchlad', lw.f, lw.c, 1)) take(lq);
      // 冷區傷患可直接搜救
      const cVics = B.cells.filter((x) => x.vic > 0 && tacRtfKnownZone(B, x.f, x.c) === 'cold');
      for (const x of cVics) {
        if (B.sq.some((q) => q.task === 'search' && q.tf === x.f && q.tc === x.c)) continue;
        const r = free.find((q) => q.ty !== 'robot' && q.ty !== 'ladder' && q.ty !== 'boat' && !q.rtfLock);
        if (r && tacOrder(inc, r, 'search', x.f, x.c, 1)) take(r);
      }
    } else {
      // 威脅排除後：全面搜救剩餘傷患
      const left = B.cells.filter((x) => x.vic > 0);
      for (const x of left) {
        if (B.sq.some((q) => q.task === 'search' && q.tf === x.f && q.tc === x.c)) continue;
        const r = free.find((q) => q.ty !== 'robot' && q.ty !== 'ladder' && q.ty !== 'boat');
        if (r && tacOrder(inc, r, 'search', x.f, x.c, 1)) take(r);
      }
    }
  }
}
