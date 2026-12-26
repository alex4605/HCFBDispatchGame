// 交通時段：早晚尖峰、離峰的基礎負荷與潮汐方向
import { world } from './traffic';
import type { TrafficPhaseInfo } from './traffic-types';

const DEFAULT_DAY_LEN = 360;

/** 依遊戲時鐘（每 DAY_LEN=360 秒為一日，與 dayNF 同步）回傳當前交通時段、基礎負荷與潮汐方向 */
export function trafficPhase(simTime?: number): TrafficPhaseInfo {
  const t = simTime !== undefined ? simTime : world ? world.getSimTime() : 0;
  const dayLen = world && world.dayLen && world.dayLen > 0 ? world.dayLen : DEFAULT_DAY_LEN;
  const dayT = (((t % dayLen) + dayLen) % dayLen) / dayLen;
  if (dayT < 0.05) {
    return {
      id: 'dawn',
      label: '清晨順暢',
      base: 0.19,
      color: '#38d39f',
      tide: 'balanced',
      tideLabel: '清晨離峰',
    };
  }
  if (dayT < 0.2) {
    const wave = Math.sin(((dayT - 0.05) / 0.15) * Math.PI);
    return {
      id: 'morning_rush',
      label: '早尖峰',
      base: 0.36 + 0.2 * wave,
      color: '#f2b138',
      tide: 'inbound',
      tideLabel: '進城潮汐',
    };
  }
  if (dayT < 0.4) {
    const lunch = Math.exp(-Math.pow((dayT - 0.29) / 0.06, 2)) * 0.12;
    return {
      id: 'midday',
      label: '日間車流',
      base: 0.29 + lunch,
      color: '#60a8ff',
      tide: 'freight',
      tideLabel: '商務貨運',
    };
  }
  if (dayT < 0.58) {
    const wave = Math.sin(((dayT - 0.4) / 0.18) * Math.PI);
    return {
      id: 'evening_rush',
      label: '晚尖峰',
      base: 0.4 + 0.22 * wave,
      color: '#f05a54',
      tide: 'outbound',
      tideLabel: '出城潮汐',
    };
  }
  if (dayT < 0.92) {
    return {
      id: 'night',
      label: '夜間順暢',
      base: 0.13,
      color: '#38d39f',
      tide: 'balanced',
      tideLabel: '夜間離峰',
    };
  }
  return {
    id: 'pre_dawn',
    label: '清晨漸增',
    base: 0.24,
    color: '#60a8ff',
    tide: 'inbound',
    tideLabel: '早班通勤',
  };
}
