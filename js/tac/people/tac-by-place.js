// 同一棟樓裡有多少無關民眾：依場所與時段決定有人的房間比例、每間幾個人與怎麼稱呼（行動在 tac-bystander.js）
'use strict';

/**
 * 各種場所：nm 稱呼；max 全棟上限；rm 有人的房間用途（省略為住家）；p 有人的比例，依序為深夜、白天、晚上；
 * sz 每間人數的累積機率（第一項是一個人）；out 一開始就已經在樓下的比例；say 特別的台詞
 * @typedef {{ nm: string, max: number, rm?: string[], p: [number, number, number], sz: number[], out?: number, say?: string }} ByPlace
 */
/** @type {Record<string, ByPlace>} */
const TAC_BY_PLACE = {
  // 平均每戶 2.3 人（內政部戶口統計）
  home: { nm: '住戶', max: 90, p: [0.9, 0.5, 0.82], sz: [0.3, 0.6, 0.8] },
  tower: { nm: '住戶', max: 120, p: [0.7, 0.5, 0.7], sz: [0.3, 0.6, 0.8] },
  ktvfire: { nm: '客人', max: 80, rm: ['ktv'], p: [0.6, 0.35, 0.8], sz: [0.05, 0.2, 0.45, 0.75], say: 'ktv' },
  hotelfire: { nm: '房客', max: 70, rm: ['guestrm'], p: [0.7, 0.35, 0.6], sz: [0.35, 0.9, 0.96], say: 'hotel' },
  cramfire: { nm: '學生', max: 80, rm: ['cramrm'], p: [0, 0.7, 0.95], sz: [0, 0, 0.1, 0.2, 0.4, 0.6, 0.8], out: 0.7, say: 'cram' }, // prettier-ignore
  officefire: { nm: '員工', max: 80, rm: ['office', 'meet'], p: [0.04, 0.75, 0.2], sz: [0.25, 0.5, 0.75], say: 'office' }, // prettier-ignore
};
/** @param {any} inc @returns {ByPlace} */
const tacByPlace = (inc) => TAC_BY_PLACE[inc.k] || (inc.k === 'skyscraper' ? TAC_BY_PLACE.tower : TAC_BY_PLACE.home);
/** 現在有人的房間比例：23 點到 6 點是深夜，8 點到 18 點是白天，其他是晚上 @param {ByPlace} P */
function tacByOcc(P) {
  const h = tacHour();
  return P.p[h >= 23 || h < 6 ? 0 : h >= 8 && h < 18 ? 1 : 2];
}
/** 這一間幾個人 @param {ByPlace} P @param {number} r 0～1 @param {boolean} unit 分戶的公寓是一家人；沒有分戶的是套房或分租，一間一到兩人 */
function tacBySize(P, r, unit) {
  if (!P.rm && !unit) return r < 0.7 ? 1 : 2;
  let n = 1;
  for (const c of P.sz) if (r >= c) n++;
  return n;
}

/** 特別場所的台詞 @type {Record<string, Record<string, string[]>>} */
const TAC_BY_SAY_AT = {
  ktv: {
    down: ['音樂停了，快走！', '包包先不要拿了！', '大家手牽好，走樓梯。'],
    out: ['我朋友去廁所還沒出來？', '剛剛完全沒聽到警報…', '我的外套還在裡面。', '大家都在嗎？數一下。'],
  },
  hotel: {
    down: ['房卡帶著，走樓梯！', '行李不要拿了。', '安全梯在走廊底。'],
    out: ['護照還在房間裡…', '隔壁房不知道有沒有醒。', '櫃台有名單嗎？', '今天晚上要住哪裡？'],
  },
  cram: {
    down: ['跟著老師走！', '不要推，一個一個來。', '書包先不要拿。'],
    out: ['老師，我們班都到了嗎？', '我要打電話給我媽。', '書包還在教室…', '是影印室燒起來嗎？'],
  },
  office: {
    down: ['走安全梯，不要搭電梯。', '電腦先不要管了。', '各組自己點一下人。'],
    out: ['機房燒起來了？', '我們組的人都下來了。', '資料有備份吧…', '今天應該不用回去上班了。'],
  },
};
