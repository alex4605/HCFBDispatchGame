// 戰術指揮：公車火警——車門沒有電打不開，乘客擠在車廂裡；先開門讓人下車，再滅火
// 開門兩種做法：司機或小組扳緊急開門閥；車頭在燒、開門閥碰不到時，由小組擊破車窗
'use strict';

Object.assign(TACK, {
  busfire: { f: [1, 1], lay: 'yard', yard: 'road', k: [2, 3], b: 0, out: 1, vic: [0, 0], sc: 'busf' },
});
Object.assign(TAC_RK, { busc: { n: '公車車廂', fk: 1.4, sr: 1 } });
Object.assign(TAC_YFU, { busc: 1.3 });

/** 扳開門閥、擊破車窗各要幾秒 */
const TAC_BUS_T = { valve: 5, glass: 10 };
/** 門開後每位乘客下車的秒數；門沒開時每隔多久有一人嗆倒 */
const TAC_BUS_OFF = 1.4;
const TAC_BUS_HURT = 17;

/** @param {any} B */
const tacBusOn = (B) => !!(B.sc && B.sc.k === 'busf');
/** @param {any} B */
const tacBusX = (B) => tacCel(B, 0, B.busf.c);
/** @param {any} B */
const tacBusCab = (B) => B.cells.find((/** @type {any} */ x) => B.L.N[x.c].kind === 'cab');
/** 車頭還沒燒大，開門閥碰得到 @param {any} B */
const tacBusValve = (B) => tacBusCab(B).h < 0.45;
/** 車廂旁邊能動手的小組 @param {any} B */
const tacBusCrew = (B) =>
  B.sq.find(
    (/** @type {any} */ q) =>
      !q.down && tacIn(q) && (q.c === B.busf.c || B.L.N[B.busf.c].nb.includes(q.c)) && q.ty !== 'robot',
  );

/** 開場：回傳起火的空間 @param {Incident} inc @param {TacticalState} B @param {any[]} rooms */
function tacBusInit(inc, B, rooms) {
  const o = rooms.find((n) => n.kind === 'busc'),
    x = tacCel(B, 0, o.c),
    ev = /電動|啪啪/.test(tacTxt(inc)) || rng() < 0.3 ? 1 : 0;
  x.h = 0.4 + rng() * 0.12;
  x.s = 0.6;
  if (ev) x.li = 1;
  B.busf = { c: o.c, st: 'shut', t: 0, n: 5 + Math.floor(rng() * 7), out: 0, hurt: 0, ev };
  B.sc.brief =
    '公車火警：車門沒有電打不開，車廂裡還有乘客。先開門讓人下車，再壓制車尾的火、保護兩側店面。' +
    (ev ? '這是電動公車，電池滅了也可能再燒起來，要持續灌水降溫。' : '');
  return o;
}

/** 開始開門；做不到時回傳原因 @param {Incident} inc @param {TacticalState} B @param {string} k */
function tacBusGo(inc, B, k) {
  const G = B.busf;
  if (G.st !== 'shut') return '';
  if (k === 'valve' && !tacBusValve(B)) return '車頭在燒，開門閥碰不到：改用「擊破車窗」';
  G.st = k;
  G.t = /** @type {any} */ (TAC_BUS_T)[k];
  if (k === 'valve') radio(inc, '司機', '最前面的乘客，幫忙扳車門上面紅色的開門閥，門開了大家慢慢下！');
  else radio(inc, '指揮官', '靠近車廂的小組擊破側邊車窗，把乘客從窗戶接下來。');
  return '';
}

/** @param {Incident} inc @param {TacticalState} B @param {number} dt */
function tacBusStep(inc, B, dt) {
  if (!tacBusOn(B)) return;
  const G = B.busf,
    x = tacBusX(B);
  if (G.st === 'open' && !G.n) return;
  G.w = (G.w || 0) + dt;
  if (G.st !== 'open') {
    // 門還沒開：煙越來越濃，陸續有人嗆倒
    if (x.h > 0.06 && G.n && (G.k = (G.k || 0) + dt) >= TAC_BUS_HURT) {
      G.k = 0;
      G.n--;
      G.hurt++;
      x.vic++;
      x.rep = 1;
      x.vh = Math.min(x.vh || 1, 0.8);
      x.why = 'hurt'; // 嗆傷倒地，走不動
      B.vtot++;
      radio(inc, '乘客', '有人倒下去了！門打不開，快一點！');
      tacEvt(inc, B, 'danger', '車廂裡有乘客嗆倒', 1);
    }
    if (G.st === 'shut' && G.w > 12 && (B.sop || !B.played)) tacBusGo(inc, B, tacBusValve(B) ? 'valve' : 'glass');
    // 沒人下令：車上的人自己找到擊窗器，慢很多
    if (G.st === 'shut' && G.w > 60) tacBusOpened(inc, B, '乘客自己用擊窗器敲破車窗，開始往外爬。');
    if (G.st === 'valve' || (G.st === 'glass' && tacBusCrew(B))) G.t -= dt;
    if (G.st !== 'shut' && G.st !== 'open' && G.t <= 0)
      tacBusOpened(
        inc,
        B,
        G.st === 'valve' ? '車門打開了，乘客正在下車，請大家往前走遠一點。' : '車窗敲開了，乘客一個一個接下來。',
      );
    return;
  }
  G.t += dt;
  while (G.n && G.t >= TAC_BUS_OFF) {
    G.t -= TAC_BUS_OFF;
    G.n--;
    G.out++;
  }
  if (!G.n) {
    radio(inc, '司機', '能走的 ' + G.out + ' 位乘客都下車了。' + (x.vic > 0 ? '車上還有人倒著，走不出來！' : ''));
    tacEvt(inc, B, 'milestone', '乘客下車完成');
  }
}

/** @param {Incident} inc @param {TacticalState} B @param {string} tx */
function tacBusOpened(inc, B, tx) {
  Object.assign(B.busf, { st: 'open', t: 0 });
  radio(inc, '現場', tx);
  tacEvt(inc, B, 'milestone', '公車車門或車窗已打開');
}

/** 「下一步」：車上還有人時先開門 @param {TacticalState} B @returns {TacHow | null} */
function tacBusHow(B) {
  if (!tacBusOn(B) || !B.busf.n) return null;
  const G = B.busf,
    at = { f: 0, c: G.c };
  if (G.st === 'shut')
    return {
      how: '車上還有 ' + G.n + ' 位乘客：到「結構與設施」按「' + (tacBusValve(B) ? '扳緊急開門閥' : '擊破車窗') + '」',
      ...at,
    };
  if (G.st === 'glass' && !tacBusCrew(B))
    return { how: '派一組到' + tacNm(B, 0, G.c) + '，靠近就會擊破車窗接人', ...at };
  return null;
}

/** 結案清單 @param {TacticalState} B @returns {any[]} */
function tacBusItems(B) {
  if (!tacBusOn(B)) return [];
  const G = B.busf,
    h = tacBusHow(B);
  return [
    {
      ok: !G.n,
      tx: G.n ? '車上 ' + G.n + ' 位乘客' : '乘客都下車了',
      how: h ? h.how : G.st === 'open' ? '乘客正在下車，請小組先不要堵在車門' : '正在開門，再幾秒就好',
      f: 0,
      c: G.c,
    },
  ];
}

const TAC_BUS_ST = { shut: '打不開', valve: '正在扳開門閥', glass: '正在擊破車窗', open: '已打開' };
/** @param {any} _inc @param {any} B */
function tacBusHTML(_inc, B) {
  if (!tacBusOn(B)) return '';
  const G = B.busf,
    ok = tacBusValve(B);
  let h =
    '<div class="row"><span>公車車門</span><span>' +
    TAC_BUS_ST[/** @type {'shut'} */ (G.st)] +
    (G.st === 'glass' && !tacBusCrew(B) ? '（等小組靠近）' : '') +
    '</span></div><div class="row"><span>乘客</span><span>' +
    (G.n ? '車上還有 ' + G.n + ' 位' : '下車 ' + G.out + ' 位') +
    '</span></div>';
  if (G.st === 'shut')
    h +=
      '<div class="row"><span>開門</span><span><button data-tbus="valve"' +
      (ok ? ' title="司機請前面的乘客扳車門上方的開門閥，約 5 秒"' : ' disabled title="車頭在燒，開門閥碰不到"') +
      '>扳緊急開門閥</button> <button data-tbus="glass" title="靠近車廂的小組擊破側邊車窗，約 10 秒">擊破車窗</button></span></div>';
  return h;
}

/** 問司機 @param {any} _inc @param {any} B @param {string} k */
function tacBusCiv(_inc, B, k) {
  if (!tacBusOn(B)) return undefined;
  const G = B.busf;
  if (k === 'open') return ['開到一半儀表板全部亮紅燈，後面就開始冒煙。', '我一停車就叫大家往前面走，可是門沒有電。'];
  if (k === 'who') return G.n ? '車上還有 ' + G.n + ' 個人，都擠在前面。' : '我從前面走到後面看過，能走的都下來了。';
  if (k === 'fire') {
    B.ocKnown = 1;
    return G.ev ? '從底盤的電池那邊冒出來的，一直有啪啪的聲音。' : '從最後面的引擎蓋燒起來的。';
  }
  if (k === 'gas') return G.ev ? '電池在底盤跟車頂，總開關我已經拉掉了。' : '燒柴油的，油箱在車身中間右邊。';
  if (k === 'lock') return '車門上面有紅色的緊急開門閥，扳下來就能用手推開。';
  if (k === 'layout') return '前門在車頭，中間還有一個門，座位後面比較高，要爬兩階。';
  return undefined;
}

/** 已經下車的乘客，站在車頭旁邊 @param {any} g @param {any} B @param {number[]} r */
function tacBusPax(g, B, r) {
  const VS = TAC.vs || 8,
    q = Math.max(2.5, VS * 0.24);
  for (let i = 0; i < Math.min(12, B.busf.out); i++) {
    const x = r[0] + r[2] * (0.1 + (0.8 * (i % 6)) / 5),
      y = i < 6 ? r[1] + q * 1.6 : r[1] + r[3] - q * 1.6;
    g.fillStyle = ['#8a6a5a', '#5f7f9a', '#9a8a4f', '#7a5f8a'][i % 4];
    g.beginPath();
    g.ellipse(x, y, q * 1.25, q * 0.8, i, 0, TAU);
    g.fill();
    g.fillStyle = '#2b211b';
    g.beginPath();
    g.arc(x, y, q * 0.6, 0, TAU);
    g.fill();
  }
}

/** 車身：車頂、車窗與下車的乘客 @param {any} g @param {any} _G @param {any} B @param {any} n @param {any} _x @param {any} r @param {string} k @param {any} dark */
function tacBusDraw(g, _G, B, n, _x, r, k, dark) {
  if (!tacBusOn(B)) return false;
  if (k === 'cab') {
    tacLongVeh(
      g,
      B,
      n,
      r,
      3.2,
      '#2f7d6b',
      dark,
      (
        /** @type {number} */ cx,
        /** @type {number} */ cy,
        /** @type {number} */ l,
        /** @type {number} */ w,
        /** @type {boolean} */ left,
      ) => {
        g.fillStyle = '#e9ede8';
        g.fillRect(left ? cx + l * 0.12 : cx, cy + w * 0.16, l * 0.88, w * 0.68);
        g.fillStyle = 'rgba(20,28,34,.85)';
        g.fillRect(left ? cx : cx + l * 0.88, cy + w * 0.08, l * 0.12, w * 0.84);
      },
    );
    tacBusPax(g, B, r);
    return true;
  }
  if (k !== 'busc') return false;
  tacLongVeh(
    g,
    B,
    n,
    r,
    8.6,
    '#2f7d6b',
    dark,
    (/** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ l, /** @type {number} */ w) => {
      g.fillStyle = '#e9ede8';
      g.fillRect(cx, cy + w * 0.16, l, w * 0.68);
      g.fillStyle = 'rgba(20,28,34,.75)';
      for (let i = 0; i < 6; i++)
        for (const yy of [0.02, 0.88]) g.fillRect(cx + l * (0.04 + i * 0.16), cy + w * yy, l * 0.12, w * 0.1);
      g.fillStyle = B.busf.ev ? '#8fb7a8' : '#b9c0bb';
      g.fillRect(cx + l * 0.12, cy + w * 0.3, l * 0.22, w * 0.4);
      g.fillRect(cx + l * 0.6, cy + w * 0.3, l * 0.22, w * 0.4);
    },
  );
  return true;
}

registerTacScenario({
  id: 'busf',
  priority: 82,
  step: tacBusStep,
  readyDone: (/** @type {any} */ B) => !tacBusOn(B) || !B.busf.n,
  civ: tacBusCiv,
  done: (/** @type {any} */ B) => (tacBusOn(B) ? '乘客全部離開公車，火勢撲滅、底盤降溫完成' : ''),
  structHTML: tacBusHTML,
  draw: tacBusDraw,
});
