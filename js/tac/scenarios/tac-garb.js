// 戰術指揮：垃圾車火警——火在壓縮過的垃圾裡面，車斗關著時外面射水只壓得住表面。
// 兩種做法擇一：請司機把整車垃圾卸在路上翻開打（快，但會短暫燒大、之後要清路面），或從投入口往裡面灌水（路面乾淨，但久、耗水）
'use strict';

Object.assign(TACK, {
  garbtruck: { f: [1, 1], lay: 'yard', yard: 'road', k: [2, 3], b: 0, out: 1, vic: [0, 0], sc: 'garb' },
});
Object.assign(TAC_RK, { garb: { n: '垃圾車車斗', fk: 1.3, sr: 0.8 } });
Object.assign(TAC_YFU, { garb: 1.8 });

/** 車斗還關著時，外面射水最多把火壓到這個程度 */
const TAC_GARB_MIN = 0.22;
/** 卸料、從投入口灌水、清路面各要幾秒 */
const TAC_GARB_T = { dump: 12, flood: 40, clean: 22 };

const tacGarbOn = (B) => !!(B.sc && B.sc.k === 'garb');
const tacGarbX = (B) => tacCel(B, 0, B.garb.c);
const tacGarbCab = (B) => B.cells.find((x) => B.L.N[x.c].kind === 'cab');
/** 正在對車斗射水的小組 */
const tacGarbHose = (B) =>
  B.sq.find((q) => !q.down && q.f === 0 && q.c === B.garb.c && q.line && q.pf > 0 && q.task !== 'overhaul');

/** 開場：回傳起火的空間 @param {Incident} inc @param {TacticalState} B @param {any[]} rooms */
function tacGarbInit(inc, B, rooms) {
  const o = rooms.find((n) => n.kind === 'garb'),
    x = tacCel(B, 0, o.c);
  x.h = 0.45 + rng() * 0.15;
  x.s = 0.7;
  x.deep = 1;
  const li = /爆|啪啪|行動電源/.test(tacTxt(inc)) || rng() < 0.4 ? 1 : 0;
  // 卸在車尾後方（車頭的另一側）的車道
  const cab = B.L.N[tacGarbCab(B).c],
    r = cab.gx < o.gx,
    end = r ? o.gx + o.gw : o.gx;
  const back = B.L.N.filter((n) => n.lane && !n.walk && n.gy < o.gy + o.gh - 0.05 && n.gy + n.gh > o.gy + 0.05);
  const d = (/** @type {any} */ n) => Math.abs((r ? n.gx : n.gx + n.gw) - end);
  back.sort((a, b) => d(a) - d(b));
  B.garb = { c: o.c, to: back[0].c, st: 'shut', t: 0, li, clean: 0 };
  B.sc.brief =
    '垃圾車火警：火在車斗裡壓緊的垃圾中間，外面射水只壓得住表面。先控制火勢、保護兩側店面與車輛，' +
    '再請司機把垃圾卸在路上翻開打，或是從車尾投入口往裡面灌水。' +
    (li ? '有人聽到爆裂聲，垃圾裡可能有鋰電池。' : '');
  return o;
}

/** 開始卸料或灌水；不能做時回傳原因 @param {Incident} inc @param {TacticalState} B @param {string} k */
function tacGarbGo(inc, B, k) {
  const G = B.garb;
  if (G.st !== 'shut') return '';
  const no = tacGarbNo(B, k);
  if (no) return no;
  G.st = k;
  G.t = TAC_GARB_T[k];
  if (k === 'dump') radio(inc, '清潔隊', '好，我把車斗頂起來，垃圾倒在車子後面，後面的人先讓開！');
  else radio(inc, '指揮官', '不卸料，打開投入口往車斗裡面灌水，水線不要停。');
  tacEvt(inc, B, 'info', k === 'dump' ? '垃圾車開始卸料' : '打開投入口灌水');
  return '';
}
/** 現在不能做的原因 */
function tacGarbNo(B, k) {
  if (k === 'dump' && tacGarbCab(B).h >= 0.45) return '車頭也在燒，司機不能上車操作：先滅車頭';
  if (k === 'dump' && B.garb.hyd) return '油壓管已經燒斷，車斗頂不起來';
  return '';
}

/** @param {Incident} inc @param {TacticalState} B @param {number} dt */
function tacGarbStep(inc, B, dt) {
  if (!tacGarbOn(B)) return;
  const G = B.garb,
    x = tacGarbX(B),
    shut = G.st === 'shut' || G.st === 'flood' || G.st === 'dump';
  // 車斗關著：表面壓下去了，裡面還在燒
  if (shut && x.bd && x.h < TAC_GARB_MIN) {
    x.h = TAC_GARB_MIN;
    x.emb = 0;
    if (!G.tip) {
      G.tip = 1;
      radio(inc, '現場', '車斗外面的火壓下來了，裡面還在燒，水進不去，要卸料或從投入口灌水。');
      tacDecide(
        inc,
        B,
        'garb',
        '車斗裡面的火要怎麼打？',
        '垃圾壓得很緊，外面射水進不去。' + (G.li ? '裡面可能有鋰電池。' : ''),
        [
          ['卸在路上翻開打', '約 12 秒卸完，滅得快，會先燒大一下，之後要清路面', (i, b) => tacGarbGo(i, b, 'dump')],
          [
            '從投入口灌水',
            '要一組水線持續灌約 40 秒，垃圾沒有翻開，殘火處理比較久',
            (i, b) => tacGarbGo(i, b, 'flood'),
          ],
        ],
      );
    }
  }
  // 油壓管被燒久了會斷，之後只能灌水
  if (G.st === 'shut' && !G.hyd && x.h > 0.7 && (G.hot = (G.hot || 0) + dt) > 90) {
    G.hyd = 1;
    radio(inc, '清潔隊', '車斗頂不起來，油壓管應該燒斷了！');
    tacEvt(inc, B, 'warn', '垃圾車油壓管燒斷，不能卸料');
  }
  // 沒有玩家決定時，標準作業自己處理
  if (G.st === 'shut' && G.tip && !B.dec && (G.wait = (G.wait || 0) + dt) > 20 && (B.sop || !B.played))
    tacGarbGo(inc, B, tacGarbNo(B, 'dump') ? 'flood' : 'dump');
  if (G.st === 'dump') {
    G.t -= dt;
    if (G.t <= 0) tacGarbDumped(inc, B);
  } else if (G.st === 'flood') {
    if (tacGarbHose(B)) G.t -= dt;
    if (G.t <= 0) {
      G.st = 'open';
      if (G.li) x.li = 1;
      radio(inc, '現場', '投入口開始有水溢出來，車斗裡面灌滿了，可以把剩下的火收掉。');
      tacEvt(inc, B, 'milestone', '車斗灌水完成');
    }
  } else if (G.st === 'open' && G.pile && !G.clean) {
    const y = tacCel(B, 0, G.to);
    if (x.h < 0.04 && y.h < 0.04 && !x.emb && !y.emb) {
      G.clean = 1;
      G.t = TAC_GARB_T.clean;
      radio(inc, '清潔隊', '火都熄了，我們用鏟子跟另一台車把垃圾收走，再沖洗路面。');
    }
  } else if (G.clean === 1) {
    G.t -= dt;
    if (G.t <= 0) {
      G.clean = 2;
      tacCel(B, 0, G.to).fu = 0;
      radio(inc, '清潔隊', '路面清乾淨了，謝謝你們。');
      tacEvt(inc, B, 'milestone', '路面垃圾清除完成');
    }
  }
}

/** 垃圾倒出來：車斗空了，火散在路上；短暫燒大，但水打得到 */
function tacGarbDumped(inc, B) {
  const G = B.garb,
    x = tacGarbX(B),
    y = tacCel(B, 0, G.to);
  G.st = 'open';
  G.pile = 1;
  x.deep = 0;
  x.fu = Math.min(x.fu, 0.35);
  x.h = Math.min(x.h, 0.2);
  y.fu = 1;
  y.v = 1;
  y.bd = 1;
  y.h = Math.min(0.75, 0.5 + (G.li ? 0.15 : 0));
  y.s = 0.5;
  // 小組在車尾：沒退開會被熱氣燙到
  for (const q of B.sq)
    if (tacIn(q) && !q.down && q.c === G.to && q.ty !== 'robot') {
      q.hp = Math.max(0.35, q.hp - 0.12);
      radio(inc, q.cs, '垃圾倒下來火一下子變大，我們先退後再打！');
    }
  radio(
    inc,
    '現場',
    '垃圾倒在' + tacNm(B, 0, G.to) + '，' + (G.li ? '看到幾顆鼓起來的行動電源，先夾出來泡水桶。' : '翻開直接打。'),
  );
  tacEvt(inc, B, 'milestone', '垃圾車卸料完成', 0, [0, G.to]);
}

/** 標準作業：路上那堆先打 */
function tacGarbAI(inc, B, free, take) {
  if (!tacGarbOn(B) || !B.garb.pile) return;
  const y = tacCel(B, 0, B.garb.to);
  if (y.h < 0.05 || B.sq.some((q) => q.task === 'attack' && q.tc === y.c && !q.down)) return;
  const r = free.find((q) => q.ty === 'pump' && !q.vol);
  if (r && tacOrder(inc, r, 'attack', 0, y.c, 1)) take(r);
}

/** 「下一步」：車斗還關著時，說清楚要按哪個按鈕 @param {TacticalState} B @returns {TacHow | null} */
function tacGarbHow(B) {
  if (!tacGarbOn(B)) return null;
  const G = B.garb,
    at = { f: 0, c: G.c };
  if (!G.tip && G.st === 'shut') return null;
  if (B.dec && B.dec.id === 'garb') return { how: '火在車斗裡面，外面射水打不到：先在下面的決策選怎麼打', ...at };
  if (G.st === 'shut')
    return {
      how:
        '火在車斗裡面，外面射水打不到：到「結構與設施」按「' +
        (tacGarbNo(B, 'dump') ? '從投入口灌水' : '卸在路上') +
        '」' +
        (tacGarbNo(B, 'dump') ? '' : '，或「從投入口灌水」'),
      ...at,
    };
  if (G.st === 'dump') return { how: '清潔隊正在卸料，小組先不要站在車尾後方', ...at };
  if (G.st === 'flood')
    return {
      how: tacGarbHose(B)
        ? '正在往車斗灌水，再約 ' + tacRS(G.t) + '，水線不要停'
        : '投入口打開了：派一組幫浦組對' + tacNm(B, 0, G.c) + '「' + tacBN(B, 'attack') + '」，持續灌水',
      ...at,
    };
  return null;
}
/** 結案清單：路面 @param {TacticalState} B @returns {any[]} */
function tacGarbItems(B) {
  if (!tacGarbOn(B) || !B.garb.pile) return [];
  const G = B.garb;
  return [
    {
      ok: G.clean === 2,
      tx: G.clean === 2 ? '路面已清空' : '路面有垃圾',
      how: G.clean === 1 ? '清潔隊正在收垃圾、沖洗路面，再約 ' + tacRS(G.t) : '火與餘燼都清掉後，清潔隊會來收垃圾',
      f: 0,
      c: G.to,
    },
  ];
}

const TAC_GARB_ST = { shut: '關著，火在裡面', dump: '卸料中', flood: '灌水中', open: '已打開' };
function tacGarbHTML(inc, B) {
  if (!tacGarbOn(B)) return '';
  const G = B.garb;
  let h =
    '<div class="row"><span>垃圾車車斗</span><span>' +
    TAC_GARB_ST[G.st] +
    (G.st === 'dump' || (G.st === 'flood' && tacGarbHose(B)) ? '（約 ' + tacRS(G.t) + '）' : '') +
    (G.st === 'flood' && !tacGarbHose(B) ? '（要有水線）' : '') +
    '</span></div>';
  if (G.st === 'shut') {
    const no = tacGarbNo(B, 'dump');
    h +=
      '<div class="row"><span>車斗處理</span><span>' +
      '<button data-tgarb="dump"' +
      (no ? ' disabled title="' + esc(no) + '"' : ' title="約 12 秒卸完，滅得快，會先燒大一下，之後要清路面"') +
      '>卸在路上</button> ' +
      '<button data-tgarb="flood" title="一組水線持續灌約 40 秒，殘火處理比較久">從投入口灌水</button></span></div>';
    if (no) h += '<div class="sub">' + esc(no) + '</div>';
  }
  if (G.pile)
    h +=
      '<div class="row"><span>路面垃圾</span><span>' + ['待清除', '清除中', '已清空'][G.clean || 0] + '</span></div>';
  return h;
}

function tacGarbCiv(inc, B, k) {
  if (!tacGarbOn(B)) return undefined;
  const G = B.garb;
  if (k === 'open')
    return G.li
      ? ['我按壓縮的時候裡面「砰」一聲，接著就開始冒煙。', '最近常常有人把行動電源包在垃圾袋裡丟。']
      : ['我收到一半後面就在冒煙，滅火器噴完了還是一直冒。', '可能是有人把沒熄的炭丟進來。'];
  if (k === 'who') return '我們三個隊員都下車了，倒垃圾的民眾也都退開了。';
  if (k === 'fire') {
    B.ocKnown = 1;
    return '火在車斗中間，垃圾壓得很緊，從外面看不到火。';
  }
  if (k === 'gas') return '車子燒柴油，油箱在車頭後面。車斗要用油壓才頂得起來。';
  if (k === 'lock') return '投入口打開了就可以灌水；要卸料的話我來操作。';
  if (k === 'layout') return '後面這段路是空的，要卸料可以倒在那裡。';
  return undefined;
}

const tacGarbDone = (B) =>
  tacGarbOn(B)
    ? B.garb.pile
      ? '垃圾車火勢撲滅，卸下的垃圾翻開澆熄，路面清理完成'
      : '垃圾車車斗灌水完成、殘火處理完成'
    : '';

/** 車斗與路上的垃圾堆 */
function tacGarbDraw(g, _G, B, n, x, r, k, dark, rnd) {
  if (!tacGarbOn(B)) return false;
  const G = B.garb;
  if (k === 'garb') {
    const up = G.st === 'dump' || G.pile;
    tacLongVeh(g, B, n, r, 5.4, { k: 'truck', col: '#3a5a8a', all: 8 }, dark, (cx, cy, l, w) => {
      g.fillStyle = '#c9a227';
      scRR(g, cx, cy, l, w, w * 0.14);
      g.fill();
      g.fillStyle = '#e8e4d8';
      g.fillRect(cx, cy + w * 0.42, l * 0.86, w * 0.16);
      g.fillStyle = up ? '#14130f' : '#4a4f55';
      g.fillRect(cx + l * 0.82, cy + w * 0.08, l * 0.16, w * 0.84);
    });
    return true;
  }
  if (n.c === G.to && G.pile && G.clean !== 2) {
    const cols = x.char > 0.5 ? ['#1c1a17', '#26221d'] : ['#5b6f8f', '#8a7f6a', '#6d8a5b', '#a9a294'];
    const w = Math.min(r[2], r[3] * 1.5),
      x0 = B.L.N[G.c].gx > n.gx ? r[0] + r[2] - w : r[0];
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4,
        d = Math.sqrt(i / 26);
      g.fillStyle = cols[i % cols.length];
      g.beginPath();
      g.ellipse(
        x0 + w * (0.5 + 0.42 * d * Math.cos(a)),
        r[1] + r[3] * (0.5 + 0.36 * d * Math.sin(a)),
        r[3] * 0.1,
        r[3] * 0.075,
        a,
        0,
        TAU,
      );
      g.fill();
    }
    return true;
  }
  return false;
}

registerTacScenario({
  id: 'garb',
  priority: 82,
  step: tacGarbStep,
  ai: tacGarbAI,
  readyDone: (B) => !tacGarbOn(B) || !B.garb.pile || B.garb.clean === 2,
  civ: tacGarbCiv,
  done: tacGarbDone,
  structHTML: tacGarbHTML,
  draw: tacGarbDraw,
});
