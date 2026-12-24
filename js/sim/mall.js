// 臨危受命：第 30 天深夜的老商場火警（docs/PLAN-rescue-mode.md 第六節）
// 案件規模固定，結果看準備：附近分隊換車沒有、勤指有幾席（決定水車多快到齊）、有沒有先複查
// 選址與結果都不使用亂數；戰術場景沿用百貨公司火警
'use strict';

const MALL_DAY = 30;
const MALL_NOTE = 3; // 前幾天出現預兆
const MALL_CLOCK = 22 * 60 + 30; // 起火時刻（這個時間之後的第一刻）
const MALL_N = '富安商場';
const MALL_STN = '前津';
const MALL_CITY = ['前津', '苓和']; // 最先趕到的兩個分隊
// 交給現場處理時：四輛水車（兩組攻擊線加供水）在幾秒內到齊就來得及；複查過、附近分隊重建過各多撐幾秒
const MALL_PUMP = 4;
const MALL_ARR = { base: 42, chk: 8, stn: 8 };
const MALL_VIC = { base: 75, k: 12 }; // 親自指揮時，受困者大約撐幾秒：沒有準備的底數，每多 1 秒餘裕再加幾秒

/**
 * at：起火日；x,y：位置；chk：派人複查的日子；id：案件；arr：四輛水車到齊的秒數；res：結果（lost 有人沒能出來）
 */
function mallEnsure() {
  if (!legacyRescue()) return null;
  if (!S.mall) {
    const c = mallSite();
    // 這個功能加入前的存檔已經過了第 30 天：改成三天後，預兆照樣出現
    S.mall = {
      at: Math.max(MALL_DAY, S.day > MALL_DAY - MALL_NOTE ? S.day + MALL_NOTE : 0),
      x: c[0],
      y: c[1],
      chk: 0,
      id: 0,
      arr: 0,
      res: null,
    };
  }
  return S.mall;
}

/** 商場的位置：前津分隊轄區裡、離分隊約 7 格的市區 */
function mallSite() {
  const si = SPOT.findIndex((s) => s.n === MALL_STN),
    p = SPOT[si].x;
  let b = null,
    bd = Infinity;
  for (const c of SPAWNC) {
    const d = Math.abs(Math.abs(c[0] - p[0]) + Math.abs(c[1] - p[1]) - 7);
    if (d >= bd || zoneOf(c[0], c[1]) !== 'city' || LMKC.has(K(c[0], c[1])) || kpiHome(c[0], c[1], NST0) !== si)
      continue;
    const a = nbRoad(c[0], c[1]);
    if (!a || getF({ ax: a[0], ay: a[1] }, 1).D[K(p[0], p[1])] === INF) continue;
    b = c;
    bd = d;
  }
  return b || SPAWNC[0];
}

/** 預兆已出現、還沒起火 */
const mallNoted = () => {
  const M = mallEnsure();
  return !!M && !M.id && S.day >= M.at - MALL_NOTE;
};
const mallIs = (inc) => !!(S.mall && S.mall.id && inc.id === S.mall.id && !inc.train);

/** 派人複查：清掉安全門前的雜物、修好警報與撒水 */
function mallCheck() {
  if (mallNoted() && !S.mall.chk) S.mall.chk = S.day;
}

/** 每步：到了那天深夜就起火；記下四輛水車到齊的時間；親自指揮時，受困者的狀況隨時間變差 @param {number} dt */
function mallStep(dt) {
  const M = mallEnsure();
  if (!M || M.res) return;
  if (M.id) {
    const inc = findInc(M.id);
    if (!inc) return;
    if (!M.arr && S.units.filter((u) => u.inc === inc.id && u.parked && CODE[u.code].cap).length >= MALL_PUMP)
      M.arr = Math.max(1, Math.round(S.t - inc.t0));
    if (inc.tac) {
      const w = dt / (MALL_VIC.base + (mallLimit() - MALL_ARR.base) * MALL_VIC.k);
      for (const x of inc.tac.cells) if (x.vic > 0) x.vh -= w;
    }
    return;
  }
  // 特殊日或訓練進行中就延到隔天晚上
  if (S.day < M.at || gameMinOfDay() < MALL_CLOCK || TRAIN.inc || (S.sday && S.sday.cur)) return;
  const a = nbRoad(M.x, M.y);
  LMK_NEXT = /** @type {any} */ ({ k: 'mall', n: MALL_N });
  try {
    const inc = makeInc(
      'deptfire',
      [M.x, M.y],
      a,
      'city',
      true,
      { ax: a[0], ay: a[1] },
      {
        nm: '老商場火警',
        sc: ['富安商場冒出很多煙，從四樓的窗戶一直出來', '裡面有人在整理明天的貨，還沒出來'],
        pm: { trap: 4 },
      },
    );
    if (!inc) return;
    M.id = inc.id;
    inc.need.push(G(['71'], 1, '救助器材車')); // 搜索量大，現場要能充填氣瓶
  } finally {
    LMK_NEXT = null;
  }
}

/** 戰術場景：老商場五層、沒有地下室；複查過的撒水一定會動，沒複查就沒有 */
function mallTac(T) {
  T.f = [5, 5];
  T.b = 0;
  T.ofF = 3; // 報案人說的四樓
  T.spk = S.mall.chk ? 2 : 0;
}

/** 附近兩個分隊完成重建的數量 */
const mallStnN = () => MALL_CITY.filter((n) => rbState(SPOT.findIndex((s) => s.n === n)) === 'done').length;
/** 四輛水車要在幾秒內到齊 */
const mallLimit = () => MALL_ARR.base + (S.mall.chk ? MALL_ARR.chk : 0) + mallStnN() * MALL_ARR.stn;

/** 結案或逾時（statsRecord 呼叫）：親自進過戰術畫面看實際救援，否則看水車來不來得及 */
function mallClose(inc, ok) {
  if (!mallIs(inc) || S.mall.res) return;
  const M = S.mall,
    Bs = inc.tacS && inc.tacS.length ? inc.tacS : inc.tac ? [inc.tac] : [];
  const lost = !ok ? 1 : Bs.length ? (Bs.some((B) => B.lost > 0) ? 1 : 0) : M.arr && M.arr <= mallLimit() ? 0 : 1;
  M.res = { day: S.day, lost };
  const k = lost ? -1 : 1;
  pubAdd(4 * k, MALL_N + '火警');
  hrMoraleEv(4 * k, MALL_N + '火警');
  councilNote(
    MALL_N + (lost ? '火勢撲滅，有人沒能出來' : '火勢撲滅，所有人都出來了'),
    M.arr ? MALL_PUMP + ' 輛水車 ' + M.arr + ' 秒到齊' : '水車沒有到齊',
    lost ? 'warn' : 'good',
  );
}

/** 主秘：前一天提醒、之後兩天說那晚的事；其他日子回傳空字串 @param {number} day */
function mallSecSay(day) {
  const M = mallEnsure();
  if (!M) return '';
  if (!M.id)
    return day !== M.at - 1
      ? ''
      : M.chk
        ? '富安商場您派人去複查過了。同仁說安全門前面清出三車的東西，警報也修好了。業主本來不太高興，後來自己跟著搬。'
        : '富安商場的格局跟凱歌路很像，火災預防科說安全門前面堆滿了貨。要不要派人去複查，等您一句話，火災預防科那一頁就能派。';
  if (!M.res) return '';
  if (day === M.res.day || day === M.res.day + 1)
    return M.res.lost
      ? '富安商場那邊，有人沒能出來。我知道您整晚都沒睡。我也沒有。'
      : '富安商場的人都出來了。我凌晨把凱歌路那份檔案拿出來，看了一會，又放回去。這次不一樣。';
  if (day === M.res.day + 2)
    return M.res.lost
      ? '凱歌路的家屬打電話來，沒有說什麼，只問我們的人還好嗎。我說還好。掛掉以後，我坐了一下。'
      : '凱歌路的家屬打電話來，說看到新聞了。安靜了很久，最後說：「那就好。」';
  return '';
}

/** 指揮科長：大火之後三天內的話 */
function mallCcSay() {
  const R = legacyRescue() && S.mall && S.mall.res;
  if (!R || S.day > R.day + 2) return '';
  if (R.lost) return '指揮科長：「錄音我聽了三次。下次要再快一點。」';
  return S.cc.disp > 1
    ? '指揮科長：「那晚電話一直進來，每一通都有人接。」他說完，把耳機戴回去，過了一下又拿下來：「謝謝。」'
    : '指揮科長：「那晚我一個人接了十幾通。這次車都有到。」';
}

/** 火災預防科：複查按鈕（預兆出現到起火之間） */
function mallPrevHTML() {
  if (!mallNoted()) return '';
  const M = S.mall,
    ns = MALL_CITY.map((n) => {
      const si = SPOT.findIndex((s) => s.n === n),
        st = rbState(si);
      return stnName(si) + (st === 'done' ? '（已重建）' : st === 'on' ? '（施工中）' : '（待重建）');
    });
  return (
    '<div class="sec-box hz-dlg"><div class="sec-h"><b>🏬 ' +
    MALL_N +
    '</b><span class="sub">地上 5 層・開業四十多年</span></div><div class="sub" style="margin:4px 0">格局和凱歌路商場相似。' +
    (M.chk
      ? '第 ' + M.chk + ' 天已複查：安全門前清空，警報與撒水恢復正常。'
      : '線路老舊，安全門前堆放雜物，警報音響被關掉，撒水沒有反應。') +
    '<br>最近的分隊：' +
    ns.join('、') +
    '</div><button data-mallchk="1"' +
    (M.chk ? ' disabled>已改善' : ' class="on">派人複查，要求當天改善') +
    '</button></div>'
  );
}

/** 地圖：預兆出現到起火之間標出商場 */
function mallDrawMap(g, c) {
  if (c < 5 || !legacyRescue() || !S.mall || S.mall.id || !mallNoted()) return;
  const x = (S.mall.x + 0.5) * c,
    y = (S.mall.y + 0.5) * c,
    r = Math.max(9, c * 0.5);
  g.fillStyle = 'rgba(12,12,10,.85)';
  g.strokeStyle = S.mall.chk ? '#3fae86' : '#e9a13b';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  g.stroke();
  g.font = r + 'px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#fff';
  g.fillText('🏬', x, y + 0.5);
}
