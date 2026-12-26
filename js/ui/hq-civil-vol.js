// 民力運用科的義消代表：訓練分科由義消總隊總幹事、活動世代由義消總隊總隊長出面
// 先問好，再依板塊現況說義消這邊的看法，並各推薦一個項目（立繪在 portraits-crew.js）
// 科長的建議看預算與整體配置（civil-chief.js），這裡說的是義消弟兄的感受，兩邊不一定相同
'use strict';

/** 總幹事推薦的課程：回傳課程代碼與理由；冷卻中、已滿級或不符資格的不推薦 @returns {{k:string, why:string} | null} */
function civVolTrainPick(secKey) {
  const m = civMetrics(secKey);
  const ok = (k) => {
    const d = CIV_TRAIN.find((x) => x.k === k);
    if (!d || civCdLeft(secKey, k) > 0) return false;
    if (d.once && m.maskEquipped) return false;
    if (d.minProf && m.prof < d.minProf) return false;
    return !d.spec || (m.specs[d.spec] || 0) < CIV_SPEC_MAX[d.spec];
  };
  /** @type {[boolean, string, string][]} */
  const L = [
    [m.rel < 45, 'basic', '現在弟兄心裡有疙瘩，先辦輕鬆一點、人人能來的，把人留住。'],
    [m.prof >= 55 && m.rel >= 45, 'mask_pkg', '大家已經有基本功。有自己的面罩，才不用到了現場再等別人換下來。'],
    [m.prof < 55 || !m.capped, 'volp_cert', '很多人想幫忙，卻只能在外面接水帶。有認證，正職才敢帶他們進去。'],
    [secKey === 'urban', 'spec_ems', '市區救護車跑不停。白天能排班的多半是退休和做小生意的，救護最適合他們。'],
    [
      secKey === 'rural' && m.youth >= 30,
      'spec_resc',
      '山路和溪邊他們從小走到大，教他們繩索和救生，比叫外地人來找路快。',
    ],
    [m.leakRisk === 'low', 'spec_log', '年紀大的跑不動火場，但架無線電、顧補給站做得比誰都細心。'],
    [true, 'basic', '久沒摸水帶手就生了。排在週末上午，家裡和工作都比較好交代。'],
  ];
  const hit = L.find(([c, k]) => c && ok(k));
  return hit ? { k: hit[1], why: hit[2] } : null;
}

/** 總隊長推薦的活動 @returns {{k:string, why:string} | null} */
function civVolActPick(secKey) {
  const m = civMetrics(secKey);
  /** @type {[boolean, string, string][]} */
  const L = [
    [m.leakRisk !== 'low', 'infosec', '群組消息傳得比無線電還快。我去講會得罪人，局裡開課，大家聽得進去。'],
    [m.rel < 45, 'cadre_meet', '有些話弟兄不敢在群組裡講。請局長坐下來聽，不用急著答應什麼。'],
    [m.youth < 42 && m.rel >= 55, 'youth_rec', '出勤名單越看越像同學會。趁老的還教得動，趕快找年輕人進來。'],
    [m.youth < 42, 'honor_pass', '老幹部不是不肯交棒，是怕交出去就沒人記得。先好好謝謝他們，位子自然會空出來。'],
    [m.rel < 70, 'banquet', '弟兄的家人半夜也跟著醒。請他們一起吃頓飯，比發獎牌實在。'],
    [m.rel >= 45, 'donor_visit', '宮廟和工廠老闆我都熟，我陪局長走一趟。人家願意捐，是因為看過我們半夜出門。'],
    [true, 'cadre_meet', '沒事的時候也要見面，不要每次都等出事才坐在一起。'],
  ];
  const hit = L.find(([c, k]) => c && civCdLeft(secKey, k) <= 0);
  return hit ? { k: hit[1], why: hit[2] } : null;
}

/** 總幹事：義消對訓練的看法 @type {{on?:(m:any,x:any)=>boolean, t:string}[]} */
const VOL_SEC_LINES = [
  { on: (m, x) => x.tr.hush, t: '這幾天的課我先往後排，讓弟兄喘口氣。要開課，等大家願意開口再說。' },
  { on: (m) => m.relWarn, t: '最近報名表收回來，一半是空的。不是大家不想學，是覺得局裡只有缺人的時候才想到我們。' },
  {
    on: (m, x) => x.a.volTier < 1 && x.mode !== 'rescue',
    t: '入室訓練的報名表，我抽屜裡放了好幾年。大家年年問，我年年說再等等。',
  },
  { on: (m) => m.capped, t: '能進火場的人差不多都考過了，再開課也是同一批人來。要往上走，得先有新人。' },
  { on: (m) => m.k === 'urban' && m.isDay, t: '白天點名常常不到一半，都在上班。課排在晚上七點以後，人就多了。' },
  { on: (m) => m.k === 'rural', t: '鄉下的弟兄收成的時候走不開。課表我會先問過農會再排，請局長諒解。' },
  { t: '義消來上課是拿自己的假來換。一堂課有沒有準備，他們坐下來五分鐘就知道。' },
  { t: '弟兄最怕的不是操課累，是學完了現場還是只叫他們接水帶。學過的，請讓他們做做看。' },
  { t: '和分隊一起訓練，效果最好。平常喊得出名字，到了現場才敢把背後交給對方。' },
  { t: '每次結訓我都會打電話問家裡的人願不願意讓他繼續。家人點頭，這個人才留得久。' },
];

/** 總隊長：義消對組織與傳承的看法 @type {{on?:(m:any,x:any)=>boolean, t:string}[]} */
const VOL_CHIEF_LINES = [
  { on: (m, x) => x.tr.hush, t: '弟兄都知道了。需要人守夜、搬東西、陪家屬，您講一聲，我們都在。' },
  { on: (m) => m.relWarn, t: '我直說，現在很多人想退。他們不是要錢，是覺得沒有人把他們當自己人。' },
  {
    on: (m, x) => x.a.volTier < 1 && x.mode !== 'rescue',
    t: '入室訓練的事，老局長每次都說明年。今天我不催，只想請您先認識一下這些弟兄。',
  },
  {
    on: (m) => m.leakRisk === 'high',
    t: '現場照片又在群組裡傳了。年輕人是熱心，不是惡意，但是家屬看到會怎麼想？這件事我也有責任。',
  },
  { on: (m) => m.ageWarn, t: '鄉下有幾個分隊，最年輕的也五十幾歲了。他們說做到跑不動為止，我聽了很難過。' },
  { on: (m, x) => x.a.volTier >= 1, t: '自從弟兄能進去幫忙，開會不用催，大家提早到。被信任的感覺，比什麼獎牌都管用。' },
  { t: '義消有開店的、種田的、開計程車的。電話一響就出門，生意是老婆或老公在顧。請局長也記得他們。' },
  { t: '年輕人問我當義消有什麼好處。我說沒有好處，只是半夜聽到警報，你會睡不著。這樣還願意來的，就會留下。' },
  { t: '老闆肯放人，白天才有人。局裡如果能寫封信謝謝這些老闆，比我去講十次有用。' },
  { t: '老幹部認識每一條巷子，年輕人會用每一種新器材。讓他們同一車出門，比分開辦什麼活動都好。' },
];

/** 依現況挑一句：符合現況的優先，其餘按日期輪替 */
function civVolLine(L, m) {
  const x = lineCtx();
  const hit = L.filter((l) => l.on && l.on(m, x));
  if (hit.length && (hit[0] === L[0] || hit[0] === L[1])) return hit[0].t;
  const all = hit.concat(L.filter((l) => !l.on));
  return all[(x.day + (m.k === 'rural' ? 1 : 0)) % all.length].t;
}

/** 義消代表的立繪、招呼與推薦 @param {'vol_sec' | 'vol_chief'} role @param {string} secKey @param {{k:string, why:string} | null} pick */
function civVolHTML(role, secKey, pick) {
  const m = civMetrics(secKey);
  const d = pick && (role === 'vol_sec' ? CIV_TRAIN : CIV_ACT).find((x) => x.k === pick.k);
  const nm = d ? (secKey === 'rural' && 'ruralN' in d && d.ruralN ? d.ruralN : d.n) : '';
  return portraitHqBannerHTML(
    role,
    hqGreet() + '。' + esc(civVolLine(role === 'vol_sec' ? VOL_SEC_LINES : VOL_CHIEF_LINES, m)),
    d
      ? '<b style="color:var(--fg)">' + m.meta.short + '這邊想先辦「' + esc(nm) + '」</b>：' + esc(pick.why)
      : m.meta.short + '這邊能辦的都在冷卻中，讓弟兄休息幾天。',
    { sz: 72 },
  );
}

/** 列表上的推薦標記 */
const civVolTag = (role, on) =>
  on
    ? ' <span class="civ-disc" style="display:inline-block;white-space:nowrap">★ ' +
      (role === 'vol_sec' ? '總幹事' : '總隊長') +
      '推薦</span>'
    : '';
