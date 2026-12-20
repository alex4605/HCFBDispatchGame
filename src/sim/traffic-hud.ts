// 路況引擎：HUD 摘要、測試快照與地圖圖層（自 traffic.ts 拆出，只讀路況狀態）

import {
  cityAvgDensity,
  congestedRatio,
  densityGrid,
  evpActive,
  jams,
  mapTrafficOnState,
  signalNodes,
  trafficPhase,
  world,
} from './traffic';
import { trafficDrawLayer } from './traffic-draw';
import { sdayTrafficProfile } from './traffic-sday';
import type { TrafficJam, TrafficPhaseInfo } from './traffic-types';

export function trafficHudSummary(): {
  label: string;
  color: string;
  jamCount: number;
  avg: number;
  tide: string;
  congestedPct: number;
  evpCount: number;
  tooltip: string;
} {
  const phase = trafficPhase();
  const activeJams = jams.filter((j) => j.kind !== 'clearing');
  const jamCount = activeJams.length;
  const congestedPct = Math.round(congestedRatio * 100);
  const sdayK = world ? world.getSdayKind() : null;
  const sdayLv = world && world.getSdayLevel ? world.getSdayLevel() : 0;
  const prof = sdayTrafficProfile(sdayK, sdayLv);
  const now = world ? world.getSimTime() : 0;
  let evpCount = 0;
  for (const [, exp] of evpActive) if (exp > now) evpCount++;

  const heavy = cityAvgDensity >= 0.54 || congestedPct >= 36 || jamCount >= 3 || sdayK === 'outage';
  const baseLabel = prof && prof.hudLabel ? prof.hudLabel : phase.label;
  const label =
    sdayK === 'outage'
      ? `號誌停電·塞${jamCount}`
      : heavy
        ? `${baseLabel}·塞${jamCount}`
        : jamCount > 0
          ? `${baseLabel}·${jamCount}處回堵`
          : baseLabel;
  const color = heavy ? '#f05a54' : prof && prof.hudColor ? prof.hudColor : phase.color;
  const avgPct = Math.round(cityAvgDensity * 100);
  const sigNote =
    sdayK === 'outage'
      ? ' · 停電區號誌全暗（EVP 失效）'
      : evpCount > 0
        ? ` · V2X 優先綠波 ${evpCount} 處啟動中`
        : ` · 幹道號誌 ${signalNodes.length} 處`;
  const tooltip = `即時路況與號誌（點擊切換地圖路況圖層）｜${baseLabel}（${phase.tideLabel}）· 平均負荷 ${avgPct}% · 壅塞路段 ${congestedPct}% · 活躍瓶頸 ${jamCount} 處${sigNote}`;
  return { label, color, jamCount, avg: cityAvgDensity, tide: phase.tideLabel, congestedPct, evpCount, tooltip };
}

export function trafficSnapshot(): {
  phase: TrafficPhaseInfo;
  jams: ReadonlyArray<TrafficJam>;
  avgDensity: number;
  congestedRatio: number;
  tideLabel: string;
  overlayOn: boolean;
  signalCount: number;
  evpCount: number;
} {
  const phase = trafficPhase();
  const now = world ? world.getSimTime() : 0;
  let evpCount = 0;
  for (const [, exp] of evpActive) if (exp > now) evpCount++;
  return {
    phase,
    jams: jams.slice(),
    avgDensity: cityAvgDensity,
    congestedRatio,
    tideLabel: phase.tideLabel,
    overlayOn: mapTrafficOnState,
    signalCount: signalNodes.length,
    evpCount,
  };
}

/** 在戰略地圖畫布上繪製即時路況色帶（按「路況」按鈕開啟）與壅塞熱點標記（實作在 traffic-draw.ts） */
export function trafficDrawMap(
  ctx: CanvasRenderingContext2D,
  c: number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
): void {
  trafficDrawLayer(ctx, c, x0, x1, y0, y1, { world, densityGrid, jams, on: mapTrafficOnState });
}
