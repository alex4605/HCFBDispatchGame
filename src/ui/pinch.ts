// 雙指縮放／平移手勢與畫布檢視變換（全市地圖、戰術平面圖、歷史性案件總覽共用）
// 一指操作維持各畫面原本的行為（點選、框選、拖曳站點、手拉路線），兩指才縮放與平移。

/** 畫布檢視：z 倍率（1 = 不縮放），x/y 為畫面左上角對應的畫布座標 */
export interface ViewZoom {
  z: number;
  x: number;
  y: number;
  /** 目前套用的畫面（換畫面時重置） */
  key?: string;
  /** 可移動範圍與最小倍率（畫布座標）；沒有時限制在畫布內、最小 1 倍 */
  box?: { x0: number; y0: number; x1: number; y1: number; min: number };
  /** 上一格的倍率；和這一格相同時 snap 為真，鏡頭對齊整數像素 */
  z0?: number;
  snap?: boolean;
}

export const VIEW_ZOOM_MAX = 3;

export function viewZoomNew(key = ''): ViewZoom {
  return { z: 1, x: 0, y: 0, key };
}

/** 是否有縮放或移動 */
export function viewZoomed(v: ViewZoom | null | undefined): boolean {
  return !!v && (Math.abs(v.z - 1) > 0.001 || v.x !== 0 || v.y !== 0);
}

/** 螢幕（畫布邏輯）座標 → 縮放前的畫布座標 */
export function viewToWorld(v: ViewZoom | null | undefined, sx: number, sy: number): { x: number; y: number } {
  if (!viewZoomed(v)) return { x: sx, y: sy };
  const vv = v as ViewZoom;
  return { x: sx / vv.z + vv.x, y: sy / vv.z + vv.y };
}

/** 讓檢視不超出畫布範圍 */
export function viewClamp(v: ViewZoom, w: number, h: number): ViewZoom {
  const b = v.box;
  if (b) {
    v.z = Math.max(b.min, Math.min(VIEW_ZOOM_MAX, v.z));
    const fit = (p: number, a0: number, a1: number, len: number) =>
      a1 - a0 <= len ? (a0 + a1 - len) / 2 : Math.max(a0, Math.min(a1 - len, p));
    v.x = fit(v.x, b.x0, b.x1, w / v.z);
    v.y = fit(v.y, b.y0, b.y1, h / v.z);
    return v;
  }
  v.z = Math.max(1, Math.min(VIEW_ZOOM_MAX, v.z));
  v.x = Math.max(0, Math.min(w - w / v.z, v.x));
  v.y = Math.max(0, Math.min(h - h / v.z, v.y));
  if (v.z <= 1.001) {
    v.z = 1;
    v.x = 0;
    v.y = 0;
  }
  return v;
}

/** 以螢幕點 (sx, sy) 為中心縮放 f 倍，並平移 (dx, dy) 螢幕像素 */
export function viewZoomAt(
  v: ViewZoom,
  f: number,
  sx: number,
  sy: number,
  w: number,
  h: number,
  dx = 0,
  dy = 0,
): ViewZoom {
  const wx = sx / v.z + v.x;
  const wy = sy / v.z + v.y;
  v.z = Math.max(v.box ? v.box.min : 1, Math.min(VIEW_ZOOM_MAX, v.z * f));
  v.x = wx - sx / v.z - dx / v.z;
  v.y = wy - sy / v.z - dy / v.z;
  return viewClamp(v, w, h);
}

interface PinchHandlers {
  /** 第二指按下、手勢開始：取消一指已開始的操作 */
  start?: () => void;
  /** f：本次縮放倍率；cx/cy：兩指中點（client 座標）；dx/dy：中點位移（client 像素） */
  move: (f: number, cx: number, cy: number, dx: number, dy: number) => void;
  end?: () => void;
}

/**
 * 在元素上掛雙指手勢。用捕捉階段監聽，手勢進行中攔下該元素自己的 pointer 事件，
 * 參與手勢的手指放開時也不會被當成點擊。
 */
export function attachPinch(el: HTMLElement, h: PinchHandlers): { active: () => boolean } {
  const pts = new Map<number, { x: number; y: number }>();
  const used = new Set<number>();
  let last: { d: number; cx: number; cy: number } | null = null;
  const geo = () => {
    const [a, b] = [...pts.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
  };
  el.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType !== 'touch') return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) {
        last = geo();
        for (const id of pts.keys()) used.add(id);
        h.start?.();
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    },
    { capture: true },
  );
  el.addEventListener(
    'pointermove',
    (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (last && pts.size >= 2) {
        const g = geo();
        h.move(g.d / last.d, g.cx, g.cy, g.cx - last.cx, g.cy - last.cy);
        last = g;
      }
      if (used.has(e.pointerId)) e.stopImmediatePropagation();
    },
    { capture: true },
  );
  const up = (e: PointerEvent) => {
    if (!pts.delete(e.pointerId)) return;
    if (used.delete(e.pointerId)) e.stopImmediatePropagation();
    if (last && pts.size < 2) {
      last = null;
      h.end?.();
    }
  };
  el.addEventListener('pointerup', up, { capture: true });
  el.addEventListener('pointercancel', up, { capture: true });
  return { active: () => last !== null };
}
