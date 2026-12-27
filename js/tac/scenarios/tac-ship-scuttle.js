// 船舶火警的沉船戰術：決定不救船之後才有的指令——接上拖船、解纜繩、灌水。先拖離再沉，或直接在船席上沉，由指揮官選
// 纜繩：不解纜就讓船下沉，纜繩會繃緊、斷裂，掃到碼頭邊的人；沒接拖船就解纜，船會自己漂走，水線與舷梯都斷掉
'use strict';

/** 秒數：接拖帶、解纜、拖到外面（貨輪較慢）；灌水量以一條水線全開為 1；漂多久會撞到別的船 */
const SHIP_SK = { hook: 10, cut: 10, back: 0.7, quay: 1.2, rib: 0.5, near: 0.3, hit: 70, get: 10 };
/** @type {Record<string, Record<string, number>>} */
const SHIP_SK_TOW = { fish: { cg: 24, boat: 42 }, cargo: { cg: 45 } };
/** 積水到多少斷一條纜繩（共四條）；到 SHIP_TAUT 開始繃緊 */
const SHIP_SNAP = [0.76, 0.83, 0.9, 0.96];
const SHIP_TAUT = 0.62;
const SHIP_SNAP_P = 0.45; // 斷一條時，碼頭邊有一組被掃到的機率
/** @type {Record<string, string>} */
const SHIP_AT = { off: '港外', way: '航道中', berth: '船席上' };

/** 船離碼頭多遠：0 靠著、1 已經拖到外面 @param {any} B */
const tacShipDist = (B) => (B.ship && B.ship.dist) || 0;
/** 已經離開碼頭，舷梯不能走了 @param {any} B */
const tacShipLoose = (B) => tacShipDist(B) > 0.05;
/** 還在船上的小組（倒地的也算，機器人不算） @param {any} B @returns {any[]} */
const tacShipAboard = (B) => B.sq.filter((/** @type {any} */ q) => tacIn(q) && !q.gone && q.ty !== 'robot');
/** 決定沉船後不再讓人上船；撤離途中有人倒地時例外，救援組還是要進去 @param {any} B */
const tacShipNoBoard = (B) => !!B.ship.sk && (tacShipLoose(B) || !tacShipAboard(B).some((q) => q.down));
/** 機器人還走得下來就先等它 @param {any} B */
const tacShipBotOn = (B) =>
  !tacShipLoose(B) && B.sq.some((/** @type {any} */ q) => q.ty === 'robot' && tacIn(q) && !q.down && !q.gone);
/** 纜繩已經繃緊、還沒解 @param {any} sh */
const tacShipTaut = (sh) => !sh.sunk && !sh.cut && sh.wt >= SHIP_TAUT;
/** 站在碼頭邊、會被斷掉的纜繩掃到的小組 @param {any} B @returns {any[]} */
const tacShipQuayN = (B) =>
  B.sq.filter(
    (/** @type {any} */ q) =>
      q.f < 0 && !q.down && !q.gone && q.side === B.ship.quay && !['robot', 'boat'].includes(q.ty) && q.task !== 'station',
  ); // prettier-ignore

/** 現在能不能改採沉船戰術；不行就回傳原因 @param {any} B */
function tacShipSkWhy(B) {
  if (B.ship.sunk) return '船已經沉了';
  if (!tacShipLit(B)) return '火已經滅了，不需要沉船';
  if (tacShipAboard(B).some((q) => q.down)) return '船上有隊員倒地，先救出來';
  if (
    B.cells.some((/** @type {any} */ x) => x.vic > 0 && x.rep) ||
    (B.civs || []).some((/** @type {any} */ v) => v.atWin && tacCivWait(v))
  )
    return '船上還有人等救援，不能沉船';
  return '';
}
/** 改採沉船戰術：船上的人全部撤下來；auto：off 拖離再沉、berth 就地灌沉，由現場照順序做完 @param {any} inc @param {any} B @param {string} [auto] */
function tacShipSkGo(inc, B, auto) {
  const sh = B.ship,
    w = sh.sk ? '' : tacShipSkWhy(B);
  if (w) {
    msg = w;
    return false;
  }
  if (sh.sk) {
    if (auto) sh.sk.auto = auto;
    return true;
  }
  sh.sk = { t0: S.t, auto: auto || '', fill: 0 };
  sh.seal = null;
  sh.want = 0;
  sh.cg.win = 0;
  if (B.dec && B.dec.id.startsWith('ship')) B.dec = null; // 還沒選的抽水、封艙決策不用再問
  const on = tacShipAboard(B);
  for (const q of B.sq) if (tacIn(q) && !q.down) tacOrder(inc, q, 'exit', -1, 0, 1);
  radio(inc, '指揮官', '改採沉船戰術，不再上船。' + (on.length ? '船上 ' + on.length + ' 組全部撤到碼頭。' : ''));
  tacEvt(inc, B, 'warn', '改採沉船戰術', 1);
  return true;
}
/** 改變主意：還沒解纜才來得及 @param {any} inc @param {any} B */
function tacShipSkStop(inc, B) {
  const sh = B.ship;
  if (!sh.sk || sh.sunk) return false;
  if (sh.cut || sh.cutT > 0) {
    msg = '已經解纜，船不能再靠回來';
    return false;
  }
  sh.sk = null;
  sh.tug = null;
  radio(inc, '指揮官', '取消沉船，繼續滅火。');
  tacEvt(inc, B, 'milestone', '取消沉船戰術');
  return true;
}
/** 能不能請這艘船來拖；不行就回傳原因 @param {any} B @param {string} k cg 巡防艇、boat 救生艇 */
function tacShipTugWhy(B, k) {
  const sh = B.ship;
  if (!sh.sk) return '決定採沉船戰術才需要拖離';
  if (tacShipRaftOn(B)) return '隔壁漁船還綁在外側，先把它拖開';
  if (k === 'cg' && !sh.cg.here) return '海巡巡防艇還沒到';
  if (k === 'boat' && sh.ves !== 'fish') return '救生艇馬力不夠，拖不動貨輪';
  if (k === 'boat' && !tacShipTowBoat(B)) return '現場沒有救生艇';
  return '';
}
/** 接上拖帶；纜繩解開之後才開始往外拖 @param {any} inc @param {any} B @param {string} k @param {number} [quiet] */
function tacShipTug(inc, B, k, quiet) {
  const sh = B.ship,
    w = tacShipTugWhy(B, k);
  if (w || sh.tug || sh.sunk) {
    if (w && !quiet) msg = w;
    return false;
  }
  sh.tug = { by: k, t: SHIP_SK.hook + 25 * tacShipDist(B) }; // 漂得越遠，追上去接拖帶越久
  if (k === 'cg') {
    sh.cg.m = 'hold';
    sh.cg.jet = sh.cg.ask = 0;
  }
  radio(
    inc,
    k === 'cg' ? '海巡' : tacShipTowBoat(B).cs,
    '收到，靠過去接拖帶。' +
      (sh.cut ? '' : '接好之後請碼頭解纜。') +
      (k === 'cg' ? '拖的時候不能射水。' : '馬力小，會拖得比較慢。'),
  );
  return true;
}
/** 解纜繩：沒有拖船接著就會漂走；船上有人就回不了碼頭 @param {any} inc @param {any} B */
function tacShipCut(inc, B) {
  const sh = B.ship;
  if (!sh.sk || sh.sunk || sh.cut || sh.cutT > 0) return false;
  if (tacShipRaftOn(B)) {
    msg = '隔壁漁船還綁在外側，先把它拖開';
    return false;
  }
  sh.cutT = SHIP_SK.cut;
  radio(inc, '現場', '收到，到繫船柱解纜，船頭先解、船艉後解。');
  return true;
}
/** 開始或停止灌水 @param {any} inc @param {any} B @param {number} [quiet] */
function tacShipFillTog(inc, B, quiet) {
  const sh = B.ship,
    k = sh.sk;
  if (!k || sh.sunk) return false;
  if (k.fill) {
    k.fill = 0;
    k.auto = '';
    radio(inc, '指揮官', '停止灌水。');
    return true;
  }
  const on = tacShipAboard(B),
    w = on.length
      ? '船上還有 ' + on.map((q) => q.cs).join('、') + '，人都離船才能灌水'
      : tacShipBotOn(B)
        ? '消防機器人還在船上，等它下來'
        : sh.cut && !(sh.tug && sh.tug.done)
          ? sh.tug
            ? '正在往外拖，拖到定位再灌水'
            : '船還在漂，先接拖帶拖到港外'
          : tacShipPortNeed(B) || (tacShipFill(inc, B) <= 0 ? '沒有水源打得到船：等海巡巡防艇或救生艇過去' : '');
  if (w) {
    if (!quiet) msg = w;
    return false;
  }
  k.fill = 1;
  radio(inc, '指揮官', '人都離船了，開始往船艙灌水，抽水機停下來。');
  tacEvt(inc, B, 'warn', '開始灌水沉船');
  return true;
}
/** 碼頭邊清空：避開斷纜，但水砲射得比較少 @param {any} inc @param {any} B @param {string} [who] */
function tacShipBack(inc, B, who) {
  const sh = B.ship;
  if (sh.sunk || sh.cut) return false;
  sh.back = sh.back ? 0 : 1;
  radio(inc, who || '安全官', sh.back ? '纜繩兩側淨空，碼頭人員退到車輛後面。' : '碼頭人員可以靠近船邊作業。');
  return true;
}
/** 現在每秒灌進船裡的水（幾條水線）：碼頭的水砲、海巡水砲、救生艇的幫浦 @param {any} inc @param {any} B */
function tacShipFill(inc, B) {
  const sh = B.ship;
  let r = 0;
  if (tacShipDist(B) < SHIP_SK.near && waterOK(inc) && B.sq.some((/** @type {any} */ q) => q.ty === 'pump' && !q.gone))
    r += sh.back ? SHIP_SK.back : SHIP_SK.quay;
  if (sh.cg.here && !tacSeaTow(sh)) r += SHIP_CG_WATER.fire;
  else if (tacShipTowBoat(B)) r += SHIP_SK.rib;
  return r;
}
/** 正在灌水沉船 @param {any} sh */
const tacShipFilling = (sh) => !!(sh.sk && sh.sk.fill);

/** 船在水面上移動：拖離或漂走 @param {any} inc @param {any} B @param {number} dt */
function tacShipSail(inc, B, dt) {
  const sh = B.ship,
    g = sh.tug;
  if (g && !g.done && (g.by === 'cg' ? !sh.cg.here : !tacShipTowBoat(B)))
    sh.tug = null; // 拖船離開了
  else if (g && g.t > 0) {
    g.t -= dt;
    if (g.t <= 0)
      radio(inc, g.by === 'cg' ? '海巡' : '救生艇', '拖帶接好了' + (sh.cut ? '，往外拖。' : '，等你們解纜。'));
  }
  if (sh.cutT > 0) {
    sh.cutT -= dt;
    if (sh.cutT <= 0) tacShipCutDone(inc, B);
  }
  if (!sh.cut) return;
  if (g && g.done) return;
  if (sh.tug && g.t <= 0) {
    sh.dist = Math.min(1, tacShipDist(B) + dt / (SHIP_SK_TOW[sh.ves][g.by] * (g.by === 'cg' ? syncMult('cga') : 1)));
    if (sh.dist < 1) return;
    g.done = 1;
    radio(inc, g.by === 'cg' ? '海巡' : '救生艇', '船拖到港外了，拖帶解開，可以灌水。');
    tacEvt(inc, B, 'milestone', '起火船拖離碼頭');
    return;
  }
  // 沒有拖船接著：隨風漂，漂久了撞到別的船
  sh.dist = Math.min(0.6, tacShipDist(B) + dt * 0.008);
  sh.dr = (sh.dr || 0) + dt;
  if (sh.dr > SHIP_SK.hit && !sh.hit) {
    sh.hit = 1;
    radio(inc, '海巡', '起火船漂過去，碰到停在旁邊的船了！快派船接拖帶！');
    tacEvt(inc, B, 'danger', '起火船漂走，撞到停泊的船', 1);
  }
}
/** 纜繩解開的那一刻 @param {any} inc @param {any} B */
function tacShipCutDone(inc, B) {
  const sh = B.ship,
    on = tacShipAboard(B),
    ok = sh.tug && sh.tug.t <= 0;
  sh.cutT = 0;
  sh.cut = 1;
  B.dl = []; // 拉上船的水線都斷開了
  for (const q of on) {
    q.hl = 0;
    if (!q.down) tacOrder(inc, q, 'exit', -1, 0, 1);
  }
  sh.early = on.length;
  radio(inc, '現場', '纜繩都解開了，舷梯收回。' + (ok ? '可以拖了。' : '還沒有船拖著，船開始漂了！'));
  tacEvt(inc, B, ok ? 'milestone' : 'warn', '起火船解纜' + (ok ? '' : '，沒有拖船接著'));
  if (!on.length) return;
  radio(inc, '安全官', '船上還有 ' + on.map((q) => q.cs).join('、') + '！水線斷了、舷梯也沒了，要靠船艇去接！');
  tacEvt(inc, B, 'danger', '解纜時船上還有 ' + on.length + ' 組', 1);
}
/** 船離岸後還在船上的小組：由巡防艇或救生艇一組一組接回來 @param {any} inc @param {any} B @param {number} dt */
function tacShipFetch(inc, B, dt) {
  const sh = B.ship,
    q = tacShipLoose(B) && tacShipAboard(B)[0];
  if (!q || !tacShipBoat(B)) {
    sh.getT = SHIP_SK.get;
    return;
  }
  sh.getT = (sh.getT === undefined ? SHIP_SK.get : sh.getT) - dt;
  if (sh.getT > 0) return;
  sh.getT = SHIP_SK.get;
  if (q.down) {
    B.mayday = Math.max(0, B.mayday - 1);
    q.down = 0;
    q.inj = 1;
  }
  q.f = q.nf = q.tf = -1;
  q.mt = q.hl = q.tc = 0;
  q.side = sh.quay;
  q.prev = q.rl = null;
  if (!q.carry) q.task = 'idle';
  radio(inc, sh.cg.here ? '海巡' : '救生艇', q.cs + '接到艇上了，送回碼頭。');
  tacOutside(inc, B, q);
}
/** 纜繩繃緊與斷裂 @param {any} inc @param {any} B */
function tacShipRope(inc, B) {
  const sh = B.ship,
    n = sh.snp || 0;
  if (!tacShipTaut(sh)) return;
  if (!sh.tautS) {
    sh.tautS = 1;
    radio(inc, '安全官', '船在往下沉，纜繩繃得很緊，斷掉會掃到人！碼頭人員離開繫船柱！');
    tacEvt(inc, B, 'warn', '纜繩繃緊，可能斷裂', 1);
    // 不是玩家親自指揮時，安全官直接把人往後帶
    if (!sh.back && (!tacHistIsPlayerCmd(inc, B) || B.sop === 2)) tacShipBack(inc, B);
  }
  if (n >= SHIP_SNAP.length || sh.wt < SHIP_SNAP[n]) return;
  sh.snp = n + 1;
  sh.snpT = S.t;
  const L = sh.back ? [] : tacShipQuayN(B),
    hit = L.length && rng() < SHIP_SNAP_P ? [pick(L)] : [];
  radio(
    inc,
    '現場',
    '第 ' + sh.snp + ' 條纜繩斷了！' + (hit.length ? hit.map((q) => q.cs).join('、') + '有人被掃到！' : ''),
  );
  tacEvt(inc, B, hit.length ? 'danger' : 'warn', '纜繩斷裂' + (hit.length ? '，' + hit.length + ' 組受傷' : ''), 1);
  for (const q of hit) {
    sh.hurt = (sh.hurt || 0) + 1;
    q.hp = Math.max(0.2, q.hp - 0.35);
    q.inj = 1;
    tacOutside(inc, B, q);
  }
}
/** 照順序往下做：一次一步 @param {any} inc @param {any} B */
function tacShipSkAuto(inc, B) {
  const sh = B.ship,
    k = sh.sk;
  if (!k || !k.auto || k.fill || tacShipAboard(B).length || tacShipBotOn(B)) return;
  const p = sh.port || {};
  if (k.auto === 'berth') {
    if (p.berth === 0 && !(p.t > 0)) {
      k.auto = 'off'; // 港務不同意，改成拖離
      return;
    }
    if (p.berth !== 1) {
      tacShipPortAsk(inc, B, 'berth');
      return;
    }
    tacShipBoomGo(inc, B, 1);
    if (!sh.boom || !sh.boom.on) return;
    if (!sh.back) tacShipBack(inc, B);
    tacShipFillTog(inc, B, 1);
    return;
  }
  if (p.off !== 1) tacShipPortAsk(inc, B, 'off'); // 等答覆的時候先接拖帶、解纜
  if (tacShipRaftOn(B)) {
    if (!sh.nb.by && !tacShipTow(inc, B, 'cg', 1)) tacShipTow(inc, B, 'boat', 1);
  } else if (!sh.tug) {
    if (!tacShipTug(inc, B, 'cg', 1) && !inc.cga) tacShipTug(inc, B, 'boat', 1);
  } else if (!sh.cut && !(sh.cutT > 0)) {
    if (sh.tug.t <= 0) tacShipCut(inc, B);
  } else if (sh.tug.done) {
    tacShipBoomGo(inc, B, 1);
    if (sh.boom && sh.boom.on) tacShipFillTog(inc, B, 1);
  }
}
/** 親自指揮時：船大半燒掉、火還很大、人都有下落，問一次要不要放棄救船 @param {any} inc @param {any} B */
function tacShipSkAsk(inc, B) {
  if (B.ship.sk || tacShipDmg(B) < SHIP_SEVERE || tacShipLow(B) + tacShipUp(B) < 4) return;
  if (!tacShipCount(B) || tacShipSkWhy(B)) return;
  tacDecide(
    inc,
    B,
    'shipsk',
    '船已經燒掉約 ' + Math.round(tacShipDmg(B) * 100) + '%，還要救船嗎？',
    '船員都有下落了，火還很大。主動灌沉是最後手段：火會滅，但船沒了，還要港務同意、防油污。',
    [
      ['繼續滅火', '保住船體；人力和氣瓶要撐得住'],
      [
        '拖離碼頭再沉',
        '人員離船、接拖帶、解纜，拖到港外、圍好攔油索再灌水；港務多半會同意',
        (/** @type {any} */ a, /** @type {any} */ b) => tacShipSkGo(a, b, 'off'),
      ],
      [
        '在船席上灌沉',
        '船傾到拖不出去時港務才會准；不准就改拖離。纜繩會繃斷，碼頭要淨空',
        (/** @type {any} */ a, /** @type {any} */ b) => tacShipSkGo(a, b, 'berth'),
      ],
    ],
    0,
  );
}
/** 每幀 @param {any} inc @param {any} B @param {number} dt */
function tacShipSkStep(inc, B, dt) {
  const sh = B.ship;
  tacShipRope(inc, B);
  tacShipSkAsk(inc, B);
  tacShipPortStep(inc, B, dt);
  if (!sh.sk) return;
  // 還沒上船的不再上去；沒跟上命令的再叫一次
  for (const q of tacShipNoBoard(B) ? B.sq : [])
    if (q.f < 0 && q.tf >= 0) {
      q.task = 'idle';
      q.tf = -1;
      q.tc = 0;
      q.prev = q.rl = null;
    } else if (tacIn(q) && !q.down && q.task !== 'exit' && !q.carry) tacOrder(inc, q, 'exit', -1, 0, 1);
  // 船離岸後，碼頭上的雲梯與水砲都打不到了
  if (tacShipLoose(B))
    for (const q of B.sq)
      if (q.f < 0 && (q.line || ['sky', 'cover', 'trans'].includes(q.task))) {
        q.task = 'idle';
        q.line = 0;
      }
  tacShipSkAuto(inc, B);
  tacShipSail(inc, B, dt);
  tacShipFetch(inc, B, dt);
}
/** 沉在哪裡 @param {any} B */
const tacShipAt = (B) => (tacShipDist(B) >= 1 ? 'off' : tacShipLoose(B) ? 'way' : 'berth');

/** 就定位之後還差哪一步 @param {any} B @param {string} s */
function tacShipSkReady(B, s) {
  const sh = B.ship,
    w = tacShipPortNeed(B);
  if (w) return s + (sh.port && sh.port.t > 0 ? '等港務單位答覆' : '到側欄請港務單位同意');
  if (!sh.boom) return s + '到側欄按「佈攔油索」，再灌水';
  return s + (sh.boom.on ? '到側欄按「開始灌水」' : '等攔油索圍好再灌水');
}
/** 「下一步」 @param {any} B */
function tacShipSkHow(B) {
  const sh = B.ship,
    on = tacShipAboard(B).length,
    s = (/** @type {string} */ how) => ({ how });
  if (on)
    return s(
      tacShipLoose(B)
        ? '船已經離岸，船上還有 ' +
            on +
            ' 組：等巡防艇或救生艇接回來' +
            (tacShipBoat(B) ? '' : '，現場還沒有船，先叫船')
        : '沉船戰術：等船上 ' + on + ' 組全部撤到碼頭',
    );
  if (sh.sk.fill) return s('正在灌水，等船沉下去；碼頭人員離纜繩遠一點');
  if (sh.cut) return s(sh.tug ? (sh.tug.done ? tacShipSkReady(B, '船到港外了：') : '正在往外拖，拖到定位再灌水') : '船在漂：馬上請海巡或救生艇接拖帶'); // prettier-ignore
  if (sh.cutT > 0) return s('正在解纜');
  if (sh.tug) return s(sh.tug.t > 0 ? '等拖帶接好再解纜' : '拖帶接好了：到側欄按「解纜繩」');
  if (sh.port && sh.port.berth === 1) return s(tacShipSkReady(B, '港務同意沉在船席上：'));
  return s('沉船戰術：到側欄請港務同意沉在港外、接拖船，再解纜繩拖離');
}
/** 幕僚建議 @param {any} inc @param {any} B @param {(p: number, s: string) => void} add */
function tacShipSkHints(inc, B, add) {
  const sh = B.ship;
  if (tacShipTaut(sh) && !sh.back) add(0, '纜繩繃得很緊，斷掉會掃到碼頭上的人：到側欄按「碼頭淨空」。');
  if (!sh.sk) {
    if (tacShipDmg(B) >= SHIP_SEVERE && tacShipUp(B) > 1.5 && tacShipCount(B) && !tacShipSkWhy(B))
      add(2, '船已經燒掉大半、人都有下落：真的壓不住時，最後手段是沉船戰術，先拖離碼頭再沉。');
    return;
  }
  if (sh.cut && !sh.tug) add(0, '起火船沒有人拖，正在港內漂：馬上接拖帶，不然會撞到別的船。');
  if (sh.sk.fill && !sh.boom) add(0, '船快沉了還沒佈攔油索：先圍起來，不然油會散到港區。');
  if (!inc.cga) add(1, '沉船要有船在旁邊：先通報海巡署（118），貨輪只有巡防艇拖得動。');
  if (!tacShipCount(B)) add(0, '還有船員找不到：沉船前先確認，灌水之後就救不了。');
  if (!sh.cut && !sh.sk.fill && tacShipDmg(B) < SHIP_SEVERE)
    add(1, '船只燒掉約 ' + Math.round(tacShipDmg(B) * 100) + '%，還救得回來；沉掉的話船主可能會陳情。');
}
/** 側欄的按鈕；w 是不能按的原因 @param {string} v @param {string} n @param {string} t @param {string} [w] @param {any} [on] */
const tacShipSkBtn = (v, n, t, w = '', on = 0) =>
  '<button data-tshsk="' + v + '"' + (on ? ' class="on"' : '') + (w ? ' disabled' : '') + ' title="' + (w || t) + '">' + n + '</button>'; // prettier-ignore
/** 側欄：平常只有一個按鈕，決定沉船後才出現解纜等指令 @param {any} inc @param {any} B */
function tacShipSkHTML(inc, B) {
  const sh = B.ship,
    k = sh.sk,
    btn = tacShipSkBtn,
    back = sh.cut ? '' : btn('back', '碼頭淨空', '碼頭人員離開纜繩，避免斷纜受傷；從碼頭灌的水會變少', '', sh.back);
  if (!k) {
    const w = tacShipSkWhy(B);
    if (!tacShipLit(B)) return '';
    return (
      '<div class="row"><span class="sub">' +
      (w || '最後手段：抽水、封艙都試過，船還是救不回來才用') +
      '</span>' +
      btn('go', '改採沉船戰術', '放棄船體。船上人員全部撤離，港務同意、佈好攔油索後，拖到港外灌沉', w) +
      '</div>' +
      (tacShipTaut(sh) ? '<div class="tords">' + back + '</div>' : '') +
      (sh.wt >= 0.35 || sh.boom ? tacShipPortHTML(inc, B, btn) : '')
    );
  }
  const on = tacShipAboard(B).length,
    g = sh.tug,
    col = (/** @type {string} */ c, /** @type {string} */ t) => '<b style="color:var(--' + c + ')">' + t + '</b>',
    rope = sh.cut
      ? col(g ? 'grn' : 'red', '已解開')
      : sh.cutT > 0
        ? '解纜中，' + tacRS(sh.cutT)
        : sh.snp
          ? col('red', '斷了 ' + sh.snp + ' 條')
          : tacShipTaut(sh)
            ? col('red', '繃緊')
            : '綁在碼頭',
    tow = !g
      ? sh.cut
        ? col('red', '沒有拖船，正在漂')
        : '還沒接'
      : g.done
        ? col('grn', '已拖到港外')
        : g.t > 0
          ? '接拖帶中，' + tacRS(g.t)
          : sh.cut
            ? '往外拖 ' + Math.round(tacShipDist(B) * 100) + '%'
            : col('grn', '接好了，等解纜');
  let h =
    '<div class="row"><b style="color:var(--amb)">沉船戰術</b><span class="sub">' +
    (on ? col('red', '船上還有 ' + on + ' 組') : '人員都離船了') +
    '</span></div><div class="row"><span>纜繩</span><span>' +
    rope +
    '</span></div><div class="row"><span>' +
    (g ? SHIP_TOW[/** @type {'cg' | 'boat'} */ (g.by)].n : '拖船') +
    '</span><span>' +
    tow +
    '</span></div><div class="tords">';
  if (!g) {
    h += btn('cg', '請海巡拖', '接好拖帶再解纜；拖的時候巡防艇不能射水', tacShipTugWhy(B, 'cg'));
    if (tacShipTowBoat(B)) h += btn('boat', '派救生艇拖', '馬力小，只拖得動漁船', tacShipTugWhy(B, 'boat'));
  }
  if (!sh.cut && !(sh.cutT > 0))
    h += btn(
      'cut',
      '解纜繩',
      (on ? '船上還有人，解了就回不了碼頭！' : '') +
        (g && g.t <= 0 ? '拖帶接好了，可以解' : '還沒有船拖著，解了會漂走'),
      tacShipRaftOn(B) ? '隔壁漁船還綁在外側，先把它拖開' : '',
    );
  h +=
    btn('fill', k.fill ? '停止灌水' : '開始灌水', sh.cut ? '往船艙灌水讓船沉下去' : '不解纜就灌：纜繩會繃斷，船沉在船席上', k.fill ? '' : on ? '人都離船才能灌水' : tacShipPortNeed(B), k.fill) +
    back; // prettier-ignore
  if (!k.fill)
    h += btn(
      'auto',
      '照順序拖離再沉',
      '現場自己請港務同意、接拖帶、解纜、拖離、佈攔油索、灌水',
      '',
      k.auto === 'off' ? 1 : 0,
    );
  if (!sh.cut && !(sh.cutT > 0)) h += btn('stop', '取消沉船', '繼續滅火');
  return h + '</div>' + tacShipPortHTML(inc, B, btn);
}
/** 側欄按鈕 @param {string} v @param {any} inc @param {any} B */
function tacShipSkClick(v, inc, B) {
  if (v === 'go') tacShipSkGo(inc, B);
  else if (v === 'stop') tacShipSkStop(inc, B);
  else if (v === 'cut') tacShipCut(inc, B);
  else if (v === 'fill') tacShipFillTog(inc, B);
  else if (v === 'boom') tacShipBoomGo(inc, B);
  else if (v.startsWith('perm:')) tacShipPortAsk(inc, B, v.slice(5));
  else if (v === 'back') tacShipBack(inc, B, '現場');
  else if (v === 'auto') {
    if (B.ship.sk) B.ship.sk.auto = B.ship.sk.auto ? '' : 'off';
  } else tacShipTug(inc, B, v);
}
/** 評等：決定沉船時看時機、沉在哪裡、有沒有人受傷 @param {any} B @param {Record<string, number>} sc @param {string[]} notes */
function tacShipSkGrade(B, sc, notes) {
  const sh = B.ship,
    pct = Math.round((sh.dmg || 0) * 100);
  const cut = (/** @type {string} */ k, /** @type {number} */ n, /** @type {string} */ s) => {
    sc[k] = Math.max(0, sc[k] - n);
    notes.push(s);
  };
  if (sh.sunk && sh.sk) {
    if (sh.dmg < SHIP_SEVERE) cut('loss', 35, '船只燒掉約 ' + pct + '% 就決定沉船：還救得回來，先試抽水、封艙或 CO₂');
    if (sh.at === 'off') cut('loss', 3, '先解纜拖到港外再沉船，碼頭和航道都沒有受影響');
    else if (sh.at === 'way') cut('loss', 16, '船沉在航道中，港口要封閉打撈：拖到定位再灌水');
    else cut('loss', 14, '船沉在船席上，碼頭要封閉打撈：有船可以拖的話，先解纜拖離再沉');
  }
  tacShipOilGrade(B, sc, notes);
  if (sh.hurt)
    cut('safe', Math.min(40, sh.hurt * 14), '纜繩斷裂掃傷 ' + sh.hurt + ' 組：船往下沉時先把碼頭淨空，或先解纜');
  if (sh.early)
    cut('safe', Math.min(30, sh.early * 10), '船上還有 ' + sh.early + ' 組就解纜，水線和舷梯都斷了：人都到碼頭再解');
  if (sh.hit) cut('loss', 12, '沒接拖船就解纜，起火船漂去撞到停泊的船：先接好拖帶');
}

/** 畫一條纜繩：綁著、繃緊、斷掉或解開 @param {CanvasRenderingContext2D} g @param {any} sh @param {number[]} p 船上 @param {number[]} e 繫船柱 @param {number} i 第幾條 @param {number} k @param {number} T */
function tacShipRopeDraw(g, sh, p, e, i, k, T) {
  g.strokeStyle = '#cbbf9a';
  g.lineWidth = 1.6 * k;
  g.beginPath();
  if (sh.cut || i < (sh.snp || 0) || sh.sunk) {
    if (sh.cut) {
      // 解下來的纜繩盤在繫船柱旁
      for (const r of [5, 7.5, 10]) {
        g.moveTo(e[0] + r * k, e[1]);
        g.arc(e[0], e[1], r * k, 0, TAU);
      }
    } else {
      const a = Math.atan2(p[1] - e[1], p[0] - e[0]) + (i % 2 ? 1 : -1) * 1.5,
        w = 26 * k * Math.min(1, (S.t - (sh.snpT || 0)) * 2 + 0.4);
      g.moveTo(e[0], e[1]);
      g.quadraticCurveTo(e[0] + Math.cos(a) * w * 0.6 - 6 * k, e[1] + Math.sin(a) * w * 0.6, e[0] + Math.cos(a) * w, e[1] + Math.sin(a) * w); // prettier-ignore
    }
    g.stroke();
    return;
  }
  const taut = tacShipTaut(sh),
    j = taut ? Math.sin(T * 38 + i * 2) * 1.1 : 0;
  if (taut) {
    g.strokeStyle = '#ff9a6a';
    g.lineWidth = 2.1 * k;
  }
  g.moveTo(p[0], p[1]);
  g.quadraticCurveTo((p[0] + e[0]) / 2 + j, (p[1] + e[1]) / 2 + (taut ? j : 4), e[0], e[1]);
  g.stroke();
}
/** 拖纜：船頭或船側拉到拖船 @param {CanvasRenderingContext2D} g @param {any} G @param {any} B */
function tacShipTugDraw(g, G, B) {
  const sh = B.ship,
    t = sh.tug;
  if (!t || t.done || t.t > 0 || sh.sunk) return;
  const P = tacSeaPose(G, B),
    A = t.by === 'cg' ? tacSeaBoatAt(G, B) : null,
    b = A ? [A.x, A.y] : tacRibAt(G, B),
    u = t.by === 'cg' ? (sh.cg.u || 0) * 0.84 : (sh.rib || { u: 0 }).u;
  g.strokeStyle = '#f0e2b0';
  g.lineWidth = 2;
  g.beginPath();
  for (const d of [-0.16, 0.16]) {
    const a = tacSeaPt(P, Math.max(-0.95, Math.min(0.95, u + d)), 2);
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
  }
  g.stroke();
}
/** 沉船戰術：碼頭上的水砲往船艙灌水；淨空時從車輛後面打 @param {CanvasRenderingContext2D} g @param {any} G @param {any} B @param {number} T */
function tacShipQuayJet(g, G, B, T) {
  const sh = B.ship;
  if (!tacShipFilling(sh) || tacShipDist(B) >= SHIP_SK.near) return;
  const Q = tacQuayG(G),
    v = TAC_SDV[/** @type {'n' | 'e' | 's' | 'w'} */ (sh.quay)],
    k = G.mob ? 0.6 : 1,
    d = (sh.back ? 62 : 30) * k;
  for (const u of sh.back ? [0.28] : [-0.12, 0.3]) {
    // 岸緣外 d 處打到船身內側
    const x = Q.bx + Q.bw * (v[0] ? (v[0] < 0 ? 0 : 1) : 0.5 + u),
      y = Q.by + Q.bh * (v[1] ? (v[1] < 0 ? 0 : 1) : 0.5 + u),
      w = v[0] ? Q.bw : Q.bh;
    tacSeaJet(g, [x + v[0] * d, y + v[1] * d], [x - v[0] * w * 0.3, y - v[1] * w * 0.3], T + u, 5 * k);
  }
}
