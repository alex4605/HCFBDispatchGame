// 急診醫局與 Doctor Car 待命室（右欄急診俯視圖）；座標用公尺，只畫不改狀態
'use strict';

/**
 * 急診醫局：上班的醫師與護理師打病歷、開會、倒咖啡；有 Doctor Car 時右側是待命區
 * @param {any} G @param {any} Q @param {number} hi @param {number} t
 * @returns {{ duty: number[][], dc: number[][] }} 可以說話的人的位置
 */
function hospOffice(G, Q, hi, t) {
  const out = { duty: /** @type {number[][]} */ ([]), dc: /** @type {number[][]} */ ([]) },
    { x, y, w, h } = Q.office,
    wall = G.st.wall,
    dc = w >= 8 ? hospDocCar(hi) : 0,
    ow = dc ? w - hospDocRoomW(w) : w;
  G.R(x, y, w, h, '#e9e3d6');
  G.R(x, y, 0.2, h, wall);
  // 門開在靠走道那一側的左邊
  G.R(x + 1.7, y + h, w - 1.7, 0.2, wall);
  const ly = y - 0.55;
  // 靠牆長桌與電腦：醫師、護理師輪流打病歷
  const dw = ow < 5 ? 1.6 : 1.75,
    n = Math.min(4, Math.max(1, Math.floor((ow - 0.5) / dw)));
  G.R(x + 0.5, y + 0.15, n * dw, 0.75, '#a9835c');
  for (let i = 0; i < n; i++) {
    const cx = x + 1.3 + i * dw,
      sit = i === 0 || i === 1 || (i + Math.floor(t / 40) + hi) % 3 !== 0;
    G.R(cx - 0.45, y + 0.25, 0.9, 0.22, '#1f2937');
    G.R(cx - 0.38, y + 0.29, 0.76, 0.1, '#7dd3fc');
    G.R(cx - 0.42, y + 1.12, 0.84, 0.8, '#475569');
    if (!sit) continue;
    G.staff(cx, y + 1.45, -Math.PI / 2, i % 2 ? 'nurse' : i ? 'scrub' : 'doc', hi * 5 + i + 2, { pose: 'hands' });
    out.duty.push([cx, y + 1.45]);
  }
  // 靠牆的出勤背包架：DMAT 包、特搜醫療組包（被接走時跟著出門）；榮總不跟特搜，軍醫院兩種都沒有（野戰外科裝備在手術室旁）
  const bx = x + 2.1;
  if (!G.st.mil) G.R(bx - 0.1, y + h - 0.95, 3.25, 0.95, '#8b7355');
  if (!G.st.mil) hospBag(G, bx, y + h - 0.88, '#1d4ed8', 'DMAT');
  if (medPartner(HOSP[hi].n) && !S.units.some((u) => u.docOn === hi || (u.docH === hi && u.docT > 0))) hospBag(G, bx + 1.75, y + h - 0.88, '#0f766e', '特搜'); // prettier-ignore
  if (ow > 5) {
    // 小圓桌、便當與咖啡機；一位護理師在兩者之間來回
    const tx = x + ow * 0.45;
    G.R(tx, y + 2.5, 1.7, 0.95, '#d6c2a1');
    G.R(tx + 0.25, y + 2.7, 0.45, 0.4, '#f59e0b');
    G.R(tx + 1, y + 2.75, 0.28, 0.28, '#f8fafc');
    G.R(x + ow - 0.75, y + 2.3, 0.6, 0.6, '#374151');
    G.R(x + ow - 0.6, y + 2.42, 0.26, 0.26, '#7c4a21');
    const q = ((t / 22 + hi * 0.3) % 1) * 2,
      f = gateEase(Math.max(0, Math.min(1, (Math.abs(q - 1) - 0.25) / 0.5))),
      mv = f > 0.02 && f < 0.98;
    G.staff(tx + 2.2 + f * Math.max(0, ow - (tx - x) - 3.6), y + 2.85, q > 1 === mv ? 0 : Math.PI, 'nurse', hi * 5 + 7, { step: mv ? hospStep(t) : 0 }); // prettier-ignore
  }
  G.T(ow < 5 ? '醫局' : '急診醫局', x + 0.3 + Math.min(2.6, ow / 2), ly, 0.9, '#475569');
  if (dc) hospDocCarRoom(G, x + ow, y, w - ow, h, hi, dc, t, out, ly);
  return out;
}

/** 待命的醫師與護理師坐的位置；x、y 為待命區左上角 @param {number} x @param {number} y */
const hospDocSeats = (x, y) => [[x + 1.45, y + 1.35], [x + 2.5, y + 1.35]]; // prettier-ignore

/** 醫局裡待命區佔的寬度 @param {number} w */
const hospDocRoomW = (w) => (w < 9 ? 4.2 : 4.8);

/** Doctor Car 待命區：置物櫃、急救背包、專線電話；接到請求後人和背包跑出去；上方有直通走道的門 @param {any} G @param {number} x @param {number} y @param {number} w @param {number} h @param {number} hi @param {number} dc @param {number} t @param {{ dc: number[][] }} out @param {number} ly 標籤高度 */
function hospDocCarRoom(G, x, y, w, h, hi, dc, t, out, ly) {
  G.R(x, y, w, h, '#f6e3ea');
  G.R(x, y, 0.14, h - 1.3, G.st.wall);
  const home = dc === 1 || (dc === 3 && hospDocRun(hi) < HOSP_DC_RUN[0]);
  G.R(x + 1, y + 0.15, w - 1.3, 0.32, '#be185d');
  G.R(x + 0.14, y - 0.06, 0.86, 0.14, '#7dd3fc');
  // 置物櫃與出勤背包、專線電話
  for (let i = 0; i < 2; i++) G.R(x + w - 1.05, y + 0.65 + i * 0.95, 0.8, 0.85, i ? '#94a3b8' : '#a8b5c4');
  if (home) {
    G.R(x + w - 1.05, y + 2.8, 0.75, 0.5, '#dc2626');
    G.R(x + w - 0.8, y + 2.88, 0.24, 0.34, '#f8fafc');
  }
  G.R(x + 0.3, y + 2.65, 0.5, 0.5, '#8b6b4c');
  G.R(x + 0.4, y + 2.75, 0.3, 0.28, dc === 3 && Math.sin(t * 6) > 0 ? '#f87171' : '#b91c1c');
  // 沙發
  G.R(x + 1, y + 0.75, w - 2.3, 0.95, '#64748b');
  G.R(x + 1, y + 0.75, w - 2.3, 0.28, '#475569');
  if (home) {
    const at = hospDocSeats(x, y); // prettier-ignore
    G.staff(at[0][0], at[0][1], Math.PI / 2, 'scrub', hi * 5 + 11, { dc: 1 });
    G.staff(at[1][0], at[1][1], Math.PI / 2, 'nurse', hi * 5 + 13, { dc: 1, clip: 1 });
    out.dc.push(...at);
  } else G.T('出勤中', x + 1 + (w - 2.3) / 2, y + 2.3, 0.9, '#be185d');
  G.T('Doctor Car', x + w / 2, ly, 0.8, '#be185d');
}
