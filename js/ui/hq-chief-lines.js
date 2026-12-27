// 各科主管的話（純資料）：每一句自己帶出現條件，挑選與畫面在 hq-chief.js，業務分類負責人在 hq-chief-sub-lines.js
// u: 1 是該先處理的事，有就排在最前面；go 是這句話對應的頁面 [data-hqtab 的值, 按鈕文字]
// 其餘依日期與時段輪替，按「再聊聊」看下一句。只讀狀態、不寫入存檔、不用模擬亂數
'use strict';

/** @typedef {TextLine & { u?: number, go?: [string, string] }} ChiefLine */

/** 負責的業務與台詞 @type {Record<string, { role: string, duty: string, hush: string, L: ChiefLine[] }>} */
const HQ_CHIEF = {
  cc: {
    role: 'cc_chief',
    duty: '119 受理、派遣編組、無線電與跨單位轉報',
    hush: '這兩天無線電裡大家都講得很短。我讓夜班多排一個人，不是電話多，是有人陪著比較好。',
    L: [
      {
        u: 1,
        on: () => S.inc.some((i) => i.ccHold !== undefined),
        t: () =>
          '現在有 ' +
          S.inc.filter((i) => i.ccHold !== undefined).length +
          ' 件還在等派遣席。我這邊每一席都在講電話，您要是方便，先從地圖上直接派一件。',
      },
      {
        u: 1,
        on: () => !S.cc.dispOn,
        t: '自動派遣目前是暫停的，每一件都要您親自按。要休息的時候記得打開，不然電話會一直響。',
      },
      {
        on: () => ccLateN(S.day) + ccLateN(S.day - 1) > 0 && S.cc.disp < ccSeatsWant(),
        t: () =>
          '這兩天有案子在線上等。照現在的分隊數，開到 ' +
          ccSeatsWant() +
          ' 席才接得住尖峰，目前是 ' +
          S.cc.disp +
          ' 席。',
      },
      {
        on: () => S.cc.nurse === 0,
        t: '有些電話不是真的需要救護車，但派遣員不敢說不用來。有護理師坐在旁邊，才有人能好好問完、好好勸。',
      },
      {
        on: () => S.cc.nurse > 0 && (S.nurseSaved || 0) > 0,
        t: () => '分流護理師到現在勸下來 ' + S.nurseSaved + ' 趟不必派的車。省下來的那幾趟，都留給了真的在等的人。',
      },
      {
        on: () => S.inc.length >= 6,
        t: () => '線上現在 ' + S.inc.length + ' 件同時在跑。先看紅燈，藍燈可以等的我會請他們先等。',
      },
      {
        on: () => !S.inc.length && chiefNight(),
        t: '現在一件都沒有。這種時候大家反而不敢講「好安靜」，講了電話就會響。',
      },
      { on: () => !S.inc.length && !chiefNight(), t: '線上清空了。我請同仁去裝水、上廁所，順便把剛剛的錄音聽一遍。' },
      {
        on: () => !Object.keys(S.arr || {}).length,
        t: '初派編組還是預設的那一套。您如果覺得某一類每次都少一輛，可以在「ARR 派遣編組」先寫進去，我們就不用每次補派。',
        go: ['cc:arr', '派遣編組'],
      },
      {
        on: () => Object.keys(S.arr || {}).length > 0,
        t: () => '您改過的 ' + Object.keys(S.arr).length + ' 類派遣編組，我們都照著派。現場回報不夠的，派遣員會再補。',
        go: ['cc:arr', '派遣編組'],
      },
      {
        on: () => syncVal('pol') < 45,
        t: '跟警察那邊轉報還不太順，有時候要講兩次地址。到楠林的室內靶場一起練幾次，對面的人認得我們的聲音就快了。',
        go: ['mgmt:sync', '外部默契'],
      },
      { t: '報案的人通常只記得自己看到什麼，不記得自己在哪裡。我們第一句一定先問地址，再問發生什麼事。' },
      { t: '新人最難學的不是系統，是對方在哭的時候，還能慢慢地把門牌問出來。' },
      { t: '派出去的車，我們會一直聽到它回隊為止。電話掛了，這件事才做一半。' },
    ],
  },
  acct: {
    role: 'acct_chief',
    duty: '預算、收支帳務、保險理賠，以及員額、勤休與隊員福利',
    hush: '撫卹和慰問的程序我親自跑，不會讓家屬多填一張表。其他的帳，這幾天先不拿來煩您。',
    L: [
      {
        u: 1,
        on: () => S.money < 0,
        t: () => '局長，庫裡是負的，' + fmtMoney(S.money) + '。採購先停，每天固定要付的先看哪一項能緩。',
      },
      {
        u: 1,
        on: () => econFree().left < 0,
        t: () =>
          '明天的撥款扣掉必付的錢，會短少 ' + fmtMoney(-econFree().left) + '。一天兩天可以用存款補，久了一定出事。',
      },
      {
        u: 1,
        on: () => hrVoice().cap,
        t: '加班費現在有上限，隊員上了班卻領不滿。帳面是好看，但他們每個月都會算給我聽。',
        go: ['acct:hr', '人事'],
      },
      {
        on: () => {
          const l = termDaysLeft(undefined);
          return l <= 6 && termReturnQuote().ret > 100;
        },
        t: () =>
          '再 ' +
          (termDaysLeft(undefined) + 1) +
          ' 天就年度結算，照現在的結餘要繳回 ' +
          fmtMoney(termReturnQuote().ret) +
          '。該買的趁早送件，我這邊蓋章很快。',
      },
      {
        on: () => depotAutoSoon().n > 0,
        t: () =>
          '快到大修門檻的車有 ' +
          depotAutoSoon().n +
          ' 輛，大約要 ' +
          fmtMoney(depotAutoSoon().cost) +
          '。這筆我先幫您圈起來，不要花掉。',
      },
      {
        on: () => hrTotals().staff < hrTotals().auth * 0.95,
        t: () =>
          '編制 ' +
          hrTotals().auth +
          ' 人，現員 ' +
          hrTotals().staff +
          ' 人。缺的那幾個，現在是由在隊的人用休假補起來的。',
        go: ['acct:hr', '人事'],
      },
      {
        on: () => hrTotals().pipe > 0,
        t: () => '消防學校還有 ' + hrTotals().pipe + ' 位在受訓。人事命令我先打好了，結訓那天就可以報到。',
        go: ['acct:hr', '人事'],
      },
      {
        on: () => hrVoice().hp < 60,
        t: () => '健康指標剩 ' + hrVoice().hp + '。病假單最近變厚了，我不是醫生，但我看得懂假單。',
        go: ['acct:hr', '健康措施'],
      },
      { on: () => hrVoice().payUp, t: '調薪的公文發下去了。今天來科裡辦事的隊員，講話都比較大聲，是好的那種大聲。' },
      { on: () => hrVoice().payCut, t: '本俸往下調的事，我照程序辦了。電話從早上響到現在，我都說是我算的。' },
      {
        on: () => hrVoice().plan === 'less',
        t: '減班之後大家臉色好多了。不過在隊人數變少，哪個分隊同時出兩件就會空掉，請您留意。',
        go: ['acct:hr', '勤休方案'],
      },
      {
        on: () => hrVoice().plan === 'off2',
        t: '勤一休二跑起來了，人事費也跟著上來。我每天早上第一件事，就是看今天各隊有沒有開天窗。',
        go: ['acct:hr', '勤休方案'],
      },
      {
        on: () => relGaugeVal('pol') < 40,
        t: () =>
          '議會關係 ' + Math.round(relGaugeVal('pol')) + '，審議係數被往下壓。同一份預算書，現在每一頁都會被問。',
      },
      {
        on: () => econFree().left > 60 && S.money > 1500,
        t: () => '帳上有 ' + fmtMoney(S.money) + '，每天還有餘裕。可以想長一點的事了，例如新分隊或補人。',
      },
      { t: '會計看起來是在擋您花錢，其實是在幫您證明這筆錢花得對。發票請大家不要揉成一團。' },
      { t: '人事跟會計放在同一科，好處是我知道每一筆加班費後面是誰。壞處也是。' },
      { t: '一輛車是一次付清，一個人是每個月付。補人之前，請先看「明日可運用」那一格。' },
    ],
  },
  rescue: {
    role: 'rescue_chief',
    duty: '火災與人命搶救、救災車輛採購、全市人員裝備',
    hush: '裝備我一件一件重新看過了。這幾天採購的事不急，先讓大家知道，他們身上穿的是檢查過的。',
    L: [
      {
        u: 1,
        on: () => (S.donations || []).length > 0,
        t: () => '有 ' + S.donations.length + ' 件捐贈還沒決定。人家等著看車上印名字，我們也等著用。',
        go: ['sec:don', '捐贈待辦'],
      },
      {
        u: 1,
        on: () => {
          const f = chiefFleet(['11', '16', '57']);
          return f.n > 4 && f.idle / f.n < 0.35;
        },
        t: () => {
          const f = chiefFleet(['11', '16', '57']);
          return '全市 ' + f.n + ' 輛水車系的車，在隊只剩 ' + f.idle + ' 輛。再來一場大的，就要靠鄰近縣市了。';
        },
      },
      {
        on: () => chiefOldVeh() >= 4,
        t: () => '車況不到六十的有 ' + chiefOldVeh() + ' 輛。幫浦在火場熄火一次，水線後面的人就會記一輩子。',
        go: ['depot:care', '保養廠'],
      },
      {
        on: () => {
          const h = chiefCase('fire');
          return !!h && !h.ok;
        },
        t: () =>
          chiefWhen(chiefCase('fire')) +
          chiefCase('fire').nm +
          '沒有收好。我去看過現場了，車到得晚，水也來得晚。該補哪一塊，我心裡有數。',
      },
      {
        on: () => {
          const h = chiefCase('fire');
          return !!h && !!h.ok && /^[SA]$/i.test(h.grade || '');
        },
        t: () =>
          chiefWhen(chiefCase('fire')) +
          chiefCase('fire').nm +
          '打得漂亮。無線電錄音我會拿去當教材，先問過他們同不同意。',
      },
      {
        on: () => {
          const h = chiefCase('resc');
          return !!h && !!h.ok;
        },
        t: () =>
          chiefWhen(chiefCase('resc')) +
          chiefCase('resc').nm +
          '順利把人帶出來了。繩子和油壓剪都收回來，少一個勾環我都會問。',
      },
      {
        on: () => stnGear().fire.suit === 'en469',
        t: '消防衣還是舊款，進一次火場就濕透。透氣和隔熱是兩回事，兩樣都要，錢就不能省。',
        go: ['rescue:gear', '人員裝備'],
      },
      {
        on: () => {
          const g = hqGearSummary();
          return g.upg > 0 && g.upg < g.tot;
        },
        t: () => {
          const g = hqGearSummary();
          return '裝備升級做到 ' + g.upg + ' / ' + g.tot + ' 項。我建議先換會直接貼在身上的，再換拿在手上的。';
        },
        go: ['rescue:gear', '人員裝備'],
      },
      {
        on: () => {
          const g = hqGearSummary();
          return g.upg === g.tot;
        },
        t: '裝備全部換完了。我當隊員的時候，手套是跟學長借的，現在看他們一人一套，很好。',
        go: ['rescue:gear', '人員裝備'],
      },
      {
        on: () => chiefFleet(['21', '31']).n < 6,
        t: () =>
          '雲梯車全市 ' + chiefFleet(['21', '31']).n + ' 輛。高樓一直蓋，梯子沒有跟著變多，這件事我每年都寫進報告。',
      },
      {
        on: () => chiefFleet(['61']).n < 8,
        t: () => '水庫車 ' + chiefFleet(['61']).n + ' 輛。山邊和重劃區沒有消防栓，水要自己帶過去，這種車永遠不嫌多。',
      },
      { t: '買車之前先想三件事：巷子進不進得去、車庫停不停得下、那個分隊有沒有人開。三個都有，再談顏色。' },
      { t: '火場的規矩很簡單：先知道裡面有沒有人，再知道自己怎麼出來。其他的都可以慢慢教。' },
      { t: '我辦公室這頂頭盔不是擺好看的。上面那道刮痕，是提醒我簽字的時候想到還在裡面的人。' },
    ],
  },
  ems: {
    role: 'ems_chief',
    duty: '救護車隊、急診協調、救護品質與高級救護技術員',
    hush: '救護組這兩天我都陪著交班。有人想談就談，不想談就一起把車擦乾淨。',
    L: [
      {
        u: 1,
        on: () => secFullEds() >= 4,
        t: () => secFullEds() + ' 家急診占床超過九成了。輕症麻煩分散送，不然我們的車會排在急診門口當病房用。',
        go: ['ems:emoc', '急診看板'],
      },
      {
        u: 1,
        on: () => {
          const f = chiefFleet(['91', '95', '99']);
          return f.n > 4 && f.idle / f.n < 0.3;
        },
        t: () => {
          const f = chiefFleet(['91', '95', '99']);
          return '救護車 ' + f.n + ' 輛，現在在隊的剩 ' + f.idle + ' 輛。不急的先請他們等，留一輛給突然倒下的那個人。';
        },
      },
      {
        on: () => chiefEval('liab') > 0,
        t: () =>
          '國賠等級的個案累計 ' + chiefEval('liab') + ' 件。我不想找誰負責，我想知道下一次同樣的狀況，哪一步會不一樣。',
        go: ['ems:eval', '救護評鑑'],
      },
      {
        on: () => {
          const h = chiefCase('ems');
          return !!h && !h.ok;
        },
        t: () => chiefWhen(chiefCase('ems')) + '沒趕上。當班的兩位我先讓他們休息半天，紀錄我自己看。',
        go: ['ems:eval', '救護評鑑'],
      },
      {
        on: () => S.tp.slice(0, S.nst).reduce((a, b) => a + (b || 0), 0) < S.nst,
        t: () =>
          'EMT-P 全市 ' +
          S.tp.slice(0, S.nst).reduce((a, b) => a + (b || 0), 0) +
          ' 名，還不到一個分隊一個。危急個案能不能在現場就用藥，差的就是這個人。',
        go: ['ems:ops', '車隊與 EMT-P'],
      },
      {
        on: () => emsSkillEnsure().skill < 50,
        t: () =>
          'EMT-P 的能力值 ' +
          Math.round(emsSkillEnsure().skill) +
          '。醫囑開得再多，手不熟也不敢用，訓練時數請先不要砍。',
        go: ['ems:ops', '教育訓練'],
      },
      {
        on: () => emsSkillEnsure().skill >= 75,
        t: () =>
          'EMT-P 能力值到 ' + Math.round(emsSkillEnsure().skill) + ' 了。急診醫師接病人的時候，開始會先問他們怎麼看。',
        go: ['ems:ops', '教育訓練'],
      },
      {
        on: () => !!(S.lg && lgLow().includes('med')),
        t: '醫療耗材剩不到三天份。手套、電擊貼片、氧氣面罩，少一樣都不行，請災管科先補。',
        go: ['mgmt:lg', '後勤整備'],
      },
      {
        on: () => !!(S.emsAdv && S.emsAdv.thx),
        t: () => '感謝函累計 ' + S.emsAdv.thx + ' 封。我都影印一份貼在各隊的救護車庫，原件請主秘收好。',
      },
      {
        on: () => syncVal('er') < 45,
        t: '急診交接還是常常卡住。不是誰不好，是兩邊都太忙。辦幾次聯合演練，認得臉就快了。',
        go: ['mgmt:sync', '外部默契'],
      },
      {
        on: () => chiefEval('exc') >= 5,
        t: () => '評為優秀的個案有 ' + chiefEval('exc') + ' 件。我挑了兩件，下次月會請他們自己上台講。',
        go: ['ems:eval', '救護評鑑'],
      },
      { t: '出勤十件有七八件是救護。火警大家都看得到，救護是半夜三點扛著一位阿公下四樓，沒有人拍照。' },
      { t: '我當隊員的時候最怕家屬問「他還好嗎」。現在我教新人，先說你正在做什麼，再說你看到什麼。' },
      {
        t: '送最近的醫院不一定最快。心肌梗塞要找能做心導管的，中風要算時間，看板就是拿來做這個決定的。',
        go: ['ems:emoc', '急診看板'],
      },
    ],
  },
  mgmt: {
    role: 'mgmt_chief',
    duty: '新分隊規劃、後勤儲備、跨機關默契與特殊日應變',
    hush: '應變中心這幾天照常開著燈。撫慰需要的車輛和場地，我都先排好了，您不用操心這些。',
    L: [
      {
        u: 1,
        on: () => !!(S.sday && S.sday.cur),
        t: () =>
          '「' +
          sdayEvName(S.sday.cur) +
          '」還在進行，應變中心已經開設。物資、人力、替換的班我都列好了，請您決定先後。',
      },
      {
        u: 1,
        on: () => !!(S.sday && !S.sday.cur && S.sday.sched && !S.sday.sched.hide),
        t: () => '「' + sdayEvName(S.sday.sched) + '」要來了。防範的事都要趕在它到之前做，到了以後就只剩應付。',
      },
      {
        u: 1,
        on: () => !!S.lg && lgLow().length > 0,
        t: () =>
          '倉庫的' +
          lgLow()
            .map((k) => LG_K[k].n)
            .join('、') +
          '剩不到三天份。現在補是一張採購單，用完再補就是現場等人。',
        go: ['mgmt:lg', '後勤整備'],
      },
      {
        on: () => legacyRescue() && rbLeft() > 0,
        t: () => '重建額度還有 ' + rbLeft() + ' 個沒用。每個分隊的狀況我都去看過，照片夾在清單後面。',
        go: ['mgmt:new', '重建'],
      },
      {
        on: () => stnWips().length > 0,
        t: () => {
          const w = stnWips()[0];
          return w.n + '分隊的工程照進度，預計第 ' + w.due + ' 日完工。我每兩天去一次，工頭已經會先泡茶。';
        },
        go: ['mgmt:new', '新分隊'],
      },
      {
        on: () => {
          const k = kpiSummary(0, 7);
          return k.n >= 8 && k.rate < 0.7 && !!k.worst;
        },
        t: () => {
          const k = kpiSummary(0, 7);
          return (
            '近七天準時到場 ' +
            Math.round(k.rate * 100) +
            '%，' +
            stnName(k.worst.si) +
            '那一帶最常超時。那邊不是人慢，是路太遠。'
          );
        },
        go: ['mgmt:new', '到場時間'],
      },
      {
        on: () => {
          const k = kpiSummary(0, 7);
          return k.n >= 8 && k.rate >= 0.85;
        },
        t: () =>
          '近七天準時到場 ' +
          Math.round(kpiSummary(0, 7).rate * 100) +
          '%。這個數字好看，但我會去看沒趕上的那幾件在哪裡。',
        go: ['mgmt:new', '到場時間'],
      },
      {
        on: () => S.nst > NST0,
        t: () =>
          '新分隊成立了 ' + (S.nst - NST0) + ' 個。附近的里長說晚上聽到警笛反而比較好睡，我第一次聽到有人這樣說。',
        go: ['mgmt:new', '新分隊'],
      },
      {
        on: () => !!S.lg && !lgLow().length,
        t: '倉庫的量都夠。泡沫原液和耗材我按先進先出排，最前面那一排是快到期的，請先用。',
        go: ['mgmt:lg', '後勤整備'],
      },
      {
        on: () => ['pol', 'er', 'doh'].some((k) => syncVal(k) < 40),
        t: '有外部單位跟我們還很生疏。平常不見面，出事那天就要在現場交換名片。',
        go: ['mgmt:sync', '外部默契'],
      },
      {
        on: () => S.day > 6 && !(S.sday && (S.sday.cur || S.sday.sched)),
        t: '最近沒有特殊狀況。防災最好的成績就是沒有新聞，只是這種成績不太好寫進報告。',
      },
      {
        t: '新分隊要蓋在哪裡，請先看哪裡常常來不及，再看哪裡有地。順序反過來，錢就白花了。',
        go: ['mgmt:new', '新分隊'],
      },
      { t: '颱風、地震、停電，我們每一種都有劇本。劇本不會準，但寫過的人比較不會慌。', go: ['mgmt:sync', '演練'] },
      { t: '水電、道路、環保、衛生局，電話我都存在手機裡。半夜打過去，對方第一句通常是「又怎麼了」。' },
    ],
  },
  prev: {
    role: 'prev_chief',
    duty: '危險物品與場所安全檢查、火災原因調查、預防宣導',
    hush: '現場的調查我們會慢慢做、仔細做。對家屬來說，知道為什麼，也是一種交代。',
    L: [
      {
        u: 1,
        on: () => !!(S.hz && S.hz.dlg.length),
        t: () => '有 ' + S.hz.dlg.length + ' 件裁罰要請您決定。業者打過電話、議員也打過電話，我都說局長會看。',
        go: ['prev:haz', '危險物品'],
      },
      {
        u: 1,
        on: () => !!(S.fi && S.fi.evt),
        t: '有一件社區的提案在等您點頭，寫在火災調查那一頁最上面，對方問了兩次。',
        go: ['prev:fi', '火災調查'],
      },
      {
        u: 1,
        on: () => ((S.fi && S.fi.cases) || []).some((/** @type {any} */ c) => c.st === 'act'),
        t: '火災原因查出來了。趁附近的人還記得那場火，現在去宣導，門會比較願意開。',
        go: ['prev:fi', '火災調查'],
      },
      {
        u: 1,
        on: () => mallNoted() && !S.mall.chk,
        t: '富安商場的檢舉內容我看過了，不像是亂寫的。請您安排人去一趟，越早越好。',
      },
      {
        on: () => chiefHaz() > 0 && chiefHaz() < 60,
        t: () => '列管場所平均合規率 ' + chiefHaz() + '%。滅火器過期、逃生門前堆貨，每一間都說「就今天剛好」。',
        go: ['prev:haz', '危險物品'],
      },
      {
        on: () => chiefHaz() >= 80,
        t: () => '列管場所合規率 ' + chiefHaz() + '%。有業者開始主動打來問下次什麼時候檢查，我聽了還愣了一下。',
        go: ['prev:haz', '危險物品'],
      },
      {
        on: () => S.units.filter((u) => u.code === '警' && !u.temp && u.st === 'idle').length === 0,
        t: '警備車都在外面，排好的檢查出不去。檢查員現在在科裡幫忙裝訂公文，裝得很整齊。',
        go: ['prev:haz', '危險物品'],
      },
      {
        on: () => chiefLabs() > 0,
        t: () => '手上有 ' + chiefLabs() + ' 件火災還在調查。火場會說話，只是要蹲得夠低、看得夠久。',
        go: ['prev:fi', '火災調查'],
      },
      {
        on: () => {
          const h = chiefCase('fire');
          return !!h;
        },
        t: () => chiefWhen(chiefCase('fire')) + '我請調查官去看了。滅火的看火怎麼熄，我們看火怎麼來。',
        go: ['prev:fi', '火災調查'],
      },
      {
        on: () => !!(S.hz && S.hz.rel.med >= 65),
        t: '媒體最近願意幫忙登宣導。一則短片抵得過我們按一百戶門鈴，不過門鈴還是要按。',
      },
      {
        on: () => !!(S.hz && (S.hz.old || []).length),
        t: '以前放過的那幾件，我都還留著卷宗。不是要翻舊帳，是怕哪一天別人先翻。',
        go: ['prev:haz', '危險物品'],
      },
      { t: '這科最難寫的是績效。沒有燒起來的房子，沒有辦法拍照。' },
      { t: '住宅用火災警報器一顆幾百塊，裝起來五分鐘。我手上這顆是樣品，走到哪裡我都帶著。' },
      { t: '檢查不是去找麻煩。我都跟同仁說，進門先講你看到哪裡做得好，再講哪裡會出事。' },
    ],
  },
  civil: {
    role: 'civ_chief',
    duty: '義消與志工的組訓、分科、活動與世代傳承',
    hush: '義消那邊的活動我先往後延了。弟兄們自己排了班來幫忙，沒有人要報加班。',
    L: [
      {
        u: 1,
        on: () => civPending() > 0,
        t: () => '有 ' + civPending() + ' 件義消的事要您裁示。拖著不回，群組裡就會有人替您回答。',
      },
      { u: 1, t: () => civChiefAdvise().headline },
      {
        on: () => civGlobalMetrics().rel >= 68,
        t: () => '總隊關係 ' + civGlobalMetrics().rel + '。上次動員，名單還沒念完，人已經站在車庫了。',
        go: ['civil:act', '活動世代'],
      },
      {
        on: () => civGlobalMetrics().rel < 45,
        t: () => '總隊關係 ' + civGlobalMetrics().rel + '。幹部見到我還是會笑，只是最近不留下來喝茶了。',
        go: ['civil:act', '活動世代'],
      },
      {
        on: () => civEnsure().chief.mode !== 'off',
        t: '您交代的大方向，我每天照著排。花了什麼、辦了什麼都有記，您隨時可以喊停。',
        go: ['civil:ov', '總覽'],
      },
      {
        on: () => S.stats && S.stats.hist.some((/** @type {any} */ h) => h.day >= S.day - 1 && h.ck === 'fire'),
        t: '前面那場火，義消來得很快。我去補給站繞了一圈，熱湯是他們自己家裡煮的。',
      },
      { t: '義消不領薪水，所以不能用命令的。先問他有沒有空，他就會說有空。', go: ['civil:train', '訓練分科'] },
      { t: '都會板塊缺白天的人，鄉間板塊缺年輕的人。同一套辦法兩邊都用，兩邊都會不高興。' },
      {
        t: '上課、聚餐、頒獎，看起來都是小事。人會不會在半夜出門，就是靠這些小事存起來的。',
        go: ['civil:act', '活動世代'],
      },
    ],
  },
  insp: {
    role: 'insp_chief',
    duty: '勤務考評、因公傷亡調查與撫卹、風紀與系統異常',
    hush: '這種時候督察室不問責任，只問事實。該給家屬的說明，我會親自寫，寫到您看得過去為止。',
    L: [
      {
        u: 1,
        on: () => lodPending() > 0,
        t: () => '有 ' + lodPending() + ' 件因公傷亡案等您處理。報告寫得多清楚，弟兄就信我們多少。',
        go: ['insp:lod', '職安撫卹'],
      },
      {
        u: 1,
        on: () => INSP.err.length + INSP.stuck.length > 0,
        t: () =>
          '系統紀錄到 ' +
          (INSP.err.length + INSP.stuck.length) +
          ' 筆異常。報告可以直接匯出，請不要只跟我說「怪怪的」。',
        go: ['insp:diag', '系統診斷'],
      },
      {
        on: () => chiefMiss() >= 3,
        t: () => '昨天有 ' + chiefMiss() + ' 件逾時或處理不成。我看的不是誰慢，是同一個原因出現了幾次。',
        go: ['insp:stats', '勤務戰情'],
      },
      {
        on: () => secCleanDay() >= 8,
        t: () =>
          '昨天 ' + secCleanDay() + ' 件全數結案，沒有缺失。督察室今天比較閒，這是好事，請不要派別的工作給我們。',
        go: ['insp:stats', '勤務戰情'],
      },
      {
        on: () => S.rep < 70,
        t: () => '評鑑剩 ' + Math.round(S.rep) + '。我直說，這個數字再往下，撥款會先少，接著就是議會點名。',
        go: ['insp:stats', '勤務戰情'],
      },
      {
        on: () => S.rep >= 120,
        t: () => '評鑑 ' + Math.round(S.rep) + '，比上任時高。數字我驗算過兩遍，是真的。',
        go: ['insp:stats', '勤務戰情'],
      },
      {
        on: () => !!S.lod && S.lod.tot.inj > 0 && !lodPending(),
        t: () => '到現在因公受傷 ' + S.lod.tot.inj + ' 件。每一件我都記得是哪一個動作出事，新進人員第一堂課由我來講。',
        go: ['insp:lod', '職安撫卹'],
      },
      {
        on: () => S.day > 5 && !(S.lod && (S.lod.tot.inj || S.lod.tot.lodd || S.lod.tot.death)),
        t: '到今天還沒有人因公受傷。這句話我不敢在分隊講，只敢在您辦公室小聲講。',
        go: ['insp:lod', '職安撫卹'],
      },
      {
        on: () => {
          const T = S.stats && S.stats.tot;
          return !!T && T.tac >= 3;
        },
        t: () =>
          '您親自指揮過 ' + S.stats.tot.tac + ' 場，檢討紀錄都在歷史檔案裡。局長的部分，我也是照同一套標準寫的。',
        go: ['insp:stats', '勤務戰情'],
      },
      {
        on: () => hrVoice().long,
        t: '勤務時數已經長到我要做標記了。疲勞的人會跳步驟，跳步驟的那一次就會出事。',
        go: ['acct:hr', '勤休方案'],
      },
      { t: '大家看到我走進分隊就會立刻站好。我其實只是想看看他們的椅子還能不能坐。' },
      { t: '督察不是抓人。我查的是流程，流程改好了，下一個人才不會踩到同一個洞。' },
      { t: '我的辦公室有兩個抽屜，一個放檢舉信，一個放感謝函。心情不好的時候，我會開右邊那個。' },
    ],
  },
};
