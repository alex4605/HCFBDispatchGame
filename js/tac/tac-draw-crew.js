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
  g.fillStyle = 'rgba(0,0,0,.34)';
  g.beginPath();
  g.ellipse(r * 0.14, r * 0.2, r * 1.0 * (k || 1), r * 0.9 * (k || 1), 0, 0, TAU);
  g.fill();
}
function tacPArm(g, r, x0, y0, x1, y1, sleeve, hand, w) {
  g.lineCap = 'round';
  g.strokeStyle = sleeve;
  g.lineWidth = Math.max(1.3, r * (w || 0.36));
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
  g.lineCap = 'butt';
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
  if (!step) return;
  const s = step * r * 0.5;
  g.fillStyle = col;
  g.beginPath();
  g.ellipse(s, -r * 0.46, r * 0.32, r * 0.2, 0, 0, TAU);
  g.ellipse(-s, r * 0.46, r * 0.32, r * 0.2, 0, 0, TAU);
  g.fill();
  if (toe) {
    g.fillStyle = toe;
    g.beginPath();
    g.arc(s + r * 0.2, -r * 0.46, r * 0.1, 0, TAU);
    g.arc(-s + r * 0.2, r * 0.46, r * 0.1, 0, TAU);
    g.fill();
  }
}
// 手臂姿勢：''（擺臂）、deesc 攤掌、assess 蹲檢、restrain 壓制、carry 搬運、hands 雙手前伸；
// 作業動作（t 為動畫時間）：mask 雙手扶面罩接肺力閥、nozzle 雙手握瞄子、hose 腰側拖水帶、force 揮擊破壞器材、
// tool 持油壓／工具作業、search 單手前探搜索、aid 雙手按壓急救、detect 持偵測器、door 扶門、decon 張臂受洗、radio 手持無線電、dress 整理背架
function tacPArms(g, r, pose, step, sleeve, hand, w, t) {
  const sw = step ? step * 0.3 : 0,
    A = (x1, y1, s) => tacPArm(g, r, 0, s * r * 0.8, x1, y1, sleeve, hand, w);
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
    A(r * (0.4 + sw), -r * 0.98, -1);
    A(r * (0.4 - sw), r * 0.98, 1);
  }
}
// 作業進度標籤（tacTaskProg 的 l）→ 小組成員動作
const TAC_ACT_L = (() => {
  const m = {},
    D = {
      mask: '接肺力閥',
      nozzle:
        '射水滅火 過渡射水 周界防護 門控冷卻 水霧排煙 掃射天花板 遠距水霧 殘火處理 守線警戒 門控脈衝 滅火器滅火 車頂砲塔',
      force:
        '破門中 破窗排煙 剪鎖開門 破壞入口 破壞門鎖 VEIS破窗 屋頂開孔 剪除鐵窗 開窗排煙 垂直排煙 開防火線 撲打山火',
      tool: '破壞脫困 架設支撐 車輛穩固 止漏作業 中和覆蓋 圍堵作業 關閥搬離 架負壓機 負壓排煙 正壓排煙 開關屋頂 架設氣墊 架橫渡繩 架設雙節梯 接送水口 水帶搶修 拋繩救援 繩索垂降 抽水排水',
      search: '初期搜索 次級搜索 生命探測 山域探測 屋頂搜索 窗口搜索 VEIS搜索 水面搜救 屋頂搜救',
      aid: 'RIT急救 RTF救護 現場救護 回溫救護 屋頂救人 雲梯救人 VEIS救人',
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
function tacPProp(g, r, act, t) {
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
    g.strokeStyle = '#111827';
    g.lineWidth = lw(0.1);
    g.beginPath();
    g.moveTo(r * 0.8, r * 0.2);
    g.quadraticCurveTo(r * 0.1, r * 1.1, -r * 1.3, r * 1.0);
    g.stroke();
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
    // 熱顯像儀＋掃描光錐
    const k = Math.sin(t * 2.6),
      hx = r * 1.25,
      hy = -r * (0.25 + k * 0.55);
    const gr = g.createRadialGradient(hx, hy, r * 0.2, hx, hy, r * 4);
    gr.addColorStop(0, 'rgba(253,224,71,.22)');
    gr.addColorStop(1, 'rgba(253,224,71,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(hx, hy);
    g.arc(hx, hy, r * 4, k * 0.5 - 0.35, k * 0.5 + 0.35);
    g.closePath();
    g.fill();
    g.fillStyle = '#f59e0b';
    scRR(g, hx - r * 0.1, hy - r * 0.18, r * 0.42, r * 0.36, r * 0.08);
    g.fill();
    g.fillStyle = '#0f172a';
    g.fillRect(hx + r * 0.22, hy - r * 0.1, r * 0.1, r * 0.2);
  } else if (act === 'aid') {
    // 胸外按壓節奏：綠色脈動環
    const k = Math.abs(Math.sin(t * 9));
    g.strokeStyle = 'rgba(34,197,94,' + (0.3 + 0.5 * k).toFixed(2) + ')';
    g.lineWidth = lw(0.1);
    g.beginPath();
    g.arc(r * 1.3, 0, r * (0.25 + k * 0.25), 0, TAU);
    g.stroke();
  } else if (act === 'detect') {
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
// 數位迷彩（依座標雜湊固定色塊，不閃爍）；須先 clip
function tacPCamo(g, x, y, w, h, cols, cell) {
  for (let i = 0, px = x; px < x + w; px += cell, i++)
    for (let j = 0, py = y; py < y + h; py += cell, j++) {
      const hs = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453,
        f = hs - Math.floor(hs);
      g.fillStyle = cols[Math.floor(f * cols.length)];
      g.fillRect(px, py, cell + 0.2, cell + 0.2);
    }
}
// 在軀幹範圍內繪製（clip 到軀幹橢圓）
function tacPClip(g, r, fn, k) {
  g.save();
  tacPTorsoPath(g, r, k);
  g.clip();
  fn();
  g.restore();
}

// RTF 防彈裝備外罩（iiia 軟式防彈衣／plate 快穿複合板甲）；tab 為角色識別色
function tacPArmor(g, r, kind, tab) {
  if (kind === 'plate') {
    g.fillStyle = '#4b4a3f';
    scRR(g, -r * 0.66, -r * 1.0, r * 1.3, r * 2.0, r * 0.26);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.5)';
    g.lineWidth = Math.max(0.5, r * 0.1);
    g.stroke();
    g.strokeStyle = 'rgba(214,211,190,.45)';
    g.lineWidth = Math.max(0.4, r * 0.07);
    g.strokeRect(-r * 0.5, -r * 0.62, r * 0.5, r * 1.24);
    g.strokeRect(r * 0.06, -r * 0.62, r * 0.42, r * 1.24); // 前後插板
    g.strokeStyle = 'rgba(0,0,0,.35)';
    for (let k = -2; k <= 2; k++) {
      g.beginPath();
      g.moveTo(r * 0.1, k * r * 0.24);
      g.lineTo(r * 0.46, k * r * 0.24);
      g.stroke();
    } // MOLLE
    g.fillStyle = '#dc2626';
    g.fillRect(r * 0.2, -r * 0.84, r * 0.24, r * 0.2); // 止血帶
    g.fillStyle = tab;
    g.fillRect(-r * 0.3, -r * 0.96, r * 0.3, r * 0.16);
    g.fillRect(-r * 0.3, r * 0.8, r * 0.3, r * 0.16);
  } else {
    g.fillStyle = '#1f2633';
    scRR(g, -r * 0.6, -r * 0.94, r * 1.16, r * 1.88, r * 0.32);
    g.fill();
    g.strokeStyle = 'rgba(148,163,184,.55)';
    g.lineWidth = Math.max(0.5, r * 0.09);
    g.stroke();
    g.fillStyle = '#e5e7eb';
    g.fillRect(-r * 0.5, -r * 0.7, r * 0.16, r * 1.4); // 背後反光識別條
    g.fillStyle = tab;
    g.fillRect(-r * 0.22, -r * 0.92, r * 0.26, r * 0.16);
    g.fillRect(-r * 0.22, r * 0.76, r * 0.26, r * 0.16);
  }
}
// 防刺背心（救護裝備線）
function tacPStab(g, r) {
  g.fillStyle = '#0f172a';
  scRR(g, -r * 0.62, -r * 0.92, r * 1.24, r * 1.84, r * 0.28);
  g.fill();
  g.strokeStyle = '#38bdf8';
  g.lineWidth = Math.max(0.8, r * 0.12);
  g.stroke();
  g.fillStyle = '#1e293b';
  scRR(g, -r * 0.46, -r * 0.66, r * 0.92, r * 1.32, r * 0.16);
  g.fill();
  g.fillStyle = '#e2e8f0';
  g.fillRect(-r * 0.16, -r * 0.86, r * 0.22, r * 1.72);
  g.fillStyle = '#38bdf8';
  g.fillRect(-r * 0.48, -r * 0.24, r * 0.16, r * 0.48);
  g.fillRect(r * 0.32, -r * 0.24, r * 0.16, r * 0.48);
}
// 彈道頭盔（RTF 防彈裝備附帶）：深灰盔體＋角色色帶
function tacPBallisticHelmet(g, r, band) {
  g.fillStyle = '#273142';
  g.beginPath();
  g.arc(r * 0.06, 0, r * 0.58, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.5)';
  g.lineWidth = Math.max(0.5, r * 0.1);
  g.stroke();
  g.fillStyle = band;
  g.fillRect(-r * 0.5, -r * 0.08, r * 1.0, r * 0.16);
  g.fillStyle = '#0b0f17';
  g.fillRect(r * 0.42, -r * 0.3, r * 0.16, r * 0.6);
}

// 化災防護衣（A：氣密全身式、B：防濺式＋外背 SCBA、C：連身防護衣＋全面罩濾毒罐）
function tacPHaz(g, r, lv, o) {
  const suit = lv === 'A' ? '#c9d63c' : lv === 'B' ? '#ea7a1e' : '#eef2f6',
    dark = lv === 'A' ? '#8f9c22' : lv === 'B' ? '#a8530f' : '#b6bfcc';
  const glove = lv === 'C' ? '#22c55e' : lv === 'B' ? '#1f2937' : '#14532d';
  tacPFeet(g, r, o.step, lv === 'C' ? '#facc15' : '#111827');
  tacPArms(g, r, o.pose, o.step, suit, glove, lv === 'A' ? 0.46 : 0.4, o.t);
  if (lv === 'A') {
    // 氣密衣把 SCBA 包在衣內：背後明顯隆起
    g.fillStyle = dark;
    g.beginPath();
    g.ellipse(-r * 0.5, 0, r * 0.5, r * 0.72, 0, 0, TAU);
    g.fill();
    tacPTorso(g, r, suit, 'rgba(60,70,10,.6)', 1.1);
    g.strokeStyle = dark;
    g.lineWidth = Math.max(0.5, r * 0.08);
    g.beginPath();
    g.moveTo(-r * 0.8, 0);
    g.lineTo(r * 0.2, 0);
    g.stroke(); // 背部拉鍊縫線
    g.fillStyle = suit;
    g.beginPath();
    g.arc(r * 0.18, 0, r * 0.66, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(60,70,10,.6)';
    g.lineWidth = Math.max(0.5, r * 0.08);
    g.stroke();
    g.fillStyle = 'rgba(30,58,95,.85)';
    g.beginPath();
    g.ellipse(r * 0.5, 0, r * 0.28, r * 0.48, 0, 0, TAU);
    g.fill(); // 大面積面窗
    g.fillStyle = 'rgba(224,242,254,.55)';
    g.beginPath();
    g.ellipse(r * 0.56, -r * 0.18, r * 0.08, r * 0.14, 0, 0, TAU);
    g.fill();
    return;
  }
  if (lv === 'B') {
    g.fillStyle = '#9ca3af';
    scRR(g, -r * 1.08, -r * 0.42, r * 0.52, r * 0.84, r * 0.18);
    g.fill(); // 外背 SCBA
    g.fillStyle = '#4b5563';
    g.fillRect(-r * 0.98, -r * 0.14, r * 0.32, r * 0.28);
  }
  tacPTorso(g, r, suit, 'rgba(0,0,0,.4)');
  tacPClip(g, r, () => {
    g.fillStyle = dark;
    g.fillRect(-r, -r * 0.06, r * 2, r * 0.12);
    g.fillRect(-r * 0.2, -r * 1.2, r * 0.1, r * 2.4);
  }); // 膠條縫線
  if (lv === 'B') {
    g.strokeStyle = '#4b5563';
    g.lineWidth = Math.max(0.6, r * 0.14);
    g.beginPath();
    g.moveTo(-r * 0.6, -r * 0.5);
    g.lineTo(r * 0.3, -r * 0.7);
    g.moveTo(-r * 0.6, r * 0.5);
    g.lineTo(r * 0.3, r * 0.7);
    g.stroke();
  } // 背帶
  // 頭罩＋面罩
  g.fillStyle = suit;
  g.beginPath();
  g.arc(r * 0.1, 0, r * 0.6, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.35)';
  g.lineWidth = Math.max(0.5, r * 0.08);
  g.stroke();
  g.fillStyle = '#1f2937';
  g.beginPath();
  g.ellipse(r * 0.44, 0, r * 0.2, r * 0.34, 0, 0, TAU);
  g.fill();
  if (lv === 'C') {
    g.fillStyle = '#a3a31a';
    g.beginPath();
    g.arc(r * 0.56, -r * 0.3, r * 0.15, 0, TAU);
    g.arc(r * 0.56, r * 0.3, r * 0.15, 0, TAU);
    g.fill();
  } // 雙濾毒罐
  else {
    g.fillStyle = '#64748b';
    g.beginPath();
    g.arc(r * 0.6, 0, r * 0.12, 0, TAU);
    g.fill();
  }
} // 肺力閥

// 消防／救助／救護人員（面向 +x）
// opt：role fire|rescue|ems、lead 小隊長、rookie 菜鳥、haz 防護等級（F/A/B/C）、hiRisk RTF／精神急症高危現場、
//      armor iiia|plate、stab 防刺背心、scba、step、kit、pose、down、
//      emsR 救護分工：als 高級救護技術員（金色肩帶＋ALS 臂章）、vol 鳳凰救護義消（淡藍制服＋淡藍帽）
function tacMan(g, x, y, r, col, a, opt) {
  opt = opt || {};
  const rookie = !!opt.rookie,
    gs = rookie || typeof hqGearStats !== 'function' ? null : hqGearStats();
  const role = opt.role || 'fire',
    haz = opt.haz === 'A' || opt.haz === 'B' || opt.haz === 'C' ? opt.haz : '';
  const armor = opt.hiRisk ? opt.armor || '' : '',
    stab = !!(opt.hiRisk && role === 'ems' && opt.stab);
  const act = opt.act || '',
    pose = act || opt.pose || '',
    step = act ? 0 : opt.step || 0,
    t = opt.t || 0;
  g.save();
  g.translate(x, y);
  g.rotate(a);
  tacPShadow(g, r);
  if (haz) {
    tacPHaz(g, r, haz, { step, pose, t });
    if (armor) tacPArmor(g, r, armor, '#facc15');
    tacPProp(g, r, act, t);
    g.restore();
    return;
  }
  if (role === 'tcert') {
    tacManTcert(g, r, { pose, step, t });
    tacPProp(g, r, act, t);
    g.restore();
    return;
  }
  if (role === 'ems') {
    tacManEms(g, r, gs, { pose, step, t, kit: act ? undefined : opt.kit, armor, stab, rookie, emsR: opt.emsR || '' });
    tacPProp(g, r, act, t);
    g.restore();
    return;
  }
  // ---- 滅火編組（消防衣帽鞋）／救助編組（救助服＋救助盔）／菜鳥（固定訓練裝） ----
  const resc = role === 'rescue' && !rookie,
    lead = !!opt.lead && !rookie;
  const blend = !!(gs && gs.fire.suit === 'blend_drd'),
    gtx = !!(gs && gs.rescue.suit === 'goretex');
  const coat = rookie
    ? '#2b3447'
    : resc
      ? gtx
        ? '#fde047'
        : '#eab308'
      : lead
        ? blend
          ? '#d6a321'
          : '#e6b422'
        : blend
          ? '#1d4ed8'
          : '#1e3a8a';
  const trimA = rookie ? '#cbd5e1' : resc ? '#e5e7eb' : blend ? '#d9f99d' : lead ? '#e5e7eb' : '#facc15',
    trimB = blend || resc ? '#f1f5f9' : '#cbd5e1';
  const hi3 = !!(gs && gs.fire.boots === 'hi3') && !resc;
  tacPFeet(g, r, step, '#14141a', hi3 ? '#f59e0b' : null);
  tacPArms(g, r, pose, step, coat, resc ? '#111827' : '#2a1d14', undefined, t);
  // SCBA 背架（標準鋼瓶／輕量化碳纖瓶）
  const lite = !!(gs && gs.fire.ldv === 'lite_ldv');
  tacPTorso(g, r, coat, 'rgba(0,0,0,.4)');
  tacPClip(g, r, () => {
    if (resc && gtx) {
      g.fillStyle = '#1e3a5f';
      g.fillRect(-r, -r * 1.2, r * 0.6, r * 0.5);
      g.fillRect(-r, r * 0.7, r * 0.6, r * 0.5);
    } // 高爾特深藍肩片
    // 反光條：背後橫向雙條（高視度／混紡為三條）
    g.fillStyle = trimA;
    g.fillRect(-r * 0.52, -r * 1.2, r * 0.13, r * 2.4);
    g.fillStyle = trimB;
    g.fillRect(-r * 0.36, -r * 1.2, r * 0.06, r * 2.4);
    if (blend || resc) {
      g.fillStyle = trimA;
      g.fillRect(r * 0.22, -r * 1.2, r * 0.1, r * 2.4);
    }
    if (rookie) {
      g.fillStyle = '#16a34a';
      g.fillRect(-r * 0.1, -r * 1.2, r * 0.12, r * 2.4);
    }
  }); // 訓練中心綠色識別條
  if (opt.scba) {
    // SCBA 背架：背帶＋背上氣瓶（標準鋼瓶銀色黃環／輕量化碳纖瓶深灰藍環）
    g.strokeStyle = '#1f2937';
    g.lineWidth = Math.max(0.6, r * 0.13);
    g.beginPath();
    g.moveTo(-r * 0.5, -r * 0.62);
    g.lineTo(r * 0.3, -r * 0.72);
    g.moveTo(-r * 0.5, r * 0.62);
    g.lineTo(r * 0.3, r * 0.72);
    g.stroke();
    g.fillStyle = lite ? '#334155' : '#c9d0d8';
    scRR(g, -r * 1.0, -r * 0.36, r * 0.66, r * 0.72, r * 0.3);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.45)';
    g.lineWidth = Math.max(0.5, r * 0.08);
    g.stroke();
    g.fillStyle = lite ? '#38bdf8' : '#facc15';
    g.fillRect(-r * 0.84, -r * 0.36, r * 0.1, r * 0.72);
    g.fillStyle = '#4b5563';
    g.beginPath();
    g.arc(-r * 0.36, 0, r * 0.12, 0, TAU);
    g.fill();
  }
  if (blend && !resc && !rookie) {
    g.fillStyle = '#ef4444';
    g.fillRect(-r * 0.5, -r * 0.2, r * 0.22, r * 0.4);
  } // DRD 拖拉帶把手（後領）
  if (gs && gs.fire.pass === 'tele' && !resc) {
    g.fillStyle = opt.down ? '#ef4444' : '#34d399';
    g.beginPath();
    g.arc(r * 0.18, -r * 0.84, r * 0.17, 0, TAU);
    g.fill();
  } // 遙測救命器
  if (armor) tacPArmor(g, r, armor, resc ? '#facc15' : lead ? '#f8fafc' : '#facc15');
  // 頭部
  if (armor) tacPBallisticHelmet(g, r, resc ? '#facc15' : lead ? '#f8fafc' : '#facc15');
  else if (resc) {
    const rh = gs ? gs.rescue.helmet : 'abs',
      hc = rh === 'kevlar' ? '#1f2937' : rh === 'pchdpe' ? '#f97316' : '#f8fafc';
    g.fillStyle = hc;
    g.beginPath();
    g.arc(r * 0.1, 0, r * 0.52, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.4)';
    g.lineWidth = Math.max(0.5, r * 0.08);
    g.stroke();
    g.strokeStyle = rh === 'kevlar' ? '#475569' : 'rgba(0,0,0,.25)';
    g.lineWidth = Math.max(0.4, r * 0.07); // 頂部通風槽
    g.beginPath();
    g.moveTo(-r * 0.24, -r * 0.16);
    g.lineTo(r * 0.3, -r * 0.16);
    g.moveTo(-r * 0.24, r * 0.16);
    g.lineTo(r * 0.3, r * 0.16);
    g.stroke();
    if (rh === 'kevlar') {
      g.fillStyle = '#fde047';
      g.beginPath();
      g.arc(r * 0.58, -r * 0.2, r * 0.12, 0, TAU);
      g.arc(r * 0.58, r * 0.2, r * 0.12, 0, TAU);
      g.fill();
    } // 雙軌頭燈
    else if (rh === 'pchdpe') {
      g.fillStyle = '#0f172a';
      g.fillRect(r * 0.4, -r * 0.36, r * 0.18, r * 0.72);
    } // 護目鏡
    else {
      g.fillStyle = '#64748b';
      g.fillRect(r * 0.48, -r * 0.12, r * 0.12, r * 0.24);
    }
  } // 頭燈扣
  else {
    // 消防頭盔：盔體＋後簷；小隊長白盔紅脊、隊員黃盔；菜鳥灰白盔綠條
    const hc = rookie ? '#d1d5db' : lead ? '#f8fafc' : col && col !== '#f3c43b' ? col : '#f3c43b';
    g.fillStyle = hc;
    g.beginPath();
    g.ellipse(-r * 0.02, 0, r * 0.56, r * 0.5, 0, 0, TAU);
    g.fill(); // 盔體（含後簷）
    g.strokeStyle = 'rgba(0,0,0,.4)';
    g.lineWidth = Math.max(0.5, r * 0.08);
    g.stroke();
    g.fillStyle = lead ? '#dc2626' : rookie ? '#16a34a' : 'rgba(0,0,0,.18)';
    g.fillRect(-r * 0.54, -r * 0.07, r * 0.92, r * 0.14); // 盔脊
    if (opt.scba) {
      g.fillStyle = '#111827';
      g.beginPath();
      g.ellipse(r * 0.48, 0, r * (lite ? 0.14 : 0.2), r * 0.34, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#64748b';
      g.beginPath();
      g.arc(r * 0.62, 0, r * (lite ? 0.08 : 0.12), 0, TAU);
      g.fill();
    } // 面罩與肺力閥
    else {
      g.fillStyle = 'rgba(15,23,42,.55)';
      g.fillRect(r * 0.4, -r * 0.3, r * 0.18, r * 0.6);
    } // 面罩護目鏡
    if (gs && gs.fire.helmet === 'bone') {
      g.fillStyle = '#38bdf8';
      g.beginPath();
      g.arc(r * 0.04, -r * 0.6, r * 0.14, 0, TAU);
      g.arc(r * 0.04, r * 0.6, r * 0.14, 0, TAU);
      g.fill();
    }
  }
  tacPProp(g, r, act, t);
  g.restore();
}

// 救護人員：只依救護裝備線變化；RTF／精神急症高危現場另顯示防刺背心或防彈衣
function tacManEms(g, r, gs, o) {
  const e = gs ? gs.ems : { helmet: 'cap', vest: 'std', pants: 'cargo', boots: 'steel', stabVest: 0 };
  tacPFeet(g, r, o.step, e.boots === 'comp' ? '#334155' : '#14141a', e.boots === 'comp' ? '#94a3b8' : null);
  // 鳳凰救護義消：制服比正職救護淡一階的藍，背心款式跟著全市救護裝備線變化
  const vol = o.emsR === 'vol',
    vT = e.vest;
  tacPArms(g, r, o.pose, o.step, vol ? '#3d6b9e' : '#1e3a5f', vol ? '#93c5fd' : '#60a5fa', undefined, o.t);
  tacPTorso(g, r, vol ? '#3a5a85' : '#1f2a44', 'rgba(0,0,0,.4)');
  g.fillStyle =
    vT === 'hiviz'
      ? vol
        ? '#d9f99d'
        : '#bef264'
      : vT === 'molle'
        ? vol
          ? '#4a7db3'
          : '#1e3a5f'
        : vol
          ? '#60a5fa'
          : '#2563eb';
  g.beginPath();
  g.ellipse(0, 0, r * 0.68, r * 1.0, 0, 0, TAU);
  g.fill();
  if (e.pants === 'fluid') {
    g.strokeStyle = '#cbd5e1';
    g.lineWidth = Math.max(0.5, r * 0.08);
    g.beginPath();
    g.ellipse(0, 0, r * 0.68, r * 1.0, 0, 0, TAU);
    g.stroke();
  }
  if (vT === 'molle') {
    g.fillStyle = '#a3e635';
    g.fillRect(-r * 0.14, -r * 0.9, r * 0.24, r * 1.8);
    g.fillStyle = '#0f172a';
    g.fillRect(r * 0.18, -r * 0.62, r * 0.26, r * 0.4);
    g.fillRect(r * 0.18, r * 0.22, r * 0.26, r * 0.4);
  } else if (vT === 'hiviz') {
    g.fillStyle = '#f8fafc';
    g.fillRect(-r * 0.1, -r * 0.9, r * 0.18, r * 1.8);
  }
  if (o.emsR === 'als' && !o.armor) {
    // 高級救護技術員：金色肩帶橫過雙肩＋紅色 ALS 臂章
    g.fillStyle = '#fbbf24';
    g.fillRect(r * 0.12, -r * 1.0, r * 0.26, r * 2.0);
    g.fillStyle = '#dc2626';
    g.fillRect(-r * 0.2, -r * 1.12, r * 0.36, r * 0.26);
    g.fillRect(-r * 0.2, r * 0.86, r * 0.36, r * 0.26);
  }
  if (o.armor) tacPArmor(g, r, o.armor, '#ef4444');
  else if (o.stab) tacPStab(g, r);
  else {
    // 背後反光條＋生命之星
    g.fillStyle = 'rgba(226,232,240,.85)';
    g.fillRect(-r * 0.5, -r * 0.88, r * 0.12, r * 1.76);
    g.fillStyle = '#f8fafc';
    g.beginPath();
    g.arc(-r * 0.2, 0, r * 0.3, 0, TAU);
    g.fill();
    g.strokeStyle = '#1d4ed8';
    g.lineWidth = Math.max(0.8, r * 0.12);
    g.beginPath();
    for (let k = 0; k < 3; k++) {
      const an = (k * Math.PI) / 3;
      g.moveTo(-r * 0.2 + Math.cos(an) * r * 0.22, Math.sin(an) * r * 0.22);
      g.lineTo(-r * 0.2 - Math.cos(an) * r * 0.22, -Math.sin(an) * r * 0.22);
    }
    g.stroke();
  }
  // 隨身器材（依組員分工）：0 急救包、1 AED／心電監視器、2 氧氣瓶、3 長背板、4 鏟式擔架（義消）
  const kit = o.kit;
  if (kit === 0) {
    g.fillStyle = '#dc2626';
    scRR(g, -r * 0.35, r * 0.92, r * 0.9, r * 0.5, r * 0.12);
    g.fill();
    g.fillStyle = '#f8fafc';
    g.fillRect(r * 0.02, r * 1.04, r * 0.16, r * 0.26);
    g.fillRect(-r * 0.05, r * 1.11, r * 0.3, r * 0.12);
  } else if (kit === 1) {
    g.fillStyle = '#facc15';
    scRR(g, -r * 0.3, -r * 1.42, r * 0.72, r * 0.52, r * 0.1);
    g.fill();
    g.fillStyle = '#16a34a';
    g.fillRect(-r * 0.15, -r * 1.32, r * 0.42, r * 0.3);
  } else if (kit === 2) {
    g.fillStyle = '#16a34a';
    scRR(g, -r * 1.08, -r * 0.2, r * 0.36, r * 0.9, r * 0.16);
    g.fill();
    g.fillStyle = '#e5e7eb';
    g.fillRect(-r * 1.02, -r * 0.34, r * 0.24, r * 0.16);
  } else if (kit === 3) {
    g.fillStyle = '#f97316';
    scRR(g, -r * 1.15, -r * 0.55, r * 0.3, r * 1.1, r * 0.1);
    g.fill();
  } else if (kit === 4) {
    // 鏟式擔架（Scoop & Run）：兩片可分離的鋁合金骨架
    g.strokeStyle = '#cbd5e1';
    g.lineWidth = Math.max(0.6, r * 0.1);
    g.strokeRect(-r * 1.3, -r * 0.62, r * 0.36, r * 1.24);
    g.beginPath();
    g.moveTo(-r * 1.12, -r * 0.62);
    g.lineTo(-r * 1.12, r * 0.62);
    g.stroke();
    g.fillStyle = '#dc2626';
    g.fillRect(-r * 1.3, -r * 0.7, r * 0.36, r * 0.1);
  }
  // 頭部：彈道頭盔（防彈裝備）／ABS 救護岩盔／救護便帽
  if (o.armor) {
    tacPBallisticHelmet(g, r, '#ef4444');
    return;
  }
  const abs = e.helmet === 'abs',
    hr = r * (abs ? 0.52 : 0.48);
  g.fillStyle = abs ? '#f8fafc' : vol ? '#3b82f6' : '#1e3a8a';
  g.beginPath();
  g.arc(r * 0.08, 0, hr, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(15,23,42,.45)';
  g.lineWidth = Math.max(0.5, r * 0.08);
  g.stroke();
  if (abs) {
    g.fillStyle = '#38bdf8';
    g.beginPath();
    g.arc(r * 0.5, 0, r * 0.12, 0, TAU);
    g.fill();
  } else {
    g.fillStyle = vol ? '#1d4ed8' : '#172554';
    g.beginPath();
    g.ellipse(r * 0.5, 0, r * 0.16, r * 0.36, 0, 0, TAU);
    g.fill();
  } // 便帽帽簷
  g.fillStyle = '#dc2626';
  g.fillRect(r * 0.0, -r * 0.06, r * 0.2, r * 0.12);
  g.fillRect(r * 0.04, -r * 0.16, r * 0.12, r * 0.32);
}

// T-CERT 社區防災士（便服袖＋高視度橘色反光背心＋白色輕搜救頭盔橘帶頭燈，無 SCBA）
function tacManTcert(g, r, o) {
  tacPFeet(g, r, o.step, '#1f2937');
  tacPArms(g, r, o.pose, o.step, '#334155', '#e8c6ad', 0.34, o.t);
  // 軀幹：便服底＋高視度橘色 T-CERT 背心＋銀黃反光條
  tacPTorso(g, r, '#334155', 'rgba(0,0,0,.38)');
  g.fillStyle = '#f97316';
  g.beginPath();
  g.ellipse(0, 0, r * 0.68, r * 1.02, 0, 0, TAU);
  g.fill();
  g.strokeStyle = '#c2410c';
  g.lineWidth = Math.max(0.5, r * 0.08);
  g.stroke();
  // 銀黃反光條（雙直條）
  g.fillStyle = '#fef08a';
  g.fillRect(-r * 0.44, -r * 0.9, r * 0.16, r * 1.8);
  g.fillRect(r * 0.16, -r * 0.86, r * 0.14, r * 1.72);
  // 輕搜救腰側小包／手電筒微光
  g.fillStyle = '#1e293b';
  scRR(g, -r * 0.2, r * 0.86, r * 0.52, r * 0.34, r * 0.08);
  g.fill();
  g.fillStyle = 'rgba(254,240,138,.25)';
  g.beginPath();
  g.moveTo(r * 0.56, 0);
  g.lineTo(r * 1.9, -r * 0.55);
  g.lineTo(r * 1.9, r * 0.55);
  g.closePath();
  g.fill();
  // 白色輕搜救安全頭盔＋橘色識別帶＋頭燈
  g.fillStyle = '#f8fafc';
  g.beginPath();
  g.arc(r * 0.08, 0, r * 0.52, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(15,23,42,.45)';
  g.lineWidth = Math.max(0.5, r * 0.08);
  g.stroke();
  g.fillStyle = '#f97316';
  g.fillRect(-r * 0.42, -r * 0.11, r * 0.98, r * 0.22);
  g.fillStyle = '#fef08a';
  g.beginPath();
  g.arc(r * 0.54, 0, r * 0.14, 0, TAU);
  g.fill();
}
