// @ts-check
// 歷史性案件空間沙盤：街道上的交管崗、搬運志工與熱心民眾
'use strict';
// 繪製路口交警／義交指揮交通 2D 俯視（反光背心＋頭盔＋揮舞發光指揮棒＋三角錐＋巡邏微光）
function tacHistDrawTrafficPost(g, G, gx, gy, kind, T) {
  const cx = G.x + (gx + 0.5) * G.cw;
  const cy = G.y + (gy + 0.5) * G.ch;
  const isPol = kind === 'traffic';
  const wave = Math.sin((T || 0) * 6.5 + gx * 1.7 + gy * 2.3);

  g.save();
  g.translate(cx, cy);

  // 路口兩個反光三角錐界定交管崗位
  for (const [dx, dy] of [
    [-9, -6],
    [9, 6],
  ]) {
    g.fillStyle = '#f97316';
    g.beginPath();
    g.arc(dx, dy, 2.3, 0, TAU);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(dx, dy, 0.9, 0, TAU);
    g.fill();
  }

  // 交通指揮微光底圈
  g.fillStyle = isPol ? 'rgba(56,189,248,.16)' : 'rgba(251,146,60,.16)';
  g.beginPath();
  g.arc(0, 0, 9.5, 0, TAU);
  g.fill();

  // 地面落影
  g.fillStyle = 'rgba(0,0,0,.42)';
  g.beginPath();
  g.arc(1.1, 1.4, 4.8, 0, TAU);
  g.fill();

  // 擺動手臂與發光 LED 指揮棒
  const batonAng = -Math.PI * 0.35 + wave * 0.65;
  const bx0 = Math.cos(batonAng) * 3.2;
  const by0 = Math.sin(batonAng) * 3.2;
  const bx1 = Math.cos(batonAng) * 10.5;
  const by1 = Math.sin(batonAng) * 10.5;
  g.strokeStyle = isPol ? 'rgba(239,68,68,.45)' : 'rgba(251,146,60,.45)';
  g.lineWidth = 4.2;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(bx0, by0);
  g.lineTo(bx1, by1);
  g.stroke();
  g.strokeStyle = isPol ? '#ff4d4f' : '#fb923c';
  g.lineWidth = 1.9;
  g.beginPath();
  g.moveTo(bx0, by0);
  g.lineTo(bx1, by1);
  g.stroke();

  // 制服與高能見度反光背心
  g.fillStyle = isPol ? '#1e3a8a' : '#ea580c';
  g.beginPath();
  g.ellipse(0, 0, 4.6, 3.6, 0, 0, TAU);
  g.fill();
  g.fillStyle = isPol ? '#a3e635' : '#fde047';
  g.fillRect(-3.1, -1.6, 6.2, 3.2);

  // 頭盔（交警白盔藍條；義交黃盔）
  g.fillStyle = isPol ? '#f8fafc' : '#facc15';
  g.beginPath();
  g.arc(0, 0, 2.7, 0, TAU);
  g.fill();
  if (isPol) {
    g.fillStyle = '#2563eb';
    g.fillRect(-2.1, -0.6, 4.2, 1.2);
  }

  // 緊湊崗位標籤
  g.fillStyle = isPol ? 'rgba(15,23,42,.88)' : 'rgba(41,24,10,.88)';
  scRR(g, -13, 6.5, 26, 10, 3);
  g.fill();
  g.strokeStyle = isPol ? '#38bdf8' : '#fb923c';
  g.lineWidth = 0.8;
  g.stroke();
  g.fillStyle = isPol ? '#bae6fd' : '#fed7aa';
  g.font = '700 7.5px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(isPol ? '交警' : '義交', 0, 11.5);
  g.restore();
}

// 繪製俯視搬運志工與輜重手推車（反光背心＋安全帽＋擺動步伐＋車上可視氣瓶／醫材箱／飲水箱）
function tacHistDrawHaulVolunteer(g, x, y, ang, kind, returning, hasPartner, T, phase) {
  const step = Math.sin(T * 11 + phase);
  g.save();
  g.translate(x, y);
  g.rotate(ang);

  // 推車與人員地面落影
  g.fillStyle = 'rgba(0,0,0,.38)';
  scRR(g, -11, -4.5, 22, 10, 3);
  g.fill();

  // 1) 前方四輪平板手推車
  g.fillStyle = '#334155';
  scRR(g, -2, -4.8, 12.5, 9.6, 1.5);
  g.fill();
  g.strokeStyle = '#94a3b8';
  g.lineWidth = 0.9;
  g.stroke();
  // 推車金屬扶手
  g.strokeStyle = '#cbd5e1';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(-2.2, -4.2);
  g.lineTo(-2.2, 4.2);
  g.stroke();

  // 車上物資細節（空車返程則僅顯示車板）
  if (!returning) {
    if (kind === 'air') {
      // 3 支並排 SCBA 高壓黃藍氣瓶
      for (let i = -1; i <= 1; i++) {
        g.fillStyle = '#eab308';
        scRR(g, 0.2, i * 2.8 - 1.1, 8.2, 2.2, 1);
        g.fill();
        g.fillStyle = '#1e3a8a';
        g.fillRect(7.4, i * 2.8 - 0.8, 1.4, 1.6);
      }
    } else if (kind === 'med') {
      // 白色醫材箱（帶紅十字）
      g.fillStyle = '#f8fafc';
      scRR(g, 0.5, -3.5, 8.2, 7, 1.2);
      g.fill();
      g.fillStyle = '#dc2626';
      g.fillRect(3.9, -2.2, 1.4, 4.4);
      g.fillRect(2.4, -0.7, 4.4, 1.4);
    } else {
      // 飲水補給箱＋橘色保冷桶
      g.fillStyle = '#38bdf8';
      g.fillRect(0.5, -3.6, 4.8, 7.2);
      g.fillStyle = '#f97316';
      g.beginPath();
      g.arc(7.4, 0, 2.4, 0, TAU);
      g.fill();
    }
  }

  // 2) 後方推車搬運志工（高能見度橘色／螢光黃反光背心＋頭盔＋手臂推握）
  const drawVolSprite = (vx, vy, isLead) => {
    g.save();
    g.translate(vx, vy);
    // 擺動腳步
    g.fillStyle = '#0f172a';
    g.fillRect(-1.2 + step * 1.4, -2.6, 2.2, 1.5);
    g.fillRect(-1.2 - step * 1.4, 1.1, 2.2, 1.5);
    // 前伸手臂握推把
    g.strokeStyle = isLead ? '#fb923c' : '#a3e635';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(0, -2.8);
    g.lineTo(3.4, -2.6);
    g.moveTo(0, 2.8);
    g.lineTo(3.4, 2.6);
    g.stroke();
    // 軀幹反光背心
    g.fillStyle = isLead ? '#f97316' : '#84cc16';
    g.beginPath();
    g.ellipse(0, 0, 2.8, 4.2, 0, 0, TAU);
    g.fill();
    // 雙條銀白反光肩帶
    g.fillStyle = '#fef08a';
    g.fillRect(-0.8, -3.3, 1.1, 6.6);
    // 安全頭盔
    g.fillStyle = '#fde047';
    g.beginPath();
    g.arc(0.4, 0, 2.2, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(15,23,42,.55)';
    g.lineWidth = 0.6;
    g.stroke();
    g.restore();
  };

  drawVolSprite(-6.4, 0, true);
  // 若已配置 >=2 名輜重志工，側邊繪製協同扶貨搭檔志工
  if (hasPartner) {
    drawVolSprite(1.5, -7.2 + step * 0.4, false);
  }
  g.restore();
}

// 繪製站點間徒步奔走之支援志工（自集結區往醫療／照護／家屬區穿梭送物資與引導）
function tacHistDrawStreetVolunteers(g, G, inc, HS, T) {
  const V = HS.vol;
  if (!V || !V.asg) return;
  const stgSp = tacHistSpaceOf(inc, 'stage') || tacHistSpaceOf(inc, 'air');
  if (!stgSp) return;
  const routes = [
    { k: 'med', stn: 'treat', col: '#34d399', box: '#f8fafc', n: V.asg.med || 0 },
    { k: 'rehab', stn: 'rehab', col: '#38bdf8', box: '#38bdf8', n: V.asg.rehab || 0 },
    { k: 'family', stn: 'family', col: '#f472b6', box: '#fbcfe8', n: V.asg.family || 0 },
  ];
  const sx0 = G.x + (stgSp.gx + 0.5) * G.cw;
  const sy0 = G.y + (stgSp.gy + 0.5) * G.ch;

  for (let ri = 0; ri < routes.length; ri++) {
    const rt = routes[ri];
    if (rt.n <= 0) continue;
    const dst = tacHistSpaceOf(inc, rt.stn);
    if (!dst || dst.id === stgSp.id) continue;
    const tx0 = G.x + (dst.gx + 0.5) * G.cw;
    const ty0 = G.y + (dst.gy + 0.5) * G.ch;
    const count = Math.min(2, rt.n);
    for (let ci = 0; ci < count; ci++) {
      const cyc = (T * 0.12 + ri * 0.31 + ci * 0.5) % 2;
      const back = cyc >= 1;
      const p = back ? 2 - cyc : cyc;
      // 沿街廓正交折線步行（先橫後直，貼近人行道感）
      const midX = tx0;
      const midY = sy0;
      let vx, vy, ang;
      if (p < 0.5) {
        const f = p * 2;
        vx = sx0 + (midX - sx0) * f;
        vy = sy0;
        ang = Math.atan2(0, midX - sx0) + (back ? Math.PI : 0);
      } else {
        const f = (p - 0.5) * 2;
        vx = midX;
        vy = midY + (ty0 - midY) * f;
        ang = Math.atan2(ty0 - midY, 0) + (back ? Math.PI : 0);
      }
      g.save();
      g.translate(vx, vy);
      g.rotate(ang);
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.beginPath();
      g.arc(1, 1.2, 3.6, 0, TAU);
      g.fill();
      g.fillStyle = '#84cc16';
      g.beginPath();
      g.ellipse(0, 0, 2.4, 3.6, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#fef08a';
      g.beginPath();
      g.arc(0.3, 0, 1.9, 0, TAU);
      g.fill();
      if (!back) {
        g.fillStyle = rt.box;
        g.fillRect(2.1, -1.8, 3.2, 3.6);
      }
      g.restore();
    }
  }
}
