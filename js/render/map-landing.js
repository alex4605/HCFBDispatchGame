// 戰略地圖：迫降客機進場、觸地滑行、停在跑道旁（資料見 sim/air-landing.js）；只負責畫面，不改模擬狀態
'use strict';
const LDG_LEN = 1.9, // 客機機身長（格），和停機坪上的客機同尺寸
  LDG_LEN_S = 1.1, // 小型航空器（航空器事故）的機身長（格）
  LDG_MIN = 24; // 縮小時至少畫這麼長（像素）
/** 出事飛機的機身長（格） @param {any} inc */
const ldgLen = (inc) => (inc.k === 'aircraft' ? LDG_LEN_S : LDG_LEN);
/** 畫出事的飛機（機身長 64 單位、機頭朝 +x）：航空器事故和戰術畫面一樣是螺旋槳小飛機，其餘是客機 @param {CanvasRenderingContext2D} g @param {any} inc */
function ldgPlane(g, inc) {
  const col = AIR_LIV[inc.id % AIR_LIV.length];
  if (inc.k === 'aircraft') airProp(g, 64, { col });
  else civJet(g, 64, col, false);
}
/** 這一刻飛機的位置、機頭方向與高度（0 在地面，1 為剛進入畫面） @param {any} inc @returns {{ x: number, y: number, hd: number, alt: number }} */
function ldgPos(inc) {
  const { at, dir } = inc.ldg,
    t = S.t - at,
    ry = apBox().y0 + AL.runways[0] + 0.5,
    tx = ldgTouchX(dir),
    base = dir > 0 ? 0 : Math.PI;
  if (t <= 0) return { x: tx + dir * LDG_V * t, y: ry, hd: base, alt: Math.min(1, -t / LDG_FINAL) };
  // 等減速滑行；後半段慢慢偏向滑行道那一側的草地
  const u = Math.min(1, t / ldgRollT(inc)),
    e = 1 - (1 - u) * (1 - u),
    k = Math.max(0, (e - 0.55) / 0.45),
    s = k * k * (3 - 2 * k),
    y1 = ldgSoft(inc) ? ry : inc.y + 0.5 + LDG_DOWN;
  return {
    x: tx + (inc.x + 0.5 - tx) * e,
    y: ry + (y1 - ry) * s,
    hd: base - (ldgSoft(inc) ? 0 : dir * 0.34 * s),
    alt: 0,
  };
}
/** 機腹擦地的火花與煙 @param {number} L 機身長（像素） @param {number} k 強度 */
function ldgSparks(L, k) {
  for (let i = 0; i < 14; i++) {
    const ph = (S.t * 1.7 + i * 0.37) % 1,
      sd = hsh(i, 5) - 0.5;
    ctx.fillStyle = 'rgba(120,116,110,' + (0.3 * k * (1 - ph)).toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(-L * (0.1 + ph * 0.9), sd * L * 0.16 * (1 + ph), L * (0.03 + ph * 0.09), 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,' + (170 + 60 * hsh(i, 9)).toFixed(0) + ',80,' + (k * (1 - ph)).toFixed(3) + ')';
    ctx.fillRect(-L * (0.05 + ph * 0.5), sd * L * 0.2 * (0.4 + ph), Math.max(1, L * 0.02), Math.max(1, L * 0.008));
  }
}
/** 停妥後機翼冒出的煙：處置完就散 @param {any} inc @param {number} x @param {number} y @param {number} L 機身長（像素） */
function ldgSmoke(inc, x, y, L) {
  const k = Math.max(0, 1 - (inc.dur ? inc.work / inc.dur : 0) * 1.25),
    [wx, wy] = skyWind(inc);
  if (!k) return;
  for (let i = 0; i < 12; i++) {
    const ph = (S.t * 0.22 + i / 12) % 1;
    ctx.fillStyle = 'rgba(48,46,44,' + (0.34 * k * (1 - ph)).toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(
      x + wx * L * 1.5 * ph + (hsh(i, 3) - 0.5) * L * 0.14,
      y + L * 0.16 + wy * L * 1.5 * ph + (hsh(i, 4) - 0.5) * L * 0.14,
      L * (0.05 + 0.16 * ph),
      0,
      TAU,
    );
    ctx.fill();
  }
}
/** 停妥後的傷痕：跑道與草地上的擦地痕 @param {any} inc @param {number} c */
function ldgScar(inc, c) {
  const { dir } = inc.ldg,
    ry = apBox().y0 + AL.runways[0] + 0.5,
    p = ldgPos(inc);
  ctx.strokeStyle = 'rgba(18,16,14,.45)';
  ctx.lineWidth = Math.max(1, c * 0.1);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ldgTouchX(dir) * c, ry * c);
  const mx = p.x - dir * Math.min(5, Math.abs(p.x - ldgTouchX(dir)) * 0.45);
  ctx.lineTo(mx * c, ry * c);
  ctx.quadraticCurveTo((p.x - dir * 1.4) * c, ry * c, p.x * c, p.y * c);
  ctx.stroke();
  ctx.lineCap = 'butt';
}
/**
 * 畫迫降客機。air 為真畫還在空中的（在車輛與案件圖示上面），否則畫在地面上的（在車輛下面）
 * @param {number} c 每格像素 @param {boolean} air
 */
function mapLandingDraw(c, air) {
  if (!AP) return;
  for (const inc of S.inc) {
    const g = inc.ldg;
    if (!g) continue;
    // 飛機還沒進入畫面：倒數先掛在預定停止的位置（放大後由案件標籤顯示）
    if (air && ldgLeft(inc) > LDG_FINAL && c < SC_MAP) ldgTag(inc, c, (inc.x + 0.5) * c, (inc.y - 1.1) * c - 14);
    if (S.t < g.at - LDG_FINAL || S.t < g.at !== air) continue;
    const p = ldgPos(inc),
      L = Math.max(LDG_MIN, ldgLen(inc) * c),
      x = p.x * c,
      y = p.y * c;
    if (x < cam.x - L * 2 || x > cam.x + cw + L * 2 || y < cam.y - L * 2 || y > cam.y + ch + L * 2) continue;
    ctx.save();
    if (!air && !ldgSoft(inc)) ldgScar(inc, c);
    if (p.alt > 0) {
      // 影子落在地面：飛得越高離機身越遠
      ctx.save();
      ctx.translate(x + p.alt * L * 1.1, y + p.alt * L * 1.3);
      ctx.rotate(p.hd);
      craftHull(ctx, CIV_JET, L, 'rgba(0,0,0,' + (0.34 - 0.18 * p.alt).toFixed(3) + ')', '');
      ctx.restore();
    }
    ctx.translate(x, y);
    ctx.rotate(p.hd);
    const k = (L / 64) * (1 + p.alt * 0.25);
    ctx.scale(k, k);
    if (g.st === LDG_ST.roll && !ldgSoft(inc)) ldgSparks(64, 1 - Math.min(1, (S.t - g.at) / ldgRollT(inc)) * 0.6);
    ldgPlane(ctx, inc);
    if (air || g.st === LDG_ST.roll) {
      // 防撞燈與落地燈
      const on = (S.t * 1.6) % 1 < 0.18;
      ctx.fillStyle = on ? '#ff4038' : 'rgba(255,64,56,.25)';
      ctx.beginPath();
      ctx.arc(-4, 0, on ? 1.9 : 1, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,248,220,.9)';
      for (const s of [-1, 1]) ctx.fillRect(5, s * 4.6 - 0.6, 1.6, 1.2);
    }
    ctx.restore();
    if (g.st === LDG_ST.stop && !ldgCalm(inc)) ldgSmoke(inc, x, y, L);
    if (ldgWait(inc)) ldgTag(inc, c, x, y - L * 0.5 - 14);
  }
}
/** 還沒停妥時的小牌：落地倒數 @param {any} inc @param {number} c @param {number} x @param {number} y 牌子中心 */
function ldgTag(inc, c, x, y) {
  const s = ldgNm(inc) + ' · ' + ldgTxt(inc);
  ctx.font = '600 ' + Math.max(11, Math.min(14, c * 0.4)) + 'px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(s).width + 14;
  ctx.fillStyle = 'rgba(60,18,14,.9)';
  rr(x - w / 2, y - 10, w, 20, 4);
  ctx.fill();
  ctx.fillStyle = '#ffd9b0';
  ctx.fillText(s, x, y + 0.5);
}
