// 介面資訊密度偏好管理（標準／緊湊，切換 #app 緊湊密度狀態並持久化至 localStorage）

import { uiToast } from './toast';

export type UiDensity = 'comfortable' | 'compact';

const DENSITY_KEY = 'kcfb.ui.density';
let currentDensity: UiDensity = 'comfortable';

function applyDensityToDom(mode: UiDensity): void {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
  const app = document.getElementById('app');
  if (!app) return;
  if (mode === 'compact') {
    app.setAttribute('data-density', 'compact');
  } else {
    app.removeAttribute('data-density');
  }
}

export function initUiDensity(): UiDensity {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(DENSITY_KEY);
      if (saved === 'compact' || saved === 'comfortable') {
        currentDensity = saved;
      }
    }
  } catch {
    // 無痕或受限環境下忽略 localStorage 讀取失敗
  }
  applyDensityToDom(currentDensity);
  return currentDensity;
}

export function uiDensityGet(): UiDensity {
  return currentDensity;
}

export function uiDensitySet(mode: UiDensity, silent = false): UiDensity {
  const next: UiDensity = mode === 'compact' ? 'compact' : 'comfortable';
  currentDensity = next;
  applyDensityToDom(next);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DENSITY_KEY, next);
    }
  } catch {
    // 忽略儲存空間寫入失敗
  }
  if (!silent) {
    uiToast(
      '介面密度已切換',
      next === 'compact' ? '已啟用緊湊模式（適合多案件高資訊密度作業）' : '已恢復標準模式',
      'info',
      2400,
    );
  }
  return currentDensity;
}

export function uiDensityToggle(): UiDensity {
  return uiDensitySet(currentDensity === 'compact' ? 'comfortable' : 'compact');
}
