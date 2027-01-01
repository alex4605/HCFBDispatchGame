// 局長日報卡片：換日時出現在左下角，不暫停遊戲；點預警可直接前往科室。平時收成一行，近 7 天可在秘書室翻閱
'use strict';
const DAYREP_KEY = 'hcfb.dayrep';
const DAYREP_FOLD_MS = 20000; // 沒去動它，這麼久後自動收成一行，不擋案件清單
const DAYREP_SHUT_MS = 40000; // 再放著不管就整張關掉，之後到秘書室翻閱
const DAYREP = { seen: -1, open: true, closed: true, off: false, html: '', t: 0, hold: false };
try {
  DAYREP.off = localStorage.getItem(DAYREP_KEY) === 'off';
} catch {}

const DAYREP_ST = {
  safe: ['續聘門檻已達成', 'var(--grn)'],
  ok: ['步調足以續聘', 'var(--grn)'],
  risk: ['續聘有風險', 'var(--amb)'],
  lost: ['未達續聘門檻', 'var(--red)'],
};

/** 有號數字 */
const dayRepSg = (n, f) => (n >= 0 ? '+' : '-') + (f ? f(Math.abs(n)) : Math.abs(n));

/** 評鑑變動原因一行 @param {string} t @param {Array<{w:string, d:number}>} L */
const dayRepWhy = (t, L) =>
  '<div class="dr-yr">' + t + '：' + L.map((x) => esc(x.w) + ' ' + dayRepSg(x.d)).join('、') + '</div>';

/** 日報內容（卡片與秘書室共用） @param {any} r */
function dayRepBody(r) {
  const T = r.term,
    s = DAYREP_ST[T.st] || DAYREP_ST.ok;
  const col = (n) => (n >= 0 ? 'var(--grn)' : 'var(--red)');
  const dr = r.rep1 - r.rep0,
    dm = r.money1 - r.money0,
    dp = r.pub1 - r.pub0;
  let h =
    '<div class="dr-n"><span>結案 <b>' +
    r.ok +
    '</b>' +
    (r.fail ? ' · <b style="color:var(--red)">逾時 ' + r.fail + '</b>' : '') +
    '</span>' +
    (r.rate == null ? '' : '<span>到場達成 <b>' + r.rate + '%</b></span>') +
    '<span>評鑑 <b>' +
    r.rep1 +
    '</b> <i style="color:' +
    col(dr) +
    '">' +
    dayRepSg(dr) +
    '</i></span><span>民意 <b>' +
    r.pub1 +
    '</b> <i style="color:' +
    col(dp) +
    '">' +
    dayRepSg(dp) +
    '</i></span><span>經費 <i style="color:' +
    col(dm) +
    '">' +
    dayRepSg(dm, fmtMoney) +
    '</i></span>' +
    (r.ovh ? '<span>自動大修 ' + r.ovh + ' 輛</span>' : '') +
    '</div>';
  if (r.why && r.why.length) h += dayRepWhy('評鑑為什麼變', r.why);
  if (r.ems)
    h +=
      '<div class="dr-w"><span>🚑 本週救護品質：' +
      esc(r.ems) +
      '</span><button data-dayrep="go:ems">看檢討</button></div>';
  if (r.yr) h += '<div class="dr-yr">年度考核：施政目標達成 ' + r.yr.met + ' / ' + r.yr.all + '</div>';
  h +=
    '<div class="dr-h">第 ' +
    T.yr +
    ' 年度市長目標 · 剩 ' +
    T.left +
    ' 天 <span style="color:' +
    s[1] +
    '">' +
    s[0] +
    '（' +
    T.met +
    ' / ' +
    T.need +
    '）</span></div>';
  for (const g of T.gs)
    h +=
      '<div class="dr-g"><span>' +
      (g.na ? '・' : g.ok ? '✓' : '✗') +
      ' ' +
      esc(g.n) +
      '</span><b style="color:' +
      (g.na ? 'var(--fg2)' : g.ok ? 'var(--grn)' : 'var(--amb)') +
      '">' +
      g.v +
      ' / ' +
      ((TERM_GOALS[g.k] || {}).low ? '≤' : '≥') +
      g.t +
      '</b></div>';
  const dn = r === ((S.dayRep && S.dayRep.list) || [])[0] ? (S.donations || []).length : 0;
  if (dn)
    h +=
      '<div class="dr-w"><span>🎁 有 ' +
      dn +
      ' 件捐贈等你處理</span><button data-dayrep="go:sec:don">去辦理</button></div>';
  for (const w of r.warn)
    h +=
      '<div class="dr-w"><span>⚠ ' +
      esc(w.s) +
      '</span><button data-dayrep="go:' +
      w.go +
      '">' +
      esc(w.b) +
      '</button></div>';
  return h;
}

/** 每次 ui()：有新日報就顯示；引導卡、戰術畫面與訓練中讓位 */
function dayRepTick() {
  const r = S.dayRep && S.dayRep.list && S.dayRep.list[0];
  let el = document.getElementById('dayrep');
  const mob = isMob();
  if (r && r.day !== DAYREP.seen) {
    DAYREP.seen = r.day;
    // 手機先收成一行；有預警時標題會提示
    DAYREP.open = !mob;
    DAYREP.closed = DAYREP.off || (!!S.dayRep && S.dayRep.shut === r.day); // 關掉的那一份，讀檔後不再跳出
    DAYREP.t = performance.now();
    DAYREP.hold = false;
  }
  if (DAYREP.open && !DAYREP.hold && performance.now() - DAYREP.t > DAYREP_FOLD_MS) DAYREP.open = false;
  if (!DAYREP.open && !DAYREP.hold && performance.now() - DAYREP.t > DAYREP_SHUT_MS) dayRepShut();
  const g = document.getElementById('guide');
  const hide = !r || DAYREP.closed || S.over || TAC.open || !!TRAIN.inc || (!!g && !g.hidden);
  if (hide) {
    if (el) el.hidden = true;
    return;
  }
  if (!el) {
    el = document.createElement('div');
    el.id = 'dayrep';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
    el.addEventListener('pointerenter', () => (DAYREP.hold = true));
    el.addEventListener('pointerleave', () => {
      DAYREP.hold = false;
      DAYREP.t = performance.now();
    });
  }
  el.hidden = false;
  const h =
    '<div class="guide-hd"><b>📋 第 ' +
    r.day +
    ' 天局長日報' +
    (r.warn.length ? ' <span style="color:var(--amb)">⚠ ' + r.warn.length + '</span>' : '') +
    '</b><span><button data-dayrep="fold" title="展開或收合">' +
    (DAYREP.open ? '▾' : '▸') +
    '</button><button data-dayrep="close" title="關閉（秘書室可翻閱近 7 天）">✕ 關閉</button></span></div>' +
    (DAYREP.open
      ? dayRepBody(r) +
        '<div class="dr-ft"><button data-dayrep="close">知道了</button><button data-dayrep="never" title="之後換日不再自動跳出；秘書室可以翻閱，也可以重新打開">以後不自動顯示</button></div>'
      : '');
  if (h !== DAYREP.html) {
    DAYREP.html = h;
    el.innerHTML = h;
  }
}

/** 秘書室：近 7 天日報與自動顯示開關 */
function dayRepHqHTML() {
  const L = (S.dayRep && S.dayRep.list) || [];
  let h =
    '<div class="shopg">局長日報 <button data-dayrep="off" class="trfold">換日自動顯示：' +
    (DAYREP.off ? '關' : '開') +
    '</button></div>';
  const now = repWhyList();
  if (now.length) h += dayRepWhy('今天到目前的評鑑變動', now);
  if (!L.length) return h + '<div class="sub">第一份日報會在第一天結束後送到。</div>';
  L.forEach((r, i) => {
    h +=
      '<details class="dr-d"' +
      (i ? '' : ' open') +
      '><summary>第 ' +
      r.day +
      ' 天' +
      (r.warn.length ? '（預警 ' + r.warn.length + '）' : '') +
      '</summary>' +
      dayRepBody(r) +
      '</details>';
  });
  return h;
}

/** 關掉目前這一份 */
function dayRepShut() {
  DAYREP.closed = true;
  if (S.dayRep && S.dayRep.list && S.dayRep.list[0]) S.dayRep.shut = S.dayRep.list[0].day;
}

function dayRepAct(k) {
  DAYREP.hold = true;
  if (k === 'close') dayRepShut();
  else if (k === 'fold') DAYREP.open = !DAYREP.open;
  else if (k === 'off' || k === 'never') {
    DAYREP.off = !DAYREP.off;
    if (k === 'never') {
      dayRepShut();
      msg = '局長日報不再自動顯示，可到局本部秘書室「局長信箱」翻閱或重新打開';
    }
    try {
      localStorage.setItem(DAYREP_KEY, DAYREP.off ? 'off' : 'on');
    } catch {}
  } else if (k.startsWith('go:')) {
    const t = k.slice(3);
    if (t === 'depot') tcOpen(undefined, 'depot');
    else {
      if (t === 'ems') hqEmsTab = 'eval';
      hqFocus(t);
    }
    if (isMob()) {
      DAYREP.open = false;
      setMobTab('detail');
    }
  }
  dirty();
  ui();
}

document.addEventListener('click', (e) => {
  const t = /** @type {HTMLElement | null} */ (
    e.target && /** @type {any} */ (e.target).closest ? /** @type {any} */ (e.target).closest('[data-dayrep]') : null
  );
  if (t && t.dataset.dayrep) dayRepAct(t.dataset.dayrep);
});
