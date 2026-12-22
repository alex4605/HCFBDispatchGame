// 每幀模擬更新：單一案件的水源、外部單位、器材關卡、進度與結案
'use strict';
function stepIncident(i, dt) {
  const inc = S.inc[i],
    Kd = KIND[inc.k];
  const w = fill(inc, 1),
    got = w.reduce((a, b) => a + b, 0),
    tot = inc.need.reduce((a, g) => a + g.n, 0);
  let cmd = 1,
    first = null;
  for (const u of onScene(inc))
    if (onDuty(u)) {
      if (!first) first = u;
      if (u.code === '41' || u.code === '指') cmd = Math.max(cmd, 1.2 * (u.vstats ? u.vstats.cmdBonus || 1 : 1));
    }
  const bon = 1 + Math.min(0.2, w.extra * 0.04),
    wo = waterOK(inc);
  if (Kd.w && wo && !inc.fl.w) {
    inc.fl.w = 1;
    radio(inc, first ? first.cs : '現場', '水線佈設完成，開始出水。');
  }
  if (Kd.w && inc.tender && first) {
    let onTank = 0;
    for (const u of onScene(inc)) if (u.st === 'work' && u.code === '61') onTank++;
    if (!onTank && inc.hooked && !inc.fl.gap && (!inc.dk || inc.dk.v < inc.dk.cap * 0.3)) {
      inc.fl.gap = 1;
      radio(inc, first.cs, '水庫車都在往返補水，移動式水槽水位偏低，請求加派水庫車。');
    }
    if (onTank && inc.fl.gap) inc.fl.gap = 0;
  }
  const flow = stepWater(inc, dt, first);
  stepAgencies(inc, Kd, dt, first);
  if (inc.pm && inc.pm.ohca && !inc.pm.dead) stepOhcaState(inc, dt, first);
  if (!inc.rev && !inc.nurseTriage && typeof evalNurseTriage === 'function') evalNurseTriage(inc);
  // 已進入戰術指揮的建物火災：進度由 tactics.js 的樓層平面模型決定
  // 山林火警：到場後由山火作戰圖（wildfire.js）決定進度；建物防護戰術場景同時進行
  // 玩家沒選過這件山火（沒開過作戰圖）時，與其他案件一樣用需求滿足的抽象進度，保證 AI 能收尾；
  // 一旦選取即接手為作戰圖模擬（依當下進度產生火場），之後維持作戰圖
  if (inc.k === 'forest' && inc.rev && !inc.wf && !inc.tac && !inc.sdWf && sel !== inc.id && WF_OPT.abs) inc.wfAbs = 1;
  if (inc.k === 'forest' && inc.rev && (inc.wf || inc.tac || inc.sdWf || sel === inc.id || !WF_OPT.abs)) {
    wfIncident(inc, dt, first);
    if (inc.tac) tacIncident(inc, dt, first, flow);
  } else if (inc.tac) tacIncident(inc, dt, first, flow);
  else {
    const waitPol = (Kd.pol || !!(inc.pm && inc.pm.dead)) && inc.pol < 2 && inc.ph >= 1,
      waitPow = Kd.pow && inc.pow < 2 && inc.ph >= 1;
    const tacHold = Kd.tac && inc.clr > 0 && inc.ph >= (Kd.clrPh !== undefined ? Kd.clrPh : 3);
    const gm = inc.ph >= 0 ? phaseMiss(inc) : null;
    stepGate(inc, dt, first, gm);
    if (typeof certSkillCheck === 'function') certSkillCheck(inc, dt, first);
    if (
      inc.phs[inc.ph] === '到院交接' &&
      !onScene(inc).some((u) => u.st === 'work' || u.st === 'tx' || u.st === 'give' || u.st === 'clean')
    )
      inc.work = inc.dur;
    const held = (inc.req && inc.req.t === 'call') || waitPol || waitPow || !!gm || tacHold;
    if (inc.req) {
      inc.reqT -= dt;
      if (inc.reqT <= 0) answer(inc, false, true);
    }
    let atH = false;
    for (const u of onScene(inc))
      if (u.st === 'give' || u.st === 'clean') {
        atH = true;
        break;
      }
    if (atH && inc.ph >= inc.phs.length - 2) {
      const floorW = (inc.dur * (inc.phs.length - 1)) / inc.phs.length;
      if (inc.work < floorW) inc.work = floorW;
      inc.work = Math.min(inc.dur, inc.work + (dt * inc.dur) / inc.phs.length / 9);
      if (inc.ph < inc.phs.length - 1) {
        inc.ph = inc.phs.length - 1;
        if (!(typeof isEmsCase === 'function' && isEmsCase(inc))) radioPhaseSay(inc, first, inc.phs[inc.ph]);
      }
    }
    stepProgress(inc, dt, first, got, tot, cmd, bon, flow, wo, held, atH);
    stepChatter(inc, Kd, dt, first);
    const blsGo =
      got === 0 && inc.pm.cc !== undefined && onScene(inc).some((u) => isAmb(u) && (u.st === 'work' || u.st === 'tx'));
    // 玩家在戰術畫面親自指揮時，其他案件的時限暫停（時間視為無限），回到戰略層才繼續倒數
    const pioSlow =
      (inc.pio === 2 && inc.pm.ohca ? 0.6 : 1) * (typeof emsOhcaDcHold === 'function' && emsOhcaDcHold(inc) ? 0.4 : 1);
    if (!((got > 0 || blsGo) && wo && !held && flow > 0) && !tacFrozen(inc))
      inc.left -= dt * (first ? (gm ? 0.35 : held ? 0.75 : 0.5) : 1) * pioSlow;
  }
  if (
    inc.work >= inc.dur &&
    !inc.wrap &&
    first &&
    inc.phs[inc.phs.length - 1] !== '到院交接' &&
    !(typeof isEmsCase === 'function' && isEmsCase(inc))
  ) {
    inc.wrap = 6 + tot * 1.6;
    radio(inc, first.cs, '任務目標達成，開始收整裝備與人員清點，預計 ' + Math.round(inc.wrap) + ' 秒。');
  }
  if (inc.wrap > 0) {
    inc.wrap -= dt;
    if (inc.wrap > 0) return;
  }
  if (inc.work >= inc.dur) {
    closeIncident(inc, i);
    return;
  }
  if (inc.left <= 0) {
    const pen0 = typeof sdayPen === 'function' ? sdayPen(inc) : inc.pen;
    S.rep -= pen0;
    msg = '逾時：' + (inc.nm || Kd.n) + ' ' + inc.addr + '（評鑑 -' + pen0 + '）';
    if (typeof opinionEvent === 'function') opinionEvent('timeout', inc, { pen: pen0 });
    if (typeof pubOnCase === 'function') pubOnCase('timeout', inc, pen0);
    if (typeof caseXTimeout === 'function') caseXTimeout(inc);
    if (inc.sd && typeof sdayDone === 'function') sdayDone(inc, 0);
    if (typeof emsEvaluateCase === 'function') emsEvaluateCase(inc, 0);
    if (typeof statsRecord === 'function') statsRecord(inc, 0, -pen0);
    release(inc, 0);
    S.inc.splice(i, 1);
    if (sel === inc.id) sel = null;
    if (S.rep <= 0) {
      S.rep = 0;
      S.over = true;
    }
  }
}
// 水源：佔水、佈線增減、爆管、水箱收支、水庫車補水；回傳出水效率（0 表示沒水可打）
function stepWater(inc, dt, first) {
  const Kd = KIND[inc.k];
  let flow = 1;
  if (Kd.w) {
    if (!inc.lines && first) inc.lines = recLines(inc);
    tenderStep(inc, dt, first);
    let tend = 0,
      pmp = 0;
    for (const u of onScene(inc))
      if (u.st === 'work') {
        if (u.code === '61') tend++;
        if (CODE[u.code].cap && u.code !== '61') pmp++;
      }
    const ws = wspSrc(inc),
      wsK = ws.kind;
    // 佔水就緒：往返運水不接管；水庫車循環要水庫車與幫浦車各 1；消防栓與吸水要湊滿供水鏈（佔水＋中繼）
    const ready =
      wsK === 'shuttle' ? false : wsK === 'fill' ? tend >= 1 && pmp >= 1 : pmp >= wspChain(inc).n && ws.flt !== 'dry';
    if (!inc.hooked && ready && first) {
      if (!inc.hook) {
        inc.hook = wsK === 'draft' ? HOOKT * 2.5 : HOOKT;
        radio(
          inc,
          first.cs,
          wsK === 'fill'
            ? '水庫車就位，開始接管供水，約需 ' + HOOKT + ' 秒。'
            : wsK === 'draft'
              ? '附近' +
                ws.nm +
                '可以取水：幫浦車架設吸水管、放入濾水器並引水，約需 ' +
                Math.round(HOOKT * 2.5) +
                ' 秒。'
              : '幫浦車開始佔水並接妥 4 吋硬管，約需 ' + HOOKT + ' 秒可以出水。',
        );
      } else {
        inc.hook -= dt;
        if (inc.hook <= 0) {
          inc.hooked = 1;
          inc.hook = 0;
          radio(
            inc,
            first.cs,
            wsK === 'draft'
              ? '吸水完成（' + ws.nm + '），水線加壓完成，持續出水。'
              : '已完成佔水，水線加壓完成，正常出水。',
          );
        }
      }
    }
    if (!ready && !inc.hooked) inc.hook = 0;
    // 水源狀況、斷水計時與供水鏈管理（水源組長／現場指揮）
    wspStep(inc, dt, first);
    const share = wsK === 'fill' || wsK === 'shuttle' ? 1 : hydShare(inc);
    const inflow = inflowOf(inc);
    if (share < 1 && !inc.fl.shr) {
      inc.fl.shr = 1;
      if (first) radio(inc, first.cs, '同一消防栓或同一管網另有案件用水，水量分流，出水壓力下降。');
    }
    if (first) {
      const oc = onScene(inc).filter((u) => u.st === 'work');
      const boss = oc.filter((u) => u.code === '41')[0] || oc.filter((u) => CODE[u.code].cap)[0] || first;
      // 前線可帶線數（lineCap）：進水量加水箱緩衝、出水口數
      const want = Math.min(recLines(inc), Math.max(1, wspLineCap(inc)));
      const tp0 = tankPool(inc),
        lowW = tp0[1] && tp0[0] / tp0[1] < 0.25 && inflow < inc.lines * LPS;
      if (inc.tac) {
        /* 戰術畫面中由玩家或戰術 AI 決定水線，這裡不自動佈線 */
      } else if (!inc.lines) {
        inc.lines = want;
        radio(
          inc,
          boss.cs,
          '現場評估後佈設 ' +
            inc.lines +
            ' 線攻擊，水源由' +
            (wsK === 'shuttle'
              ? '幫浦車輪流往返補水'
              : wsK === 'fill'
                ? '水庫車循環送水'
                : wsK === 'draft'
                  ? ws.nm + '吸水'
                  : '消防栓佔水' + (wspChain(inc).relayN ? '、' + wspChain(inc).relayN + ' 輛中繼' : '')) +
            '。',
        );
      } else {
        inc.lineT = (inc.lineT || 10) - dt;
        if (inc.lineT <= 0) {
          inc.lineT = 12;
          if ((inc.dry || lowW) && inc.lines > 1) {
            inc.lines--;
            radio(inc, boss.cs, '水源不足，收線至 ' + inc.lines + ' 線，改以間歇射水。');
          } else if (want > inc.lines) {
            inc.lines++;
            radio(inc, boss.cs, '人車到齊，增佈第 ' + inc.lines + ' 線。');
          } else if (want < inc.lines) {
            inc.lines = want;
            radio(inc, boss.cs, '依現有人力調整為 ' + inc.lines + ' 線。');
          }
        }
      }
    }
    if (inc.burst > 0) {
      inc.burst -= dt;
      if (inc.burst <= 0 && first) radio(inc, first.cs, '破損水帶已更換完成，恢復出水。');
    } else {
      inc.burstT -= dt;
      if (inc.burstT <= 0) {
        inc.burstT = 45 + rng() * 40;
        if (inc.hooked && effLines(inc) >= 3 && rng() < 0.35 && first) {
          inc.burst = 10 + rng() * 6;
          radio(inc, first.cs, '第 ' + effLines(inc) + ' 線水帶爆管，該線暫停出水，更換中。');
        }
      }
    }
    const eff = Math.max(0, effLines(inc) - (inc.burst > 0 ? 1 : 0));
    const wp = onScene(inc).filter((u) => u.st === 'work' && CODE[u.code] && CODE[u.code].pump);
    const wsAvg = wp.length
      ? wp.reduce((a, u) => a + (u.vstats ? u.vstats.waterSave : u.cafs ? 0.65 : 1), 0) / wp.length
      : 1;
    // 大轉小：每線分兩條 38 mm，用水 1.2 倍
    const use = eff * LPS * wsAvg * wspWyeW(inc),
      inA = tenderOn(inc) ? tenderFeed(inc, use, dt) : inflow,
      net = (inA - use) * dt;
    if (net < 0) {
      const got2 = drawWater(inc, -net);
      if (got2 < -net * 0.999) {
        // 水量不足
        if (!inc.dry) {
          inc.dry = 1;
          radio(inc, first ? first.cs : '現場', '現場水箱見底，射水中斷，請求供水。');
        }
      } else inc.dry = 0;
    } else {
      fillTanks(inc, net);
      inc.dry = 0;
    }
    const [pool] = tankPool(inc);
    if (eff === 0) flow = 0;
    else if (inc.dry && pool <= 1) flow = 0;
    else flow = Math.min(1.5, (eff * (inc.wsp && inc.wsp.wye ? WS_WYE_E : 1)) / recLines(inc));
    if (inc.shuttle) shuttleRun(inc);
    else if (inc.tender)
      for (const u of onScene(inc))
        if (u.code === '61' && u.st === 'work' && u.tank <= 60 && !u.back) refillRun(u, inc);
  }
  return flow;
}
/** 戰略層車禍案類的重型車輛權重（大客車、大貨車） */
const MVC_HEAVY_W = { buscrash: 1, pileup: 0.5, hiway: 0.3 };
// 外部單位：警方到場、電力公司斷電、高危情境淨空的倒數與通報
function stepAgencies(inc, Kd, dt, first) {
  if (typeof emsDcTick === 'function') emsDcTick(inc, dt);
  if (inc.pol === 1) {
    inc.polT -= dt;
    if (inc.polT <= 0) {
      inc.pol = 2;
      inc.polAt = S.t;
      if (typeof syncOp === 'function') syncOp(KIND[inc.k] && KIND[inc.k].z === 'hiway' ? 'hwp' : 'pol');
      const pr = typeof polRoleOf === 'function' ? polRoleOf(inc) : '';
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
                : '警方已到場，現場由警方協助警戒管制。',
      );
    }
  }
  epaStep(inc, dt);
  if (inc.pow === 1) {
    // 協作默契：電力公司調度熟不熟本局通報，決定斷電確認快慢
    inc.powT -= dt / (typeof syncMult === 'function' ? syncMult('tpc') : 1);
    if (inc.powT <= 0) {
      inc.pow = 2;
      if (typeof syncOp === 'function') syncOp('tpc');
      radio(inc, '電力公司', '電力公司回報該區已停電，確認無電壓。');
    }
  }
  if (inc.pio === 1) {
    inc.pioT -= dt;
    // 急救先鋒有時比救護車晚到：救護人員已接手就取消
    const emsFirst =
      inc.pm.ohca &&
      onScene(inc).some((u) => (u.st === 'work' || u.st === 'tx') && typeof isAmb === 'function' && isAmb(u));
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
  if (Kd.tac && inc.clr > 0 && first) {
    inc.clr -= dt;
    if (!inc.fl.tc && inc.clr <= 0) {
      inc.fl.tc = 1;
      radio(inc, '110', '現場已控制淨空，消防與救護可以進入。');
    } else if (!inc.fl.tw) {
      inc.fl.tw = 1;
      radio(inc, '110', '嫌疑人尚未制伏，請消防救護維持在封鎖線外待命。');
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
      gsP = typeof hqGearStats === 'function' ? hqGearStats() : null;
    const warmKind = /hypo|drown|swift|mob|mrescue|boat|fall|water/.test(inc.k);
    const tacTraumaKind = /trauma|rtc|brawl|armed|lone|terror|stab|shoot|crash|roll/.test(inc.k);
    const spineKind = /trauma|rtc|fall|moto|stair|bath|bike|sport|crash|collapse|crane/.test(inc.k);
    const airKind = /smoke|co|choke|asthma|resp|cardiac|ohca/.test(inc.k);
    for (const u of onScene(inc)) {
      if (!onDuty(u) || !u.vstats) continue;
      const st = u.vstats;
      if (kCls === '救護') {
        let em = (st.emsSpd || 1) / ((st.loadMult || 1) * (st.stairMult || 1));
        if (warmKind && st.warmthLv >= 2) em *= st.warmthLv >= 3 ? 1.14 : 1.07;
        if (tacTraumaKind && st.traumaTac) em *= 1.12;
        if (spineKind && st.spineVac) em *= 1.1;
        if (airKind && st.cpapOn) em *= 1.14;
        if (em > vMul) vMul = em;
      } else if (kCls === '救助' || kCls === '車禍') {
        // 電池式破壞器材對重型車輛較弱：大客車案全算重型、連環車禍一半、國道三成
        const hw = MVC_HEAVY_W[inc.k] || 0,
          exM = hw ? (st.extrHeavy || st.extrMult || 1) * hw + (st.extrMult || 1) * (1 - hw) : st.extrMult || 1;
        let rm = Math.max(exM, st.srchMult || 1, st.chainMult || 1, st.ropeMult || 1, st.roboFront ? 1.25 : 1);
        if (warmKind && st.warmthLv >= 2) rm *= 1.06;
        if (rm > vMul) vMul = rm;
      } else if (/火警/.test(kCls)) {
        const fm = Math.max(
          st.pumpMult || 1,
          (st.foamPow || 1) * (st.foamChemMult || 1),
          st.arffPow || 1,
          st.ventMult || 1,
          st.mistPow || 1,
          st.chainMult || 1,
          st.roboVent ? 1.18 : 1,
        );
        if (fm > vMul) vMul = fm;
      } else if (/化災|毒|洩漏/.test(kCls)) {
        const hm = Math.max(st.detMult || 1, st.identMult || 1, st.deconMult || 1, st.foamChemMult || 1);
        if (hm > vMul) vMul = hm;
      }
      if (inc.k === 'flood' && (st.supplyMult || 1) > 1) {
        const storm = S.sday && S.sday.cur && (S.sday.cur.k === 'rain' || S.sday.cur.k === 'typhoon') ? 1.12 : 1;
        const dm = st.supplyMult * storm;
        if (dm > vMul) vMul = dm;
      }
    }
    if (gsP) {
      if (kCls === '救護') vMul *= gsP.ems.spdMult / (gsP.ems.loadMult * gsP.ems.stairMult);
      else if (kCls === '救助' || kCls === '車禍') vMul *= gsP.rescue.workMult;
      else if (/火警/.test(kCls)) vMul *= gsP.fire.cmdMult;
    }
    if ((kCls === '救護' || inc.pm.cc !== undefined) && onScene(inc).some((u) => onDuty(u) && isAmb(u) && u.volEms)) {
      vMul *= 1.3;
    }
    if (typeof hrWorkMult === 'function') vMul *= hrWorkMult();
    if (typeof certWorkMult === 'function') vMul *= certWorkMult(inc);
    if ((kCls === '救護' || inc.pm.cc !== undefined) && typeof emsAppliedOrders === 'function') {
      const ord = emsAppliedOrders(inc);
      if (ord.mult !== 1) vMul *= ord.mult;
    }
    inc.work +=
      dt *
      ratio *
      cmd *
      bon *
      flow *
      (inc.slow || 1) *
      (inc.epa === 3 ? 1.25 : 1) *
      (inc.dai && inc.dai !== 'none' ? 1.18 : 1) *
      (typeof emsOhcaDcHold === 'function' && emsOhcaDcHold(inc) ? 0.3 : 1) *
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
      const emsQuiet = typeof isEmsCase === 'function' && isEmsCase(inc);
      if (!emsQuiet) {
        const urg = typeof radioUrgency === 'function' ? radioUrgency(inc) : 0;
        const extra = radioPhaseLine(inc, nm);
        if (extra) radio(inc, first ? first.cs : '現場', extra);
        if (first && SC[nm]) {
          const tx = pickFit(SC[nm], inc);
          if (tx) {
            const inTac = typeof TAC !== 'undefined' && TAC.open && TAC.id === inc.id;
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
      const allowEvt = !emsQuiet || (typeof isEmsCritical === 'function' && isEmsCritical(inc)) || rng() < 0.08;
      if (allowEvt && rng() < 0.22) fireEvent(inc, first);
    }
  }
}
// OHCA 五階段心律狀態機：1.待救(arrest) -> 2.急救先鋒到場(pioneer) -> 3.可電擊(cpr_shock) / 4.不可電擊(cpr_nonshock) -> 5.ROSC(rosc)
function stepOhcaState(inc, dt, first) {
  if (!inc || !inc.pm || !inc.pm.ohca || inc.pm.dead) return;
  if (!inc.pm.ohcaStage && typeof initOhcaState === 'function') initOhcaState(inc);
  if (inc.pm.ohcaRosc) {
    inc.pm.ohcaStage = 'rosc';
    return;
  }
  const emsList = onScene(inc).filter((u) => (u.st === 'work' || u.st === 'tx') && isAmb(u));
  const emsWorking = !!(inc.rev && (emsList.length > 0 || (first && (inc.work || 0) > 0)));
  const hasPio = inc.pio === 2;
  const hasAls = emsList.some((u) => u.tp);
  const hasLucas = onScene(inc).some((u) => u.vstats && u.vstats.lucasOn);
  if (typeof emsOhcaTick === 'function') emsOhcaTick(inc, dt, emsWorking);

  if (!emsWorking) {
    if (hasPio) {
      inc.pm.ohcaStage = 'pioneer';
      if (inc.pioAed && inc.pm.ohcaShockable && !inc.pm.ohcaPioShocked) {
        inc.pm.ohcaPioShocked = 1;
        inc.pm.ohcaShocks = (inc.pm.ohcaShocks || 0) + 1;
      }
    } else {
      inc.pm.ohcaStage = 'arrest';
    }
    return;
  }

  inc.pm.ohcaStage = inc.pm.ohcaShockable ? 'cpr_shock' : 'cpr_nonshock';
  if (emsList.length && typeof emsOhcaCauseCheck === 'function') emsOhcaCauseCheck(inc, emsList);
  if ((inc.work || 0) > 0) {
    inc.pm.ohcaChkT = (inc.pm.ohcaChkT || 0) + dt;
    if (inc.pm.ohcaChkT >= 5.5) {
      inc.pm.ohcaChkT -= 5.5;
      if (inc.pm.ohcaShockable) {
        inc.pm.ohcaShocks = Math.min(6, (inc.pm.ohcaShocks || 0) + 1);
      } else if (hasAls && rng() < 0.16) {
        // 給予腎上腺素與高品質壓胸後，部分不可電擊心律轉為可電擊 VF
        inc.pm.ohcaRhythm = 'vf';
        inc.pm.ohcaShockable = 1;
        inc.pm.ohcaStage = 'cpr_shock';
      }
    }
  }

  const fr = inc.dur ? (inc.work || 0) / inc.dur : 0;
  // Doctor Car 前往中：現場持續 CPR 等醫師（ECPR），到場或拖太久才判定
  const waitDc = typeof emsOhcaDcHold === 'function' && emsOhcaDcHold(inc) && fr < 0.9;
  if (fr >= 0.56 && !inc.pm.ohcaRoscRolled && !waitDc) {
    inc.pm.ohcaRoscRolled = 1;
    // 救活度模型（ems-ohca.js）：存活潛力（目擊、心律、無血流時間、旁人 CPR）× 救護處置倍率
    const pRosc = emsOhcaRoscP(inc, { als: hasAls, lucas: hasLucas, orders: emsAppliedOrders(inc) });
    const roscHit = rng() < pRosc;
    if (!roscHit && typeof emsTorCheck === 'function' && emsTorCheck(inc, emsList, hasPio)) return;
    if (roscHit) {
      const M = inc.pm.cc !== undefined ? MED[inc.pm.cc] : null;
      const rv =
        typeof vsRosc === 'function' ? vsRosc(M) : { bt: '35.8', hr: 86, bp: '108/68', sp: 95, etco2: 38, av: 'P' };
      inc.pm.ohcaRosc = 1;
      inc.pm.ohcaStage = 'rosc';
      inc.pm.roscVs = rv;
      inc.pm.vs2 = rv;
      const cs = (emsList[0] && emsList[0].cs) || (first && first.cs) || '現場';
      radio(
        inc,
        cs,
        'ROSC，恢復自發性循環' +
          (inc.pm.ohcaShocks ? '（電擊 ' + inc.pm.ohcaShocks + ' 次）' : '') +
          '，HR ' +
          rv.hr +
          '、BP ' +
          rv.bp +
          '、ETCO2 ' +
          rv.etco2 +
          '。',
      );
    }
  }
}
// 救護案件進入各階段時的生命徵象紀錄與後送出發（精簡無線電：一般案不洗版，危急案僅送醫前發一則含 ETA 之醫院急救預告）
function medReports(inc, nm, first) {
  if (inc.pm && inc.pm.cc !== undefined && first) {
    const M = MED[inc.pm.cc];
    const emsQuiet = typeof isEmsCase === 'function' && isEmsCase(inc);
    const crit = typeof isEmsCritical === 'function' && isEmsCritical(inc);
    if (nm === '初步評估' && !inc.pm.vs1) {
      inc.pm.vs1 = vsOf(M, 0, 0);
      if (!emsQuiet) {
        radio(
          inc,
          first.cs,
          '第一組生命徵象：BT ' +
            inc.pm.vs1.bt +
            '、HR ' +
            (inc.pm.vs1.hr || '觸摸不到') +
            '、BP ' +
            inc.pm.vs1.bp +
            '、SpO2 ' +
            (inc.pm.vs1.sp || '測不到') +
            '%、AVPU ' +
            inc.pm.vs1.av +
            '。',
        );
        const sd = emsShownDx(inc);
        radio(inc, first.cs, '主要發現：' + sd.f + '，主懷疑 ' + sd.imp + '。');
      }
    }
    if (nm === '次評處置' && M.lv >= 1 && !emsQuiet) {
      const alsOn = onScene(inc).some((u) => (u.st === 'work' || u.st === 'tx') && isAmb(u) && u.tp);
      radio(
        inc,
        first.cs,
        '危急個案，已向醫院預告：' + emsShownDx(inc).imp + (alsOn ? '，高級處置中。' : '，現場無 EMT-P，基本處置。'),
      );
    }
    if (nm === '車內照護') {
      inc.pm.vs2 =
        inc.pm.ohcaRosc && inc.pm.roscVs
          ? inc.pm.roscVs
          : vsOf(
              M,
              1,
              onScene(inc).some((u) => isAmb(u) && u.tp),
            );
      if (!emsQuiet) {
        radio(
          inc,
          first.cs,
          '第二組生命徵象：HR ' +
            (inc.pm.vs2.hr || '無') +
            '、BP ' +
            inc.pm.vs2.bp +
            '、SpO2 ' +
            (inc.pm.vs2.sp || '—') +
            '%，途中持續監測。',
        );
      }
      for (const u of onScene(inc).slice()) {
        if (!isAmb(u) || u.st !== 'work') continue;
        if (typeof emsGoreMark === 'function') emsGoreMark(u, inc);
        if (typeof emsFarReq === 'function') emsFarReq(u, inc);
        const th = toHosp(u),
          bp2 = th.p,
          hb2 = th.h;
        if (bp2) {
          u.path = bp2;
          u.st = 'tx';
          u.txT = 0;
          unpark(u);
          if (emsQuiet) {
            // 情緒危機（無外傷、生命徵象穩定）不走急救室預告
            if (crit && !inc.fl.hospPre && !(M && /情緒危機/.test(M.n + M.imp))) {
              inc.fl.hospPre = 1;
              const vs = inc.pm.roscVs || inc.pm.vs2 || inc.pm.vs1;
              const etaSec = bp2.length / (CODE['91'] ? CODE['91'].s : 4);
              const etaMin = Math.max(2, Math.min(18, Math.round(etaSec / 3.5)));
              const hospNm = hb2 ? hb2.n : '後送醫院';
              const cond = inc.pm.ohcaRosc
                ? 'OHCA 已 ROSC'
                : inc.pm.ohca
                  ? 'OHCA CPR 中（' +
                    (inc.pm.ohcaShockable ? '電擊 ' + (inc.pm.ohcaShocks || 0) + ' 次' : '不可電擊') +
                    '）'
                  : emsShownDx(inc).imp || M.n;
              const vsStr = vs
                ? 'HR ' + (vs.hr || '0') + '、BP ' + vs.bp + '、SpO2 ' + (vs.sp || '0') + '%、意識 ' + vs.av
                : '';
              const prep = typeof emsPrepTeam === 'function' ? emsPrepTeam(inc, M) : '';
              // 危急個案預告：病況、主要生命徵象、到院時間、請醫院預備的團隊（一句話講完）
              radio(
                inc,
                u.cs,
                '危急個案：' +
                  cond +
                  (vsStr ? '，' + vsStr : '') +
                  '，約 ' +
                  etaMin +
                  ' 分鐘到' +
                  hospNm +
                  '，請備' +
                  (prep || '急救室') +
                  '。',
              );
            }
          } else {
            radio(
              inc,
              u.cs,
              u.volEms
                ? '快速搬運完成，病患上車急送' + (hb2 ? hb2.n : '醫院') + '！'
                : '病患已上車，離開現場前往' + (hb2 ? hb2.n : '醫院') + '。',
            );
          }
        }
      }
    }
  }
}
// 現場與指揮官的例行無線電回報（依案件緊急度切換語氣與文本池；一般 EMS 案件不發例行閒聊）
function stepChatter(inc, Kd, dt, first) {
  if (typeof isEmsCase === 'function' && isEmsCase(inc)) return;
  if (first) {
    inc.ambT = (inc.ambT || 20) - dt;
    if (inc.ambT <= 0) {
      inc.ambT = 18 + rng() * 16;
      const crew = onScene(inc).filter((u) => u.st === 'work' || u.st === 'tx');
      if (crew.length && rng() < 0.82) {
        const urg = typeof radioUrgency === 'function' ? radioUrgency(inc) : 0;
        const boss = crew.filter((u) => u.code === '41');
        if (boss.length && rng() < 0.4) {
          const u2 = pick(boss),
            pool = urg && typeof CMD_URG !== 'undefined' && CMD_URG[urg] ? CMD_URG[urg] : CMD,
            tx = pickFit(pool, inc);
          if (tx) radio(inc, u2.cs, say(tx, u2, inc));
        } else {
          const u2 = pick(crew),
            uPool =
              urg && typeof AMB_URG !== 'undefined'
                ? (AMB_URG[Kd.cls] && AMB_URG[Kd.cls][urg]) || AMB_URG['其他'][urg]
                : null,
            tx = pickFit(uPool || AMB[Kd.cls] || AMB['其他'], inc);
          if (tx) radio(inc, u2.cs, say(tx, u2, inc));
        }
      }
    }
  }
}
// 結案：評鑑、分數、訊息、解除車輛（公務預算採每日撥入，一般結案不另發放現金）
function closeIncident(inc, i) {
  const Kd = KIND[inc.k];
  if (typeof caseXClose === 'function') caseXClose(inc);
  if (typeof lodRiskClose === 'function') lodRiskClose(inc);
  if (typeof hrMoodClose === 'function') hrMoodClose(inc);
  if (typeof emsStressOnClose === 'function') emsStressOnClose(inc);
  let rg = 0,
    tail = typeof unclearCloseTail === 'function' ? unclearCloseTail(inc) : '';
  if (inc.pm.ohca) {
    if (inc.dai === 'cpr') {
      S.score += 90;
      rg += repGain(2.4);
    } else if (inc.pio !== 2) {
      S.rep -= 3;
      tail = '；OHCA 未實施 DA-CPR，預後不佳（評鑑 -3）';
    }
    if (inc.pio === 2) {
      S.score += 70;
      rg += repGain(inc.pioAed ? 2.2 : 1.4);
      tail += '；急救先鋒提前接手 CPR' + (inc.pioAed ? '＋AED' : '');
    }
    if (onScene(inc).some((u) => u.vstats && u.vstats.lucasOn)) {
      S.score += 50;
      rg += repGain(1.2);
      tail += '；LUCAS 自動 CPR 持續高品質按壓';
    }
    if (inc.pm.ohcaRosc) {
      S.score += 120;
      rg += repGain(2.6);
      tail += '；病患恢復自發性循環（ROSC）';
    }
  }
  if (
    (inc.tac && inc.tac._f3Eco) ||
    (/火警|化災|毒|洩漏/.test(Kd.cls) && onScene(inc).some((u) => u.vstats && u.vstats.ecoBonus))
  ) {
    S.score += 45;
    rg += repGain(1.1);
    tail += '；F3 無氟環保泡沫零汙染評鑑加分';
  }
  if (Kd.hoax && !inc.tac) {
    const u0 = onScene(inc)[0];
    radio(
      inc,
      u0 ? u0.cs : '現場',
      '查證完畢，查無火煙與傷患，研判為' + (inc.pm.mal ? '惡作劇謊報，建議轉報 110 究辦' : '善意誤報') + '。',
    );
  }
  if (Kd.hoax && inc.pm.mal && inc.pol === 2) {
    S.score += 65;
    rg += repGain(1.4);
    tail += '；惡意謊報移送警方究辦';
  }
  S.score += Math.round((inc.pay || 400) / 10);
  S.solved++;
  rg += repGain(1.2 + (KIND[inc.k].lv || 0) * 0.55);
  const emsEval = typeof emsEvaluateCase === 'function' ? emsEvaluateCase(inc, 1) : null;
  if (emsEval) tail += '；救護評等：' + emsEval.label;
  msg = '結案：' + (inc.nm || Kd.n) + ' ' + inc.addr + '（評鑑 +' + rg.toFixed(1) + '）' + tail;
  if (typeof opinionEvent === 'function') opinionEvent('close', inc, { rg, tail });
  if (typeof pubOnCase === 'function') pubOnCase('close', inc, 0);
  if (!inc.train && typeof sfxClear === 'function') sfxClear();
  if (typeof fiOnClose === 'function') fiOnClose(inc);
  if (inc.sd && typeof sdayDone === 'function') sdayDone(inc, 1);
  if (typeof statsRecord === 'function') statsRecord(inc, 1, rg);
  release(inc, 1);
  S.inc.splice(i, 1);
  if (sel === inc.id) sel = null;
}
