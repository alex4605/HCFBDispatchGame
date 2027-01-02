// 戰術側欄的內容：上方概況列與四個分頁（概況、水線、ICS、無線電）；只算目前打開的那一頁
// 接續檔：tac-side-hazards.js（化學物質、結構與氣體偵測的內容）、tac-side-water.js（水線、ICS 與無線電）
'use strict';
/** 概況列的小標籤 */
const tacChip = (k, v, c) =>
  '<span class="tch"><i>' + k + '</i><b' + (c ? ' style="color:' + c + '"' : '') + '>' + v + '</b></span>';
/** 概況列前兩格：依案類顯示火勢、水流、情緒、警力、洩漏等 */
function tacSideChips(B, nf) {
  const sumH = B.cells.reduce((a, x) => a + x.h, 0) + tacRoofSumH(B).sumH;
  const chip = tacChip;
  let c12;
  if (!nf)
    c12 =
      (B.out ? '' : chip(B.hoax ? '報案樓層' : '起火', tacFlr(B, B.of))) +
      chip(
        '火勢',
        B.hoax || (!B.peak && !sumH) ? '無' : Math.round((sumH / Math.max(0.001, B.peak, sumH)) * 100) + '%',
      );
  else if (B.water) {
    const W = B.water,
      subN = B.cells.filter((x) => x.sub).length;
    c12 =
      chip(
        '水流',
        !W.flow ? '靜止' : (W.flow >= 0.75 ? '急流' : W.flow >= 0.5 ? '中強流' : '緩流') + (W.dir > 0 ? ' →' : ' ←'),
      ) + (subN ? chip('水下失聯', subN + ' 名', 'var(--amb)') : '');
  } else if (B.psych) {
    const P = B.psych;
    const eC = P.emo >= 75 ? 'var(--red)' : P.emo >= 46 ? 'var(--amb)' : 'var(--grn)';
    const cC = P.cog >= 45 ? '#38bdf8' : '#c084fc';
    const vC = P.viol >= 75 ? 'var(--red)' : P.viol >= 45 ? 'var(--amb)' : '';
    const st = P.declined
      ? '已結案'
      : P.transported
        ? '已送醫'
        : P.phase === 'rtf'
          ? 'RTF控場'
          : P.phase === 'handover'
            ? '待約束'
            : P.doorLocked
              ? '🔒反鎖'
              : P.assessed
                ? '已評估'
                : '處置中';
    c12 =
      chip('情緒', Math.round(P.emo), eC) +
      chip('認知', Math.round(P.cog), cC) +
      chip(P.dvMode ? '施暴' : '暴力', Math.round(P.viol), vC) +
      chip(
        '狀態',
        st,
        P.phase === 'rtf' ? 'var(--red)' : P.transported ? 'var(--grn)' : P.doorLocked ? 'var(--amb)' : '',
      );
  } else if (B.rtf) {
    const act = B.rtf.threats.filter((t) => t.state !== 'down').length;
    const enr = B.rtf.polQ ? B.rtf.polQ.length : 0;
    const isF = B.rtf.mode === 'fist';
    c12 =
      chip(
        isF ? '衝突' : '威脅',
        act ? act + (isF ? ' 名互毆' : ' 名活動') : isF ? '已控場' : '已排除',
        act ? 'var(--red)' : 'var(--grn)',
      ) + chip('警力', B.rtf.pol.length + '/' + B.rtf.maxPol + ' 組' + (enr ? '（+' + enr + '途中）' : ''));
  } else if (B.chem && !B.chem.nochem) {
    c12 =
      (B.leak && B.leak.np
        ? chip('毒氣', tacGasLeft(B) ? '還沒散' : '已降低', tacGasLeft(B) ? 'var(--red)' : 'var(--grn)')
        : chip('洩漏', B.leak && B.leak.on ? '外洩中' : '已止漏', B.leak && B.leak.on ? 'var(--red)' : 'var(--grn)')) +
      chip(
        '防護',
        B.chemK ? (B.chem.lv ? ['', 'C', 'B', 'A'][B.chem.lv] + ' 級' : '消防衣（禁火源）') : '待辨識',
        B.chemK ? '' : '#b9a0ee',
      );
  } else if (B.lift) {
    c12 =
      chip('位置', tacFlr(B, B.of)) +
      chip('電梯', B.leak && B.leak.on ? '未斷電' : '已鎖定', B.leak && B.leak.on ? 'var(--red)' : 'var(--grn)');
  } else if (B.cells.some((x) => x.pin > 0 || x.rub)) {
    // 瓦礫不一定有人，跟真的被夾住的人分開數
    const pn = B.cells.filter((x) => x.pin > 0 && x.vic > 0).length,
      rb = B.cells.filter((x) => x.rub).length;
    c12 =
      (B.out ? '' : chip('位置', tacFlr(B, B.of))) +
      (pn ? chip('夾困', pn + ' 處', 'var(--amb)') : '') +
      (rb ? chip('瓦礫', rb + ' 處') : '');
  } else c12 = B.out ? '' : chip('位置', tacFlr(B, B.of));
  const jam = Math.max(0, ...B.cells.map((x) => x.crowd || 0));
  if (jam > 0.3) c12 += chip('人群', jam > 0.5 ? '擠到進不去' : '擁擠', jam > 0.5 ? 'var(--red)' : 'var(--amb)');
  return c12;
}
/** 側欄上方固定區：概況列、決策卡、結束條件與緊急提醒 */
function tacSideHead(inc, B, nf, noAcc) {
  const chip = tacChip,
    rit = B.sq.filter((q) => q.task === 'rit' || q.task === 'ritgo').map((q) => q.cs),
    rubble = B.cells.some((x) => x.rub),
    unk = B.cells.filter((x) => x.ty === 'room' && x.sl < 1).length,
    all = Math.max(B.vtot, B.resc + B.lost + (B.psych ? 0 : tacLeftN(B)));
  let h =
    tacHistOfferHTML(inc) +
    tacHistBannerHTML(inc, B) +
    '<div class="tstat">' +
    tacSideChips(B, nf) +
    (B.psych
      ? ''
      : (all
          ? chip('救出', B.resc + '／' + all + ' 人' + (B.lost ? ' · 罹難 ' + B.lost : ''), B.lost ? 'var(--red)' : '')
          : '') + (unk || !B.out ? chip('未搜', unk + (B.out ? ' 區' : ' 室')) : '')) +
    (tacNeedSCBA(B) || rubble || rit.length
      ? chip(
          'RIT',
          rit.length ? rit.join('、') : tacRitDone(B) ? '已解除' : '未編成',
          rit.length || tacRitDone(B) ? '' : 'var(--amb)',
        )
      : '') +
    '</div>';
  h += tacCloseHTML(inc, B);
  h += tacDuoHTML(B);
  h += tacDecHTML(B);
  if (tacRrHead(inc, B)) h += tacRrHTML(inc, B);
  h += trainGoalsHTML(inc);
  h += tacStratHTML(inc, B);
  h += tacFinishHTML(inc, B);
  h += tacIcpHTML(inc, B, noAcc);
  if (B.mayday)
    h +=
      '<div class="note" style="background:var(--red);color:#111">MAYDAY：' +
      B.sq
        .filter((q) => q.down)
        .map((q) => q.cs + ' ' + tacFlr(B, q.f))
        .join('、') +
      '</div>';
  if (B.lodd) h += '<div class="note">殉職 ' + B.lodd + ' 組</div>';
  return h;
}
/** 分頁：概況 @param {string[] | null} hs 幕僚建議（沒開設指揮站時沒有） */
function tacTabOverview(inc, B, nf, hs) {
  // 最常要找的放最前面：誰在哪裡等人救，再來才是建議（還沒開指揮站時，上方已經有開設按鈕）
  let h =
    tacBriefHTML(B) +
    tacFocusHTML(inc, B) +
    tacIllHTML(inc, B) +
    tacRescHTML(B) +
    (hs
      ? '<div class="hd mt">幕僚建議</div>' +
        (hs.length
          ? hs.map((x) => '<div class="thint">' + esc(x) + '</div>').join('')
          : '<div class="sub">目前沒有特別建議。</div>')
      : '');
  h += tacLineHTML(inc, B);
  if (!tacRrHead(inc, B)) h += tacRrHTML(inc, B);
  h += tacScSideHTML(inc, B);
  h += tacChemHTML(inc, B, nf);
  h += tacStructHTML(inc, B, nf);
  h += tacGasLogHTML(B);
  // 車輛動態與呼叫支援在「現場車輛」面板（tac-fleet-ui.js）
  return h + tacAskHTML(inc, B);
}
