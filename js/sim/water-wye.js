// 大轉小：攻擊水線這一端的操作（跟水源部署圖無關）。一條 65 mm 水帶接分水器，分成兩條 38 mm，整場多一條水線可以用
'use strict';
/** 接分水器要花的時間（模擬秒，現場約 90 秒） */
const WYE_SET = 9,
  /** 分出來的兩條合計用水（以一條 65 mm 為 1）、每條的水壓 */
  WYE_USE = 1.2,
  WYE_PF = 0.8;
/** 分水器已經接好 @param {Incident} inc */
const wyeOn = (inc) => !!(inc.wsp && inc.wsp.wye);
/** n 條水線合計用水，換算成幾條 65 mm @param {Incident} inc @param {number} n */
const wyeLoad = (inc, n) => (wyeOn(inc) && n >= 2 ? n - 2 + WYE_USE : n);
/** n 條水線合計滅火效果：分出來的兩條水壓較小 @param {Incident} inc @param {number} n */
const wyePower = (inc, n) => (wyeOn(inc) && n >= 2 ? n - 2 + 2 * WYE_PF : n);
/** 出水口能接幾條：每台幫浦車 2 條，接了分水器多 1 條 @param {Incident} inc @param {boolean} [on] */
function wyeOuts(inc, on) {
  const p = pumpsOn(inc) * 2;
  return p && (on === undefined ? wyeOn(inc) : on) ? p + 1 : p;
}
/** 以進水量算能帶幾條 @param {number} w 進水量換算成幾條 65 mm（含水箱緩衝） @param {boolean} on */
const wyeByFlow = (w, on) => (on && w >= WYE_USE ? Math.floor(w + 2 - WYE_USE + 1e-6) : Math.floor(w));

/** 現在接上分水器會多幾條，不會多時說明原因 @param {Incident} inc */
function wyeGain(inc) {
  const B = inc.tac,
    a = wspLineMax(inc, false),
    b = wspLineMax(inc, true);
  if (!pumpsOn(inc)) return { a, b, why: '還沒有幫浦車在現場' };
  if (inflowOf(inc) <= 0) return { a, b, why: '還沒接到水源，車上的水不夠再多一條' };
  if (B && !B.wui && !tacHydOK(inc, B)) return { a, b, why: '水源那一側沒有車佔水，車上的水不夠再多一條' };
  return { a, b, why: b > a ? '' : '進水不夠再多一條，先加強供水' };
}
/** 接上分水器 @param {Incident} inc */
function wyeDone(inc) {
  const w = wspOf(inc);
  w.wyeT = 0;
  w.wye = 1;
  inc.lineT = 0.01; // 戰略層下一步就把多的那條拉出去
  radio(inc, '現場', '大轉小完成：65 mm 水帶接上分水器，分成兩條 38 mm，多一條水線可以用。');
}
/** 收掉分水器：多的那條水線同時收回 @param {Incident} inc */
function wyeClose(inc) {
  const w = wspOf(inc);
  w.wye = 0;
  w.wyeT = 0;
  if (!inc.tac && inc.lines > 1) inc.lines = Math.min(inc.lines, Math.max(1, wspLineCap(inc)), recLines(inc));
  radio(inc, '現場', '收掉分水器，改回一條 65 mm，水線少一條。');
}
/** 玩家按「大轉小」：開始接、取消或收回；回傳給玩家看的一句話 @param {Incident} inc */
function wyeClick(inc) {
  if (!incWet(inc)) return '這個現場用不到水線';
  const w = wspOf(inc);
  if (w.wye) {
    w.wyeP = 1;
    wyeClose(inc);
    return '收掉分水器，水線少一條。';
  }
  if (w.wyeT) {
    w.wyeP = 1;
    w.wyeT = 0;
    return '取消大轉小，水線照原來的。';
  }
  const g = wyeGain(inc);
  if (g.why) return '現在不能大轉小：' + g.why + '。';
  w.wyeP = 1;
  w.wyeT = WYE_SET;
  radio(inc, '現場', '開始大轉小：65 mm 水帶接分水器，約 ' + tacRS(WYE_SET) + '。');
  return '開始接分水器，約 ' + tacRS(WYE_SET) + '後多一條水線。';
}
/** 每步：接分水器的倒數；水源組長在水夠、出水口不夠時自己接（玩家按過就不再插手） @param {Incident} inc @param {number} dt */
function wyeStep(inc, dt) {
  const w = wspOf(inc);
  if (!pumpsOn(inc)) {
    w.wye = 0;
    w.wyeT = 0;
    return;
  }
  if (w.wyeT) {
    w.wyeT -= dt;
    if (w.wyeT <= 0) wyeDone(inc);
    return;
  }
  if (w.wyeP || !inc.hooked || (w.wyeC || 0) > S.t || wspMgr(inc) !== 'off') return;
  const n = effLines(inc),
    q = inflowOf(inc);
  if (
    w.wye
      ? q < (inc.tac ? wagUse(inc, n) : wagFull(inc, n)) * 0.95 && !wspDown(inc)
      : n >= wyeOuts(inc) && n < recLines(inc) && wyeSpare(inc, n, q)
  ) {
    w.wyeC = S.t + 60;
    w.ivN = (w.ivN || 0) + 1;
    if (w.wye) wyeClose(inc);
    else {
      w.wyeT = WYE_SET;
      radio(inc, '水源組', '出水口都用完了，水還夠，開始大轉小多接一條水線。');
    }
  }
}
/** 進水量除了多一條，還留一成餘裕 @param {Incident} inc @param {number} n @param {number} q */
const wyeSpare = (inc, n, q) => !wyeGain(inc).why && q >= (n - 1 + WYE_USE) * LPS * 1.1;
/** 戰術現場分出來的是哪兩條：同一台車拉最多線的那台，最晚拉的兩條；兩條的水壓都打折 @param {TacticalState} B */
function wyeMark(B) {
  const by = {};
  let best = [];
  for (const q of B.sq) {
    q.wyP = 0;
    if (!B.wye || !q.line || q.src !== 'pump' || !tacHandLine(B, q) || TAC_WET_HEAVY[q.task] || q.task === 'trans')
      continue;
    const lu = q.lu || 0,
      l = (by[lu] = by[lu] || []);
    l.push(q);
    if (l.length > best.length) best = l;
  }
  if (best.length < 2) return;
  for (const q of best.sort((a, b) => a.lt - b.lt).slice(-2)) {
    q.wyP = 1;
    q.pf *= WYE_PF;
    (q.pfR = q.pfR || []).push(['分水器：兩條分一條 65 mm 的水 −' + Math.round((1 - WYE_PF) * 100) + '%', WYE_PF - 1]);
  }
}
/** 水線操作列：按鈕與一句說明 @param {Incident} inc @param {boolean} [tac] 戰術現場 */
function wyeHTML(inc, tac) {
  const w = wspOf(inc),
    g = wyeGain(inc),
    B = tac && inc.tac,
    // 現有的水線還沒人拿：先派組，不急著大轉小
    free = B && !w.wye ? tacCapAll(inc, B) - B.sq.filter((q) => q.line).length : 0,
    off = !w.wye && !w.wyeT && g.why,
    btn = w.wye ? '收掉分水器（少一條水線）' : w.wyeT ? '取消大轉小' : '大轉小：多一條水線',
    txt = w.wye
      ? g.b > g.a
        ? '已接分水器，多一條水線' + (tac ? '，派一組去拿' : '') + '。分出來的兩條水壓少兩成。'
        : '已接分水器，但' + (g.why || '進水不夠') + '。'
      : w.wyeT
        ? '正在接分水器，約 ' + tacRS(w.wyeT) + '後多一條水線。'
        : off
          ? g.why + '。'
          : (free > 0 ? '還有 ' + free + ' 條水線沒人拿，可以先派組去拿。' : '') +
            '一條 65 mm 接分水器，分成兩條 38 mm。最多可帶 ' +
            g.a +
            ' 線變 ' +
            g.b +
            ' 線，約 ' +
            tacRS(WYE_SET) +
            '接好；用水多約 ' +
            wspLpm(LPS * (WYE_USE - 1)) +
            ' L/min，兩條水壓少兩成。' +
            ((g.b - 2 + WYE_USE) * LPS > inflowOf(inc) ? '全部出水時進水跟不上，會用掉車上水箱的水。' : '');
  return (
    '<div class="wye"><button data-' +
    (tac ? 'twye' : 'wye') +
    '="1"' +
    (w.wye || w.wyeT ? ' class="on"' : '') +
    (off ? ' disabled' : '') +
    '>' +
    btn +
    '</button><div class="sub">' +
    txt +
    '</div></div>'
  );
}
