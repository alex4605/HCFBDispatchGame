// 本機儲存可用性：itch.io 等以 iframe 嵌入的網站，在封鎖第三方 Cookie 或無痕模式下可能無法使用 localStorage
// 遊戲本身照常執行，但存檔與設定不會保留；由存檔頁與開局提示改請玩家用「匯出／匯入存檔檔案」

const PROBE_KEY = 'hcfb.__probe';
let cached: boolean | null = null;

/** localStorage 是否可讀寫（結果快取；寫入失敗如空間已滿也視為不可用） */
export function storageAvailable(): boolean {
  if (cached !== null) return cached;
  try {
    const ls = globalThis.localStorage;
    ls.setItem(PROBE_KEY, '1');
    ls.removeItem(PROBE_KEY);
    cached = true;
  } catch {
    cached = false;
  }
  return cached;
}
