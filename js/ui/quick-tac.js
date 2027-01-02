// 快速戰術模式：從標題畫面選一個精選情境，直接到火場指揮；不經過勤指中心，也不影響生涯存檔、成就與統計
// 局面標記 S.side = 'quick'。同一個種子就是同一棟樓、同一把火、同一批車，可以重打比成績
'use strict';

/**
 * 精選情境。k 案類；ks 多個案類時由種子抽一種（k 只是備用）；nm 案名（空字串沿用案件自己的名稱）；tv(r) 指定建物（覆寫 TACK，r 為 0～1 的雜湊）；dlg(樓層, r) 報案內容；lv 派遣到第幾級火警（沒有就只派基本編組）；
 * pol 開場就請警方到場；cga 海巡最晚幾秒到；sync 指定外部單位的默契值；add 另外加派的車種（每組挑一輛最近的）；where 地點（預設市區住宅地）；tip 選單下方的處置順序
 * 新增情境：加一筆即可，選單與紀錄會自己出現
 * @type {Record<string, { n: string, d: string, tip: string, li: string[], k: string, ks?: string[], nm: string, lv?: number, pol?: number, cga?: number, sync?: Record<string, number>, add?: string[][], where?: (x: number, y: number, k: string) => boolean, tv?: (r: (i: number) => number) => Record<string, any>, dlg: (f: string, r: (i: number) => number) => string[] | null }>}
 */
const QUICK = {
  apt: {
    n: '一般集合住宅火警',
    d: '晚間七點，五到七層的公寓大樓，其中一戶起火，樓上還有住戶沒下來。第一梯消防車剛到門口，由你指揮。',
    li: ['建物火警', '約 10 分鐘'],
    tip: '出水壓制、搜索救人、編 RIT，最後排煙與殘火處理',
    k: 'hifire',
    nm: '集合住宅火警',
    lv: 2,
    tv: (r) => {
      const F = 5 + Math.floor(r(1) * 3);
      // 一般家庭住宅的格局：不出現分租套房與醫院、商辦式的十字走廊
      return {
        f: [F, F],
        b: 0,
        bfN: 0,
        ofF: 1 + Math.floor(r(2) * (F - 3)),
        cvw: { end: 2, center: 2, single: 1, point: 3, quad: 2 },
      };
    },
    // 報案說的樓梯煙況就是到場的煙況（tacStairSmoky）
    dlg: (f, r) => [
      '我們公寓' + f + '樓有人家裡起火，窗戶一直冒黑煙',
      '樓上還有鄰居沒下來，' + (r(4) < TAC_VP_STAIR ? '樓梯間都是煙' : '樓梯目前還沒什麼煙'),
    ],
  },
  rtf: {
    n: '孤狼攻擊 RTF 聯合救護',
    d: '有人在建物內隨機攻擊，多人倒地，警方正在壓制。紅色熱區不能進，由你編成 RTF，隨警方進暖區把傷患帶出來。',
    li: ['警消聯合', '大量傷患'],
    tip: '先等警方劃出暖區，編成 RTF 隨警進入止血後送；威脅排除後再全面搜救',
    k: 'lonewolf',
    nm: '孤狼攻擊',
    dlg: (f, r) => quickDlg('lonewolf', [1, 3], r),
  },
  cit: {
    n: 'CIT 精神急症處置',
    d: '公寓住戶情緒失控，家屬束手無策。與警方、衛生局人員一起降低刺激、慢慢談，評估後陪同就醫。',
    li: ['警消衛協同', '溝通降階'],
    tip: '先帶開刺激他的家屬、言語降階，情緒穩定後評估，再說服或陪同就醫',
    k: 'psych',
    nm: '精神急症',
    pol: 1,
    dlg: (f, r) => quickDlg('psych', [0, 1, 3, 6, 7, 8], r),
  },
  rtc: {
    n: '車禍救助',
    d: '市區道路發生碰撞，有人被車體夾住。先把現場弄安全，再穩定車體、破壞車門，把人平安帶出來。',
    li: ['交通事故', '脫困救助'],
    tip: '交通管制與防護水線、穩定車體，頸椎保護後破壞脫困，送醫後排拖車順序、開放車道',
    k: 'rtc',
    nm: '車禍受困',
    dlg: (f, r) => quickDlg('rtc', [0, 1], r),
  },
  hwy: {
    n: '國道連環車禍',
    d: '國道上好幾台車追撞，有人受困，後方車流不斷。救人的同時要擋住上游來車，再排好拖車順序，把車道一條一條還給用路人。',
    li: ['國道事故', '交通恢復'],
    tip: '屏障車與預警、檢傷與破壞脫困、後送；最後確認路肩、移走事故車、開放車道',
    k: 'pileup',
    nm: '國道連環車禍',
    pol: 1,
    where: (x, y) => zoneOf(x, y) === 'hiway',
    tv: (r) => ({ nv: [4, 4 + Math.round(r(1))] }),
    dlg: () => ['國道上好幾台車連環追撞，後面的車還一直過來', '有人卡在車裡出不來'],
  },
  ship: {
    n: '船舶火警',
    d: '漁船或貨輪靠在碼頭起火，船上可能還有外籍船員。水灌太多船會沉，海巡從海上射水又會把煙熱往你的人推，什麼時候射、誰來射，由你協調。',
    li: ['海巡協同', '積水與沉船'],
    tip: '問清楚船上還有誰，貨輪先放 CO₂；邊打邊抽水，人還在船上就請海巡只冷卻船殼',
    k: 'ship',
    nm: '',
    lv: 2,
    // 種子決定去漁港（漁船）還是商港（貨輪）
    where: (x, y) =>
      !!shipSeaSide(x, y) &&
      (hsh((S.seed || 0) % 99991, 711) < 0.5 ? shipAtFishPort(x, y) : zoneOf(x, y) === 'port' && !shipAtFishPort(x, y)),
    dlg: () => null, // 船型由地點決定，報案內容跟著船型（ship-quay.js）
  },
  shorefire: {
    n: '岸邊倉庫火警',
    d: '港邊的倉庫起火，一側就是海，消防車開不過去。海巡巡防艇會從海上過來，可以冷卻外牆、對火射水，也可以交給艇長判斷；他會不會先注意到你的人還在裡面，要看平常累積的默契。',
    li: ['海巡協同', '海上射水'],
    tip: '屋內有小組時請海巡只冷卻外牆；要對火射水，先把人撤出來',
    k: 'warehouse',
    nm: '倉庫火警（港邊）',
    lv: 2,
    cga: 16,
    where: (x, y) => !!shipSeaSide(x, y),
    dlg: () => ['港邊的倉庫燒起來了，靠海那一面的窗戶一直冒火', '裡面堆很多貨，好像還有人沒出來'],
  },
  coop: {
    n: '警消海巡聯合搜救',
    d: '有人落海，或在郊山走失。平常合作得多，員警和海巡到場會自己分區幫忙找；溪溝、水下和抬人還是要靠你的人。',
    li: ['警消海巡協同', '搜索'],
    tip: '他們走步道、林地和岸邊，你把人派到他們去不了的地方；要他們先停，側欄可以請他們待命',
    k: 'search',
    ks: ['search', 'kayak', 'mob'],
    nm: '',
    pol: 1,
    sync: { pol: 92, cga: 85 },
    add: [
      ['11', '12', '16'],
      ['71', '72'],
    ], // 郊外最近的車不一定有足夠人手，固定加派幫浦車與救助車
    // 走失在郊山，落水在海邊
    where: (x, y) => (hsh((S.seed || 0) % 99991, 709) * 3 < 1 ? zoneOf(x, y) === 'forest' : !!cgaSeaAt(x, y)),
    dlg: () => null,
  },
  airport: {
    n: '機場事故',
    d: '每一場隨機抽一種：起落架過熱冒煙、加油時燃油外洩、機艙冒煙返航、航廈火警、客機迫降、小飛機落地失事、機坪地勤車碰撞、客機遭劫持。先決定旅客怎麼離開，再決定怎麼處置；急著用最快的方法，常常會傷到人。',
    li: ['機場消防', '每場不同'],
    tip: '先看「下一步」：降溫方式、下機方式、火源管制的順序，以及先壓油火還是先穩固機身，都會影響有沒有人受傷',
    k: 'hotbrake',
    ks: ['hotbrake', 'fuelspill', 'cabinsmoke', 'termfire', 'airlanding', 'aircraft', 'aprhit', 'hijack'],
    nm: '',
    lv: 2,
    where: (x, y, k) => (AIRPORT_SUB[CROP[K(x, y)]] || []).includes(k),
    dlg: () => null,
  },
  harbor: {
    n: '港區事故',
    d: '每一場隨機抽一種：車輛衝落碼頭、貨艙缺氧昏倒、危險品貨櫃洩漏、貨輪擦撞橋式機、渡輪擦撞碼頭。船會晃、車會沉、貨艙沒有氧氣，先把現場弄穩，再派人進去。',
    li: ['碼頭與船', '每場不同'],
    tip: '先看「下一步」：每一種都有一兩件要先請港務、船員或櫃場做的事，做完才救得了人',
    k: 'carsea',
    ks: ['carsea', 'holdgas', 'dgbox', 'cranehit', 'ferryhit'],
    nm: '',
    lv: 2,
    where: (x, y, k) => quayOK(k, x, y),
    dlg: () => null,
  },
  farmcar: {
    n: '車輛跌落農田、魚塭',
    d: '鄉間的產業道路，一台坐滿人的車開進田裡或滑進魚塭。車上的人全部沒有受傷，只是出不來；先把現場弄安全，再把他們一個一個接回路邊。',
    li: ['鄉間', '無人受傷'],
    tip: '農田先熄火拉住車子、鋪木板；魚塭先關水車的電、請大家爬到車頂，再拋繩、派救生艇或放水',
    k: 'fieldcar',
    ks: ['fieldcar', 'pondcar'],
    nm: '',
    where: (x, y, k) => farmCarOK(k, x, y),
    dlg: () => null,
  },
  mixfire: {
    n: '特殊場所火警',
    d: '每一場隨機抽一種：補習班、保養廠、騎樓機車、冷凍倉庫、公車、機房、餐廳油煙管、KTV、旅館、電影院、金紙店、宮廟、頂樓加蓋、豬舍或店鋪住宅。每一種都有自己要先處理的事。',
    li: ['建物火警', '每場不同'],
    tip: '先看「下一步」說的那件事（點名、降車、開車門、關設備等），再射水與找人',
    k: 'cramfire',
    ks: [
      'cramfire',
      'garagefire',
      'arcadefire',
      'coldstore',
      'busfire',
      'officefire',
      'ductfire',
      'ktvfire',
      'hotelfire',
      'templefire',
      'rooffire',
      'shopfire',
      'barnfire',
      'cinemafire',
      'jossshop',
    ],
    nm: '',
    lv: 2,
    dlg: () => null, // 沿用該案類自己的報案內容
  },
};
/** 沿用該案類既有的報案內容，只挑適合這個情境的 @param {string} k @param {number[]} L @param {(i: number) => number} r */
function quickDlg(k, L, r) {
  return KIND[k].dlg[L[Math.floor(r(3) * L.length)]];
}
const QUICK_KEY = 'hcfb.quick';
/** 每個情境的最佳成績與次數 @type {Record<string, { g: string, avg: number, n: number }>} */
let quickBest = {};
try {
  const v = JSON.parse(localStorage.getItem(QUICK_KEY) || 'null');
  if (v && typeof v === 'object' && !Array.isArray(v)) quickBest = v;
} catch {}
/** a 的成績比 b 好：先比等級，同級再比分數 @param {any} a @param {any} b */
const quickOver = (a, b) => 'SABCD'.indexOf(a.g) < 'SABCD'.indexOf(b.g) || (a.g === b.g && a.avg > b.avg);
/** 別的分頁存了成績：留較好的一筆 @param {any} v */
function quickMerge(v) {
  for (const id in v || {}) {
    const a = v[id],
      o = quickBest[id];
    if (a && a.g)
      quickBest[id] = { ...(!o || !o.g || quickOver(a, o) ? a : o), n: Math.max(a.n || 0, (o && o.n) || 0) };
  }
}
/** 這一場：id 情境、inc 案件、seed 種子、note 上一場沒有報告就結束的原因 */
const QT = { id: '', inc: 0, seed: 0, note: '', arm: 0 };

/** 市區住宅地：不在工業區、港區、機場與國道旁 @param {number} x @param {number} y */
const quickHome = (x, y) => inCity(x, y) && zoneOf(x, y) === 'city';
/** 依情境建立案件並派出編組；找不到適合的地點回傳 null @param {any} Q @param {(x: number, y: number, k: string) => boolean} where */
function quickSpawn(Q, where) {
  const r = (i) => hsh((S.seed || 0) % 99991, 700 + i),
    k = Q.ks ? Q.ks[Math.floor(r(9) * Q.ks.length)] : Q.k,
    tv = Q.tv && Q.tv(r),
    sc = Q.dlg(tv && tv.ofF ? '一二三四五六七八九十'[tv.ofF] : '', r);
  for (let i = 0; i < 40; i++) {
    const inc = spawn({
      k,
      down: 1, // 飛機已經落地，不必等（ldgPlan）
      where: (/** @type {number} */ x, /** @type {number} */ y) => where(x, y, k),
      ov: { nm: Q.nm, sc, pm: tv ? { tv, lvl: 1 } : {} },
    });
    if (!inc) continue;
    // 地點只有小型車到得了時會換成別的案類：不要這一件，重抽
    if (inc.k === k) {
      inc.rlv = 0; // 高危情境的規模固定在一般等級，成績才能互相比較
      if (Q.lv) sendLv(inc, Q.lv);
      for (const c of Q.add || []) {
        const u = nearest(inc, c, 0);
        if (u) send(inc, u, null);
      }
      if (Q.pol) {
        callPol(inc);
        inc.polT = Math.min(inc.polT, 10); // 警方與衛生局緊接著到
      }
      if ((Q.cga || Q.sync) && cgaNeeds(inc)) {
        cgaCall(inc, 1);
        inc.cgaT = inc.cgaT0 = Math.min(inc.cgaT ?? Infinity, Q.cga || 12); // 火還大、人還沒找到的時候就到
      }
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
  if (Q.sync) for (const k in Q.sync) syncEnsure()[k].v = Q.sync[k];
  const inc = quickSpawn(Q, Q.where || quickHome);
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
/** 編組移到現場外圍：幫浦車、救助與救護先到，其餘每隔幾秒一輛 @param {Incident} inc */
function quickNear(inc) {
  const rank = (u) => (isAmb(u) ? 2 : ['pump', 'resc'].indexOf(TAC_SQ[u.code]) >>> 0);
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

/** 結案報告最下面：接著玩或回情境清單 */
const quickNextHTML = () =>
  S.side !== 'quick' || !QT.id
    ? ''
    : '<div class="rnext"><button class="pri" data-quick="new">換一場</button>' +
      '<button data-quick="again">同一場再打一次</button><button data-rclose="1">回情境清單</button></div>';
/** 結案報告的等級下面：記錄成績，用顏色標出這一次與最佳的完成度（一打開報告就看得到） @param {any} r */
function quickRepHTML(r) {
  if (S.side !== 'quick' || !QT.id) return '';
  // 一組都沒有親自指揮：全是 SOP 自動處置，成績不算玩家的
  if (!TAC.B || !tacPlayF(TAC.B)) {
    QT.note = '上一場由 SOP 自動處置，沒有親自下令，不計成績。';
    return (
      '<div class="sub" style="margin:4px 0 10px;color:var(--amb)">' + QT.note.replace('上一場', '這一場') + '</div>'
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
  return (
    '<div class="qrep"><span class="sub">本次</span><u class="qg-' +
    r.grade +
    '">' +
    r.grade +
    ' ' +
    (QUICK_GRADE[r.grade] || '') +
    '</u><span class="sub">最佳</span><u class="' +
    quickMark(QT.id).cls +
    '">' +
    quickMark(QT.id).t +
    '</u></div>' +
    quickBarHTML()
  );
}
document.addEventListener('click', (e) => {
  const b = evEl(e).closest('[data-quick]');
  if (b) quickStart(QT.id, b.dataset.quick === 'again' ? QT.seed : undefined);
});

/** 完成度：每個等級的說明；顏色在 css 的 .qg-*，旁邊一定寫字，不只靠顏色分辨 @type {Record<string, string>} */
const QUICK_GRADE = { S: '完美', A: '優良', B: '完成', C: '勉強完成', D: '待加強' };
/** 情境的完成度標籤 @param {string} id */
function quickMark(id) {
  const o = quickBest[id],
    g = o && QUICK_GRADE[o.g] ? o.g : '';
  return { g, cls: 'qg-' + (g || 'n'), t: g ? g + ' ' + QUICK_GRADE[g] : '未完成' };
}
/** 所有情境的總進度：一格一個情境，與下方卡片同色 */
function quickBarHTML() {
  const L = Object.keys(QUICK).map((id) => ({ id, ...quickMark(id) })),
    n = L.filter((v) => v.g).length;
  return (
    '<div class="qbar"><b>完成 ' +
    n +
    ' / ' +
    L.length +
    '</b><span class="qseg">' +
    L.map((v) => '<i class="' + v.cls + '" title="' + QUICK[v.id].n + '：' + v.t + '"></i>').join('') +
    '</span><span class="qleg">' +
    Object.keys(QUICK_GRADE)
      .map((g) => '<em class="qg-' + g + '">' + g + ' ' + QUICK_GRADE[g] + '</em>')
      .join('') +
    '</span></div>'
  );
}
/** 標題畫面的情境清單 */
function quickPageHTML() {
  let h =
    titleBack() +
    '<h2>快速戰術模式</h2>' +
    (QT.note ? '<p class="tt-msg" role="status">' + esc(QT.note) + '</p>' : '') +
    quickBarHTML() +
    '<div class="tt-g">';
  for (const id in QUICK) {
    const Q = QUICK[id],
      o = quickBest[id],
      k = quickMark(id);
    h +=
      '<button class="tt-m qcard ' +
      k.cls +
      '" data-tt="play:' +
      id +
      '"><b>' +
      Q.n +
      '<u>' +
      k.t +
      '</u></b><span>' +
      Q.d +
      '</span><small>' +
      Q.li
        .concat(o && o.g ? '最佳 ' + esc(o.g) + ' 級 ' + (o.avg | 0) + ' 分・打過 ' + (o.n | 0) + ' 次' : '還沒打過')
        .map((x) => '<em>' + x + '</em>')
        .join('') +
      '</small><i>處置順序：' +
      Q.tip +
      '</i></button>';
  }
  return (
    h +
    '</div><button class="tt-b qlearn" data-tt="water"><b>水源部署圖教學</b><span>在練習場上拉水帶、停中繼車、換位置，約兩分鐘</span></button><ul class="tt-q"><li><b>選小組</b>　' +
    (isMob() ? '點下方的小組名牌' : '左鍵點小組，或按數字鍵 1～9') +
    '</li><li><b>下指令</b>　' +
    (isMob() ? '選好後連點兩下目標房間，照建議做' : '右鍵點目標房間，選單第一項是建議做法') +
    '</li></ul>' +
    '<p class="tt-n">成績只記在這裡，不影響生涯存檔與成就。</p>' +
    titleLoseHTML()
  );
}
