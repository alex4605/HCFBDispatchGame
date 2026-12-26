// 保養廠頁面（訓練中心「保養廠」分頁）：保養股長的招呼與逐車建議、車隊車況、車輛改裝、廠房與排程
// 車輛改裝、大修延役、汰換、報廢、備用車都在這裡辦；增購車輛留在局本部災害搶救科
'use strict';
/** 保養廠子頁面：care 車況與建議、refit 車輛改裝、shop 廠房與排程 @type {'care' | 'refit' | 'shop'} */
let depotTab = 'care';

/** 開啟保養廠的指定子頁面 */
function depotOpen(tab) {
  depotTab = tab === 'refit' || tab === 'shop' ? tab : 'care';
  // 已經在保養廠頁面就只換子頁面，不重新移動地圖
  if (sel === SCHOOL_ID && TC_TAB === 'depot') {
    dirty();
    ui();
  } else tcOpen(undefined, 'depot');
}

/** 依時段問好 */
function hqGreet() {
  const h = civHourNow();
  return h >= 5 && h < 11 ? '局長早' : h >= 11 && h < 18 ? '局長午安' : '局長晚安';
}

/** 保養股長的話：依停駛、排隊、要處理的車數換句子（同一天同樣狀況固定一句，不用亂數） */
function depotChiefLine(list, D) {
  const x = lineCtx(),
    pick = (a) => a[x.day % a.length];
  const stop = list.filter((a) => fleetCond(a.u) <= FLEET_STOP_AT).length;
  const worn = list.filter((a) => a.act === 'replace' || a.act === 'scrap').length;
  if (depotTab === 'refit')
    return pick([
      '要加裝什麼先看這輛車平常出什麼勤。裝備放得下，不代表隊員拿得到。',
      '改裝會佔一個車位，車也要離隊一陣子。同一區的車，請不要同一天全部送來。',
      '同車種盡量配一樣的裝備。零件能互換，我們修得快，隊員換車也不用重新找東西。',
    ]);
  if (depotTab === 'shop' && D.q.length > 1)
    return '現在排隊 ' + D.q.length + ' 輛。我們會照送廠先後做，急的話要靠多蓋車位，不是靠催。';
  if (stop) return '有 ' + stop + ' 輛已經停駛，不能再拖了。建議寫在「車況與建議」，請從最上面看起。';
  if (x.mode === 'rescue' && list.length) return '這些車撐了很多年，弟兄們一直捨不得講。要修的、該退的，我照實寫給您。';
  if (worn) return '有 ' + worn + ' 輛修了也撐不久。我捨不得，但該讓它退休了。';
  if (D.q.length > D.bays) return '廠裡排滿了。能等的先等，剩下的我照輕重排給您看。';
  if (list.length)
    return pick([
      '有 ' + list.length + ' 輛該處理了。趁它還開得進來，比半路拖回來便宜。',
      '我看過 ' + list.length + ' 輛的保養紀錄，建議都寫在下面，您決定就好。',
      '有 ' + list.length + ' 輛要排時間。一次送太多，轄區會沒車，我們分批來。',
    ]);
  return pick([
    '今天沒有非修不可的車。隊員每天早上的車輛檢查做得很確實，請幫我謝謝他們。',
    '車隊狀況不錯。這種時候最適合做例行保養，不要等壞了才想到我們。',
    '今天廠裡比較空。想改裝哪一輛，現在送來最快。',
  ]);
}

/** 保養股長的立繪與招呼 */
function depotChiefHTML(list, D) {
  return portraitHqBannerHTML(
    'depot_chief',
    hqGreet() + '。' + esc(depotChiefLine(list, D)),
    '施工 ' + D.on.length + '/' + D.bays + '・排隊 ' + D.q.length + '・建議處理 ' + list.length + ' 輛',
    { sz: 72 },
  );
}

/** 一張建議卡 */
function depotAdvHTML(a) {
  const u = a.u;
  return (
    '<div class="flt-row adv adv-' +
    a.act +
    '"><div class="adv-h"><b class="mono">' +
    esc(u.cs) +
    '</b><i>建議' +
    DEPOT_ADV_N[a.act] +
    '</i></div><div class="sub">' +
    CODE[u.code].n +
    ' · ' +
    fleetLineHTML(u) +
    '</div><div class="adv-w">' +
    esc(a.why) +
    '</div>' +
    (a.hold ? '<div class="adv-hold">先等一下：' + esc(a.hold) + '</div>' : '') +
    '<div class="row" style="justify-content:flex-start;gap:4px;padding:4px 0 0;flex-wrap:wrap">' +
    fleetBtnHTML(u, a.hold ? '' : a.act) +
    '</div></div>'
  );
}

/** 車況與建議 */
function depotCareHTML(list) {
  let h = '<div class="shopg">保養股長的建議 <span class="sub">（' + list.length + ' 輛）</span></div>';
  if (!list.length) h += '<div class="sub">目前沒有需要大修、汰換或報廢的車。</div>';
  else {
    const A = depotAutoCfg();
    if (A.on && list.some((a) => a.act === 'ovh'))
      h +=
        '<div class="sub" style="margin-bottom:4px">自動排程開著：車況低於 ' +
        DEPOT_AUTO_AT[A.lv] +
        ' 的車會自己排大修，您也可以先送。</div>';
    h += '<div class="flt-list">' + moreList('depotAdv', list.map(depotAdvHTML), 4, '輛') + '</div>';
  }
  return h + fleetSummaryHTML(new Set(list.map((a) => a.u.id)));
}

/** 車輛改裝：改裝中心入口與等待換裝的車 */
function depotRefitHTML() {
  const wait = S.units.filter((u) => u.refitCfg && !u.gone);
  let h =
    '<div class="sub" style="margin-bottom:6px">器材櫃、車體、幫浦與車載設備都在這裡改。付款後車子送保養廠施工，完工自動返隊。</div>' +
    '<button data-garage="tpl:11" class="hqgarbtn"><span class="hqgar-t">🔧 保養廠車輛改裝中心</span><span class="hqgar-s">先選車系，再選全車系範本或單一車輛</span></button>';
  h += '<div class="shopg">依車種改裝</div><div class="dep-kinds">';
  for (const c of Object.keys(CODE)) {
    if (!vehSupports(c)) continue;
    const n = S.units.filter((u) => u.code === c && fleetCounted(u)).length;
    if (n)
      h +=
        '<button data-garage="tpl:' +
        c +
        '"><b>' +
        esc(CODE[c].n) +
        '</b><span class="sub">' +
        n +
        ' 輛</span></button>';
  }
  h += '</div>';
  if (wait.length)
    h +=
      '<div class="shopg">等待換裝（' +
      wait.length +
      '）</div><div class="sub">已付款，等車返隊、廠內有空位而且轄區留得下同型車，就會送廠：' +
      wait.map((u) => esc(u.cs)).join('、') +
      '</div>';
  return h;
}

/** 廠房與排程：車位施工、排隊名單、擴建與自動排程 */
function depotShopHTML(D) {
  let h =
    '<div class="sub">故障送修、事故大修、大修延役、例行保養與改裝施工都在這裡做，同時只能施工 ' +
    D.bays +
    ' 輛，其餘依送廠先後排隊（排隊中修理時間不會減少）。</div>';
  h += '<div class="hd mt">施工中（' + D.on.length + ' / ' + D.bays + '）</div>';
  if (!D.on.length) h += '<div class="sub">車位空著。</div>';
  for (const u of D.on)
    h +=
      '<div class="row"><b>' +
      hrEsc(u.cs) +
      '</b><span>' +
      hrEsc(u.oosReason || '') +
      '・進度 ' +
      Math.round(depotProg(u) * 100) +
      '%・約 ' +
      Math.ceil(Math.max(0, u.oosT)) +
      ' 秒</span></div>';
  h += '<div class="hd mt">排隊（' + D.q.length + '）</div>';
  if (!D.q.length) h += '<div class="sub">沒有車在等。</div>';
  D.q.forEach((u, i) => {
    h +=
      '<div class="row"><b>' +
      (i + 1) +
      '. ' +
      hrEsc(u.cs) +
      '</b><span>' +
      hrEsc(u.oosReason || '') +
      '・修理 ' +
      Math.ceil(Math.max(0, u.oosT)) +
      ' 秒</span></div>';
  });
  return tcViewHTML() + h + tcDepotExpandHTML(D) + depotAutoHTML();
}

/** 保養廠分頁 */
function tcDepotHTML() {
  const D = depotState(),
    list = depotAdviceList();
  return (
    depotChiefHTML(list, D) +
    hqSegHTML('depot', '保養廠', depotTab, [
      ['care', '車況與建議', list.length ? '(' + list.length + ')' : ''],
      ['refit', '車輛改裝', ''],
      ['shop', '廠房與排程', D.q.length ? '(排隊 ' + D.q.length + ')' : ''],
    ]) +
    (depotTab === 'refit' ? depotRefitHTML() : depotTab === 'shop' ? depotShopHTML(D) : depotCareHTML(list))
  );
}
