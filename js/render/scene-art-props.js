// 案件現場示意圖（續 scene-art.js）：不在馬路上的現場與物品（倒塌、落石、水域、化學品、戶外活動…），以及會動的水波與火花
'use strict';
/** 人行道與騎樓前的空地 */
SC_ART.walk = (P) => {
  saLot(P, '#6b675d');
  const g = P.g;
  g.strokeStyle = 'rgba(0,0,0,.16)';
  g.lineWidth = 0.18;
  g.beginPath();
  for (let i = -4; i <= 4; i++) {
    g.moveTo(i * 2.1, -9.5);
    g.lineTo(i * 2.1, 9.5);
    g.moveTo(-9.5, i * 2.1);
    g.lineTo(9.5, i * 2.1);
  }
  g.stroke();
};
/** 草地 */
SC_ART.grass = (P) => {
  saBlob(P, 0, 0, 11, '#4d6a3c', 1000);
  for (let i = 0; i < 16; i++) saDisc(P, saH(P, 1010 + i) * 17 - 8.5, saH(P, 1030 + i) * 17 - 8.5, 0.5, 'rgba(130,160,90,.5)'); // prettier-ignore
};
/** 山林：一圈樹，中間留空 */
SC_ART.woods = (P) => {
  saBlob(P, 0, 0, 11, '#3f5a34', 1000);
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * TAU,
      r = 6.8 + 3.4 * saH(P, 1050 + i);
    saTree(P, Math.cos(a) * r, Math.sin(a) * r, 1.5 + 0.9 * saH(P, 1070 + i));
  }
  if (P.hot) P.fire.push({ x: 0, y: 0, r: 5.4, k: 'ring' });
};
/** 雜草火：往外擴的火線，中間已經燒黑 */
SC_ART.grassfire = (P) => {
  saBlob(P, 0, 0, 12, '#7b7c42', 1000);
  P.fire.push({ x: 0, y: 0, r: 6.6, k: 'ring' });
};
/** 垃圾、回收物、廢車堆；v：cars 廢車場 */
SC_ART.heap = (P, v) => {
  saLot(P, '#57503f');
  if (v === 'cars')
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 4; i++)
        saCar(P, -6.8 + i * 4.5, -6 + r * 4.4, saH(P, 20 + r * 4 + i) * 0.5 + (i % 2) * 1.4, 'sedan', saPaint(P, r * 4 + i), { cf: 0.8, cr: 0.6 }); // prettier-ignore
  else {
    saBlob(P, 0.6, 0.7, 8.6, 'rgba(0,0,0,.3)', 1100);
    saBlob(P, 0, 0, 8.4, '#6f6450', 1100);
    saBlob(P, -0.6, -0.8, 5.6, '#857860', 1112);
    saBits(P, 0, 0, 7.4, 60, ['#d9d6cd', '#3d80a6', '#b5452f', '#c9a24a', '#4f9460', '#2b2f36'], 1120, 1);
    SC_ART.digger(P, '');
  }
  P.fire.push({ x: 0.5, y: -0.5, r: 4, k: 'open' });
};
/** 怪手 */
SC_ART.digger = (P) => {
  const g = P.g;
  g.save();
  g.translate(6.4, 6);
  g.rotate(-2.4);
  saRect(P, -1.6, -1.6, 3.4, 0.7, '#26282b');
  saRect(P, -1.6, 0.9, 3.4, 0.7, '#26282b');
  saMass(P, -1.9, -1, 3, 2, '#e0a52c', 0.3);
  saLine(P, [[0.8, 0], [5, 0.3]], '#c98f20', 0.6); // prettier-ignore
  saRect(P, 4.7, -0.5, 1, 1.5, '#5a5046');
  g.restore();
};
/** 變電箱：冒煙焦黑的箱體，門開著 */
SC_ART.trafo = (P) => {
  SC_ART.walk(P, '');
  saMass(P, -2.2, -1.6, 4.4, 2.8, '#6f8f7c', 0.6);
  saLine(P, [[0, -1.6], [0, 1.2]], '#3c5146', 0.2); // prettier-ignore
  saRect(P, -1.7, 0.7, 1.2, 0.5, '#e8c23a');
  saRect(P, 0.5, 0.7, 1.2, 0.5, '#e8c23a');
  P.fire.push({ x: 0, y: -0.4, r: 1.7, k: 'open' });
  saCones(P, [[-4.6, -3], [4.6, -3], [-4.6, 3.4], [4.6, 3.4]]); // prettier-ignore
};
SC_LIVE.trafo = (P) => saArc(P, -1, 0.6, 2.2, 1);
/** 電動車充電格起火 */
SC_ART.evcar = (P) => {
  saLot(P, '#4a4b4d');
  for (let i = 0; i < 5; i++) saLine(P, [[-8.5 + i * 3.6, -5], [-8.5 + i * 3.6, 1.4]], '#d9d6cc', 0.2); // prettier-ignore
  for (let i = 0; i < 4; i++) {
    saMass(P, -7.1 + i * 3.6, -6.6, 0.9, 0.9, '#3fae86', 0.3);
    if (i !== 3) saCar(P, -6.7 + i * 3.6, -1.9, Math.PI / 2, 'sedan', saPaint(P, 30 + i), { burn: i === 1 && P.prog > 0.5 }); // prettier-ignore
  }
  saLine(P, [[-3.1, -5.6], [-2.4, -4.4]], '#1a1c1e', 0.3); // prettier-ignore
  P.fire.push({ x: -3.1, y: -1.6, r: 2.3, k: 'open' });
};
/** 貨櫃與儲能櫃；v：bess 白色儲能櫃、leak 一只櫃子滲漏 */
SC_ART.boxes = (P, v) => {
  saLot(P, '#515250');
  const C2 = v === 'bess' ? ['#d9dedd', '#cfd6d5'] : ['#a8452f', '#2f6f96', '#c08a2c', '#4d7f5a', '#7a7f84'];
  for (let r = 0; r < 4; r++)
    for (let i = 0; i < 2; i++) {
      const x = -8.6 + i * 9,
        y = -8.4 + r * 4.3;
      saGable(P, x, y, 8, 2.7, C2[(saH(P, 60 + r * 2 + i) * C2.length) | 0], 14, 0.9);
      if (v === 'bess') for (let j = 0; j < 3; j++) saAc(P, x + 0.8 + j * 2.5, y + 0.7, 1.2);
    }
  if (v === 'leak') {
    saBlob(P, -1.6, 2.8, 3.6, 'rgba(176,196,60,.6)', 1200, 2.2);
    saPlacard(P, -4.6, 1.5);
  } else P.fire.push({ x: 3.4, y: -2.8, r: 3, k: 'open' });
};
/** 菱形危害標示 @param {ArtPen} P */
function saPlacard(P, x, y, s = 1) {
  const g = P.g;
  g.save();
  g.translate(x, y);
  g.rotate(Math.PI / 4);
  saRect(P, -s, -s, s * 2, s * 2, '#f4efe2');
  saRect(P, -s * 0.8, -s * 0.8, s * 1.6, s * 1.6, '#ef8a22');
  saRect(P, -s * 0.2, -s * 0.2, s * 0.4, s * 0.4, '#1b1a16');
  g.restore();
}
/** 化學桶外洩 */
SC_ART.drums = (P) => {
  const at = [[-3.6, -3], [-1.6, -3.4], [0.4, -3], [-2.6, -1.2], [2.6, -2.2]]; // prettier-ignore
  saBlob(P, 1, 2.6, 4.4, 'rgba(150,196,62,.62)', 1210, 3);
  saBlob(P, 1.4, 2.8, 2.4, 'rgba(206,230,120,.6)', 1216, 1.5);
  for (const [x, y] of at) {
    saDisc(P, x + 0.3, y + 0.3, 1, 'rgba(0,0,0,.35)');
    saDisc(P, x, y, 1, '#2f6f96');
    saDisc(P, x, y, 0.72, '#4b90b8');
    saDisc(P, x + 0.3, y - 0.2, 0.18, '#17242c');
  }
  saMass(P, 1, 0.2, 2.8, 1.7, '#2f6f96', 0.3); // 倒下來的一桶
  saRect(P, 1.8, 0.2, 0.25, 1.7, '#1f4c68');
  saPlacard(P, -5.4, 2.6);
};
/** 瓦斯桶；v：big 炸開的樣子 */
SC_ART.gas = (P, v) => {
  for (const [x, y] of [
    [-1.4, 7.6],
    [0.2, 7.9],
    [1.8, 7.5],
  ]) {
    // prettier-ignore
    saDisc(P, x + 0.25, y + 0.25, 0.72, 'rgba(0,0,0,.35)');
    saDisc(P, x, y, 0.72, '#9aa3a8');
    saDisc(P, x, y, 0.3, '#d23f34');
  }
  if (v === 'big') {
    saBlob(P, 0, 0.6, 6, 'rgba(12,9,8,.8)', 1220);
    saBlob(P, 0, 0.6, 3.6, '#0b0807', 1232);
    saBits(P, 0, 1, 12, 56, ['#8d8577', '#6b5a48', '#a39c8e', '#3a342c'], 1240, 0.7);
    saBits(P, 0, 8, 8, 24, ['#cfe3ea', '#9fb3bd'], 1300, 0.5);
  }
};
/** 無色氣體：淡黃綠色的波紋慢慢往外散 */
SC_LIVE.gas = (P, v) => {
  if (!v) saCloud(P, 0.2, 6.6, '205,222,90', 5);
};
SC_LIVE.fume = (P, v) => saCloud(P, 0.5, 1.5, v === 'w' ? '226,234,238' : '176,206,84', 8);
SC_ART.fume = () => {};
/** 往外散的氣體 @param {ArtPen} P @param {string} rgb */
function saCloud(P, x, y, rgb, r) {
  const g = P.g,
    al = g.globalAlpha,
    k = 1 - P.prog * 0.8;
  for (let i = 0; i < 7; i++) {
    const ph = (S.t * 0.12 + i / 7) % 1,
      a = i * 2.4;
    g.globalAlpha = al * 0.55 * k * Math.min(1, ph * 5) * (1 - ph);
    skyPut(g, skySpr(rgb, 0.8), x + Math.cos(a) * r * 0.7 * ph, y + Math.sin(a) * r * 0.7 * ph, r * (0.3 + 0.75 * ph));
  }
  g.globalAlpha = al;
}
/** 電弧：斷斷續續的藍白色火花 @param {ArtPen} P @param {number} n */
function saArc(P, x, y, r, n) {
  if (P.prog > 0.8 || hsh(Math.floor(S.t * 7), P.id % 97) < 0.45) return;
  const q = Math.floor(S.t * 14);
  for (let i = 0; i < n + 2; i++) {
    const a = hsh(q, i) * TAU,
      b = a + (hsh(q, i + 9) - 0.5);
    saLine(P, [[x, y], [x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5], [x + Math.cos(b) * r, y + Math.sin(b) * r]], '#c8ecff', 0.18); // prettier-ignore
  }
  const al = P.g.globalAlpha;
  P.g.globalCompositeOperation = 'lighter';
  P.g.globalAlpha = al * 0.7;
  skyPut(P.g, skySpr('120,190,255', 0.7), x, y, r * 1.5);
  P.g.globalAlpha = al;
  P.g.globalCompositeOperation = 'source-over';
}
/** 電線桿倒下、電線垂落在門前 */
SC_ART.wires = (P) => {
  saLine(P, [[-8, 7.9], [3, 5.6]], 'rgba(0,0,0,.35)', 1); // prettier-ignore
  saLine(P, [[-8.4, 7.5], [2.6, 5.2]], '#b3ac9d', 0.8); // prettier-ignore
  saLine(P, [[1.2, 3.4], [2.8, 7.4]], '#6b4f34', 0.5); // prettier-ignore
  for (const [dy, w] of [
    [4.2, 1],
    [6, -0.8],
    [7.4, 1.2],
  ])
    // prettier-ignore
    saLine(P, Array.from({ length: 11 }, (_, i) => [2.2 + i * 0.85, dy + i * 0.34 + Math.sin(i * 0.8) * w]), '#0e0f12', 0.3);
  saCones(P, [[-4, 11], [3, 12], [11.6, 12]]); // prettier-ignore
};
SC_LIVE.wires = (P) => saArc(P, 10.8, 11.6, 2.2, 2);
/** 倒下的路樹橫在路邊 */
SC_ART.tree = (P) => {
  saBlob(P, -7.4, 3.6, 2, '#4a3826', 1400);
  saLine(P, [[-7, 4.2], [4, 6.9]], 'rgba(0,0,0,.35)', 1.5); // prettier-ignore
  saLine(P, [[-7.2, 3.6], [4, 6.2]], '#7a5a3a', 1.25); // prettier-ignore
  for (let i = 0; i < 4; i++) saLine(P, [[-7.4, 3.6], [-9 - saH(P, 1410 + i), 1.8 + i * 1.2]], '#5e452c', 0.4); // prettier-ignore
  saLine(P, [[1, 5.5], [5, 2.6]], '#7a5a3a', 0.6); // prettier-ignore
  saLine(P, [[2, 5.8], [7, 9]], '#7a5a3a', 0.6); // prettier-ignore
  for (let i = 0; i < 13; i++) {
    const a = saH(P, 1420 + i) * TAU,
      r = 3.8 * Math.sqrt(saH(P, 1440 + i));
    saDisc(P, 6 + Math.cos(a) * r, 6 + Math.sin(a) * r, 1.4, i % 3 ? '#3f6e3c' : '#5f9150');
  }
  saBits(P, 2, 6, 7, 20, ['#4f7f42', '#6b9a52'], 1460, 0.5);
};
/** 搖搖欲墜的招牌 */
SC_ART.sign = (P) => {
  saBits(P, 2, 9.4, 4, 16, ['#d9d6cd', '#c8473c', '#8f979c'], 1480, 0.6);
  const g = P.g;
  g.save();
  g.translate(2.4, 8.6);
  g.rotate(0.35);
  saMass(P, -3.2, -0.9, 6.4, 1.8, '#e2b23a', 0.5);
  saRect(P, -2.8, -0.5, 5.6, 1, '#c8473c');
  g.restore();
  saTape(P, [[-4, 7.4], [-4, 11.6], [8, 11.6], [8, 7.4]]); // prettier-ignore
};
/** 建物倒塌：斜壓的樓板、鋼筋與瓦礫 */
SC_ART.collapse = (P) => {
  saLot(P, '#4d4a44');
  saBlob(P, 0.8, 0.8, 9.6, 'rgba(0,0,0,.35)', 1500);
  saBlob(P, 0, 0, 9.4, '#857e72', 1500);
  saBits(P, 0, 0, 9, 90, ['#a39c8e', '#6a645a', '#8d5a46', '#4b4741'], 1520, 1.3);
  const g = P.g;
  for (const [x, y, a, w, h] of [
    [-3, -3.4, 0.35, 8, 5],
    [3.6, 0.6, -0.5, 6.6, 4.6],
    [-2.4, 4, 0.16, 7, 3.4],
  ]) {
    // prettier-ignore
    g.save();
    g.translate(x, y);
    g.rotate(a);
    saMass(P, -w / 2, -h / 2, w, h, '#b3ab9c', 0.8);
    saRect(P, -w / 2, -h / 2, w, 0.4, '#d3ccbd');
    saLine(P, [[-w / 2, 0], [0, h * 0.16], [w / 2, -0.4]], 'rgba(0,0,0,.45)', 0.22); // prettier-ignore
    for (let i = 0; i < 4; i++) saLine(P, [[w / 2, -h / 3 + i], [w / 2 + 1.3, -h / 3 + i + saH(P, 1560 + i) - 0.4]], '#b06a42', 0.18); // prettier-ignore
    g.restore();
  }
};
/** 邊坡崩塌：土石扇與落石 */
SC_ART.slide = (P) => {
  const g = P.g;
  for (const [o, col] of /** @type {[number, string][]} */ ([
    [0.9, 'rgba(0,0,0,.3)'],
    [0, '#8a6b47'],
  ])) {
    // prettier-ignore
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(-3 + o, -12 + o);
    for (let i = 0; i <= 10; i++) g.lineTo(-10 + i * 2 + o, 9 + 3.4 * Math.sin((i / 10) * Math.PI) + saH(P, 1600 + i) * 1.6 + o); // prettier-ignore
    g.lineTo(4 + o, -12 + o);
    g.fill();
  }
  for (let i = 0; i < 6; i++) saLine(P, [[-2 + i, -11], [-7 + i * 2.8, 8]], 'rgba(60,42,26,.45)', 0.4); // prettier-ignore
  for (let i = 0; i < 16; i++) {
    const y = -4 + 15 * saH(P, 1620 + i);
    saBlob(P, (saH(P, 1640 + i) - 0.5) * (10 + y * 0.8) + 0.3, y + 0.3, 0.8 + 1.1 * saH(P, 1660 + i), 'rgba(0,0,0,.35)', 1680 + i); // prettier-ignore
    saBlob(P, (saH(P, 1640 + i) - 0.5) * (10 + y * 0.8), y, 0.8 + 1.1 * saH(P, 1660 + i), i % 2 ? '#a79c8a' : '#7d7468', 1680 + i); // prettier-ignore
  }
  saTree(P, -5.4, 5.6, 1.5);
};
/** 吊車倒塌：長長的桁架吊臂壓在工地上 */
SC_ART.crane = (P) => {
  saLot(P, '#6b5f4b');
  saMass(P, -8.6, -8.6, 9, 8, '#7b766b', 0.7);
  for (let i = 0; i < 5; i++) saRect(P, -8 + i * 1.8, -8, 0.5, 6.8, '#a8603a');
  const g = P.g;
  g.save();
  g.translate(6, 5.6);
  g.rotate(-2.55);
  saRect(P, -2.8, -2, 5, 0.9, '#232528');
  saRect(P, -2.8, 1.2, 5, 0.9, '#232528');
  saMass(P, -3.2, -1.4, 5, 2.8, '#e0a52c', 0.5);
  saLine(P, [[1, -0.1], [21, 1.1]], 'rgba(0,0,0,.35)', 1.8); // prettier-ignore
  for (const o of [-0.7, 0.7]) saLine(P, [[1, o], [20.6, o * 0.7]], '#e0a52c', 0.34); // prettier-ignore
  saLine(P, Array.from({ length: 17 }, (_, i) => [1.4 + i * 1.2, i % 2 ? 0.6 : -0.6]), '#c98f20', 0.24); // prettier-ignore
  g.restore();
  saBits(P, -6, -3, 6, 26, ['#a8603a', '#8d8577', '#5b5046'], 1700, 0.9);
};
/** 鷹架倒塌：散亂的鋼管與踏板 */
SC_ART.scaffold = (P) => {
  for (let i = 0; i < 26; i++) {
    const a = (saH(P, 1720 + i) - 0.5) * 1.4,
      x = -8 + 16 * saH(P, 1750 + i),
      y = 7.4 + 4.4 * saH(P, 1780 + i);
    if (i % 4)
      saLine(P, [[x - Math.cos(a) * 2.2, y - Math.sin(a) * 2.2], [x + Math.cos(a) * 2.2, y + Math.sin(a) * 2.2]], i % 2 ? '#c9ced2' : '#8f979c', 0.24); // prettier-ignore
    else saRect(P, x - 1.2, y - 0.35, 2.4, 0.7, '#3f7f9a');
  }
  saRect(P, -8.4, 6.2, 16.8, 1, '#2f8f6a');
};
/** 外牆吊籃歪一邊 */
SC_ART.gondola = (P) => {
  for (const x of [-2.8, 2.4]) saLine(P, [[x, -3], [x, 7.2]], '#26282b', 0.24); // prettier-ignore
  saMass(P, -3.4, -4, 1.4, 1.6, '#d0a034', 0.4);
  saMass(P, 1.8, -4, 1.4, 1.6, '#d0a034', 0.4);
  const g = P.g;
  g.save();
  g.translate(-0.2, 7.6);
  g.rotate(0.2);
  saMass(P, -3.2, -0.7, 6.4, 1.4, '#e06a2a', 0.8);
  saRect(P, -2.8, -0.35, 5.6, 0.7, '#3a3c40');
  g.restore();
  SC_ART.airbag(P, '9.6');
};
/** 救生氣墊；v 是中心 y */
SC_ART.airbag = (P, v) => {
  const y = +v || 9.6;
  saMass(P, -2.6, y, 5.2, 4.4, '#d9652c', 0.5);
  saRect(P, -2, y + 0.6, 4, 3.2, '#f0a04a');
  saLine(P, [[-1, y + 1.2], [1, y + 3.2]], '#fff4e0', 0.4); // prettier-ignore
  saLine(P, [[1, y + 1.2], [-1, y + 3.2]], '#fff4e0', 0.4); // prettier-ignore
};
/** 打開的人孔，上面架三腳架；v：well 水井 */
SC_ART.manhole = (P, v) => {
  if (v !== 'well') SC_ART.walk(P, '');
  else {
    SC_ART.grass(P, '');
    saDisc(P, 0, 1, 2.7, '#8d8577');
    for (let i = 0; i < 12; i++) saLine(P, [[Math.cos(i * 0.52) * 1.9, 1 + Math.sin(i * 0.52) * 1.9], [Math.cos(i * 0.52) * 2.7, 1 + Math.sin(i * 0.52) * 2.7]], '#57534b', 0.2); // prettier-ignore
  }
  saDisc(P, 0, 1, 1.9, '#4a4c4e');
  saDisc(P, 0, 1, 1.5, '#08090a');
  if (v !== 'well') {
    saDisc(P, 3.7, 2.5, 1.5, 'rgba(0,0,0,.35)');
    saDisc(P, 3.4, 2.2, 1.5, '#6f7376');
    for (const o of [-0.7, 0, 0.7]) saLine(P, [[2.4, 2.2 + o], [4.4, 2.2 + o]], '#4c5053', 0.2); // prettier-ignore
  }
  for (const a of [0.5, 2.6, 4.7]) saLine(P, [[0, 1], [Math.cos(a) * 3.2, 1 + Math.sin(a) * 3.2]], '#d8dcde', 0.28); // prettier-ignore
  saDisc(P, 0, 1, 0.4, '#d23f34');
  saCones(P, [[-5, -3], [5, -3], [-5, 5], [5, 5]]); // prettier-ignore
};
/** 淹水：水面與泡在水裡的車 */
SC_ART.flood = (P) => {
  saBlob(P, 0, 2, 13, 'rgba(74,104,112,.82)', 1800, 11);
  saCar(P, -4.6, 5, 0.2, 'sedan', '#c9a24a');
  saCar(P, 3.8, 7.6, -0.3, 'suv', '#8a919b');
  saBlob(P, -6, 5, 2.4, 'rgba(74,104,112,.75)', 1812, 1.6);
  saBlob(P, 5.6, 7.2, 2.2, 'rgba(74,104,112,.75)', 1822, 1.6);
  saBits(P, 0, 3, 10, 14, ['#a98252', '#d9d6cd', '#3f7a4a'], 1830, 0.9);
};
SC_LIVE.flood = (P) => saRipple(P, 0, 3, 7, '190,220,226');
/** 水波 @param {ArtPen} P @param {string} rgb */
function saRipple(P, x, y, r, rgb) {
  const g = P.g;
  g.lineWidth = Math.max(0.25, 1 / P.m);
  for (let i = 0; i < 3; i++) {
    const ph = (S.t * 0.22 + i / 3) % 1;
    g.strokeStyle = 'rgba(' + rgb + ',' + (0.6 * (1 - ph) * Math.min(1, ph * 5)).toFixed(3) + ')';
    g.beginPath();
    g.ellipse(x, y, r * (0.2 + 0.8 * ph), r * (0.16 + 0.6 * ph), 0, 0, TAU);
    g.stroke();
  }
}
/** 把原點移到旁邊的水面上，岸在 +y；四周沒有水時不動 @param {ArtPen} P */
function saToSea(P) {
  const { x, y } = P.inc,
    v = TAC_SDV[shipSeaSide(x, y)] || [[1, 1], [1, -1], [-1, 1], [-1, -1]].find(([a, b]) => seaCell(x + a, y + b)); // prettier-ignore
  if (!v) return false;
  P.g.rotate(-P.a);
  P.g.translate(v[0] * 20, v[1] * 20);
  P.g.rotate(Math.atan2(v[0], -v[1]));
  return true;
}
/** 溺水處：救生圈、拋繩；v：kayak 翻覆的獨木舟、swift 急流與大石、rock 消波塊與釣具、dive 潛水旗浮標 */
SC_ART.water = (P, v) => {
  // 旁邊就是海或湖：直接畫在那片水面上；沒有才補一塊水塘
  if (!saToSea(P)) {
    saBlob(P, 0, 0, 11, 'rgba(38,92,124,.95)', 1900, 9.4);
    saBlob(P, 0.6, 0.4, 7.4, 'rgba(56,120,152,.7)', 1912, 6);
  }
  if (v === 'swift')
    for (let i = 0; i < 9; i++) {
      const x = -8 + 16 * saH(P, 1920 + i),
        y = -6.6 + 13 * saH(P, 1940 + i);
      saBlob(P, x + 1, y, 1.9, 'rgba(232,242,244,.75)', 1960 + i, 1.1);
      saBlob(P, x, y, 1.3, '#8a8478', 1970 + i);
    }
  if (v === 'rock')
    for (let i = 0; i < 12; i++) {
      const x = -9 + 1.7 * i,
        y = 4.8 + 2.6 * saH(P, 1985 + i);
      for (let j = 0; j < 3; j++) {
        const a = i + (j * TAU) / 3;
        saLine(P, [[x, y], [x + Math.cos(a) * 1.5, y + Math.sin(a) * 1.5]], j ? '#9aa09a' : '#b3b8b0', 0.9); // prettier-ignore
      }
    }
  if (v === 'rock') saLine(P, [[2, 4.4], [6.4, -2.6]], '#26282b', 0.2); // prettier-ignore
  if (v === 'kayak') {
    saDisc(P, -1.2, -1, 3.3, '#e8b02c', 0.85, 0.4);
    saDisc(P, -1.2, -1, 2.7, '#c98f20', 0.3, 0.4);
    saLine(P, [[1.6, 2.6], [5, 1]], '#d9dde0', 0.24); // prettier-ignore
    saDisc(P, 5.1, 0.9, 0.7, '#d23f34', 0.34, -0.4);
  }
  if (v === 'dive') {
    saDisc(P, 0.8, -0.8, 1, '#ef7a2a');
    saRect(P, 1.4, -3, 2.6, 1.7, '#d23f34');
    saLine(P, [[1.4, -3], [4, -1.3]], '#f4efe2', 0.4); // prettier-ignore
  } else {
    saDisc(P, 2.8, 2.4, 1.15, '#f0603a');
    for (let i = 0; i < 4; i++) saDisc(P, 2.8 + Math.cos(i * 1.57) * 0.85, 2.4 + Math.sin(i * 1.57) * 0.85, 0.3, '#f6f1e4'); // prettier-ignore
    saDisc(P, 2.8, 2.4, 0.55, '#2f7294');
    saLine(P, [[3.4, 3.2], [4.8, 5.4], [4, 7.6], [5.4, 9.8]], '#f2e2a0', 0.24); // prettier-ignore
  }
};
SC_LIVE.water = (P) => {
  saToSea(P);
  saRipple(P, -1, -0.6, 5.4, '214,236,244');
};
/** 協尋、山區搜救：登山步道、帳篷、搜索標旗 */
SC_ART.search = (P) => {
  saLine(P, [[-11, 8], [-6, 4.4], [-2, 5], [2, 0.6], [1, -4], [6, -9.4]], '#a38d62', 1); // prettier-ignore
  const g = P.g;
  g.setLineDash([1.4, 1.1]);
  g.strokeStyle = '#efcb4a';
  g.lineWidth = 0.32;
  g.beginPath();
  g.ellipse(0.4, -0.6, 7.4, 6.4, 0, 0, TAU);
  g.stroke();
  g.setLineDash([]);
  for (const [x, y] of [
    [-4.8, 1.4],
    [3.4, 3.4],
    [4.4, -3.8],
    [-2.6, -4.8],
  ]) {
    // prettier-ignore
    saDisc(P, x, y, 0.3, '#26282b');
    saRect(P, x, y - 1, 1.3, 0.9, '#f0603a');
  }
  saMass(P, 1.4, 0.9, 1.2, 1, '#3f6ea0', 0.2);
};
/** 帳篷 @param {ArtPen} P @param {string} col */
function saTent(P, x, y, s, col, a = 0) {
  const g = P.g;
  g.save();
  g.translate(x, y);
  g.rotate(a);
  saGable(P, -s, -s * 0.8, s * 2, s * 1.6, col, 0, 0.5);
  g.restore();
}
/** 露營區 */
SC_ART.camp = (P) => {
  SC_ART.grass(P, '');
  saTent(P, -5, -4.4, 2.2, '#3f7fa0', 0.3);
  saTent(P, 4.8, -5, 2.1, '#d0a034', -0.4);
  saTent(P, 0, 1, 2.4, '#b5452f', 0.1);
  saCar(P, 6, 5, 0.4, 'suv', '#5f6f66');
  saDisc(P, -3.6, 4.6, 0.9, '#57534b');
  saDisc(P, -3.6, 4.6, 0.55, '#1a1512');
  if (P.hot) P.fire.push({ x: 0, y: 1, r: 2.6, k: 'open' });
};
/** 飛行傘掛在樹上 */
SC_ART.chute = (P) => {
  SC_ART.woods(P, '');
  saTree(P, 0, 0.6, 2.8);
  const g = P.g;
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + (i / 8) * Math.PI;
    saLine(P, [[0.4, 1.8], [Math.cos(a) * 6, -0.6 + Math.sin(a) * 3.2]], 'rgba(240,238,228,.6)', 0.1); // prettier-ignore
  }
  for (let i = 0; i < 8; i++) {
    g.strokeStyle = i % 2 ? '#f0c23a' : '#d2452f';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(0, -0.6, 6, 3.2, 0.1, Math.PI + (i / 8) * Math.PI, Math.PI + ((i + 1.08) / 8) * Math.PI);
    g.stroke();
  }
};
/** 農機翻覆：曳引機側躺在田裡 */
SC_ART.tractor = (P) => {
  saBlob(P, 0, 0.6, 7.4, '#6a5436', 2000, 5.4);
  for (let i = -3; i <= 3; i++) saLine(P, [[-7, i * 1.6], [7, i * 1.6 + 0.3]], 'rgba(44,32,18,.5)', 0.4); // prettier-ignore
  const g = P.g;
  g.save();
  g.rotate(0.7);
  g.scale(1.35, 1.35);
  saRect(P, -2.1, -1, 4.6, 2.6, 'rgba(0,0,0,.35)');
  saRect(P, -2.2, -1.1, 4.4, 1.7, '#b0382f');
  saRect(P, -1.4, -1.1, 1.6, 1.7, '#7f2822');
  for (const [x, r] of [
    [-1.4, 1.25],
    [1.6, 0.8],
  ]) {
    // prettier-ignore
    saDisc(P, x, 1.1, r, '#17181a');
    saDisc(P, x, 1.1, r * 0.5, '#e0b03a');
  }
  g.restore();
};
/** 農田噴藥：背負式噴霧器與藥瓶 */
SC_ART.field = (P) => {
  saBlob(P, 0, 0, 10.4, '#566b38', 2010);
  for (let i = -4; i <= 4; i++) saLine(P, [[-8.4, i * 1.9], [8.4, i * 1.9]], '#7d9a4c', 0.7); // prettier-ignore
  saMass(P, -0.9, 0.2, 1.8, 2.2, '#3f7fa0', 0.3);
  saLine(P, [[0.9, 1.2], [3.6, 0], [5.4, 1]], '#26282b', 0.28); // prettier-ignore
  for (let i = 0; i < 3; i++) saDisc(P, -2.6 - i, 2.6, 0.4, '#f0ede2');
};
/** 鞭炮、煙火：紅色紙屑、空的煙火盒 */
SC_ART.cracker = (P) => {
  SC_ART.walk(P, '');
  saBlob(P, 0, 1, 2.6, 'rgba(14,11,10,.6)', 2100);
  saBits(P, 0, 1, 7, 90, ['#d23f34', '#b0302a', '#e8a53a'], 2110, 0.5);
  saMass(P, -1, 0, 2, 2, '#c8473c', 0.4);
  for (let i = 0; i < 9; i++) saDisc(P, -0.6 + (i % 3) * 0.6, 0.4 + ((i / 3) | 0) * 0.6, 0.2, '#17120f');
};
/** 燒金紙：金桶與散落的金紙 */
SC_ART.joss = (P) => {
  SC_ART.walk(P, '');
  saBits(P, 0, 1, 6, 46, ['#e8c65a', '#d9a53a', '#c8473c'], 2130, 0.7);
  saDisc(P, 0.4, 1.4, 1.8, 'rgba(0,0,0,.35)');
  saDisc(P, 0, 1, 1.8, '#a5432f');
  saDisc(P, 0, 1, 1.3, '#1a1210');
  saMass(P, -6, -4, 4.6, 1.8, '#8a3a2c', 0.4);
  P.fire.push({ x: 0, y: 1, r: 1.7, k: 'open' });
};
/** 鬥毆、打架：翻倒的桌椅、碎酒瓶；v：knife 封鎖與證物牌 */
SC_ART.brawl = (P, v) => {
  for (const [x, y] of [[-4, 7.4], [3.4, 8.2]]) saDisc(P, x, y, 1.1, '#8f979c'); // prettier-ignore
  for (let i = 0; i < 7; i++) saMass(P, -6 + 12 * saH(P, 2200 + i), 6.6 + 4 * saH(P, 2210 + i), 0.9, 0.9, i % 2 ? '#c8473c' : '#3f7fa0', 0.2); // prettier-ignore
  saBits(P, 0, 8.6, 5.4, 34, ['#4f8a5a', '#cfe3da', '#7a4a26'], 2220, 0.5);
  if (v === 'knife') SC_ART.marks(P, '');
};
/** 黃色證物牌與封鎖線 */
SC_ART.marks = (P) => {
  for (let i = 0; i < 4; i++) {
    const x = -4.6 + i * 3,
      y = 7.6 + 2.6 * saH(P, 2230 + i);
    saMass(P, x, y, 0.9, 0.9, '#f0c52c', 0.25);
    saRect(P, x + 0.35, y + 0.2, 0.2, 0.5, '#1b1a16');
  }
  SC_ART.tape(P, '');
};
/** 門口拉起的封鎖線 */
SC_ART.tape = (P) => saTape(P, [[-8.8, 6.6], [-8.8, 11.6], [8.8, 11.6], [8.8, 6.6]]); // prettier-ignore
/** 人潮推擠：歪倒的圍欄與滿地雜物 */
SC_ART.crowd = (P) => {
  SC_ART.walk(P, '');
  for (const [x, y, a] of [
    [-6, -4, 0.2],
    [-2, -3, 0.9],
    [3, -4.4, -0.3],
    [5.6, 1, 1.3],
    [-6, 3, -1],
  ]) {
    // prettier-ignore
    const g = P.g;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    saLine(P, [[-2, 0], [2, 0]], '#c9ced2', 0.34); // prettier-ignore
    for (let i = -2; i <= 2; i++) saLine(P, [[i, -0.5], [i, 0.5]], '#9aa3a8', 0.2); // prettier-ignore
    g.restore();
  }
  saBits(P, 0, 2, 8, 60, ['#d9d6cd', '#c8473c', '#3f7fa0', '#e8c23a', '#26282b'], 2250, 0.7);
};
/** 可疑包裹：中央一個背包、機器人與沙包圈 */
SC_ART.bomb = (P) => {
  SC_ART.walk(P, '');
  for (let i = 0; i < 12; i++) {
    const a = (i / 14) * TAU + 2.1;
    saDisc(P, Math.cos(a) * 3.4, Math.sin(a) * 3.4, 0.85, i % 2 ? '#a3937a' : '#8d7e66', 0.6, a + Math.PI / 2);
  }
  saMass(P, -0.9, -0.8, 1.8, 1.6, '#39424a', 0.3);
  saRect(P, -0.6, -0.5, 1.2, 0.3, '#d23f34');
  saMass(P, 4.4, 4.8, 1.8, 1.2, '#57606a', 0.3);
  saLine(P, [[4.6, 5], [2.9, 3.6]], '#c9ced2', 0.28); // prettier-ignore
  SC_ART.tape(P, '');
};
SC_LIVE.bomb = (P) => {
  if (S.t % 1 < 0.35) saDisc(P, 0, 0.3, 0.4, '#ff5040');
};
/** 大量傷病患、恐攻、孤狼：翻倒的物品、散落的包與封鎖線 */
SC_ART.attack = (P) => {
  SC_ART.crowd(P, '');
  SC_ART.marks(P, '');
};
/** 攤販與活動帳：節慶、喜宴、餐會 */
SC_ART.fete = (P) => {
  saLot(P, '#5c5547');
  for (let i = 0; i < 3; i++) saGable(P, -9 + i * 6.2, -9, 5.6, 5.4, ['#c8473c', '#e8e2d2', '#3f7fa0'][i], 0, 0.6);
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < 4; i++) {
      const x = -6.8 + i * 4.5,
        y = 0 + r * 5;
      for (let j = 0; j < 6; j++)
        saDisc(P, x + Math.cos(j * 1.05) * 1.75, y + Math.sin(j * 1.05) * 1.75, 0.42, '#b0382f');
      saDisc(P, x, y, 1.25, '#f0e2d8');
      saDisc(P, x, y, 0.5, '#d99a7a');
    }
};
/** 演唱會、表演舞台 */
SC_ART.stage = (P) => {
  saLot(P, '#3c3b40');
  saMass(P, -7, -8.8, 14, 5.4, '#26242c', 0.8);
  for (let i = 0; i < 6; i++) saDisc(P, -5.8 + i * 2.3, -4, 0.5, ['#f0509a', '#50b4f0', '#f0d050'][i % 3]);
  for (const x of [-8.6, 7.2]) saMass(P, x, -5, 1.5, 3, '#17171a', 0.6);
  for (let r = 0; r < 5; r++) for (let i = 0; i < 9; i++) saRect(P, -7.6 + i * 1.75, 0 + r * 1.8, 1, 0.9, '#6a6470');
};
/** 廟會過火：炭火鋪成的長道 */
SC_ART.embers = (P) => {
  SC_ART.temple(P, '');
  saRect(P, -7, 7.6, 14, 3, '#1c1411');
  saBits(P, -3, 9.1, 1.6, 30, ['#ff7a2a', '#d23f1c', '#ffb04a'], 2300, 0.6);
  saBits(P, 0, 9.1, 1.5, 30, ['#ff7a2a', '#d23f1c', '#ffb04a'], 2420, 0.6);
  saBits(P, 3.4, 9.1, 1.5, 30, ['#ff7a2a', '#d23f1c', '#ffb04a'], 2540, 0.6);
};
/** 路跑：補給桌、紙杯與交通錐 */
SC_ART.race = (P) => {
  SC_ART.walk(P, '');
  saMass(P, -6.4, -4.4, 7, 2, '#3f7fa0', 0.4);
  for (let i = 0; i < 12; i++) saDisc(P, -5.9 + (i % 6) * 1.1, -3.9 + ((i / 6) | 0) * 0.9, 0.3, '#f4f1e8');
  saBits(P, 0, 2, 6, 24, ['#f4f1e8', '#e2dfd4'], 2600, 0.5);
  saCones(P, [[-7, 6], [-2.4, 6], [2.4, 6], [7, 6]]); // prettier-ignore
};
/** 溫泉池 */
SC_ART.spa = (P) => {
  saLot(P, '#6a6152');
  saFlat(P, -9, -9, 18, 5, '#8a6a4c', 1);
  for (const [x, y, r] of [
    [-4, 1.4, 3.6],
    [4.4, 3, 3],
  ]) {
    // prettier-ignore
    saBlob(P, x, y, r * 1.25, '#857c6c', 2700, r * 1.1);
    saBlob(P, x, y, r * 1.05, '#6fb3a8', 2700, r * 0.9);
  }
};
SC_LIVE.spa = (P) => saCloud(P, -4, 1.4, '236,240,240', 4);
/** 兒童遊戲場：溜滑梯、鞦韆 */
SC_ART.play = (P) => {
  saLot(P, '#4f6b45');
  saDisc(P, 0, 0, 7.4, '#c98a4a');
  saMass(P, -4, -4, 3.4, 3.4, '#d23f34', 0.9);
  saMass(P, -0.6, -3.1, 5.4, 1.5, '#f0c23a', 0.5);
  saLine(P, [[-4, 3.4], [3, 3.4]], '#3f7fa0', 0.5); // prettier-ignore
  for (const x of [-2.6, 0.8]) saRect(P, x, 3.1, 1.2, 1.6, '#26282b');
  saTree(P, 7.4, 6.6, 1.6);
};
/** 停在路邊的車，車內有人受困；v：key 車窗貼遮陽 */
SC_ART.parked = (P) => {
  saLot(P, '#4a4b4d');
  for (let i = 0; i < 4; i++) saLine(P, [[-6.6 + i * 4.4, -2], [-6.6 + i * 4.4, 4]], '#d9d6cc', 0.2); // prettier-ignore
  saCar(P, -4.4, 1, Math.PI / 2, 'suv', '#5f6f66');
  saCar(P, 0, 1, Math.PI / 2, 'sedan', '#d9dde0');
  saBits(P, 1.8, 1.6, 0.8, 10, ['#cfe3ea', '#9fb3bd'], 2750, 0.35); // 擊破的車窗
};
/** 機械停車塔 */
SC_ART.parktower = (P) => {
  saLot(P, '#4b4b48');
  saFlat(P, -5.4, -8, 10.8, 11, '#7f8f98', 2.6);
  saMass(P, -2, -5.6, 4, 2.6, '#a7aaa8', 0.5);
  saRect(P, -3.4, 3, 6.8, 5, '#3a3b3d');
  saDisc(P, 0, 5.5, 2.9, '#8b9196');
  saCar(P, 0, 5.5, Math.PI / 2, 'sedan', '#b0473d');
};
/** 圍籬尖刺 */
SC_ART.fence = (P) => {
  SC_ART.walk(P, '');
  saLine(P, [[-9, 0.6], [9, 0.6]], 'rgba(0,0,0,.35)', 0.8); // prettier-ignore
  saLine(P, [[-9, 0], [9, 0]], '#3a4148', 0.6); // prettier-ignore
  for (let i = -8; i <= 8; i++) saRect(P, i - 0.15, -0.6, 0.3, 1.2, '#aeb6bc');
  saBits(P, 1, 0.8, 1, 7, ['#b0302a'], 2780, 0.5);
};
/** 掉下來的鐵捲門 */
SC_ART.shutter = (P) => {
  saMass(P, -4.6, 7, 9.2, 2.6, '#a3abb0', 0.4);
  for (let i = 1; i < 5; i++) saLine(P, [[-4.6, 7 + i * 0.5], [4.6, 7 + i * 0.5]], '#747d83', 0.16); // prettier-ignore
};
/** 搬家：貨車與家具 */
SC_ART.moving = (P) => {
  saCar(P, -3, 10.4, 0, 'truck', '#e0a52c');
  saMass(P, 4, 8, 2.4, 1.2, '#8a5f3c', 0.4);
  saMass(P, 2.4, 9.8, 1.4, 1.4, '#c9a26a', 0.3);
  saMass(P, 5, 10, 1.4, 1.1, '#c9a26a', 0.3);
};
/** 蜂窩：樹上一大顆，周圍飛著黑點 */
SC_ART.bee = (P) => {
  saTree(P, 1.6, 7.6, 3);
  saDisc(P, 2.3, 8.3, 1.3, 'rgba(0,0,0,.35)');
  for (let i = 0; i < 4; i++) saDisc(P, 2, 8 - i * 0.08, 1.3 - i * 0.28, i % 2 ? '#8a5f34' : '#d0a05a');
};
SC_LIVE.bee = (P) => {
  for (let i = 0; i < 10; i++) {
    const a = S.t * (1.6 + 0.9 * saH(P, i)) * (i % 2 ? 1 : -1) + i * 2,
      r = 1.7 + 1.8 * saH(P, i + 20);
    saDisc(P, 2 + Math.cos(a) * r, 8 + Math.sin(a * 1.3) * r, 0.2, '#f0c23a');
  }
};
/** 蛇：盤在門口 */
SC_ART.snake = (P) => {
  const pts = Array.from({ length: 22 }, (_, i) => [-3 + i * 0.3, 9 + Math.sin(i * 0.7) * 0.8]);
  saLine(P, pts.map(([x, y]) => [x + 0.15, y + 0.2]), 'rgba(0,0,0,.4)', 0.6); // prettier-ignore
  saLine(P, pts, '#5f8f3c', 0.55);
  P.g.setLineDash([0.5, 0.7]);
  saLine(P, pts, '#d8c24a', 0.3);
  P.g.setLineDash([]);
  saDisc(P, 3.5, 9.6, 0.5, '#5f8f3c', 0.34);
  saMass(P, 5, 8.4, 1.8, 2, '#3f7fa0', 0.3);
};
/** 動物救援：小貓縮在屋簷邊，下面放著捕籠 */
SC_ART.animal = (P) => {
  saDisc(P, -1.6, 5.8, 0.75, '#d99a4a', 0.5);
  saDisc(P, -0.8, 5.7, 0.42, '#d99a4a');
  saLine(P, [[-2.2, 5.8], [-3, 5.2]], '#d99a4a', 0.24); // prettier-ignore
  saMass(P, 1.4, 8.4, 2.6, 1.6, '#8f979c', 0.35);
  for (let i = 0; i < 6; i++) saLine(P, [[1.6 + i * 0.45, 8.4], [1.6 + i * 0.45, 10]], '#4c5257', 0.12); // prettier-ignore
};
/** 靠牆的雙節梯 */
SC_ART.ladder = (P) => {
  for (const x of [3.6, 4.7]) saLine(P, [[x, 5.6], [x, 11.4]], '#d8dcde', 0.24); // prettier-ignore
  for (let i = 0; i < 9; i++) saLine(P, [[3.6, 5.9 + i * 0.64], [4.7, 5.9 + i * 0.64]], '#b3babd', 0.16); // prettier-ignore
};
/** 門口停著推床與救護用背包 */
SC_ART.cot = (P) => {
  saMass(P, 1.4, 9, 3.6, 1.2, '#e8e4d8', 0.3);
  saRect(P, 1.4, 9, 0.9, 1.2, '#9fc4d8');
  saRect(P, 2.9, 9, 0.35, 1.2, '#e06a2a');
  saMass(P, -0.8, 9.2, 1.2, 1, '#d2452f', 0.25);
};
/** 餐館排煙管：沿著外牆到屋頂 */
SC_ART.duct = (P) => {
  saLine(P, [[-5, 5.6], [-5, -2], [1, -2], [1, -5]], '#26282b', 1.5); // prettier-ignore
  saLine(P, [[-5, 5.6], [-5, -2], [1, -2], [1, -5]], '#b9c0c3', 1.1); // prettier-ignore
  saDisc(P, 1, -5.4, 1.1, '#8f979c');
};
/** 屋外的冷氣主機（起火） */
SC_ART.acunit = (P) => {
  saAc(P, 1.4, 6.4, 1.9);
  P.fire = [{ x: 2.3, y: 7.3, r: 1.7, k: 'open' }];
};
/** 稽查：公務資料夾與測水的水帶、倒出的煙火箱；v：water 測水 */
SC_ART.check = (P, v) => {
  if (v === 'water') {
    saDisc(P, 0, 9, 1, '#d23f34');
    saDisc(P, 0, 9, 0.5, '#f0603a');
    saLine(P, [[0, 9], [2.6, 10], [5.4, 9], [7.6, 10.4]], '#e8e2d2', 0.5); // prettier-ignore
    return;
  }
  for (let i = 0; i < 4; i++) saMass(P, -3.4 + i * 1.9, 8.4, 1.5, 1.3, i % 2 ? '#c8473c' : '#a98252', 0.3);
};
/** 港邊、機場等地圖已經畫好設施的地方：不另外蓋東西 */
SC_ART.none = () => {};
