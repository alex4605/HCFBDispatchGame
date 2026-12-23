// 急診後方的專科空間：電腦斷層、心導管室、手術室、加護病房、藥局等的擺設（右欄急診俯視圖）
'use strict';

/**
 * 每種空間的畫法。r：x、y 左上角，w 寬，cx、cy 中心，sw 手部小動作，on 各處正在處置的人數，say 登記說話的人，E 量能，t 時間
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
    r.say([cx + 0.7, cy + 1.2], 'cathOp');
    r.say([cx + 2, cy + 1.2], 'cathOp');
  },
  X光室(G, r) {
    hospvTable(G, r, 0, 0);
    G.R(r.cx - 0.4, r.cy - 1.7, 1.1, 1.1, '#64748b');
  },
  手術室(G, r) {
    if (G.st.mil) {
      hospFrstStore(G, r.x, r.y);
      r = { ...r, x: r.x + 3.3, w: r.w - 3.3, cx: r.cx + 1.65 };
    }
    const { x, w, cx, cy, sw, E, on } = r;
    hospvLamp(G, r, on.or);
    const k = E.orCap || 1;
    for (let i = 0; i < k; i++) {
      const ox = k > 1 ? x + w * (0.3 + i * 0.42) : cx,
        use = i < on.or;
      // 麻醉機、監視器與器械台
      hospVent(G, ox - 2.2, cy - 1.4, use, r.t + i);
      hospMonitor(G, ox - 1.35, cy - 1.4, use, r.t + i, 1);
      G.R(ox + 1.5, cy - 0.35, 0.6, 1.1, '#94a3b8');
      for (let j = 0; j < 4; j++) G.R(ox + 1.6, cy - 0.25 + j * 0.25, 0.4, 0.08, '#f1f5f9');
      G.R(ox - 1.4, cy - 0.3, 2.8, 1, use ? '#5eaaa0' : '#cbd5e1');
      G.R(ox - 0.5, cy - 1.5, 1, 0.6, use ? '#fde68a' : '#94a3b8');
      if (!use) continue;
      // 開刀中：無影燈亮，兩側是主刀、助手，床頭是麻醉
      G.R(ox - 0.35, cy - 0.1, 0.7, 0.6, '#fef9c3');
      G.R(ox - 1.3, cy - 0.05, 0.5, 0.5, '#d9a77f');
      G.staff(ox + sw, cy - 0.85, Math.PI / 2, 'or', i, { pose: 'hands' });
      G.staff(ox + 0.5 - sw, cy + 1.25, -Math.PI / 2, 'or', i + 1, { pose: 'hands' });
      G.staff(ox - 1.95, cy + 0.2, 0, 'or', i + 2, {});
      r.say([ox, cy - 0.85], 'or', 'or', 'or' + i);
      r.say([ox + 0.5, cy + 1.25], 'or', 'or', 'or' + i);
    }
  },
  // 每床一組：呼吸器、監視器、輸液幫浦；有人的床旁邊有陪病家屬。床數與看板相同
  加護病房(G, r) {
    const { x, y, w, on, t, E } = r,
      k = E.icuCap,
      d = (w - 0.4) / k;
    for (let i = 0; i < k; i++) {
      const bx = x + 0.55 + i * d,
        use = i < E.icu;
      hospBed(G, { x: bx, y: y + 0.6, w: 1.3, h: 2.3, up: 1 }, use && { c: i < on.icu ? 1 : 0 });
      hospMonitor(G, bx + 1.45, y + 0.35, use, t + i * 0.7, 0);
      hospVent(G, bx + 1.62, y + 1.2, use, t + i * 0.9);
      hospPump(G, bx + 1.5, y + 2.15, use, t + i);
      G.R(bx - 0.28, y + 0.3, 0.08, 2.8, G.st.cur);
      if (!use || (i + E.idx) % 2) continue;
      G.R(bx + 0.35, y + 3.05, 0.65, 0.5, G.st.seat);
      G.civ(bx + 0.67, y + 3.3, -Math.PI / 2, i + E.idx * 3 + 60, { crouch: 1, arms: 'hands' });
      r.say([bx + 0.67, y + 3.3], 'icuKin');
    }
    // 巡床的護理師，與坐在中央監視台的護理師
    const q = (Math.sin(t * 0.3) + 1) / 2,
      nx = x + 1.5 + q * (w - 3);
    G.staff(nx, y + 4.1, Math.cos(t * 0.3) > 0 ? 0 : Math.PI, 'nurse', 1, { clip: 1, step: hospStep(t) });
    r.say([nx, y + 4.1], 'icu');
    G.R(x + 0.4, y + 4.65, 2.2, 0.5, G.st.wood);
    G.R(x + 0.7, y + 4.7, 0.7, 0.22, '#0f172a');
    G.R(x + 1.6, y + 4.7, 0.7, 0.22, '#0f172a');
  },
  // 靠牆藥櫃、冰箱與發藥櫃檯；右下角是美沙東給藥窗口，喝完才離開
  藥局(G, r) {
    const { x, y, w, t, E } = r,
      cx = x + w * 0.56,
      col = ['#86b6a4', '#d9b26a', '#b9a3cf', '#e2e8f0'];
    const n = Math.floor((w * 0.56 - 0.5) / 0.62);
    G.R(x + 0.25, y + 0.15, n * 0.62, 0.72, '#64748b');
    for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) G.R(x + 0.3 + i * 0.62, y + 0.2 + k * 0.33, 0.52, 0.26, col[(i + k * 2) % 4]); // prettier-ignore
    G.R(x + 0.15, y + 1.05, 0.62, 2.4, '#64748b');
    for (let i = 0; i < 5; i++) G.R(x + 0.2, y + 1.1 + i * 0.47, 0.5, 0.38, col[(i + 1) % 4]);
    // 冰箱：玻璃門與溫度顯示
    G.R(x + 0.15, y + 3.6, 0.95, 0.95, '#e0f2fe');
    G.R(x + 0.25, y + 3.7, 0.55, 0.75, '#7dd3fc');
    G.R(x + 0.88, y + 3.75, 0.14, 0.2, '#22c55e');
    // 調劑台與發藥櫃檯
    G.R(x + 1.35, y + 1.9, Math.max(0.8, w * 0.56 - 3.1), 0.7, '#f1f5f9');
    G.R(x + 1.5, y + 2.02, 0.3, 0.3, '#fb923c');
    G.R(cx, y + 0.3, 0.55, 2.55, '#8b6b4c');
    G.R(cx + 0.06, y + 0.8, 0.42, 0.5, '#1f2937');
    G.R(cx + 0.1, y + 1.9, 0.34, 0.45, '#f8fafc');
    G.staff(cx - 0.65, y + 1.6, 0, 'doc', 2, { pose: 'hands' });
    r.say([cx - 0.65, y + 1.6], 'pharm', 'pharmC', 'ph');
    const q = Math.sin(t * 0.35);
    G.staff(x + 1.9 + (q + 1) * 0.3, y + 1.35, -Math.PI / 2, 'nurse', 6, { pose: 'hands', step: Math.abs(Math.cos(t * 0.35)) > 0.4 ? hospStep(t) * 0.4 : 0 }); // prettier-ignore
    if (!r.on.ph) G.civ(cx + 1.25, y + 1.6, Math.PI, E.idx + 80, { old: 1, arms: 'hands' });
    r.say([cx + 1.25, y + 1.6], 'pharmC', 'pharm', 'ph');
    // 美沙東
    const mx = x + w * 0.56 - 1.6;
    G.R(mx, y + 3.05, w * 0.44 + 1.4, 1.35, 'rgba(56,120,160,.16)');
    G.R(cx, y + 3.1, 0.45, 1.25, '#5b7f95');
    G.R(cx + 0.12, y + 3.55, 0.18, 0.18, '#f472b6');
    G.staff(cx - 0.6, y + 3.7, 0, 'nurse', 8, { pose: 'hands' });
    G.civ(cx + 1.05, y + 3.7, Math.PI, E.idx + 81, { mil: 0, old: 0, cut: 'hood' });
    r.say([cx - 0.6, y + 3.7], 'mmt', 'mmtC', 'mm');
    r.say([cx + 1.05, y + 3.7], 'mmtC', 'mmt', 'mm');
    G.T('美沙東', x + w - 1.35, y + 2.75, 0.8, '#2b5c78');
  },
  注射室(G, r) {
    const { x, y, w, E } = r,
      n = Math.floor((w - 0.8) / 2.1);
    for (let i = 0; i < n; i++) {
      G.R(x + 0.8 + i * 2.1, y + 1.2, 1.4, 1.6, G.st.seat);
      G.R(x + 2.35 + i * 2.1, y + 0.9, 0.25, 0.9, '#94a3b8');
      if (i % 2 === 0) G.civ(x + 1.5 + i * 2.1, y + 2, Math.PI / 2, E.idx * 4 + i + 82, { crouch: 1, arms: 'lap' });
    }
    G.staff(x + w * 0.5, y + 3.7, -Math.PI / 2, 'nurse', 3, { clip: 1 });
    r.say([x + w * 0.5, y + 3.7], 'inj', 'injPt', 'inj');
    r.say([x + 1.5, y + 2], 'injPt', 'inj', 'inj');
  },
  會談室(G, r) {
    const { x, y, w, cx } = r;
    G.R(x + 1.2, y + 0.8, 1.3, 3.2, '#7fa38f');
    G.R(x + w - 2.6, y + 1.5, 1.3, 1.6, '#7fa38f');
    G.R(cx - 0.9, y + 1.6, 1.8, 1.4, '#a9835c');
    G.civ(x + 1.9, y + 2.4, 0, 83, { crouch: 1, arms: 'lap', old: 0 });
    G.staff(x + w - 2, y + 2.3, Math.PI, 'doc', 1, { clip: 1 });
    r.say([x + w - 2, y + 2.3], 'counsel', 'counselPt', 'counsel');
    r.say([x + 1.9, y + 2.4], 'counselPt', 'counsel', 'counsel');
  },
  活動室(G, r) {
    const { cx, cy } = r;
    // 乒乓球桌
    G.R(cx - 2.2, cy - 1.2, 4.4, 2.4, '#2f7d5c');
    G.R(cx - 0.06, cy - 1.4, 0.12, 2.8, '#f8fafc');
    G.civ(cx - 3, cy, 0, 84, { arms: 'hands', old: 0 });
    G.civ(cx + 3, cy + 0.4, Math.PI, 85, { arms: 'point', old: 0 });
  },
};

/** 軍醫院手術室旁的野戰外科（FRST）庫房：迷彩裝備箱、折疊手術檯、發電機、捲好的帳篷與背包 @param {any} G @param {number} x @param {number} y */
function hospFrstStore(G, x, y) {
  const m = CIV_MIL[G.st.mil];
  G.R(x + 0.2, y, 2.9, 5.4, '#c9c8b4');
  G.R(x + 3.1, y, 0.16, 3.7, G.st.wall);
  // 層架上的裝備箱，箱蓋有紅十字
  G.R(x + 0.3, y + 0.25, 0.95, 4.1, '#7a7f74');
  for (let i = 0; i < 4; i++) {
    G.R(x + 0.36, y + 0.34 + i, 0.83, 0.8, m.pal[i % 2 ? 0 : 1]);
    G.R(x + 0.58, y + 0.5 + i, 0.4, 0.46, '#f8fafc');
    G.R(x + 0.73, y + 0.55 + i, 0.1, 0.36, '#dc2626');
    G.R(x + 0.6, y + 0.68 + i, 0.36, 0.1, '#dc2626');
  }
  // 捲好的帳篷、折疊手術檯與發電機
  for (let i = 0; i < 2; i++) {
    G.R(x + 1.5, y + 0.3 + i * 0.5, 1.5, 0.4, m.pal[2]);
    for (const d of [0.3, 1]) G.R(x + 1.5 + d, y + 0.3 + i * 0.5, 0.1, 0.4, m.pal[3]);
  }
  G.R(x + 1.55, y + 1.55, 1.35, 0.5, '#94a3b8');
  G.R(x + 2.18, y + 1.55, 0.08, 0.5, '#475569');
  G.R(x + 1.7, y + 2.35, 1.05, 0.75, '#4b5563');
  G.R(x + 1.8, y + 2.45, 0.45, 0.55, '#9ca3af');
  G.R(x + 2.4, y + 2.5, 0.22, 0.22, '#facc15');
  // 背包兩個
  for (let i = 0; i < 2; i++) G.R(x + 1.6 + i * 0.75, y + 3.5, 0.6, 0.7, m.cap);
  G.T('FRST 庫房', x + 1.65, y + 4.95, 0.7, '#4b5320');
}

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
  if (busy) r.say([cx - 0.9, cy], 'scanPt', 'scan', 'scan' + r.x);
  r.say([r.x + 1.2, cy + 1.6], busy ? 'scan' : 'xray', 'scanPt', 'scan' + r.x);
}

/** 專科空間的擺設 @param {any} G @param {string} n 名稱 @param {number} x @param {number} y @param {number} w @param {any} E 量能 @param {Record<string, number>} on 各處正在處置的人數 @param {number} t @param {HospSay} say */
function hospvRoom(G, n, x, y, w, E, on, t, say) {
  HOSPV_ROOM_ART[n](G, { x, y, w, cx: x + w / 2, cy: y + 3, sw: Math.sin(t * 2.4) * 0.1, E, on, t, say });
}
