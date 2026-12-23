// 地名：水域、工業區、聚落的名稱查詢（地址、水源說明與地圖標籤共用）
'use strict';

/** 這格水面叫什麼（報水源用） */
function waterName(x, y) {
  const k = K(x, y);
  if (RESV && RESV.cells.some((c) => c[0] === x && c[1] === y)) return '田埔水庫';
  if (RIVS.has(k)) return '戀河';
  if (Math.abs(x - riverX(y)) < 14 && y < seaEdge(x)) return '港屏溪';
  if (y < 6 && x > OX + 10) return '二仁溪';
  return '海岸';
}
/** 工業區地址；附近一格內不是工業用地回傳 '' */
function industryAddr(x, y) {
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++) {
      if (ter(x + a, y + b) !== 7) continue;
      const z = ZONE[zoneAt(x + a - OX, y + b - OY)];
      if (z && z[5] === 'sci') return z[0] + ' ' + pick(['路科一路', '路科二路', '環球路', '研發街']) + house(90);
      return (z ? z[0] + ' ' : '林港石化工業區 工業') + pick(['一', '二', '三', '四']) + (z ? '街' : '路') + house(90);
    }
  return '';
}
const house = (n) => 1 + Math.floor(rng() * n) + '號';
/** 附近的小聚落（沒有回傳 null） */
const hamletAt = (x, y) => HAM.find((h) => Math.hypot(h.c[0] - x, h.c[1] - y) <= h.r + 2.5) || null;
