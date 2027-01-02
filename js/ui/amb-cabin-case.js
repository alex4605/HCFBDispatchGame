// 救護車車內畫面：每一類個案演哪些步驟、車上的人說什麼、紀錄表寫什麼
// 分七套：acs 胸痛、ohca 急救中、rosc 恢復心跳、trauma 重大創傷、birth 急產、med 其他非創傷、inj 其他外傷；去程（go）另外算
// 醫師只在這件有「線上醫療指導」的醫囑時連線；預立醫囑由 EMT-P 自己執行
'use strict';

/**
 * 一個步驟：k 代號、n 名稱、w 占送醫路程的比例；on 為在現場就演，數字是「開始處置到出發」的幾成
 * @typedef {{ k: string, n: string, w: number, on?: [number, number] }} AmbcStep
 */
/** @type {AmbcStep} */
const AMBC_LOAD = { k: 'load', n: '上車固定', w: 0, on: [0.83, 1] };
/** 送醫的最後一步：到院後才演 @type {AmbcStep} */
const AMBC_OFF = { k: 'off', n: '到院下車', w: 0 };
/** @type {Record<string, AmbcStep[]>} */
const AMBC_PLAN = {
  acs: [
    AMBC_LOAD,
    { k: 'lead', n: '貼電極片', w: 0.16 },
    { k: 'acq', n: '擷取 12 導程', w: 0.14 },
    { k: 'send', n: '上傳心電圖', w: 0.1 },
    { k: 'read', n: '判讀心電圖', w: 0.16 },
    { k: 'rx', n: '給藥處置', w: 0.18 },
    { k: 'call', n: '通知醫院', w: 0.12 },
    { k: 'watch', n: '持續監測', w: 0.14 },
  ],
  ohca: [
    AMBC_LOAD,
    { k: 'cpr', n: '壓胸與給氣', w: 0.24 },
    { k: 'check', n: '分析心律', w: 0.12 },
    { k: 'shock', n: '電擊', w: 0.12 },
    { k: 'rx', n: '給藥處置', w: 0.18 },
    { k: 'call', n: '通知醫院', w: 0.12 },
    { k: 'watch', n: '持續急救', w: 0.22 },
  ],
  rosc: [
    AMBC_LOAD,
    { k: 'pulse', n: '確認脈搏與血壓', w: 0.2 },
    { k: 'air', n: '維持呼吸', w: 0.2 },
    { k: 'rx', n: '給藥處置', w: 0.18 },
    { k: 'call', n: '通知醫院', w: 0.14 },
    { k: 'watch', n: '持續監測', w: 0.28 },
  ],
  trauma: [
    AMBC_LOAD,
    { k: 'look', n: '全身檢查', w: 0.14 },
    { k: 'stop', n: '止血與固定', w: 0.18 },
    { k: 'warm', n: '保暖', w: 0.12 },
    { k: 'iv', n: '建立靜脈輸液', w: 0.16 },
    { k: 'rx', n: '給藥處置', w: 0.14 },
    { k: 'call', n: '通知醫院', w: 0.12 },
    { k: 'watch', n: '持續監測', w: 0.14 },
  ],
  birth: [
    { k: 'load', n: '產婦上車', w: 0, on: [0.17, 0.33] },
    { k: 'push', n: '協助生產', w: 0, on: [0.33, 0.67] },
    { k: 'dry', n: '擦乾保暖', w: 0, on: [0.67, 1] },
    { k: 'baby', n: '評估新生兒', w: 0.24 },
    { k: 'mom', n: '觀察產婦出血', w: 0.24 },
    { k: 'rx', n: '給藥處置', w: 0.14 },
    { k: 'call', n: '通知醫院', w: 0.16 },
    { k: 'watch', n: '母嬰持續觀察', w: 0.22 },
  ],
  med: [
    AMBC_LOAD,
    { k: 'vs', n: '量生命徵象', w: 0.17 },
    { k: 'ask', n: '問病史', w: 0.17 },
    { k: 'iv', n: '建立靜脈輸液', w: 0.15 },
    { k: 'rx', n: '給藥處置', w: 0.14 },
    { k: 'card', n: '確認健保卡', w: 0.1 },
    { k: 'form', n: '填救護紀錄', w: 0.13 },
    { k: 'call', n: '通知醫院', w: 0.12 },
    { k: 'watch', n: '持續觀察', w: 0.14 },
  ],
  inj: [
    AMBC_LOAD,
    { k: 'stop', n: '加壓止血', w: 0.14 },
    { k: 'cool', n: '濕敷降溫', w: 0.14 },
    { k: 'wrap', n: '包紮傷口', w: 0.14 },
    { k: 'splint', n: '固定傷處', w: 0.14 },
    { k: 'vs', n: '量生命徵象', w: 0.14 },
    { k: 'rx', n: '給藥處置', w: 0.12 },
    { k: 'card', n: '確認健保卡', w: 0.1 },
    { k: 'form', n: '填救護紀錄', w: 0.11 },
    { k: 'call', n: '通知醫院', w: 0.11 },
    { k: 'watch', n: '持續觀察', w: 0.12 },
  ],
  go: [{ k: 'go', n: '前往現場', w: 1 }],
};

/**
 * 外傷的部位與處置，鍵是現場判讀的診斷：at 部位（head neck chest belly pelvis arm hand leg）、
 * open 有傷口、fix 要固定、burn 燒燙傷
 * @type {Record<string, { at: string[], open?: 1, fix?: 1, burn?: 1 }>}
 */
const AMBC_HURT = {
  多重創傷: { at: ['leg', 'head'], open: 1, fix: 1 },
  胸部鈍挫傷併休克前期: { at: ['chest'] },
  壓砸傷併出血性休克: { at: ['leg'], open: 1, fix: 1 },
  張力性氣胸: { at: ['chest'] },
  骨盆骨折併出血性休克: { at: ['pelvis'], fix: 1 },
  疑似脾臟破裂腹內出血: { at: ['belly'] },
  疑似硬腦膜外血腫: { at: ['head', 'neck'], open: 1, fix: 1 },
  疑似硬腦膜下出血: { at: ['head', 'neck'], open: 1, fix: 1 },
  '疑似頸椎脊髓損傷（神經性休克）': { at: ['neck'], fix: 1 },
  連枷胸: { at: ['chest'] },
  疑似氣胸: { at: ['chest'] },
  單純外傷: { at: ['leg'], open: 1 },
  頭部外傷: { at: ['head'], open: 1 },
  四肢外傷: { at: ['arm'], open: 1 },
  頸椎揮鞭損傷: { at: ['neck'], fix: 1 },
  單純擦挫傷: { at: ['leg'], open: 1 },
  跌倒併橫紋肌溶解待排除: { at: ['leg'], open: 1 },
  四肢擦挫傷併踝扭傷: { at: ['leg'], open: 1, fix: 1 },
  疑似股骨骨折: { at: ['leg'], fix: 1 },
  疑似髖部骨折: { at: ['leg'], fix: 1 },
  疑似足部骨折: { at: ['leg'], fix: 1 },
  自傷後傷口處置: { at: ['arm'], open: 1 },
  踝關節扭傷: { at: ['leg'], fix: 1 },
  輕微擦挫傷: { at: ['arm'], open: 1 },
  動物咬傷: { at: ['leg'], open: 1 },
  二度燙傷: { at: ['arm'], burn: 1 },
  電擊傷: { at: ['hand'], burn: 1 },
  酒精中毒併輕微外傷: { at: ['head'], open: 1 },
  手指小撕裂傷: { at: ['hand'], open: 1 },
  跌倒後腰背挫傷: { at: [] },
  '頭部撞擊（服用抗凝血劑）': { at: ['head'], open: 1 },
  疑似手腕骨折: { at: ['hand'], fix: 1 },
  疑似肩關節脫臼: { at: ['arm'], fix: 1 },
  手指截斷傷: { at: ['hand'], open: 1 },
  '疑似兒虐（非意外傷害）': { at: [] },
};
/** 不算「給藥處置」的醫囑：判讀、超音波、派遣與制度 */
const AMBC_NOT_RX = new Set(['stemi_read', 'drone_aed', 'prehosp_md', 'vent_train', 'pfc_care', 'ecpr_alert', 'rush_pocus', 'blue_pocus', 'efast', 'alteplase']); // prettier-ignore
/** 嬰幼兒的個案（其餘兒科個案畫成學齡兒童） */
const AMBC_TOD = new Set(['pBronch', 'pIntus', 'pDehyd', 'pNat', 'pBrue', 'pCroup']);
/** 問病史先問什麼：依病況標籤取第一個符合的 @type {[string, string][]} */
const AMBC_ASK = [
  ['stroke', '最後一次看到他正常是幾點？'],
  ['ob', '現在幾週？多久痛一次？'],
  ['anaphylaxis', '剛剛吃了什麼、碰了什麼？'],
  ['allergy', '剛剛吃了什麼、碰了什麼？'],
  ['hypogly', '今天有吃飯嗎？有打胰島素嗎？'],
  ['seizure', '抽了多久？以前發作過嗎？'],
  ['asthma', '平常有用吸入劑嗎？'],
  ['pneumonia', '喘幾天了？有發燒嗎？'],
  ['pulmEdema', '平躺會更喘嗎？'],
  ['opioid', '吃了什麼、吃了多少？'],
  ['bzd', '吃了什麼、吃了多少？'],
  ['ccbOd', '吃了什麼、吃了多少？'],
  ['bbOd', '吃了什麼、吃了多少？'],
  ['opPest', '是哪一種農藥？瓶子有帶嗎？'],
  ['paraquat', '是哪一種農藥？瓶子有帶嗎？'],
  ['snHemo', '蛇長什麼樣子？有拍照嗎？'],
  ['snNeuro', '蛇長什麼樣子？有拍照嗎？'],
  ['syncope', '昏倒前有沒有胸悶、心悸？'],
  ['fever', '燒幾天了？最近有出國嗎？'],
  ['gi', '吐幾次了？有沒有吃壞東西？'],
];

/** 這件屬於哪一套；不演的回傳空字串 @param {any} inc @param {Set<string>} tags 現場判讀的病況標籤 @param {string} imp 現場判讀的診斷 */
function ambcType(inc, tags, imp) {
  if (inc.pm.ohca) return inc.pm.ohcaRosc ? 'rosc' : 'ohca';
  if (inc.k === 'birth') return 'birth';
  if (tags.has('acs')) return 'acs';
  if (tags.has('traumaMajor') || (tags.has('icp') && AMBC_HURT[imp])) return 'trauma';
  return AMBC_HURT[imp] || tags.has('minorTrauma') || tags.has('fracture') || tags.has('burn') ? 'inj' : 'med';
}

/** 這件要演的步驟：用不到的拿掉（沒給藥、不必輸液、沒有傷口…） @param {AmbcState} s @returns {AmbcStep[]} */
function ambcPlan(s) {
  const h = s.hurt || { at: [] };
  const L = AMBC_PLAN[s.ty]
    .filter(
      ({ k }) =>
        !(
          (k === 'rx' && s.ty !== 'acs' && !s.rx.length) ||
          (k === 'iv' && !s.iv) ||
          (k === 'shock' && !s.shk) ||
          (k === 'call' && !s.crit && (s.ty === 'med' || s.ty === 'inj')) ||
          (s.ty === 'inj' &&
            ((k === 'stop' && !h.open) ||
              (k === 'cool' && !h.burn) ||
              (k === 'wrap' && !h.open && !h.burn) ||
              (k === 'splint' && !h.fix)))
        ),
    )
    .map((x) => {
      if (x.k === 'rx' && s.gave) return { ...x, n: '追蹤用藥反應' };
      // 沒有外傷口的重大創傷不叫「止血」
      if (s.ty !== 'trauma' || x.k !== 'stop' || h.open) return x;
      return { ...x, n: h.fix ? '固定傷處' : '處理傷處' };
    });
  // 危急的個案先給藥，病史邊做邊問
  const ask = L.findIndex((x) => x.k === 'ask'),
    rx = L.findIndex((x) => x.k === 'rx');
  if (s.crit && ask >= 0 && rx > ask) L.splice(rx, 0, ...L.splice(ask, 1));
  L.push(AMBC_OFF);
  return L;
}

/** 上車時說明傷患怎麼固定 @type {Record<string, string>} */
const AMBC_PACK_SAY = {
  board: '傷患固定在長背板上，連同頭部固定器一起移上推床。',
  vac: '傷患包在抽吸式固定擔架裡，抽掉空氣後整個貼著身體變硬。',
  sked: '傷患包在 SKED 捲式擔架裡救出來，直接放上推床再固定。',
};

/** 某一步做到幾成：還沒到是 0、做完是 1 @param {AmbcState} s @param {string} k */
function ambcDone(s, k) {
  const j = s.steps.findIndex((x) => x.k === k);
  return j < 0 || s.i < j ? 0 : s.i > j ? 1 : s.p;
}

/** 依醫囑給藥時救護員說的話：預立醫囑自己給，線上醫療指導等醫師同意 @param {AmbcState} s */
function ambcRxTalk(s) {
  if (s.gave) {
    const n = s.rx[Math.min(s.rx.length - 1, Math.floor(s.p * s.rx.length))];
    if (s.olmc.length) return s.p < 0.45 ? '醫師，' + s.olmc[0] + ' 在現場給了' : '好，再量一次血壓';
    return s.awake && !s.kid ? '剛剛用了 ' + n + '，有比較好嗎？' : n + ' 用了，再量一次';
  }
  if (s.olmc.length) return s.p < 0.45 ? '醫師，' + s.olmc[0] + ' 可以給嗎？' : '醫師同意了，現在給';
  if (s.ty === 'acs') {
    const L = [
      s.ids.includes('aspirin_po') ? '這個藥嚼碎再吞下去' : '',
      s.ids.includes('ntg_sl') ? '這顆含在舌下，不要吞' : '',
    ].filter(Boolean);
    if (L.length) return L[Math.min(L.length - 1, Math.floor(s.p * L.length))];
  }
  if (!s.rx.length) return '有不舒服馬上跟我說';
  return '準備 ' + s.rx[Math.min(s.rx.length - 1, Math.floor(s.p * s.rx.length))];
}

/** 同行親友在哪一步說明病史 @type {Record<string, string>} */
const AMBC_KIN_STEP = { med: 'ask', inj: 'vs', acs: 'read', ohca: 'rx', rosc: 'air', trauma: 'look', birth: 'mom' };
/** 第二句：依跟病人的關係 @type {Record<string, string[]>} */
const AMBC_KIN_MORE = {
  老師: ['已經通知家長，會直接到醫院', '健康資料我有帶來'],
  同事: ['公司有他的緊急聯絡人，打過了', '今天上班前看起來還好'],
  同學: ['他爸媽的電話我有，已經打了', '今天早上還好好的'],
  朋友: ['我已經打給他家人了', '他平常有沒有吃藥我不確定'],
  室友: ['我已經打給他家人了', '平常吃的藥我拿來了'],
  家屬: ['之前的病歷摘要在我這裡', '他對藥沒有過敏'],
  '': ['平常吃的藥我有帶來', '健保卡在我這裡', '他對藥沒有過敏', '以前在這家醫院看過'],
};

/** 同行親友說的話；還沒輪到是 null @param {AmbcState} s @returns {[string, string] | null} */
function ambcKinTalk(s) {
  if (!s.kin || s.p < 0.4 || AMBC_KIN_STEP[s.ty] !== s.k) return null;
  const more = AMBC_KIN_MORE[s.kin.r] || AMBC_KIN_MORE[''];
  if (s.p >= 0.7) return ['kin', s.cop ? '他這陣子的藥都在我這裡' : more[s.id % more.length]];
  if (s.kin.call && s.said) return ['kin', s.said];
  return [
    'kin',
    s.cop ? '他最近都沒睡，也沒按時吃藥' : s.kin.old ? '剛剛在家突然就不舒服' : '剛剛還好好的，突然就這樣',
  ];
}

/** 車廂裡的對話：[誰說, 內容]，man 救護員、pt 病人、kin 同行親友 @param {AmbcState} s @returns {[string, string] | null} */
function ambcTalkOf(s) {
  const out = !s.awake,
    kin = ambcKinTalk(s);
  if (kin) return kin;
  switch (s.ty + '.' + s.k) {
    case 'ohca.load':
      return ['man', '上車也不要停，繼續壓'];
    case 'ohca.cpr':
      return ['man', s.lucas ? '機器壓胸正常' : '用力壓、快快壓，胸回彈'];
    case 'ohca.check':
      return ['man', s.p < 0.4 ? '停，分析心律' : s.shk ? '可以電擊' : '不電擊，繼續壓'];
    case 'ohca.shock':
      return ['man', s.p < 0.55 ? '離開病人！' : '電擊完成，馬上壓胸'];
    case 'ohca.watch':
      return ['man', s.lucas ? '機器正常，兩分鐘看一次心律' : '兩分鐘到，換手'];
    case 'rosc.load':
    case 'rosc.pulse':
      return ['man', '有脈搏了！'];
    case 'rosc.air':
      return ['man', '六秒給一次氣，不要太快'];
    case 'rosc.watch':
      return ['man', '手不要離開脈搏'];
    case 'trauma.load':
      return ['man', '頭頸固定好，慢慢推'];
    case 'trauma.look':
      return ['man', out ? '從頭到腳看一次' : '我檢查一下，哪裡最痛？'];
    case 'trauma.stop':
      return ['man', s.hurt.open ? '壓住，不要放' : '不要動，我幫你固定'];
    case 'trauma.warm':
      return ['man', '蓋保暖毯，不要失溫'];
    case 'birth.load':
      return s.p < 0.5 ? null : ['pt', '又開始痛了…'];
    case 'birth.push':
      return ['man', s.p < 0.6 ? '慢慢來，跟著我呼吸' : '出來了！'];
    case 'birth.dry':
      return ['man', '擦乾，先讓寶寶趴媽媽身上'];
    case 'birth.baby':
      return ['man', '哭聲很大，膚色不錯'];
    case 'birth.mom':
      return ['man', '我看一下出血量'];
    case 'birth.watch':
      return ['pt', '寶寶還好嗎？'];
    case 'inj.stop':
      return ['man', '我壓著，會有一點痛'];
    case 'inj.cool':
      return ['man', '涼涼的，幫傷口降溫'];
    case 'inj.wrap':
      return ['man', '傷口蓋起來，比較不會髒'];
    case 'inj.splint':
      return ['man', '這裡先固定，不要動'];
    case 'med.ask': {
      if (s.p > 0.6 && s.awake && !s.kid) return ['pt', '我想一下…'];
      const q = AMBC_ASK.find((x) => s.tags.has(x[0]));
      return ['man', q ? q[1] : s.p < 0.3 ? '什麼時候開始不舒服？' : '有對什麼藥過敏嗎？'];
    }
  }
  switch (s.k) {
    case 'load':
      return s.p > 0.5 ? ['man', '幫您把帶子扣好'] : null;
    case 'lead':
      return ['man', '胸口貼幾片電極，會涼涼的'];
    case 'acq':
      return ['man', '先不要動，也不要講話'];
    case 'send':
      return ['man', '心電圖傳出去了'];
    case 'read':
      return out ? ['man', '血壓再量一次'] : ['pt', '胸口還是很悶…'];
    case 'vs':
      return ['man', s.tags.has('stroke') ? '兩手抬起來，笑一個' : '量血壓，手放鬆'];
    case 'iv':
      return ['man', '打個點滴，會刺一下'];
    case 'rx':
      return ['man', ambcRxTalk(s)];
    case 'card':
      return ['man', s.kid ? '寶貝的健保卡有帶嗎？' : out ? '健保卡請家屬一起帶到醫院' : '健保卡有帶在身上嗎？'];
    case 'form':
      return s.p < 0.5 ? null : ['man', out ? '紀錄寫好了' : '跟您核對一下名字和生日'];
    case 'call':
      return ['man', '跟' + s.hosp + '說一聲，請他們準備'];
    case 'watch':
      return ['man', out ? '再量一次生命徵象' : '快到醫院了，放輕鬆'];
    case 'go':
      return s.prep2 ? ['man', '監視器、藥品都先備好'] : null;
  }
  return null;
}

/** 畫面下方一句說明：車上正在做什麼 @param {AmbcState} s */
function ambcNote(s) {
  const h = s.hurt;
  switch (s.k) {
    case 'go':
      return s.back
        ? s.prep2
          ? '前座兩人，後座的救護員先把監視器、輸液、呼吸道器材和藥品備好。'
          : '前座兩人，一人坐在後座。'
        : '兩人都在前座，到場再一起下車。';
    case 'wait':
      return '組員和推床在現場，病人還沒上車。';
    case 'out':
      return '前座兩人由兩側下車，拿急救包、從後門把推床拉出來。';
    case 'off':
      return s.p < AMBC_SLIDE[1]
        ? '監視器和氧氣放上推床，後門打開，把病人推下車。'
        : '病人已經推進急診，車廂等著清消。';
    case 'load':
      if (s.pack) return AMBC_PACK_SAY[s.pack];
      return s.ty === 'ohca' ? '推床一邊推進來，壓胸不中斷。' : '推床固定在車廂裡，再扣好固定帶。';
    case 'lead':
      return '十片電極依序貼好，V1、V2 在第四肋間。';
    case 'acq':
      return '車子開穩時擷取，病人不動，波形才清楚。';
    case 'send':
      return '12 導程心電圖傳給收治醫院。';
    case 'read':
      return s.say;
    case 'cpr':
      return (s.lucas ? '由自動心肺復甦機壓胸' : '每分鐘壓 100 到 120 下') + '，另一人用甦醒球給氣。';
    case 'check':
      return '壓胸只停幾秒看心律：' + (AMBC_RHY[s.rhy] || '') + (s.shk ? '，可以電擊。' : '，不電擊，立刻繼續壓胸。');
    case 'shock':
      return '所有人離開病人後放電，放完立刻繼續壓胸。';
    case 'pulse':
      return '恢復自發性循環，停止壓胸，重新量血壓。';
    case 'air':
      return '給氣放慢，避免過度換氣，血氧維持就好。';
    case 'look':
      return '從頭到腳檢查一次，先找會致命的出血和呼吸問題。';
    case 'stop':
      if (h.open) return '直接加壓止血' + (s.ty === 'trauma' && h.at[0] === 'leg' ? '，大腿綁上止血帶。' : '。');
      return h.at.includes('pelvis')
        ? '骨盆固定帶綁在股骨大轉子的高度。'
        : h.at.includes('neck')
          ? '戴頸圈，頭頸維持在正中。'
          : h.at.includes('chest')
            ? '看兩側胸口起伏，注意有沒有越來越喘。'
            : '肚子變硬、血壓往下掉都要馬上回報。';
    case 'warm':
      return '換掉濕衣物、蓋保暖毯；體溫太低會更難止血。';
    case 'iv':
      return '在手臂建立靜脈輸液，方便後續給藥。';
    case 'cool':
      return '乾淨的濕敷料蓋在傷口上，不塗任何東西。';
    case 'wrap':
      return '紗布蓋住傷口再用繃帶包好，看末端循環。';
    case 'splint':
      return '把傷處固定在舒服的姿勢，再看手腳會不會麻。';
    case 'push':
      return '產婦跟著口令用力，救護員穩穩托住寶寶，不拉扯。';
    case 'dry':
      return '擦乾、戴帽子、貼著媽媽保暖；臍帶至少等一分鐘再夾。';
    case 'baby':
      return '出生後一分鐘和五分鐘各評估一次：膚色、心跳、反應、肌張力、呼吸。';
    case 'mom':
      return '按摩子宮、看出血量；胎盤沒出來不拉臍帶。';
    case 'vs':
      return '量血壓、心跳、血氧、體溫和意識。';
    case 'ask':
      return s.kin
        ? '由同行的' + s.kin.r + '說明發生經過、過敏、平常吃的藥和過去病史。'
        : '問發生經過、過敏、平常吃的藥和過去病史。';
    case 'rx':
      return (
        (s.rx.length
          ? (s.als ? 'EMT-P ' : '') +
            (s.gave ? '在現場' : '') +
            (s.olmc.length ? '經線上醫療指導執行：' : '依預立醫囑執行：') +
            s.rx.join('、') +
            (s.gave ? '。上車後看反應，再量一次生命徵象。' : '。')
          : '先維持監測，不急著用藥。') + (s.held.length ? s.held.join('、') + ' 有禁忌，先不給。' : '')
      );
    case 'card':
      return '確認身分和健保卡，掛號比較快。';
    case 'form':
      return '把時間、生命徵象和處置寫進救護紀錄表。';
    case 'call':
      return '通知' + s.hosp + '準備' + s.prep + '。';
    default:
      return s.ty === 'ohca'
        ? '壓胸不中斷，每兩分鐘' + (s.lucas ? '' : '換手並') + '重新看心律。'
        : '隨時注意意識、呼吸和血壓的變化。';
  }
}

/** 紀錄表的內容：[欄位, 內容, 哪一步寫上去] @param {AmbcState} s @returns {[string, string, string][]} */
function ambcRows(s) {
  if (s.ty === 'go')
    return s.prep2
      ? [
          ['監視器', '開機、電極片備好', 'go'],
          ['輸液', '輸液套與留置針', 'go'],
          ['呼吸道', '甦醒球、抽吸、氧氣', 'go'],
          ['藥品', '急救藥盒打開', 'go'],
        ]
      : [['地點', s.addr, 'go']];
  const v = s.vs && s.vs.hr ? 'HR ' + s.vs.hr + '　BP ' + s.vs.bp + '　SpO₂ ' + s.vs.sp + '%' : '已量測，由救護員掌握',
    h = s.hurt,
    care = [h.open ? '止血包紮' : '', h.burn ? '濕敷降溫' : '', h.fix ? '固定' : ''].filter(Boolean).join('、'),
    first = s.steps[1] ? s.steps[1].k : 'load',
    last = s.steps.filter((x) => x.k !== 'off').slice(-1)[0].k;
  /** @type {[string, string, string][]} */
  const all = [
    ['判斷', s.ty === 'birth' ? '到院前分娩' : s.ty === 'rosc' ? '恢復自發性循環（ROSC）' : s.imp, first],
    ['生命徵象', v, { rosc: 'pulse', trauma: 'look', birth: 'mom' }[s.ty] || 'vs'],
    ['新生兒', '已擦乾保暖、完成評估', 'baby'],
    ['產婦', '觀察出血與子宮收縮', 'mom'],
    ['病史', (s.kin ? s.kin.r + '提供：' : '') + '過敏、用藥、過去病史', 'ask'],
    ['傷處', care, s.ty === 'trauma' ? 'stop' : h.fix ? 'splint' : 'wrap'],
    ['保暖', '保暖毯', 'warm'],
    ['輸液', '靜脈輸液已建立', 'iv'],
    ['給藥', s.rx.slice(0, 3).join('、') + (s.rx.length > 3 ? ' 等 ' + s.rx.length + ' 項' : ''), 'rx'],
    ['健保卡', '已向本人或家屬確認', 'card'],
    ['送往', s.hosp, s.steps.some((x) => x.k === 'call') ? 'call' : last],
  ];
  return all.filter((r) => r[1] && s.steps.some((x) => x.k === r[2])).slice(0, 7);
}
