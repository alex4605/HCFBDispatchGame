// ===== 士氣外化：低士氣的倦怠行為、高士氣的暖心舉動 =====
// 局裡不可能逐件追蹤隊員面對民眾的態度，人事室不記錄；只會被民眾拍下或分享，出現在網路輿論與民意上。
// 以案件編號雜湊決定是否發生（不消耗模擬 rng，避免打亂其他隨機事件）
const HR_MOOD_LO = 50; // 低於此士氣開始出現倦怠（burnout）行為
const HR_MOOD_HI = 68; // 高於此士氣開始出現暖心舉動
const HR_MOOD_PMAX = 0.32; // 士氣極端時每件案件發生機率上限
const HR_MOOD_CRISIS_K = /psych|crisis|suicall|suicide|jump|rant|dv/;
const HR_MOOD_DRUNK_K = /drunk|rant|psych/;

/**
 * 適用案件：any 全部／ems 救護／fr 火警與救助／crisis 精神與危機／drunk 酒醉與精神／lang 語言不通
 * 貼文 {a} 代入地址
 * @type {Record<string, { on: string; d: number; posts: string[] }>}
 */
const HR_MOOD_NEG = {
  drive: {
    on: 'any',
    d: -0.25,
    posts: [
      '剛剛在{a}附近那台救護車一下急煞一下暴衝，坐後面的家屬臉都白了',
      '跟在消防車後面，司機油門踩一下放一下，整條路被搞得很緊張',
      '家人坐救護車去醫院，說路上被甩到快吐，後面還躺著病人耶…',
    ],
  },
  vent: {
    on: 'any',
    d: -0.35,
    posts: [
      '{a}報案的阿伯被消防員大聲兇「這種事也打 119」，旁邊的人都看傻了',
      '我媽只是問一下要送哪間醫院，就被回「你問那麼多幹嘛」',
      '拍到{a}有隊員對報案人摔東西出氣，看得出來很累，但還是不應該吧',
    ],
  },
  mutter: {
    on: 'any',
    d: -0.3,
    posts: [
      '在{a}聽到消防員一直碎念「又是這種爛案子」「一天到晚叫」，家屬就站在旁邊',
      '救護人員全程碎碎念，好像我們打 119 是在找他麻煩',
      '{a}現場有隊員邊做事邊罵上面，聲音大到整條巷子都聽得到',
    ],
  },
  phone: {
    on: 'any',
    d: -0.25,
    posts: [
      '{a}現場有隊員靠在車邊滑手機，裡面的人還在處理欸',
      '朋友在{a}出車禍，說旁邊消防員一臉放空，叫了兩次才有反應',
    ],
  },
  honk: {
    on: 'any',
    d: -0.2,
    posts: [
      '消防車返隊路上沒開警報，還對前面的機車狂按喇叭，是在急什麼',
      '{a}路口看到救護車司機搖下車窗罵行人，態度好差',
    ],
  },
  cold: {
    on: 'ems',
    d: -0.4,
    posts: [
      '阿嬤在{a}倒地，救護員看都不看家屬一眼，問什麼都只回「嗯」',
      '我爸胸痛很害怕，救護員一路上都不跟他說話，真的覺得很冷',
      '家屬在旁邊哭，救護員只說「要不要上車？不上我們走了」…是累壞了嗎',
    ],
  },
  rough: {
    on: 'ems',
    d: -0.35,
    posts: [
      '{a}救護員搬我外婆下樓，擔架一路撞樓梯扶手也沒放慢，看得好心疼',
      '我爸腳骨折，救護員抬上車的時候超粗魯，痛到大叫也沒人理',
    ],
  },
  curt: {
    on: 'ems',
    d: -0.2,
    posts: [
      '家人被載走，問救護員送哪間只丟一句「到了就知道」，我們要怎麼跟過去？',
      '救護員什麼都不解釋，量完血壓就說上車，家屬完全狀況外',
    ],
  },
  mess: {
    on: 'fr',
    d: -0.25,
    posts: [
      '{a}火警處理完，水帶直接拖過人家客廳，滿地泥巴鞋印，連一句抱歉都沒有',
      '消防員破門進來救人很感謝，但走的時候門就這樣開著，東西也沒人收',
    ],
  },
  mock: {
    on: 'drunk',
    d: -0.35,
    posts: [
      '{a}有個醉倒的大叔，消防員在旁邊笑他「又是你喔」，被路人拍下來了',
      '精神不穩的鄰居發作，來處理的隊員一直嘲諷她，鄰居們看了都很不舒服',
    ],
  },
  smoke: {
    on: 'any',
    d: -0.25,
    posts: [
      '{a}案子處理完，兩個隊員就在住戶門口抽菸聊天，家屬還在裡面哭',
      '救護車停在我家樓下，隊員在車邊抽菸，菸味飄進病人坐的後車廂',
    ],
  },
  slow: {
    on: 'any',
    d: -0.3,
    posts: [
      '救護車到{a}了，隊員卻在車上慢慢聊天，過了快一分鐘才下車',
      '消防車停在門口，隊員慢吞吞地拿器材，旁邊的人都在喊快一點',
    ],
  },
  privacy: {
    on: 'ems',
    d: -0.3,
    posts: [
      '我媽在{a}路邊倒下，救護員把衣服剪開就這樣在大街上處理，連塊布都沒蓋',
      '救護員在一堆鄰居面前大聲問我爸的病史和吃什麼藥，一點隱私都沒有',
    ],
  },
  refuse: {
    on: 'ems',
    d: -0.3,
    posts: [
      '住五樓沒電梯，救護員叫我們家屬自己把阿公揹下來，說他們只負責車上',
      '救護員說擔架上不去，要我們自己想辦法把人弄下樓，傻眼',
    ],
  },
  blame: {
    on: 'fr',
    d: -0.25,
    posts: [
      '{a}車禍，消防員一到就對受傷的騎士說「騎那麼快活該」，旁邊的人都聽到了',
      '鄰居家失火已經很慌了，消防員還一直念「怎麼不早點報案」「誰叫你們亂接電線」',
    ],
  },
  lecture: {
    on: 'crisis',
    d: -0.4,
    posts: [
      '朋友想不開被救下來，消防員竟然對她說「想開點，不要浪費社會資源」，她哭得更厲害',
      '{a}那位情緒崩潰的女生，隊員一直說教「你這樣家人很辛苦」，根本沒在聽她說話',
    ],
  },
};

/** @type {Record<string, { on: string; d: number; posts: string[] }>} */
const HR_MOOD_POS = {
  empathy: {
    on: 'ems',
    d: 0.25,
    posts: [
      '{a}那位救護員一路握著我奶奶的手跟她聊天，奶奶說一點都不怕了 😭',
      '救護員蹲下來跟我兒子平視講話，還給他看聽診器，小孩上車都沒哭',
      '家屬慌到講不清楚，救護員很有耐心一句一句問，真的很感謝',
    ],
  },
  smooth: {
    on: 'ems',
    d: 0.15,
    posts: [
      '陪我媽坐救護車，司機開得好穩，轉彎都先提醒「要轉彎囉」',
      '救護車司機知道我爸骨折，一路避開坑洞慢慢開，細心到想哭',
    ],
  },
  elder: {
    on: 'ems',
    d: 0.2,
    posts: [
      '{a}獨居阿公送醫前，消防員還幫他把瓦斯關好、門鎖好、貓餵了才走 🥹',
      '救護員幫獨居的阿嬤打電話找到女兒，還等女兒趕到醫院才離開',
    ],
  },
  follow: {
    on: 'ems',
    d: 0.2,
    posts: [
      '昨天送我爸去急診的救護員，今天居然打電話來問他有沒有好一點',
      '救護員下班後特地來病房看那個小朋友，護理師說很少見',
    ],
  },
  extra: {
    on: 'any',
    d: 0.2,
    posts: [
      '救護車走之前，隊員還幫我們把輪椅折好放上車，細節真的很暖',
      '{a}處理完，隊員還留下來跟住戶說明之後要注意什麼，好有耐心',
    ],
  },
  kid: {
    on: 'any',
    d: 0.2,
    posts: [
      '{a}現場有個嚇哭的小朋友，消防員蹲下來陪他、還把頭盔借他戴，小孩馬上不哭了',
      '我女兒說今天消防員哥哥送她一張貼紙，說她很勇敢 🥹',
    ],
  },
  shield: {
    on: 'any',
    d: 0.25,
    posts: [
      '{a}下大雨，消防員把自己的雨衣蓋在傷者身上，自己淋到全身濕',
      '大太陽底下，隊員一直幫倒地的阿伯撐傘擋太陽，等救護車來',
    ],
  },
  pet: {
    on: 'fr',
    d: 0.25,
    posts: [
      '{a}火警，消防員抱著一隻嗆到的貓出來，還用氧氣面罩幫牠吸氧 😭',
      '屋主一直哭說狗還在裡面，隊員二話不說又進去找，真的把牠帶出來了',
    ],
  },
  cleanup: {
    on: 'fr',
    d: 0.2,
    posts: [
      '火滅了之後，隊員還幫忙把{a}淹水的東西搬出來，這種事沒人規定要做',
      '破門救人之後，消防員還幫我們把門暫時固定好才離開，好貼心',
    ],
  },
  dignity: {
    on: 'any',
    d: 0.2,
    posts: [
      '{a}車禍，消防員第一件事是拿毯子把傷者遮起來，擋住一直在拍的路人，好有尊重',
      '救護員處理時一直幫我媽拉好衣服，還請圍觀的人退後，感謝這份細心',
    ],
  },
  teach: {
    on: 'ems',
    d: 0.2,
    posts: [
      '在{a}幫忙壓胸的路人被救護員拍肩說「你剛剛救了他一命」，我在旁邊都鼻酸了',
      '救護員交接完，還花幾分鐘教在場的家屬怎麼照顧，說下次可以這樣做',
    ],
  },
  water: {
    on: 'fr',
    d: 0.2,
    posts: [
      '{a}火警疏散出來的住戶站在路邊，隊員還去搬了一箱水發給大家',
      '大半夜被疏散到樓下，消防員一直跟我們說明進度，還借外套給穿太少的阿嬤',
    ],
  },
  translate: {
    on: 'lang',
    d: 0.3,
    posts: [
      '外國遊客在{a}受傷很慌，救護員用手機翻譯一句一句安撫他，最後他一直說 thank you',
      '移工朋友家裡出事，消防員比手畫腳又用翻譯 App，耐心到讓我感動',
    ],
  },
  catch: {
    on: 'crisis',
    d: 0.3,
    posts: [
      '{a}那個情緒崩潰的女生，消防員陪她坐在樓梯間聊了快半小時才帶她下來，真的是接住了一個人',
      '看到消防員在{a}橋上陪一個想不開的人慢慢聊，最後一起走下來，眼淚掉下來',
      '隊員一直陪著崩潰的家屬，說「我們都在，你不是一個人」，好想哭',
    ],
  },
};

/** 為保護民眾受傷（取代一般受傷原因，網路集氣） */
const HR_MOOD_GUARD = {
  fire: '揹出受困住戶時以身體擋住掉落物受傷',
  resc: '鑽進車內護住受困者時被碎玻璃割傷',
  water: '下水把溺者推上岸時遭漂流物撞傷',
  ems: '搬運途中為護住病患跌倒受傷',
  emsViol: '擋在家屬前面被情緒失控的患者攻擊受傷',
};
const HR_MOOD_GUARD_POSTS = [
  '{a}那位消防員為了護住民眾受傷了，請大家幫他集氣 🙏',
  '影片裡隊員第一時間擋在民眾前面，自己受傷流血還在安撫對方，致敬',
  '為了救人受傷的消防員，希望你早日康復，城市需要你',
];

/** 整數雜湊 → [0,1) */
function hrMoodRoll(a, b) {
  let h = (Math.imul(a | 0, 2654435761) ^ Math.imul(b | 0, 1597334677)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 案件編號轉整數（戰略案為數字、職災虛擬案為 'x12'） */
function hrMoodIncId(inc) {
  return typeof inc.id === 'number' ? inc.id : parseInt(String(inc.id).replace(/\D/g, ''), 10) || 0;
}

/** 依士氣回傳 [倦怠機率, 暖心機率]（每件結案） */
function hrMoodP(m) {
  const lo = Math.max(0, Math.min(1, (HR_MOOD_LO - m) / 30)) * HR_MOOD_PMAX;
  const hi = Math.max(0, Math.min(1, (m - HR_MOOD_HI) / 20)) * HR_MOOD_PMAX;
  return [lo, hi];
}

/** 事件是否適用此案件 */
function hrMoodFits(on, inc, cls) {
  const k = inc.k;
  if (on === 'any') return true;
  if (on === 'lang') return !!(inc.pm && inc.pm.lang);
  if (on === 'ems') return cls === '救護';
  if (on === 'fr') return cls === '火警' || cls === '救助';
  if (on === 'crisis') return HR_MOOD_CRISIS_K.test(k);
  if (on === 'drunk') return HR_MOOD_DRUNK_K.test(k);
  return false;
}

/** 貼上網：民意增減＋網路貼文 */
function hrMoodPost(inc, k, d, posts, pos, why) {
  pubAdd(d, why);
  if (typeof opinionViral === 'function') opinionViral('m_' + k, inc, { pool: posts, pos });
}

/** 結案時：依士氣判定車組是否把情緒外化到民眾身上 */
function hrMoodClose(inc) {
  if (!inc || inc.train || inc.tac || inc.drill || !S.hr) return null;
  const Kd = KIND[inc.k];
  if (!Kd || inc.k === 'hoax' || Kd.cls === '公務') return null;
  const [pLo, pHi] = hrMoodP(S.hr.morale);
  const id = hrMoodIncId(inc);
  const r = hrMoodRoll(id, S.day || 1);
  const pos = r >= pLo;
  if (pos && r >= pLo + pHi) return null;
  const T = pos ? HR_MOOD_POS : HR_MOOD_NEG;
  const keys = Object.keys(T).filter((x) => hrMoodFits(T[x].on, inc, Kd.cls));
  // 專屬事件優先：危機案「接住人／說教」、語言不通案「翻譯安撫」
  const special = keys.find((x) => T[x].on === 'crisis' || T[x].on === 'lang');
  const k =
    special && hrMoodRoll(id, 13) < 0.6 ? special : keys[Math.floor(hrMoodRoll(id, pos ? 11 : 7) * keys.length)];
  if (!k) return null;
  hrMoodPost(inc, k, T[k].d, T[k].posts, pos, pos ? '暖心舉動被分享' : '基層態度被拍上網');
  return { k, pos };
}

/** 受傷時是否屬於「為保護民眾受傷」：士氣 68 以上機率漸增，最高六成 */
function hrMoodGuard(inc, cat) {
  if (!inc || !S.hr || !HR_MOOD_GUARD[cat]) return null;
  const p = Math.max(0, Math.min(0.6, (S.hr.morale - HR_MOOD_HI) / 25));
  if (p <= 0 || hrMoodRoll(hrMoodIncId(inc), 23) >= p) return null;
  hrMoodPost(inc, 'guard', 1.2, HR_MOOD_GUARD_POSTS, true, '隊員為保護民眾受傷');
  return HR_MOOD_GUARD[cat];
}

/** 民意每日回歸點的「服務態度」修正：基層長期倦怠或熱忱，市民感受得到（-10～+5） */
function hrMoodPubBias() {
  if (!S.hr) return 0;
  return Math.max(-10, Math.min(5, (S.hr.morale - 60) * 0.4));
}
