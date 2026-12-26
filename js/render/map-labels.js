// 地名標籤：鄉鎮、市區各區、聚落、河海與山、工業區（中低倍率時顯示，放大後隱藏）
'use strict';

/** 市區各區的標籤位置：跟著同名分隊走 */
const LB_DIST = [
  '岡原',
  '燕坪',
  '左屯',
  '楠林',
  '仁和',
  '鼓嶺',
  '三榮',
  '鳥柏',
  '鹽洲',
  '前鑫',
  '新榮',
  '苓和',
  '鳳岡',
  '旗洲',
  '前津',
  '小澳',
  '大埕',
];
/** 沒有同名分隊的區：直接給位置（MF） @type {Record<string, [number, number]>} */
const LB_AT = { 三榮: [28, 28], 鹽洲: [11, 40], 左屯: [10, 6], 鼓嶺: [13, 27], 楠林: [31, 9.5], 燕坪: [39.5, 4] };

function mapLabels(c) {
  const al = Math.min(1, (40 - c) / 12);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lb = (s, x, y, sz, col, rot) => {
    const px = x * c - cam.x,
      py = y * c - cam.y,
      r = s.length * sz; // 字的範圍抓寬一點，畫面外的不畫
    if (px < -r || py < -r || px > cw + r || py > ch + r) return;
    ctx.save();
    ctx.translate(x * c, y * c);
    if (rot) ctx.rotate(rot);
    ctx.font = '600 ' + sz + 'px ' + FONT;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(8,8,7,' + (0.7 * al).toFixed(2) + ')';
    ctx.strokeText(s, 0, 0);
    ctx.fillStyle = col.replace('A', (al * 0.85).toFixed(2));
    ctx.fillText(s, 0, 0);
    ctx.restore();
  };
  const at = (u, v) => [OX + u * MF, OY + v * MF],
    WATER = 'rgba(125,179,232,A)',
    HILLC = 'rgba(140,190,140,A)',
    PLANT = 'rgba(200,205,215,A)',
    up = Math.PI / 2;
  const put = (s, u, v, sz, col, rot) => {
    const [x, y] = at(u, v);
    lb(s, x, y, sz, col, rot);
  };
  for (const t of RTOWN) lb(t.n + '區', t.c[0] + 0.5, t.c[1] - t.r - 1.2, 13, 'rgba(236,230,210,A)');
  const usz = c < 7 ? 11 : 12;
  for (const n of LB_DIST) {
    const s = SPOT.find((q) => q.n === n),
      p = LB_AT[n] ? at(LB_AT[n][0], LB_AT[n][1]) : s && s.p ? [s.p[0] + 0.5, s.p[1] - 2.2] : null;
    if (p) lb(n + '區', p[0], p[1], usz, 'rgba(232,226,208,A)');
  }
  lb('港 屏 溪', riverX(OY + 20) + 0.5, OY + 20, 13, WATER, up);
  lb('南 屏 縣', Math.min(N - 2.5, riverX(OY + 95) + 7), OY + 95, 12, 'rgba(200,200,180,A)', up);
  lb('二 仁 溪', OX + 40, 3.5, 12, WATER);
  put('台 灣 海 峽', -0.4, 14, 13, WATER, up);
  put('台 灣 海 峽', 5, 86, 13, WATER);
  put('戀 河', 19.8, 28, 12, WATER, up);
  put('戀 河', 46, 9.6, 12, WATER);
  put('鼓 嶺 山', 4.6, 32.5, 12, HILLC);
  lb('鳳 岡 山', OX + HOLD.fghill[0] + 3.6, OY + HOLD.fghill[1] + 5.6, 11, HILLC, up);
  put('山　區', 78, 14, 13, HILLC);
  put('中島', 9.8, 54, 12, PLANT);
  put('林港石化工業區', 56, 79, 12, PLANT);
  for (const z of ZONE) put(z[0], (z[1] + z[3]) / 2, (z[2] + z[4]) / 2, 12, PLANT);
  if (RESV) {
    const q = RESV.cells[RESV.cells.length >> 1];
    lb('田埔水庫', q[0], q[1] + 0.5, 12, WATER);
  }
  if (TUN.length && c >= 7) lb('過港隧道', TUN[TUN.length >> 1][0] + 0.5, TUN[0][1] + 1.6, 11, 'rgba(240,220,120,A)');
  if (c >= 7)
    for (const T of TUNNELS) {
      if (T.sea) continue;
      const q = T.cells[T.cells.length >> 1];
      lb(T.n, q[0] + 0.5, q[1] - 1.1, 11, 'rgba(240,220,120,A)');
    }
  if (c >= 7) for (const h of HAM) lb(h.n, h.c[0] + 0.5, h.c[1] - h.r - 0.6, 11, 'rgba(222,212,186,A)');
  for (const v of FVIL) lb(v.n, v.p[0] + 0.5, v.p[1] + (v.p[1] < 8 ? 2.2 : -1.2), 11, 'rgba(160,200,230,A)');
  if (SCHOOL) lb('消防訓練中心', SCHOOL.p[0] + 0.5, SCHOOL.y0 - 0.6, 12, 'rgba(190,170,240,A)');
  ctx.restore();
}
