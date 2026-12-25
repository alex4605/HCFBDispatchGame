// 快速戰術模式：從標題畫面選一個精選情境，直接到火場指揮；不經過勤指中心，也不影響生涯存檔、成就與統計
// 局面標記 S.side = 'quick'。同一個種子就是同一棟樓、同一把火、同一批車，可以重打比成績
'use strict';

/**
 * 精選情境。k 案類；tv(r) 指定建物（覆寫 TACK，r 為 0～1 的雜湊），dlg(樓層) 報案內容；lv 派遣到第幾級火警
 * 新增情境：加一筆即可，選單與紀錄會自己出現
 * @type {Record<string, { n: string, d: string, li: string[], k: string, lv: number, tv: (r: (i: number) => number) => Record<string, any>, dlg: (f: string) => string[] }>}
 */
const QUICK = {
  apt: {
    n: '一般集合住宅火警',
    d: '晚間七點，五到七層的公寓大樓，其中一戶起火，樓上還有住戶沒下來。第一梯消防車剛到門口，由你指揮。',
    li: ['建物火警', '約 10 分鐘'],
    k: 'hifire',
    lv: 2,
    tv: (r) => {
      const F = 5 + Math.floor(r(1) * 3);
      // 一般家庭住宅的格局：不出現分租套房與醫院、商辦式的十字走廊
      return { f: [F, F], b: 0, bfN: 0, ofF: 1 + Math.floor(r(2) * (F - 3)), cvw: { end: 3, center: 3, single: 1 } };
    },
    dlg: (f) => ['我們公寓' + f + '樓有人家裡起火，窗戶一直冒黑煙', '樓上還有鄰居沒下來，樓梯間都是煙'],
  },
};
const QUICK_KEY = 'hcfb.quick';
/** 每個情境的最佳成績與次數 @type {Record<string, { g: string, avg: number, n: number }>} */
let quickBest = {};
try {
  const v = JSON.parse(localStorage.getItem(QUICK_KEY) || 'null');
  if (v && typeof v === 'object' && !Array.isArray(v)) quickBest = v;
} catch {}
/** 這一場：id 情境、inc 案件、seed 種子、note 上一場沒有報告就結束的原因 */
const QT = { id: '', inc: 0, seed: 0, note: '', arm: 0 };

/** 市區住宅地：不在工業區、港區、機場與國道旁 @param {number} x @param {number} y */
const quickHome = (x, y) => inCity(x, y) && zoneOf(x, y) === 'city';
/** 依情境建立案件並派出編組；找不到適合的地點回傳 null @param {any} Q @param {(x: number, y: number) => boolean} where */
function quickSpawn(Q, where) {
  const tv = Q.tv((i) => hsh(S.seed % 99991, 700 + i)),
    sc = Q.dlg('一二三四五六七八九十'[tv.ofF]);
  for (let i = 0; i < 40; i++) {
    const inc = spawn({ k: Q.k, where, ov: { nm: '集合住宅火警', sc, pm: { tv, lvl: 1 } } });
    if (!inc) continue;
    // 地點只有小型車到得了時會換成別的案類：不要這一件，重抽
    if (inc.k === Q.k) {
      sendLv(inc, Q.lv);
      reindex();
      auto(inc);
      reindex();
      return inc;
    }
    S.inc.splice(S.inc.indexOf(inc), 1);
  }
  return null;
}

/** 開始一場 @param {string} id 情境 @param {number} [seed] 省略就換一場 */
function quickStart(id, seed) {
  const Q = QUICK[id];
  if (!Q) return;
  $('tacRep').hidden = true;
  if (TITLE.on) titleClose();
  if (TAC.open) tacClose('快速戰術');
  titleStageReset(seed);
  S.side = 'quick';
  S.stageAll = 1;
  S.t = 195; // 晚上七點
  S.spawn = S.dspawn = 1e9; // 沒有其他案件
  guideStop();
  const inc = quickSpawn(Q, quickHome);
  Object.assign(QT, { id, inc: inc ? inc.id : 0, seed: S.seed, note: '', arm: 0 });
  if (!inc) {
    QT.note = '這一場沒有建立成功，請再試一次。';
    return;
  }
  quickNear(inc);
  // 首車到場回報後才能進入戰術畫面：先推進幾秒，玩家不必等車
  for (let i = 0; i < 400 && !inc.rev; i++) step(0.05);
  msg = '';
  sel = inc.id;
  tacOpen(inc);
  dirty();
}
/** 編組移到現場外圍：幫浦車與救助先到，其餘每隔幾秒一輛 @param {Incident} inc */
function quickNear(inc) {
  const rank = (u) => ['pump', 'resc'].indexOf(TAC_SQ[u.code]) >>> 0;
  const L = onScene(inc)
    .filter((u) => u.st === 'go')
    .sort((a, b) => rank(a) - rank(b));
  L.forEach((u, i) => {
    u.x = inc.ax;
    u.y = inc.ay;
    u.path = [[inc.ax, inc.ay]];
    u.turn = i < 4 ? i * 0.5 : 6 + (i - 4) * 2.5;
  });
}
/** 戰術畫面的離開鈕：離開就結束這一場，要在 4 秒內點兩次 */
function quickExit() {
  const now = Date.now();
  if (now < QT.arm) {
    QT.note = '上一場中途離開，沒有計分。';
    tacClose('離開快速戰術');
    return;
  }
  QT.arm = now + 4000;
  msg = '離開就結束這一場，不會計分；再點一次確認';
  tTopH = '';
  tacUI();
}
/** 每幀：離開戰術畫面、看完報告就回到選單 */
function quickStep() {
  if (S.side !== 'quick' || TITLE.on || TAC.open || !$('tacRep').hidden) return;
  if (!QT.note) QT.note = msg;
  msg = '';
  titleOpen('quick');
}

/** 結案報告最下面：記錄成績，接著玩或回主畫面 @param {any} r */
function quickRepHTML(r) {
  if (S.side !== 'quick' || !QT.id) return '';
  const next =
    '<div class="rnext"><button class="pri" data-quick="new">換一場</button>' +
    '<button data-quick="again">同一場再打一次</button><button data-rclose="1">回情境清單</button></div>';
  // 一組都沒有親自指揮：全是 SOP 自動處置，成績不算玩家的
  if (!TAC.B || !tacPlayF(TAC.B)) {
    QT.note = '上一場由 SOP 自動處置，沒有親自下令，不計成績。';
    return (
      '<div class="sub" style="margin-top:12px;color:var(--amb)">' +
      QT.note.replace('上一場', '這一場') +
      '</div>' +
      next
    );
  }
  const o = quickBest[QT.id],
    up = !o || !o.g || r.avg > o.avg;
  // 等級會被罹難、殉職壓低：先比等級，同級再比分數
  const better = !o || !o.g || 'SABCD'.indexOf(r.grade) < 'SABCD'.indexOf(o.g) || (r.grade === o.g && up);
  quickBest[QT.id] = { ...(better ? { g: r.grade, avg: r.avg } : { g: o.g, avg: o.avg }), n: ((o && o.n) || 0) + 1 };
  try {
    localStorage.setItem(QUICK_KEY, JSON.stringify(quickBest));
  } catch {}
  QT.note = '上一場：' + r.grade + ' 級，' + r.avg + ' 分' + (better && o ? '，新紀錄！' : '');
  return next;
}
document.addEventListener('click', (e) => {
  const b = evEl(e).closest('[data-quick]');
  if (b) quickStart(QT.id, b.dataset.quick === 'again' ? QT.seed : undefined);
});

/** 標題畫面的情境清單 */
function quickPageHTML() {
  let h =
    titleBack() + '<h2>快速戰術模式</h2>' + (QT.note ? '<p class="tt-msg" role="status">' + esc(QT.note) + '</p>' : '');
  for (const id in QUICK) {
    const Q = QUICK[id],
      o = quickBest[id];
    h +=
      '<button class="tt-m" data-tt="play:' +
      id +
      '"><b>' +
      Q.n +
      '</b><span>' +
      Q.d +
      '</span><small>' +
      Q.li
        .concat(o && o.g ? '最佳 ' + esc(o.g) + ' 級 ' + (o.avg | 0) + ' 分' : '還沒打過')
        .map((x) => '<em>' + x + '</em>')
        .join('') +
      '</small></button>';
  }
  return (
    h +
    '<ul class="tt-q"><li><b>選小組</b>　' +
    (isMob() ? '點下方的小組名牌' : '左鍵點小組，或按數字鍵 1～9') +
    '</li><li><b>下指令</b>　' +
    (isMob() ? '選好後連點兩下目標房間，照建議做' : '右鍵點目標房間，選單第一項是建議做法') +
    '</li><li><b>先後</b>　出水壓制、搜索救人、編 RIT，最後排煙與殘火處理</li></ul>' +
    '<p class="tt-n">成績只記在這裡，不影響生涯存檔與成就。</p>' +
    titleLoseHTML()
  );
}
