// 歷史性案件站點的實物小圖：工具盤、拖曳中與地圖上共用。單位為小圖高度 h，中心在 (0,0)，寬約 2.2h
'use strict';

/** 一頂帳篷（俯視，屋脊在中間） @param {CanvasRenderingContext2D} g */
function tacObjTent(g, x, y, w, h, c1, c2) {
  g.fillStyle = c1;
  g.fillRect(x, y, w, h / 2);
  g.fillStyle = c2;
  g.fillRect(x, y + h / 2, w, h / 2);
  g.strokeStyle = 'rgba(15,23,42,.55)';
  g.lineWidth = Math.max(0.5, h * 0.04);
  g.strokeRect(x, y, w, h);
}
/** 一個人（俯視小點） */
function tacObjDot(g, x, y, r, col) {
  g.fillStyle = col;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
}
/** 病床一排：先用到的床躺人，滿了就在旁邊排隊 @param {number} n 傷患數 */
function tacObjBeds(g, h, n) {
  const beds = 6,
    bw = h * 0.22;
  tacObjTent(g, -h * 1.05, -h * 0.5, h * 1.55, h, '#d1fae5', '#a7f3d0');
  for (let i = 0; i < beds; i++) {
    const x = -h * 0.96 + (i % 3) * h * 0.5,
      y = -h * 0.42 + Math.floor(i / 3) * h * 0.46;
    g.fillStyle = '#f8fafc';
    g.fillRect(x, y, bw * 1.8, h * 0.32);
    g.fillStyle = i < n ? '#ef4444' : '#94a3b8';
    g.fillRect(x, y, bw * 0.35, h * 0.32);
    if (i < n) {
      tacObjDot(g, x + bw * 0.62, y + h * 0.16, h * 0.08, '#1f2937');
      g.fillStyle = '#60a5fa';
      g.fillRect(x + bw * 0.85, y + h * 0.07, bw * 0.85, h * 0.18);
    }
  }
  for (let i = 0; i < Math.min(6, n - beds); i++)
    tacObjDot(g, h * (0.66 + (i % 2) * 0.22), h * (-0.32 + Math.floor(i / 2) * 0.3), h * 0.09, '#fca5a5');
}
/** 停車格：停了幾台 @param {number} n */
function tacObjBays(g, h, n) {
  const bays = 6,
    w = h * 0.36;
  g.fillStyle = '#334155';
  g.fillRect(-h * 1.1, -h * 0.5, h * 2.2, h);
  g.strokeStyle = '#f8fafc';
  g.lineWidth = Math.max(0.6, h * 0.035);
  for (let i = 0; i <= bays; i++) {
    const x = -h * 1.08 + i * w;
    g.beginPath();
    g.moveTo(x, -h * 0.46);
    g.lineTo(x, h * 0.4);
    g.stroke();
    if (i >= bays || i >= n) continue;
    g.fillStyle = '#dc2626';
    g.fillRect(x + w * 0.2, -h * 0.4, w * 0.6, h * 0.7);
    g.fillStyle = '#e2e8f0';
    g.fillRect(x + w * 0.26, -h * 0.34, w * 0.48, h * 0.14);
  }
}

/** 站點種類 → 畫法（g 已移到中心） @type {Record<string, (g: CanvasRenderingContext2D, h: number, n: number) => void>} */
const TAC_STN_OBJ = {
  icp(g, h) {
    tacObjTent(g, -h * 0.9, -h * 0.5, h * 1.2, h, '#38bdf8', '#0284c7');
    g.fillStyle = '#f8fafc';
    g.fillRect(h * 0.42, -h * 0.4, h * 0.5, h * 0.62); // 白板
    g.fillStyle = '#ef4444';
    g.fillRect(h * 0.48, -h * 0.32, h * 0.3, h * 0.07);
    g.fillStyle = '#2563eb';
    g.fillRect(h * 0.48, -h * 0.18, h * 0.38, h * 0.07);
    tacObjDot(g, h * 0.66, h * 0.38, h * 0.1, '#fef3c7');
  },
  treat: (g, h, n) => tacObjBeds(g, h, n),
  treat2: (g, h, n) => tacObjBeds(g, h, n),
  rehab(g, h) {
    tacObjTent(g, -h * 1, -h * 0.5, h * 1.1, h, '#bbf7d0', '#4ade80');
    g.fillStyle = '#3b82f6';
    g.fillRect(h * 0.28, -h * 0.42, h * 0.3, h * 0.36); // 冰桶
    g.fillStyle = '#e2e8f0';
    g.fillRect(h * 0.28, h * 0.1, h * 0.72, h * 0.14); // 長凳
    for (let i = 0; i < 3; i++) tacObjDot(g, h * (0.38 + i * 0.25), h * 0.17, h * 0.09, '#fbbf24');
  },
  stage: (g, h, n) => tacObjBays(g, h, n),
  air(g, h) {
    g.fillStyle = '#475569';
    g.fillRect(-h * 0.95, -h * 0.45, h * 1.9, h * 0.9);
    for (let i = 0; i < 12; i++) {
      const x = -h * 0.78 + (i % 6) * h * 0.31,
        y = -h * 0.22 + Math.floor(i / 6) * h * 0.44;
      tacObjDot(g, x, y, h * 0.13, '#facc15');
      tacObjDot(g, x, y, h * 0.05, '#1f2937');
    }
  },
  media(g, h) {
    g.fillStyle = '#a78bfa';
    g.fillRect(-h * 0.9, -h * 0.5, h * 1.8, h * 0.2); // 背板
    g.fillStyle = '#78350f';
    g.fillRect(-h * 0.22, -h * 0.18, h * 0.44, h * 0.2); // 講台
    for (let i = 0; i < 5; i++) {
      tacObjDot(g, -h * 0.72 + i * h * 0.36, h * 0.3, h * 0.09, '#e2e8f0');
      g.fillStyle = '#0f172a';
      g.fillRect(-h * 0.77 + i * h * 0.36, h * 0.12, h * 0.1, h * 0.12); // 攝影機
    }
  },
  morgue(g, h) {
    g.strokeStyle = '#e2e8f0';
    g.lineWidth = Math.max(1, h * 0.09);
    g.strokeRect(-h * 0.9, -h * 0.45, h * 1.8, h * 0.9); // 圍幕
    g.fillStyle = '#475569';
    g.fillRect(-h * 0.82, -h * 0.38, h * 1.64, h * 0.76);
  },
  family(g, h) {
    tacObjTent(g, -h * 1, -h * 0.5, h * 2, h, '#fbcfe8', '#f9a8d4');
    for (let i = 0; i < 8; i++) {
      const x = -h * 0.72 + (i % 4) * h * 0.48,
        y = -h * 0.2 + Math.floor(i / 4) * h * 0.42;
      g.fillStyle = '#334155';
      g.fillRect(x - h * 0.12, y - h * 0.12, h * 0.24, h * 0.24);
      if (i % 3 !== 2) tacObjDot(g, x, y, h * 0.08, '#fde68a');
    }
  },
  lz(g, h) {
    g.strokeStyle = '#f8fafc';
    g.lineWidth = Math.max(1, h * 0.08);
    g.beginPath();
    g.arc(0, 0, h * 0.46, 0, 7);
    g.moveTo(-h * 0.17, -h * 0.24);
    g.lineTo(-h * 0.17, h * 0.24);
    g.moveTo(h * 0.17, -h * 0.24);
    g.lineTo(h * 0.17, h * 0.24);
    g.moveTo(-h * 0.17, 0);
    g.lineTo(h * 0.17, 0);
    g.stroke();
    for (const s of [-1, 1]) tacObjDot(g, s * h * 0.85, 0, h * 0.07, '#f59e0b');
  },
};

/** 站點裡現在有多少人車：醫療站是傷患、集結區是待命車 @param {Incident} inc @param {string} k */
function tacHistStnLoad(inc, k) {
  const H = inc.hist;
  if (k === 'stage') return tacHistStageUnits(inc).length;
  if (k !== 'treat' && k !== 'treat2') return 0;
  const n = H.med ? tacHistTotalMedQueue(inc) : 0,
    two = !!tacHistSpaceOf(inc, 'treat2');
  return !two ? (k === 'treat' ? n : 0) : k === 'treat' ? Math.ceil(n / 2) : Math.floor(n / 2);
}

/**
 * 畫一個站點的實物；solid 為完成度：0 半透明的預定位置，搭設中由左到右逐漸變實，1 完成
 * @param {CanvasRenderingContext2D} g @param {string} k @param {number} x 中心 @param {number} y @param {number} h 高度
 * @param {number} solid @param {number} [n] 裡面的人車數
 */
function tacHistDrawStnObj(g, k, x, y, h, solid, n) {
  const f = TAC_STN_OBJ[k];
  if (!f) return;
  g.save();
  g.translate(x, y);
  if (solid < 1) {
    g.save();
    g.globalAlpha = 0.35;
    f(g, h, 0);
    g.restore();
    g.beginPath();
    g.rect(-h * 1.15, -h * 0.6, h * 2.3 * solid, h * 1.2);
    g.clip();
  }
  if (solid > 0) f(g, h, n || 0);
  g.restore();
}
