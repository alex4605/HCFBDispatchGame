// ═══════════════════════════════════════════════════════════════
// 長頁導覽：右側詳情面板捲動較長時，右下角出現「段落」與「↑ 頂端」按鈕
// 段落清單在打開時才收集（各頁的 .shopg 小標），不影響每幀繪製
// ═══════════════════════════════════════════════════════════════

/** @type {HTMLElement[]} 目前段落清單對應的標題元素 */
let detNavHeads = [];

function detNavHeadings() {
  const d = document.getElementById('detail');
  if (!d) return [];
  return /** @type {HTMLElement[]} */ (Array.from(d.querySelectorAll('.hqgar-t, .shopg, .sec-h, .roet'))).filter(
    (h) => h.offsetParent !== null && (h.textContent || '').trim(),
  );
}

function detNavLabel(h) {
  // 只取小標本身的文字，略過括號說明
  let t = '';
  for (const n of Array.from(h.childNodes)) if (n.nodeType === 3 || (n.nodeName === 'B' && !t)) t += n.textContent;
  t = (t || h.textContent || '').trim().replace(/[（(].*$/, '');
  return t.length > 16 ? t.slice(0, 15) + '…' : t;
}

let detNavT = 0;
/** ui() 每次呼叫：最多每 0.4 秒量一次版面（讀 scrollHeight 會觸發排版） */
function detNavTick() {
  const now = performance.now();
  if (now - detNavT < 400) return;
  detNavT = now;
  detNavSync();
}

function detNavSync() {
  const d = document.getElementById('detail');
  const nav = document.getElementById('detNav');
  if (!d || !nav) return;
  const long = d.scrollHeight > d.clientHeight * 1.6;
  const wasHidden = nav.hidden;
  nav.hidden = !long;
  // 剛變成長頁時先亮一下，讓玩家知道有導覽鈕
  if (wasHidden && long) {
    nav.classList.add('act');
    clearTimeout(detNavHideT);
    detNavHideT = setTimeout(() => nav.classList.remove('act'), 2500);
  }
  const top = nav.querySelector('[data-detnav="top"]');
  if (top) /** @type {HTMLElement} */ (top).hidden = d.scrollTop < 240;
  if (!long) detNavClose();
}

let detNavHideT = 0;
/** 捲動時顯示導覽鈕，停止捲動 2.5 秒後淡出（觸控裝置由 CSS 隱藏未啟用狀態） */
function detNavScroll() {
  detNavSync();
  const nav = document.getElementById('detNav');
  if (!nav) return;
  nav.classList.add('act');
  clearTimeout(detNavHideT);
  detNavHideT = setTimeout(() => nav.classList.remove('act'), 2500);
}

function detNavClose() {
  const pop = document.getElementById('detNavPop');
  if (pop) pop.hidden = true;
}

function detNavAct(k) {
  const d = document.getElementById('detail');
  const pop = document.getElementById('detNavPop');
  if (!d || !pop) return;
  if (k === 'top') {
    d.scrollTo({ top: 0, behavior: 'smooth' });
    detNavClose();
  } else if (k === 'list') {
    if (!pop.hidden) return detNavClose();
    detNavHeads = detNavHeadings();
    pop.innerHTML = detNavHeads.length
      ? detNavHeads.map((h, i) => '<button data-detnav="go:' + i + '">' + emsEsc(detNavLabel(h)) + '</button>').join('')
      : '<span class="sub">本頁沒有分段</span>';
    pop.hidden = false;
  } else if (k.startsWith('go:')) {
    const h = detNavHeads[Number(k.slice(3))];
    if (h) d.scrollTo({ top: Math.max(0, h.offsetTop - d.offsetTop - 6), behavior: 'smooth' });
    detNavClose();
  }
}

{
  const d = document.getElementById('detail');
  const right = document.getElementById('right');
  if (d && right) {
    const nav = document.createElement('div');
    nav.id = 'detNav';
    nav.hidden = true;
    nav.innerHTML =
      '<div id="detNavPop" hidden></div>' +
      '<button data-detnav="list" title="跳到本頁各段落">☰ 段落</button>' +
      '<button data-detnav="top" title="回到頂端" hidden>↑ 頂端</button>';
    right.appendChild(nav);
    d.addEventListener('scroll', detNavScroll, { passive: true });
    nav.addEventListener('click', (e) => {
      const b = /** @type {HTMLElement | null} */ (/** @type {any} */ (e.target).closest('[data-detnav]'));
      if (b && b.dataset.detnav) detNavAct(b.dataset.detnav);
    });
  }
}
