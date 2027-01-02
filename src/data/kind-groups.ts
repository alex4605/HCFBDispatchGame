// 案類分組：需要「這幾種案類」的判斷都寫在這裡，逐一列出完整代號，不用正規式猜（kid 會連 kidcall 一起抓到）
// 用法：KIND_SET.water.has(inc.k)。代號打錯、案類改名或刪除時，測試 100（tests/interact/12-kind-refs.js）會指出來

const set = (s: string): ReadonlySet<string> => new Set(s.split(/\s+/).filter(Boolean));

export const KIND_SET = {
  /** 生病、中毒、受熱而不是外傷：現場醫療處置不固定頸椎 */
  sickNotHurt: set('foodpois kidcar co sewer confined lift chem subchem nh3leak schoollab holdgas'),
  // ── 進線與地址 ──
  /** 戶外現場：報案人多半在路上，常以電桿、電箱、路燈編號報位置 */
  outdoor: set(`forest grassfire elec powerline tree sinkhole drainfall drown swift mob kayak fishing diveacc
    hypothermia mrescue search slide tentfire brawl armedfight crowd lonewolf heat sport kidcar animal roadrace farmroll wellfall paraglide
     shoremoto shorebody shorecold raft fieldcar pondcar`),
  /** 機場案件的地點 */
  airTerminal: set('lift crowd alarm smoke hazmat termfire feverflight'),
  airHangar: set('fact warehouse machine fall elec electro burn chem odor'),
  airApron: set(
    'aircraft airlanding hotbrake fuelspill cabinsmoke turbhurt precaut bombair aprhit hijack truckfire carfire tanker',
  ),
  /** 機場專屬、由機場消防隊優先出動的案件 */
  airOwn: set('aircraft airlanding hotbrake fuelspill cabinsmoke termfire precaut bombair aprhit hijack'),
  /** 港區專屬、一定在靠海碼頭的案件（船舶火警另外處理） */
  quay: set('crewsick oilspill carsea holdgas dgbox cranehit ferryhit'),
  /** 車輛跌落農田、魚塭：只在鄉間；車上坐好幾個人但一定沒有人受傷 */
  farmCar: set('fieldcar pondcar'),
  /** 為民服務：沒有立即的生命危險，民眾自己處理不來而請消防隊幫忙的事（成就「萬事屋」） */
  civic: set('bee snake animal lift ringstuck stuck playstuck flood tree signfall'),
  /** 化災：化學品、毒氣或可燃氣體外洩為主的案件（成就「不能比拇指大」）；實際進線每千件不到 0.15 件的
   *  schoollab、poolgas、nh3leak、subchem 與 terror 不列入，免得永遠收集不完 */
  hazchem: set('gas sewer chem dgbox tanker chemfire'),
  /** 救生：有人落水或困在水上，要從水裡、水邊救上來（成就「叫、叫、伸、拋、划」）；
   *  極罕見的 diveacc、找人或已無生命的岸際搜索，以及另有成就的 pondcar、raft 不列入 */
  lifesave: set('drown swift mob kayak fishing carsea'),
  /** 救護：成就「確認現場環境是否安全」要全部遇過的種類。實際進線每千件不到 2 件的（節慶、特定場所、機場港區等）不列入，
   *  免得永遠收集不完；沒有傷病患的電話（prank rant swat abuse fakesick misdial）與出勤車禍 ucrash 也不列入 */
  emsMeet:
    set(`ems moto homefall faint stroke psych ltc bathfall asthma kidfever hypogly seizure stairfall clinic drunk heat hypervent
    bikefall drunkdown dv polrtc doa sport suicall polinj gyn burn overdose kidcall crisis majortrauma selfharm polesc szawake
    choke dogbite watch traumaohca dialysis birth polfake co fishbone kidunres clinicana hsrmed polsta mealvol busfall`),
  /** 會燒在國道上的火警，地址報公里數 */
  hiwayFire: set('carfire truckfire tanker cargo gasstn'),
  /** 里長可能一起到場關心的災情 */
  villageChief: set('collapse flood slide mfire rooffire shopfire templefire oldhouse crowd tree sinkhole mci'),
  /** 語言不通不適用（當事人無法對話，或由醫護人員報案） */
  langSkip: set('raft shorebody shorecold doa doacrime traumaohca clinic gynclinic clinicana dialysis daycare'),
  /** 由診所醫護人員報案：說得清楚病況與門牌，不需要通譯，也不必安撫 */
  staffCall: set('clinic gynclinic clinicana dialysis'),
  /** 稽查公務 */
  insp: set('insp_fw insp_eq insp_ws'),

  // ── 救護 ──
  /** 病人是兒童；小朋友「報案」（kidcall、kidunres）的病人是家人，不算 */
  childPatient: set('kidfever kidcar birth daycare'),
  /** 不適用現場終止急救：創傷、溺水、兒童、低體溫、中毒等可逆原因 */
  noTor: set(`traumaohca majortrauma drown mob kayak swift diveacc kidfever kidcar daycare birth hypothermia hypogly co
    overdose`),
  /** 送醫時誰會同行，依案件地點分（js/sim/ems-kin.js）；沒列到的看戶外、車禍與地標，其餘算住家 */
  kinNone:
    set(`watch misdial drunk drunkdown dv abuse fakesick rant kidcall kidunres inmate ucrash shorecold feverflight turbhurt crewsick
    suicall swat`),
  kinSchool: set('campus schoolfood examsick daycare'),
  kinWork: set('electro fingercut farmspray eyechem'),
  kinCare: set('ltc postcare beautyinj dental mealvol'),
  kinVenue:
    set(`hsrmed apmed concert banquet gyminj hotspring firewalk mahjong chiroinj blooddon hairdye foodpois alcgel choke
    pilgrim ferryhit`),
  kinRoad: set('traumaohca majortrauma mobscoot dogbite'),
  /** 送醫須專科處置 */
  needSpecialist: set('majortrauma traumaohca stroke'),
  /** 兒童墜落、受困車內：處理的人心理負擔較重 */
  childTrauma: set('kidcar balcony'),
  /** 現場環境帶來的傷情 */
  sceneWet: set('carsea shorecold drown swift mob kayak flood diveacc ship'),
  /** 岸邊建築火警：旁邊就是海時，海巡巡防艇會到場從海上射水 */
  shoreFire: set(`mfire hifire fact deptfire skyscraper hospfire warehouse farmfire tinfire chemfire market nursing dorm
    acfire gasblast rooffire shopfire ktvfire templefire oldhouse officefire cramfire garagefire arcadefire jossshop hotelfire
    ductfire coldstore barnfire cinemafire dustexp`),
  sceneCrush: set(
    'aprhit cranehit collapse gasblast dustexp crane scaffold machine escalator shutter spokefoot fencespike parktower farmroll train derail slide',
  ),
  sceneCrash: set('rtc hiway pileup buscrash'),
  /** 保暖裝備有幫助的救助 */
  warmRescue: set('pondcar carsea shoremoto drown swift mob kayak mrescue hypothermia'),

  // ── 救助與人員安全 ──
  /** 第一時間可能未尋獲，轉岸際搜索 */
  shoreMiss: set('drown swift mob kayak'),
  /** 職災類別：水域、遭受暴力 */
  riskWater: set('pondcar carsea drown swift mob kayak flood shore shoremoto'),
  riskViolence: set('drunk drunkdown psych crisis suicall inmate rant brawl armedfight'),
  /** 隊員態度特別容易被看見：情緒危機、酒醉 */
  moodCrisis: set('psych crisis suicall rant dv'),
  moodDrunk: set('drunk drunkdown psych rant'),
  /** 不拿來說笑的案件 */
  grave: set(`traumaohca kidfever kidcar kidcall kidunres suicall selfharm crisis collapse tactical crowd lonewolf
    terror hijack mci dv shore shoremoto shorebody`),

  /** 搜索型、不必破壞：默契高的警方會主動協助輕搜救（海巡看案類的 cga 欄位） */
  partnerSearch: set('carsea search mrescue hypothermia drown swift mob kayak fishing diveacc shore shoremoto'),

  // ── 戰術現場 ──
  /** 每格較大的廠區、較大的大樓 */
  hugeSite: set('warehouse coldstore chemfire wastefire landfill'),
  largeSite: set('deptfire hospfire'),
  /** 停著一架客機的機坪與跑道 */
  airPlane: set('aircraft airlanding hotbrake fuelspill cabinsmoke turbhurt precaut bombair aprhit hijack'), // 現場有一架出事的飛機
  jetSite: set('airlanding hotbrake fuelspill cabinsmoke aprhit hijack'),
  /** 五、六層就有連結送水管的大型場所 */
  standpipe: set('deptfire hospfire skyscraper nursing'),
  /** 多為固定玻璃帷幕 */
  curtainWall: set('skyscraper deptfire ktvfire'),
  /** 儲藏室、機房多為鋼門 */
  steelDoor: set('fact warehouse coldstore chem chemfire subchem tinfire farmfire'),
  /** 老舊住宅格局 */
  oldHouse: set('mfire rooffire shopfire oldhouse dorm cook cookodor hifire acfire gasblast alarm'),
  /** 先用 2.5 吋大口徑水線 */
  bigHose: set('hifire fact market warehouse coldstore chemfire'),
  /** 泡沫有用的火 */
  foam: set('chemfire tanker gasstn airlanding fuelspill evfire carfire'),
  /** 有護理人員在場的機構 */
  careFacility: set('nursing hospfire'),

  // ── 現場喊話依場所補充 ──
  sayPlant: set('fact warehouse coldstore tinfire farmfire cargo dustexp'),
  sayTower: set('hifire skyscraper deptfire dorm ktvfire hotelfire officefire'),
  sayMarket: set('market nightmkt'),
  sayElec: set('evfire bessfire acfire solarfire elec powerline scrapfire'),
  sayFuel: set('chemfire tanker gasstn subchem gasblast'),
  sayWild: set('grassfire forest tentfire joss'),
  sayVehicle: set('carfire truckfire garbtruck busfire tunnel'),
  sayKitchen: set('cook cookodor alarm smokerep smoke'),
  sayShip: set('ship'),

  // ── 地圖與現場畫面 ──
  /** 現場在水邊的空地，不畫建築 */
  shoreScene: set('raft shore shoremoto shorebody shorecold crewsick oilspill carsea'),
  /** 除了一般建築火警，畫面上也看得到火焰與濃煙的火警（船舶有自己的畫法） */
  visFire:
    set(`deptfire skyscraper dorm hospfire nursing market nightmkt ktvfire hotelfire officefire ductfire cramfire garagefire arcadefire jossshop coldstore barnfire cinemafire termfire templefire shopfire rooffire oldhouse
    warehouse chemfire farmfire tinfire dustexp bessfire cargo gasstn wastefire landfill scrapfire grassfire tentfire
    joss carfire truckfire garbtruck busfire evfire solarfire acfire elec`),
  /** 其中火勢小的：單一車輛、設備或雜物 */
  smallFire: set('carfire garbtruck busfire evfire acfire solarfire elec joss tentfire scrapfire'),

  // ── 新聞與輿情 ──
  newsViolence: set('brawl armedfight polinj terror lonewolf tactical hijack'),
  newsChem: set('dgbox chem chemfire gas gasstn gasblast poolgas co nh3leak subchem odor tanker dustexp'),
  newsUtility: set('tree smokerep powerline elec flood sinkhole slide'),
  newsDuty: set('insp_fw insp_eq insp_ws bee animal hoax alarm'),
  newsTraffic: set('rtc polrtc moto pileup hiway buscrash derail bikefall ucrash'),
  newsMci: set('mci'),
  /** 死亡、自傷、家暴等：留言不配顏文字 */
  newsSerious: set(
    'odor dv suicall crisis selfharm psych campus overdose doa doacrime shore shoremoto shorebody shorecold drown hijack',
  ),
  /** 隔天不做後續報導 */
  newsNoFollow: set('odor dv suicall crisis selfharm psych campus doa doacrime shore shoremoto shorebody shorecold'),
  /** 起火的是住家：屋主可能在門外等，可以派人去問 */
  askOwner: set(
    'mfire rooffire shopfire jossshop arcadefire oldhouse hifire skyscraper cook smoke cookodor acfire gasblast',
  ),
  /** 災情擴大時觸發報平安與捐款話題 */
  newsDisaster: set('collapse gasblast terror airlanding derail mci skyscraper'),
};

/** 現場可以詢問的民眾是誰；沒列到的是住戶 */
export const CIV_WHO: ReadonlyArray<readonly [string, ReadonlySet<string>]> = [
  ['護理人員', set('nursing hospfire')],
  [
    '員工',
    set(
      'fact warehouse coldstore chemfire tinfire wastefire landfill majorind gasstn chem machine cargo nh3leak dustexp bessfire',
    ),
  ],
  ['店員', set('cinemafire deptfire market ktvfire hotelfire ductfire escalator')],
  ['飼主', set('barnfire')],
  ['廟方人員', set('templefire')],
  ['攤商', set('nightmkt')],
  ['移工', set('dorm')],
  [
    '目擊民眾',
    set(
      'drown swift flood fishing diveacc mob kayak tree slide grassfire forest brawl armedfight polinj lonewolf carsea',
    ),
  ],
  ['農友', set('fieldcar')],
  ['養殖戶', set('pondcar')],
  ['清潔隊員', set('garbtruck')],
  ['保養廠師傅', set('garagefire')],
  ['會館人員', set('banquet')],
  ['公車司機', set('busfire')],
  ['大樓管理員', set('officefire')],
  ['目擊駕駛', set('rtc hiway pileup buscrash kidcar carfire truckfire tanker tunnel')],
  ['站務員', set('train transit derail subchem')],
  [
    '機場人員',
    set('aircraft airlanding hotbrake fuelspill cabinsmoke termfire turbhurt precaut bombair aprhit hijack'),
  ],
  ['港區人員', set('crewsick oilspill holdgas dgbox cranehit')],
  ['乘客', set('ferryhit')],
  ['船員', set('ship')],
  ['老師', set('schoollab campus cramfire')],
  ['救生員', set('poolgas')],
  ['工班領班', set('crane sinkhole sewer confined drainfall scaffold fall')],
  ['現場人員', set('crowd elec powerline foodpois mci terror')],
  ['同行山友', set('mrescue search hypothermia tentfire')],
  ['管理員', set('lift height balcony')],
  ['家屬', set('forced')],
];
