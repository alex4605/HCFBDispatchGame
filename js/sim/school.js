// 消防學校（楠林分隊旁）、緊鄰之港都市政府警察局訓練中心（2 格）與田埔山域訓練場（田埔分隊旁 2×2 格）：
// 前三關為基礎認證（基礎滅火與初期搜救／安全管理與現場指揮／高層建築火警與進階戰術），通過後解鎖現場指揮權；
// 第四～十關設於消防學校／警訓中心（化災／SWR 水域急流／高危 RTF／CIT 精神急症／車禍破壞與斷電安全／局限空間深坑缺氧／歷史性案件雙分區建築倒塌）；
// 第十一～十二關設於田埔山域訓練場（大量傷病患檢傷與後送／山林建物防護演練 WUI）
'use strict';
// 選取用的保留負數 id：-9 已由局本部 HQ_ID（js/ui/hq.js）使用，勿重複
const SCHOOL_ID = -7,
  POL_TC_ID = -8,
  MTN_TC_ID = -10;
// SCHOOL：{x0,y0,w,h,cells,set, p:園區中心, burn:火災模擬屋格, x:模擬屋臨路格, side:臨路側}（園區 2×2 格）
// POL_TC：{x0,y0,w,h,cells,set, p:園區中心, bldg:戰術模擬大樓格, x:臨路格, side:臨路側}（緊鄰 2 格）
// MTN_TC：{x0,y0,w,h,cells,set, p:園區中心, site:建物防護演練格, x:臨路格, side:臨路側}（田埔分隊旁 2×2 格）
/** @type {{ x0: number, y0: number, w: number, h: number, p: [number, number], [key: string]: any } | null} */
let SCHOOL = null;
/** @type {{ x0: number, y0: number, w: number, h: number, p: [number, number], [key: string]: any } | null} */
let POL_TC = null;
/** @type {{ x0: number, y0: number, w: number, h: number, p: [number, number], [key: string]: any } | null} */
let MTN_TC = null;
const TRAIN_N = 12;
const TRAIN = { pass: Array(TRAIN_N).fill(0), inc: null, lv: 0, open: {}, gFold: 0, hOpen: 0 };
// 關卡說明收放：列表預設收合只顯示第一句摘要；戰術側欄預設展開（gFold=1 收合），狀態跨重繪保留
function trainFold(k) {
  if (k === 'g') TRAIN.gFold = TRAIN.gFold ? 0 : 1;
  else if (k === 'h') TRAIN.hOpen = TRAIN.hOpen ? 0 : 1;
  else TRAIN.open[k] = !TRAIN.open[k];
  dirty();
}
const trainSum = (b) => {
  const i = b.indexOf('。');
  return i > 0 && i < b.length - 1 ? b.slice(0, i + 1) : b;
};
const trainSteps = (b) => {
  const p = b.split(/(?=[①②③④⑤⑥⑦⑧])/);
  return p.length < 2
    ? esc(b)
    : esc(p[0]) +
        '<ol class="trsteps">' +
        p
          .slice(1)
          .map((x) => '<li>' + esc(x.replace(/^[①②③④⑤⑥⑦⑧]\s*/, '').replace(/[；;]\s*$/, '')) + '</li>')
          .join('') +
        '</ol>';
};
// 關卡卡片：標題列、摘要、可展開的完整說明、過關條件
/** 關卡名稱去掉「第幾關」（面板卡片不強調關卡序號） */
function trainTitle(L) {
  return String(L.n).replace(/^第[^：]+關：/, '');
}
function trainCard(i, btn) {
  const L = TRAIN_LV[i],
    ok = TRAIN.pass[i],
    lock = i < 3 ? i > 0 && !TRAIN.pass[i - 1] : !tacUnlocked(),
    op = !!TRAIN.open[i],
    tag = i < 3 ? '基礎' : L.mtnSite ? '山域' : L.polSite ? '警消' : '進階',
    full = L.brief,
    sum = trainSum(full);
  return (
    '<div class="trlv' +
    (ok ? ' ok' : '') +
    '"><div class="row" style="padding:0"><b>' +
    (ok ? '✅ ' : lock ? '🔒 ' : '📘 ') +
    (!btn && i >= 3 ? '[' + tag + '] ' : '') +
    trainTitle(L) +
    '</b>' +
    '<button data-train="' +
    (i + 1) +
    '"' +
    (lock || TRAIN.inc ? ' disabled' : '') +
    '>' +
    (ok ? '再次演練' : btn || '開始訓練') +
    '</button></div>' +
    '<div class="sub">' +
    (op ? trainSteps(full) : esc(sum)) +
    '</div>' +
    (sum !== full
      ? '<button class="trfold" data-trbrief="' + i + '">' + (op ? '▴ 收合說明' : '▾ 展開完整說明') + '</button>'
      : '') +
    '<div class="sub trgoal">過關條件：' +
    L.goals.map((g) => g[0]).join('・') +
    '</div></div>'
  );
}
try {
  const v = JSON.parse(localStorage.getItem('hcfb.train') || 'null');
  if (v && Array.isArray(v.pass)) TRAIN.pass = Array.from({ length: TRAIN_N }, (_, i) => (v.pass[i] ? 1 : 0));
} catch {}
const tacUnlocked = () => TRAIN.pass.slice(0, 3).every(Boolean);
// 跳過教學：前三關視為通過
function trainSkip() {
  TRAIN.pass = TRAIN.pass.map((v, i) => (i < 3 || v ? 1 : 0));
  trainSave();
  msg = '已跳過教學，取得現場指揮權；之後仍可回消防學校與田埔山域訓練場練習。';
  dirty();
}
function trainSave() {
  try {
    localStorage.setItem('hcfb.train', JSON.stringify({ pass: TRAIN.pass }));
  } catch {}
}
// 關卡：車輛、受困人數、說明與目標（每個目標回傳是否達成）
/** 消防學校／警訓／山域訓練關卡：goals 為 [目標說明, 達成判定] @type {{n:string,goals:Array<[string,(inc:Incident,B:TacticalState)=>any]>,[k:string]:any}[]} */
const TRAIN_LV = [
  {
    n: '第一關：基礎滅火與初期搜救',
    units: ['11', '11', '16', '71', '91'],
    trap: 1,
    brief:
      '模擬住宅初期火警且屋內有 1 名受困者，由幫浦組（訓中11、訓中12、訓中16）、救助組（訓中71）、救護車（訓中91）與義消人力組協同搶救。操作重點：① 點選幫浦組（或按 1、2）→ 選「入室攻擊 A」點擊起火房間，水線自動延伸入室壓制火勢；② 同時派救助組執行「初期搜索 S」清查各室，尋獲受困者後會自動帶出交由救護車後送；③ 訓中義是一般義消，沒有入室防護訓練：不能進入有煙、有熱的空間，只能在屋外過渡射水、破門、殘火處理，或在乾淨無煙的房間做初期搜索；入室攻擊與深入搜索請派正職幫浦組、救助組（或義消+）。完成救人、送醫與滅火即過關。',
    goals: [
      ['找到並救出受困者', (inc, B) => B.vtot > 0 && B.resc >= B.vtot],
      ['傷患送醫', (inc, B) => B.vtot > 0 && B.tx + (B.noTx || 0) >= B.vtot],
      ['撲滅所有火點', (inc, B) => tacFireOut(B)],
    ],
  },
  {
    n: '第二關：安全管理與現場指揮',
    units: ['11', '11', '16', '71', '41', '91'],
    trap: 1,
    sdb: 1,
    ritDrill: 1,
    brief:
      '演練火場指揮體系與人員安全管制。操作重點：① 右側 ICS 分頁開設「指揮站」並指派「安全官」（設管制板掌握各組氣量）；② 派一組屋外待命小組編成「RIT R」於入口待命；③ RIT 編成後，演習管制官會讓室內一組發出 MAYDAY（空間迷向、氣瓶低壓）：RIT 會自動出動，循 PASS 警報聲找到隊員、接氣拖出（若 RIT 已被改派，要立刻再指派一組「RIT R」）；④ 現場實習自衛消防編組無氣瓶、僅能短暫協助詢問情資或關門侷限。完成搜救與滅火、MAYDAY 隊員由 RIT 救出，其他人員不可倒地。',
    goals: [
      ['開設指揮站', (inc, B) => !!B.st.icp],
      ['指派安全官', (inc, B) => !!B.role.safety],
      ['編成 RIT', (inc, B) => B.sq.some((q) => q.task === 'rit' || q.task === 'ritgo') || !!B.trRit],
      ['MAYDAY：RIT 救出倒地隊員', (inc, B) => B.trMd === 2],
      ['救出受困者並送醫', (inc, B) => B.vtot > 0 && B.tx + (B.noTx || 0) >= B.vtot],
      ['撲滅所有火點', (inc, B) => tacFireOut(B)],
    ],
  },
  {
    n: '第三關：高層建築火警與進階戰術',
    k: 'hifire',
    tfl: [7, 7],
    // 高樓要同時供水（送水口）、攻擊、搜索、換瓶：幫浦 3 組、救助 2 組才分得開人力
    units: ['11', '11', '11', '16', '21', '71', '71', '指', '91'],
    trap: 1,
    brief:
      '模擬 7 層高樓中高樓層火警，配置幫浦組 3 組、救助組 2 組、雲梯車（訓中21）與行動指揮車（訓中指），可分工送水口加壓、攻擊、搜索與換瓶，演練高層建築供水、前線換瓶與防爆燃戰術。操作重點：① 開設「指揮站」，利用 7 層建物之「送水口加壓」（點選幫浦組執行）或於起火層下方開設「前進指揮所」（ICS）支援高樓供水與換瓶；② 搭配進階火場戰術（門控進入／門控冷卻、經窗／水霧／正壓排煙，或雲梯車高樓救援／射水）控制濃煙與高溫；③ 救出受困者送醫並撲滅所有火點，全程不可有人員倒地。',
    goals: [
      ['開設指揮站', (inc, B) => !!B.st.icp],
      ['送水口加壓或開設前進指揮所', (inc, B) => !!((B.sp && B.sp.on) || B.st.fwd || B.trHiStand)],
      ['運用高樓進階戰術（門控／排煙／雲梯）', (inc, B) => !!B.trHiTac],
      ['救出受困者並送醫', (inc, B) => B.vtot > 0 && B.tx + (B.noTx || 0) >= B.vtot],
      ['撲滅所有火點', (inc, B) => tacFireOut(B)],
    ],
  },
  {
    n: '第四關：化災火災與消防機器人協同',
    k: 'chemfire',
    units: ['11', '11', '57', '51', '71', '41', '91', '履'],
    trap: 0,
    epa: 1,
    brief:
      '模擬化工廠起火併化學品外洩，配屬消防機器人（訓中履）與實習毒化災應變隊。建議流程：① 開設「指揮站」與上風處「除污站」（側欄可切換乾／濕除污及位置）；② 派「訓中履」免換裝進入熱區壓制火勢；③ 派化災組或應變隊「化物辨識 I」（辨識前入熱區須著 A 級）並「劃設管制區」；④ 換穿足夠防護衣「止漏 Z」與液體「圍堵」，遇禁水物改以「中和／覆蓋」乾砂悶熄；⑤ 受污染人員撤出建物後會自動前往除污站排隊除污。全員完成除污且火勢撲滅、無人倒地即過關。',
    goals: [
      ['開設指揮站', (inc, B) => !!B.st.icp],
      ['化物辨識', (inc, B) => !!B.chemK],
      ['劃設管制區', (inc, B) => !!B.zone],
      ['止漏完成', (inc, B) => !(B.leak && B.leak.on)],
      ['開設除污站', (inc, B) => !!B.st.decon],
      ['受污染人員全數完成除污', (inc, B) => !B.sq.some((q) => q.cont)],
      ['撲滅所有火點', (inc, B) => tacFireOut(B)],
    ],
  },
  {
    n: '第五關：水域與急流救助（SWR）',
    k: 'swift',
    units: ['11', '71', '艇', '41', '91', '91'],
    trap: 0,
    brief:
      '急流訓練水道模擬溪水暴漲，受困者分處溪中沙洲與急流區，水位持續上升且落水者將隨水流漂移。操作重點：① 嚴禁徒步涉入深水急流；② 派救助組（訓中71）對沙洲架設「橫渡繩索」登洲救援，或於岸際對近岸目標「拋繩救援」；③ 派救生艇（訓中艇）由下水坡道出海執行「水面搜救」攔截漂流者返岸，交由救護車（訓中91、92）全數後送。',
    goals: [
      ['運用水域裝備救援（救生艇／橫渡繩索／拋繩）', (inc, B) => !!B.trSwr],
      ['救出所有受困／落水人員', (inc, B) => B.vtot > 0 && B.resc >= B.vtot],
      ['所有傷患送醫', (inc, B) => B.vtot > 0 && B.tx + (B.noTx || 0) >= B.vtot],
    ],
  },
  {
    n: '第六關：高危情境與 RTF 聯合救護',
    k: 'lonewolf',
    units: ['11', '71', '41', '91', '91', '91'],
    trap: 0,
    polSite: 1,
    brief:
      '於港都市政府警察局訓練中心辦理警消聯合演訓，場內有移動中的持械威脅與多名傷患。操作重點：① 開設「指揮站」；② 紅色熱區嚴禁消防進入，警方（員警 2～4 人／霹靂小組 4～6 人／NPASOG 4～6 人，最多 8 組）將自主增援壓制威脅；③ 對黃色暖區傷患可對消防組下達「編成 RTF」，由警方武裝護衛進入急救（隨警期間暫時鎖控，返抵冷區或威脅排除後自動恢復指揮權）；④ 待警方排除全部威脅後全面搜救並全數後送即過關。',
    goals: [
      ['開設指揮站', (inc, B) => !!B.st.icp],
      ['警方排除所有武裝威脅', (inc, B) => !!(B.rtf && B.rtf.cleared)],
      ['救出所有傷患', (inc, B) => B.vtot > 0 && B.resc >= B.vtot],
      ['所有傷患送醫', (inc, B) => B.vtot > 0 && B.tx + (B.noTx || 0) >= B.vtot],
    ],
  },
  {
    n: '第七關：CIT 警消衛聯合訓練',
    k: 'psych',
    units: ['91', '91', '41'],
    trap: 0,
    polSite: 1,
    cit: 1,
    brief:
      '警消衛聯合危機介入（CIT）演訓：精神急症個案，現場有情緒激動家屬與員警。配置 ALS 救護組（訓中91・3人）與 BLS 救護組（訓中92・2人），家屬分敵意爭吵、說教激化、安撫三類，另有自主警戒與昇階傾向員警及衛生局公衛護理師。操作重點：① 先以「引導移動」將敵意／激化家屬與昇階員警協調退離（保留安撫家屬）；② 派救護組執行「言語降階」降低情緒溫度與暴力傾向；③ 完成「身體評估」（醫療鑑別＋強制就醫要件）；④ 依認知與要件引導患者自願步出或強制約束送醫（若暴力失控將由警方接手 RTF 制伏上銬後再交接約束）。',
    goals: [
      ['引導隔離干擾家屬或昇階員警', (inc, B) => !!(B.psych && B.psych.guidedAny)],
      ['穩定情緒（情緒 ≤ 45）或警方上銬交接', (inc, B) => !!(B.psych && (B.psych.emo <= 45 || B.psych.handedOver))],
      ['完成身體評估（醫療鑑別＋強制就醫要件）', (inc, B) => !!(B.psych && B.psych.assessed)],
      ['安全送醫（自願配合或強制約束）', (inc, B) => !!(B.psych && B.psych.transported)],
    ],
  },
  {
    n: '第八關：車禍破壞救援與斷電安全',
    k: 'rtc',
    pwTrain: 1,
    fuel: 1, // 教學關卡固定有油箱破損漏油（止漏、木屑吸附），不靠亂數
    units: ['11', '71', '71', '41', '91', '91'],
    trap: 1,
    brief:
      '模擬路口重大車禍，轎車撞擊變形且波及路旁電桿導致高壓電線垂落帶電，駕駛與乘客受困車內，並伴隨油料外洩。操作重點：① 開設「指揮站」，並第一時間於側欄點選「通知斷電」請電力公司確認現場斷電（帶電時嚴禁人員接近車輛穩固或破壞）；② 確認斷電後，派救助組（訓中71、訓中72）對受困車輛執行「車輛穩固」（墊木、拔鑰匙斷電防氣囊爆開）；③ 穩固後派救護編組（訓中91、訓中92）進入「醫療處置」（頸椎保護、給氧、監測生命徵象）；④ 救助組執行「破壞救援」（油壓剪、擴張器），同步止漏並以木屑吸附漏油；⑤ 脫困傷患搬出送醫。',
    goals: [
      ['開設指揮站', (inc, B) => !!B.st.icp],
      ['通知電力公司確認現場斷電', (inc) => inc.pow === 2],
      ['完成車輛穩固', (inc, B) => !!B.trStab],
      ['救護編組醫療處置受困者', (inc, B) => !!B.trCare],
      ['破壞救援救出所有受困者', (inc, B) => B.vtot > 0 && B.resc >= B.vtot],
      ['所有傷患送醫', (inc, B) => B.vtot > 0 && B.tx + (B.noTx || 0) >= B.vtot],
    ],
  },
  {
    n: '第九關：局限空間與深坑缺氧救援',
    k: 'confined',
    units: ['11', '71', '41', '91', '91'],
    trap: 0,
    brief:
      '模擬地下管溝／深坑作業人員吸入硫化氫並缺氧倒地，演練標準局限空間救援程序（嚴禁未偵測貿然下坑造成二次傷亡）。操作重點：① 開設「指揮站」建立安全管制；② 派救助組或幫浦組對人孔執行「氣體偵測」（測得 O₂ 含氧量與 H₂S 濃度，未偵測前依法拒絕入坑）；③ 對人孔架設送風機執行「正壓排煙」強制通風稀釋毒氣與補氧；④ 由著空氣呼吸器（SCBA）之小組入坑搜救搬出受困者，並交由救護車全數後送。',
    goals: [
      ['開設指揮站', (inc, B) => !!B.st.icp],
      ['完成人孔氣體偵測', (inc, B) => !!B.pitGm],
      ['啟動正壓送風稀釋毒氣', (inc, B) => !!(B.ppv || B.trPitPpv)],
      ['救出所有深坑受困者', (inc, B) => B.vtot > 0 && B.resc >= B.vtot],
      ['所有傷患送醫', (inc, B) => B.vtot > 0 && B.tx + (B.noTx || 0) >= B.vtot],
    ],
  },
  {
    n: '第十關：歷史性案件演習：建築倒塌（分 2 區）',
    k: 'collapse',
    secs: 'collapse2',
    histTrain: 1,
    pol: 2,
    stageN: 3,
    units: ['指', '11', '11', '71', '71', '71', '91', '91', '91', '95'],
    trap: 0,
    brief:
      '模擬連棟建築強震倒塌，劃分為「前棟倒塌（A 區）」與「後棟倒塌（B 區）」雙責任分區，演練歷史性案件總指揮官（IC）架構。操作重點：① 在「🏛 總指揮總覽」點選「空間・輜重」（或按「🧭 上風分流」）劃設獨立「救護引導後送路線」，與待命集結區分流加速後送；② 將待命集結區（Staging Area）內 3 輛增援車（救助、救護、大傷巴士）分派至前／後棟分區（或一鍵平衡分派）；③ 各分區預設由「分區 AI 指揮官」自主搶救，請對任一分區按「⚔ Take Over 接管」進入戰術板親自指揮；④ 於戰術板 ICS 開設「指揮站」，並派救助組於瓦礫區「架設支撐」後搜救以防二次崩塌；⑤ 跨分區協同調度直到前／後棟所有受困者全數救出並送醫（可隨時切回總覽關注輜重或交回 AI）。',
    goals: [
      [
        '指定獨立救護引導後送路線（與集結區分流）',
        (inc) => !!(inc.hist && inc.hist.evacSide && inc.hist.evacSide !== inc.hist.stageSide),
      ],
      [
        '自待命集結區分派全部待命車輛至前／後棟分區',
        (inc) =>
          !!(
            inc.hist &&
            inc.hist.trStgSent &&
            typeof tacHistStageUnits === 'function' &&
            tacHistStageUnits(inc).length === 0
          ),
      ],
      [
        '親自 Take Over 接管至少一個分區指揮',
        (inc) => !!(inc.hist && (inc.hist.trTook || Object.values(inc.hist.cmds || {}).includes('player'))),
      ],
      [
        '開設指揮站並於瓦礫區完成支撐架設',
        (inc) => {
          const bs = typeof tacHistBoards === 'function' ? tacHistBoards(inc) : inc.tac ? [inc.tac] : [];
          return bs.some((b) => b.st && b.st.icp) && bs.some((b) => b.cells.some((x) => x.rub && x.shore));
        },
      ],
      [
        '兩分區受困者全數救出並送醫',
        (inc) => {
          const bs = typeof tacHistBoards === 'function' ? tacHistBoards(inc) : inc.tac ? [inc.tac] : [];
          const vt = bs.reduce((a, b) => a + (b.vtot || 0), 0);
          const tx = bs.reduce((a, b) => a + (b.tx || 0) + (b.noTx || 0), 0);
          return bs.length >= 2 && vt > 0 && tx >= vt;
        },
      ],
    ],
  },
  {
    n: '第十一關：大量傷病患檢傷與後送（田埔山域場）',
    k: 'mci',
    mtnSite: 1,
    units: ['11', '71', '指', '91', '91', '91', '95'],
    trap: 0,
    vicCap: 10,
    sc: ['活動會場很多人突然倒地，有人呼吸困難', '有人昏倒、有人一直吐，現場很亂'],
    brief:
      '移師田埔山域訓練場大型戶外演訓會場，模擬大量傷病患分散倒地、人數遠超單批救護車運能。操作重點：① 開設「指揮站」（行動指揮車訓中指有 4 名幕僚），在 ICS 分頁指派「救護組長」；② 指派「檢傷官」：進場以擴音器呼叫能行走的傷患至集結處（部分轉為志願者協助搬運），再逐一貼紅／黃／綠檢傷標籤；③ 開設「醫療站」穩住待後送傷患；④ 派救護編組與救助組搬運傷患，善用大傷巴士（訓中95，一次載 6 名）加速後送。全程不可有傷患死亡。',
    goals: [
      ['開設指揮站', (inc, B) => !!B.st.icp],
      ['指派救護組長', (inc, B) => !!B.role.ems],
      ['指派檢傷官（擴音呼叫可行走傷患）', (inc, B) => (B.triCall || 0) > 0],
      ['開設醫療站', (inc, B) => !!B.st.treat],
      ['救出所有傷患', (inc, B) => B.vtot > 0 && B.resc >= B.vtot],
      ['所有傷患送醫', (inc, B) => B.vtot > 0 && B.tx + (B.noTx || 0) >= B.vtot],
    ],
  },
  {
    n: '第十二關：山林建物防護演練（WUI）',
    k: 'forest',
    mtnSite: 1,
    wuiTrain: 1,
    units: ['11', '11', '16', '71', '91'],
    trap: 0,
    brief:
      '於田埔山域訓練場（田埔丘陵）進行山林火警與聚落交界（WUI）建物防護演練：外圍林地火頭正向山坡民宅逼近並伴隨飛火餘燼。操作重點：① 派救助組或無水線小組於林地與民宅間的草地空曠處「開設防火線」切斷地表火蔓延；② 派幫浦組對受威脅民宅執行「周界防護」建立水幕，並撲打或射水撲滅越界飛火；③ 若有受困居民同步協助撤離送醫，堅守至外圍火線過境且民宅零燒毀即過關。',
    goals: [
      ['開設防火線（隔絕林地火頭）', (inc, B) => B.cells.some((x) => x.brk) || !!B.trBrk],
      ['執行民宅周界防護或壓制延燒火點', (inc, B) => !!B.trWuiDef],
      ['守住民宅零燒毀並待火線安全過境', (inc, B) => !!B.wuiPass && !(B.homeLost > 0)],
    ],
  },
];
const tacFireOut = (B) => B.peak > 0 && !B.cells.some((x) => x.h > 0.05);

// 地圖生成後：在楠林分隊附近設消防學校（2×2）與緊鄰警訓中心（2 格），並在田埔分隊旁設「田埔山域訓練場」（2×2）
function placeSchool() {
  SCHOOL = null;
  POL_TC = null;
  MTN_TC = null;
  const s = SPOT.find((x) => x.n === '楠林');
  const land = (x, y, allowHill) => {
    if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) return false;
    const k = K(x, y);
    return (
      !RD[k] &&
      !HWL[k] &&
      (TR[k] === 0 || TR[k] === 5 || (allowHill && TR[k] === 2)) &&
      !inFacility(x, y) &&
      !SPOT.some((z) => z.p && z.p[0] === x && z.p[1] === y)
    );
  };
  const road = (x, y, allowMtn) => {
    const r = cls(x, y);
    return r === 2 || r === 3 || (allowMtn && r === 5);
  };
  if (s && s.p) {
    // 尋找與 2×2 消防學校緊鄰的 2 格（1×2 或 2×1）警訓中心候選位置，優先同樣面向主道路
    const findPol = (x0, y0, W, H, side) => {
      const slots = [
        { x0: x0 + W, y0, w: 1, h: 2, dir: 'e' },
        { x0: x0 - 1, y0, w: 1, h: 2, dir: 'w' },
        { x0, y0: y0 + H, w: 2, h: 1, dir: 's' },
        { x0, y0: y0 - 1, w: 2, h: 1, dir: 'n' },
      ];
      let bestP = null,
        bpScore = -1;
      for (const sl of slots) {
        let ok = true;
        for (let i = 0; i < sl.w && ok; i++)
          for (let j = 0; j < sl.h; j++)
            if (!land(sl.x0 + i, sl.y0 + j, false)) {
              ok = false;
              break;
            }
        if (!ok) continue;
        let sc = 1;
        const hz = side === 'n' || side === 's';
        if (hz && (sl.dir === 'e' || sl.dir === 'w')) {
          const ry = side === 'n' ? sl.y0 - 1 : sl.y0 + sl.h;
          if (road(sl.x0, ry, false)) sc += 3;
        }
        if (!hz && (sl.dir === 'n' || sl.dir === 's')) {
          const rx = side === 'w' ? sl.x0 - 1 : sl.x0 + sl.w;
          if (road(rx, sl.y0, false)) sc += 3;
        }
        const hasRd =
          sl.w === 2
            ? road(sl.x0, sl.y0 - 1, false) ||
              road(sl.x0 + 1, sl.y0 - 1, false) ||
              road(sl.x0, sl.y0 + 1, false) ||
              road(sl.x0 + 1, sl.y0 + 1, false)
            : road(sl.x0 - 1, sl.y0, false) ||
              road(sl.x0 - 1, sl.y0 + 1, false) ||
              road(sl.x0 + 1, sl.y0, false) ||
              road(sl.x0 + 1, sl.y0 + 1, false);
        if (hasRd) sc += 1;
        if (sc > bpScore) {
          bpScore = sc;
          bestP = sl;
        }
      }
      return bestP;
    };
    let best = null,
      bestPol = null,
      bd = 1e9,
      bestNoPol = null,
      bdNoPol = 1e9;
    const W = 2,
      H = 2;
    for (let x0 = s.p[0] - 26; x0 <= s.p[0] + 26; x0++)
      for (let y0 = s.p[1] - 26; y0 <= s.p[1] + 26; y0++) {
        const d = Math.hypot(x0 + W / 2 - s.p[0], y0 + H / 2 - s.p[1]);
        if (d >= bd && d >= bdNoPol) continue;
        let ok = true;
        for (let i = 0; i < W && ok; i++)
          for (let j = 0; j < H; j++)
            if (!land(x0 + i, y0 + j, false)) {
              ok = false;
              break;
            }
        if (!ok) continue;
        const sides = { n: 0, s: 0, w: 0, e: 0 };
        for (let i = 0; i < W; i++) {
          if (road(x0 + i, y0 - 1, false)) sides.n++;
          if (road(x0 + i, y0 + H, false)) sides.s++;
        }
        for (let j = 0; j < H; j++) {
          if (road(x0 - 1, y0 + j, false)) sides.w++;
          if (road(x0 + W, y0 + j, false)) sides.e++;
        }
        const side = Object.keys(sides).sort((a, b) => sides[b] - sides[a])[0];
        if (sides[side] < (side === 'n' || side === 's' ? W : H) / 2) continue;
        const pol = findPol(x0, y0, W, H, side);
        if (pol && d < bd) {
          bd = d;
          best = { x0, y0, w: W, h: H, side };
          bestPol = pol;
        }
        if (d < bdNoPol) {
          bdNoPol = d;
          bestNoPol = { x0, y0, w: W, h: H, side };
        }
      }
    SCHOOL = best || bestNoPol;
    if (SCHOOL) {
      const S0 = SCHOOL,
        cells = [],
        set = new Set();
      const hz = S0.side === 'n' || S0.side === 's',
        L = hz ? S0.w : S0.h,
        D = hz ? S0.h : S0.w;
      const at = (i, j) =>
        hz
          ? [S0.x0 + i, S0.side === 'n' ? S0.y0 + j : S0.y0 + S0.h - 1 - j]
          : [S0.side === 'w' ? S0.x0 + j : S0.x0 + S0.w - 1 - j, S0.y0 + i];
      const out = (i) =>
        hz
          ? [S0.x0 + i, S0.side === 'n' ? S0.y0 - 1 : S0.y0 + S0.h]
          : [S0.side === 'w' ? S0.x0 - 1 : S0.x0 + S0.w, S0.y0 + i];
      const bi = Math.floor(L / 2);
      for (let i = 0; i < L; i++)
        for (let j = 0; j < D; j++) {
          const [x, y] = at(i, j),
            k = K(x, y);
          TR[k] = 0;
          cells.push([x, y]);
          set.add(k);
          CROP[k] = j === 0 ? (i === bi ? 17 : 16) : j >= D - 2 && D >= 4 ? 14 : i === L - 1 && j === 1 ? 13 : 15;
        }
      S0.cells = cells;
      S0.set = set;
      S0.burn = at(bi, 0);
      S0.x = out(bi);
      if (!road(S0.x[0], S0.x[1], false)) S0.x = nbRoad(S0.burn[0], S0.burn[1]) || S0.x;
      S0.p = [S0.x0 + (S0.w - 1) / 2, S0.y0 + (S0.h - 1) / 2];
      if (bestPol) {
        const P = bestPol,
          pcells = [],
          pset = new Set();
        for (let i = 0; i < P.w; i++)
          for (let j = 0; j < P.h; j++) {
            const x = P.x0 + i,
              y = P.y0 + j,
              k = K(x, y);
            TR[k] = 0;
            pcells.push([x, y]);
            pset.add(k);
            CROP[k] = i === 0 && j === 0 ? 18 : 19;
          }
        P.cells = pcells;
        P.set = pset;
        P.bldg = pcells[0];
        P.x = nbRoad(P.bldg[0], P.bldg[1]) || nbRoad(pcells[1][0], pcells[1][1]) || S0.x.slice();
        P.p = [P.x0 + (P.w - 1) / 2, P.y0 + (P.h - 1) / 2];
        POL_TC = P;
      }
    }
  }

  // 在山區「田埔」分隊旁設置 2×2「田埔山域訓練場」（優先臨省道／縣道讓大傷巴士可進場）
  const tm = SPOT.find((x) => x.n === '田埔') || SPOT.find((x) => x.n === '旗峰');
  if (tm && tm.p) {
    let bestM = null,
      bmD = 1e9,
      bestMFb = null,
      bmFbD = 1e9;
    const W = 2,
      H = 2;
    for (let x0 = tm.p[0] - 24; x0 <= tm.p[0] + 24; x0++)
      for (let y0 = tm.p[1] - 24; y0 <= tm.p[1] + 24; y0++) {
        const d = Math.hypot(x0 + W / 2 - tm.p[0], y0 + H / 2 - tm.p[1]);
        if (d < 2 || (d >= bmD && d >= bmFbD)) continue;
        let ok = true;
        for (let i = 0; i < W && ok; i++)
          for (let j = 0; j < H; j++)
            if (!land(x0 + i, y0 + j, true)) {
              ok = false;
              break;
            }
        if (!ok) continue;
        const pickRoad = (allowMtn) => {
          const sides = { n: 0, s: 0, w: 0, e: 0 };
          for (let i = 0; i < W; i++) {
            if (road(x0 + i, y0 - 1, allowMtn)) sides.n++;
            if (road(x0 + i, y0 + H, allowMtn)) sides.s++;
          }
          for (let j = 0; j < H; j++) {
            if (road(x0 - 1, y0 + j, allowMtn)) sides.w++;
            if (road(x0 + W, y0 + j, allowMtn)) sides.e++;
          }
          const sd = Object.keys(sides).sort((a, b) => sides[b] - sides[a])[0];
          return sides[sd] >= 1 ? sd : null;
        };
        const bigSd = pickRoad(false);
        if (bigSd && d < bmD) {
          bmD = d;
          bestM = { x0, y0, w: W, h: H, side: bigSd };
        } else if (!bestM && d < bmFbD) {
          const anySd = pickRoad(true);
          if (anySd) {
            bmFbD = d;
            bestMFb = { x0, y0, w: W, h: H, side: anySd };
          }
        }
      }
    MTN_TC = bestM || bestMFb;
    if (MTN_TC) {
      const M = MTN_TC,
        mcells = [],
        mset = new Set();
      const crops = [20, 21, 22, 23];
      let ci = 0;
      for (let j = 0; j < M.h; j++)
        for (let i = 0; i < M.w; i++) {
          const x = M.x0 + i,
            y = M.y0 + j,
            k = K(x, y);
          mcells.push([x, y]);
          mset.add(k);
          CROP[k] = crops[ci++];
        }
      M.cells = mcells;
      M.set = mset;
      M.site = mcells[1]; // 山坡建物防護模擬屋格
      // 挑選與 2×2 區塊相鄰且可通大車的道路格
      let rx = null;
      for (const [cx, cy] of mcells) {
        for (const [dx, dy] of [
          [0, -1],
          [0, 1],
          [-1, 0],
          [1, 0],
        ]) {
          if (road(cx + dx, cy + dy, false)) {
            rx = [cx + dx, cy + dy];
            break;
          }
        }
        if (rx) break;
      }
      M.x = rx || nbRoad(M.site[0], M.site[1]) || nbRoad(mcells[0][0], mcells[0][1]) || tm.x.slice();
      M.p = [M.x0 + (M.w - 1) / 2, M.y0 + (M.h - 1) / 2];
    }
  }
}

/** 訓練中心分頁：cert 證照科技樹（教室）、depot 保養廠、lv 指揮官訓練關卡 */
let TC_TAB = 'cert';

/** 開啟訓練中心（可指定選取的證照節點與分頁） */
function tcOpen(certSel, tab) {
  sel = SCHOOL_ID;
  selU = null;
  TC_TAB = tab === 'lv' || tab === 'depot' ? tab : 'cert';
  if (certSel && typeof certClick === 'function') certClick(certSel);
  if (SCHOOL) center({ x: SCHOOL.p[0], y: SCHOOL.p[1] });
  dirty();
  ui();
}

function schoolHTML() {
  const tabs =
    '<div class="dh"><b>🎓 訓練中心（楠林消防學校）</b><span class="mono" style="color:var(--amb)">經費 ' +
    fmtMoney(S.money) +
    '</span></div>' +
    '<div class="hqtabs" style="grid-template-columns:1fr 1fr 1fr">' +
    '<button data-tctab="cert"' +
    (TC_TAB === 'cert' ? ' class="on"' : '') +
    '>證照科技樹・特考</button><button data-tctab="depot"' +
    (TC_TAB === 'depot' ? ' class="on"' : '') +
    '>保養廠</button><button data-tctab="lv"' +
    (TC_TAB === 'lv' ? ' class="on"' : '') +
    '>指揮官訓練關卡</button></div>';
  if (TC_TAB === 'depot') return tabs + tcViewHTML() + tcDepotHTML();
  if (TC_TAB === 'cert' && typeof hqTrainHTML === 'function') return tabs + tcViewHTML() + hqTrainHTML();
  return tabs + schoolLvHTML();
}

/** 總教官的寒暄：依訓練進度換台詞（同一天固定一句，不用亂數） */
function tcInstrLine() {
  const nb = TRAIN.pass.slice(0, 3).filter(Boolean).length,
    adv = TRAIN.pass.slice(3).filter(Boolean).length,
    d = (S && S.day) || 1;
  if (TRAIN.inc) return ['學員都在看局長怎麼指揮，慢慢來，安全第一！', '演練進行中，有狀況我這邊隨時喊停。'][d % 2];
  if (!nb)
    return [
      '局長您要來這邊訓練嗎？難得您親自來，先從基礎滅火與初期搜救走一遍吧！',
      '局長好！要不要跟學員一起著裝？第一堂是基礎滅火與初期搜救，很快就上手。',
    ][d % 2];
  if (nb < 3)
    return [
      '局長又來啦！上次表現不錯，下一堂「' + trainTitle(TRAIN_LV[nb]) + '」準備好了。',
      '局長辛苦了，喝口水再上場。接著練「' + trainTitle(TRAIN_LV[nb]) + '」。',
    ][d % 2];
  if (adv < TRAIN_N - 3)
    return [
      '局長已經拿到現場指揮權了！後面的專精課程挑一門有興趣的練練看？',
      '局長好！今天場地都空著，化災、急流、局限空間……您想練哪一個？',
      '局長，田埔山域場那邊也準備好了，要不要移地訓練？',
    ][d % 3];
  return ['局長全部課程都通過了！有空回來帶帶學弟妹吧。', '局長好，訓練塔剛重新漆過，隨時歡迎回來複訓！'][d % 2];
}

function schoolLvHTML() {
  const advDone = TRAIN.pass.slice(3).filter(Boolean).length;
  let h =
    typeof portraitHqBannerHTML === 'function'
      ? portraitHqBannerHTML('tc_instr', esc(tcInstrLine()), '訓練期間暫停新案派發與倒數，不影響評鑑與經費。', {
          sz: 62,
        })
      : '';
  h += foldTip(
    'school',
    '先走完基礎三堂取得現場指揮權，之後分支出專項技術、大型演習與田埔山域移地課程，可依興趣任選。',
    '基礎：滅火搜救、安全指揮與 RIT、高層建築火警。<br>專精分支：化災機器人、SWR 急流、高危 RTF、CIT 精神急症、車禍破壞與斷電、局限空間深坑缺氧、歷史性案件雙分區建築倒塌。<br>田埔山域分支：大量傷病患檢傷與後送、山林建物防護（WUI）。',
  );
  h += '<div class="hd mt">基礎認證路線</div><div class="trpath">';
  for (let i = 0; i < 3; i++) h += trainCard(i);
  h += '</div><div class="trfork-h">' + (tacUnlocked() ? '▼ 分支課程已開放' : '🔒 完成基礎路線後分支開放') + '</div>';
  h += '<div class="trbranch"><div class="hd">專項戰術與大型演習</div>';
  for (let i = 3; i < 10; i++) h += trainCard(i);
  h += '</div><div class="trbranch mtn"><div class="hd">⛰️ 田埔山域移地課程</div>';
  for (let i = 10; i < TRAIN_N; i++) h += trainCard(i);
  h += '</div>';
  if (MTN_TC) h += '<button data-gomtn="1" style="margin-top:6px">⛰️ 定位至田埔山域訓練場</button>';
  h += tacUnlocked()
    ? '<div class="note" style="background:#24463a;color:#d9f3e8">✅ 已取得現場指揮權：各案件均可進入「⚔ 戰術指揮」。</div>'
    : '<div class="sub" style="margin-top:6px">基礎認證進度：' +
      TRAIN.pass.slice(0, 3).filter(Boolean).length +
      ' / 3</div>';
  if (tacUnlocked())
    h +=
      '<div class="sub" style="margin-top:4px">進階專精進度：' +
      advDone +
      ' / ' +
      (TRAIN_N - 3) +
      '（化災／SWR／RTF／CIT／車禍斷電／局限空間／歷史性倒塌／大傷／山林 WUI）</div>';
  if (TRAIN.inc) h += '<button data-trainstop="1" style="margin-top:6px">放棄目前的訓練</button>';
  if (!tacUnlocked() && !TRAIN.inc)
    h +=
      '<button data-trainskip="1" style="margin-top:6px" title="不經訓練直接取得現場指揮權（之後仍可隨時回來練習）">⏭ 跳過基礎教學，直接取得指揮權</button>';
  return h;
}
function polTcHTML() {
  let h =
    '<div class="dh"><b>🛡️ 港都市政府警察局訓練中心（楠林）</b></div>' +
    '<div class="sub" style="margin:4px 0 10px">緊鄰消防局教育訓練中心，設有室內射擊靶場、CQB 戰術模擬場與警車演練區，提供員警、霹靂小組與保一總隊維安特勤隊（NPASOG）常訓，並與消防局、衛生局共同辦理高危情境 RTF 與 CIT 警消衛聯合演訓。</div>' +
    trainCard(5, '開始演訓') +
    trainCard(6, '開始演訓') +
    '<button data-gosch="1" style="margin-top:6px">🎓 前往消防學校（全部 ' +
    TRAIN_N +
    ' 關訓練）</button>';
  if (TRAIN.inc) h += '<button data-trainstop="1" style="margin-top:6px">放棄目前的訓練</button>';
  return h;
}
function mtnTcHTML() {
  let h =
    '<div class="dh"><b>⛰️ 田埔山域訓練場（田埔分隊旁）</b></div>' +
    '<div class="sub" style="margin:4px 0 10px">設於田埔丘陵山區（近台 28 線），園區規劃山林防火線演練帶、WUI 山坡聚落建物防護模擬屋與大型戶外大傷集結暨直升機起降坪，專責辦理大量傷病患檢傷後送與山林建物防護演訓。</div>' +
    trainCard(10, '開始演訓') +
    trainCard(11, '開始演訓') +
    '<button data-gosch="1" style="margin-top:6px">🎓 前往楠林消防學校（全部 ' +
    TRAIN_N +
    ' 關訓練）</button>';
  if (TRAIN.inc) h += '<button data-trainstop="1" style="margin-top:6px">放棄目前的訓練</button>';
  return h;
}

// 開始訓練：在對應訓練場建立模擬案件，由訓練隊出動並直接進入戰術指揮
function trainStart(lv) {
  if (TRAIN.inc || !SCHOOL) return;
  const L = TRAIN_LV[lv - 1];
  if (!L) return;
  const usePol = !!(L.polSite && POL_TC);
  const useMtn = !!(L.mtnSite && MTN_TC);
  const siteCell = useMtn ? MTN_TC.site : usePol ? POL_TC.bldg : SCHOOL.burn,
    siteRoad = useMtn ? MTN_TC.x : usePol ? POL_TC.x : SCHOOL.x;
  const inc = makeInc(L.k || 'mfire', siteCell, siteRoad, 'city', true, { ax: siteRoad[0], ay: siteRoad[1] });
  inc.train = lv;
  if (L.pol) inc.pol = L.pol;
  if (L.secs) inc.pm.secs = L.secs;
  if (L.tfl) inc.tfl = L.tfl.slice();
  if (L.epa) {
    inc.epa = 3;
    inc.epaTr = 1;
    inc.epaB = epaBase();
  }
  if (L.wuiTrain) {
    const wk = K(siteCell[0], siteCell[1]);
    const fx0 = siteCell[0],
      fy0 = Math.max(0, siteCell[1] - 1),
      fx1 = Math.min(N - 1, siteCell[0] + 1);
    const fm = new Map();
    fm.set(K(fx0, fy0), { x: fx0, y: fy0, h: 0.78, fu: 1, f0: 1, wet: 0 });
    fm.set(K(fx1, fy0), { x: fx1, y: fy0, h: 0.65, fu: 1, f0: 1, wet: 0 });
    inc.wf = {
      trainWave: 1,
      trainWk: wk,
      trainDir: 'n',
      o: [fx0, fy0],
      wind: { d: [0, 1], nm: '北風 3 m/s', v: 1.1, ms: 3 },
      F: fm,
      B: new Set(),
      BK: new Set(),
      bp: {},
      E: [],
      peak: fm.size,
      as: {},
      auto: 0,
      heli: { st: 0, t: 0, n: 0, sec: 'head', cd: 0, fx: [] },
      crew: { st: 0, t: 0, n: 0, sec: 'head' },
      thr: new Set([wk]),
      prot: new Set(),
      wd: new Set(),
      hit: new Set(),
      lost: 0,
      mop: 0,
      done: 0,
      t0: S.t,
    };
  }
  inc.nm = (useMtn ? '田埔山域演訓（' : usePol ? '警消聯合演訓（' : '消防學校訓練（') + L.n.split('：')[0] + '）';
  inc.addr = useMtn
    ? '田埔山域訓練場（田埔丘陵演訓園區）'
    : usePol
      ? '港都市政府警察局訓練中心（警消聯合演訓場）'
      : '楠林消防學校訓練場';
  inc.pay = 0;
  inc.pen = 0;
  inc.left = inc.max = 99999;
  inc.pm.trap = L.trap;
  inc.pm.special = false;
  inc.calls = 1;
  if (L.sc) inc.pm.sc = L.sc.slice();
  inc.pm.area = Math.min(inc.pm.area || 40, 40 + lv * 15);
  inc.pm.lvl = 1;
  inc.pm.load = '中';
  if (lv <= 2) inc.tfl = [2, 2];
  const extraTag = L.units.includes('履')
    ? '與消防機器人訓中履'
    : L.units.includes('艇')
      ? '與救生艇訓中艇'
      : L.units.includes('95')
        ? '與大傷巴士訓中95'
        : L.units.includes('21')
          ? '與雲梯車訓中21'
          : '';
  inc.log = [
    {
      w: '台',
      s:
        (L.cit ? 'CIT 警消衛聯合演訓 ' : useMtn ? '田埔山域訓練場 ' : usePol ? '警消聯合演訓 ' : '消防學校') +
        L.n +
        '：' +
        L.brief,
      t: 0,
    },
    {
      w: '台',
      s: L.cit
        ? '本關由訓中91（ALS 高救 3 人）與訓中92（BLS 救護 2 人）會同警訓中心巡邏警網與衛生局公衛護理師聯合演訓。'
        : '本關由訓練假想單位「訓中」（' +
          (lv <= 4 ? '訓中11、訓中12…另有訓中義人力組' : '訓中分隊救災編組') +
          extraTag +
          '）出動' +
          (useMtn
            ? '，於田埔山域訓練場進行移地實作演訓。'
            : usePol
              ? '，並由港都市政府警察局訓練中心警力（員警／霹靂小組／NPASOG）自主投入聯合演訓。'
              : '，車輛為訓練中心的除役／演訓消防車。'),
      t: 0,
    },
  ];
  TRAIN.inc = inc.id;
  TRAIN.lv = lv;
  const st = SPOT.findIndex((s) => s.n === '楠林'),
    cnt = {};
  for (const code of L.units) {
    const baseN = parseInt(code, 10),
      kcnt = cnt[code] || 0;
    cnt[code] = kcnt + 1;
    addU(st, code);
    const u = S.units[S.units.length - 1];
    u.cs = Number.isFinite(baseN) ? '訓中' + (baseN + kcnt) : '訓中' + code + (kcnt ? kcnt + 1 : '');
    u.trainee = 1;
    u.x = siteRoad[0];
    u.y = siteRoad[1];
    const isAls = code === '91' && (!L.cit || kcnt === 0);
    if (send(inc, u, code === '91' ? (isAls ? 'ALS' : 'BLS') : null)) {
      if (code === '91') {
        u.mode = isAls ? 'ALS' : 'BLS';
        u.tp = isAls;
        u.crew = isAls ? 3 : 2;
      }
      u.x = inc.ax;
      u.y = inc.ay;
      u.path = [[inc.ax, inc.ay]];
      if (L.histTrain || L.mtnSite || L.wuiTrain || L.tfl || L.k === 'confined') u.turn = 0;
    }
  }
  reindex();
  sel = inc.id;
  msg = '開始' + L.n + '：車輛到場後自動進入戰術指揮。';
  dirty();
}
// 結束訓練（通過、失敗或放棄）：移除訓練案件，車輛返隊
function trainEnd(why) {
  const lv = TRAIN.lv;
  const L = lv ? TRAIN_LV[lv - 1] : null;
  const inc = S.inc.find((i) => i.id === TRAIN.inc);
  if (TAC.open && TAC.id === TRAIN.inc) tacClose(why);
  if (inc) {
    release(inc, 0);
    S.inc.splice(S.inc.indexOf(inc), 1);
  }
  S.units = S.units.filter((u) => !u.trainee);
  reindex();
  TRAIN.inc = null;
  TRAIN.lv = 0;
  sel = L && L.mtnSite && MTN_TC ? MTN_TC_ID : L && L.polSite && POL_TC ? POL_TC_ID : SCHOOL_ID;
  msg = why;
  dirty();
}
// 每幀：車到場後自動進入戰術指揮、檢查目標、失敗條件
function trainStep() {
  if (!TRAIN.inc) return;
  const inc = S.inc.find((i) => i.id === TRAIN.inc);
  if (!inc) {
    TRAIN.inc = null;
    return;
  }
  if (!inc.tac || !inc.tac.played) {
    if (inc.rev && !TAC.open) tacOpen(inc);
    if (!inc.tac || !inc.tac.played) return;
  }
  const B = inc.tac,
    L = TRAIN_LV[TRAIN.lv - 1];
  // 歷史性案件教學關（第十關）：首幀將前後棟初始兵力平衡編組，並把 3 輛增援車置於待命集結區供總指揮演練調派
  if (L.histTrain && L.stageN && inc.hist && !inc.hist.trStgInit && inc.tacS && inc.tacS.length >= 2) {
    const trUs = S.units.filter((u) => u.inc === inc.id && u.st === 'work' && u.trainee);
    if (trUs.length >= L.units.length) {
      inc.hist.trStgInit = 1;
      const byCode = (c) => trUs.filter((u) => u.code === c);
      const p11 = byCode('11'),
        r71 = byCode('71'),
        a91 = byCode('91'),
        b95 = byCode('95'),
        cmdU = byCode('指');
      if (cmdU[0]) cmdU[0].tsec = 0;
      if (p11[0]) p11[0].tsec = 0;
      if (p11[1]) p11[1].tsec = 1;
      if (r71[0]) r71[0].tsec = 0;
      if (r71[1]) r71[1].tsec = 1;
      if (a91[0]) a91[0].tsec = 0;
      if (a91[1]) a91[1].tsec = 1;
      const toStage = [r71[2], a91[2], b95[0]].filter(Boolean);
      for (const u of toStage) {
        u.tsec = -1;
        u.tsecT = 0;
      }
      const prevTac = inc.tac;
      const prevCur = tacSecCur;
      for (let i = 0; i < inc.tacS.length; i++) {
        tacSecCur = i;
        inc.tac = inc.tacS[i];
        try {
          tacSync(inc);
        } finally {
          tacSecCur = prevCur;
        }
      }
      inc.tac = prevTac;
      if (typeof tacHistScanEsc === 'function') tacHistScanEsc(inc);
      radio(
        inc,
        '演習管制官',
        '【歷史性案件演習開始】前棟／後棟分區各有先遣組並由分區 AI 代理，另有 ' +
          toStage.length +
          ' 輛增援車（' +
          toStage.map((u) => u.cs).join('、') +
          '）已於待命集結區報到，請總指揮先規劃後送路線並分派增援！',
      );
      tTopH = tSideH = tBotH = '';
      if (typeof tacUI === 'function' && TAC.open) tacUI();
    }
  }
  if (TRAIN.lv <= 4 && !B.st.air && tacNeedSCBA(B)) {
    B.st.air = { u: null, side: B.arr, t: S.t, staff: 0, auto: 1 };
    for (const q of B.sq) if (q.refill === 'none') q.refill = null;
  }
  // 第一關教練提示：記錄玩家是否已下達入室攻擊、初期搜索
  if (B.sq.some((q) => q.ty === 'pump' && q.task === 'attack')) B.trAtk = 1;
  if (B.sq.some((q) => q.ty === 'resc' && (q.task === 'search' || q.task === 'search2'))) B.trSrch = 1;
  if (B.sq.some((q) => q.task === 'rit' || q.task === 'ritgo')) B.trRit = 1;
  if ((B.sp && B.sp.on) || B.st.fwd || B.sq.some((q) => q.task === 'stand' || q.task === 'fwdgo')) B.trHiStand = 1;
  if (B.sq.some((q) => /^(dctrl|dcool|vent|hydro|ppv|npv|vvent|roof|ladder|aeriallad|master)$/.test(q.task || '')))
    B.trHiTac = 1;
  if (L.ritDrill) trainRitDrill(inc, B);
  if (B.ppv || B.sq.some((q) => q.task === 'ppv')) B.trPitPpv = 1;
  if (B.cells.some((x) => x.brk) || B.sq.some((q) => q.task === 'brk')) B.trBrk = 1;
  if (B.wui && B.sq.some((q) => /^(guard|cover|beat|attack|trans)$/.test(q.task || ''))) B.trWuiDef = 1;
  if (
    B.water &&
    (B.water.ropes.length > 0 || B.sq.some((q) => q.task === 'bsrch' || q.task === 'trv' || q.task === 'throw'))
  )
    B.trSwr = 1;
  if (B.rtf && B.sq.some((q) => q.rtfLock || q.task === 'rtf')) B.trRtf = 1;
  // 大量傷病患教學：傷患人數上限、傷勢不低於黃色，避免一開場就有人來不及處置
  if (L.vicCap && !B.trCap) {
    B.trCap = 1;
    let n = 0,
      cut = 0;
    for (const x of B.cells) {
      if (!(x.vic > 0)) continue;
      const keep = Math.max(0, Math.min(x.vic, L.vicCap - n));
      cut += x.vic - keep;
      x.vic = keep;
      n += keep;
      if (keep) x.vh = Math.max(x.vh || 0, 0.5);
      else x.pin = 0;
    }
    B.vtot = Math.max(0, B.vtot - cut);
  }
  // 車禍破壞救援：記錄開場時已穩固的位置，之後新完成穩固才算；救護編組開始醫療處置
  if (!B.trStab0) B.trStab0 = new Set(B.cells.filter((x) => x.stab).map((x) => x.f + ':' + x.c));
  if (B.cells.some((x) => x.stab && !B.trStab0.has(x.f + ':' + x.c))) B.trStab = 1;
  if (B.sq.some((q) => q.ty === 'ems' && q.task === 'care' && q.cwS)) B.trCare = 1;
  if (!TAC.open) {
    trainEnd('已離開訓練場，訓練中止。');
    return;
  }
  const Bs = inc.tacS && inc.tacS.length ? inc.tacS : [B];
  // RIT 演練：演習管制官安排倒地的那一組不算失敗（要由 RIT 救出）
  const badB = Bs.find(
    (b) => b.lost || b.lodd || b.sq.some((q) => q.down && !q.trMd) || (L.wuiTrain && b.homeLost > 0),
  );
  if (badB) {
    const whyFail =
      L.wuiTrain && badB.homeLost > 0 ? '民宅遭山火延燒' : badB.lost ? '受困者罹難' : '有隊員倒地（MAYDAY）';
    trainEnd('訓練未通過：' + whyFail + '。請再試一次。');
    return;
  }
  if (L.goals.every((g) => g[1](inc, B))) {
    TRAIN.pass[TRAIN.lv - 1] = 1;
    trainSave();
    const tail =
      TRAIN.lv === 4
        ? '完成進階化災訓練。'
        : TRAIN.lv === 5
          ? '完成水域與急流救助（SWR）訓練。'
          : TRAIN.lv === 6
            ? '完成警消聯合高危情境 RTF 演訓。'
            : TRAIN.lv === 7
              ? '完成 CIT 警消衛聯合精神急症演訓。'
              : TRAIN.lv === 8
                ? '完成車禍破壞救援與斷電安全訓練。'
                : TRAIN.lv === 9
                  ? '完成局限空間與深坑缺氧救援訓練。'
                  : TRAIN.lv === 10
                    ? '完成歷史性案件演習（雙分區建築倒塌總指揮調度）！'
                    : TRAIN.lv === 11
                      ? '完成田埔山域場大量傷病患檢傷與後送演訓。'
                      : TRAIN.lv === 12
                        ? '完成田埔山域場山林建物防護（WUI）演練！'
                        : tacUnlocked()
                          ? '已取得現場指揮權，可挑戰第 4～12 關進階專精與田埔山域訓練場課程！'
                          : '繼續下一關。';
    trainEnd('🎉 ' + L.n + ' 通過！' + tail);
  }
}
/**
 * 第二關 RIT 啟動演練：RIT 編成且室內有小組作業約 15 秒後，演習管制官讓其中一組發出 MAYDAY（空間迷向、氣瓶低壓）；
 * RIT 依 MAYDAY 自動出動（tacDown），把人救出就達成。演練用：倒地者體力保底、救出後不報停送醫
 * B.trMd：0 尚未觸發｜1 MAYDAY 中｜2 已由 RIT 救出
 * @param {Incident} inc @param {TacticalState} B
 */
function trainRitDrill(inc, B) {
  if (B.trMd === 1) {
    const dn = B.sq.find((q) => q.trMd);
    if (!dn || dn.gone) return;
    dn.hp = Math.max(dn.hp, 0.6); // 演練：不會因為晚到而殉職
    if (!dn.down) {
      B.trMd = 2;
      dn.trMd = 0;
      dn.inj = 0;
      radio(inc, '演習管制官', 'RIT 已救出 ' + dn.cs + '，MAYDAY 解除。請安全官確實人員清點（PAR）。');
    }
    return;
  }
  if (B.trMd || !B.trRit || tacFireOut(B)) return;
  const cand = B.sq.filter(
    (q) =>
      tacIn(q) &&
      !q.down &&
      q.ty !== 'robot' &&
      !q.sdb &&
      !/^(rit|ritgo|carry|exit)$/.test(q.task) &&
      !q.carry &&
      tacCel(B, q.f, q.c).h < 0.3,
  );
  if (!cand.length || !B.sq.some((q) => q.task === 'rit')) {
    B.trMdT = 0;
    return;
  }
  if (!B.trMdT) B.trMdT = S.t;
  if (S.t - B.trMdT < 15) return;
  const q = cand.sort((a, b) => tacCel(B, a.f, a.c).h - tacCel(B, b.f, b.c).h)[0];
  B.trMd = 1;
  q.trMd = 1;
  radio(inc, '演習管制官', '【MAYDAY 演練】' + q.cs + ' 在' + tacNm(B, q.f, q.c) + '空間迷向、氣瓶低壓，請 RIT 出動！');
  tacDown(inc, B, q, '空間迷向、氣瓶低壓');
  q.inj = 0;
  q.hp = Math.max(q.hp, 0.6);
  q.air = Math.max(q.air, 0.25);
}
/**
 * 第一關逐步教練提示：依玩家目前選取的小組與指令，告訴他下一個要按什麼
 * @returns {string} 提示文字（HTML 已跳脫）；無提示時回傳空字串
 */
function trainCoach(inc, B) {
  if (inc.train !== 1) return '';
  if (!B.sq.length) return '小組正在進場，到場後就可以下令。';
  const cur = B.sq.find((q) => q.u === TAC.sq);
  const mob = typeof isMob === 'function' && isMob();
  const pick = (ty, nm) => {
    if (cur && cur.ty === ty) return '';
    const i = B.sq.findIndex((q) => q.ty === ty && !q.down);
    return (
      '點選底部小組列的' +
      nm +
      (!mob && i >= 0 && i < 9 ? '（或按數字鍵 ' + (i + 1) + '）' : '') +
      '，畫面上該組人員會亮框。'
    );
  };
  // 選到一般義消：先說明能做與不能做的事
  if (cur && (cur.sk === 'vol' || cur.sk === 'vol_log'))
    return (
      cur.cs +
      ' 是一般義消，不能進入有煙、有熱的空間。可以在屋外「過渡射水」、破門、殘火處理，或到乾淨無煙的房間「初期搜索」；' +
      (!B.trAtk ? '入室攻擊請改選幫浦組。' : !B.trSrch ? '進屋搜索請改選救助組。' : '火滅後可以讓義消做殘火處理。')
    );
  if (!B.trAtk) {
    const p = pick('pump', '幫浦組');
    if (p) return '① ' + p;
    if (TAC.ord !== 'attack') return '② 在指令列按「入室攻擊」（快捷鍵 A）。';
    return '③ 點畫面中冒火的房間：小組會拉水線進屋壓制火勢。';
  }
  if (!B.trSrch) {
    const p = pick('resc', '救助組');
    if (p) return '④ 很好，水線已進攻。接著' + p;
    if (TAC.ord !== 'search') return '⑤ 按「初期搜索」（快捷鍵 S）。';
    return '⑥ 點有門的房間開始搜索；搜完會自動往同層下一間找。';
  }
  if (B.vtot > 0 && B.resc < B.vtot)
    return '⑦ 搜索進行中。找到受困者後救助組會自動搬出交給救護車；可以先再派一組幫浦組攻擊其他火點。';
  if (B.vtot > 0 && B.tx + (B.noTx || 0) < B.vtot) return '⑧ 受困者已救出，救護車裝載後會自動後送，稍等一下。';
  if (!tacFireOut(B)) return '⑨ 最後把剩下的火點撲滅：選幫浦組對仍在燒的房間下「入室攻擊」。';
  return '';
}

// 戰術側欄上方：訓練目標清單
/** @param {Incident} inc @param {number} [hist] 歷史性案件總覽：預設收合（下一步另由「下一步」卡顯示），只留進度 */
function trainGoalsHTML(inc, hist) {
  if (!inc.train) return '';
  const B = inc.tac,
    L = TRAIN_LV[inc.train - 1];
  const doneN = L.goals.filter((g) => g[1](inc, B)).length,
    fold = hist ? 0 : TRAIN.gFold;
  if (hist && !TRAIN.hOpen)
    return (
      '<div class="note" style="background:#1f3346;color:#d6e6f6;padding:5px 8px"><b>🎓 ' +
      esc(L.n) +
      '</b> <span class="mono">' +
      L.goals.map((g) => (g[1](inc, B) ? '●' : '○')).join('') +
      ' ' +
      doneN +
      '/' +
      L.goals.length +
      '</span><button class="trfold" data-trbrief="h" style="float:right">▾ 說明與目標</button></div>'
    );
  return (
    '<div class="note" style="background:#1f3346;color:#d6e6f6"><b>🎓 ' +
    L.n +
    '（' +
    doneN +
    '/' +
    L.goals.length +
    '）</b><button class="trfold" data-trbrief="' +
    (hist ? 'h' : 'g') +
    '" style="float:right">' +
    (fold ? '▾ 說明' : '▴ 收合') +
    '</button>' +
    (fold ? '' : '<div style="margin:4px 0 6px;line-height:1.45">' + trainSteps(L.brief) + '</div>') +
    (() => {
      const t = trainCoach(inc, B);
      return t
        ? '<div class="trcoach" style="margin:4px 0;padding:4px 6px;border-radius:4px;background:#3b2f12;color:#fde68a"><b>🧭 教官提示：</b>' +
            esc(t) +
            '</div>'
        : '';
    })() +
    '<div style="border-top:1px solid rgba(255,255,255,.12);padding-top:4px">' +
    (fold
      ? (() => {
          const g = L.goals.find((x) => !x[1](inc, B));
          return g ? '下一步：⬜ ' + g[0] : '✅ 全部目標完成';
        })()
      : L.goals.map((g) => (g[1](inc, B) ? '✅ ' : '⬜ ') + g[0]).join('<br>')) +
    '</div></div>'
  );
}
