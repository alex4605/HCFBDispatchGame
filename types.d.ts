// 核心資料結構型別宣告（零建置，供編輯器補全與 tsc --noEmit / 檔案頂部 // @ts-check 漸進檢查使用）

/** 方向代號（北、東、南、西） */
type TacSide = 'n' | 'e' | 's' | 'w';

/** 車輛狀態 */
type UnitStatus =
  | 'idle'
  | 'go'
  | 'work'
  | 'back'
  | 'fill'
  | 'filling'
  | 'hosp'
  | 'tx'
  | 'give'
  | 'clean'
  | 'dgo'
  | 'duty'
  | 'oos'
  | 'away';

/** 戰術小組類型 */
type SquadType =
  | 'pump'
  | 'ladder'
  | 'resc'
  | 'vent'
  | 'hazmat'
  | 'med'
  | 'crew'
  | 'epa'
  | 'robot'
  | 'boat'
  | 'ems';

/** 空間類型 */
type CellType = 'stair' | 'hall' | 'room';

/** 車輛改裝後能力統計 */
interface VehicleStats {
  /** 各項器材縮短公務時間的比例（js/data/duty-gear.js） */
  dutyGear?: Record<string, number>;
  speedMult?: number;
  handoverMult?: number;
  ticLv?: number;
  ladMaxF?: number;
  scbaTele?: boolean;
  /** 中繼天線等級（0 無、1 中繼、2 雙頻高功率） */
  repeater?: number;
  [key: string]: any;
}

/** 單一消防／救護／特種車輛（S.units 元素） */
interface Unit {
  /** 車上剩幾公升 B 類泡沫原液；沒有值＝滿的（js/sim/foam-stock.js） */
  fbL?: number;
  /** 回隊後要多花時間整備：1 水帶、2 除污（耗材用完時） */
  lgW?: number;
  /** 被擋在外面，人員徒步進場（水箱與雲梯用不上） */
  foot?: number;
  /** 正停在水源部署圖的水帶或中繼車前、已經通過的地方 */
  /** 照水源部署圖換位置：正在開的那一段、原本的車位 [x, y, ox, oy, hd]（js/sim/water-drive.js） */
  wd?: { to: number[]; path: number[][]; L: number; t: number; T: number; home: number; own: number };
  wx0?: number[];
  wmpG?: { w: number; t: string; inc: number; s?: number[]; r?: number[] } | null;
  wmpK?: string[];
  /** 吸過河水或魚塭水：1 只有水箱、2 幫浦也吸過 */
  dirty?: number;
  /** 已在哪一案分梯報到 */
  wvB?: number;
  /** 到場時刻（S.t） */
  at?: number;
  /** 醫院拒收後改送的醫院索引 */
  hTo?: number;
  /** 後送個案須專科處置 */
  hcrit?: number;
  /** 車上載的病人：病情類別與是否危急（js/sim/hosp-patients.js） */
  hpt?: Array<{
    d: string;
    c: number;
    z?: number;
    ecg?: number;
    /** 同行親友與戒護員警（js/sim/ems-kin.js） */
    kin?: { r: string; fem: number; old: number; back: number; call: number };
    cop?: number;
    /** 長背板、SKED 等包裝（js/sim/ems-pack.js） */
    pk?: string;
  }>;
  /** 特搜醫療組接醫師：要去的醫院、登車剩餘秒數、已上車的人來自哪一間（js/sim/med-team.js） */
  docH?: number;
  docT?: number;
  docOn?: number;
  /** 血汙案件：返隊後報停清消（js/sim/ems-daily-events.js） */
  gore?: number;
  /** 最近一次回程加油的日子 */
  fuelD?: number;
  id: number;
  /** 所屬分隊索引（對應 SPOT[si]） */
  si: number;
  /** 車種代碼（'11','16','21','31','41','43','51','57','61','71','75','91','95','99','機','指','警','艇','搜','履'） */
  code: string;
  /** 呼號（如「苓和11」、「機消1」） */
  cs: string;
  usar: number;
  lim: 'usar' | 'arff' | 'port' | null;
  x: number;
  y: number;
  path: Array<[number, number] | [number, number, number]>;
  st: UnitStatus;
  inc: number | null;
  duty: number | null;
  off: number;
  wait: number;
  turn: number;
  turnTier?: number;
  oosT: number;
  oosReason?: string;
  /** 送進訓練中心保養廠的時間（S.t），排隊先後用 */
  dq?: number;
  /** 出勤中採購的改裝設定：回到待命後換裝並送保養廠 */
  refitCfg?: any;
  /** 拖著這台艇的車（出勤時掛上）、這趟出勤的拖車、艇下水／機器人卸載完成的時間 */
  towBy?: number;
  towId?: number;
  lnT?: number;
  oosAfter?: number;
  mode: string | null;
  tp: boolean;
  crew: number;
  res: boolean;
  slot: any;
  arm: any;
  parked: number;
  ox: number;
  oy: number;
  hd: number;
  tank: number;
  back: number | null;
  cafs?: number;
  hq?: number;
  brig?: number;
  stn?: string;
  ma?: string | null;
  trainee?: number;
  trInc?: number;
  /** 戰術畫面指定：醫院交接清消完成後返回的案件 id */
  retInc?: number;
  gone?: boolean | number;
  clean?: number;
  txT?: number;
  /** 後送途中上一步剩幾格、已經幾秒沒前進 */
  txL?: number;
  txS?: number;
  awayT?: number;
  awayTo?: string | null;
  /** 支援外縣市行程：out 前往邊界、far 在外縣市、in 返回分隊 */
  awPh?: 'out' | 'far' | 'in';
  /** 支援外縣市進出轄區的邊界：n 北界、e 東界 */
  awSide?: 'n' | 'e';
  load?: number;
  /** 鳳凰救護義消第三人隨車協勤（升級 3 人 ALS 編組與 Scoop & Run） */
  volEms?: number;
  /** 消防役男隨車（一般救護三人編組，不佔隊員人力；js/sim/hr-station-duty.js） */
  sub?: number | null;
  vstats?: VehicleStats | null;
}

/** 分隊資料（SPOT 元素） */
interface Station {
  n: string;
  /** 分隊類型：'air' 機場、'port' 港務、'usar' 特搜、'hq' 成德（局本部同址）、'' 一般 */
  kind: string;
  p: [number, number];
  /** 接線點（道路格；地圖生成後才設定，生成途中可能找不到） */
  x?: [number, number] | null;
  tp: number;
  [key: string]: any;
}

/** 施工中的新分隊：隊名、規模、四樓設施、開工日與完工日 */
interface StationWork {
  n: string;
  z: 'S' | 'M' | 'L';
  fac: string;
  d0: number;
  due: number;
}

/** 指揮中心人力編制（S.cc） */
interface CommandCenterStaff {
  /** 派遣系統老舊（臨危受命開局），派出一件的佔席時間加倍 */
  old?: number;
  disp: number;
  nurse: number;
  dispOn: number;
  nurseOn: number;
  t: number;
  /** 各席忙到的模擬時間（js/sim/cc-load.js） */
  busy?: number[];
  /** 當天因滿線等候過久的件數 */
  lateD?: number;
  lateN?: number;
}

/** 案件／車輛每幀索引快取（S.ix） */
interface UnitIndex {
  m: Map<number, Unit[]>;
  bySt: Unit[][];
  idle: number[];
}

/** 舊存檔跟一個鄰縣的逐台帳：cr 對方欠我們的台數（js/sim/mutual-favor.js 換成人情） */
interface MutualLedger {
  cr: number;
}

/** 公務勤務（S.duties 元素） */
interface Duty {
  id: number;
  n: string;
  addr: string;
  code: string;
  dur: number;
  run: number;
  left: number;
  rep?: number;
  sc?: number;
  /** 駐點期間低機率轉成的案件：[案類, 機率] */
  ev?: [string, number, string?] | null;
  unit: number | null;
  x: number;
  y: number;
}

/** 無線電／報案通聯紀錄 */
interface RadioEntry {
  w: string;
  s: string;
  t: number;
}

/** 案件車輛／器材需求項 */
interface NeedGroup {
  c?: string[];
  n: number;
  l?: string;
  als?: boolean | number;
  k?: string;
  item?: string;
  items?: string[];
  [key: string]: any;
}

/** 案件參數（inc.pm） */
/** 救護主訴（MED） */
interface MedCase {
  lv: number;
  n: string;
  a: string;
  q: string;
  b: string;
  f: string;
  imp: string;
  bt: number;
  hr: number;
  bp: string;
  sp: number;
  av: string;
  dead?: number;
  /** 分流檢傷：5 極度不緊急、4 稍不緊急 */
  nu?: number;
  /** 勸導自行就醫時其實是危急的額外機率 */
  hid?: number;
  /** 藏著的危急病況（印象診斷） */
  hidTo?: string;
  /** 差分代碼（STEMI 導程、中風腦區、主動脈剝離） */
  dx?: string;
  /** 送醫前預告請醫院準備的團隊（EMS_TEAM 的鍵）；沒有就只請備急救室 */
  team?: string;
  /** 一般救護進線抽中權重 */
  w?: number;
  /** 重量級病患：1 加派搬運人力、2 加派雲梯車 */
  crew?: number;
}

/** 會變化的病人（patient-model.js）：c 病因、k 惡化快慢、s0／s 起始與目前的身體狀態、e 病因轉變的累積、h 給錯處置的加速倍率、got 已算過的錯誤處置、z 見底多久 */
interface PatientState {
  c: string[];
  k: number;
  s0: Record<string, number>;
  s: Record<string, number>;
  t: number;
  e: number;
  h: number;
  got: string[];
  cc?: number;
  rx?: string[];
  rxT?: number;
  z?: number;
  /** 倒下的時刻，與當時救護人員在不在場 */
  zT?: number;
  zEms?: number;
}
interface IncidentParams {
  lvl?: number;
  area?: number;
  load?: string;
  stab?: string;
  trap?: number;
  cc?: number;
  als?: boolean;
  ohca?: boolean;
  dead?: number;
  fake?: number;
  mal?: boolean;
  /** 水邊失蹤搜索：long 長時間搜索、at 尋獲的進度（大於 1 表示找不到）、lead 海巡接手的時刻、stay 消防留下、wait 交接剩餘秒數、end 結果 */
  /** 入境旅客疑似傳染病：發燒與全機人數、等待秒數、決定、檢疫人員到場秒數、負壓車（case-fever-flight.js） */
  fv?: { n: number; all: number; w: number; mode: string; cdc: number; neg: number };
  sf?: { safe?: number; long?: number; at?: number; lead?: number; stay?: number; wait?: number; end?: string };
  /** 水邊明顯死亡：發現時人還在水面 */
  float?: number;
  /** 人在水面、還沒有船來的等待秒數 */
  floatT?: number;
  special?: boolean;
  keep?: number; // 動物報案留下由本局出勤，不轉報農業局
  sc?: any;
  [key: string]: any;
}

/** 單一進線案件（inc，S.inc 元素） */
/** 供水計畫的水源 */
interface WaterSource {
  id: number;
  kind: 'hyd3' | 'hyd2' | 'hyd1' | 'draft' | 'fill' | 'shuttle';
  /** 戰略地圖座標（往返運水、無栓時為 null） */
  at: [number, number] | null;
  /** 距離（格） */
  d: number;
  /** 距離（公尺，戰術層顯示） */
  m: number;
  /** 可供水量（遊戲流量單位，同 LPS） */
  q: number;
  nm: string;
  /** 管網編號（用於同管網分流） */
  main: string | null;
  /** 高低差（公尺） */
  elev: number;
  /** 水源狀況：dry 無水、low 壓力不足、blk 被車擋住（警察移車後可用）、bury 地下式埋住了 */
  flt?: 'dry' | 'low' | 'blk' | 'bury';
  /** 移車還要幾秒（警察到場後才倒數） */
  clrT?: number;
  /** 用硬管加壓抽水（預設自然進水） */
  hard?: number;
  /** 已判定過狀況 */
  chk?: number;
  /** 吸水試了幾次 */
  tryN?: number;
  /** 吸水點水位已下降 */
  lowLv?: number;
  /** 已發過建議（候選 id；-1 表示沒有更好的水源） */
  wn?: number;
}
/** 供水鏈：水源 → 佔水 → 中繼 → 攻擊 */
interface WaterChain {
  src: number;
  /** 鏈上需要的幫浦車數（佔水＋中繼）；水庫車循環與往返運水為 0 */
  n: number;
  relayN: number;
  hook: number | null;
  relay: number[];
  atk: number[];
  hose: '65' | 'ldh';
  /** 指揮官在水源部署圖上排的車（依序）與最長一段的公尺數 */
  ids?: number[];
  seg?: number;
  /** 主鏈以外的鏈：剩餘佔水秒數、已送水、拆開水帶讓車過的剩餘秒數 */
  hk?: number;
  on?: number;
  open?: number;
  /** 用抽水幫浦取水 */
  port?: boolean;
  /** 匯進第幾條鏈、匯合後共用段最長一節的公尺數 */
  join?: number;
  trunk?: number;
}
/** 水源部署圖上一條接得通的線：水源、經過的車與水帶 */
interface WaterPath {
  kind: string;
  at: [number, number];
  nm: string;
  q: number;
  port: boolean;
  hard?: number;
  ids: number[];
  path: WaterMapLine[];
  seg: number;
  hose: '65' | 'ldh';
}
/** 水源部署圖上的一條水帶：從哪裡接、到哪裡、經過哪些格、每格靠路邊的偏移 */
interface WaterMapLine {
  /** suck：自動架設的吸水點 */
  from: { t: 'hyd' | 'port' | 'suck' | 'car'; id?: number };
  to: { t: 'car' | 'fire'; id?: number } | null;
  cells: number[][];
  off: number[][];
  /** hard：硬管，只接在消防栓和旁邊的車之間 */
  hose: '65' | 'ldh' | 'hard';
}
/** 水帶橫越車道的一格：每個交點 [x, y, 水帶方向, 幾台車會經過]、要幾組護橋、已鋪幾組、壓過幾台、會經過的車 */
interface WaterCross {
  at: number[];
  need: number;
  have: number;
  pass: number;
  pts: number[][];
  cars: number[];
  ldh: boolean;
}
/** 水源部署圖的配置（js/sim/water-map.js） */
interface WaterMap {
  on: number;
  /** 在這個時刻之前不再回報「路被中繼車擋住」 */
  carSay?: number;
  hoseSay?: number; // 水帶擋路上次回報的時限
  by: string;
  /** 車的位置（格座標） */
  cars: Record<string, number[]>;
  lines: WaterMapLine[];
  /** [x, y, 鋪了幾個車道, 幾台車壓過去] */
  ramps: number[][];
  /** [x, y, 帶來的車] */
  ports: number[][];
  /** 第幾次配置、執行時刻、需要幾秒、在煙裡待了多久 */
  n: number;
  t0: number;
  T: number;
  smk?: number;
  /** 執行當下的車與水帶；圖上改動要再執行才算數 */
  live?: { cars: Record<string, number[]>; lines: WaterMapLine[]; port: number; ports?: number[][] } | null;
  /** 教學的練習場：等指揮官第一次執行，不自動接水 */
  wait?: number;
  /** 執行時算好每台車要開幾秒 */
  mvT?: Record<string, number>;
  /** 自動供水線照抄到圖上時的樣子與依據（用來判斷有沒有被改過） */
  mir?: string | null;
  key?: string;
  /** 每條水帶歸哪些水源用 */
  own?: Record<string, number[]> | null;
  /** 自動接好的水帶現在鋪在路上的樣子（js/sim/water-ramp.js 的 wmpLiveOf） */
  al?: { cars: Record<string, number[]>; lines: WaterMapLine[]; own: Record<string, number[]>; ids: number[]; t: number };
}
interface WaterPlan {
  sig: string;
  src: WaterSource[];
  chains: WaterChain[];
  lineCap: number | null;
  auto: boolean;
  /** 目前使用的水源（src 索引，預設 0） */
  sel?: number;
  /** 候選水源已建立 */
  altOK?: number;
  /** 確定性亂數序號 */
  rk?: number;
  /** 到場後看過附近的消防栓、看了多久、水源組長下次檢查護橋的時刻 */
  scOK?: number;
  scT?: number;
  rmT?: number;
  /** 為了讓車通過而拆開水帶的剩餘秒數 */
  open?: number;
  /** 供水線爆管、濾水器堵塞剩餘秒數 */
  burst?: number;
  clog?: number;
  /** 剛換過水帶，還有幾秒不會再爆 */
  burstR?: number;
  /** 累計斷水秒數、管理者介入次數、改接次數 */
  out?: number;
  ivN?: number;
  swN?: number;
  /** 計時：狀況持續、加中繼冷卻、見底預警冷卻、吸水累計、故障發生時間 */
  badT?: number;
  rlT?: number;
  tkW?: number;
  drT?: number;
  /** 大轉小：接好了、還要幾秒、玩家按過、水源組長的冷卻時刻（見 water-wye.js） */
  wye?: number;
  wyeT?: number;
  wyeP?: number;
  wyeC?: number;
  /** 自來水公司（1 處理中、2 已加壓）與到場倒數、LDH 改鋪倒數、水源組長進階調整冷卻 */
  wat?: number;
  watT?: number;
  ldhT?: number;
  p3T?: number;
}
/** 一案的用水帳（公升）；pk 最高流量（L/min），fill 補進水箱還沒打出去的 */
interface WaterUse {
  L: number;
  pk: number;
  hyd: number;
  tender: number;
  draft: number;
  tank: number;
  fill: { hyd: number; tender: number; draft: number };
}
interface Incident {
  /** 有人受傷的動物案件請農業局到場：st 1 前往、2 作業中、3 完成，t 剩餘秒數，say 消防已回報警戒（animal-refer.js） */
  agr?: { st: number; t: number; say?: number };
  /** 累計用水（water-use.js） */
  wu?: WaterUse;
  /** 這一案的泡沫原液：A、B 公升數與 a、b 金額；上次打 B 類的時刻、打過無氟泡沫、桶裝原液送到的時刻 */
  fo?: { A: number; B: number; a: number; b: number };
  fbAt?: number;
  fbEco?: number;
  fbD?: number;
  /** 水線累計（條×現場分鐘）、爆管次數、用掉的化災防護衣、穿錯防護報廢的消防衣 */
  lnM?: number;
  burstN?: number;
  lgPpe?: Record<string, number>;
  lgRn?: Array<{ cs: string; n: number; why: string }>;
  /** 水源部署圖的配置 */
  wmp?: WaterMap;
  /** 戰略層下一次增減水線的倒數 */
  lineT?: number;
  /** 這一案叫過的義消車、民間怪手到場時刻 */
  volCar?: Record<string, number>;
  hvyT?: number;
  id: number;
  /** Doctor Car 狀態，見 DOC_ST */
  dc?: number;
  dcT?: number;
  dcH?: string;
  /** 行動中風救護車狀態，見 DOC_ST */
  msu?: number;
  msuT?: number;
  /** 報案人拒絕或無法執行 DA-CPR */
  daiRef?: number;
  /** 案類代號（對應 KIND[k]） */
  k: string;
  nm?: string;
  x: number;
  y: number;
  /** 臨路進場格 X */
  ax: number;
  /** 臨路進場格 Y */
  ay: number;
  z: string;
  bigOK: boolean;
  F: any;
  left: number;
  max: number;
  work: number;
  dur: number;
  pay: number;
  pen: number;
  pm: IncidentParams;
  need: NeedGroup[];
  hy: [number, number] | null;
  hd: number;
  hp: Array<[number, number]> | null;
  relay: number;
  tender: number;
  shuttle?: number;
  draft?: number;
  drN?: string;
  hin?: number;
  /** 供水計畫（js/sim/water-plan.js） */
  wsp?: WaterPlan;
  addr: string;
  addrHint?: string;
  addrKind?: string;
  addrCue?: string;
  addrAt?: number;
  rev: number;
  note: string;
  t0: number;
  fl: Record<string, any>;
  phs: string[];
  ph: number;
  req: any;
  reqT: number;
  /** 警方狀態，見 POL_ST */
  pol: number;
  polT: number;
  polAt?: number;
  pow: number;
  powT: number;
  pio: number;
  pioT: number;
  pioAed: number;
  dai: string;
  defl: number;
  clr: number;
  lines: number;
  dry: number;
  /** 缺水時實際拿到的水占需要的比例（1＝夠用，0＝射水中斷） */
  wr?: number;
  hook: number;
  hooked: number;
  burst: number;
  burstT: number;
  /** 戰術現場已經因為爆管少發一條水線（flowLines 不再扣一次） */
  brk?: number;
  /** 已回報水箱快見底 */
  lowW?: number;
  /** 已交給其他單位善後或搜索，不再自動派車 */
  handed?: number;
  /** 本案自動放慢的次數與原因 */
  pace?: { n: number; k: Record<string, number> };
  /** 缺水求援的下次時間（避免反覆請求） */
  askW?: number;
  calls?: number;
  log: RadioEntry[];
  al?: number;
  train?: number;
  wrap?: number;
  tfl?: [number, number];
  /** 戰術指揮現場狀態（進入戰術模式後建立） */
  tac?: TacticalState;
  /** 歷史性案件總指揮狀態（空間總覽、周邊空間、手拉路線、集中醫療站、站點 2D 視圖、集結區、分區指揮權） */
  hist?: HistState;
  /** 已發現幾處現場（分區）；沒有這個欄位視為全部已知 */
  secFound?: number;
  secT?: number;
  /** 單一現場的大型事故：現場已處置多久（宣告前要先看過規模） */
  lookT?: number;
  /** 山火作戰圖狀態 */
  wf?: any;
  ma?: Record<string, any>;
  /** 這件案子向哪個鄰縣開過口：f 用了人情，數字是扣掉的評鑑 */
  maAsk?: Record<string, number | string>;
  /** 救護案件五等品質評價（優秀／良好／普通／缺失／國賠） */
  emsRating?: any;
  /** 毒化隊狀態，見 EPA_ST */
  epa?: number;
  epaT?: number;
  /** 海巡署南部分署狀態，見 CGA_ST；cgaT 剩餘秒數、cgaT0 全程秒數、cgaP 海上航線 */
  cga?: number;
  cgaT?: number;
  cgaT0?: number;
  cgaP?: number[][];
  /** 大地圖上指定的海巡射水方式：hold、cool、fire */
  cgaM?: string;
  tcert?: number;
  tcertN?: string;
  tcertR?: number;
  nurseTriage?: {
    nonUrgent: number;
    flaggedCrit: number;
    ttas: number;
    reason: string;
    hiddenCrit: number;
    action: string | null;
  } | null;
}

/** 全域遊戲狀態（S） */
interface GameState {
  /** 不屬於生涯的局：title 標題畫面的示範、quick 快速戰術；不存檔、不記成就與統計 */
  side?: 'title' | 'quick' | 'water';
  day: number;
  t: number;
  money: number;
  rep: number;
  score: number;
  solved: number;
  units: Unit[];
  inc: Incident[];
  duties: Duty[];
  spawn: number;
  dspawn: number;
  nst: number;
  over: boolean;
  hyd: Array<[number, number]>;
  tp: number[];
  donations: any[];
  donDone: any[];
  /** 後勤專款、耗材庫存與每日收支（js/sim/logistics.js） */
  lg?: any;
  /** 完工後的成立順序（隊名）：讀檔時照著排 SPOT */
  stnOrd?: string[];
  /** 分隊規模與四樓設施（索引同 SPOT） */
  stnX?: Record<
    string,
    {
      z: 'S' | 'M' | 'L';
      fac: string;
      w?: { k: string; due: number };
      /** 擴建施工中：完工後的規模、開工日與完工日 */
      e?: { z: 'M' | 'L'; d0: number; due: number };
      /** 開局分隊已擴建過 */
      x?: number;
    }
  >;
  /** 施工中的新分隊 */
  stnWip?: StationWork[];
  opNew?: { k: string; day: number; t: number; cs: string; n: string; st: string };
  crashLog: any[];
  /** 停進訓練中心舊車停車場的報廢車（js/sim/scrap-lot.js） */
  scrapLot?: any[];
  /** 訓練中心保養廠擴建等級（0～3，對應 3／5／7／10 個車位） */
  depotLv?: number;
  /** 自動排程大修：開關、門檻、自動汰換、當天排入輛數 */
  depotAuto?: { on: number; lv: string; rep: number; n: number; day: number };
  /** 局長日報：昨日基準與近 7 天 */
  dayRep?: { b: any; list: any[]; shut?: number };
  /** 施工中的保養廠擴建工程：完工等級與完工日 */
  depotBuild?: { lv: number; done: number };
  cert?: {
    open: Record<string, number>;
    tgt: Record<string, number>;
    cnt: Record<string, number[]>;
    due?: Record<string, number>;
    lastOpen?: { id: string; n: string; day: number };
    pipe: Array<{ id: string; si: number; day: number; rec?: number }>;
    last: { day: number; grad: number; sent: number; spend: number; pay: number; lapse: number; refresh?: number } | null;
  };
  /** 民意輿情（0～100）與每日紀錄 */
  pub?: {
    v: number;
    d: number;
    why: Record<string, number>;
    hist: Array<{ day: number; v: number; d: number; why: Record<string, number> }>;
    spk?: number;
    rum?: number;
  };
  /** 送到醫院、還在院內的病人與動線（js/sim/hosp-patients.js） */
  hospPt?: any[];
  /** 病人流水號 */
  hospPtN?: number;
  emsX?: {
    ref: number;
    refLog: Array<{ day: number; from: string; to: string; why: string }>;
    coord: number;
    offload: number;
    stress: number;
    psy: string;
    tor: number;
    offDay?: number;
  };
  budgetLog: Array<{
    day: number;
    gross: number;
    capped?: number;
    upkeep: number;
    net: number;
    rep: number;
    repFac: number;
    civFac?: number;
    polFac?: number;
  }>;
  /** 跨縣市人情（js/sim/mutual-favor.js） */
  maCredit?: number;
  /** 舊存檔的逐台帳，讀檔後換成人情 */
  maLed?: Record<string, MutualLedger>;
  crashCd: number;
  donT: number;
  cc: CommandCenterStaff;
  /** 玩家自訂的案類 ARR 編組（js/sim/dispatch-presets.js） */
  arr?: Record<string, Array<[string, number, number?]>>;
  gear: Record<string, any>;
  ix: UnitIndex | null;
  tick?: number;
  mr?: any[];
  /** 核電廠警戒任務（js/sim/mutual-pick.js）：1 收到或支援中、2 已平安返隊 */
  mrNk?: number;
  brigMap?: Record<number, number>;
  repLast?: { g: number; t: number };
  /** 今天評鑑變動的原因彙整（js/sim/rating.js），換日寫進局長日報後清空 */
  repWhy?: Record<string, number>;
  civ?: any;
  nurseSaved?: number;
}

/** 樓層平面節點（B.L.N 元素） */
interface LayoutNode {
  c: number;
  ty: CellType;
  kind: string;
  gx: number;
  gy: number;
  gw: number;
  gh: number;
  nb: number[];
  wl: number[];
  nbO?: number[];
  nb1?: number[];
  win?: TacSide;
  wins?: TacSide[];
  no?: number;
  bi?: number;
  u?: number;
  uent?: boolean;
  small?: boolean;
  court?: boolean;
  atr?: boolean;
  walled?: boolean;
  isl?: boolean;
  riv?: boolean;
  water?: boolean;
  launch?: boolean;
  drl?: number;
  [key: string]: any;
}

/** 建物樓層平面模型（B.L） */
interface TacticalLayout {
  N: LayoutNode[];
  nr: number;
  GW: number;
  GH: number;
  op?: Set<number>;
  op1?: Set<number>;
  door?: Record<string, any>;
  ent?: Record<string, number>;
  var?: string;
  [key: string]: any;
}

/** 單一樓層房間／走廊／場區格（Cell，B.cells 元素） */
interface Cell {
  /** 樓層索引（0 起算；B.bf 為 1F，小於 B.bf 為地下室，等於 B.F 為屋頂） */
  f: number;
  /** 平面節點索引（對應 B.L.N[c]） */
  c: number;
  ty: CellType;
  /** 覆寫的空間用途（對應 TAC_RK） */
  k?: string;
  /** 屋頂分區類型 */
  rfKind?: string;
  /** 搜索等級（0 未搜、1 初搜、2 複搜） */
  sl: number;
  s2: number;
  srch: number;
  /** 冷凍倉庫：這一間的牆板已切開 */
  sandCut?: number;
  ps?: number;
  /** 初搜遺漏的隱藏受困者數 */
  hid: number;
  /** 次級搜索已回報「瓦礫深處要用生命探測」 */
  hidW?: number;
  /** 含氧量（%），常態 20.9 */
  o2: number;
  /** 餘燼／殘火 */
  emb: number;
  /** 可燃物倍率 */
  fk: number;
  /** 火勢強度（0～1） */
  h: number;
  /** 氣層／熱氣強度 */
  gh: number;
  /** 剩餘可燃物（0～1） */
  fu: number;
  fuel?: number;
  /** 煙濃度（0～1） */
  s: number;
  /** 煙層下緣高度（0～1） */
  lay?: number;
  /** 窗戶是否已開啟／破窗排煙 */
  v: number;
  vHow?: 'open' | 'break' | string;
  wFix?: number;
  wcr?: number;
  /** 目前空間內受困者數 */
  vic: number;
  /** 受困者生命值（0～1） */
  vh: number;
  bedv?: number;
  /** 留在原地的原因（TAC_WHY 的代號） */
  why?: string;
  /** 有同伴陪著 */
  comp?: number;
  pin?: number;
  stab?: number;
  kidc?: number;
  lbv?: number;
  rep?: number;
  rub?: number;
  /** 是否閃燃（Flashover） */
  fl: number;
  wet: number;
  char: number;
  soot: number;
  wmark: number;
  /** 留在現場的泡沫（js/tac/fire/tac-foam-mark.js）：CAFS、B 類、最後一次補到的時間、B 類是不是無氟 */
  fmA?: number;
  /** 射了多久（一條線全開的秒數）：A 類、B 類泡沫與水；wlk 樓上滲下來的（js/tac/fire/tac-water-loss.js） */
  fmAq?: number;
  fmBq?: number;
  wq?: number;
  wlk?: number;
  fmB?: number;
  fmT?: number;
  fmF3?: number;
  /** A 類、B 類各是怎麼發泡的：0 一般 CAFS、1 高倍率 CAFS、2 一般瞄子（只影響畫法） */
  fmAg?: number;
  fmBg?: number;
  /** 油池是用 A 類 CAFS 蓋的，撐不久 */
  foamA?: number;
  li?: number;
  dcw?: number;
  gm?: Record<string, any>;
  cz?: number;
  sub?: number;
  ledge?: number;
  crowd?: number;
  hypo?: number;
  /** 醫療處置到什麼時候為止、處置者的器材加成、只有一個人在處置到什麼時候為止 */
  careT?: number;
  careM?: number;
  /** 醫療處置能力最後更新的時間 */
  cmT?: number;
  /** 救生艇在這裡找失聯者的進度 0～1 */
  sbP?: number;
  careS?: number;
  doa?: number;
  walled?: boolean;
}

/** 戰術指揮小組（Squad，B.sq 元素） */
interface Squad {
  /** 玩家指定的瞄子射型（jet 水柱、fog 水霧）；沒指定就依任務自動 */
  nzl?: '' | 'jet' | 'fog';
  /** 救護組拆開時的另一個人；被叫回來之後多久內不再自動派 */
  mate?: any;
  mateNo?: number;
  /** 搬運途中拆開的：能走的人帶完後接著搬剩下的 */
  mateSr?: number;
  /** 對應車輛 ID（S.units[].id），義消／毒化災等外部組可為字串或負數 */
  u: number | string;
  cs: string;
  code: string;
  ty: SquadType;
  /** 組員人數 */
  n: number;
  sk?: 'rookie' | 'vol' | 'volp' | 'vol_ems' | 'vol_resc' | 'vol_log' | 'civv' | 'sdb' | 'tcert' | 'mil' | 'reg' | 'usar';
  rookie?: number;
  vol?: number;
  civMask?: number;
  usar?: number;
  epa?: number;
  sdb?: number;
  tcert?: number;
  mil?: number;
  milTier?: string;
  cafs?: number;
  foam?: number;
  ma?: string | null;
  vcfg?: VehicleStats | null;
  /** 目前所在樓層（-1 為屋外） */
  f: number;
  /** 目前所在節點 */
  c: number;
  nf: number;
  nc: number;
  mt: number;
  /** 目標樓層 */
  tf: number;
  /** 目標節點 */
  tc: number;
  lf?: number;
  lc?: number;
  /** 現行任務代號（對應 TAC_TASK） */
  task: string;
  prev: any;
  /** 氣瓶殘量（0～1） */
  air: number;
  airK?: number;
  cyl: number;
  refill?: boolean | 'none' | number | null;
  /** 休息中（還沒恢復到能再入室）；士氣低落時接到入室命令還要拖幾秒 */
  rst?: number;
  shyT?: number;
  /** 空瓶已交給充填區，等灌好 */
  emp?: number;
  /** 隊員體力／生命值（0～1） */
  hp: number;
  /** 疲勞度（0～1） */
  fat: number;
  /** 是否倒地 MAYDAY */
  down: number;
  carry: number;
  carryGas?: number;
  escort?: number;
  escWait?: number;
  buddyMask?: number;
  /** 是否分到水線 */
  line: number;
  lt: number;
  lu?: number | string;
  lent?: any;
  inEnt?: any;
  /** 水壓係數（0～1） */
  pf: number;
  pfR?: Array<[string, number]>;
  /** 大轉小分出來的兩條之一 */
  wyP?: number;
  fs?: number;
  len: number;
  src: string | null;
  burst: number;
  resc: any;
  low: number;
  ext: number;
  wk: number;
  frc?: number;
  /** 破門：所需秒數（進度條用）、上一幀進度、進度停住多久 */
  frN?: number;
  frP?: number;
  frI?: number;
  knk?: number;
  mk?: number;
  mkT?: number;
  inT?: number;
  sayT?: number;
  say?: { s: string; t: number };
  tside: TacSide;
  side: TacSide;
  tgt?: TacSide;
  tmv: number;
  dside?: TacSide;
  cside?: TacSide;
  ws: TacSide | null;
  ent: any;
  stn?: string;
  /** 是否由玩家手動接管（true＝手動，false＝SOP 自動） */
  pc?: number | boolean;
  seen?: number;
  off?: number;
  ppe?: string;
  cont?: number;
  ladCut?: number;
  dcd?: number;
  dpK?: any;
  dpN?: number;
  cSwpK?: any;
  tHold?: number;
  tWhy?: string;
  bCarry?: any[];
  rtfLock?: number | boolean;
  rtfPh?: string;
  hotLagT?: number;
  rT?: any;
  als?: number;
  psychTgt?: any;
  psychNeed?: number;
  psychAct?: string;
  _wasDress?: number;
  passSfx?: number;
  rdyDur?: number;
}

/** 特殊戰術場景元資料（B.sc） */
interface ScenarioMeta {
  k: string;
  brief?: string;
  done?: string;
  [key: string]: any;
}

/** 戰術指揮現場狀態（B，inc.tac） */
interface TacticalState {
  /** 跌落農田或魚塭的車：c 在哪一格、n 車上幾人、low 魚塭已放水、dry 旱作（js/tac/scenarios/tac-farm.js） */
  fcar?: { c: number; n: number; low: number; dry: number };
  /** 現場最近一句對話泡泡（避免連續重複） */
  /** 總樓層數（含地下室） */
  F: number;
  /** 地下室層數（也是 1F 的索引） */
  bf: number;
  /** 每層房間數 */
  R: number;
  /** 每層節點總數（L.N.length） */
  W: number;
  L: TacticalLayout;
  cells: Cell[];
  rfCells?: Cell[];
  /** 關閉中的門鍵集合（tacDK） */
  cd: Set<number>;
  /** 上鎖的門鍵集合（tacDK） */
  lk: Set<number>;
  eo: Record<string, any>;
  fd?: Map<number, { t: string; f: number; s: number; o: number }>;
  fdO?: Map<number, any>;
  fdK?: Set<number>;
  roofV: number;
  roofS: number;
  /** 屋頂避難的人站在哪一格（tac-roof-rescue.js） */
  roofC?: number;
  roofH: number;
  roof: number;
  /** 已開設站點（icp, stage, air, decon, rehab, triage, med 等） */
  st: Record<string, any>;
  /** 已指派幕僚職務 */
  role: Record<string, any>;
  /** 等待後送的傷患陣列 */
  pts: TacticalPatient[];
  tx: number;
  noTx?: number;
  exp: Record<string, number>;
  expW: Record<string, any>;
  expL: Record<string, any>;
  ppv: number;
  ppvW: number;
  /** 現場所有戰術小組 */
  sq: Squad[];
  resc: number;
  lost: number;
  burnt?: number;
  vtot: number;
  peak: number;
  p: number;
  done: number;
  doneT: number;
  paid: number;
  hOK?: boolean;
  mayday: number;
  lodd: number;
  hint: number;
  aiT: number;
  fk: number;
  /** 起火樓層索引 */
  of: number;
  /** 起火節點索引 */
  oc: number;
  noRit: number;
  hoax?: boolean;
  T?: Record<string, any>;
  k?: string;
  out?: boolean | number;
  wild?: boolean | number;
  wui?: number;
  wk?: any;
  wh?: number;
  fside?: TacSide;
  homeLost?: number;
  chem?: any;
  chemK?: number;
  leak?: { f: number; c: number; on: number; pw?: number; np?: number; out?: number } | null;
  zone?: any;
  wind?: { nm: string; [key: string]: any };
  /** 建築物案件的屋外風向 */
  owind?: { nm: string; [key: string]: any };
  rub?: number[];
  gasL?: { c: number; t: number };
  gas?: number;
  gasF?: number;
  gasK?: number;
  gasX?: number;
  gasOut?: number;
  ext?: { f: number; c: number; h: number; side: TacSide };
  rf?: { h: number; fu?: number };
  chk?: { f: number; c: number; pol?: number };
  tcert?: any;
  rfW?: number;
  thin?: boolean;
  poor?: boolean;
  spk?: { ok: boolean; fl: Record<string, any> };
  staff?: { n: number; t: number };
  civ?: any;
  civs?: any[];
  ladders?: any[];
  t0?: number;
  ti?: number;
  ev?: any[];
  viol?: Record<string, any>;
  /** 短時間連續發生的同類回報：上次講的時間、還沒講的人數（tac-ops-ems.js 的 tacSayMerge） */
  sayM?: Record<string, { t: number; n: number; who: string }>;
  stab?: number;
  dmg?: number;
  cz?: Set<number>;
  /** 地面層塌掉的房間：正上方沒有樓板（tac-floor-void.js） */
  gone?: Set<number>;
  elev?: boolean;
  elOn?: number | boolean;
  elT?: number;
  fwdF?: number;
  fwd?: { f: number; stock: number; [key: string]: any };
  roe?: string;
  roeCfg?: Record<string, any>;
  sop?: number;
  sd?: Record<TacSide, { road: number; big: boolean; nm: string }>;
  hyd?: { side: TacSide; d: number; draft?: boolean; [key: string]: any } | null;
  /** 大轉小（供水計畫，鏡射 inc.wsp.wye） */
  wye?: number;
  sp?: { side: TacSide; on?: boolean; [key: string]: any } | null;
  arr?: TacSide;
  ents?: any[];
  sc?: ScenarioMeta;
  water?: any;
  rtf?: any;
  /** 樓梯間路障：以下層樓號為鍵 */
  sbar?: Record<number, number>;
  psych?: any;
  eod?: any;
  sar?: any;
  bess?: number;
  lift?: number;
  bv?: { n: string; p: number; boom?: boolean; rel?: boolean; cool?: number };
  mach?: number;
  pwScn?: number;
  pwOn?: boolean;
  wire?: any;
  bdN?: number;
  mil?: any;
  dq?: number | string | null;
  dqs?: Array<number | string>;
  sec?: { i: number; n: string; sh: string; cmd?: 'ai' | 'player' };
}

/** 戰術畫面 UI 狀態（TAC） */
interface TacticalUIState {
  open: boolean;
  id: number | null;
  sq: number | string | null;
  ord: string | null;
  hord?: string | null;
  hits: any[];
  spd: number;
  autoPause: boolean;
  /** 熱顯像視角開關 */
  tic?: boolean;
  ms: Array<number | string>;
  /** 打開畫面時已經在場的車與人（tac-seen.js） */
  here?: Map<any, any>;
  /** 平滑移動的暫存 */
  ani?: WeakMap<object, any>;
  vf?: number;
  tab?: string;
  bmin?: boolean;
  allCmd?: boolean;
  mAll?: boolean;
  off?: Array<{ u: Unit; [key: string]: any }>;
  wc?: Record<string, { t: number; w: string }>;
  cwhy?: Record<string, string>;
  guideTgt?: { kind: string; id: string | number; label: string; holdFam?: string | number } | null;
}

/** 戰術場景模組註冊介面（sc1～sc7 透過 registerTacScenario 註冊） */
interface TacScenarioModule {
  id: string;
  /** 優先順序（數值越大越先攔截 first-match hook；post／step／overlay／rows 依升冪執行） */
  priority: number;
  lay?: (T: any, K: number, L: TacticalLayout, add: Function, room: Function, cuts: Function, R: () => number) => boolean | void;
  init?: (inc: Incident, B: TacticalState, T: any, put: Function, seed: Function) => boolean | void;
  post?: (inc: Incident, B: TacticalState, T: any, seed: Function) => number | void;
  step?: (inc: Incident, B: TacticalState, dt: number) => void;
  can?: (B: TacticalState, q: Squad, k: string, f?: number, c?: number) => string | null | undefined;
  canFallback?: (B: TacticalState, q: Squad, k: string, f?: number, c?: number) => string;
  refuse?: (B: TacticalState, q: Squad, k: string, f: number, c: number, rt: Array<[number, number]>) => string;
  preOrder?: (inc: Incident, B: TacticalState, q: Squad, k: string, f: number, c: number, quiet?: boolean | number) => boolean | null | undefined;
  order?: (inc: Incident, B: TacticalState, q: Squad, k: string, f: number, c: number, quiet?: boolean | number) => boolean | null | undefined;
  outTask?: (inc: Incident, B: TacticalState, q: Squad, k: string, dt: number) => boolean | void;
  task?: (inc: Incident, B: TacticalState, q: Squad, k: string, cl: Cell, dt: number) => boolean | void;
  outside?: (inc: Incident, B: TacticalState, q: Squad) => void;
  next?: (B: TacticalState, q: Squad) => any;
  safetyAI?: (inc: Incident, B: TacticalState, free: Squad[], take: Function, M: any) => void;
  ai?: (inc: Incident, B: TacticalState, free: Squad[], take: Function, M: any) => void;
  readyDone?: (B: TacticalState) => boolean;
  prog?: (B: TacticalState) => number | null | undefined;
  done?: (B: TacticalState) => string | undefined;
  hints?: (inc: Incident, B: TacticalState, add: (p: number, s: string) => void) => void;
  civ?: (inc: Incident, B: TacticalState, k: string) => any;
  sideHTML?: (inc: Incident, B: TacticalState) => string;
  structHTML?: (inc: Incident, B: TacticalState) => string;
  rows?: (B: TacticalState, x: Cell) => Array<[string, string]>;
  draw?: (g: CanvasRenderingContext2D, G: any, B: TacticalState, n: LayoutNode, x: Cell, r: number[], k: string | undefined, dark: boolean, rnd: () => number) => boolean | void;
  postDraw?: (g: CanvasRenderingContext2D, B: TacticalState, x: Cell, r: number[]) => void;
  overlay?: (g: CanvasRenderingContext2D, G: any, B: TacticalState, vf: number, T: number) => void;
}
declare function tacLvAvail(inc: Incident, to: number): [number, number];
declare function tacUpgradeLv(inc: Incident, B: TacticalState, to: number): boolean;
declare function sdayUnitSlow(u: Unit, tk: number): number;
declare function sdayCrashFactor(u: Unit): number;
declare function tacHelmetDmgMult(q: Squad, isBlade?: boolean): number;
declare function tacHelmetHitMult(q: Squad, isBlade?: boolean): number;

// ===== 補充欄位（介面合併）：散落在各模組、動態掛上的狀態欄位 =====
interface GameState {
  /** 臨危受命：分隊重建（js/sim/rescue-rebuild.js） */
  rb?: { done: Record<number, number>; on: { si: number; d0: number; b: number[][] }[]; late: number[]; cc5: number | null };
  /** 臨危受命：第 30 天的老商場火警（js/sim/rescue-mall-fire.js） */
/** 局長的體質（js/sim/trait.js）；沒有體質時省略 */
  trait?: string;
  tr?: {
    /** 三把火的案件 id、處理好與沒處理好的數量、最後一把結案日 */
    ids: number[];
    ok: number;
    bad: number;
    last: number;
    /** 最近一次大案沒救成或有人沒救出來的日子 */
    sad: number;
    /** 人形鳳梨：旺起來的分隊（self 為沒巡視自己旺的）、上次巡視日 */
    pine: Array<{ si: number; t: number; day: number; self?: number; ok?: number; bad?: number }>;
    vis: number;
    /** 墨菲、火、水屬性：處理好的件數、最近一件的名稱（日子記在 last） */
    n: number;
    nm: string;
    /** 墨菲：處理過的類別、最近出過的案類、下一件最早的時間 */
    fam: string[];
    ks: string[];
    at: number;
    /** 英雄、鳳凰之子女、救護出身、民力無窮：觀感到第幾階段（0～2）與哪天到的；只靠義消的火場數；開局多出來的 EMT-P 人數 */
    up: number;
    upDay: number;
    solo: number;
    tp: number;
  };
  mall?: { at: number; x: number; y: number; chk: number; id: number; arr: number; res: { day: number; lost: number } | null } | null;
  /** 會計室帳務（js/sim/acct.js） */
  acct?: { days: { day: number; c: Record<string, number> }[]; tot: Record<string, number> };
  /** 執勤戰情統計（js/sim/stats.js） */
  /** 家屬要求遠送紀錄（js/sim/ems-daily-events.js） */
  emsFar?: Array<{ t: number; day: number; si: number; h: string; ok: number; pol: number; addr: string }>;
  /** 延後成案佇列（鋰電池復燃、岸際搜索、出勤車禍傷者） */
  blk?: Record<number, number>;
  xq?: Array<{ t: number; k: string; x: number; y: number; ov: any }>;
  /** 議會質詢週報、承諾、特別預算（js/sim/council.js） */
  council?: { cur: any; log: any[]; promise: { n: number; due: number; day: number } | null; spb: { day: number; amt: number } | null; hpDay?: number };
  /** 大型場所（js/sim/venue.js）：log 各場所案件紀錄、insp 安檢狀況、q 指定明天優先檢查的場所 */
  ven?: { log: Record<string, { d: number; n: string; ok: number }[]>; insp: Record<string, { d: number; def: string[]; due: number }>; q: string };
  /** 分階段開放（js/ui/stage.js，只影響介面）：提前開放到第幾階段、已通知到第幾階段、因待辦提前開放的科室 */
  stageUp?: number;
  /** 這一局科室是否全部開放（未設定時照瀏覽器設定） */
  stageAll?: number;
  /** 開局模式（js/ui/title.js）：new 新任、cont 續任 */
  mode?: string;
  stageSeen?: number;
  stageOpen?: Record<string, number>;
  /** 外部協作默契（js/sim/partner-sync.js）：警方與急診用 v 默契值、day/got 當日累積、last 最近合作日、drill 最近演練日；其他單位只記 from 起算日、ds 近期合作日 */
  sync?: Record<string, any>;
  /** 分隊勤務編組（js/sim/hr-station-duty.js）：steps 火警編組（c 車種、n 輛數）、amb 救護車保留人力；order 是舊存檔的車種順序；只在玩家調整過的分隊才有 */
  stnCfg?: Record<number, { steps?: { c: string[]; n: number }[]; order?: string[]; amb: boolean }>;
  /** 分隊事件士氣偏移（js/sim/hr-station-duty.js）：v 偏移、day 記錄日、why 事由、kind 事件種類、cond 已慰問 */
  /** 最近一件船舶火警的船主反應（局長信箱） */
  shipOwn?: { day: number; own: string; ves: string; ad: string; sk?: number; oil?: number };
  stnMor?: Record<number, { v: number; day: number; why: string; kind: string; cond: number }>;
  /** 分隊例行外出排程（js/sim/stn-outings.js）：day 當日、done 當日已外出的分隊、nextT 下次檢查時間 */
  rtn?: { day: number; done: Record<number, number>; nextT: number };
  drl?: { day: number; done: Record<number, number>; nextT: number };
  /** 局長巡視分隊（js/ui/stn-act.js）：day/n 當日巡視數、at 各分隊最近巡視日、meal 各分隊最近發加菜金日、tot 累計 */
  visit?: {
    day: number;
    n: number;
    at: Record<number, number>;
    meal?: Record<number, number>;
    tot: number;
  };
  /** 局長走訪醫院（js/ui/hosp-act.js）：各院上次聽取回饋、請飲料、探視的日子；n 為今天請了幾間 */
  hvisit?: {
    day: number;
    n: number;
    crew: number;
    hear: Record<number, number>;
    tea: Record<number, number>;
    pt: Record<number, number>;
  };
  /** 局長任期與年度施政目標（js/sim/term.js） */
  term?: {
    n: number;
    mayor: number;
    yr: number;
    met: number;
    d0: number;
    budMul: number;
    cut: number;
    log: any[];
    out: { day: number; met: number; max: number; mayor: string } | null;
    y: { d0: number; nst0: number; acct0: Record<string, number>; lod0: number; goals: string[] };
  };
  kpi?: {
    rec: Array<{ d: number; x: number; y: number; a: number; l: number; c: number; h: number }>;
    last: any;
  };
  stats?: {
    tot: Record<string, number>;
    days: Array<{
      day: number;
      ok: number;
      fail: number;
      fire: number;
      ems: number;
      emsOk?: number;
      resc: number;
      other: number;
      arrSum: number;
      arrN: number;
      rep: number;
    }>;
    st: Record<number, { disp: number; arr: number; ok: number }>;
    heat: Array<{ x: number; y: number; cls: string; fail: number; day: number }>;
    hist: Array<{
      id: number;
      day: number;
      t: number;
      nm: string;
      k: string;
      cls: string;
      ck: string;
      addr: string;
      x: number;
      y: number;
      ok: number;
      arr: number;
      dur: number;
      repD: number;
      grade: string;
      avg: number;
      /** 用水公升數 */
      wl?: number;
      repObj: any;
    }>;
    /** 用水最多的火警（water-use.js） */
    wat?: { day: number; nm: string; addr: string; L: number; pk: number; src: string; tac: number }[];
    nextId: number;
  };
  /** 下一次跨縣市互助請求時間 */
  mrT?: number;
  /** 特殊日狀態（js/sim/sday.js） */
  sday?: any;
  /** 演唱會：場次編號、下一場（當天多一個 live）、最近幾場的結果（js/sim/show.js） */
  show?: { n: number; next: any; log: any[] };
  /** 地圖種子 */
  seed?: number;
  /** 危險物品管理科：列管場所、檢查紀錄、罰鍰累計 */
  hr?: {
    /** 勤休方案（hr-plan.js）與本俸 */
    plan: string; planOld?: string; planDay?: number; planLow?: number; pay?: number; payOld?: number; payDay?: number; wide?: number;
    /** 隊員健康與搶救負荷（hr-health.js） */
    hp?: number; load?: number; loadNew?: number; stopD?: number;
    /** 健康措施（hr-measures.js） */
    care?: Record<string, number>; careDay?: Record<string, number>; exh?: number[]; anonLog?: number[]; chkDay?: number; sickN?: number; sickTo?: number;
    restDay?: number; washFree?: number;
    /** 剛湊齊勤一休二人數、人力不足開不出車、換發減輕負荷裝備的日子（輿情用） */
    offDay?: number; noCrewDay?: number; gearDay?: number;
    ot: string; morale: number;
    st: Array<{ auth: number; staff: number; tgt?: number }>;
    /** 局內機動員額：分隊下修編制空出、尚未分配的員額 */
    pool?: number;
    pipe: Array<{ si: number; n: number; day: number }>;
    attrAcc: number; recallH: number; short: number;
    /** 臨時停休召回：分隊 → 哪天、幾人 */
    call?: Record<number, { day: number; n: number }>;
    q?: number; xinAcc?: number; tpOutAcc?: number; tpInAcc?: number;
    log: Array<{ day: number; ot: number; burden?: number; short: number; morale: number; quit: number; arrived: number; hired: number; tpGrad?: number; tpSent?: number; napSent?: number; napGrad?: number; stop?: number; quitTp?: number; xin?: number; xinTp?: number; q?: number }>;
    req: string;
    cLog: Array<{ day: number; req: string; asked: number; approved: number; cut: number; pol: number; gap: number }>;
    emtp: string;
    tpPipe: Array<{ si: number; day: number }>;
    stop: number;
    stopFor: number;
    usarX: number;
    napPipe: Array<{ from: number; to: number; day: number }>;
    usarN: number;
    ev: number;
    evLog: { day: number; why: string; d: number }[];
    base: number;
  };
  hz?: { sites: HazSite[]; log: { day: number; t: number; n: string; s: string }[]; fineTot: number;
    /** 待裁示兩難事項（lobby 關說、grace 寬限） */
    dlg?: { id: number; t: string; site: number; fine: number; txt: string; day: number; who?: string }[];
    /** 今日已自動排定件數 */
    q?: { day: number; n: number };
    /** 下次排程檢查時間；民代刪減預算（萬，次日扣） */
    nextT?: number; budCut?: number; dlgDay?: number;
    /** 長期關係（0～100）：議會關係、媒體信任 */
    rel?: { pol: number; med: number };
    /** 可能被翻出的舊案（關說免罰、收禮、隱匿名單） */
    old?: { t: string; site: number; n: string; day: number; who: string }[] };
  /** 火災調查科（js/sim/prev-fire-invest.js）：調查案件、宣導活動效果 */
  fi?: { cases: FiCase[]; fx: { a: string; x: number; y: number; until: number; src: string; m?: number }[]; log: { day: number; s: string }[]; nDone: number; nFail: number;
    /** 矚目火警的全市效應（prev-fire-news.js）；nCity 因此沒發生的火警件數 */
    news?: { n: string; day: number; p: number; a?: string }[]; nCity?: number;
    nSave?: number; per?: { done: number; fail: number; save: number }; awards?: { day: number; tier: string; pts: number }[];
    /** 社區事件（FI_EVT）：待回覆事件與各事件最近出現日 */
    evt?: { k: string; day: number } | null; evtH?: Record<string, number> };
}
/** 火災調查案件 */
interface FiCase {
  id: number; n: string; k: string; addr: string; x: number; y: number; ax: number; ay: number;
  day: number; due: number; why: string[];
  /** 社會矚目（逾期扣分較重） */
  hi: number;
  /** 上了新聞：之後的宣導效果擴及全市 */
  news?: number;
  /** open 待勘查、lab 鑑定報告、act 待選宣導、done 結案、fail 逾期 */
  st: string;
  rdy: number; act: string; actDue?: number;
  /** 調查發現（FI_CAUSE 鍵：起火原因在前，延伸發現在後） */
  find?: string[];
}
interface Incident {
  /** 已經報過的編組車數（增派時創新高才報） */
  capSay?: number;
  /** 玩家讓它離場、不再自動補派的車：車輛 id 對車種（unit-release.js） */
  rel?: Record<string, string>;
  /** 迫降客機：at 觸地時刻、dir 進場方向、st 進度（air-landing.js） */
  ldg?: { at: number; dir: number; st: number };
  /** 沒有供水系統的案類後來起火，開始要接水源 */
  wet?: number;
  /** 車禍道路場面的上游回堵比例（0～1，戰略地圖事故回堵用） */
  rdq?: number;
  /** 院際轉送：起點與目的醫院索引 */
  /** 案名（覆寫 KIND[k].n） */
  n?: string;
  /** 所屬特殊日 ID */
  sd?: number;
  /** 多分區戰術板與目前檢視分區索引（tac-sec.js） */
  tacS?: TacticalState[];
  tacA?: number;
  /** 遺體暫置處結案加分已核發（多分區每案一次） */
  morgueRep?: number;
  /** 地標名稱 */
  lm?: string;
  /** 安全維護案件涵蓋範圍 */
  foot?: any;
  /** 火災調查科：逃生宣導範圍內，受困者自行避難機率 */
  fiEsc?: number;
  /** 全市逃生宣導新聞期間發生的案件 */
  fiNews?: number;
  /** 本案受惠的宣導活動、示範場所 */
  fiFx?: string[]; hzDemo?: number;
  /** 民眾通報細節 */
  dk?: any;
  /** 山林火災：已脫離戰術範圍；特殊日山火主火場與整備旗標 */
  wfAbs?: number;
  sdWf?: number;
  wfLv?: number;
  wfHeliFast?: boolean | number;
  wfCrewFast?: boolean | number;
  wfWater?: boolean | number;
  wfWarn?: boolean | number;
  /** 交給轄區分隊善後旗標與手動撤回後 AI 補派冷卻時刻 */
  handed?: number;
  rcHold?: number;
  ccHold?: number;
  /** 城鎮韌性演習旗標（可中途終止演習、反特攻紅軍假想敵、憲警加速） */
  drill?: number;
  drillOpfor?: number;
  drillKind?: string;
  drillPolFast?: number;
  /** 演唱會場次編號；事前安排聯合維安，警方較快到 */
  show?: number;
  polFast?: number;
  /** 發生在列管場所（危險物品管理科）；hzInfo：近期檢查合格、已掌握化學品資料 */
  hzSite?: number;
  hzInfo?: number;
  hzLob?: number;
  hzHide?: number;
  hzGrace?: number;
  hzTip?: number;
  /** 首車到場時間（遊戲秒）與單區戰術結案報告快取 */
  tArr?: number;
  _tacRep?: any;
  /** 消防學校：毒化災應變隊訓練旗標 */
  epaTr?: number;
  /** 毒化災應變隊出發據點座標 */
  epaB?: [number, number];
}
interface Duty {
  /** 分隊例行外出種類與分隊（js/sim/stn-outings.js） */
  rt?: string;
  si?: number;
  wf?: any;
  ax?: number;
  ay?: number;
  /** 危險物品檢查：列管場所 ID（js/sim/prev-haz.js） */
  haz?: number;
  /** 火災調查案件 ID */
  fi?: number;
  /** 義消活動的公務用車（js/sim/civil-duty.js），tryT 為下次找車的時間 */
  civ?: number;
  /** 防火宣導用車 */
  pv?: number;
  tryT?: number;
}
interface Unit {
  /** 高級救護（ALS）能力 */
  als?: number;
  /** 搬運中的病患 */
  carryP?: any;
  /** 歷史性案件雙醫療站裝載車道編號（1 或 2） */
  _histBay?: number;
  /** 改裝設定 */
  cfg?: any;
  /** 卸水倍率／卸水量（水庫車） */
  dmpM?: number;
  dump?: number;
  /** 指定為先行車 */
  lead?: boolean;
  /** 戰術畫面所在側與移車時間 */
  tsec?: number;
  tsecT?: number;
  /** 義消編組 */
  vol?: any;
  volG?: any;
  volOn?: number;
  /** 臨時編組車輛（特殊日增援） */
  temp?: number;
  /** 受贈車：捐贈者與受贈日 */
  donor?: string;
  /** 警備車外型（van 廂型、sedan 轎車、suv 休旅）；_dp 公務派車暫存路徑 */
  pv?: string; _dp?: any;
}
interface Squad {
  cwS?: number;
  /** 已離場（解散／撤離的小組） */
  gone?: boolean | number;
  pcI?: number;
  /** 中繼送水對象（車輛 ID 或 'sp' 送水口） */
  rel?: number | string;
  /** 鳳凰救護義消第三人協勤標記 */
  volEms?: number;
  /** 手上有水線（實體水帶） */
  hl?: number;
  /** 帶線搜索（帶著水線的初期搜索） */
  hsr?: number;
  /** 搬運傷者（任務是 search，到了直接把已知的人帶出來，不搜索） */
  fch?: number;
  /** 第二關 RIT 演練：演習管制官安排發出 MAYDAY 的小組 */
  trMd?: number;
  /** 收回水線：{ id 水線, ph 階段 0 前往｜1 關瞄子｜2 拖出｜3 捲收, t 作業秒數, door 在門口拉, n 水帶格數 } */
  rl?: { id: number; ph: number; t: number; door?: number; n?: number } | null;
  /** 雲梯上屋頂接人：階段、已過秒數、這一趟帶幾人；rfH 小組在屋頂上幫忙扶人 */
  rf?: { ph: string; t: number; n: number } | null; rfH?: number;
  /** 指定關上的那扇門（tac-door-pick.js） */
  dsh?: number;
  /** 隊員受傷（撤出後報停送醫） */
  inj?: number;
}
interface Cell {
  /** 掩埋場的垃圾堆：又厚又大（沒翻開前殘火處理很久）、已翻開、已覆土 */
  big?: number; dug?: number; cov?: number;
  bd?: number; brk?: number; cSwp?: number; cSwpT?: number; co2T?: number; cover?: number; deep?: number; dike?: number;
  drift?: number; dust?: number; dw?: number;
  /** 邊坡、崩塌邊緣格（土石流、坍方） */
  edge?: number;
  exP?: number; foam?: number; gr?: number; holdT?: number;
  /** 殘火處理完成（餘燼已翻開浸透，不再復燃） */
  ovh?: number;
  /** 下一層火舌從窗外烤上來的程度（0～1，超過 0.35 烤破窗戶） */
  ae?: number;
  /** 化學危害等級（0~3） */
  hz?: number;
  inCar?: number;
  /** 煙層高度變化率（每秒，負值為下降） */
  layD?: number;
  /** 已完成生命探測 */
  loc?: number;
  /** 營建義消已搬開上層瓦礫 */
  clr?: number;
  neu?: number; polCritRep?: number; polInj?: number; polRep?: number; pool?: number; pre?: number;
  pwOn?: boolean | number; rfPre?: number; rfWarn?: number; rope?: number; shore?: number; spkOn?: boolean | number;
  triT?: number; triX?: number; vcz?: any; vv?: number;
}
interface TacticalState {
  /** 垃圾車火警：車斗狀態與卸在路上的垃圾（js/tac/scenarios/tac-garb.js） */
  garb?: any;
  /** 頂樓加蓋：出租套房或神明廳（js/tac/building/tac-layout-rooftop.js）、接報說明 */
  radd?: any;
  /** KTV 音響：on 1 開著、2 關閉中、0 已關（tac-ktv.js） */
  ktv?: any;
  /** 旅館萬用房卡：st no／wait／got（tac-hotel.js） */
  hotel?: any;
  /** 宮廟正殿的神尊（tac-temple.js） */
  idol?: any;
  /** 餐廳油煙管的火（tac-duct.js） */
  duct?: any;
  /** 補習班點名：st wait／count／done／end、少幾位（tac-cram.js） */
  roll?: any;
  /** 保養廠舉升機：st up／wait／down／fell、油品間是否起火（tac-garage.js） */
  hoist?: any;
  /** 騎樓一排機車：總台數、燒了幾台、拉開了沒（tac-arcade.js） */
  mrow?: any;
  /** 冷凍倉庫夾層牆板裡的火路（tac-coldstore.js） */
  sand?: any;
  /** 畜舍：各欄還有幾頭、跑出來與死亡幾頭（tac-barn.js） */
  barn?: any;
  /** 電影院影廳：還有幾位觀眾、怎麼帶出去（tac-cinema.js） */
  cine?: any;
  /** 機場場景：起落架過熱、加油外洩、機艙冒煙、航廈旅客疏散（tac-air-ramp.js、tac-air-cabin.js、tac-terminal.js） */
  gear?: any;
  spill?: any;
  cabin?: any;
  /** 客機遭劫持（tac-hijack.js） */
  hj?: any;
  /** 港區事故與機坪碰撞（tac-port.js）：要先處理的事、進行了多久、拖太久的後果發生過沒有；car 落海的車、fer 渡輪 */
  pact?: any;
  pactW?: number;
  pactL?: number;
  car?: any;
  fer?: any;
  term?: any;
  /** 金紙店的鞭炮：還有幾箱、有沒有守在門外（tac-jossshop.js） */
  pop?: any;
  /** 機房氣體滅火（tac-office.js） */
  gasx?: any;
  /** 公車火警：車門狀態、車上人數（tac-busfire.js） */
  busf?: any;
  /** 三合院屋頂相連：st no／wait／cut（tac-oldhouse.js） */
  ridge?: any;
  intro?: string;
  /** 垃圾掩埋場火警：挖土機與覆土（js/tac/scenarios/tac-landfill.js） */
  fill?: any;
  /** 倒塌路樹或招牌所在的格子、是否已清除 */
  treeC?: number;
  treeClr?: number;
  /** AI 代叫時已提醒過沒有待命車的車種 */
  noU?: Record<string, number>;
  /** 待命的救護組已在門口接手過傷患 */
  emsTk?: number;
  /** 第一位、最後一位傷患離開危險區的時刻與累計人數（js/tac/command/tac-grade-kind.js） */
  tRes1?: number;
  tResL?: number;
  tResN?: number;
  /** RTF：有傷患可以接觸、威脅全部排除的時刻 */
  tOpen?: number;
  tClr?: number;
  /** 親自做過幾個決策（決策卡、拖車順序） */
  decN?: number;
  /** 地上的水線（放下、瞄子關閉；live＝仍接著出水口） */
  dl?: Array<{ id: number; live: number; f: number; c: number; lu: any; src: any; ent: any; cs: string; t: number; rq?: any }>;
  /** 道路車流：up 上游方向、blk 有屏障、ok 警方交管、w/wo 已示警；rd 車禍道路模型 */
  traf?: { up: TacSide; t?: number; blk?: number | boolean; ok?: number; w?: number; wo?: number; rd?: TacRoad; /** 來車徵兆倒數（真實秒）與首當其衝的車 */ nm?: { t: number; id: any } | null };
  /** 分梯次報到：第一台到場時間、第幾梯、在外圍等候的車 */
  wv?: { t0: number; n: number; q: number[]; qt: number };
  /** 坍塌警告已經給玩家看了幾秒 */
  sw2T?: number;
  /** 鐵皮鋼構（tac-steel.js）：1 是；燒得最旺的樓層 */
  steel?: number; steelF?: number;
  /** 放棄搶救（tac-defend.js）：on 守外圍中、r 坍塌區公尺、early 結構還穩就下令、par 點到第幾組 */
  def?: { on: number; t: number; r: number; early: number; par: number; n?: number; pt?: number; ok?: number; miss?: number; fell?: number };
  /** 火滅了多久、安全官已評估可以進去清查 */
  cold?: number; sOk?: number;
  /** 坍塌時貼著牆作業被砸到的組數 */
  wallHit?: number;
  /** 營建義消的怪手（tac-excavator.js） */
  exc?: { on: number; at: number; f: number; c: number; to: number[] | null; act: string; t: number; n: number; wait?: number };
  airOff?: number; dec?: any; icpOff?: number; played?: number; roeSet?: any; triCall?: number;
  /** 大型案件分區（js/tac/command/tac-sec.js）：i 分區索引、sh 簡稱 */
  sec?: { i: number; sh: string; [k: string]: any };
  /** 指揮站關閉的幕僚角色／站點 */
  staffOff?: Record<string, number>;
  /** 消防學校訓練目標旗標 */
  /** 預防宣導在戰術畫面的效果：fiEsc 自行避難人數、fiAlarm 住警器提早發現；strat 戰略因素快取 */
  fiEsc?: number; fiAlarm?: number; strat?: any; stratK?: string;
  trAtk?: number; trSrch?: number; trCap?: number; trCare?: number; trRit?: number; trMd?: number; trMdT?: number; trStab?: number; trStab0?: Set<string>; trSwr?: number;
  pitGm?: number; rtcPow?: number; trHiStand?: number; trHiTac?: number; trPitPpv?: number; trBrk?: number; trWuiDef?: number; wuiPass?: number;
  /** 火災預防科安檢結果對本戰術現場造成的實體影響清單 */
  hzFx?: Array<{ n: string; fx: string; bad?: number }>;
  /** 連棟多區火警：已發出跨區延燒警示 */
  secExpW?: number;
  /** 資通／後勤義消進駐指揮幕僚組數與呼號清單（不產單位卡，直接提供 +1 ICS 幕僚、復原加速與中繼） */
  volLog?: number;
  /** 加派輪替小組的次數與時刻 */
  rlfN?: number;
  rlfT?: number;
  /** 氣瓶充填區灌好的滿瓶、等著灌的空瓶（支） */
  airS?: number;
  airE?: number;
  req71b?: number;
  volLogNames?: string[];
}
/** 車禍道路場面：一台車在道路上的位置（x 公尺，上游為正；ln 車道，-1 為路肩；a 斜停角度；man 玩家拖曳過） */
interface TacRoadPos {
  x: number;
  ln: number;
  a: number;
  man?: number;
}
/** 車禍道路場面的道路模型（js/tac/road/tac-road.js） */
interface TacRoad {
  k: 'city' | 'mtn' | 'fwy' | 'viaduct';
  ln: number;
  opp: number;
  shd: number;
  Z: number;
  wk: number[];
  /** 事故車（節點索引、車道；-1 為路肩或路邊停車格）、路肩名稱 */
  wv?: Array<{ c: number; l: number }>;
  shdN?: string;
  /** 街道類案件的單一畫布：1 市區、2 工業區、3 巷弄、4 邊坡崩塌、5 路面坍陷；fl 上下翻面；oc 對向也封閉 */
  st?: number;
  /** 以人為中心的街道案件（精神危機、酒醉、鬥毆） */
  ps?: number;
  fl?: number;
  oc?: number;
  tpl: string;
  cl: number[];
  pos: Record<string, TacRoadPos>;
  risk: any;
  hit: number;
  noBlk?: number;
  /** 道路模型自己的亂數種子（每秒往下抽）；lk 是外觀用的固定種子（tacRdLook） */
  sd: number;
  lk?: number;
  /** 破壞器材策略 mix／hyd／elec、是否有人用油壓（多封一個車道） */
  tool?: string;
  hyd?: number;
  /** 玩家手動開放過車道（不再依範本重算） */
  clMan?: number;
  /** 上游排隊（輛）、長度（m）、回堵警告過 */
  qv?: number;
  qL?: number;
  qW?: number;
  /** 拖吊：0 未叫、1 趕赴、2 作業、3 完成；倒數秒數 */
  tow?: number;
  towT?: number;
  pin0?: number;
  freeT?: number;
  /** 高公局：防撞緩衝車 0／1 趕赴／2 到場、位置、資訊可變標誌 */
  tma?: number;
  tmaT?: number;
  tmaP?: TacRoadPos;
  cms?: number;
  cmsT?: number;
  /** 車輛危害已抽、危害亂數序列 */
  hzI?: number;
  hsd?: number;
  /** 移走事故車與恢復車道（js/tac/road/tac-road-rec.js）：每台事故車、大型拖吊車倒數、作業區被擦撞的停工秒數與次數 */
  wx?: TacRdWreck[];
  bigT?: number;
  towX?: number;
  towH?: number;
  /** 路肩：0 未確認、1 確認中、2 可使用、3 清理中；shT 暫時供車輛通行 */
  sh?: { st: number; t: number };
  shT?: number;
  /** 各車道清掃剩餘秒數、正在開放的車道、大型拖吊車暫時多封的車道 */
  sw?: Record<string, number>;
  op?: { l: number; t: number; x?: number } | null;
  big?: number;
  pinO?: number;
  /** 交通恢復：1 進行中、2 結束；起訖時間、封閉車道秒數、基準與開始時封閉幾道、防護不足秒數、交給警方（2 為中途）、玩家自己排、閒置秒數 */
  rec?: number;
  recT?: number;
  recE?: number;
  loss?: number;
  par?: number;
  par0?: number;
  bad?: number;
  hand?: number;
  sopX?: number;
  mine?: number;
  idle?: number;
  /** 只是在等拖吊：時間走快一點 */
  fast?: number;
  qM?: number;
  /** 移車（js/tac/road/tac-road-move.js）：車子現在停的位置、正在開的那一段；拖吊車先到（1 還沒報、2 已報）、卡在車陣 */
  at?: Record<string, TacRoadPos>;
  mv?: Record<string, { x: number; ln: number; a: number; tx: number; tl: number; ta: number; t: number; T: number; why: string }>;
  early?: number;
  towJ?: number;
}
/** 一台事故車（車頭與車斗算一台）：cs 節點、l 車道、hv 大型；st 0 原地／1 移走中／2 在路肩／3 已拖離；q 順序；mk 已標繪 */
interface TacRdWreck {
  cs: number[];
  l: number;
  hv: number;
  st: number;
  q: number;
  mk: number;
  mT?: number;
  /** 中心、半長、下游端、上游端（m），移到路肩後的中心 */
  x: number;
  h: number;
  a: number;
  b: number;
  sx?: number;
  how?: 'shd' | 'tow';
  do?: 'shd' | 'tow';
  /** 拖吊車就位要幾秒、從多遠開過來（m）、慢在哪裡 */
  ap?: number;
  far?: number;
  why?: string;
  w?: number;
  W?: number;
}
/** 車禍：事故車危害（翻覆、電動車、受損電池與熱失控、未爆氣囊） */
interface TacVehHz {
  roll?: number; ev?: number; bat?: number; ab?: number;
  trT?: number; tr?: number; trC?: number; trU?: number; re?: number; done?: number;
}
interface Cell {
  vhz?: TacVehHz;
  /** 電動車斷高壓後等電容放電剩餘秒數 */
  hvT?: number;
  /** 氣囊已爆 */
  ab?: number;
  /** 脫困方式（fast／full）、是否依 SOP 自動決定 */
  dec?: string;
  decA?: number;
}
interface TacticalState {
  /** 供水中斷，瞄子沒有水（tacWetOn） */
  noW?: number;
  /** 戒護水線已壓制過火勢 */
  cvlK?: number;
  /** 住警器已被入室小組按下靜音 */
  alarmOff?: number;
}
interface TacticalUIState {
  /** 戰略因素面板展開 */
  stratOp?: boolean;
  /** 手機版戰術畫面目前展開之抽屜（'' | 'cmd' | 'board' | 'side' | 'tools'） */
  mPane?: string;
  /** 手機道路現場：封路範本那一顆是否展開 */
  rdTplOp?: number;
  brief?: boolean;
  /** 「現場車輛」面板的分頁：car 車輛概況、call 呼叫支援 */
  flTab?: string;
  /** 按過幾次按鈕（同一句提示再出現時重新播放） */
  clkN?: number;
  /** 側欄點了待救者的位置：平面圖上要閃的格子 */
  see?: { f: number; c: number; t: number } | null;
  /** 車禍道路配置模式、道路視圖（縮放與平移）、道路視圖按鈕區 */
  road?: boolean; rv?: any; rdHits?: any[];
  /** 道路配置圖上方按鈕的下緣（窄螢幕會換行） */
  rdBt?: number;
  B?: any; drag?: any; hov?: any; lastClk?: any; pin?: any; /** 右鍵選單的目標空間、最後一次是觸控 */
  mnu?: { f: number; c: number } | null; touch?: boolean; pmsg?: any; sqp?: any; tgC?: any; tp?: any; vis?: any; vs?: any; vt?: any;
  /** 戰術畫面車輛位置與朝向（js/tac/draw/tac-draw-ops.js） */
  tv?: Record<number, { x: number; y: number; vert: boolean; s: string; len: number; wid: number; gs?: number; ar?: number; foot?: number; rot?: number }>;
  lblPre?: number[][];
  /** 消防栓畫在哪裡（站點避開） */
  hydP?: number[] | null;
  /** 雙指縮放檢視（src/ui/pinch.ts） */
  vz?: ViewZoom | null;
  /** 固定的地圖尺寸、看得到的地圖範圍、滑鼠中鍵拖曳起點（js/tac/ui/tac-cam.js） */
  pl?: { key: string; ih: number; t: number; w: number; h: number } | null;
  vr?: { x: number; y: number; w: number; h: number; xl: number };
  mid?: { x: number; y: number; on: boolean } | null;
}

/** 危險物品列管場所（js/sim/prev-haz.js） */
interface HazSite {
  id: number;
  /** 類型（HAZ_T 的鍵：gas、lpg、chem、cold、dust、bess） */
  t: string;
  n: string;
  addr: string;
  x: number; y: number; ax: number; ay: number;
  /** 合規率 0.15～0.97 */
  comp: number;
  /** 上次檢查日（0 為未檢查） */
  last: number;
  /** 限期改善的複查期限日（0 為無） */
  re: number;
  nInsp: number;
  nViol: number;
  /** 停工改善至該日；寬限至該日；寬限究責扣分；曾遭關說免罰 */
  shut?: number; grace?: number; gracePen?: number; lob?: number;
  /** 連續合格次數、自主管理示範場所 */
  good?: number; demo?: number;
  /** 收受禮品（至該日）；檢舉未處理（至該日）；檢舉未現場查核究責扣分；不公布違規名單 */
  gift?: number; tipIgn?: number; tipPen?: number; hide?: number;
}

interface GameState {
  /** 督察室因公受傷／因公殉職賠償與職安事故調查狀態（js/sim/duty-injury.js） */
  lod?: LodState;
  /** 歷史性案件結案戰史紀錄（js/tac/hist/tac-hist-ops.js） */
  histLog?: HistLogEntry[];
  /** 緊急救護科預立醫囑科技樹解鎖狀態（js/sim/ems-proto.js） */
  emsDc?: { busy: Record<string, number>; msu: number; n: number };
  /** 衛生局保守度：c 0～100、暫停中的醫囑（到期日）、異動紀錄、最近出事日 */
  doh?: { c: number; susp: Record<string, number>; log: Array<{ day: number; d: number; why: string }>; bad: number; next?: number; /** 和衛生局合作降低的保守度：當天已降、累計 */ coop?: { day: number; got: number; sum: number } };
  /** 前瞻救護成功紀錄（新聞與感謝函） */
  emsFu?: {
    q: Array<{ id: number; due: number; r?: any }>;
    log: Array<{ id: number; name: string; day0: number; grade: string; fu: { day: number; txt: string; good: number; why: string } }>;
    done: number;
    /** 每週救護品質檢討（js/sim/ems-week.js）：本週起始日、累積中、已完成 */
    wk?: { d0: number; cur: any; list: any[] };
  };
  emsAdv?: { log: Array<{ day: number; t: number; k: string; n: string; addr: string; thx: number }>; thx: number; dohDay?: number };
  emsProto?: {
    /** 舊代號已併入合併後的節點 */
    mg?: number;
    unlocked: Record<string, number>;
    /** 已遷移為兩階段（1＝線上醫療指導、2＝預立醫囑）的存檔標記 */
    lv2?: number;
    /** 已購置的共用設備（如 IV Pump） */
    infra?: Record<string, number>;
    /** 第一階段累積的執行件數與起算日（升級為預立醫囑的條件） */
    prac?: Record<string, { n: number; d: number }>;
    skill?: number;
    train?: number;
    err?: { minor: number; mod: number; sev: number; paid: number };
  };
  /** 救護案件五等品質評價紀錄（js/sim/ems-eval.js） */
  emsEval?: { counts: Record<string, number>; log: any[] };
}
interface Squad {
  /** 倒地或重傷致因（供督察室職安調查報告引用） */
  downWhy?: string;
  /** 車禍道路場面：電池連續作業秒數、換電池剩餘秒數、已提醒動力管拉不到 */
  batT?: number;
  batW?: number;
  hoseW?: number;
  /** 戒護水線已充水、已提醒停太遠；已判定過電動車未斷電 */
  cvlOn?: number;
  cvlW?: number;
  evW?: number;
}

// ===== 歷史性案件（js/tac/tac-hist*.js）具體型別定義 =====

/** 歷史性案件戰區站點鍵值 */

/** 歷史性案件總覽分頁 */
type HistOvTab = 'cmd' | 'site' | 'med' | 'rd';

/** 歷史性案件手拉動線種類 */
type HistRouteKind = 'fireIn' | 'in' | 'out' | 'out2';

/** 救護車進場銜接模式 */
type HistAmbMode = 'stage' | 'direct';

/** 檢傷分級 */
type TriageSeverity = 'red' | 'yellow' | 'green';

/** 戰術現場傷患資料 */
interface TacticalPatient {
  sev: TriageSeverity;
  hp?: number;
  cont?: number;
  t?: number;
  st?: string;
  hosp?: number;
  id?: number;
  [key: string]: any;
}

/** 歷史總覽中央作業區格 */
interface HistCoreCell {
  gx: number;
  gy: number;
  w: number;
  h: number;
  secIdx: number;
  link?: number;
}

/** 歷史總覽周邊可運用空間 */
interface HistSpace {
  id: string;
  gx: number;
  gy: number;
  side: TacSide | string;
  ty: string;
  /** 商家種類（ty 為 'shop' 時；js/tac/hist/tac-hist-shops.js） */
  shop?: string;
  name: string;
  ic: string;
  size: number;
  exposure: number;
  exits: number;
  indoor: number;
  special?: number;
  accepts: string[];
  perk: string;
  col: string;
  police: number;
  stations: string[];
  /** 勘查狀態：0 未勘查、1 勘查中、2 可用、3 婉拒借用（src/sim/hist-phase.ts） */
  sv?: 0 | 1 | 2 | 3;
  svT?: number;
  svD?: number;
  /** 各站點搭設進度 0..1 */
  rdy?: Record<string, number>;
}

/** 歷史總覽聯外醫院出口 */
interface HistHospExit {
  gx: number;
  gy: number;
  side: TacSide | string;
  hospIdx: number;
  name: string;
  lvl: number;
  dist?: number;
  [key: string]: any;
}

/** 歷史總覽封路格 */
interface HistBlockedRoad {
  gx: number;
  gy: number;
  why: string;
}

/** 歷史總覽 8×8 沙盤狀態 */
interface HistMap {
  cols: number;
  rows: number;
  core: HistCoreCell[];
  spaces: HistSpace[];
  hospExits: HistHospExit[];
  blockedRoads: HistBlockedRoad[];
  selSpace: string | null;
  selStn: string | null;
  inited?: number;
}

/** 警力／交管增援在途批次 */
interface HistPolicePending {
  kind: 'traffic' | 'bao' | 'yijiao' | string;
  eta: number;
  qty: number;
  lbl: string;
}

/** 警力與路口交通指揮人力狀態 */
interface HistPoliceSup {
  autoT: number;
  autoWaves: number;
  baseBonus: number;
  trafficCap: number;
  baoCap: number;
  yijiaoCap: number;
  reqTrafficN: number;
  reqBaoN: number;
  reqYijiaoN: number;
  reqTrafficCd: number;
  reqBaoCd: number;
  reqYijiaoCd: number;
  pending: HistPolicePending[];
}

/** 動線評量指標 */
interface HistRouteMetrics {
  validFireIn: boolean;
  validIn: boolean;
  validOut: boolean;
  validOut2: boolean;
  overlaps: string[];
  mitigatedOverlaps: string[];
  trafficPosts: number;
  hospExit: HistHospExit | null;
  flowMult: number;
  fireMult: number;
  status: string;
}

/** 總覽道路動態車輛／市民載體 */
interface HistRouteActor {
  uid?: number;
  cs?: string;
  code?: string;
  kind?: string;
  dir?: string;
  bay?: number;
  p: number;
  spd: number;
  path?: Array<[number, number]>;
  pts?: Array<[number, number]>;
  hospIdx?: number;
  sev?: TriageSeverity;
  col?: string;
  [key: string]: any;
}

/** 歷史總覽動線與交管狀態 */
interface HistRoutes {
  mode: HistRouteKind | null;
  ambMode: HistAmbMode;
  fireIn: Array<[number, number]>;
  inbound: Array<[number, number]>;
  outbound: Array<[number, number]>;
  outbound2: Array<[number, number]>;
  posts: Record<string, 'traffic' | 'yijiao' | ''>;
  ambActors: HistRouteActor[];
  fireActors: HistRouteActor[];
  civActors: HistRouteActor[];
  metrics: HistRouteMetrics;
  /** 這套動線是不是智慧配置畫的（穩妥解，總指揮調度分不給滿分） */
  auto?: number;
  _drawing?: boolean | null;
  _anchorMode?: string | null;
  _civCd?: number;
  _fireSpawnCd?: number;
}

/** 集中醫療站傷患記錄 */
interface HistMedPatient {
  id: number;
  secIdx: number;
  sev: TriageSeverity;
  hp: number;
  cont: number;
  ct?: number;
  t: number;
  triProg: number;
  reTriNote: string;
  treatProg: number;
  stabilized: number;
  reg: boolean;
  regProg: number;
  pri: number;
  order: number;
  pairId: number;
  hospIdx: number;
  fromNm: string;
}

/** 醫療站二次檢傷官狀態 */
interface HistMedTriOfficer {
  active: number;
  done: number;
  upgraded: number;
  downgraded: number;
}

/** 集中醫療站與後送官狀態 */
interface HistMedState {
  intake: HistMedPatient[];
  queue: HistMedPatient[];
  policy: 'auto' | 'red_first' | 'bus_batch' | string;
  medTab: 'red' | 'yellow' | 'green' | 'evac' | string;
  hospLoad: Record<number, number>;
  selPid: number | null;
  pairSel: number | null;
  nextPairId: number;
  nextOrder: number;
  txTotal: number;
  nextPid: number;
  triOfficer: HistMedTriOfficer;
}

/** 遺體暫置處狀態 */
interface HistMorgueState {
  open: number;
  bodies: number;
  exposed: number;
  warned: number;
}

/** 家屬等候區狀態 */
interface HistFamilyState {
  waiting: number;
  reunited: number;
  intrusionRisk: number;
  cd: number;
}

/** 直升機臨時降落場狀態 */
interface HistLzState {
  heli: {
    st: 'idle' | 'in' | 'landed' | 'out' | string;
    p: number;
    mode: '' | 'airlift' | string;
    cd: number;
    pid: number | null;
    airliftN: number;
  };
}

/** 集結區志工調度狀態 */
interface HistVolState {
  total: number;
  pool: number;
  asg: { med: number; rehab: number; family: number };
  musterT: number;
  max: number;
}

/** 總覽無線電通聯計時狀態 */
interface HistChatterState {
  nextT: number;
  idx: number;
  last: string | null;
}

/** 歷史總覽突發事件與聯訪／情資兩難狀態 */
interface HistEventState {
  windT: number;
  windDone: number;
  pressT: number;
  press: { id?: string; q?: string; opts?: Array<{ k: string; l: string; [key: string]: any }>; [key: string]: any } | null;
  pressDone: number;
  mediaIncT: number;
  mediaInc: { id: string; title: string; desc: string; opts: Array<{ k: string; l: string; [key: string]: any }>; [key: string]: any } | null;
  mediaIncUsed: string[];
  evacBoost: number;
  escSec: number;
  escWhy: string;
  downWarnN: number;
  pressGood: number;
  [key: string]: any;
}

/** 歷史總覽站點拖曳狀態 */
interface HistDragState {
  stnKey?: string;
  mx?: number;
  my?: number;
  [key: string]: any;
}

/** 歷史總覽畫布格線幾何快取 */
interface HistGridGeo {
  x: number;
  y: number;
  w: number;
  h: number;
  /** 路面寬（像素） */
  rd: number;
  /** 每一欄、每一列的邊界（格數＋1 個） */
  xs: number[];
  ys: number[];
}

/** 歷史性案件完整狀態（inc.hist） */
interface HistState {
  view: 'ov' | 'sec' | 'stn';
  /** 放錯地方、正在彈回工具盤的站點 */
  back?: { k: string; x: number; y: number; x0: number; y0: number; t: number } | null;
  ovTab?: HistOvTab;
  /** 總覽畫布點選的分區（右側面板高亮） */
  selSec?: number;
  stnView?: string | null;
  stageHold: number;
  cmds: Record<number, 'ai' | 'player'>;
  stageSide?: TacSide;
  evacSide?: TacSide | null;
  zones?: Record<string, TacSide>;
  morgue?: HistMorgueState;
  windWarn?: Record<string, number>;
  ev?: HistEventState;
  map?: HistMap | null;
  polSup?: HistPoliceSup;
  routes?: HistRoutes | null;
  med?: HistMedState;
  family?: HistFamilyState;
  lz?: HistLzState;
  vol?: HistVolState;
  rehabLog?: Array<{ t: number; cs: string; act: string; [key: string]: any }>;
  chatter?: HistChatterState;
  exitArmAt?: number;
  drag?: HistDragState | null;
  _gridGeo?: HistGridGeo;
  trStgSent?: number;
  trStgInit?: number;
  trTook?: number;
  /** 總覽「作業區部署車輛」是否展開（沒按過依車數決定） */
  depOn?: boolean;
  /** 預定站點：空間勘查完成後進駐 */
  want?: Record<string, { sp: string; auto: number }>;
  /** 待勘查空間佇列 */
  svQ?: string[];
}

/** 歷史性案件結案戰史紀錄 */
interface HistLogEntry {
  id: number;
  day: number;
  k: string;
  nm: string;
  grade: string;
  avg: number;
  histSc: number;
  resc: number;
  tx: number;
  lost: number;
  secs: number;
}

/** 督察室因公傷亡案件 */
interface LodCase {
  id: number;
  kind: 'injury' | 'lodd' | string;
  st: 'open' | 'inv' | 'report' | 'closed' | string;
  day: number;
  due: number;
  incId: number | null;
  unitId: number | string | null;
  cs: string;
  incN: string;
  addr: string;
  cause: string;
  n: number;
  facts: {
    noRit: boolean;
    noAcc: boolean;
    earlyV: boolean;
    list: string[];
    faults: number;
  };
  baseComp: number;
  invMode: '' | 'int' | 'ext' | string;
  invDoneDay: number;
  decDue: number;
  report: Record<string, any> | null;
  decision: Record<string, any> | null;
  [key: string]: any;
}

/** 督察室因公傷亡調查總表 */
interface LodState {
  cases: LodCase[];
  hist: LodCase[];
  tot: { inj: number; lodd: number; death: number; paid: number };
  nextId: number;
}

declare function lodEnsure(): NonNullable<GameState['lod']>;
declare function lodPending(): number;
declare function lodRegister(
  inc: Incident,
  B: TacticalState | null,
  q: Squad | null,
  kind: 'injury' | 'lodd',
  reasonOverride?: string,
): LodCase | null;
declare function lodStartInv(id: number, mode: 'int' | 'ext'): boolean;
declare function lodBuildReport(c: LodCase): void;
declare function lodDecide(id: number, optKey: string, autoReason?: string): boolean;
declare function lodDaily(): void;
declare function hqLodHTML(): string;

// ===== 已遷移至 TypeScript ES Module（src/）並由 src/bridge.ts 橋接至全域的核心介面 =====
// core/rng.ts
declare var RNG_SEED: number;
declare var RNG_ST: number;
declare const RNG_QS: URLSearchParams;
declare function rngSeed(seed: number | string): number;
declare function rng(): number;
declare function rngFresh(): number;

// core/sfx.ts
declare const SFX: {
  on: boolean;
  vol: number;
  call: boolean;
  alert: boolean;
  radio: boolean;
  fx: boolean;
  chat: boolean;
  ctx: AudioContext | null;
  cd: Record<string, number>;
  unlocked: boolean; hush: boolean;
};
declare const SFX_PASSKEY_SPEC: {
  bloop: { start: number; dur: number; f0: number; f1: number; atk: number };
  gap1: number;
  chirp1: { start: number; dur: number; f0: number; f1: number; atk: number };
  gap2: number;
  chirp2: { start: number; dur: number; f0: number; f1: number; atk: number };
  totalDur: number;
};
declare const SFX_PTT_SPEC: {
  order: {
    t1: { start: number; atk: number; decay: number; f0: number; f1: number };
    gap: number;
    t2: { start: number; atk: number; decay: number; f0: number; f1: number };
    totalDur: number;
  };
  disp: {
    t1: { start: number; atk: number; decay: number; f0: number; f1: number };
    gap: number;
    t2: { start: number; atk: number; decay: number; f0: number; f1: number };
    totalDur: number;
  };
  hpFreq: number;
  bpFreq: number;
  bpQ: number;
};
declare function sfxCtx(): AudioContext | null;
declare function sfxCall(lv: number, cat?: string): void;
declare function sfxRings(n: number): void;
declare function sfxRingNotes(n: number): (readonly [number, number, number, number?, OscillatorType?, number?])[];
declare function sfxAlert(kind?: string): void;
declare function sfxRadio(prio?: number | boolean): void;
declare function sfxPasskey(): void;
declare function sfxPtt(kind?: string): void;
declare function sfxLowAir(): void;
declare function sfxBreach(): void;
declare function sfxFlashbang(): void;
declare function sfxWater(): void;
declare function sfxGlassBurst(): void;
declare function sfxForceWin(): void;
declare function sfxOpenWin(): void;
declare function sfxForceDoor(panel?: boolean): void;
declare function sfxCutSaw(): void;
declare function sfxFlashover(): void;
declare function sfxBackdraft(): void;
declare function sfxEngineStart(pan?: number): void;
declare function sfxAmbDoor(open?: boolean): void;
declare function sfxDoorOpen(): void;
declare function sfxDoorPulse(openSec?: number): void;
declare function sfxHydrant(kind?: string): void;
declare function sfxGun(kind?: string, n?: number, pan?: number): void;
declare function sfxDog(kind?: string, pan?: number): void;
declare function sfxCat(kind?: string, pan?: number): void;
declare function sfxSmokeChirp(pan?: number): void;
declare function sfxBlast(big?: number, far?: boolean): void;
declare function sfxCollapse(big?: number, far?: boolean): void;
declare function sfxEvacHorn(): void;
declare function sfxQuake(big?: number): void;
declare function sfxRollDoor(): void;
declare function sfxAmbMuffle(on: boolean): void;
declare function sfxFireEvt(k: 'creak' | 'pop' | 'fall' | 'hit', pan?: number): void;
interface SayNow {
  h: number;
  rain: boolean;
  wind: boolean;
}
type SayRule = readonly [RegExp, readonly [number, number] | null, ('rain' | 'wind' | 'dry')?];
declare const SAY_CALL: readonly SayRule[];
declare const SAY_TALK: readonly SayRule[];
declare function hourIn(h: number, a: number, b: number): boolean;
declare function sayFits(rules: readonly SayRule[], text: string | readonly string[], now: SayNow): boolean;
declare function sfxAmbTick(
  lv: {
    fire?: number;
    water?: number;
    pump?: number;
    pumpRpm?: number;
    pass?: number;
    hyd?: number;
    traffic?: number;
    ppv?: number;
    rig?: number;
    extg?: number;
    radio?: number;
    crowd?: number;
    smoke?: number;
    hydr?: number;
    rsaw?: number;
    csaw?: number;
    boat?: number;
    rain?: number;
    wind?: number;
    desk?: number;
  } | null,
): void;
declare function sfxRescue(): void;
declare function sfxAch(): void;
declare function sfxClear(): void;
declare function sfxPanelHTML(): string;

// core/chatter.ts
declare const CHAT: {
  q: Array<{ cs: string; s: string; opt?: { bg?: boolean; strat?: number; urgent?: boolean; stress?: number } | null }>;
  busy: boolean;
  nextAt: number;
  timer: ReturnType<typeof setTimeout> | null;
};
declare const CHAT_STRESS_SPEC: ReadonlyArray<{
  rateMul: number;
  pitchMul: number;
  fkMul: number;
  bedGain: number;
  tailGain: number;
  tailDur: number;
  drive: number;
  lfoHz: number;
  lfoSpan: number;
  lfoDepth: number;
  pauseMul: number;
  volBoost: number;
}>;
declare function chatStress(
  s: string,
  opt?: { bg?: boolean; strat?: number; urgent?: boolean; stress?: number } | null,
): 0 | 1 | 2;
declare function chatSpeak(
  cs: string,
  s: string,
  opt?: { bg?: boolean; strat?: number; urgent?: boolean; stress?: number } | null,
): number;
declare function chatSay(
  cs?: string,
  s?: string,
  opt?: { bg?: boolean; strat?: number; urgent?: boolean; stress?: number } | null,
): void;
declare function chatFlush(): void;

// ui/dom.ts
declare function $(id: string): any;
declare function esc(s: unknown): string;
declare function morph(el: Element | null, html: string): void;

// ui/toast.ts & ui/density.ts & ui/host.ts
declare function uiToast(
  title: string,
  detail?: string,
  tone?: 'info' | 'ok' | 'warn' | 'err',
  durationMs?: number,
): void;
declare function uiDensityGet(): 'comfortable' | 'compact';
declare function uiDensityToggle(): 'comfortable' | 'compact';
declare function registerUiHost(host: Record<string, any>): void;

// ui/help.ts
declare var helpOn: boolean;
declare function helpOpen(): void;
declare function helpClose(): void;
declare function helpToggle(): void;
declare function migrateStorageKeys(store?: Storage | null): number;
/** localStorage 是否可讀寫（src/core/storage.ts） */
declare function storageAvailable(): boolean;
declare function getSimSpeed(): 1 | 2 | 4;
declare function setSimSpeed(v: number): 1 | 2 | 4;
declare function stepSimSpeed(dir: 1 | -1, cycle?: boolean): 1 | 2 | 4;
declare function speedWatch(st: {
  inc: Array<{ id: number; train?: unknown; req?: unknown; tac?: { mayday?: number } | null; tacS?: Array<{ mayday?: number }> | null }>;
  sday?: { sched?: { hide?: boolean } | null; cur?: unknown } | null;
  autoDispatch?: boolean;
  major?: (inc: any) => boolean;
}): string;
declare function speedWatchReset(): void;
/** 手機版面判斷（src/ui/layout.ts） */
declare const PHONE_MQ: string;
/** 交接漣漪（src/ui/legacy.ts） */
declare function legacyActs(): {
  day: number;
  disp: number;
  nurse: number;
  cert: boolean;
  emtp: boolean;
  volTier: number;
  tac: number;
  newStn: boolean;
  morale: number;
  term: number;
};
declare function legacyRescue(): boolean;
declare function legacyShift(a?: ReturnType<typeof legacyActs>): number;
/** 台詞的出現條件與挑選（src/ui/lines.ts） */
type TextCond = import('./src/ui/lines').LineCond;
type LineCtx = import('./src/ui/lines').LineCtx;
type TextLine = import('./src/ui/lines').Line<string>;
declare function lineAll(ls: readonly TextLine[]): string[];
declare function lineDays(c: TextCond, days: Readonly<Record<number, string>>): TextLine[];
declare function lineCtx(day?: number): LineCtx;
declare function lineFirst(ls: readonly TextLine[], x?: LineCtx): string | undefined;
declare function lineOk(c: TextCond, x: LineCtx): boolean;
declare function lineSince(x: LineCtx, d: number, n: number): boolean;
declare function lineGroup(c: TextCond, ls: readonly TextLine[]): TextLine[];
/** 局長信箱（src/ui/mailbox.ts） */
declare function mailLetters(): Array<{
  k: string;
  from: string;
  subj: string;
  body: string;
  tone: 'ask' | 'thanks' | 'worry' | 'old';
  go?: { tab?: string; label: string };
}>;
declare function mailHeader(): string;
declare function isPhone(): boolean;
/** 雙指縮放／平移（src/ui/pinch.ts） */
interface ViewZoom {
  z: number;
  x: number;
  y: number;
  key?: string;
  /** 上一格的倍率；和這一格相同時 snap 為真 */
  z0?: number;
  snap?: boolean;
}
declare const VIEW_ZOOM_MAX: number;
declare function viewZoomNew(key?: string): ViewZoom;
declare function viewZoomed(v: ViewZoom | null | undefined): boolean;
declare function viewToWorld(v: ViewZoom | null | undefined, sx: number, sy: number): { x: number; y: number };
declare function viewClamp(v: ViewZoom, w: number, h: number): ViewZoom;
declare function viewZoomAt(v: ViewZoom, f: number, sx: number, sy: number, w: number, h: number, dx?: number, dy?: number): ViewZoom;
declare function attachPinch(
  el: HTMLElement,
  h: {
    start?: () => void;
    move: (f: number, cx: number, cy: number, dx: number, dy: number) => void;
    end?: () => void;
  },
): { active: () => boolean };
/** 歷史性案件分階段開設規則（src/sim/hist-phase.ts） */
type HistPhaseEvent =
  | { t: 'svStart'; sp: HistSpace }
  | { t: 'svDone'; sp: HistSpace; fail: boolean }
  | { t: 'built'; sp: HistSpace; k: string };
declare const TAC_HIST_SETUP_T: Readonly<Record<string, number>>;
declare const TAC_HIST_SV_MAX: number;
declare const TAC_HIST_SV_NO: Readonly<Record<string, string>>;
declare function tacHistSvOf(sp: HistSpace | null | undefined): 0 | 1 | 2 | 3;
declare function tacHistRdy(sp: HistSpace | null | undefined, k: string): number;
declare function tacHistSvDur(sp: HistSpace): number;
declare function histSvFail(incId: number | string, sp: HistSpace): boolean;
declare function histSvBegin(sp: HistSpace): void;
declare function histSvActive(spaces: readonly HistSpace[]): number;
declare function histPhaseAdvance(incId: number | string, spaces: HistSpace[], queue: string[], dt: number): HistPhaseEvent[];

// ui/cmd-palette.ts
declare var cmdPaletteOn: boolean;

// sim/traffic.ts
interface Unit {
  /** 車況（0–100） */
  cond?: number;
  /** 累計出勤次數 */
  runs?: number;
  /** 配發日（遊戲日） */
  born?: number;
  /** 大修次數 */
  ovh?: number;
  /** 備用車：1 備用、2 頂替中 */
  rsv?: number;
  /** 頂替的原車 id */
  sub?: number | null;
  /** 戰略路況壅塞等級（0 順暢、1 車多緩行、2 嚴重塞車） */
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
declare function roadNameAt(x: number, y: number, onHw?: boolean): string;
declare var mapTrafficOn: boolean;
declare function registerTrafficWorld(adapter: Record<string, any>): void;
declare function trafficRebuildGrid(instant?: boolean): void;
declare function trafficStep(dt: number): void;
declare function trafficPhase(simTime?: number): {
  id: string;
  label: string;
  base: number;
  color: string;
  tide: string;
  tideLabel: string;
};
declare function trafficDensityXY(x: number, y: number): number;
declare function trafficUnitSlow(u: Unit, tk: number): number;
declare function trafficSignalState(
  k: number,
  axis: 'ew' | 'ns',
  simTime?: number,
): 'green' | 'red' | 'outage' | 'none';
declare function trafficSignalLamp(
  k: number,
  axis: 'ew' | 'ns',
  simTime?: number,
): { s: 'green' | 'yellow' | 'red' | 'outage' | 'evp' | 'none'; left: number };
declare function trafficSignalNodes(): readonly number[];
declare function trafficFlashNodes(): readonly number[];
declare function trafficFlashMain(k: number): 'ew' | 'ns' | null;
declare function trafficStepSignal(u: Unit, tk: number, dt: number): number;
declare function trafficCrashFactor(u: Unit): number;
declare function trafficTryReroute(u: Unit): boolean;
declare function trafficHudSummary(): {
  label: string;
  color: string;
  jamCount: number;
  avg: number;
  tide: string;
  congestedPct: number;
  evpCount: number;
  tooltip: string;
};
declare function trafficSnapshot(): {
  phase: { id: string; label: string; base: number; color: string; tide: string; tideLabel: string };
  jams: ReadonlyArray<Record<string, any>>;
  avgDensity: number;
  congestedRatio: number;
  tideLabel: string;
  overlayOn: boolean;
  signalCount: number;
  evpCount: number;
};
declare function trafficDrawMap(
  ctx: CanvasRenderingContext2D,
  c: number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
): void;
declare function toggleMapTrafficOn(): boolean;

// sim/acct.ts
declare const ACCT_CAT: Readonly<Record<string, readonly [string, '收入' | '支出' | '收支']>>;
declare function registerAcctState(getter: () => { day: number; acct?: GameState['acct'] } | null): void;
declare function acctLog(cat: string, amt: number): void;
declare function acctSum(c: Record<string, number> | null | undefined): { inc: number; out: number; net: number };

// opinion/*
declare const OPINION: {
  collapsed: boolean;
  hist: Array<Record<string, any>>;
  viral?: Array<Record<string, any>>;
  news?: Array<{ tag: string; lv: string; text: string; hosp?: string; hospPost?: 1; hospBusyPost?: 1 }>;
  newsKey: string;
  feedKey: string;
  built: boolean;
};
declare const OP_CIVIC_NEWS: ReadonlyArray<{ tag: string; cat: string; tod: string; text: string }>;
declare const OP_CIVIC_COMMENTS: ReadonlyArray<{
  cat: string;
  mood: string;
  tod: string;
  style?: string;
  text: string;
}>;
declare function opPickReply(tgt: Record<string, any>, activeIds: ReadonlySet<number>, seed: string): string;
declare function opShortAddr(addr: unknown, casual?: boolean): string;
declare function opinionReset(): void;
declare function opinionEvent(
  type: string,
  inc: Incident | Record<string, any> | null | undefined,
  extra?: { pen?: number; rg?: number; [key: string]: any } | null,
): void;
declare function opinionViral(
  k: string,
  inc?: Incident | Record<string, any> | null,
  post?: { pool?: readonly string[]; pos?: boolean } | null,
): void;
declare function opinionHeadlines(): Array<Record<string, any>>;
declare function opinionComments(slotOverride?: number): Array<Record<string, any>>;
declare function opinionFeedTick(): Array<Record<string, any>>;
declare function opinionStatusLevel(): 'ok' | 'warn' | 'crit';
declare function opinionUpdate(): void;
declare function opinionToggle(): void;
declare function registerOpinionHost(host: Record<string, any>): void;

// ── 已遷移至 src/data/*.ts 的資料表（經 src/bridge.ts 掛到全域，供 js/ 傳統腳本型別檢查） ──
declare const VEH_TPL_KEY: typeof import('./src/data/veh-catalog').VEH_TPL_KEY;
declare const VEH_CATS: typeof import('./src/data/veh-catalog').VEH_CATS;
declare const VEH_BODY: typeof import('./src/data/veh-catalog').VEH_BODY & Record<string, any>;
declare const VEH_ITEMS: typeof import('./src/data/veh-items').VEH_ITEMS & Record<string, any>;
declare const VEH_CLASSES: typeof import('./src/data/veh-classes').VEH_CLASSES & Record<string, any>;
declare const VEH_CLASS_CODES: string[];
declare const POL_ST: typeof import('./src/data/support-states').POL_ST;
declare const EPA_ST: typeof import('./src/data/support-states').EPA_ST;
declare const CGA_ST: typeof import('./src/data/support-states').CGA_ST;
declare const DOC_ST: typeof import('./src/data/support-states').DOC_ST;
declare const KIND_SET: typeof import('./src/data/kind-groups').KIND_SET;
declare const opSeasonKey: () => string;
declare const CIV_WHO: typeof import('./src/data/kind-groups').CIV_WHO;
declare const CERTS: import('./src/data/certs').CertDef[];
declare const CERT_BY: Record<string, import('./src/data/certs').CertDef>;
declare const CERT_CATS: typeof import('./src/data/certs').CERT_CATS;
declare const CERT_TGT: typeof import('./src/data/certs').CERT_TGT;
declare const MED: MedCase[];
declare const EMS_PROTO_TIERS: string[];
declare const EMS_EQUIP_REQS: Record<string, import('./src/data/ems-tree').EmsEquipReq>;
declare const EMS_PROTO_TREE: import('./src/data/ems-tree').EmsProtoNode[];
declare const EMS_PROTO_OLD_ID: Record<string, string>;
/** 急診俯視圖登記可以說話的人：位置（公尺）、類別、由哪一類人回話、同一組的代號 */
type HospSay = (q: number[], tag: string, to?: string, rm?: string) => void;
interface TacticalState {
  /** 無關民眾：同棟其他住戶與管理室（js/tac/people/tac-bystander.js） */
  by?: any;
  /** 走到集合點的民眾（js/tac/people/tac-assembly.js） */
  asm?: any[];
  /** 開場時樓梯間就有煙 */
  stSmk?: boolean | number;
}
interface Squad {
  /** 屋外走到另一側的進度（遊戲秒） */
  wkS?: number;
  /** 正在走去哪一側 */
  wkTo?: string;
  /** 露天現場挑好的離場出口 */
  xe?: any;
  /** 收隊離場中，與下令的時刻 */
  lv?: number;
  lvT?: number;
  /** 詢問民眾：對象、指定先問的題目、下令前是否由玩家指揮（問完還原） */
  askP?: string;
  askK?: string;
  askPc?: number;
}
interface TacticalState {
  /** 船舶火警：船型、積水、抽水、海巡配合（js/tac/scenarios/tac-ship.js） */
  ship?: any;
  /** 岸邊建築火警：靠海的那一側與海巡巡防艇（js/tac/scenarios/tac-shore.js） */
  shore?: any;
}
interface TacticalState {
  /** 警察、海巡協助輕搜救：hold 待命、ask 開口請過、T 各組（js/tac/scenarios/tac-partner-search.js） */
  ps?: any;
}
interface Cell {
  /** 落水者抓著員警拋的救生圈：不再漂走、體力流失較慢 */
  buoy?: number;
}

/** 載入畫面（index.html 內嵌）；測試殼沒有這個物件 */
interface Window {
  hcfbBoot?: { stage(key: string, done: number, text?: string): void; start(): void; again(): void; done(): void };
}

/** 遊戲版本（package.json 的 version），由 scripts/build-bundle.js 寫入 */
declare const GAME_VER: string;

/** emsSkillEnsure()、hrEnsure()、hazEnsure()、certEnsure() 補齊欄位後的狀態 */
type WithFields<T, K extends keyof T> = T & { [P in K]-?: NonNullable<T[P]> };
type EmsSkillState = WithFields<NonNullable<GameState['emsProto']>, 'skill' | 'train' | 'err'>;
type HrState = WithFields<NonNullable<GameState['hr']>, 'pay' | 'hp' | 'load' | 'stopD' | 'care' | 'exh' | 'anonLog'>;
type HazState = WithFields<NonNullable<GameState['hz']>, 'dlg' | 'q' | 'rel' | 'old'>;
/** 已經掛上道路模型的現場；用 tacRdHas(B) 確認（js/tac/road/tac-road.js） */
/** 要播的警笛：[key, 型式, 音量, 種子, 左右] */
type SirenWant = [string, string, number, number, number?];
type RoadBoard = TacticalState & { traf: { rd: TacRoad } };
type PubState = WithFields<NonNullable<GameState['pub']>, 'spk' | 'rum'>;
/** 長時間的岸際搜索（js/sim/case-shore-find.js 的 sfLong） */
type ShoreSearch = Incident & { pm: { sf: { at: number } } };
type CertState = WithFields<NonNullable<GameState['cert']>, 'due'>;
