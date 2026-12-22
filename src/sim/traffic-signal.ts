// 路口號誌：幹道紅綠燈週期、次要道路閃光號誌、緊急優先綠波（EVP）與停電路口；路網與車流狀態在 traffic.ts

import {
  densityGrid,
  evpActive,
  inCityCoord,
  junctionMask,
  policeCorridor,
  signalNodes,
  signalOffsetGrid,
  stationNearMask,
  world,
} from './traffic';
import type { TrafficSignalAxis, TrafficSignalState, TrafficUnitLike } from './traffic-types';

export const SIGNAL_CYCLE = 24; // 幹道號誌週期（秒）：0~10.5 東西綠、10.5~12 清道、12~22.5 南北綠、22.5~24 清道
const SIGNAL_GREEN = 10.5;
const SIGNAL_HALF = 12;

// 閃光號誌路口（鄉間與市區次要道路）：1＝東西向為幹道（東西閃黃、南北閃紅），2＝南北向為幹道
let flashMask = new Uint8Array(0);
let flashNodes: number[] = [];
const FLASH_RANK: Record<number, number> = { 3: 5, 6: 4, 2: 3, 5: 2, 1: 1 };
// 座標雜湊（0～1）：不消耗路況亂數，地圖重建後結果相同
function cellHash(x: number, y: number, s: number): number {
  let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(s, 83492791);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/**
 * 鄉間與市區次要道路的路口：多數無號誌，部分設閃光號誌（幹道閃黃燈、支道閃紅燈）。
 * 有紅綠燈的幹道路口、國道與匝道、兩條路並排（非真正路口）不設。
 */
export function buildFlashSignals(): void {
  if (!world) return;
  const { N, RD, HWL } = world;
  flashMask = new Uint8Array(N * N);
  flashNodes = [];
  const rdOk = (x: number, y: number): number => {
    if (x < 0 || y < 0 || x >= N || y >= N) return 0;
    const r = RD[x * N + y];
    return r && r !== 4 && r !== 7 && !HWL[x * N + y] ? r : 0;
  };
  for (let x = 1; x < N - 1; x++) {
    for (let y = 1; y < N - 1; y++) {
      const k = x * N + y;
      if (junctionMask[k] || !rdOk(x, y)) continue;
      const w = rdOk(x - 1, y),
        e = rdOk(x + 1, y),
        n = rdOk(x, y - 1),
        s2 = rdOk(x, y + 1);
      if ((w ? 1 : 0) + (e ? 1 : 0) + (n ? 1 : 0) + (s2 ? 1 : 0) < 3) continue;
      // 相鄰對角也是路：並排道路或廣場，不是單純路口
      if (rdOk(x - 1, y - 1) || rdOk(x + 1, y - 1) || rdOk(x - 1, y + 1) || rdOk(x + 1, y + 1)) continue;
      const downtown = inCityCoord(x, y);
      const p = downtown ? 0.22 : 0.4;
      if (cellHash(x, y, 7) >= p) continue;
      // 幹道方向：道路等級較高者；同級時取直通（兩側都有路）的方向
      const ewRank = Math.max(FLASH_RANK[w] || 0, FLASH_RANK[e] || 0) + (w && e ? 0.5 : 0);
      const nsRank = Math.max(FLASH_RANK[n] || 0, FLASH_RANK[s2] || 0) + (n && s2 ? 0.5 : 0);
      flashMask[k] = ewRank >= nsRank ? 1 : 2;
      flashNodes.push(k);
    }
  }
}

/** 閃光號誌路口格清單與幹道方向（地圖繪製用） */
export function trafficFlashNodes(): readonly number[] {
  return flashNodes;
}
export function trafficFlashMain(k: number): TrafficSignalAxis | null {
  const v = flashMask[k];
  return v === 1 ? 'ew' : v === 2 ? 'ns' : null;
}

export function isOutageAtCell(k: number): boolean {
  if (!world) return false;
  if (world.getSdayKind() !== 'outage') return false;
  if (!world.isOutageAt) return true;
  const x = (k / world.N) | 0;
  const y = k % world.N;
  return world.isOutageAt(x, y);
}

/** 查詢指定幹道路口格於特定方向軸（東西 ew／南北 ns）的號誌燈態 */
export function trafficSignalState(k: number, axis: TrafficSignalAxis, simTime?: number): TrafficSignalState {
  if (!world || k < 0 || k >= junctionMask.length || !junctionMask[k]) return 'none';
  if (isOutageAtCell(k)) return 'outage';
  const now = simTime !== undefined ? simTime : world.getSimTime();
  const evpUntil = evpActive.get(k);
  if (evpUntil !== undefined && evpUntil > now) return 'green';
  const offset = signalOffsetGrid[k] || 0;
  const ph = (((now + offset) % SIGNAL_CYCLE) + SIGNAL_CYCLE) % SIGNAL_CYCLE;
  if (axis === 'ew') return ph < SIGNAL_GREEN ? 'green' : 'red';
  return ph >= SIGNAL_HALF && ph < SIGNAL_HALF + SIGNAL_GREEN ? 'green' : 'red';
}

/** 地圖號誌燈頭顯示用：燈色（綠燈最後 2.5 秒顯示黃燈）與倒數秒數；不影響模擬判定 */
export function trafficSignalLamp(
  k: number,
  axis: TrafficSignalAxis,
  simTime?: number,
): { s: 'green' | 'yellow' | 'red' | 'outage' | 'evp' | 'none'; left: number } {
  if (!world || k < 0 || k >= junctionMask.length || !junctionMask[k]) return { s: 'none', left: 0 };
  if (isOutageAtCell(k)) return { s: 'outage', left: 0 };
  const now = simTime !== undefined ? simTime : world.getSimTime();
  const evpUntil = evpActive.get(k);
  if (evpUntil !== undefined && evpUntil > now) return { s: 'evp', left: evpUntil - now };
  const offset = signalOffsetGrid[k] || 0;
  let ph = (((now + offset) % SIGNAL_CYCLE) + SIGNAL_CYCLE) % SIGNAL_CYCLE;
  if (axis === 'ns') ph = (ph - SIGNAL_HALF + SIGNAL_CYCLE) % SIGNAL_CYCLE;
  if (ph < SIGNAL_GREEN - 2.5) return { s: 'green', left: SIGNAL_GREEN - ph };
  if (ph < SIGNAL_GREEN) return { s: 'yellow', left: SIGNAL_GREEN - ph };
  return { s: 'red', left: SIGNAL_CYCLE - ph };
}

/** 幹道號誌路口格清單（地圖繪製號誌桿用） */
export function trafficSignalNodes(): readonly number[] {
  return signalNodes;
}

/** 依車輛行進向量判斷當前通過路口之方向軸 */
function travelAxis(u: TrafficUnitLike): TrafficSignalAxis {
  const t = u.path[0];
  if (!t) return 'ew';
  const dx = Math.abs(t[0] - u.x);
  const dy = Math.abs(t[1] - u.y);
  if (dx + dy > 0.04) return dx >= dy ? 'ew' : 'ns';
  const next = u.path[1];
  if (next) return Math.abs(next[0] - t[0]) >= Math.abs(next[1] - t[1]) ? 'ew' : 'ns';
  return 'ew';
}

/**
 * 中觀路口號誌與緊急優先綠波（EVP）速度係數：
 * - 非鳴笛車輛（返隊 back、公務 dgo、補水 fill）：遇紅燈於停止線停等至綠燈（含防卡死逾時保護）。
 * - 鳴笛車輛（出勤 go、送醫 hosp、後送 tx）：
 *   - 裝備 V2X（adas_pro）且非停電區：提前觸發前方最多 2 個幹道路口 EVP 優先綠波，幾乎無號誌減速。
 *   - 未具 EVP 且遇紅燈：執行「路口減速確認」，若該路口車流偏高則再疊加「車陣卡線」受阻降速。
 *   - 停電特殊日（outage）停電區內號誌全暗：EVP 失效，全車須於無號誌交織路口高度警戒減速，並向安民無線電回報。
 */
export function trafficStepSignal(u: TrafficUnitLike, tk: number, dt: number): number {
  if (!world || !junctionMask.length || !u.path || !u.path.length) {
    u.sigWait = 0;
    u.evp = 0;
    return 1;
  }
  const mode = world.modeOf(u.code);
  if (mode === 2) {
    u.sigWait = 0;
    u.evp = 0;
    return 1;
  }
  const t = u.path[0];
  const emergency = u.st === 'go' || u.st === 'tx' || u.st === 'hosp';
  const safetyTier = u.vstats?.safetyTier || 'std';
  const now = world.getSimTime();

  // 1. V2X（adas_pro）鳴笛車輛提前掃描前方 6 格路徑，對最多 2 個未停電幹道路口發出 EVP 綠波請求
  let evpEngaged = 0;
  if (emergency && safetyTier === 'adas_pro') {
    let locked = 0;
    const lookMax = Math.min(6, u.path.length);
    for (let i = 0; i < lookMax && locked < 2; i++) {
      const p = u.path[i];
      if (p[2]) continue; // 高架層無平面紅綠燈
      const pk = p[0] * world.N + p[1];
      if (!junctionMask[pk] || isOutageAtCell(pk)) continue;
      const prevExp = evpActive.get(pk) || 0;
      evpActive.set(pk, Math.max(prevExp, now + 5.5));
      locked++;
      evpEngaged = 1;
    }
  }
  u.evp = evpEngaged;

  // 閃光號誌路口：幹道閃黃燈減速通過；支道閃紅燈須停車再開（鳴笛車減速確認後通過）
  if (!t[2] && tk >= 0 && tk < flashMask.length && flashMask[tk]) {
    const main = (flashMask[tk] === 1 ? 'ew' : 'ns') === travelAxis(u);
    if (main) {
      u.sigWait = 0;
      return emergency ? 1 : 0.85;
    }
    if (emergency) {
      u.sigWait = 1;
      return safetyTier === 'std' ? 0.7 : 0.8;
    }
    if (u._sigKey === tk) {
      u.sigWait = 0;
      return 1;
    }
    const dist = Math.hypot(t[0] - u.x, t[1] - u.y);
    if (dist <= 0.6 && dist >= 0.08) {
      const waited = (u._sigStopT || 0) + dt;
      if (waited < 1.5) {
        u._sigStopT = waited;
        u.sigWait = 2;
        return 0; // 停車再開
      }
      u._sigKey = tk;
      u._sigStopT = 0;
    }
    u.sigWait = 0;
    return 1;
  }

  // 高架道路或非號誌交會格：清除號誌等待狀態
  if (t[2] || tk < 0 || tk >= junctionMask.length || !junctionMask[tk]) {
    u.sigWait = 0;
    if (u._sigStopT) u._sigStopT = 0;
    if (u._sigKey !== undefined && u._sigKey !== tk) u._sigKey = undefined;
    return 1;
  }

  const axis = travelAxis(u);
  const dens = densityGrid[tk] || 0;
  const big = world.isBig(u.code);
  const outage = isOutageAtCell(tk);

  // 2. 停電區號誌全暗（outage）：EVP 無法控制停電控制器，無論是否鳴笛皆須大幅警戒減速
  if (outage) {
    let mul: number;
    if (emergency) {
      mul = safetyTier === 'adas_pro' ? 0.54 : safetyTier === 'adas' ? 0.44 : 0.34;
      if (dens >= 0.52) {
        mul *= big ? 0.68 : 0.76;
        u.sigWait = 2;
      } else {
        u.sigWait = 1;
      }
      if (u.inc != null && world.onSignalRadio && (u._sigRepAt === undefined || now - u._sigRepAt >= 65)) {
        u._sigRepAt = now;
        world.onSignalRadio(u, tk, 'outage');
      }
    } else {
      mul = dens >= 0.52 ? 0.32 : 0.44;
      u.sigWait = 1;
    }
    return Math.max(0.22, mul);
  }

  // 3. 正常供電號誌路口
  const evpUntil = evpActive.get(tk);
  const evpHere = (evpUntil !== undefined && evpUntil > now) || Boolean(emergency && stationNearMask[tk]);
  const rawState = trafficSignalState(tk, axis, now);

  if (!emergency) {
    // 返隊與公務車（未鳴笛）：依真實燈號於停止線停等紅燈
    if (u._sigKey === tk) {
      u.sigWait = 0;
      u._sigStopT = 0;
      return 1;
    }
    const dist = Math.hypot(t[0] - u.x, t[1] - u.y);
    if (rawState === 'red') {
      if (dist > 0.78) {
        // 尚在接近停止線途中，待靠近停止線時再決定停等或放行
        u.sigWait = 0;
        return 1;
      }
      if (dist >= 0.08) {
        const waited = (u._sigStopT || 0) + dt;
        if (waited < SIGNAL_HALF + 1.5) {
          u._sigStopT = waited;
          u.sigWait = 2;
          return 0; // 正常停等紅燈
        }
      }
    }
    // 綠燈、已越過停止線或逾時保護：放行並記錄已通過此路口
    u._sigKey = tk;
    u._sigStopT = 0;
    u.sigWait = 0;
    return 1;
  }

  // 4. 鳴笛緊急車輛（go / tx / hosp）；警方交管區內路口由員警指揮放行，視同綠燈
  if (evpHere || rawState === 'green' || policeCorridor(u) >= 0.5) {
    // 綠燈或 V2X 優先綠波：幾乎無號誌減速，僅極高飽和度（車陣佔滿路口）有輕微讓道延滯
    if (dens >= 0.76) {
      u.sigWait = evpHere ? 0 : 1;
      return evpHere ? 0.86 : 0.74;
    }
    u.sigWait = 0;
    u._sigKey = tk;
    return 1;
  }

  // 鳴笛闖紅燈：路口減速確認（AEB 環景具更佳橫向偵測）＋ 車陣卡線（紅燈停等車列佔住車道）
  let mul = safetyTier === 'adas' ? 0.58 : 0.48;
  if (dens >= 0.44) {
    const qNorm = Math.min(1, (dens - 0.44) / 0.48);
    const queueFactor = 1 - qNorm * (big ? 0.52 : 0.4);
    mul *= queueFactor;
    u.sigWait = 2; // 車陣卡線受阻
  } else {
    u.sigWait = 1; // 路口減速確認橫向來車
  }
  return Math.max(0.24, mul);
}
