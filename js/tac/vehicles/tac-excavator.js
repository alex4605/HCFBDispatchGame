// 營建義消：平常開工程機具的義消，用拖板車把怪手載到倒塌現場，把上層的樓板和碎塊搬開
// 怪手不能直接往可能有活人的地方挖：先由搜救組探測、搜過或架好支撐，有人的地方跟著指揮手慢慢挖
// 火燒塌的建物，火壓下來後由怪手翻開瓦礫，讓外圍的水打到底下的悶燒。民間怪手（borrow.js）是另外一種來源，兩者不疊加
'use strict';

/** 怪手的手臂伸得到幾層樓 */
const TAC_EXC_F = 3;
/** 移動、清一處瓦礫、有人的地方慢慢挖、翻開火場瓦礫（模擬秒） */
const TAC_EXC_T = { go: 4, dig: 14, slow: 24, turn: 10 };
/** 搬開後，搜索、支撐與破壞救援快多少 */
const TAC_EXC_RATE = 1.5;
/** 義消到齊後，還要把怪手開上拖板車（模擬秒） */
const TAC_EXC_LOAD = 20;
/** 多久後 SOP 會自己請求（模擬秒） */
const TAC_EXC_ASK = 5;

/** 怪手搆得到的樓層 @param {any} B @param {number} f */
const tacExcReach = (B, f) => f >= B.bf && f < B.bf + TAC_EXC_F;
/** 有沒有怪手能處理的瓦礫 @param {any} B */
const tacExcFit = (B) =>
  !B.ship &&
  !B.water &&
  !B.hoax &&
  (B.cells.some((/** @type {any} */ x) => x.rub && tacExcReach(B, x.f)) ||
    !!(B.cz && [...B.cz].some((f) => tacExcReach(B, f))));
/** 上層搬開的瓦礫作業比較快；跟民間怪手取較快的，不疊加 @param {any} inc @param {any} x */
const tacExcRate = (inc, x) => Math.max(hvyRate(inc), x.clr ? TAC_EXC_RATE : 1);

/** 請求營建義消 @param {any} inc @param {any} B */
function tacExcCall(inc, B) {
  if (B.exc || !tacExcFit(B)) return false;
  const m = civMetrics(civSectorOfInc(inc)),
    eta = Math.round(m ? (m.etaMin + m.etaMax) / 2 : 120) + TAC_EXC_LOAD;
  B.exc = { on: 0, at: S.t + eta, f: B.bf, c: -1, to: null, act: '', t: 0, n: 0 };
  if (tacSayGap(inc, 'excAsk', 600))
    radio(inc, '受理', '已聯絡營建義消分隊，拖板車載怪手過去，約 ' + tacRS(eta) + '到。');
  tacEvt(inc, B, 'info', '請求營建義消（怪手）');
  return true;
}

/** 這一處能不能動怪手：下面的狀況要先確認過 @param {any} x */
const tacExcClear = (x) => !!(x.shore || (!(x.vic > 0) && (x.loc || x.srch >= 1)));
/** 有沒有人正從外圍射水 @param {any} B */
const tacExcWet = (B) =>
  B.sq.some((/** @type {any} */ q) => !q.down && q.line && q.pf > 0 && ['sky', 'trans', 'master'].includes(q.task));
/** 有隊員在那裡作業：沒架支撐時怪手不能過去挖，架好了就一起做，隊員先退開 @param {any} B @param {any} x */
const tacExcMan = (B, x) => B.sq.some((/** @type {any} */ q) => q.f === x.f && q.c === x.c && q.ty !== 'robot');
/** 下一處要處理的瓦礫：有人的先，火場的瓦礫等火壓下來 @param {any} B */
function tacExcPick(B) {
  const L = B.cells.filter((/** @type {any} */ x) => tacExcReach(B, x.f)),
    rub = L.filter(
      (/** @type {any} */ x) =>
        x.rub && !x.clr && tacExcClear(x) && (x.shore || !tacExcMan(B, x)) && (x.vic > 0 || x.srch < 1),
    ),
    hot = L.filter(
      (/** @type {any} */ x) =>
        B.cz &&
        B.cz.has(x.f) &&
        x.ty === 'room' &&
        !x.dug &&
        !tacExcMan(B, x) &&
        x.h < 0.45 &&
        (x.h > 0.02 || x.emb > 0),
    );
  rub.sort((/** @type {any} */ a, /** @type {any} */ b) => (b.vic > 0 ? 1 : 0) - (a.vic > 0 ? 1 : 0));
  return rub[0] || hot[0] || null;
}

/** @param {any} inc @param {any} B @param {number} dt */
function tacExcStep(inc, B, dt) {
  const E = B.exc;
  if (!E) {
    if (S.t - B.t0 > TAC_EXC_ASK && !inc.train && tacExcFit(B) && (!B.played || tacSopOn(inc, B))) tacExcCall(inc, B);
    return;
  }
  if (!E.on) {
    if (S.t < E.at || B.done) return; // 收尾之後才到的就直接回去，不再下板
    E.on = 1;
    if (tacSayGap(inc, 'excOn', 600))
      radio(inc, '營建義消', '營建義消到了，怪手正在下板。要挖哪裡先跟我們說，底下有人的地方我們會慢慢挖。');
    tacEvt(inc, B, 'milestone', '營建義消的怪手到場');
    return;
  }
  if (!E.to) {
    const x = tacExcPick(B);
    if (!x) {
      if (!E.wait && B.cells.some((/** @type {any} */ y) => y.rub && !y.clr && y.srch < 1 && tacExcReach(B, y.f))) {
        E.wait = 1;
        radio(inc, '營建義消', '我們先不挖，等搜救組探測過或架好支撐，確定不會壓到人再動。');
      }
      return;
    }
    Object.assign(E, { to: [x.f, x.c], act: 'go', t: TAC_EXC_T.go, wait: 0 });
    return;
  }
  E.t -= dt;
  if (E.t > 0) return;
  const x = tacCel(B, E.to[0], E.to[1]),
    nm = tacNm(B, x.f, x.c);
  if (E.act === 'go') {
    [E.f, E.c] = E.to;
    E.act = 'dig';
    E.t = !x.rub ? TAC_EXC_T.turn : x.vic > 0 ? TAC_EXC_T.slow : TAC_EXC_T.dig;
    return;
  }
  E.n++;
  if (x.rub) {
    x.clr = 1;
    radio(
      inc,
      '營建義消',
      x.vic > 0 ? nm + '上面的樓板吊開了，剩下的換你們用手挖。' : nm + '上層的瓦礫搬開了，可以進去搜。',
    );
  } else {
    // 邊挖邊射水才壓得下去；沒有水線跟著，悶燒的東西一見空氣又燒起來
    const wet = tacExcWet(B);
    Object.assign(x, { dug: 1, deep: 0, big: 0, emb: 0, ovh: 1, h: wet ? x.h * 0.5 : Math.min(0.6, x.h + 0.12) });
    radio(
      inc,
      '營建義消',
      wet ? nm + '的瓦礫翻開了，水有跟上，煙小了。' : nm + '一翻開又冒火了！水線要跟著我們，邊挖邊打水！',
    );
  }
  tacEvt(inc, B, 'info', '怪手清開' + nm);
  E.to = null;
  E.act = '';
}

/** 側欄「結構與設施」的一列 @param {any} B */
function tacExcHTML(B) {
  const E = B.exc;
  if (!E && !tacExcFit(B)) return '';
  const x = E && E.to ? tacCel(B, E.to[0], E.to[1]) : null;
  return (
    '<div class="row"><span>營建義消</span><span>' +
    (!E
      ? '<button data-texc="1" title="開怪手來清瓦礫：搬開上層後，搜索、支撐與破壞救援都比較快；火場的瓦礫也能翻開">請求怪手</button>'
      : !E.on
        ? '前往中 ' + tacRS(Math.max(0, E.at - S.t))
        : x
          ? (E.act === 'go' ? '開往' : x.vic > 0 ? '慢慢挖' : '清理') + esc(tacNm(B, x.f, x.c))
          : tacExcPick(B)
            ? '準備中'
            : E.wait
              ? '等搜救組先探測或架支撐'
              : '待命（已清 ' + E.n + ' 處）') +
    '</span></div>'
  );
}
