// 海巡署南部分署：海邊案件的協力窗口（118）。協作默契、水域聯合演練、通報中的案件都在這裡，下面接原本的場所搶救資料
'use strict';

/** 勤務指揮中心聯絡官的話：依默契高低換口氣，每天換一句 */
const CGA_SAY = [
  // 彼此生疏
  [
    '局長您好，敝姓蔡，118 這邊的窗口。以後海邊的案子，麻煩把船名、泊位跟風向先講，我們比較好靠過去。',
    '上次有一件，我們的艇到了才知道你們的人還在船上，水已經打出去了……下次先約好誰先射水。',
    '建議先辦一次水域聯合演練。海上射水跟岸上射水，差很多。',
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
    '</div></div><div class="sub">默契越高，巡防艇越快到。船舶火警時，默契高的艇長會先問船上有沒有消防員，默契低的可能到了就直接對火射水，把煙熱往碼頭趕。岸邊的建築失火，默契夠的看到煙會主動出港。</div>' +
    psNoteHTML('cga') +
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
      (here ? '已到場' : Math.ceil(i.cgaT || 0) + ' 秒') +
      '</b> <button class="trfold" data-sel="' +
      i.id +
      '">看案件</button></span></div>';
  }
  h +=
    '<div class="shopg">分工</div><ul class="sub" style="margin:4px 0 6px;padding-left:18px;line-height:1.6">' +
    '<li>海面與港區外由海巡主導搜索，岸際和港內由消防先下水。</li>' +
    '<li>岸邊的建築火警，巡防艇可以從海上冷卻外牆或對火射水，怎麼射由現場指揮官協調。</li>' +
    '<li>船舶火警由消防指揮。海巡在外海側警戒、調船員名冊、冷卻船殼、協助抽水。</li>' +
    '<li>對火射水要先跟現場指揮官講好：煙熱會往碼頭跑，船也可能因為水太多而沉。</li></ul>';
  return h + venueHTML(m).replace(/<div class="dh">.*?<\/div>/, '');
}
