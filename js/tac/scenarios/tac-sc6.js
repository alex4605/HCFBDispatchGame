// 戰術指揮：水域救助（SWR）與高危攻擊（RTF）整合調度——初始化、步進、指令、任務、SOP、面板與繪製入口
'use strict';

// ===== 初始化與每幀更新調度 =====
function tacSc6Init(inc, B, T, put) {
  if (T.sc === 'water') return tacWaterInit(inc, B, T, put);
  if (T.sc === 'rtf') return tacRtfInit(inc, B, T, put);
  return false;
}

function tacSc6Step(inc, B, dt) {
  if (B.water) {
    tacWaterStep(inc, B, dt);
    return;
  }
  if (B.rtf) tacRtfStep(inc, B, dt);
}

// ===== 能力檢查、拒絕規則與下令 =====
function tacSc6Can(B, q, k, f, c) {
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
    }
    const avail = B.rtf.pol.find((p) => !p.rtfQ);
    if (!avail) return '目前現場警力皆在護衛中，請等候增援警力到場或現有 RTF 返回冷區';
    return '';
  }
  return null;
}

function tacSc6Refuse(B, q, k, f, c, rt) {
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
        (e) => e.c === c || (tacWCanLand(B, e.c) && tacSc6Path(B, 0, e.c, 0, c, (ff, cc) => tacWCanLand(B, cc)).length),
      )
    )
      return '拒絕：前往' + tacNm(B, 0, c) + '須經過深水／急流不可徒步涉水，請派遣救生艇或先架設橫渡繩索';
  }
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

function tacSc6Order(inc, B, q, k, f, c, quiet) {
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
      const wv = B.cells.find((x) => x.vic > 0 && tacRtfKnownZone(B, x.f, x.c) === 'warm');
      if (!wv) {
        if (!quiet) tacNo(inc, q, '暖區目前沒有待救傷患');
        return false;
      }
      tf = wv.f;
      tc = wv.c;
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
function tacSc6Task(inc, B, q, k, cl, dt) {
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
        q.wP = (q.wP || 0) + dt * (mc === cl.c ? 0.22 : 0.12) * bSpd;
        if (q.wP >= 1) {
          q.wP = 0;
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
    q.wP = (q.wP || 0) + dt * (q.ty === 'resc' || q.usar ? 0.16 : 0.1);
    if (q.wP >= 1) {
      q.wP = 0;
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
      const nearW = B.cells.find((x) => x.vic > 0 && tacRtfKnownZone(B, x.f, x.c) === 'warm' && x.f === cl.f);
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
    return;
  }
}

// 戶外交接（救生艇靠岸卸載多名落水者 ＋ RTF 返抵冷區自動解除鎖控）
function tacSc6Outside(inc, B, q) {
  if (q.bCarry && q.bCarry.length) {
    while (q.bCarry.length) {
      const c0 = q.bCarry.shift();
      if (typeof tacPatient === 'function') tacPatient(inc, B, c0.vh, q.cs);
    }
    radio(inc, q.cs, '救生艇返抵岸邊，已將獲救人員交由救護組處置。');
    if (q.task === 'exit') q.task = 'idle';
  }
  if (q.rtfLock && q.f < 0 && (q.rtfPh === 'out' || q.rtfPh === 'retreat' || q.task === 'exit' || q.task === 'idle')) {
    tacRtfUnlock(inc, B, q, 'RTF 任務完成返抵冷區，解除警方鎖控並恢復消防指揮權。', false);
  }
}

// ===== 戰術 AI（SOP 自動模式支援水域與 RTF） =====
function tacSc6AI(inc, B, free, take, M) {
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
        const r = free.find((q) => q.ty !== 'robot' && q.ty !== 'ladder' && q.ty !== 'boat' && !q.rtfLock);
        if (r && tacOrder(inc, r, 'rtf', x.f, x.c, 1)) take(r);
      }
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

// ===== 結案條件、進度、提示、民眾問答 =====
function tacSc6ReadyDone(B) {
  if (B.rtf && B.rtf.threats.some((t) => t.state !== 'down')) return false;
  if (B.rtf && B.rtf.pol.some((p) => p.carry > 0)) return false;
  if (B.sq.some((q) => q.bCarry && q.bCarry.length)) return false;
  return true;
}

function tacSc6Prog(B) {
  if (!B.rtf) return null;
  const totT = B.rtf.threats.length || 1;
  const thP = B.rtf.threats.reduce((a, t) => a + (t.state === 'down' ? 1 : 1 - t.hp), 0) / totT;
  const vicP = B.vtot ? Math.min(1, (B.resc + (B.tx || 0) + (B.noTx || 0)) / (B.vtot * 2)) : 1;
  return Math.min(0.98, 0.55 * thP + 0.45 * vicP);
}

function tacSc6Done(B) {
  if (B.water) return '水域搜救完成，所有落水／受困人員均已救出並交由救護處置';
  if (B.rtf)
    return B.rtf.polinj
      ? '警方已控場戒護，衝突傷患均已完成救護處置並後送就醫'
      : B.rtf.mode === 'fist'
        ? '警方已控場排除衝突，RTF 與消防完成救護，所有傷患皆已後送'
        : '警方已排除現場威脅，RTF 與消防搜救完成，所有傷患皆已後送';
  return '';
}

function tacSc6Hints(inc, B, add) {
  if (B.water && B.water.mode !== 'flood') {
    const v = B.cells.filter((x) => x.vic > 0);
    if (v.some((x) => x.sub) && !B.sq.some((q) => q.ty === 'boat'))
      add(0, '水下失聯者須由救生艇「水面搜救」搜尋，請點擊增援「救生艇」！');
    else if (
      v.some((x) => B.L.N[x.c].water && tacWAdjShore(B, x.c) === null && !B.L.N[x.c].bar && !B.L.N[x.c].tetra) &&
      !B.sq.some((q) => q.ty === 'boat')
    )
      add(1, '落水者位於深水／外海無法岸際拋繩，請加派救生艇。');
    if (B.water.mode === 'swift' && B.water.rise > 0.6)
      add(0, '溪水水位暴漲（' + Math.round(B.water.rise * 100) + '%），沙洲即將淹沒！');
    if (v.some((x) => (B.L.N[x.c].bar || B.L.N[x.c].tetra) && !x.rope))
      add(2, '沙洲／消波塊可由救助組架設「橫渡繩索」，或由救生艇接駁。');
    return;
  }
  if (B.rtf) {
    if (!B.rtf.cleared) {
      const act = B.rtf.threats.filter((t) => t.state !== 'down').length;
      const enr = B.rtf.polQ ? B.rtf.polQ.length : 0;
      add(
        0,
        '現場尚有 ' +
          act +
          (B.rtf.mode === 'fist'
            ? ' 名徒手鬥毆滋事者衝突中（衝突熱區嚴禁消防單獨進入）；快打警力壓制中（'
            : (B.rtf.mode === 'brawl' ? ' 名持械滋事者互毆中' : ' 名武裝威脅活動中') +
              '（紅色熱區嚴禁消防進入）；警力自主壓制中（') +
          B.rtf.pol.length +
          '/' +
          B.rtf.maxPol +
          ' 組' +
          (enr ? '，另有 ' + enr + ' 組馳援途中' : '') +
          '）。',
      );
      if (B.cells.some((x) => x.vic > 0 && tacRtfZone(B, x.f, x.c) === 'warm') && B.rtf.pol.some((p) => !p.rtfQ))
        add(
          1,
          B.rtf.mode === 'fist'
            ? '警戒區有待救傷患，可對消防組下達「編成 RTF」由警戒護進入，或待快打警力控場後接手。'
            : '暖區有待救傷患，可對消防組下達「編成 RTF」由警方武裝護衛進入急救後送。',
        );
    } else if (B.cells.some((x) => x.vic > 0))
      add(
        2,
        B.rtf.mode === 'fist'
          ? '警方已控制現場衝突，請派員協助急救搬運剩餘傷患。'
          : '警方已排除所有威脅，請派員全面入室搜救剩餘傷患。',
      );
  }
}

function tacSc6Civ(inc, B, k) {
  if (B.water) {
    if (k === 'open')
      return B.water.mode === 'fishing'
        ? ['浪突然打上來，釣客卡在消波塊回不來！', '海流一直往外帶，不敢直接跳下去救。']
        : B.water.mode === 'swift'
          ? ['上游突然山洪暴漲，溪水一下子就漲起來了！', '有人卡在中間的沙洲上，還有人被沖走！']
          : B.water.mode === 'diveacc'
            ? [
                '我們一起潛水，他剛才在標記點附近沒上來！',
                '海面還看得到一點氣泡，流向往' + (B.water.dir > 0 ? '東' : '西') + '邊帶。',
              ]
            : [
                '有人落水了！水很深，水流往' + (B.water.dir > 0 ? '東' : '西') + '邊流！',
                '剛才還在' + tacNm(B, 0, B.water.lkp) + '附近看到人影。',
              ];
    if (k === 'who') return '落水／受困大概有 ' + B.vtot + ' 個人，請趕快救他們！';
    if (k === 'fire') {
      B.ocKnown = 1;
      return (
        '剛才最後看到落水者在' +
        tacNm(B, 0, B.water.lkp >= 0 ? B.water.lkp : B.oc) +
        '附近，水流往' +
        (B.water.dir > 0 ? '東' : '西') +
        '帶！'
      );
    }
    if (k === 'gas') return '現場沒有化學品或瓦斯外洩，主要是水流湍急與失溫風險。';
    if (k === 'lock') return '岸邊開放通行，沒有上鎖門禁；深水區域切勿徒步涉水。';
    if (k === 'layout') return (B.water.roadSide === 's' ? '南邊' : '北邊') + '有道路和下水坡道可以讓救生艇下水。';
    return '';
  }
  if (B.rtf) {
    if (k === 'open')
      return B.rtf.polinj
        ? ['警方已經把動手的人隔開上銬控制住了，這邊有人受傷流血！', '現場安全了，請救護人員先幫他止血送醫。']
        : B.rtf.mode === 'fist'
          ? ['兩邊人在裡面大打出手，還有人被推倒受傷！', '沒看到帶槍帶刀，已經有人報警叫快打部隊了！']
          : B.rtf.mode === 'brawl'
            ? ['兩邊拿武器在裡面追打互砍，好幾個人倒地流血！', '快打警力跟霹靂小組已經進場壓制了！']
            : B.rtf.mode === 'active'
              ? ['裡面有人持械隨機攻擊，大家都在往外逃！', '好幾個人流血倒在裡面，不敢再進去！']
              : ['裡面有人拿武器跟警察對峙，還有人受傷在裡面！', '警察已經封鎖入口了。'];
    if (k === 'who') return '裡面大概還有 ' + B.cells.reduce((a, x) => a + x.vic, 0) + ' 個人受傷沒出來！';
    if (k === 'fire') {
      B.ocKnown = 1;
      const t = B.rtf.threats.find((x) => x.state !== 'down');
      return !t
        ? B.rtf.mode === 'fist'
          ? '警察說雙方已經被隔開壓制住了。'
          : '警察說威脅已經制伏了。'
        : t.hide
          ? '剛才在' +
            tacNm(B, t.lkpF !== undefined ? t.lkpF : t.f, t.lkpC !== undefined ? t.lkpC : t.c) +
            '附近看到他，後來就不見了，可能躲起來了！'
          : B.rtf.mode === 'fist'
            ? '剛才看到雙方在' + tacNm(B, t.f, t.c) + '徒手扭打成一團！'
            : '剛才看到嫌犯在' + tacNm(B, t.f, t.c) + '一帶！';
    }
    if (k === 'gas')
      return B.rtf.mode === 'fist'
        ? '沒有火警或氣體外洩，現場主要是多人徒手鬥毆推擠危險。'
        : B.rtf.mode === 'brawl'
          ? '沒有聽說有火或氣體外洩，主要是雙方持械追打危險。'
          : '沒有聽說有火或氣體外洩，主要是嫌犯持有武器。';
    if (k === 'lock') return '入口由警方封鎖管制，沒有上鎖。';
    if (k === 'layout') return '這棟共 ' + (B.F - B.bf) + ' 層樓，入口與樓梯可直接通行。';
    return '';
  }
  return undefined;
}

// ===== 側欄狀態區塊 & 懸停資訊 =====
function tacSc6HTML(inc, B) {
  if (B.water) {
    const W = B.water,
      dirN = W.dir > 0 ? '向東 →' : '← 向西',
      flowN = W.flow >= 0.75 ? '急流' : W.flow >= 0.5 ? '中強流' : '緩流';
    const subN = B.cells.filter((x) => x.sub).length,
      ropeN = W.ropes.length;
    let h =
      '<div class="tac-box" style="border-color:#2c7ea8"><div class="tac-bh" style="color:#7dd3fc">🌊 水域救助態勢</div>';
    h +=
      '<div class="sub">流速：<b>' +
      flowN +
      '</b>（' +
      dirN +
      '）' +
      (W.mode === 'swift' ? '｜水位：<b>' + Math.round(W.rise * 100) + '%</b>' : '') +
      '</div>';
    if (subN)
      h += '<div class="sub" style="color:#fbbf24">⚠ 水下失聯待搜：' + subN + ' 名（請派救生艇「水面搜救」）</div>';
    if (ropeN) h += '<div class="sub" style="color:#86efac">🪢 已架設橫渡繩索：' + ropeN + ' 條</div>';
    h += '</div>';
    return h;
  }
  if (B.rtf) {
    const R = B.rtf,
      act = R.threats.filter((t) => t.state !== 'down');
    const cnt = { patrol: [0, 0], swat: [0, 0], npasog: [0, 0], infantry: [0, 0], reserve: [0, 0], marine: [0, 0] };
    let nEng = 0,
      nSt = 0,
      nSw = 0,
      nAid = 0;
    for (const p of R.pol) {
      if (!cnt[p.tier]) cnt[p.tier] = [0, 0];
      cnt[p.tier][0]++;
      cnt[p.tier][1] += p.n;
      if (p.state === 'engage') nEng++;
      else if (p.state === 'standoff') nSt++;
      else if (p.state === 'sweep') nSw++;
      else if (p.state === 'aid' || p.state === 'carry') nAid++;
    }
    const locked = B.sq.filter((q) => q.rtfLock);
    const swN = R.swept ? R.swept.size : 0,
      swT = R.sweepTot || 0;
    let h =
      '<div class="tac-box" style="border-color:' +
      (R.cleared ? '#2e7d57' : '#c94b6b') +
      '"><div class="tac-bh" style="color:' +
      (R.cleared ? '#86efac' : '#fda4af') +
      '">🛡️ ' +
      (R.mode === 'fist' ? '街頭快打控場＋RTF 聯合救護' : '高危 RTF 聯合戒護') +
      '</div>';
    if (typeof portraitRtfHTML === 'function') h += portraitRtfHTML(inc, B, { compact: 1 });
    h +=
      '<div class="sub">' +
      (R.mode === 'fist' ? '現場衝突：' : '威脅狀態：') +
      (R.cleared
        ? '<b style="color:#86efac">' + (R.mode === 'fist' ? '已控場平息（全區開放）' : '全數排除（冷區開放）') + '</b>'
        : '<b style="color:#fb7185">' +
          act.length +
          ' 名活動中</b>（' +
          act
            .map((t) =>
              t.seen
                ? tacNm(B, t.f, t.c) + (t.state === 'pinned' ? '・壓制中' : '')
                : 'LKP ' +
                  tacNm(B, t.lkpF !== undefined ? t.lkpF : t.f, t.lkpC !== undefined ? t.lkpC : t.c) +
                  '・未目視',
            )
            .join('、') +
          '）') +
      '</div>';
    if (R.cleared && swT && R.mode !== 'fist')
      h +=
        '<div class="sub" style="color:' +
        (R.sweepDone ? '#86efac' : '#93c5fd') +
        ';margin-top:2px">🔍 逐室清場：<b>' +
        (R.sweepDone ? '全棟已淨空（' + swT + '/' + swT + '）' : swN + ' / ' + swT + ' 室（特勤清場中）') +
        '</b></div>';
    const hasMil = cnt.infantry[0] || cnt.reserve[0] || cnt.marine[0];
    h +=
      '<div class="sub" style="margin-top:3px">' +
      (hasMil ? '自主警軍聯防' : R.mode === 'fist' ? '自主快打警力' : '自主警力') +
      '（' +
      R.pol.length +
      '/' +
      R.maxPol +
      ' 組，' +
      (hasMil ? '警政與國軍自主調度' : '警方自動調度') +
      '）：</div>';
    h +=
      R.mode === 'fist'
        ? '<div class="sub" style="color:#93c5fd">・轄區快打員警：' +
          cnt.patrol[0] +
          ' 組（' +
          cnt.patrol[1] +
          '人，盾牌・警棍・辣椒水）</div>'
        : '<div class="sub" style="color:#93c5fd">・員警：' +
          cnt.patrol[0] +
          ' 組（' +
          cnt.patrol[1] +
          '人）　霹靂：' +
          cnt.swat[0] +
          ' 組（' +
          cnt.swat[1] +
          '人）　NPASOG：' +
          cnt.npasog[0] +
          ' 組（' +
          cnt.npasog[1] +
          '人）' +
          (cnt.marine[0] ? '　陸戰隊特勤：' + cnt.marine[0] + ' 組（' + cnt.marine[1] + '人）' : '') +
          '</div>';
    if (cnt.infantry[0] || cnt.reserve[0]) {
      const mBits = [];
      if (cnt.infantry[0]) mBits.push('步兵班：' + cnt.infantry[0] + ' 班（' + cnt.infantry[1] + '人・悍馬車）');
      if (cnt.reserve[0]) mBits.push('後備步兵班：' + cnt.reserve[0] + ' 班（' + cnt.reserve[1] + '人・悍馬車）');
      h += '<div class="sub" style="color:#bef264">・🪖 ' + mBits.join('　') + '</div>';
    }
    const actBits = [];
    if (nEng) actBits.push((R.mode === 'fist' ? '隔開壓制 ' : '交火 ') + nEng);
    if (nSt) actBits.push('對峙 ' + nSt);
    if (nSw) actBits.push('清場 ' + nSw);
    if (nAid) actBits.push('急救搬運 ' + nAid);
    if (actBits.length)
      h += '<div class="sub" style="color:#cbd5e1;margin-top:2px">現場動作：' + actBits.join('｜') + '</div>';
    if (R.civs && R.civs.length) {
      const nRun = R.civs.filter((c) => c.state === 'active' && c.role === 'run').length;
      const nHide = R.civs.filter((c) => c.state === 'hiding').length;
      const nFgt = R.civs.filter((c) => c.state === 'fighting').length;
      const cBits = [];
      if (nRun) cBits.push('🏃逃離 ' + nRun);
      if (nHide) cBits.push('🫣躲藏 ' + nHide);
      if (nFgt) cBits.push('✊反擊 ' + nFgt);
      if (R.civEscaped) cBits.push('✓疏散 ' + R.civEscaped);
      if (cBits.length)
        h += '<div class="sub" style="color:#a7f3d0;margin-top:2px">民眾動態：' + cBits.join('｜') + '</div>';
    }
    if (R.polWounded || R.ffWounded) {
      const wBits = [];
      if (R.polWounded) wBits.push('警員負傷 ' + R.polWounded);
      if (R.ffWounded) wBits.push('消防負傷 ' + R.ffWounded);
      h += '<div class="sub" style="color:#fca5a5;margin-top:2px">⚠ 執勤負傷：' + wBits.join('｜') + '</div>';
    }
    if (locked.length)
      h +=
        '<div class="sub" style="color:#fde047;margin-top:3px">🔒 RTF 隨警任務中：' +
        locked.map((q) => q.cs).join('、') +
        '</div>';
    h += '</div>';
    return h;
  }
  return '';
}

const TAC_POL_ST = {
  cordon: '圍堵警戒',
  intel: '情資蒐集',
  advance: '搜索推進',
  search: '進房搜索',
  standoff: '持槍對峙',
  breach: '破門攻堅',
  engage: '交火壓制',
  escort: 'RTF 護衛',
  sweep: '逐室清場',
  aid: '現場急救',
  carry: '搬運傷患',
  clear: '淨空警戒',
};

function tacSc6Rows(B, x) {
  const out = [];
  if (B.water) {
    const n = B.L.N[x.c];
    out.push([
      '地形　' +
        (n.water
          ? n.bar
            ? '溪中沙洲（水域）'
            : n.tetra
              ? '消波塊群（水域）'
              : '水域・' + TAC_RK[n.kind].n
          : '乾燥岸際'),
      '#7dd3fc',
    ]);
    if (x.rope) out.push(['橫渡繩索　已架設（人員可安全通行）', '#86efac']);
    if (x.sub) out.push(['水下目標　LKP 失聯點（須救生艇水面搜救）', '#fbbf24']);
    if (x.drift) out.push(['水流漂移　落水者隨水流漂移中', '#fbbf24']);
  }
  if (B.rtf) {
    const z = tacRtfZone(B, x.f, x.c);
    out.push([
      '安全區域　' +
        (z === 'hot'
          ? B.rtf.mode === 'fist'
            ? '🔴 衝突熱區（徒手互毆・禁入）'
            : '🔴 熱區（威脅活動・禁入）'
          : z === 'warm'
            ? '🟡 暖區（須編成 RTF 隨警進入）'
            : '🟢 冷區（可一般搜救）'),
      z === 'hot' ? '#fb7185' : z === 'warm' ? '#fbbf24' : '#86efac',
    ]);
    if (B.rtf.swept && B.rtf.swept.has(x.f * B.W + x.c)) out.push(['警方清場　✓ 已逐角搜索確認淨空', '#86efac']);
    if (x.polRep && x.vic > 0)
      out.push([
        '警方通報　已通報指揮中心倒地 ' + x.vic + ' 名' + (x.polInj ? '（含負傷警員 ' + x.polInj + ' 名）' : ''),
        x.polInj ? '#fca5a5' : '#93c5fd',
      ]);
    const cs = (B.rtf.civs || []).filter(
      (cv) => cv.f === x.f && cv.c === x.c && cv.state !== 'escaped' && cv.state !== 'down',
    );
    if (cs.length) {
      const rN = cs.filter((c) => c.state === 'active').length,
        hN = cs.filter((c) => c.state === 'hiding').length,
        fN = cs.filter((c) => c.state === 'fighting').length;
      const parts = [];
      if (rN) parts.push('逃離中 ' + rN);
      if (hN) parts.push('躲藏中 ' + hN);
      if (fN) parts.push('反擊中 ' + fN);
      out.push(['可行動民眾　' + parts.join('、'), fN ? '#fbbf24' : '#a7f3d0']);
    }
    const ts = B.rtf.threats.filter((t) => t.f === x.f && t.c === x.c && (t.seen || t.state === 'down')); // 未目視（含躲藏）不洩漏真實位置
    if (ts.length)
      out.push([
        '威脅　' +
          ts
            .map(
              (t) =>
                t.nm + (t.state === 'down' ? '（已制伏）' : t.state === 'pinned' ? '（警方壓制中）' : '（活動中）'),
            )
            .join('、'),
        ts.some((t) => t.state !== 'down') ? '#fb7185' : '#94a3b8',
      ]);
    const ps = B.rtf.pol.filter((p) => p.f === x.f && p.c === x.c);
    if (ps.length)
      out.push([
        '現場警力　' + ps.map((p) => p.cs + '（' + p.n + '人・' + (TAC_POL_ST[p.state] || '警戒') + '）').join('、'),
        '#93c5fd',
      ]);
  }
  return out;
}

// ===== 2D 畫面繪製（水域地形＋流向＋LKP＋橫渡繩；RTF 熱暖冷區＋威脅＋自主警力＋護衛連線） =====
function tacSc6Draw(g, G, B, n, x, r, k, dark, rnd) {
  if (!B.water || !k) return false;
  const t = G.t || 0;
  const colMap = {
    bank: '#4c5548',
    launch: '#5e6770',
    pier: '#5a5e63',
    bar: '#8d7e5e',
    tetra: '#566573',
    shallow: '#216b85',
    rapid: '#185f8a',
    deep: '#103f66',
    eddy: '#0d3356',
    surf: '#1f6e8c',
    sea: '#0e3b5e',
    reef: '#10465e',
  };
  g.fillStyle = dark ? '#0c1824' : colMap[k] || '#164c72';
  g.fillRect(r[0], r[1], r[2], r[3]);
  if (n.water && !n.bar && !n.tetra) {
    // 水波紋動畫（依流向移動）
    const dir = B.water.dir || 1,
      spd = (B.water.flow || 0.4) * 18;
    g.strokeStyle = n.swift || n.surf ? 'rgba(186,230,253,.32)' : 'rgba(125,211,252,.2)';
    g.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) {
      const yy = r[1] + r[3] * (0.22 + i * 0.28);
      const off = (((t * spd * dir + i * 17) % 22) + 22) % 22;
      g.beginPath();
      for (let xx = r[0] - 22 + off; xx < r[0] + r[2] + 10; xx += 22) {
        g.moveTo(Math.max(r[0], xx), yy);
        g.quadraticCurveTo(Math.min(r[0] + r[2], xx + 6), yy - 2.5, Math.min(r[0] + r[2], xx + 12), yy);
      }
      g.stroke();
    }
    if (k === 'eddy') {
      g.strokeStyle = 'rgba(147,197,253,.35)';
      g.lineWidth = 1.3;
      const cx = r[0] + r[2] / 2,
        cy = r[1] + r[3] / 2,
        rr = Math.min(r[2], r[3]) * 0.26;
      g.beginPath();
      g.arc(cx, cy, rr, t * 1.6, t * 1.6 + Math.PI * 1.4);
      g.stroke();
    }
  } else if (k === 'bar') {
    // 溪中沙洲（暴漲時水位漫上變藍）
    const flood = B.water.rise || 0;
    g.fillStyle = flood > 0.7 ? '#3b6978' : '#9c8c69';
    g.beginPath();
    g.ellipse(r[0] + r[2] / 2, r[1] + r[3] / 2, r[2] * (0.42 - flood * 0.12), r[3] * (0.38 - flood * 0.1), 0, 0, TAU);
    g.fill();
  } else if (k === 'tetra') {
    // 幾何消波塊
    g.fillStyle = '#78828c';
    g.strokeStyle = '#3c434a';
    g.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      const px = r[0] + r[2] * (0.22 + (i % 2) * 0.52),
        py = r[1] + r[3] * (0.28 + Math.floor(i / 2) * 0.44),
        sz = Math.min(r[2], r[3]) * 0.15;
      g.beginPath();
      g.moveTo(px, py - sz);
      g.lineTo(px + sz, py + sz * 0.8);
      g.lineTo(px - sz, py + sz * 0.8);
      g.closePath();
      g.fill();
      g.stroke();
    }
  } else if (k === 'launch') {
    // 下水坡道斜線標記
    g.strokeStyle = 'rgba(250,204,21,.45)';
    g.lineWidth = 1.5;
    for (let yy = r[1] + 6; yy < r[1] + r[3] - 4; yy += 6) {
      g.beginPath();
      g.moveTo(r[0] + 8, yy);
      g.lineTo(r[0] + r[2] - 8, yy);
      g.stroke();
    }
  }
  return true;
}

function tacSc6Overlay(g, G, B, vf, T) {
  const t = T || 0;
  // 水域疊加層：流向箭頭、橫渡繩索、LKP 漣漪圈
  if (B.water && vf === 0) {
    const W = B.water;
    // 橫渡繩索
    for (const rp of W.ropes) {
      const pa = G.ctr(rp.a),
        pb = G.ctr(rp.b);
      g.save();
      g.strokeStyle = '#fde047';
      g.lineWidth = 2.6;
      g.setLineDash([6, 4]);
      g.beginPath();
      g.moveTo(pa[0], pa[1]);
      g.lineTo(pb[0], pb[1]);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = '#fde047';
      g.beginPath();
      g.arc(pa[0], pa[1], 3.5, 0, TAU);
      g.arc(pb[0], pb[1], 3.5, 0, TAU);
      g.fill();
      g.restore();
    }
    // 流向指示箭頭
    const waterN = B.L.N.filter((n) => n.water && !n.bar && !n.tetra);
    if (waterN.length) {
      g.save();
      g.strokeStyle = 'rgba(186,230,253,.55)';
      g.fillStyle = 'rgba(186,230,253,.55)';
      g.lineWidth = 1.6;
      for (let i = 0; i < waterN.length; i += 2) {
        const p = G.ctr(waterN[i].c),
          d = W.dir || 1;
        g.beginPath();
        g.moveTo(p[0] - 10 * d, p[1] - 8);
        g.lineTo(p[0] + 10 * d, p[1] - 8);
        g.stroke();
        g.beginPath();
        g.moveTo(p[0] + 10 * d, p[1] - 8);
        g.lineTo(p[0] + 5 * d, p[1] - 11);
        g.lineTo(p[0] + 5 * d, p[1] - 5);
        g.closePath();
        g.fill();
      }
      g.restore();
    }
    // LKP 與水下失聯脈動圈
    for (const x of B.cells)
      if (x.sub || (x.c === W.lkp && W.sub)) {
        const p = G.ctr(x.c),
          pulse = (t * 1.2) % 1;
        g.save();
        g.strokeStyle = 'rgba(251,191,36,' + (1 - pulse) * 0.9 + ')';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(p[0], p[1], 8 + pulse * 16, 0, TAU);
        g.stroke();
        g.fillStyle = '#fde047';
        g.font = '700 10px ' + FONT;
        g.textAlign = 'center';
        g.fillText('LKP', p[0], p[1] - 10);
        g.restore();
      }
    return;
  }
  if (B.rtf) tacRtfOverlay(g, G, B, vf, t);
}

registerTacScenario({
  id: 'sc6',
  priority: 60,
  lay: tacSc6Lay,
  init: tacSc6Init,
  step: tacSc6Step,
  can: tacSc6Can,
  refuse: tacSc6Refuse,
  order: tacSc6Order,
  task: (inc, B, q, k, cl, dt) => {
    if (k === 'bsrch' || k === 'throw' || k === 'trv' || k === 'rtf') {
      tacSc6Task(inc, B, q, k, cl, dt);
      return true;
    }
    return false;
  },
  outside: tacSc6Outside,
  next: (B, q) => (B.water ? tacSc6Next(B, q) : undefined),
  ai: tacSc6AI,
  readyDone: tacSc6ReadyDone,
  prog: tacSc6Prog,
  done: tacSc6Done,
  hints: tacSc6Hints,
  civ: tacSc6Civ,
  sideHTML: tacSc6HTML,
  rows: tacSc6Rows,
  draw: tacSc6Draw,
  overlay: tacSc6Overlay,
});
