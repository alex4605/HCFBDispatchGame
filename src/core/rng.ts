// 可設定種子的亂數（mulberry32）：所有模擬邏輯一律呼叫 rng()，不直接用 Math.random()
// 同一個種子＋同樣的操作順序＝同樣的結果，供回歸測試重現、存檔重建地圖與日後事後回放使用
// 網址加 ?seed=123 可固定種子；未指定時每次開啟隨機產生

let rngSeedVal = 1;
let rngStateVal = 1;

export function getRngSeed(): number {
  return rngSeedVal;
}

export function setRngSeedVal(v: number): void {
  rngSeedVal = Number(v) >>> 0 || 1;
}

export function getRngState(): number {
  return rngStateVal;
}

export function setRngStateVal(v: number): void {
  rngStateVal = Number(v) >>> 0;
}

/** 設定種子並重置亂數序列；回傳實際使用的種子（32 位元無號整數，0 視為 1） */
export function rngSeed(seed: number | string): number {
  rngSeedVal = Number(seed) >>> 0 || 1;
  rngStateVal = rngSeedVal;
  return rngSeedVal;
}

/** 回傳 [0,1) 的亂數，用法同 Math.random() */
export function rng(): number {
  let t = (rngStateVal = (rngStateVal + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** 產生新的隨機種子（只用於開新局，不影響模擬序列） */
export function rngFresh(): number {
  return Math.floor(Math.random() * 4294967296) >>> 0;
}

/** 網址參數（?seed=、?pause=1） */
export const RNG_QS: URLSearchParams = (() => {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams('');
  }
})();

/** 依網址參數初始化種子（與原 classic script 載入時機一致） */
export function initRngFromUrl(): number {
  return rngSeed(RNG_QS.has('seed') ? Number(RNG_QS.get('seed')) : rngFresh());
}
