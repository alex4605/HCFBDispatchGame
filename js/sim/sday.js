// 特殊日系統：颱風、豪雨、地震、停電
// 隨機發生（約每 10～15 日一次）＋局本部「災害管理科」手動演練挑戰；重大等級第 20 日後才會出現。
// 流程：預警（地震無預警）→ 災害期間額外進線＋道路減速 → 結束結算（中央災害準備金與評鑑）。
'use strict';
// 事件定義：lv 名稱、預警秒數、持續秒數、平均進線間隔（一般／重大），pool：[案類, 權重, 位置, 僅重大]
// 位置：w＝臨河海、m＝山區鄉間、f＝低窪淹水區、空白＝市區（停電則限停電區內）
const SDAY = {
  typhoon: {
    n: '颱風',
    ic: '🌀',
    lv: ['颱風', '強烈颱風'],
    lead: [200, 240],
    dur: [170, 240],
    iv: [13, 8.5],
    warn: ['中央氣象署發布海上陸上颱風警報，暴風圈預計今晚觸陸', '強烈颱風警報：暴風圈半徑擴大，預計直撲高屏地區'],
    pool: [
      ['tree', 5],
      ['signfall', 2.5],
      ['powerline', 3],
      ['flood', 3, 'f'],
      ['swift', 1.4, 'w'],
      ['slide', 1.4, 'm'],
      ['moto', 1.4],
      ['rtc', 1],
      ['lift', 1],
      ['mob', 0.8, 'w'],
      ['collapse', 0.5, '', 1],
      ['scaffold', 0.5, '', 1],
    ],
  },
  rain: {
    n: '豪雨',
    ic: '🌧️',
    lv: ['豪雨', '超大豪雨'],
    lead: [110, 150],
    dur: [140, 190],
    iv: [14, 9],
    warn: ['滯留鋒面南移，中央氣象署發布豪雨特報', '西南氣流增強，發布超大豪雨特報：24 小時累積雨量恐逾 500 毫米'],
    pool: [
      ['flood', 6, 'f'],
      ['swift', 2, 'w'],
      ['slide', 2, 'm'],
      ['sinkhole', 1.5],
      ['drainfall', 1.4],
      ['powerline', 1],
      ['rtc', 1.4],
      ['moto', 1],
      ['mob', 0.6, 'w'],
    ],
  },
  quake: {
    n: '地震',
    ic: '🫨',
    lv: ['有感地震', '強烈地震'],
    lead: [0, 0],
    dur: [110, 170],
    iv: [19, 11],
    burst: [4, 9],
    warn: ['', ''],
    pool: [
      ['lift', 4],
      ['gas', 3],
      ['homefall', 2],
      ['mfire', 2],
      ['powerline', 1],
      ['fall', 1],
      ['collapse', 0.6, '', 1],
      ['gasblast', 0.5, '', 1],
      ['majorind', 0.4, '', 1],
      ['mci', 0.3, '', 1],
    ],
  },
  outage: {
    n: '停電',
    ic: '🔌',
    lv: ['區域停電', '全市大停電'],
    lead: [60, 45],
    dur: [120, 180],
    iv: [10, 6.5],
    warn: ['電力公司通報：變電所設備異常，預計將執行分區輪流停電', '電力公司通報：電廠機組跳脫，全市即將大範圍停電'],
    pool: [
      ['smokerep', 7],
      ['lift', 3],
      ['co', 2],
      ['ventpwr', 2],
      ['rtc', 1.5],
      ['mfire', 0.6],
    ],
  },
  wildfire: {
    n: '山林大火',
    ic: '🔥',
    lv: ['乾旱林火警戒', '重大焚風山林大火'],
    lead: [130, 170],
    dur: [190, 250],
    iv: [22, 14],
    warn: [
      '連續乾旱與強風來襲，林業署與氣象署發布山林火災紅色警戒，山區濕度驟降',
      '強烈焚風與極端乾旱：氣象署發布重大山林大火特報，山區聚落面臨延燒威脅',
    ],
    pool: [
      ['grassfire', 5, 'm'],
      ['tentfire', 2, 'm'],
      ['powerline', 1.6, 'm'],
      ['smoke', 1.2],
      ['mfire', 1.1, 'm'],
      ['heat', 1.2],
      ['asthma', 1.2],
    ],
  },
  resilience: {
    n: '全國城鎮韌性防空演習',
    ic: '🪖',
    lv: ['全國城鎮韌性防空演習', '全國城鎮韌性防空演習（高壓測試）'],
    lead: [120, 160],
    dur: [180, 240],
    iv: [22, 15],
    warn: [
      '行政院與市政府啟動「全國城鎮韌性防空演習」動員：市區多處演練無人機撞擊未爆彈（UXO）、空襲防護與重要設施反特攻',
      '全國城鎮韌性防空演習（高壓測試）動員：防空警報、紅軍反特攻、無人機未爆彈、毒化與戰傷大傷救護同步展開',
    ],
    pool: [
      ['hazmat', 2.4],
      ['mfire', 3.2],
      ['collapse', 1.3],
      ['tactical', 1.5],
      ['terror', 0.45, '', 1],
      ['mci', 0.85],
      ['chem', 1.0],
      ['powerline', 1.6],
      ['ventpwr', 1.4],
      ['lift', 1.4],
    ],
  },
};
// 應變措施（萬元；重大等級 ×1.5）。ev 限定事件類型
const SDAY_PREP = {
  eoc: {
    n: '開設災害應變中心',
    c: 300,
    d: '一級開設：本次災害案件處理時限 +30%，各局處分擔通報，派遣席每件佔席時間 -40%',
  },
  vol: {
    n: '義消待命編組',
    c: 400,
    d: '本次災害案件首車到場後，在地義消開民車或義消警備車載 2～4 組義消趕到現場，支援人力、照明與交通管制',
  },
  warn: { n: '細胞廣播預警', c: 150, d: '民眾提早避難與自主防災：災害案件進線量 -25%（山火聚落提早疏散）' },
  boat: { n: '預置救生艇與抽水機', c: 250, ev: ['typhoon', 'rain'], d: '積水、溪流、落海案件時限 +40%、作業時間 -30%' },
  usar: { n: '特搜隊預備待命', c: 300, ev: ['quake'], d: '倒塌、氣爆、大傷、電梯受困案件時限 +40%、作業時間 -25%' },
  power: { n: '電力公司優先復電協調', c: 250, ev: ['outage'], d: '停電時間縮短 35%' },
  care: {
    n: '維生器材個案關懷',
    c: 120,
    ev: ['outage'],
    d: '事先聯繫居家呼吸器個案並宣導發電機勿置室內：呼吸器斷電報案 -60%、一氧化碳 -50%',
  },
  wf_heli: {
    n: '空勤直升機預先駐點',
    c: 200,
    ev: ['wildfire'],
    d: '空勤總隊提前進駐本市：山林主火場 45 秒內即起飛吊桶灑水，且出勤頻率提升',
  },
  wf_crew: {
    n: '林務署與國軍預編待命',
    c: 180,
    ev: ['wildfire'],
    d: '地面救火班預置山區：山林主火場 60 秒內進場開闢防火線，效率 +35%',
  },
  wf_water: {
    n: '山區移動水囊與中繼站',
    c: 160,
    ev: ['wildfire'],
    d: '山區道路預置水槽與中繼加壓：山火視同穩定供水、地面水線壓制 +30%，雜草／山火時限 +40%',
  },
  res_opfor: {
    n: '國軍憲警聯合演訓協調',
    c: 180,
    ev: ['resilience'],
    d: '憲警與防爆小組提前進駐重要設施：反特攻與未爆彈（UXO）演習警方到場時間減半',
  },
  res_civ: {
    n: '民防團與防災士動員',
    c: 140,
    ev: ['resilience'],
    d: '動員民防與 T-CERT 協助避難引導：演習案件 T-CERT 覆蓋率倍增、時限 +35%',
  },
  res_med: {
    n: '戰備急救站與備援留守',
    c: 160,
    ev: ['resilience'],
    d: '預置戰備急救站並協調留守：演習救護作業時間 -25%，中途「終止演習」之議會／媒體代價減半',
  },
};
const SDAY_BOOST = {
  boat: ['flood', 'swift', 'mob'],
  usar: ['collapse', 'gasblast', 'majorind', 'mci', 'lift'],
  wf_water: ['forest', 'grassfire', 'tentfire'],
  res_med: ['mci', 'ventpwr'],
};
// 災害期間專屬報案對話（只用在一般對話格式的案類）
const SDAY_DLG = {
  typhoon: {
    tree: [
      ['颱風把路樹整棵吹倒，壓在機車上', '路完全不能過，旁邊電線也被扯到'],
      ['頂樓的鐵皮招牌被風掀下來掉在騎樓', '還在晃，下面剛好有人走過'],
      ['整排行道樹倒在馬路上', '有一台車被壓住，駕駛自己爬出來了'],
    ],
    powerline: [['風太大電線桿歪掉了，電線垂到地上', '還在冒火花，有人差點踩到']],
    flood: [
      ['海水倒灌，一樓已經進水', '水淹到膝蓋，老人家走不動'],
      ['地下室停車場淹水，車子都泡在裡面', '有人說要下去移車，我叫他不要'],
    ],
  },
  rain: {
    flood: [
      ['雨下太大，水淹到膝蓋了，一樓都進水', '老人家在一樓走不動，水還在漲'],
      ['地下道積水，有一台車熄火卡在裡面', '駕駛爬到車頂上了'],
      ['排水溝倒灌，整條巷子變成河', '有人在搬沙包，水還在漲'],
    ],
  },
  quake: {
    lift: [
      ['剛剛地震電梯就卡住了', '裡面有三個人，有人在喊頭暈'],
      ['地震後電梯停在兩層中間', '對講機沒人回應，裡面有老人家'],
    ],
    gas: [
      ['地震完聞到很濃的瓦斯味', '整棟樓都在聞，有人說管線好像被震裂'],
      ['廚房的瓦斯管被震鬆了', '我把總開關關了，可是味道還很重'],
    ],
    powerline: [['地震把電線桿震倒了', '電線掉在車上，車裡還有人']],
  },
  outage: {
    lift: [
      ['停電了電梯卡在半空中', '裡面有小孩，一直在哭'],
      ['大樓停電，電梯困了兩個人', '發電機沒有啟動，裡面很悶'],
    ],
    rtc: [['停電紅綠燈都不亮，路口兩台車撞在一起', '有一個人卡在駕駛座']],
  },
  wildfire: {
    grassfire: [
      ['乾旱風太大，山腳草坡突然竄出火苗', '火星一直往旁邊果園飄過來'],
      ['路邊雜草起火，焚風一吹燒得超快', '濃煙整片蓋住產業道路'],
    ],
    powerline: [['強風把山區高壓電線吹斷，掉在乾草堆冒火花', '周圍樹葉已經開始冒煙']],
    heat: [['焚風太熱又都是煙，山區巡園阿伯中暑倒在路邊', '意識有點迷糊、呼吸很快']],
  },
  resilience: {
    hazmat: [
      [
        '【演習想定】一架模擬自殺式無人機墜落撞擊廣場，殘骸中發現未引爆彈頭（UXO）',
        '裁判官要求劃設管制區並通報防爆小組處置',
      ],
    ],
    mfire: [['【演習想定】空襲警報後模擬彈著點引燃建物起火，現場施放演訓濃煙', '有多名假想受困民眾在樓上待援']],
    collapse: [['【演習想定】空襲模擬震波導致建物局部坍塌，多名假想傷患受困瓦礫下', '請啟動特搜破壞與支撐搜救演練']],
    tactical: [
      ['【演習想定】著城市迷彩、戴紅色頭盔的紅軍假想敵滲透重要基礎設施！', '請憲警特勤與消防啟動反特攻 RTF 聯合戒護'],
    ],
    terror: [
      [
        '【演習想定】多組城市迷彩、紅頭盔假想敵對重要關鍵基礎設施發動複合式破壞！',
        '同步模擬爆裂與化劑外洩，啟動分區指揮演練',
      ],
    ],
    mci: [['【演習想定】空襲波及車站周邊，現場設定大量戰傷假想傷患', '請開設檢傷分類站並分流後送各責任醫院']],
    chem: [['【演習想定】重要設施管線遭紅軍特攻破壞模擬毒化外洩', '請執行化物辨識、A 級止漏與除污站演練']],
    powerline: [['【演習想定】空襲造成配電線路斷裂倒塌，影響避難路線', '請警戒管制並協調電力搶修']],
    ventpwr: [['【演習想定】防空疏散斷電演練，社區維生器材個案備援電力告急', '請救護與防災士協助後備電源與轉送']],
    lift: [['【演習想定】空襲斷電導致地下防空避難大樓電梯受困', '內有假想避難民眾待救']],
  },
};
// 停電疑似火警（多數是久未運轉的發電機排白煙，少數是蠟燭或用電不慎的真火警）
KIND.smokerep = {
  n: '疑似火警',
  ch: '煙',
  t: 170,
  col: C.red,
  lv: 0,
  z: 'city',
  quiet: 1,
  cls: '火警',
  base: [GB('water', 1), GB('manpower', 1)],
  dur: 6,
  pay: 420,
  pen: 6,
  q: '你看得到火光嗎？味道像什麼？',
  close: '收到，車輛已出勤，請不要靠近，看到火光請立即離開。',
  dlg: [['巷子裡有一戶在冒煙', '黑漆漆的看不清楚，不知道是什麼在燒']],
};
KIND.ventpwr = {
  n: '居家呼吸器斷電',
  ch: '呼',
  t: 140,
  col: C.ems,
  lv: 0,
  carry: 1,
  z: 'city',
  cls: '救護',
  base: [GB('ems', 1)],
  dur: 10,
  pay: 900,
  pen: 9,
  q: '呼吸器的備用電池還能撐多久？',
  close: '收到，救護車已派，先用甦醒球幫他擠壓通氣，我在線上陪您。',
  dlg: [
    ['停電了，我爸的居家呼吸器沒電了', '備用電池只剩十幾分鐘，他已經開始喘'],
    ['家裡的氧氣製造機停了，我媽嘴唇發紫', '我們沒有氧氣瓶，不知道怎麼辦'],
    ['停電呼吸器一直在叫', '病人是漸凍症，沒有呼吸器撐不久'],
  ],
};
PHX.smokerep = ['到場查看', '確認煙源', '衛教說明'];
PHX.ventpwr = PH.med;
const SDAY_SMOKE = {
  f: [
    ['對面那戶一直冒白煙，停電之後才開始的', '有轟轟的引擎聲，聞起來像柴油味'],
    ['樓下騎樓有煙一直飄上來', '好像是店家在用發電機，煙很濃我不敢確定'],
    ['隔壁頂樓冒煙，烏漆抹黑看不清楚', '有機器在響，味道像汽油'],
  ],
  r: [
    ['鄰居家窗戶有煙，裡面好像有火光在閃', '聞到燒焦塑膠的味道，他們剛剛點了蠟燭'],
    ['樓上一直冒煙，停電後他們用延長線接發電機', '有燒焦味，好像有東西在燒'],
  ],
  a: [
    ['巷子裡有一戶在冒煙', '黑漆漆的看不清楚，不知道是什麼在燒'],
    ['我看到對面公寓有煙', '停電了整條街都暗的，看不出來是哪一戶'],
  ],
};
// 道路速度倍率（null＝無影響）、淹水距離圖與停電區
let SDS = null,
  SDFLZ = null,
  SDIMG = null;
function sdayS() {
  return S.sday || (S.sday = { next: 9 + ((((S.seed | 0) % 4) + 4) % 4), sched: null, cur: null, log: [], seq: 1 });
}
function sdayName(k, lv) {
  return SDAY[k].lv[lv];
}
function sdayPrepCost(p, lv) {
  return Math.round(SDAY_PREP[p].c * (lv ? 1.5 : 1));
}
// 各水域（河道、海、魚塭）向外的曼哈頓距離（≤6），供淹水區與臨水案件選點
function sdayFloodMap() {
  if (SDFLZ) return SDFLZ;
  const D = new Uint8Array(N * N).fill(255),
    q = [];
  for (let k = 0; k < N * N; k++)
    if (TR[k] === 1 || TR[k] === 6) {
      D[k] = 0;
      q.push(k);
    }
  for (let h = 0; h < q.length; h++) {
    const k = q[h],
      x = k % N,
      y = (k / N) | 0,
      d = D[k];
    if (d >= 6) continue;
    for (const [dx, dy] of DIR) {
      const xx = x + dx,
        yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
      const k2 = K(xx, yy);
      if (D[k2] > d + 1) {
        D[k2] = d + 1;
        q.push(k2);
      }
    }
  }
  return (SDFLZ = D);
}
// 排程：每日結算時檢查（訓練中不排；城鎮韌性防空演習為玩家主動發起，不隨機強制觸發）
function sdayDaily() {
  if (typeof TRAIN !== 'undefined' && TRAIN.inc) return;
  const s = sdayS();
  if (s.sched || s.cur || s.wrap || S.day < s.next) return;
  const r = rng() * 5.2,
    k = r < 1 ? 'typhoon' : r < 2.2 ? 'rain' : r < 3.0 ? 'quake' : r < 4.1 ? 'outage' : 'wildfire';
  const lv = S.day >= 20 && rng() < 0.35 ? 1 : 0;
  // 規模夠大後，部分特殊日改為複合災害（js/sim/sday-comp.js）
  const co = S.day >= 20 ? sdayCompOpen() : [];
  if (co.length && rng() < SDAY_COMP_P) sdaySchedule(co[Math.floor(rng() * co.length)], 'c', false);
  else sdaySchedule(k, lv, false);
  s.next = S.day + 10 + Math.floor(rng() * 6);
}
// 排入一場災害（手動演練挑戰或隨機），預警期間可啟動應變措施
function sdaySchedule(k, lv, man) {
  const s = sdayS(),
    C = lv === 'c' ? SDAY_COMP[k] : null,
    comp = C ? k : null;
  if (C) {
    if (S.nst < C.nst) return C.n + '需 ' + C.nst + ' 隊以上規模';
    k = C.st[0][0];
    lv = C.st[0][1];
  }
  const E = SDAY[k];
  if (s.sched || s.cur) return '已有災害進行中或預警中';
  if (s.wrap) return '上一場災害收尾中，完成結算後才能再開演練';
  if (lv && S.day < 20) return '重大等級第 20 日後開放';
  const lead = k === 'quake' ? (man ? 25 : 30 + rng() * 120) : E.lead[lv];
  s.sched = { k, lv, at: S.t + lead, ann: S.t, man: !!man, hide: k === 'quake', prep: {} };
  if (comp) Object.assign(s.sched, { comp, ci: 0 });
  if (k !== 'quake')
    msg =
      E.ic +
      ' ' +
      E.warn[lv] +
      '（約 ' +
      Math.round(lead) +
      ' 秒後' +
      (k === 'outage' ? '停電' : k === 'resilience' ? '開始演習' : '影響本市') +
      '）— 可至局本部災害管理科啟動應變措施';
  return '';
}
// 應變措施：預警或災害期間皆可啟動
function sdayPrep(p) {
  const s = sdayS(),
    ev = s.cur || s.sched,
    P = SDAY_PREP[p];
  if (!ev || !P || (ev.hide && !s.cur)) return;
  if (!sdayPrepFits(P, ev)) return;
  if (ev.prep[p]) return;
  const c = sdayPrepCost(p, ev.lv);
  if (S.money < c) {
    msg = '經費不足：' + P.n + ' 需 ' + fmtMoney(c);
    return;
  }
  S.money -= c;
  acctLog('sday', -c);
  ev.prep[p] = 1;
  if (p === 'power' && s.cur && s.cur.k === 'outage') {
    const c2 = s.cur;
    c2.t1 = c2.t0 + (c2.t1 - c2.t0) * 0.65;
  }
  // 山林大火進行中補啟應變措施：即時生效於主山火案件
  if (s.cur && s.cur.k === 'wildfire') {
    for (const ic of S.inc) {
      if (ic.sd !== s.cur.id || !ic.sdWf) continue;
      if (p === 'wf_heli') {
        ic.wfHeliFast = 1;
        if (ic.wf && ic.wf.heli.st < 2) {
          ic.wf.heli.st = 1;
          ic.wf.heli.t = Math.min(ic.wf.heli.t || 45, 45);
        }
      } else if (p === 'wf_crew') {
        ic.wfCrewFast = 1;
        if (ic.wf && ic.wf.crew.st < 2) {
          ic.wf.crew.st = 1;
          ic.wf.crew.t = Math.min(ic.wf.crew.t || 60, 60);
        }
      } else if (p === 'wf_water') ic.wfWater = 1;
      else if (p === 'warn') ic.wfWarn = 1;
    }
  }
  // 城鎮韌性演習進行中補啟憲警聯合演訓協調：即時加速所有演習警方到場
  if (s.cur && s.cur.k === 'resilience' && p === 'res_opfor') {
    for (const ic of S.inc) {
      if (ic.sd === s.cur.id && ic.drill) ic.drillPolFast = 1;
    }
  }
  msg = '已啟動：' + P.n + '（-' + fmtMoney(c) + '）';
}
// 義消待命：首車到場後，在地義消從附近（4～9 格外的道路）開民車或義消警備車趕到現場；任務結束就地解散、不存檔
function sdayVolSend(inc, cur) {
  let a = null;
  for (let r = 4; r <= 9 && !a; r++)
    for (let dx = -r; dx <= r && !a; dx++) {
      const dy = r - Math.abs(dx);
      for (const yy of dy ? [inc.ay + dy, inc.ay - dy] : [inc.ay]) {
        const xx = inc.ax + dx;
        if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
        const k = K(xx, yy);
        if (RD[k] && RD[k] !== 4 && RD[k] !== 5) {
          a = [xx, yy];
          break;
        }
      }
    }
  if (!a) return;
  let si = 0,
    bd = INF;
  for (let i = 0; i < S.nst; i++) {
    const d = Math.abs(SPOT[i].p[0] - inc.x) + Math.abs(SPOT[i].p[1] - inc.y);
    if (d < bd) {
      bd = d;
      si = i;
    }
  }
  const civ = rng() < 0.55,
    g = 2 + Math.floor(rng() * 3);
  cur.vn = (cur.vn || 0) + 1;
  const u = addU(si, '警');
  u.temp = 1;
  u.vol = 1;
  u.volG = g;
  u.cs = SPOT[si].n + '義消' + (civ ? '民車' : '') + cur.vn;
  u.stn = SPOT[si].n + '義消分隊';
  u.x = a[0];
  u.y = a[1];
  reindex();
  if (send(inc, u)) {
    u.turn = 8 + rng() * 14;
    radio(
      inc,
      u.cs,
      '在地義消 ' +
        g +
        ' 組' +
        (civ ? '開自用車' : '搭義消警備車') +
        '趕往現場協助，預計 ' +
        (etaTo(u, inc) + Math.round(u.turn)) +
        ' 秒到達。',
    );
  } else u.gone = 1;
}
// T-CERT（社區自主防災編組）：災害期間部分案件已有防災士先行處置，爭取時間並提供現場情資
const SDAY_TCERT = { typhoon: 0.3, rain: 0.3, quake: 0.35, outage: 0.25, wildfire: 0.35, resilience: 0.35 };
function sdayTcert(k, real) {
  if (k === 'smokerep')
    return real === undefined
      ? '防災士正在查看冒煙的那一戶'
      : rng() < 0.9
        ? real
          ? '防災士說屋內有火光、聞到燒焦味，已經疏散鄰居'
          : '防災士確認是發電機在排煙，屋主已經關機'
        : real
          ? '防災士說好像只是發電機，但不太確定'
          : '防災士說屋裡可能有東西在燒，不太確定';
  return (
    {
      flood: '防災士已協助一樓住戶撤到二樓，正在堆沙包',
      swift: '防災士在岸邊拋繩，持續用手電筒照著受困者',
      tree: '防災士已經拉起封鎖線，指揮車輛改道',
      powerline: '防災士已拉起警戒線，不讓民眾靠近',
      lift: '防災士已用對講機確認裡面的人狀況，持續安撫',
      gas: '防災士已關閉瓦斯總開關，正在疏散整棟住戶',
      collapse: '防災士已清點住戶，知道還有誰沒出來',
      slide: '防災士已疏散坡下住戶，正在清點人數',
      mfire: '防災士已用滅火器初期滅火，協助住戶疏散',
      homefall: '防災士在旁邊陪伴，幫傷者保暖、不讓他亂動',
      co: '防災士已打開門窗通風，把人移到戶外',
      ventpwr: '防災士送來行動電源，暫時讓呼吸器撐住',
      sinkhole: '防災士已拉起封鎖線、引導車輛繞道',
      drainfall: '防災士在孔口拋繩，持續跟落水者對話',
      forest: '防災士已協助山區聚落住戶預先撤離，並在入口引導消防車上山',
      grassfire: '防災士已勸導附近農戶遠離火線並協助引導水箱車進入產業道路',
      hazmat: '民防與防災士已拉設無人機殘骸／未爆彈警戒線，引導周邊民眾撤離',
      tactical: '防災士已協助重要設施人員就地掩蔽並向憲警通報紅軍假想敵動向',
      terror: '民防團已完成周邊疏散與警戒引導，等待反特攻與分區救災編組接手',
      mci: '民防與防災士已協助將模擬戰傷傷患集中至預定檢傷區',
      chem: '防災士已引導上風處民眾避難，並標示模擬毒化警戒範圍',
    }[k] || '防災士已在現場維持秩序，等一下會引導消防車進來'
  );
}
// 災害開始：計算影響範圍、道路減速，地震先湧入一波報案，山林大火生成主山火戰役，韌性演習展開核心課目
function sdayBegin() {
  const s = sdayS(),
    sc = s.sched,
    E = SDAY[sc.k];
  s.sched = null;
  const cur = {
    id: s.seq++,
    k: sc.k,
    lv: sc.lv,
    man: sc.man,
    t0: S.t,
    t1: S.t + E.dur[sc.lv] * (sc.k === 'outage' && sc.prep.power ? 0.65 : 1),
    ann: sc.ann,
    sp: 4,
    prep: sc.prep,
    st: { n: 0, ok: 0, fail: 0, abort: 0, sF: 0, sR: 0, rep0: S.rep },
    area: null,
  };
  if (sc.comp) Object.assign(cur, { comp: sc.comp, ci: sc.ci | 0, pk: sc.pk, wt: S.t });
  s.cur = cur;
  sdayStage(cur);
}
/** 一波災害開始：影響範圍、道路減速與第一批案件（單一災害只有一波） */
function sdayStage(cur) {
  const E = SDAY[cur.k];
  SDIMG = null;
  cur.area = null;
  if (cur.k === 'outage') {
    if (cur.lv) cur.area = [OX, OY, OX + CITY, OY + CITY];
    else {
      const w = 13 + Math.floor(rng() * 5),
        cx = OX + w + Math.floor(rng() * Math.max(1, CITY - 2 * w)),
        cy = OY + w + Math.floor(rng() * Math.max(1, CITY - 2 * w));
      cur.area = [cx - w, cy - w, cx + w, cy + w];
    }
  }
  sdayGrid(cur);
  msg =
    E.ic +
    ' ' +
    sdayName(cur.k, cur.lv) +
    (cur.k === 'quake'
      ? '：' + (cur.lv ? '規模 6.8，本市震度 6 強，多處災情' : '規模 5.6，本市震度 4 級')
      : cur.k === 'outage'
        ? '：' + (cur.lv ? '全市停電' : '停電區域內號誌全暗')
        : cur.k === 'wildfire'
          ? '：山區主火場爆發，請啟動山火作戰圖與聚落防護'
          : cur.k === 'resilience'
            ? '：全市演習課目展開（無人機 UXO、空襲防護、紅軍反特攻）；若車輛吃緊可隨時於案件中「終止演習」'
            : '：災害應變開始') +
    (cur.k === 'wildfire' || cur.k === 'resilience' ? '' : '，請注意大量進線');
  if (cur.comp) sdayCompEnter(cur);
  if (cur.k === 'quake') {
    const n = Math.round(E.burst[cur.lv] * sdayScale()) + (cur.prep.warn ? -1 : 0);
    for (let i = 0; i < n; i++) sdaySpawn(cur);
  } else if (cur.k === 'resilience') {
    // 立即展開三項核心演習課目：無人機未爆彈 UXO、重要設施紅軍反特攻、空襲建物火警
    sdaySpawn(cur, 'hazmat');
    sdaySpawn(cur, cur.lv ? 'terror' : 'tactical');
    sdaySpawn(cur, 'mfire');
    cur.sp = E.iv[cur.lv] * (cur.prep.warn ? 1.33 : 1);
  } else if (cur.k === 'wildfire') {
    let wfInc = null;
    for (let t = 0; t < 4 && !wfInc; t++) wfInc = spawn({ k: 'forest', where: (x, y) => zoneOf(x, y) === 'forest' });
    if (wfInc) {
      wfInc.sd = cur.id;
      wfInc.sdWf = 1;
      wfInc.wfLv = cur.lv;
      wfInc.wfHeliFast = !!cur.prep.wf_heli;
      wfInc.wfCrewFast = !!cur.prep.wf_crew;
      wfInc.wfWater = !!cur.prep.wf_water;
      wfInc.wfWarn = !!cur.prep.warn;
      cur.st.n++;
      const lm = (cur.prep.eoc ? 1.3 : 1) * (cur.prep.wf_water ? 1.4 : 1);
      if (lm !== 1) {
        wfInc.left = Math.round(wfInc.left * lm);
        wfInc.max = wfInc.left;
      }
      if (rng() < (SDAY_TCERT.wildfire || 0.35) + (cur.prep.warn ? 0.35 : 0)) {
        wfInc.tcert = 1;
        cur.st.tc = (cur.st.tc || 0) + 1;
        wfInc.tcertN = pick(['美里', '旗峰', '杉林', '六龜', '甲仙', '燕坪']) + '里';
        wfInc.log.push({
          w: '民',
          s: '（' + wfInc.tcertN + ' T-CERT 防災士）' + sdayTcert('forest') + '。',
          t: (wfInc.log.length ? wfInc.log[wfInc.log.length - 1].t : 0) + 3,
        });
      }
    }
  }
}
function sdayInArea(cur, x, y) {
  const a = cur.area;
  return !a || (x >= a[0] && y >= a[1] && x < a[2] && y < a[3]);
}
function sdayGrid(cur) {
  const g = new Float32Array(N * N).fill(1),
    lv = cur.lv;
  if (cur.k === 'typhoon' || cur.k === 'rain') {
    const D = sdayFloodMap(),
      R = cur.k === 'rain' ? (lv ? 5 : 3) : 2,
      v = cur.k === 'rain' ? (lv ? 0.4 : 0.55) : lv ? 0.5 : 0.65,
      base = cur.k === 'typhoon' ? (lv ? 0.8 : 0.9) : 1;
    for (let k = 0; k < N * N; k++) g[k] = D[k] <= R ? v : base;
  } else if (cur.k === 'quake') {
    if (lv) for (let k = 0; k < N * N; k++) g[k] = RD[k] === 6 ? 0.3 : 0.9;
  } else if (cur.k === 'outage') {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (sdayInArea(cur, x, y)) g[K(x, y)] = 0.8;
  } else if (cur.k === 'wildfire') {
    // 山區產業道路因濃煙與能見度下降略微減速
    const sv = lv ? 0.72 : 0.82;
    for (let k = 0; k < N * N; k++) if (RD[k] === 5) g[k] = sv;
  } else if (cur.k === 'resilience') {
    // 防空避難與演訓交通管制：市區幹道略微減速
    const sv = lv ? 0.82 : 0.88;
    for (let k = 0; k < N * N; k++) if (RD[k] === 2 || RD[k] === 3) g[k] = sv;
  }
  SDS = g;
}
