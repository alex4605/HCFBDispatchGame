// 車輛跌落農田、魚塭的戰術場景：車上的人全部沒有受傷，重點是先把現場弄安全，再把人一個一個接出來
// 要先做的事沿用港區事故的 TAC_PACT（tac-port-act.js）；畫面在 tac-farm-draw.js
'use strict';

Object.assign(TACK, {
  fieldcar: { f: [1, 1], lay: 'yard', yard: 'farm', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'farm' },
  pondcar: { f: [1, 1], lay: 'yard', yard: 'farm', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'farm', wmode: 'pondcar' },
});
Object.assign(TAC_SCY, { farm: 1 });
Object.assign(TAC_RK, {
  paddy: { n: '農田', fk: 0.1, sr: 0.5 },
  fcar: { n: '跌落的車', fk: 0.1, sr: 0.5 },
  pdike: { n: '塭岸', fk: 0.1, sr: 0.4 },
  pramp: { n: '塭岸缺口', fk: 0.1, sr: 0.3 },
  pcar: { n: '泡水的車', fk: 0, sr: 0.8 },
  pwat: { n: '魚塭水面', fk: 0, sr: 1 },
  pdeep: { n: '魚塭中央', fk: 0, sr: 1.2 },
});
for (const k of ['paddy', 'fcar', 'pdike', 'pramp', 'pcar', 'pwat', 'pdeep']) TAC_YFU[k] = 0;

const TAC_FARM_GO = /^(search|search2|move|throw|bsrch)$/;
Object.assign(TAC_PACT, {
  fieldcar: {
    hold: {
      n: '熄火並拉住車子',
      a: '車子斜斜掛在田邊，引擎還沒關',
      tip: '約 6 秒；做完才能靠近車子接人',
      t: 6,
      say: '請駕駛熄火、拉手煞車。用繩索把車子拉在路邊固定，大家先坐好不要動。',
      who: '救助組',
      end: '引擎關了，車子也拉住了，不會再滑。',
      ev: '車輛熄火固定',
      lock: [/^(search|search2)$/, '車子還沒熄火固定，這時候開門上下，車子會再滑'],
    },
    plank: {
      n: '鋪木板搭便道',
      a: '田裡都是爛泥，踩下去就拔不出來',
      tip: '約 8 秒；做完才能靠近車子接人',
      t: 8,
      say: '木板、梯子從路邊一路鋪到車門，等一下讓他們踩著走出來。',
      who: '救助組',
      end: '便道鋪好了，可以一個一個走出來。',
      ev: '便道鋪設完成',
      lock: [/^(search|search2)$/, '田裡都是爛泥，先鋪木板，不然人和鞋子都會陷在裡面'],
    },
  },
  pondcar: {
    aer: {
      n: '關水車電源',
      a: '打氧的水車還在轉，水裡可能漏電',
      tip: '約 5 秒；做完才能拋繩、下水或放救生艇',
      t: 5,
      say: '請養殖戶把水車的總開關關掉，確認全部停下來，才能碰水。',
      who: '養殖戶',
      end: '總開關關了，水車都停了。',
      ev: '水車斷電',
      lock: [TAC_FARM_GO, '水車還有電，先請養殖戶關總開關，現在不能碰水'],
    },
    roof: {
      n: '喊話爬到車頂',
      a: '水淹住車門，門推不開',
      tip: '約 6 秒；人到車頂，才接得到繩子和救生衣',
      t: 6,
      say: '用擴音器說：大家慢慢來，搖下車窗，一個一個爬到車頂坐好，我們丟救生衣過去。',
      who: '現場',
      end: '全車的人都坐到車頂了，還在跟我們揮手。',
      ev: '乘客移到車頂',
      lock: [/^(search|search2|throw|bsrch)$/, '人還坐在車裡，先喊話請他們爬到車頂，才接得到'],
    },
    drain: {
      n: '請養殖戶放水',
      a: '水位降下來，就可以直接走過去接人',
      tip: '約 20 秒；不一定要做，沒有救生艇時最方便',
      t: 20,
      say: '請養殖戶開水門，把水位放低一點，魚先趕到隔壁池。',
      who: '養殖戶',
      end: '水位降到膝蓋了，底下是硬的，可以走過去。',
      ev: '魚塭水位降低',
      opt: 1,
      need: (B) => B.pact.roof.st === 2 && !B.sq.some((/** @type {any} */ q) => q.ty === 'boat'),
      fx: (_inc, B) => {
        B.fcar.low = 1;
        for (const x of B.cells) if (B.L.N[x.c].water) x.rope = 1;
      },
    },
  },
});

/** 版面：產業道路固定在北，田或魚塭在南 @param {any} T */
function tacFarmLay(T, K, L, add, room, cuts) {
  if (T.yard !== 'farm') return false;
  const { lanes, row } = tacLayKit(L, add, room, cuts),
    mid = (/** @type {number} */ i, /** @type {number} */ n) => i === Math.floor(n / 2);
  L.GW = 4.2 + K * 0.1;
  lanes(0, L.GW, 0, 0.55, { qn: '產業道路' });
  if (T.wmode === 'pondcar') {
    L.var = 'pond';
    L.varN = '魚塭';
    row(0.55, 0.95, (i, n) => (i === n - 1 ? 'pramp' : 'pdike'), 0.85, 1.25);
    row(0.95, 1.8, (i, n) => (mid(i, n) ? 'pcar' : 'pwat'), 0.95, 1.3);
    row(1.8, 2.7, () => 'pdeep', 1, 1.5);
    for (const n of L.N) {
      if (/^(pcar|pwat|pdeep)$/.test(n.kind || '')) n.water = 1;
      if (/^(pdike|pramp)$/.test(n.kind || '')) n.shore = 1;
      if (n.kind === 'pramp') n.launch = 1;
    }
    L.GH = 2.7;
    return true;
  }
  L.var = 'field';
  L.varN = '農田';
  lanes(0, L.GW, 0.55, 0.85, { qn: '路邊水溝' });
  row(0.85, 1.7, (i, n) => (mid(i, n) ? 'fcar' : 'paddy'), 0.95, 1.3);
  lanes(0, L.GW, 1.7, 1.95, { qn: '田埂' });
  row(1.95, 2.75, () => 'paddy', 1, 1.5);
  L.GH = 2.75;
  return true;
}

/** @param {any} inc @param {any} B @param {any} T @param {any} put */
function tacFarmInit(inc, B, T, put) {
  if (T.yard !== 'farm') return false;
  const pond = T.wmode === 'pondcar',
    o = B.L.N.find((/** @type {any} */ n) => n.kind === (pond ? 'pcar' : 'fcar')),
    side = { road: 0, big: false, nm: pond ? '魚塭' : '農田' },
    k = tacRint(3, 5); // 司機加二到四位乘客
  B.lk.clear();
  B.cd.clear();
  tacIndusSides(B, { n: { road: 2, big: true, nm: '產業道路' }, e: side, w: side, s: side });
  B.hyd = null;
  B.pact = tacPactNew(inc.k);
  put(0, o.c, k, 1, 1);
  B.of = 0;
  B.oc = o.c;
  B.fcar = { c: o.c, n: k, low: 0, dry: CROP[K(inc.x, inc.y)] === 6 ? 1 : 0 };
  if (pond)
    B.water = { mode: 'pondcar', var: 'lake', dir: 1, flow: 0, rise: 0, lkp: o.c, sub: 0, ropes: [], roadSide: 'n' };
  B.sc.brief =
    (pond ? '車輛跌落魚塭' : '車輛跌落農田') +
    '：車上有司機和 ' +
    (k - 1) +
    ' 位乘客，全部沒有受傷，只是出不來。' +
    (pond
      ? '水只淹到車門，不會再沉；先請養殖戶把水車的電關掉，再喊話請大家爬到車頂。接著從塭岸「拋繩救援」、派救生艇「水面搜救」，或請養殖戶放水以後直接走過去接人。'
      : '車子陷在爛泥裡，門卡住了。先熄火把車子拉住，再從路邊鋪木板搭便道，最後派小組過去，陪他們一個一個走出來。');
  return true;
}
/** 車上的人都好好的：泡水、久等都不會變成傷患 @param {any} _inc @param {any} B */
function tacFarmStep(_inc, B) {
  if (!B.fcar) return;
  for (const x of B.cells) if (x.vic > 0) x.vh = 1;
}
/** 水放掉以後直接走過去接人 @param {any} inc @param {any} B @param {any[]} free @param {any} take */
function tacFarmAI(inc, B, free, take) {
  if (!B.fcar || !B.fcar.low) return;
  const x = tacCel(B, 0, B.fcar.c);
  if (!(x.vic > 0) || B.sq.some((/** @type {any} */ q) => q.task === 'search' && q.tc === x.c)) return;
  const r = free.find((q) => !/^(boat|robot|ladder|ems)$/.test(q.ty) && !q.tcert);
  if (r && tacOrder(inc, r, 'search', 0, x.c, 1)) take(r);
}

Object.assign(TAC_PORT_CIV, {
  fieldcar: (/** @type {any} */ B) => ({
    who: '車上 ' + B.fcar.n + ' 個人，我一個一個問過了，都說沒受傷，還問我田裡種什麼。',
    fire: '沒有起火，車子就陷在那邊。',
    gas: '沒有怪味，就是田裡的泥巴味。',
    lock: '都是自己的田，你們直接走，木板我家也有。',
    layout: '路邊有一條水溝，跨過去就是田，下面的泥巴很深，踩下去鞋子會不見。',
  }),
  pondcar: (/** @type {any} */ B) => ({
    who: '車上 ' + B.fcar.n + ' 個人，都好好的，還在車裡跟我揮手。',
    fire: '沒有起火，車子就是從塭岸滑下去的。',
    gas: '沒有怪味。',
    lock: '塭岸可以走，水車的總開關在岸邊那個鐵箱。',
    layout: '水大概到胸口，不會再沉；最旁邊的塭岸有缺口，可以放小艇。要放水也可以，我來開水門。',
  }),
});
Object.assign(TAC_PORT_DONE, {
  fieldcar: '車上的人都平安離開，沒有人受傷，車子交給拖吊業者吊起',
  pondcar: '車上的人都平安上岸，沒有人受傷，車子等水位降低後吊起',
});

registerTacScenario({
  id: 'farm',
  priority: 63,
  lay: tacFarmLay,
  init: tacFarmInit,
  step: tacFarmStep,
  ai: tacFarmAI,
  rows: (B, x) => (B.fcar && B.fcar.low && B.L.N[x.c].water ? [['水位　已經降到膝蓋，可以走過去', '#86efac']] : []),
  draw: tacFarmDraw,
  overlay: tacFarmOver,
});
