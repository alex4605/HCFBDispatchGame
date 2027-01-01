// 戰術指揮繪製：人物共用基準（統一尺寸、陰影、手臂、軀幹、數位迷彩）與消防／救助／救護人員俯視圖
// 所有人物（消防、救護、警察、民眾）皆以同一個基準半徑 r 繪製：軀幹 r*.78×r*1.15、頭 r*.5，面向 +x
'use strict';
// 全場人物共用尺寸（依格寬縮放；消防小組、警組、民眾、精神急症當事人一律使用）
function tacPR(t) {
  return Math.max(3.6, Math.min(7.2, t * 0.065));
}
// 倒地／擔架上傷患的統一尺寸（地上、擔架搬運、救護車裝載、精神急症個案都用同一個比例）
const tacVicSc = (t) => Math.max(5.5, tacPR(t) * 1.95);
function tacPShadow(g, r, k) {
  k = k || 1;
  g.fillStyle = 'rgba(0,0,0,.32)';
  g.beginPath();
  g.ellipse(r * 0.16, r * 0.22, r * 1.03 * k, r * 1.0 * k, 0, 0, TAU);
  g.fill();
}
/** 手臂（也用來畫彎起的腿）：手肘微微往外彎，外緣有深色邊，跟身體分得開 @param {string} [cuff] 袖口反光條 */
function tacPArm(g, r, x0, y0, x1, y1, sleeve, hand, w, cuff) {
  const wd = Math.max(1.3, r * (w || 0.36)),
    s = y0 < 0 ? -1 : 1,
    dx = x1 - x0,
    dy = y1 - y0,
    // 往身體外側的法線方向彎
    k = (dx * s >= 0 ? 1 : -1) * 0.17,
    cx = (x0 + x1) / 2 - dy * k,
    cy = (y0 + y1) / 2 + dx * k;
  g.lineCap = 'round';
  for (const edge of [true, false]) {
    g.strokeStyle = edge ? 'rgba(0,0,0,.3)' : sleeve;
    g.lineWidth = edge ? wd + r * 0.13 : wd;
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(cx, cy, x1, y1);
    g.stroke();
  }
  g.lineCap = 'butt';
  if (cuff) {
    // 曲線末段（u 約 0.62 到 0.76）
    const q = (/** @type {number} */ u, /** @type {number} */ a, /** @type {number} */ c, /** @type {number} */ b) =>
      (1 - u) * (1 - u) * a + 2 * u * (1 - u) * c + u * u * b;
    g.strokeStyle = cuff;
    g.lineWidth = wd;
    g.beginPath();
    g.moveTo(q(0.62, x0, cx, x1), q(0.62, y0, cy, y1));
    g.lineTo(q(0.76, x0, cx, x1), q(0.76, y0, cy, y1));
    g.stroke();
  }
  if (hand) {
    g.fillStyle = hand;
    g.beginPath();
    g.arc(x1, y1, r * 0.19, 0, TAU);
    g.fill();
  }
}
function tacPTorsoPath(g, r, k) {
  g.beginPath();
  g.ellipse(0, 0, r * 0.78 * (k || 1), r * 1.15 * (k || 1), 0, 0, TAU);
}
function tacPTorso(g, r, col, edge, k) {
  tacPTorsoPath(g, r, k);
  g.fillStyle = col;
  g.fill();
  g.strokeStyle = edge || 'rgba(0,0,0,.35)';
  g.lineWidth = Math.max(0.5, r * 0.1);
  g.stroke();
}
function tacPFeet(g, r, step, col, toe) {
  // 鞋尖往前露出一點，站著不動也看得到
  const s = step * r * 0.5,
    f = r * (toe ? 0.55 : 0.52 * (1 - Math.abs(step)));
  g.fillStyle = col;
  g.beginPath();
  g.ellipse(f + s, -r * 0.46, r * 0.32, r * 0.2, 0, 0, TAU);
  g.ellipse(f - s, r * 0.46, r * 0.32, r * 0.2, 0, 0, TAU);
  g.fill();
  if (toe) {
    g.fillStyle = toe;
    g.beginPath();
    g.ellipse(f + s + r * 0.2, -r * 0.46, r * 0.15, r * 0.19, 0, 0, TAU);
    g.ellipse(f - s + r * 0.2, r * 0.46, r * 0.15, r * 0.19, 0, 0, TAU);
    g.fill();
  }
}
// 手臂姿勢：''（擺臂）、deesc 攤掌、assess 蹲檢、restrain 壓制、carry 搬運、hands 雙手前伸；
// 作業動作（t 為動畫時間）：mask 雙手扶面罩接肺力閥、nozzle 雙手握瞄子、hose 腰側拖水帶、force 揮擊破壞器材、
// tool 持油壓／工具作業、search 單手前探搜索、aid 雙手按壓急救、detect 持偵測器、door 扶門、decon 張臂受洗、radio 手持無線電、dress 整理背架
function tacPArms(g, r, pose, step, sleeve, hand, w, t, cuff) {
  const sw = step ? step * 0.3 : 0,
    A = (x1, y1, s) => tacPArm(g, r, 0, s * r * 0.8, x1, y1, sleeve, hand, w, cuff);
  t = t || 0;
  if (pose === 'deesc') {
    A(r * 1.05, -r * 0.62, -1);
    A(r * 1.05, r * 0.62, 1);
  } else if (pose === 'assess') {
    A(r * 1.25, -r * 0.22, -1);
    A(r * 1.25, r * 0.22, 1);
  } else if (pose === 'restrain') {
    A(r * 1.45, -r * 0.1, -1);
    A(r * 1.45, r * 0.1, 1);
  } else if (pose === 'carry') {
    A(r * 1.2, -r * 0.85, -1);
    A(r * 1.2, r * 0.85, 1);
  } else if (pose === 'hands') {
    A(r * 0.95, -r * 0.4, -1);
    A(r * 0.95, r * 0.4, 1);
  } else if (pose === 'mask') {
    const k = Math.sin(t * 6) * 0.06;
    A(r * (0.62 + k), -r * 0.3, -1);
    A(r * (0.62 - k), r * 0.3, 1);
  } else if (pose === 'nozzle') {
    A(r * 1.25, -r * 0.06, -1);
    A(r * 0.75, r * 0.22, 1);
  } else if (pose === 'hose') {
    A(r * 0.85, -r * 0.1, -1);
    A(r * 0.35, r * 0.75, 1);
  } else if (pose === 'force') {
    const k = Math.max(0, Math.sin(t * 7));
    A(r * (0.75 + k * 0.6), -r * (0.32 - k * 0.22), -1);
    A(r * (0.55 + k * 0.55), r * (0.18 - k * 0.1), 1);
  } else if (pose === 'pry') {
    // Halligan 撬桿：雙手握桿尾，撬動時前後微晃
    const j = Math.sin(t * 5) * r * 0.12;
    A(r * 0.95 + j, -r * 0.12, -1);
    A(r * 0.6 + j, r * 0.16, 1);
  } else if (pose === 'saw' || pose === 'chain') {
    const j = Math.sin(t * 45) * r * 0.04,
      sw2 = pose === 'chain' ? Math.sin(t * 1.3) * r * 0.25 : 0;
    A(r * 1.05 + j, -r * 0.3 + sw2, -1);
    A(r * 0.85 - j, r * 0.3 + sw2, 1);
  } else if (pose === 'pike') {
    // 破壞鉤：向前刺擊再收回
    const k = Math.max(0, Math.sin(t * 4.5));
    A(r * (0.7 + k * 0.6), -r * 0.12, -1);
    A(r * (0.3 + k * 0.5), r * 0.28, 1);
  } else if (pose === 'rake' || pose === 'flap') {
    const k = pose === 'rake' ? Math.sin(t * 3.2) : Math.max(0, Math.sin(t * 5));
    A(r * (1.0 + (pose === 'flap' ? k * 0.4 : 0)), -r * (0.15 + (pose === 'rake' ? k * 0.35 : 0)), -1);
    A(r * 0.55, r * (0.3 + (pose === 'rake' ? k * 0.2 : 0)), 1);
  } else if (pose === 'spread' || pose === 'cutter') {
    A(r * 1.0, -r * 0.34, -1);
    A(r * 1.0, r * 0.34, 1);
  } else if (pose === 'strut') {
    const k = Math.sin(t * 3) * r * 0.25;
    A(r * 1.2, -r * 0.1, -1);
    A(r * 0.9, r * 0.25 + k, 1);
  } else if (pose === 'tool') {
    const j = Math.sin(t * 38) * r * 0.05;
    A(r * 1.15 + j, -r * 0.28, -1);
    A(r * 1.1 - j, r * 0.28, 1);
  } else if (pose === 'search') {
    const k = Math.sin(t * 2.6);
    A(r * 1.25, -r * (0.25 + k * 0.55), -1);
    A(r * 0.45, r * 0.95, 1);
  } else if (pose === 'aid') {
    const k = Math.abs(Math.sin(t * 9)) * 0.16;
    A(r * (1.15 - k), -r * 0.1, -1);
    A(r * (1.15 - k), r * 0.1, 1);
  } else if (pose === 'detect') {
    A(r * 1.15, -r * 0.12, -1);
    A(r * 0.4, r * 0.95, 1);
  } else if (pose === 'door') {
    A(r * 1.3, -r * 0.55, -1);
    A(r * 0.75, r * 0.5, 1);
  } else if (pose === 'decon') {
    const k = Math.sin(t * 3) * 0.15;
    A(r * (0.2 + k), -r * 1.45, -1);
    A(r * (0.2 - k), r * 1.45, 1);
  } else if (pose === 'radio') {
    A(r * 0.55, -r * 0.55, -1);
    A(r * (0.4 - sw), r * 0.98, 1);
  } else if (pose === 'dress') {
    const k = Math.sin(t * 4) * 0.12;
    A(r * (0.3 + k), -r * 0.6, -1);
    A(r * (0.3 - k), r * 0.6, 1);
  } else {
    A(r * (0.56 + sw), -r * 1.02, -1);
    A(r * (0.56 - sw), r * 1.02, 1);
  }
}
// 作業進度標籤（tacTaskProg 的 l）→ 小組成員動作
const TAC_ACT_L = (() => {
  const m = {},
    D = {
      mask: '接肺力閥',
      nozzle:
        '射水滅火 水柱滅火 水霧滅火 泡沫滅火 過渡射水 周界防護 門控冷卻 水霧排煙 掃射天花板 遠距水霧 殘火處理 守線警戒 門控脈衝 滅火器滅火 車頂砲塔',
      force:
        '破門中 破窗排煙 剪鎖開門 破壞入口 破壞門鎖 VEIS破窗 屋頂開孔 剪除鐵窗 開窗排煙 垂直排煙 開防火線 撲打山火',
      tool: '破壞脫困 架設支撐 車輛穩固 止漏作業 中和覆蓋 圍堵作業 關閥搬離 架負壓機 負壓排煙 正壓排煙 關出入口 架設氣墊 架橫渡繩 架設雙節梯 接送水口 水帶搶修 拋繩救援 繩索垂降 抽水排水',
      search: '初期搜索 次級搜索 生命探測 山域探測 屋頂搜索 窗口搜索 VEIS搜索 水面搜救',
      aid: 'RIT急救 RTF救護 現場救護 回溫救護 過去接人 帶到梯邊 帶下雲梯 雲梯救人 VEIS救人',
      detect: '氣體偵測 化災偵檢 爆裂物偵檢 劃設管制區 檢傷標記 集結處分類',
      door: '入口控門 門控守門 關門控煙 敲門確認 通道維持 VEIS隔離',
      decon: '除污中',
      radio: '擴音呼叫 疏導人潮 引導移動',
      dress: '著裝中 停車整裝 充填換瓶 更換氣瓶',
    };
  for (const k in D) for (const l of D[k].split(' ')) m[l] = k;
  return m;
})();
// 依作業細項換器材（成員序號 0、1、其餘）：破門一人撬一人敲、剪鎖用圓盤切割機、破窗用破壞鉤、屋頂開孔用鏈鋸、
// 防火線用耙子、山火用打火拍、車輛脫困一人擴張一人剪斷、架支撐轉棘輪
const TAC_TOOL_L = {
  破門中: ['pry', 'force', 'door'],
  破壞入口: ['pry', 'force', 'door'],
  破壞門鎖: ['pry', 'force', 'door'],
  剪鎖開門: ['saw', 'door'],
  剪除鐵窗: ['saw', 'door'],
  破窗排煙: ['pike', 'door'],
  VEIS破窗: ['pike', 'door'],
  開窗排煙: ['door'],
  屋頂開孔: ['chain', 'pike', 'door'],
  垂直排煙: ['chain', 'pike', 'door'],
  開防火線: ['rake'],
  撲打山火: ['flap'],
  破壞脫困: ['spread', 'cutter', 'hands'],
  架設支撐: ['strut'],
  車輛穩固: ['strut', 'hands'],
};
// 依小組作業與成員序號決定動作：射水時隊長握瞄子、其餘拖水帶；破壞時前兩名揮擊、其餘扶門待命
function tacSqAct(pr, i, moving) {
  const a = pr && pr.l ? pr.a || TAC_ACT_L[pr.l] || '' : '';
  if (!a || (moving && a !== 'mask')) return '';
  if (a === 'nozzle') return i === 0 ? 'nozzle' : 'hose';
  const tl = TAC_TOOL_L[pr.l];
  if (tl) return tl[Math.min(i, tl.length - 1)];
  if (a === 'force') return i < 2 ? 'force' : 'door';
  if (a === 'search') return i % 2 ? 'radio' : 'search';
  return a;
}
// 作業動作的手持器材／特效（畫在頭部之後，面向 +x）
/** @param {number} [gl] 器材等級（見 tacGearLv） */
function tacPProp(g, r, act, t, gl) {
  if (!act) return;
  t = t || 0;
  const lw = (v) => Math.max(0.5, r * v);
  if (act === 'mask') {
    // 接上肺力閥：面罩前方藍色密合閃光＋第一口吸氣的氣流
    const pu = 0.5 + 0.5 * Math.sin(t * 12);
    g.strokeStyle = 'rgba(56,189,248,' + (0.4 + 0.5 * pu).toFixed(2) + ')';
    g.lineWidth = lw(0.12);
    g.beginPath();
    g.arc(r * 0.6, 0, r * (0.3 + pu * 0.12), 0, TAU);
    g.stroke();
    g.fillStyle = 'rgba(226,232,240,.55)';
    for (let k = 0; k < 3; k++) {
      const u = (t * 1.6 + k / 3) % 1;
      g.beginPath();
      g.arc(r * (0.9 + u * 0.9), (k - 1) * r * 0.35 * u, r * (0.1 + u * 0.18), 0, TAU);
      g.fill();
    }
  } else if (act === 'nozzle') {
    g.strokeStyle = '#7f1d1d';
    g.lineWidth = lw(0.26);
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(r * 0.85, r * 0.2);
    g.quadraticCurveTo(-r * 0.2, r * 0.7, -r * 1.5, r * 0.55);
    g.stroke();
    g.fillStyle = '#b45309';
    scRR(g, r * 0.85, -r * 0.14, r * 0.7, r * 0.28, r * 0.08);
    g.fill();
    g.fillStyle = '#111827';
    g.fillRect(r * 1.5, -r * 0.1, r * 0.2, r * 0.2); // 瞄子＋水量環
    g.lineCap = 'butt';
  } else if (act === 'hose') {
    g.strokeStyle = '#7f1d1d';
    g.lineWidth = lw(0.26);
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(r * 1.6, -r * 0.15);
    g.quadraticCurveTo(r * 0.6, -r * 0.1, r * 0.35, r * 0.75);
    g.quadraticCurveTo(0, r * 1.0, -r * 1.5, r * 0.9);
    g.stroke();
    g.lineCap = 'butt';
  } else if (act === 'force') {
    // 破壞器材（Halligan／斧頭）隨揮擊前後擺動，撞擊瞬間火花
    const k = Math.max(0, Math.sin(t * 7)),
      x = r * (0.6 + k * 0.6);
    g.save();
    g.translate(x, 0);
    g.rotate(-0.5 + k * 0.5);
    g.strokeStyle = '#4b5563';
    g.lineWidth = lw(0.2);
    g.beginPath();
    g.moveTo(-r * 0.3, 0);
    g.lineTo(r * 1.1, 0);
    g.stroke();
    g.fillStyle = '#1f2937';
    g.fillRect(r * 1.0, -r * 0.3, r * 0.16, r * 0.6);
    g.restore();
    if (k > 0.92) {
      g.fillStyle = '#fde047';
      for (let i = 0; i < 4; i++) {
        const an = i * 1.6 + t;
        g.beginPath();
        g.arc(r * 1.95 + Math.cos(an) * r * 0.3, Math.sin(an) * r * 0.3, r * 0.08, 0, TAU);
        g.fill();
      }
    }
  } else if (act === 'pry') {
    // Halligan 撬桿：叉頭卡進門縫，撬動時門縫冒出木屑
    const j = Math.sin(t * 5) * r * 0.12;
    g.save();
    g.translate(r * 0.5 + j, 0);
    g.rotate(0.12 * Math.sin(t * 5));
    g.strokeStyle = '#6b7280';
    g.lineWidth = lw(0.18);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(r * 1.5, 0);
    g.stroke();
    g.strokeStyle = '#374151';
    g.lineWidth = lw(0.12);
    g.beginPath();
    g.moveTo(r * 1.5, 0);
    g.lineTo(r * 1.8, -r * 0.14);
    g.moveTo(r * 1.5, 0);
    g.lineTo(r * 1.8, r * 0.14);
    g.moveTo(0, 0);
    g.lineTo(-r * 0.1, -r * 0.3);
    g.stroke();
    g.restore();
    if (Math.sin(t * 5) > 0.85) {
      g.fillStyle = '#a16207';
      for (let i = 0; i < 3; i++) g.fillRect(r * (2.3 + i * 0.2), (i - 1) * r * 0.3, r * 0.12, r * 0.12);
    }
  } else if (act === 'saw') {
    // 圓盤切割機：橘色機身＋旋轉鋸片＋往後噴的火花束
    const j = Math.sin(t * 45) * r * 0.04;
    g.fillStyle = '#ea580c';
    scRR(g, r * 0.75 + j, -r * 0.3, r * 0.75, r * 0.6, r * 0.12);
    g.fill();
    const cx = r * 1.85 + j;
    g.fillStyle = '#9ca3af';
    g.beginPath();
    g.arc(cx, 0, r * 0.5, 0, TAU);
    g.fill();
    g.strokeStyle = '#4b5563';
    g.lineWidth = lw(0.06);
    g.beginPath();
    for (let k = 0; k < 4; k++) {
      const an = t * 40 + (k * Math.PI) / 2;
      g.moveTo(cx, 0);
      g.lineTo(cx + Math.cos(an) * r * 0.48, Math.sin(an) * r * 0.48);
    }
    g.stroke();
    for (let k = 0; k < 9; k++) {
      const u = (t * 3.4 + k / 9) % 1,
        sp = ((k * 37) % 9) / 9 - 0.5;
      g.fillStyle = u < 0.5 ? '#fde047' : '#f97316';
      g.globalAlpha = 1 - u;
      g.fillRect(cx + r * 0.4 + u * r * 1.6, r * 0.25 + u * r * (1.2 + sp * 1.6), r * 0.1, r * 0.1);
    }
    g.globalAlpha = 1;
  } else if (act === 'pike') {
    // 破壞鉤：長桿往前刺，刺到底時玻璃碎片四散
    const k = Math.max(0, Math.sin(t * 4.5)),
      x1 = r * (1.6 + k * 1.3);
    g.strokeStyle = '#a16207';
    g.lineWidth = lw(0.14);
    g.beginPath();
    g.moveTo(-r * 0.6, r * 0.12);
    g.lineTo(x1, -r * 0.02);
    g.stroke();
    g.strokeStyle = '#374151';
    g.lineWidth = lw(0.12);
    g.beginPath();
    g.moveTo(x1, -r * 0.02);
    g.lineTo(x1 + r * 0.35, -r * 0.02);
    g.moveTo(x1 + r * 0.2, -r * 0.02);
    g.lineTo(x1 + r * 0.05, -r * 0.3);
    g.stroke();
    if (k > 0.8) {
      g.fillStyle = 'rgba(186,230,253,.85)';
      for (let i = 0; i < 5; i++) {
        const an = i * 1.25 + Math.floor(t * 4.5);
        g.beginPath();
        g.moveTo(x1 + r * 0.4 + Math.cos(an) * r * 0.6, Math.sin(an) * r * 0.6);
        g.lineTo(x1 + r * 0.55 + Math.cos(an) * r * 0.8, Math.sin(an) * r * 0.8 + r * 0.1);
        g.lineTo(x1 + r * 0.35 + Math.cos(an) * r * 0.8, Math.sin(an) * r * 0.8 - r * 0.1);
        g.fill();
      }
    }
  } else if (act === 'chain') {
    // 鏈鋸：機身＋導板，鏈條流動；左右緩掃切出開口、木屑與煙往旁邊噴
    const sw2 = Math.sin(t * 1.3) * r * 0.25;
    g.save();
    g.translate(0, sw2);
    g.fillStyle = '#f97316';
    scRR(g, r * 0.7, -r * 0.32, r * 0.7, r * 0.64, r * 0.12);
    g.fill();
    g.fillStyle = '#9ca3af';
    scRR(g, r * 1.4, -r * 0.12, r * 1.3, r * 0.24, r * 0.12);
    g.fill();
    g.strokeStyle = '#111827';
    g.lineWidth = lw(0.06);
    g.setLineDash([r * 0.12, r * 0.12]);
    g.lineDashOffset = -t * 20;
    g.beginPath();
    g.moveTo(r * 1.4, -r * 0.12);
    g.lineTo(r * 2.7, -r * 0.12);
    g.moveTo(r * 2.7, r * 0.12);
    g.lineTo(r * 1.4, r * 0.12);
    g.stroke();
    g.setLineDash([]);
    for (let k = 0; k < 7; k++) {
      const u = (t * 2.6 + k / 7) % 1;
      g.fillStyle = k % 3 ? '#a16207' : 'rgba(148,163,184,.7)';
      g.globalAlpha = 1 - u;
      g.fillRect(r * 2.4 - u * r * 0.6, r * 0.2 + u * r * 1.4 + (k % 2) * r * 0.2, r * 0.12, r * 0.12);
    }
    g.globalAlpha = 1;
    g.restore();
  } else if (act === 'rake' || act === 'flap') {
    // 耙子（左右刮除可燃物、揚塵）／打火拍（上下拍打、火星飛散）
    const k = act === 'rake' ? Math.sin(t * 3.2) : Math.max(0, Math.sin(t * 5));
    g.save();
    g.translate(r * 0.4, 0);
    g.rotate(act === 'rake' ? -k * 0.35 : -0.25 + k * 0.25);
    g.strokeStyle = '#92400e';
    g.lineWidth = lw(0.13);
    g.beginPath();
    g.moveTo(-r * 0.4, 0);
    g.lineTo(r * 2.2, 0);
    g.stroke();
    if (act === 'rake') {
      g.strokeStyle = '#6b7280';
      g.lineWidth = lw(0.1);
      g.beginPath();
      g.moveTo(r * 2.2, -r * 0.45);
      g.lineTo(r * 2.2, r * 0.45);
      for (let i = -2; i <= 2; i++) {
        g.moveTo(r * 2.2, i * r * 0.2);
        g.lineTo(r * 2.45, i * r * 0.2);
      }
      g.stroke();
    } else {
      g.fillStyle = '#1f2937';
      scRR(g, r * 2.1, -r * 0.35, r * 0.6, r * 0.7, r * 0.08);
      g.fill();
    }
    g.restore();
    for (let i = 0; i < 5; i++) {
      const u = (t * 1.8 + i / 5) % 1;
      g.fillStyle =
        act === 'rake' ? 'rgba(161,98,7,' + (0.5 * (1 - u)).toFixed(2) + ')' : i % 2 ? '#fb923c' : '#fde047';
      if (act === 'flap') g.globalAlpha = 1 - u;
      g.beginPath();
      g.arc(
        r * (2.5 + u * 0.8),
        (i - 2) * r * 0.25 - u * r * 0.4,
        r * (act === 'rake' ? 0.22 + u * 0.3 : 0.07),
        0,
        TAU,
      );
      g.fill();
      g.globalAlpha = 1;
    }
  } else if (act === 'spread' || act === 'cutter') {
    // 油壓擴張器（雙尖頭一張一合撐開車門）／油壓剪斷器（彎刀咬合剪斷 A 柱）
    const op =
      act === 'spread' ? 0.12 + 0.38 * (0.5 + 0.5 * Math.sin(t * 1.6)) : 0.05 + 0.4 * Math.max(0, Math.sin(t * 2.2));
    g.fillStyle = act === 'spread' ? '#facc15' : '#ef4444';
    scRR(g, r * 0.8, -r * 0.3, r * 0.75, r * 0.6, r * 0.1);
    g.fill();
    g.strokeStyle = '#1f2937';
    g.lineWidth = lw(0.07);
    g.stroke();
    g.fillStyle = '#4b5563';
    for (const sd of [-1, 1]) {
      g.save();
      g.translate(r * 1.55, sd * r * 0.06);
      g.rotate(sd * op);
      g.beginPath();
      if (act === 'spread') {
        g.moveTo(0, -r * 0.08);
        g.lineTo(r * 1.0, 0);
        g.lineTo(0, r * 0.08);
      } else {
        g.moveTo(0, -r * 0.06);
        g.quadraticCurveTo(r * 0.6, sd * r * 0.25, r * 0.75, 0);
        g.lineTo(0, r * 0.06);
      }
      g.fill();
      g.restore();
    }
    if (gl !== undefined) tacPJawsPow(g, r, t, gl);
    else {
      g.strokeStyle = '#111827';
      g.lineWidth = lw(0.1);
      g.beginPath();
      g.moveTo(r * 0.8, r * 0.2);
      g.quadraticCurveTo(r * 0.1, r * 1.1, -r * 1.3, r * 1.0);
      g.stroke();
    }
    // 擴張時鈑金變形的應力線／剪斷瞬間碎屑
    if (act === 'spread') {
      g.strokeStyle = 'rgba(226,232,240,' + (op * 1.2).toFixed(2) + ')';
      g.lineWidth = lw(0.06);
      g.beginPath();
      g.arc(r * 2.6, 0, r * (0.3 + op), -0.8, 0.8);
      g.stroke();
    } else if (op > 0.4) {
      g.fillStyle = '#e5e7eb';
      for (let i = 0; i < 3; i++) g.fillRect(r * (2.4 + i * 0.15), (i - 1) * r * 0.35, r * 0.1, r * 0.1);
    }
  } else if (act === 'strut') {
    // 支撐桿：伸縮桿頂住車體／結構，另一手轉棘輪鎖緊
    g.fillStyle = '#9ca3af';
    scRR(g, r * 0.9, -r * 0.14, r * 1.7, r * 0.28, r * 0.1);
    g.fill();
    g.fillStyle = '#ef4444';
    g.fillRect(r * 1.7, -r * 0.17, r * 0.12, r * 0.34);
    g.fillStyle = '#374151';
    g.fillRect(r * 2.55, -r * 0.3, r * 0.15, r * 0.6);
    const an = t * 3;
    g.strokeStyle = '#1f2937';
    g.lineWidth = lw(0.1);
    g.beginPath();
    g.moveTo(r * 1.3, 0);
    g.lineTo(r * 1.3 + Math.cos(an) * r * 0.4, Math.sin(an) * r * 0.4);
    g.stroke();
  } else if (act === 'tool') {
    const j = Math.sin(t * 38) * r * 0.05;
    g.fillStyle = '#facc15';
    scRR(g, r * 1.05 + j, -r * 0.32, r * 0.6, r * 0.64, r * 0.1);
    g.fill();
    g.strokeStyle = '#1f2937';
    g.lineWidth = lw(0.08);
    g.stroke();
    g.strokeStyle = '#9ca3af';
    g.lineWidth = lw(0.12);
    g.beginPath();
    g.moveTo(r * 1.65 + j, -r * 0.2);
    g.lineTo(r * 2.05 + j, -r * 0.32);
    g.moveTo(r * 1.65 + j, r * 0.2);
    g.lineTo(r * 2.05 + j, r * 0.32);
    g.stroke();
    g.strokeStyle = '#111827';
    g.lineWidth = lw(0.1);
    g.beginPath();
    g.moveTo(r * 1.05, r * 0.2);
    g.quadraticCurveTo(r * 0.2, r * 1.1, -r * 1.3, r * 1.0);
    g.stroke();
  } // 油壓管
  else if (act === 'search') {
    tacPTic(g, r, t, gl === undefined ? 1 : gl);
  } else if (act === 'aid') {
    // 胸外按壓節奏：綠色脈動環
    const k = Math.abs(Math.sin(t * 9));
    g.strokeStyle = 'rgba(34,197,94,' + (0.3 + 0.5 * k).toFixed(2) + ')';
    g.lineWidth = lw(0.1);
    g.beginPath();
    g.arc(r * 1.3, 0, r * (0.25 + k * 0.25), 0, TAU);
    g.stroke();
  } else if (act === 'detect' && gl !== undefined) tacPSpec(g, r, t, gl);
  else if (act === 'detect') {
    g.fillStyle = '#1f2937';
    scRR(g, r * 1.05, -r * 0.32, r * 0.46, r * 0.4, r * 0.08);
    g.fill();
    g.strokeStyle = '#facc15';
    g.lineWidth = lw(0.06);
    g.stroke();
    g.fillStyle = Math.floor(t * 4) % 2 ? '#ef4444' : '#22c55e';
    g.beginPath();
    g.arc(r * 1.4, -r * 0.12, r * 0.08, 0, TAU);
    g.fill();
    g.strokeStyle = '#94a3b8';
    g.lineWidth = lw(0.06);
    g.beginPath();
    g.moveTo(r * 1.5, -r * 0.2);
    g.lineTo(r * 1.8, -r * 0.4);
    g.stroke();
  } // 採樣探棒
  else if (act === 'radio') {
    g.fillStyle = '#0b0f17';
    scRR(g, r * 0.45, -r * 0.72, r * 0.22, r * 0.32, r * 0.05);
    g.fill();
    g.strokeStyle = '#0b0f17';
    g.lineWidth = lw(0.06);
    g.beginPath();
    g.moveTo(r * 0.56, -r * 0.72);
    g.lineTo(r * 0.56, -r * 1.0);
    g.stroke();
    if (Math.floor(t * 3) % 3 === 0) {
      g.strokeStyle = 'rgba(125,211,252,.7)';
      g.lineWidth = lw(0.06);
      g.beginPath();
      g.arc(r * 0.56, -r * 1.0, r * 0.25, -2.2, -0.9);
      g.stroke();
    }
  } else if (act === 'decon') {
    // 除污噴淋水霧
    g.fillStyle = 'rgba(125,211,252,.4)';
    for (let k = 0; k < 6; k++) {
      const u = (t * 2 + k / 6) % 1,
        an = k * 1.05;
      g.beginPath();
      g.arc(Math.cos(an) * r * (0.4 + u), Math.sin(an) * r * (0.4 + u), r * (0.1 + u * 0.12), 0, TAU);
      g.fill();
    }
  }
}
