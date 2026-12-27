// 衛生局保守度：醫囑開放的外部審查。出現處置缺失或國賠就升高，之後一段時間平安無事才逐日下降
// - 每個醫囑依層級、失誤嚴重度、建置規模與是否須醫師在場，有一個「審查門檻」；保守度高於門檻時衛生局不核准
// - 和衛生局合作（一起出勤、CIT 課堂與演練）也會下降，但很緩慢，每天有上限
// - 國賠時，出事的醫囑會被降回線上醫療指導，或暫停數日
'use strict';

const EMS_DOH_START = 60;
/** 線上醫療指導升級為預立醫囑：須累積的執行件數；案件太少時改以列管天數＋情境演練代替 */
const EMS_PRAC_N = 3;
const EMS_PRAC_D = 14;
/** 預立醫囑升級（免逐案請示）比核定線上醫療指導嚴格多少 */
const EMS_DOH_LV2 = 5;

/** 和衛生局合作各降多少保守度：op 會同出勤、cls 有人從 CIT 聯合概論結訓、drill CIT 聯合演練；cap 每天合計上限 */
const EMS_DOH_COOP = { op: 0.1, cls: 0.1, drill: 0.3, cap: 0.3 };

/** 逐案審查：每核定一項新醫囑，衛生局要審幾日才收下一件（依層級；保守時多 1 日） */
const EMS_DOH_REV = [0, 0.5, 1, 2, 3, 3, 4, 5];

function emsDohEnsure() {
  if (!S.doh || typeof S.doh !== 'object') S.doh = { c: EMS_DOH_START, susp: {}, log: [], bad: 0 };
  if (!S.doh.susp) S.doh.susp = {};
  if (!Array.isArray(S.doh.log)) S.doh.log = [];
  return S.doh;
}

/** 本醫囑的衛生局審查門檻（保守度低於等於此值才核准） @param {string} id */
function emsDohGate(id) {
  const n = emsProtoNode(id);
  if (!n || n.defaultUnlocked || n.col === 0) return 100;
  const rk = emsNodeRisk(id),
    sev = rk ? rk.sev : 0;
  const big = n.px && n.px.sys >= 500 ? 6 : 0;
  const md = n.md || n.msu || n.mdFirst ? 4 : 0;
  // 第二級管制藥品（Fentanyl）審查較嚴
  const ctl = n.ctl === 2 ? 8 : 0;
  return Math.max(15, Math.min(100, 100 - 7 * n.col - 4 * sev - big - md - ctl));
}

/** 衛生局是否核准：lv 為要核定的層次（1 線上醫療指導／單階段、2 升級預立醫囑） */
function emsDohOk(id, lv) {
  return emsDohEnsure().c <= emsDohGate(id) - (lv >= 2 ? EMS_DOH_LV2 : 0);
}

/** 重新開始累積執行件數（首次核定，或國賠後退回） @param {string} id 節點 */
function emsPracReset(id) {
  const P = emsProtoEnsure();
  P.prac = P.prac || {};
  P.prac[id] = { n: 0, d: S.day || 1 };
}

/** 結案時累積：本案執行過、仍在第一階段的醫囑各加一件 @param {string[]} ids */
function emsPracAdd(ids) {
  for (const id of new Set(ids.map((x) => (emsProtoNode(x) || { id: '' }).id))) {
    if (!id || emsProtoLv(id) !== 1) continue;
    const P = emsProtoEnsure();
    if (!P.prac || !P.prac[id]) emsPracReset(id);
    if (P.prac) P.prac[id].n++;
  }
}

/** 升級為預立醫囑還差多少：n 件數、d 天數，任一項為 0 就能送審 @param {string} id 節點 */
function emsPracLeft(id) {
  const P = emsProtoEnsure();
  // 舊存檔沒有紀錄：從現在開始算
  if (!P.prac || !P.prac[id]) return { n: EMS_PRAC_N, d: EMS_PRAC_D };
  const r = P.prac[id];
  return { n: Math.max(0, EMS_PRAC_N - r.n), d: Math.max(0, EMS_PRAC_D - ((S.day || 1) - r.d)) };
}

/** 尚不能升級的說明 @param {{ n: number, d: number }} k */
function emsPracWhy(k) {
  return '還要再執行 ' + k.n + ' 件，或以情境演練補足（再 ' + k.d + ' 日），衛生局才受理升級';
}

/** 上一件審查還剩幾日（0 表示可送件） */
function emsDohRevLeft() {
  const D = emsDohEnsure();
  return Math.max(0, Math.ceil((D.next || 0) - (S.day || 1)));
}

/** 新醫囑核定後排入審查期 @param {string} id */
function emsDohRevAdd(id) {
  const n = emsProtoNode(id);
  if (!n || n.col === 0) return;
  const D = emsDohEnsure();
  const days = (EMS_DOH_REV[n.col] || 0) + (D.c >= 55 ? 1 : 0);
  D.next = Math.max(D.next || 0, S.day || 1) + days;
}

/** 審查中的說明 @param {number} left */
function emsDohRevWhy(left) {
  return '衛生局仍在審查上一項醫囑，約 ' + left + ' 日後才能再送件（每項新醫囑都要逐案審查，層級越高審越久）';
}

/** 醫囑是否暫停中 @param {string} id */
function emsDohSusp(id) {
  const n = emsProtoNode(id);
  const d = n && S.doh && S.doh.susp ? S.doh.susp[n.id] : 0;
  return !!d && d > (S.day || 1);
}

function emsDohLabel(c) {
  return c >= 75 ? '極度保守' : c >= 55 ? '保守' : c >= 35 ? '審慎' : c >= 20 ? '開放' : '高度信任';
}

/** 調整保守度 @param {number} d @param {string} why */
function emsDohBump(d, why) {
  const D = emsDohEnsure();
  const c0 = D.c;
  D.c = Math.round(Math.max(5, Math.min(95, D.c + d)) * 10) / 10;
  if (d > 0) D.bad = S.day || 1;
  if (Math.abs(D.c - c0) >= 0.5) {
    D.log.unshift({ day: S.day || 1, d: Math.round((D.c - c0) * 10) / 10, why });
    if (D.log.length > 30) D.log.length = 30;
  }
}

/** 和衛生局合作一次：很緩慢地降低保守度，剛出過事也算 @param {'op' | 'cls' | 'drill'} k */
function emsDohCoop(k) {
  const D = emsDohEnsure();
  const C = D.coop || (D.coop = { day: 0, got: 0, sum: 0 });
  if (C.day !== S.day) {
    C.day = S.day;
    C.got = 0;
  }
  const c0 = D.c;
  emsDohBump(-Math.max(0, Math.min(EMS_DOH_COOP[k], EMS_DOH_COOP.cap - C.got)), '');
  const r = (/** @type {number} */ x) => Math.round(x * 10) / 10;
  C.got = r(C.got + c0 - D.c);
  C.sum = r(C.sum + c0 - D.c);
}

/** 平安無事時每天降多少：越保守降越快 */
const emsDohRate = () => 0.2 + 0.008 * emsDohEnsure().c;

/** 每日：當天沒有出事就下降（越保守降越快，不會一路降到零） */
function emsDohDaily() {
  const D = emsDohEnsure();
  for (const k in D.susp) if (D.susp[k] <= (S.day || 1)) delete D.susp[k];
  const P = emsProtoEnsure();
  for (const k in P.unlocked) if (emsProtoLv(k) === 1 && !(P.prac && P.prac[k])) emsPracReset(k);
  if (D.bad >= (S.day || 1) - 1) return;
  D.c = Math.round(Math.max(5, D.c - emsDohRate()) * 10) / 10;
}

/**
 * 處置失誤的衛生局反應：中度缺失 +3；國賠 +10，並把該醫囑降回線上醫療指導，單階段項目暫停 3 日
 * @param {{ id: string, name: string, sev: number }} err
 */
function emsDohOnError(err) {
  if (err.sev >= 4) {
    emsDohBump(10, '國賠：' + err.name);
    const U = emsProtoEnsure().unlocked;
    const nd = emsProtoNode(err.id);
    if (!nd || !U[nd.id]) return '';
    const base = nd.id;
    if (emsOlmcIds().has(base) && U[base] >= 2) {
      U[base] = 1;
      emsPracReset(base);
      return '；衛生局要求「' + nd.name + (nd.mdFirst ? '」退回由醫師執行' : '」退回線上醫療指導');
    }
    emsDohEnsure().susp[base] = (S.day || 1) + 3;
    return '；衛生局暫停「' + nd.name + '」3 日';
  }
  if (err.sev === 3) emsDohBump(3, '處置缺失：' + err.name);
  return '';
}
