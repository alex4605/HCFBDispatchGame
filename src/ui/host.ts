// TypeScript UI 模組與傳統腳本詞法作用域之間的安全橋接器
// （傳統腳本中的 top-level let/const 不掛在 globalThis，由 js/main.js 啟動時註冊存取介面）

export interface UiIncidentSummary {
  id: number;
  title: string;
  addr: string;
  cat: string;
  lvl: number;
  urgent: boolean;
  canTac: boolean;
  isDuty: boolean;
}

export interface UiUnitSummary {
  id: number;
  cs: string;
  code: string;
  typeName: string;
  stationName: string;
  status: string;
  statusLabel: string;
}

export type TacCommandGroup = readonly [string, ReadonlyArray<readonly [string, string, string?, string?]>];

export interface UiRuntimeHost {
  isTacOpen: () => boolean;
  getTacGroups: () => ReadonlyArray<TacCommandGroup>;
  syncTacTop: () => void;
  isPaused: () => boolean;
  isHeatOn: () => boolean;
  isTrafficOn?: () => boolean;
  getIncidents: () => UiIncidentSummary[];
  getUnits: () => UiUnitSummary[];
  selectIncident: (id: number) => void;
  selectDuty: (id: number) => void;
  focusUnit: (id: number) => void;
  openTac: (id: number) => boolean;
  togglePause: () => boolean;
  openHq: () => void;
  toggleRoster: () => void;
  openRoe: () => void;
  openGarage: () => void;
  toggleHeat: () => boolean;
  toggleTraffic?: () => boolean;
  swapView: () => void;
}

let activeHost: UiRuntimeHost | null = null;

export function registerUiHost(host: UiRuntimeHost): void {
  activeHost = host;
}

export function getUiHost(): UiRuntimeHost | null {
  return activeHost;
}
