// 港都市政府衛生局：精神急症與自殺危機案件的協力單位（CIT 警消衛）。協作默契、CIT 聯合概論、會同中的案件都在這裡
// 醫囑審查的「保守度」是另一回事（ems-doh.js），這裡只放入口
'use strict';

/** 心理衛生科窗口的話：依默契高低換口氣，每天換一句 */
const DOH_SAY = [
  // 彼此生疏
  [
    '局長您好，敝姓許，心理衛生科。以後要我們會同，麻煩先給個案的姓名跟住址，我才調得到紀錄。',
    '上次到現場，我站在門外十分鐘，不知道可不可以進去。下次請你們的人喊我一聲。',
    'CIT 聯合概論我們有三位講師，教室借得到。局長要不要先開一班？',
  ],
  // 還在磨合
  [
    '有些個案我們追了好幾年，知道講到哪件事會激動。到場前先打給我，我跟隊員說。',
    '強制送醫的要件，兩邊的說法還是不太一樣。我整理了一張表，您看看。',
    '家屬最怕的是很多人一起講話。我們跟警察局也在談，現場一個人開口就好。',
  ],
  // 配合順暢
  [
    '現在隊員都會先問我「他喜歡人家怎麼叫他」。這一句很有用。',
    '上週那位阿姨自己走上救護車的，沒有人碰她。我回來寫紀錄，寫得很開心。',
    '後續追蹤的名單我每週會給你們一份，常打 119 的那幾位，我們先去看。',
  ],
  // 默契十足
  [
    '局長來啦，喝茶。我們新人現在的第一堂課，就是跟你們的救護車出去一天。',
    '警察、消防跟我們站哪裡，現在都不用講了，門一開大家自己就位。',
    '有個案寄卡片來，寫「謝謝那天沒有人大聲」。我影印三份，三個局各一份。',
  ],
];
/** 會同中的案件 */
const dohHqCases = () => S.inc.filter((i) => !i.train && i.pol !== POL_ST.none && citDohCase(i));

function dohHqSay(cases) {
  const g = cases.filter((i) => i.pol === POL_ST.going).length;
  if (g) return '你們通報的 ' + g + ' 件，同仁跟警方一起出發了。個案紀錄我正在調。';
  const v = syncVal('doh');
  return DOH_SAY[v >= 75 ? 3 : v >= 55 ? 2 : v >= 40 ? 1 : 0][S.day % 3];
}

function dohHqHTML() {
  const cases = dohHqCases(),
    c = CERT_BY.cit;
  let h =
    '<div class="dh"><b>⚕ 港都市政府衛生局</b></div>' +
    portraitHqBannerHTML('doh_liaison', esc(dohHqSay(cases)), '精神急症與自殺危機的窗口：心理衛生科', { sz: 62 }) +
    '<div class="shopg">協作默契</div><div class="sec-box"><div class="kv">' +
    syncAgRow('doh') +
    '</div></div><div class="sub">默契靠一起出勤、CIT 聯合概論與 CIT 聯合演練累積，7 天沒合作會慢慢生疏。默契越高，衛生局越常派得出人會同，到場後評估越快、越能安撫當事人。</div>' +
    '<div class="shopg">會同中的案件</div>';
  if (!cases.length) h += '<div class="sub">目前沒有需要衛生局會同的案件。</div>';
  for (const i of cases) {
    const here = i.pol === POL_ST.here;
    h +=
      '<div class="row" style="padding:3px 0"><span>' +
      esc(i.nm || KIND[i.k].n) +
      ' <span class="sub">' +
      esc(i.addr || '') +
      '</span></span><span style="white-space:nowrap"><b style="color:var(--' +
      (here ? 'grn' : 'amb') +
      ')">' +
      (here ? '警方已到場' : '隨警方前往') +
      '</b> <button class="trfold" data-sel="' +
      i.id +
      '">看案件</button></span></div>';
  }
  return (
    h +
    '<div class="shopg">CIT 聯合演練（實兵）</div><div class="sub">在楠林警察局訓練中心的室內靶場辦，衛生局也會派人參加。</div>' +
    '<button data-gopoltc="1" style="margin-top:4px">🛡️ 前往楠林室內靶場</button>' +
    '<div class="shopg">預立醫囑審查</div><div class="sub">審查看的是保守度（目前 ' +
    Math.round(emsDohEnsure().c) +
    '），和協作默契分開計算，在緊急救護科處理。</div>' +
    '<div class="shopg">合作訓練：CIT 聯合概論（課堂）</div><div class="sub" style="margin-bottom:4px">衛生局、警察局與本局的講師一起上，一般隊員都能報名。有人結訓的日子，衛生局默契與警方的 CIT 熟練度都會提升。</div>' +
    certDetailHTML(c)
  );
}

/** 衛生局俯視圖：長條辦公樓、疫苗冷鏈車與公務車 */
function dohArt(s, W, H, m, g) {
  s.R(0, 0, W + 0.1, H + 0.1, '#474a48');
  s.R(0.05, 0.05, W - 0.1, H - 0.1, '#555856');
  siteBlock(s, 0.1, 0.08, 1.24, 0.5, '#8fa39c', 211);
  s.B(0.44, 0.13, 0.56, 0.38, '#2f7f76');
  s.R(0.47, 0.16, 0.5, 0.32, '#3a968b');
  // 屋頂的十字標誌
  s.O(0.72, 0.32, 0.13, 0.13, '#eef7f4');
  s.R(0.69, 0.23, 0.06, 0.18, '#0f766e');
  s.R(0.63, 0.29, 0.18, 0.06, '#0f766e');
  for (let i = 0; i < 3; i++) s.R(1.08, 0.15 + i * 0.12, 0.2, 0.08, '#27496d'); // 太陽能板
  // 門廊與招牌
  s.B(0.5, 0.58, 0.44, 0.1, '#dfe8e4');
  s.R(0.5, 0.58, 0.44, 0.025, '#0f766e');
  siteText(g, 0.72, 0.645, 0, '衛生局', 0.055, '#0a4a46');
  // 右側：公務車位與疫苗冷鏈車
  s.R(1.42, 0.08, 0.5, H - 0.16, '#3a3d3f');
  for (let i = 0; i < 4; i++) s.R(1.5, 0.12 + i * 0.2, 0.36, 0.008, 'rgba(235,232,215,.45)');
  for (let i = 0; i < 4; i++) artCiv(g, 1.68, 0.22 + i * 0.2, Math.PI, i === 1 ? 'van' : 'sedan', 3 + i * 5);
  // 前庭：花台與洽公機車
  s.R(0.1, 0.78, 0.34, 0.14, '#3d5a34');
  s.R(1.0, 0.78, 0.34, 0.14, '#3d5a34');
  for (const x of [0.17, 0.28, 0.38, 1.08, 1.18, 1.28]) s.T(x, 0.85, 0.05);
  for (let i = 0; i < 6; i++) artCiv(g, 0.54 + i * 0.07, 0.85, -Math.PI / 2, 'scoot', 40 + i);
}
