// 現場作業：救護車請求、詢問住戶與報案人、民眾疏散、瓦斯（站點與緊急救護在 tac-ops.js）
'use strict';

/** 一次請求最多幾輛救護車：傷患再多也分批叫，不把全市的救護車一次抽空 */
const TAC_AMB_ASK = 4;
/** 待送傷患扣掉現場空車與途中的車位，還缺幾個 @param {any} inc @param {any} B */
function tacAmbShort(inc, B) {
  const H = inc.hist && inc.hist.med,
    free = H ? tacHistTransportAmbs(inc).filter((u) => !u.load) : [],
    go = S.units.filter((u) => u.inc === inc.id && isAmb(u) && u.st === 'go'),
    seats = free.concat(go).reduce((n, u) => n + ambSeats(u), H ? 0 : tacAmbFree(inc, B));
  return (H ? H.queue.length : B.pts.length) - seats;
}
/** 已經找到、還沒救出來的人數：車程要時間，先算進去 @param {any} inc @param {any} B */
const tacAmbNext = (inc, B) =>
  (inc.hist ? tacHistBoards(inc) : [B]).reduce(
    (n, b) => b.cells.reduce((a, x) => a + (x.vic > 0 && (b.out || x.srch >= 1) ? x.vic : 0), n),
    0,
  );
// 請求救護車（玩家按鈕或救護組長自動）：缺幾輛就一次請求幾輛
function tacAmbReq(inc, B, quiet) {
  if (inc.req) {
    if (!quiet) msg = '已有一則現場請求等待回覆';
    return false;
  }
  if (quiet && relBlock(inc, REL_AMB)) return false;
  if (!quiet) relClear(inc, REL_AMB);
  const histQ = inc.hist && inc.hist.med ? inc.hist.med.queue : [];
  const totN = B.pts.length + histQ.length;
  const red = B.pts.concat(histQ).filter((p) => p.sev === 'red').length,
    next = tacAmbNext(inc, B),
    n = Math.max(1, Math.min(TAC_AMB_ASK, tacAmbShort(inc, B) + Math.floor(next / 2)));
  inc.req = {
    t: 'need',
    s: totN
      ? (inc.hist ? '總覽醫療站與作業區共 ' : '現場傷患 ') +
        totN +
        ' 名待送醫' +
        (n > 1 && next > 1 ? '、還有 ' + next + ' 名待救出' : '') +
        '，請求增派救護車' +
        (n > 1 ? ' ' + n + ' 輛' : '') +
        (red ? '（含 EMT-P）' : '') +
        '。'
      : '還有人沒找到，請求增派救護車到場待命。',
    c: '91',
    als: red ? 1 : 0,
    n,
    nA: Math.min(n, red),
    cs: inc.hist ? '醫療站' : '救護組',
  };
  inc.reqT = 22;
  radio(inc, inc.hist ? '醫療站' : '救護組', inc.req.s);
  B.ambT = 40;
  if (!quiet) msg = '已請求救護車，等派遣回覆';
  return true;
}
const tacAmbFree = (inc, B) =>
  onScene(inc)
    .filter((u) => isAmb(u) && u.st === 'work' && !tacStnBusy(B, u.id) && !u.load)
    .reduce((a, u) => a + ambSeats(u), 0);
// 現場可以問的五件事；問誰、派誰去問在 tac-ask-people.js，這裡是各題的問法與回答（答案可能不完全正確）
const TAC_ASK = [
  { k: 'who', q: '裡面還有人嗎？在哪裡？' },
  { k: 'fire', q: '火是從哪裡燒起來的？' },
  { k: 'gas', q: '裡面有瓦斯桶或危險物品嗎？' },
  { k: 'lock', q: '門有沒有鎖？有鑰匙嗎？' },
  { k: 'layout', q: '樓上住幾戶？樓梯在哪？' },
];
// 依情境調整指揮官提問用語，避免非火災案件問「火是從哪裡燒起來的？」
function tacAskQ(B, k) {
  {
    const o = TAC_CIV_KIND[B.k];
    if (o && o.q && o.q[k]) return o.q[k];
  }
  if (k === 'tell') return '你認識他嗎？剛剛發生什麼事？';
  if (k === 'who')
    return B.water
      ? '落水／受困大概有幾個人？最後看到在哪裡？'
      : B.rtf
        ? '裡面還有多少人沒出來？有傷患嗎？'
        : B.out
          ? '現場還有多少人受困或受傷？'
          : '裡面還有人嗎？在哪裡？';
  if (k === 'fire')
    return B.water
      ? '落水者最後出現在哪裡？水流往哪邊？'
      : B.rtf
        ? '嫌犯目前在哪裡？持有什麼武器？'
        : B.chem
          ? '是哪裡在洩漏？有聞到什麼氣味嗎？'
          : tacNoFire(B)
            ? '事發位置在哪裡？現場狀況怎麼樣？'
            : '火是從哪裡燒起來的？';
  if (k === 'gas') return tacNoFire(B) ? '現場有漏氣、漏電或危險物品嗎？' : '裡面有瓦斯桶或危險物品嗎？';
  if (k === 'lock') return B.out ? '現場周邊動線有沒有封閉或障礙？' : '門有沒有鎖？有鑰匙嗎？';
  if (k === 'layout')
    return B.water ? '哪邊可以讓救生艇下水或接近岸邊？' : B.out ? '場區動線和出入口怎麼走？' : '樓上住幾戶？樓梯在哪？';
  return (TAC_ASK.find((x) => x.k === k) || {}).q || '';
}
function tacCivInit(inc, B, T) {
  B.civ = { n: 1 + (rng() < 0.5 ? 1 : 0), until: S.t + TAC_ASK_STAY, log: [], ppl: null, away: !!(T.away || T.elder) };
}
// 目擊民眾的身分（依建物用途或案類）
function tacCivWho(inc) {
  if (inc.tac && inc.tac.sdb) return '自衛消防隊';
  const w = CIV_WHO.find((x) => x[1].has(inc.k));
  return w ? w[0] : '住戶';
}
/** 對話寫進面板與案件通聯；by 為問話的小組 @param {any} inc @param {any} B @param {any} p @param {string} by */
function tacAskTalk(inc, B, p, by) {
  const n = tacAskName(inc, B, p),
    L = B.civ.log;
  return {
    /** @param {string} s */
    say(s) {
      p.say = s;
      p.sayT = 4.5;
      L.push({ w: '民', s, n });
      inc.log.push({ w: '民', s: '（' + (n.startsWith('現場') ? '' : '現場') + n + '）' + s, t: S.t - inc.t0 });
    },
    /** @param {string} s */
    me(s) {
      L.push({ w: '場', s, n: by });
      inc.log.push({ w: '場', s: '（' + by + '）' + s, t: S.t - inc.t0 });
    },
  };
}
/** 起火戶範圍：分戶公寓是同一戶的房間，沒有分戶的是起火房間，透天整棟都是 @param {any} B @param {any} x */
function tacAskMine(B, x) {
  if (B.T && B.T.lay === 'house') return true;
  const u = B.L.N[B.oc].u;
  return x.f === B.of && (u === undefined ? x.c === B.oc : B.L.N[x.c].u === u);
}
/** 小組走到面前，對方先說自己知道的狀況（像 119 報案通話） @param {any} inc @param {any} B @param {any} p @param {string} by */
function tacCivOpen(inc, B, p, by) {
  if (p.open) return;
  p.open = 1;
  const { say, me } = tacAskTalk(inc, B, p, by);
  me('我們是消防隊，' + (B.out ? '現場' : '裡面') + '的狀況可以跟我說嗎？');
  if (B.sdb && !B.sc) {
    for (const s of tacSdbOpen(B) || []) say(s);
    return;
  }
  if (B.sc) {
    for (const s of tacScCiv(inc, B, 'open')) say(s);
    return;
  }
  if (p.ty === 'guard') {
    const al = B.by ? B.by.al.map((/** @type {number} */ f) => tacFlr(B, f)).join('、') : '';
    if (B.by) B.by.pk = 1;
    say(al ? '受信總機亮 ' + al + '，我已經廣播請住戶避難。' : '受信總機沒有動作，是有住戶打電話下來說怪怪的。');
    return;
  }
  if (B.hoax) {
    say(
      inc.k === 'smokerep'
        ? '停電後' +
            tacFlr(B, B.hint >= 0 ? B.hint : B.of) +
            '那邊一直冒白煙，還有轟轟的引擎聲，黑漆漆的不確定是不是發電機。'
        : '我只是聞到燒焦味，有人說' + tacFlr(B, B.hint >= 0 ? B.hint : B.of) + '在冒煙，我自己沒看到火。',
    );
    return;
  }
  if (tacNoFire(B)) {
    say('聽見' + tacFlr(B, B.hint >= 0 ? B.hint : B.of) + '住警器一直在響，但沒有看到煙或火光，敲門都沒人應。');
    return;
  }
  const sure = p.ty === 'owner' || rng() < 0.85,
    f = sure ? B.of : Math.max(B.bf, Math.min(B.F - 1, B.of + (rng() < 0.5 ? -1 : 1))),
    st = B.cells.filter((x) => x.ty === 'stair' && x.s > 0.3).length,
    fl = f < B.bf ? '地下室' : tacFlr(B, f);
  if (p.ty === 'owner') {
    say('是我家！' + fl + '，' + (st ? '樓梯間都是煙，' : '煙很大，') + '我先跑出來的。');
    return;
  }
  if (p.ty === 'near') {
    say(fl + '那邊在冒煙，' + (st ? '樓梯間也有煙，' : '') + '我是聽到警報才下來的。');
    return;
  }
  say(
    fl +
      '在燒，' +
      (B.cells.some((x) => x.h > 0.5) ? '看得到火光，' : '') +
      (st ? '樓梯間都是煙，' : '煙很大，') +
      (B.out ? '我是自己跑出來的。' : '我是從' + (f > B.bf ? '樓梯' : '門口') + '跑出來的。'),
  );
  say(
    B.vtot > 0
      ? rng() < 0.65
        ? '裡面好像還有人沒出來！拜託快一點！'
        : '我不確定大家有沒有都出來。'
      : rng() < 0.8
        ? '我們這邊的人都出來了。'
        : '不知道樓上還有沒有人。',
  );
}
/** 還有誰在裡面：各種身分知道的範圍不同，說得出位置的會標在平面圖上 @param {any} B @param {any} p */
function tacAskWho(B, p) {
  const vic = B.cells.filter((x) => x.ty === 'room' && x.vic + x.hid > 0),
    tell = (/** @type {any[]} */ L) => {
      for (const x of L) x.rep = 1;
      return L.map((x) => tacNm(B, x.f, x.c));
    },
    roof = B.roofV ? '頂樓屋頂（有人往上跑）' : '';
  if (p.ty === 'owner') {
    const L = tell(vic.filter((x) => tacAskMine(B, x)));
    return L.length
      ? '我家人還在' + L.join('、') + '，拜託快去救！'
      : '我們家的人都出來了' + (B.T && B.T.lay === 'house' ? '。' : '，別戶我不知道。');
  }
  if (p.ty === 'guard' && !B.hoax) {
    // 對講機一戶一戶打，不是每一戶都有人接；屋頂有監視器
    const L = tell(vic.filter(() => rng() < 0.55)).concat(roof || []);
    return L.length
      ? '我用對講機一戶一戶問，還有人在' + L.join('、') + '，說下不來！'
      : '對講機打上去都沒有人接，我不敢說都下來了。';
  }
  if (p.ty === 'near' && !B.hoax) {
    const L = tell(vic.filter(() => rng() < 0.4));
    return L.length ? '我下來的時候聽到' + L.join('、') + '有人在喊。' : '我跟他們不熟，不確定有沒有人在家。';
  }
  const told = tell(vic.filter(() => rng() < 0.75));
  if (rng() < 0.15) {
    const x = pick(B.cells.filter((y) => y.ty === 'room' && !y.vic && !y.hid));
    if (x) told.push(...tell([x]));
  }
  if (roof) told.push(roof);
  return told.length
    ? '我知道還有人在' + told.join('、') + '，拜託快去救！'
    : B.hoax
      ? '應該沒有人，我們都出來了，我也沒看到火。'
      : '我們這' + (B.out ? '邊的人' : '戶') + '都出來了，其他人我不確定。';
}
/** 起火點 @param {any} B @param {any} p */
function tacAskFire(B, p) {
  if (B.hoax)
    return p.ty === 'guard'
      ? '總機沒有顯示是哪一區，是住戶說' + tacFlr(B, B.hint >= 0 ? B.hint : B.of) + '有味道。'
      : '我沒看到火，只是聞到怪味道，有人說那層在冒煙。';
  if (tacNoFire(B)) {
    B.ocKnown = 1;
    return '通報的位置就在' + tacNm(B, B.of, B.oc) + '，沒有看到火或煙，但敲門沒人回應。';
  }
  if (p.ty === 'near') return '大概是' + tacFlr(B, B.of) + '，是哪一間我不知道。';
  // 煙還沒到探測器，總機就不會有樓層
  if (p.ty === 'guard' && B.by && !B.by.al.length)
    return '總機還沒有動作，住戶說是' + tacFlr(B, B.of) + '，哪一間不確定。';
  const sure = p.ty === 'owner' || p.ty === 'guard',
    oc = sure || rng() < 0.85 ? B.oc : B.L.N[B.oc].nb.find((o) => B.L.N[o].ty === 'room') || B.oc,
    nm = tacNm(B, B.of, oc);
  B.ocKnown = 1;
  if (p.ty === 'guard') return '總機最先動作的是' + nm + '那一區的探測器。';
  return (
    '是從' + nm + (tacK(B, B.of, oc) === 'kitchen' && !nm.includes('廚房') ? '（廚房）' : '') + '那邊燒起來的，煙很大。'
  );
}
/** 瓦斯與危險物品 @param {any} B @param {any} p */
function tacAskGas(B, p) {
  const has = B.gas !== undefined && !B.gasX,
    where = has ? tacNm(B, B.gasF, B.gas) : '';
  if (p.ty === 'owner' && !tacNoFire(B)) {
    if (!has || !tacAskMine(B, tacCel(B, B.gasF, B.gas)))
      return '我家沒有瓦斯桶' + (B.T && B.T.lay === 'house' ? '。' : '，別戶我不清楚。');
  } else if (p.ty === 'guard' && !(has && rng() < 0.5)) return '管委會規定不能放瓦斯桶，可是我不敢保證每一戶都照做。';
  if (!has && B.out) return '沒有看到瓦斯桶或其他危險物品。';
  if (!has) return tacNoFire(B) ? '沒有聞到瓦斯味，也沒有看到漏電或危險物品。' : '應該沒有，這棟都是天然氣管線。';
  B.gasK = 1;
  return '有！' + where + '有一桶瓦斯，你們要小心。';
}
/** 門鎖與鑰匙：管理員有全部的鑰匙，屋主多半有，其他人碰運氣 @param {any} B @param {any} p */
function tacAskLock(B, p) {
  if (B.openPerim) return '現場是開放式露天區域，沿馬路都可以直接進去，沒有門鎖。';
  for (const e of B.ents) e.known = 1;
  const lk = B.ents.filter((e) => e.lock),
    nm = (/** @type {any} */ e) => TAC_SDN[e.side] + '側' + (e.gate ? e.gateNm || '閘門' : e.back ? '後門' : '');
  const aj = B.ents.find((e) => e.ajar && !e.lock);
  if (aj && lk.every((e) => e.shop)) return TAC_SDN[aj.side] + '側大門剛剛跑出來就沒關，直接進去就好。';
  if (!lk.length) return B.fenced ? '圍籬閘門都開著沒上鎖，可以直接進去。' : '門都沒鎖，可以直接進去。';
  const open = (/** @type {any} */ e) => {
    e.lock = 0;
    if (e.gate) e.open = 1;
  };
  if (p.ty === 'guard') {
    // 大門與車道本來就是管理員在開；店面是各店家自己鎖，管理室只有備用鑰匙
    const own = B.ents.filter((e) => e.gdk).map(nm);
    for (const e of lk) open(e);
    return (
      (own.length ? [...new Set(own)].join('、') + '大門我已經開著。' : '') +
      [...new Set(lk.map(nm))].join('、') +
      '的店面鐵捲門是店家自己鎖的，管理室有備用鑰匙，現在就幫你們打開。'
    );
  }
  if (rng() >= (p.ty === 'owner' ? 0.75 : 0.5)) return [...new Set(lk.map(nm))].join('、') + '是鎖著的，我沒有鑰匙。';
  const e = lk[0];
  open(e);
  return (
    TAC_SDN[e.side] +
    '側的' +
    (e.gate ? e.gateNm || '閘門' : e.back ? '後門' : '鐵捲門') +
    '我有鑰匙／遙控器，我幫你們打開。' +
    (lk.length > 1 ? '其他門是鎖著的。' : '')
  );
}
/** 樓層與樓梯；室外現場說哪幾側可以進去 @param {any} B */
function tacAskLayout(B) {
  if (B.out)
    return (
      TAC_SIDES.filter((s) => B.sd[s].road)
        .map((s) => TAC_SDN[s])
        .join('、') + '側有路，可以從那邊進去。'
    );
  return (
    '這棟' +
    (B.F - B.bf) +
    '層' +
    (B.bf ? '、還有地下室' : '') +
    '，每層大概 ' +
    Math.max(1, Math.round(B.R / 2)) +
    ' 戶，樓梯在' +
    TAC_SDN.w +
    '邊' +
    (!tacNoFire(B) && B.sp ? '，一樓外面有送水口' : '') +
    '。'
  );
}
/** @type {Record<string, (B: any, p: any) => string>} */
const TAC_ASK_ANS = { who: tacAskWho, fire: tacAskFire, gas: tacAskGas, lock: tacAskLock, layout: tacAskLayout, tell: tacCrowdTell }; // prettier-ignore
/** 問 p 一題 @param {any} inc @param {any} B @param {any} p @param {string} k @param {string} by 問話的小組 */
function tacAsk(inc, B, p, k, by) {
  if (p.asked[k]) return;
  tacCivOpen(inc, B, p, by);
  p.asked[k] = 1;
  const { say, me } = tacAskTalk(inc, B, p, by);
  me(tacAskQ(B, k));
  const a = B.sc && k !== 'tell' ? tacScCiv(inc, B, k) : (B.sdb && tacSdbAsk(inc, B, k)) || TAC_ASK_ANS[k](B, p);
  say(a || '這個我不清楚。');
}
// 瓦斯桶：火燒到時爆炸，波及本室與相鄰空間
function tacGas(inc, B) {
  if (B.gas === undefined || B.gasX || B.gasOut) return;
  const x = tacCel(B, B.gasF, B.gas);
  if (x.h < 0.75 || x.wet) return;
  B.gasX = 1;
  x.h = 1;
  x.fl = 1;
  for (const o of B.L.N[B.gas].nb) {
    const y = tacCel(B, B.gasF, o);
    if (y.fu > 0) y.h = Math.min(1, Math.max(y.h, 0.4) + 0.3);
  }
  radio(inc, '安全官', tacNm(B, B.gasF, B.gas) + '桶裝瓦斯爆炸！');
  tacEvt(inc, B, 'danger', tacNm(B, B.gasF, B.gas) + '瓦斯桶爆炸', 1, [B.gasF, B.gas]);
  for (const q of B.sq)
    if (tacIn(q) && q.f === B.gasF && (q.c === B.gas || B.L.N[B.gas].nb.includes(q.c)) && q.ty !== 'robot' && !q.down) {
      const hm = tacHelmetDmgMult(q);
      q.hp = Math.max(0.1, q.hp - 0.45 * hm);
      if (q.hp < 0.3) tacDown(inc, B, q, '瓦斯爆炸');
    }
}
