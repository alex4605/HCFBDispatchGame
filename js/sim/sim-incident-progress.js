// 每幀模擬更新：單一案件的外部單位、器材關卡、進度、通聯與結案
'use strict';

// 外部單位：警方到場、電力公司斷電、高危情境淨空的倒數與通報
function stepAgencies(inc, Kd, dt, first) {
  emsDcTick(inc, dt);
  if (inc.pol === POL_ST.going) {
    inc.polT -= dt;
    if (inc.polT <= 0) {
      inc.pol = POL_ST.here;
      inc.polAt = S.t;
      syncOp(KIND[inc.k] && KIND[inc.k].z === 'hiway' ? 'hwp' : 'pol');
      if (citDohCase(inc)) {
        syncOp('doh');
        emsDohCoop('op');
      }
      const pr = polRoleOf(inc);
      radio(
        inc,
        '110',
        pr === 'doa'
          ? '警方已到場，拉設警戒線保全明顯死亡現場並通知鑑識／相驗程序。'
          : pr === 'traffic'
            ? '交通分隊與轄區員警已到場，於上下游設置三角錐並協助疏導車流。'
            : pr === 'cordon'
              ? '警方已到場，於外圍拉設封鎖線警戒並協助疏導圍觀民眾。'
              : pr === 'psych'
                ? '警方已到場協助戒護隔離與現場安全管制。'
                : psPolAuto(inc)
                  ? '警方已到場，一部分人管制路口，其他人協助搜索。'
                  : '警方已到場，現場由警方協助警戒管制。',
      );
    }
  }
  epaStep(inc, dt);
  powStep(inc, dt);
  cgaStep(inc, dt);
  agriStep(inc, dt);
  if (inc.pio === 1) {
    inc.pioT -= dt;
    // 急救先鋒有時比救護車晚到：救護人員已接手就取消
    const emsFirst = inc.pm.ohca && onScene(inc).some((u) => (u.st === 'work' || u.st === 'tx') && isAmb(u));
    if (emsFirst) {
      inc.pio = -1;
      radio(inc, '急救先鋒', '救護車已先到場接手，志願人員取消前往。');
    } else if (inc.pioT <= 0) {
      if (inc.pm.ohca) {
        inc.pio = 2;
        radio(
          inc,
          '急救先鋒',
          '志願 CPR 人員已抵達現場接手高品質壓胸' + (inc.pioAed ? '，並已貼上 AED 進行心律分析' : '') + '！',
        );
      } else {
        inc.pio = -1;
        radio(inc, '急救先鋒', '志願人員已抵達，確認傷患尚有意識與呼吸，陪同等候救護車。');
      }
    }
  }
  // 飛機還在天上時不算；客機遭劫持的戰術現場自己決定何時控制（tac-hijack.js）
  if (Kd.tac && inc.clr > 0 && first && !ldgWait(inc) && !(inc.tac && inc.tac.hj)) {
    inc.clr -= dt;
    if (!inc.fl.tc && inc.clr <= 0) {
      inc.fl.tc = 1;
      // RTF 現場：威脅還在就不能說淨空，只有暖區可以隨警進入
      const R = inc.tac && inc.tac.rtf;
      radio(
        inc,
        '110',
        R && !R.cleared
          ? '外圍管制完成，RTF 可以隨警方進入暖區；威脅還沒排除，熱區不能進。'
          : inc.k === 'hijack'
            ? '維安特勤隊與陸戰隊特勤隊已控制客機，旅客正在下機，消防與救護可以靠近。'
            : '現場已控制淨空，消防與救護可以進入。',
      );
    } else if (!inc.fl.tw) {
      inc.fl.tw = 1;
      radio(
        inc,
        '110',
        inc.k === 'hijack'
          ? '維安特勤隊與陸戰隊特勤隊準備攻堅，霹靂小組支援，員警只守外圍。請消防救護在外圍待命，不要靠近飛機。'
          : '嫌疑人尚未制伏，請消防救護維持在封鎖線外待命。',
      );
    }
  }
}
// 器材關卡：目前階段缺件時暫停作業、請求支援，久候則權宜處置
function stepGate(inc, dt, first, gm) {
  if (gm && first) {
    inc.gw = (inc.gw || 0) + dt;
    if (inc.gw > 42) {
      inc.fl['w' + inc.ph] = 1;
      inc.gw = 0;
      inc.slow = Math.max(0.6, (inc.slow || 1) * 0.8);
      radio(inc, first.cs, '等不到' + gm[0] + '，改以現有裝備權宜處置，作業速度受限。');
    }
  }
  if (gm && first) {
    const key = 'g' + inc.ph;
    if (!inc.fl[key]) {
      inc.fl[key] = 1;
      radio(inc, first.cs, '缺少' + gm.join('、') + '，無法' + inc.phs[inc.ph] + '，請求支援。');
      if (!inc.req) {
        const cc = codesFor([gm[0]])[0];
        if (cc)
          ((inc.req = { t: 'need', s: '請求增派攜帶' + gm[0] + '的車輛支援。', c: cc, als: 0, cs: first.cs, gate: 1 }),
            (inc.reqT = 22));
      }
      for (const it of gm) {
        if (!inc.need.some((g) => g.item === it))
          inc.need.unshift({ item: it, l: it, n: 1, c: codesFor([it]), als: needsALS([it]), k: 'stage', items: [it] });
      }
    }
  }
}
// 作業進度：累積進度、進入下一階段、階段回報與隨機現場請求
function stepProgress(inc, dt, first, got, tot, cmd, bon, flow, wo, held, atH) {
  if (
    (got > 0 ||
      (inc.pm.cc !== undefined && onScene(inc).some((u) => isAmb(u) && (u.st === 'work' || u.st === 'tx')))) &&
    wo &&
    !held
  ) {
    let atHosp = false;
    if (inc.phs[inc.ph] === '到院交接')
      for (const u of onScene(inc))
        if (u.st === 'give' || u.st === 'clean') {
          atHosp = true;
          break;
        }
    let ratio = atHosp ? 1 : Math.pow(got / tot, 1.35);
    if (
      !atHosp &&
      ratio < 0.3 &&
      inc.pm.cc !== undefined &&
      onScene(inc).some((u) => isAmb(u) && (u.st === 'work' || u.st === 'tx'))
    )
      ratio = 0.3;
    const pioMul = inc.pio === 2 && inc.pm.ohca ? (inc.pioAed ? 1.25 : 1.15) : 1;
    const nMul =
      KIND[inc.k].cls === '救護' && S.cc && S.cc.nurse > 0 && S.cc.nurseOn ? (S.cc.nurse >= 2 ? 1.22 : 1.12) : 1;
    let vMul = 1;
    const kCls = KIND[inc.k].cls,
      gsP = hqGearStats();
    for (const u of onScene(inc)) {
      if (!onDuty(u) || !u.vstats) continue;
      const st = u.vstats;
      if (kCls === '救助') {
        // 電池式破壞器材對重型車輛較弱：大客車案全算重型、連環車禍一半、國道三成
        const hw = MVC_HEAVY_W[inc.k] || 0,
          exM = hw ? (st.extrHeavy || st.extrMult || 1) * hw + (st.extrMult || 1) * (1 - hw) : st.extrMult || 1;
        let rm = Math.max(exM, st.srchMult || 1, st.chainMult || 1, st.ropeMult || 1, st.roboFront ? 1.25 : 1);
        if (KIND_SET.warmRescue.has(inc.k) && st.warmthLv >= 2) rm *= 1.06;
        if (rm > vMul) vMul = rm;
      } else if (kCls === '火警') {
        const fm = Math.max(
          st.pumpMult || 1,
          KIND_SET.foam.has(inc.k) && inc.k !== 'evfire' && foamLeft(u) > 0 ? (st.foamPow || 1) * foamChem(st) : 1,
          st.arffPow || 1,
          st.ventMult || 1,
          st.mistPow || 1,
          st.chainMult || 1,
          st.roboVent ? 1.18 : 1,
        );
        if (fm > vMul) vMul = fm;
      } else if (EPA_K(inc.k)) {
        const hm = Math.max(st.detMult || 1, st.identMult || 1, st.deconMult || 1, foamChem(st));
        if (hm > vMul) vMul = hm;
      }
      if (inc.k === 'flood' && (st.supplyMult || 1) > 1) {
        const storm = S.sday && S.sday.cur && (S.sday.cur.k === 'rain' || S.sday.cur.k === 'typhoon') ? 1.12 : 1;
        const dm = st.supplyMult * storm;
        if (dm > vMul) vMul = dm;
      }
    }
    if (gsP) {
      if (kCls === '救護') vMul *= gsP.ems.spdMult;
      else if (kCls === '救助') vMul *= gsP.rescue.workMult;
      else if (kCls === '火警') vMul *= gsP.fire.cmdMult;
    }
    if ((kCls === '救護' || inc.pm.cc !== undefined) && onScene(inc).some((u) => onDuty(u) && isAmb(u) && u.volEms)) {
      vMul *= 1.3;
    }
    vMul *= hrWorkMult();
    vMul *= certWorkMult(inc);
    if (kCls === '救護' && lgOut('med')) vMul *= 0.93;
    if (kCls === '救護' || inc.pm.cc !== undefined) {
      const ord = emsAppliedOrders(inc);
      vMul *= ord.mult;
      // 器材對症與搬運器材（ems-gear.js）：用不上的病情沒有加成
      if (kCls === '救護') vMul *= ord.gear.mult * emsMoveMult(inc);
    }
    inc.work +=
      dt *
      ratio *
      cmd *
      bon *
      flow *
      (inc.slow || 1) *
      (inc.epa === EPA_ST.here ? 1.25 : 1) *
      cgaWork(inc) *
      psWork(inc) *
      citWork(inc) *
      (inc.dai && inc.dai !== 'none' ? 1.18 : 1) *
      (emsOhcaDcHold(inc) ? 0.3 : 1) *
      pioMul *
      nMul *
      vMul;
    let txing = false;
    for (const u of onScene(inc))
      if (u.st === 'tx') {
        txing = true;
        break;
      }
    if (txing && !atH) {
      const capW = (inc.dur * (inc.phs.length - 1)) / inc.phs.length - 0.001;
      if (inc.work > capW) inc.work = capW;
    }
    const np = Math.min(inc.phs.length - 1, Math.floor((inc.work / inc.dur) * inc.phs.length));
    if (np > inc.ph) {
      inc.ph = np;
      const nm = inc.phs[np];
      const emsQuiet = isEmsCase(inc);
      if (!emsQuiet) {
        const urg = radioUrgency(inc);
        const extra = radioPhaseLine(inc, nm);
        if (extra) radio(inc, first ? first.cs : '現場', extra);
        if (first && SC[nm]) {
          const tx = pickFit(SC[nm], inc);
          if (tx) {
            const inTac = TAC.open && TAC.id === inc.id;
            const raw = say(tx, first, inc);
            const cleanRaw = inTac && raw.startsWith(first.cs + ' ') ? raw.slice(first.cs.length + 1) : raw;
            const formatted = inTac
              ? '（' + first.cs + '）' + radioNormText(cleanRaw)
              : '（' + first.cs + '）' + radioFormatStrat(first.cs, raw, urg);
            const e = { w: '場', s: formatted, t: S.t - inc.t0 };
            if (urg > 0) e.u = urg;
            inc.log.push(e);
          }
        }
      }
      medReports(inc, nm, first);
      const allowEvt = !emsQuiet || isEmsCritical(inc) || rng() < 0.08;
      if (allowEvt && rng() < 0.22) fireEvent(inc, first);
    }
  }
}
// 現場與指揮官的例行無線電回報（依案件緊急度切換語氣與文本池；一般 EMS 案件不發例行閒聊）
function stepChatter(inc, Kd, dt, first) {
  // 泛舟受困：沒有傷患也沒有車輛要穩固，一般救助的閒聊不合用
  if (isEmsCase(inc) || inc.k === 'raft') return;
  if (first) {
    inc.ambT = (inc.ambT || 20) - dt;
    if (inc.ambT <= 0) {
      inc.ambT = 18 + rng() * 16;
      const crew = onScene(inc).filter((u) => u.st === 'work' || u.st === 'tx');
      if (crew.length && rng() < 0.82) {
        const urg = radioUrgency(inc);
        const boss = crew.filter((u) => u.code === '41');
        if (boss.length && rng() < 0.4) {
          const u2 = pick(boss),
            pool = urg && CMD_URG[urg] ? CMD_URG[urg] : CMD,
            tx = pickFit(pool, inc);
          if (tx) radio(inc, u2.cs, say(tx, u2, inc));
        } else {
          const u2 = pick(crew),
            // 救護車與警車不出水：火警現場由他們開口時，不說水線的事
            cls = Kd.cls === '火警' && (isAmb(u2) || u2.code === '警') ? '其他' : Kd.cls,
            uPool = urg ? (AMB_URG[cls] && AMB_URG[cls][urg]) || AMB_URG['其他'][urg] : null,
            tx = pickFit(uPool || AMB[cls] || AMB['其他'], inc);
          if (tx) radio(inc, u2.cs, say(tx, u2, inc));
        }
      }
    }
  }
}
// 結案：評鑑、分數、訊息、解除車輛（公務預算採每日撥入，一般結案不另發放現金）
function closeIncident(inc, i) {
  const Kd = KIND[inc.k];
  caseXClose(inc);
  lgCaseClose(inc);
  lodRiskClose(inc);
  hrMoodClose(inc);
  emsStressOnClose(inc);
  hrLoadOnClose(inc);
  let rg = 0,
    tail = unclearCloseTail(inc) + agriTail(inc);
  if (inc.pm.ohca) {
    if (inc.dai === 'cpr') {
      S.score += 90;
      rg += repGain(2.4, 'OHCA 處置', inc);
    } else if (inc.pio !== 2 && !inc.pm.ptmArr) {
      // 報案後才惡化的（ptmArr）：報案當時不是 OHCA，沒有線上指導可言
      repLose(3, 'OHCA 未實施 DA-CPR', inc);
      tail = '；OHCA 未實施 DA-CPR，預後不佳（評鑑 -3）';
    }
    if (inc.pio === 2) {
      S.score += 70;
      rg += repGain(inc.pioAed ? 2.2 : 1.4, 'OHCA 處置', inc);
      tail += '；急救先鋒提前接手 CPR' + (inc.pioAed ? '＋AED' : '');
    }
    if (onScene(inc).some((u) => u.vstats && u.vstats.lucasOn)) {
      S.score += 50;
      rg += repGain(1.2, 'OHCA 處置', inc);
      tail += '；LUCAS 自動 CPR 持續高品質按壓';
    }
    if (inc.pm.ohcaRosc) {
      S.score += 120;
      rg += repGain(2.6, 'OHCA 處置', inc);
      tail += '；病患恢復自發性循環（ROSC）';
    }
  }
  if (inc.fbEco) {
    S.score += 45;
    rg += repGain(1.1, '環保泡沫', inc);
    tail += '；F3 無氟環保泡沫零汙染評鑑加分';
  }
  if (Kd.hoax) inc.nm = Kd.n; // 查證完才正名
  if (Kd.hoax && !inc.tac) {
    const u0 = onScene(inc)[0];
    radio(
      inc,
      u0 ? u0.cs : '現場',
      '查證完畢，查無火煙與傷患，研判為' + (inc.pm.mal ? '惡作劇謊報，建議轉報 110 究辦' : '善意誤報') + '。',
    );
  }
  if (Kd.hoax && inc.pm.mal && inc.pol === POL_ST.here) {
    S.score += 65;
    rg += repGain(1.4, '惡意謊報移送', inc);
    tail += '；惡意謊報移送警方究辦';
  }
  S.score += Math.round((inc.pay || 400) / 10);
  S.solved++;
  rg += repGain(1.2 + (KIND[inc.k].lv || 0) * 0.55, '案件結案', inc);
  const emsEval = emsEvaluateCase(inc, 1);
  if (emsEval) tail += '；救護評等：' + emsEval.label;
  msg = '結案：' + (inc.nm || Kd.n) + ' ' + inc.addr + '（評鑑 +' + rg.toFixed(1) + '）' + tail;
  opinionEvent('close', inc, { rg, tail });
  pubOnCase('close', inc, 0);
  if (!inc.train && !(inc.tac && inc.tac.lodd)) sfxClear(); // 有人殉職就不放結案音
  fiOnClose(inc);
  if (inc.sd) sdayDone(inc, 1);
  if (inc.show) showDone(inc, 1);
  statsRecord(inc, 1, rg);
  release(inc, 1);
  S.inc.splice(i, 1);
  if (sel === inc.id) sel = null;
}
