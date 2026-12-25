// 調車清單：選一種車，逐台挑；每一列都寫出從哪裡來、多久到、之後會怎樣
'use strict';
let borrowOn = false,
  /** 正在挑哪一種車、為哪個案件挑、自家待命的車是否全部展開 */
  borrowK = 'pump',
  borrowInc = 0,
  borrowAll = false;

const BORROW_SRC = [
  ['own', '自家', '空', '那一區下一件會晚到'],
  ['case', '別的案件上', '空', '那個現場變慢'],
  ['rest', '車在、人休假', '累', '召回後幾天排班變薄'],
  ['vol', '義消', '慢', '能做的事有限'],
  ['hvy', '民間機具', '慢', '能做的事有限'],
  ['ma', '鄰縣', '欠', '改天對方來要'],
];

/** 打開清單 @param {Incident} inc @param {string} [k] TAC_REQ 的車種鍵 */
function borrowOpen(inc, k) {
  if (!inc || inc.train) return;
  borrowOn = true;
  borrowInc = inc.id;
  borrowAll = false;
  if (k) borrowK = k;
  borrowRender();
}
function borrowClose() {
  borrowOn = false;
  borrowRender();
}

/** 一列：車、多久到、後果 @param {BorrowRow} r */
function borrowRowHTML(r) {
  const amb = r.u && isAmb(r.u) && (tpFree(r.u.si) > 0 || civHasPhoenix(r.u.si));
  return (
    '<div class="brow"><div><b>' +
    esc(r.n) +
    '</b><span class="sub">' +
    esc(r.sub) +
    '</span></div><span class="mono">' +
    fmt(r.eta) +
    '</span><span class="bbtn"><button data-bgo="' +
    r.id +
    '">叫這台</button>' +
    (amb ? '<button data-bgo="' + r.id + '" data-mode="ALS">ALS</button>' : '') +
    '</span></div>'
  );
}
/** @param {BorrowRow[]} L */
function borrowGroupHTML(L) {
  return BORROW_SRC.map(([src, n, fx, why]) => {
    const rows = L.filter((r) => r.src === src);
    if (!rows.length) return '';
    const cut = borrowAll ? rows.length : 4;
    return (
      '<section class="bsec"><div class="roet"><span>' +
      n +
      '</span><span class="bfx b-' +
      src +
      '">' +
      fx +
      '</span><span class="sub">' +
      why +
      '</span></div>' +
      rows.slice(0, cut).map(borrowRowHTML).join('') +
      (rows.length > cut ? '<button class="bmore" data-ball="1">其餘 ' + (rows.length - cut) + ' 台</button>' : '') +
      '</section>'
    );
  }).join('');
}
function borrowHTML(inc) {
  const L = borrowList(inc, borrowK);
  return (
    '<div class="roebox bbox"><div class="roehd"><div><b>調車</b><div class="sub">' +
    esc(KIND[inc.k].n) +
    '・現場與途中共 ' +
    S.units.filter((u) => u.inc === inc.id).length +
    ' 車</div></div><button data-bclose="1">關閉</button></div><div class="roescope">' +
    TAC_REQ.map(
      ([k, n]) => '<button data-bk="' + k + '"' + (k === borrowK ? ' class="on"' : '') + '>' + n + '</button>',
    ).join('') +
    '</div>' +
    (borrowGroupHTML(L) || '<div class="sub">這種車的路都過不去現場，換一種小一點的車。</div>') +
    '<div class="sub">人情帳：' +
    Object.keys(MA_CTY)
      .map((c) => MA_CTY[c] + ' ' + maLedTxt(c))
      .join('；') +
    '</div></div>'
  );
}
function borrowRender() {
  const el = $('borrow'),
    inc = findInc(borrowInc);
  if (!inc) borrowOn = false;
  el.classList.toggle('open', borrowOn);
  el.innerHTML = borrowOn ? borrowHTML(inc) : '';
}
$('borrow').addEventListener('click', (e) => {
  const b = evEl(e).closest('[data-bgo],[data-ball],[data-bclose],[data-bk]'),
    inc = findInc(borrowInc);
  if (e.target === $('borrow') || !inc || (b && b.dataset.bclose)) {
    borrowClose();
    return;
  }
  if (!b) return;
  const D = b.dataset;
  if (D.bk) borrowK = D.bk;
  if (D.bk) borrowAll = false;
  if (D.ball) borrowAll = true;
  if (D.bgo && borrowGo(inc, D.bgo, D.mode)) {
    sfxPtt('disp');
    if (inc.tac) tacEvt(inc, inc.tac, 'milestone', msg);
  }
  borrowRender();
  if (TAC.open) {
    tSideH = '';
    tacUI();
  }
});
