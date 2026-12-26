// 餐廳油煙管火警：廚房的火順著油煙管往樓上跑，管壁燙到的樓層會跟著燒。要先關排油煙機與防火閘門，再派人從頂樓往管道裡灌水
'use strict';

Object.assign(TACK, {
  ductfire: { f: [4, 6], lay: 'corridor', k: [2, 3], b: 0, vic: [1, 3], gas: 0.8, ofF: 0, ofK: 'kitchen' },
});
Object.assign(TAC_RK, { diner: { n: '用餐區', fk: 1, sr: 0.9 } });
TAC_KINDS.ductfire = ['bed', 'living', 'bed'];
TAC_CVW.ductfire = TAC_RES;

/** 火在管道裡往上一層要幾秒：排油煙機開著、關掉以後 */
const TAC_DUCT_UP = { on: 16, off: 48 };
/** 關機、頂樓灌水各要幾秒；都不灌水時管道裡的油自己燒完要多久 */
const TAC_DUCT_T = { off: 4, hose: 9, burn: 110 };

/** 1F 是餐廳：最大間用餐，另一間單獨的是廚房；樓上是住家 @param {any} inc @param {any} B @param {(f: number, c: number, k: string) => void} use */
function tacDuctFloors(inc, B, use) {
  if (inc.k !== 'ductfire') return;
  const rooms = B.L.N.filter(
    (/** @type {any} */ n) => n.ty === 'room' && !n.court && !n.ev && !/^(bath|wc)$/.test(n.kind),
  ).sort((/** @type {any} */ a, /** @type {any} */ b) => b.gw * b.gh - a.gw * a.gh);
  if (!rooms.length) return;
  const kit = rooms[Math.min(1, rooms.length - 1)];
  rooms.forEach((/** @type {any} */ n, /** @type {number} */ i) =>
    use(B.bf, n.c, n === kit ? 'kitchen' : i < 3 ? 'diner' : 'store'),
  );
  B.L.nm = '餐廳樓上住家';
  B.duct = { c: kit.c, st: 'on', lv: 0, t: 0, w: 0, hose: 0, hit: 0 };
  B.intro = '餐廳油煙管火警：火從廚房鑽進油煙管，會一路往樓上跑。先關排油煙機和防火閘門，再派一組到頂樓往管道裡灌水。';
}

/** 廚房的火已經燒到油煙罩；要在火勢初始化之後呼叫 @param {any} inc @param {any} B */
function tacDuctInit(inc, B) {
  if (inc.k !== 'ductfire' || !B.duct) return;
  const o = tacCel(B, B.of, B.oc);
  o.h = Math.max(o.h, 0.5);
}

/** 管道裡還有火 @param {any} B */
const tacDuctHot = (B) => !!B.duct && B.duct.st !== 'out';
/** 管道最上面一段旁邊的房間 @param {any} B */
const tacDuctTop = (B) => ({ f: B.F - 1, c: B.duct.c });
/** 在頂樓或屋頂、可以往管道灌水的小組 @param {any} B */
const tacDuctCrew = (B) =>
  B.sq.find(
    (/** @type {any} */ q) =>
      !q.down && q.ty !== 'robot' && q.ty !== 'ems' && ((q.f === B.F - 1 && q.c === B.duct.c) || q.f === B.F),
  );

/** 關排油煙機與防火閘門 @param {any} inc @param {any} B */
function tacDuctOff(inc, B) {
  const D = B.duct;
  if (!D || D.st !== 'on') return;
  D.st = 'wait';
  D.t = TAC_DUCT_T.off;
  radio(inc, '指揮官', '請老闆把排油煙機的電源關掉，防火閘門拉下來。');
}

/** 火燒到哪一層：那一層靠管道的房間開始受熱 @param {any} inc @param {any} B @param {number} f */
function tacDuctHit(inc, B, f) {
  const x = tacCel(B, f, B.duct.c);
  if (x.wet || x.h > 0.1) return;
  x.s = Math.max(x.s, 0.35);
  if (rng() > 0.6) {
    radio(inc, '現場', tacNm(B, f, B.duct.c) + '的牆摸起來很燙，油煙管在後面燒。');
    return;
  }
  x.h = 0.16;
  B.duct.hit++;
  radio(inc, '現場', '油煙管把' + tacNm(B, f, B.duct.c) + '的牆燒穿了，那一間開始冒火！');
  tacEvt(inc, B, 'warn', '火從油煙管燒到樓上', 0, [f, B.duct.c]);
}

/** @param {any} inc @param {any} B @param {string} tx */
function tacDuctOut(inc, B, tx) {
  B.duct.st = 'out';
  radio(inc, '現場', tx);
  tacEvt(inc, B, 'milestone', '油煙管的火熄滅');
}

/** @param {any} inc @param {any} B @param {number} dt */
function tacDuctStep(inc, B, dt) {
  const D = B.duct;
  if (!tacDuctHot(B)) return;
  D.w += dt;
  const sop = B.sop || !B.played,
    top = tacDuctTop(B);
  if (D.st === 'on' && sop && D.w > 8) tacDuctOff(inc, B);
  if (D.st === 'wait' && (D.t -= dt) <= 0) {
    D.st = 'off';
    radio(inc, '餐廳老闆', '排油煙機關了，閘門也拉下來了，可是管子裡面還有聲音，火還在燒。');
    tacEvt(inc, B, 'info', '排油煙機已關閉');
  }
  const f0 = Math.floor(D.lv);
  D.lv = Math.min(B.F - B.bf, D.lv + dt / (D.st === 'off' ? TAC_DUCT_UP.off : TAC_DUCT_UP.on));
  const f1 = Math.floor(D.lv);
  if (f1 > f0 && B.bf + f1 < B.F) tacDuctHit(inc, B, B.bf + f1);
  if (f1 > f0 && B.bf + f1 >= B.F) {
    radio(inc, '現場', '屋頂的排煙口噴出火來了，火星一直往外飛！');
    tacEvt(inc, B, 'warn', '屋頂排煙口噴火');
  }
  const q = tacDuctCrew(B);
  // 清潔口打開、水線接上之後就會一直灌，小組可以先去忙別的
  if (q || D.hose) {
    if (!D.hose) radio(inc, /** @type {any} */ (q).cs, '到頂樓了，正在打開油煙管的清潔口往裡面灌水。');
    D.hose += dt;
    if (D.hose >= TAC_DUCT_T.hose) return tacDuctOut(inc, B, '油煙管灌水完成，管子裡面沒有聲音，溫度降下來了。');
  } else if (sop && D.st === 'off' && (D.ai = (D.ai || 0) - dt) <= 0) {
    // 標準作業：派一組閒著的上頂樓
    D.ai = 6;
    if (!B.sq.some((/** @type {any} */ s) => s.task === 'search' && s.tf === top.f && s.tc === top.c)) {
      const s = B.sq.find(
        (/** @type {any} */ z) =>
          !z.down && (z.ty === 'resc' || z.ty === 'pump') && (z.task === 'idle' || z.task === 'hold'),
      );
      if (s) tacOrder(inc, s, 'search', top.f, top.c, 1);
    }
  }
  // 廚房滅了、機器也關了：管子裡的油燒完會自己熄
  if (D.st === 'off' && tacCel(B, B.bf, D.c).h < 0.04 && (D.burn = (D.burn || 0) + dt) > TAC_DUCT_T.burn)
    tacDuctOut(inc, B, '油煙管裡的油燒完了，管壁還很燙，火已經熄了。');
}

/** 「下一步」 @param {any} B @returns {TacHow | null} */
function tacDuctHow(B) {
  if (!tacDuctHot(B)) return null;
  const D = B.duct,
    top = tacDuctTop(B);
  if (D.st === 'on') return { how: '火順著油煙管往樓上跑：到「結構與設施」按「關排油煙機」' };
  // 先有人對付廚房的火，再上頂樓
  if (!D.hose && B.cells.some((/** @type {any} */ x) => x.h >= 0.04) && !tacBusyOn(B, ['attack'])) return null;
  if (D.hose) return { how: '小組正在頂樓往油煙管灌水，再幾秒就好', ...top };
  if (B.sq.some((/** @type {any} */ q) => !q.down && q.tf === top.f && q.tc === top.c && q.task !== 'idle'))
    return { how: '小組正要到' + tacNm(B, top.f, top.c) + '，到了就會往油煙管灌水', ...top };
  return { how: '油煙管裡還在燒：派一組到' + tacNm(B, top.f, top.c) + '「初期搜索」，到了就會往管道裡灌水', ...top };
}

/** 結案清單 @param {any} B @returns {any[]} */
function tacDuctItems(B) {
  if (!B.duct) return [];
  const hot = tacDuctHot(B),
    h = hot ? tacDuctHow(B) : null;
  return [
    {
      ok: !hot,
      tx: hot ? '油煙管還在燒' : '油煙管已熄',
      how: '廚房先射水，再派一組上頂樓灌水',
      ...tacDuctTop(B),
      ...(h || {}),
    },
  ];
}

const TAC_DUCT_ST = { on: '排油煙機開著，火跑得很快', wait: '正在關機', off: '已關機，火還在管子裡', out: '已熄滅' };
/** @param {any} B */
function tacDuctHTML(B) {
  const D = B.duct;
  if (!D) return '';
  const up = Math.min(B.F - 1, B.bf + Math.floor(D.lv));
  return (
    '<div class="row"><span>油煙管</span><span>' +
    TAC_DUCT_ST[/** @type {'on'} */ (D.st)] +
    (D.st === 'on' ? ' <button data-tduct="1" title="約 4 秒，火往上跑的速度會慢很多">關排油煙機</button>' : '') +
    '</span></div>' +
    (D.st === 'out' ? '' : '<div class="row"><span>火在管道裡的高度</span><span>' + tacFlr(B, up) + '</span></div>')
  );
}

/** 房間角落的油煙管：火燒到的樓層會發紅 @param {CanvasRenderingContext2D} g @param {any} B @param {number[]} r @param {number} f */
function tacDuctDraw(g, B, r, f) {
  const u = Math.min(r[2], r[3]) * 0.2,
    x = r[0] + r[2] - u - 5,
    y = r[1] + 5,
    hot = tacDuctHot(B) && f - B.bf <= B.duct.lv;
  g.fillStyle = '#6d747b';
  g.fillRect(x, y, u, u);
  g.fillStyle = hot ? '#e2622b' : '#23272b';
  g.fillRect(x + u * 0.18, y + u * 0.18, u * 0.64, u * 0.64);
}

// 管道裡還有火就不能結案
registerTacScenario({ id: 'duct', priority: 81, readyDone: (/** @type {any} */ B) => !tacDuctHot(B) });
