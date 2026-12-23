// 醫師交班後的短評：依這位病人的病情、到場快慢、處置評等、有沒有改送挑一段；回到隊上，組員會再聊起
// 純畫面：要不要評、評哪一句由案件編號雜湊決定；只存在記憶體，不進存檔、不用模擬亂數
'use strict';

/** 醫師先講，救護員回；一段 1～3 句。依情境分類 @type {Record<string, string[][]>} */
const HOSP_REVIEW = {
  // 危急個案，處置評等良好以上
  good: [
    ['你們做得很好。', '謝謝醫師。'],
    ['處置都做在前面了，漂亮。', '路上一直怕來不及。', '來得及，剛剛好。'],
    ['這個時間送到，後面就好做事了。', '辛苦你們接手。'],
    ['交班講得很清楚，我一個問題都沒有。', '回去練很久了。'],
    ['換我們來，你們先去喝口水。', '好，拜託了。'],
    ['下次還是你們來，我比較放心。', '希望下次不用見面。'],
  ],
  // 危急個案，中規中矩
  crit: [
    ['好，後面交給我們。', '麻煩醫師了。'],
    ['剛剛的時間點再跟我說一次，我記一下。', '到場、給氧、上車，都寫在這。'],
    ['家屬在外面嗎？我等一下出去說明。', '在，太太跟兒子。'],
    ['這位不輕，還好你們沒有在現場拖。', '一看臉色不對就走了。'],
  ],
  // 危急個案，處置有缺失
  poor: [
    ['這位的處置順序，下次我們一起討論一下。', '好，我回去整理。'],
    ['紀錄表這一段空白，補一下再給我。', '抱歉，我馬上補。'],
    ['不是要罵你們，下次早一點打電話給我。', '知道了，謝謝醫師。'],
    ['先通知，我這邊就能先準備。記得喔。', '記住了。'],
  ],
  // 到場比目標晚，病情又重
  lateCrit: [
    ['再晚十分鐘就難說了。', '…路上真的塞。', '我知道，到了就好。'],
    ['這位拖得有點久，怎麼了？', '附近的車都出去了，我們從隔壁區來。'],
    ['先不講時間，人到了我們就拚。', '麻煩醫師了。'],
  ],
  // 恢復心跳
  rosc: [
    ['有心跳！你們把他帶回來了。', '現場那位路人也壓得很好。', '那他也要記一功。'],
    ['做得很好，這位有機會自己走出去。', '那我下禮拜來看他。'],
    ['壓胸沒有斷，看得出來。', '三個人輪流，手現在還在抖。'],
  ],
  // 沒有恢復心跳：不評論、不開玩笑
  ohca: [
    ['你們該做的都做了，接下來交給我們。', '…好，謝謝。'],
    ['時間記得很完整，辛苦了。', '家屬在後面那台車。'],
    ['先去洗把臉，這邊有我們。', '…嗯。'],
  ],
  cath: [
    ['心電圖先傳過來，幫我們省了十分鐘。', '太好了。'],
    ['心導管室已經開了，你們時間抓得很準。', '看到圖形就趕快打了。'],
    ['胸痛有做心電圖，這個習慣很好。', '學長盯很緊。'],
  ],
  stroke: [
    ['還在黃金時間內，漂亮。', '家屬說一發現就打電話。'],
    ['發作時間問得很清楚，我們直接推斷層。', '太太看著時鐘說的。'],
    ['中風就是跟時間賽跑，你們跑贏了。', '是家屬先跑的。'],
  ],
  trauma: [
    ['止血做得很紮實，我先不拆。', '綁的時候他一直罵我。', '會罵人就好。'],
    ['固定得很好，斷層可以直接上。', '路上每個坑都繞開了。'],
    ['刀房開好了，你們這通電話打得值得。', '那就交給醫師了。'],
  ],
  burn: [
    ['有先沖水，這個很重要。', '在現場就沖了。', '難怪深度比我想的淺。'],
    ['呼吸道看過了嗎？', '看過，鼻毛沒焦、聲音正常。', '很好，我再看一次。'],
  ],
  ob: [
    ['媽媽跟寶寶都還好，你們可以呼吸了。', '…原來我剛剛沒在呼吸。'],
    ['差一點就在車上生了吧？', '差一個紅燈。'],
  ],
  tox: [
    ['藥袋有一起帶來，幫大忙了。', '垃圾桶也翻過了。'],
    ['吃了什麼、幾點吃的，寫得很清楚。', '室友幫忙回想的。'],
  ],
  // 輕症外傷
  cut: [
    ['你這個再晚一點到，傷口大概就要癒合了。', '醫師，他堅持要坐救護車。'],
    ['這個傷口，我看了三次才找到。', '在這裡，左邊一點。', '喔，看到了。'],
    ['包得比傷口大十倍。', '他說看到血會暈。'],
    ['包紮很漂亮，我都捨不得拆。', '拆了我再幫你包一次。'],
    ['好，縫兩針，順便補一劑破傷風。', '他剛剛最怕的就是針。'],
    ['腳還能打拍子，應該沒斷。', '他沿路都在哼歌。'],
  ],
  // 輕症內科
  mild: [
    ['這位…隔壁診所應該還開著。', '我有講，他說急診比較快。', '他等一下就知道了。'],
    ['看起來比我還有精神。', '醫師你該睡了。'],
    ['血壓比我好看。', '那要不要換你躺？'],
    ['沒什麼大礙，不過送來看看是對的。', '好，那我們放心了。'],
    ['藥都有帶來，很好，省我半小時。', '阿嬤自己裝一整袋的。'],
    ['症狀從三個月前開始，今天叫救護車？', '他說今天有空。'],
  ],
  // 輕症，而且到場比目標晚
  late: [
    ['等你們等到燒都退了。', '那算我們治好的嗎？', '算，寫你名字。'],
    ['路上塞車喔？', '繞了半個港都。'],
    ['病人說他在現場又睡了一覺。', '…我們真的有趕。'],
  ],
  // 被別家拒收後改送過來
  redir: [
    ['繞一圈才到我這，辛苦了。', '病人還安慰我們。'],
    ['那邊又滿了？', '走廊都是床。', '好，我這邊擠一床。'],
  ],
  // 一次送來好幾位
  many: [
    ['一次來這麼多，檢傷卡有掛，幫大忙了。', '後面還有一台。'],
    ['順序排得對，最急的先進來了。', '現場先分好的。'],
  ],
  psy: [
    ['他願意自己走進來，你們沿路聊得很好。', '聊了一路釣魚。'],
    ['沒有用約束帶？厲害。', '他說只要不關警笛就好。'],
    ['慢慢來，不急，這裡很安靜。', '好，我陪他坐一下。'],
  ],
  // 誰都適用的
  any: [
    ['字有進步，這次我看得懂七成。', '另外三成是我學長寫的。'],
    ['今天第幾趟了？', '不要問，一問就會再響。'],
    ['床單等一下拿新的，那疊隨便拿。', '謝謝醫師！'],
    ['又是你們，今天住這裡喔？', '我們也想回家。'],
    ['交班一分鐘講完，我喜歡。', '下一趟在叫了。'],
  ],
};

/** 回隊後聊起醫師的短評；{h} 醫院 @type {Record<string, string[][]>} */
const HOSP_REVIEW_TALK = {
  up: [
    ['{h}的醫師剛剛誇我們。', '他還會誇人？', '我也嚇一跳。'],
    ['醫師說做得很好耶。', '那今天飲料你請。', '為什麼是我請！'],
    ['剛剛交班醫師一直點頭。', '他是不是在打瞌睡？', '他說「漂亮」！'],
  ],
  fun: [
    ['醫師說傷口快癒合了才送到。', '他沒說錯啊。'],
    ['剛剛又被急診醫師虧了。', '這次虧什麼？', '說他血壓比我好看。'],
    ['{h}那個醫師很會冷幽默。', '他是認真的吧。'],
  ],
  low: [
    ['醫師說下次早一點打電話。', '好，我把號碼貼在車上。'],
    ['剛剛那趟，醫師想找我們討論。', '是好事，去聽聽看。'],
  ],
  hush: [
    ['醫師叫我們先去洗把臉。', '…去吧，車我來整理。'],
    ['{h}的人說，我們該做的都做了。', '嗯，我也這樣想。'],
  ],
};
/** 各情境回隊後的語氣 @type {Record<string, 'up' | 'fun' | 'low' | 'hush'>} */
const HOSP_REVIEW_MOOD = { good: 'up', rosc: 'up', cath: 'up', stroke: 'up', trauma: 'up', burn: 'up', many: 'up', poor: 'low', lateCrit: 'low', ohca: 'hush', cut: 'fun', mild: 'fun', late: 'fun' }; // prettier-ignore

/** 離開現場時記下這位病人是哪一件案子的 @type {WeakMap<object, any>} */
const HOSP_BRIEF = new WeakMap();
/** 這一趟醫師的短評；以病人清單為鍵 @type {WeakMap<object, { k: string, l: string[] }>} */
const HOSP_REV = new WeakMap(),
  HOSP_REV_CALL = new WeakMap();
/** 各分隊最近一次被講評 @type {WeakMap<object, Record<number, any>>} */
const HOSP_REV_MEM = new WeakMap();

/** 這趟屬於哪些情境；空陣列表示不評 @param {any} u @param {any} inc @param {string} tier @returns {string[]} */
function hospReviewKinds(u, inc, tier) {
  const p = u.hpt.find((/** @type {any} */ x) => x.c) || u.hpt[0],
    late = inc.tArr > 0 && inc.tArr - inc.t0 > KPI_T,
    r = emsFuRec(inc.id);
  if (p.d === 'ohca') return ['ohca'];
  if (tier === 'psych' || p.d === 'psy') return ['psy'];
  if (p.d === 'rosc') return ['rosc'];
  if (p.c) {
    if (r && (r.grade === 'def' || r.grade === 'liab' || r.err)) return ['poor'];
    if (late) return ['lateCrit'];
    const o = [r && (r.grade === 'exc' || r.grade === 'good') ? 'good' : 'crit'];
    const d = p.d || (p.z ? 'trauma' : '');
    if (HOSP_REVIEW[d]) o.push(d, d);
    if (u.hTo != null) o.push('redir');
    if (u.hpt.length > 1) o.push('many');
    return o;
  }
  const o = [p.z ? 'cut' : 'mild', p.z ? 'cut' : 'mild', 'any'];
  if (late) o.push('late', 'late');
  if (u.hTo != null) o.push('redir', 'redir');
  return o;
}

/** 到院時決定醫師這次講不講、講哪一段（由 emsHandoverWait 呼叫） @param {any} u @param {number} hi */
function hospReviewMark(u, hi) {
  const inc = u.hpt && u.hpt.length && HOSP_BRIEF.get(u.hpt),
    H = HOSP[hi];
  if (!inc || inc.train || !H) return;
  const h = talkHash('rev' + inc.id + '|' + u.id),
    ks = hospReviewKinds(u, inc, emocHospMeta(hi, H.n).tier),
    k = ks[(h >>> 4) % ks.length];
  // 一般的約一半會講；救回心跳與心跳沒回來的多半會講
  if (h % 100 >= (k === 'rosc' || k === 'ohca' ? 85 : 55)) return;
  HOSP_REV.set(u.hpt, { k, l: HOSP_REVIEW[k][(h >>> 9) % HOSP_REVIEW[k].length] });
  if (u.si == null || !HOSP_REVIEW_MOOD[k]) return;
  let M = HOSP_REV_MEM.get(S);
  if (!M) HOSP_REV_MEM.set(S, (M = {}));
  M[u.si] = { t: S.t, u: u.id, m: HOSP_REVIEW_MOOD[k], h: H.n };
}

/** 回到隊上之後三小時內會聊的 @param {number} si @returns {string[][]} */
function hospReviewTalk(si) {
  const M = HOSP_REV_MEM.get(S),
    e = M && M[si];
  if (!e || S.t < e.t || S.t - e.t > STN_MEM_HOT * DAY_LEN) return [];
  const u = findUnit(e.u);
  return u && u.st === 'idle' ? talkFill(HOSP_REVIEW_TALK[e.m], e) : [];
}

/**
 * 畫面上的短評：病人過床後醫師開口，救護員邊走邊回；人已經回車上時從車子那邊回話
 * @param {any} G @param {any} c 這一組 { u, a, s, p } @param {any} w hospCrew 的結果 @param {any} L @param {any} Q @param {number} hi @param {number} t
 * @returns {{ x: number, y: number, s: string, a: number } | null}
 */
function hospReviewNow(G, c, w, L, Q, hi, t) {
  const v = c.u.hpt && HOSP_REV.get(c.u.hpt),
    k = c.s.k;
  if (!v || !['doc', 'sign', 'end', 'clean'].includes(k) || (k === 'doc' && c.s.p < 0.75)) return null;
  // 已經在清消才點開畫面：錯過就不補講
  if (k === 'clean' && !HOSP_REV_CALL.has(c.u.hpt)) return null;
  const b = hospCallNow(c.u.hpt, t, v.l, HOSP_REV_CALL);
  if (!b) return null;
  const at = hospWayBed(hospBedFor(c.u, Math.max(0, c.a.bay), Q), L)[0],
    doc = [at[0] + 0.9, at[1] - 0.4],
    man = w && w.man[0] ? [w.man[0].x, w.man[0].y] : [c.p.x, c.p.y];
  G.staff(doc[0], doc[1], Math.PI, 'doc', hi, { clip: 1 });
  const q = b.i % 2 ? man : doc;
  return { x: G.X(q[0]), y: G.Y(q[1]), s: b.s, a: b.a };
}
