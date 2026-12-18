// 戰略模式宏觀／中觀背景路況與路口號誌模擬引擎：
// 包含潮汐通勤波（進城／出城／商務貨運）、土地利用與設施負荷（港區／工業區／醫院／交流道／橋梁）、
// 沿路網 BFS 蔓延之事故回堵衝擊波、塞車遲滯消散、BPR 體積延滯降速曲線、受限 A* 避塞改道，
// 以及中觀幹道路口號誌週期、V2X 緊急優先綠波（EVP）、鳴笛闖紅燈減速確認／車陣卡線與停電全暗路口風險。

export type TrafficTide = 'inbound' | 'outbound' | 'freight' | 'balanced';
export type TrafficSignalAxis = 'ew' | 'ns';
export type TrafficSignalState = 'green' | 'red' | 'outage' | 'none';

export interface TrafficPhaseInfo {
  id: 'dawn' | 'morning_rush' | 'midday' | 'evening_rush' | 'night' | 'pre_dawn';
  label: string;
  base: number;
  color: string;
  tide: TrafficTide;
  tideLabel: string;
}

export interface TrafficJam {
  id: number;
  x: number;
  y: number;
  hops: number;
  radius: number;
  severity: number; // 0.20 ~ 0.90
  buildup: number; // 0.35 ~ 1.0 漸進累積係數
  ttl: number;
  maxTtl: number;
  kind: 'rush' | 'work' | 'signal' | 'freight' | 'incident' | 'clearing';
  label: string;
  incId?: number;
}

export interface TrafficUnitLike {
  id: number;
  cs: string;
  code: string;
  x: number;
  y: number;
  st: string;
  inc: number | null;
  path: Array<[number, number] | [number, number, number]>;
  vstats?: { safetyTier?: string; speedMult?: number } | null;
  jam?: number;
  /** 路口號誌狀態（0 順行、1 鳴笛路口減速確認／停電警示、2 車陣卡線受阻／未鳴笛停等紅燈） */
  sigWait?: number;
  /** 是否正觸發 V2X 緊急優先綠波（EVP） */
  evp?: number;
  _rerouteAt?: number;
  _jamRepAt?: number;
  _sigStopT?: number;
  _sigKey?: number;
  _sigRepAt?: number;
}

export interface TrafficIncidentLike {
  id: number;
  k: string;
  ax: number;
  ay: number;
  pol: number;
  polAt?: number;
  pm?: { lvl?: number; [k: string]: unknown };
  wf?: unknown;
  /** 車禍道路場面的上游回堵比例（0～1，只有開戰術道路配置時才有） */
  rdq?: number;
}

export interface TrafficFacilityLike {
  p?: readonly [number, number] | null;
  cells?: ReadonlyArray<readonly [number, number]>;
}

export interface TrafficWorldAdapter {
  N: number;
  CITY: number;
  dayLen?: number;
  getOX: () => number;
  getOY: () => number;
  RD: Uint8Array;
  HWL: Uint8Array;
  TR: Uint8Array;
  RG?: Uint8Array;
  MULT: readonly number[];
  getRC: () => readonly number[];
  getRR: () => readonly number[];
  getIncidents: () => readonly TrafficIncidentLike[];
  getHospitals?: () => readonly TrafficFacilityLike[];
  getStations?: () => readonly TrafficFacilityLike[];
  getUnits?: () => readonly TrafficUnitLike[];
  getSdayKind: () => string | null;
  getSdayLevel?: () => number;
  isOutageAt?: (x: number, y: number) => boolean;
  getSimTime: () => number;
  getSeed: () => number;
  modeOf: (code: string) => number;
  isBig: (code: string) => boolean;
  canEnter: (c: number, mode: number) => boolean;
  linkOK: (a: number, b: number) => boolean;
  /** 該格往 DIRS[d] 方向是否被分隔島擋住（地面平行並排道路） */
  medianCut?: (k: number, d: number) => boolean;
  onJamRadio?: (u: TrafficUnitLike, tk: number, jamLv: number, dens: number) => void;
  onRerouteRadio?: (u: TrafficUnitLike, savedPct: number) => void;
  onSignalRadio?: (u: TrafficUnitLike, tk: number, kind: 'outage' | 'queue') => void;
}

const DEFAULT_DAY_LEN = 360;
const SIGNAL_CYCLE = 24; // 幹道號誌週期（秒）：0~10.5 東西綠、10.5~12 清道、12~22.5 南北綠、22.5~24 清道
const SIGNAL_GREEN = 10.5;
const SIGNAL_HALF = 12;

const DIRS: ReadonlyArray<readonly [number, number]> = [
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

let world: TrafficWorldAdapter | null = null;
let trfSeed = 1;
let densityGrid = new Float32Array(0);
let targetGrid = new Float32Array(0);
let scratchGrid = new Float32Array(0);
let baseGrid = new Float32Array(0);
let capacityGrid = new Float32Array(0);
let tideInGrid = new Float32Array(0);
let tideOutGrid = new Float32Array(0);
let freightGrid = new Float32Array(0);
let facilityGrid = new Float32Array(0);
let junctionMask = new Uint8Array(0);
let signalOffsetGrid = new Uint8Array(0);
let stationNearMask = new Uint8Array(0);

let roadCells: number[] = [];
let busyNodes: number[] = [];
let freightNodes: number[] = [];
let bridgeRampNodes: number[] = [];
let signalNodes: number[] = [];
// 閃光號誌路口（鄉間與市區次要道路）：1＝東西向為幹道（東西閃黃、南北閃紅），2＝南北向為幹道
let flashMask = new Uint8Array(0);
let flashNodes: number[] = [];
let jams: TrafficJam[] = [];
// 警方交通管制：案件 id → 管制範圍與程度（0～1，到場後隨時間提高）
let incidentCtrl = new Map<number, { x: number; y: number; r: number; ctrl: number }>();
let incidentBuildup = new Map<number, { buildup: number; x: number; y: number; sev: number; hops: number }>();
let evpActive = new Map<number, number>(); // junctionKey -> expiry simTime
let nextJamId = 1;
let gridTimer = 0;
let jamSpawnTimer = 14;
let mapTrafficOnState = false;
let cityAvgDensity = 0.25;
let congestedRatio = 0;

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
      base: 0.43 + 0.27 * wave,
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
      base: 0.47 + 0.32 * wave,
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

function inCityCoord(x: number, y: number): boolean {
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
  flashMask = new Uint8Array(NN);
  flashNodes = [];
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
function buildFlashSignals(): void {
  if (!world) return;
  const { N, RD, HWL } = world;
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

/** 沿真實連通路網（BFS）擴散壅塞回堵衝擊波，避免跨河或跨街區不合理穿透 */
function applyRoadSpillback(grid: Float32Array, jam: TrafficJam): void {
  if (!world) return;
  const { N, RD, HWL } = world;
  const startK = jam.x * N + jam.y;
  if (startK < 0 || startK >= N * N) return;

  // 若定位格本身非道路，尋找最近 1 格鄰接道路作為衝擊波起點
  let seedK = RD[startK] || HWL[startK] ? startK : -1;
  if (seedK < 0) {
    for (let d = 0; d < 4; d++) {
      const nx = jam.x + DIRS[d][0];
      const ny = jam.y + DIRS[d][1];
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const nk = nx * N + ny;
      if (RD[nk] || HWL[nk]) {
        seedK = nk;
        break;
      }
    }
  }
  if (seedK < 0) return;

  const maxHops = Math.max(2, Math.round(jam.hops));
  const effSev = jam.severity * jam.buildup;
  const visited = new Map<number, number>();
  const queue: number[] = [seedK];
  visited.set(seedK, 0);

  let head = 0;
  while (head < queue.length) {
    const k = queue[head++];
    const dist = visited.get(k) || 0;
    const falloff = Math.pow(1 - dist / (maxHops + 1.4), 1.15);
    const r = RD[k];
    // 橋梁、匝道與主要號誌路口回堵放大
    const bottleMul = r === 7 ? 1.16 : r === 6 || junctionMask[k] ? 1.1 : 1.0;
    const add = effSev * falloff * bottleMul;
    grid[k] = Math.min(0.98, grid[k] + add);

    if (dist >= maxHops) continue;
    const cx = (k / N) | 0;
    const cy = k % N;
    const cc = RD[k];
    const onHw = Boolean(HWL[k] && !cc);

    for (let d = 0; d < 4; d++) {
      const nx = cx + DIRS[d][0];
      const ny = cy + DIRS[d][1];
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const nk = nx * N + ny;
      if (visited.has(nk)) continue;
      const nc = RD[nk];
      if (onHw) {
        if (!HWL[nk] && nc !== 4 && nc !== 7) continue;
      } else {
        if (!nc && !HWL[nk]) continue;
        if (cc && nc && !world.linkOK(cc, nc)) continue;
      }
      visited.set(nk, dist + 1);
      queue.push(nk);
    }
  }
}

interface SdayTrafficProfile {
  demandMul: number;
  capMul: number;
  baseAdd: number;
  minFloor: number;
  maxJams: number;
  clearRate: number;
  hudLabel: string;
  hudColor: string;
}

/** 依目前啟用中之特殊日類型與規模回傳背景車流調整曲線（平時回傳 null，確保正常日運算完全不變） */
function sdayTrafficProfile(sdayK: string | null, sdayLv: number): SdayTrafficProfile | null {
  if (!sdayK) return null;
  const sev = sdayLv >= 1;
  if (sdayK === 'typhoon') {
    // 颱風天：重大／強烈颱風多停班課避風雨、車流極為稀少；輕度颱風車流略減
    return sev
      ? {
          demandMul: 0.2,
          capMul: 0.82,
          baseAdd: 0,
          minFloor: 0.02,
          maxJams: 0,
          clearRate: 2.5,
          hudLabel: '強颱稀少',
          hudColor: '#38d39f',
        }
      : {
          demandMul: 0.62,
          capMul: 0.86,
          baseAdd: 0.03,
          minFloor: 0.04,
          maxJams: 1,
          clearRate: 1.5,
          hudLabel: '颱風減量',
          hudColor: '#60a8ff',
        };
  }
  if (sdayK === 'resilience') {
    // 城鎮韌性防空演習：街道管制淨空、車流大幅稀少
    return {
      demandMul: sev ? 0.22 : 0.36,
      capMul: 1.0,
      baseAdd: 0,
      minFloor: 0.02,
      maxJams: 0,
      clearRate: 3.0,
      hudLabel: sev ? '演習淨空' : '演習管制',
      hudColor: '#60a8ff',
    };
  }
  if (sdayK === 'rain') {
    // 超大豪雨民眾減少外出但低窪積水降速；一般大雨通勤壅塞緩行
    return sev
      ? {
          demandMul: 0.64,
          capMul: 0.78,
          baseAdd: 0.06,
          minFloor: 0.04,
          maxJams: 2,
          clearRate: 1.2,
          hudLabel: '豪雨減量',
          hudColor: '#f2b138',
        }
      : {
          demandMul: 1.08,
          capMul: 0.84,
          baseAdd: 0.08,
          minFloor: 0.05,
          maxJams: 3,
          clearRate: 1.0,
          hudLabel: '雨天緩行',
          hudColor: '#f2b138',
        };
  }
  if (sdayK === 'quake') {
    // 強震後多數市民離路避災，但橋梁／匝道與災點周邊仍易壅塞
    return sev
      ? {
          demandMul: 0.5,
          capMul: 0.76,
          baseAdd: 0.04,
          minFloor: 0.03,
          maxJams: 3,
          clearRate: 1.3,
          hudLabel: '震後避災',
          hudColor: '#f2b138',
        }
      : {
          demandMul: 0.84,
          capMul: 0.84,
          baseAdd: 0.08,
          minFloor: 0.05,
          maxJams: 3,
          clearRate: 1.0,
          hudLabel: '震後警戒',
          hudColor: '#f2b138',
        };
  }
  if (sdayK === 'outage') {
    return {
      demandMul: sev ? 1.05 : 1.0,
      capMul: sev ? 0.88 : 0.94,
      baseAdd: sev ? 0.18 : 0.14,
      minFloor: 0.05,
      maxJams: 4,
      clearRate: 1.0,
      hudLabel: '號誌停電',
      hudColor: '#f05a54',
    };
  }
  if (sdayK === 'wildfire') {
    return {
      demandMul: sev ? 0.86 : 0.94,
      capMul: sev ? 0.96 : 1.0,
      baseAdd: sev ? 0.02 : 0,
      minFloor: 0.04,
      maxJams: 2,
      clearRate: 1.0,
      hudLabel: sev ? '山火警戒' : '',
      hudColor: sev ? '#f2b138' : '',
    };
  }
  return null;
}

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

  for (let i = 0; i < roadCells.length; i++) {
    const k = roadCells[i];
    let demand = phase.base * baseGrid[k];
    if (phase.tide === 'inbound') demand += tideInGrid[k];
    else if (phase.tide === 'outbound') demand += tideOutGrid[k];
    else if (phase.tide === 'freight') demand += freightGrid[k] + facilityGrid[k] * 0.85;
    else demand += freightGrid[k] * 0.25;

    if (isDaytime && phase.tide !== 'freight') {
      demand += facilityGrid[k] * 0.5;
    }

    if (prof) {
      demand *= prof.demandMul;
    }

    // 特殊日結構性瓶頸：停電重創號誌交會口、地震影響橋梁與匝道
    if (sdayK === 'outage' && junctionMask[k]) demand += 0.3;
    if (sdayK === 'quake' && (RD[k] === 6 || RD[k] === 7)) demand += 0.26;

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
    if (u.inc != null && (u.st === 'on' || u.st === 'work' || u.st === 'stage')) {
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
    const ctrl = inc.pol >= 2 ? Math.min(1, 0.35 + (Math.max(0, nowT - (inc.polAt ?? nowT)) / 90) * 0.65) : 0;
    if (!isRoadInc && lvl < 2) {
      if (ctrl > 0) incidentCtrl.set(inc.id, { x: ax, y: ay, r: 6 + Math.round(8 * ctrl), ctrl }); // 管制範圍隨部署擴大至聯外道路
      continue;
    }

    activeIncIds.add(inc.id);
    const prevRec = incidentBuildup.get(inc.id);
    const buildup = prevRec ? Math.min(1, prevRec.buildup + (instant ? 0 : 0.08)) : 0.76;

    const polFactor = 1 - 0.6 * ctrl;
    const stagedN = onSceneCount.get(inc.id) || 0;
    const crowdAdd = inc.pol >= 2 ? 0 : Math.min(0.14, Math.max(0, stagedN - 3) * 0.035);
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

export function trafficDensityAt(k: number): number {
  if (k < 0 || k >= densityGrid.length) return 0;
  return densityGrid[k];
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
  const thresh = (emergency ? (big ? 0.34 : 0.4) : 0.22) + stnBonus;
  if (dens <= thresh) {
    u.jam = 0;
    return 1;
  }

  // BPR 風格非線性延滯：進入高負荷區後延滯迅速上升，重型車輛受限更明顯
  const norm = Math.min(1, (dens - thresh) / (1 - thresh));
  const alpha = emergency ? (big ? 2.15 : 1.55) : 2.3;
  let mul = 1 / (1 + alpha * Math.pow(norm, 1.45));

  // V2X 優先號誌／主動防撞系統可緩解部分路口回堵
  const st = u.vstats?.safetyTier;
  if (st === 'adas_pro') mul = mul + (1 - mul) * 0.28;
  else if (st === 'adas') mul = mul + (1 - mul) * 0.12;
  // 警方交管：管制區內民車停靠讓出緊急車道
  const corr = policeCorridor(u);
  if (corr > 0) mul = mul + (1 - mul) * corr * 0.8;

  mul = Math.max(0.3, Math.min(1, mul));
  u.jam = mul <= 0.62 ? 2 : mul <= 0.84 ? 1 : 0;

  // 僅於車陣完全停滯（極重度回堵 dens>=0.90 或卡死紅燈車陣動彈不得）時才以無線電向安民回報，一般車多緩行不佔用頻道
  const standstill = u.jam === 2 && (dens >= 0.9 || (u.sigWait === 2 && dens >= 0.78));
  if (emergency && u.inc != null && standstill && world.onJamRadio) {
    const now = world.getSimTime();
    if (u._jamRepAt === undefined || now - u._jamRepAt >= 90) {
      u._jamRepAt = now;
      world.onJamRadio(u, tk, u.jam, dens);
    }
  }
  return mul;
}

/** 鳴笛車駛向警方已管制的案件、且已進入管制範圍：回傳管制程度（0 表示不適用） */
function policeCorridor(u: TrafficUnitLike): number {
  if (u.inc == null || !(u.st === 'go' || u.st === 'tx' || u.st === 'hosp')) return 0;
  const rec = incidentCtrl.get(u.inc);
  if (!rec) return 0;
  return Math.hypot(u.x - rec.x, u.y - rec.y) <= rec.r ? rec.ctrl : 0;
}

function isOutageAtCell(k: number): boolean {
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

/** 路口號誌風險倍率（串接至 econStepCrash）：鳴笛闖紅燈與停電全暗路口風險上升，V2X EVP 綠波可完全抵消紅燈衝突 */
export function trafficCrashFactor(u: TrafficUnitLike): number {
  if (!world || !u || !u.path || !u.path.length) return 1;
  const mode = world.modeOf(u.code);
  if (mode === 2) return 1;
  const t = u.path[0];
  if (t[2]) return 1;
  const tk = t[0] * world.N + t[1];
  if (tk < 0 || tk >= junctionMask.length || !junctionMask[tk]) return 1;

  const emergency = u.st === 'go' || u.st === 'tx' || u.st === 'hosp';
  if (!emergency) {
    // 未鳴笛車輛於紅燈前完全靜止停等時不擲行駛車禍（停電全暗路口仍具警戒風險）
    if (isOutageAtCell(tk)) return 1.25;
    if (u.sigWait === 2) return 0;
    return 0.9;
  }
  const st = u.vstats?.safetyTier || 'std';
  if (isOutageAtCell(tk)) {
    return st === 'adas_pro' ? 1.05 : st === 'adas' ? 1.25 : 1.45;
  }
  if (u.evp) return 0.92; // V2X 優先綠波淨空橫向車流，降低路口側撞風險
  if (u.sigWait && u.sigWait >= 1) {
    return st === 'adas' ? 1.12 : 1.25; // 鳴笛闖紅燈具額外橫向衝突風險
  }
  return 1;
}

/** 遇嚴重塞車時，以二元最小堆積受限 A* 尋找低壅塞繞道；若有效時間縮短 ≥9% 則即時改道 */
export function trafficTryReroute(u: TrafficUnitLike): boolean {
  if (!world || !densityGrid.length) return false;
  if (u.st !== 'go' && u.st !== 'tx' && u.st !== 'hosp') return false;
  if (!u.path || u.path.length < 8) return false;
  const mode = world.modeOf(u.code);
  if (mode === 2) return false;

  const first = u.path[0];
  const goal = u.path[u.path.length - 1];
  // 位於高架國道分層（p[2] === 1）或目的地在高架層時不強制改走平面路，避免跨層瞬移
  if ((first && first[2]) || (goal && goal[2])) return false;

  const now = world.getSimTime();
  if (u._rerouteAt !== undefined && now - u._rerouteAt < 18) return false;
  u._rerouteAt = now;

  // 評估現行剩餘路徑的壅塞與號誌瓶頸加權成本
  const { N, RD, HWL, MULT } = world;
  const hasEvp = u.vstats?.safetyTier === 'adas_pro';
  const cellDelayPen = (k: number): number => {
    if (!junctionMask[k]) return 0;
    if (isOutageAtCell(k)) return 0.55;
    if (hasEvp) return 0.04;
    return (densityGrid[k] || 0) >= 0.45 ? 0.34 : 0.14;
  };
  const evalPathCost = (pts: ReadonlyArray<readonly number[]>): number => {
    let cost = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const k = p[0] * N + p[1];
      const c = p[2] ? 4 : RD[k] || (HWL[k] ? 4 : 2);
      const spd = Math.max(0.25, (MULT[c] || 1) * (1 - Math.max(0, (densityGrid[k] || 0) - 0.35) * 0.88));
      cost += 1 / spd + (p[2] ? 0 : cellDelayPen(k));
    }
    return cost;
  };

  const curCost = evalPathCost(u.path);
  const startX = Math.max(0, Math.min(N - 1, Math.round(u.x)));
  const startY = Math.max(0, Math.min(N - 1, Math.round(u.y)));
  const gx = goal[0];
  const gy = goal[1];

  // 若起點在無平面路的純高架格，略過改道
  const startK = startX * N + startY;
  const goalK = gx * N + gy;
  if (startK === goalK || !RD[startK] || !RD[goalK]) return false;

  // 以二元最小堆積加速局部視窗 A* 搜尋（最多擴展 2400 節點）
  const gScore = new Map<number, number>();
  const cameFrom = new Map<number, number>();
  const heap: Array<{ k: number; f: number; g: number }> = [];
  const pushHeap = (node: { k: number; f: number; g: number }): void => {
    heap.push(node);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p].f <= heap[i].f) break;
      const tmp = heap[p];
      heap[p] = heap[i];
      heap[i] = tmp;
      i = p;
    }
  };
  const popHeap = (): { k: number; f: number; g: number } => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      const len = heap.length;
      while (true) {
        const l = i * 2 + 1;
        const r = l + 1;
        let sm = i;
        if (l < len && heap[l].f < heap[sm].f) sm = l;
        if (r < len && heap[r].f < heap[sm].f) sm = r;
        if (sm === i) break;
        const tmp = heap[sm];
        heap[sm] = heap[i];
        heap[i] = tmp;
        i = sm;
      }
    }
    return top;
  };

  pushHeap({ k: startK, f: (Math.abs(gx - startX) + Math.abs(gy - startY)) / 2.4, g: 0 });
  gScore.set(startK, 0);

  const closed = new Set<number>();
  let expanded = 0;
  let found = false;

  while (heap.length && expanded < 2400) {
    const cur = popHeap();

    if (cur.k === goalK) {
      found = true;
      break;
    }
    if (closed.has(cur.k)) continue;
    closed.add(cur.k);
    expanded++;

    const cx = (cur.k / N) | 0;
    const cy = cur.k % N;
    const cc = RD[cur.k];

    for (let d = 0; d < 4; d++) {
      const nx = cx + DIRS[d][0];
      const ny = cy + DIRS[d][1];
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const nk = nx * N + ny;
      if (closed.has(nk)) continue;
      const nc = RD[nk];
      if (!world.canEnter(nc, mode) || !world.linkOK(cc, nc)) continue;
      if (world.medianCut && world.medianCut(cur.k, d)) continue;

      const dens = densityGrid[nk] || 0;
      const effSpd = Math.max(0.22, (MULT[nc] || 1) * (1 - Math.max(0, dens - 0.35) * 0.92));
      const ng = cur.g + 1 / effSpd + cellDelayPen(nk);
      const prev = gScore.get(nk);
      if (prev === undefined || ng < prev) {
        gScore.set(nk, ng);
        cameFrom.set(nk, cur.k);
        const h = (Math.abs(gx - nx) + Math.abs(gy - ny)) / 2.4;
        pushHeap({ k: nk, f: ng + h, g: ng });
      }
    }
  }

  if (!found) return false;
  const newPath: Array<[number, number]> = [];
  let trace = goalK;
  while (trace !== startK) {
    newPath.push([(trace / N) | 0, trace % N]);
    const p = cameFrom.get(trace);
    if (p === undefined) return false;
    trace = p;
  }
  newPath.reverse();
  if (!newPath.length) return false;

  const newCost = evalPathCost(newPath);
  // 有效成本縮短 ≥9% 即執行避塞改道（避免尖峰期因門檻過嚴而無法切換替代幹道）
  if (newCost >= curCost * 0.91) return false;

  u.path = newPath;
  const savedPct = Math.round(((curCost - newCost) / curCost) * 100);
  if (world.onRerouteRadio) world.onRerouteRadio(u, savedPct);
  return true;
}

/** 推進背景路況狀態：動態壅塞累積／消散、瓶頸生成與非對稱遲滯網格更新 */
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

export function trafficHudSummary(): {
  label: string;
  color: string;
  jamCount: number;
  avg: number;
  tide: string;
  congestedPct: number;
  evpCount: number;
  tooltip: string;
} {
  const phase = trafficPhase();
  const activeJams = jams.filter((j) => j.kind !== 'clearing');
  const jamCount = activeJams.length;
  const congestedPct = Math.round(congestedRatio * 100);
  const sdayK = world ? world.getSdayKind() : null;
  const sdayLv = world && world.getSdayLevel ? world.getSdayLevel() : 0;
  const prof = sdayTrafficProfile(sdayK, sdayLv);
  const now = world ? world.getSimTime() : 0;
  let evpCount = 0;
  for (const [, exp] of evpActive) if (exp > now) evpCount++;

  const heavy = cityAvgDensity >= 0.54 || congestedPct >= 36 || jamCount >= 3 || sdayK === 'outage';
  const baseLabel = prof && prof.hudLabel ? prof.hudLabel : phase.label;
  const label =
    sdayK === 'outage'
      ? `號誌停電·塞${jamCount}`
      : heavy
        ? `${baseLabel}·塞${jamCount}`
        : jamCount > 0
          ? `${baseLabel}·${jamCount}處回堵`
          : baseLabel;
  const color = heavy ? '#f05a54' : prof && prof.hudColor ? prof.hudColor : phase.color;
  const avgPct = Math.round(cityAvgDensity * 100);
  const sigNote =
    sdayK === 'outage'
      ? ' · 停電區號誌全暗（EVP 失效）'
      : evpCount > 0
        ? ` · V2X 優先綠波 ${evpCount} 處啟動中`
        : ` · 幹道號誌 ${signalNodes.length} 處`;
  const tooltip = `即時路況與號誌（點擊切換地圖路況圖層）｜${baseLabel}（${phase.tideLabel}）· 平均負荷 ${avgPct}% · 壅塞路段 ${congestedPct}% · 活躍瓶頸 ${jamCount} 處${sigNote}`;
  return { label, color, jamCount, avg: cityAvgDensity, tide: phase.tideLabel, congestedPct, evpCount, tooltip };
}

export function trafficSnapshot(): {
  phase: TrafficPhaseInfo;
  jams: ReadonlyArray<TrafficJam>;
  avgDensity: number;
  congestedRatio: number;
  tideLabel: string;
  overlayOn: boolean;
  signalCount: number;
  evpCount: number;
} {
  const phase = trafficPhase();
  const now = world ? world.getSimTime() : 0;
  let evpCount = 0;
  for (const [, exp] of evpActive) if (exp > now) evpCount++;
  return {
    phase,
    jams: jams.slice(),
    avgDensity: cityAvgDensity,
    congestedRatio,
    tideLabel: phase.tideLabel,
    overlayOn: mapTrafficOnState,
    signalCount: signalNodes.length,
    evpCount,
  };
}

/** 在戰略地圖畫布上繪製即時路況色帶（按「路況」按鈕開啟）、幹道路口號誌／EVP 綠波與壅塞熱點標記 */
export function trafficDrawMap(
  ctx: CanvasRenderingContext2D,
  c: number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
): void {
  if (!world || !densityGrid.length) return;
  const { N, RD, HWL } = world;
  ctx.save();

  // 1. 開啟「路況」圖層時，依道路等級與即時負荷繪製清晰的交通壅塞色帶
  if (mapTrafficOnState) {
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        const k = x * N + y;
        const r = RD[k];
        if (!r && !HWL[k]) continue;
        if (r === 1 || r === 5) continue;
        const d = densityGrid[k];
        if (d < 0.28) ctx.fillStyle = 'rgba(56, 211, 159, 0.24)';
        else if (d < 0.48) ctx.fillStyle = 'rgba(242, 177, 56, 0.36)';
        else if (d < 0.68) ctx.fillStyle = 'rgba(249, 115, 22, 0.50)';
        else ctx.fillStyle = 'rgba(240, 90, 84, 0.64)';

        // 幹道／橋梁／匝道／國道色帶略寬，一般道路保持精簡
        const isMain = r === 3 || r === 4 || r === 6 || r === 7 || Boolean(HWL[k]);
        const pad = Math.max(0.8, c * (isMain ? 0.16 : 0.26));
        const sz = Math.max(1.5, c - pad * 2);
        ctx.fillRect(x * c + pad, y * c + pad, sz, sz);
      }
    }
    // 路口紅綠燈僅於最放大圖層由 js/render/map-signals.js 繪製，中低倍率僅顯示車流色帶與回堵熱點
  }

  // 2. 壅塞熱點標示（開啟路況圖層時顯示全部熱點與嚴重度；未開時只顯示重大事故回堵警示環）
  for (let i = 0; i < jams.length; i++) {
    const jam = jams[i];
    if (jam.x < x0 - 6 || jam.x > x1 + 6 || jam.y < y0 - 6 || jam.y > y1 + 6) continue;
    const effSev = jam.severity * jam.buildup;
    if (!mapTrafficOnState && (jam.kind !== 'incident' || effSev < 0.55)) continue;
    const jx = (jam.x + 0.5) * c;
    const jy = (jam.y + 0.5) * c;
    const rad = Math.max(10, jam.radius * c * 0.55);

    const strokeCol =
      jam.kind === 'incident'
        ? 'rgba(240, 90, 84, 0.62)'
        : jam.kind === 'clearing'
          ? 'rgba(96, 168, 255, 0.50)'
          : 'rgba(242, 177, 56, 0.58)';
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = mapTrafficOnState ? 1.8 : 1.25;
    ctx.setLineDash(jam.kind === 'clearing' ? [3, 4] : [4, 3]);
    ctx.beginPath();
    ctx.arc(jx, jy, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (mapTrafficOnState && c >= 9) {
      const pct = Math.min(99, Math.max(15, Math.round(effSev * 100)));
      const txt = `${jam.label} ${pct}%`;
      ctx.font = '600 10px "Noto Sans TC", sans-serif';
      const tw = ctx.measureText(txt).width + 10;
      ctx.fillStyle = 'rgba(19, 23, 29, 0.90)';
      ctx.fillRect(jx - tw / 2, jy - 18, tw, 15);
      ctx.strokeStyle = jam.kind === 'incident' ? '#f05a54' : jam.kind === 'clearing' ? '#60a8ff' : '#f2b138';
      ctx.lineWidth = 1;
      ctx.strokeRect(jx - tw / 2, jy - 18, tw, 15);
      ctx.fillStyle = '#f1f5f9';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, jx, jy - 10.5);
    }
  }

  ctx.restore();
}
