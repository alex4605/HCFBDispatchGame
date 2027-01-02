// 案件現場示意圖（續 scene-art.js）：各種建築的屋頂俯視圖
// +y 是門口。起火位置記在 P.fire：x、y、r 是火場中心與半徑，w、h 是屋頂半寬、半深（窗口的火從屋簷外冒出來）
'use strict';
const SA_ROOF = ['#7d5243', '#5f6a70', '#8a7a5e', '#5d6f5e', '#736a78', '#8b6a48'];
const SA_TIN = ['#4f7390', '#5d8478', '#8d5a4c', '#7b838a'];
/** 起火點；cx、cy 是起火那棟的中心，w、h 是半寬、半深 @param {ArtPen} P @param {'roof' | 'thin' | 'open'} k thin 鐵皮等輕屋頂，很快就燒穿 */
const saBurnAt = (P, x, y, r, w, h, k = 'roof', cx = 0, cy = 0) => P.fire.push({ x, y, r, k, w, h, cx, cy });
/** 不鏽鋼水塔 @param {ArtPen} P */
function saTank(P, x, y, r = 0.9) {
  saDisc(P, x + 0.3, y + 0.3, r, 'rgba(0,0,0,.3)');
  saDisc(P, x, y, r, '#a9b3ba');
  saDisc(P, x - r * 0.2, y - r * 0.25, r * 0.5, '#dfe6ea');
}
/** 冷氣主機 @param {ArtPen} P */
function saAc(P, x, y, s = 1.2) {
  saMass(P, x, y, s, s, '#b5bab9', 0.25);
  saDisc(P, x + s / 2, y + s / 2, s * 0.34, '#4a5052');
}
/** 樓梯間：凸出屋頂的小屋 @param {ArtPen} P */
function saStairHut(P, x, y, w = 3, h = 3) {
  saMass(P, x, y, w, h, '#a39c8e', 0.7);
  saRect(P, x + w * 0.3, y + h - 0.35, w * 0.4, 0.35, '#37332c');
}
/** 路邊的招牌與雨遮 @param {ArtPen} P */
function saAwning(P, x, w, col) {
  saMass(P, x, 7, w, 1.5, col, 0.35);
  for (let i = 0; i < w - 0.5; i += 1.4) saRect(P, x + i, 7, 0.6, 1.5, 'rgba(255,255,255,.35)');
}
/** 連棟透天；v：annex 頂樓加蓋、pv 太陽能板、shop 一樓店面 */
SC_ART.row = (P, v) => {
  saLot(P);
  const n = 4,
    w = 18.4 / n,
    hit = saH(P, 1) < 0.5 ? 1 : 2;
  saRect(P, -9.5, 7.2, 19, 2.3, '#55524b'); // 騎樓與人行道
  for (let i = 0; i < n; i++) {
    const x = -9.2 + i * w,
      d = 12.4 + 1.6 * saH(P, 2 + i),
      on = i === hit;
    saFlat(P, x, 7.2 - d, w - 0.25, d, on ? '#a3917a' : SA_ROOF[(saH(P, 8 + i) * SA_ROOF.length) | 0], 1);
    if (on && v === 'annex') saGable(P, x + 0.3, 7.6 - d, w - 0.85, d * 0.62, '#c2694a', 7, 0.9);
    else if (on && v === 'pv')
      for (let a = 0; a < 2; a++) for (let b = 0; b < 4; b++) saRect(P, x + 0.5 + a * 1.75, 8 - d + b * 2, 1.6, 1.8, b % 2 ? '#1f3f6e' : '#28508a'); // prettier-ignore
    else {
      saStairHut(P, x + 0.7, 8 - d, 2.4, 2.8);
      saTank(P, x + w - 1.5, 8.6 - d + 3 * saH(P, 14 + i), 0.8);
      if (saH(P, 20 + i) > 0.5) saGable(P, x + 0.5, 12.5 - d, w - 1.3, 3.4, '#5f8478', 6, 0.3);
    }
    if (v === 'shop') saAwning(P, x + 0.1, w - 0.4, ['#c2443a', '#3a7fb0', '#d79a2e', '#4a9460'][i]);
    if (on)
      saBurnAt(
        P,
        x + w / 2,
        v === 'annex' ? 7.4 - d * 0.66 : 0.6,
        3.1,
        w / 2,
        d / 2,
        v === 'annex' ? 'thin' : 'roof',
        x + w / 2,
        7.2 - d / 2,
      );
  }
  P.fire.forEach((F) => (F.row = true));
};
/** 公寓大樓：一整片平屋頂、樓梯間、水塔、曬衣架 */
SC_ART.apt = (P) => {
  saLot(P);
  saFlat(P, -8.4, -8.2, 16.8, 14.4, '#8d8577', 1.8);
  saStairHut(P, -6.4, -6.2, 4, 3.6);
  saStairHut(P, 2.6, -6.2, 4, 3.6);
  for (let i = 0; i < 3; i++) saTank(P, -1.9 + i * 1.9, -5, 0.85);
  for (let i = 0; i < 4; i++) if (saH(P, i + 30) > 0.3) saAc(P, -7 + i * 1.6, 3.6);
  for (let i = 0; i < 3; i++) saLine(P, [[2.4, 0.6 + i * 1.3], [7, 0.6 + i * 1.3]], ['#d8d2c4', '#7fa7c4', '#c98a80'][i], 0.35); // prettier-ignore
  saRect(P, -2.2, 6.2, 4.4, 2.2, '#b9a888');
  saBurnAt(P, -3.4 + 6 * saH(P, 36), 1.6, 3.4, 8.4, 7.2, 'roof', 0, -1);
};
/** 高樓：裙樓加塔樓，塔頂有機房、冷卻水塔與停機標誌 */
SC_ART.tower = (P) => {
  saLot(P, '#45443f');
  saFlat(P, -9, -9, 18, 16.6, '#64686b', 0.8);
  saFlat(P, -6.4, -7.4, 12.8, 12.8, '#8796a0', 2.8);
  for (let i = 0; i < 6; i++) saRect(P, -6.4 + i * 2.2, 5.1, 1.7, 0.3, '#bcd6e4');
  saDisc(P, 1.4, -0.6, 3.4, '#5b666e');
  P.g.strokeStyle = '#e8d27a';
  P.g.lineWidth = 0.35;
  P.g.beginPath();
  P.g.arc(1.4, -0.6, 2.9, 0, TAU);
  P.g.stroke();
  saLine(P, [[0.5, -2], [0.5, 0.8]], '#f2efe6', 0.45); // prettier-ignore
  saLine(P, [[2.3, -2], [2.3, 0.8]], '#f2efe6', 0.45); // prettier-ignore
  saLine(P, [[0.5, -0.6], [2.3, -0.6]], '#f2efe6', 0.45); // prettier-ignore
  saMass(P, -5.6, -6.6, 2.8, 4.2, '#a7aaa8', 0.8);
  for (let i = 0; i < 3; i++) saDisc(P, -4.2, 0 + i * 1.7, 0.72, '#3e474c');
  saBurnAt(P, -1.6, 3, 3, 6.4, 6.4, 'roof', 0, -1);
};
/** 大型商場：採光天窗、成排空調、前方招牌 */
SC_ART.mall = (P, v) => {
  saLot(P, '#4a4943');
  const col = v || '#a08f7c';
  saFlat(P, -9.1, -8.8, 18.2, 15, col, 1.5);
  saMass(P, -1.5, -7, 3, 10.5, '#4f7f95', 0.2);
  for (let i = 1; i < 7; i++) saRect(P, -1.5, -7 + i * 1.5, 3, 0.18, '#cfe3ea');
  for (let i = 0; i < 4; i++) {
    saAc(P, -7.6, -7.2 + i * 2.2, 1.6);
    saAc(P, -5.4, -7.2 + i * 2.2, 1.6);
  }
  saStairHut(P, 4, -7, 3.4, 3.4);
  saMass(P, -8.6, 5.4, 17.2, 1.1, '#c8473c', 0.5);
  for (let i = 0; i < 7; i++) saRect(P, -8 + i * 2.6, 7.4, 0.2, 2, '#d9d6cc');
  saBurnAt(P, 4.2, 0.8, 3.8, 9.1, 7.5, 'roof', 0, -1.3);
};
/** 醫院：十字形屋頂、停機坪、急診雨遮 */
SC_ART.hosp = (P) => {
  saLot(P, '#4b4d4b');
  saFlat(P, -9, -3.6, 18, 8.2, '#a9b2b3', 1.6);
  saFlat(P, -4.4, -9, 8.8, 15.4, '#bcc4c4', 1.8);
  saDisc(P, 0, -4.4, 3.2, '#3f6a58');
  P.g.strokeStyle = '#f0efe8';
  P.g.lineWidth = 0.4;
  P.g.beginPath();
  P.g.arc(0, -4.4, 2.6, 0, TAU);
  P.g.stroke();
  saRect(P, -1.1, -5.8, 0.55, 2.8, '#f0efe8');
  saRect(P, 0.55, -5.8, 0.55, 2.8, '#f0efe8');
  saRect(P, -0.8, -4.7, 1.6, 0.55, '#f0efe8');
  saRect(P, -0.55, 0.6, 1.1, 3.4, '#cf3b33');
  saRect(P, -1.7, 1.75, 3.4, 1.1, '#cf3b33');
  for (let i = 0; i < 3; i++) saAc(P, 5.2, -2.6 + i * 2, 1.4);
  saMass(P, -3.4, 6.4, 6.8, 2, '#d6554a', 0.4);
  saBurnAt(P, -6.2, 0.4, 2.9, 9, 4.1, 'roof', 0, 0.5);
};
/** 護理之家、月子中心：ㄇ字形加中庭花園 */
SC_ART.care = (P) => {
  saLot(P, '#4a564a');
  saFlat(P, -8.8, -8.6, 17.6, 5, '#b09a82', 1);
  saFlat(P, -8.8, -3.6, 5, 10.2, '#b09a82', 1);
  saFlat(P, 3.8, -3.6, 5, 10.2, '#b09a82', 1);
  saRect(P, -3.4, -3.2, 6.8, 9, '#4f7a4b');
  saLine(P, [[0, 9], [0, 3], [-2, 0], [0, -3]], '#c9bb98', 1); // prettier-ignore
  saTree(P, -2.2, 3.6, 1.1);
  saTree(P, 2.2, 1.2, 1.2);
  saTank(P, -6.4, -6.4);
  saTank(P, -4.2, -6.4);
  saAc(P, 5.4, 0);
  saAc(P, 5.4, 2.4);
  saBurnAt(P, 6.2, -2.6, 2.9, 2.5, 5.1, 'roof', 6.3, 1.5);
};
/** 臨街的小店、診所、派出所；v 是招牌顏色 */
SC_ART.shop = (P, v) => {
  saLot(P);
  saRect(P, -9.5, 7, 19, 2.5, '#5a574f');
  saFlat(P, -6.4, -6.6, 12.8, 13.4, '#948c80', 1.1);
  saStairHut(P, -5.2, -5.4, 3.4, 3.2);
  saTank(P, 3.8, -4.6);
  saAc(P, 0.4, -5.2, 1.5);
  saAc(P, 2.6, 1.2, 1.5);
  saAwning(P, -6.4, 12.8, v || '#3a9a8a');
  saMoto(P, -4.6, 9, -Math.PI / 2, { id: P.id + 1 });
  saMoto(P, -2.9, 9, -Math.PI / 2, { id: P.id + 2 });
  saBurnAt(P, 0.6, 0.8, 3.2, 6.4, 6.7, 'roof', 0, 0.1);
};
/** 學校：L 形校舍加球場與跑道 */
SC_ART.school = (P) => {
  saLot(P, '#565a4a');
  saFlat(P, -9, -8.8, 18, 5, '#b58a6c', 1);
  saFlat(P, -9, -3.8, 4.8, 12.4, '#b58a6c', 1);
  for (let i = 0; i < 6; i++) saRect(P, -3.4 + i * 2, -4.1, 1.3, 0.3, '#7ba0b0');
  SC_ART.court(P, '2.6');
  saBurnAt(P, 1.4, -6.2, 2.4, 9, 2.5, 'roof', 0, -6.3);
};
/** 籃球場；v 是中心 x */
SC_ART.court = (P, v) => {
  const x = +v || 0,
    g = P.g;
  saRect(P, x - 5.6, -1.6, 11.2, 9.6, '#3f6f5c');
  saRect(P, x - 4.9, -0.8, 9.8, 8, '#b06a45');
  g.strokeStyle = '#f0ebdc';
  g.lineWidth = 0.22;
  g.strokeRect(x - 4.9, -0.8, 9.8, 8);
  g.beginPath();
  g.moveTo(x, -0.8);
  g.lineTo(x, 7.2);
  g.moveTo(x + 1.2, 3.2);
  g.arc(x, 3.2, 1.2, 0, TAU);
  for (const s of [-1, 1]) {
    g.moveTo(x + s * 4.9, 0.6);
    g.arc(x + s * 4.9, 3.2, 2.6, -Math.PI / 2, Math.PI / 2, s > 0);
  }
  g.stroke();
  saDisc(P, x + 2.4, 5, 0.42, '#ef8a32');
};
/** 鐵皮工廠：浪板屋頂、採光罩、通風球、門口棧板 */
SC_ART.tin = (P) => {
  saLot(P, '#47443d');
  saGable(P, -8.6, -8, 17.2, 13.6, SA_TIN[(saH(P, 3) * 4) | 0], 16, 1.1);
  for (const x of [-5.4, 0.6, 5.6]) saRect(P, x, -6.8, 1.1, 4.6, 'rgba(214,232,226,.55)');
  for (let i = 0; i < 4; i++) {
    saDisc(P, -6 + i * 4, -1.2, 0.72, '#c9cdca');
    saDisc(P, -6 + i * 4, -1.2, 0.3, '#5a5f60');
  }
  for (let i = 0; i < 3; i++) saMass(P, -7.6 + i * 2, 6.8, 1.5, 1.5, '#a98252', 0.25);
  saBurnAt(P, 1.8, -0.2, 4, 8.6, 6.8, 'thin', 0, -1.2);
};
/** 大型倉庫：兩座長屋頂、卸貨碼頭與貨車；v：cold 冷凍機組 */
SC_ART.ware = (P, v) => {
  saLot(P, '#4b4b48');
  const col = v === 'cold' ? '#b4c4cc' : '#70808c';
  saGable(P, -9.2, -9, 18.4, 6.8, col, 18, 1.3);
  saGable(P, -9.2, -2.2, 18.4, 6.8, col, 18, 1.3);
  for (let i = 0; i < 5; i++) saRect(P, -8 + i * 3.6, 4.6, 2.3, 0.6, '#2f3336');
  if (v === 'cold') for (let i = 0; i < 4; i++) saAc(P, -8 + i * 2.6, -8, 1.9);
  saCar(P, -6.8, 7.8, Math.PI / 2, 'truck', '#3f6ea0');
  saCar(P, 4, 7.8, Math.PI / 2, 'truck', '#c9c6bc');
  saBurnAt(P, 2, 0.6, 4.6, 9.2, 6.8, 'thin', 0, -2.2);
};
/** 化工廠：儲槽、管架與控制室 */
SC_ART.plant = (P, v) => {
  saLot(P, '#4d4c49');
  for (let i = 0; i < 4; i++) {
    const x = -5.8 + (i % 2) * 6.2,
      y = -5.4 + (i >> 1) * 6.4;
    saDisc(P, x + 0.8, y + 0.8, 2.7, 'rgba(0,0,0,.35)');
    saDisc(P, x, y, 2.7, v || '#b9b6aa');
    saDisc(P, x - 0.5, y - 0.6, 1.7, 'rgba(255,255,255,.28)');
    saDisc(P, x, y, 0.45, '#6a6a66');
    saLine(P, [[x - 2.6, y], [x + 2.6, y]], 'rgba(0,0,0,.28)', 0.2); // prettier-ignore
  }
  saGable(P, 4.4, -8.4, 4.8, 9.4, '#6f8590', 9, 0.8);
  for (const y of [4.4, 5, 5.6]) saLine(P, [[-9, y], [9, y]], ['#d6a840', '#b04a3a', '#8fa7b0'][Math.round((y - 4.4) / 0.6)], 0.34); // prettier-ignore
  saBurnAt(P, 0.4, 1, 3.6, 2.7, 2.7, 'open', 0.4, 1);
};
/** 市場、夜市：一排排彩色棚頂 */
SC_ART.market = (P) => {
  saLot(P, '#4e4a42');
  const C2 = ['#c9503f', '#3d80a6', '#d8a235', '#4f9460', '#a8598a', '#dcd6c6'];
  for (let r = 0; r < 4; r++)
    for (let i = 0; i < 5; i++) {
      const x = -9 + i * 3.7,
        y = -8.8 + r * 4.4;
      saGable(P, x, y, 3.3, 2.9, C2[(saH(P, 40 + r * 5 + i) * 6) | 0], 0, 0.35);
      saBits(P, x + 1.6, y + 3.4, 1, 3, ['#d69a3a', '#7fa650', '#b5452f'], 60 + r * 9 + i, 0.4);
    }
  saBurnAt(P, 0.6, -0.6, 4, 7, 6, 'open');
};
/** 宮廟：前後殿、翹脊、金爐與前埕 */
SC_ART.temple = (P) => {
  saLot(P, '#7a6a55');
  for (const [y, h, w] of [
    [-8.4, 6.4, 13.6],
    [-1.2, 5, 11],
  ]) {
    saGable(P, -w / 2, y, w, h, '#b5502f', 14, 1);
    const q = y + h / 2;
    saLine(P, [[-w / 2 - 0.8, q - 0.9], [-w / 2 + 1, q], [w / 2 - 1, q], [w / 2 + 0.8, q - 0.9]], '#e3b54a', 0.6); // prettier-ignore
    saDisc(P, 0, q, 0.7, '#3f8a72');
  }
  saDisc(P, 0, 6.6, 1.1, '#c79a3c');
  saDisc(P, 0, 6.6, 0.6, '#3a2c20');
  saMass(P, 6.4, 4.4, 2, 2.4, '#b5452f', 0.5);
  saBurnAt(P, 0, -4.6, 3.5, 6.8, 3.2, 'thin', 0, -5.2);
};
/** 三合院：正身、左右護龍、曬穀場 */
SC_ART.sanhe = (P) => {
  saLot(P, '#4b5540');
  saRect(P, -5, -3.4, 10, 11, '#a39370');
  saGable(P, -8.8, -8.8, 17.6, 5.4, '#a2573c', 16, 0.8);
  saGable(P, -8.8, -3.4, 4, 11, '#96503a', 10, 0.8);
  saGable(P, 4.8, -3.4, 4, 11, '#96503a', 10, 0.8);
  saTree(P, 8, 8.6, 1.3);
  saBurnAt(P, -2.6, -6, 2.9, 8.8, 2.7, 'thin', 0, -6.1);
};
/** 畜舍：兩棟長條鐵皮、飼料桶 */
SC_ART.barn = (P) => {
  saLot(P, '#57503e');
  saGable(P, -9, -8.4, 17, 5.6, '#8b9a94', 18, 0.7);
  saGable(P, -9, 0, 17, 5.6, '#8b9a94', 18, 0.7);
  for (let i = 0; i < 5; i++) saDisc(P, -7.4 + i * 3.4, -5.6, 0.5, '#dfe3e0');
  for (const x of [-6.4, -4]) {
    saDisc(P, x + 0.4, 7.9, 1.1, 'rgba(0,0,0,.3)');
    saDisc(P, x, 7.5, 1.1, '#d8d4c6');
  }
  saBurnAt(P, 1.4, 2.6, 3.5, 8.5, 2.8, 'thin', -0.5, 2.8);
};
/** 旅館：L 形加泳池 */
SC_ART.hotel = (P) => {
  saLot(P, '#57534a');
  saFlat(P, -9, -9, 18, 6.6, '#9c7f74', 2);
  saFlat(P, -9, -2.4, 6.6, 10.6, '#9c7f74', 2);
  SC_ART.pool(P, '3.4');
  saStairHut(P, -7.8, -7.8, 3, 3);
  saTank(P, -3.2, -6);
  for (let i = 0; i < 4; i++) saAc(P, 1 + i * 1.9, -7.8, 1.3);
  saBurnAt(P, -5.4, 0.8, 3, 3.3, 5.3, 'roof', -5.7, 2.9);
};
/** 游泳池；v 是中心 x */
SC_ART.pool = (P, v) => {
  const x = +v || 0;
  if (!v) saLot(P, '#b3a98f');
  saRect(P, x - 4.8, -0.8, 9.6, 7.8, '#d4ccb6');
  saRect(P, x - 4, 0, 8, 6.2, '#2f94bd');
  saRect(P, x - 4, 0, 8, 1, 'rgba(255,255,255,.2)');
  for (let i = 1; i < 4; i++) saLine(P, [[x - 4, i * 1.55], [x + 4, i * 1.55]], i % 2 ? '#e8ecec' : '#d3584a', 0.16); // prettier-ignore
};
/** 加油站：大雨棚、加油島、洗車房 */
SC_ART.gasst = (P) => {
  saLot(P, '#5a5954');
  saFlat(P, -9, -9, 8, 4.4, '#b8b2a2', 0.7);
  for (const x of [-4.6, 0, 4.6]) saMass(P, x - 0.6, 4.4, 1.2, 3.4, '#c9c4b4', 0.3);
  saFlat(P, -7.6, -3, 15.2, 8.4, '#e4e1d6', 1.5);
  saRect(P, -7.6, -3, 15.2, 0.9, '#d23f34');
  saRect(P, -7.6, 4.5, 15.2, 0.9, '#2c62a8');
  saCar(P, -2.2, 7.9, 0, 'sedan', '#8fa2b4');
  saMass(P, 7.4, 7.4, 1.4, 1.4, '#d23f34', 0.6);
  saBurnAt(P, 1.6, 1.4, 3.3, 7.6, 4.2, 'thin', 0, 1.2);
};
/** 依地點決定的一般住家：市區多為公寓，其餘是透天 */
SC_ART.home = (P) => {
  const { x, y } = P.inc,
    k = K(x, y),
    t = TR[k];
  if (t === 3 || t === 7 || CROP[k] === 9) return SC_ART.tin(P, '');
  (inCity(x, y) && !isSub(x, y) && saH(P, 5) < 0.6 ? SC_ART.apt : SC_ART.row)(P, '');
};
/** 航廈、飛機旁的案件：場內的房子由地圖畫，只標出起火位置 */
SC_ART.gate = (P) => {
  saFlat(P, -9, -7.4, 18, 12.6, '#a7b0b4', 1.4);
  for (let i = 0; i < 6; i++) saRect(P, -8 + i * 2.9, -6.2, 1.7, 9.6, 'rgba(110,160,184,.75)');
  saRect(P, -9, 4.4, 18, 0.8, '#3d6f94');
  saBurnAt(P, -1.4, -0.6, 3.4, 9, 6.3, 'roof', 0, -1.1);
};
