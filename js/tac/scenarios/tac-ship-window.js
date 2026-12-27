// 船舶火警的射水空檔：船上剛好沒有消防員、上層還在燒時，跟海巡講好先對火射水一陣，停水後才讓人上船
'use strict';

/** 空檔的條件與長度：外海側上層火勢多大才值得問（船上還有一組時要更大）、沒人在船上要持續多久、火壓到多小就停、水載到多少就停、最長多久（秒） */
const SHIP_WIN = { up: 1.2, one: 2.4, idle: 12, low: 0.35, wt: 0.55, max: 150, gap: 120, n: 2 };

/** 海上打得到的火：主甲板以上、靠外海側的艙間與通道 @param {any} B */
function tacShipSeaUp(B) {
  let h = 0;
  for (const n of B.L.N)
    if (n.edge.includes(B.ship.sea) || n.ty === 'hall') for (let f = B.bf; f < B.F; f++) h += tacCel(B, f, n.c).h;
  return h;
}
/** 在船上，或正要上去的小組 @param {any} B */
const tacShipGoing = (B) =>
  B.sq.filter((/** @type {any} */ q) => q.ty !== 'robot' && !q.down && (tacIn(q) || q.tf >= 0));
/** 現在適不適合請海巡對火射水：船上沒人（或只剩一組在撐、其他都在休息）、點名都到齊、主甲板以上沒有還沒查的指稱位置、水載還輕、巡防艇有空 @param {any} inc @param {any} B */
function tacShipWinOk(inc, B) {
  const sh = B.ship,
    c = sh.cg,
    on = tacShipGoing(B);
  return (
    c.here &&
    c.m !== 'fire' &&
    !(sh.nb && sh.nb.by === 'cg' && !sh.nb.gone) &&
    sh.wt < 0.4 &&
    tacShipSeaUp(B) > (on.length ? SHIP_WIN.one : SHIP_WIN.up) &&
    (!on.length || (on.length === 1 && !on[0].carry && tacNoFresh(inc, B))) &&
    tacShipCount(B) &&
    !B.cells.some((/** @type {any} */ x) => x.f >= B.bf && x.rep && (x.vic > 0 || x.srch < 1))
  );
}
/** 開始空檔：船上的人先撤下來，海巡才對火射水；自動編組先不上船 @param {any} inc @param {any} B */
function tacShipWinGo(inc, B) {
  const c = B.ship.cg,
    on = tacShipGoing(B);
  c.win = S.t;
  c.winW = on.length ? 1 : 0;
  for (const q of on) tacOrder(inc, q, 'exit', -1, 0, 1);
  if (c.winW) radio(inc, '指揮官', '船上的小組先下來，人都到碼頭，海巡再開水。');
  else tacShipCgSet(inc, B, 'fire', 'ply');
}
/** 「下一步」：射水空檔、封艙悶熄的時候先等，不要叫人往裡面送 @param {any} B */
function tacShipHow(B) {
  const sh = B.ship;
  if (!sh || sh.sunk) return null;
  if (sh.sk) return tacShipSkHow(B);
  if (sh.cg.win)
    return {
      how: sh.cg.winW ? '等船上的小組下來，海巡再對火射水' : '海巡正在對火射水：碼頭上的人退後，等停水再派人上船',
    };
  if (sh.seal && sh.seal.on && !B.cells.some((/** @type {any} */ x) => x.f >= B.bf && x.h > 0.1))
    return { how: '機艙封艙灌泡沫中，等它悶熄再派人下去檢查，先不要開艙門' };
  // 太斜了沒有人能上船：再叫人入室攻擊也派不動，先把水抽掉
  if (tacShipList(sh) >= SHIP_NOGO)
    return {
      how:
        '船身傾斜 ' +
        tacShipList(sh) +
        ' 度，現在不能派人上船：' +
        (sh.pump.fd
          ? '水正在抽，先少射水，等傾斜低於 ' + SHIP_NOGO + ' 度再派人上去'
          : '到側欄按「架設移動式幫浦」抽水'),
    };
  return null;
}
/** 每幀：該問就問；射水中看火勢與水載，差不多了就停 @param {any} inc @param {any} B @param {number} dt */
function tacShipWin(inc, B, dt) {
  const sh = B.ship,
    c = sh.cg;
  if (c.win && c.winW) {
    if (tacShipOn(B)) return;
    c.winW = 0;
    c.win = S.t;
    tacShipCgSet(inc, B, 'fire', 'ply');
    return;
  }
  if (c.win) {
    const wet = sh.wt > SHIP_WIN.wt,
      up = tacShipOn(B) > 0 && syncVal('cga') >= 40; // 默契夠的艇長看到有人上船會先停
    if (!wet && !up && tacShipSeaUp(B) > SHIP_WIN.low && S.t - c.win < SHIP_WIN.max) return;
    tacShipCgSet(inc, B, 'cool', 'ply');
    c.winE = S.t;
    radio(
      inc,
      '海巡',
      up
        ? '看到有人上船了，我們先停水，改成冷卻船殼。'
        : (wet ? '船吃水越來越深，' : '外海側的火壓下來了，') + '我們停水了，你們可以上船。',
    );
    return;
  }
  const on = tacShipGoing(B).length;
  c.winT = tacShipWinOk(inc, B) ? (c.winT || 0) + dt : 0;
  if (c.winT < SHIP_WIN.idle || (c.winN || 0) >= SHIP_WIN.n || S.t - (c.winE || -1e9) < SHIP_WIN.gap) return;
  if (B.decd) B.decd.shipwin = 0; // 隔一陣子可以再問一次
  if (
    !tacDecide(
      inc,
      B,
      'shipwin',
      on ? '船上只剩一組在撐，要不要請海巡對火射水？' : '船上沒有人，要不要請海巡對火射水？',
      '外海側的上層還在燒，' + (on ? '其他小組都在休息或換瓶。' : '這段時間沒有小組能上船。'),
      [
        [
          on ? '先撤下來，請海巡對火射水' : '對火射水，停水後再上船',
          '壓外海側的火；水留在船上，吃水太深或火變小就停',
          tacShipWinGo,
        ],
        ['維持現在的方式', '由小組輪流上去打，人手不夠時火會繼續往上燒'],
      ],
      0,
    )
  )
    return;
  c.winT = 0;
  c.winE = S.t;
  c.winN = (c.winN || 0) + 1;
}
