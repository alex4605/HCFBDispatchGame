// 港區事故的戰術場景：車輛衝落碼頭、貨艙缺氧昏倒、危險品貨櫃洩漏、貨輪擦撞橋式機、渡輪擦撞碼頭；機坪地勤車碰撞也共用這裡的流程
// 水面搜救、侷限空間、化災、支撐與破壞救援都沿用原本的系統，這裡只有版面、開場與說法；
// 每種案件自己要先處理的事（按鈕）在 tac-port-act.js，畫面在 tac-port-draw.js
'use strict';

Object.assign(TACK, {
  aprhit: {
    f: [1, 1],
    lay: 'yard',
    yard: 'ramp',
    k: [3, 3],
    b: 0,
    out: 1,
    nofire: 1,
    sc: 'aprhit',
    njet: 1,
    gsep: 1,
  },
  carsea: { f: [1, 1], lay: 'yard', yard: 'quay', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'water', wmode: 'carsea' },
  holdgas: { f: [1, 1], lay: 'yard', yard: 'quay', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'pit' },
  dgbox: { f: [1, 1], lay: 'yard', yard: 'quay', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'chem' },
  cranehit: { f: [1, 1], lay: 'yard', yard: 'quay', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'crane' },
  ferryhit: { f: [1, 1], lay: 'yard', yard: 'quay', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'ferry' },
});
Object.assign(TAC_SCY, { quay: 1 });
Object.assign(TAC_RK, {
  gsep: { n: '行李拖車與輸送帶車', fk: 0.9, sr: 0.5 },
  qedge: { n: '碼頭岸緣', fk: 0.1, sr: 0.4 },
  qramp: { n: '下水坡道', fk: 0.1, sr: 0.3 },
  hbw: { n: '碼頭邊水面', fk: 0, sr: 1 },
  hbo: { n: '港池', fk: 0, sr: 1.4 },
  sdeck: { n: '貨輪甲板', fk: 0.1, sr: 0.5 },
  hatch: { n: '貨艙口', fk: 0.1, sr: 0.5 },
  hatch2: { n: '另一個艙口', fk: 0.1, sr: 0.5 },
  hold: { n: '貨艙', fk: 0.1, sr: 1.6 },
  cstack: { n: '貨櫃堆', fk: 0.3, sr: 0.6 },
  dgbox: { n: '危險品貨櫃', fk: 0.3, sr: 0.6 },
  cfall: { n: '掉落的貨櫃', fk: 0.3, sr: 1.6 },
  gleg: { n: '橋式機', fk: 0.3, sr: 1 },
  ship: { n: '貨輪', fk: 0.3, sr: 1 },
  fwait: { n: '候船區', fk: 0.3, sr: 0.6 },
  fdeck: { n: '渡輪車客甲板', fk: 0.5, sr: 0.8 },
  fcab: { n: '渡輪客艙', fk: 0.6, sr: 0.9 },
});
const TAC_QUAY_K =
  'gsep qedge qramp hbw hbo sdeck hatch hatch2 hold cstack dgbox cfall gleg ship fwait fdeck fcab'.split(' ');
for (const k of TAC_QUAY_K) TAC_YFU[k] = 0;
for (const k of ['gsep', 'cstack', 'dgbox', 'cfall', 'gleg']) TAC_OBST.add(k);

// ===== 版面 =====
/** 各種港區版面：碼頭在上、水面或船在下 @param {any} T */
function tacQuayLay(T, K, L, add, room, cuts, R) {
  if (T.yard !== 'quay') return false;
  const { lanes, row } = tacLayKit(L, add, room, cuts),
    sc = T.sc,
    at = (/** @type {any[]} */ a) => (/** @type {number} */ i) => a[i % a.length];
  L.GW = 4.4 + K * 0.1;
  lanes(0, L.GW, 0, 0.55, { qn: '碼頭道路' });
  if (sc === 'water') {
    // 碼頭岸緣中間有下水坡道，外面是碼頭邊的水面與港池
    L.var = 'harbor';
    L.varN = '港內碼頭';
    L.GH = 3.3;
    const grid = (
      /** @type {number} */ y0,
      /** @type {number} */ y1,
      /** @type {(i: number, n: number) => string} */ mk,
    ) => {
      // prettier-ignore
      const xs = cuts(0, L.GW, 0.85, 1.25);
      for (let i = 0; i < xs.length - 1; i++) {
        const n = room(xs[i], y0, xs[i + 1] - xs[i], y1 - y0, mk(i, xs.length - 1));
        if (/^hb/.test(n.kind)) n.water = 1;
        else n.shore = 1;
        if (n.kind === 'qramp') n.launch = 1;
      }
    };
    grid(0.55, 1.1, (i, n) => (i === n - 1 ? 'qramp' : 'qedge'));
    grid(1.1, 2.05, () => 'hbw');
    grid(2.05, L.GH, () => 'hbo');
    return true;
  }
  if (sc === 'pit') {
    // 貨輪貼著碼頭：舷邊走道、甲板上的艙口、下面的貨艙
    L.var = 'hold';
    L.varN = '貨輪貨艙';
    L.GH = 3.2;
    lanes(0, L.GW, 0.55, 0.95, { qn: '舷邊走道' });
    const w = L.GW,
      hx = w * (0.32 + R() * 0.1);
    room(0, 0.95, hx, 0.75, 'sdeck');
    room(hx, 0.95, 0.6, 0.75, 'hatch').hole = 1;
    room(hx + 0.6, 0.95, w * 0.72 - hx - 0.6, 0.75, 'sdeck');
    room(w * 0.72, 0.95, 0.6, 0.75, 'hatch2');
    room(w * 0.72 + 0.6, 0.95, w * 0.28 - 0.6, 0.75, 'sdeck');
    const ps = [0, w * 0.36, w * 0.68, w];
    for (let i = 0; i < 3; i++) room(ps[i], 1.7, ps[i + 1] - ps[i], L.GH - 1.7, 'hold').pipe = 1;
    return true;
  }
  if (sc === 'chem') {
    // 櫃場：兩排貨櫃堆夾著堆高機車道，漏的貨櫃在中間那排
    L.var = 'cyard';
    L.varN = '貨櫃場';
    L.GH = 3.4;
    row(0.55, 1.35, at(['cstack', 'cstack', 'yoff', 'cstack']), 0.95, 1.3);
    lanes(0, L.GW, 1.35, 1.85, { qn: '堆高機車道' });
    row(1.85, 2.65, (i, n) => (i === Math.floor(n / 2) ? 'dgbox' : 'cstack'), 0.95, 1.3);
    lanes(0, L.GW, 2.65, 3.0, { qn: '碼頭岸緣' });
    L.GH = 3.0;
    return true;
  }
  if (sc === 'crane') {
    // 碼頭前線：橋式機兩支門腳、掉下來的貨櫃，外側是還沒停穩的貨輪
    L.var = 'berth';
    L.varN = '貨櫃碼頭';
    L.GH = 3.35;
    row(0.55, 1.2, (i) => (i === 1 ? 'cfall' : 'cstack'), 0.95, 1.3);
    lanes(0, L.GW, 1.2, 1.65, { qn: '拖車車道' });
    const w = L.GW,
      xs = [0, 0.7, 1.9, 2.9, w - 0.7, w],
      ks = ['gleg', 'cfall', 'cfall', 'cstack', 'gleg'];
    ks.forEach((k, i) => room(xs[i], 1.65, xs[i + 1] - xs[i], 0.85, k));
    row(2.5, L.GH, () => 'ship', 1.3, 1.8);
    return true;
  }
  // 渡輪站：候船區、浮動碼頭，渡輪的車客甲板與客艙
  L.var = 'ferry';
  L.varN = '渡輪站碼頭';
  L.GH = 3.2;
  row(0.55, 1.15, () => 'fwait', 1.1, 1.6);
  lanes(0, L.GW, 1.15, 1.55, { qn: '浮動碼頭' });
  const fx = [0.25, 1.35, 2.45, 3.45, L.GW - 0.2];
  ['fdeck', 'fcab', 'fcab', 'fdeck'].forEach((k, i) => {
    const n = room(fx[i], 1.55, fx[i + 1] - fx[i], 1.25, k);
    n.ferry = 1;
  });
  lanes(0, 0.25, 1.55, L.GH, { qn: '碼頭邊' });
  L.GH = 2.8;
  for (const n of L.N) if (n.qn === '碼頭邊') n.gh = L.GH - n.gy;
  return true;
}

// ===== 開場 =====
/** 碼頭在北側；水面那三側沒有路 @param {any} B */
function tacQuaySides(B) {
  B.lk.clear();
  B.cd.clear();
  const sea = { road: 0, big: false, nm: '港區水域' },
    end = { road: 0, big: false, nm: '相鄰船席' };
  tacIndusSides(B, { n: { road: 2, big: true, nm: '碼頭道路' }, e: end, w: end, s: sea });
}
/** 貨艙換成船上的說法 @type {[RegExp, string][]} */
const TAC_HOLD_WORDS = [
  [/人孔下方管道|人孔下方|管道裡|管道內/g, '貨艙裡'],
  [/立坑人孔/g, '貨艙口'],
  [/往人孔/g, '往艙口'],
  [/人孔蓋/g, '艙蓋'],
  [/人孔/g, '艙口'],
  [/地下管道|管道/g, '貨艙'],
  [/工區圍籬/g, '港區水域'],
];
/** @param {any} B @param {string} s */
const tacHoldWords = (B, s) =>
  B && B.L && B.L.var === 'hold' && s ? TAC_HOLD_WORDS.reduce((x, [re, to]) => x.replace(re, to), s) : s;

/** @param {any} inc @param {any} B @param {any} T @param {any} put @param {any} seed */
function tacPortInit(inc, B, T, put, seed) {
  if (T.yard !== 'quay' && T.sc !== 'aprhit') return false;
  const N = B.L.N,
    of = (/** @type {RegExp} */ re) => N.filter((/** @type {any} */ n) => n.ty === 'room' && re.test(n.kind)),
    cel = (/** @type {any} */ n) => tacCel(B, 0, n.c);
  B.pact = tacPactNew(inc.k);
  if (T.sc === 'pit') {
    tacVehGasInit(inc, B, T, put, seed);
    B.sc.brief =
      '貨艙缺氧：' +
      B.cells.reduce((/** @type {number} */ a, /** @type {any} */ x) => a + x.vic, 0) +
      ' 名作業人員倒在貨艙裡，貨物發酵把氧氣用光，還產生硫化氫。先對艙口「氣體偵測」、往艙口送風，把另一個艙蓋也打開，風才會對流；再由救助組揹空氣呼吸器、繫救援繩下去救人。不要再有人直接下去。';
    tacQuaySides(B);
    return true;
  }
  tacQuaySides(B);
  if (T.sc === 'aprhit') {
    tacRampSides(B, '鄰近機位');
    const n = of(/^gsep$/)[0];
    put(0, n.c, 1, 0.55 + rng() * 0.25, 1);
    cel(n).pin = 1;
    if (rng() < 0.4) put(0, (of(/^gse$/)[0] || n).c, 1, 0.85, 1);
    B.of = 0;
    B.oc = n.c;
    B.sc.brief =
      '機坪地勤車碰撞：一名地勤被夾在行李拖車與輸送帶車中間，拖車還沒熄火，旁邊有班機準備推出。先做兩件事：拖車熄火放輪擋、請塔台停止附近推機；再穩定車輛、頂舉脫困。';
    return true;
  }
  if (T.sc === 'water') {
    const ws = of(/^hbw$/),
      o = ws[Math.floor(rng() * ws.length)],
      float = !/車頭已經沉/.test(tacTxt(inc)) && rng() < 0.75,
      k = tacRint(1, 2);
    B.hyd = null;
    B.water = { mode: 'carsea', var: 'lake', dir: rng() < 0.5 ? 1 : -1, flow: 0.25, rise: 0, lkp: o.c, sub: 0, ropes: [], roadSide: 'n' }; // prettier-ignore
    put(0, o.c, k, 0.78 + rng() * 0.12, 1);
    B.of = 0;
    B.oc = o.c;
    B.qcar = { c: o.c, t: float ? 50 + rng() * 25 : 0, t0: 75, sunk: 0, out: 0, w: 0 };
    if (!float) tacCarSink(B);
    B.sc.brief =
      '車輛衝落碼頭：車上有 ' +
      k +
      ' 個人，' +
      (float
        ? '車子還浮著，大約一分鐘內會沉。先喊話請他們解安全帶、開窗爬出來，再從碼頭「拋繩救援」；沉下去以後只能靠救生艇「水面搜救」。'
        : '車子已經沉下去了，只能靠救生艇「水面搜救」下水找人。');
    return true;
  }
  if (T.sc === 'chem') {
    const src = of(/^dgbox$/)[0],
      near = of(/^cstack$/).filter((/** @type {any} */ n) => tacGd(B, n.c, src.c) < 1.9),
      nm = pick(['鹽酸', '氨氣', '氫氧化鈉（液鹼）', '甲苯', '丙酮', '氫氟酸']);
    B.sea = 1;
    B.chem = Object.assign({}, TAC_CHEM.find((c) => c.n === nm) || { n: nm, lv: 2 }, { vap: 1 });
    B.chemK = 0;
    B.leak = { f: 0, c: src.c, on: 1 };
    B.of = 0;
    B.oc = src.c;
    for (let i = 0, n = tacRint(1, 2); i < n && near.length; i++)
      put(0, pick(near).c, 1, 0.65 + rng() * 0.25, i ? 0 : 1);
    seed(70);
    B.sc.brief =
      '危險品貨櫃洩漏：櫃場有一只貨櫃在漏，外面貼著危險品標誌，但看不清楚是什麼。請櫃場查艙單，十幾秒就知道品名，不用派人進去辨識；接著劃設管制區、開除污站，穿對防護衣再止漏。旁邊就是海，廢水要先圍堵。';
    return true;
  }
  if (T.sc === 'crane') {
    const cs = of(/^cfall$/);
    let pin = 0;
    cs.forEach((/** @type {any} */ n, /** @type {number} */ i) => {
      const x = cel(n);
      x.rub = 1;
      if (i && rng() < 0.35) return;
      put(0, n.c, 1, 0.5 + rng() * 0.3, i ? (rng() < 0.6 ? 1 : 0) : 1);
      x.pin = 1;
      pin++;
    });
    const hurt = tacRint(1, 2);
    for (let i = 0; i < hurt; i++) put(0, pick(of(/^(cstack|gleg)$/)).c, 1, 0.75 + rng() * 0.15, 1);
    B.of = 0;
    B.oc = cs[1].c;
    B.sc.brief =
      '貨輪擦撞橋式機：貨櫃掉到碼頭上，' +
      pin +
      ' 名工人被壓住，另有 ' +
      hurt +
      ' 名受傷。貨輪還沒停穩、橋式機也可能再動：先請拖船頂住貨輪、把橋式機斷電鎖軌，再架支撐、破壞救援。';
    return true;
  }
  // 渡輪：大多是跌倒受傷，一兩位被機車夾住
  const dk = of(/^(fdeck|fcab)$/),
    tot = tacRint(6, 9),
    pin = dk.find((/** @type {any} */ n) => n.kind === 'fdeck');
  for (let i = 0; i < tot; i++) put(0, dk[i % dk.length].c, 1, 0.65 + rng() * 0.3, 1);
  cel(pin).pin = 1;
  B.of = 0;
  B.oc = pin.c;
  B.fer = { w: 0, fell: 0 };
  B.sc.brief =
    '渡輪擦撞碼頭：船上 ' +
    tot +
    ' 人跌倒受傷，其中一位被倒下的機車夾住；沒受傷的旅客擠著要下船。先請船長廣播留在座位、把船繫牢並放好跳板，人員才能上船；指派檢傷官分類，傷患多要加派救護車。';
  return true;
}
/** 車沉下去：還在車上的人變成水下失聯 @param {any} B */
function tacCarSink(B) {
  const C = B.qcar,
    x = tacCel(B, 0, C.c);
  C.sunk = 1;
  if (B.pact.shout) B.pact.shout.st = 2;
  if (x.vic > 0 && !C.out) {
    x.sub = 1;
    x.hid = 1;
    B.water.sub = 1;
  }
}

// ===== 每步 =====
/** @param {any} inc @param {any} B @param {number} dt */
function tacPortStep(inc, B, dt) {
  const C = B.qcar,
    F = B.fer;
  if (C && !C.sunk) {
    C.w += dt;
    const x = tacCel(B, 0, C.c);
    if (C.w >= C.t) {
      tacCarSink(B);
      const u = x.sub;
      radio(inc, '現場', u ? '車子沉下去了，人還在車上！救生艇趕快下水！' : '車子沉下去了，車上已經沒有人。');
      tacEvt(inc, B, u ? 'danger' : 'info', '車輛沉沒', u ? 1 : 0, [0, C.c]);
    }
  }
  // 廣播之前，急著下船的人會繼續跌倒
  if (F && B.pact.stay.st < 2) {
    F.w += dt;
    if (F.w > 30 && F.fell < 2) {
      F.w = 12;
      F.fell++;
      const n = pick(B.L.N.filter((/** @type {any} */ m) => m.kind === 'fdeck')),
        x = tacCel(B, 0, n.c);
      x.vic++;
      x.rep = 1;
      x.vh = Math.min(x.vh || 1, 0.8);
      x.sl = 0;
      x.srch = 0;
      B.vtot++;
      radio(inc, '現場', '大家擠著下船，又有人被推倒了！請船長廣播留在座位上。');
      tacEvt(inc, B, 'danger', '旅客推擠跌倒', 1, [0, n.c]);
    }
  }
  tacPactStep(inc, B, dt);
}

// ===== 說法 =====
/** @param {any} _inc @param {any} B @param {string} k */
function tacPortCiv(_inc, B, k) {
  const o = B.pact && TAC_PORT_CIV[B.k];
  return o ? o(B)[k] : undefined;
}
/** @type {Record<string, (B: any) => Record<string, string>>} */
const TAC_PORT_CIV = {
  aprhit: () => ({
    who: '他被夾在拖車跟輸送帶車中間，還會講話，一直說腳很痛。',
    fire: '沒有起火，拖車剛剛還在發動。',
    gas: '只有柴油味。',
    lock: '機坪沒有鎖，跟著引導車進來就可以。',
    layout: '旁邊就是飛機的機翼，小心不要撞到；再過去是鄰近的機位。',
  }),
  carsea: (B) => ({
    who: B.qcar.sunk ? '車子沉下去之前，我看到車上有人！' : '車上有人，一直在拍窗戶！',
    fire: '車子就是從那邊掉下去的，裡面水流不快，不會漂很遠。',
    gas: '水面有一點汽油味。',
    lock: '碼頭都沒有圍，車子可以開到岸邊。',
    layout: '車子在碼頭外面一點點，那裡水很深，旁邊有下水坡道可以放船。',
  }),
  holdgas: () => ({
    who: '他們下到貨艙裡就沒有上來，叫了都沒反應。',
    fire: '沒有起火。',
    gas: '艙裡裝的是魚粉，很臭，下去的人說頭很暈。',
    lock: '艙蓋是開著的，另外一個艙口還關著，要請船員開。',
    layout: '只有這個艙口有直梯可以下去，貨艙大概三層樓深。',
  }),
  dgbox: (B) => ({
    who: '剛剛在旁邊理貨的同事倒下去了，還沒拉出來！',
    fire: '沒有起火，是貨櫃底下在漏。',
    gas: B.chemK ? '艙單查到了，是' + B.chem.n + '。' : '味道很嗆，艙單在管理室，要我去查嗎？',
    lock: '櫃場大門開著，堆高機我們都停了。',
    layout: '漏的貨櫃在中間那一排，兩邊都是貨櫃堆，再過去就是海。',
  }),
  cranehit: () => ({
    who: '下面還有工人！有人被貨櫃壓住了！',
    fire: '沒有起火。',
    gas: '沒有怪味。',
    lock: '碼頭管制站已經放行，直接進來。',
    layout: '橋式機兩支腳中間都是掉下來的貨櫃，船還在外面晃。',
  }),
  ferryhit: () => ({
    who: '船上很多人跌倒，有一個被機車壓住，還有阿嬤站不起來！',
    fire: '沒有起火。',
    gas: '有一點汽油味，是機車倒了。',
    lock: '跳板卡住了，船跟碼頭中間有縫。',
    layout: '前後是停機車的甲板，中間是客艙。',
  }),
};
/** @type {Record<string, string>} */
const TAC_PORT_DONE = {
  aprhit: '受困地勤已救出，機坪恢復作業',
  carsea: '落海車輛的人員都已救出，車輛交由港務單位打撈',
  holdgas: '貨艙內人員都已救出，艙口封鎖並持續通風',
  dgbox: '貨櫃止漏完成，受污染人員除污完畢',
  cranehit: '受困工人都已救出，碼頭封鎖等候結構檢查',
  ferryhit: '受傷旅客都已後送，渡輪停航檢查',
};

registerTacScenario({
  id: 'port',
  priority: 62,
  lay: tacQuayLay,
  init: tacPortInit,
  step: (inc, B, dt) => {
    if (B.pact) tacPortStep(inc, B, dt);
  },
  can: (B, _q, k) => (B.pact ? tacPactCan(B, k) : null),
  refuse: (B, _q, k, _f, c, rt) =>
    B.fer &&
    B.pact.gang.st < 2 &&
    k !== 'exit' &&
    rt.concat([[0, c]]).some((/** @type {any[]} */ p) => B.L.N[p[1]].ferry)
      ? '拒絕：船還沒繫牢，跳板也沒放好，現在上船會掉進縫裡'
      : '',
  ai: (inc, B) => {
    if (!B.fer) return;
    if (tacTriWant(inc, B)) tacStnOpen(inc, B, 'triage', 1);
    tacMciAmb(inc, B, 8, 2);
  },
  readyDone: (B) => !B.pact || tacPactDone(B),
  civ: tacPortCiv,
  done: (B) => (B.pact && TAC_PORT_DONE[B.k || '']) || '',
  draw: tacPortDraw,
  overlay: tacPortOver,
});
