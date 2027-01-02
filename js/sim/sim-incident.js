// 每幀模擬更新：單一案件的水源、外部單位、器材關卡、進度與結案；救護回報在 sim-incident-med.js
// 接續檔：sim-incident-progress.js（單一案件的外部單位、器材關卡、進度、通聯與結案）
'use strict';
function stepIncident(i, dt) {
  const inc = S.inc[i],
    Kd = KIND[inc.k];
  if (referStep(inc)) return;
  const w = fill(inc, 1),
    got = w.reduce((a, b) => a + b, 0),
    tot = inc.need.reduce((a, g) => a + g.n, 0);
  let cmd = 1,
    first = null;
  for (const u of onScene(inc))
    if (onDuty(u)) {
      // 有人受傷的動物案件：傷患由救護員回報，不由配合農業局的救助人員代報
      if (!first || (inc.agr && isAmb(u) && !isAmb(first))) first = u;
      if (u.code === '41' || u.code === '指') cmd = Math.max(cmd, 1.2 * (u.vstats ? u.vstats.cmdBonus || 1 : 1));
    }
  if (ldgStep(inc, dt, first)) return;
  if (inc.handed && sfLong(inc)) stepAgencies(inc, Kd, dt, first);
  if (sfStep(inc, dt, first)) return;
  ffStep(inc, dt);
  chStep(inc, dt);
  const bon = 1 + Math.min(0.2, w.extra * 0.04),
    wo = waterOK(inc);
  if (incWet(inc) && wo && !inc.fl.w) {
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
  ptmTick(inc, dt);
  if (inc.pm && inc.pm.ohca && !inc.pm.dead) stepOhcaState(inc, dt, first);
  if (!inc.rev && !inc.nurseTriage) evalNurseTriage(inc);
  // 已進入戰術指揮的建物火災：進度由 tac-incident.js 的樓層平面模型決定
  // 山林火警：到場後由山火作戰圖（wildfire.js）決定進度；建物防護戰術場景同時進行
  // 玩家沒選過這件山火（沒開過作戰圖）時，與其他案件一樣用需求滿足的抽象進度，保證 AI 能收尾；
  // 一旦選取即接手為作戰圖模擬（依當下進度產生火場），之後維持作戰圖
  if (inc.k === 'forest' && inc.rev && !inc.wf && !inc.tac && !inc.sdWf && sel !== inc.id && WF_OPT.abs) inc.wfAbs = 1;
  if (inc.k === 'forest' && inc.rev && (inc.wf || inc.tac || inc.sdWf || sel === inc.id || !WF_OPT.abs)) {
    wfIncident(inc, dt, first);
    if (inc.tac) tacIncident(inc, dt, first, flow);
  } else if (inc.tac) tacIncident(inc, dt, first, flow);
  else {
    const waitPol = (Kd.pol || !!(inc.pm && inc.pm.dead)) && inc.pol < POL_ST.here && inc.ph >= 1,
      waitPow = Kd.pow && inc.pow < 2 && inc.ph >= 1;
    const tacHold = Kd.tac && inc.clr > 0 && inc.ph >= (Kd.clrPh !== undefined ? Kd.clrPh : 3);
    const gm = inc.ph >= 0 ? phaseMiss(inc) : null;
    stepGate(inc, dt, first, gm);
    certSkillCheck(inc, dt, first);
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
        if (!isEmsCase(inc)) radioPhaseSay(inc, first, inc.phs[inc.ph]);
      }
    }
    stepProgress(inc, dt, first, got, tot, cmd, bon, flow, wo, held, atH);
    stepChatter(inc, Kd, dt, first);
    const blsGo =
      got === 0 && inc.pm.cc !== undefined && onScene(inc).some((u) => isAmb(u) && (u.st === 'work' || u.st === 'tx'));
    // 玩家在戰術畫面親自指揮時，其他案件的時限暫停（時間視為無限），回到戰略層才繼續倒數
    const pioSlow = (inc.pio === 2 && inc.pm.ohca ? 0.6 : 1) * (emsOhcaDcHold(inc) ? 0.4 : 1);
    if (!Kd.noLim && !((got > 0 || blsGo) && wo && !held && flow > 0) && !tacFrozen(inc))
      inc.left -= dt * (first ? (gm ? 0.35 : held ? 0.75 : 0.5) : 1) * pioSlow;
  }
  if (inc.work >= inc.dur && !inc.wrap && first && inc.phs[inc.phs.length - 1] !== '到院交接' && !isEmsCase(inc)) {
    inc.wrap = 6 + tot * 1.6;
    radio(inc, first.cs, '任務目標達成，開始收整裝備與人員清點，預計 ' + Math.round(inc.wrap) + ' 秒。');
  }
  if (inc.wrap && inc.wrap > 0) {
    inc.wrap -= dt;
    if (inc.wrap > 0) return;
  }
  if (inc.work >= inc.dur) {
    closeIncident(inc, i);
    return;
  }
  if (inc.left <= 0 && !Kd.noLim) {
    const pen0 = sdayPen(inc);
    repLose(pen0, '案件逾時', inc);
    msg = '逾時：' + (inc.nm || Kd.n) + ' ' + inc.addr + '（評鑑 -' + pen0 + '）';
    opinionEvent('timeout', inc, { pen: pen0 });
    pubOnCase('timeout', inc, pen0);
    caseXTimeout(inc);
    if (inc.sd) sdayDone(inc, 0);
    if (inc.show) showDone(inc, 0);
    emsEvaluateCase(inc, 0);
    statsRecord(inc, 0, -pen0);
    release(inc, 0);
    S.inc.splice(i, 1);
    if (sel === inc.id) sel = null;
  }
}
// 水源：佔水、佈線增減、爆管、水箱收支、水庫車補水；回傳出水效率（0 表示沒水可打）
/** 供水鏈的車到齊了沒 @param {Incident} inc @param {number} pmp */
function wspReady(inc, pmp) {
  if (inc.wmp && inc.wmp.wait) return false; // 練習場：等指揮官自己接
  const ch = wspChain(inc);
  if (ch.ids) return ch.ids.every((id) => wmpUnits(inc).some((u) => u.id === id));
  if (wspSrc(inc).kind === 'draft') return wmpUnits(inc).some((u) => WMP_HARD[u.code] || wmpHasPort(u));
  return pmp >= ch.n;
}
/** 吸不吸得上來：岸太高、水太淺要換位置再試，時間拿不回來；吸上來就有髒水進車 @param {Incident} inc @param {WaterSource} s @param {WaterChain} [ch] 省略時是主鏈 */
function wspLift(inc, s, ch) {
  s.tryN = (s.tryN || 0) + 1;
  if (s.tryN < 3 && wspNext(inc) < 0.22) {
    radio(inc, '水源組', s.nm + '吸不上來，岸太高、水太淺，換個位置再試。');
    return false;
  }
  wmpDirty(inc, ch || wspChain(inc));
  return true;
}
/**
 * 水箱見底又接不上水源：現場主動請求缺的那一種車（水庫車，或湊滿供水鏈的幫浦車）；已有車在路上就先等
 * @param {Incident} inc @param {Unit} first 首車 @param {number} pmp 在場作業的幫浦車數
 */
function waterAsk(inc, first, pmp) {
  if (inc.tac || inc.req || inc.wrap || (inc.askW || 0) > S.t) return;
  const kind = wspSrc(inc).kind;
  let s = '',
    c = '';
  if (kind === 'fill') {
    if (tenderUnits(inc).length) return;
    c = '61';
    s = '水箱見底，附近沒有消防栓，請求派遣水庫車循環送水。';
  } else if (kind !== 'shuttle' && !inc.hooked) {
    const n = wspChain(inc).n,
      way = S.units.filter((u) => u.inc === inc.id && u.st !== 'work' && u.code !== '61' && CODE[u.code].cap).length;
    if (pmp + way >= n && (kind !== 'draft' || way)) return;
    c = '11';
    s = '水箱見底，離水源太遠，佔水和中繼共需 ' + n + ' 輛幫浦車，目前只有 ' + (pmp + way) + ' 輛，請求增派幫浦車。';
  }
  if (!c) return;
  inc.askW = S.t + 60;
  inc.req = { t: 'need', s, c, als: 0, cs: first.cs, gate: 1 };
  inc.reqT = 22;
  radio(inc, first.cs, s);
}
/** 拿得到的水不到需要的這個比例，瞄子打不出有效水柱，當作斷水 */
const WAT_MIN = 0.15;
function stepWater(inc, dt, first) {
  let flow = 1;
  if (incWet(inc)) {
    if (!inc.lines && first) inc.lines = recLines(inc);
    tenderStep(inc, dt);
    let tend = 0,
      pmp = 0;
    for (const u of onScene(inc))
      if (u.st === 'work') {
        if (u.code === '61') tend++;
        if (CODE[u.code].cap && u.code !== '61' && !u.foot) pmp++;
      }
    const ws = wspSrc(inc),
      wsK = ws.kind;
    // 佔水就緒：往返運水不接管；水庫車循環要水庫車與幫浦車各 1；消防栓與吸水要湊滿供水鏈（佔水＋中繼）
    const ready =
      wsK === 'shuttle' ? false : wsK === 'fill' ? tend >= 1 && pmp >= 1 : wspReady(inc, pmp) && !wspNoUse(ws);
    if (!inc.hooked && ready && first) {
      if (!inc.hook) {
        wmpAuto(inc);
        inc.hook = wmpHookT(inc, wsK);
        radio(
          inc,
          first.cs,
          wsK === 'fill'
            ? '水庫車就位，開始接管供水，約需 ' + HOOKT + ' 秒。'
            : wsK === 'draft'
              ? '附近' + ws.nm + '可以取水：幫浦車架設吸水管、放入濾水器並引水，約需 ' + Math.round(inc.hook) + ' 秒。'
              : (ws.hard
                  ? '幫浦車開始佔水，接硬管加壓抽水，約需 '
                  : '幫浦車開始佔水，接一般水帶讓栓壓自然進水，約需 ') +
                Math.round(inc.hook) +
                ' 秒可以出水。',
        );
      } else {
        inc.hook -= dt;
        if (inc.hook <= 0 && wsK === 'draft' && !wspLift(inc, ws)) {
          inc.hook = HOOKT;
        } else if (inc.hook <= 0) {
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
      const want = Math.min(recLines(inc) + (wyeOn(inc) ? 1 : 0), Math.max(1, wspLineCap(inc)));
      const tp0 = tankPool(inc),
        lowW = tp0[1] && tp0[0] / tp0[1] < 0.25 && inflow < wagUse(inc, inc.lines);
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
      if (inc.burst <= 0 && first && !inc.wrap) radio(inc, first.cs, '破損水帶已更換完成，恢復出水。');
    } else {
      inc.burstT -= dt;
      if (inc.burstT <= 0) {
        inc.burstT = 45 + rng() * 40;
        if (inc.hooked && !inc.wrap && effLines(inc) >= 3 && rng() < 0.35 && first) {
          inc.burst = 10 + rng() * 6;
          inc.burstN = (inc.burstN || 0) + 1;
          radio(inc, first.cs, '第 ' + effLines(inc) + ' 線水帶爆管，該線暫停出水，更換中。');
        }
      }
    }
    const eff = flowLines(inc);
    foamStep(inc, wagUse(inc, eff), eff, dt);
    lgHoseStep(inc, eff, dt);
    const use = wagUse(inc, eff),
      main = tenderOn(inc) ? tenderFeed(inc, use, dt) : inc.hooked ? Math.round(wspSupply(inc)) : 0,
      tkr = inc.hooked && dt > 0 && !tenderOn(inc) ? tankerGive(inc, main, use, dt) / dt : 0,
      inA = main + tkr,
      net = (inA - use) * dt;
    // 這一步拿到的水占需要的多少（1＝夠用）
    let got = 1;
    if (net < 0) {
      const got2 = drawWater(inc, -net);
      wuStep(inc, inA * dt, got2, 0, dt, tkr);
      if (got2 < -net * 0.999) {
        // 水量不足：照實際拿到的水出水
        got = (inA * dt + got2) / (use * dt);
        if (got < WAT_MIN) got = 0;
        if (!inc.dry) {
          inc.dry = 1;
          radio(
            inc,
            first ? first.cs : '現場',
            inA >= use * WAT_MIN
              ? '現場水箱見底，只剩進水，水量不足，請求供水。'
              : '現場水箱見底，射水中斷，請求供水。',
          );
        }
      } else inc.dry = 0;
    } else {
      const room0 = tankPool(inc);
      wuStep(inc, use * dt, 0, Math.min(net, room0[1] - room0[0]), dt, tkr);
      fillTanks(inc, net);
      inc.dry = 0;
    }
    inc.wr = got;
    if (inc.hooked && !tenderOn(inc) && main < use) tankerRefill(inc);
    if (inc.dry && first) waterAsk(inc, first, pmp);
    const [pool] = tankPool(inc);
    if (net < 0 && dt > 0) waterLowWarn(inc, first, pool / (-net / dt));
    else inc.lowW = 0;
    if (eff === 0) flow = 0;
    else flow = Math.min(1.5, wyePower(inc, eff) / recLines(inc)) * got;
    if (inc.shuttle) shuttleRun(inc);
    else if (inc.tender)
      for (const u of onScene(inc))
        if (u.code === '61' && u.st === 'work' && u.tank <= 60 && !u.back) refillRun(u, inc);
  }
  return flow;
}
/** 戰略層車禍案類的重型車輛權重（大客車、大貨車） */
const MVC_HEAVY_W = { buscrash: 1, pileup: 0.5, hiway: 0.3 };
/** 水箱快見底的徵兆：照目前用水量剩不到幾秒就先回報（出水中斷前玩家看得到） @param {Incident} inc @param {Unit} u @param {number} left 剩餘秒數 */
function waterLowWarn(inc, u, left) {
  if (inc.lowW || inc.dry || !inc.tac || !u || left > TAC_LEAD + 2) return;
  inc.lowW = 1;
  radio(inc, u.cs, '車上的水快用完了，約 ' + tacRS(left) + '後中斷！');
  tacPaceCue(inc, 'water');
}
