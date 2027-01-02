// 存檔與讀檔：保存「生涯」狀態（日數、經費、評鑑、分隊與車隊、改裝、捐贈與理賠紀錄、裝備），不保存進行中案件
// 地圖不寫進存檔：存地圖種子（S.seed），讀檔時以同一種子重建出完全相同的地圖，再套回車隊與經營狀態
// 每日結算時自動存檔；遊戲選單「存檔」可手動存檔、讀檔、匯出／匯入 JSON 檔
'use strict';
const SAVE_KEY = 'hcfb.save',
  SAVE_VER = 9;
// 只屬於當下進行狀態的欄位，不寫入存檔（讀檔後由新局重新產生）
const SAVE_S_SKIP = new Set([
  'units',
  'inc',
  'duties',
  'ix',
  'tick',
  'mr',
  'mrT',
  'repLast',
  'spawn',
  'dspawn',
  't',
  'crashCd',
  'donT',
  'over',
  'seed',
  'hyd', // 消防栓由種子重建
]);
const SAVE_U_SKIP = new Set([
  'x',
  'y',
  'path',
  'st',
  'inc',
  'duty',
  'off',
  'wait',
  'turn',
  'turnTier',
  'oosT',
  'oosReason',
  'oosAfter',
  'towBy',
  'towId',
  'lnT',
  'mode',
  'tp',
  'crew',
  'res',
  'slot',
  'arm',
  'parked',
  'ox',
  'oy',
  'wd',
  'wx0',
  'hd',
  'tank',
  'back',
  '_eq',
  '_eqTp',
  'lead',
  'at',
  'rtn',
  'txT',
  'txL',
  'txS',
  'clean',
  'say',
  'sayT',
  'jam',
  'sigWait',
  'evp',
  '_rerouteAt',
  '_jamRepAt',
  '_jamStill0',
  '_sigStopT',
  '_sigKey',
  '_sigRepAt',
  // 後送與接醫師途中的註記：讀檔後車都在隊上，留著會把下一位病人送錯醫院
  'hTo',
  'hpt',
  'hcrit',
  'retInc',
  'load',
  'carryP',
  'gore',
  'docH',
  'docT',
  'docOn',
  'vstats', // 由 cfg 推導，讀檔時重算（vehApplyToUnit）
]);
// 不屬於本市常備車隊的車輛：跨縣市支援、訓練車、已報廢
const saveKeepUnit = (u) => !u.ma && !u.trainee && !u.gone && !u.temp;

let saveTs = 0; // 上一次存檔的時間戳：同一毫秒連存兩格也分得出先後
/** 目前遊戲狀態 → 可 JSON 化的存檔物件 */
function saveSnapshot() {
  const s = {};
  for (const k in S) {
    if (SAVE_S_SKIP.has(k)) continue;
    const v = S[k];
    if (typeof v === 'function') continue;
    s[k] = v;
  }
  const units = [];
  for (const u of S.units) {
    if (!saveKeepUnit(u)) continue;
    const o = {};
    for (const k in u) if (!SAVE_U_SKIP.has(k)) o[k] = u[k];
    units.push(o);
  }
  return JSON.parse(
    JSON.stringify({ v: SAVE_VER, ts: (saveTs = Math.max(Date.now(), saveTs + 1)), seed: S.seed, uid, s, units }),
  );
}

/** 第 9 版換掉的名稱：[舊, 新] */
const SAVE_RENAME = [
  ['SKED 軟式擔架', '捲式擔架'],
  ['自動 CPR 機（LUCAS）', '自動 CPR 機'],
  ['攜帶式血氣分析儀（i-STAT）', '攜帶式血氣分析儀'],
  ['伸縮臂穿刺噴嘴（Snozzle）', '伸縮臂穿刺噴嘴'],
  ['急救先鋒', 'CPR志願者'],
];
/**
 * 第 1 版存檔 → 第 2 版：SNAME 在成德之後插入港務一、港務二（索引 14、15），
 * 存檔中第 14 號以後的分隊索引一律往後移 2；港務消防隊車輛在讀檔後補上
 * @param {any} snap
 */
function saveMigrate(snap) {
  if (!snap || typeof snap !== 'object') return snap;
  if (snap.v === 1) saveMigrate1(snap);
  if (snap.v === 2) {
    // 第 3 版：地圖由 200×200 改為 250×250，讀檔重建地圖後再換算座標（saveRemap）
    snap.v = 3;
    snap.remap = 'scale';
  }
  if (snap.v === 3) {
    // 第 4 版：海軍、空軍基地擴大，附近的道路與少數地標跟著移動；座標不變，但要檢查落點還能不能用
    snap.v = 4;
    snap.remap = snap.remap || 'fit';
  }
  if (snap.v === 4) {
    // 第 5 版：陸軍官校擴大並緊鄰鳳岡山，同樣只需檢查落點
    snap.v = 5;
    snap.remap = snap.remap || 'fit';
  }
  if (snap.v === 5) {
    // 第 6 版：市區東側新增偉武營藝文中心，附近道路與國小跟著移動
    snap.v = 6;
    snap.remap = snap.remap || 'fit';
  }
  if (snap.v === 6) {
    // 第 7 版：鄉間並排的道路收成一條，列管場所門口的路重新找
    snap.v = 7;
    snap.remap = snap.remap || 'fit';
  }
  if (snap.v === 7) {
    // 第 8 版：勝旋醫院改名勝璇醫院，旁邊新增民生醫院與衛生局；紀錄裡的院名一起換
    if (snap.s) snap.s = JSON.parse(JSON.stringify(snap.s).replaceAll('勝旋', '勝璇'));
    snap.v = 8;
    snap.remap = snap.remap || 'fit';
  }
  if (snap.v === 8) {
    // 第 9 版：真實品牌名稱改成通用名稱。進行中案件的需求記的是器材名稱，不換會對不到車上的器材
    for (const k of ['s', 'units'])
      if (snap[k]) snap[k] = JSON.parse(SAVE_RENAME.reduce((t, [a, b]) => t.replaceAll(a, b), JSON.stringify(snap[k])));
    snap.v = 9;
  }
  return snap;
}
/** 舊地圖（200×200，市區 104 格，位移 10,50）的位置換算到新地圖的同一個相對位置 */
const saveNewXY = (x, y) => [OX + ((x - 10) * CITY) / 104, OY + ((y - 50) * CITY) / 104];
/**
 * 舊版存檔：地圖重建後，把存有位置的紀錄搬到新地圖
 * @param {'scale'|'fit'} how scale：第 2 版的小地圖，座標要換算；fit：第 3～7 版，座標照舊
 */
function saveRemap(how) {
  delete S.brigMap; // 大隊編組依新地圖的分隊位置重算
  const mv = (o) => {
    if (how === 'fit') return;
    [o.x, o.y] = saveNewXY(o.x, o.y).map((v) => Math.max(0, Math.min(N - 1, Math.round(v))));
  };
  for (const r of (S.kpi && S.kpi.rec) || []) if (r) mv(r);
  if (S.fi) for (const l of [S.fi.cases, S.fi.fx]) for (const o of l || []) mv(o);
  // 列管場所要落在可以蓋房子、旁邊有路的格子；附近找不到就除名
  if (S.hz && S.hz.sites)
    S.hz.sites = S.hz.sites.filter((s) => {
      mv(s);
      for (let r = 0; r <= 8; r++)
        for (let a = -r; a <= r; a++)
          for (let b = -r; b <= r; b++) {
            const x = s.x + a,
              y = s.y + b;
            if (Math.max(Math.abs(a), Math.abs(b)) !== r || x < 1 || y < 1 || x > N - 2 || y > N - 2) continue;
            const k = K(x, y),
              e = !RD[k] && (TR[k] === 0 || TR[k] === 3 || TR[k] === 7) && !inFacility(x, y) && nbRoad(x, y);
            if (!e) continue;
            Object.assign(s, { x, y, ax: e[0], ay: e[1] });
            return true;
          }
      return false;
    });
  // 場所紀錄以「名稱＋位置」為鍵：位置沒變的照舊，同名場所只有一處的接過去，其餘重新開始
  if (S.ven) {
    const vs = venues(),
      keep = (/** @type {Record<string, any>} */ rec) => {
        const o = {};
        for (const [k, v] of Object.entries(rec || {})) {
          const m = vs.filter((q) => q.n === k.replace(/\d+$/, ''));
          if (how === 'fit' && m.some((q) => venueKey(q) === k)) o[k] = v;
          else if (m.length === 1) o[venueKey(m[0])] = v;
        }
        return o;
      };
    S.ven = { log: keep(S.ven.log), insp: how === 'fit' ? keep(S.ven.insp) : {}, q: '' };
  }
}
function saveMigrate1(snap) {
  const AT = 14,
    sh = (si) => (typeof si === 'number' && si >= AT ? si + 2 : si);
  for (const u of snap.units || []) u.si = sh(u.si);
  const s = snap.s || {};
  if (typeof s.nst === 'number' && s.nst >= AT) s.nst += 2;
  if (Array.isArray(s.tp) && s.tp.length >= AT) s.tp.splice(AT, 0, 0, 0);
  if (s.kpi && Array.isArray(s.kpi.rec)) for (const r of s.kpi.rec) if (r) r.h = sh(r.h);
  const H = s.hr;
  if (H && typeof H === 'object') {
    if (Array.isArray(H.st) && H.st.length >= AT) H.st.splice(AT, 0, { auth: 0, staff: 0 }, { auth: 0, staff: 0 });
    for (const k of ['pipe', 'tpPipe', 'napPipe'])
      if (Array.isArray(H[k]))
        for (const p of H[k])
          if (p && typeof p === 'object') {
            p.si = sh(p.si);
            p.to = sh(p.to);
          }
  }
  delete s.brigMap; // 大隊編組依新索引重算
  snap.v = 2;
  snap.portAdd = 1;
}

/** 檢查存檔格式；回傳錯誤原因，沒問題回傳 '' */
function saveCheck(snap) {
  if (!snap || typeof snap !== 'object') return '不是存檔格式';
  try {
    if (!saveClean(snap)) return '存檔內容不完整';
    saveMigrate(snap);
  } catch {
    return '存檔內容不完整';
  }
  if (snap.v !== SAVE_VER) return '存檔版本不符（' + snap.v + '，目前為 ' + SAVE_VER + '）';
  return saveShapeOk(snap) ? '' : '存檔內容不完整';
}

/** 一口氣做完逐步執行的工作 @template T @param {Generator<any, T>} it @returns {T} */
function stepsAll(it) {
  for (;;) {
    const r = it.next();
    if (r.done) return r.value;
  }
}
/** 套用存檔：以存檔種子重建地圖，再還原車隊與經營狀態；回傳錯誤原因，成功回傳 '' */
const saveApply = (/** @type {any} */ snap) => stepsAll(saveApplySteps(snap));
/** saveApply 的各個步驟；yield 只讓載入畫面顯示進度，不影響結果 @param {any} snap @returns {Generator<[string, string], string>} */
function* saveApplySteps(snap) {
  const bad = saveCheck(snap);
  if (bad) return bad;
  yield* resetSteps(snap.seed);
  yield ['fleet', '還原車隊與經營狀態'];
  stnReorder(snap.s.stnOrd);
  S.units = [];
  let maxId = 0;
  for (const su of snap.units) {
    if (!SPOT[su.si] || !Object.hasOwn(CODE, su.code)) continue;
    const u = addU(su.si, su.code);
    // 舊存檔可能還帶著途中的註記，一樣略過
    for (const k in su) if (!SAVE_U_SKIP.has(k)) u[k] = su[k];
    u.jam = 0;
    u.sigWait = 0;
    u.evp = 0;
    delete u._rerouteAt;
    delete u._jamRepAt;
    delete u._jamStill0;
    delete u._sigStopT;
    delete u._sigKey;
    delete u._sigRepAt;
    if (vehSupports(u.code) && u.cfg) vehApplyToUnit(u, u.cfg);
    maxId = Math.max(maxId, u.id);
  }
  for (const k in snap.s) if (!SAVE_S_SKIP.has(k)) S[k] = snap.s[k];
  if (snap.remap) saveRemap(snap.remap);
  // 舊版存檔沒有港務消防隊：依開局編制補上
  if (snap.portAdd)
    for (const [si, codes] of PORT_ROSTER) if (!S.units.some((u) => u.si === si)) for (const c of codes) addU(si, c);
  // 時間接在該日開頭；新的一日結算在本日結束時
  S.t = DAY_LEN * (S.day - 1);
  // 時間退回當天開頭：之後才到院的病人還沒發生，留著會把急救室占滿
  if (Array.isArray(S.hospPt)) S.hospPt = S.hospPt.filter((/** @type {any} */ p) => p && p.t <= S.t);
  S.over = S.rep <= 0 || !!(S.term && S.term.out);
  uid = Math.max(uid, snap.uid || 0, maxId + 1);
  stnSizeMigrate();
  S.ix = null;
  reindex();
  sdayAfterLoad();
  showAfterLoad();
  trafficRebuildGrid();
  return '';
}

/** 存檔格數；第 1 格沿用舊版存檔鍵，升級前的存檔不會遺失 */
const SAVE_SLOTS = 4;
const saveKey = (slot) => (slot > 1 ? SAVE_KEY + '.' + slot : SAVE_KEY);
/** 自動存檔寫入的格子（讀檔時改為該格） */
let saveSlot = 1;
try {
  const v = Number(localStorage.getItem('hcfb.saveSlot'));
  if (v >= 1 && v <= SAVE_SLOTS) saveSlot = v;
} catch {}
function saveSetSlot(slot) {
  saveSlot = Math.max(1, Math.min(SAVE_SLOTS, slot | 0 || 1));
  saveSee(saveSlot);
  try {
    localStorage.setItem('hcfb.saveSlot', String(saveSlot));
  } catch {}
}

function saveWrite(snap, slot) {
  try {
    localStorage.setItem(saveKey(slot || saveSlot), JSON.stringify(snap));
    saveSee(slot || saveSlot);
    return true;
  } catch {
    return false;
  }
}
function saveRead(slot) {
  try {
    const v = JSON.parse(localStorage.getItem(saveKey(slot || saveSlot)) || 'null');
    return v && !saveCheck(v) ? v : null;
  } catch {
    return null;
  }
}
/** 這一格有資料卻讀不出來（檔案損壞，或是較新版本存的）：回傳原因；空白或正常回傳 '' @param {number} slot */
function saveBad(slot) {
  let raw = null;
  try {
    raw = localStorage.getItem(saveKey(slot));
  } catch {}
  if (!raw) return '';
  try {
    return saveCheck(JSON.parse(raw));
  } catch {
    return '存檔內容損壞';
  }
}
/** 下載成存檔檔 @param {string} text @param {string} name */
function saveDownload(text, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
/** 最新的一格存檔（啟動提示用） */
function saveNewest() {
  let best = null;
  for (let i = 1; i <= SAVE_SLOTS; i++) {
    const v = saveRead(i);
    if (v && (!best || (v.ts || 0) > (best.v.ts || 0))) best = { v, slot: i };
  }
  return best;
}
// 每日結算後自動存檔（訓練、評鑑歸零、標題示範與快速戰術不存）
let saveFail = false; // 上一次自動存檔沒寫進去：只在剛開始失敗時提醒，不每天重複
function saveAuto() {
  if (S.over || TRAIN.inc || S.side) return;
  if (!saveOwnSlot()) return;
  const bad = !saveWrite(saveSnapshot());
  if (bad && !saveFail)
    uiToast(
      '自動存檔沒有成功',
      '瀏覽器存不進去，關閉分頁後這段進度會消失。請從右上角「⚙ 選單」→「存檔」匯出目前進度。',
      'warn',
      15000,
    );
  saveFail = bad;
}

const saveDesc = (v) =>
  '第 ' +
  v.s.day +
  ' 日 · 經費 ' +
  fmtMoney(v.s.money) +
  ' · 評鑑 ' +
  Math.round(v.s.rep) +
  ' · 分隊 ' +
  v.s.nst +
  ' · 車輛 ' +
  v.units.length +
  ' 輛';
function saveStamp(ts) {
  const d = new Date(ts),
    p = (n) => String(n).padStart(2, '0');
  return (
    d.getFullYear() + '/' + p(d.getMonth() + 1) + '/' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes())
  );
}

let savePend = null;

/** 匯入的存檔沒有格子：自動存檔放哪一格（目前這格空著就用它，不然第一個空格；四格都滿回傳 0） */
function saveFreeSlot() {
  for (const i of [saveSlot, 1, 2, 3, 4]) if (!saveMark(i)) return i;
  return 0;
}
/** 匯入前說清楚之後會存到哪一格，免得蓋掉自己的進度 */
function saveImportNote() {
  const i = saveFreeSlot();
  return i
    ? '讀取後每日自動存到空白的第 ' + i + ' 格，其他存檔不受影響。'
    : '<b>四格都有存檔，讀取後每日結算會蓋掉第 ' + saveSlot + ' 格</b>；想保留請先取消，另選一格設為自動存檔。';
}

/** 讀取或刪除前的確認；沒有待確認的回傳空字串 */
function savePendHTML() {
  let pend = '';
  if (savePend) {
    const isDel = savePend.kind === 'del';
    const txt = isDel
      ? '確定刪除第 ' + savePend.slot + ' 格存檔？刪除後無法復原。'
      : '讀取' +
        savePend.from +
        '（<b>' +
        saveDesc(savePend.v) +
        '</b>）' +
        (TITLE.on && !TITLE.live ? '' : '將取代目前進度，進行中的案件不會保留。') +
        (savePend.slot ? '' : saveImportNote()) +
        '確定讀取？';
    pend =
      '<div class="note" style="margin:6px 0 2px;padding:8px 10px;background:rgba(245,158,11,.14);border-left:3px solid #f59e0b;color:var(--fg)">' +
      '<div style="margin-bottom:6px">⚠ ' +
      txt +
      '</div>' +
      '<div class="row" style="justify-content:flex-start;gap:6px;padding:0">' +
      '<button data-save="confirm" class="on">' +
      (isDel ? '✓ 確定刪除' : '✓ 確定讀取') +
      '</button>' +
      '<button data-save="cancel">取消</button>' +
      '</div></div>';
  }
  return pend;
}

/**
 * 遊戲選單的存檔頁：四格存檔，每格可存、讀、刪，並指定自動存檔寫入哪一格；確認的問句放在要讀取的那一格上方
 * @param {boolean} [live] 有進行中的局才能存檔、匯出與指定自動存檔
 */
function saveHTML(live = true) {
  const dis = TRAIN.inc ? ' disabled title="訓練關卡結束後才能存檔"' : '';
  const pend = savePendHTML(),
    at = savePend ? savePend.slot : 0;
  let rows = at ? '' : pend; // 匯入檔案沒有格子：放在最上面
  for (let i = 1; i <= SAVE_SLOTS; i++) {
    const v = saveRead(i);
    const cur = i === saveSlot,
      bad = v ? '' : saveBad(i);
    // 空白格只留「存到此格」與「設為自動存檔」；有存檔的格子第二行放進度摘要
    rows +=
      (i === at ? pend : '') +
      '<div class="save-slot' +
      (cur && live ? ' on' : '') +
      (v || bad ? '' : ' empty') +
      '"><div class="save-hd"><b>第 ' +
      i +
      ' 格</b>' +
      (cur && live ? '<span class="tag save-auto">自動存檔</span>' : '') +
      (v
        ? '<span class="mono sub">' + saveStamp(v.ts) + '</span>'
        : '<span class="sub' + (bad ? ' red">讀不出來' : '">空白') + '</span>') +
      '</div>' +
      (v ? '<div class="save-desc">' + saveDesc(v) + '</div>' : '') +
      (bad ? '<div class="save-desc">' + bad + '。資料還在，可以先匯出留存。</div>' : '') +
      '<div class="save-btns">' +
      (live ? '<button data-save="save:' + i + '"' + (cur ? ' class="on"' : '') + dis + '>💾 存到此格</button>' : '') +
      (v ? '<button data-save="load:' + i + '">讀取</button>' : '') +
      (cur || !live ? '' : '<button data-save="auto:' + i + '">設為自動存檔</button>') +
      (bad ? '<button data-save="raw:' + i + '">匯出這一格</button>' : '') +
      (v || bad ? '<button data-save="del:' + i + '">刪除</button>' : '') +
      '</div></div>';
  }
  const nAct = (S.inc || []).length;
  return (
    (live
      ? '<div class="sub">每日結算自動存到標示「自動存檔」的格子。</div>' +
        (dis ? '<div class="sub save-note">訓練關卡進行中，結束後才能存檔。</div>' : '')
      : '') +
    '<div class="sub save-note">存檔只保存「生涯」：日數、經費、評鑑、車隊與分隊、改裝、訓練、自訂 ARR 等。<b>進行中的案件與在外車輛不會存入</b>，讀檔後從該日開頭、車輛全數在隊重新開始。' +
    (live && nAct
      ? '目前有 <b>' + nAct + '</b> 件進行中案件；想保留完整局面，建議處理完再存，或等每日結算自動存檔。'
      : '') +
    '</div>' +
    (storageAvailable()
      ? ''
      : '<div class="sub save-note red"><b>這個瀏覽器目前無法使用本機儲存</b>（常見於嵌入在其他網站的頁面、封鎖第三方 Cookie 或無痕模式）。存檔只會保留到關閉分頁為止，請用下方「匯出目前進度」下載存檔檔，下次再「匯入存檔檔」。</div>') +
    (/^((?!Chrom|Android|CriOS|FxiOS).)*Safari/.test(navigator.userAgent)
      ? '<div class="sub save-note">Safari 可能會刪除好幾天沒開的網頁的存檔。隔一陣子才會再玩的話，請先匯出。</div>'
      : '') +
    '<div class="save-list">' +
    rows +
    '</div><div class="row save-io" style="justify-content:flex-start;gap:6px;padding:4px 0;flex-wrap:wrap">' +
    (live ? '<button data-save="export"' + dis + '>匯出目前進度</button>' : '') +
    '<button data-save="import">匯入存檔檔</button>' +
    '</div>'
  );
}

/** 讀檔並接著存到同一格；回傳錯誤原因，成功回傳 '' @param {any} v @param {number} slot @param {string} from */
const saveLoad = (v, slot, from) => stepsAll(saveLoadSteps(v, slot, from));
/** saveLoad 的各個步驟 @param {any} v @param {number} slot @param {string} from @returns {Generator<[string, string], string>} */
function* saveLoadSteps(v, slot, from) {
  if (TAC.open) tacClose('讀取存檔');
  const keep = S.side || TRAIN.inc || (TITLE.on && !TITLE.live) ? null : saveSnapshot();
  let err;
  try {
    err = yield* saveApplySteps(v);
  } catch (e) {
    // 套用到一半才發現內容損壞：回到讀取前的進度
    inspErr(e, '讀取存檔');
    err = '存檔內容損壞';
    if (keep) saveApply(keep);
    else {
      reset();
      S.side = 'title';
    }
  }
  if (!err) saveSetSlot(slot || saveFreeSlot() || saveSlot);
  if (!err) {
    tabSay();
    if (S.mode && S.mode !== 'new') guideStop();
    else guideLoad();
  }
  msg = err ? '讀檔失敗：' + err : '已讀取' + from + '：' + saveDesc(v);
  mapBgReset(true);
  yield ['title', '繪製全市地圖'];
  return err;
}

function saveLoadConfirm(v, from, slot) {
  savePend = { kind: 'load', v, from, slot: slot || 0 };
  msg = '請確認是否讀取' + from;
  saveUi();
}
/** 選檔案是非同步的：選好後自己重畫 */
function saveUi() {
  if (TITLE.on) return titleRender();
  dirty();
  ui();
}

/** 存檔頁的按鈕；讀取成功回傳 true @param {string} key @param {typeof saveLoad} [load] 怎麼讀：畫面上的按鈕用 saveLoadShow */
function saveAction(key, load = saveLoad) {
  const [k, sn] = String(key).split(':');
  const slot = sn ? Math.max(1, Math.min(SAVE_SLOTS, Number(sn) | 0 || 1)) : saveSlot;
  if (k === 'cancel') {
    savePend = null;
    msg = '已取消操作';
    return undefined;
  }
  if (k === 'confirm') {
    const p = savePend;
    savePend = null;
    if (!p) return undefined;
    if (p.kind === 'del') {
      try {
        localStorage.removeItem(saveKey(p.slot));
        msg = '已刪除第 ' + p.slot + ' 格存檔';
      } catch {
        msg = '刪除存檔失敗';
      }
      return undefined;
    }
    if (p.kind === 'load') {
      return !load(p.v, p.slot, p.from);
    }
  }
  if ((k === 'save' || k === 'export') && (TRAIN.inc || S.side)) return undefined;
  if (k === 'save') {
    savePend = null;
    const v = saveSnapshot();
    const nAct = (S.inc || []).length;
    msg = saveWrite(v, slot)
      ? '已存到第 ' +
        slot +
        ' 格：' +
        saveDesc(v) +
        (nAct ? '（進行中的 ' + nAct + ' 件案件不會存入，讀檔後從當日開頭繼續）' : '')
      : '存檔失敗：瀏覽器不允許寫入本機儲存空間';
    return undefined;
  }
  if (k === 'auto') {
    saveSetSlot(slot);
    msg = '之後每日結算自動存到第 ' + slot + ' 格';
    return undefined;
  }
  if (k === 'load') {
    const v = saveRead(slot);
    // 沒有進行中的局：沒有東西會被取代，直接讀取
    if (v && TITLE.on && !TITLE.live) return !load(v, slot, '第 ' + slot + ' 格存檔');
    if (v) saveLoadConfirm(v, '第 ' + slot + ' 格存檔', slot);
    else msg = '第 ' + slot + ' 格沒有存檔';
    return undefined;
  }
  if (k === 'del') {
    if (saveRead(slot) || saveBad(slot)) {
      savePend = { kind: 'del', slot };
      msg = '請確認是否刪除第 ' + slot + ' 格存檔';
    } else msg = '第 ' + slot + ' 格沒有存檔';
    return undefined;
  }
  if (k === 'export') {
    savePend = null;
    const v = saveSnapshot();
    saveDownload(JSON.stringify(v), 'hcfb-save-day' + v.s.day + '.json');
    msg = '已匯出存檔：' + saveDesc(v);
    return undefined;
  }
  if (k === 'raw') {
    saveDownload(localStorage.getItem(saveKey(slot)) || '', 'hcfb-save-slot' + slot + '.json');
    msg = '已匯出第 ' + slot + ' 格的原始內容';
    return undefined;
  }
  if (k === 'import') {
    savePend = null;
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,application/json';
    inp.onchange = () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      if (f.size > SAVE_MAX) {
        msg = '匯入失敗：檔案太大，不是存檔檔';
        saveUi();
        return;
      }
      f.text().then((t) => {
        let v = null;
        try {
          v = JSON.parse(t);
        } catch {}
        const bad = saveCheck(v);
        if (bad) {
          msg = '匯入失敗：' + bad;
          saveUi();
          return;
        }
        saveLoadConfirm(v, '匯入的存檔');
      });
    };
    inp.click();
  }
  return undefined;
}
