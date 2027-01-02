// 成就：跨局累積，存在瀏覽器（不寫進遊戲存檔、沒有獎勵、不影響模擬）
// 多數成就直接讀目前這局的紀錄；結案當下才知道的（救回心跳、親自指揮）由 achCase 記一筆
// 每項的小圖示在 achievement-icons.js（新增成就要一起加圖示），解鎖時的橫幅在 achievement-pop.js
// 測試模式（?pause=1）不自動檢查
'use strict';

const ACH_KEY = 'hcfb.ach';
/**
 * d：已解鎖的成就與時間；c：跨局累計的次數；n：解鎖後還沒到成就頁看過的；
 * k：跨局遇過的案類，值是由本局出勤處理好幾件（0＝遇過，但逾時或轉報出去）
 * @type {{ d: Record<string, number>, c: Record<string, number>, k: Record<string, number>, n: string[], off: boolean }}
 */
const ACH = { d: {}, c: {}, k: {}, n: [], off: RNG_QS.get('pause') === '1' };
try {
  const v = JSON.parse(localStorage.getItem(ACH_KEY) || 'null');
  if (v && typeof v === 'object') {
    ACH.d = v.d && typeof v.d === 'object' ? v.d : {};
    ACH.c = v.c && typeof v.c === 'object' ? v.c : {};
    ACH.k = v.k && typeof v.k === 'object' ? v.k : {};
    ACH.n = Array.isArray(v.n) ? v.n.filter((/** @type {any} */ id) => ACH.d[id]) : [];
  }
} catch {}
function achSave() {
  try {
    localStorage.setItem(ACH_KEY, JSON.stringify({ d: ACH.d, c: ACH.c, k: ACH.k, n: ACH.n }));
  } catch {}
}

/** 別的分頁存了成就：合併進來，這個分頁之後再存才不會蓋掉 @param {any} v */
function achMerge(v) {
  if (!v || typeof v !== 'object') return;
  for (const id in v.d || {})
    if (!ACH.d[id]) {
      ACH.d[id] = v.d[id];
      if ((v.n || []).includes(id)) ACH.n.push(id);
    }
  for (const id in v.c || {}) ACH.c[id] = Math.max(ACH.c[id] || 0, v.c[id]);
  for (const k in v.k || {}) ACH.k[k] = Math.max(ACH.k[k] || 0, v.k[k]);
}

const achCnt = (k) => ACH.c[k] || 0;
/** 只在臨危受命計算 */
const achRb = (f) => () => (legacyRescue() ? f() : 0);

/** 只在某個體質的局計算；S.tr 是體質的進度（js/sim/trait.js） @param {string} id @param {(T: any) => number} f */
const achTr = (id, f) => () => (S.trait === id && S.tr ? f(S.tr) : 0);
/** 救護案處理好最多的一天有幾件（近 15 天的紀錄，算在結案那天） */
const achEmsDay = () => Math.max(0, ...((S.stats && S.stats.days) || []).map((/** @type {any} */ d) => d.emsOk || 0));
/** 國道警察到了國道案件現場（通報後還在路上的不算） */
const achHwp = () => (S.inc.some((inc) => !inc.train && incHwy(inc) && inc.pol === POL_ST.here) ? 1 : 0);
/** 戰術現場有沒有這支警力或國軍（警力梯隊見 tac-rtf.js，救災支援班見 tac-tcert.js）；演習算，訓練關卡不算 @param {string} t */
const achSup = (t) => () =>
  S.inc.some(
    (inc) =>
      !inc.train &&
      [inc.tac, ...(inc.tacS || [])].some(
        (B) =>
          B &&
          ((B.rtf && B.rtf.pol.some((/** @type {any} */ p) => p.tier === t)) ||
            (B.mil && B.mil.on && B.mil.tier === t)),
      ),
  )
    ? 1
    : 0;
/** 本市的救護車（91、95；含備用車，不算跨縣市支援與訓練車） */
const achAmbs = () => S.units.filter((/** @type {any} */ u) => isAmb(u) && fleetCounted(u));
/** 帶便當巡視過幾個鄉間、山區分隊：民力運用科的鄉間板塊，不含市區範圍內的旗洲 */
const achFar = () =>
  Object.keys((S.visit && S.visit.at) || {}).filter((si) => {
    const s = SPOT[+si];
    return s && civSectorOfStation(s.n) === 'rural' && !inCity(s.p[0], s.p[1]);
  }).length;
/** 有本局的車這一趟回報過「車陣完全停滯」（單純等紅燈、車多緩行不會回報；外縣市支援、訓練案不算） */
const achJam = () =>
  S.units.some((/** @type {any} */ u) => {
    if (u._jamRepAt === undefined || u.ma || u.inc == null) return false;
    const inc = findInc(u.inc);
    return !!inc && !inc.train;
  })
    ? 1
    : 0;
/** 飛機迫降：客機迫降，以及通報時還在天上、準備迫降的小飛機；正常落地的返航與已在地面的航空器事故不算 @param {any} inc */
const achLandK = (inc) => inc.k === 'airlanding' || (inc.k === 'aircraft' && !!inc.ldg && inc.ldg.at > inc.t0);
/** 進入最後進場，或首車到場確認後才算，橫幅不會搶在通報之前；結案也記一筆，快轉時不會漏掉 */
const achMayLand = () =>
  achCnt('sq7700') ||
  S.inc.some((/** @type {any} */ i) => !i.train && achLandK(i) && (i.rev || (ldgWait(i) && i.ldg.st >= LDG_ST.final)))
    ? 1
    : 0;
/** 交班前才進線：遊戲時鐘顯示 07:50～08:00 @param {any} inc */
const achLateK = (inc) => {
  const m = gameMinOfDay(inc.t0);
  return !inc.train && m >= 470 && m <= 480;
};
/** @param {any} inc */
const achLateTac = (inc) => achLateK(inc) && tacHas(inc);
/** 一進線就算；結案也記一筆，快轉時不會漏掉 @param {string} k @param {(inc: any) => boolean} f */
const achLate = (k, f) => achCnt(k) || (S.inc.some(f) ? 1 : 0);
/** 一組案類裡還沒處理好過的（跨局累計） @param {ReadonlySet<string>} set */
const achTodo = (set) => [...set].filter((k) => !ACH.k[k]);
/** 一組案類裡還沒遇過的，沒處理好也算遇過（跨局累計） @param {ReadonlySet<string>} set */
const achUnmet = (set) => [...set].filter((k) => !(k in ACH.k));
/** 還差哪些；太多時只列前 12 種 @param {string[]} ks */
const achTodoTxt = (ks) => {
  const ns = ks.slice(0, 12).map((k) => KIND[k].n);
  return ks.length > 12 ? '還差 ' + ks.length + ' 種：' + ns.join('、') + '…' : '還差：' + ns.join('、');
};
/** 順利完成的城鎮韌性演習：結算評等 B 以上（處理好七成五以上，中途終止的課目算沒完成），至少處理好一件 */
const achDrill = () =>
  ((S.sday && S.sday.log) || []).some(
    (/** @type {any} */ r) => r.k === 'resilience' && r.ok > 0 && (r.grade === 'A' || r.grade === 'B'),
  )
    ? 1
    : 0;
/** 體質還沒開放：先不透露有哪些體質 */
const achTrH = () => ['', traitOpen() ? '' : '做滿一個任期，體質開放後顯示條件'];

/**
 * n 名稱、d 條件、q 副標題（選用，顯示在名稱下面）、m 目標值、v 目前的值（達到 m 就解鎖）
 * h 解鎖前改顯示的 [名稱, 條件]（選用；空字串照原本）
 * r 還差哪些（選用；沒解鎖時列在條件下面）
 * @type {Array<{ g: string, l: Array<{ id: string, n: string, d: string, q?: string, h?: () => string[], r?: () => string, m: number | (() => number), v: () => number }> }>}
 */
const ACH_LIST = [
  {
    g: '勤務',
    l: [
      {
        id: 'first',
        n: '請問需要消防車還是救護車',
        d: '完成第一件案件',
        q: '119 您好，地址先給我',
        m: 1,
        v: () => S.solved,
      },
      {
        id: 'rosc',
        n: '第一件 ROSC',
        d: '1 名到院前心肺停止患者恢復心跳、存活到院',
        q: '有脈搏了，手先不要離開',
        m: 1,
        v: () => achCnt('rosc'),
      },
      {
        id: 'rosc10',
        n: 'CPC=1',
        d: '累計救回 10 名到院前心肺停止患者',
        q: '他自己走進分隊，說要找那天的學長',
        m: 10,
        v: () => achCnt('rosc'),
      },
      {
        id: 'cat',
        n: '牠其實自己會下來',
        d: '完成一件救貓案件',
        q: '梯子一架好，牠就自己走了',
        m: 1,
        v: () => achCnt('cat'),
      },
      {
        id: 'farmcar',
        n: '出事了阿伯!',
        d: '遇到一件車輛跌落農田或魚塭的案件（車上的人都平安）',
        q: '車在田裡，人在田埂上，阿伯在旁邊指揮',
        m: 1,
        // 首車到場確認後才算，不然橫幅會先洩漏案情；結案也記一筆，快轉時不會漏掉
        v: () => (achCnt('farmcar') || S.inc.some((i) => i.rev && !i.train && KIND_SET.farmCar.has(i.k)) ? 1 : 0),
      },
      {
        id: 'raft',
        n: '颱風天就是要泛舟啊，不然要幹嘛',
        d: '颱風期間，把在海邊泛舟受困的人平安接上岸（一局只會遇到一次）',
        q: '氣象署勸過了，海巡也勸過了',
        m: 1,
        v: () => (S.sday && S.sday.raft === 2 ? 1 : 0),
      },
      {
        id: 'drill',
        n: '恃吾有以待之',
        d: '順利完成一次城鎮韌性演習（結算評等 B 以上）',
        q: '前一句是「無恃其不來」',
        m: 1,
        v: achDrill,
      },
      {
        id: 'amblv2',
        n: '救要安全',
        d: '全市救護車都是 Lv.2 以上車體，車身全面貼上巴騰堡格紋（含備用車）',
        q: '格子貼好貼滿，後車才看得到你',
        m: () => Math.max(1, achAmbs().length),
        v: () => achAmbs().filter((/** @type {any} */ u) => tacVehLv(u) >= 2).length,
      },
      {
        id: 'civic',
        n: '萬事屋',
        d: '每一種為民服務案件都處理好一次，由本局出勤才算（跨局累計）',
        q: '消防隊什麼都會，除了準時吃飯',
        r: () => achTodoTxt(achTodo(KIND_SET.civic)),
        m: KIND_SET.civic.size,
        v: () => KIND_SET.civic.size - achTodo(KIND_SET.civic).length,
      },
      {
        id: 'beesnake',
        n: '咦不是回歸農業局了嗎?',
        d: '本局出勤，處理好一件捕蜂或捉蛇案件（轉給農業局的不算）',
        q: '公文說回歸了，虎頭蜂說牠沒收到公文',
        m: 1,
        v: () => (ACH.k.bee || 0) + (ACH.k.snake || 0),
      },
      {
        id: 'hazchem',
        n: '不能比拇指大',
        d: '每一種化災案件都處理好一次（跨局累計，極罕見的不列入）',
        q: '拇指遮不住，就是你站太近',
        r: () => achTodoTxt(achTodo(KIND_SET.hazchem)),
        m: KIND_SET.hazchem.size,
        v: () => KIND_SET.hazchem.size - achTodo(KIND_SET.hazchem).length,
      },
      {
        id: 'lifesave',
        n: '叫、叫、伸、拋、划',
        d: '每一種救生案件都處理好一次（跨局累計，極罕見的不列入）',
        q: '跳下去是最後一招，不是第一招',
        r: () => achTodoTxt(achTodo(KIND_SET.lifesave)),
        m: KIND_SET.lifesave.size,
        v: () => KIND_SET.lifesave.size - achTodo(KIND_SET.lifesave).length,
      },
      {
        id: 'emsall',
        n: '確認現場環境是否安全',
        d: '每一種救護案件都遇過一次（跨局累計，極罕見的不列入）',
        q: '戴手套、口罩，必要時戴護目鏡、穿防護衣...你大概做夢都會念了',
        r: () => achTodoTxt(achUnmet(KIND_SET.emsMeet)),
        m: KIND_SET.emsMeet.size,
        v: () => KIND_SET.emsMeet.size - achUnmet(KIND_SET.emsMeet).length,
      },
      {
        id: 'birth',
        n: '左手護胎頭，右手護會陰',
        d: '在救護車上完成一次接生，母嬰平安',
        q: '兩個臍帶夾，乘客多一人',
        m: 1,
        v: () => ACH.k.birth || 0,
      },
      {
        id: 'pioneer',
        n: '萬中選一的勇者呀',
        d: '親自推播一次CPR志願者APP，通知附近受過訓練的民眾',
        q: '後半段寫了什麼我也不知道，反正鞋子已經穿好了',
        m: 1,
        v: () => achCnt('pioneer'),
      },
      {
        id: 'jam',
        n: '28秒、27秒、26秒、3250秒',
        d: '出勤的車遇到塞車，回報車陣完全停滯、無法動彈',
        q: '導航說前方順暢，導航又沒坐在車上',
        m: 1,
        v: achJam,
      },
      {
        id: 'lasthit',
        n: '被尾刀',
        d: '遇到一件在 07:50～08:00 進線的案件',
        q: '在你下班前，你只想聽到08:00的交班廣播...',
        m: 1,
        v: () => achLate('lasthit', achLateK),
      },
      {
        id: 'lasttac',
        n: '究極尾刀',
        d: '遇到一件在 07:50～08:00 進線的複雜案件（可以進戰術畫面指揮的）',
        q: '便當在桌上，機車鑰匙在手上，警鈴在響',
        m: 1,
        v: () => achLate('lasttac', achLateTac),
      },
      {
        id: 'sq7700',
        n: 'Squawk 7700',
        d: '遇到一件飛機迫降的案件',
        q: '跑道清空，消防車就位，剩下交給機長',
        m: 1,
        v: achMayLand,
      },
      {
        id: 'nuke',
        n: '不好也不壞',
        d: '支援核電廠警戒任務，全員平安返隊',
        q: '偵檢器沒有響，就是最好的消息',
        m: 1,
        v: () => (S.mrNk === 2 ? 1 : 0),
      },
      {
        id: 'far',
        n: '什麼風把您吹來這裡?',
        d: '到鄉間或山區的分隊巡視一次',
        q: '局長好！……誰去把晾的衣服收一下',
        m: 1,
        v: achFar,
      },
    ],
  },
  {
    g: '一日救護量',
    l: [
      {
        id: 'ems2',
        n: '山區平均一日救護量',
        d: '同一天處理好 2 件救護案',
        q: '今天很閒，這句話不能說出口',
        m: 2,
        v: achEmsDay,
      },
      {
        id: 'ems7',
        n: '郊區平均一日救護量',
        d: '同一天處理好 7 件救護案',
        q: '便當熱了三次，還是同一個',
        m: 7,
        v: achEmsDay,
      },
      {
        id: 'ems16',
        n: '都市平均一日救護量',
        d: '同一天處理好 16 件救護案',
        q: '車還沒消毒完，下一件又來了',
        m: 16,
        v: achEmsDay,
      },
      {
        id: 'ems22',
        n: '全臺負擔最重的救護量',
        d: '同一天處理好 22 件救護案',
        q: '回隊，是一種傳說',
        m: 22,
        v: achEmsDay,
      },
    ],
  },
  {
    g: '火場指揮',
    l: [
      {
        id: 'tr3',
        n: '老傳統',
        d: '通過訓練中心前三關',
        q: '你接續了港都的傳統，局長親自下來指揮',
        m: 3,
        v: () => TRAIN.pass.slice(0, 3).filter(Boolean).length,
      },
      {
        id: 'trall',
        n: '超越傳統',
        d: '通過訓練中心所有關卡',
        q: '老局長每次遇到你，都只能說他從來沒學過這些',
        m: () => TRAIN.pass.length,
        v: () => TRAIN.pass.filter(Boolean).length,
      },
      {
        id: 'tac1',
        n: '那個穿紅色消防衣帽鞋的人',
        d: '進入戰術畫面完成一件案件',
        q: '全消防局只有那幾個人能穿，而你是會親自穿上指揮的人。',
        m: 1,
        v: () => achCnt('tac'),
      },
    ],
  },
  {
    g: '任期',
    l: [
      {
        id: 'term2',
        n: '定海安民',
        d: '做滿兩任市長任期，並再次獲得續聘',
        q: '北有定海，南有安民，無論招牌換幾面，你都還是港都那根定海神針',
        m: 2,
        v: () => (S.term ? S.term.n - 1 : 0),
      },
    ],
  },
  {
    g: '支援到場',
    l: [
      {
        id: 'sup_hwp',
        n: '國道上的奇蹄目',
        d: '國道公路警察（紅斑馬）抵達案件現場控制交通',
        q: '停在最上游，替你擋住整條國道',
        m: 1,
        v: achHwp,
      },
      {
        id: 'sup_swat',
        n: '快開門，查水表了。',
        d: '霹靂小組出現在案件現場',
        q: '水表在後陽台，但他們不是來看水表的',
        m: 1,
        v: achSup('swat'),
      },
      {
        id: 'sup_npasog',
        n: '餘皆牧犬，吾為兇狼',
        d: '維安特勤隊（NPASOG）出現在案件現場',
        q: '看到他們往前走，就換我們往後退',
        m: 1,
        v: achSup('npasog'),
      },
      {
        id: 'sup_reserve',
        n: '猜猜誰去查教召系統了',
        d: '後備步兵出現在案件現場',
        q: '本來以為是同學會，怎麼領到鋼盔',
        m: 1,
        v: achSup('reserve'),
      },
      {
        id: 'sup_infantry',
        n: '上級諄諄教誨，演習視同作戰！',
        d: '步兵出現在案件現場',
        q: '報告，這次真的不是演習',
        m: 1,
        v: achSup('infantry'),
      },
      {
        id: 'sup_marine',
        n: '走過天堂路的那群黑衣人',
        d: '海軍陸戰隊特勤隊（ROCMCSSC）出現在案件現場',
        q: '他們是這個國家治安的最後一道防線',
        m: 1,
        v: achSup('marine'),
      },
    ],
  },
  {
    g: '局長體質',
    l: [
      {
        id: 'tr_fire3',
        n: '三把火的試煉',
        d: '新官上任三把火：三場重大火災都處理好，沒有人罹難',
        q: '火滅了，人都在，位子也坐熱了',
        m: 3,
        v: achTr('fire3', (T) => T.ok),
      },
      {
        id: 'tr_pine',
        n: '局長要過去你們分隊了！',
        d: '行走的人形鳳梨：巡視分隊後一天內，附近處理好 5 件案件，沒有一件逾時',
        q: '訊息一傳出去，群組瞬間安靜',
        h: achTrH,
        m: 5,
        v: achTr('pine', (T) => Math.max(0, ...T.pine.map((p) => (p.bad ? 0 : p.ok || 0)))),
      },
      {
        id: 'tr_flame',
        n: '住警器真的沒有壞',
        d: '傳說中的火屬性：同一局處理好 40 件火警',
        q: '它每一次叫，都不是狼來了',
        h: achTrH,
        m: 40,
        v: achTr('flame', (T) => T.n),
      },
      {
        id: 'tr_aqua',
        n: '局長今天有帶傘',
        d: '傳說中的水屬性：同一局處理好 30 件水域案件',
        q: '氣象署說今天不會下雨，但局長預報相反',
        h: achTrH,
        m: 30,
        v: achTr('aqua', (T) => T.n),
      },
      {
        id: 'tr_hero',
        n: '頭條製造機',
        d: '曾經的英雄：讓弟兄改觀',
        q: '你已經不是第一次上頭條，也不會是最後一次',
        h: achTrH,
        m: 1,
        v: achTr('hero', (T) => (T.up >= SELF_UP.length ? 1 : 0)),
      },
      {
        id: 'tr_heir',
        n: '你的名字',
        d: '鳳凰之子女：讓弟兄改觀',
        q: '新聞終於不再叫你誰的孩子，而是稱呼你的名字',
        h: achTrH,
        m: 1,
        v: achTr('heir', (T) => (T.up >= SELF_UP.length ? 1 : 0)),
      },
      {
        id: 'tr_none',
        n: '巧合',
        d: '上任 10 天內遇到一場重大火災。應該是巧合。',
        q: '真的只是巧合',
        h: () => ['？？？', '？？？'],
        m: 1,
        v: achTr('none', (T) => T.n),
      },
    ],
  },
  {
    g: '臨危受命',
    l: [
      {
        id: 'rb1',
        n: '發得動了',
        d: '臨危受命：完成第一個分隊重建',
        q: '終於不需要接電啟動的工具放在車庫了',
        m: 1,
        v: achRb(rbStnN),
      },
      {
        id: 'rbcc',
        n: '俟局長到任',
        d: '臨危受命：第 5 天前完成勤指中心換新',
        q: '那疊「俟局長到任後辦理」，終於可以辦了',
        m: 1,
        v: achRb(() => (rbEnsure().done[RB_CC] <= 5 ? 1 : 0)),
      },
      {
        id: 'rbmall',
        n: '這次來得及',
        d: '臨危受命：第 30 天的大火，所有人都平安出來',
        q: '這一次，逃生門是開著的',
        m: 1,
        v: achRb(() => (S.mall && S.mall.res && !S.mall.res.lost ? 1 : 0)),
      },
      {
        id: 'rball',
        n: '把燈一盞盞打開',
        d: '臨危受命：分隊全部重建完成',
        q: '每一個車庫，都有人等車回來',
        m: NST0,
        v: achRb(rbStnN),
      },
    ],
  },
];
const ACH_ALL = ACH_LIST.flatMap((g) => g.l);
const achMax = (a) => (typeof a.m === 'function' ? a.m() : a.m);
const achGot = () => ACH_ALL.filter((a) => ACH.d[a.id]).length;

/** 結案時記一筆（statsRecord 呼叫；訓練案不會進來） @param {any} inc @param {any} ok @param {any} rep 戰術結案報告 */
function achCase(inc, ok, rep) {
  if (ACH.off) return;
  // 轉報被退回、仍由本局處理的（pm.special）算本局出勤
  const own = ok && !(inc.defl && !(inc.pm && inc.pm.special));
  ACH.k[inc.k] = (ACH.k[inc.k] || 0) + (own ? 1 : 0);
  const add = (k) => (ACH.c[k] = achCnt(k) + 1);
  if (achLateK(inc)) add('lasthit');
  if (achLateTac(inc)) add('lasttac');
  if (!ok) return achSave();
  const Bs = inc.tacS && inc.tacS.length ? inc.tacS : inc.tac ? [inc.tac] : [];
  if (inc.pm && inc.pm.ohcaRosc) add('rosc');
  // 救貓：動物救援裡，報案人說的是貓；轉報農業局的不算
  if (inc.k === 'animal' && !inc.defl && inc.log.some((/** @type {any} */ l) => l.w === '民' && l.s.includes('貓')))
    add('cat');
  if (KIND_SET.farmCar.has(inc.k)) add('farmcar');
  if (achLandK(inc)) add('sq7700');
  if (Bs.some((B) => B.played) && rep) add('tac');
  achSave();
}

/** 玩家按下「推播CPR志願者」（派遣員、分流護理師自動推播的不算；有沒有人接單都算） @param {any} inc */
function achPioneer(inc) {
  if (ACH.off || S.side || !inc || inc.train || inc.pio !== 0) return;
  ACH.c.pioneer = achCnt('pioneer') + 1;
  achSave();
}

/** 檢查有沒有新達成的；回傳這次解鎖的成就 */
function achCheck() {
  const got = ACH_ALL.filter((a) => !ACH.d[a.id] && a.v() >= achMax(a));
  if (!got.length) return got;
  for (const a of got) {
    ACH.d[a.id] = Date.now();
    ACH.n.push(a.id);
  }
  achSave();
  achPop(got);
  return got;
}
let achT = 0;
/** ui() 每次呼叫：約兩秒檢查一次；標題畫面與訓練關卡中不檢查 */
function achTick() {
  if (ACH.off || TITLE.on || TRAIN.inc || S.side) return;
  const now = performance.now();
  if (now - achT < 2000) return;
  achT = now;
  if (traitCheck()) uiToast('體質開放', '做滿一個任期了。下次開新局，可以選擇局長的體質。', 'ok', 9000);
  achCheck();
  achDot();
}
/** 看過成就頁了（離開那一頁時呼叫）：清掉「新」的標記 */
function achSeen() {
  if (!ACH.n.length) return;
  ACH.n = [];
  achSave();
  achDot();
}
/** 選單按鈕右上角的點：有還沒看過的成就 */
function achDot() {
  const b = $('btnMenu');
  if (b) b.classList.toggle('ach-dot', ACH.n.length > 0);
}

/** 成就清單 @param {boolean} live 有進行中的局才顯示目前進度 */
function achHTML(live) {
  let h = '';
  for (const g of ACH_LIST) {
    h +=
      '<h3 class="ach-g">' +
      g.g +
      '<span>' +
      g.l.filter((a) => ACH.d[a.id]).length +
      ' / ' +
      g.l.length +
      '</span></h3><ul class="ach-l">';
    for (const a of g.l) {
      const t = ACH.d[a.id],
        [hn, hd] = !t && a.h ? a.h() : ['', ''],
        m = achMax(a),
        v = !t && live && m > 1 ? Math.max(0, Math.min(m, a.v())) : 0;
      h +=
        '<li class="ach' +
        (t ? ' got' : '') +
        (ACH.n.includes(a.id) ? ' new' : '') +
        '">' +
        achIcon(hd ? '' : a.id) +
        '<div><b>' +
        (hn || a.n) +
        '</b>' +
        (a.q && !hn ? '<q>' + a.q + '</q>' : '') + // 名稱還沒公開的，副標題也不顯示
        '<span>' +
        (hd || a.d) +
        '</span>' +
        (!t && !hd && a.r ? '<span class="ach-r">' + a.r() + '</span>' : '') +
        (t
          ? '<em>' + saveStamp(t).slice(0, 10) + ' 達成</em>'
          : v
            ? '<em>' + v + ' / ' + m + '</em><i style="--v:' + Math.round((v / m) * 100) + '%"></i>'
            : '') +
        '</div></li>';
    }
    h += '</ul>';
  }
  return h;
}
