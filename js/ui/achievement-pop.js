// 成就解鎖的橫幅：畫面上方中央，獎章彈出、光芒與火花、進度條往前推，配一段短音；一次一張，排隊出現
// 戰術重要時刻（MAYDAY、爆炸的演出）與選單開著時先等，不搶畫面；點一下打開成就頁
'use strict';

/** q 等著出現的卡片；cur 目前這張；t 計時器 @type {{ q: string[], cur: boolean, t: number }} */
const ACHP = { q: [], cur: false, t: 0 };
const ACHP_MS = 6000,
  ACHP_OUT = 320;

/** 一張卡片 @param {typeof ACH_ALL} l 這次解鎖的（一項，或一次很多項） @param {number} n0 這張之前已解鎖幾項 */
function achPopHTML(l, n0) {
  const a = l[0],
    one = l.length === 1,
    n = n0 + l.length,
    all = ACH_ALL.length,
    g = ACH_LIST.find((x) => x.l.includes(a)),
    full = one && g && g.l.every((x) => ACH.d[x.id]),
    pc = (/** @type {number} */ x) => ((x / all) * 100).toFixed(1) + '%';
  let sp = '';
  for (let i = 0; i < 12; i++)
    sp +=
      '<i style="--a:' + i * 30 + 'deg;--r:' + (i % 2 ? 46 : 60) + 'px;--c:' + (i % 3 ? '#ffd35a' : '#fff') + '"></i>';
  return (
    '<button type="button" class="ap' +
    (one ? '' : ' many') +
    '" title="查看成就">' +
    '<span class="ap-m"><span class="ap-ray"></span>' +
    sp +
    (one
      ? achIcon(a.id)
      : '<span class="ap-ics">' +
        l
          .slice(0, 4)
          .map((x) => achIcon(x.id))
          .join('') +
        '</span>') +
    '</span><span class="ap-t"><small>' +
    (one ? '成就解鎖' : '一次解鎖 ' + l.length + ' 項成就') +
    '</small><b>' +
    (one ? a.n : l.map((x) => x.n).join('、')) +
    '</b>' +
    (one && a.q ? '<q>' + a.q + '</q>' : '') +
    (one ? '<span>' + a.d + '</span>' : '') +
    '<em style="--v0:' +
    pc(n0) +
    ';--v:' +
    pc(n) +
    '"><u></u>' +
    (full && g ? '「' + g.g + '」全部達成 · ' : '') +
    n +
    ' / ' +
    all +
    '</em></span></button>'
  );
}

/** 排入這次解鎖的成就；讀舊存檔時可能一次很多項，併成一張 @param {typeof ACH_ALL} got */
function achPop(got) {
  const n0 = achGot() - got.length;
  if (got.length > 2) ACHP.q.push(achPopHTML(got, n0));
  else got.forEach((a, i) => ACHP.q.push(achPopHTML([a], n0 + i)));
  if (!ACHP.cur) achPopNext();
}

function achPopNext() {
  clearTimeout(ACHP.t);
  ACHP.cur = false;
  const el = $('achPop');
  if (!el) return void (ACHP.q.length = 0);
  el.hidden = true;
  el.innerHTML = '';
  if (!ACHP.q.length) return;
  ACHP.cur = true;
  if (TITLE.on || document.body.classList.contains('tacfx')) {
    ACHP.t = window.setTimeout(achPopNext, 700);
    return;
  }
  el.className = TAC.open ? 'is-tac' : '';
  el.innerHTML = ACHP.q.shift() || '';
  el.hidden = false;
  sfxAch();
  ACHP.t = window.setTimeout(achPopOut, ACHP_MS);
}
/** 收起目前這張，再換下一張 */
function achPopOut() {
  clearTimeout(ACHP.t);
  const el = $('achPop');
  if (el) el.classList.add('out');
  ACHP.t = window.setTimeout(achPopNext, ACHP_OUT);
}

document.addEventListener('click', (e) => {
  if (!evEl(e).closest('#achPop .ap')) return;
  achPopOut();
  // 戰術畫面與別的視窗開著時只收起來，不打斷手上的事
  if (TITLE.on || !titlePopFree()) return;
  titleOpen('ach', true);
  const f = document.querySelector('#title .ach.new');
  if (f) f.scrollIntoView({ block: 'center' });
});
