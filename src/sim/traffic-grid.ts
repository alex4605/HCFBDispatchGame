// 路況網格的工具：動態瓶頸的樣板與設施負荷的放射狀分布
export const JAM_TEMPLATES: ReadonlyArray<{
  kind: 'rush' | 'work' | 'signal' | 'freight';
  label: string;
  sev: number;
  hops: number;
}> = [
  { kind: 'rush', label: '尖峰回堵', sev: 0.64, hops: 7 },
  { kind: 'work', label: '施工縮減', sev: 0.72, hops: 5 },
  { kind: 'signal', label: '號誌壅塞', sev: 0.6, hops: 6 },
  { kind: 'freight', label: '貨運車流', sev: 0.58, hops: 6 },
];

export function stampFacilityRadial(
  grid: Float32Array,
  N: number,
  cx: number,
  cy: number,
  radius: number,
  peak: number,
  RD: Uint8Array,
  HWL: Uint8Array,
): void {
  const r = Math.ceil(radius);
  const x0 = Math.max(0, cx - r);
  const x1 = Math.min(N - 1, cx + r);
  const y0 = Math.max(0, cy - r);
  const y1 = Math.min(N - 1, cy + r);
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      const k = x * N + y;
      if (!RD[k] && !HWL[k]) continue;
      const d = Math.hypot(x - cx, y - cy);
      if (d > radius) continue;
      const val = peak * (1 - d / (radius + 0.6));
      if (val > grid[k]) grid[k] = val;
    }
  }
}
