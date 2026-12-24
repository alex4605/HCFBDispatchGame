// 熱顯像視角：選取帶熱顯像儀（TIC）的入室小組後切換，看到鏡頭裡的現場；以及小組身在濃煙時的聽覺
// 只畫平面圖本來就會顯示的東西：火勢與高溫、自己人、已經找到的受困者；還沒搜到的人不會出現
'use strict';
/** 目前能不能用熱顯像視角：選取的小組在屋內、有 TIC、沒有倒地 @returns {any} 小組或 null */
function tacTicSq(B) {
  const q = B && !B.out ? B.sq.find((x) => x.u === TAC.sq) : null;
  return q && !q.down && tacIn(q) && q.f < B.F && tacTIC(q) ? q : null;
}
/** 正在用熱顯像視角的小組（畫面也要停在該樓層） */
function tacTicOn(B, vf) {
  const q = TAC.tic ? tacTicSq(B) : null;
  return q && q.f === vf ? q : null;
}
function tacTicToggle(B) {
  const q = tacTicSq(B);
  // 以畫面上是否真的在熱顯像為準：切到別的樓層後按一次就回來
  TAC.tic = !tacTicOn(B, TAC.vf) && !!q;
  if (TAC.tic) TAC.vf = q.f;
}
/** 頂列按鈕 */
function tacTicBtn(B) {
  const q = tacTicSq(B);
  if (!q) return '';
  const on = !!tacTicOn(B, TAC.vf);
  return (
    '<button data-ttic="1" class="' +
    (on ? 'on' : '') +
    '" title="切換 ' +
    esc(q.cs) +
    ' 的熱顯像畫面（快捷鍵 0）：看得到所在空間與門開著的隔壁">' +
    (on ? '🌡 熱顯像中' : '🌡 熱顯像') +
    '</button>'
  );
}
/** 溫度 0～1 → 鏡頭顏色：冷的深藍灰，溫的灰白，高溫黃橘紅 */
function tacTicCol(k) {
  const P = [
    [0, 14, 18, 28],
    [0.15, 44, 50, 62],
    [0.35, 120, 122, 126],
    [0.55, 226, 206, 120],
    [0.75, 255, 150, 40],
    [1, 236, 52, 30],
  ];
  let i = 1;
  while (i < P.length - 1 && k > P[i][0]) i++;
  const a = P[i - 1],
    b = P[i],
    u = Math.max(0, Math.min(1, (k - a[0]) / (b[0] - a[0])));
  return [1, 2, 3].map((j) => Math.round(a[j] + (b[j] - a[j]) * u)).join(',');
}
/** 鏡頭看得到的格：所在空間與門開著的隔壁 @returns {Set<number>} */
function tacTicSee(B, q) {
  const o = new Set([q.c]);
  for (const c of tacNb(B, q.f, q.c)) if (!tacShut(B, q.f, q.c, c)) o.add(c);
  return o;
}
function tacTicDraw(g, B, G, vf) {
  const q = tacTicOn(B, vf);
  if (!q) return;
  const see = tacTicSee(B, q),
    t = G.t,
    T = S.t;
  g.save();
  g.beginPath();
  g.rect(G.bx - 5, G.by - 5, G.bw + 10, G.bh + 10);
  g.clip();
  g.fillStyle = 'rgba(6,8,14,.9)';
  g.fillRect(G.bx - 5, G.by - 5, G.bw + 10, G.bh + 10);
  const dot = (x, y, r, k, a) => {
    g.globalAlpha = a;
    skyPut(g, skySpr(tacTicCol(k), 1), x, y, r);
    g.globalAlpha = 1;
  };
  for (const n of B.L.N) {
    const r = G.r(n.c);
    if (!see.has(n.c)) {
      g.strokeStyle = 'rgba(120,132,150,.2)';
      g.lineWidth = 1;
      g.strokeRect(r[0] + 0.5, r[1] + 0.5, r[2] - 1, r[3] - 1);
      continue;
    }
    const x = tacCel(B, vf, n.c),
      amb = Math.min(0.5, 0.06 + (x.gh || 0) * 0.32 + x.h * 0.3) * (1 - 0.35 * tacWetLv(x));
    g.fillStyle = 'rgb(' + tacTicCol(amb) + ')';
    g.fillRect(r[0], r[1], r[2], r[3]);
    g.save();
    g.beginPath();
    g.rect(r[0], r[1], r[2], r[3]);
    g.clip();
    // 家具、管線的溫差雜斑
    for (let i = 0; i < 5; i++)
      dot(
        r[0] + r[2] * hsh(n.c * 7 + i, 111),
        r[1] + r[3] * hsh(n.c * 7 + i, 112),
        t * (0.12 + 0.14 * hsh(i, 113)),
        amb + 0.07,
        0.35,
      );
    // 火點：位置與平面圖的火焰相同
    if (x.h > 0.1)
      for (let k = 0; k < Math.ceil(x.h * 6); k++) {
        const fx = r[0] + r[2] * (0.15 + (0.7 * ((n.c * 7 + k * 13) % 17)) / 17),
          fy = r[1] + r[3] * (0.15 + (0.7 * ((n.c * 3 + k * 29) % 19)) / 19),
          fr = t * (0.16 + 0.16 * x.h) * (0.92 + 0.1 * Math.sin(T * 9 + k * 2));
        dot(fx, fy, fr * 1.5, 0.62, 0.8);
        dot(fx, fy, fr, 1, 0.95);
      }
    // 餘燼（平面圖本來就會標）
    if (x.emb && x.h < 0.05)
      for (let k = 0; k < 4; k++)
        dot(
          r[0] + r[2] * (0.2 + (0.6 * ((n.c * 7 + k * 13) % 17)) / 17),
          r[1] + r[3] * (0.25 + (0.55 * ((n.c * 5 + k * 11) % 13)) / 13),
          t * 0.1,
          0.85,
          0.9,
        );
    // 已經找到的受困者（與平面圖相同的位置）
    if (x.srch >= 1 && x.vic > 0) {
      const cols = Math.min(x.vic, x.vic > 2 ? 2 : x.vic),
        rows = Math.ceil(x.vic / cols);
      for (let k = 0; k < x.vic; k++) {
        const vx = r[0] + r[2] * ((((k % cols) + 0.5) / cols) * 0.68 + 0.16),
          vy = r[1] + r[3] * (rows === 1 ? 0.62 : 0.34 + ((Math.floor(k / cols) + 0.5) / rows) * 0.46);
        for (const o of [-0.09, 0, 0.09]) dot(vx + t * o, vy, t * 0.09, 0.5, 1);
      }
    }
    g.restore();
    g.strokeStyle = 'rgba(186,196,210,.55)';
    g.lineWidth = 1.5;
    g.strokeRect(r[0] + 0.5, r[1] + 0.5, r[2] - 1, r[3] - 1);
  }
  // 自己人：體溫與呼吸器較冷的氣瓶
  for (const s of B.sq) {
    const p = TAC.sqp && TAC.sqp[s.u];
    if (!p || s.f !== vf || !tacIn(s) || !see.has(s.c)) continue;
    const pr = tacPR(t);
    for (let i = 0; i < Math.min(3, s.n || 1); i++) {
      const x = p[0] + (i - 1) * pr * 1.6,
        y = p[1] + (i % 2) * pr * 1.1;
      dot(x, y, pr * 1.9, s.ty === 'robot' ? 0.32 : 0.5, 1);
      g.fillStyle = 'rgba(30,36,50,.7)';
      g.fillRect(x - pr * 0.25, y - pr * 0.1, pr * 0.5, pr * 0.8);
    }
  }
  // 掃描線
  // 一般機型畫面較粗，高解析與個人型幾乎沒有掃描線
  const lv = (q.vcfg && q.vcfg.ticLv) || 1;
  g.fillStyle = 'rgba(0,0,0,' + (lv >= 3 ? 0.03 : lv === 2 ? 0.08 : 0.24) + ')';
  for (let y = G.by - 5; y < G.by + G.bh + 5; y += 4) g.fillRect(G.bx - 5, y, G.bw + 10, 1);
  // 十字與所在空間最高溫
  const c = tacCel(B, vf, q.c),
    r = G.r(q.c),
    cx = r[0] + r[2] / 2,
    cy = r[1] + r[3] / 2;
  g.strokeStyle = 'rgba(120,255,170,.9)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(cx - 12, cy);
  g.lineTo(cx + 12, cy);
  g.moveTo(cx, cy - 12);
  g.lineTo(cx, cy + 12);
  g.stroke();
  g.font = '700 11px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'top';
  g.fillStyle = 'rgba(120,255,170,.95)';
  g.fillText(
    (lv >= 3 ? '個人型 TIC ' : lv === 2 ? '高解析 TIC ' : 'TIC ') + q.cs + '　' + tacParam(B, c).temp + '°C',
    G.bx + 6,
    G.by + 6,
  );
  g.restore();
}
/** 選取的小組正在濃煙裡（戴著面罩）：0～1 */
function tacSmokeEar(B) {
  const q = B && !B.out ? B.sq.find((x) => x.u === TAC.sq) : null;
  if (!q || q.down || q.ty === 'robot' || !tacIn(q) || q.f >= B.F || !tacDressScba(B)) return 0;
  return Math.max(0, Math.min(1, (tacCel(B, q.f, q.c).s - 0.45) / 0.3));
}
/** 濃煙裡：其他聲音變小變悶，凸顯面罩裡的呼吸 */
function tacSmokeAmb(B, lv) {
  const k = tacSmokeEar(B);
  sfxAmbMuffle(k > 0.3);
  if (k < 0.05) return lv;
  const o = {};
  for (const n in lv) o[n] = n === 'pass' || n === 'pumpRpm' ? lv[n] : lv[n] * (1 - 0.35 * k);
  o.breath = 0.75 * k;
  return o;
}
