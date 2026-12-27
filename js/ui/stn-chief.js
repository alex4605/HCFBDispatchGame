// 分隊頁面的帶班幹部：平時是分隊長或當班小隊長；帶隊出勤時由資深隊員、消防役男留守，都不在就從缺
// 只讀狀態、不寫入存檔、不用模擬亂數；立繪在 portraits-station.js
'use strict';

/** 帶隊出勤中：消防車或特種車在跑案件（救護車與公務外出不算，那不是幹部帶隊） @param {number} si */
const stnLeadOut = (si) =>
  stnUnits(si).filter(
    (u) =>
      hrCounted(u) && !isAmb(u) && u.code !== '警' && u.duty == null && u.st !== 'away' && stnUnitWhere(u) === 'out',
  );

/**
 * 現在誰坐在值班台
 * @param {number} si
 * @returns {{ k: 'chief' | 'lead' | 'senior' | 'sub' | 'none', boss: 'chief' | 'lead', out: any[] }} boss 今天帶班的是誰
 */
function stnLeadNow(si) {
  // 分隊長也要輪休：三天裡大約有一天由小隊長帶班
  const boss = stnHash(si, 'boss') % 3 ? 'chief' : 'lead',
    C = stnCrew(si),
    out = stnLeadOut(si);
  const k = !out.length && C.inSt > 0 ? boss : out.length && C.inSt > 0 ? 'senior' : C.subIn > 0 ? 'sub' : 'none';
  return { k, boss, out };
}

/** 分隊轄區附近最近一件案件（今天或昨天） @param {number} si */
function stnNearCase(si) {
  const P = SPOT[si] && SPOT[si].x;
  if (!P || !S.stats || !S.stats.hist) return null;
  return (
    S.stats.hist.find(
      (/** @type {any} */ h) => S.day - h.day <= 1 && h.addr && Math.hypot(h.x - P[0], h.y - P[1]) < 9,
    ) || null
  );
}

/** 帶班幹部要說的話：[條件, 內容, 相關頁面, 是否優先] @param {number} si @param {'chief' | 'lead'} k @returns {ChiefLine[]} */
function stnBossLines(si, k) {
  const C = stnCrew(si),
    us = stnUnits(si),
    wv = stnWorstVeh(si),
    fix = us.filter((u) => stnUnitWhere(u) === 'fix'),
    ambs = us.filter((u) => isAmb(u) && hrCounted(u)),
    ambOut = ambs.filter((u) => stnUnitWhere(u) === 'out').length,
    nc = stnNearCase(si),
    ncT = nc ? stnAgo(nc.day) + opShortAddr(nc.addr, true) + '那件' + nc.nm : '',
    mor = (S.hr ? S.hr.morale : 70) + stnMorOff(si),
    o = S.stnMor && S.stnMor[si],
    h = gameMinOfDay() / 60,
    rb = rbState(si),
    wx = sirenWx(),
    V = hrVoice(),
    ch = k === 'chief',
    kind = (SPOT[si] && SPOT[si].kind) || '';
  /** @type {[any, string, ([string, string] | null)?, number?][]} */
  const L = [
    [
      stnMorOff(si) <= -4 && o,
      '隊上還在想' + (o ? o.why : '') + '的事。工作都有做，只是吃飯的時候沒有人講話。局長能來，坐著就好。',
      null,
      1,
    ],
    [wx, '雨一直下，抽水機和救生衣都搬到車尾了。低窪那幾戶的電話我們先抄好，真的要撤，一戶一戶打。', null, 1],
    [
      C.staff < C.auth * 0.85,
      '編制 ' + C.auth + ' 人，現在只有 ' + C.staff + ' 人。班表我排到半夜，怎麼排都有人連兩個大夜。',
      ['acct:hr', '人事'],
      1,
    ],
    [
      ambs.length && ambOut === ambs.length,
      '救護車全部出去了。現在再來一件，只能請隔壁分隊先跑，我已經跟他們打過招呼。',
      null,
      1,
    ],
    [us.some((u) => u.inc == null && u.st === 'fill'), '水箱車剛去補水，回來就能再出。'],
    [
      fix.length,
      (fix[0] ? fix[0].cs : '') +
        '還在修，' +
        (fix.length > 1 ? '一共 ' + fix.length + ' 輛不能出。' : '') +
        '出勤編組我先調過了，車回來再換回去。',
      ['depot:shop', '保養廠'],
    ],
    [
      wv && fleetCond(wv) < 60,
      (wv ? wv.cs + '的車況剩 ' + Math.round(fleetCond(wv)) : '') + '。駕駛每天早上都先摸摸引擎蓋才敢發動。',
      ['depot:care', '保養廠'],
    ],
    [nc && !nc.ok, ncT + '沒有處理好。我帶大家把過程走過一遍，該改的寫在白板上，不擦。'],
    [nc && nc.ok && nc.ck === 'fire', ncT + '收得算乾淨。水帶還晾在塔上，大家的手套我叫他們今天一定要洗。'],
    [nc && nc.ok && nc.ck === 'ems', ncT + '送到醫院了。同仁回來第一句話是「樓梯好窄」，所以我叫大家多練搬運椅。'],
    [nc && nc.ok && nc.ck === 'resc', ncT + '人平安出來。破壞器材我親自點過，刀片換了一組新的。'],
    [mor >= 82, '最近隊上笑聲比較多。有人主動說要加練，我差點以為聽錯。'],
    [mor < 50, '大家做事都沒問題，就是話變少了。我寧可他們跟我吵，也不要這麼安靜。', ['acct:hr', '人事']],
    [
      V.cap,
      '有人拿薪資單來問我，為什麼時數跟錢對不起來。我只能說我會往上反映，所以我現在跟您反映。',
      ['acct:hr', '勤休方案'],
    ],
    [V.hp < 60, '昨天有人站著打瞌睡，手上還拿著水瞄。我先讓他去躺，巡邏我自己去。', ['acct:hr', '健康措施']],
    [rb === 'old', '廳舍漏水的地方又多一個，桶子不夠用了。大家開玩笑說我們隨時都在練水帶。', ['mgmt:new', '重建']],
    [rb === 'done', '新的廳舍住起來很好，就是大家還不習慣鐵捲門會動，出門前總要多看一眼。'],
    [C.away >= 3, '有 ' + C.away + ' 位在外面受訓或支援。學回來是好事，這幾天就辛苦在隊的人。'],
    [us.some((u) => u.duty != null), '有一組人出公務，去檢查消防栓。沒水的那幾支，寧可白天知道。'],
    [C.subIn > 0, '役男今天有 ' + C.subIn + ' 位在隊，值班台接得很穩。我都說他們退伍以後可以回來考。'],
    [hourIn(h, 6, 9), '早上剛交接完。車輛、氣瓶、無線電都點過，昨天晚班留的早餐還是熱的。'],
    [hourIn(h, 11, 13.5), '正要開飯。我們都先盛飯不先坐，警鈴很會挑時間。'],
    [hourIn(h, 14, 18), '下午排了操課，太陽大，我把爬梯改到車庫裡練。'],
    [hourIn(h, 22, 6), '這個時間還醒著的，就是我跟值班台。局長也早點休息，有事我會打給您。'],
    [kind === 'port', '港區裡的危險品船期表，我每天早上先看一遍。哪一格櫃子裝什麼，比火在哪裡還重要。'],
    [kind === 'air', '跑道旁邊我們只有三分鐘。所以我們練的不是滅火，是把三分鐘練成兩分鐘。'],
    [kind === 'usar', '搜救犬今天吃得很好，人也是。器材箱上鎖前都要再點一次，出國救災少一顆螺絲都沒得買。'],
    [
      civSectorOfStation(SPOT[si] ? SPOT[si].n : '') === 'rural',
      '我們轄區大，路又彎。報案說「廟旁邊」，這裡有七間廟，還好學長每一間都拜過。',
    ],
    [ch, '當分隊長以後最不習慣的，是大家衝出去的時候，我要先想他們怎麼回來。'],
    [ch, '每個隊員家裡的狀況，我大概都知道。不是要管，是知道誰哪天不適合排第一線。'],
    [ch, '新人來報到，我第一天不講規定，先帶他去認水帶跟廁所。兩樣都要找得到。'],
    [!ch, '今天分隊長輪休，由我帶班。有事找我就可以，找他他也會接，可是我會罵他。'],
    [!ch, '小隊長夾在中間，學弟的抱怨跟長官的要求都會先到我這裡。習慣了，晚上睡得還不錯。'],
    [!ch, '我帶班的時候，出門前一定回頭數一次人頭。出去幾個，回來就要幾個。'],
  ];
  return L.filter((l) => l[0]).map(([, t, go, u]) => ({ t, go: go || undefined, u }));
}

/** 留守的人要說的話 @param {number} si @param {'senior' | 'sub'} k @param {'chief' | 'lead'} boss @param {any[]} out @returns {ChiefLine[]} */
function stnStayLines(si, k, boss, out) {
  const C = stnCrew(si),
    who = radioLeader(si, boss === 'chief'),
    u0 = out.find((u) => u.st === 'work') || out[0],
    inc = u0 && findInc(u0.inc),
    back = out.length && out.every((u) => u.st === 'back'),
    n = C.inSt,
    where = inc ? opShortAddr(inc.addr, true) : '';
  /** @type {[any, string][]} */
  const L =
    k === 'senior'
      ? [
          [back, who + '他們收隊了，正在路上。我先把熱水燒好，等等一定有人要泡麵。'],
          [inc && !back, who + '帶隊去' + where + '了。無線電我一直開著，目前聽起來聲音還穩。'],
          [u0 && u0.st === 'work', '他們在現場了。以前我也在上面，現在坐在這裡聽，反而比較緊張。'],
          [n <= 2, '隊上剩我們 ' + n + ' 個。再來一件火警我們出不了整組，救護還可以撐一趟。'],
          [n > 2, '家裡還有 ' + n + ' 個人，裝備都放在車邊了，再一件也走得了。'],
          [true, '我在這個分隊待了十幾年，送出去的車有幾台、回來幾台，我都會數。'],
          [true, who + '出門前交代，局長來要請您喝茶。茶是有，杯子您不要嫌棄。'],
        ]
      : [
          [out.length, '報告局長，學長們都出去了！電話我有在接，每一通都有寫下來。'],
          [inc && !back, '報告，' + who + '帶隊到' + where + '。學長說聽不懂的無線電先抄下來，我已經抄了兩張。'],
          [back, '報告，學長說他們在路上了。我把車庫門打開，地也先沖過了。'],
          [!out.length, '報告局長，現在隊上只剩我們役男。我有學長的電話，也有隔壁分隊的電話。'],
          [C.subIn > 1, '報告，另外一位在後面補水。我們說好一個人一定要留在值班台。'],
          [true, '我本來只想把役期服完，可是看學長們衝出去的樣子，最近開始翻特考的書了。'],
        ];
  return L.filter((l) => l[0]).map(([, t]) => ({ t }));
}

/** 分隊幹部立繪與現在的狀況 @param {number} si */
function stnLeadHTML(si) {
  const { k, boss, out } = stnLeadNow(si),
    key = 'stn' + si,
    who = radioLeader(si, boss === 'chief'),
    outT = out.length ? out.length + ' 輛車出勤中' : '';
  const p =
    k === 'none'
      ? {
          t: out.length
            ? '值班台沒有人，只剩無線電還開著。' + who + '帶全隊出去了。'
            : '值班台沒有人。這一班能出門的都在外面，外套還掛在椅背上。',
          i: 0,
          n: 1,
        }
      : chiefPick(key, k === 'chief' || k === 'lead' ? stnBossLines(si, k) : stnStayLines(si, k, boss, out));
  const note =
    k === 'chief' || k === 'lead'
      ? (k === 'chief' ? '在隊坐鎮' : '今天當班帶隊') + '・負責' + stnName(si) + '的勤務、訓練與隊員照顧'
      : k === 'none'
        ? '幹部與隊員都不在隊' + (outT ? '・' + outT : '')
        : (out.length ? who + '帶隊出勤，代為留守' : '隊員都出勤或離隊，代為留守') + (outT ? '・' + outT : '');
  const m = STN_LEAD_META[k];
  return portraitBannerHTML(
    m,
    stnLeadSVG(si, k, 84),
    k === 'none'
      ? '值班幹部：從缺'
      : stnLeadSurn(si, k) +
          (k === 'senior' ? '（資深隊員）' : k === 'chief' || k === 'lead' ? '・' + stnName(si) : ''),
    esc(p.t),
    esc(note) + chiefFootHTML(key, p),
  );
}
