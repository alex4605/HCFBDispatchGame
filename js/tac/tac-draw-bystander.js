// 無關民眾的繪製：各樓層住戶、樓下聚集的人、一樓管理室的管理員與受信總機燈號、廣播字幕（行為在 tac-bystander.js）
'use strict';

/** 這個房間裡的住戶看不看得到：沒搜過的起火層以上房間不顯示，免得洩漏屋內狀況 @param {any} B @param {any} by @param {any} p */
function tacBySeen(B, by, p) {
  if (by.mode === 'home' || p.f < by.f0) return true;
  const n = B.L.N[p.c];
  return n.ty !== 'room' || tacCel(B, p.f, p.c).srch >= 1;
}

/** 樓下聚集點第 i 位的畫面位置：抵達側靠建物的人行道，離門口遠的那一頭；車輛停在道路外側，不會站到車上 @param {any} G @param {any} B @param {number} i */
function tacBySpot(G, B, i) {
  const s = tacAsmSide(B),
    b = G.band[s],
    hz = s === 'n' || s === 's',
    r = tacPR(G.t),
    d = tacDoor(G, s),
    out = s === 'n' || s === 'w' ? -1 : 1,
    k = i - 1,
    row = k % 2,
    j = Math.floor(k / 2),
    a0 = hz ? G.bx : G.by,
    a1 = a0 + (hz ? G.bw : G.bh),
    at = hz ? d[0] : d[1],
    dir = at - a0 > a1 - at ? -1 : 1,
    lat = at + dir * (r * 6.5 + j * r * 2.7 + (row ? r * 1.3 : 0) + hsh(k + 3, 17) * r * 0.7),
    l = Math.max(a0 + r, Math.min(a1 - r, lat)),
    inner = hz ? (out < 0 ? b[1] + b[3] : b[1]) : out < 0 ? b[0] + b[2] : b[0],
    dep = inner + out * (r * 0.6 + row * r * 2.3);
  // 抬頭看自己住的大樓
  return hz ? [l, dep, -out * (Math.PI / 2)] : [dep, l, out < 0 ? 0 : Math.PI];
}

/** @param {any} p @param {any} [o] */
const tacByLook = (p, o) => ({ seed: p.seed, kid: p.kid, old: p.old, T: S.t, ...o });

/** 樓下的住戶 @param {CanvasRenderingContext2D} g @param {any} B @param {any} G @param {number} T */
function tacDrawByOut(g, B, G, T) {
  const L = B.by ? B.by.ppl : B.asm;
  if (!L || !L.length) return;
  const r = tacPR(G.t),
    side = tacAsmSide(B);
  /** @type {any} */
  let sp = null;
  let all = 0,
    mx = 0,
    my = 0,
    my0 = 0,
    n = 0;
  for (const p of L) {
    if (p.st !== 'out') continue;
    all++;
    if (!B.by && p.sl > TAC_ASM_MAX) continue;
    const q = tacBySpot(G, B, p.sl),
      wk = p.u < 1,
      d = tacDoor(G, p.es || side),
      x = d[0] + (q[0] - d[0]) * p.u,
      y = d[1] + (q[1] - d[1]) * p.u,
      a = wk ? Math.atan2(q[1] - d[1], q[0] - d[0]) : q[2] + Math.sin(T * 0.4 + p.seed) * 0.35;
    civAt(g, x, y, a, r * 0.92, tacByLook(p, { ...tacByWho(B, p), walk: wk ? Math.sin(T * 8 + p.id) : 0, arms: wk || p.kid || p.old || p.pk ? '' : ['', 'phone', 'point', '', 'phone'][p.seed % 5] })); // prettier-ignore
    if (!wk) {
      mx += x;
      my0 += y;
      my = side === 'n' ? Math.min(my || y, y) : Math.max(my, y);
      n++;
    }
    if (p.sayT > 0) sp = [x, y, p.say];
  }
  if (n) {
    const hz = side === 'n' || side === 's';
    g.font = '600 9.5px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const s = (B.by ? '樓下住戶 ' : B.rtf ? '外圍集合點 ' : '集合點 ') + all + ' 人',
      w = g.measureText(s).width + 10,
      e = tacDoor(G, side),
      x = hz ? mx / n : side === 'w' ? Math.min(mx / n, G.bx - w / 2 - 2) : Math.max(mx / n, G.bx + G.bw + w / 2 + 2),
      y = hz ? my + (side === 'n' ? -r * 2.4 : r * 2.4) : e[1] + (my0 / n > e[1] ? 1 : -1) * r * 4.2;
    g.fillStyle = 'rgba(20,24,30,.78)';
    scRR(g, x - w / 2, y - 7, w, 14, 4);
    g.fill();
    g.fillStyle = '#b8c4d2';
    g.fillText(s, x, y);
  }
  if (sp) tacPsychBubble(g, sp[0], sp[1] - r, sp[2]);
}

/** 受信總機面板：每個樓層一顆燈 @param {CanvasRenderingContext2D} g @param {any} B @param {any} G @param {number} T */
function tacDrawByPanel(g, B, G, T) {
  const by = B.by,
    r = G.r(by.gd.c),
    n = B.F,
    c = Math.ceil(n / 2),
    u = Math.min(r[2], r[3]),
    w = Math.min(r[2] * 0.46, u * 0.62),
    h = u * 0.2,
    x = r[0] + r[2] / 2 - w / 2,
    y = r[1] + u * 0.05,
    on = by.al.length > 0;
  g.fillStyle = on ? '#7f1d1d' : '#8f2a24';
  scRR(g, x, y, w, h, 2);
  g.fill();
  g.strokeStyle = '#d6d3d1';
  g.lineWidth = 0.8;
  g.stroke();
  for (let f = 0; f < n; f++) {
    const lx = x + (w * ((f % c) + 0.5)) / c,
      ly = y + h * (f < c ? 0.32 : 0.7),
      lit = by.al.includes(f);
    g.fillStyle = lit ? (Math.sin(T * 9) > -0.2 ? '#ff4438' : '#a11a14') : '#3f1512';
    g.beginPath();
    g.arc(lx, ly, Math.max(1, h * 0.12), 0, TAU);
    g.fill();
  }
  if (on) {
    g.fillStyle = 'rgba(255,60,48,' + (0.1 + 0.08 * Math.sin(T * 9)).toFixed(3) + ')';
    g.beginPath();
    g.arc(x + w / 2, y + h / 2, w * 0.8, 0, TAU);
    g.fill();
  }
  if (u > 46) {
    g.fillStyle = '#e7e5e4';
    g.font = '600 ' + Math.max(7, Math.min(9, u * 0.09)).toFixed(1) + 'px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillText('受信總機', x + w / 2, y + h + 1);
  }
}

/** 管理員：深藍制服，看總機、拿麥克風廣播或在大廳帶路 @param {CanvasRenderingContext2D} g @param {any} B @param {any} G @param {number} T */
function tacDrawByGuard(g, B, G, T) {
  const gd = B.by.gd,
    r = G.r(gd.c),
    u = Math.min(r[2], r[3]),
    pr = tacPR(G.t),
    mic = gd.st === 'mic';
  const x = r[0] + r[2] / 2 + (mic ? r[2] * 0.2 : 0),
    y = r[1] + u * 0.5;
  civAt(g, x, y, -Math.PI / 2 + Math.sin(T * 0.7) * 0.15, pr, { seed: gd.seed, coat: '#27446b', pant: '#1f2937', cut: 'shirt', teen: 0, fem: 0, arms: mic ? 'phone' : B.by.mode === 'fire' ? 'hands' : '', T }); // prettier-ignore
  if (mic) {
    // 廣播聲波
    g.strokeStyle = 'rgba(147,197,253,.75)';
    g.lineWidth = 1.1;
    for (let k = 0; k < 3; k++) {
      const q = (T * 1.2 + k / 3) % 1;
      g.globalAlpha = 1 - q;
      g.beginPath();
      g.arc(x, y - pr * 1.1, pr * (0.5 + q * 1.8), -Math.PI * 0.8, -Math.PI * 0.2);
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  if (gd.sayT > 0) tacPsychBubble(g, x, y - pr, gd.say, '#dbeafe', '#1e3a5f');
}

/** 廣播字幕：每一層走廊都聽得到 @param {CanvasRenderingContext2D} g @param {any} B @param {any} G */
function tacDrawByCast(g, B, G) {
  const bc = B.by.bc;
  if (!bc) return;
  const s = '大樓廣播：' + bc.s,
    w = Math.min(G.bw * 0.92, 340),
    x = G.bx + G.bw / 2 - w / 2,
    y = G.by + 6;
  g.save();
  g.globalAlpha = Math.min(1, bc.t / 1.2, (9 - bc.t) / 0.5 + 0.2);
  g.font = '600 10.5px ' + FONT;
  g.fillStyle = 'rgba(23,37,60,.92)';
  scRR(g, x, y, w, 20, 5);
  g.fill();
  // 喇叭
  g.fillStyle = '#93c5fd';
  g.fillRect(x + 7, y + 7.5, 4, 5);
  g.beginPath();
  g.moveTo(x + 11, y + 7.5);
  g.lineTo(x + 16, y + 4);
  g.lineTo(x + 16, y + 16);
  g.lineTo(x + 11, y + 12.5);
  g.fill();
  // 文字太長就像跑馬燈一樣往左捲
  g.beginPath();
  g.rect(x + 22, y, w - 28, 20);
  g.clip();
  g.fillStyle = '#e0ecff';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  const tw = g.measureText(s).width,
    ov = Math.max(0, tw - (w - 30));
  g.fillText(s, x + 23 - ov * Math.max(0, Math.min(1, (8 - bc.t) / 6)), y + 10.5);
  g.restore();
}

/** 屋內的住戶與管理室 @param {CanvasRenderingContext2D} g @param {any} B @param {any} G @param {number} vf @param {number} T */
function tacDrawByIn(g, B, G, vf, T) {
  const by = B.by;
  if (!by) return;
  const r = tacPR(G.t);
  if (by.gd && vf === B.bf) {
    tacDrawByPanel(g, B, G, T);
    if (by.gd.st !== 'out') tacDrawByGuard(g, B, G, T);
  }
  /** @type {any} */
  let sp = null;
  const tag = new Map();
  for (const p of by.ppl) {
    if (p.st === 'out' || p.f !== vf || !tacBySeen(B, by, p)) continue;
    const x = G.bx + p.gx * G.t,
      y = G.by + p.gy * G.t,
      wk = p.wp.length > 0;
    civAt(g, x, y, p.a + (wk ? 0 : Math.sin(T * 0.5 + p.seed) * 0.3), r * 0.92, tacByLook(p, { ...tacByWho(B, p), walk: wk ? Math.sin(T * 8 + p.id) : 0 })); // prettier-ignore
    const t = tag.get(p.hh);
    if (!t || y > t[1]) tag.set(p.hh, [x, y, p.st === 'shelter' ? '住戶・關門等候' : '住戶']);
    if (p.sayT > 0) sp = [x, y, p.say];
  }
  g.font = '600 9px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  for (const [x, y, s] of tag.values()) {
    g.fillStyle = 'rgba(12,14,18,.7)';
    const w = g.measureText(s).width + 6;
    g.fillRect(x - w / 2, y + r * 1.5, w, 11);
    g.fillStyle = '#a9b6c6';
    g.fillText(s, x, y + r * 1.5 + 1);
  }
  if (sp) tacPsychBubble(g, sp[0], sp[1] - r, sp[2]);
  tacDrawByCast(g, B, G);
}
