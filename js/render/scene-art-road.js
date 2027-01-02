// 案件現場示意圖（續 scene-art.js）：馬路上的事故與車輛火警。+x 沿著馬路，車道中心約在 y = ±2.6、±5.6
'use strict';
const SA_PAINT = ['#b0473d', '#d9dde0', '#3f6ea0', '#c9a24a', '#5f6f66', '#8a919b', '#2f3b46'];
const saPaint = (P, i) => SA_PAINT[(saH(P, 700 + i) * SA_PAINT.length) | 0];
const SA_GLASS = ['#dfe6ea', '#9fb3bd', '#e2a04a', '#b0382f'];
/** 煞車痕 @param {ArtPen} P @param {number} len */
function saSkid(P, x, y, a, len) {
  const c = Math.cos(a),
    s = Math.sin(a);
  for (const o of [-0.8, 0.8])
    saLine(P, [[x - s * o, y + c * o], [x - s * o - c * len, y + c * o - s * len]], 'rgba(12,12,13,.6)', 0.3); // prettier-ignore
}
/** 漏出來的油水 @param {ArtPen} P */
const saOil = (P, x, y, r, sd = 720) => {
  saBlob(P, x, y, r, 'rgba(10,10,14,.5)', sd, r * 0.6);
  saBlob(P, x - r * 0.2, y - r * 0.1, r * 0.55, 'rgba(96,110,140,.28)', sd + 3, r * 0.3);
};
/** 上游擺的警示錐 @param {ArtPen} P */
const saWarn = (P, x = -13) => saCones(P, [[x, 0.6], [x + 2.8, 2.4], [x + 5.6, 4.2]]); // prettier-ignore

/** 汽車車禍受困：側撞，車頭凹陷 */
SC_ART.crash = (P) => {
  saSkid(P, -6.5, 2.7, 0, 6);
  saOil(P, 0.6, 2.2, 2.6);
  saCar(P, -2.9, 2.5, 0.08, 'sedan', '#b0473d', { cf: 0.95 });
  saCar(P, 1.9, 1.2, 1.25, 'suv', '#d9dde0', { cf: 0.3, cr: 0.5 });
  saBits(P, 0, 2.2, 4.2, 26, SA_GLASS, 730);
  saWarn(P);
};
/** 小車禍：機車與轎車擦撞 */
SC_ART.bump = (P) => {
  saSkid(P, -4, 2.8, 0, 3.4);
  saCar(P, -2, 2.8, 0.05, 'sedan', saPaint(P, 1), { cf: 0.3 });
  saMotoDown(P, 2.6, 4.2, 0.7);
  saBits(P, 1, 3.4, 2, 9, SA_GLASS, 740);
  saWarn(P, -11);
};
/** 機車車禍：倒地的機車、碎片與漏油；報案說兩台對撞就畫兩台、說自摔就只畫一台，其他是和小客車相撞 */
SC_ART.moto = (P) => {
  const say = String((P.inc.pm && P.inc.pm.sc) || ''),
    solo = /自摔|滑倒|自己/.test(say),
    two = /兩台|對撞/.test(say);
  saSkid(P, -3.2, 2.9, 0.06, 4);
  saOil(P, -0.4, 3.4, 1.5);
  saMotoDown(P, -1.2, 2.9, 0.35 + saH(P, 41) * 0.5);
  saBits(P, 0, 2.8, 3, 14, SA_GLASS, 750, 0.3);
  // 掉在地上的安全帽
  saDisc(P, 0.9, 4.9, 0.42, '#e8b23a');
  if (two) saMotoDown(P, 2.2, 1.2, Math.PI - 0.3 - saH(P, 42) * 0.4, { id: P.id + 5 });
  else if (!solo) saCar(P, 4.1, 1.9, Math.PI - 0.22, 'sedan', '#8a919b', { cf: 0.3 });
  saWarn(P, -11);
};
/** 國道事故：翻覆撞護欄，或追撞大貨車 */
SC_ART.hiway = (P) => {
  const roll = /翻|護欄/.test(String((P.inc.pm && P.inc.pm.sc) || ''));
  saSkid(P, -4, 1.8, 0.14, 9);
  saOil(P, 1.5, 3, 2.8);
  if (roll) {
    saCar(P, 1.4, 3.6, 0.55, 'sedan', '#b0473d', { roll: true });
    saLine(P, [[-5, 6.3], [0.6, 6.4], [2.6, 7.6], [4.4, 6.5], [9, 6.3]], '#c9ced2', 0.5); // prettier-ignore
  } else {
    saCar(P, 5.3, 2.6, 0, 'truck', '#3f6ea0');
    saCar(P, -2.6, 2.6, 0.05, 'sedan', '#b0473d', { cf: 1 });
  }
  saBits(P, 0, 3, 5, 26, SA_GLASS, 760);
  saCones(P, [[-17, 0.4], [-14, 1.8], [-11, 3.2], [-8, 4.6]]); // prettier-ignore
};
/** 連環車禍：五台車追撞 */
SC_ART.pileup = (P) => {
  const cars = /** @type {[number, number, number, string, any][]} */ ([
    [-13, 2.5, 0.04, 'suv', { cf: 0.55 }],
    [-7.2, 2.9, -0.2, 'sedan', { cf: 0.7, cr: 0.6 }],
    [-1.2, 1.9, 0.34, 'sedan', { cf: 0.9, cr: 0.8 }],
    [4.2, 3.2, -0.12, 'van', { cf: 0.5, cr: 0.8 }],
    [12.6, 2.6, 0, 'truck', {}],
  ]);
  saSkid(P, -16, 2.5, 0, 6);
  saOil(P, -3.6, 3, 3.2);
  saOil(P, 6.6, 2.4, 2.2, 725);
  cars.forEach(([x, y, a, k, o], i) => saCar(P, x, y, a, k, SA_PAINT[i], o));
  saCar(P, -2.4, -2.6, Math.PI - 0.75, 'sedan', '#c9a24a', { cf: 0.6 });
  saBits(P, -4, 2.4, 6, 24, SA_GLASS, 770);
  saBits(P, 4, 2.4, 6, 20, SA_GLASS, 800);
};
/** 遊覽車事故：橫在路上，車頭撞壞 */
SC_ART.coach = (P) => {
  saSkid(P, -7, 1.5, 0.2, 9);
  saOil(P, 4, 1.8, 3);
  saCar(P, 0, 0.6, 0.5, 'bus', '#3a7fa0', { cf: 0.9 });
  saCar(P, 8.8, 4, 1.9, 'sedan', '#d9dde0', { cr: 0.9 });
  saBits(P, 5, 3.2, 4.4, 26, SA_GLASS, 810);
  saBits(P, -2, 5, 3.4, 9, ['#41597a', '#7a4438', '#5b6b4c'], 840, 1);
  saWarn(P, -17);
};
/** 公車停在路邊，車門開著 */
SC_ART.bus = (P) => {
  saCar(P, 0, 4.4, 0, 'bus', '#3a8f6a');
  for (const x of [4, -1]) saRect(P, x, 5.9, 1.6, 0.4, '#f0d27a');
  saMass(P, -4, 8.2, 8, 1.6, '#5f7d8a', 0.5);
};
/** 倒在地上的腳踏車 @param {ArtPen} P */
function saBike(P, x, y, a, col = '#3f9a86') {
  const g = P.g;
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.scale(1.9, 1.9);
  g.strokeStyle = '#17181a';
  g.lineWidth = 0.1;
  for (const w of [-0.55, 0.55]) {
    g.beginPath();
    g.arc(w, 0.15, 0.34, 0, TAU);
    g.stroke();
  }
  saLine(P, [[-0.55, 0.15], [-0.2, -0.32], [0.38, -0.32], [0, 0.18], [-0.55, 0.15]], col, 0.1); // prettier-ignore
  saLine(P, [[0.55, 0.15], [0.36, -0.46], [0.56, -0.52]], col, 0.1); // prettier-ignore
  saLine(P, [[-0.32, -0.46], [-0.08, -0.46]], '#26282b', 0.14); // prettier-ignore
  g.restore();
}
/** 自行車摔倒 */
SC_ART.bike = (P) => {
  saLine(P, [[-5, 4.2], [-3, 4.3], [-1.6, 4.8]], 'rgba(12,12,13,.5)', 0.22); // prettier-ignore
  saBike(P, 0, 4.9, 0.5);
  saDisc(P, 2.2, 5.8, 0.48, '#d9534a');
  saRect(P, -1.8, 6.2, 0.9, 0.7, '#4a6ea0');
  saCones(P, [[-6.4, 3.4], [4.4, 3.4]]); // prettier-ignore
};
/** 路倒：酒瓶、背包、一隻鞋與圍起來的三角錐 */
SC_ART.down = (P) => {
  for (let i = 0; i < 3; i++) saRect(P, -1.6 + i * 1.1, 4.6 + saH(P, i + 50) * 1.4, 0.95, 0.34, i % 2 ? '#3e7a4a' : '#7a4a26'); // prettier-ignore
  saMass(P, 1.9, 5, 1.1, 0.9, '#4a5f88', 0.2);
  saRect(P, -2.8, 6.2, 0.7, 0.32, '#d9d6cd');
  saCones(P, [[-4.6, 3.6], [4.6, 3.6], [-4.6, 7.4], [4.6, 7.4]]); // prettier-ignore
};
/** 智慧手錶報案：現場只有一支掉在路邊的手錶，和一台停著的機車 */
SC_ART.watch = (P) => {
  saMoto(P, -2.4, 5.6, 0.3);
  saLine(P, [[1.1, 5.4], [3.5, 5]], '#2b2f36', 0.5); // prettier-ignore
  saDisc(P, 2.3, 5.2, 0.62, '#15181c');
  saDisc(P, 2.3, 5.2, 0.4, '#63d3c0');
};
/** 出勤車禍：救護車與轎車 */
SC_ART.ucrash = (P) => {
  saSkid(P, -4, 2.4, 0, 6);
  saCar(P, -2.8, 2.4, 0.1, 'van', '#f0efe8', { cf: 0.5 });
  saRect(P, -4.6, 2, 3, 0.5, '#d23f34');
  saCar(P, 3, 1.2, 1.5, 'sedan', '#5f6f66', { cr: 0.5 });
  saBits(P, 1, 2, 3, 18, SA_GLASS, 860);
  saWarn(P);
};
/** 車輛火警：v 是起火的車種 */
SC_ART.burn = (P, v) => {
  const moto = v === 'car' && /機車/.test(String((P.inc.pm && P.inc.pm.sc) || ''));
  if (moto) {
    for (let i = 0; i < 6; i++) saMoto(P, -5 + i * 2, 5.2, -Math.PI / 2, { id: P.id + i, burn: i > 0 && i < 4 });
    P.fire.push({ x: -1, y: 5, r: 2.9, k: 'open' });
    return;
  }
  const L = { car: 'sedan', truck: 'semi', bus: 'bus', garb: 'truck' }[v] || 'sedan';
  saOil(P, 0, 3.4, SA_CAR[L][0] * 0.45);
  saCar(P, 0, 2.8, 0.03, L, '#7a3a3a', { burn: P.prog > 0.55 });
  if (v === 'garb')
    saPx(P, -1.5, 2.8, 0.03, (g, k) => {
      tacGarbBody(g, 5.6 * k, 2.4 * k, { burn: P.prog > 0.55 });
    });
  if (v === 'truck') {
    saBits(P, -8, 4, 4, 14, ['#a98252', '#6f5a3e', '#c9b48a'], 870, 0.9);
    P.fire.push({ x: -3.4, y: 2.8, r: 3.3, k: 'open' });
  } else if (v === 'bus') P.fire.push({ x: -4, y: 2.8, r: 2.8, k: 'open' });
  else if (v === 'garb') {
    saBits(P, -7.4, 3, 3, 24, ['#d9d6cd', '#3f7a4a', '#2b2f36', '#c9a24a'], 880, 0.8);
    P.fire.push({ x: -3, y: 2.8, r: 2.4, k: 'open' });
  } else P.fire.push({ x: 1.9, y: 2.8, r: 2.1, k: 'open' });
  saWarn(P, L === 'semi' ? -20 : -14);
};
/** 騎樓前一整排機車，中間幾台起火，取代屋頂的起火點 */
SC_ART.motos = (P) => {
  for (let i = 0; i < 9; i++) saMoto(P, -7.6 + i * 1.9, 9, -Math.PI / 2, { id: P.id + i, burn: i > 2 && i < 6 });
  P.fire = [{ x: 0, y: 8.8, r: 2.9, k: 'open' }];
};
/** 油罐、化學槽車翻覆：槽體側躺，內容物流了一地 */
SC_ART.tanker = (P) => {
  saSkid(P, -8, 1.4, 0.12, 7);
  saBlob(P, 1.6, 4.4, 5.6, 'rgba(170,176,72,.5)', 890, 3.4);
  saBlob(P, 2.6, 4.6, 3.4, 'rgba(206,210,110,.4)', 895, 2);
  saPx(P, -0.8, 1.6, 0.34, (g, k) => {
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillRect(-5 * k, -0.9 * k, 11 * k, 3 * k);
    tacTankBody(g, -5.4 * k, -1.35 * k, 9.4 * k, 2.7 * k, { rear: -1 });
    // 側躺：露出底盤的車輪
    g.fillStyle = '#131315';
    for (const x of [-4.4, -3.2, 2.4]) g.fillRect(x * k, 1.3 * k, 0.9 * k, 0.6 * k);
  });
  saCar(P, 6.8, 4.2, 0.75, 'van', '#c8562f', { cf: 0.6 });
  saTape(P, [[-9, -2], [-9, 9], [10, 9]]); // prettier-ignore
};
/** 路面坍陷：大洞、裂縫與半陷下去的車 */
SC_ART.sinkhole = (P) => {
  saBlob(P, 0, 1, 6.2, '#6b5a44', 900, 5.4);
  saBlob(P, 0.2, 1.2, 5.2, '#3a2e22', 905, 4.5);
  saBlob(P, 0.5, 1.5, 3.9, '#0d0a08', 910, 3.3);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    saLine(P, [5.6, 7.4, 9.4].map((r, j) => [Math.cos(a + j * 0.09) * r, 1 + Math.sin(a + j * 0.09) * r * 0.9]), 'rgba(10,9,8,.75)', 0.28); // prettier-ignore
  }
  saLine(P, [[-5, 2.4], [4.8, 0.6]], '#7d98a6', 0.7); // prettier-ignore
  saCar(P, -2.6, 0.6, 0.5, 'sedan', '#c9a24a', { cf: 0.5 });
  saTape(P, [[-9, -7], [9, -7], [9, 9], [-9, 9], [-9, -7]]); // prettier-ignore
};
/** 鐵軌 @param {ArtPen} P @param {number} y */
function saTrack(P, y, x0 = -30, x1 = 30) {
  saRect(P, x0, y - 1.9, x1 - x0, 3.8, '#57534b');
  for (let x = x0; x < x1; x += 1.3) saRect(P, x, y - 1.35, 0.55, 2.7, '#3b3027');
  for (const o of [-0.75, 0.75]) saLine(P, [[x0, y + o], [x1, y + o]], '#aeb3b6', 0.22); // prettier-ignore
}
/** 一節車廂 @param {ArtPen} P @param {string} col */
function saCoach(P, x, y, a, col, L = 13, head = false) {
  const g = P.g;
  g.save();
  g.translate(x, y);
  g.rotate(a);
  saRect(P, -L / 2 + 0.5, -1.1, L, 2.9, 'rgba(0,0,0,.35)');
  saRect(P, -L / 2, -1.45, L, 2.9, '#c4c9cc');
  saRect(P, -L / 2, -1.45, L, 0.45, col);
  saRect(P, -L / 2, 1, L, 0.45, col);
  for (let i = 0; i < 3; i++) saRect(P, -L / 2 + 1.6 + i * (L / 3), -0.7, 2, 1.4, '#8b9499');
  if (head) {
    saRect(P, L / 2 - 1.5, -1.45, 1.5, 2.9, col);
    saRect(P, L / 2 - 1.1, -1, 0.6, 2, '#1e2a36');
  }
  g.restore();
}
/** 鐵路事故：列車停住；平交道就畫被撞的車與斷掉的柵欄 */
SC_ART.train = (P) => {
  saTrack(P, 0);
  saCoach(P, -17.4, 0, 0, '#2c62a8');
  saCoach(P, -4, 0, 0, '#2c62a8', 13, true);
  if (/平交道|有車/.test(String((P.inc.pm && P.inc.pm.sc) || ''))) {
    saCar(P, 6.2, 2.4, 0.7, 'sedan', '#b0473d', { cf: 1 });
    for (let i = 0; i < 6; i++) saRect(P, 8.4 + i * 0.9, -5 + i * 0.25, 0.9, 0.5, i % 2 ? '#f2efe6' : '#d23f34');
    saBits(P, 5, 2, 3.6, 18, SA_GLASS, 920);
  } else {
    saRect(P, -12, 2.6, 26, 3.6, '#a7a293');
    saRect(P, -12, 2.6, 26, 0.5, '#e8c23a');
  }
};
/** 列車出軌：車廂折成之字形，軌道被扯歪 */
SC_ART.derail = (P) => {
  saTrack(P, 0);
  saBlob(P, 2, 3, 7, 'rgba(120,104,80,.55)', 930, 4);
  saCoach(P, -18.6, 0, 0, '#c8562f');
  saCoach(P, -5.6, 1.4, 0.24, '#c8562f');
  saCoach(P, 5.4, 1.6, -0.5, '#c8562f');
  saCoach(P, 14.6, 1.4, 0.62, '#c8562f', 13, true);
  saBits(P, 4, 4, 7, 26, ['#57534b', '#8b9499', '#3b3027'], 940, 0.7);
};
/** 輕軌與機車相撞 */
SC_ART.tram = (P) => {
  saLot(P, '#57554f');
  saTrack(P, 0, -9.5, 9.5);
  saCoach(P, -2, 0, 0, '#3a9a7a', 14, true);
  saMotoDown(P, 6.8, 1.8, 0.9);
  saBits(P, 6.4, 1.6, 2, 12, SA_GLASS, 950);
  saRect(P, -9, 3, 18, 2.6, '#a7a293');
  saRect(P, -9, 3, 18, 0.4, '#e8c23a');
};
/** 重大創傷：報案說是車禍就畫撞上電線桿的車，墜樓、壓傷等畫建物 */
SC_ART.pole = (P) => {
  const say = String((P.inc.pm && P.inc.pm.sc) || '');
  if (say && !/車|駕駛|騎士/.test(say)) return SC_ART.home(P, '');
  saLot(P, '#47463f');
  saRect(P, -9.5, 5, 19, 4.5, '#3c3c3e');
  saRect(P, -9.5, 4.4, 19, 0.6, '#a19c90');
  saSkid(P, -3, 4.6, -0.5, 6);
  saOil(P, 2.2, 1.6, 2);
  saCar(P, -0.4, 2.6, -0.5, 'sedan', '#b0473d', { cf: 1 });
  saLine(P, [[2.5, 0.7], [7.4, -3.6]], '#8f8a80', 0.7); // prettier-ignore
  saDisc(P, 2.5, 0.7, 0.7, '#b9b3a6');
  saBits(P, 2, 1.6, 3, 18, SA_GLASS, 960);
};
/** 翻倒的電動代步車 */
SC_ART.scoot = (P) => {
  const g = P.g;
  SC_ART.walk(P, '');
  g.save();
  g.translate(0, 2);
  g.rotate(0.6);
  saRect(P, -1.9, -1, 4, 2.3, 'rgba(0,0,0,.3)');
  saRect(P, -2, -0.9, 2.6, 1.9, '#b0382f');
  saRect(P, -1.8, -0.7, 1.4, 1.5, '#26282b');
  saLine(P, [[0.6, 0], [1.8, 0], [2, -0.8], [2, 0.8]], '#8f979c', 0.24); // prettier-ignore
  for (const [x, y] of [[-1.7, 1.1], [0.2, 1.1], [1.9, 1]]) saDisc(P, x, y, 0.42, '#141416'); // prettier-ignore
  g.restore();
  saCones(P, [[-4, 3.6], [4, 3.6]]); // prettier-ignore
};
