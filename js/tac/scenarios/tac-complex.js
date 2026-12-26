// 戰術指揮：擴充成熟機制場景（積水抽水、爆裂物／可疑包裹、持械互毆 RTF、山區搜救／失蹤協尋／登山失溫、
// 肢體／機具受困、儲能貨櫃鋰電池火警、高樓鷹架崩塌、夜市瓦斯連環氣爆、地下捷運毒化縱火複合事件）
// 接續檔：tac-complex-step.js（配置後的補充與每步更新）
'use strict';

Object.assign(TACK, {
  // 7 個既有案件類納入戰術指揮
  flood: { f: [1, 1], lay: 'yard', yard: 'water', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'water', wmode: 'flood' },
  hazmat: { f: [1, 1], lay: 'yard', yard: 'plaza', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'eod' },
  brawl: {
    f: [1, 1],
    lay: 'open',
    k: [3, 3],
    b: 0,
    nofire: 1,
    sc: 'rtf',
    rmode: 'fist',
    site: 'shop',
    kinds: ['lobby', 'shop', 'food', 'store'],
  },
  polinj: {
    f: [1, 1],
    lay: 'yard',
    yard: 'road',
    k: [2, 2],
    b: 0,
    out: 1,
    nofire: 1,
    sc: 'rtf',
    rmode: 'fist',
    polinj: 1,
    site: 'road',
  },
  armedfight: {
    f: [1, 1],
    lay: 'open',
    k: [3, 3],
    b: 0,
    nofire: 1,
    sc: 'rtf',
    rmode: 'brawl',
    site: 'shop',
    kinds: ['lobby', 'shop', 'food', 'store'],
  },
  mrescue: { f: [1, 1], lay: 'yard', yard: 'sar', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'sar', sarmode: 'mrescue' },
  search: { f: [1, 1], lay: 'yard', yard: 'sar', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'sar', sarmode: 'search' },
  hypothermia: { f: [1, 1], lay: 'yard', yard: 'sar', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'sar', sarmode: 'hypo' },
  stuck: { f: [1, 1], lay: 'yard', yard: 'csite', k: [2, 3], b: 0, out: 1, nofire: 1, sc: 'crane', mach: 1, stuck: 1 },
  // 4 個全新複合案類
  bessfire: { f: [1, 1], lay: 'yard', yard: 'cargo', k: [3, 3], b: 0, out: 1, sc: 'cargo', bess: 1 },
  scaffold: { f: [6, 10], lay: 'corridor', k: [3, 3], b: 0, nofire: 1, sc: 'ledge' },
  nightmkt: { f: [1, 1], lay: 'yard', yard: 'nightmkt', k: [3, 3], b: 0, out: 1, sc: 'nightmkt', secs: 'nightmkt' },
  subchem: { f: [1, 1], lay: 'yard', yard: 'rail', k: [3, 4], b: 0, out: 1, sc: 'rail', mrt: 1, subchem: 1 },
});

Object.assign(TAC_SCY, { sar: 1, nightmkt: 1 });
// 徒手鬥毆依報案地點換場景（KTV、夜市、路口街頭、公園／廣場／廟口；其餘為店面大廳）
TAC_VAR.brawl = [
  [/KTV|酒店|夜店|酒吧|包廂/, { lay: 'corridor', k: [3, 3], site: 'ktv', kinds: ['ktv', 'ktv', 'lobby', 'bath'] }],
  [/夜市|熱炒|小吃|攤/, { lay: 'yard', yard: 'nightmkt', out: 1, site: 'nightmkt' }],
  [/路口|街頭|馬路|巷口|停車場|行車/, { lay: 'yard', yard: 'road', out: 1, site: 'road' }],
  [/公園|廣場|廟口|籃球場/, { lay: 'yard', yard: 'plaza', out: 1, site: 'plaza' }],
];
// 警方轉報衝突受傷：預設為路口街頭，若報案提及店門／商場／廣場則切換對應場地
TAC_VAR.polinj = [
  [
    /店門|商店|超商|騎樓|餐廳/,
    { lay: 'open', out: 0, yard: undefined, k: [3, 3], site: 'shop', kinds: ['lobby', 'shop', 'food', 'store'] },
  ],
  [/公園|廣場|廟口/, { lay: 'yard', yard: 'plaza', out: 1, site: 'plaza' }],
];
// 持械互毆依報案地點換場景（site 決定雙方手上的器械）：工地、路口街頭、夜市、廟口廣場、KTV 包廂；其餘為商場店面
TAC_VAR.armedfight = [
  [/工地/, { lay: 'yard', yard: 'csite', out: 1, site: 'csite' }],
  [/路口|街頭|馬路|巷口|停車場/, { lay: 'yard', yard: 'road', out: 1, site: 'road' }],
  [/夜市/, { lay: 'yard', yard: 'nightmkt', out: 1, site: 'nightmkt' }],
  [/廟口|廟會|陣頭/, { lay: 'yard', yard: 'plaza', out: 1, site: 'plaza', temple: 1 }],
  [/廣場/, { lay: 'yard', yard: 'plaza', out: 1, site: 'plaza' }],
  [/KTV|酒店|夜店|包廂/, { lay: 'corridor', k: [3, 4], site: 'ktv', kinds: ['ktv', 'ktv', 'ktv', 'bath', 'lobby'] }],
];
Object.assign(TAC_RK, {
  trail: { n: '登山步道', fk: 0.1, sr: 0.7 },
  woods: { n: '密林坡地', fk: 0.3, sr: 1.4 },
  ravine: { n: '深谷溪溝', fk: 0.1, sr: 1.6 },
  cliff: { n: '斷崖陡坡', fk: 0.1, sr: 1.3 },
  hut: { n: '山屋涼亭', fk: 0.4, sr: 0.6 },
  ridge: { n: '稜線鞍部', fk: 0.2, sr: 1.1 },
  stall: { n: '夜市攤位', fk: 1.2, sr: 0.9 },
  stallr: { n: '氣爆攤區', fk: 1.3, sr: 1.3 },
  eodbox: { n: '可疑包裹區', fk: 0.1, sr: 0.5 },
  bess: { n: '儲能電池櫃', fk: 1.6, sr: 1 },
});
Object.assign(TAC_YFU, {
  trail: 0,
  woods: 0.3,
  ravine: 0,
  cliff: 0,
  hut: 0.4,
  ridge: 0.2,
  stall: 1.1,
  stallr: 1.2,
  eodbox: 0,
  bess: 1.7,
});

// ===== 版面：山區搜救（sar）、夜市攤販區（nightmkt） =====
function tacComplexLay(T, K, L, add, room, cuts) {
  const { lanes, row } = tacLayKit(L, add, room, cuts, /shopf|hut/);
  if (T.yard === 'sar') {
    L.GW = 4.4 + K * 0.35;
    L.GH = 3.3;
    const sm = T.sarmode || 'mrescue';
    L.var = sm;
    L.varN = { mrescue: '山谷步道與斷崖', search: '郊山步道林區', hypo: '高海拔稜線山屋' }[sm];
    const y1 = 0.52,
      y2 = 1.35,
      y3 = 2.3;
    lanes(0, L.GW, 0, y1); // 北側登山口產業道路
    row(y1, y2, (i, n) => (i === Math.floor(n / 2) ? 'trail' : sm === 'hypo' && i === 0 ? 'hut' : 'woods'), 0.85, 1.25);
    row(
      y2,
      y3,
      (i, n) =>
        sm === 'hypo'
          ? i === Math.floor(n / 2)
            ? 'hut'
            : 'ridge'
          : i === Math.floor(n / 2)
            ? 'trail'
            : i === n - 1
              ? 'ravine'
              : 'woods',
      0.85,
      1.25,
    );
    row(
      y3,
      L.GH,
      (i, n) =>
        sm === 'mrescue' && i === Math.floor(n / 2)
          ? 'cliff'
          : sm === 'hypo'
            ? 'ridge'
            : i === 0
              ? 'hut'
              : i === n - 1
                ? 'cliff'
                : 'ravine',
      0.9,
      1.35,
    );
    return true;
  }
  if (T.yard === 'nightmkt') {
    L.GW = 4.4 + K * 0.35;
    L.GH = 3.3;
    L.var = 'nightmkt';
    L.varN = '觀光夜市主街';
    const y1 = 0.55,
      y2 = 1.35,
      y3 = 1.9,
      y4 = 2.75;
    const isExp = T.sc === 'nightmkt';
    lanes(0, L.GW, 0, y1); // 北側外圍道路
    row(y1, y2, (i) => (isExp && i === 1 ? 'stallr' : 'stall'), 0.78, 1.15);
    lanes(0, L.GW, y2, y3); // 夜市中央步行街
    row(y3, y4, (i, n) => (isExp && i === Math.floor(n / 2) ? 'stallr' : 'stall'), 0.78, 1.15);
    lanes(0, L.GW, y4, L.GH); // 南側外圍道路
    return true;
  }
  return false;
}

// ===== 初始化：eod / sar / nightmkt =====
function tacComplexInit(inc, B, T, put, seed) {
  const sc = T.sc,
    R = rng,
    N = B.L.N,
    rooms = N.filter((n) => n.ty === 'room' && !n.court);
  const cel = (f, c) => tacCel(B, f, c),
    pk = (a) => a[Math.floor(R() * a.length)];
  if (sc === 'eod') {
    B.lk.clear();
    B.cd.clear();
    tacIndusSides(B, {
      e: { road: 2, big: true, nm: '廣場道路' },
      w: { road: 2, big: true, nm: '廣場道路' },
      n: { road: 2, big: true, nm: '幹道' },
      s: { road: 2, big: true, nm: '幹道' },
    });
    const cand = rooms.filter((n) => n.kind === 'venue' || n.kind === 'crowd' || n.kind === 'stage');
    const pkg = pk(cand.length ? cand : rooms);
    pkg.kind = 'eodbox';
    cel(0, pkg.c).k = 'eodbox';
    B.eod = { c: pkg.c, found: 0, disarm: 0, disarmed: 0, warnT: 0 };
    for (const n of rooms) {
      const x = cel(0, n.c);
      x.sl = 2;
      x.srch = 1;
      if (n.c !== pkg.c && (n.kind === 'crowd' || n.kind === 'venue' || n.kind === 'gate')) x.crowd = 0.55 + R() * 0.3;
    }
    B.of = 0;
    B.oc = pkg.c;
    B.sc.brief =
      inc && inc.drillKind === 'uxo'
        ? '城鎮韌性演習・無人機撞擊（UXO 未爆彈）：模擬自殺式無人機墜落撞擊' +
          tacNm(B, 0, pkg.c) +
          '，殘骸中發現未引爆彈頭（UXO）！請立即「劃設管制區」與「人潮疏導」，派消防機器人（履）或化災組（51）遠距「化物辨識」確認未爆彈特徵，隨後由警方／軍方防爆小組進場拆解，幫浦車外圍防護。'
        : '爆裂物／可疑包裹查處：民眾通報' +
          tacNm(B, 0, pkg.c) +
          '發現無人看管的可疑包裹並傳出異常滴答聲。請先「劃設管制區」與「人潮疏導」淨空圍觀群眾，再派消防機器人（履）或化災組（51）執行「化物辨識」遠距偵檢確認爆裂物特徵，隨後由刑事局防爆小組進場拆解，幫浦車於外圍待命警戒。';
    B.sc.done =
      inc && inc.drillKind === 'uxo'
        ? '無人機撞擊未爆彈（UXO）已完成遠距偵檢並由防爆小組安全拆解排除'
        : '可疑包裹已完成偵檢並由警方防爆小組安全拆解排除';
    return true;
  }
  if (sc === 'sar') {
    B.lk.clear();
    B.cd.clear();
    const sm = T.sarmode || 'mrescue';
    tacIndusSides(B, {
      n: { road: 2, big: false, nm: '登山口產業道路' },
      s: { road: 0, big: false, nm: '深山稜線' },
      e: { road: 0, big: false, nm: '林地邊坡' },
      w: { road: 0, big: false, nm: '林地邊坡' },
    });
    B.hyd = null;
    B.sar = { mode: sm, temp: sm === 'hypo' ? 4 : 16, found: 0, droneBonus: 0 };
    for (const x of B.cells)
      if (x.ty === 'room') {
        x.srch = 0;
        x.sl = 0;
      }
    let vt = 0;
    const pickR = (fn) => {
      const a = rooms.filter(fn);
      return a.length ? pk(a) : pk(rooms);
    };
    if (sm === 'mrescue') {
      const cl = pickR((n) => n.kind === 'cliff');
      put(0, cl.c, 1, 0.68 + R() * 0.15, 1);
      cel(0, cl.c).ledge = 2;
      vt++;
      const rv = pickR((n) => n.kind === 'ravine' || n.kind === 'woods');
      if (rv && rv.c !== cl.c) {
        const x = cel(0, rv.c);
        x.hid = 1;
        x.vh = 0.72 + R() * 0.12;
        x.srch = 0;
        x.sl = 0;
        vt++;
      }
      B.oc = cl.c;
      B.sc.brief =
        '山區搜救：登山客回報同伴滑落' +
        tacNm(B, 0, cl.c) +
        '（懸掛受困，須救助組「繩索救援」或近接搶救），另有同行者迷途失聯於深谷密林中。善用熱顯像儀（TIC）、無人機與搜救犬分區搜索，並注意山區低溫失溫。';
      B.sc.done = '山區受困與失聯登山客皆已尋獲並安全撤出送醫';
    } else if (sm === 'search') {
      const cnt = tacRint(1, 2);
      const pool = rooms
        .filter((n) => n.kind === 'woods' || n.kind === 'ravine' || n.kind === 'hut')
        .sort(() => R() - 0.5);
      for (let i = 0; i < cnt; i++) {
        const o = pool[i] || pk(rooms),
          x = cel(0, o.c);
        x.hid = (x.hid || 0) + 1;
        x.vh = 0.78 + R() * 0.14;
        x.srch = 0;
        x.sl = 0;
        vt++;
        if (i === 0) B.oc = o.c;
      }
      B.sc.brief =
        '失蹤協尋：民眾於郊山林區失聯多時（研判 ' +
        vt +
        ' 名待尋），現場無明顯定位訊號。請將各小組分散至密林、步道、山屋與溪溝執行「搜索」與「複搜」（特搜搜救犬、無人機與 TIC 可大幅加速尋獲），發現後即時評估送醫。';
      B.sc.done = '失蹤民眾已尋獲並安全護送下山';
    } else {
      // hypothermia
      const cnt = tacRint(1, 2);
      const pool = rooms
        .filter((n) => n.kind === 'ridge' || n.kind === 'hut' || n.kind === 'woods')
        .sort(() => R() - 0.5);
      for (let i = 0; i < cnt; i++) {
        const o = pool[i] || pk(rooms);
        put(0, o.c, 1, 0.52 + R() * 0.14, i === 0 ? 1 : 0);
        const x = cel(0, o.c);
        x.hypo = 1;
        if (i === 0) B.oc = o.c;
        vt++;
      }
      B.sc.brief =
        '登山失溫：高海拔氣溫驟降（約 4°C），' +
        vt +
        ' 名登山客出現重度失溫、意識模糊！體溫持續快速下滑，請立即派員接觸執行「醫療處置」保暖復溫（現場具鋁毯／烤燈升級車輛可顯著減緩惡化），穩定後搬運下山後送。';
      B.sc.done = '失溫登山客已完成復溫穩定並安全後送';
    }
    B.of = 0;
    B.vtot = vt;
    return true;
  }
  if (sc === 'nightmkt') {
    B.lk.clear();
    B.cd.clear();
    tacIndusSides(B, {
      n: { road: 2, big: true, nm: '外圍幹道' },
      s: { road: 2, big: true, nm: '夜市入口道路' },
      e: { road: 2, big: false, nm: '巷道' },
      w: { road: 2, big: false, nm: '巷道' },
    });
    const blast = rooms.filter((n) => n.kind === 'stallr'),
      stalls = rooms.filter((n) => n.kind === 'stall');
    const secSide = T.secSide; // 'e' 東段起爆核心 / 'w' 西段延燒與人潮
    const o = blast[0] || rooms[0];
    B.of = 0;
    B.oc = o.c;
    if (secSide === 'w') {
      // 西段：鄰近攤位延燒、密集受驚人潮待疏導、1 處倒塌壓傷與 1 支過熱瓦斯桶
      if (blast[0]) {
        const x = cel(0, blast[0].c);
        x.h = 0.44 + R() * 0.14;
        x.s = 0.62;
        x.rub = 1;
        x.srch = 0;
        x.sl = 0;
        put(0, blast[0].c, 1, 0.62 + R() * 0.2, 1);
        x.pin = 1;
      }
      for (const n of stalls.slice(0, 4)) {
        const x = cel(0, n.c);
        if (R() < 0.5) x.h = 0.3 + R() * 0.18;
        x.crowd = 0.62 + R() * 0.22;
        if (R() < 0.55) put(0, n.c, 1, 0.72 + R() * 0.18, 1);
      }
      const gCell = stalls[0] || o;
      B.gas = gCell.c;
      B.gasF = 0;
      B.gasK = 1;
      B.gasOut = 0;
      seed(20);
      B.sc.brief =
        '夜市瓦斯連環氣爆・西段：氣爆波及西段攤商延燒且大量逛街民眾驚慌推擠，另有過熱瓦斯桶待降溫搬離。請同步「人潮疏導」、射水侷限延燒並救出受傷民眾。';
    } else {
      for (const n of blast) {
        const x = cel(0, n.c);
        x.h = 0.58 + R() * 0.15;
        x.s = 0.72;
        x.rub = 1;
        x.srch = 0;
        x.sl = 0;
        put(0, n.c, tacRint(1, 2), 0.55 + R() * 0.22, 1);
        x.pin = 1;
      }
      for (const n of stalls.slice(0, 3)) {
        const x = cel(0, n.c);
        if (R() < 0.45) x.h = 0.28 + R() * 0.18;
        x.crowd = 0.5 + R() * 0.25;
        if (R() < 0.5) {
          put(0, n.c, 1, 0.7 + R() * 0.2, 1);
        }
      }
      // 瓦斯鋼瓶＋天然氣管線殘火
      const gCell = blast[1] || stalls[0] || o;
      B.gas = gCell.c;
      B.gasF = 0;
      B.gasK = 1;
      B.gasOut = 0;
      B.gasL = { f: 0, c: o.c, t: 180 };
      B.chem = Object.assign({}, TAC_SCCHEM.lpg, { tox: 0, vap: 0 });
      B.chemK = 1;
      B.blasted = 1;
      B.leak = { f: 0, c: o.c, on: 1 };
      seed(25);
      B.sc.brief =
        '夜市攤販瓦斯連環氣爆' +
        (secSide === 'e' ? '・東段' : '') +
        '：' +
        tacNm(B, 0, o.c) +
        '發生桶裝瓦斯氣爆並引發連環火警，攤架倒塌壓傷民眾且現場人潮混亂、另有過熱瓦斯桶待冷卻搬離！請同步射水壓制火勢、降溫後「搬離瓦斯桶」與「止漏」關斷氣源，並派員「人潮疏導」、支撐破壞救出壓傷民眾。';
    }
    B.sc.done = '夜市瓦斯氣爆火勢撲滅、鋼瓶安全移除且所有傷患皆已救出後送';
    return true;
  }
  return false;
}
