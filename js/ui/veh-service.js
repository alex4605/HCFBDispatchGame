// 車輛維修的俯視動畫：訓練中心保養廠依送修原因分階段施工，分隊車庫有救護車清消與隊上自行檢修
// 階段只看報停剩餘時間；純畫面，不用模擬亂數、不寫存檔
'use strict';

/** 各送修原因的施工階段：[到這個進度為止, 名稱] @type {Record<string, [number, string][]>} */
const SVC_STAGE = {
  例行保養: [
    [0.35, '放機油、換濾芯'],
    [0.7, '拆輪胎、換煞車片'],
    [1, '加新油、逐項測試'],
  ],
  故障送修: [
    [0.3, '接電腦診斷'],
    [0.75, '拆換引擎零件'],
    [1, '發動試車'],
  ],
  事故大修: [
    [0.35, '拆下撞壞的鈑件'],
    [0.7, '焊接、校正車身'],
    [1, '噴漆、烘乾'],
  ],
  大修延役: [
    [0.35, '吊出引擎'],
    [0.7, '引擎大修、換管線'],
    [1, '裝回引擎、全車噴漆'],
  ],
  新車交車整備: [
    [0.4, '撕保護膜'],
    [0.75, '貼隊徽、反光條'],
    [1, '清點隨車器材'],
  ],
  改裝施工: [
    [0.35, '切割鑽孔、裝支架'],
    [0.75, '吊裝新設備'],
    [1, '接線、測試燈號'],
  ],
};
/** 目前在第幾階段、這階段做到多少 @returns {{ k: number, q: number, n: string }} */
function svcStage(why, p) {
  const T = SVC_STAGE[why] || SVC_STAGE.故障送修;
  const k = Math.max(
      0,
      T.findIndex((s) => p < s[0] || s[0] === 1),
    ),
    a = k ? T[k - 1][0] : 0;
  return { k, q: Math.max(0, Math.min(1, (p - a) / (T[k][0] - a))), n: T[k][1] };
}
/** 火花（焊接、切割） */
function svcSpark(g, x, y, t, s, n) {
  if (Math.sin(t * 3) < -0.3) return;
  g.fillStyle = 'rgba(219,234,254,.9)';
  g.beginPath();
  g.arc(x, y, s * (0.8 + 0.5 * Math.abs(Math.sin(t * 31))), 0, TAU);
  g.fill();
  for (let i = 0; i < n; i++) {
    const v = (t * 3 + i / n) % 1,
      a = i * 2.4 + Math.floor(t * 3 + i / n) * 1.7;
    g.fillStyle = 'rgba(253,' + (224 - 90 * v).toFixed(0) + ',71,' + (1 - v).toFixed(2) + ')';
    g.fillRect(x + Math.cos(a) * v * s * 7, y + Math.sin(a) * v * s * 7, s * 0.7, s * 0.7);
  }
}
/** 噴霧（噴漆、消毒水）：從 (x, y) 朝 a 方向散開 */
function svcMist(g, x, y, a, len, col, t) {
  for (let i = 0; i < 6; i++) {
    const v = (t * 1.8 + i / 6) % 1,
      w = a + Math.sin(i * 2.1) * 0.35;
    g.fillStyle = 'rgba(' + col + ',' + (0.4 * (1 - v)).toFixed(2) + ')';
    g.beginPath();
    g.arc(x + Math.cos(w) * v * len, y + Math.sin(w) * v * len, len * (0.05 + 0.15 * v), 0, TAU);
    g.fill();
  }
}
/** 引擎本體 */
function svcEngine(g, x, y, s, t, run) {
  g.save();
  g.translate(x, y);
  if (run) g.translate(Math.sin(t * 40) * s * 0.03, 0);
  stnBox(g, -s * 0.5, -s * 0.36, s, s * 0.72, '#475569', s * 0.08);
  g.fillStyle = '#94a3b8';
  for (let i = 0; i < 3; i++)
    for (const j of [-1, 1]) g.fillRect(-s * 0.36 + i * s * 0.26, j * s * 0.2 - s * 0.07, s * 0.16, s * 0.14);
  // 皮帶輪
  g.strokeStyle = '#e2e8f0';
  g.lineWidth = s * 0.06;
  g.beginPath();
  g.arc(s * 0.5, 0, s * 0.15, 0, TAU);
  const a = run ? t * 14 : 0.6;
  g.moveTo(s * 0.5, 0);
  g.lineTo(s * 0.5 + Math.cos(a) * s * 0.15, Math.sin(a) * s * 0.15);
  g.stroke();
  g.restore();
}
/** 工作人員 @param {any} g @param {number} s 人的比例 @param {any} o */
function svcMan(g, x, y, a, s, o) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  stnPerson(g, 0, 0, a, o);
  g.restore();
}
/**
 * 保養廠施工：畫在剛畫好的車上，座標原點在車中心、車頭朝 +x
 * @param {CanvasRenderingContext2D} g @param {any} u @param {number} L 車長 @param {number} W 車寬
 * @param {number} t 秒 @param {number} p 進度 0–1 @param {number} s 人的比例 @param {number} side 車旁可用的寬度
 * @returns {string} 這個階段在做什麼
 */
function svcWork(g, u, L, W, t, p, s, side) {
  const why = SVC_STAGE[u.oosReason] ? u.oosReason : '故障送修',
    { k, q, n } = svcStage(why, p),
    hl = L / 2,
    hw = W / 2,
    paint = isAmb(u) ? '241,245,249' : '239,68,68',
    // 技士站的位置：緊貼車側，不超出車位
    my = hw + Math.min(side * 0.55, s * 6),
    man = (x, y, a, i, pose, more) => svcMan(g, x, y, a, s, { i: i + (u.id % 7), t, col: '#1e3a8a', pose, ...more });
  if (why === '例行保養') {
    if (k === 0) {
      // 躺在修車板上，上半身在車底；廢油滴進油盆
      stnBox(g, hl * 0.3 - s * 4, hw - s * 1.5, s * 8, s * 9, '#9a3412', s);
      man(hl * 0.3, hw + s * 3.5, -Math.PI / 2, 3, 'tool');
      g.fillStyle = '#0f172a';
      g.beginPath();
      g.ellipse(hl * 0.3 + s * 8, my, s * 4.2, s * 3, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#3f2a14';
      g.beginPath();
      g.ellipse(hl * 0.3 + s * 8, my, s * 3.6 * q, s * 2.5 * q, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#1c1206';
      g.fillRect(hl * 0.3 + s * 7.6, hw - s + ((t * 2) % 1) * (my - hw), s * 0.8, s * 1.6);
      man(-hl * 0.35, -my, Math.PI / 2, 8, 'board');
    } else if (k === 1) {
      // 兩個輪子拆下來靠在旁邊，煞車盤露出；一人用電動扳手、一人滾輪胎
      for (const x of [hl * 0.62, -hl * 0.55]) {
        g.fillStyle = '#cbd5e1';
        g.beginPath();
        g.arc(x, hw, s * 1.9, 0, TAU);
        g.fill();
        g.fillStyle = '#7f1d1d';
        g.fillRect(x - s * 0.7, hw - s * 2, s * 1.4, s * 1.2);
      }
      const roll = Math.sin(t * 0.8) * hl * 0.3;
      for (const [x, a] of [
        [-hl * 0.1 + roll, roll / s],
        [-hl * 0.9, 0.5],
      ]) {
        g.fillStyle = '#111827';
        g.beginPath();
        g.arc(x, my + s * 2, s * 2.9, 0, TAU);
        g.fill();
        g.strokeStyle = '#9ca3af';
        g.lineWidth = s * 0.7;
        g.beginPath();
        g.moveTo(x - Math.cos(a) * s * 1.6, my + s * 2 - Math.sin(a) * s * 1.6);
        g.lineTo(x + Math.cos(a) * s * 1.6, my + s * 2 + Math.sin(a) * s * 1.6);
        g.stroke();
      }
      man(-hl * 0.1 + roll - s * 6, my, 0, 3, '', { walk: true });
      man(hl * 0.62 + (Math.sin(t * 26) > 0 ? s * 0.25 : 0), my, -Math.PI / 2, 8, 'tool');
    } else {
      // 加新油，燈號輪流亮
      man(hl * 0.5, my, -Math.PI / 2, 3, '');
      stnBox(g, hl * 0.5 - s * 1.6, hw - s * 1.4, s * 3.2, s * 3.6, '#f59e0b', s * 0.6);
      man(hl + s * 6, 0, Math.PI, 8, 'board');
      g.fillStyle = ['rgba(253,224,130,.75)', 'rgba(251,146,60,.8)', 'rgba(239,68,68,.75)'][Math.floor(t * 1.4) % 3];
      for (const j of [-1, 1]) {
        g.beginPath();
        g.arc(Math.floor(t * 1.4) % 3 === 2 ? -hl : hl, j * hw * 0.68, s * 2, 0, TAU);
        g.fill();
      }
    }
  } else if (why === '故障送修') {
    // 駕駛艙翻開，露出引擎
    stnBox(g, hl - L * 0.24, -hw * 0.82, L * 0.2, W * 0.82, '#0f172a', s);
    svcEngine(g, hl - L * 0.14, 0, Math.min(L * 0.17, W * 0.72), t, k === 2);
    if (k === 0) {
      // 診斷電腦接線，引擎還在冒煙
      stnBox(g, hl * 0.2 - s * 3, my + s * 0.5, s * 6, s * 4, '#1f2937', s * 0.5);
      g.fillStyle = Math.sin(t * 5) > 0 ? '#4ade80' : '#22d3ee';
      g.fillRect(hl * 0.2 - s * 2.4, my + s, s * 4.8, s * 2.4);
      g.strokeStyle = '#facc15';
      g.lineWidth = s * 0.5;
      g.beginPath();
      g.moveTo(hl * 0.2, my + s);
      g.quadraticCurveTo(hl * 0.4, hw * 0.6, hl - L * 0.16, hw * 0.3);
      g.stroke();
      svcMist(g, hl - L * 0.12, 0, -0.6, W * 0.7, '148,163,184', t * 0.5);
      man(hl * 0.2 - s * 7, my, 0, 3, 'board');
    } else if (k === 1) {
      // 一人鎖螺絲，一人把零件搬到旁邊的推車
      man(hl - L * 0.14, my, -Math.PI / 2, 3, 'tool');
      stnBox(g, -hl * 0.55, my - s * 1.5, s * 9, s * 5.5, '#b91c1c', s * 0.6);
      for (let i = 0; i < 1 + Math.floor(q * 3); i++)
        stnBox(g, -hl * 0.55 + s * (0.8 + i * 2.6), my - s * 0.6, s * 2, s * 3.4, '#cbd5e1', s * 0.4);
      man(hl * 0.05 + Math.sin(t * 0.7) * hl * 0.2, -my, Math.sin(t * 0.7 + 1.57) > 0 ? 0 : Math.PI, 8, '', {
        walk: true,
      });
    } else {
      // 發動：排氣管冒煙、技士在車頭聽聲音
      svcMist(g, -hl, hw * 0.5, Math.PI, W * 0.9, '148,163,184', t);
      man(hl + s * 6, hw * 0.3, Math.PI, 3, 'board');
      man(hl - L * 0.1, -my, Math.PI / 2, 8, '');
    }
  } else if (why === '事故大修') {
    const hx = hl - L * 0.12;
    if (k < 2) {
      // 車頭鈑件拆掉後露出骨架，拆下來的堆在旁邊
      g.fillStyle = '#1f2937';
      g.fillRect(hl - L * 0.2 * (k ? 1 : q), -hw * 0.9, L * 0.2 * (k ? 1 : q), W * 0.9);
      g.strokeStyle = '#94a3b8';
      g.lineWidth = s * 0.7;
      if (k || q > 0.5)
        for (const y of [-0.6, 0, 0.6]) {
          g.beginPath();
          g.moveTo(hl - L * 0.2, y * hw);
          g.lineTo(hl, y * hw + (k ? 0 : s));
          g.stroke();
        }
      for (let i = 0; i < (k ? 3 : Math.ceil(q * 3)); i++) {
        g.save();
        g.translate(-hl * 0.75 + i * s * 7, my + s * 2);
        g.rotate(0.3 * (i - 1));
        stnBox(g, -s * 3, -s * 1.8, s * 6, s * 3.6, ['#991b1b', '#7f1d1d', '#b91c1c'][i], s * 0.5);
        g.restore();
      }
      if (k) svcSpark(g, hx + Math.sin(t * 0.4) * L * 0.06, hw * 0.6, t, s, 9);
      man(hx, my, -Math.PI / 2, 3, 'tool');
      man(k ? hl + s * 6 : hl * 0.2, k ? -hw * 0.4 : -my, k ? Math.PI : Math.PI / 2, 8, k ? 'board' : 'tool');
    } else {
      // 車窗貼報紙遮蔽，噴槍沿車身來回
      g.fillStyle = 'rgba(214,196,150,.92)';
      g.fillRect(hl - L * 0.17, -hw * 0.8, L * 0.09, W * 0.8);
      const x = Math.sin(t * 0.5) * hl * 0.7;
      g.fillStyle = 'rgba(255,255,255,.22)';
      g.fillRect(x - L * 0.06, -hw * 0.86, L * 0.12, W * 0.86);
      svcMist(g, x, hw + s * 1.5, -Math.PI / 2, W * 0.6, paint, t);
      man(x, my + s * 1.5, -Math.PI / 2, 3, 'tool', { cloth: 'cppe', col: '#f1f5f9' });
      man(-hl - s * 5, -hw * 0.4, 0, 8, 'board');
    }
  } else if (why === '大修延役') {
    // 引擎由天車吊到車旁，修好再吊回去
    const e = Math.min(L * 0.17, W * 0.72),
      ex = hl - L * 0.14,
      m = k === 0 ? q : k === 1 ? 1 : Math.max(0, 1 - q * 2.5),
      y = m * m * (3 - 2 * m) * (my + s * 2);
    if (m > 0) stnBox(g, ex - e * 0.6, -hw * 0.82, e * 1.2, W * 0.82, '#0f172a', s);
    if (k !== 1 && m > 0) {
      g.strokeStyle = '#f59e0b';
      g.lineWidth = s * 1.6;
      g.beginPath();
      g.moveTo(ex, -hw - side * 0.8);
      g.lineTo(ex, hw + side * 0.8);
      g.stroke();
    }
    if (m > 0) svcEngine(g, ex, y, e, t, false);
    if (k === 1) {
      svcSpark(g, ex - e * 0.3, y - e * 0.2, t, s * 0.8, 6);
      man(ex - e * 0.5 - s * 5, my, 0, 3, 'tool');
      // 車尾艙門打開，換幫浦管線
      g.strokeStyle = '#38bdf8';
      g.lineWidth = s * 0.9;
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.moveTo(-hl * 0.7, -hw * 0.5 + (i * W) / 4);
        g.lineTo(-hl * 0.7 + L * 0.3 * Math.min(1, q * 3 - i * 0.6 > 0 ? q * 3 - i * 0.6 : 0), -hw * 0.5 + (i * W) / 4);
        g.stroke();
      }
      man(-hl * 0.5, -my, Math.PI / 2, 8, 'tool');
    } else if (k === 2 && m === 0) {
      const x = Math.sin(t * 0.5) * hl * 0.7;
      svcMist(g, x, hw + s * 1.5, -Math.PI / 2, W * 0.6, paint, t);
      man(x, my + s * 1.5, -Math.PI / 2, 3, 'tool', { cloth: 'cppe', col: '#f1f5f9' });
      man(-hl - s * 5, 0, 0, 8, 'board');
    } else {
      man(ex - s * 9, my, 0, 3, '');
      man(hl * 0.1, -my, 0, 8, 'board');
    }
  } else if (why === '新車交車整備') {
    if (k === 0) {
      // 透明保護膜從車尾往車頭撕開
      const w = L * (1 - q);
      g.fillStyle = 'rgba(226,240,255,.34)';
      g.fillRect(hl - w, -hw, w, W);
      g.fillStyle = 'rgba(241,245,249,.75)';
      g.beginPath();
      g.moveTo(hl - w, -hw);
      g.quadraticCurveTo(hl - w - s * (4 + Math.sin(t * 3)), 0, hl - w, hw);
      g.fill();
      for (const j of [-1, 1]) man(hl - w - s * 3, j * my, 0, 5 + j * 2, '', { walk: true });
    } else if (k === 1) {
      // 反光條沿車側一段一段貼上去
      g.fillStyle = 'rgba(250,240,137,.95)';
      for (const j of [-1, 1]) g.fillRect(-hl * 0.95, j * hw - (j > 0 ? s : 0), L * 0.95 * q, s);
      const x = -hl * 0.95 + L * 0.95 * q;
      man(x, my, -Math.PI / 2, 3, 'wash');
      man(x, -my, Math.PI / 2, 8, 'wash');
    } else {
      // 隨車器材攤在地上逐項打勾
      for (let i = 0; i < 5; i++) {
        stnBox(
          g,
          -hl * 0.8 + i * s * 7,
          my + s,
          s * 5,
          s * 3.4,
          ['#dc2626', '#facc15', '#64748b', '#2563eb', '#ea580c'][i],
          s * 0.5,
        );
        if (i < q * 5) {
          g.strokeStyle = '#4ade80';
          g.lineWidth = s * 0.9;
          g.beginPath();
          g.moveTo(-hl * 0.8 + i * s * 7 + s * 1.4, my + s * 2.7);
          g.lineTo(-hl * 0.8 + i * s * 7 + s * 2.3, my + s * 3.6);
          g.lineTo(-hl * 0.8 + i * s * 7 + s * 3.9, my + s * 1.6);
          g.stroke();
        }
      }
      man(-hl * 0.8 + Math.min(4, q * 5) * s * 7 + s * 2, my - s * 2.5, Math.PI / 2, 3, 'board');
      man(hl * 0.6, -my, Math.PI / 2, 8, 'wash');
    }
  } else {
    // 改裝施工
    if (k === 0) {
      svcSpark(g, -hl * 0.1, hw, t, s, 10);
      man(-hl * 0.1, my, -Math.PI / 2, 3, 'tool');
      for (let i = 0; i < Math.ceil(q * 4); i++) {
        g.fillStyle = '#e2e8f0';
        g.fillRect(-hl * 0.7 + i * L * 0.14, -hw * 0.6, s * 1.2, W * 0.6);
      }
      man(-hl * 0.4, -my, Math.PI / 2, 8, 'tool');
    } else if (k === 1) {
      // 天車吊著新設備箱，從車旁移到車頂放下
      const e = Math.min(1, q * 1.5),
        y = (1 - e * e * (3 - 2 * e)) * (hw + side * 0.6),
        z = Math.max(0, 1 - q * 1.2),
        bx = -hl * 0.25 + Math.sin(t * 1.3) * s * 0.6 * z;
      for (let i = 0; i < 4; i++) {
        g.fillStyle = '#e2e8f0';
        g.fillRect(-hl * 0.7 + i * L * 0.14, -hw * 0.6, s * 1.2, W * 0.6);
      }
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.fillRect(bx - L * 0.13 + z * s * 3, y - W * 0.26 + z * s * 3, L * 0.26, W * 0.52);
      stnBox(g, bx - L * 0.13, y - W * 0.26, L * 0.26, W * 0.52, '#4d7c0f', s);
      g.strokeStyle = '#bef264';
      g.lineWidth = s * 0.5;
      g.strokeRect(bx - L * 0.1, y - W * 0.18, L * 0.2, W * 0.36);
      if (z > 0) {
        g.strokeStyle = '#f59e0b';
        g.lineWidth = s * 1.4;
        g.beginPath();
        g.moveTo(-hl * 0.25, -hw - side * 0.8);
        g.lineTo(-hl * 0.25, hw + side * 0.8);
        g.stroke();
        g.strokeStyle = 'rgba(226,232,240,.8)';
        g.lineWidth = s * 0.4;
        for (const i of [-1, 1])
          for (const j of [-1, 1]) {
            g.beginPath();
            g.moveTo(-hl * 0.25, y);
            g.lineTo(bx + i * L * 0.12, y + j * W * 0.24);
            g.stroke();
          }
      }
      // 站遠一點比手勢指揮吊掛
      man(hl * 0.35, my, Math.PI, 3, 'stretch');
      man(-hl * 0.75, -my, 0, 8, 'tool');
    } else {
      stnBox(g, -hl * 0.25 - L * 0.13, -W * 0.26, L * 0.26, W * 0.52, '#4d7c0f', s);
      ['#ef4444', '#facc15', '#38bdf8'].forEach((c, i) => {
        g.strokeStyle = c;
        g.lineWidth = s * 0.6;
        g.beginPath();
        g.moveTo(-hl * 0.1, (i - 1) * W * 0.12);
        g.quadraticCurveTo(hl * 0.3, (i - 1) * W * 0.3, hl * 0.55, (i - 1) * W * 0.1);
        g.stroke();
      });
      // 測試新燈號
      const on = Math.floor(t * 4) % 2;
      for (const j of [-1, 1]) {
        g.fillStyle = j > 0 === !!on ? 'rgba(239,68,68,.6)' : 'rgba(96,165,250,.5)';
        g.beginPath();
        g.arc(hl * 0.55, j * hw * 0.5, W * 0.24, 0, TAU);
        g.fill();
      }
      man(hl * 0.3, my, -Math.PI / 2, 3, 'tool');
      man(hl + s * 6, 0, Math.PI, 8, 'board');
    }
  }
  return n;
}

// ── 分隊車庫 ──

/** 留在分隊車庫處理的報停：wash 血汙清消、fix 隊上自行檢修；其他回傳空字串 */
function stnSvcKind(u) {
  if (u.st !== 'oos' || u.gone || depotNeeds(u) || stnDrillHeld(u)) return '';
  return u.oosReason === '清消' ? 'wash' : u.oosReason ? '' : 'fix';
}
/** 清消的階段（清消全程約 40～70 秒，看剩餘時間） @returns {0 | 1 | 2} */
const stnWashStage = (u) => (u.oosT > 34 ? 0 : u.oosT > 14 ? 1 : 2);
const STN_WASH_TXT = ['擔架噴消毒水', '沖洗車廂', '紫外線殺菌'];
/** 清消時車往門外拉出一截，車尾留空間作業 */
const STN_WASH_OUT = 20;

/**
 * 分隊車庫裡的清消與檢修；(cx, cy) 為停車格中心、車頭朝上，bot 為停車格下緣
 * @param {any} b 車位 @param {number} bot @param {number} t
 */
function stnDrawSvc(g, b, bot, t) {
  const { u, cx, cy, sz, bw } = b,
    kind = stnSvcKind(u),
    wash = kind === 'wash',
    y = cy - (wash ? STN_WASH_OUT : 0),
    rear = y + sz.L / 2,
    k = stnWashStage(u);
  if (wash) stnWashFloor(g, cx, rear, bot, bw, k, t);
  g.save();
  g.translate(cx, y);
  g.rotate(-Math.PI / 2);
  tacVeh(g, u, 0, sz.L, sz.W, 0);
  if (wash && k < 2) tacAmbDoors(g, u, sz.L, sz.W, 1, 'all');
  g.restore();
  if (wash) stnWashCrew(g, cx, y, rear, bot, sz, bw, k, t, u.id);
  else {
    // 車頭蓋掀開，一人修、一人遞工具；工具箱放地上
    const top = y - sz.L / 2,
      s = 0.85;
    stnBox(g, cx - sz.W * 0.36, top + sz.L * 0.03, sz.W * 0.72, sz.L * 0.13, '#0f172a', 1);
    g.save();
    g.translate(cx, top + sz.L * 0.095);
    g.rotate(-Math.PI / 2);
    svcEngine(g, 0, 0, sz.L * 0.11, t, false);
    g.restore();
    svcMan(g, cx + sz.W * 0.1, top - 3.5, Math.PI / 2, s, { i: 4 + (u.id % 5), t, pose: 'tool' });
    const mx = cx - Math.min(bw / 2 - 4, sz.W / 2 + 4),
      my = cy + 8 + Math.sin(t * 0.6) * 9;
    svcMan(g, mx, my, -Math.PI / 2, s, { i: 9 + (u.id % 5), t, walk: Math.abs(Math.cos(t * 0.6)) > 0.35 });
    stnBox(g, cx - 5, bot - 9, 10, 5, '#b91c1c', 1);
    g.fillStyle = '#e2e8f0';
    for (let i = 0; i < 3; i++) g.fillRect(cx - 3.5 + i * 2.8, bot - 7.6, 1.6, 2.2);
  }
}
/** 清消的地面：排水溝與往溝裡流的水，血水愈沖愈清；泡沫 */
function stnWashFloor(g, cx, rear, bot, bw, k, t) {
  stnBox(g, cx - bw * 0.3, bot - 4, bw * 0.6, 2.6, '#0b0f14', 0.6);
  g.fillStyle = '#64748b';
  for (let i = 0; i < 6; i++) g.fillRect(cx - bw * 0.27 + i * bw * 0.1, bot - 3.6, 1, 1.8);
  if (k === 2) return;
  const col = k ? '147,197,253' : '190,60,60';
  g.fillStyle = 'rgba(' + col + ',.28)';
  g.beginPath();
  g.moveTo(cx - 6, rear);
  g.quadraticCurveTo(cx - 10 - Math.sin(t), (rear + bot) / 2, cx - bw * 0.2, bot - 3);
  g.lineTo(cx + bw * 0.2, bot - 3);
  g.quadraticCurveTo(cx + 9 + Math.sin(t * 1.3), (rear + bot) / 2, cx + 6, rear);
  g.fill();
  g.strokeStyle = 'rgba(226,240,255,.5)';
  g.lineWidth = 0.6;
  for (let i = 0; i < 4; i++) {
    const v = (t * 0.7 + i / 4) % 1;
    g.beginPath();
    g.moveTo(cx - 5 + i * 3, rear + v * (bot - 5 - rear));
    g.lineTo(cx - 5 + i * 3 + Math.sin(i) * 1.5, rear + v * (bot - 5 - rear) + 2.6);
    g.stroke();
  }
  if (k)
    for (let i = 0; i < 9; i++) {
      g.fillStyle = 'rgba(248,250,252,' + (0.5 + 0.3 * Math.sin(t * 2 + i)).toFixed(2) + ')';
      g.beginPath();
      g.arc(cx - 11 + hsh(i, 201) * 22, rear + 2 + hsh(i, 202) * (bot - rear - 9), 0.8 + hsh(i, 203) * 1.3, 0, TAU);
      g.fill();
    }
}
/** 清消的人員與器材：兩人穿 C 級防護衣 */
function stnWashCrew(g, cx, y, rear, bot, sz, bw, k, t, id) {
  const s = 0.85,
    P = (x, yy, a, i) => svcMan(g, x, yy, a, s, { i: i + (id % 5), t, cloth: 'cppe', pose: 'cppe' }),
    lx = cx - bw / 2 + 7,
    rx = cx + bw / 2 - 6;
  // 車廂裡的東西搬出來：擔架
  const cot = (x, yy) => {
    stnBox(g, x - 3.6, yy - 8, 7.2, 16, '#94a3b8', 1.4);
    stnBox(g, x - 2.8, yy - 7, 5.6, 14, '#f59e0b', 1.2);
    stnBox(g, x - 2.2, yy - 6.4, 4.4, 3.4, '#f8fafc', 0.8);
  };
  if (k === 0) {
    const yy = rear + 11;
    cot(lx + 1, yy);
    g.fillStyle = 'rgba(153,27,27,' + (0.75 * Math.min(1, 0.25 + 0.5 * Math.abs(Math.sin(t * 0.2)))).toFixed(2) + ')';
    g.beginPath();
    g.ellipse(lx + 1.6, yy + 1, 1.8, 2.8, 0.4, 0, TAU);
    g.fill();
    const a = Math.PI + Math.sin(t * 1.1) * 0.5;
    P(cx + 5, yy + 1, a, 3);
    svcMist(g, cx, yy + 1 + Math.sin(a) * 2, a, 9, '186,230,253', t);
    // 另一人把沾血的耗材丟進感染性廢棄物袋（紅色）
    P(rx - 1, y + 4, Math.PI / 2, 8);
    stnBox(g, rx - 3, y + 10, 5.5, 5.5, '#dc2626', 2);
  } else if (k === 1) {
    // 高壓水管從牆邊拉過來，對著車廂沖
    const px = cx + Math.sin(t * 0.9) * 4;
    g.strokeStyle = '#22c55e';
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(rx + 1, bot - 6);
    g.quadraticCurveTo(cx + 9, bot - 2, px + 2, rear + 14);
    g.stroke();
    svcMist(g, px, rear + 9, -Math.PI / 2, 12, '191,219,254', t * 1.4);
    P(px, rear + 13, -Math.PI / 2, 3);
    // 另一人刷擔架
    cot(lx + 1, rear + 11);
    P(rx, y + 6 + Math.sin(t * 0.7) * 6, Math.PI, 8);
    g.fillStyle = '#facc15';
    g.fillRect(rx - 6, y + 5 + Math.sin(t * 0.7) * 6 + Math.sin(t * 7), 2, 3);
  } else {
    // 車門關上，紫外線燈從車窗與門縫透出紫光；車尾立警示牌
    const f = 0.75 + 0.15 * Math.sin(t * 5);
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = f * 0.8;
    skyPut(g, skySpr('139,92,246', 0.7), cx, y + sz.L * 0.12, sz.L * 0.42);
    g.fillStyle = '#c4b5fd';
    g.fillRect(cx - sz.W * 0.32, rear - 1.6, sz.W * 0.64, 1.2);
    g.restore();
    g.fillStyle = '#facc15';
    g.beginPath();
    g.moveTo(cx, rear + 6);
    g.lineTo(cx + 5, rear + 14);
    g.lineTo(cx - 5, rear + 14);
    g.fill();
    g.fillStyle = '#111827';
    g.fillRect(cx - 0.6, rear + 9, 1.2, 2.6);
    g.fillRect(cx - 0.6, rear + 12.2, 1.2, 1);
    // 一人脫手套、一人登記
    svcMan(g, rx - 2, rear + 11, Math.PI, s, { i: 3 + (id % 5), t, cloth: 'cppe' });
    svcMan(g, lx + 1, rear + 12, 0, s, { i: 8 + (id % 5), t, pose: 'board' });
  }
}
/** 清消、檢修時兩個人的對話 @type {Record<string, string[][]>} */
const STN_SVC_TALK = {
  wash0: [
    ['擔架縫隙多噴一點，等十分鐘。', '計時開始。'],
    ['沾血的紗布丟紅色那袋。', '綁兩層。'],
    ['護目鏡戴好再噴。', '戴了，起霧而已。'],
  ],
  wash1: [
    ['角落那邊再沖一次。', '還有一點紅的。'],
    ['水往排水溝那邊帶。', '好，你退一步。'],
    ['扶手跟安全帶也要刷。', '剛剛刷過一輪了。'],
  ],
  wash2: [
    ['紫外線燈開了，不要開門。', '還有幾分鐘？'],
    ['手套脫完先洗手。', '知道，內翻外。'],
    ['耗材補齊就能回報復歸了。', '我來寫紀錄。'],
  ],
  fix: [
    ['十二號板手給我。', '這支嗎？'],
    ['皮帶有點鬆，鎖緊看看。', '小心手。'],
    ['應該是接頭沒接好。', '還好不用送廠。'],
    ['等一下發動聽聽看。', '好，我去坐前面。'],
  ],
};
/** 車庫裡清消、檢修的人講話 */
function stnSvcTalk(g, L, si, bays, t, used) {
  const spk = [],
    now = [];
  for (const b of bays) {
    const k = stnSvcKind(b.u);
    if (!k) continue;
    const tag = k === 'wash' ? 'wash' + stnWashStage(b.u) : 'fix',
      yy = k === 'wash' ? b.cy - STN_WASH_OUT + b.sz.L / 2 + 10 : b.cy - b.sz.L / 2;
    spk.push({ x: b.cx + 5, y: yy, tag, rm: 'b' + b.u.id }, { x: b.cx - 8, y: yy + 3, tag, rm: 'b' + b.u.id });
    now.push(tag);
  }
  if (!spk.length) return;
  const c = talkNow('svc' + si + now.join(), t + TALK_PER * 0.3, spk, (tag) => STN_SVC_TALK[tag] || [], 0.8);
  talkDraw(g, c, L.W, 8.5, 6, used);
}
