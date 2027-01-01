// 臨危受命：分隊重建的介面（災害管理科清單、分隊畫面按鈕、平面圖的老舊與施工痕跡）
'use strict';

/** 額度與進度一行 */
function rbHeadHTML() {
  const nx = rbNextDay();
  return (
    '<div class="rb-hd"><span>重建額度 <b class="mono">' +
    rbLeft() +
    '</b></span><span class="sub">' +
    (nx ? '第 ' + nx + ' 天再撥 1 個' : '額度已全數撥下') +
    '</span><span>完成 <b class="mono">' +
    rbDoneN() +
    ' / ' +
    RB_NEED +
    '</b></span></div><div class="rb-bar"><i style="width:' +
    Math.round(rbProg() * 100) +
    '%"></i></div>'
  );
}

/** 狀態或「重建」按鈕 */
function rbBtnHTML(si) {
  const st = rbState(si);
  if (st === 'done') return '<span class="rb-ok">✓ 完成</span>';
  if (st === 'on') {
    const o = rbEnsure().on.find((x) => x.si === si);
    return '<span class="rb-on">施工中' + (o ? '・第 ' + (o.d0 + RB_DAYS) + ' 天完工' : '') + '</span>';
  }
  return (
    '<button data-rebuild="' +
    si +
    '"' +
    (rbLeft() ? '' : ' disabled') +
    ' aria-label="重建' +
    (si === RB_CC ? '勤指中心' : stnName(si)) +
    '">重建</button>'
  );
}

/** 分隊的判斷依據 */
function rbInfoTxt(si) {
  const I = rbInfo(si);
  if (I.fix) return SPOT[si].kind === 'usar' ? '特搜，支援全市' : '專責轄區，不列案量';
  return (
    (I.n ? '7 天 ' + I.n + ' 件' : '還沒有案件紀錄') +
    (I.avg ? '・平均到場 ' + I.avg + ' 秒' : '') +
    (I.ven ? '・大型場所 ' + I.ven + ' 處' : '')
  );
}

/** 災害管理科：重建清單，待重建的在前、依案量排序 */
function rbMgmtHTML() {
  if (!legacyRescue()) return '';
  const row = (si, n, d) =>
    '<div class="rb-row ' +
    rbState(si) +
    '"><div><b>' +
    n +
    '</b><span class="sub">' +
    d +
    '</span></div>' +
    rbBtnHTML(si) +
    '</div>';
  const ord = { on: 0, old: 1, done: 2 };
  const ls = SPOT.slice(0, NST0)
    .map((_, si) => ({ si, o: ord[rbState(si)], I: rbInfo(si) }))
    .sort((a, b) => a.o - b.o || b.I.n - a.I.n || b.I.ven - a.I.ven || a.si - b.si);
  return (
    '<div class="shopg">分隊重建</div>' +
    rbHeadHTML() +
    '<div class="sub" style="margin:4px 0 6px">市府出錢，每個地點 1 個額度、施工 ' +
    RB_DAYS +
    ' 天。施工中一半的車留下來出勤，其餘由鄰近分隊支援；完工後全隊的老車換成 Lv.1 新車。重建越多，民意和士氣才回得來。</div><div class="rb-list">' +
    row(RB_CC, '勤務指揮中心', '換新派遣系統，每件佔席 ' + CC_JOB_T * 2 + ' 秒 → ' + CC_JOB_T + ' 秒') +
    ls.map((x) => row(x.si, stnName(x.si), rbInfoTxt(x.si))).join('') +
    '</div>'
  );
}

/** 分隊畫面：這一隊的重建狀況 */
function rbStnHTML(si) {
  const st = rbState(si);
  if (!st || st === 'done') return '';
  const o = rbEnsure().on.find((x) => x.si === si);
  return (
    '<div class="rb-row ' +
    st +
    ' one"><div><b>' +
    (o ? '重建施工中' : '待重建') +
    '</b><span class="sub">' +
    (o ? (S.day > o.d0 ? '第二批' : '第一批') + '車輛換新中，其餘照常出勤' : rbInfoTxt(si) + '・剩餘額度 ' + rbLeft()) +
    '</span></div>' +
    rbBtnHTML(si) +
    '</div>'
  );
}

/** 平面圖：還沒重建的分隊牆角有水痕、裂縫、接漏水的桶子；施工中車庫口拉警示帶、放三角錐 */
function rbDrawWorn(g, L, W, H, st) {
  if (st !== 'old' && st !== 'on') return;
  g.save();
  for (let i = 0; i < 7; i++) {
    const x = 14 + hsh(i, 71) * (W - 40),
      y = L.gearY + 20 + hsh(i, 72) * (H - L.gearY - 40),
      r = 9 + hsh(i, 73) * 13;
    const s = g.createRadialGradient(x, y, r * 0.3, x, y, r);
    s.addColorStop(0, 'rgba(133,94,50,.05)');
    s.addColorStop(0.85, 'rgba(133,94,50,.2)');
    s.addColorStop(1, 'rgba(133,94,50,0)');
    g.fillStyle = s;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  g.strokeStyle = 'rgba(5,8,12,.75)';
  g.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    let x = 12 + hsh(i, 81) * (W - 30),
      y = L.gy + 14 + hsh(i, 82) * (H - L.gy - 40);
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 4; k++) g.lineTo((x += 4 + hsh(i * 9 + k, 83) * 6), (y += (hsh(i * 9 + k, 84) - 0.4) * 9));
    g.stroke();
  }
  // 走廊上接漏水的桶子
  g.fillStyle = '#3b82a6';
  g.beginPath();
  g.arc(W * 0.42, L.h1Y, 3.4, 0, TAU);
  g.fill();
  g.fillStyle = '#a9c6de';
  g.beginPath();
  g.arc(W * 0.42, L.h1Y, 2, 0, TAU);
  g.fill();
  if (st === 'on') {
    for (let x = 8; x < W - 8; x += 12) {
      g.fillStyle = (x / 12) & 1 ? '#111' : '#f5b81f';
      g.fillRect(x, L.gy + 1, Math.min(12, W - 8 - x), 3);
    }
    for (let k = 0; k < 4; k++) {
      const x = 20 + (k * (W - 40)) / 3;
      g.fillStyle = '#f97316';
      g.beginPath();
      g.arc(x, L.gy + 9, 3.4, 0, TAU);
      g.fill();
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(x, L.gy + 9, 1.5, 0, TAU);
      g.fill();
    }
  }
  g.restore();
}
