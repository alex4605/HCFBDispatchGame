// 戰略地圖路況圖層：路況色帶（按「路況」開啟）與壅塞熱點標記；只讀 traffic.ts 傳入的狀態

import type { TrafficJam, TrafficWorldAdapter } from './traffic-types';

/** 繪製所需的路況引擎狀態（由 traffic.ts 的 trafficDrawMap 傳入） */
export interface TrafficDrawState {
  world: TrafficWorldAdapter | null;
  densityGrid: Float32Array;
  jams: readonly TrafficJam[];
  on: boolean;
}

/** 在戰略地圖畫布上繪製即時路況色帶（按「路況」按鈕開啟）、幹道路口號誌／EVP 綠波與壅塞熱點標記 */
export function trafficDrawLayer(
  ctx: CanvasRenderingContext2D,
  c: number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  st: TrafficDrawState,
): void {
  const { world, densityGrid, jams, on: mapTrafficOnState } = st;
  if (!world || !densityGrid.length) return;
  const { N, RD, HWL } = world;
  ctx.save();

  // 1. 開啟「路況」圖層時，依道路等級與即時負荷繪製清晰的交通壅塞色帶
  if (mapTrafficOnState) {
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        const k = x * N + y;
        const r = RD[k];
        if (!r && !HWL[k]) continue;
        if (r === 1 || r === 5) continue;
        const d = densityGrid[k];
        if (d < 0.28) ctx.fillStyle = 'rgba(56, 211, 159, 0.24)';
        else if (d < 0.48) ctx.fillStyle = 'rgba(242, 177, 56, 0.36)';
        else if (d < 0.68) ctx.fillStyle = 'rgba(249, 115, 22, 0.50)';
        else ctx.fillStyle = 'rgba(240, 90, 84, 0.64)';

        // 幹道／橋梁／匝道／國道色帶略寬，一般道路保持精簡
        const isMain = r === 3 || r === 4 || r === 6 || r === 7 || Boolean(HWL[k]);
        const pad = Math.max(0.8, c * (isMain ? 0.16 : 0.26));
        const sz = Math.max(1.5, c - pad * 2);
        ctx.fillRect(x * c + pad, y * c + pad, sz, sz);
      }
    }
    // 路口紅綠燈僅於最放大圖層由 js/render/map-signals.js 繪製，中低倍率僅顯示車流色帶與回堵熱點
  }

  // 2. 壅塞熱點標示（開啟路況圖層時顯示全部熱點與嚴重度；未開時只顯示重大事故回堵警示環）
  for (let i = 0; i < jams.length; i++) {
    const jam = jams[i];
    if (jam.x < x0 - 6 || jam.x > x1 + 6 || jam.y < y0 - 6 || jam.y > y1 + 6) continue;
    const effSev = jam.severity * jam.buildup;
    if (!mapTrafficOnState && (jam.kind !== 'incident' || effSev < 0.55)) continue;
    const jx = (jam.x + 0.5) * c;
    const jy = (jam.y + 0.5) * c;
    const rad = Math.max(10, jam.radius * c * 0.55);

    const strokeCol =
      jam.kind === 'incident'
        ? 'rgba(240, 90, 84, 0.62)'
        : jam.kind === 'clearing'
          ? 'rgba(96, 168, 255, 0.50)'
          : 'rgba(242, 177, 56, 0.58)';
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = mapTrafficOnState ? 1.8 : 1.25;
    ctx.setLineDash(jam.kind === 'clearing' ? [3, 4] : [4, 3]);
    ctx.beginPath();
    ctx.arc(jx, jy, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (mapTrafficOnState && c >= 9) {
      const pct = Math.min(99, Math.max(15, Math.round(effSev * 100)));
      const txt = `${jam.label} ${pct}%`;
      ctx.font = '600 10px "Noto Sans TC", sans-serif';
      const tw = ctx.measureText(txt).width + 10;
      ctx.fillStyle = 'rgba(19, 23, 29, 0.90)';
      ctx.fillRect(jx - tw / 2, jy - 18, tw, 15);
      ctx.strokeStyle = jam.kind === 'incident' ? '#f05a54' : jam.kind === 'clearing' ? '#60a8ff' : '#f2b138';
      ctx.lineWidth = 1;
      ctx.strokeRect(jx - tw / 2, jy - 18, tw, 15);
      ctx.fillStyle = '#f1f5f9';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, jx, jy - 10.5);
    }
  }

  ctx.restore();
}
