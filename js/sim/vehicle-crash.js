// 車輛出勤交通事故：發生機率、安全輔助減險、報停或報廢，與變動保險理賠
'use strict';

function econStepCrash(u, dt) {
  if (!u || u.ma || u.trainee || u.gone || !u.path || !u.path.length) return false;
  if (isBoat(u.code) || u.code === '履' || stnKind(u.si) === 'air') return false;
  if (TRAIN.inc) return false;
  if ((S.crashCd || 0) > 0) return false;
  const hot = u.st === 'go' || u.st === 'tx' || u.st === 'dgo';
  const warm = u.st === 'back' || u.st === 'fill';
  if (!hot && !warm) return false;
  const cm =
    (u.vstats && u.vstats.crashMult != null ? u.vstats.crashMult : 1) *
    sdayCrashFactor(u) *
    trafficCrashFactor(u) *
    hrCrashMult() *
    certCrashMult() *
    fleetCrashMult(u);
  const baseRate = hot ? 0.000072 : 0.000034;
  if (rng() < baseRate * cm * dt) {
    econTriggerCrash(u);
    return true;
  }
  return false;
}

function econTriggerCrash(u) {
  S.crashCd = 210;
  const sevMult = u.vstats && u.vstats.crashSevMult != null ? u.vstats.crashSevMult : 1;
  const severe = rng() < 0.22 * sevMult;
  const val = vehTotalValue(u);
  // 4 種現實理賠結果（反映對方有無保險、財力與是否出險）
  const r = rng();
  let comp, tier;
  if (r < 0.22) {
    tier = '保險足額理賠';
    comp = severe ? Math.round(val * (0.72 + rng() * 0.16)) : Math.max(10, Math.round(val * (0.06 + rng() * 0.05)));
  } else if (r < 0.6) {
    tier = '保險折舊部分理賠';
    comp = severe ? Math.round(val * (0.36 + rng() * 0.18)) : Math.max(5, Math.round(val * (0.03 + rng() * 0.03)));
  } else if (r < 0.88) {
    tier = '肇事方資力有限・少額和解';
    comp = severe ? Math.round(val * (0.1 + rng() * 0.12)) : Math.max(4, Math.round(val * (0.01 + rng() * 0.015)));
  } else {
    tier = '對方無保無資力／不予出險';
    comp = 0;
  }

  // 安全釋放該車原本執行中的案件或公務，避免流程卡死
  caseXCrash(u, severe);
  if (u.inc != null) {
    const ic = findInc(u.inc);
    if (ic) {
      if (u.st === 'tx') {
        radio(ic, u.cs, '後送途中發生交通事故，病患無大礙，已由鄰近救護車接駁送醫，本車退出勤務。');
        if (ic.ph >= ic.phs.length - 2 && !onScene(ic).some((x) => x !== u && isAmb(x))) ic.work = ic.dur;
      } else {
        radio(
          ic,
          u.cs,
          severe
            ? '出勤途中發生重大交通事故，車輛全毀報廢（無人員重傷），請立即改派其他車輛支援！'
            : '出勤途中發生交通事故，車輛受損無法行駛，請改派支援！',
        );
      }
    }
    u.inc = null;
    u.load = 0;
  }
  if (u.duty != null) {
    const dy = S.duties.find((x) => x.id === u.duty);
    if (dy && dy.unit === u.id) {
      dy.unit = null;
      dy.run = 0;
      dy.left = Math.max(dy.left, 45);
    }
    u.duty = null;
  }
  u.back = null;
  u.path = [];
  u.turn = 0;
  u.wait = 0;
  u.clean = 0;
  crewDown(u);

  if (severe) {
    scrapLotAdd(u, true);
    u.gone = 1;
    u.st = 'oos';
    u.oosReason = '事故報廢';
  } else {
    u.st = 'oos';
    u.oosT = 180 + Math.round(rng() * 120);
    u.oosT = fleetRepairT(u, u.oosT);
    u.oosReason = '事故大修';
    if (SPOT[u.si] && SPOT[u.si].x) {
      u.x = SPOT[u.si].x[0];
      u.y = SPOT[u.si].x[1];
    }
  }

  if (comp > 0) {
    S.money += comp;
    acctLog('ins', comp);
  }
  const rec = { day: S.day, cs: u.cs, code: u.code, st: stName(u), severe, comp, tier, val };
  S.crashLog = S.crashLog || [];
  S.crashLog.unshift(rec);
  if (S.crashLog.length > 15) S.crashLog.length = 15;

  msg =
    '⚠ 出勤車禍：' +
    u.cs +
    '（' +
    CODE[u.code].n +
    '）' +
    (severe ? '嚴重受損報廢！' : '受損報停大修（' + Math.ceil(u.oosT) + ' 秒）') +
    '｜' +
    tier +
    (comp > 0 ? '，獲補償 +' + fmtMoney(comp) : '，未獲補償（0萬）');
  return rec;
}
