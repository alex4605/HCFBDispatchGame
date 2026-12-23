// 每幀模擬更新：OHCA 病況變化與現場的救護回報
'use strict';
// OHCA 五階段心律狀態機：1.待救(arrest) -> 2.急救先鋒到場(pioneer) -> 3.可電擊(cpr_shock) / 4.不可電擊(cpr_nonshock) -> 5.ROSC(rosc)
function stepOhcaState(inc, dt, first) {
  if (!inc || !inc.pm || !inc.pm.ohca || inc.pm.dead) return;
  if (!inc.pm.ohcaStage) initOhcaState(inc);
  if (inc.pm.ohcaRosc) {
    inc.pm.ohcaStage = 'rosc';
    return;
  }
  const emsList = onScene(inc).filter((u) => (u.st === 'work' || u.st === 'tx') && isAmb(u));
  const emsWorking = !!(inc.rev && (emsList.length > 0 || (first && (inc.work || 0) > 0)));
  const hasPio = inc.pio === 2;
  const hasAls = emsList.some((u) => u.tp);
  const hasLucas = onScene(inc).some((u) => u.vstats && u.vstats.lucasOn);
  emsOhcaTick(inc, dt, emsWorking);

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
  if (emsList.length) emsOhcaCauseCheck(inc, emsList);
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
  const waitDc = emsOhcaDcHold(inc) && fr < 0.9;
  if (fr >= 0.56 && !inc.pm.ohcaRoscRolled && !waitDc) {
    inc.pm.ohcaRoscRolled = 1;
    // 救活度模型（ems-ohca.js）：存活潛力（目擊、心律、無血流時間、旁人 CPR）× 救護處置倍率
    const pRosc = emsOhcaRoscP(inc, { als: hasAls, lucas: hasLucas, orders: emsAppliedOrders(inc) });
    const roscHit = rng() < pRosc;
    if (!roscHit && emsTorCheck(inc, emsList, hasPio)) return;
    if (roscHit) {
      const M = inc.pm.cc !== undefined ? MED[inc.pm.cc] : null;
      const rv = vsRosc(M);
      inc.pm.ohcaRosc = 1;
      inc.pm.ohcaStage = 'rosc';
      inc.pm.roscVs = rv;
      inc.pm.vs2 = rv;
      inc.pm.vsR = rv;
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
    const emsQuiet = isEmsCase(inc);
    const crit = isEmsCritical(inc);
    // 只有危急個案以無線電報生命徵象；其餘由救護員自行掌握（開通 5G 救護車後指揮中心可即時看到）
    const vsCall = !emsQuiet && !!(crit || inc.pm.ohca || inc.pm.als || M.lv >= 1);
    if (nm === '初步評估' && !inc.pm.vs1) {
      inc.pm.vs1 = vsOf(M, 0, 0);
      if (vsCall) {
        inc.pm.vsR = inc.pm.vs1;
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
      }
      if (!emsQuiet) {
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
      if (vsCall) {
        inc.pm.vsR = inc.pm.vs2;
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
      let lead = true;
      // 病人只有一位：危急時由高級救護員那台車送，其他車收完裝備就返隊
      const cars = onScene(inc).filter((u) => isAmb(u) && u.st === 'work');
      if (crit) cars.sort((a, b) => (b.tp ? 1 : 0) - (a.tp ? 1 : 0));
      for (const u of cars) {
        if (hospSent(inc)) {
          u.inc = null;
          unpark(u);
          home(u);
          unitBackFuel(u, inc);
          continue;
        }
        hospBoard(u, inc, lead);
        lead = false;
        emsGoreMark(u, inc);
        emsFarReq(u, inc);
        const th = toHosp(u),
          bp2 = th.p,
          hb2 = th.h;
        if (bp2) {
          inc.pm.sent = 1;
          u.path = bp2;
          u.st = 'tx';
          u.txT = 0;
          unpark(u);
          if (emsQuiet) {
            // 情緒危機（無外傷、生命徵象穩定）不走急救室預告
            if (crit && !inc.fl.hospPre && !(M && /情緒危機/.test(M.n + M.imp))) {
              inc.fl.hospPre = 1;
              const vs = inc.pm.roscVs || inc.pm.vs2 || inc.pm.vs1;
              inc.pm.vsR = vs;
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
              const prep = emsPrepTeam(inc, M);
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
