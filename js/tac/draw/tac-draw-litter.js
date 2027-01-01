// 擔架俯視圖：徒手抬的折疊擔架、有輪子的救護推床；躺在上面的人在 tac-draw-lying.js，長背板與捲式擔架另外畫
// 長度以 L 為單位，和 civLie 相同：頭朝 +x，床面約 2.1 L
'use strict';

/** 徒手抬的擔架：兩支鋁桿與橡膠握把、橫撐、橘色布面與縫線 @param {any} g @param {number} L */
function tacLitterFrame(g, L) {
  const { R } = tacPBrush(g, L),
    fine = tacPFine(g, L * 0.6);
  R(-1.2, -0.46, 2.46, 1.0, 'rgba(0,0,0,.34)', 0.12);
  for (const s of [-1, 1]) {
    R(-1.36, s * 0.47 - 0.05, 2.72, 0.1, '#aeb8c4', 0.05);
    for (const x of [-1.38, 1.14]) R(x, s * 0.47 - 0.07, 0.24, 0.14, '#1f2937', 0.06); // 握把
  }
  for (const x of [-1.0, 0.92]) R(x, -0.44, 0.08, 0.88, '#7c8794', 0.02); // 橫撐
  R(-1.05, -0.45, 2.1, 0.9, '#d9731a', 0.1);
  R(-1.0, -0.37, 2.0, 0.74, '#eef2f5', 0.07);
  if (!fine) return;
  for (const s of [-1, 1])
    for (let x = -0.9; x < 1; x += 0.3) R(x, s * 0.41 - 0.025, 0.14, 0.05, 'rgba(255,255,255,.55)', 0.02); // 布面縫線
  R(0.5, -0.29, 0.4, 0.58, '#ffffff', 0.09);
}

/**
 * 有輪子的救護推床：四個萬向輪、床架、活動護欄、頭尾推把、分段床墊與枕頭
 * @param {any} g @param {number} L @param {number} [hw] 半寬 @param {boolean} [rail] 護欄立起來
 */
function tacCotFrame(g, L, hw = 0.5, rail = false) {
  const { E, R } = tacPBrush(g, L),
    fine = tacPFine(g, L * 0.6);
  R(-1.1, -hw + 0.06, 2.28, hw * 2 + 0.02, 'rgba(0,0,0,.36)', 0.16);
  for (const x of [-0.88, 0.88])
    for (const s of [-1, 1]) {
      R(x - 0.1, s * (hw + 0.03) - 0.055, 0.2, 0.11, '#0b0f17', 0.05);
      if (fine) E(x, s * (hw + 0.03), 0.035, 0.03, '#94a3b8');
    }
  for (const s of [-1, 1]) R(-1.28, s * hw * 0.66 - 0.035, 2.56, 0.07, '#94a3b8', 0.03);
  R(-1.34, -hw * 0.72, 0.09, hw * 1.44, '#334155', 0.04); // 尾端推把
  R(1.25, -hw * 0.72, 0.09, hw * 1.44, '#334155', 0.04);
  R(-1.12, -hw, 2.24, hw * 2, '#e08a1e', 0.14);
  R(-1.05, -hw + 0.07, 2.1, hw * 2 - 0.14, '#263242', 0.1);
  R(-1.02, -hw + 0.1, 2.04, hw * 2 - 0.2, '#e6ecf1', 0.08);
  for (const x of [-0.42, 0.34]) R(x, -hw + 0.1, 0.035, hw * 2 - 0.2, 'rgba(71,85,105,.45)', 0); // 床墊分段
  R(0.46, -hw * 0.7, 0.46, hw * 1.4, '#ffffff', 0.1);
  if (fine) R(0.5, -hw * 0.56, 0.05, hw * 1.12, 'rgba(100,116,139,.25)', 0.02);
  if (rail) tacCotRail(g, L, hw);
}
/** 立起來的護欄：蓋在病人的手臂外側 @param {any} g @param {number} L @param {number} [hw] */
function tacCotRail(g, L, hw = 0.5) {
  const { R } = tacPBrush(g, L);
  for (const s of [-1, 1]) {
    R(-0.66, s * (hw + 0.005) - 0.035, 1.24, 0.07, '#d5dde6', 0.03);
    for (const x of [-0.62, -0.06, 0.5]) R(x, s * (hw - 0.01) - 0.05, 0.05, 0.1, '#64748b', 0.01);
  }
}
