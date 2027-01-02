// 戰略路況引擎的型別：時段、號誌、塞車、車輛／案件／設施介面與世界轉接器（traffic.ts 實作）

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
  kind: 'rush' | 'work' | 'signal' | 'freight' | 'incident' | 'clearing' | 'event';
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
  _jamStill0?: number;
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
  /** 大型活動（演唱會）的周邊回堵；每次重算網格時取一次 */
  getEvents?: () => readonly { x: number; y: number; hops: number; sev: number; label: string }[];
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
  /** 這輛車的案件封住、不能穿過的格（隧道火場），沒有為 -1 */
  shutCell?: (u: TrafficUnitLike) => number;
  onJamRadio?: (u: TrafficUnitLike, tk: number, jamLv: number, dens: number) => void;
  onRerouteRadio?: (u: TrafficUnitLike, savedPct: number) => void;
  onSignalRadio?: (u: TrafficUnitLike, tk: number, kind: 'outage' | 'queue') => void;
}
