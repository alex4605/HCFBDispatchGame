// 戰術指揮：救護編組（91 救護車、95 大傷巴士的人員下車編成救護組）
// - 精神急症／CIT 案類：由 tac-psych.js 處理（身體評估、約束、引導等）
// - 無火煙的純醫療／大傷場（集體食物中毒、大量傷病患、人潮推擠、登山失溫）：救護組可搜尋並搬運傷患、醫療處置
// - 其他所有案件（火警、化災、水域、救助、RTF 武裝衝突…）：只能在無煙、無熱、無毒的安全區，
//   或 RTF 警方護衛下，執行先期醫療處置（care）與傷患搬運；不執行穩固、破拆、支撐、滅火等救助作業
// - 兩人暫時拆開行動見 tac-ems-mate.js
// - 救護車開始裝載傷患送醫時，該車的救護組自動移出現場小組清單（人員回車上），避免同一輛車同時在場內作業又在後送
'use strict';
const TAC_EMS_FULL = new Set(['foodpois', 'mci', 'crowd', 'hypothermia', 'mrescue', 'search']);
// 傷患多、會動員義消到場支援的救助與衝突案件（救護編組本身不看這張表，所有戰術案件都有）
const TAC_EMS_COND = new Set([
  'rtc',
  'pileup',
  'buscrash',
  'fall',
  'brawl',
  'polinj',
  'tree',
  'armedfight',
  'lonewolf',
  'terror',
  'hijack',
  'tactical',
  'hiway',
  'train',
  'transit',
  'derail',
  'forced',
  'lift',
  'kidcar',
  'machine',
  'stuck',
  'airlanding',
  'crane',
  'majorind',
  'cranehit',
  'ferryhit',
  'aprhit',
  'fieldcar',
]);
/** 救護編組的活動範圍：full 全場、cond 只在安全區；精神急症另有一套，沒有戰術現場的案件為 null @param {string} k @returns {'full'|'cond'|null} */
const tacEmsKind = (k) => (TAC_EMS_FULL.has(k) ? 'full' : TACK[k] && !tacIsCitKind(k) ? 'cond' : null);
/** 救護組以外的小組數：判斷消防人力夠不夠（編 RIT、總指揮增派）時用 @param {any} B */
const tacCombatN = (B) =>
  B.sq.reduce((/** @type {number} */ a, /** @type {any} */ q) => a + (q.ty === 'ems' ? 0 : 1), 0);
// 這件案件的 91／95 是否下車編成救護組
const tacEmsSqOn = (inc, B) => !!(B.psych || tacIsCitKind(inc.k) || tacEmsKind(inc.k));
// 救護車正在裝載或車上已有傷患：人員在車上，不編組
const tacAmbLoading = (u) => u.load > 0 || !!(u.carryP && u.carryP.length);
// 救護組是否正在作業（不能叫回來裝載）；處置完待命中的救護組可直接收隊上車
const tacEmsBusy = (q) =>
  !!q &&
  ((q.task !== 'idle' && q.task !== 'hold' && q.task !== 'emsby' && q.task !== 'station') || q.carry > 0 || q.mate) &&
  !q.down;
// 是否配發 ABS 救護岩盔（可安全進入已支撐的瓦礫邊緣執行先期醫療處置）
const tacEmsHasHelm = () => hqGearStats().ems.helmet === 'abs';
// 救護組的安全區：無煙、無熱、無化災、氧氣正常（tacSafe），且不在起火油區或未支撐瓦礫處（配戴 ABS 岩盔可進已支撐瓦礫）
const tacEmsSafe = (x) => !!x && tacSafe(x) && !(x.fuel > 0 && x.h > 0) && (!x.rub || (tacEmsHasHelm() && !!x.shore));
// 能否下令；'' 表示交給其他檢查，非空字串為拒絕原因
function tacEmsCan(B, q, k, f, c) {
  if (q.ty !== 'ems' || B.psych) return '';
  const md = tacEmsKind(B.k) || (q.sk === 'vol_ems' ? 'cond' : null);
  if (!md) return '';
  if (!/^(move|exit|care|search|rtf|emsby)$/.test(k))
    return '救護編組只執行先期醫療處置與安全區傷患搬運；穩固、破拆、支撐、滅火等救助作業請派救助組或幫浦組';
  if (k === 'rtf' && !B.rtf) return '此案件沒有 RTF 編組';
  if (f === undefined || f < 0) return '';
  if (B.rtf) {
    const z = tacRtfKnownZone(B, f, c);
    if (z === 'hot')
      return B.rtf.mode === 'fist'
        ? '拒絕：紅色熱區雙方仍在推打互毆，救護編組不得進入（待快打警力隔開壓制）'
        : '拒絕：紅色熱區仍在交火，救護編組不得進入（待警方排除威脅）';
    if (z === 'warm' && k !== 'rtf' && !q.rtfLock)
      return B.rtf.mode === 'fist'
        ? '拒絕：黃色警戒暖區仍有滋事波及風險，請先「編成 RTF」由警方戒護進入，或待警力完全控場'
        : '拒絕：黃色暖區要先「編成 RTF」由警方護衛才能進入';
  }
  const x = tacCel(B, f, c);
  if (!tacEmsSafe(x)) {
    if (x && x.rub && x.shore && !tacEmsHasHelm())
      return '拒絕：' + tacNm(B, f, c) + '為已支撐瓦礫區，須配發「ABS 救護岩盔」或由救助組先救出';
    return (
      '拒絕：' +
      tacNm(B, f, c) +
      '不是安全區（有煙、熱、化學危害或未支撐瓦礫），救護編組沒有個人防護裝備，由救助／幫浦組先處理'
    );
  }
  if (md === 'cond' && tacRoute(B, q, f, c).some((p) => !tacEmsSafe(tacCel(B, p[0], p[1]))))
    return '拒絕：前往' + tacNm(B, f, c) + '的路線經過非安全區';
  if (
    k === 'care' &&
    md === 'cond' &&
    (x.pin || 0) > 0 &&
    !B.rtf &&
    !B.sq.some((y) => y !== q && y.tf === f && y.tc === c && /stab|extr|shore/.test(y.task) && !y.down) &&
    !x.stab &&
    !x.shore
  )
    return '拒絕：受困車輛／結構尚未穩固或支撐，請先派救助組穩固／支撐，救護編組再進入醫療處置';
  return '';
}
// 救護車開始裝載：場內作業中的救護組不叫回；可以裝載時把該車的救護組移出清單
function tacEmsLoadOK(inc, B, u) {
  if (B.psych || !tacEmsKind(inc.k)) return true;
  const q = B.sq.find((y) => y.u === u.id && y.ty === 'ems');
  if (!q) return true;
  if (tacEmsBusy(q)) return false;
  B.sq.splice(B.sq.indexOf(q), 1);
  return true;
}
// 戰術 AI：救護組（只在救護組長模組或 AI 指揮時執行）
// 傷患集結處還有人等後送時，救護組留在車旁準備裝載；否則去醫療處置受困者、搬運安全區的傷患
function tacEmsAI(inc, B, free) {
  if (!free.length || B.pts.length) return;
  // 火場裡只去消防人員搜過、確認安全的空間，不自己找人
  const fire = !tacNoFire(B) && !B.out;
  const busyAt = (f, c, re) => B.sq.some((y) => y.tf === f && y.tc === c && re.test(y.task) && !y.down);
  const cs =
    B.tri || B.triTagN
      ? B.cells.slice().sort((a, b) => (b.triT ? tacTriMix(b).r * 2 + 1 : 0) - (a.triT ? tacTriMix(a).r * 2 + 1 : 0))
      : B.cells;
  for (const q of free) {
    let done = false;
    for (const x of cs) {
      if (!(x.vic > 0) || x.f < 0 || (fire && !(x.srch >= 1))) continue;
      if (x.pin > 0) {
        if (busyAt(x.f, x.c, /^care$/)) continue;
        if (tacCan(B, q, 'care', x.f, x.c) !== '') continue;
        if (tacOrder(inc, q, 'care', x.f, x.c, 1)) {
          radio(inc, q.cs, '救護編組前往' + tacNm(B, x.f, x.c) + '醫療處置受困者。');
          done = true;
          break;
        }
      } else {
        if (busyAt(x.f, x.c, /^(search|search2|carry)$/)) continue;
        if (tacCan(B, q, 'search', x.f, x.c) !== '') continue;
        if (tacOrder(inc, q, 'search', x.f, x.c, 1)) {
          radio(inc, q.cs, '救護編組前往' + tacNm(B, x.f, x.c) + '評估並搬運傷患。');
          done = true;
          break;
        }
      }
    }
    // 裡面沒有能做的事：把擔架與器材推到入口外待命，不要空著手站在車旁
    if (!done && q.task !== 'emsby' && tacEmsReadyNeed(B) && !tacEmsReadyWhy(B, q)) tacOrder(inc, q, 'emsby', -1, 0, 1);
  }
}
