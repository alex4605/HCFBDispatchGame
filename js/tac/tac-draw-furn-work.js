// 辦公大樓小間的家具俯視圖：廁所、茶水間、會議室
'use strict';

/** @param {CanvasRenderingContext2D} g @param {number[]} r @param {string} kind @param {boolean} dim 看不清楚或已燒焦 @param {string} fc @param {(a: number, b: number, c: number, d: number, col?: string) => void} box */
function tacFurnWork(g, r, kind, dim, fc, box) {
  const [x, y, w, h] = r,
    u = Math.min(w, h),
    p = u * 0.1,
    hz = w >= h,
    len = (hz ? w : h) - 2 * p;
  const dot = (
    /** @type {number} */ a,
    /** @type {number} */ b,
    /** @type {number} */ q,
    /** @type {string} */ col,
  ) => {
    g.fillStyle = dim ? fc : col;
    g.beginPath();
    g.arc(a, b, q, 0, TAU);
    g.fill();
  };
  if (kind === 'wc') {
    // 一排隔間馬桶，對面是洗手台
    const n = Math.max(1, Math.min(4, Math.floor(len / (u * 0.36)))),
      s = Math.min(len / n, u * 0.5),
      d = u * 0.4;
    for (let i = 0; i < n; i++) {
      const a = p + i * s;
      if (hz) box(x + a, y + p, s, d, dim ? fc : '#3b4148');
      else box(x + p, y + a, d, s, dim ? fc : '#3b4148');
      const m = a + s / 2;
      dot(x + (hz ? m : p + d * 0.42), y + (hz ? p + d * 0.42 : m), Math.min(s, d) * 0.26, '#7c8892');
    }
    const k = len * 0.5;
    if (hz) box(x + p, y + h - p - u * 0.14, k, u * 0.14, dim ? fc : '#5f6b75');
    else box(x + w - p - u * 0.14, y + p, u * 0.14, k, dim ? fc : '#5f6b75');
  } else if (kind === 'pantry') {
    // 流理台、飲水機、小圓桌
    if (hz) box(x + p, y + p, len, u * 0.2);
    else box(x + p, y + p, u * 0.2, len);
    box(x + p + u * 0.03, y + p + u * 0.03, u * 0.14, u * 0.14, dim ? fc : '#5f7f94');
    dot(x + w * 0.62, y + h * 0.65, u * 0.15, '#5e574d');
  } else {
    // 會議桌，兩側椅子
    const tw = hz ? w * 0.56 : u * 0.34,
      th = hz ? u * 0.34 : h * 0.56,
      tx = x + (w - tw) / 2,
      ty = y + (h - th) / 2,
      n = Math.max(2, Math.floor((hz ? tw : th) / (u * 0.24)));
    box(tx, ty, tw, th);
    for (let i = 0; i < n; i++)
      for (const e of [-1, 1]) {
        const a = (i + 0.5) / n;
        if (hz) dot(tx + tw * a, y + h / 2 + e * (th / 2 + u * 0.09), u * 0.055, '#5e574d');
        else dot(x + w / 2 + e * (tw / 2 + u * 0.09), ty + th * a, u * 0.055, '#5e574d');
      }
  }
}
