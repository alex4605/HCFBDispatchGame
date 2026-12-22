// 現場作業：救護車請求、詢問住戶與報案人、民眾疏散、瓦斯（站點與緊急救護在 tac-ops.js）
'use strict';

// 請求救護車（玩家按鈕或救護組長自動）
function tacAmbReq(inc, B, quiet) {
  if (inc.req) {
    if (!quiet) msg = '已有一則現場請求等待回覆';
    return false;
  }
  const histQ = inc.hist && inc.hist.med ? inc.hist.med.queue : [];
  const totN = B.pts.length + histQ.length;
  const red = B.pts.some((p) => p.sev === 'red') || histQ.some((p) => p.sev === 'red');
  inc.req = {
    t: 'need',
    s:
      (inc.hist ? '總覽醫療站與作業區共 ' : '現場傷患 ') +
      totN +
      ' 名待送醫，請求增派救護車' +
      (red ? '（含 EMT-P）' : '') +
      '。',
    c: '91',
    als: red ? 1 : 0,
    cs: inc.hist ? '醫療站' : '救護組',
  };
  inc.reqT = 22;
  radio(inc, inc.hist ? '醫療站' : '救護組', inc.req.s);
  B.ambT = 40;
  return true;
}
const tacAmbFree = (inc, B) =>
  onScene(inc)
    .filter((u) => isAmb(u) && u.st === 'work' && !tacStnBusy(B, u.id) && !u.load)
    .reduce((a, u) => a + (u.code === '95' ? 3 : 1), 0);
// 現場民眾：剛到場時有避難出來的住戶或管理員可詢問屋內資訊（答案可能不完全正確）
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
    const o = typeof TAC_CIV_KIND !== 'undefined' && TAC_CIV_KIND[B.k];
    if (o && o.q && o.q[k]) return o.q[k];
  }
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
function tacCivInit(inc, B) {
  B.civ = { n: 1 + (rng() < 0.5 ? 1 : 0), asked: {}, until: S.t + 240, log: null };
}
// 現場民眾的身分（依建物用途或案類）
function tacCivWho(inc) {
  const k = inc.k;
  if (inc.tac && inc.tac.sdb) return '自衛消防隊';
  return /nursing|hospfire/.test(k)
    ? '護理人員'
    : /fact|warehouse|chemfire|tinfire|wastefire|majorind|gasstn|chem|machine/.test(k)
      ? '員工'
      : /dept|market/.test(k)
        ? '店員'
        : /dorm/.test(k)
          ? '移工'
          : /drown|swift|flood|rip|fishing|diveacc/.test(k)
            ? '目擊民眾'
            : /active|hostage|standoff/.test(k)
              ? '逃出民眾'
              : /rtc|pileup|buscrash|kidcar|car/.test(k)
                ? '目擊駕駛'
                : /train/.test(k)
                  ? '站務員'
                  : /schoollab/.test(k)
                    ? '老師'
                    : /pool/.test(k)
                      ? '救生員'
                      : /crane|sinkhole|sewer|confined|drainfall/.test(k)
                        ? '工班領班'
                        : /crowd|elec|powerline|foodpois/.test(k)
                          ? '現場人員'
                          : /hifire|skyscraper|lift|height|balcony|forced/.test(k)
                            ? '管理員'
                            : '住戶';
}
// 進入戰術畫面時，民眾先主動描述現場基本狀況（像 119 報案通話）；之後的詢問也接在同一段對話
function tacCivOpen(inc, B) {
  if (!B.civ || B.civ.log) return;
  const L = (B.civ.log = []),
    who = tacCivWho(inc),
    say = (s) => {
      L.push({ w: '民', s });
      inc.log.push({ w: '民', s: '（現場' + who + '）' + s, t: S.t - inc.t0 });
    },
    me = (s) => {
      L.push({ w: '場', s });
      inc.log.push({ w: '場', s: '（現場指揮官）' + s, t: S.t - inc.t0 });
    };
  me('我是消防隊現場指揮官，' + (B.out ? '現場' : '裡面') + '的狀況可以跟我說嗎？');
  if (B.sdb && !B.sc) {
    for (const s of tacSdbOpen(B)) say(s);
    me('收到，請自衛消防編組到指揮站待命，協助引導。');
    B.civ.next = S.t + 5;
    return;
  }
  if (B.sc) {
    for (const s of tacScCiv(inc, B, 'open')) say(s);
    me('收到，請先退到安全的地方，有其他狀況再告訴我們。');
    B.civ.next = S.t + 5;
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
    me('收到，我們會逐層查證，請先在外面等。');
    return;
  }
  if (tacNoFire(B)) {
    say('聽見' + tacFlr(B, B.hint >= 0 ? B.hint : B.of) + '住警器一直在響，但沒有看到煙或火光，敲門都沒人應。');
    me('收到，我們馬上上樓查證並確認住戶安全。');
    B.civ.next = S.t + 5;
    return;
  }
  const f = rng() < 0.85 ? B.of : Math.max(B.bf, Math.min(B.F - 1, B.of + (rng() < 0.5 ? -1 : 1)));
  const st = B.cells.filter((x) => x.ty === 'stair' && x.s > 0.3).length;
  let s =
    (f < B.bf ? '地下室' : tacFlr(B, f)) +
    '在燒，' +
    (B.cells.some((x) => x.h > 0.5) ? '看得到火光，' : '') +
    (st ? '樓梯間都是煙，' : '煙很大，') +
    '我是從' +
    (f > B.bf ? '樓梯' : '門口') +
    '跑出來的。';
  say(s);
  say(
    B.vtot > 0
      ? rng() < 0.65
        ? '裡面好像還有人沒出來！拜託快一點！'
        : '我不確定大家有沒有都出來。'
      : rng() < 0.8
        ? '我們這邊的人都出來了。'
        : '不知道樓上還有沒有人。',
  );
  if (B.gas !== undefined && rng() < 0.35) say('廚房好像有瓦斯桶，要小心。');
  me('收到，請先退到警戒線外，有其他狀況再告訴我們。');
  B.civ.next = S.t + 5;
}
// 對談自動進行：指揮官每隔約 6 秒依序追問下一個問題（不需玩家按按鈕），民眾離開或問完為止
function tacCivStep(inc, B) {
  if (!tacCivOn(B)) return;
  if (!B.civ.log) {
    tacCivOpen(inc, B);
    return;
  }
  if (S.t < (B.civ.next || 0)) return;
  const a = TAC_ASK.find((x) => !B.civ.asked[x.k]);
  if (!a) return;
  tacAsk(inc, B, a.k);
  B.civ.next = S.t + 6;
}
const tacCivOn = (B) => B.civ && S.t < B.civ.until && Object.keys(B.civ.asked).length < TAC_ASK.length;
function tacAsk(inc, B, k) {
  if (!tacCivOn(B) || B.civ.asked[k]) return;
  B.civ.asked[k] = 1;
  tacCivOpen(inc, B);
  const who = tacCivWho(inc),
    say = (s) => {
      B.civ.log.push({ w: '民', s });
      inc.log.push({ w: '民', s: '（現場' + who + '）' + s, t: S.t - inc.t0 });
    },
    Q = tacAskQ(B, k);
  B.civ.log.push({ w: '場', s: Q });
  inc.log.push({ w: '場', s: '（現場指揮官）' + Q, t: S.t - inc.t0 });
  if (B.sc) {
    const a = tacScCiv(inc, B, k);
    if (a) say(a);
    return;
  }
  if (B.sdb) {
    const a = tacSdbAsk(inc, B, k);
    if (a) {
      say(a);
      return;
    }
  }
  if (k === 'who') {
    const rs = B.cells.filter((x) => x.ty === 'room' && x.vic + x.hid > 0),
      told = [];
    for (const x of rs)
      if (rng() < 0.75) {
        x.rep = 1;
        told.push(tacNm(B, x.f, x.c));
      }
    if (rng() < 0.15) {
      const x = pick(B.cells.filter((y) => y.ty === 'room' && !y.vic && !y.hid));
      if (x) {
        x.rep = 1;
        told.push(tacNm(B, x.f, x.c));
      }
    }
    if (B.roofV) told.push('頂樓屋頂（有人往上跑）');
    say(
      told.length
        ? '我知道還有人在' + told.join('、') + '，拜託快去救！'
        : B.hoax
          ? '應該沒有人，我們都出來了，我也沒看到火。'
          : '我們這戶都出來了，其他人我不確定。',
    );
  } else if (k === 'fire') {
    if (B.hoax) {
      say('我沒看到火，只是聞到怪味道，有人說那層在冒煙。');
      return;
    }
    if (tacNoFire(B)) {
      B.ocKnown = 1;
      say('通報的位置就在' + tacNm(B, B.of, B.oc) + '，沒有看到火或煙，但敲門沒人回應。');
      return;
    }
    const oc = rng() < 0.85 ? B.oc : B.L.N[B.oc].nb.find((o) => B.L.N[o].ty === 'room') || B.oc;
    B.ocKnown = 1;
    const nm = tacNm(B, B.of, oc);
    say(
      '是從' +
        nm +
        (tacK(B, B.of, oc) === 'kitchen' && !nm.includes('廚房') ? '（廚房）' : '') +
        '那邊燒起來的，煙很大。',
    );
  } else if (k === 'gas') {
    if (B.gas !== undefined) {
      B.gasK = 1;
      say('有！' + tacNm(B, B.gasF, B.gas) + '有一桶瓦斯，你們要小心。');
    } else say(tacNoFire(B) ? '沒有聞到瓦斯味，也沒有看到漏電或危險物品。' : '應該沒有，這棟都是天然氣管線。');
  } else if (k === 'lock') {
    if (B.openPerim) {
      say('現場是開放式露天區域，沿馬路都可以直接進去，沒有門鎖。');
      return;
    }
    for (const e of B.ents) e.known = 1;
    const lk = B.ents.filter((e) => e.lock);
    if (!lk.length) {
      say(B.fenced ? '圍籬閘門都開著沒上鎖，可以直接進去。' : '門都沒鎖，可以直接進去。');
      return;
    }
    if (rng() < 0.5) {
      const e = lk[0];
      e.lock = 0;
      if (e.gate) e.open = 1;
      say(
        TAC_SDN[e.side] +
          '側的' +
          (e.gate ? e.gateNm || '閘門' : '鐵捲門') +
          '我有鑰匙／遙控器，我幫你們打開。' +
          (lk.length > 1 ? '其他門是鎖著的。' : ''),
      );
    } else
      say(
        lk.map((e) => TAC_SDN[e.side] + '側' + (e.gate ? e.gateNm || '閘門' : '')).join('、') +
          '是鎖著的，我沒有鑰匙。',
      );
  } else if (k === 'layout') {
    say(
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
        '。',
    );
  }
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
    y.h = Math.min(1, Math.max(y.h, 0.4) + 0.3);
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
