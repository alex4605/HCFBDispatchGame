// 車輛在車流中的降速與警方交通管制
import { densityGrid, incidentCtrl, stationNearMask, world } from './traffic';
import type { TrafficUnitLike } from './traffic-types';

/** 依 BPR 非線性體積延滯曲線計算車輛在目前格位的交通降速係數（0.30 ~ 1.0），並寫入 u.jam 等級 */
export function trafficUnitSlow(u: TrafficUnitLike, tk: number): number {
  if (!world || !densityGrid.length) return 1;
  const mode = world.modeOf(u.code);
  if (mode === 2) {
    u.jam = 0;
    return 1; // 船艇走水域不受路況影響
  }
  const r = world.RD[tk];
  if (!r && !world.HWL[tk]) {
    u.jam = 0;
    return 1;
  }
  const dens = densityGrid[tk] || 0;
  const emergency = u.st === 'go' || u.st === 'tx' || u.st === 'hosp';
  const big = world.isBig(u.code);

  // 鳴笛執勤車於中低車流可由民車禮讓通行；分隊出車口享有輕微優先號誌禮讓
  const stnBonus = emergency && stationNearMask[tk] ? 0.05 : 0;
  // 鳴笛車：民車會靠邊讓道，中度車流幾乎不受影響，要到車多到讓不開才明顯變慢
  const thresh = (emergency ? (big ? 0.5 : 0.56) : 0.22) + stnBonus;
  if (dens <= thresh) {
    u.jam = 0;
    return 1;
  }

  // BPR 風格非線性延滯：進入高負荷區後延滯迅速上升，重型車輛受限更明顯
  const norm = Math.min(1, (dens - thresh) / (1 - thresh));
  const alpha = emergency ? (big ? 1.6 : 1.15) : 2.3;
  let mul = 1 / (1 + alpha * Math.pow(norm, 1.45));

  // V2X 優先號誌／主動防撞系統可緩解部分路口回堵
  const st = u.vstats?.safetyTier;
  if (st === 'adas_pro') mul = mul + (1 - mul) * 0.28;
  else if (st === 'adas') mul = mul + (1 - mul) * 0.12;
  // 警方交管：管制區內民車停靠讓出緊急車道
  const corr = policeCorridor(u);
  if (corr > 0) mul = mul + (1 - mul) * corr * 0.8;

  mul = Math.max(0.3, Math.min(1, mul));
  u.jam = mul <= 0.5 ? 2 : mul <= 0.8 ? 1 : 0;

  // 只有車陣完全停滯（極重度回堵、或卡在紅燈車陣裡動彈不得）連續 8 秒以上才向安民回報，每趟最多一次；
  // 一般車多緩行不佔用頻道
  const standstill = u.jam === 2 && (dens >= 0.93 || (u.sigWait === 2 && dens >= 0.85));
  if (emergency && u.inc != null && standstill && world.onJamRadio) {
    const now = world.getSimTime();
    if (u._jamStill0 === undefined) u._jamStill0 = now;
    if (u._jamRepAt === undefined && now - u._jamStill0 >= 8) {
      u._jamRepAt = now;
      world.onJamRadio(u, tk, u.jam, dens);
    }
  } else u._jamStill0 = undefined;
  return mul;
}

/** 鳴笛車駛向警方已管制的案件、且已進入管制範圍：回傳管制程度（0 表示不適用） */
export function policeCorridor(u: TrafficUnitLike): number {
  if (u.inc == null || !(u.st === 'go' || u.st === 'tx' || u.st === 'hosp')) return 0;
  const rec = incidentCtrl.get(u.inc);
  if (!rec) return 0;
  return Math.hypot(u.x - rec.x, u.y - rec.y) <= rec.r ? rec.ctrl : 0;
}
