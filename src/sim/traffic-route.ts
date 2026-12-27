// 路況引擎：出勤車輛的車禍風險與受限 A* 避塞改道（自 traffic.ts 拆出，只讀路況狀態）

import { DIRS, densityGrid, junctionMask, world } from './traffic';
import { isOutageAtCell } from './traffic-signal';
import type { TrafficUnitLike } from './traffic-types';

/** 路口號誌風險倍率（串接至 econStepCrash）：鳴笛闖紅燈與停電全暗路口風險上升，V2X EVP 綠波可完全抵消紅燈衝突 */
export function trafficCrashFactor(u: TrafficUnitLike): number {
  if (!world || !u || !u.path || !u.path.length) return 1;
  const mode = world.modeOf(u.code);
  if (mode === 2) return 1;
  const t = u.path[0];
  if (t[2]) return 1;
  const tk = t[0] * world.N + t[1];
  if (tk < 0 || tk >= junctionMask.length || !junctionMask[tk]) return 1;

  const emergency = u.st === 'go' || u.st === 'tx' || u.st === 'hosp';
  if (!emergency) {
    // 未鳴笛車輛於紅燈前完全靜止停等時不擲行駛車禍（停電全暗路口仍具警戒風險）
    if (isOutageAtCell(tk)) return 1.25;
    if (u.sigWait === 2) return 0;
    return 0.9;
  }
  const st = u.vstats?.safetyTier || 'std';
  if (isOutageAtCell(tk)) {
    return st === 'adas_pro' ? 1.05 : st === 'adas' ? 1.25 : 1.45;
  }
  if (u.evp) return 0.92; // V2X 優先綠波淨空橫向車流，降低路口側撞風險
  if (u.sigWait && u.sigWait >= 1) {
    return st === 'adas' ? 1.12 : 1.25; // 鳴笛闖紅燈具額外橫向衝突風險
  }
  return 1;
}

/** 遇嚴重塞車時，以二元最小堆積受限 A* 尋找低壅塞繞道；若有效時間縮短 ≥9% 則即時改道 */
export function trafficTryReroute(u: TrafficUnitLike): boolean {
  if (!world || !densityGrid.length) return false;
  if (u.st !== 'go' && u.st !== 'tx' && u.st !== 'hosp') return false;
  if (!u.path || u.path.length < 8) return false;
  const mode = world.modeOf(u.code);
  if (mode === 2) return false;

  const first = u.path[0];
  const goal = u.path[u.path.length - 1];
  // 位於高架國道分層（p[2] === 1）或目的地在高架層時不強制改走平面路，避免跨層瞬移
  if ((first && first[2]) || (goal && goal[2])) return false;

  const now = world.getSimTime();
  if (u._rerouteAt !== undefined && now - u._rerouteAt < 18) return false;
  u._rerouteAt = now;

  // 評估現行剩餘路徑的壅塞與號誌瓶頸加權成本
  const { N, RD, HWL, MULT } = world;
  const hasEvp = u.vstats?.safetyTier === 'adas_pro';
  const cellDelayPen = (k: number): number => {
    if (!junctionMask[k]) return 0;
    if (isOutageAtCell(k)) return 0.55;
    if (hasEvp) return 0.04;
    return (densityGrid[k] || 0) >= 0.45 ? 0.34 : 0.14;
  };
  const evalPathCost = (pts: ReadonlyArray<readonly number[]>): number => {
    let cost = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const k = p[0] * N + p[1];
      const c = p[2] ? 4 : RD[k] || (HWL[k] ? 4 : 2);
      const spd = Math.max(0.25, (MULT[c] || 1) * (1 - Math.max(0, (densityGrid[k] || 0) - 0.35) * 0.88));
      cost += 1 / spd + (p[2] ? 0 : cellDelayPen(k));
    }
    return cost;
  };

  const curCost = evalPathCost(u.path);
  const startX = Math.max(0, Math.min(N - 1, Math.round(u.x)));
  const startY = Math.max(0, Math.min(N - 1, Math.round(u.y)));
  const gx = goal[0];
  const gy = goal[1];

  // 若起點在無平面路的純高架格，略過改道
  const startK = startX * N + startY;
  const goalK = gx * N + gy;
  if (startK === goalK || !RD[startK] || !RD[goalK]) return false;

  // 以二元最小堆積加速局部視窗 A* 搜尋（最多擴展 2400 節點）
  const gScore = new Map<number, number>();
  const cameFrom = new Map<number, number>();
  const heap: Array<{ k: number; f: number; g: number }> = [];
  const pushHeap = (node: { k: number; f: number; g: number }): void => {
    heap.push(node);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p].f <= heap[i].f) break;
      const tmp = heap[p];
      heap[p] = heap[i];
      heap[i] = tmp;
      i = p;
    }
  };
  const popHeap = (): { k: number; f: number; g: number } => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      const len = heap.length;
      while (true) {
        const l = i * 2 + 1;
        const r = l + 1;
        let sm = i;
        if (l < len && heap[l].f < heap[sm].f) sm = l;
        if (r < len && heap[r].f < heap[sm].f) sm = r;
        if (sm === i) break;
        const tmp = heap[sm];
        heap[sm] = heap[i];
        heap[i] = tmp;
        i = sm;
      }
    }
    return top;
  };

  pushHeap({ k: startK, f: (Math.abs(gx - startX) + Math.abs(gy - startY)) / 2.4, g: 0 });
  gScore.set(startK, 0);

  const closed = new Set<number>();
  const shut = world.shutCell ? world.shutCell(u) : -1;
  if (shut >= 0 && shut !== startK) closed.add(shut);
  let expanded = 0;
  let found = false;

  while (heap.length && expanded < 2400) {
    const cur = popHeap();

    if (cur.k === goalK) {
      found = true;
      break;
    }
    if (closed.has(cur.k)) continue;
    closed.add(cur.k);
    expanded++;

    const cx = (cur.k / N) | 0;
    const cy = cur.k % N;
    const cc = RD[cur.k];

    for (let d = 0; d < 4; d++) {
      const nx = cx + DIRS[d][0];
      const ny = cy + DIRS[d][1];
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const nk = nx * N + ny;
      if (closed.has(nk)) continue;
      const nc = RD[nk];
      if (!world.canEnter(nc, mode) || !world.linkOK(cc, nc)) continue;
      if (world.medianCut && world.medianCut(cur.k, d)) continue;

      const dens = densityGrid[nk] || 0;
      const effSpd = Math.max(0.22, (MULT[nc] || 1) * (1 - Math.max(0, dens - 0.35) * 0.92));
      const ng = cur.g + 1 / effSpd + cellDelayPen(nk);
      const prev = gScore.get(nk);
      if (prev === undefined || ng < prev) {
        gScore.set(nk, ng);
        cameFrom.set(nk, cur.k);
        const h = (Math.abs(gx - nx) + Math.abs(gy - ny)) / 2.4;
        pushHeap({ k: nk, f: ng + h, g: ng });
      }
    }
  }

  if (!found) return false;
  const newPath: Array<[number, number]> = [];
  let trace = goalK;
  while (trace !== startK) {
    newPath.push([(trace / N) | 0, trace % N]);
    const p = cameFrom.get(trace);
    if (p === undefined) return false;
    trace = p;
  }
  newPath.reverse();
  if (!newPath.length) return false;

  const newCost = evalPathCost(newPath);
  // 有效成本縮短 ≥9% 即執行避塞改道（避免尖峰期因門檻過嚴而無法切換替代幹道）
  if (newCost >= curCost * 0.91) return false;

  u.path = newPath;
  const savedPct = Math.round(((curCost - newCost) / curCost) * 100);
  if (world.onRerouteRadio) world.onRerouteRadio(u, savedPct);
  return true;
}

/** 推進背景路況狀態：動態壅塞累積／消散、瓶頸生成與非對稱遲滯網格更新 */
