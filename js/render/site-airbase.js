// 岡原空軍基地與空軍官校俯視圖：上方跑道與平行滑行道，左下戰鬥機聯隊，右下官校校區
// 佔地由 world-shape.js 的 HOLD.afb 決定；跑道與滑行道的位置寫在 AFB，夜間燈光（site-lights.js）用同一組數字
'use strict';

/** 飛行場（基地座標）：r0～e 跑道起訖、ry 跑道、ty 平行滑行道、links 聯絡道、tower 塔台 */
const AFB = { r0: 1.8, e: 24.2, ry: 0.95, ty: 2.7, links: [1.9, 7.6, 17.2, 23.1], tower: [13.55, 4.55] };
/** 官校從哪裡開始 */
const AFB_ACAD = 14.35;

/** 塔台：八角形底座與玻璃管制室 */
function siteTower(s, x, y) {
  s.O(x + 0.05, y + 0.07, 0.24, 0.24, 'rgba(0,0,0,.35)');
  s.O(x, y, 0.24, 0.24, '#cbd5dc');
  s.O(x, y, 0.17, 0.17, '#2f5063');
  s.O(x, y, 0.07, 0.07, '#e8ecef');
}
function airbaseField(s, W, g) {
  const { r0, e, ry, ty, links } = AFB;
  for (let i = 0; i < 9; i++) s.R(0, 0.1 + i * 0.3, W, 0.12, 'rgba(255,255,255,.012)');
  // 兩端的緩衝鋪面與箭頭
  for (const f of [0, 1]) {
    const a = f ? e : 0.12,
      b = f ? W - 0.12 : r0;
    s.R(a, ry - 0.06, b - a, 1.12, '#33363a');
    for (let i = 0; i < 4; i++) {
      const x = f ? e + 0.3 + i * 0.4 : r0 - 0.3 - i * 0.4,
        d = f ? 0.22 : -0.22;
      s.L([[x + d, ry + 0.12], [x, ry + 0.5], [x + d, ry + 0.88]], 'rgba(216,184,74,.55)', 0.03); // prettier-ignore
    }
  }
  runwayArt(s, r0, ry, e - r0, 1, 8);
  siteText(g, r0 + 0.98, ry + 0.5, Math.PI / 2, '09', 0.42);
  siteText(g, e - 0.98, ry + 0.5, -Math.PI / 2, '27', 0.42);
  for (const x of [r0 + 3, e - 3]) {
    // 攔截索：緊急時鉤住戰機
    s.R(x, ry - 0.1, 0.018, 1.2, '#1a1a1a');
    for (const y of [ry - 0.2, ry + 1.06]) s.R(x - 0.08, y, 0.18, 0.12, '#d8b84a');
  }
  for (const x of links) {
    s.R(x + 0.14, ry + 0.98, 0.72, ty - ry - 0.8, '#404448');
    s.R(x + 0.49, ry + 1, 0.02, ty - ry - 0.5, '#d8b84a');
    for (const q of [0.38, 0.43]) s.R(x + 0.16, ry + 1 + q, 0.68, 0.018, '#d8b84a');
    s.R(x + 0.02, ry + 1.38, 0.1, 0.08, '#b3261e');
  }
  s.R(r0, ty + 0.15, e - r0, 0.7, '#404448');
  s.R(r0 + 0.1, ty + 0.49, e - r0 - 0.2, 0.02, '#d8b84a');
  for (const [x, y] of airfieldPapi(AFB)) s.R(x - 0.05, y - 0.04, 0.1, 0.08, '#e07a2c');
  // 風向袋
  s.O(12.4, 2.3, 0.18, 0.18, '#e8e4d8', 0.03);
  s.P([[12.4, 2.26], [12.76, 2.18], [12.76, 2.34], [12.4, 2.36]], '#e07a2c'); // prettier-ignore
}
/** 戰鬥機聯隊：停機線、機堡、棚廠、油庫、防空飛彈與營舍 */
function airbaseWing(s, H, g) {
  s.R(0.4, 3.55, 12.7, 1.6, '#4f5356');
  for (let x = 1; x < 13; x += 0.8) s.R(x, 3.55, 0.008, 1.6, 'rgba(0,0,0,.2)');
  for (let i = 0; i < 10; i++) {
    const x = 0.95 + i * 0.8;
    s.R(x - 0.006, 3.55, 0.012, 1.2, 'rgba(216,184,74,.7)');
    milV(g, x, 4.34, -Math.PI / 2, 0.76, 0, (q, P) => milJet(q, P));
    if (i % 3 === 1) s.B(x + 0.32, 4.62, 0.13, 0.08, '#c9a23a');
  }
  for (const x of [9.85, 11.95]) milV(g, x, 4.36, -Math.PI / 2, 1.5, 0, (q, P) => milCargo(q, P));
  artTruck(g, 4.5, 4.96, 0, 'fuel', 5);
  artTruck(g, 10.9, 4.98, Math.PI, 'fuel', 6);
  siteTower(s, AFB.tower[0], AFB.tower[1]);
  siteBlock(s, 13.2, 4.95, 0.86, 0.5, '#808b95', 81);
  // 機堡：拱頂掩體，正面敞開處露出機頭
  s.R(0.4, 5.15, 9.7, 0.22, '#404448');
  for (let i = 0; i < 10; i++) {
    const x = 0.5 + i * 0.97;
    s.R(x + 0.06, 5.52, 0.78, 0.86, 'rgba(0,0,0,.32)');
    s.R(x, 5.44, 0.78, 0.86, '#5f6b52');
    for (let q = 0; q < 6; q++)
      s.R(x + q * 0.13, 5.44, 0.065, 0.86, 'rgba(255,255,255,' + (0.05 + 0.035 * Math.min(q, 5 - q)) + ')');
    s.R(x + 0.08, 5.38, 0.62, 0.1, '#1b1f1d');
    if (i % 3 !== 2) s.P([[x + 0.34, 5.46], [x + 0.39, 5.24], [x + 0.44, 5.46]], '#98a2ab'); // prettier-ignore
  }
  // 基地消防班：面向停機坪待命
  siteHall(s, 10.4, 5.72, 1.7, 0.6, '#7c4a42');
  s.R(10.4, 5.36, 1.7, 0.36, '#4a4c50');
  for (let i = 0; i < 4; i++) {
    s.B(10.52 + i * 0.4, 5.4, 0.16, 0.3, '#d0402f');
    s.R(10.54 + i * 0.4, 5.42, 0.12, 0.05, '#1e293b');
  }
  milRoad(s, 0.3, 6.5, 13.8, 0.18);
  milRoad(s, 12.5, 6.66, 0.18, H - 6.7);
  // 修護棚廠：一座門開著
  siteHall(s, 0.5, 6.86, 1.7, 1.0, '#66727d');
  siteHall(s, 2.36, 6.86, 1.7, 1.0, '#5f6b76');
  s.R(0.62, 6.8, 1.46, 0.1, '#1b1f1d');
  milV(g, 3.2, 8.3, -Math.PI / 2, 0.76, 0, (q, P) => milJet(q, P));
  s.R(2.7, 8.72, 1.0, 0.04, '#d8b84a');
  // 防空飛彈陣地
  for (const [x, y] of [
    [0.8, 8.38],
    [1.8, 8.38],
  ]) {
    s.O(x, y, 0.42, 0.36, '#6a5c42');
    s.O(x, y, 0.32, 0.27, '#4d4a3e');
    milV(g, x, y, -0.8, 0.36, 0, (q, P) => milTruck(q, P, P * 0.36, 'bench', 9));
    for (let i = 0; i < 2; i++) s.L([[x - 0.1, y + 0.06 + i * 0.06], [x + 0.08, y - 0.12 + i * 0.06]], '#e8e4d8', 0.025); // prettier-ignore
  }
  // 油庫
  s.R(4.3, 6.88, 1.9, 0.94, '#6b685c');
  s.R(4.35, 6.93, 1.8, 0.84, '#4a4b44');
  for (let i = 0; i < 3; i++) {
    const x = 4.68 + i * 0.57;
    s.O(x + 0.04, 7.4, 0.24, 0.24, 'rgba(0,0,0,.35)');
    s.O(x, 7.35, 0.24, 0.24, '#d6d3c7');
    s.O(x, 7.35, 0.16, 0.16, '#ebe9df');
  }
  // 營舍、聯隊部、車場
  for (let i = 0; i < 10; i++) siteHut(s, 6.5 + (i % 2) * 1.2, 6.9 + Math.floor(i / 2) * 0.38, 1.06, 0.25, '#6e7a63');
  siteBlock(s, 9.1, 6.92, 2.9, 0.56, '#8d97a0', 82);
  siteText(g, 10.55, 7.21, 0, '戰鬥機聯隊', 0.18, 'rgba(30,38,46,.75)');
  s.R(9.1, 7.62, 2.9, 0.36, '#69675c');
  milFlag(s, 10.5, 7.8);
  siteLot(s, 9.1, 8.16, 2.9, 0.46, 9, '#4a4a44', (x, y, i) =>
    i < 6
      ? artHmv(g, x, y, -Math.PI / 2, 21 + i, i % 2 ? 'turret' : 'open')
      : artApc(g, x, y, -Math.PI / 2, 24 + i, 0.2),
  );
  siteLot(s, 4.3, 8.1, 1.9, 0.6, 6, '#4a4a44', (x, y, i) => artTruck(g, x, y, -Math.PI / 2, i % 2 ? 'canvas' : 'box', 30 + i)); // prettier-ignore
  siteHut(s, 12.9, 6.9, 1.1, 0.26, '#6e7a63');
  siteHut(s, 12.9, 7.3, 1.1, 0.26, '#6e7a63');
}
/** 展示機：水泥基座上的退役戰機 */
function displayJet(s, g, x, y, a, col) {
  s.O(x, y, 0.4, 0.4, '#8f8a78');
  s.O(x, y, 0.35, 0.35, '#4b6a3d');
  milV(g, x, y, a, 0.6, 0, (q, P) => milJet(q, P, col));
}
/** 空軍官校：教練機停機坪、校部大樓、閱兵場、學生宿舍、田徑場與泳池 */
function airAcademy(s, W, H, g) {
  const x = AFB_ACAD;
  s.R(x - 0.06, 3.6, 0.03, H - 3.66, '#a9a698');
  // 教練機：藍白塗裝，比戰機小
  s.R(x + 0.2, 3.55, 5.3, 1.0, '#54585b');
  for (let i = 0; i < 8; i++) {
    const q = x + 0.6 + i * 0.64;
    s.R(q - 0.006, 3.55, 0.012, 0.8, 'rgba(216,184,74,.7)');
    milV(g, q, 4.06, -Math.PI / 2, 0.56, 0, (c, P) => milJet(c, P, '#e4e8ec'));
  }
  siteHall(s, x + 5.75, 3.68, 1.1, 0.8, '#6d86a0');
  siteHall(s, x + 7.0, 3.68, 1.1, 0.8, '#6d86a0');
  siteBlock(s, x + 8.4, 3.72, 2.9, 0.42, '#b9b2a2', 83); // 飛行訓練中心
  siteText(g, x + 9.85, 3.94, 0, '飛行訓練中心', 0.16, 'rgba(40,40,36,.75)');
  // 閱兵場、司令台與學生方隊
  s.R(x + 0.25, 4.8, 5.1, 1.66, '#5e5c52');
  s.L([[x + 0.33, 4.88], [x + 5.27, 4.88], [x + 5.27, 6.38], [x + 0.33, 6.38], [x + 0.33, 4.88]], 'rgba(235,232,215,.4)', 0.014); // prettier-ignore
  s.B(x + 1.9, 4.84, 1.8, 0.2, '#b5b0a2');
  s.R(x + 1.9, 4.84, 1.8, 0.08, '#24508a');
  for (let i = 0; i < 5; i++) artSquad(g, x + 0.72 + i * 0.92, 5.66, 6, 6, 'infantry', -Math.PI / 2);
  siteTrack(s, x + 2.55, 7.68, 2.2, 1.02, '#3d6a8a');
  // 校門大道：兩旁行道樹，盡頭是校部大樓
  s.R(x + 5.62, 4.62, 0.3, H - 4.66, '#55574f');
  s.R(x + 5.92, 5.9, 5.6, 0.2, '#55574f');
  siteBlock(s, x + 6.3, 4.72, 5.0, 0.52, '#c9bfa8', 84);
  siteBlock(s, x + 8.2, 4.66, 1.2, 0.86, '#d8d0bc', 85);
  siteText(g, x + 8.8, 5.1, 0, '空軍官校', 0.25, 'rgba(36,60,100,.9)');
  s.R(x + 7.7, 5.56, 2.2, 0.32, '#8f8a78');
  milFlag(s, x + 8.8, 5.74);
  displayJet(s, g, x + 6.95, 5.58, -0.6, '#6f7a62');
  displayJet(s, g, x + 10.65, 5.58, -2.5, '#8a93a0');
  // 教學大樓（回字形）、圖書館、學生宿舍
  siteBlock(s, x + 6.2, 6.3, 2.0, 0.34, '#bfb49c', 86);
  siteBlock(s, x + 6.2, 7.1, 2.0, 0.34, '#bfb49c', 87);
  siteBlock(s, x + 6.2, 6.3, 0.34, 1.14, '#b5aa92', 88);
  siteBlock(s, x + 7.86, 6.3, 0.34, 1.14, '#b5aa92', 89);
  s.R(x + 6.6, 6.7, 1.2, 0.36, '#4b7a3d');
  for (let i = 0; i < 4; i++) siteBlock(s, x + 8.6, 6.3 + i * 0.6, 1.5, 0.34, '#a8764f', 90 + i);
  // 體育館、泳池、球場
  siteHall(s, x + 10.35, 6.3, 1.05, 0.86, '#7d97a8');
  s.R(x + 10.35, 7.34, 1.05, 0.56, '#a9a698');
  s.R(x + 10.42, 7.41, 0.91, 0.42, '#2f86a8');
  for (let i = 1; i < 5; i++) s.R(x + 10.42, 7.41 + i * 0.084, 0.91, 0.009, 'rgba(255,255,255,.55)');
  for (let i = 0; i < 2; i++) siteCourt(s, x + 6.2 + i * 1.04, 7.66, 0.96, 0.52, i ? '#3f7a6a' : '#9a5b3f');
  siteLot(s, x + 6.2, 8.34, 2.0, 0.38, 10, '#4a4c50', (q, y, i) => i % 4 !== 2 && artCiv(g, q, y, i % 2 ? Math.PI / 2 : -Math.PI / 2, i % 3 ? 'sedan' : 'suv', 40 + i)); // prettier-ignore
  artCiv(g, x + 10.75, 8.3, 0, 'bus', 7);
  // 校門
  siteGate(s, g, x + 5.76, H - 0.16, Math.PI / 2);
}
function airbaseArt(s, W, H, m, g) {
  const p = sitePlan(s);
  s.R(0, 0, W + 0.1, H + 0.1, '#35432f');
  airbaseField(p, W, g);
  airbaseWing(p, H, g);
  s.R(AFB_ACAD, 4.58, W - AFB_ACAD, H - 4.58, '#3c5038'); // 官校的草坪比較整齊
  airAcademy(p, W, H, g);
  p.used.push([0, 0, W, AFB.ty + 0.9]); // 跑道附近不種樹
  p.plant(0.3, 5.2, 13.8, H - 5.3, 0.46, 0.085);
  p.plant(AFB_ACAD, 4.6, W - AFB_ACAD - 0.1, H - 4.7, 0.36, 0.085);
  siteFence(s, W, H, '');
  s.R(12.48, H - 0.07, 0.22, 0.1, MIL_ROAD);
  siteGate(s, g, 12.56, H - 0.16, Math.PI / 2);
  for (const x of [12.36, 12.86]) artMan(g, x, H - 0.24, Math.PI / 2, 'infantry', { gun: 'rifle' });
  s.R(AFB_ACAD + 5.6, H - 0.07, 0.34, 0.1, '#55574f');
}
