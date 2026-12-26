// 海巡署南部分署：海邊案件的協力窗口（118）。協作默契、聯合演練、通報中的案件都在這裡，下面接原本的場所搶救資料
'use strict';

/** 勤務指揮中心聯絡官的話：依默契高低換口氣，每天換一句 */
const CGA_SAY = [
  // 彼此生疏
  [
    '局長您好，敝姓蔡，118 這邊的窗口。以後海邊的案子，麻煩把船名、泊位跟風向先講，我們比較好靠過去。',
    '上次有一件，我們的艇到了才知道你們的人還在船上，水已經打出去了……下次先約好誰先射水。',
    '建議先辦一次聯合演練。海上射水跟岸上射水，差很多。',
  ],
  // 還在磨合
  [
    '我們水砲打下去，煙會往碼頭那邊跑。要射之前我會先喊，你們也記得回一聲。',
    '漁船跟貨輪載得住的水差很多，漁船打沒多久就會歪，這點我們最怕。',
    '船員名冊我們可以跟船務代理要，外籍船員的名字比較難念，請多給我們一點時間。',
  ],
  // 配合順暢
  [
    '局長好！現在同仁到場都會先問一句「船上還有沒有消防的人」，默契有出來。',
    '抽水機我們艇上都有，船開始歪的時候講一聲，兩邊一起抽。',
    '印尼文的喊話卡我們印好了，也給貴局一份。',
  ],
  // 默契十足
  [
    '局長來啦！你們的人在船上，我們就只冷卻船殼；人都下來了再壓火，這套大家都會背了。',
    '艇長說跟你們搭最放心，什麼時候該停水，不用人家喊。',
    '上次那位船東還來分署道謝，說船保住了。我說要謝就兩邊都謝。',
  ],
];
const cgaTier = () => {
  const v = syncVal('cga');
  return v >= 75 ? 3 : v >= 55 ? 2 : v >= 40 ? 1 : 0;
};
const cgaHqCases = () => S.inc.filter((i) => !i.train && i.cga);
/** @param {any[]} cases */
function cgaHqSay(cases) {
  const g = cases.filter((i) => i.cga === CGA_ST.going).length;
  return g ? '你們通報的 ' + g + ' 件，巡防艇已經出港了，到場馬上回報。' : CGA_SAY[cgaTier()][S.day % 3];
}
/** @param {any} m 地標 */
function cgaHqHTML(m) {
  const cases = cgaHqCases();
  let h =
    '<div class="dh"><b>⚓ 海巡署南部分署</b></div>' +
    portraitHqBannerHTML('cga_liaison', esc(cgaHqSay(cases)), '海邊案件的窗口：勤務指揮中心（118）', { sz: 62 }) +
    '<div class="shopg">協作默契</div><div class="sec-box"><div class="kv">' +
    syncAgRow('cga') +
    '</div></div><div class="sub">默契越高，巡防艇越快到。船舶火警時，默契高的艇長會先問船上有沒有消防員，默契低的可能到了就直接對火射水，把煙熱往碼頭趕。</div>' +
    '<div class="shopg">通報中的案件</div>';
  if (!cases.length) h += '<div class="sub">目前沒有通報給海巡的案件。</div>';
  for (const i of cases) {
    const here = i.cga === CGA_ST.here;
    h +=
      '<div class="row" style="padding:3px 0"><span>' +
      esc(i.nm || KIND[i.k].n) +
      ' <span class="sub">' +
      esc(i.addr || '') +
      '</span></span><span style="white-space:nowrap"><b style="color:var(--' +
      (here ? 'grn' : 'amb') +
      ')">' +
      (here ? '已到場' : Math.ceil(i.cgaT) + ' 秒') +
      '</b> <button class="trfold" data-sel="' +
      i.id +
      '">看案件</button></span></div>';
  }
  h +=
    '<div class="shopg">分工</div><ul class="sub" style="margin:4px 0 6px;padding-left:18px;line-height:1.6">' +
    '<li>海面與港區外由海巡主導搜索，岸際和港內由消防先下水。</li>' +
    '<li>船舶火警由消防指揮。海巡在外海側警戒、調船員名冊、冷卻船殼、協助抽水。</li>' +
    '<li>對火射水要先跟現場指揮官講好：煙熱會往碼頭跑，船也可能因為水太多而沉。</li></ul>';
  return h + venueHTML(m).replace(/<div class="dh">.*?<\/div>/, '');
}

/** 聯絡官立繪：深藍海巡制服、白色大盤帽、救生衣與望遠鏡（96×96 的內容） */
const cgaPortraitArt = () =>
  '<defs><linearGradient id="hqG_cga" x1="0" y1="0" x2="0" y2="1">' +
  '<stop offset="0%" stop-color="#1c5570"/><stop offset="100%" stop-color="#0a1c2a"/></linearGradient></defs>' +
  '<rect width="96" height="96" fill="url(#hqG_cga)"/>' +
  // 背景：海面與遠方的巡防艦
  '<path d="M0 44 H96 V60 H0 Z" fill="rgba(125,179,232,.16)"/><path d="M4 50 q5 -3 10 0 t10 0 M70 54 q5 -3 10 0 t10 0" stroke="rgba(190,225,245,.4)" stroke-width="1" fill="none"/>' +
  '<path d="M66 42 L92 42 L89 47 L69 47 Z M74 42 V37 H83 V42 M78 37 V32" fill="#dfe6e8" stroke="#dfe6e8" stroke-width="0.8"/><path d="M85 42 L87 42 L86 47 L84 47 Z" fill="#c8323a"/>' +
  // 制服與救生衣
  '<path d="M15 96 L21 62 Q26 54 38 52 L58 52 Q70 54 75 62 L81 96 Z" fill="#16324a" stroke="#3a6a8a" stroke-width="0.9"/>' +
  '<path d="M39 51 L48 60 L57 51 L59 56 L48 66 L37 56 Z" fill="#f1f5f9"/><path d="M46.4 59 L49.6 59 L50.4 72 L48 75 L45.6 72 Z" fill="#0f2234"/>' +
  '<path d="M27 56 L36 53 L43 68 L43 96 L25 96 Z M69 56 L60 53 L53 68 L53 96 L71 96 Z" fill="#e8762c" stroke="#b4531a" stroke-width="0.8"/>' +
  '<path d="M26 77 H43 M53 77 H70 M26 88 H43 M53 88 H70" stroke="#f4f2ea" stroke-width="2.4"/>' +
  // 望遠鏡
  '<path d="M42 58 Q40 70 44 80 M54 58 Q56 70 52 80" stroke="#0a1018" stroke-width="1.1" fill="none"/>' +
  '<rect x="39.5" y="79" width="7.6" height="11" rx="2" fill="#10181f" stroke="#51606c" stroke-width="0.7"/><rect x="48.9" y="79" width="7.6" height="11" rx="2" fill="#10181f" stroke="#51606c" stroke-width="0.7"/><rect x="46.6" y="81" width="2.8" height="4" fill="#51606c"/>' +
  // 頭部
  '<path d="M43 45 L43 53 Q48 57 53 53 L53 45 Z" fill="#c99a78"/>' +
  '<ellipse cx="36.2" cy="38" rx="2.1" ry="3.2" fill="#d6a683"/><ellipse cx="59.8" cy="38" rx="2.1" ry="3.2" fill="#d6a683"/>' +
  '<path d="M36.6 31 H59.4 L59.4 40 Q58 48.6 48 50.6 Q38 48.6 36.6 40 Z" fill="#dfb08e"/>' +
  '<path d="M36.2 30 H38.4 L38 36 L36.4 35.4 Z M59.8 30 H57.6 L58 36 L59.6 35.4 Z" fill="#1c1c22"/>' +
  // 白色大盤帽、黑帽簷、錨形帽徽
  '<path d="M31.6 24 Q33 14.5 48 14 Q63 14.5 64.4 24 Q56 27.5 48 27.4 Q40 27.5 31.6 24 Z" fill="#f4f6f7" stroke="#b9c4ca" stroke-width="0.8"/>' +
  '<path d="M36 25.8 Q48 29 60 25.8 L60 30 Q48 32.6 36 30 Z" fill="#14202a"/><path d="M35.6 30 Q48 33 60.4 30 Q56 35.4 48 35.2 Q40 35.4 35.6 30 Z" fill="#0a1016"/>' +
  '<path d="M48 19.2 V26 M45.4 21 H50.6 M44.8 23.6 Q48 27.6 51.2 23.6" stroke="#d9a93a" stroke-width="1.2" fill="none" stroke-linecap="round"/><circle cx="48" cy="18.6" r="1.1" fill="none" stroke="#d9a93a" stroke-width="0.8"/>' +
  // 眉眼、鼻、微笑
  '<path d="M40.4 36.2 L45.2 35.9 M50.8 35.9 L55.6 36.2" stroke="#1c1c22" stroke-width="1.2" stroke-linecap="round"/>' +
  '<circle cx="43" cy="39" r="1.25" fill="#111827"/><circle cx="53" cy="39" r="1.25" fill="#111827"/><circle cx="43.4" cy="38.6" r="0.4" fill="#fff"/><circle cx="53.4" cy="38.6" r="0.4" fill="#fff"/>' +
  '<path d="M48 39.6 Q46.9 42.6 48.4 43" stroke="rgba(120,70,45,.5)" stroke-width="0.8" fill="none"/>' +
  '<path d="M44 45.4 Q48 48 52 45.4" stroke="#7c4632" stroke-width="1.2" fill="none" stroke-linecap="round"/>';
