// 器材相容展開、案件器材需求對照與需求編組（車載器材表見 equipment.js）
'use strict';
function eqExpand(set) {
  for (const k of Array.from(set)) {
    const al = EQ_COMPAT[k];
    if (al) for (const a of al) set.add(a);
  }
  return set;
}
function eqSet(u) {
  if (!u._eq || u._eqTp !== !!u.tp) {
    u._eq = eqExpand(new Set(carries(u)));
    u._eqTp = !!u.tp;
  }
  return u._eq;
}
const INVS = {};
function invSet(c) {
  return (
    INVS[c] || (INVS[c] = eqExpand(new Set((EQ[c] || []).concat(EQCOM).concat(c === '91' || c === '95' ? EQALS : []))))
  );
}
function codesFor(items) {
  const out = [];
  for (const c in EQ) {
    const inv = invSet(c);
    if (items.every((i) => inv.has(i))) out.push(c);
  }
  return out;
}
const needsALS = (items) => (items.some((i) => EQALS.indexOf(i) >= 0) ? 1 : 0);
const EQK = {
  water: { l: '水線與瞄子' },
  supply: { l: '大量供水器材' },
  aerial: { l: '雲梯與救生氣墊' },
  rescue: { l: '重型救助器材' },
  vent: { l: '排煙設備' },
  foam: { l: '泡沫瞄與泡沫桶' },
  hazmat: { l: '化學防護與偵檢' },
  ems: { l: '救護處置' },
  cmd: { l: '指揮幕僚與通信' },
  marine: { l: '水域救生裝備' },
  robot: { l: '遙控射水機器人' },
  manpower: { l: '人力支援與搬運' },
  detect: { l: '偵檢與監測器材' },
  usar: { l: '都市搜救專業能量' },
  insp: { l: '稽查裝備' },
  mci: { l: '大量傷患器材' },
  decon: { l: '化災區劃與除污' },
  rtf: { l: 'RTF 戰術醫療編組' },
};
const GB = (k, n, als) => mkGroup(k, n, als);
const BITEM = {
  water: ['水線與分水器', '1.5 吋瞄子'],
  supply: ['12 噸水庫', '大口徑供水線'],
  aerial: ['雲梯與工作平台', '救生氣墊'],
  rescue: ['油壓撐開器', '頂舉氣墊', '破壞器材組'],
  vent: ['正壓排煙機', '負壓排煙機與排煙管'],
  foam: ['泡沫瞄與泡沫桶', '泡沫原液槽'],
  hazmat: ['化學防護衣', '五用氣體偵測器'],
  ems: ['擔架', '長背板', '生命徵象監視器（12 導程）'],
  cmd: ['指揮幕僚席', '無線電中繼台', '人員管制板'],
  marine: ['充氣救生艇與舷外機', '救生衣與拋繩袋'],
  robot: ['遙控消防機器人', '遙控射水砲'],
  manpower: ['人力編組', 'LED 充電式泛光工作燈'],
  detect: ['五用氣體偵測器'],
  usar: ['生命探測器', '搜救犬', 'USAR 搜救人員'],
  insp: ['稽查表單與執法記錄器'],
  mci: ['檢傷帆布組', '檢傷標籤'],
  decon: ['A 級防護衣', '除污走廊器材', '警戒旗與區劃帶'],
  rtf: ['彈道頭盔與防彈衣'],
};
const KITEM = {
  mfire: {
    water: ['水線與分水器', '2.5 吋瞄子', '攻擊包'],
    supply: ['12 噸水庫', '大口徑供水線'],
    aerial: ['雲梯與工作平台', '救生氣墊'],
    rescue: ['破壞器材組', '熱顯像儀（TIC）'],
  },
  hifire: { water: ['朝天瞄', '2.5 吋瞄子', '水線與分水器'], aerial: ['雲梯與工作平台', '雲梯瞄子', '救生氣墊'] },
  fact: { water: ['2.5 吋瞄子', '4 吋進水硬管'], foam: ['泡沫瞄與泡沫桶', '泡沫原液槽'] },
  forest: {
    water: ['1.5 吋瞄子', '水線與分水器'],
    supply: ['12 噸水庫', '移動式砲塔'],
    rescue: ['軍刀鋸', '破壞器材組'],
  },
  market: { water: ['2.5 吋瞄子', '朝天瞄', '水線與分水器'], vent: ['正壓排煙機', '負壓排煙機與排煙管'] },
  nursing: {
    water: ['水線與分水器', '2.5 吋瞄子'],
    aerial: ['雲梯與工作平台', '救生氣墊'],
    ems: ['擔架', '搬運椅', '氧氣與甦醒球'],
    rescue: ['破壞器材組', '熱顯像儀（TIC）'],
  },
  smoke: {
    vent: ['正壓排煙機', '負壓排煙機與排煙管'],
    water: ['水線與分水器', '水霧瞄子'],
    ems: ['氧氣與甦醒球', '生命徵象監視器（12 導程）'],
  },
  tunnel: { vent: ['正壓排煙機', '負壓排煙機與排煙管'], water: ['水線與分水器', '2.5 吋瞄子'] },
  carfire: { water: ['水線與分水器', '1.5 吋瞄子'] },
  truckfire: { foam: ['泡沫瞄與泡沫桶', '泡沫原液槽'], water: ['2.5 吋瞄子', '水線與分水器'] },
  gasstn: { foam: ['泡沫瞄與泡沫桶', '大容量 B 類原液槽'], water: ['大口徑瞄子', '水線與分水器'] },
  elec: { water: ['水霧瞄子', '水線與分水器'], cmd: ['人員管制板', '現場照明'] },
  gas: { water: ['水霧瞄子', '水線與分水器'], detect: ['五用氣體偵測器'], cmd: ['人員管制板', '擴音器'] },
  chem: {
    hazmat: ['化學防護衣', '檢知管與試紙', '阻漏工具組'],
    water: ['水霧瞄子', '水線與分水器'],
    ems: ['氧氣與甦醒球', '生命徵象監視器（12 導程）'],
  },
  hazmat: { cmd: ['人員管制板', '擴音器'], water: ['水霧瞄子', '水線與分水器'], detect: ['五用氣體偵測器'] },
  ship: {
    rescue: ['油壓撐開器', '破壞器材組'],
    marine: ['充氣救生艇與舷外機', '救生衣與拋繩袋'],
    foam: ['泡沫瞄與泡沫桶', '泡沫原液槽'],
    water: ['2.5 吋瞄子', '水線與分水器'],
  },
  cargo: {
    foam: ['泡沫瞄與泡沫桶', '泡沫原液槽'],
    supply: ['12 噸水庫', '移動式砲塔'],
    water: ['2.5 吋瞄子', '水線與分水器'],
  },
  aircraft: {
    foam: ['大流量泡沫砲', '乾粉滅火系統'],
    hazmat: ['化學防護衣', '五用氣體偵測器'],
    ems: ['擔架', '長背板', '外傷急救包'],
    rescue: ['油壓撐開器', '破壞器材組'],
  },
  rtc: {
    rescue: ['油壓撐開器', '頂舉氣墊', '破壞器材組'],
    ems: ['長背板', '頸圈', '外傷急救包'],
    water: ['水線與分水器', '交通錐與閃燈'],
    cmd: ['人員管制板', '現場照明'],
  },
  hiway: {
    rescue: ['油壓撐開器', '軍刀鋸', '頂舉氣墊'],
    ems: ['長背板', '外傷急救包'],
    water: ['水線與分水器', '交通錐與閃燈'],
    cmd: ['人員管制板', '擴音器'],
  },
  train: {
    rescue: ['油壓撐開器', 'Shoring 支撐器材', '軍刀鋸'],
    ems: ['長背板', '外傷急救包'],
    water: ['水線與分水器', '交通錐與閃燈'],
    cmd: ['人員管制板', '擴音器'],
  },
  derail: {
    rescue: ['油壓撐開器', 'Shoring 支撐器材', '軍刀鋸'],
    ems: ['長背板', '外傷急救包'],
    mci: ['檢傷帆布組', '檢傷標籤'],
    water: ['水線與分水器', '交通錐與閃燈'],
    cmd: ['人員管制板', '擴音器'],
  },
  collapse: {
    rescue: ['Shoring 支撐器材', '生命探測器', '軍刀鋸'],
    robot: ['遙控消防機器人', '遙控射水砲'],
    ems: ['擔架', '長背板', '外傷急救包'],
    cmd: ['指揮幕僚席', '人員管制板'],
    water: ['水線與分水器'],
  },
  crane: {
    rescue: ['Shoring 支撐器材', '油壓撐開器', '軍刀鋸'],
    aerial: ['雲梯與工作平台'],
    ems: ['長背板', '外傷急救包'],
    cmd: ['人員管制板', '現場照明'],
  },
  slide: {
    rescue: ['生命探測器', 'Shoring 支撐器材', '破壞器材組'],
    ems: ['擔架', '保暖器材'],
    cmd: ['指揮幕僚席', '擴音器'],
    water: ['水線與分水器'],
  },
  confined: {
    rescue: ['繩索與三腳架', '氣瓶灌充機', 'SKED 軟式擔架'],
    vent: ['正壓排煙機', '負壓排煙機與排煙管'],
    detect: ['五用氣體偵測器'],
    ems: ['氧氣與甦醒球', '生命徵象監視器（12 導程）'],
    cmd: ['人員管制板'],
  },
  fall: {
    rescue: ['SKED 軟式擔架', '繩索與三腳架', '頂舉氣墊'],
    ems: ['長背板', '頸圈', '外傷急救包'],
    aerial: ['雲梯與工作平台', '雲梯瞄子'],
  },
  mrescue: {
    rescue: ['繩索與三腳架', 'SKED 軟式擔架', '擴音器'],
    ems: ['擔架', '保暖器材'],
    cmd: ['戰術白板與圖資', '無線電中繼台'],
    manpower: ['人力編組', 'LED 充電式泛光工作燈'],
  },
  drown: {
    marine: ['充氣救生艇與舷外機', '水域搜索裝備'],
    rescue: ['繩索與三腳架', 'SKED 軟式擔架'],
    ems: ['擔架', '保暖器材', '氧氣與甦醒球'],
  },
  shoremoto: { marine: ['充氣救生艇與舷外機', '水域搜索裝備'], manpower: ['人力編組', 'LED 充電式泛光工作燈'] },
  raft: { marine: ['充氣救生艇與舷外機', '救生衣與拋繩袋'], manpower: ['人力編組', 'LED 充電式泛光工作燈'] },
  shorebody: { ems: ['生命徵象監視器（12 導程）'] },
  shorecold: { ems: ['保暖器材', '生命徵象監視器（12 導程）', '擔架'] },
  flood: { supply: ['移動式抽水幫浦', '沙包與導水板'], manpower: ['人力編組', 'LED 充電式泛光工作燈'] },
  lift: { rescue: ['電梯開門器材', '破壞器材組'], manpower: ['人力編組', 'LED 充電式泛光工作燈'] },
  bee: { rescue: ['防蜂衣', '捕蜂網具與伸縮桿'] },
  animal: { rescue: ['捕蛇夾與捕犬網', '運輸籠'] },
  snake: { rescue: ['捕蛇夾與捕犬網', '運輸籠'] },
  ringstuck: { rescue: ['破壞器材組'] },
  drainfall: { rescue: ['繩索與三腳架', 'SKED 軟式擔架', '五用氣體偵測器'] },
  fishing: { rescue: ['繩索與三腳架', 'SKED 軟式擔架', '擴音器'] },
  diveacc: { rescue: ['繩索與三腳架', 'SKED 軟式擔架'] },
  tree: { rescue: ['鏈鋸', '繩索與三腳架'], manpower: ['人力編組', '交通錐與閃燈'] },
  search: {
    rescue: ['擴音器', '繩索與三腳架', '熱顯像儀（TIC）'],
    cmd: ['戰術白板與圖資', '無線電中繼台', '空拍機'],
    ems: ['擔架', '保暖器材'],
    manpower: ['人力編組', 'LED 充電式泛光工作燈'],
  },
  mci: {
    ems: ['擔架', '搬運椅', '外傷急救包'],
    cmd: ['檢傷標籤', '人員管制板', '擴音器'],
    manpower: ['人力編組', 'LED 充電式泛光工作燈'],
    rescue: ['SKED 軟式擔架', '頂舉氣墊'],
  },
  co: {
    ems: ['氧氣與甦醒球', '生命徵象監視器（12 導程）'],
    vent: ['正壓排煙機', '負壓排煙機與排煙管'],
    detect: ['五用氣體偵測器'],
    manpower: ['人力編組', 'LED 充電式泛光工作燈'],
  },
  psych: { ems: ['約束器材', '生命徵象監視器（12 導程）', '擔架'], manpower: ['人力編組', 'LED 充電式泛光工作燈'] },
  dv: { ems: ['外傷急救包', '生命徵象監視器（12 導程）', '擔架'], manpower: ['人力編組', 'LED 充電式泛光工作燈'] },
  campus: { ems: ['生命徵象監視器（12 導程）', '外傷急救包', '擔架'] },
  suicall: { ems: ['生命徵象監視器（12 導程）', '擔架'], manpower: ['人力編組', 'LED 充電式泛光工作燈'] },
  selfharm: { ems: ['外傷急救包', '約束器材', '擔架'], manpower: ['人力編組', 'LED 充電式泛光工作燈'] },
  hypervent: { ems: ['生命徵象監視器（12 導程）', '氧氣與甦醒球'] },
  crisis: {
    rescue: ['繩索與三腳架', 'SKED 軟式擔架'],
    ems: ['約束器材', '外傷急救包'],
    cmd: ['指揮幕僚席', '人員管制板'],
  },
  birth: { ems: ['急產包', '小兒包', '氧氣與甦醒球'] },
  ems: { ems: ['擔架', '生命徵象監視器（12 導程）', '外傷急救包'], manpower: ['人力編組', 'LED 充電式泛光工作燈'] },
  polinj: { ems: ['外傷急救包', '生命徵象監視器（12 導程）', '擔架'] },
  polsta: { ems: ['生命徵象監視器（12 導程）', 'IV 輸液包', '擔架'] },
  polesc: { ems: ['擔架', '約束器材'] },
  polrtc: { ems: ['長背板', '頸圈', '外傷急救包'] },
  polfake: { ems: ['生命徵象監視器（12 導程）', '擔架'] },
  sewer: {
    rescue: ['繩索與三腳架', '氣瓶灌充機', 'SKED 軟式擔架'],
    vent: ['正壓排煙機', '負壓排煙機與排煙管'],
    detect: ['五用氣體偵測器'],
    ems: ['高級呼吸道套組', '氧氣與甦醒球'],
    cmd: ['人員管制板'],
  },
  alarm: { water: ['水線與分水器', '1.5 吋瞄子'], manpower: ['人力編組', 'LED 充電式泛光工作燈'] },
  clinic: { ems: ['擔架', '生命徵象監視器（12 導程）', 'IV 輸液包'] },
  gynclinic: { ems: ['擔架', 'IV 輸液包', '急救藥品'] },
  clinicana: { ems: ['擔架', '高級呼吸道套組', '急救藥品'] },
  ltc: { ems: ['擔架', '氧氣與甦醒球', '生命徵象監視器（12 導程）'], manpower: ['人力編組', 'LED 充電式泛光工作燈'] },
  forced: {
    rescue: ['破壞器材組', '油壓剪'],
    ems: ['擔架', '生命徵象監視器（12 導程）'],
    manpower: ['人力編組', 'LED 充電式泛光工作燈'],
  },
  doa: { ems: ['生命徵象監視器（12 導程）', 'AED'] },
  doacrime: { ems: ['生命徵象監視器（12 導程）', 'AED'] },
  brawl: { ems: ['外傷急救包', '生命徵象監視器（12 導程）', '擔架'], manpower: ['人力編組', 'LED 充電式泛光工作燈'] },
  traumaohca: { ems: ['高級呼吸道套組', 'AED', '長背板'] },
  majortrauma: { ems: ['高級呼吸道套組', '外傷急救包', '長背板'] },
  sinkhole: {
    rescue: ['繩索與三腳架', 'SKED 軟式擔架', '頂舉氣墊'],
    cmd: ['人員管制板', '現場照明'],
    manpower: ['人力編組', '交通錐與閃燈'],
  },
  powerline: { manpower: ['人力編組', '交通錐與閃燈'], water: ['交通錐與閃燈'] },
  kidcar: { rescue: ['破壞器材組'], ems: ['小兒包', '生命徵象監視器（12 導程）', 'IV 輸液包'] },
  machine: { rescue: ['油壓剪', '油壓撐開器', '軍刀鋸'], ems: ['高級呼吸道套組', '外傷急救包'] },
  stuck: { rescue: ['油壓剪', '破壞器材組'] },
  dogbite: { ems: ['外傷急救包', '擔架'] },
  burn: { ems: ['燒燙傷包', '生命徵象監視器（12 導程）'] },
  electro: { ems: ['AED', '高級呼吸道套組', '燒燙傷包'] },
  grassfire: { water: ['1.5 吋瞄子', '水線與分水器'], manpower: ['人力編組', 'LED 充電式泛光工作燈'] },
  garbtruck: { water: ['1.5 吋瞄子', '水線與分水器'], foam: ['泡沫瞄與泡沫桶'], manpower: ['交通錐與閃燈'] },
  busfire: {
    water: ['1.5 吋瞄子', '水線與分水器'],
    rescue: ['破壞器材組'],
    ems: ['高級呼吸道套組', '燒燙傷包'],
    manpower: ['交通錐與閃燈'],
  },
  spokefoot: { rescue: ['油壓剪', '破壞器材組'], ems: ['外傷急救包'] },
  dental: { ems: ['高級呼吸道套組', '生命徵象監視器（12 導程）'] },
  pilgrim: { ems: ['IV 輸液包', '生命徵象監視器（12 導程）'] },
  ktvfire: {
    water: ['1.5 吋瞄子', '水線與分水器'],
    vent: ['正壓排煙機', '負壓排煙機與排煙管'],
    aerial: ['雲梯與工作平台', '救生氣墊'],
    ems: ['高級呼吸道套組', '生命徵象監視器（12 導程）'],
    cmd: ['人員管制板'],
  },
  hotelfire: {
    water: ['1.5 吋瞄子', '水線與分水器'],
    vent: ['正壓排煙機', '負壓排煙機與排煙管'],
    aerial: ['雲梯與工作平台', '救生氣墊'],
    ems: ['高級呼吸道套組', '生命徵象監視器（12 導程）'],
    cmd: ['人員管制板'],
  },
  shopfire: {
    water: ['1.5 吋瞄子', '水線與分水器'],
    aerial: ['雲梯與工作平台', '救生氣墊'],
    rescue: ['破壞器材組', '軍刀鋸'],
    ems: ['燒燙傷包', '高級呼吸道套組'],
  },
  busfall: { ems: ['外傷急救包', '擔架'] },
  daycare: { ems: ['高級呼吸道套組', '生命徵象監視器（12 導程）'] },
  mealvol: { ems: ['生命徵象監視器（12 導程）', '擔架'] },
  mahjong: { ems: ['AED', '生命徵象監視器（12 導程）'] },
  templefire: { water: ['2.5 吋瞄子', '水線與分水器'], ems: ['燒燙傷包'], cmd: ['人員管制板'] },
  firewalk: { ems: ['燒燙傷包'] },
  roadrace: { ems: ['AED', 'IV 輸液包', '生命徵象監視器（12 導程）'] },
  hotspring: { ems: ['AED', '生命徵象監視器（12 導程）'] },
  gyminj: { ems: ['外傷急救包', '生命徵象監視器（12 導程）'] },
  ductfire: {
    water: ['1.5 吋瞄子', '水線與分水器'],
    aerial: ['雲梯與工作平台'],
    ems: ['燒燙傷包', '高級呼吸道套組'],
    cmd: ['人員管制板'],
  },
  fingercut: { ems: ['外傷急救包', 'IV 輸液包'] },
  fishbone: { ems: ['高級呼吸道套組', '生命徵象監視器（12 導程）'] },
  altsick: { ems: ['生命徵象監視器（12 導程）', '擔架'] },
  officefire: {
    water: ['1.5 吋瞄子', '水線與分水器'],
    vent: ['正壓排煙機', '負壓排煙機與排煙管'],
    aerial: ['雲梯與工作平台'],
    ems: ['高級呼吸道套組'],
    cmd: ['人員管制板'],
  },
  oldhouse: {
    water: ['1.5 吋瞄子', '水線與分水器'],
    rescue: ['破壞器材組'],
    ems: ['燒燙傷包', '高級呼吸道套組'],
    cmd: ['人員管制板'],
  },
  chiroinj: { ems: ['擔架', '生命徵象監視器（12 導程）'] },
  blooddon: { ems: ['生命徵象監視器（12 導程）', '外傷急救包'] },
  examsick: { ems: ['生命徵象監視器（12 導程）', 'IV 輸液包'] },
  hairdye: { ems: ['高級呼吸道套組', 'IV 輸液包'] },
  shutter: { rescue: ['油壓撐開器', '破壞器材組', '軍刀鋸'], ems: ['外傷急救包'] },
  escalator: { rescue: ['破壞器材組', '軍刀鋸', '油壓撐開器'], ems: ['外傷急救包'] },
  parktower: { rescue: ['繩索與三腳架', '油壓撐開器'], aerial: ['雲梯與工作平台'], ems: ['外傷急救包', '擔架'] },
  farmroll: { rescue: ['油壓撐開器', '油壓剪'], ems: ['外傷急救包', '擔架'] },
  rooffire: {
    water: ['1.5 吋瞄子', '水線與分水器'],
    aerial: ['雲梯與工作平台', '救生氣墊'],
    rescue: ['破壞器材組', '軍刀鋸'],
    ems: ['燒燙傷包', '高級呼吸道套組'],
    cmd: ['人員管制板'],
  },
  landfill: { water: ['2.5 吋瞄子', '水線與分水器'], supply: ['12 噸水庫', '移動式砲塔'], cmd: ['人員管制板'] },
  wastefire: { water: ['2.5 吋瞄子', '水線與分水器'], supply: ['12 噸水庫', '移動式砲塔'], vent: ['正壓排煙機'] },
  drunk: { ems: ['外傷急救包', '生命徵象監視器（12 導程）'], manpower: ['人力編組', 'LED 充電式泛光工作燈'] },
  evfire: { water: ['水線與分水器', '2.5 吋瞄子'], supply: ['12 噸水庫', '移動式砲塔'], cmd: ['人員管制板'] },
  solarfire: { water: ['水霧瞄子', '水線與分水器'], aerial: ['雲梯與工作平台'], cmd: ['人員管制板'] },
  height: {
    aerial: ['雲梯與工作平台', '救生氣墊'],
    rescue: ['繩索與三腳架', 'SKED 軟式擔架'],
    ems: ['長背板', '外傷急救包'],
  },
  swift: {
    marine: ['充氣救生艇與舷外機', '救生衣與拋繩袋'],
    rescue: ['繩索與三腳架'],
    ems: ['保暖器材', '生命徵象監視器（12 導程）'],
    cmd: ['人員管制板'],
  },
  crowd: {
    ems: ['外傷急救包', '擔架', '生命徵象監視器（12 導程）'],
    mci: ['檢傷帆布組', '檢傷標籤'],
    cmd: ['擴音器', '人員管制板'],
    manpower: ['人力編組', 'LED 充電式泛光工作燈'],
  },
  overdose: { ems: ['高級呼吸道套組', '急救藥品', '生命徵象監視器（12 導程）'] },
  transit: {
    rescue: ['油壓撐開器', '頂舉氣墊', '破壞器材組'],
    ems: ['長背板', '外傷急救包'],
    cmd: ['人員管制板', '擴音器'],
  },
  mob: { marine: ['充氣救生艇與舷外機', '救生衣與拋繩袋'], ems: ['氧氣與甦醒球', '保暖器材'] },
  hypothermia: {
    rescue: ['SKED 軟式擔架', '繩索與三腳架'],
    ems: ['保暖器材', '生命徵象監視器（12 導程）'],
    manpower: ['人力編組', 'LED 充電式泛光工作燈'],
  },
  buscrash: {
    rescue: ['油壓撐開器', '頂舉氣墊', '破壞器材組'],
    mci: ['檢傷帆布組', '檢傷標籤'],
    cmd: ['指揮幕僚席', '人員管制板'],
  },
  poolgas: {
    decon: ['A 級防護衣', '除污走廊器材', '警戒旗與區劃帶'],
    detect: ['五用氣體偵測器'],
    mci: ['檢傷帆布組', '檢傷標籤'],
    vent: ['正壓排煙機'],
  },
  airlanding: {
    foam: ['泡沫瞄與泡沫桶', '大容量 B 類原液槽'],
    mci: ['檢傷帆布組', '檢傷標籤'],
    rescue: ['油壓撐開器', '破壞器材組'],
  },
  majorind: {
    rescue: ['Shoring 支撐器材', '生命探測器', '軍刀鋸'],
    mci: ['檢傷帆布組', '檢傷標籤'],
    aerial: ['雲梯與工作平台'],
  },
  pileup: {
    rescue: ['油壓撐開器', '頂舉氣墊', '軍刀鋸'],
    mci: ['檢傷帆布組', '檢傷標籤'],
    water: ['水線與分水器', '交通錐與閃燈'],
  },
  deptfire: {
    water: ['水線與分水器', '2.5 吋瞄子'],
    aerial: ['雲梯與工作平台', '救生氣墊'],
    vent: ['正壓排煙機', '負壓排煙機與排煙管'],
    mci: ['檢傷帆布組', '檢傷標籤'],
  },
  gasblast: {
    water: ['水霧瞄子', '水線與分水器'],
    rescue: ['Shoring 支撐器材', '生命探測器'],
    detect: ['五用氣體偵測器'],
    mci: ['檢傷帆布組', '檢傷標籤'],
  },
  tanker: {
    decon: ['A 級防護衣', '除污走廊器材', '警戒旗與區劃帶'],
    hazmat: ['阻漏工具組', '檢知管與試紙'],
    foam: ['泡沫瞄與泡沫桶', '大容量 B 類原液槽'],
    water: ['水霧瞄子', '水線與分水器'],
  },
  armedfight: {
    ems: ['高級呼吸道套組', '外傷急救包', '擔架'],
    rtf: ['彈道頭盔與防彈衣'],
    cmd: ['人員管制板', '無線電中繼台'],
    manpower: ['人力編組'],
  },
  terror: {
    ems: ['高級呼吸道套組', '外傷急救包', '擔架'],
    rtf: ['彈道頭盔與防彈衣'],
    hazmat: ['化學防護衣', '神經毒劑偵檢器'],
    decon: ['A 級防護衣', '除污走廊器材'],
    mci: ['檢傷帆布組', '檢傷標籤'],
    usar: ['瓦礫搜索器材', '支撐器材'],
    cmd: ['檢傷標籤', '人員管制板', '無線電中繼台'],
  },
  lonewolf: {
    ems: ['高級呼吸道套組', '外傷急救包', '擔架'],
    rtf: ['彈道頭盔與防彈衣'],
    cmd: ['檢傷標籤', '人員管制板', '無線電中繼台'],
    manpower: ['人力編組', 'LED 充電式泛光工作燈'],
  },
  skyscraper: {
    water: ['水線與分水器', '2.5 吋瞄子', '朝天瞄'],
    aerial: ['雲梯與工作平台', '救生氣墊'],
    vent: ['正壓排煙機', '負壓排煙機與排煙管'],
    cmd: ['指揮幕僚席', '無線電中繼台', '人員管制板'],
    rescue: ['RIT 快速救援包', '破壞器材組'],
  },
  dorm: {
    water: ['水線與分水器', '2.5 吋瞄子'],
    aerial: ['雲梯與工作平台', '救生氣墊'],
    cmd: ['人員管制板', '擴音器'],
    rescue: ['破壞器材組', '熱顯像儀（TIC）'],
    manpower: ['人力編組', 'LED 充電式泛光工作燈'],
  },
  hospfire: {
    water: ['水線與分水器', '1.5 吋瞄子'],
    ems: ['擔架', '搬運椅', '氧氣與甦醒球'],
    cmd: ['指揮幕僚席', '人員管制板'],
    manpower: ['人力編組', 'LED 充電式泛光工作燈'],
    vent: ['正壓排煙機', '負壓排煙機與排煙管'],
  },
  chemfire: {
    water: ['水霧瞄子', '水線與分水器'],
    foam: ['泡沫瞄與泡沫桶', '大容量 B 類原液槽'],
    hazmat: ['化學防護衣', '五用氣體偵測器'],
    detect: ['五用氣體偵測器'],
    cmd: ['指揮幕僚席', '人員管制板'],
  },
  farmfire: { water: ['1.5 吋瞄子', '水線與分水器'], supply: ['12 噸水庫', '移動式抽水幫浦'] },
  warehouse: {
    water: ['2.5 吋瞄子', '水線與分水器'],
    supply: ['12 噸水庫', '大口徑供水線'],
    aerial: ['雲梯與工作平台', '雲梯瞄子'],
    vent: ['正壓排煙機'],
  },
  odor: {
    rescue: ['破壞器材組', '油壓剪'],
    ems: ['生命徵象監視器（12 導程）'],
    manpower: ['人力編組', 'LED 充電式泛光工作燈'],
  },
  moto: { ems: ['長背板', '頸圈', '外傷急救包'], manpower: ['人力編組', '交通錐與閃燈'] },
  homefall: { ems: ['長背板', '搬運椅', '生命徵象監視器（12 導程）'], manpower: ['人力編組', 'LED 充電式泛光工作燈'] },
  choke: { ems: ['高級呼吸道套組', '急救藥品', '氧氣與甦醒球'] },
  kidfever: { ems: ['小兒包', '生命徵象監視器（12 導程）'] },
  heat: { ems: ['生命徵象監視器（12 導程）', 'IV 輸液包'] },
  gyn: { ems: ['高級呼吸道套組', '急救藥品', 'IV 輸液包'] },
  faint: { ems: ['生命徵象監視器（12 導程）', '擔架'] },
  sport: { ems: ['外傷急救包', '擔架'] },
  kayak: { marine: ['充氣救生艇與舷外機', '救生衣與拋繩袋'], ems: ['保暖器材', '生命徵象監視器（12 導程）'] },
  watch: { ems: ['外傷急救包', '生命徵象監視器（12 導程）'] },
  cook: { water: ['水線與分水器', '1.5 吋瞄子'], manpower: ['人力編組', 'LED 充電式泛光工作燈'] },
  cookodor: { water: ['水線與分水器'], rescue: ['破壞器材組'], manpower: ['人力編組', 'LED 充電式泛光工作燈'] },
  nh3leak: {
    hazmat: ['A 級氣密防護衣', '五用氣體偵測器（含 NH₃）'],
    decon: ['除污走廊器材', '大量清水沖淋'],
    ems: ['擔架', '氧氣面罩與洗眼器材'],
  },
  dustexp: {
    water: ['水霧瞄子', '水線與分水器'],
    usar: ['生命探測器', 'Shoring 支撐器材'],
    ems: ['檢傷帆布組', '燒燙傷敷料'],
  },
  bessfire: {
    water: ['2.5 吋瞄子', '水線與分水器'],
    supply: ['12 噸水庫', '移動式砲塔'],
    robot: ['遙控消防機器人', '遙控射水砲'],
    cmd: ['指揮幕僚席', '人員管制板'],
  },
  scaffold: {
    rescue: ['Shoring 支撐器材', '繩索與三腳架', '頂舉氣墊'],
    aerial: ['雲梯與工作平台', '救生氣墊'],
    ems: ['長背板', '外傷急救包'],
    cmd: ['人員管制板', '現場照明'],
  },
  nightmkt: {
    water: ['水霧瞄子', '水線與分水器'],
    rescue: ['Shoring 支撐器材', '破壞器材組'],
    detect: ['五用氣體偵測器'],
    mci: ['檢傷帆布組', '檢傷標籤'],
  },
  subchem: {
    decon: ['A 級防護衣', '除污走廊器材', '警戒旗與區劃帶'],
    hazmat: ['化學防護衣', '五用氣體偵測器', '檢知管與試紙'],
    rescue: ['油壓撐開器', '破壞器材組'],
    mci: ['檢傷帆布組', '檢傷標籤'],
    vent: ['正壓排煙機'],
  },
};
const CODEQ = {
  搜: 'usar',
  11: 'water',
  16: 'water',
  57: 'foam',
  機: 'foam',
  61: 'supply',
  21: 'aerial',
  31: 'aerial',
  71: 'rescue',
  75: 'vent',
  51: 'hazmat',
  91: 'ems',
  95: 'ems',
  41: 'cmd',
  艇: 'marine',
  履: 'robot',
};
function shuf(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = a[i];
    a[i] = a[j];
    a[j] = t;
  }
  return a;
}
function mkItems(k, n, als, pool) {
  const P = (pool || BITEM[k] || []).slice();
  if (k === 'ems' && als) for (const x of ['急救藥品', '高級呼吸道套組']) if (P.indexOf(x) < 0) P.unshift(x);
  if (!P.length) return [];
  const out = [{ it: P[0], n: n }];
  const rest = shuf(P.slice(1));
  const take = Math.min(rest.length, 1 + Math.floor(rng() * 2));
  for (let i = 0; i < take; i++) {
    const cnt = Math.max(1, Math.min(n, 1 + Math.floor(rng() * Math.max(1, n - 1))));
    out.push({ it: rest[i], n: cnt });
  }
  return out.map((o) => ({
    item: o.it,
    l: o.it,
    n: o.n,
    c: codesFor([o.it]),
    als: needsALS([o.it]),
    k,
    items: [o.it],
  }));
}
function mkGroup(k, n, als, items) {
  const it = (items || BITEM[k] || []).slice();
  if (k === 'ems' && als) for (const x of ['高級呼吸道套組', '急救藥品']) if (it.indexOf(x) < 0) it.unshift(x);
  const a = needsALS(it);
  return { c: codesFor(it), n, l: EQK[k].l + (a ? '（ALS）' : ''), als: a, k, items: it };
}
const G = (c, n, l, als) => {
  const k = CODEQ[c[0]];
  if (!k) return { c, n, l, als: als || 0, items: [] };
  return mkGroup(k, n, als);
};
