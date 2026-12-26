// 精神急症與 CIT：當事人類型、公衛協作與危險物品
'use strict';

// 各 CIT 案類之實務配置（依台灣警消衛／社政／校園實務運作）
// collab: 'nurse' 衛生局公衛師 | 'suicide' 衛生局自殺防治訪視員 | 'school' 校護・輔導老師（已在校內無公務車） | 'none' 無公衛介入
// polMode: 'dispatch' 110同步到場（未到前可入場） | 'present' 警方轉報已在場 | 'optional' 預設不叫警（必要時可呼叫） | 'none' 純救護無警力
const TAC_CIT_PROFILES = {
  psych: {
    title: '精神急症態勢（CIT 警消衛）',
    patLbl: '精神急症患者',
    collab: 'nurse',
    collabP: 0.58,
    polMode: 'dispatch',
    canDecline: false,
  },
  crisis: {
    title: '自殺防治處置（CIT 警消衛）',
    patLbl: '危機當事人',
    collab: 'suicide',
    collabP: 0.78,
    polMode: 'dispatch',
    lockRe: /反鎖|關在房間|不開門|鎖門/,
    lockP: 0.35,
    canDecline: false,
  },
  suicall: {
    title: '情緒危機來電（CIT 警消衛）',
    patLbl: '求助當事人',
    collab: 'suicide',
    collabP: 0.7,
    polMode: 'dispatch',
    lockRe: /反鎖|鎖門|門鎖/,
    lockP: 0.32,
    canDecline: false,
  },
  selfharm: {
    title: '自傷處置（CIT 警消衛）',
    patLbl: '自傷當事人',
    collab: 'nurse',
    collabP: 0.65,
    polMode: 'dispatch',
    lockRe: /反鎖|浴室|廁所|關在/,
    lockP: 0.45,
    canDecline: false,
  },
  overdose: {
    title: '疑似藥物過量（救護／關懷）',
    patLbl: '藥物過量患者',
    collab: 'suicide',
    collabP: 0.55,
    polMode: 'optional',
    lockRe: /反鎖|叫不太醒|門鎖/,
    lockP: 0.3,
    canDecline: false,
    mustTx: true,
  },
  hypervent: {
    title: '過度換氣處置（純救護降階）',
    patLbl: '換氣過度患者',
    collab: 'none',
    collabP: 0,
    polMode: 'none',
    canDecline: true,
    declineLbl: '簽具拒送結案',
    declineDesc: '排除氣喘與心因性胸痛後呼吸平穩，患者簽具拒送結案',
  },
  drunk: {
    title: '酒醉鬧事處置（警消鑑別）',
    patLbl: '酒醉當事人',
    collab: 'none',
    collabP: 0,
    polMode: 'present',
    canDecline: true,
    declineLbl: '排除急症・交警管束',
    declineDesc: '排除頭部外傷與低血糖，生命徵象穩定，交由警方保護管束帶回',
  },
  polfake: {
    title: '拘束中不適鑑別（警消協同）',
    patLbl: '受拘束當事人',
    collab: 'none',
    collabP: 0,
    polMode: 'present',
    canDecline: true,
    declineLbl: '非急症・交回警方',
    declineDesc: '身體評估排除真性胸痛／氣喘等急症，簽結交回警方續辦',
  },
  polesc: {
    title: '戒護送醫處置（警消協同）',
    patLbl: '戒護送醫個案',
    collab: 'none',
    collabP: 0,
    polMode: 'present',
    canDecline: false,
    mustTx: true,
  },
  dv: {
    title: '家暴／親密關係衝突（警消＋113）',
    patLbl: '受害當事人',
    collab: 'none',
    collabP: 0,
    polMode: 'dispatch',
    dvMode: true,
    lockRe: /躲在房間|反鎖|門沒有開/,
    lockP: 0.25,
    canDecline: true,
    declineLbl: '包紮拒送・完成 113 通報',
    declineDesc: '已完成外傷包紮與 113 家暴責任通報，受害方意識清楚簽具拒送，交由警方進行保護令程序',
  },
  campus: {
    title: '校園情緒危機（校方＋救護）',
    patLbl: '危機學生',
    collab: 'school',
    collabP: 1,
    polMode: 'optional',
    lockRe: /反鎖|廁所|不願開門/,
    lockP: 0.4,
    canDecline: true,
    declineLbl: '交由輔導室與家長接手',
    declineDesc: '情緒已趨穩且排除自傷與生理急症，完成衛教並交由學校輔導室與家長接手照護',
  },
};

const TAC_COLLAB_META = {
  nurse: {
    nm: '衛生局公衛護理師',
    short: '衛生局公衛師',
    col: '#0d9488',
    bg: 'rgba(17,94,89,.9)',
    fg: '#ccfbf1',
    car: true,
    waitWithPol: true,
    wait: [
      '衛生局公衛師在場：已調閱就醫與用藥紀錄，隨時可進場會同評估。',
      '建議先隔離爭吵家屬，讓救護人員一對一穩步降階！',
      '救護人員啟動「身體評估」時，我會進來一起判定是否帶走就醫。',
      '已聯繫責任醫院急診精神科待命，確認送醫需求後即可轉銜。',
    ],
    assess: [
      '我進來會同救護組確認病史、認知功能與強制就醫要件！',
      '核對過往用藥與自殺防治關懷紀錄中…',
      '依精神衛生法與現場生命徵象，共同評估是否需要帶走就醫。',
      '放輕鬆，我是衛生局護理師，跟救護人員一起幫你看看身體狀況。',
    ],
    done: [
      '會同評估完成，已同步通報責任醫院急診準備收治。',
      '已協調家屬與醫療端窗口，準備協助後續就醫轉銜。',
      '送醫文件與公衛關懷紀錄已建檔完成。',
    ],
  },
  suicide: {
    nm: '自殺防治關懷訪視員',
    short: '自殺防治訪視員',
    col: '#0284c7',
    bg: 'rgba(7,89,133,.9)',
    fg: '#e0f2fe',
    car: true,
    waitWithPol: true,
    wait: [
      '自殺防治關懷訪視員在場：已查詢關懷列管紀錄，先由救護組一對一傾聽降階。',
      '避免多人圍逼或刺激言語，啟動身體評估時我會入室會同評估風險。',
      '若房門反鎖建議先隔門溫和勸導，降低當事人衝動風險！',
    ],
    assess: [
      '我進來會同救護組評估自殺風險、安全計畫與送醫需求。',
      '別害怕，我是衛生局自殺防治關懷員，我們一起找最安全的方法幫你。',
      '核對緊急聯絡人與過往關懷紀錄中…',
    ],
    done: ['會同評估完成，已同步通報自殺防治中心與責任醫院急診。', '已建檔後續關懷訪視轉銜，請救護組安全護送就醫。'],
  },
  school: {
    nm: '校護／輔導老師',
    short: '校護・輔導師',
    col: '#16a34a',
    bg: 'rgba(20,83,45,.9)',
    fg: '#dcfce7',
    car: false,
    waitWithPol: false,
    wait: [
      '校護與輔導老師已在現場：我們已清空圍觀同學，可隨時提供學生輔導紀錄。',
      '請救護人員先溫和建立信任，啟動「身體評估」時我會一起協助安撫與評估。',
      '若家長情緒過於激動說教，建議先引導家長到走廊冷靜！',
    ],
    assess: [
      '同學別怕，老師跟校護在旁邊陪你，讓救護大哥幫你量一下血氧跟脈搏喔。',
      '提供校內健康紀錄與近期輔導狀況給救護組參考。',
      '我們一起評估看看是去醫院檢查，還是先在輔導室交由家長陪伴休息。',
    ],
    done: [
      '校方聯合評估完成！已聯繫導師與家長說明後續照護與輔導計畫。',
      '若需送醫，輔導老師可協助聯繫家長於急診會合。',
    ],
  },
};
// 攻擊器械：dmg 傷害倍率；vest 防刺背心對此器械的減傷倍率（刀刃類效果顯著、鈍器效果有限）；hit 命中倍率
const TAC_PSYCH_WPN = {
  fists: { nm: '拳腳抓扯', dmg: 0.55, vest: 0.75, hit: 1, ico: '✊' },
  knife: { nm: '菜刀', dmg: 1.45, vest: 0.35, hit: 0.9, ico: '🔪', blade: 1 },
  glass: { nm: '碎玻璃', dmg: 1.05, vest: 0.4, hit: 0.85, ico: '🔷', blade: 1 },
  blade: { nm: '美工刀片', dmg: 0.95, vest: 0.35, hit: 0.85, ico: '🔪', blade: 1 },
  chair: { nm: '折疊椅', dmg: 1.0, vest: 0.85, hit: 0.8, ico: '🪑' },
  bat: { nm: '球棒', dmg: 1.25, vest: 0.9, hit: 0.85, ico: '🏏' },
  bottle: { nm: '酒瓶', dmg: 0.95, vest: 0.6, hit: 0.9, ico: '🍾' },
  cane: { nm: '拐杖', dmg: 0.6, vest: 0.85, hit: 0.9, ico: '🦯' },
};
// 街頭（路口／車道）案件與一般住家「情緒激動、摔東西」的情境候選
const TAC_PSYCH_SCN_HOME = ['psychosis', 'mania', 'ptsd', 'youth', 'psychosis'];
const TAC_PSYCH_SCN_STREET = ['psychosis', 'drunk', 'mania', 'diabetic'];
// 依報案內容與案類挑選情境
/** @param {string} txt @param {()=>number} R @param {string} [incKind] */
function tacPsychPickScn(txt, R, incKind) {
  const pick = (a) => a[Math.floor(R() * a.length)];
  if (incKind === 'dv') return 'dv_conflict';
  if (incKind === 'campus') return 'campus_crisis';
  if (incKind === 'hypervent') return /監考|模擬考|口試|考試/.test(txt) ? 'hyperexam' : 'hypervent';
  if (incKind === 'overdose') return 'overdose';
  if (incKind === 'drunk') return 'drunk_street';
  if (incKind === 'polfake') return 'polfake';
  if (incKind === 'polesc') return 'polesc';
  if (incKind === 'selfharm') return 'selfharm';
  if (incKind === 'suicall') return 'selfcall';
  if (incKind === 'crisis') return /頂樓|欄杆|傳訊息|電話/.test(txt) ? 'selfcall' : 'selfharm';
  if (/本人來電|頂樓|欄杆|跳下去/.test(txt)) return 'selfcall';
  if (/失智|阿公|阿嬤|老人家/.test(txt)) return 'dementia';
  if (/玻璃|割|自殘|不想活/.test(txt)) return 'selfharm';
  if (/產後|坐月子|寶寶|嬰兒/.test(txt)) return 'postpartum';
  if (/喝酒|酒癮|戒酒|發抖/.test(txt)) return 'drunk';
  if (/糖尿病|胰島素|冒冷汗/.test(txt)) return 'diabetic';
  if (/退伍|當兵|閃回|鞭炮/.test(txt)) return 'ptsd';
  if (/國中|高中|兒子|女兒|手機|拒學/.test(txt)) return 'youth';
  if (/停藥|聲音|監視/.test(txt)) return 'psychosis';
  if (/路口|車道|街頭/.test(txt)) return pick(TAC_PSYCH_SCN_STREET);
  return pick(TAC_PSYCH_SCN_HOME);
}
