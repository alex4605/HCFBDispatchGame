// 分階段開放：新局長前幾天只管派遣，局本部各科室隨天數分四個階段開放（主任秘書會介紹）
// 只影響介面：還沒開放的科室照預設方式運作（科長代理），模擬結果與一次全開完全相同
// 某科室有待辦（捐贈、因公傷亡、民力危機、特殊日預警……）就提前開放，避免事情找上門卻點不進去
// 老玩家可「全部開放」（存在瀏覽器）；測試模式（?pause=1）一律全開
'use strict';

const STAGE_KEY = 'hcfb.stage';

/** d：第幾天開放；tabs：開放的局本部科室 */
const STAGES = [
  {
    n: '派遣入門',
    d: 1,
    tabs: ['cc', 'sec'],
    say: '老局長退休前那次派遣延誤，議會到現在還在問，所以市長交代您先坐鎮勤指中心：接案、派車、結案。其他科室由各科長照老局長年初定的計畫代理，我會陪您一間一間接手。想先熱身的話，右上角「訓練中心」隨時開著——老局長退休前一天還在裡面跑了一場。',
  },
  {
    n: '局本部',
    d: 6,
    tabs: ['acct', 'mgmt', 'rescue', 'insp'],
    say: '會計人事室、災害管理科、災害搶救科、督察室交給您了：預算與勤休士氣、到場時效、新設分隊、購車與人員裝備、因公傷亡調查。議會質詢跟特別預算要到市議會、市政府去談。各科長已經把交接資料放在您桌上，會計主任那疊最厚，他說那已經是「濃縮過的」。',
  },
  {
    n: '救護系統',
    d: 16,
    tabs: ['ems'],
    say: '緊急救護科開放了：EMOC 看板、預立醫囑、救護評鑑。醫療指導委員會的醫師們很期待見您——老局長每次開會都帶雞排，這個傳統要不要延續由您決定。訓練中心的證照與 EMT-P 也該開始規劃送訓。',
  },
  {
    n: '全面經營',
    d: 31,
    tabs: ['prev', 'civil'],
    say: '火災預防科與民力運用科開放了：危險物品列管、火災調查、宣導與義消。從今天起局裡所有業務都是您的了。義消總隊長聽說民力運用科開放，已經約了下週來拜會。老局長昨天打電話來問近況，我說一切順利，他說「那就好，有大案子記得叫我」——我替您婉拒了。',
  },
];

let STAGE_ALL = false;
try {
  STAGE_ALL = localStorage.getItem(STAGE_KEY) === 'all';
} catch {}
if (RNG_QS.get('pause') === '1') STAGE_ALL = true;

/** 科室是否全部開放：這一局有自己的設定就照它（開新局選的模式），舊存檔照瀏覽器的設定 */
const stageAllOn = () => (S.stageAll === undefined ? STAGE_ALL : !!S.stageAll);

/** 子頁籤歸回所屬科室 */
function stageNorm(tab) {
  return tab === 'hr' ? 'acct' : tab === 'stats' ? 'insp' : tab === 'haz' || tab === 'fi' ? 'prev' : tab;
}

/** 科室所屬階段（1 起算） */
function stageOfTab(tab) {
  const t = stageNorm(tab);
  const i = STAGES.findIndex((s) => s.tabs.includes(t));
  return i < 0 ? 1 : i + 1;
}

/** 目前階段：依天數，或玩家提前開放 */
function stageLv() {
  if (stageAllOn()) return STAGES.length;
  let lv = 1;
  for (let i = 0; i < STAGES.length; i++) if (S.day >= STAGES[i].d) lv = i + 1;
  return Math.max(lv, Math.min(STAGES.length, S.stageUp || 0));
}

/** 科室是否鎖定（有待辦就提前開放並記住） */
function stageLocked(tab) {
  const need = stageOfTab(tab);
  if (need <= stageLv()) return false;
  const t = stageNorm(tab);
  if (S.stageOpen && S.stageOpen[t]) return false;
  if (stagePending(t)) {
    S.stageOpen = S.stageOpen || {};
    S.stageOpen[t] = 1;
    return false;
  }
  return true;
}

function stagePending(tab) {
  const P = hqPending();
  if (tab === 'insp') return P.lod > 0;
  return !!(tab in P && P[tab]);
}

/** 提前開放到第 n 階段 */
function stageUnlock(n) {
  S.stageUp = Math.max(S.stageUp || 0, Math.min(STAGES.length, n | 0));
  S.stageSeen = Math.max(S.stageSeen || 0, S.stageUp);
}

/** 老玩家：全部開放（存在瀏覽器）；off 為 true 時恢復分階段 */
function stageSetAll(on) {
  STAGE_ALL = !!on;
  S.stageAll = on ? 1 : 0;
  try {
    localStorage.setItem(STAGE_KEY, on ? 'all' : 'staged');
  } catch {}
}

/** 換日後呼叫：進入新階段時通知 */
function stageDaily() {
  if (stageAllOn() || !S) return;
  const lv = stageLv();
  if (lv <= (S.stageSeen || 0)) return;
  S.stageSeen = lv;
  if (lv > 1) uiToast('第 ' + lv + ' 階段「' + STAGES[lv - 1].n + '」開放', STAGES[lv - 1].say, 'ok', 12000);
}

/** 主任秘書：剛進入某階段的頭兩天介紹新開放的業務 */
function stageChiefSay() {
  if (stageAllOn()) return '';
  const lv = stageLv();
  const st = STAGES[lv - 1];
  if (S.day > st.d + 1) return '';
  return '局長，' + (lv === 1 ? '歡迎上任。' : '第 ' + lv + ' 階段「' + st.n + '」開始了。') + st.say;
}

/** 鎖定科室的頁面 */
function stageLockHTML(tab) {
  const n = stageOfTab(tab);
  const st = STAGES[n - 1];
  const full = (HQ_TABS.find((t) => t[0] === stageNorm(tab)) || ['', tab])[1];
  return (
    '<div class="sec-box" style="text-align:center;padding:18px 10px">' +
    '<div style="font-size:15px">🔒 ' +
    esc(full) +
    '</div><div class="sub" style="margin:8px 0">第 ' +
    n +
    ' 階段「' +
    st.n +
    '」開放（第 ' +
    st.d +
    ' 天起）。開放前由科長照預設方式代理；有待辦時會提前開放。</div>' +
    '<button data-stage="' +
    n +
    '">提前開放第 ' +
    n +
    ' 階段</button> <button data-stage="all" class="trfold">全部開放（熟悉的玩家）</button></div>'
  );
}

/** 秘書室：分階段開放狀態與開關 */
function stageSecHTML() {
  const lv = stageLv();
  if (stageAllOn())
    return '<div class="sub" style="margin-bottom:6px">局本部各科室已全部開放。<button data-stage="staged" class="trfold">改回分階段開放</button></div>';
  return (
    '<div class="sub" style="margin-bottom:6px">分階段開放：目前第 <b>' +
    lv +
    '</b> / ' +
    STAGES.length +
    ' 階段「' +
    STAGES[lv - 1].n +
    '」' +
    (lv < STAGES.length ? '，下一階段第 ' + STAGES[lv].d + ' 天開放' : '') +
    '。<button data-stage="all" class="trfold">全部開放</button></div>'
  );
}

/** 介面按鈕 */
function stageAct(v) {
  if (v === 'all') stageSetAll(true);
  else if (v === 'staged') stageSetAll(false);
  else stageUnlock(+v);
}
