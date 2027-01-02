// 分隊平面圖：大型分隊的四樓。特搜、機場、港務、成德是自己的特色空間（stn-kind.js）；其他大型分隊由玩家選設施（stn-facilities-draw.js），
// 還沒選時是多出來的室內球場、曬衣場與健身角落，也堆著隊員的雜物
'use strict';

/** 四樓是空的（沒有特色空間、設施，也沒在施工）@param {number} si */
const stnTopEmpty = (si) => !stnKind(si) && !stnFac(si) && !(stnRec(si) || {}).w;

/** 四樓房間 @param {number} si @returns {[string, (g: any, R: any, c: any) => void]} */
function stnTopRoom(si) {
  const own = stnKindTop(stnKind(si)),
    r = stnRec(si);
  if (own) return /** @type {any} */ (own);
  if (r && r.w) return [STN_FAC[r.w.k].n + '（施工中）', stnRmTopWork];
  const k = stnFac(si);
  return k ? [STN_FAC[k].n, STN_FAC_DRAW[k]] : ['室內球場・曬衣場・健身', stnRmSpare];
}

/** 沒設設施的四樓：左邊半場籃球、中間曬衣場、右邊健身器材與隊員堆的雜物 */
function stnRmSpare(g, R, c) {
  const t = c.t || 0,
    cw = R.w * 0.4,
    cy = R.y + 12 + (R.h - 15) / 2;
  // 籃球：有人打球時在場上彈，沒人時停在角落
  const play = c.life && c.life.mode === 'gym' && !c.lead,
    k = Math.abs(Math.sin(t * 1.4)),
    bx = play ? R.x + 12 + k * (cw * 0.5) : R.x + cw - 4,
    by = play ? cy + Math.sin(t * 1.4) * 9 : R.y + R.h - 9;
  g.fillStyle = '#ea580c';
  g.beginPath();
  g.arc(bx, by, 2, 0, TAU);
  g.fill();
  // 曬衣場：兩排曬衣繩，制服、毛巾、床單隨風晃
  const x1 = R.x + cw + 12,
    x2 = R.x + R.w * 0.72;
  for (let row = 0; row < 2; row++) {
    const y = R.y + 18 + row * 22;
    g.strokeStyle = '#dfe4e5';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(x1, y);
    g.lineTo(x2, y);
    g.stroke();
    for (let j = 0; x1 + 4 + j * 10 < x2 - 8; j++) {
      g.fillStyle = ['#1e3a5f', '#f8fafc', '#7c2d12', '#bae6fd', '#1e3a5f'][(j + row * 2) % 5];
      const s = Math.sin(t * 1.1 + j + row) * 0.8;
      g.beginPath();
      g.moveTo(x1 + 4 + j * 10, y);
      g.lineTo(x1 + 11 + j * 10, y);
      g.lineTo(x1 + 11 + s + j * 10, y + 12);
      g.lineTo(x1 + 4 + s + j * 10, y + 12);
      g.fill();
    }
  }
}

/** 四樓施工：封板、梯子、油漆桶與兩名工人 */
function stnRmTopWork(g, R, c) {
  const t = c.t || 0;
  const lx = R.x + R.w * 0.52;
  const day = c.life && c.life.hr >= 8 && c.life.hr < 18;
  if (day)
    for (let k = 0; k < 2; k++)
      stnPerson(g, lx + 18 + k * 26, R.y + 26 + Math.sin(t * 0.8 + k * 2) * 5, k ? Math.PI : 0, {
        i: 70 + k,
        t,
        col: '#f5b81f',
        cloth: 'civ',
      });
}

/** 分隊頁：規模、車位、擴建與四樓設施（大型的一般分隊可以選） @param {number} si */
function stnSizeHTML(si) {
  const Z = STN_SIZES[stnSize(si)],
    n = stnParkN(si),
    r = stnRec(si),
    own = stnKindTop(stnKind(si));
  let h =
    '<div class="stn-size"><b>' +
    Z.n +
    '分隊</b><span>車位 <b class="mono' +
    (n >= Z.cap ? ' stn-warn' : '') +
    '">' +
    n +
    ' / ' +
    Z.cap +
    '</b></span>' +
    (stnSize(si) === 'L'
      ? '<span>四樓：' +
        (own ? own[0] : r && r.w ? STN_FAC[r.w.k].n + '施工中，第 ' + r.w.due + ' 天完工' : stnTopRoom(si)[0]) +
        '</span>'
      : '') +
    '</div>';
  h += stnExpHTML(si);
  if (!stnFacOpen(si) || (r && r.w)) return h;
  const k0 = stnFac(si);
  h +=
    (k0 ? '<div class="sub stn-facd">' + STN_FAC[k0].d + '</div>' : '') +
    '<button class="trfold" data-fold="stnFac">' +
    (UI_FOLD.stnFac ? '▴ 收合設施' : k0 ? '▾ 改成其他設施' : '▾ 選擇四樓設施') +
    '</button>';
  if (UI_FOLD.stnFac)
    h +=
      '<div class="ns-facs">' +
      Object.keys(STN_FAC)
        .filter((k) => k !== k0)
        .map(
          (k) =>
            '<button data-stnfac="' +
            k +
            '"' +
            (stnFacArm === si + ':' + k ? ' class="garm"' : '') +
            (stnFacWhy(k) || S.money < STN_FAC[k].cost
              ? ' disabled title="' + (stnFacWhy(k) || '經費不足') + '"'
              : '') +
            '>' +
            stnFacTxt(k) +
            (stnFacArm === si + ':' + k ? '<i class="stn-warn">再按一次就動工</i>' : '') +
            '</button>',
        )
        .join('') +
      '</div>' +
      (k0 ? '<div class="sub">改建期間「' + STN_FAC[k0].n + '」停用。</div>' : '');
  return h;
}

/** 設施選項的文字 @param {string} k */
const stnFacTxt = (k) =>
  '<b>' +
  STN_FAC[k].ic +
  ' ' +
  STN_FAC[k].n +
  '</b> <span class="mono">' +
  fmtMoney(STN_FAC[k].cost) +
  '・' +
  STN_FAC[k].days +
  ' 天</span><span class="sub">' +
  (stnFacWhy(k) ? '<b>' + stnFacWhy(k) + '。</b>' : '') +
  STN_FAC[k].d +
  '，每日維護 ' +
  fmtMoney(STN_FAC[k].up) +
  '</span>';
