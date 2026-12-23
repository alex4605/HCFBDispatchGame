// 大型場所的安檢、駐點醫護與案件紀錄（面板在 js/ui/venue-panel.js）
// 安檢由火災預防科自動跑：每天一處、不花錢、不佔車輛，局長只能把某一處排到明天優先
// 影響刻意做小：缺失沒改善的場所火警難處理一點，合格的好處理一點；有醫護的場所救護接手快一點
// 全部用雜湊決定，不取用模擬亂數
'use strict';

const VEN_CYCLE = 25; // 超過幾天沒檢查算逾期
const VEN_FIX_D = 5; // 限期改善天數，到期自動複查
const VEN_DEF_P = 0.35; // 每次檢查查到缺失的機率
const VEN_LOG_N = 8; // 每處保留幾筆案件紀錄
const VEN_FIRE = { bad: 1.1, ok: 0.92 };
const VEN_NURSE_MUL = 0.92;

/** 常見缺失：依場所型態挑 */
const VEN_DEFECT = {
  exit: '安全門前堆放雜物',
  spk: '撒水頭被貨架擋住',
  bell: '受信總機的警報音響被關掉',
  shut: '防火鐵捲門下方放了東西',
  smoke: '排煙設備無法啟動',
  lamp: '緊急照明燈電池老化',
  box: '室內消防栓箱被遮住',
  lift: '緊急升降機備用電源測試不合格',
};

/**
 * 可以點開看搶救資料的地標種類
 * fl：樓層說明、top：地上樓層數（和雲梯比對）、main：代表案類（建議派遣依這個案類的需求）
 * rn：駐點醫護（h 為在班時段，沒寫就是全天）、df：可能的缺失
 */
const VENUE = {
  t85: {
    fl: '地上 88 層、地下 5 層',
    top: 88,
    main: 'skyscraper',
    df: ['lift', 'smoke', 'bell', 'exit', 'lamp'],
    aed: '一樓大廳與各轉換層',
    plan: [
      '雲梯只搆得到低樓層，高樓層要靠緊急升降機和室內連結送水管。',
      '火場下兩層設前進指揮所，空氣瓶先送上去。',
      '人不必全部往下跑，先往避難層集結再分批帶下來。',
    ],
  },
  t50: {
    fl: '地上 50 層、地下 4 層',
    top: 50,
    main: 'skyscraper',
    df: ['lift', 'smoke', 'exit', 'lamp'],
    aed: '一樓管理室',
    plan: [
      '先找管理室拿緊急升降機鑰匙和樓層平面圖。',
      '水帶從連結送水管接，不要拉樓梯。',
      '風大時注意起火層的門，一開就倒灌。',
    ],
  },
  dept: {
    fl: '地上 12 層、地下 3 層',
    top: 12,
    main: 'deptfire',
    df: ['exit', 'spk', 'shut', 'bell', 'box'],
    rn: { n: '廠護', at: '員工醫護室', h: [10, 22] },
    aed: '服務台',
    plan: [
      '手扶梯是煙的通道，先確認防火鐵捲門有沒有放下來。',
      '廣播疏散後要點名專櫃人員和試衣間。',
      '影城和美食街人最多，先派人去。',
    ],
  },
  mart: {
    fl: '地上 3 層，屋頂停車場',
    top: 3,
    main: 'deptfire',
    df: ['spk', 'exit', 'shut', 'box'],
    aed: '服務台',
    plan: [
      '貨架很高，燒起來會整排倒，別走中間通道。',
      '大跨距鐵皮屋頂，燒久了先撤人再射水。',
      '倉庫有高架堆貨，熱顯像先掃過再進去。',
    ],
  },
  tra: {
    fl: '地下 2 層月台、地面大廳',
    top: 1,
    main: 'train',
    df: ['smoke', 'lamp', 'exit', 'bell'],
    aed: '服務台與月台兩端',
    plan: [
      '先跟行控確認電車線斷電、列車停駛，才能下軌道。',
      '煙往出入口跑，人和煙走同一條路，要先開排煙。',
      '兩端出入口都派人，不要全擠在大廳。',
    ],
  },
  hsr: {
    fl: '高架月台、地上 3 層',
    top: 3,
    main: 'train',
    df: ['lamp', 'exit', 'bell'],
    rn: { n: '車站護理師', at: '站內醫護室', h: [6, 24] },
    aed: '服務台、月台與列車上',
    plan: [
      '高架軌道帶高壓電，行控確認斷電接地前不要上去。',
      '擔架走電梯，月台到大廳只有一部大電梯。',
      '列車上的病人請列車長先報車廂號碼。',
    ],
  },
  dome: {
    fl: '地上 5 層，看台 1 萬 5 千席',
    top: 5,
    main: 'mci',
    df: ['exit', 'lamp', 'bell'],
    rn: { n: '活動醫護站', at: '一樓迴廊（有活動才開）', h: [17, 23] },
    aed: '每個看台入口',
    plan: [
      '散場時所有出入口都是人潮，救護車走選手通道。',
      '檢傷區設在外圍廣場，不要設在場內。',
      '先問主辦單位今天來了多少人。',
    ],
  },
  amuse: {
    fl: '室外遊樂設施，最高 45 公尺',
    top: 3,
    main: 'height',
    df: ['exit', 'lamp', 'bell'],
    rn: { n: '園區護理師', at: '遊客中心醫護室', h: [9, 18] },
    aed: '遊客中心與各大設施',
    plan: [
      '設施卡住時先找操作員，手動釋放比破壞快。',
      '高處受困要先確認安全壓桿沒鬆。',
      '園內道路窄，大車停在員工入口。',
    ],
  },
  stad: {
    fl: '環形看台 5 萬 5 千席，屋頂挑高 40 公尺',
    top: 6,
    main: 'mci',
    df: ['exit', 'lamp', 'bell'],
    rn: { n: '活動醫護站', at: '東側迴廊（有活動才開）', h: [16, 23] },
    aed: '每個看台入口與選手區',
    plan: [
      '演唱會散場時四萬人一起走，先跟主辦單位要管制路線再派車。',
      '檢傷區設在南側廣場，救護車單向進出，不要開進人群。',
      '看台很陡，傷患用搬運椅往上抬到環廊，比往下走快。',
    ],
  },
  power: {
    fl: '汽機房 5 層、煙囪 180 公尺，廠區 3 座煤倉與油槽',
    top: 5,
    main: 'majorind',
    df: ['exit', 'smoke', 'box', 'lamp'],
    rn: { n: '廠護', at: '行政大樓醫護室', h: [8, 20] },
    aed: '行政大樓、汽機房與警衛室',
    plan: [
      '先找值班工程師確認機組停機、斷電，再決定射水位置。',
      '氫氣冷卻的發電機不能貿然射水，先問有沒有洩氫。',
      '廠內有自己的消防車和泡沫，請他們留一個熟路的人帶隊。',
    ],
  },
  hot: {
    fl: '溫泉旅館 2～6 層，沿溪谷分布',
    top: 6,
    main: 'co',
    df: ['exit', 'smoke', 'bell', 'box'],
    aed: '遊客中心與各旅館櫃台',
    plan: [
      '浴室裡有人倒下先想到一氧化碳和硫化氫，戴好面罩再進去。',
      '離最近的急救責任醫院很遠，重症要提早想到直升機或接駁。',
      '大雨後聯外道路常坍方，先問路況再決定從哪一側上山。',
    ],
  },
  zoo: {
    fl: '山坡園區，步道 3 公里',
    top: 2,
    main: 'animal',
    df: ['exit', 'lamp'],
    rn: { n: '園區護理師', at: '遊客服務中心', h: [9, 17] },
    aed: '入口、遊客服務中心與鳥園',
    plan: [
      '動物脫逃時人員先留在車上，等園方獸醫帶麻醉槍過來。',
      '進展示區前要園方確認內外兩道門都上鎖。',
      '園內坡度大，救護車走員工道路比較快。',
    ],
  },
  ferry: {
    fl: '候船室 1 層、浮動碼頭 2 座',
    top: 1,
    main: 'mob',
    df: ['lamp', 'exit'],
    aed: '售票口與每艘渡輪',
    plan: [
      '有人落海先請渡輪停俥，螺旋槳停了再下水。',
      '航道船多，先通報港務單位管制再搜索。',
      '旗洲那一側只有過港隧道一條陸路，傷患可以請渡輪直接載到對岸。',
    ],
  },
  cga: {
    fl: '辦公大樓 6 層、碼頭 1 座，屋頂直升機坪',
    top: 6,
    main: 'mob',
    df: ['exit', 'lamp', 'smoke'],
    rn: { n: '值勤醫護員', at: '勤務指揮中心旁醫務室', h: [0, 24] },
    aed: '勤務指揮中心與每艘巡防艇',
    plan: [
      '海上救起的人會直接送到這裡的碼頭，救護車從東側大門開到船邊接。',
      '海面和港區外的搜索由海巡主導，岸際和港內由消防先下水。',
      '艇庫有油料，碼頭火警先請靠泊的船離岸再射水。',
    ],
  },
  light: {
    fl: '塔高 15 公尺，臨海岬角',
    top: 2,
    main: 'fishing',
    df: [],
    aed: '管理室',
    plan: ['下方礁岸風浪大，救助人員一定要綁繩、穿救生衣。', '消波塊縫隙會困人，先用繩索固定再往下探。'],
  },
  budd: {
    fl: '大殿 3 層、佛塔 8 座，坐佛高 50 公尺',
    top: 7,
    main: 'crowd',
    df: ['exit', 'lamp', 'box', 'bell'],
    rn: { n: '園區醫護站', at: '禮敬大廳', h: [9, 18] },
    aed: '禮敬大廳與大殿',
    plan: [
      '過年過節遊覽車會塞滿聯絡道，改走園區後門的員工道路。',
      '參道很長沒有遮蔭，夏天熱傷害多，先問人在第幾座塔。',
      '人潮推擠時請園方廣播停止入場，再從側邊疏散。',
    ],
  },
  arts: {
    fl: '四座表演廳共用一片曲面大屋頂，地上 3 層、地下 2 層，音樂廳約 2,000 席',
    top: 3,
    main: 'crowd',
    df: ['exit', 'smoke', 'box', 'lamp', 'bell'],
    rn: { n: '前台醫護站', at: '榕樹廣場服務台旁（有演出才開）', h: [13, 22] },
    aed: '各廳前台、榕樹廣場、公園服務中心',
    plan: [
      '四個廳各有自己的入口，先問清楚是歌劇院、音樂廳、戲劇院還是表演廳。',
      '演出中場燈是暗的，請前台先開場燈、停止演出再進去抬人。',
      '廣場是開放式的，救護車可以直接開到屋頂底下；大車停北側卸貨道。',
      '舞台布景與吊桿很高，起火時先確認防火幕有沒有降下來。',
    ],
  },
  mud: {
    fl: '惡地地形，木棧道 600 公尺',
    top: 0,
    main: 'grassfire',
    df: [],
    aed: '停車場旁的服務站',
    plan: [
      '噴口會冒可燃氣體，附近不要用明火，也不要把車停在下風處。',
      '泥漿很深，人陷下去先鋪木板分散重量，不要硬拉。',
      '附近沒有消防栓，雜草火要自己帶水上去。',
    ],
  },
  edu: {
    // 規模、常見案件與現場提醒依學制不同，見 data/schools.js
    df: ['box', 'exit', 'lamp', 'bell'],
    rn: { n: '校護', at: '健康中心', h: [7, 17] },
    aed: '健康中心與體育館',
  },
  lake: {
    fl: '開放水域與環湖步道',
    top: 0,
    main: 'drown',
    df: [],
    aed: '遊客服務中心',
    plan: [
      '下水點選步道缺口，橡皮艇才推得下去。',
      '先問目擊者落水位置，在岸上標出來。',
      '岸邊水草多，潛水搜索要拉繩。',
    ],
  },
  beach: {
    fl: '沙灘與近岸海域',
    top: 0,
    main: 'drown',
    df: [],
    rn: { n: '救生員', at: '救生台', h: [9, 18] },
    aed: '救生站',
    plan: [
      '有離岸流時先平行海岸游，再找地方上岸。',
      '救護車停停車場，沙灘上用滾輪擔架。',
      '搜索範圍要往下風、下流方向放大。',
    ],
  },
};
/** 這個場所的搶救資料；學校依國小、國中、高中、大學各有一份 */
const venueT = (m) => {
  const T = VENUE[m.k];
  if (m.k !== 'edu') return T;
  const E = EDU_CASE[m.n];
  return Object.assign({}, T, E, { rn: Object.assign({}, T.rn, E.at && { at: E.at }) });
};

/** 有搶救資料的地標 @returns {any[]} */
const venues = () => LMK.filter((m) => VENUE[m.k]);
/** 場所的識別字串：名稱加位置，和案件的 inc.lm 相同 */
const venueKey = (m) => m.n + m.x0;
/** 案件發生在哪個場所（沒納管的農地工廠不算） */
const venueOf = (inc) => (inc.lm && venues().find((m) => venueKey(m) === inc.lm)) || null;
/** 這個場所的固定雜湊值 0～1 */
function venueH(m, n) {
  let h = (((S.seed || 1) ^ (m.x0 * 7349 + m.y0 * 9151 + n * 104729)) * 2654435761) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

function venueEnsure() {
  if (!S.ven) S.ven = { log: {}, insp: {}, q: '' };
  return S.ven;
}
/** 安檢狀況：d 最近檢查日（負數為上任前）、def 未改善的缺失、due 改善期限 */
function venueInsp(m) {
  const V = venueEnsure(),
    k = venueKey(m);
  if (!V.insp[k]) {
    const I = venueCheck(m, S.day - 1 - Math.floor(venueH(m, 1) * VEN_CYCLE));
    // 上任前就查到、還沒到期的缺失：檢查日落在限期之內
    if (I.def.length) I.due = (I.d = S.day - 1 - Math.floor(venueH(m, 2) * (VEN_FIX_D - 1))) + VEN_FIX_D;
    V.insp[k] = I;
  }
  return V.insp[k];
}
/** 檢查一處，回傳新的安檢狀況 */
function venueCheck(m, day) {
  const df = VENUE[m.k].df,
    def = [];
  if (df.length && venueH(m, day * 3 + 11) < VEN_DEF_P) {
    def.push(df[Math.floor(venueH(m, day * 3 + 12) * df.length)]);
    const b = df[Math.floor(venueH(m, day * 3 + 13) * df.length)];
    if (b !== def[0]) def.push(b);
  }
  return { d: day, def, due: def.length ? day + VEN_FIX_D : 0 };
}
/** 'none' 免檢、'bad' 有缺失、'old' 逾期、'ok' 合格 */
function venueState(m) {
  if (!VENUE[m.k].df.length) return 'none';
  const I = venueInsp(m);
  return I.def.length ? 'bad' : S.day - I.d > VEN_CYCLE ? 'old' : 'ok';
}
/** 每日：到期的缺失複查結案，再檢查一處（局長指定的優先，其次最久沒檢查的） */
function venueDaily() {
  const V = venueEnsure(),
    vs = venues().filter((m) => VENUE[m.k].df.length);
  for (const m of vs) {
    const I = venueInsp(m);
    if (I.def.length && S.day >= I.due) V.insp[venueKey(m)] = { d: S.day, def: [], due: 0 };
  }
  const free = vs.filter((m) => !venueInsp(m).def.length);
  const m = free.find((x) => venueKey(x) === V.q) || free.sort((a, b) => venueInsp(a).d - venueInsp(b).d)[0];
  V.q = '';
  if (m) V.insp[venueKey(m)] = venueCheck(m, S.day);
}
/** 指定明天優先檢查哪一處 */
function venueQueue(k) {
  venueEnsure().q = k;
}

/** 駐點醫護現在在不在 */
function venueNurseOn(m, t) {
  const R = VENUE[m.k].rn;
  if (!R) return false;
  const h = gameMinOfDay(t) / 60;
  return h >= R.h[0] && h < R.h[1];
}

/** 案件發生在場所時：安檢狀況與駐點醫護的影響，並告知出勤單位 */
function venueSpawn(inc, m) {
  if (m.hid) {
    if (KIND[inc.k].cls === '火警')
      radio(inc, '受理', '這個地點沒有列管資料，不知道裡面堆什麼，附近也沒有消防栓。到場先問業主，水源自己帶。');
    return;
  }
  if (!VENUE[m.k]) return;
  const cl = KIND[inc.k].cls;
  if (cl === '火警') {
    const st = venueState(m);
    if (st === 'bad') {
      inc.dur *= VEN_FIRE.bad;
      const def = venueInsp(m).def.map((d) => VEN_DEFECT[d]);
      radio(inc, '受理', '該場所安檢有缺失還沒改善：' + def.join('、') + '，進去的人注意。');
    } else if (st === 'ok') {
      inc.dur *= VEN_FIRE.ok;
      radio(inc, '受理', '該場所近期安檢合格，搶救平面圖已傳給出勤單位。');
    }
  } else if (cl === '救護' && venueNurseOn(m)) {
    inc.dur *= VEN_NURSE_MUL;
    radio(
      inc,
      '受理',
      VENUE[m.k].rn.n + '已經在病人旁邊照顧，到場後直接找' + (m.k === 'beach' ? '他' : '現場醫護') + '交接。',
    );
  }
}

/** 結案或失敗時記一筆 */
function venueRecord(inc, ok) {
  const m = venueOf(inc);
  if (!m) return;
  const L = venueEnsure().log,
    k = venueKey(m);
  L[k] = [{ d: S.day, n: inc.nm || KIND[inc.k].n, ok: ok ? 1 : 0 }, ...(L[k] || [])].slice(0, VEN_LOG_N);
}
