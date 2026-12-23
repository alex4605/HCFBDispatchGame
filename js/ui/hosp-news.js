// 醫院裡聊的時事：這間醫院此刻的狀況（滿床、急救室滿、拒收、救護車排隊）、跑馬燈新聞與網路話題
// 反過來，醫院的狀況也會變成新聞與貼文（src/opinion/hospital.ts）。純畫面：只讀不寫、不用亂數
'use strict';

/** 依醫院現況；who 為先開口的人 @type {Record<string, Record<string, string[][]>>} */
const HOSP_NOW_LINES = {
  tea: {
    nurse: [
      ['局長請的飲料，誰還沒拿？', '最後一杯是無糖的…', '難怪沒人拿。'],
      ['這杯寫「大夜」，不准偷喝。', '我大夜接白班，算嗎？'],
    ],
    office: [['消防局長請的？那我多收一床。', '一杯換一床，你很便宜。']],
  },
  full: {
    nurse: [
      ['看板全紅了，還有兩台在路上。', '先把能出院的叫起來。'],
      ['走廊再加兩張床，還塞得下嗎？', '塞得下，血壓計要排隊用。'],
      ['樓上病房回電了嗎？', '回了，說他們也在找床。'],
    ],
    wait: [
      ['聽說這間現在滿床。', '難怪燈號一直不動。'],
      ['要不要換一家？', '剛剛打去問，那邊也要等。'],
    ],
    office: [
      ['今天的急診量破紀錄了嗎？', '還沒，不要幫它加油。'],
      ['有人能先放病人回去嗎？', '三床可以，我去跟家屬說。'],
    ],
  },
  resus: {
    nurse: [
      ['急救室滿了，下一個放哪？', '一床推去斷層，先騰出來。'],
      ['119 問我們能不能再收重症。', '跟他說先等五分鐘。'],
    ],
    office: [['急救室兩床都不能動。', '那我去外面接，邊走邊看。']],
  },
  refFrom: {
    nurse: [
      ['剛剛那台請他們改送了。', '我知道…心裡也不好受。'],
      ['改送的那位到了嗎？', '到了，那邊打來說穩定。'],
    ],
    office: [['剛才拒收那件要寫說明。', '床位表印出來一起附上。']],
  },
  refTo: {
    nurse: [['別家滿床轉過來的，先給他排。', '好，他們繞一圈了。']],
    office: [['今天別家的都往我們這邊送。', '那就我們接，叫備勤的下來。']],
  },
  queue: {
    nurse: [
      ['外面停了好幾台，擔架先還人家。', '床在推了，兩分鐘。'],
      ['救護員都站在走廊等。', '先給他們倒水，床馬上好。'],
    ],
    wait: [['外面怎麼那麼多救護車？', '不知道，剛剛一台接一台。']],
  },
  sday: {
    nurse: [
      ['備用電源測過了嗎？', '測過了，呼吸器都接在紅色插座。'],
      ['應變表貼好了，每班多留一個人。', '好，睡袋我也帶來了。'],
    ],
    wait: [['這種時候來急診，路上還好嗎？', '還好，只是傘開花了。']],
    office: [['傷患分流的動線再走一次。', '門口檢傷、輕傷到大廳，記得了。']],
  },
};

/** 電視正在播的新聞，院內的人怎麼接；q 為標題 @type {Record<string, string[][]>} */
const HOSP_NEWS_REPLY = {
  civic: [
    ['看新聞比看燈號好，至少會動。'],
    ['轉大聲一點，反正還要等。', '不行，護理師會看我。'],
    ['唉，看到這個血壓又高了。', '你等一下記得這樣跟醫師說。'],
    ['剛剛播過一次了。', '表示你已經等一輪了。'],
  ],
  fire: [['希望人都平安。'], ['會不會等一下就送來這裡？', '那我們又要再等了…沒關係，先救人。']],
};
/** 新聞或貼文正在講急診 @type {Record<string, string[][]>} */
const HOSP_NEWS_OWN = {
  wait: [
    ['你看，電視在講急診要等很久。', '不用電視說，我坐在這裡。'],
    ['新聞叫輕症去看診所。', '…我們是不是該走了？'],
  ],
  nurse: [
    ['我們上新聞了。', '拍到什麼？', '拍到走廊，還有我沒綁好的頭髮。'],
    ['記者在門口拍。', '請他不要拍到病人的臉。'],
  ],
  office: [
    ['網路上在吵急診要等多久。', '有人罵嗎？', '有，也有人幫我們說話。'],
    ['院長叫我們看新聞。', '有空看新聞的人，不在急診。'],
  ],
};
/** 網路上正在轉消防的畫面 @type {Record<'good' | 'bad', string[][]>} */
const HOSP_NEWS_VIRAL = {
  good: [['大家都在傳消防救人那段影片。', '他們剛剛才從我們這裡離開。']],
  bad: [['網路上在罵消防那件事。', '影片只有一半，不要跟著罵。']],
};

/** 這間醫院今天的拒收與轉入 @param {string} n @param {'from' | 'to'} f */
const hospRefToday = (n, f) =>
  ((S.emsX && S.emsX.refLog) || []).some((/** @type {any} */ r) => r.day === S.day && r[f] === n);

/** 這間醫院現在符合哪些狀況 @param {number} hi @returns {string[]} */
function hospNowKinds(hi) {
  const E = hospLoad(hi),
    n = HOSP[hi].n,
    o = [];
  if (E.tier === 'psych') return o;
  if (hospVisitInfo(hi).teaToday) o.push('tea');
  if (E.edPct >= 90) o.push('full');
  if (E.resusUsed >= E.resusCap) o.push('resus');
  if (hospRefToday(n, 'from')) o.push('refFrom');
  if (hospRefToday(n, 'to')) o.push('refTo');
  if (hospvUnits(hi).here.length >= 3) o.push('queue');
  if (S.sday && (S.sday.cur || (S.sday.sched && !S.sday.sched.hide))) o.push('sday');
  return o;
}

/** 優先聊的話題：這間醫院的狀況、新聞與網路 @param {number} hi @param {string} tag @param {{ psy: boolean, crit: boolean }} o @returns {string[][]} */
function hospHotLines(hi, tag, o) {
  if (o.psy || !HOSP_NEWS_OWN[tag]) return [];
  const out = hospNowKinds(hi).flatMap((k) => HOSP_NOW_LINES[k][tag] || []);
  if (o.crit && tag !== 'wait') return out;
  for (const h of OPINION.news || []) {
    if (h.lv === 'crit' && /殉職|罹難|死亡/.test(h.text)) continue;
    if (h.hospPost || h.hospBusyPost) {
      // 點名別家的新聞，不是在講這裡
      if (!h.hosp || h.hosp === HOSP[hi].n) out.push(...HOSP_NEWS_OWN[tag]);
      continue;
    }
    const q = tag === 'wait' && talkClause(h.text);
    if (!q) continue;
    const r = HOSP_NEWS_REPLY[h.lv === 'civic' ? 'civic' : 'fire'];
    out.push(['電視說「' + q + '」。', ...r[talkHash('h' + q) % r.length]]);
  }
  const v = (OPINION.viral || [])[0];
  if (v && tag !== 'wait' && S.t >= v.t && S.t - v.t < DAY_LEN / 4)
    out.push(...HOSP_NEWS_VIRAL[v.pos ? 'good' : 'bad']);
  return out;
}

/** 分隊聊到附近醫院的狀況 @returns {string[][]} */
function stnHospLines() {
  const o = /** @type {string[][]} */ ([]);
  HOSP.forEach((H, i) => {
    const E = hospLoad(i);
    if (E.tier === 'psych' || H.n.length > 8) return;
    if (E.edPct >= 90) o.push([H.n + '急診快滿了。', '等一下送過去要排隊。'], ['送' + H.n + '的，水先喝飽。', '擔架也要借人家躺一下。']); // prettier-ignore
  });
  return o;
}

/** 給輿情看的醫院現況（world-units.js 註冊） */
function hospPublicState() {
  return HOSP.map((H, i) => {
    const E = hospLoad(i);
    return {
      n: H.n,
      tier: E.tier,
      ed: E.edPct,
      full: E.resusUsed >= E.resusCap,
      here: hospvUnits(i).here.length,
      dc: hospDocCar(i) >= 2,
      cath: (S.hospPt || []).some((/** @type {any} */ p) => p.h === i && p.d === 'cath' && p.c && S.t - p.t < 60 && p.pl.some((/** @type {any} */ x) => x[0] === 'cath')), // prettier-ignore
    };
  });
}
