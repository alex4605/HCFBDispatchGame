// 戰術指揮：擴充成熟機制場景（積水抽水、爆裂物／可疑包裹、持械互毆 RTF、山區搜救／失蹤協尋／登山失溫、
// 肢體／機具受困、儲能貨櫃鋰電池火警、高樓鷹架崩塌、夜市瓦斯連環氣爆、地下捷運毒化縱火複合事件）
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
function tacComplexLay(T, K, L, add, room, cuts, R) {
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
    B.eod = { c: pkg.c, found: 0, disarm: 0, disarmed: 0, polCall: 0, warnT: 0 };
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
        ' 名待尋），現場無明顯定位訊號。請將各小組分散至密林、步道、山屋與溪溝執行「初期搜索」與「次級搜索」（特搜搜救犬、無人機與 TIC 可大幅加速尋獲），發現後即時評估送醫。';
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

// ===== 後處理（bessfire / scaffold / stuck / subchem） =====
function tacComplexPost(inc, B, T, seed) {
  const k = inc.k,
    R = rng,
    N = B.L.N,
    rooms = N.filter((n) => n.ty === 'room' && !n.court);
  const cel = (f, c) => tacCel(B, f, c),
    pk = (a) => a[Math.floor(R() * a.length)];
  let d = 0;
  if (k === 'bessfire') {
    B.bess = { reign: 0 };
    B.pwScn = 1;
    const conts = rooms.filter((n) => n.kind === 'cont');
    for (const n of conts) {
      n.kind = 'bess';
      const x = cel(0, n.c);
      x.k = 'bess';
      x.li = 1;
      x.fu = 1.8;
      x.deep = 1;
    }
    const o = conts.find((n) => n.c === B.oc) || conts[0];
    if (o) {
      const x = cel(0, o.c);
      x.h = 0.65;
      x.s = 0.88;
      x.li = 1;
      x.o2 = 13;
    }
    B.dg = null;
    B.sc.brief =
      '儲能貨櫃／大型鋰電池倉儲火警：' +
      tacNm(B, 0, B.oc) +
      '發生鋰電池熱失控起火，產生大量高溫氟化氫毒煙並極易復燃及延燒相鄰電池櫃！請通知電力公司切斷儲能站高壓電（側欄），以消防機器人（履）、車頂砲塔與大水量多線持續冷卻降溫，嚴防火勢竄入鄰櫃與爆燃。';
    B.sc.done = '儲能貨櫃熱失控已徹底冷卻控制，殘火監測無復燃';
    return d;
  }
  if (k === 'scaffold') {
    // 雙威脅：高樓外牆懸空工人（同 ledge 情境）＋ 1F 崩塌鷹架瓦礫壓傷（需支撐＋破壞救援）
    const r1 = rooms.filter((n) => n.wins && n.wins.length);
    const g0 = pk(r1.length ? r1 : rooms);
    const gx = cel(B.bf, g0.c);
    gx.rub = 1;
    gx.sl = 0;
    gx.srch = 0;
    const addN = tacRint(1, 2);
    gx.vic = (gx.vic || 0) + addN;
    gx.pin = (gx.pin || 0) + addN;
    gx.vh = 0.58 + R() * 0.15;
    gx.rep = 1;
    d += addN;
    B.sc.brief =
      '高樓鷹架崩塌：外牆施工鷹架局部崩塌，1F ' +
      tacNm(B, B.bf, g0.c) +
      '瓦礫下壓住 ' +
      addN +
      ' 名工人（須「架設支撐」後「破壞救援」），同時 ' +
      tacFlr(B, B.of) +
      ' ' +
      tacNm(B, B.of, B.oc) +
      '外牆尚有 1 名工人懸空搖搖欲墜（須立即架設「救生氣墊」，並以雲梯或「繩索救援」搶救）！';
    B.sc.done = '懸空與受困瓦礫下之施工人員皆已安全救出送醫';
    return d;
  }
  if (k === 'stuck') {
    B.mach = 1;
    B.pwScn = 1;
    for (const n of rooms)
      if (n.kind === 'debris') {
        n.kind = 'mach';
        const x = cel(0, n.c);
        x.rub = 0;
        x.k = '';
        x.stab = 1;
        if (!(x.vic > 0)) {
          x.vic = 1;
          x.vh = 0.66;
          x.rep = 1;
          d += 1;
        }
        x.pin = 1;
        x.vic = Math.min(x.vic, 1);
        B.oc = n.c;
      }
    for (const n of rooms)
      if (n.kind !== 'mach') {
        const x = cel(0, n.c);
        x.rub = 0;
        if (x.vic) {
          d -= x.vic;
          x.vic = 0;
          x.pin = 0;
          x.rep = 0;
        }
      }
    B.sc.brief =
      '肢體／機具受困：民眾肢體卡入' +
      tacNm(B, 0, B.oc) +
      '大型機具齒輪縫隙動彈不得。請先通知斷電上鎖（LOTO，側欄）防止機具誤動，同步給予「醫療處置」止血止痛，確認斷電後由救助組以破壞器材細部拆解脫困。';
    B.sc.done = '機具已安全拆解，受困民眾脫困並交救護送醫';
    return d;
  }
  if (k === 'subchem') {
    // 地下捷運毒化／縱火複合：軌道第三軌帶電＋列車傷患＋刺激性／毒性化學品釋放＋車廂局部起火
    const rcars = rooms.filter((n) => n.kind === 'rcar');
    const src = pk(rcars.length ? rcars : rooms);
    const cnm = pk(['氯氣', '氨氣', '鹽酸']);
    B.chem = Object.assign({}, TAC_CHEM.find((c) => c.n === cnm) || { n: cnm, lv: 2 }, { vap: 1 });
    B.chemK = 0;
    B.leak = { f: 0, c: src.c, on: 1 };
    const sx = cel(0, src.c);
    if (R() < 0.7) {
      sx.h = 0.42;
      sx.s = 0.65;
    }
    for (const n of rooms)
      if (n.kind === 'rcar' || n.kind === 'loco') {
        const x = cel(0, n.c);
        if (x.vic > 4) {
          const cut = x.vic - 4;
          x.vic = 4;
          d -= cut;
        }
      }
    if (typeof seed === 'function') seed(55);
    B.sc.brief =
      '地下捷運毒化／縱火複合事件：捷運列車於月台旁遭釋放不明有毒氣體' +
      (sx.h > 0.1 ? '並引燃車廂火勢' : '') +
      '，多名乘客昏迷嗆傷且部分受困車廂！請先通知捷運第三軌斷電（側欄）、上風處開設除污站，派化災組（51）或毒化災應變隊「化物辨識」與「止漏」，同步壓制火勢、搜救除污後送。';
    B.sc.done = '地下捷運火勢與毒化洩漏已排除，所有乘客除污檢傷後送完畢';
    return d;
  }
  return d;
}

// ===== 每幀更新 =====
function tacComplexStep(inc, B, dt) {
  // 1) 爆裂物／可疑包裹：偵檢完成後由防爆小組自動拆解
  if (B.eod) {
    const E = B.eod;
    if (E.found && !E.disarmed) {
      const crowdLeft = B.cells.some((x) => (x.crowd || 0) > 0.3);
      E.pol = inc.pol;
      // 爆裂物拆解由刑事局防爆小組（隨警方出動）執行：警方未到場前只能偵檢、劃設管制區與疏導
      if (inc.pol < POL_ST.here) {
        if (inc.pol === POL_ST.none) callPol(inc);
        if (!(E.polW > S.t)) {
          E.polW = S.t + 25;
          radio(
            inc,
            '指揮官',
            '已確認爆裂物特徵，拆解須由刑事局防爆小組執行（隨警方出動' +
              (inc.pol === POL_ST.going ? '，' + tacRS(inc.polT) + '到場' : '') +
              '），消防維持管制區外警戒，任何人不得接近。',
          );
        }
      } else {
        // 警犬隊偵爆犬隨防爆小組到場：先繞行管制區內搜索二次爆裂物（與拆解準備同時進行）
        if (!(E.k9 >= 1)) {
          E.k9 = Math.min(1, (E.k9 || 0) + dt / 16);
          if (!E.k9R) {
            E.k9R = 1;
            radio(inc, '警犬隊', '偵爆犬組到場，沿管制區內環搜索二次爆裂物。');
          }
          if (E.k9 >= 1) {
            radio(inc, '警犬隊', '偵爆犬周邊搜索完畢，未發現其他可疑物。');
            tacEvt(inc, B, 'milestone', '偵爆犬完成二次爆裂物搜索');
          }
        }
        if (B.zone && !crowdLeft) {
          E.disarm = Math.min(1, E.disarm + dt / 24);
          if (E.disarm >= 1) {
            E.disarmed = 1;
            radio(inc, '防爆小組', '刑事局防爆小組已完成水砲破壞與引信拆除，確認無二次爆裂物威脅！');
            tacEvt(inc, B, 'milestone', '爆裂物安全拆解完成');
          }
        } else if (!(E.warnT > S.t)) {
          E.warnT = S.t + 22;
          radio(inc, '防爆小組', '等待現場淨空：請完成「劃設管制區」與「人潮疏導」，防爆小組方可執行拆解作業！');
        }
      }
    }
  }

  // 2) 山區搜救／失蹤協尋／登山失溫
  if (B.sar) {
    const warmLv = onScene(inc).reduce(
      (m, u) => Math.max(m, u.st === 'work' && u.vstats ? u.vstats.warmthLv || 0 : 0),
      0,
    );
    const hasDrone = onScene(inc).some((u) => u.st === 'work' && u.vstats && u.vstats.drone);
    if (hasDrone && !B.sar.droneBonus) {
      B.sar.droneBonus = 1;
      for (const x of B.cells)
        if (x.hid > 0 && !x.rep) {
          x.rep = 1;
          radio(inc, '無人機組', '熱顯像無人機空拍偵得微弱熱源訊號，標記疑似位置於' + tacNm(B, 0, x.c) + '！');
          tacEvt(inc, B, 'milestone', '無人機空拍標記熱源');
        }
    }
    for (const x of B.cells) {
      if (x.hypo && x.vic > 0) {
        const cared = tacCared(x);
        const warmM = warmLv >= 3 ? 0.38 : warmLv >= 2 ? 0.58 : 1;
        if (cared) x.vh = Math.min(0.95, x.vh + dt * (warmLv >= 3 ? 0.0045 : warmLv >= 2 ? 0.003 : 0.0018));
        else x.vh = Math.max(0.05, x.vh - dt * 0.0019 * warmM);
      }
      if (x.ledge && x.vic > 0 && B.sar.mode === 'mrescue') {
        // 斷崖受困：若長時間無人救援體力下降
        const sec = B.sq.some(
          (q) => (tacIn(q) && q.f === x.f && q.c === x.c && !q.down) || (q.task === 'rope' && q.rT && q.rT.c === x.c),
        );
        if (!sec) x.vh = Math.max(0.08, x.vh - dt * 0.0008);
      }
    }
  }

  // 3) 儲能貨櫃（bessfire）：鋰電池熱失控易復燃，未完全冷卻前持續升溫並向鄰櫃熱輻射
  if (B.bess) {
    B.bess.t = (B.bess.t || 0) + dt;
    if (B.bess.t >= 2) {
      B.bess.t = 0;
      for (const x of B.cells) {
        const n = B.L.N[x.c];
        if (!n || n.kind !== 'bess') continue;
        const cooled = B.sq.some(
          (q) =>
            !q.down &&
            q.line &&
            q.pf > 0 &&
            ((q.task === 'attack' && q.c === x.c) || (q.task === 'sky' && q.lc === x.c)),
        );
        if (x.h > 0.02 && x.h < 0.25 && x.fu > 0.2 && !cooled && rng() < 0.12) {
          x.h = Math.min(0.75, x.h + 0.14);
          x.s = Math.min(1, x.s + 0.18);
          if (!B.bess.reign) {
            B.bess.reign = 1;
            radio(inc, '安全官', tacNm(B, 0, x.c) + '儲能鋰電池內部熱失控復燃！須持續大水量冷卻降溫。');
            tacEvt(inc, B, 'warn', '儲能櫃鋰電池復燃');
          }
        }
      }
    }
  }
}
