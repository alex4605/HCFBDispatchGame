// 動物報案（捕蛇、蜂窩、動物受困）：沒有人受傷時派遣員預設轉報農業局，有人受傷才由本局出勤
// 有人受傷時，傷患由救護處置；捕蜂、捉蛇由農業局到場主辦，消防救助人員負責警戒與配合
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
  if (inc.pm.special)
    return (
      agriTag(inc) +
      '<span class="sub">有人受傷，由本局出勤：救護處置傷患，救助人員配合農業局處理' +
      agriWhat(inc) +
      '</span>'
    );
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

const AGRI_JOB = 25; // 有消防人員配合時的作業秒數
const AGRI_SOLO = 0.4; // 農業局自己做的速度倍率

/** 要處理的是什麼：蜂窩、蛇，或報案人說的動物 @param {any} inc */
function agriWhat(inc) {
  if (inc.k === 'bee') return '蜂窩';
  if (inc.k === 'snake') return '蛇';
  const said = (inc.log || []).map((/** @type {any} */ l) => (l.w === '民' ? l.s : '')).join('');
  return said.includes('猴') ? '猴子' : said.includes('狗') ? '狗' : '動物';
}

/** 有人受傷的動物案件：受理時就請農業局到場（時間用案件編號算，不消耗模擬亂數） @param {any} inc */
function agriCall(inc) {
  inc.agr = { st: 1, t: 60 + (radioHash('agri' + inc.id) % 40) };
}

/** 農業局到場、消防配合、完成；和傷患處置同時進行，互不等待 @param {any} inc @param {number} dt */
function agriStep(inc, dt) {
  const A = inc.agr;
  if (!A || A.st >= 3) return;
  const u = onScene(inc).find((x) => x.st === 'work' && !isAmb(x)),
    w = agriWhat(inc);
  if (u && A.st === 1 && !A.say) {
    A.say = 1;
    radio(inc, u.cs, '已在' + w + '周圍拉開警戒，民眾退到安全距離，等農業局人員。');
  }
  A.t -= dt * (A.st === 2 && !u ? AGRI_SOLO : 1);
  if (A.t > 0) return;
  A.st++;
  if (A.st === 2) {
    A.t = AGRI_JOB;
    radio(inc, '農業局', '農業局人員到場，由我們處理' + w + (u ? '，請消防人員協助警戒與器材。' : '。'));
    return;
  }
  const done = inc.k === 'bee' ? '蜂窩已摘除裝袋' : w === '狗' ? '狗已脫困安置' : w + '已捕捉裝籠';
  if (u) radio(inc, u.cs, '配合農業局作業完成，' + done + '，由農業局帶回。');
  else radio(inc, '農業局', done + '，由我們帶回。');
}

/** 傷患已送醫結案、農業局還沒做完：結案訊息說明由誰接手 @param {any} inc */
const agriTail = (inc) => (inc.agr && inc.agr.st < 3 ? '；' + agriWhat(inc) + '由農業局接手處理' : '');

/** 案件面板的農業局狀態 @param {any} inc */
function agriTag(inc) {
  const A = inc.agr;
  if (!A) return '';
  const s = A.st === 1 ? '農業局前往中 ' + Math.ceil(A.t) + ' 秒' : A.st === 2 ? '農業局作業中' : '農業局已處理完';
  return '<span class="tag" style="background:var(--' + (A.st === 1 ? 'amb' : 'grn') + ')">' + s + '</span>';
}

/** 動物傷人的傷勢要和報案內容一致（動物咬傷的通用描述是小腿被狗咬） @param {any} inc */
function agriWound(inc) {
  if (!inc.agr || inc.k !== 'animal') return '';
  const w = agriWhat(inc);
  return w === '猴子' ? '手臂多道抓痕滲血，手指活動正常' : w === '狗' ? '手掌咬傷持續滲血，手指活動正常' : '';
}
