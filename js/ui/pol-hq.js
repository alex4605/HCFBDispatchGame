// 港都市政府警察局（局本部）：119 轉報 110 的對口。協作默契、CIT 熟練度、警消合辦的課堂課程都在這裡；實兵演練要到楠林的室內靶場
// 警車位置由 110 掌握，本局只收得到「已受理」與「已到場」兩種回報，所以面板不顯示警力在哪
'use strict';

/** 警消合辦的課堂課程 */
const POL_CERTS = CERTS.filter((c) => c.pol);

/** 警察局聯絡官的話：依默契高低換口氣，每天換一句 */
const POL_SAY = [
  // 彼此生疏
  [
    '局長您好，敝姓林，以後轉報的窗口是我。麻煩地址、案類、需要幾名警力一次講清楚，我們比較好派。',
    '上禮拜有一件，貴局說的「路口」跟我們系統上的路口差了兩百公尺……以後先對一下地標好嗎？',
    '公文我收到了。流程上的事，建議找一天到楠林靶場一起練一次，紙上講不太清楚。',
  ],
  // 還在磨合
  [
    '最近比較順了，不過有時候還是要回撥確認現場有沒有人持械，這點先講會快很多。',
    '同仁反映消防的無線電代號聽不太懂，我這邊做了一張對照表，也給您一份。',
    '封鎖線要拉多大，兩邊的想法還是不太一樣。找一天一起走一次現場吧。',
  ],
  // 配合順暢
  [
    '局長好！你們派遣員報案越來越清楚，我們值班的都說輕鬆很多。',
    '昨天那件交管，員警說消防車一到位置就空出來了，配合得不錯。',
    '有需要戒護的就直接轉，不用客氣。精神急症那種，我們也想早點到。',
  ],
  // 默契十足
  [
    '局長來啦，坐。現在你們一報案類，我這邊就知道要派什麼人了。',
    '我們值班台把貴局的電話設成第一個快速鍵，這種待遇連我們局長室都沒有。',
    '新進員警報到，我都先讓他們聽一段你們的轉報錄音，說這叫標準答案。',
  ],
];

/** 轉報給 110、還沒結案的案件（國道案件歸國道警察，訓練不算） */
const polHqCases = () =>
  S.inc.filter((i) => !i.train && i.pol !== POL_ST.none && !(KIND[i.k] && KIND[i.k].z === 'hiway'));

function polHqSay(cases) {
  const going = cases.filter((i) => i.pol === POL_ST.going).length;
  if (going) return '你們轉來的 ' + going + ' 件都受理了，警力已經派出去。到場我會馬上回報，位置就交給我們掌握。';
  const v = syncVal('pol');
  return POL_SAY[v >= 75 ? 3 : v >= 55 ? 2 : v >= 40 ? 1 : 0][S.day % 3];
}

/** 警方 CIT 熟練度一列：順便列出一般精神急症案件裡員警的表現 */
function citRowHTML() {
  const v = citVal(),
    o = citOdds(0.2, 0.2);
  return syncRow(
    { n: '員警 CIT 熟練度', who: '' },
    syncTag(v >= 50 ? 'var(--grn)' : v >= 30 ? 'var(--fg)' : 'var(--amb)', Math.round(v) + ' ' + citTier(v)) +
      '精神急症現場約 ' +
      Math.round(o.de * 100) +
      '% 會主動降階、' +
      Math.round(o.esc * 100) +
      '% 會不小心升階',
  );
}

function polHqHTML() {
  const cases = polHqCases();
  let h =
    '<div class="dh"><b>👮 港都市政府警察局（局本部）</b></div>' +
    portraitHqBannerHTML('pol_liaison', esc(polHqSay(cases)), '119 轉報 110 的窗口：勤務指揮中心', { sz: 62 });

  h +=
    '<div class="shopg">協作默契</div><div class="sec-box"><div class="kv">' +
    syncAgRow('pol', '') +
    citRowHTML() +
    '</div></div>';
  h +=
    '<div class="sub">默契靠聯合出勤與演練累積，久沒合作會慢慢生疏。默契越高，轉報後不用再來回確認，警方到場越快。CIT 辦得多，員警到精神急症現場會主動降階；幾乎沒辦過，就算是好意也容易講錯話，不小心讓對方更激動。</div>';

  h += psNoteHTML('pol');

  h += '<div class="shopg">轉報中的案件</div>';
  if (!cases.length) h += '<div class="sub">目前沒有轉報給 110 的案件。</div>';
  for (const i of cases) {
    const here = i.pol === POL_ST.here;
    h +=
      '<div class="row" style="padding:3px 0"><span>' +
      esc(i.nm || KIND[i.k].n) +
      ' <span class="sub">' +
      esc(i.addr || '') +
      '</span></span><span style="white-space:nowrap"><b style="color:' +
      (here ? 'var(--grn)' : 'var(--amb)') +
      '">' +
      (here ? '已到場' : '已受理') +
      '</b> <button class="trfold" data-sel="' +
      i.id +
      '">看案件</button></span></div>';
  }
  h += '<div class="sub">警車位置由 110 掌握，本局只收得到受理與到場回報。</div>';

  h +=
    '<div class="shopg">警消合辦課程（課堂）</div><div class="sub" style="margin-bottom:4px">一天的課堂概論，由雙方講師一起上，一般隊員都能報名。開辦後依目標比例每日送訓，名額與消防學校合計。</div><div class="crt-cell">' +
    POL_CERTS.map(certNodeHTML).join('') +
    '</div>';
  const sel = POL_CERTS.find((c) => c.id === CERT_SEL);
  h += sel ? certDetailHTML(sel) : '<div class="sub">點選課程看內容、開辦與送訓目標。</div>';

  h +=
    '<div class="shopg">RTF 與 CIT 聯合演練（實兵）</div><div class="sub">要到楠林警察局訓練中心的室內靶場辦，和課堂課程分開。</div>' +
    '<button data-gopoltc="1" style="margin-top:4px">🛡️ 前往楠林室內靶場</button>';
  return h;
}
