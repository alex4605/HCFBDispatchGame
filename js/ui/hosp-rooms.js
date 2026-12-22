// 急診後方的專科空間：電腦斷層、心導管室、手術室、加護病房、藥局等的擺設（右欄急診俯視圖）
'use strict';

/**
 * 每種空間的畫法。r：x、y 左上角，w 寬，cx、cy 中心，sw 手部小動作，on 各處正在處置的人數，E 量能，t 時間
 * @type {Record<string, (G: any, r: any) => void>}
 */
const HOSPV_ROOM_ART = {
  電腦斷層(G, r) {
    hospvLamp(G, r, r.on.ct);
    hospvTable(G, r, r.on.ct, (Math.sin(r.t * 0.8) + 1) * 0.5);
    G.R(r.cx + 0.2, r.cy - 1.7, 1.4, 3.4, '#f8fafc');
    G.R(r.cx + 0.2, r.cy - 0.7, 1.4, 1.4, '#334155');
  },
  心導管室(G, r) {
    const { cx, cy, sw } = r,
      busy = r.on.cath;
    hospvLamp(G, r, busy);
    hospvTable(G, r, busy, 0);
    G.R(cx - 1.4, cy - 1.6, 1.2, 1, '#64748b');
    G.R(cx - 1.4, cy + 0.6, 1.2, 1, '#64748b');
    G.R(cx - 1, cy - 1.6, 0.35, 3.2, '#94a3b8');
    G.R(cx + 0.6, cy - 2.1, 2.4, 0.6, '#1e293b');
    if (!busy) return;
    G.R(cx + 0.8, cy - 1.95, 0.4 + ((r.t * 0.9) % 1.6), 0.12, '#4ade80');
    G.staff(cx + 0.7, cy + 1.2 + sw, -Math.PI / 2, 'or', 1, { pose: 'hands' });
    G.staff(cx + 2, cy + 1.2 - sw, -Math.PI / 2, 'or', 2, { pose: 'hands' });
  },
  X光室(G, r) {
    hospvTable(G, r, 0, 0);
    G.R(r.cx - 0.4, r.cy - 1.7, 1.1, 1.1, '#64748b');
  },
  手術室(G, r) {
    const { x, w, cx, cy, sw, E, on } = r;
    hospvLamp(G, r, on.or);
    const k = E.orCap || 1;
    for (let i = 0; i < k; i++) {
      const ox = k > 1 ? x + w * (0.3 + i * 0.42) : cx,
        use = i < on.or;
      G.R(ox - 1.4, cy - 0.3, 2.8, 1, use ? '#5eaaa0' : '#cbd5e1');
      G.R(ox - 0.5, cy - 1.5, 1, 0.6, use ? '#fde68a' : '#94a3b8');
      if (!use) continue;
      // 開刀中：無影燈亮，兩側是主刀、助手，床頭是麻醉
      G.R(ox - 0.35, cy - 0.1, 0.7, 0.6, '#fef9c3');
      G.R(ox - 1.3, cy - 0.05, 0.5, 0.5, '#d9a77f');
      G.staff(ox + sw, cy - 0.85, Math.PI / 2, 'or', i, { pose: 'hands' });
      G.staff(ox + 0.5 - sw, cy + 1.25, -Math.PI / 2, 'or', i + 1, { pose: 'hands' });
      G.staff(ox - 1.95, cy + 0.2, 0, 'or', i + 2, {});
    }
  },
  加護病房(G, r) {
    const { x, y, w, on, t } = r;
    const k = Math.floor((w - 0.6) / 2.4);
    for (let i = 0; i < k; i++) {
      const bx = x + 0.6 + i * 2.4;
      hospBed(G, { x: bx, y: y + 0.6, w: 1.4, h: 2.3, up: 1 }, i < on.icu && { c: 1 });
      G.R(bx + 1.5, y + 0.7, 0.4, 0.7, '#334155');
      if (i < on.icu) G.R(bx + 1.55, y + 0.8 + ((t * 0.7 + i * 0.3) % 0.5), 0.3, 0.08, '#4ade80');
    }
    G.staff(
      x + 1.5 + ((Math.sin(t * 0.3) + 1) / 2) * (w - 3),
      y + 3.9,
      Math.cos(t * 0.3) > 0 ? 0 : Math.PI,
      'nurse',
      1,
      {
        clip: 1,
        step: hospStep(t),
      },
    );
  },
  藥局(G, r) {
    const { x, y, w, cx } = r;
    for (let i = 0; i < 3; i++)
      for (let k = 0; k < Math.floor((w - 1.5) / 1.3); k++) G.R(x + 1 + k * 1.3, y + 0.6 + i * 1.1, 1.1, 0.6, ['#86b6a4', '#d9b26a', '#b9a3cf'][(i + k) % 3]); // prettier-ignore
    G.R(x + 0.8, y + 4.1, w - 1.6, 0.6, '#8b6b4c');
    G.staff(cx, y + 3.5, Math.PI / 2, 'doc', 2, { pose: 'hands' });
  },
  注射室(G, r) {
    const { x, y, w } = r,
      n = Math.floor((w - 0.8) / 2.1);
    for (let i = 0; i < n; i++) {
      G.R(x + 0.8 + i * 2.1, y + 1.2, 1.4, 1.6, G.st.seat);
      G.R(x + 2.35 + i * 2.1, y + 0.9, 0.25, 0.9, '#94a3b8');
      if (i % 2 === 0)
        G.man(x + 1.5 + i * 2.1, y + 2, Math.PI / 2, i ? '#475569' : '#7c5a4a', i ? '#8b8f94' : '#3b2f2a');
    }
    G.staff(x + w * 0.5, y + 3.7, -Math.PI / 2, 'nurse', 3, { clip: 1 });
  },
  會談室(G, r) {
    const { x, y, w, cx } = r;
    G.R(x + 1.2, y + 0.8, 1.3, 3.2, '#7fa38f');
    G.R(x + w - 2.6, y + 1.5, 1.3, 1.6, '#7fa38f');
    G.R(cx - 0.9, y + 1.6, 1.8, 1.4, '#a9835c');
    G.man(x + 1.9, y + 2.4, 0, '#7c5a4a', '#3b2f2a');
    G.staff(x + w - 2, y + 2.3, Math.PI, 'doc', 1, { clip: 1 });
  },
  活動室(G, r) {
    const { cx, cy } = r;
    // 乒乓球桌
    G.R(cx - 2.2, cy - 1.2, 4.4, 2.4, '#2f7d5c');
    G.R(cx - 0.06, cy - 1.4, 0.12, 2.8, '#f8fafc');
    G.man(cx - 3, cy, 0, '#475569', '#3b2f2a');
    G.man(cx + 3, cy + 0.4, Math.PI, '#4d7c5b', '#3b2f2a');
  },
};

/** 門口的使用中燈 @param {any} G @param {any} r @param {number} busy */
function hospvLamp(G, r, busy) {
  G.R(r.x + 0.4, r.y + 0.3, 3.2, 1.2, busy ? '#dc2626' : '#94a3b8');
  G.T(busy ? '使用中' : '待命', r.x + 2, r.y + 0.94, 0.6, '#fff', 600);
}

/** 檢查檯與躺著的病人、旁邊的放射師 @param {any} G @param {any} r @param {number} busy @param {number} s 檯面滑動 */
function hospvTable(G, r, busy, s) {
  const { cx, cy } = r;
  G.R(cx - 2.6, cy - 0.5, 5.2, 1, '#e2e8f0');
  G.R(cx - 2.4, cy - 0.35, 0.9, 0.7, '#f8fafc');
  if (busy) hospPatient(G, { x: cx - 0.9 + s, y: cy, a: 0 }, true);
  G.staff(r.x + 1.2, cy + 1.6, 0, 'tech', 3, { pose: 'hands' });
}

/** 專科空間的擺設 @param {any} G @param {string} n 名稱 @param {number} x @param {number} y @param {number} w @param {any} E 量能 @param {Record<string, number>} on 各處正在處置的人數 @param {number} t */
function hospvRoom(G, n, x, y, w, E, on, t) {
  HOSPV_ROOM_ART[n](G, { x, y, w, cx: x + w / 2, cy: y + 3, sw: Math.sin(t * 2.4) * 0.1, E, on, t });
}
