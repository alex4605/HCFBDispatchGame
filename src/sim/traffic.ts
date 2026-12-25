// 戰略模式宏觀／中觀背景路況與路口號誌模擬引擎：
// 包含潮汐通勤波（進城／出城／商務貨運）、土地利用與設施負荷（港區／工業區／醫院／交流道／橋梁）、
// 沿路網 BFS 蔓延之事故回堵衝擊波、塞車遲滯消散、BPR 體積延滯降速曲線、受限 A* 避塞改道，
// 以及中觀幹道路口號誌週期、V2X 緊急優先綠波（EVP）、鳴笛闖紅燈減速確認／車陣卡線與停電全暗路口風險。

import { POL_ST } from '../data/support-states';
import { sdayTrafficProfile } from './traffic-sday';
import { buildFlashSignals, SIGNAL_CYCLE } from './traffic-signal';
import { applyRoadSpillback } from './traffic-spill';
import type { TrafficJam, TrafficPhaseInfo, TrafficUnitLike, TrafficWorldAdapter } from './traffic-types';

export type * from './traffic-types';
// 拆到其他檔案的部分，這裡統一匯出
export {
  trafficFlashMain,
  trafficFlashNodes,
  trafficSignalLamp,
  trafficSignalNodes,
  trafficSignalState,
  trafficStepSignal,
} from './traffic-signal';
export { trafficCrashFactor, trafficTryReroute } from './traffic-route';
export { trafficHudSummary, trafficSnapshot, trafficDrawMap } from './traffic-hud';

const DEFAULT_DAY_LEN = 360;
export const DIRS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

const JAM_TEMPLATES: ReadonlyArray<{
  kind: 'rush' | 'work' | 'signal' | 'freight';
  label: string;
  sev: number;
  hops: number;
}> = [
  { kind: 'rush', label: '尖峰回堵', sev: 0.64, hops: 7 },
  { kind: 'work', label: '施工縮減', sev: 0.72, hops: 5 },
  { kind: 'signal', label: '號誌壅塞', sev: 0.6, hops: 6 },
  { kind: 'freight', label: '貨運車流', sev: 0.58, hops: 6 },
];

export let world: TrafficWorldAdapter | null = null;
let trfSeed = 1;
export let densityGrid = new Float32Array(0);
let targetGrid = new Float32Array(0);
let scratchGrid = new Float32Array(0);
let baseGrid = new Float32Array(0);
let capacityGrid = new Float32Array(0);
let tideInGrid = new Float32Array(0);
let tideOutGrid = new Float32Array(0);
let freightGrid = new Float32Array(0);
let facilityGrid = new Float32Array(0);
export let junctionMask = new Uint8Array(0);
export let signalOffsetGrid = new Uint8Array(0);
export let stationNearMask = new Uint8Array(0);

let roadCells: number[] = [];
let busyNodes: number[] = [];
let freightNodes: number[] = [];
let bridgeRampNodes: number[] = [];
export let signalNodes: number[] = [];
export let jams: TrafficJam[] = [];
// 警方交通管制：案件 id → 管制範圍與程度（0～1，到場後隨時間提高）
let incidentCtrl = new Map<number, { x: number; y: number; r: number; ctrl: number }>();
let incidentBuildup = new Map<number, { buildup: number; x: number; y: number; sev: number; hops: number }>();
export let evpActive = new Map<number, number>(); // junctionKey -> expiry simTime
let nextJamId = 1;
let gridTimer = 0;
let jamSpawnTimer = 14;
export let mapTrafficOnState = false;
export let cityAvgDensity = 0.25;
export let congestedRatio = 0;

// 專用確定性亂數產生器（不干擾主模擬 rng() 序列，且同種子完全重現）
function trfRng(): number {
  trfSeed = (trfSeed + 0x6d2b79f5) | 0;
  let t = Math.imul(trfSeed ^ (trfSeed >>> 15), 1 | trfSeed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function getMapTrafficOn(): boolean {
  return mapTrafficOnState;
}

export function setMapTrafficOn(v: boolean): void {
  mapTrafficOnState = Boolean(v);
}

export function toggleMapTrafficOn(): boolean {
  mapTrafficOnState = !mapTrafficOnState;
  return mapTrafficOnState;
}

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

export function registerTrafficWorld(adapter: TrafficWorldAdapter): void {
  world = adapter;
  trafficReset();
}

export function inCityCoord(x: number, y: number): boolean {
  if (!world) return false;
  const ox = world.getOX();
  const oy = world.getOY();
  return x >= ox && x < ox + world.CITY && y >= oy && y < oy + world.CITY;
}

function stampFacilityRadial(
  grid: Float32Array,
  N: number,
  cx: number,
  cy: number,
  radius: number,
  peak: number,
  RD: Uint8Array,
  HWL: Uint8Array,
): void {
  const r = Math.ceil(radius);
  const x0 = Math.max(0, cx - r);
  const x1 = Math.min(N - 1, cx + r);
  const y0 = Math.max(0, cy - r);
  const y1 = Math.min(N - 1, cy + r);
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      const k = x * N + y;
      if (!RD[k] && !HWL[k]) continue;
      const d = Math.hypot(x - cx, y - cy);
      if (d > radius) continue;
      const val = peak * (1 - d / (radius + 0.6));
      if (val > grid[k]) grid[k] = val;
    }
  }
}

export function trafficReset(): void {
  if (!world) return;
  const { N, RD, HWL, TR, RG } = world;
  const NN = N * N;
  trfSeed = ((world.getSeed() || 1) ^ 0x54524146) >>> 0 || 1;
  densityGrid = new Float32Array(NN);
  targetGrid = new Float32Array(NN);
  scratchGrid = new Float32Array(NN);
  baseGrid = new Float32Array(NN);
  capacityGrid = new Float32Array(NN);
  tideInGrid = new Float32Array(NN);
  tideOutGrid = new Float32Array(NN);
  freightGrid = new Float32Array(NN);
  facilityGrid = new Float32Array(NN);
  junctionMask = new Uint8Array(NN);
  signalOffsetGrid = new Uint8Array(NN);
  stationNearMask = new Uint8Array(NN);

  roadCells = [];
  busyNodes = [];
  freightNodes = [];
  bridgeRampNodes = [];
  signalNodes = [];
  jams = [];
  incidentBuildup = new Map();
  incidentCtrl = new Map();
  evpActive = new Map();
  nextJamId = 1;
  gridTimer = 0;
  jamSpawnTimer = 14;

  const rcSet = new Set(world.getRC());
  const rrSet = new Set(world.getRR());
  const ox = world.getOX();
  const oy = world.getOY();
  const cx = ox + world.CITY * 0.5;
  const cy = oy + world.CITY * 0.5;
  const maxCityR = world.CITY * 0.55;

  // 標記醫療院所周邊道路與消防分隊出車口優先區域
  const hosps = world.getHospitals ? world.getHospitals() : [];
  for (const h of hosps) {
    if (h.p) stampFacilityRadial(facilityGrid, N, h.p[0], h.p[1], 3.5, 0.22, RD, HWL);
  }
  const stations = world.getStations ? world.getStations() : [];
  for (const s of stations) {
    if (!s.p) continue;
    const sx = s.p[0];
    const sy = s.p[1];
    for (let dx = -2; dx <= 2; dx++) {
      for (let dy = -2; dy <= 2; dy++) {
        const nx = sx + dx;
        const ny = sy + dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        if (Math.abs(dx) + Math.abs(dy) <= 2) {
          stationNearMask[nx * N + ny] = 1;
        }
      }
    }
  }

  for (let x = 0; x < N; x++) {
    for (let y = 0; y < N; y++) {
      const k = x * N + y;
      const r = RD[k];
      if (!r && !HWL[k]) continue;

      const downtown = inCityCoord(x, y);
      const distNorm = downtown ? Math.min(1, Math.hypot(x - cx, y - cy) / maxCityR) : 1;
      const centerWeight = downtown ? 1.16 - distNorm * 0.34 : 0.44;

      let roadBias = 0.34;
      let cap = 1.0;
      if (r === 3) {
        roadBias = 1.06; // 主幹道
        cap = 1.12;
      } else if (r === 7) {
        roadBias = 1.16; // 交流道匝道（匯流瓶頸）
        cap = 0.84;
      } else if (r === 6) {
        roadBias = 1.04; // 橋梁瓶頸
        cap = 0.88;
      } else if (r === 4 || HWL[k]) {
        roadBias = 0.9; // 國道／快速道路
        cap = 1.28;
      } else if (r === 2) {
        roadBias = 0.72; // 一般道路
        cap = 0.96;
      } else if (r === 1) {
        roadBias = 0.28; // 巷弄
        cap = 0.72;
      } else if (r === 5) {
        roadBias = 0.16; // 山區產業道路
        cap = 0.7;
      }

      // 參照真實道路分級（省道／快速道路／地下道等）微調負荷與容量
      const rg = RG ? RG[k] : 0;
      if (rg === 4) {
        roadBias *= 1.06;
        cap *= 1.1; // 快速道路
      } else if (rg === 5) {
        cap *= 0.88; // 地下道容易回堵
      } else if (rg === 6) {
        roadBias *= 1.05; // 省道幹道
      }

      const onArterial = rcSet.has(x) || rrSet.has(y);
      // 號誌只設在真正的路口：幹道格線交會處，且實際有三向以上道路相接（分隔島擋住的並排路不算），
      // 避免幹道格線偏移或斷開時號誌落在半路直線、轉角或路底
      let deg = 0;
      if (r && r !== 4)
        for (let d = 0; d < 4; d++) {
          const nx = x + DIRS[d][0];
          const ny = y + DIRS[d][1];
          if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
          const nc = RD[nx * N + ny];
          if (!nc || nc === 4 || !world.linkOK(r, nc)) continue;
          if (world.medianCut && world.medianCut(k, d)) continue;
          deg++;
        }
      const isJunction = rcSet.has(x) && rrSet.has(y) && deg >= 3;
      if (isJunction && (r === 3 || r === 2 || r === 7)) {
        junctionMask[k] = 1;
        // 幹線綠波相位遞進（依座標決定性錯開相位，形成真實市區幹道連鎖號誌）
        signalOffsetGrid[k] = (x * 3 + y * 5) % SIGNAL_CYCLE;
        signalNodes.push(k);
        cap *= 0.9; // 號誌交會路口為結構性瓶頸
      }
      const jMul = isJunction ? 1.22 : onArterial ? 1.08 : 1;

      baseGrid[k] = Math.min(1.38, roadBias * centerWeight * jMul);
      capacityGrid[k] = cap;

      // 潮汐權重：早尖峰進城（外環／橋梁／匝道／市區外緣幹道）vs. 晚尖峰出城（市中心／交會口／匝道）
      const ringFactor = downtown ? Math.max(0, 1 - Math.abs(distNorm - 0.68) * 1.9) : 0.45;
      const coreFactor = downtown ? Math.max(0, 1 - distNorm * 1.15) : 0.12;
      const isBridgeOrRamp = r === 6 || r === 7;
      tideInGrid[k] =
        (isBridgeOrRamp ? 0.28 : 0) + (onArterial || r === 3 || r === 4 ? 0.18 * ringFactor : 0.05 * ringFactor);
      tideOutGrid[k] = (isBridgeOrRamp ? 0.26 : 0) + (isJunction ? 0.14 : 0) + (downtown ? 0.22 * coreFactor : 0.04);

      // 貨運與工業／港區車流場（掃描周圍 2 格是否鄰近港區 TR=3 或工業區 TR=4）
      let nearFreight = false;
      for (let dx = -2; dx <= 2 && !nearFreight; dx++) {
        for (let dy = -2; dy <= 2; dy++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
          const tr = TR[nx * N + ny];
          if (tr === 3 || tr === 4) {
            nearFreight = true;
            break;
          }
        }
      }
      if (nearFreight) {
        freightGrid[k] = r === 3 || r === 4 || r === 7 ? 0.24 : 0.15;
      } else if (r === 4 || r === 7) {
        freightGrid[k] = 0.09;
      }

      if (r === 2 || r === 3 || r === 4 || r === 6 || r === 7 || HWL[k]) {
        roadCells.push(k);
        if (downtown && (r === 3 || r === 6 || r === 7 || isJunction)) {
          busyNodes.push(k);
        }
        if (nearFreight && (r === 3 || r === 4 || r === 7)) {
          freightNodes.push(k);
        }
        if (isBridgeOrRamp) {
          bridgeRampNodes.push(k);
        }
      }
    }
  }

  buildFlashSignals();
  trafficRebuildGrid(true);
}

// 道路等級排序（判斷閃光號誌的幹道方向）：主幹道＞省道橋梁＞一般道路＞產業道路＞巷弄
function spawnDynamicJam(): void {
  if (!world || !busyNodes.length) return;
  const phase = trafficPhase();
  const sdayK = world.getSdayKind();
  const sdayLv = world.getSdayLevel ? world.getSdayLevel() : 0;
  const prof = sdayTrafficProfile(sdayK, sdayLv);
  if (prof && prof.maxJams <= 0) return;
  const maxJams = prof
    ? prof.maxJams
    : phase.id === 'evening_rush'
      ? 3
      : phase.id === 'morning_rush' || phase.id === 'midday'
        ? 2
        : 1;
  const nonIncJams = jams.filter((j) => j.kind !== 'incident' && j.kind !== 'clearing');
  if (nonIncJams.length >= maxJams) return;

  const { N } = world;
  // 依時段與特殊日挑選具代表性的瓶頸樣本池
  let tplIdx = Math.floor(trfRng() * JAM_TEMPLATES.length);
  let pool = busyNodes;
  if (sdayK === 'outage') {
    tplIdx = 2; // 號誌壅塞
  } else if (sdayK === 'quake' && bridgeRampNodes.length && trfRng() < 0.6) {
    tplIdx = 1; // 橋梁／匝道檢修縮減
    pool = bridgeRampNodes;
  } else if (phase.id === 'midday' && freightNodes.length && trfRng() < 0.55) {
    tplIdx = 3; // 港區／工業區貨運車流
    pool = freightNodes;
  } else if (phase.id === 'night' || phase.id === 'dawn') {
    tplIdx = 1; // 夜間道路施工
  } else if (phase.id === 'morning_rush' && bridgeRampNodes.length && trfRng() < 0.5) {
    tplIdx = 0; // 進城橋梁／匝道尖峰回堵
    pool = bridgeRampNodes;
  }

  const tpl = JAM_TEMPLATES[tplIdx];
  for (let tries = 0; tries < 12; tries++) {
    const k = pool[Math.floor(trfRng() * pool.length)];
    const x = (k / N) | 0;
    const y = k % N;
    if (jams.some((j) => Math.hypot(j.x - x, j.y - y) < 11)) continue;
    const dur = 52 + trfRng() * 48;
    const sevBoost = phase.id === 'evening_rush' ? 0.12 : sdayK === 'outage' ? 0.14 : 0;
    jams.push({
      id: nextJamId++,
      x,
      y,
      hops: tpl.hops,
      radius: Math.max(3, Math.round(tpl.hops * 0.62)),
      severity: Math.min(0.86, tpl.sev + sevBoost),
      buildup: 0.55,
      ttl: dur,
      maxTtl: dur,
      kind: tpl.kind,
      label: sdayK === 'outage' && tpl.kind === 'signal' ? '停電號誌故障' : tpl.label,
    });
    return;
  }
}

/** 1-pass 路網飽和溢流擴散：當單一路段超過 0.66 飽和門檻時，溢流壓力會向鄰接道路回推 */
function runOverflowDiffusion(grid: Float32Array): void {
  if (!world) return;
  const { N, RD, HWL } = world;
  scratchGrid.set(grid);
  for (let i = 0; i < roadCells.length; i++) {
    const k = roadCells[i];
    const d = scratchGrid[k];
    if (d <= 0.66) continue;
    const spill = (d - 0.66) * 0.24;
    const cx = (k / N) | 0;
    const cy = k % N;
    const cc = RD[k];
    for (let dir = 0; dir < 4; dir++) {
      const nx = cx + DIRS[dir][0];
      const ny = cy + DIRS[dir][1];
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const nk = nx * N + ny;
      const nc = RD[nk];
      if (!nc && !HWL[nk]) continue;
      if (cc && nc && !world.linkOK(cc, nc)) continue;
      if (world.medianCut && world.medianCut(k, dir)) continue;
      const nextVal = Math.min(0.96, grid[nk] + spill);
      if (nextVal > grid[nk]) grid[nk] = nextVal;
    }
  }
}

export function trafficRebuildGrid(instant = true): void {
  if (!world || !densityGrid.length) return;
  const { N, RD } = world;
  const phase = trafficPhase();
  const sdayK = world.getSdayKind();
  const sdayLv = world.getSdayLevel ? world.getSdayLevel() : 0;
  const prof = sdayTrafficProfile(sdayK, sdayLv);

  // 天候／特殊日對道路有效容量、車流需求倍率與基礎干擾之影響（平時 prof 為 null，與既有運算完全一致）
  const capWeatherMul = prof ? prof.capMul : 1.0;
  const baseWeatherAdd = prof ? prof.baseAdd : 0;
  const minFloor = prof ? prof.minFloor : 0.05;

  const isDaytime = phase.id === 'morning_rush' || phase.id === 'midday' || phase.id === 'evening_rush';
  // 逐格迴圈裡不變的條件先算好
  const freight = phase.tide === 'freight';
  const tideGrid = phase.tide === 'inbound' ? tideInGrid : phase.tide === 'outbound' ? tideOutGrid : null;
  const outage = sdayK === 'outage';
  const quake = sdayK === 'quake';

  for (let i = 0; i < roadCells.length; i++) {
    const k = roadCells[i];
    let demand = phase.base * baseGrid[k];
    if (tideGrid) demand += tideGrid[k];
    else if (freight) demand += freightGrid[k] + facilityGrid[k] * 0.85;
    else demand += freightGrid[k] * 0.25;

    if (isDaytime && !freight) {
      demand += facilityGrid[k] * 0.5;
    }

    if (prof) {
      demand *= prof.demandMul;
    }

    // 特殊日結構性瓶頸：停電重創號誌交會口、地震影響橋梁與匝道
    if (outage && junctionMask[k]) demand += 0.3;
    if (quake && (RD[k] === 6 || RD[k] === 7)) demand += 0.26;

    const effCap = Math.max(0.45, (capacityGrid[k] || 1) * capWeatherMul);
    const vc = demand / effCap;
    // 非線性飽和映射（低負荷接近線性，接近容量 0.7+ 時加速爬升）
    const nonlinear = vc <= 0.55 ? vc : 0.55 + Math.pow(vc - 0.55, 0.88) * 0.92;
    targetGrid[k] = Math.min(0.95, Math.max(minFloor, nonlinear + baseWeatherAdd));
  }

  // 統計各案件現場集結車輛數（無警力交管時，過多救災車會微幅擠壓路權）
  const onSceneCount = new Map<number, number>();
  const units = world.getUnits ? world.getUnits() : [];
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    if (u.inc != null && u.st === 'work') {
      onSceneCount.set(u.inc, (onSceneCount.get(u.inc) || 0) + 1);
    }
  }

  // 同步事故回堵，並將剛結案之重大回堵轉為漸進消散尾流（clearing）
  jams = jams.filter((j) => j.kind !== 'incident');
  incidentCtrl.clear();
  const nowT = world.getSimTime();
  const activeIncIds = new Set<number>();
  const incs = world.getIncidents();
  for (const inc of incs) {
    if (inc.wf) continue;
    const ax = inc.ax;
    const ay = inc.ay;
    if (ax < 0 || ay < 0 || ax >= N || ay >= N) continue;
    const isRoadInc =
      inc.k === 'rtc' ||
      inc.k === 'hiway' ||
      inc.k === 'pileup' ||
      inc.k === 'buscrash' ||
      inc.k === 'carfire' ||
      inc.k === 'truckfire' ||
      inc.k === 'tanker';
    const lvl = Number(inc.pm?.lvl || 0);
    // 警方到場後逐步建立交通管制：初到場先疏導（約緩解兩成），約 90 秒後完成管制、開設緊急車道（緩解六成）
    const ctrl = inc.pol >= POL_ST.here ? Math.min(1, 0.35 + (Math.max(0, nowT - (inc.polAt ?? nowT)) / 90) * 0.65) : 0;
    if (!isRoadInc && lvl < 2) {
      if (ctrl > 0) incidentCtrl.set(inc.id, { x: ax, y: ay, r: 6 + Math.round(8 * ctrl), ctrl }); // 管制範圍隨部署擴大至聯外道路
      continue;
    }

    activeIncIds.add(inc.id);
    const prevRec = incidentBuildup.get(inc.id);
    const buildup = prevRec ? Math.min(1, prevRec.buildup + (instant ? 0 : 0.08)) : 0.76;

    const polFactor = 1 - 0.6 * ctrl;
    const stagedN = onSceneCount.get(inc.id) || 0;
    const crowdAdd = inc.pol >= POL_ST.here ? 0 : Math.min(0.14, Math.max(0, stagedN - 3) * 0.035);
    // 車禍道路場面封路越多、回堵越長（戰術道路模型寫入 inc.rdq）
    const rdq = isRoadInc ? Math.max(0, Math.min(1, Number(inc.rdq) || 0)) : 0;
    const sev = Math.min(0.9, ((isRoadInc ? 0.76 : 0.48 + lvl * 0.08) + crowdAdd) * polFactor * (1 + 0.35 * rdq));
    const hops = (isRoadInc ? 8 - Math.round(3 * ctrl) : 6 - Math.round(2 * ctrl)) + Math.round(3 * rdq);
    if (ctrl > 0) incidentCtrl.set(inc.id, { x: ax, y: ay, r: hops + 2 + Math.round(6 * ctrl), ctrl });
    incidentBuildup.set(inc.id, { buildup, x: ax, y: ay, sev, hops });

    jams.push({
      id: -inc.id,
      x: ax,
      y: ay,
      hops,
      radius: Math.max(3, hops * 0.58),
      severity: sev,
      buildup,
      ttl: 99,
      maxTtl: 99,
      kind: 'incident',
      label: ctrl >= 0.9 ? '警方交管' : ctrl > 0 ? '警力疏導' : '事故回堵',
      incId: inc.id,
    });
  }

  // 已結案的事故回堵：轉為短暫的「車潮消散」餘波（instant 重建時直接清除）
  for (const [incId, rec] of incidentBuildup) {
    if (!activeIncIds.has(incId)) {
      incidentBuildup.delete(incId);
      if (!instant && rec.sev >= 0.42) {
        const dur = 18;
        jams.push({
          id: nextJamId++,
          x: rec.x,
          y: rec.y,
          hops: Math.max(3, Math.round(rec.hops * 0.7)),
          radius: Math.max(2.5, rec.hops * 0.42),
          severity: rec.sev * 0.65,
          buildup: 1,
          ttl: dur,
          maxTtl: dur,
          kind: 'clearing',
          label: '車潮消散',
        });
      }
    }
  }

  // 將所有回堵熱點沿路網 BFS 疊加至 targetGrid
  for (const jam of jams) {
    applyRoadSpillback(targetGrid, jam);
  }

  // 1-pass 飽和溢流擴散
  runOverflowDiffusion(targetGrid);

  // 套用至實際 densityGrid（instant 模式直接對齊；週期推演採非對稱遲滯平滑）
  let sum = 0;
  let congested = 0;
  const cnt = roadCells.length;
  for (let i = 0; i < cnt; i++) {
    const k = roadCells[i];
    const tgt = targetGrid[k];
    let cur: number;
    if (instant) {
      cur = tgt;
    } else {
      const prev = densityGrid[k];
      const alpha = tgt >= prev ? 0.56 : 0.3; // 壅塞累積快、消散慢（遲滯效應）
      cur = prev + (tgt - prev) * alpha;
    }
    densityGrid[k] = cur;
    sum += cur;
    if (cur >= 0.55) congested++;
  }

  cityAvgDensity = cnt ? sum / cnt : phase.base;
  congestedRatio = cnt ? congested / cnt : 0;
}

export function trafficDensityXY(x: number, y: number): number {
  if (!world) return 0;
  const rx = Math.round(x);
  const ry = Math.round(y);
  if (rx < 0 || ry < 0 || rx >= world.N || ry >= world.N) return 0;
  return densityGrid[rx * world.N + ry];
}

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

export function trafficStep(dt: number): void {
  if (!world || !densityGrid.length) return;

  // 1. 動態壅塞與消散尾流計時更新（強颱／演習淨空時，既有日常瓶頸加速消散）
  const stepProf = sdayTrafficProfile(world.getSdayKind(), world.getSdayLevel ? world.getSdayLevel() : 0);
  const jamClearMul = stepProf ? stepProf.clearRate : 1;
  for (let i = jams.length - 1; i >= 0; i--) {
    const j = jams[i];
    if (j.kind === 'incident') continue;
    j.ttl -= j.kind === 'clearing' ? dt : dt * jamClearMul;
    if (j.kind === 'clearing') {
      j.buildup = Math.max(0, j.ttl / Math.max(1, j.maxTtl));
    } else {
      // 動態瓶頸具「前段累積、尾段疏解」包絡線
      const age = j.maxTtl - j.ttl;
      if (age < 12) j.buildup = 0.55 + (age / 12) * 0.45;
      else if (j.ttl < 14) j.buildup = Math.max(0.2, j.ttl / 14);
      else j.buildup = 1.0;
    }
    if (j.ttl <= 0) jams.splice(i, 1);
  }

  jamSpawnTimer -= dt;
  if (jamSpawnTimer <= 0) {
    spawnDynamicJam();
    jamSpawnTimer = 24 + trfRng() * 22;
  }

  // 2. 清理逾期的 EVP 優先綠波鎖定
  if (evpActive.size) {
    const now = world.getSimTime();
    for (const [k, exp] of evpActive) {
      if (exp <= now) evpActive.delete(k);
    }
  }

  // 3. 週期推進路況模擬網格（非對稱遲滯 + 路網溢流擴散）
  gridTimer -= dt;
  if (gridTimer <= 0) {
    trafficRebuildGrid(false);
    gridTimer = 0.9;
  }
}
