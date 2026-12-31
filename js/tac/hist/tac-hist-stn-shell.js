// @ts-check
// 歷史性案件站點 2D 視圖建築殼層（室內場館／戶外廣場環境）；外圍街廓在 tac-hist-stn-surroundings.js
'use strict';
// 繪製站點進駐之周邊空間建築底紋（支援全部 8 種常規空間 + 8 種案類專屬地標，含立體陰影與材質細節）
function tacHistDrawSpaceShell(g, sp, ax, ay, aw, ah, T) {
  g.save();
  const floorCols = {
    school: '#193226',
    parking: '#232830',
    plaza: '#292c36',
    clinic: '#1a2f3c',
    shop: '#2d241f',
    hall: '#252b38',
    park: '#172e22',
    underpass: '#202127',
    substation: '#242331',
    stationhall: '#1e2c3c',
    mrtplaza: '#232b38',
    stadium: '#1c3030',
    containeryard: '#25262b',
    pier: '#1a2d36',
    terminal: '#1e2c3d',
    overpass: '#21242c',
  };
  // 建築外圍微落影
  g.fillStyle = 'rgba(2,6,14,.55)';
  scRR(g, ax + 4, ay + 5, aw, ah, 10);
  g.fill();

  g.fillStyle = floorCols[sp.ty] || '#1c2430';
  scRR(g, ax, ay, aw, ah, 10);
  g.fill();
  g.strokeStyle = sp.indoor ? '#38bdf8' : 'rgba(148,163,184,.58)';
  g.lineWidth = sp.indoor ? 3.2 : 1.8;
  g.stroke();

  g.beginPath();
  scRR(g, ax + 1, ay + 1, aw - 2, ah - 2, 9);
  g.clip();

  const floor = TAC_HIST_FLOOR[sp.ty];
  if (floor) floor(g, tacHistFloorKit(g, { sp, ax, ay, aw, ah, T }));

  // 下風露天煙霧飄移提醒
  if (!sp.indoor && tacHistHasPlume(TAC.id ? findInc(TAC.id) : null)) {
    const inc = findInc(TAC.id);
    if (inc && tacHistWindStatus(inc, sp.side) === 'down') {
      g.fillStyle = 'rgba(148,163,184,.14)';
      for (let i = 0; i < 4; i++) {
        const sx = ax + ((T * 24 + i * 130) % (aw + 120)) - 60;
        const sy = ay + 40 + i * ((ah - 80) / 3);
        g.beginPath();
        g.ellipse(sx, sy, 75, 22, 0.12, 0, TAU);
        g.fill();
      }
    }
  }
  g.restore();

  // 出入口警戒口
  // 主出入口一律為南側大門；碼頭（北側為水域）、變電所與貨櫃場（北側為禁入／堆置區）改由東西側開口
  const backBlocked = sp.ty === 'pier' || sp.ty === 'substation' || sp.ty === 'containeryard';
  const exitPts = (
    backBlocked
      ? [
          [ax + aw * 0.5, ay + ah, 's'],
          [ax, ay + ah * 0.62, 'w'],
          [ax + aw, ay + ah * 0.62, 'e'],
        ]
      : [
          [ax + aw * 0.5, ay + ah, 's'],
          [ax + aw * 0.5, ay, 'n'],
          [ax, ay + ah * 0.5, 'w'],
          [ax + aw, ay + ah * 0.5, 'e'],
        ]
  ).slice(0, Math.max(1, sp.exits || 1));
  const polNeed = tacHistSpacePolNeed(sp);
  const polHave = sp.police || 0;
  const guardedCnt = polHave >= polNeed ? exitPts.length : Math.min(exitPts.length, polHave * 2);

  exitPts.forEach(([ex, ey, dir], idx) => {
    const horiz = dir === 'n' || dir === 's';
    g.save();
    g.fillStyle = '#0e1520';
    if (horiz) g.fillRect(ex - 26, ey - 4, 52, 8);
    else g.fillRect(ex - 4, ey - 26, 8, 52);

    const guarded = idx < guardedCnt;
    g.strokeStyle = guarded ? '#fbbf24' : '#ef4444';
    g.lineWidth = 2;
    g.setLineDash([5, 4]);
    g.beginPath();
    if (horiz) {
      g.moveTo(ex - 24, ey);
      g.lineTo(ex + 24, ey);
    } else {
      g.moveTo(ex, ey - 24);
      g.lineTo(ex, ey + 24);
    }
    g.stroke();
    g.setLineDash([]);

    const ox = dir === 'w' ? ex - 13 : dir === 'e' ? ex + 13 : ex;
    const oy = dir === 'n' ? ey - 12 : dir === 's' ? ey + 12 : ey;
    if (guarded) {
      g.fillStyle = '#1d4ed8';
      g.beginPath();
      g.arc(ox, oy, 6, 0, TAU);
      g.fill();
      g.strokeStyle = '#93c5fd';
      g.lineWidth = 1.4;
      g.stroke();
      g.fillStyle = '#f97316';
      g.beginPath();
      g.arc(ox + (horiz ? 13 : 0), oy + (horiz ? 0 : 13), 3, 0, TAU);
      g.fill();
    } else {
      const wob = Math.sin(T * 3 + idx) * 2;
      for (let k = -1; k <= 1; k += 2) {
        g.fillStyle = '#fca5a5';
        g.beginPath();
        g.arc(ox + (horiz ? k * 9 + wob : 0), oy + (horiz ? 0 : k * 9 + wob), 4.2, 0, TAU);
        g.fill();
      }
    }
    g.restore();
  });
}
