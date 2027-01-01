// 船舶火警每幀更新：鋼板導熱、船內積水與傾斜、抽水、沉船，以及結案時船主的反應
'use strict';

/** 抽水幫浦：fd 消防的移動式幫浦、cg 海巡艇上的抽水機；架好後每部抵掉幾條水線 */
const SHIP_PUMP = { fd: { n: '移動式幫浦', t: 30, q: 0.6 }, cg: { n: '海巡抽水機', t: 22, q: 0.7 } };
/** 水載警示：到了就回報一次 @type {Array<[number, string]>} */
const SHIP_WARN = [
  [0.25, '船艙開始積水，要記得抽水，能用水霧或泡沫就不要一直灌水柱。'],
  [0.45, '船身明顯傾斜，減少射水、趕快抽水！'],
  [0.7, '傾斜太大，船上的人先下來！再灌下去會沉。'],
  [0.88, '快沉了！所有人離船、停止射水！'],
];

/** 這條水線有多少水留在船上（以一條線全開為 1）：泡沫與水霧少；打在上層甲板重心高，更容易傾 @param {any} inc @param {any} B @param {any} q */
function tacShipLoad(inc, B, q) {
  const op = wagOpen(q, B),
    x = op > 0 ? tacJetCell(B, q) : null;
  if (!x || (x.k === 'deck' && q.f < 0)) return 0;
  const fm = tacFoamK(B, q, x);
  return op * (fm ? 0.35 : tacNzOf(inc, B, q) === 'fog' ? 0.7 : 1) * (x.f > B.bf ? 1.2 : 1);
}
/** 開始架設抽水 @param {any} inc @param {any} B @param {string} k */
function tacShipPump(inc, B, k) {
  const sh = B.ship;
  if (sh.sunk || sh.sk || sh.pump[k] || (k === 'cg' && !sh.cg.here)) return false;
  sh.pump[k] = { t: SHIP_PUMP[k].t, on: 0 };
  radio(
    inc,
    k === 'cg' ? '海巡' : '機關員',
    k === 'cg' ? '收到，巡防艇靠過去放抽水機。' : '架設移動式幫浦抽水，水帶放進機艙，排回海裡。',
  );
  return true;
}
/** 親自指揮時：船歪了，海巡還在對火射水或還有幫浦沒架，問一次怎麼處理 @param {any} inc @param {any} B */
function tacShipTiltAsk(inc, B) {
  const sh = B.ship,
    on = tacShipOn(B),
    jet = sh.cg.here && sh.cg.m === 'fire',
    K = ['fd', 'cg'].filter((k) => !sh.pump[k] && (k === 'fd' || sh.cg.here));
  if ((!K.length && !jet) || sh.wt > 0.9) return;
  const pump = (/** @type {any} */ a, /** @type {any} */ b) => K.forEach((k) => tacShipPump(a, b, k)),
    nm = K.map((k) => SHIP_PUMP[k].n).join('、'),
    /** @type {any[][]} */
    opts = [];
  if (jet)
    opts.push([
      '請海巡停水，改冷卻船殼',
      '灌進船裡的水大半是海巡打的' + (nm ? '；同時架' + nm : ''),
      (/** @type {any} */ a, /** @type {any} */ b) => {
        pump(a, b);
        tacShipCgSet(a, b, 'cool', 'ply');
      },
    ]);
  else opts.push([nm + '抽水', '邊打邊抽，約 ' + tacRF(SHIP_PUMP[K[0]].t) + '後開始退水', pump]);
  if (on)
    opts.push([
      jet ? '全部停水，人先下船' : '抽水，人先全部下船',
      '停止射水、撤到碼頭，水退了再上去；火會再變大',
      (/** @type {any} */ a, /** @type {any} */ b) => {
        pump(a, b);
        if (jet) tacShipCgSet(a, b, 'cool', 'ply');
        for (const q of b.sq) if (tacIn(q) && !q.down && q.ty !== 'robot' && !q.carry) tacOrder(a, q, 'exit', -1, 0, 1);
      },
    ]);
  opts.push(['先不管，繼續打火', '再灌下去會沉']);
  tacDecide(
    inc,
    B,
    'shiptilt',
    '船身傾斜 ' + tacShipList(sh) + ' 度，怎麼辦？',
    '射進船裡的水排不掉，' + (on ? '船上還有 ' + on + ' 組。' : '船上沒有消防員。'),
    opts,
    0,
  );
}
/** 水載與傾斜 @param {any} inc @param {any} B @param {number} dt */
function tacShipWater(inc, B, dt) {
  const sh = B.ship;
  let ln = 0;
  if (waterOK(inc)) for (const q of B.sq) ln += tacShipLoad(inc, B, q);
  if (sh.seal && sh.seal.on) ln += SHIP_SEAL.ln;
  if (sh.ck && sh.ck.h) ln += SHIP_COOL.ln * sh.ck.h; // 冷卻船殼的水大多流回海裡
  if (sh.cg.here) ln += SHIP_CG_WATER[sh.cg.m] * (sh.cg.jet || 0);
  let out = 0;
  for (const k in sh.pump) {
    const p = sh.pump[k];
    if (p.t > 0) {
      p.t -= dt;
      if (p.t <= 0) {
        p.on = 1;
        radio(inc, k === 'cg' ? '海巡' : '機關員', SHIP_PUMP[k].n + '開始抽水。');
      }
    }
    if (p.on) out += SHIP_PUMP[k].q;
  }
  if (tacShipFilling(sh)) {
    ln = tacShipFill(inc, B); // 沉船戰術：全力灌水，抽水機停下來
    out = 0;
  }
  sh.ln = ln;
  sh.out = out;
  sh.wt = Math.max(0, sh.wt + ((ln - out) * dt) / sh.cap);
  sh.peakW = Math.max(sh.peakW || 0, sh.wt);
  const w = SHIP_WARN[sh.warn];
  if (w && sh.wt >= w[0]) {
    sh.warn++;
    radio(
      inc,
      '安全官',
      '船身傾斜 ' + tacShipList(sh) + ' 度。' + (tacShipFilling(sh) ? '船在往下沉，所有人離船邊遠一點。' : w[1]),
    );
    tacEvt(inc, B, sh.warn > 2 ? 'danger' : 'warn', '船身傾斜 ' + tacShipList(sh) + ' 度', sh.warn > 1 ? 1 : 0);
  }
  // 抽水屬於後勤：SOP 只管安全後勤時也自動架；完全自己指揮的，歪了就問一次
  if (sh.wt > 0.12 && !sh.sk && !sh.pump.fd && B.sop === 2) tacShipPump(inc, B, 'fd');
  if (sh.wt > 0.42 && !sh.sk) tacShipTiltAsk(inc, B);
  if (sh.warn && sh.wt < SHIP_WARN[sh.warn - 1][0] - 0.12) sh.warn--;
  if (sh.wt >= 1) tacShipSink(inc, B);
}
/** 鋼板導熱：下層的火把上一層同位置燒起來；冷卻船殼時慢很多 @param {any} B @param {number} dt */
function tacShipHeat(B, dt) {
  const c = B.ship.cg,
    k = 0.0035 * (c.here && c.m === 'cool' && c.tgt === undefined ? 0.45 : 1) * tacShipCoolHeat(B);
  for (const x of B.cells) {
    if (x.f >= B.F - 1 || x.h < 0.35) continue;
    const y = tacCel(B, x.f + 1, x.c);
    if (y.fu > 0 && y.ty === 'room' && y.k !== 'deck') y.h = Math.min(1, Math.max(y.h, 0.01) + dt * k * (x.h - 0.35));
  }
}

/** 附近有船可以馬上撈人：巡防艇或消防救生艇 @param {any} B */
const tacShipBoat = (B) => !!B.ship.cg.here || B.sq.some((q) => q.ty === 'boat' && !q.down);
/** 沉船：火滅了，還在船上的人落水 @param {any} inc @param {any} B */
function tacShipSink(inc, B) {
  const sh = B.ship,
    boat = tacShipBoat(B),
    on = B.sq.filter((q) => q.f >= 0 && !q.gone);
  sh.dmg = tacShipDmg(B);
  sh.sunk = 1;
  sh.sunkT = S.t;
  sh.at = tacShipAt(B);
  sh.cg.m = 'hold';
  sh.seal = null;
  sh.want = 0;
  if (B.dec && B.dec.id.startsWith('ship')) B.dec = null; // 船沉了，還沒選的決策不用再問
  sh.fell = on.filter((q) => q.ty !== 'robot').length;
  B.fd = new Map(); // 艙門都在水下了
  B.lk.clear();
  B.dl = []; // 船上的水線跟著沉了，不必再回去收
  for (const q of on) q.hl = 0;
  let vic = 0,
    sv = 0;
  for (const x of B.cells) {
    const n = x.vic + (x.hid || 0);
    x.vic = x.hid = x.h = x.gh = x.s = x.fl = x.emb = 0;
    x.srch = 1;
    x.sl = 2;
    x.s2 = 1;
    for (let i = 0; i < n; i++) {
      vic++;
      if (rng() < (boat ? 0.5 : 0.12)) {
        sv++;
        tacPatient(inc, B, 0.32, boat && sh.cg.here ? '海巡' : '救生艇');
      }
    }
  }
  radio(
    inc,
    '現場',
    SHIP_NM[sh.ves] +
      (sh.sk ? '沉下去了，火滅了。位置在' + SHIP_AT[sh.at] + '。' : '沉了！') +
      (on.length
        ? '船上還有 ' + on.map((q) => q.cs).join('、') + '，' + (boat ? '小艇下去撈人！' : '現場沒有船可以馬上撈人！')
        : '消防人員都已經離船。'),
  );
  tacEvt(
    inc,
    B,
    'collapse',
    '船沉沒' + (sh.sk ? '在' + SHIP_AT[sh.at] : '') + (on.length ? '，' + on.length + ' 組人員落水' : ''),
    1,
    [B.bf, B.L.ent[sh.quay]],
  );
  if (vic) {
    const d = vic - sv;
    if (d) {
      B.lost += d;
      repLose(3 * d, '受困者罹難', inc);
    }
    radio(inc, '現場', '船上沒出來的 ' + vic + ' 名船員，救起 ' + sv + ' 名' + (d ? '，' + d + ' 名罹難' : '') + '。');
  }
  for (const q of on) {
    if (q.ty === 'robot') {
      q.gone = 1;
      continue;
    }
    if (q.carry) {
      // 正在搬的傷者跟著落水
      const n = q.carry;
      q.carry = q.escort = q.cbed = 0;
      for (let i = 0; i < n; i++) tacPatient(inc, B, boat ? 0.4 : 0.25, q.cs);
    }
    const bad = q.down ? (boat ? 0.35 : 0.8) : boat ? 0.02 : 0.2;
    if (rng() < bad) {
      if (!q.down) tacDown(inc, B, q, '隨船沉沒');
      q.hp = 0;
      continue;
    }
    if (q.down) B.mayday = Math.max(0, B.mayday - 1);
    q.down = 0;
    q.inj = 1;
    q.hp = Math.max(0.2, q.hp - (boat ? 0.35 : 0.6));
    q.f = q.nf = -1;
    q.mt = 0;
    q.side = sh.quay;
    q.prev = null;
    q.task = 'idle';
    radio(inc, q.cs, '落水的人都拉上來了，有人嗆水、撞傷，要送醫。');
    tacOutside(inc, B, q);
  }
}

/** 救出外籍船員時的對話：不會中文時用喊話卡或比手勢 @param {any} inc @param {any} B */
function tacShipCrew(inc, B) {
  const sh = B.ship,
    n = B.resc || 0;
  if (n <= (sh.said || 0)) return;
  sh.said = n;
  if (!sh.missF || n > sh.missF) return;
  radio(
    inc,
    '救護',
    '救出的是' +
      sh.crew.nat +
      '籍' +
      (sh.ves === 'fish' ? '漁工' : '船員') +
      '，' +
      (sh.cg.here
        ? '海巡有' + sh.crew.nat + '文喊話卡，問得出哪裡痛、裡面還有誰。'
        : '中文不太通，先比手勢確認哪裡受傷。'),
  );
}
/** @param {any} inc @param {any} B @param {number} dt */
function tacShipStep(inc, B, dt) {
  const sh = B.ship;
  if (!sh) return;
  if (sh.sunk) {
    tacShipPortStep(inc, B, dt);
    tacShipRaft(inc, B, dt);
    tacShipCoolStep(inc, B, dt);
    for (const x of B.cells) if (x.h || x.emb) x.h = x.gh = x.s = x.emb = 0;
    // 正要上船的、剛到的都留在碼頭
    for (const q of B.sq)
      if (q.f < 0 && (q.tf >= 0 || q.task === 'master')) {
        q.task = 'idle';
        q.tf = -1;
        q.tc = q.hl = 0;
        q.prev = q.rl = null;
      }
    return;
  }
  tacShipCoolStep(inc, B, dt);
  tacShipHeat(B, dt);
  if (B.sys && B.sys.co2 && B.sys.co2.on) for (const x of B.cells) if (x.f < B.bf && x.vic > 0) x.vh -= dt * 0.02; // 沒發現有人就放射
  tacShipSealStep(inc, B, dt);
  tacShipCg(inc, B, dt);
  tacShipRaft(inc, B, dt);
  tacShipNbAsk(inc, B);
  tacShipCrew(inc, B);
  tacShipSkStep(inc, B, dt);
  tacShipWater(inc, B, dt);
}
/** 點名：沒下船的人都有下落了（自己走下來、被救出、看得到、或有人說得出位置）。看還在船上的人，不用救出人數回推：自己走下來的不算在救出裡 @param {any} B */
function tacShipCount(B) {
  if (B.cells.some((/** @type {any} */ x) => x.vic > 0 && !x.rep)) return false;
  return !(B.civs || []).some(
    (/** @type {any} */ v) => v.state !== 'rescued' && v.state !== 'dead' && !(v.atWin && tacCivWait(v)),
  );
}
/** 貨輪的機艙 CO₂ 還能用、機艙燒得大、裡面沒有已知的人：放射前自動編組不要先下機艙 @param {any} B */
function tacShipCo2(B) {
  const s = B.sys && B.sys.co2;
  if (!s || s.on || s.dead || S.t - B.t0 > 110) return false;
  if (S.t - B.t0 > 45 && !tacShipCount(B)) return false; // 還有人找不到：不放射，改派人下去邊搜邊打
  let h = 0;
  for (const x of B.cells) {
    if (x.f >= B.bf) continue;
    if (x.vic > 0 && x.rep) return false;
    h += x.h;
  }
  return h > 0.8;
}
/** 小組在機艙裡，或正要下去 @param {any} B @param {any} q */
const tacShipBelow = (B, q) => tacIn(q) && (q.f < B.bf || (q.tf >= 0 && q.tf < B.bf));
/** 打了一陣子機艙還是很熱、下面沒有人、CO₂ 還沒用 @param {any} B */
const tacShipCo2Late = (B) => tacShipCo2Hot(B) && !B.sq.some((q) => tacShipBelow(B, q));
/** CO₂ 還沒用、機艙還很熱、裡面沒有已知的人（可能有小組在下面） @param {any} B */
function tacShipCo2Hot(B) {
  const s = B.sys && B.sys.co2;
  if (!s || s.on || s.dead) return false;
  let h = 0;
  for (const x of B.cells) {
    if (x.f >= B.bf) continue;
    if (x.vic > 0 && x.rep) return false;
    h += x.h;
  }
  return h > 2;
}
/** 拒絕命令：傾斜太大不再上船、機艙剛放射 CO₂ @param {any} B @param {any} q @param {string} k @param {number} f @param {number} c @param {any[]} rt */
function tacShipRefuse(B, q, k, f, c, rt) {
  const sh = B.ship;
  if (!sh || k === 'exit') return '';
  if (sh.sunk) return '拒絕：船已經沉了';
  if (tacShipLoose(B)) return '拒絕：船已經離開碼頭，舷梯收掉了';
  if (tacShipNoBoard(B)) return '拒絕：已經決定沉船，不再派人上船（要上船先取消沉船）';
  if (tacShipList(sh) >= SHIP_NOGO && !tacNoAir(q) && f >= 0)
    return (
      '拒絕：船身傾斜 ' +
      tacShipList(sh) +
      ' 度，不能再讓人上船，' +
      (sh.pump.fd ? '先少射水，等水抽掉' : '先到側欄架移動式幫浦抽水')
    );
  if ((sh.seal || sh.want) && rt.some((p) => p[0] < B.bf)) return '拒絕：機艙正在封艙灌泡沫，要下去先停止封艙';
  if (tacAIRun && rt.some((p) => p[0] < B.bf) && (tacShipCo2(B) || (tacShipCo2Hot(B) && tacShipCount(B))))
    return '拒絕：先等機艙 CO₂ 放射';
  if (tacAIRun && sh.cg.win && !tacNoAir(q)) return '拒絕：海巡正在對火射水，停水後再上船';
  if (B.sys && B.sys.co2 && B.sys.co2.on && S.t - B.sys.co2.t0 < 120 && rt.some((p) => p[0] < B.bf))
    return '拒絕：機艙剛放射 CO₂，要等溫度下降、量測含氧後才能進入（約 2 分鐘）';
  return '';
}
/** 人都有著落、機艙還大火：先把下面的小組撤上來再放射 CO₂，不要留在下面硬打 @param {any} inc @param {any} B */
function tacShipCo2Clear(inc, B) {
  if (!tacShipCo2Hot(B) || !tacShipCount(B) || B.sys.co2.t > 0) return;
  let n = 0;
  for (const q of B.sq)
    if (tacShipBelow(B, q) && !q.down && !q.carry && q.task !== 'exit' && tacOrder(inc, q, 'exit', -1, 0, 1)) n++;
  if (n) radio(inc, '指揮官', '人都找到了，機艙 ' + n + ' 組先撤上來，艙門關好後放射 CO₂。');
}
/** 機器人不怕沉船，傾斜時仍可上船 @param {any} q */
const tacNoAir = (q) => q.ty === 'robot';
/** 安全官：傾斜太大先把人撤下來 @param {any} inc @param {any} B */
function tacShipSafety(inc, B) {
  const sh = B.ship;
  if (!sh || sh.sunk || sh.sk || sh.wt < 0.66) return;
  let n = 0;
  for (const q of B.sq)
    if (tacIn(q) && !q.down && q.ty !== 'robot' && q.task !== 'exit' && !(q.carry && q.tf < 0))
      if (tacOrder(inc, q, 'exit', -1, 0, 1)) n++;
  if (n) radio(inc, '安全官', '船身傾斜 ' + tacShipList(sh) + ' 度，船上 ' + n + ' 組全部撤到碼頭。');
}
/** 戰術 AI：積水就架幫浦，多的人手冷卻船殼 @param {any} inc @param {any} B @param {any[]} free @param {Function} take */
function tacShipAI(inc, B, free, take) {
  const sh = B.ship;
  if (!sh || sh.sunk) return;
  tacShipCoolAI(inc, B, free, take);
  if (sh.sk) {
    if (!sh.sk.auto && !sh.sk.fill && !tacHistIsPlayerCmd(inc, B)) sh.sk.auto = 'off'; // 指揮權交回來：照順序做完
    return;
  }
  // 到場先點名，人都有著落才放射 CO₂；錯過開頭的，等機艙裡沒有人再放
  if (S.t - B.t0 > 14 && tacShipCount(B) && (tacShipCo2(B) || tacShipCo2Late(B))) tacSysTog(inc, B, 'co2', 1);
  else if (S.t - B.t0 > 14) tacShipCo2Clear(inc, B);
  if (sh.wt > 0.12 && B.sq.some((q) => q.ty === 'pump')) tacShipPump(inc, B, 'fd');
  if (sh.wt > 0.3 && sh.cg.here) tacShipPump(inc, B, 'cg');
  tacShipSealAI(inc, B);
  tacShipRaftAI(inc, B);
}

/** 結案後船主怎麼看 @param {Incident} inc @param {any} e { ves, sunk, dmg, sk 是否主動沉船, oil 油污 0 圍住、1 漏一些、2 擴散 } */
function shipOwner(inc, e) {
  const nm = SHIP_NM[e.ves],
    own = e.ves === 'fish' ? '船長' : '船務代理',
    pct = Math.round(e.dmg * 100);
  let r = 'ok',
    /** @type {string} */ say;
  if (!e.sunk) {
    if (e.dmg < 0.3) {
      r = 'thanks';
      say = e.ves === 'fish' ? '船還在，修一修還能出海。真的謝謝你們。' : '船體跟貨都保住了，總公司要我代為致謝。';
      pubAdd(0.8, '船舶火警保住船');
    } else say = '燒掉不少，不過船還在，人平安最重要。';
  } else if (e.dmg >= SHIP_SEVERE) {
    r = 'forgive';
    say = e.sk ? '都燒成這樣了，沉掉也是沒辦法的決定，人平安就好。' : '都燒成這樣了，沉了也沒辦法，你們盡力了。';
  } else if (rng() < (e.sk ? 0.55 : 0.3)) {
    r = 'complain';
    say =
      (e.sk ? '火明明還救得下來，為什麼直接把船沉掉？' : '火明明沒有燒很大，怎麼救到船沉了？') +
      (e.ves === 'fish' ? '這艘船是我們一家的生計。' : '船東和貨主都在問，我要怎麼交代？');
    pubAdd(-1.2, '船沒燒多少卻沉了');
    polAdd(-2);
    if (S.side !== 'quick')
      uiToast('船主陳情', nm + '船損約 ' + pct + '% 卻沉沒，船主向議員陳情（議會關係 -2）', 'err', 6000);
  } else {
    r = 'sad';
    say = '船就這樣沉了，心裡很難過……不過我知道當時都燒起來了，你們也是在救。';
    pubAdd(-0.2, '船沒燒多少卻沉了');
  }
  inc.pm.shipEnd = { ...e, own: r, say };
  S.shipOwn = { day: S.day, own: r, ves: e.ves, ad: inc.addrCue || '', sk: e.sk ? 1 : 0, oil: e.oil || 0 };
  if (e.oil > 1) pubAdd(-0.5, '沉船油污擴散'); // 隔天寫信到局長信箱
  radio(inc, own, say);
}
const SHIP_SEVERE = 0.45; // 船損到這個程度，沉了船主也不會怪
/** 結案：戰術畫面照實際結果；沒進戰術畫面的抽一個結果，和海巡默契高的比較不會沉 @param {Incident} inc */
function shipClose(inc) {
  const B = inc.tac,
    ves = inc.pm.ves || 'cargo';
  if (B && B.ship) {
    if (!inc.pm.shipEnd)
      shipOwner(inc, {
        ves,
        sunk: B.ship.sunk,
        dmg: B.ship.sunk ? B.ship.dmg : tacShipDmg(B),
        sk: B.ship.sk ? 1 : 0,
        oil: tacShipOil(B.ship),
      });
    return;
  }
  // 燒得越久船損越重；海巡一直對火射水比較容易沉，不射水最不容易
  const m = inc.cga === CGA_ST.here ? cgaMode(inc) : '',
    dmg = Math.max(0.08, Math.min(0.9, 0.12 + (S.t - inc.t0 - 150) / 420 + (rng() - 0.5) * 0.3)),
    p = (ves === 'fish' ? 0.16 : 0.06) * (m ? syncMult('cga') * (m === 'fire' ? 2.6 : m === 'hold' ? 0.6 : 1) : 1.4);
  shipOwner(inc, { ves, sunk: rng() < p ? 1 : 0, dmg });
}

/** 現場民眾：船長與先下船的船員 @param {any} inc @param {any} B @param {string} k */
function tacShipCiv(inc, B, k) {
  const sh = B.ship;
  if (!sh) return undefined;
  const fish = sh.ves === 'fish',
    left = B.cells.filter((x) => x.vic > 0);
  if (k === 'open')
    return [
      '機艙先冒煙，接著整個黑掉，我們從舷梯跑上岸的。',
      sh.miss
        ? '點名少 ' + sh.miss + ' 個，' + sh.crew.nat + '籍的，剛剛應該在睡覺。'
        : '船上 ' + sh.crew.n + ' 個人都在這裡了。',
    ];
  if (k === 'who') {
    for (const x of left) if (rng() < 0.7) x.rep = 1;
    const r = left.filter((x) => x.rep);
    return r.length
      ? '還有人在' + [...new Set(r.map((x) => tacNm(B, x.f, x.c)))].join('、') + '！'
      : left.length
        ? '少了人，可是在哪一間我不確定，船員名冊要問船務代理。'
        : '人都點到了，都在岸上。';
  }
  if (k === 'fire') return '從' + tacNm(B, B.of, B.oc) + '開始燒的。';
  if (k === 'gas') return fish ? '柴油大概還有半桶，廚房有一支瓦斯。' : '燃油櫃在機艙兩邊，貨艙是一般雜貨。';
  if (k === 'lock') {
    const L = tacShipLocks(B),
      nm = [...new Set(L.map(([, x]) => tacNm(B, x.f, x.c)))];
    if (!nm.length) return '艙門都沒鎖，水密門要轉把手。';
    for (const [key] of L) B.lk.delete(key); // 拿到備用鑰匙，不用破門
    return nm.join('、') + '有上鎖，備用鑰匙在我身上，你們拿去。其他門沒鎖，水密門要轉把手。';
  }
  if (k === 'layout')
    return (
      '機艙在最下面，往上是' +
      sh.dk.slice(1).join('、') +
      '，中間一條通道、一座艙梯，只有碼頭這邊的舷梯口可以上下船。' +
      (fish ? '這艘不大，水打太多會歪。' : '')
    );
  return '';
}
/** 幕僚建議 @param {any} inc @param {any} B @param {(p: number, s: string) => void} add */
function tacShipHints(inc, B, add) {
  const sh = B.ship;
  if (!sh || sh.sunk) return;
  const on = B.sq.filter((q) => tacIn(q) && !q.down && q.ty !== 'robot').length,
    ds = tacShipList(sh);
  tacShipSkHints(inc, B, add);
  if (sh.sk) return;
  if (ds >= SHIP_NOGO && on)
    add(0, '船身傾斜 ' + ds + ' 度，船上還有 ' + on + ' 組：先全部撤到碼頭，沉船時會跟著落水。');
  if (sh.ln > (sh.out || 0) + 0.2 && !sh.pump.fd && sh.wt > 0.08)
    add(1, '船上積水 ' + Math.round(sh.wt * 100) + '%，還沒有人抽水：先架移動式幫浦。');
  if (sh.wt > 0.35 && sh.ln > (sh.out || 0) + 0.3) add(1, '水進得比抽得快：減少一條線，或改水霧、泡沫。');
  if ((tacShipCo2(B) || tacShipCo2Late(B)) && B.sys.co2.t <= 0)
    add(1, '機艙 CO₂ 還可以用：確認機艙沒有人，先放射再派人處理上層，不必一開始就灌水下去。');
  if (tacShipLow(B) > 4 && !sh.seal && !(B.sys && B.sys.co2 && !B.sys.co2.dead) && !tacShipSealWhy(inc, B))
    add(1, '機艙大半都在燒，人下去很難壓住：可以封艙灌泡沫悶熄，人力留在上層。');
  tacShipRaftHint(B, add);
  if (!inc.cga) add(2, '還沒通報海巡署（118）：外海側碰不到，名冊與抽水機也在他們那裡。');
  if (sh.cg.here && sh.cg.m === 'fire' && on)
    add(0, '海巡正在對火射水，煙熱往船上人員這邊壓：先改成冷卻船殼，或把人撤下來。');
  if (
    sh.cg.here &&
    sh.cg.m === 'fire' &&
    (B.civs || []).some((v) => v.atWin && tacCivWait(v) && B.L.N[v.c].edge.includes(sh.sea))
  )
    add(0, '外海側窗邊有人呼救：請海巡先停水，靠過去接人。');
  if (sh.cg.here && !on && sh.cg.m !== 'fire' && B.cells.some((x) => x.f >= B.bf && x.h > 0.5) && sh.wt < 0.5)
    add(2, '船上沒有消防員，主甲板以上火大，可以請海巡對火射水，碼頭上的人先退後、戴面罩。');
}
/** 結案評等：船沉了扣財損，燒得很重才沉只小扣 @param {any} B @param {Record<string, number>} sc @param {string[]} notes */
function tacShipGrade(B, sc, notes) {
  const sh = B.ship;
  if (sh.sunk) {
    const hv = sh.dmg >= SHIP_SEVERE;
    if (!sh.sk) {
      sc.loss = Math.max(0, sc.loss - (hv ? 10 : 45));
      notes.push(
        hv
          ? '船沉了，不過沉沒前已經燒掉約 ' + Math.round(sh.dmg * 100) + '%，損失差別不大'
          : '船只燒掉約 ' + Math.round(sh.dmg * 100) + '% 卻沉了：灌進船裡的水太多，早點抽水、改用水霧或泡沫',
      );
    }
    if (sh.fell) {
      sc.safe = Math.max(0, sc.safe - Math.min(60, 25 + sh.fell * 8));
      notes.push('沉船時還有 ' + sh.fell + ' 組在船上：傾斜超過 ' + SHIP_NOGO + ' 度就要全部撤到碼頭');
    }
  } else if (sh.peakW > 0.7) notes.push('船身一度傾斜 ' + tacShipList({ wt: sh.peakW }) + ' 度，差一點沉船');
  tacShipSkGrade(B, sc, notes);
  tacShipNbGrade(B, sc, notes);
  if (sh.cg.pushT > 8) {
    sc.safe = Math.max(0, sc.safe - Math.min(25, Math.round(sh.cg.pushT * 0.4)));
    notes.push('船上還有人時海巡對火射水 ' + tacRF(sh.cg.pushT) + '，煙熱往人員這邊壓：先協調好誰先射水');
  }
}
const SHIP_OWN = { thanks: '道謝', ok: '平靜接受', forgive: '體諒', sad: '難過，但體諒', complain: '向議員陳情' };
/** 報告的摘要列 @param {any} inc @param {any} B */
const tacShipSum = (inc, B) => [
  [
    '船體',
    B.ship.sunk
      ? B.ship.sk
        ? '主動沉船，沉在' + SHIP_AT[B.ship.at]
        : '沉沒'
      : '保住（最大傾斜 ' + tacShipList({ wt: B.ship.peakW || 0 }) + ' 度）',
  ],
  ['船損', Math.round((B.ship.sunk ? B.ship.dmg : tacShipDmg(B)) * 100) + '%'],
  ...tacShipNbSum(B),
  ...(B.ship.sunk ? [['油污', ['圍住了', '漏出一些', '擴散到港區'][tacShipOil(B.ship)]]] : []),
  ...(inc.pm.shipEnd ? [['船主', SHIP_OWN[/** @type {keyof typeof SHIP_OWN} */ (inc.pm.shipEnd.own)]]] : []),
];

registerTacScenario({
  id: 'ship',
  priority: 21,
  init: tacShipInit,
  step: tacShipStep,
  refuse: tacShipRefuse,
  // 船沉了、離岸了或決定沉船，碼頭上的人不再往船上走；離岸後船上的人也走不下來，要等船艇接
  next: (B, q) =>
    B.ship &&
    (q.f < 0
      ? B.ship.sunk || tacShipNoBoard(B)
      : tacShipLoose(B) && q.f === B.bf && (B.ents || []).some((/** @type {any} */ e) => e.c === q.c))
      ? null
      : undefined,
  safetyAI: tacShipSafety,
  ai: tacShipAI,
  readyDone: (B) => !tacShipNbItems(B).length, // 旁邊的船也要打熄
  civ: tacShipCiv,
  hints: tacShipHints,
  sideHTML: (inc, B) => (B.ship ? tacShipHTML(inc, B) : ''),
  overlay: (g, G, B, vf, T) => B.ship && tacShipOver(g, G, B, vf, T),
  done: (B) => (B.ship ? (B.ship.sunk ? '船已沉沒，火勢隨之熄滅，水面搜索完成' : '船艙火勢撲滅、殘火處理完成') : ''),
});
