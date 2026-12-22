// 塞車沿真實路網往外擴散

import { DIRS, junctionMask, world } from './traffic';
import type { TrafficJam } from './traffic-types';

/** 沿真實連通路網（BFS）擴散壅塞回堵衝擊波，避免跨河或跨街區不合理穿透 */
export function applyRoadSpillback(grid: Float32Array, jam: TrafficJam): void {
  if (!world) return;
  const { N, RD, HWL } = world;
  const startK = jam.x * N + jam.y;
  if (startK < 0 || startK >= N * N) return;

  // 若定位格本身非道路，尋找最近 1 格鄰接道路作為衝擊波起點
  let seedK = RD[startK] || HWL[startK] ? startK : -1;
  if (seedK < 0) {
    for (let d = 0; d < 4; d++) {
      const nx = jam.x + DIRS[d][0];
      const ny = jam.y + DIRS[d][1];
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const nk = nx * N + ny;
      if (RD[nk] || HWL[nk]) {
        seedK = nk;
        break;
      }
    }
  }
  if (seedK < 0) return;

  const maxHops = Math.max(2, Math.round(jam.hops));
  const effSev = jam.severity * jam.buildup;
  const visited = new Map<number, number>();
  const queue: number[] = [seedK];
  visited.set(seedK, 0);

  let head = 0;
  while (head < queue.length) {
    const k = queue[head++];
    const dist = visited.get(k) || 0;
    const falloff = Math.pow(1 - dist / (maxHops + 1.4), 1.15);
    const r = RD[k];
    // 橋梁、匝道與主要號誌路口回堵放大
    const bottleMul = r === 7 ? 1.16 : r === 6 || junctionMask[k] ? 1.1 : 1.0;
    const add = effSev * falloff * bottleMul;
    grid[k] = Math.min(0.98, grid[k] + add);

    if (dist >= maxHops) continue;
    const cx = (k / N) | 0;
    const cy = k % N;
    const cc = RD[k];
    const onHw = Boolean(HWL[k] && !cc);

    for (let d = 0; d < 4; d++) {
      const nx = cx + DIRS[d][0];
      const ny = cy + DIRS[d][1];
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const nk = nx * N + ny;
      if (visited.has(nk)) continue;
      const nc = RD[nk];
      if (onHw) {
        if (!HWL[nk] && nc !== 4 && nc !== 7) continue;
      } else {
        if (!nc && !HWL[nk]) continue;
        if (cc && nc && !world.linkOK(cc, nc)) continue;
      }
      visited.set(nk, dist + 1);
      queue.push(nk);
    }
  }
}
