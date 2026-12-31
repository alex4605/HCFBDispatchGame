// 警察、海巡自主輕搜救的條件：默契夠高、案件是「找人」而且不必破壞或靠專業裝備才進得去
// 戰術畫面的行動在 js/tac/scenarios/tac-partner-search.js，人物俯視圖在 tac-partner-draw.js
'use strict';

const PS_ASK = 55; // 默契到這裡，開口請他們才會幫忙找人
const PS_AUTO = 75; // 默契十足：到場就自己分區找
const PS_TWO = 90; // 再熟一點，警方會多派一組
const PS_WORK = 1.12; // 只在大地圖處理時，每個單位協助搜索的處置加速

/** 這個單位在這一案能不能協助搜索 @param {Incident} inc @param {string} ag pol 警方、cga 海巡 */
function psFits(inc, ag) {
  if (!inc || inc.train || inc.hist) return false;
  if (ag === 'cga') return !!KIND[inc.k].cga && inc.k !== 'ship';
  return KIND_SET.partnerSearch.has(inc.k);
}
/** 配合程度：0 只做外圍管制、1 開口請才幫、2 到場自己分區找 @param {Incident} inc @param {string} ag */
function psMode(inc, ag) {
  if (!psFits(inc, ag)) return 0;
  const v = syncVal(ag);
  return v >= PS_AUTO ? 2 : v >= PS_ASK ? 1 : 0;
}
/** 到場了沒 @param {Incident} inc @param {string} ag */
const psHere = (inc, ag) => (ag === 'cga' ? inc.cga === CGA_ST.here : inc.pol === POL_ST.here);
/** 默契十足的派出所接到協尋、落水案件會主動派員 @param {Incident} inc */
const psPolAuto = (inc) => psMode(inc, 'pol') === 2;
/** 大地圖上的處置加速；開了戰術畫面就看他們實際找到什麼 @param {Incident} inc */
function psWork(inc) {
  if (inc.tac) return 1;
  let m = 1;
  for (const ag of ['pol', 'cga']) if (psHere(inc, ag) && psMode(inc, ag) === 2) m *= PS_WORK;
  return m;
}
/** 局本部頁面的說明：目前默契下，搜索案件會怎麼配合 @param {string} ag */
function psNoteHTML(ag) {
  const v = syncVal(ag),
    who = ag === 'cga' ? '岸巡隊員和巡防艇' : '員警',
    what = ag === 'cga' ? '落水、岸際搜索' : '失蹤協尋、山區搜救、落水';
  return (
    '<div class="sub">搜索型案件（' +
    what +
    '）：' +
    (v >= PS_AUTO
      ? who + '到場會自己分區協助輕搜救，不必等你開口；你也可以請他們先待命。'
      : v >= PS_ASK
        ? '你開口，' + who + '就會協助找人。默契到 ' + PS_AUTO + ' 會自己動起來。'
        : '目前只' +
          (ag === 'cga' ? '在外海側搜索' : '做外圍管制') +
          '。默契到 ' +
          PS_ASK +
          ' 可以請' +
          who +
          '幫忙找人。') +
    '</div>'
  );
}
