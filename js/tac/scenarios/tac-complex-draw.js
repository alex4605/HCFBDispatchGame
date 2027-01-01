// 擴充成熟機制場景的側欄狀態、懸停資訊與畫面繪製（任務與戰術 AI 見 tac-complex-run.js）
'use strict';

// ===== 側欄狀態區塊 & 懸停資訊 =====
function tacComplexHTML(inc, B) {
  if (B.water && B.water.mode === 'flood') {
    const lv = Math.round((B.water.floodLv || 0) * 100);
    const drainQs = B.sq.filter((q) => q.task === 'drain' && !q.down);
    const bestM = drainQs.length
      ? Math.max(...drainQs.map((q) => tacFloodDrainMult(inc, q)))
      : tacFloodDrainMult(inc, null);
    let h =
      '<div class="tac-box" style="border-color:#0284c7"><div class="tac-bh" style="color:#7dd3fc">🌊 積水抽水態勢</div>';
    h +=
      '<div class="sub">地下道積水深度：<b style="color:' +
      (lv > 25 ? '#fbbf24' : '#86efac') +
      '">' +
      lv +
      '%</b>' +
      (lv <= 25 ? '（已達人員可涉水救援深度）' : '（水位過深，須先抽水）') +
      '</div>';
    if (B.pwOn) h += '<div class="sub" style="color:#fca5a5">⚡ 配電箱帶電中（抽水暫停，請通知電力公司斷電）</div>';
    else if (drainQs.length)
      h +=
        '<div class="sub" style="color:#86efac">🌀 抽水幫浦運轉中（' +
        drainQs.length +
        ' 組' +
        (bestM > 1.05 ? ' · 排量 ×' + bestM.toFixed(2) : '') +
        '）</div>';
    h += '</div>';
    return h;
  }
  if (B.eod) {
    const E = B.eod,
      cLeft = B.cells.filter((x) => (x.crowd || 0) > 0.3).length;
    let h =
      '<div class="tac-box" style="border-color:' +
      (E.disarmed ? '#2e7d57' : '#d97706') +
      '"><div class="tac-bh" style="color:' +
      (E.disarmed ? '#86efac' : '#fcd34d') +
      '">💣 爆裂物／防爆查處</div>';
    h += portraitEodHTML(inc, B, { compact: 1 });
    h +=
      '<div class="sub">管制警戒：' +
      (B.zone ? '<b style="color:#86efac">已封鎖</b>' : '<b style="color:#fbbf24">未劃設</b>') +
      '｜圍觀未清：<b>' +
      cLeft +
      '</b> 區</div>';
    h +=
      '<div class="sub">遠距偵檢：' +
      (E.found ? '<b style="color:#86efac">已完成</b>' : '<b style="color:#fbbf24">待機器人／化災組偵檢</b>') +
      '</div>';
    if (E.found)
      h +=
        '<div class="sub" style="color:' +
        (E.disarmed ? '#86efac' : '#93c5fd') +
        '">防爆拆解：<b>' +
        (E.disarmed ? '已完成安全排除' : Math.round(E.disarm * 100) + '%') +
        '</b></div>';
    h += '</div>';
    return h;
  }
  if (B.sar) {
    const hid = B.cells.reduce((a, x) => a + (x.hid || 0), 0),
      vis = B.cells.reduce((a, x) => a + (x.vic || 0), 0);
    let h =
      '<div class="tac-box" style="border-color:#2f855a"><div class="tac-bh" style="color:#86efac">⛰️ 山域搜救態勢</div>';
    h +=
      '<div class="sub">氣溫：<b>' +
      B.sar.temp +
      '°C</b>｜已定位待救：<b>' +
      vis +
      '</b> 名｜未定位失聯：<b>' +
      hid +
      '</b> 名</div>';
    if (B.sar.droneBonus) h += '<div class="sub" style="color:#7dd3fc">🛸 無人機熱顯像空拍已標記疑似熱源</div>';
    h += '</div>';
    return h;
  }
  if (B.bess) {
    let h =
      '<div class="tac-box" style="border-color:#dc2626"><div class="tac-bh" style="color:#fca5a5">🔋 儲能鋰電池熱失控</div>';
    h +=
      '<div class="sub">高壓電源：' +
      (B.pwOn
        ? '<b style="color:#fbbf24">帶電中（限遠距射水／機器人）</b>'
        : '<b style="color:#86efac">電力公司已斷電</b>') +
      '</div>';
    h += '<div class="sub" style="color:#cbd5e1">鋰電池櫃極易復燃，請持續大水量降溫並防範鄰櫃延燒。</div></div>';
    return h;
  }
  return '';
}

/** @param {TacticalState} B @param {Cell} x */
function tacComplexRows(B, x) {
  const out = /** @type {[string, string][]} */ ([]);
  if (B.eod && x.c === B.eod.c) {
    out.push([
      '可疑包裹　' +
        (B.eod.disarmed
          ? '✓ 防爆小組已安全拆解'
          : B.eod.found
            ? '💣 已偵檢確認・防爆拆解 ' + Math.round(B.eod.disarm * 100) + '%'
            : '⚠ 待機器人／化災組偵檢'),
      B.eod.disarmed ? '#86efac' : '#fbbf24',
    ]);
  }
  if (B.water && B.water.mode === 'flood' && B.L.N[x.c] && B.L.N[x.c].flood) {
    const lv = Math.round((B.water.floodLv || 0) * 100);
    out.push([
      '積水深度　' + lv + '%' + (lv <= 25 ? '（人員可涉水進入）' : '（水位過深・須先抽水）'),
      lv <= 25 ? '#86efac' : '#38bdf8',
    ]);
  }
  if (x.hypo && x.vic > 0) out.push(['⚠ 登山失溫　體溫持續流失，請立即「醫療處置」復溫', '#7dd3fc']);
  if (B.L.N[x.c] && B.L.N[x.c].kind === 'bess')
    out.push(['🔋 儲能鋰電池櫃　熱失控高復燃風險' + (B.pwOn ? '・⚡帶電' : ''), '#fca5a5']);
  return out;
}

// ===== 2D 畫面繪製 =====
function tacComplexDraw(g, G, B, n, x, r, k, dark) {
  if (k === 'eodbox') {
    g.fillStyle = dark ? '#181816' : '#33363b';
    g.fillRect(r[0], r[1], r[2], r[3]);
    const cx = r[0] + r[2] / 2,
      cy = r[1] + r[3] / 2;
    g.strokeStyle = B.eod && B.eod.disarmed ? '#4ade80' : 'rgba(251,191,36,.85)';
    g.lineWidth = 2;
    g.setLineDash([5, 4]);
    g.beginPath();
    g.arc(cx, cy, Math.min(r[2], r[3]) * 0.34, 0, TAU);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#92400e';
    g.fillRect(cx - 8, cy - 6, 16, 12);
    g.strokeStyle = '#facc15';
    g.lineWidth = 1.2;
    g.strokeRect(cx - 8, cy - 6, 16, 12);
    g.fillStyle = B.eod && B.eod.disarmed ? '#86efac' : '#fde047';
    g.font = '600 9px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    g.fillText(B.eod && B.eod.disarmed ? '已拆解' : '💣 可疑包裹', cx, r[1] + r[3] - 3);
    return true;
  }
  if (/^(trail|woods|ravine|cliff|hut|ridge)$/.test(k)) {
    const cm = {
      trail: '#4a4638',
      woods: '#1f3a26',
      ravine: '#1b313a',
      cliff: '#4a423c',
      hut: '#5c4938',
      ridge: '#354038',
    };
    g.fillStyle = dark ? '#141916' : cm[k];
    g.fillRect(r[0], r[1], r[2], r[3]);
    if (k === 'trail') {
      g.strokeStyle = 'rgba(214,199,165,.45)';
      g.lineWidth = 3;
      g.setLineDash([7, 5]);
      g.beginPath();
      g.moveTo(r[0] + r[2] / 2, r[1] + 3);
      g.lineTo(r[0] + r[2] / 2, r[1] + r[3] - 3);
      g.stroke();
      g.setLineDash([]);
    } else if (k === 'woods') {
      g.fillStyle = 'rgba(34,90,48,.65)';
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        g.arc(
          r[0] + r[2] * (0.18 + ((i * 37) % 64) / 100),
          r[1] + r[3] * (0.22 + ((i * 53) % 58) / 100),
          Math.min(r[2], r[3]) * 0.12,
          0,
          TAU,
        );
        g.fill();
      }
    } else if (k === 'cliff') {
      g.strokeStyle = 'rgba(209,213,219,.45)';
      g.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        const yy = r[1] + r[3] * (0.25 + i * 0.25);
        g.beginPath();
        g.moveTo(r[0] + 6, yy);
        g.lineTo(r[0] + r[2] - 6, yy + 4);
        g.stroke();
      }
    } else if (k === 'hut') {
      g.fillStyle = '#8b5a2b';
      g.fillRect(r[0] + r[2] * 0.25, r[1] + r[3] * 0.28, r[2] * 0.5, r[3] * 0.44);
      g.strokeStyle = '#e2c091';
      g.lineWidth = 1.5;
      g.strokeRect(r[0] + r[2] * 0.25, r[1] + r[3] * 0.28, r[2] * 0.5, r[3] * 0.44);
    } else if (k === 'ravine') {
      g.strokeStyle = 'rgba(125,211,252,.35)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(r[0] + 4, r[1] + r[3] * 0.5);
      g.quadraticCurveTo(r[0] + r[2] / 2, r[1] + r[3] * 0.3, r[0] + r[2] - 4, r[1] + r[3] * 0.55);
      g.stroke();
    }
    return true;
  }
  if (k === 'stall' || k === 'stallr') {
    g.fillStyle = dark ? '#1c1816' : k === 'stallr' ? '#4a2822' : '#38332c';
    g.fillRect(r[0] + 2, r[1] + 2, r[2] - 4, r[3] - 4);
    const cols = ['#c2410c', '#1d4ed8', '#15803d', '#b45309'];
    g.fillStyle = dark ? '#26201c' : cols[n.c % cols.length];
    g.fillRect(r[0] + 5, r[1] + 5, r[2] - 10, Math.max(8, r[3] * 0.28));
    g.strokeStyle = 'rgba(255,255,255,.18)';
    g.lineWidth = 1;
    g.strokeRect(r[0] + 4, r[1] + 4, r[2] - 8, r[3] - 8);
    return true;
  }
  if (k === 'bess') {
    g.fillStyle = dark ? '#181a1e' : '#334155';
    g.fillRect(r[0] + 3, r[1] + 4, r[2] - 6, r[3] - 8);
    g.strokeStyle = x.h > 0.05 ? '#f97316' : '#38bdf8';
    g.lineWidth = 1.8;
    g.strokeRect(r[0] + 3, r[1] + 4, r[2] - 6, r[3] - 8);
    g.fillStyle = x.h > 0.05 ? '#fb923c' : '#7dd3fc';
    g.font = '700 9px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('⚡BESS', r[0] + r[2] / 2, r[1] + r[3] / 2);
    return true;
  }
  return false;
}

// 刑事局防爆小組：防爆衣技術員蹲在包裹旁作業，另一名隊員操作水砲破壞器
function tacEodTeam(g, p, pr, t) {
  const r = 5.2,
    inP = Math.min(1, pr / 0.15),
    tx = p[0] - 34 + 22 * inP,
    ty = p[1] + 4;
  g.save();
  // 水砲破壞器（三腳架＋砲管指向包裹）
  g.strokeStyle = '#334155';
  g.lineWidth = 1.4;
  g.beginPath();
  for (const a of [0.6, 2.6, 4.6]) {
    g.moveTo(p[0] + 20, p[1] - 14);
    g.lineTo(p[0] + 20 + Math.cos(a) * 6, p[1] - 14 + Math.sin(a) * 6);
  }
  g.stroke();
  g.strokeStyle = '#0f172a';
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(p[0] + 20, p[1] - 14);
  g.lineTo(p[0] + 8, p[1] - 5);
  g.stroke();
  // 防爆衣技術員（橄欖綠厚重防爆衣＋護頸頭盔與面罩）
  g.translate(tx, ty);
  g.rotate(-0.25);
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.beginPath();
  g.ellipse(1, 1.5, r * 1.3, r * 1.15, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#4d5a34';
  g.beginPath();
  g.ellipse(0, 0, r * 1.15, r * 1.3, 0, 0, TAU);
  g.fill();
  g.strokeStyle = '#2b3320';
  g.lineWidth = 0.8;
  g.stroke();
  g.fillStyle = '#2b3320';
  g.fillRect(-r * 0.9, -r * 0.2, r * 1.8, r * 0.4);
  g.fillStyle = '#3f4a2a';
  g.beginPath();
  g.arc(r * 0.2, 0, r * 0.62, 0, TAU);
  g.fill();
  g.fillStyle = '#93c5fd';
  g.fillRect(r * 0.55, -r * 0.32, r * 0.22, r * 0.64);
  if (inP >= 1) {
    // 手持工具微動（拆解中）
    const w = Math.sin(t * 6) * 0.15;
    g.fillStyle = '#cbd5e1';
    g.fillRect(r * 1.0, -r * 0.5 + w * r, r * 0.6, r * 0.18);
  }
  g.restore();
}
function tacComplexOverlay(g, G, B, vf, t) {
  if (vf !== 0) return;
  if (B.eod && !B.eod.disarmed) {
    const p = G.ctr(B.eod.c),
      pu = (t * 1.4) % 1;
    g.save();
    g.strokeStyle = 'rgba(251,191,36,' + (1 - pu) * 0.85 + ')';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(p[0], p[1], 10 + pu * 18, 0, TAU);
    g.stroke();
    if (B.eod.found && B.eod.pol >= POL_ST.here) {
      tacK9EodTeam(g, p, B.eod.k9 || 0, t);
      tacEodTeam(g, p, B.eod.disarm || 0, t);
    }
    if (B.eod.found) {
      g.fillStyle = 'rgba(15,23,42,.85)';
      g.fillRect(p[0] - 26, p[1] + 12, 52, 8);
      g.fillStyle = '#38bdf8';
      g.fillRect(p[0] - 25, p[1] + 13, 50 * (B.eod.disarm || 0), 6);
    }
    g.restore();
  }
  if (B.water && B.water.mode === 'flood') {
    const lv = B.water.floodLv || 0;
    if (lv > 0.02) {
      for (const n of B.L.N)
        if (n.flood) {
          const r = G.r(n.c);
          g.fillStyle = 'rgba(14,116,144,' + (0.12 + lv * 0.48).toFixed(2) + ')';
          g.fillRect(r[0], r[1], r[2], r[3]);
        }
    }
  }
}

registerTacScenario({
  id: 'complex',
  priority: 70,
  lay: tacComplexLay,
  init: tacComplexInit,
  post: tacComplexPost,
  step: tacComplexStep,
  can: tacComplexCan,
  refuse: tacComplexRefuse,
  order: tacComplexOrder,
  outTask: (inc, B, q, k, dt) => k === 'drain' && tacComplexTask(inc, B, q, k, null, dt),
  task: tacComplexTask,
  ai: tacComplexAI,
  readyDone: tacComplexReadyDone,
  prog: tacComplexProg,
  done: tacComplexDone,
  hints: tacComplexHints,
  civ: tacComplexCiv,
  sideHTML: tacComplexHTML,
  rows: tacComplexRows,
  draw: tacComplexDraw,
  overlay: tacComplexOverlay,
});
