// 汽車保養廠火警：車子還頂在舉升機上，火一直烤會掉下來壓到人，要先降下來；油品間燒起來是油火，要用泡沫
'use strict';

Object.assign(TACK, {
  garagefire: { f: [2, 3], lay: 'house', k: [1, 1], b: 0, ofF: 0, ofK: 'liftbay', vic: [0, 2], gas: 0.3 },
});
Object.assign(TAC_RK, {
  liftbay: { n: '維修區', fk: 1.35, sr: 1.2 },
  partsrm: { n: '零件間', fk: 1.3, sr: 1.3 },
  oilrm: { n: '油品間', fk: 1.6, sr: 1.5 },
});
TAC_KINDS.garagefire = ['bed'];

/** 降車要幾秒、烤多久會開始晃、多久會掉下來；維修區的火超過多少才算在烤 */
const TAC_HOIST_T = { down: 6, creak: 14, fall: 26, hot: 0.3 };

/** 一樓最大間是維修區，次大間是油品間，樓上是老闆的家；要在起火點決定之前呼叫 @param {any} inc @param {any} B @param {(f: number, c: number, k: string) => void} use */
function tacGarageFloors(inc, B, use) {
  if (inc.k !== 'garagefire') return;
  const rooms = B.L.N.filter((/** @type {any} */ n) => n.ty === 'room' && !n.court && n.kind !== 'bath').sort(
    (/** @type {any} */ a, /** @type {any} */ b) => b.gw * b.gh - a.gw * a.gh,
  );
  rooms.forEach((/** @type {any} */ n, /** @type {number} */ i) => {
    use(B.bf, n.c, i > 2 ? 'partsrm' : i > 1 ? 'office' : i ? 'oilrm' : 'liftbay');
    for (let f = B.bf + 1; f < B.F; f++)
      if (n.kind === 'living') use(f, n.c, f === B.bf + 1 ? 'living' : 'bed');
      else if (n.kind === 'kitchen' && f > B.bf + 1) use(f, n.c, 'bed');
  });
  B.L.nm = '汽車保養廠';
  B.hoist = { c: rooms[0].c, oc: rooms[1] ? rooms[1].c : -1, st: 'up', t: 0, hot: 0, w: 0 };
  B.intro =
    '汽車保養廠火警：維修區有一台車還頂在舉升機上，火一直烤會整台掉下來。先請老闆把車降下來，小組再進去；漏出來的汽油在燒，要用泡沫蓋。';
}

/** 車子還頂在上面 @param {any} B */
const tacHoistUp = (B) => !!B.hoist && (B.hoist.st === 'up' || B.hoist.st === 'wait');

/** 車子漏出來的汽油在燒：要泡沫才蓋得住；要在火勢初始化之後呼叫 @param {any} inc @param {any} B */
function tacGarageInit(inc, B) {
  if (inc.k !== 'garagefire' || !B.hoist) return;
  tacCel(B, B.bf, B.hoist.c).fuel = 1;
}

/** 請老闆把車降下來 @param {any} inc @param {any} B */
function tacHoistDown(inc, B) {
  const L = B.hoist;
  if (!L || L.st !== 'up') return;
  L.st = 'wait';
  L.t = TAC_HOIST_T.down;
  radio(inc, '指揮官', '請老闆從外面的控制盒把舉升機洩壓，車子先降下來，裡面的人離車子遠一點。');
}

/** 油品間燒起來：變成油火 @param {any} inc @param {any} B */
function tacOilCatch(inc, B) {
  const L = B.hoist,
    x = L.oc >= 0 ? tacCel(B, B.bf, L.oc) : null;
  if (!x || L.oil || x.h < 0.25) return;
  L.oil = 1;
  x.fuel = 1;
  radio(inc, '現場', '油品間的機油桶燒起來了，黑煙很濃！這是油火，清水只壓得小，要用泡沫。');
  tacEvt(inc, B, 'warn', '油品間的機油桶起火', 0, [B.bf, L.oc]);
}

/** 車子掉下來 @param {any} inc @param {any} B */
function tacHoistFall(inc, B) {
  const L = B.hoist,
    hit = B.sq.filter((/** @type {any} */ q) => !q.down && q.f === B.bf && q.c === L.c && q.ty !== 'robot');
  L.st = 'fell';
  for (const q of hit) q.hp -= 0.55;
  radio(
    inc,
    '現場',
    hit.length
      ? '舉升機上的車掉下來了！' + hit.map((/** @type {any} */ q) => q.cs).join('、') + '在旁邊被砸到！'
      : '舉升機上的車整台掉下來了，還好旁邊沒有人。',
  );
  tacEvt(inc, B, hit.length ? 'danger' : 'warn', '舉升機上的車掉落', hit.length ? 1 : 0, [B.bf, L.c]);
  if (hit.length) repLose(1, '車子沒降下來就讓小組進去', inc);
}

/** @param {any} inc @param {any} B @param {number} dt */
function tacHoistStep(inc, B, dt) {
  const L = B.hoist;
  if (!L) return;
  tacOilCatch(inc, B);
  if (!tacHoistUp(B)) return;
  L.w += dt;
  if (L.st === 'up' && L.w > 8 && (B.sop || !B.played)) tacHoistDown(inc, B);
  if (L.st === 'wait' && (L.t -= dt) <= 0) {
    L.st = 'down';
    radio(inc, '保養廠老闆', '車子降到地上了，可以進去了。油品間在後面，裡面有機油和廢油。');
    tacEvt(inc, B, 'info', '舉升機已降下');
    return;
  }
  // 車子的汽油在燒：水只壓得小，柱子還是一直被烤
  const h = tacCel(B, B.bf, L.c).h;
  L.hot += h > TAC_HOIST_T.hot ? dt : h > 0.05 ? dt * 0.6 : 0;
  if (L.hot > TAC_HOIST_T.creak && !L.said) {
    L.said = 1;
    radio(inc, '現場', '舉升機的柱子燒到變形，車子在晃，快要掉下來了！');
  }
  if (L.hot > TAC_HOIST_T.fall) tacHoistFall(inc, B);
}

/** 「下一步」 @param {any} B @returns {TacHow | null} */
function tacHoistHow(B) {
  const L = B.hoist;
  if (!tacHoistUp(B)) return null;
  if (L.st === 'up')
    return { how: '車子還頂在舉升機上，可能掉下來：到「結構與設施」按「把車降下來」', f: B.bf, c: L.c };
  return { how: '車子再 ' + Math.ceil(L.t) + ' 秒降到地上，小組先不要進維修區', f: B.bf, c: L.c };
}

const TAC_HOIST_ST = { up: '車子頂在上面', wait: '正在降下來', down: '已降到地上', fell: '車子掉下來了' };
/** @param {any} B */
function tacHoistHTML(B) {
  const L = B.hoist;
  if (!L) return '';
  return (
    '<div class="row"><span>舉升機</span><span>' +
    TAC_HOIST_ST[/** @type {'up'} */ (L.st)] +
    (L.st === 'up' && L.said ? '，柱子在晃' : '') +
    (L.st === 'up'
      ? ' <button data-thoist="1" title="約 6 秒；沒降下來，火烤久了會掉下來壓到人">把車降下來</button>'
      : '') +
    '</span></div>' +
    (L.oil ? '<div class="row"><span>油品間</span><span>油火，要用泡沫</span></div>' : '')
  );
}

/** 維修區的舉升機與車子（俯視） @param {CanvasRenderingContext2D} g @param {any} B @param {number[]} r */
function tacHoistDraw(g, B, r) {
  const hz = r[2] >= r[3],
    u = Math.min(r[2], r[3]),
    len = u * 0.66,
    wd = len * 0.44,
    st = B.hoist.st;
  g.save();
  g.translate(r[0] + r[2] * 0.5, r[1] + r[3] * 0.46);
  if (hz) g.rotate(Math.PI / 2);
  // 兩支柱子與四隻托臂
  g.fillStyle = '#b8862b';
  for (const s of [-1, 1]) {
    g.fillRect(s * wd * 0.72 - 3, -5, 6, 10);
    g.fillRect(Math.min(s * wd * 0.72, s * wd * 0.2), -len * 0.2, wd * 0.52, 2.5);
    g.fillRect(Math.min(s * wd * 0.72, s * wd * 0.2), len * 0.2, wd * 0.52, 2.5);
  }
  if (st === 'fell') g.rotate(0.35);
  if (st === 'up' || st === 'wait') {
    // 頂在上面：地上有影子
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fillRect(-wd * 0.5 + 6, -len * 0.5 + 7, wd, len);
  }
  g.fillStyle = tacCel(B, B.bf, B.hoist.c).char > 0.5 ? '#3a3633' : '#7f95a8';
  scRR(g, -wd * 0.5, -len * 0.5, wd, len, wd * 0.22);
  g.fill();
  g.fillStyle = '#20262c';
  g.fillRect(-wd * 0.38, -len * 0.22, wd * 0.76, len * 0.13);
  g.fillRect(-wd * 0.38, len * 0.24, wd * 0.76, len * 0.1);
  g.restore();
}
