// 動物報案（捕蛇、蜂窩、動物受困）：沒有人受傷時派遣員預設轉報農業局，有人受傷才由本局出勤
// 沒受傷的案件留一段時間給指揮官改由本局處理：按「留下由本局出勤」或直接派車都算
'use strict';

const REFER_T = 35; // 受理後多少秒自動轉出（要長過報案對話）

/** 派遣員會不會把這件轉出去 @param {any} inc */
function referDue(inc) {
  return !!(
    KIND[inc.k].refer &&
    !inc.pm.special &&
    !inc.pm.keep &&
    !inc.defl &&
    !inc.train &&
    !inc.sd &&
    !S.units.some((u) => u.inc === inc.id)
  );
}

/** 還有幾秒轉出 @param {any} inc */
const referLeft = (inc) => Math.max(0, REFER_T - (S.t - inc.t0));

/** 不派車、由勤指中心結案 @param {any} inc @param {number} g 評鑑增減 */
function incCloseByDesk(inc, g) {
  statsRecord(inc, 1, g);
  release(inc, 0);
  S.inc.splice(S.inc.indexOf(inc), 1);
  if (sel === inc.id) sel = null;
}

/** 轉報其他機關並結案 @param {any} inc @param {boolean} [auto] 派遣員依慣例轉出：評鑑加得少 */
function referOut(inc, auto) {
  const d = KIND[inc.k];
  const g = repGain(auto ? 0.3 : 0.8, '轉報他機關', inc);
  inc.defl = 1;
  S.score += auto ? 10 : 30;
  S.solved++;
  msg = '已轉報' + d.defl + '受理：' + d.n + ' ' + inc.addr + '（評鑑 +' + g.toFixed(1) + '）';
  pubOnRefer(d.refer ? 'animal' : 'nonemg');
  incCloseByDesk(inc, g);
}

/** 每次更新：時間到就轉出；回傳 true 表示已結案 @param {any} inc */
function referStep(inc) {
  if (!KIND[inc.k].refer || referLeft(inc) > 0 || !referDue(inc)) return false;
  referOut(inc, true);
  return true;
}

/** 案件面板的轉報按鈕與說明 @param {any} inc */
function referHTML(inc) {
  const d = KIND[inc.k];
  if (!d.defl || inc.defl || inc.train) return '';
  const btn = '<button data-defl="1">轉報' + d.defl + '</button>';
  if (!d.refer) return btn;
  if (inc.pm.special) return '<span class="sub">有人受傷，由本局出勤</span>';
  if (!referDue(inc)) return btn;
  return (
    btn +
    '<button data-keep="1">留下由本局出勤</button><span class="sub">沒有人受傷，派遣員 ' +
    Math.ceil(referLeft(inc)) +
    ' 秒後轉報' +
    d.defl +
    '</span>'
  );
}
