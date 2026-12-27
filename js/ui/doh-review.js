// 衛生局醫政事務科科長：審預立醫囑。保守度高時存疑、低時開放；對整體與每一項醫囑各有看法
// 只讀狀態：保守度怎麼變、門檻多少都在 js/sim/ems-doh.js，這裡只決定說什麼、用哪一種表情
'use strict';

/** 目前的態度：0 存疑、1 審慎、2 開放（分界和 emsDohLabel 相同） */
const dohRevMood = () => {
  const c = emsDohEnsure().c;
  return c >= 55 ? 0 : c >= 35 ? 1 : 2;
};
const DOH_REV_MOOD = ['存疑', '審慎', '開放'];
const DOH_REV_ART = ['wary', '', 'open'];
const dohRevAt = (/** @type {number} */ m) => () => dohRevMood() === m;
/** 最近兩天出過事，保守度暫時不會自己下降 */
const dohRevHold = () => S.day > 1 && emsDohEnsure().bad >= S.day - 1;
/** 前置都完成、只差保守度的醫囑，門檻最接近的在前 */
const dohRevWait = () =>
  EMS_PROTO_TREE.map((n) => ({ n, g: emsProtoStatus(n.id).doh || 0 }))
    .filter((q) => q.g)
    .sort((a, b) => b.g - a.g);

/** 對預立醫囑整體的看法 @type {ChiefLine[]} */
const DOH_REV_LINES = [
  {
    u: 1,
    on: () => Object.keys(emsDohEnsure().susp).some((k) => emsDohSusp(k)),
    t: () => {
      const id = Object.keys(emsDohEnsure().susp).find((k) => emsDohSusp(k)) || '';
      return '「' + emsProtoNode(id).name + '」我先請貴局停幾天。不是要處罰誰，是同一件事不能在查清楚以前再發生一次。';
    },
  },
  {
    u: 1,
    on: () => dohRevHold() && dohRevMood() < 2,
    t: '這兩天的個案報告我還在看。看完以前，請不要問我什麼時候可以放寬。',
  },
  {
    u: 1,
    on: () => dohRevHold() && dohRevMood() === 2,
    t: '這兩天的個案我看到了。我還是相信貴局，但是請把檢討寫完整，我才能跟委員交代。',
  },
  {
    on: () => emsDohRevLeft() > 0,
    t: () => '上一件還在我桌上，大約再 ' + emsDohRevLeft() + ' 天。一次看一件，是我對自己的要求。',
  },
  {
    on: () => dohRevMood() === 0 && dohRevWait().length > 0,
    t: () => '「' + dohRevWait()[0].n.name + '」的資料我看了。文獻寫得很漂亮，可是文獻裡的人不是在三樓樓梯間做的。',
  },
  {
    on: () => dohRevMood() === 2 && emsProtoEffects().count > 10,
    t: () => '貴局核定了 ' + emsProtoEffects().count + ' 項。以前我怕開太多，現在我比較怕該開的沒有開。',
  },
  {
    on: () => dohRevMood() > 0 && (emsDohEnsure().coop || { sum: 0 }).sum > 0,
    t: '心理衛生科的同事常講起跟你們出勤的事。做事的樣子看久了，審查表上有些問題我就不用再問。',
  },
  // 存疑
  {
    on: dohRevAt(0),
    t: '敝姓邱，醫政事務科科長，預立醫囑是我這邊審。先說在前面：醫師不在現場，藥就先打下去，這件事我到現在還不太放心。',
  },
  { on: dohRevAt(0), t: '您說能救人，我相信。我要問的是，打錯的那一次，誰會知道、多久會知道。' },
  { on: dohRevAt(0), t: '線上問一下醫師，也不過一兩分鐘。貴局要說服我的，是那一兩分鐘為什麼不能等。' },
  { on: dohRevAt(0), t: '別的縣市有開，不代表我們就要開。他們的訓練時數跟檢討紀錄，我也調來看了。' },
  // 審慎
  { on: dohRevAt(1), t: '我不是反對。風險低、訓練跟得上的，一項一項來，我會簽。' },
  { on: dohRevAt(1), t: '這幾份紀錄寫得清楚，連沒有給藥的理由都寫了。這種資料我看得下去。' },
  { on: dohRevAt(1), t: '請先走線上指導，累積幾件再談升級。慢一點，大家都有退路。' },
  // 開放
  { on: dohRevAt(2), t: '現在換我問您：還有哪一項是救護員天天碰到、卻還要打電話問的？拿來，我們一起看。' },
  { on: dohRevAt(2), t: '我以前總問「出事怎麼辦」。這陣子看下來，也該問「沒有做，病人會怎麼樣」。' },
  { on: dohRevAt(2), t: '高風險的我還是會看得比較久，這點請見諒。看得久，不表示不想過。' },
];

/** 特定醫囑的看法：[存疑, 審慎, 開放] @type {Record<string, [string, string, string]>} */
const DOH_REV_NODE = {
  tor: [
    '在家裡宣布停止急救，家屬會問是誰決定的。這句話要由誰來說，計畫裡沒有寫。',
    '條件列得夠嚴，我可以談。陪家屬的那一段，請一起寫進流程。',
    '不讓沒有機會的病人一路壓到醫院，也是一種尊重。條件守住，我支持。',
  ],
  ltowb: [
    '血袋離開血庫以後，溫度誰顧、沒用完怎麼還？這兩題沒有答案，我不會往下看。',
    '先由醫師執行是對的。溫度紀錄跟回收流程，請每個月給我一份。',
    '血品追蹤做得比我想像的好。大出血的病人等不到醫院，這個值得做。',
  ],
  ecpr: [
    '在路邊放葉克膜，全國有幾個團隊做得到？我要先看人，再看機器。',
    '收案條件請再收緊一點。做對的人，比做很多人重要。',
    '團隊跟醫院都準備好了，那就照計畫收案，每一例我們一起檢討。',
  ],
  reboa: [
    '這個在急診室裡做，都有人會猶豫。搬到馬路上，請給我一個非做不可的理由。',
    '限定醫師到場、限定時間，逐案送檢討。少一樣我都不簽。',
    '這是最後一步，不是第一步。貴局分得清楚，我才敢談。',
  ],
  cric: [
    '在脖子上開一刀，一輩子可能遇不到一次。手感要怎麼維持，請先告訴我。',
    '模型上的次數我會看，每一季都看。做得到，再談現場。',
    '插不進管、氧氣也送不進去的時候，沒有第二條路。練得夠，就讓他們做。',
  ],
  decomp: [
    '胸口那一針，判斷錯了就是多一個洞。適應症請寫到沒有模糊的地方。',
    '判斷的依據寫清楚，扎完有再評估，我可以接受。',
    '這種病人撐不過一通電話的時間。我同意現場先處理。',
  ],
  intub: [
    '插管失敗的次數，貴局有沒有老實記？我想先看失敗的那幾件。',
    '有波形二氧化碳監測、有備援呼吸道，才談插管。',
    '你們會寫「試一次就改聲門上呼吸道」，這樣我反而放心。',
  ],
  msu: [
    '一台車載著斷層掃描出去，血栓溶解打下去就收不回來。影像誰判讀，要寫名字。',
    '有醫師看影像、時間軸記得清楚，可以逐案試。',
    '中風搶的就是時間，這台車我看過實績，值得跑。',
  ],
  drone_aed: [
    '機器從天上放東西下來，掉在人身上算誰的？飛航跟責任先釐清。',
    '先挑空曠的地方試，路線報給民航單位，我這邊再看醫療的部分。',
    '電擊器早到一分鐘是一分鐘。飛得到的地方，就讓它飛。',
  ],
  irb: [
    '要做研究，就先過倫理審查。同意書請寫到家屬看得懂。',
    '方向可以，受試者保護那一章請補完整。',
    '願意把自己的做法拿給別人檢驗，這種單位不多，我樂見其成。',
  ],
};
/** 其他醫囑依性質分類的看法，由上往下第一個符合的 @type {[(n: any, sev: number) => boolean, [string, string, string]][]} */
const DOH_REV_KIND = [
  [
    (n) => n.ctl > 0,
    [
      '管制藥品上救護車，領用、殘量、銷毀，三個簽名少一個都不行。我會抽查。',
      '簽收紀錄我看過，還算整齊。維持住，這項可以談。',
      '帳對得起來，痛的人就不該忍到醫院。我支持。',
    ],
  ],
  [
    (n) => !!n.md || !!n.msu,
    [
      '寫著醫師到場才做，那醫師沒到的時候呢？現場的人忍得住嗎？',
      '限定醫師在場，這條線請守住。',
      '醫師在場、流程也熟了，我沒有理由擋。',
    ],
  ],
  [
    (n) => !!n.px && n.px.sys >= 300,
    [
      '規模這麼大，做到一半沒有經費，留下來的病人誰接？',
      '分階段做，每一階段給我一份成果，我再看下一階段。',
      '這是把整個系統往前推，衛生局可以一起出面跟醫院談。',
    ],
  ],
  [
    (_, sev) => sev >= 4,
    [
      '這一項做錯是會出人命的。請先讓我看訓練時數，不要先讓我看效益。',
      '風險高的我會看得慢一點，前幾件請逐案給我。',
      '風險我知道，貴局也知道。知道風險的人來做，我比較放心。',
    ],
  ],
  [
    (_, sev) => sev === 3,
    [
      '用對了有幫助，用錯了血壓、心跳馬上變。禁忌症要現場背得出來。',
      '給藥前後的生命徵象都要有紀錄，有紀錄我就能審。',
      '這類處置你們的紀錄一向完整，照流程走就好。',
    ],
  ],
  [
    (_, sev) => sev > 0,
    [
      '風險不算高，可是「不算高」跟「沒有」是兩回事。過敏史請一定要問。',
      '這項我沒有太大意見，把劑量跟禁忌貼在藥箱上。',
      '這種早就該放給現場做了，不必每次都打電話。',
    ],
  ],
  [
    () => true,
    [
      '制度我不反對，但是寫在紙上的制度，我看過很多。',
      '先把人跟流程定下來，這是後面每一項的底。',
      '底子打得好，後面的醫囑我審起來就快。',
    ],
  ],
];

/** 對某一項醫囑的看法；基本項目不必審查，回傳空字串 @param {string} id */
function dohRevView(id) {
  const n = emsProtoNode(id);
  if (!n || n.defaultUnlocked || n.col === 0) return '';
  const rk = emsNodeRisk(id),
    sev = rk ? rk.sev : 0,
    view = DOH_REV_NODE[n.id] || (DOH_REV_KIND.find((k) => k[0](n, sev)) || DOH_REV_KIND[DOH_REV_KIND.length - 1])[1];
  return view[dohRevMood()] + dohRevTail(n.id);
}
/** 接在看法後面：依這一項目前的進度 @param {string} id */
function dohRevTail(id) {
  const st = emsProtoStatus(id);
  if (emsDohSusp(id)) return '現在先暫停，等檢討報告。';
  if (st.doh) return emsDohEnsure().c - st.doh <= 8 ? '再平穩一陣子，就可以送過來。' : '以現在的情形，我還不能簽。';
  if (st.state === 'available') return emsDohRevLeft() ? '' : '資料齊了就送件。';
  return '';
}

/** 科長的橫幅 @param {string} txt @param {string} sub 已是 HTML @param {number} sz */
const dohRevBannerHTML = (txt, sub, sz) =>
  portraitHqBannerHTML('doh_review', esc(txt), sub, { sz, mood: DOH_REV_ART[dohRevMood()] });
/** 科技樹詳情裡的一小塊 @param {string} id */
function dohRevNodeHTML(id) {
  const t = dohRevView(id);
  return t ? dohRevBannerHTML(t, '目前態度：' + DOH_REV_MOOD[dohRevMood()], 52) : '';
}

/** 衛生局頁面：預立醫囑審查 */
function dohReviewHTML() {
  const D = emsDohEnsure(),
    p = chiefPick('doh_review', DOH_REV_LINES),
    wait = dohRevWait(),
    left = emsDohRevLeft(),
    coop = (D.coop || { sum: 0 }).sum,
    kv = (/** @type {string} */ a, /** @type {string} */ b) => '<div><b>' + a + '</b><span>' + b + '</span></div>';
  let h =
    '<div class="shopg">預立醫囑審查：醫政事務科</div>' +
    dohRevBannerHTML(p.t, '目前態度：' + DOH_REV_MOOD[dohRevMood()] + chiefFootHTML('doh_review', p), 68) +
    '<div class="sec-box"><div class="kv">' +
    kv('保守度', '<span class="mono">' + Math.round(D.c) + '</span> ' + emsDohLabel(D.c)) +
    kv('最近走向', dohRevHold() ? '剛出過處置缺失或國賠，暫停下降' : '平安無事，每天約降 ' + emsDohRate().toFixed(1)) +
    kv('合作累計', coop ? '降低 ' + coop.toFixed(1) : '還沒有') +
    kv('送件', left ? '審查中，約 ' + left + ' 日後可再送' : '可以送件') +
    '</div></div><div class="sub">保守度和協作默契分開計算。和衛生局一起出勤、上 CIT 聯合概論、辦 CIT 聯合演練，也會讓保守度很緩慢地下降（每天最多 ' +
    EMS_DOH_COOP.cap +
    '）；處置缺失與國賠會讓它升高。</div>';
  if (wait.length) {
    h += '<div class="sub" style="margin-top:6px">只差保守度的醫囑（' + wait.length + ' 項，門檻最接近的在前）</div>';
    for (const { n, g } of wait.slice(0, 3))
      h +=
        '<div class="row" style="padding:3px 0"><span>' +
        esc(n.name) +
        ' <span class="sub">門檻 ' +
        g +
        '</span></span><button class="trfold" data-emstree="open:' +
        n.id +
        '">聽審查意見</button></div>';
  }
  if (D.log.length)
    h +=
      '<details><summary class="sub">最近的保守度異動</summary>' +
      D.log
        .slice(0, 6)
        .map(
          (l) =>
            '<div class="sub">第 ' +
            l.day +
            ' 天 <b style="color:var(--' +
            (l.d > 0 ? 'red' : 'grn') +
            ')">' +
            (l.d > 0 ? '+' : '') +
            l.d +
            '</b> ' +
            esc(l.why) +
            '</div>',
        )
        .join('') +
      '</details>';
  return h + '<button data-emstree="open" style="margin-top:4px">🧬 開啟預立醫囑科技樹</button>';
}
