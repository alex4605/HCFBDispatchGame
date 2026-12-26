// 保養股長的逐車建議：大修延役、汰換新車、報廢、轉備用車，附理由與要不要先等
// 只看車況、大修次數、出勤量、同隊同型車與費用，不改狀態、不用亂數；送廠仍由局長按（或自動排程）
'use strict';
/** 大修後能恢復的車況低於這個值就不划算：修完很快又掉回要大修的程度 */
const DEPOT_ADV_CAP = 55;
/** 建議的名稱 */
const DEPOT_ADV_N = { ovh: '大修延役', replace: '汰換新車', scrap: '報廢', rsv: '轉備用車' };

/** 開始給建議的車況：故障門檻與自動排程門檻取高的 */
function depotAdvAt() {
  return Math.max(FLEET_BREAK_AT, DEPOT_AUTO_AT[depotAutoCfg().lv]);
}

/** 照目前的出勤量，從車況 from 掉到故障門檻大約幾天 */
function depotAdvDays(u, from) {
  const days = Math.max(1, Math.min(S.day, S.day - (u.born != null ? u.born : 0)));
  const rate = FLEET_AGE + ((FLEET_WEAR[u.code] || 1.5) * (u.runs || 0)) / days;
  return Math.max(0, Math.round((from - FLEET_BREAK_AT) / rate));
}

/** 現在不方便送廠的原因；可以送時回傳空字串 */
function depotAdvHold(u, act) {
  if (u.st !== 'idle' && u.st !== 'oos') return '正在執勤，等返隊再辦';
  if (act !== 'ovh' && act !== 'replace') return '';
  if (S.money < (act === 'ovh' ? fleetOvhInfo(u).cost : fleetReplaceCost(u))) return '經費還不夠';
  if (depotRoom() <= 0) return '廠內排滿了，等有空位';
  if (!depotCanSpare(u)) return '現在送走，轄區會沒有同型車，先等別輛回來';
  return '';
}

/**
 * 一輛車的建議；車況還好就回傳 null
 * @returns {{u:any, act:'ovh'|'replace'|'scrap'|'rsv', why:string, hold:string, p:number} | null}
 */
function depotAdvice(u) {
  if (!fleetCounted(u) || rbHeld(u) || depotNeeds(u)) return null;
  const c = fleetCond(u),
    at = depotAdvAt(),
    I = fleetOvhInfo(u);
  const mates = S.units.filter(
    (x) =>
      x !== u &&
      x.si === u.si &&
      x.code === u.code &&
      fleetCounted(x) &&
      !x.rsv &&
      !depotNeeds(x) &&
      fleetCond(x) >= at,
  );
  const mk = (act, p, why) => ({ u, act, p, why, hold: depotAdvHold(u, act) });
  if (c >= at) {
    // 還能跑，但同隊同型車夠多：最舊的一輛留作備用，省保養費也省人
    if (c >= 65 || u.rsv || u.st !== 'idle' || mates.length < 2 || mates.some((x) => fleetCond(x) < c)) return null;
    if (S.units.some((x) => x.si === u.si && x.code === u.code && x.rsv && !x.gone)) return null;
    return mk(
      'rsv',
      3,
      '同隊還有 ' + mates.length + ' 輛同型車況更好。這輛留作備用，保養費省七成，別輛送修時會自動頂上。',
    );
  }
  const stop = c <= FLEET_STOP_AT ? '已經停駛。' : '';
  const p = stop ? 0 : 1;
  if (I.ok && (I.cap >= DEPOT_ADV_CAP || !I.cost)) {
    const d = depotAdvDays(u, I.cap);
    return mk(
      'ovh',
      p,
      stop +
        (u.ovh ? '大修過 ' + u.ovh + ' 次，這次能修回 ' : '還沒大修過，能修回 ') +
        I.cap +
        (d ? '，照現在的出勤量約可再跑 ' + d + ' 天' : '') +
        '。' +
        (I.cost ? '換新車要 ' + fmtMoney(fleetReplaceCost(u)) + '，先修比較划算。' : '大修由市府專款負擔。'),
    );
  }
  const done = '大修過 ' + (u.ovh || 0) + ' 次，再修最多回到 ' + Math.max(0, I.cap) + '，很快又會故障。';
  if (u.rsv === 1 || mates.length >= 2)
    return mk(
      'scrap',
      2,
      stop +
        done +
        (u.rsv === 1 ? '它本來就是備用車' : '同隊還有 ' + mates.length + ' 輛同型車撐得住') +
        '，報廢可以收回 ' +
        fmtMoney(Math.round((CODE[u.code].c || 0) * 0.05)) +
        ' 殘值，也不用再付保養費。',
    );
  return mk('replace', p, stop + done + '建議換新車，原本的改裝設備會移裝過去。');
}

/** 全市的建議：停駛的先、車況差的先 */
function depotAdviceList() {
  fleetEnsure();
  return S.units
    .map((u) => depotAdvice(u))
    .filter((a) => !!a)
    .sort((a, b) => a.p - b.p || fleetCond(a.u) - fleetCond(b.u) || a.u.id - b.u.id);
}
