// 輿情與跑馬燈系統核心型別定義與執行期全域介面存取器（純展示層，零 rng 消耗）

export type OpTimeOfDay = 'morning' | 'day' | 'evening' | 'night';
export type OpSeasonKey = 'spring' | 'summer' | 'autumn' | 'winter';
export type OpCatKey = 'debate' | 'econ' | 'livelihood' | 'traffic' | 'life' | 'culture' | 'tech' | 'vol' | 'fire';
export type OpMood = 'neu' | 'pos' | 'urg' | 'neg';
export type OpNewsLevel = 'civic' | 'info' | 'warn' | 'crit' | 'good';
export type OpMode = 'calm' | 'local' | 'crisis';
export type OpIncKind = 'eod' | 'viol' | 'chem' | 'fire' | 'ohca' | 'rescue' | 'util' | 'duty' | 'ems' | 'other';
export type OpUserPair = readonly [string, string];

export interface OpCivicNewsItem {
  readonly tag: string;
  readonly cat: Exclude<OpCatKey, 'vol' | 'fire'>;
  readonly tod: OpTimeOfDay | 'all';
  readonly text: string;
}

export type OpPostStyle =
  'normal' | 'offering' | 'dream' | 'fiction' | 'ad' | 'psychic' | 'sighting' | 'drill' | 'serious';

export interface OpCivicCommentItem {
  readonly cat: Exclude<OpCatKey, 'vol' | 'fire'>;
  readonly mood: 'neu' | 'pos';
  readonly tod: OpTimeOfDay | 'all';
  readonly style?: OpPostStyle;
  readonly text: string;
}

export interface OpSpecialNewsItem {
  readonly tag: string;
  readonly lv: OpNewsLevel;
  readonly text: string;
}

export interface OpSeasonNewsItem {
  readonly tag: string;
  readonly text: string;
}

export interface OpSeasonCommentItem {
  readonly mood: 'neu' | 'pos';
  readonly text: string;
}

export interface OpHistEntry {
  type: string;
  t: number;
  day: number;
  name: string;
  cls: string;
  k: string;
  kind: OpIncKind;
  addr: string;
  lv: number;
  ohca: boolean;
  rosc: boolean;
  trap: number;
  pio: number;
  pen: number;
  rg: number;
  goodClose: boolean;
}

export interface OpArchEntry {
  day: number;
  type: string;
  name: string;
  addr: string;
  k: string;
  kind: OpIncKind;
  lv: number;
  trap: number;
  ohca: boolean;
  goodClose: boolean;
}

export interface OpReply {
  user: string;
  text: string;
}

export interface OpFeedCard extends OpComment {
  fid: number;
  replies: OpReply[];
  fresh?: boolean;
}

export interface OpOpinionStore {
  collapsed: boolean;
  hist: OpHistEntry[];
  arch: OpArchEntry[];
  feed: OpFeedCard[];
  feedT: number;
  feedN: number;
  gates: Record<string, number>;
  newsKey: string;
  feedKey: string;
  built: boolean;
  /** 現場畫面／謠言被拍下轉傳（民意扣分事件的可見版本） */
  viral?: OpViralEntry[];
  /** 跑馬燈現在播的標題（分隊與辦公室的閒聊會提到） */
  news?: OpHeadline[];
}

export interface OpViralEntry {
  k: string;
  t: number;
  addr: string;
  name: string;
  /** 呼叫端自帶的貼文（{a} 代入地址），未提供則用內建池 */
  pool?: readonly string[];
  /** 好評（預設為負評） */
  pos?: boolean;
}

export interface OpSdayInfo {
  active: boolean;
  warn: boolean;
  k: string;
  lv: number;
  name: string;
  prep: Record<string, number | boolean>;
  approach: number;
  elapsedSec: number;
}

export interface OpKindLike {
  /** 查明前對外的案名（惡作劇、謊報） */
  disguise?: string[];
  n?: string;
  cls?: string;
  lv?: number;
  w?: number | boolean;
}

export interface OpIncidentLike {
  /** 已有車到場 */
  rev?: number | boolean;
  id: number;
  k?: string;
  nm?: string;
  addr?: string;
  al?: number;
  train?: number | boolean;
  left?: number;
  max?: number;
  pio?: number;
  pioAed?: number | boolean;
  need?: Array<{ k?: string; item?: string; l?: string }>;
  fl?: Record<string, number | boolean>;
  ph?: number;
  phs?: string[];
  req?: { gate?: number; s?: string } | null;
  pm?: {
    ohca?: boolean | number;
    ohcaRosc?: boolean | number;
    trap?: number;
    mci?: number;
    cc?: number;
  };
}

export interface OpUnitLike {
  cond?: number;
  id?: number | string;
  cs?: string;
  code?: string;
  stn?: string;
  st?: string;
  si?: number;
  x?: number;
  y?: number;
  inc?: number | null;
  onHw?: boolean | number;
  path?: Array<[number, number] | [number, number, number]>;
  usar?: number | boolean;
  ma?: string | number | boolean | null;
  vol?: unknown;
  volG?: unknown;
  trainee?: number | boolean;
  gone?: boolean | number;
  /** 送進保養廠的時間（在廠或排隊中才有） */
  dq?: number;
  cfg?: { body?: { chassis?: number } };
  awayTo?: string | null;
}

export interface OpActiveItem {
  inc: OpIncidentLike;
  Kd: OpKindLike;
  kind: OpIncKind;
  urg: number;
  lv: number;
  major: boolean;
  notable: boolean;
}

export interface OpStateAnalysis {
  mode: OpMode;
  severe: boolean;
  sday: OpSdayInfo | null;
  active: OpActiveItem[];
  recentTimeout: OpHistEntry | null;
  recentMajorClose: OpHistEntry | null;
  recentGoodClose: OpHistEntry | null;
  med: number | null;
  medVal: number;
  goodMed: boolean;
  lowRep: boolean;
  lowMed: boolean;
}

/** 一間醫院的急診現況 */
export interface OpHospState {
  n: string;
  tier: string;
  /** 急診占床率（%） */
  ed: number;
  /** 急救室滿床 */
  full: boolean;
  /** 院內交接中的救護車 */
  here: number;
  /** Doctor Car 出勤中 */
  dc: boolean;
  /** 剛有病人緊急做心導管 */
  cath: boolean;
}

export interface OpHeadline {
  /** 新聞點名的醫院 */
  hosp?: string;
  tag: string;
  lv: OpNewsLevel;
  text: string;
  incId?: number;
  civic?: 1;
  cat?: string;
  season?: OpSeasonKey;
  mediaGood?: 1;
  volPost?: 1;
  overdispatch?: 1;
  donPost?: 1;
  mutualPost?: 1;
  usarPost?: 1;
  sdayPrepPost?: 1;
  resiliencePost?: 1;
  hospBusyPost?: 1;
  /** 依各醫院急診現況產生 */
  hospPost?: 1;
  newStnPost?: 1;
  followUp?: 1;
  weekly?: 1;
  dispatchIssue?: 1;
}

export interface OpComment {
  src: string;
  user: string;
  mood: OpMood;
  text: string;
  incId: number;
  civic?: 1;
  cat?: string;
  season?: OpSeasonKey;
  mediaGood?: 1;
  volPost?: 1;
  overdispatch?: 1;
  pioneerPost?: 1;
  familyThanks?: 1;
  donPost?: 1;
  mutualPost?: 1;
  usarPost?: 1;
  sdayPrepPost?: 1;
  resiliencePost?: 1;
  quakeFlood?: 1;
  rareWorkPost?: 1;
  hospBusyPost?: 1;
  /** 依各醫院急診現況產生 */
  hospPost?: 1;
  busyCrewPost?: 1;
  newStnPost?: 1;
  sdayPost?: 1;
  severePost?: 1;
  sighting?: 1;
  dispatchIssue?: 1;
  weekly?: 1;
  style?: OpPostStyle;
}

export interface OpOverdispatchInfo {
  item: OpActiveItem;
  cnt: number;
  rareName: string;
  score: number;
}

export interface OpUnitLabel {
  name: string;
  rare: boolean;
  kind: string;
}

export interface OpVolStrength {
  tier: 0 | 1 | 2;
}

export interface OpGameStateLike {
  /** 臨危受命的重建進度（js/sim/rescue-rebuild.js） */
  rb?: { done: Record<number, number>; on: Array<{ si: number }> } | null;
  /** 臨危受命的老商場火警（js/sim/rescue-mall-fire.js） */
  mall?: { at: number; chk: number; res: { day: number; lost: number } | null } | null;
  t?: number;
  day?: number;
  rep?: number;
  nst?: number;
  inc?: OpIncidentLike[];
  units?: OpUnitLike[];
  donDone?: Array<{ day?: number; donor: string; cs: string; code: string; st: string; gear?: string }>;
  mr?: Array<{
    /** 類型代號（js/data/mutual-types.js） */
    k?: string;
    sent?: number | boolean;
    from?: string;
    n?: string;
    need?: Array<{ c: string; n?: number }>;
  }>;
  sday?: {
    cur?: {
      k: string;
      comp?: string;
      ci?: number;
      lv?: number;
      t0?: number;
      prep?: Record<string, number | boolean>;
    } | null;
    sched?: {
      k: string;
      lv?: number;
      at?: number;
      ann?: number;
      hide?: boolean | number;
      prep?: Record<string, number | boolean>;
    } | null;
  };
  hz?: {
    rel?: { med?: number; pol?: number };
  };
  doh?: { c?: number };
  emsX?: { coord?: number; refLog?: Array<{ day: number; from: string; to: string }> };
  money?: number;
  pub?: { v?: number };
  hr?: { morale?: number; emtp?: string };
  cc?: { disp?: number; nurse?: number; lateD?: number; lateN?: number };
  depotLv?: number;
  depotBuild?: { lv: number; done: number };
  council?: {
    cur?: { day: number; rate: number; late: number; good: number; ans?: string; worst?: { si: number } | null } | null;
  };
  lod?: { cases?: Array<{ kind?: string; day?: number }>; hist?: Array<{ kind?: string; day?: number }> };
  duties?: Array<{ rt?: string; unit?: number | null }>;
  stats?: { tot?: { tac?: number; ok?: number } };
  term?: { n?: number; yr?: number; d0?: number };
  /** 開局模式：new 新任、cont 續任、rescue 臨危受命（見 js/ui/title.js） */
  mode?: string;
  /** 局長的體質（docs/PLAN-traits.md）；沒有體質時省略 */
  seed?: number;
  trait?: string;
  tr?: {
    ok: number;
    bad: number;
    last: number;
    sad: number;
    n: number;
    nm: string;
    fam: string[];
    up: number;
    upDay: number;
    solo: number;
    pine: Array<{ si: number; t: number; day: number; self?: number }>;
  };
  visit?: { tot?: number; meal?: Record<number, number> };
  shipOwn?: { day: number; own: string; ves: string; ad: string; sk?: number; oil?: number };
  stnMor?: Record<string, { v: number; day: number; why: string; kind: string; cond: number }>;
  fi?: {
    cases?: Array<{ st?: string; n?: string; day?: number }>;
    news?: Array<{ n: string; day: number; a?: string }>;
  };
  gear?: { fire?: { suit?: string } };
  emsFar?: Array<{ t: number; day: number; si: number; h: string; ok: number; pol: number; addr: string }>;
  opNew?: { k: string; day: number; t: number; cs: string; n: string; st: string } | null;
  cert?: {
    lastOpen?: { id?: string; n?: string; day?: number } | null;
    last?: { day?: number; grad?: number } | null;
  };
  civ?: {
    baseBuilt?: boolean | number;
    sectors?: Record<
      string,
      {
        rel?: number;
        prof?: number;
        youth?: number;
        specs?: { ems?: number; resc?: number; log?: number };
      }
    >;
  };
}

/** 已公告的演唱會（js/sim/show.js） */
export interface OpShowLike {
  lv: number;
  act: string;
  vn: string;
  day: number;
  live?: unknown;
}

export interface OpRuntimeGlobals {
  S?: OpGameStateLike;
  KIND?: Record<string, OpKindLike>;
  SPOT?: Array<{ n: string }>;
  ST_FULL?: Record<string, string>;
  CODE?: Record<string, { n: string }>;
  SDAY?: Record<string, { n: string; lead?: readonly number[] }>;
  DAY_LEN?: number;
  esc?: (s: unknown) => string;
  onScene?: (inc: OpIncidentLike) => OpUnitLike[];
  radioUrgency?: (inc: OpIncidentLike) => number;
  sdayName?: (k: string, lv?: number) => string;
  roadNameAt?: (x: number, y: number, onHw?: boolean) => string;
  trafficHudSummary?: () => { label: string; jamCount: number; congestedPct: number } | null;
  hospState?: () => OpHospState[];
  showNext?: () => OpShowLike | null;
  size?: () => void;
}

export interface OpHostAdapter {
  getS?: () => OpGameStateLike | null | undefined;
  getKIND?: () => Record<string, OpKindLike> | undefined;
  getSPOT?: () => Array<{ n: string }> | undefined;
  getST_FULL?: () => Record<string, string> | undefined;
  getCODE?: () => Record<string, { n: string }> | undefined;
  getSDAY?: () => Record<string, { n: string; lead?: readonly number[] }> | undefined;
  getDAY_LEN?: () => number | undefined;
  esc?: (s: unknown) => string;
  onScene?: (inc: OpIncidentLike) => OpUnitLike[];
  radioUrgency?: (inc: OpIncidentLike) => number;
  sdayName?: (k: string, lv?: number) => string;
  roadNameAt?: (x: number, y: number, onHw?: boolean) => string;
  trafficHudSummary?: () => { label: string; jamCount: number; congestedPct: number } | null;
  hospState?: () => OpHospState[];
  showNext?: () => OpShowLike | null;
  size?: () => void;
}

let opinionHost: OpHostAdapter | null = null;

/** 由傳統腳本在 init() 注入詞法作用域全域狀態（S / KIND / SPOT / SDAY 等），避免 const/let 無法從 globalThis 讀取 */
export function registerOpinionHost(host: OpHostAdapter): void {
  opinionHost = host;
}

/** 動態讀取目前執行期狀態（優先走 registerOpinionHost 註冊之動態存取器，未註冊時回退 globalThis） */
export function opRuntime(): OpRuntimeGlobals {
  const g = globalThis as unknown as OpRuntimeGlobals;
  if (!opinionHost) return g;
  return {
    S: opinionHost.getS ? (opinionHost.getS() ?? undefined) : g.S,
    KIND: opinionHost.getKIND ? opinionHost.getKIND() : g.KIND,
    SPOT: opinionHost.getSPOT ? opinionHost.getSPOT() : g.SPOT,
    ST_FULL: opinionHost.getST_FULL ? opinionHost.getST_FULL() : g.ST_FULL,
    CODE: opinionHost.getCODE ? opinionHost.getCODE() : g.CODE,
    SDAY: opinionHost.getSDAY ? opinionHost.getSDAY() : g.SDAY,
    DAY_LEN: opinionHost.getDAY_LEN ? opinionHost.getDAY_LEN() : g.DAY_LEN,
    esc: opinionHost.esc || g.esc,
    onScene: opinionHost.onScene || g.onScene,
    radioUrgency: opinionHost.radioUrgency || g.radioUrgency,
    sdayName: opinionHost.sdayName || g.sdayName,
    roadNameAt: opinionHost.roadNameAt || g.roadNameAt,
    trafficHudSummary: opinionHost.trafficHudSummary || g.trafficHudSummary,
    hospState: opinionHost.hospState || g.hospState,
    showNext: opinionHost.showNext || g.showNext,
    size: opinionHost.size || g.size,
  };
}

/** HTML 跳脫：優先沿用全域 esc()，否則使用標準實體編碼 */
export function opEsc(s: unknown): string {
  const fn = opRuntime().esc;
  if (typeof fn === 'function') return fn(s);
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
