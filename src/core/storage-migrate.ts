// 舊版 localStorage 鍵（kcfb.*）搬到新前綴（hcfb.*）：改名為 Harbor City 後保留玩家的存檔與偏好設定
// 必須在任何模組讀取 localStorage 之前執行，故由 src/index.ts 最先匯入

const OLD_PREFIX = 'kcfb.';
const NEW_PREFIX = 'hcfb.';

export function migrateStorageKeys(store?: Storage | null): number {
  let n = 0;
  try {
    const ls = store ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!ls) return 0;
    const keys: string[] = [];
    for (let i = 0; i < ls.length; i++) {
      const k = ls.key(i);
      if (k && k.startsWith(OLD_PREFIX)) keys.push(k);
    }
    for (const k of keys) {
      const nk = NEW_PREFIX + k.slice(OLD_PREFIX.length);
      const v = ls.getItem(k);
      if (v != null && ls.getItem(nk) == null) {
        ls.setItem(nk, v);
        n++;
      }
      ls.removeItem(k);
    }
  } catch {
    // 無痕模式或儲存空間已滿時略過，沿用新鍵的預設值
  }
  return n;
}

migrateStorageKeys();
