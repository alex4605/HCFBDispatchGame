// 訓練中心面板的室內俯視圖：「保養廠」分頁是廠內三個車位施工實況，「證照科技樹」分頁是室內教室上課
// 每幀由 main.js 重畫（只讀狀態，動畫用 performance.now()，不用模擬亂數）
'use strict';

/** 面板裡的畫布（與局本部科室俯視圖同樣外框） */
function tcViewHTML() {
  return '<div class="ccwrap deptwrap"><canvas id="tcView" width="340" height="200"></canvas></div>';
}

/** 依目前分頁畫訓練中心室內俯視圖 */
function drawTCView() {
  if (sel !== SCHOOL_ID || TC_TAB === 'lv') return;
  const cv = /** @type {HTMLCanvasElement | null} */ (document.getElementById('tcView'));
  if (!cv) return;
  const CW = cv.clientWidth || 340;
  const s = Math.max(1, Math.min(1.35, CW / 270));
  const H = TC_TAB === 'depot' ? 24 + Math.ceil(depotBays() / tcDepotCols(depotBays())) * 176 : 176;
  const CH = Math.round(H * s);
  if (cv.style.height !== CH + 'px') cv.style.height = CH + 'px';
  const W = CW / s;
  const d = (window.devicePixelRatio || 1) * s;
  const pw = Math.round(CW * (d / s)),
    ph = Math.round(CH * (d / s));
  if (cv.width !== pw || cv.height !== ph) {
    cv.width = pw;
    cv.height = ph;
  }
  const g = cv.getContext('2d');
  if (!g) return;
  g.setTransform(d, 0, 0, d, 0, 0);
  const t = performance.now() / 1000;
  if (TC_TAB === 'depot') drawTCDepotIn(g, W, H, t);
  else drawTCClass(g, W, H, t);
}

/** 保養廠內部每排車位數：3 個車位一排；擴建後一排最多 5 個 */
function tcDepotCols(n) {
  return n <= 5 ? n : Math.ceil(n / 2);
}
/** 保養廠內部：後牆工具板、工具櫃、輪胎架、空壓機；每個車位有舉升機，施工中的車與技士 */
function drawTCDepotIn(g, W, H, t) {
  g.fillStyle = '#2b2f35';
  g.fillRect(0, 0, W, H);
  // 地面伸縮縫
  g.strokeStyle = 'rgba(255,255,255,.04)';
  g.lineWidth = 1;
  for (let x = 0; x < W; x += 24) {
    g.beginPath();
    g.moveTo(x, 22);
    g.lineTo(x, H);
    g.stroke();
  }
  // 後牆：洞洞板掛工具、紅色工具櫃、零件架
  g.fillStyle = '#4b5563';
  g.fillRect(0, 0, W, 20);
  hqTxt(g, '訓練中心保養廠', 6, 7, '#fde68a', 7, 'left');
  const D = depotState();
  hqTxt(g, '施工 ' + D.on.length + ' / ' + D.bays + '・排隊 ' + D.q.length, W - 6, 7, '#e2e8f0', 6.5, 'right');
  const cols = tcDepotCols(D.bays),
    bw = (W - 16) / cols;
  for (let i = 0; i < cols; i++) {
    const x = 8 + i * bw;
    hqBox(g, x + 2, 12, 16, 7, '#b91c1c', 'rgba(0,0,0,.4)', 1);
    g.fillStyle = '#94a3b8';
    for (let k = 0; k < 5; k++) g.fillRect(x + 22 + k * 5, 13, 1.4, 4 + (k % 2) * 2);
    hqBox(g, x + bw - 26, 12, 22, 6, '#57534e', null, 1);
  }
  // 側邊：輪胎架與空壓機
  g.fillStyle = '#111';
  for (let k = 0; k < 4; k++) {
    g.beginPath();
    g.arc(4, 34 + k * 9, 3.6, 0, TAU);
    g.fill();
  }
  hqBox(g, W - 9, 30, 7, 14, '#1d4ed8', null, 1);
  // 車位（擴建後每排最多 5 個，多的排第二排）
  const bh = 152;
  for (let i = 0; i < D.bays; i++) {
    const top = 24 + Math.floor(i / cols) * 176,
      x = 8 + (i % cols) * bw,
      cx = x + bw / 2;
    g.strokeStyle = 'rgba(250,204,21,.55)';
    g.lineWidth = 1;
    g.strokeRect(x + 2, top, bw - 4, bh);
    // 舉升機四柱
    g.fillStyle = '#2563eb';
    for (const sx of [-1, 1])
      for (const sy of [0.22, 0.78]) g.fillRect(cx + sx * (bw * 0.3) - 2, top + bh * sy - 2, 4, 4);
    const u = D.on[i];
    if (!u) {
      hqTxt(g, '空車位', cx, top + bh / 2, '#475569', 7);
      continue;
    }
    // 舉起來的車（陰影放大一點表示離地）
    const lift = 0.5 + 0.5 * Math.sin(t * 0.3 + i);
    const [L0, W0] = tacVehDim(u.code, 1, 0, u);
    const k = Math.min((bh * 0.8) / L0, (bw * 0.42) / W0);
    g.fillStyle = 'rgba(0,0,0,' + (0.25 + lift * 0.15).toFixed(2) + ')';
    g.fillRect(cx - (W0 * k) / 2 + 2 + lift * 2, top + bh / 2 - (L0 * k) / 2 + 3 + lift * 2, W0 * k, L0 * k);
    g.save();
    g.translate(cx, top + bh / 2);
    g.rotate(Math.PI / 2);
    tacVeh(g, Object.assign({}, u, { st: 'oos' }), 0, L0 * k, W0 * k, 0);
    const p = depotProg(u),
      side = (bw - W0 * k) / 2,
      doing = svcWork(g, u, L0 * k, W0 * k, t + i, p, Math.min(1.25, side / 11), side);
    g.restore();
    // 車位看板：車號、原因、進度
    hqBox(g, x + 4, top + bh + 3, bw - 8, 17, '#1c1917', '#f59e0b', 2);
    hqTxt(g, bw < 80 ? String(u.cs) : String(u.cs) + '・' + u.oosReason, cx, top + bh + 8.5, '#fde68a', 6);
    g.fillStyle = '#f59e0b';
    g.fillRect(x + 8, top + bh + 14, (bw - 16) * Math.max(0.04, p), 3);
    hqBox(g, x + 4, top + 2, bw - 8, 9, 'rgba(15,23,42,.8)', null, 2);
    hqTxt(g, doing, cx, top + 6.8, '#7dd3fc', bw < 70 ? 5.2 : 6.5);
  }
  if (!D.on.length && !D.q.length) hqTxt(g, '目前沒有送修車輛', W / 2, H - 10, '#64748b', 7);
}

/** 室內教室：投影幕、講台上的教官、六排學員桌、助教巡堂；講題依目前選取的證照節點 */
function drawTCClass(g, W, H, t) {
  g.fillStyle = '#d6c9ad';
  g.fillRect(0, 0, W, H);
  // 木地板紋
  g.strokeStyle = 'rgba(120,90,50,.18)';
  g.lineWidth = 1;
  for (let y = 0; y < H; y += 9) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
  // 前方黑板與投影幕
  hqBox(g, 6, 4, W - 12, 20, '#1f3b2c', '#8b6b3d', 2);
  const c = CERT_BY[CERT_SEL];
  // 座位人數就是真正在受訓的人數；沒有人受訓時教室空著，教官在備課
  let away = 0;
  for (let si = 0; si < S.nst; si++) away += certAway(si);
  const topic = !away ? '今日沒有開班' : c ? c.full || c.n : '消防安全基礎課程';
  hqBox(g, W / 2 - 64, 5, 128, 18, '#f8fafc', '#94a3b8', 1);
  hqTxt(g, String(topic).slice(0, 18), W / 2, 11, '#0f172a', 7);
  // 投影片上的小圖：依時間換頁
  const slide = Math.floor(t / 6) % 3;
  g.fillStyle = ['#dc2626', '#2563eb', '#16a34a'][slide];
  g.fillRect(W / 2 - 50, 17, 30 + slide * 15, 3);
  g.fillStyle = '#94a3b8';
  g.fillRect(W / 2 + 4, 17, 40, 3);
  // 投影光
  g.fillStyle = 'rgba(255,255,255,.07)';
  g.beginPath();
  g.moveTo(W / 2 - 60, 24);
  g.lineTo(W / 2 + 60, 24);
  g.lineTo(W / 2 + 6, 92);
  g.lineTo(W / 2 - 6, 92);
  g.closePath();
  g.fill();
  hqBox(g, W / 2 - 4, 88, 8, 6, '#334155', null, 1);
  // 講台與教官（走動、指投影幕）
  hqBox(g, 14, 30, 30, 12, '#7c5a32', null, 2);
  const ix = 30 + Math.sin(t * 0.4) * 22;
  hqDrawStaff(g, ix, 46, {
    ang: Math.PI,
    sleeve: '#1e3a5f',
    trim: '#e2e8f0',
    t,
    idx: 9,
    chair: false,
    pose: 'point',
    badge: 'gold',
  });
  // 學員座位：每排雙人桌
  const cols = Math.max(3, Math.min(5, Math.floor((W - 20) / 56))),
    rows = 4,
    dw = (W - 20) / cols;
  let n = 0;
  for (let r = 0; r < rows; r++)
    for (let k = 0; k < cols; k++) {
      const x = 10 + k * dw + 4,
        y = 64 + r * 27;
      hqBox(g, x, y, dw - 8, 8, '#a47b4a', 'rgba(0,0,0,.25)', 1);
      for (let j = 0; j < 2; j++) {
        const sx = x + (dw - 8) * (0.27 + j * 0.46);
        // 桌上的講義與筆電
        g.fillStyle = (n + j) % 3 ? '#f8fafc' : '#334155';
        g.fillRect(sx - 3, y + 1.5, 6, 4);
        // 依受訓人數坐滿，座位分散開來
        if (((n * 2 + j) * 7) % (rows * cols * 2) >= away) continue;
        const nap = (n * 5 + j) % 13 === 2 && Math.sin(t * 0.5 + n) > 0.3;
        hqDrawStaff(g, sx, y + 14, {
          ang: nap ? 0.25 : 0,
          sleeve: (n + j) % 4 === 0 ? '#7f1d1d' : '#1e3a5f',
          trim: '#93c5fd',
          t,
          idx: n * 2 + j,
          busy: !nap && Math.sin(t * 0.8 + n + j) > -0.3,
          pose: 'type',
        });
      }
      n++;
    }
  // 助教在走道巡堂
  const py = 64 + ((Math.sin(t * 0.25) + 1) / 2) * (rows - 1) * 27 + 6;
  hqDrawStaff(g, W - 8, py, {
    ang: -Math.PI / 2,
    sleeve: '#1e3a5f',
    trim: '#fbbf24',
    t,
    idx: 30,
    chair: false,
    pose: 'hold',
  });
  // 後門與飲水機
  hqBox(g, 4, H - 8, 22, 6, '#475569', null, 1);
  hqBox(g, W - 18, H - 14, 10, 10, '#cbd5e1', '#64748b', 2);
}

/** 保養廠分頁文字：車位施工中、排隊名單、與局本部的分工說明 */
function tcDepotHTML() {
  const D = depotState();
  let h =
    '<div class="sub">與訓練中心同一廳舍辦公。局本部災害搶救科照舊負責規劃、採購與改裝設計；故障送修、事故大修、大修延役、例行保養與改裝施工都在這裡做，同時只能施工 ' +
    D.bays +
    ' 輛，其餘依送廠先後排隊（排隊中修理時間不會減少）。</div>';
  h += tcDepotExpandHTML(D);
  h += depotAutoHTML();
  h += '<div class="hd mt">施工中（' + D.on.length + ' / ' + D.bays + '）</div>';
  if (!D.on.length) h += '<div class="sub">車位空著。</div>';
  for (const u of D.on)
    h +=
      '<div class="row"><b>' +
      hrEsc(u.cs) +
      '</b><span>' +
      hrEsc(u.oosReason || '') +
      '・進度 ' +
      Math.round(depotProg(u) * 100) +
      '%・約 ' +
      Math.ceil(Math.max(0, u.oosT)) +
      ' 秒</span></div>';
  h += '<div class="hd mt">排隊（' + D.q.length + '）</div>';
  if (!D.q.length) h += '<div class="sub">沒有車在等。</div>';
  D.q.forEach((u, i) => {
    h +=
      '<div class="row"><b>' +
      (i + 1) +
      '. ' +
      hrEsc(u.cs) +
      '</b><span>' +
      hrEsc(u.oosReason || '') +
      '・修理 ' +
      Math.ceil(Math.max(0, u.oosT)) +
      ' 秒</span></div>';
  });
  return h;
}

/** 保養廠擴建卡：目前規模、施工中的工程、下一級的費用／工期／維護費；排隊多時提醒 */
function tcDepotExpandHTML(D) {
  const lv = S.depotLv | 0,
    T = DEPOT_TIERS[lv + 1],
    B = S.depotBuild;
  let h =
    '<div class="trlv"><div class="row" style="padding:0"><b>🏗️ 廠房規模：' +
    DEPOT_TIERS[lv].n +
    '（' +
    D.bays +
    ' 個車位）</b></div>';
  if (B)
    h +=
      '<div class="sub">擴建工程施工中：' +
      DEPOT_TIERS[B.lv].n +
      '，預計第 ' +
      (B.done + 1) +
      ' 天開工前完工（車位增為 ' +
      DEPOT_TIERS[B.lv].bays +
      ' 個）。施工期間照常維修。</div>';
  else if (T)
    h +=
      '<div class="row" style="padding:4px 0 0"><span class="sub">下一級：' +
      T.n +
      '，車位 ' +
      D.bays +
      ' → ' +
      T.bays +
      '・工期 ' +
      T.days +
      ' 天・每日維護 ' +
      fmtMoney(T.upkeep) +
      '</span><button data-depotx="1"' +
      (S.money < T.cost ? ' disabled' : '') +
      '>擴建（' +
      fmtMoney(T.cost) +
      '）</button></div>';
  else h += '<div class="sub">已擴建到最大規模。</div>';
  if (!B && T && D.q.length >= Math.max(2, D.bays - 1))
    h +=
      '<div class="note" style="margin-top:4px">⚠️ 排隊 ' +
      D.q.length +
      ' 輛：車隊變大後送修量跟著增加，考慮擴建廠房。</div>';
  return h + '</div>';
}
