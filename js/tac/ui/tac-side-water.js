// 戰術側欄的分頁：水線、ICS 與無線電
'use strict';

/** 正在出水的小組 @param {TacticalState} B */
const tacFlowing = (B) => B.sq.filter((q) => q.line && q.pf > 0 && !(q.burst > 0));
/** 分頁：水線，只有沒有「水源」按鈕的案件（訓練、車禍的戒護水線）才出現。供水的細節與操作都在水源部署圖，這裡只留狀態、警示與有問題的水線 @param {number} L 可用水線數 */
function tacTabWater(inc, B, L) {
  const h = '<div class="hd mt">水源與水線</div><div class="twater">' + tacWaterHTML(inc, B, L, false) + '</div>',
    b = wmBtnHTML(inc);
  // 桌機側欄最上面已經有「水源」按鈕，這裡不重複放；手機的態勢面板會蓋住底部按鈕，所以留著
  return b && !isMob() && tacWaterOn(inc, B) ? h.replace('<div class="wsmap">' + b + '</div>', '').replace(b, '') : h;
}
/** 水量、水壓的橫條 @param {number} v @param {string} c */
const tacWaterBar = (v, c) =>
  '<span class="tbar"><i style="width:' +
  Math.round(Math.max(0, Math.min(1, v)) * 100) +
  '%;background:' +
  c +
  '"></i></span>';
/** 水源與水線的內容 @param {Incident} inc @param {TacticalState} B @param {number} L @param {boolean} map 放在水源部署圖裡（完整版） */
function tacWaterHTML(inc, B, L, map) {
  const tp = tankPool(inc),
    inflow = Math.round(inflowOf(inc)),
    flowing = tacFlowing(B),
    full = map || !wmBtnHTML(inc);
  const use = wagUse(inc, effLines(inc)),
    hyd = B.hyd,
    hydU = hyd && B.sq.find((q) => q.ty === 'pump' && q.tside === hyd.side && !q.tmv);
  const bar = tacWaterBar;
  let h = '';
  const card = map ? wspCardHTML(inc, use, L, 'map') : wspBriefHTML(inc, use, L, true);
  // 有供水鏈卡片時，水源與供水／用水已在卡片摘要列，不重複列
  if (!card)
    h +=
      '<div class="row"><span>水源</span><span>' +
      (B.hyd
        ? tacHydN(B) +
          ' ' +
          TAC_SDN[B.hyd.side] +
          '側 ' +
          B.hyd.d +
          ' m · ' +
          (hydU
            ? '<b style="color:var(--grn)">' + hydU.cs + (B.hyd.draft ? ' 吸水' : ' 佔水') + '</b>'
            : '<b style="color:var(--red)">未佔水，只能用水箱</b>')
        : wspSrc(inc).kind === 'shuttle'
          ? '無消防栓，幫浦車輪流補水'
          : wspSrc(inc).kind === 'fill'
            ? '無消防栓，水庫車循環送水'
            : '—') +
      '</span></div>';
  h += tenderHTML(inc, map);
  h += card;
  if (!card)
    h +=
      '<div class="row"><span>供水／用水</span><span>' +
      wspLpm(inflow) +
      ' / ' +
      wspLpm(use) +
      ' L/min ' +
      bar(inflow ? use / inflow : use ? 1 : 0, use > inflow ? 'var(--red)' : 'var(--blu)') +
      '</span></div>';
  if (tp[1])
    h +=
      '<div class="row"><span>車上水箱</span><span>' +
      Math.round((tp[0] / tp[1]) * 100) +
      '% ' +
      bar(tp[0] / tp[1], tp[0] / tp[1] < 0.25 ? 'var(--red)' : 'var(--blu)') +
      '</span></div>';
  h += wuRowHTML(inc);
  if (B.sp)
    h +=
      '<div class="row"><span>送水口</span><span>' +
      TAC_SDN[B.sp.side] +
      '側 ' +
      (B.sp.on ? '<b style="color:var(--grn)">加壓中</b>' : '未接') +
      '</span></div>';
  h +=
    '<div class="row"><span>水線</span><span>出水 ' +
    flowing.length +
    ' · 佈設 ' +
    B.sq.filter((q) => q.line).length +
    ' / 可用 ' +
    L +
    ' 線</span></div>';
  h += (map ? '' : wyeHTML(inc, true)) + wagFoamHTML(inc, B);
  return h + tacLineRows(inc, B, L, map, full);
}
/**
 * 每條水線的水壓與不足的原因 @param {any} inc @param {any} B @param {number} L 可用水線數
 * @param {boolean} map 放在水源部署圖裡 @param {boolean} full 全部列出；否則只列有問題的
 */
function tacLineRows(inc, B, L, map, full) {
  let h = '';
  const bar = tacWaterBar;
  const all = B.sq.filter((q) => q.ty !== 'ladder' && (q.line || TAC_WET[q.task])),
    ls = full ? all : all.filter((q) => q.burst > 0 || !q.line || q.pf < 0.7);
  for (const q of ls) {
    const st =
      q.burst > 0
        ? ['燒破', 'var(--red)']
        : !q.line
          ? [tacHandLine(B, q) && !q.hl ? '還沒拿到水線' : '扁帶・未分到水', 'var(--fg3)']
          : q.pf <= 0
            ? ['扁帶・無壓', 'var(--fg3)']
            : [Math.round(q.pf * 100) + '%', q.pf >= 0.7 ? 'var(--blu)' : q.pf >= 0.4 ? 'var(--amb)' : 'var(--red)'];
    // 圖上的水線一律由攻擊車出去，這裡跟圖上寫一樣的車
    const lu = map ? wmLineCar(inc, +(q.lu || q.u)) : null,
      sup = (lu || B.sq.find((x) => x.u === q.lu) || q).cs;
    const srcTxt =
      q.src === 'sp' && q.line
        ? '連結送水管'
        : q.task === 'cover'
          ? q.hull !== undefined
            ? tacShipCoolNm(q)
            : '鄰棟周界防護'
          : '自 ' + sup + (q.lent || q.inEnt ? ' · ' + TAC_SDN[(q.lent || q.inEnt).side] + '側入口' : '');
    h +=
      '<div class="tline"><b class="mono">' +
      q.cs +
      '</b><span class="sub">' +
      srcTxt +
      (q.line ? ' · ' + q.len + ' 條' : '') +
      (q.wyP ? ' · 分水器' : '') +
      (q.line && q.fs < 0.97 ? ' · <b style="color:var(--amb)">分流 ' + Math.round(q.fs * 100) + '%</b>' : '') +
      '</span>' +
      '<span>' +
      bar(q.line ? q.pf : 0, st[1]) +
      ' <b style="color:' +
      st[1] +
      '">' +
      st[0] +
      '</b></span>' +
      tacLineWhy(inc, B, q, L, sup) +
      '</div>';
  }
  return h;
}
/** 概況分頁：有問題的水線與大轉小。水源、供水量與正常的水線都在「水源」面板 @param {any} inc @param {any} B */
function tacLineHTML(inc, B) {
  if (B.done || !tacWaterOn(inc, B)) return '';
  const w = wspOf(inc),
    // 還有水線沒人拿時先派組，不急著大轉小
    free = tacCapAll(inc, B) - B.sq.filter((/** @type {any} */ q) => q.line).length,
    h =
      (w.wye || w.wyeT || (!wyeGain(inc).why && free <= 0) ? wyeHTML(inc, true) : '') +
      tacLineRows(inc, B, tacCapAll(inc, B), false, false);
  return h ? '<div class="hd mt">水線</div><div class="twater">' + h + '</div>' : '';
}
/** 分頁：ICS（救護與編組） */
function tacTabIcs(inc, B) {
  // 傷患集結與後送
  const cnt = { red: 0, yellow: 0, green: 0 };
  for (const p of B.pts) cnt[p.sev]++;
  const amb = onScene(inc).reduce((a, u) => a + (u.st === 'work' ? ambSeats(u) : 0), 0),
    ambF = tacAmbFree(inc, B);
  let h =
    '<div class="hd mt">傷患集結與後送</div><div class="row" style="padding:2px 0;flex-wrap:wrap;gap:6px"><span>' +
    '<span class="tag" style="background:var(--red)">紅 ' +
    cnt.red +
    '</span> <span class="tag" style="background:var(--amb)">黃 ' +
    cnt.yellow +
    '</span> <span class="tag" style="background:var(--grn)">綠 ' +
    cnt.green +
    '</span></span>' +
    '<span class="sub">救護車還能載 ' +
    ambF +
    ' / 全部 ' +
    amb +
    ' 人 · 已送醫 ' +
    B.tx +
    (B.noTx ? ' · 免送醫 ' + B.noTx : '') +
    '</span></div>';
  if (B.pts.length && !ambF)
    h +=
      '<div class="row" style="gap:6px"><span style="color:var(--red)">傷患在等後送，傷勢持續惡化</span><button data-treq="amb">叫救護車</button></div>';
  // ICS 架構圖：指揮站、幕僚（安全官、聯訪處）、作業組、後勤組、救護組；每個方塊可開關（站點開設／撤除、職務指派／解除）
  h += tacIcsHTML(inc, B);
  return h;
}
/** 分頁：無線電（含周邊） */
function tacTabRadio(inc, B, nf) {
  let h =
    '<div class="hd mt">周邊</div><div class="sub">' +
    TAC_SIDES.map((x) => {
      const d = B.sd[x],
        showE = B.exp[x] !== undefined && (!nf || B.exp[x] > 0 || B.expL[x]);
      return (
        TAC_SDN[x] +
        ' ' +
        (d.road ? d.nm + (d.big ? '' : '（大型車禁入）') : d.nm) +
        (showE
          ? B.expL[x]
            ? '<b style="color:var(--red)"> 已延燒</b>'
            : ' 受熱 ' +
              Math.round(B.exp[x] * 100) +
              '%' +
              (B.sq.some((q) => q.task === 'cover' && q.cside === x) ? '・防護中' : '')
          : '')
      );
    }).join('　') +
    '</div>';
  h += '<div class="hd mt">無線電</div><div class="tlog">';
  for (const l of inc.log.slice(-30).reverse())
    h += '<div class="' + (l.w === '台' ? 'lt' : l.w === '民' ? 'lm' : 'lf') + '">' + esc(l.s) + '</div>';
  h += '</div>';
  return h;
}
