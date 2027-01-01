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
    a0 = hz ? G.bx : G.by,
    a1 = a0 + (hz ? G.bw : G.bh),
    at = hz ? d[0] : d[1],
    dir = at - a0 > a1 - at ? -1 : 1,
    near = B.psych ? 14 : 6.5, // 離門口多遠開始站；精神急症現場門外兩側是戒護的員警
    // 救護組在門口備妥擔架時，外排讓出那一段，後面的人往隊尾補
    rd = dir < 0 && !B.rtf ? tacEmsReadyLats(G, B, s) : [],
    lt = (/** @type {number} */ n) => at + dir * (r * near + Math.floor(n / 2) * r * 2.7 + (n % 2 ? r * 1.3 : 0) + hsh(n + 3, 17) * r * 0.7); // prettier-ignore
  let k = 0;
  for (let left = i - 1; ; k++) {
    if (rd.length && k % 2 && rd.some((c) => Math.abs(lt(k) - c) < r * 5.2)) continue;
    if (left-- <= 0) break;
  }
  const row = k % 2,
    j = Math.floor(k / 2),
    // 站到屋角就滿了，後面的人不畫、只算人數（回傳值第四項為 1）；門的另一頭是小組待命的位置，要空出來
    full = j > Math.max(0, Math.floor(((dir > 0 ? a1 - at : at - a0) - r * (near + 2)) / (r * 2.7))) ? 1 : 0,
    l = Math.max(a0 + r, Math.min(a1 - r, lt(k))),
    inner = hz ? (out < 0 ? b[1] + b[3] : b[1]) : out < 0 ? b[0] + b[2] : b[0],
    // 高危現場：警車停在靠建物那一側，民眾退到封鎖線外、對街的人行道
    dep = inner + out * (B.rtf ? (hz ? b[3] : b[2]) - r * 1.3 - row * r * 2.3 : r * 0.6 + row * r * 2.3);
  // 抬頭看自己住的大樓
  return hz ? [l, dep, -out * (Math.PI / 2), full] : [dep, l, out < 0 ? 0 : Math.PI, full];
}

/** CIT 現場的旁人 @param {any} p @param {any} [o] */
const tacByLook = (p, o) => ({ seed: p.seed, kid: p.kid, old: p.old, T: S.t, ...o });

/** 每個現場一個代號，不同現場的人不會拿到同一張小圖 @type {WeakMap<any, number>} */
const TAC_BY_SITE = new WeakMap();
let tacBySiteN = 0;
/** @param {any} B */
function tacBySite(B) {
  let n = TAC_BY_SITE.get(B);
  if (!n) TAC_BY_SITE.set(B, (n = ++tacBySiteN));
  return n;
}
/** 畫一位住戶：同一個姿勢貼存好的小圖 @param {CanvasRenderingContext2D} g @param {any} B @param {any} p @param {number} x @param {number} y @param {number} a @param {number} r @param {boolean} wk 走路中 @param {string | null} arms 姿勢；null 是在樓下，依個人決定姿勢與帶的東西 @param {number} T @param {number} [low] 煙裡壓低（0–2） */
function tacByMan(g, B, p, x, y, a, r, wk, arms, T, low = 0) {
  const s = wk ? civStep((T * 8 + p.id) / TAU) : -1,
    id = ['by', tacBySite(B), p.pk ? p.pk.join() : 'h' + p.hh, p.seed, p.kid, p.old, s, arms, arms === null && sirenWx() ? 1 : 0]; // prettier-ignore
  const o = () => {
    const w = tacByWho(B, p);
    return { seed: p.seed, kid: p.kid, old: p.old, ...w, walk: s < 0 ? 0 : CIV_STEP[s], ...(arms === null ? tacByHold(B, p, w, wk) : { arms }) }; // prettier-ignore
  };
  // 壓低的人身體較長、姿勢連續變化，直接畫，不存成小圖
  if (low > 0.02) civAt(g, x, y, a, r * 0.92, { ...o(), low, T });
  else civStamp(g, id.join(), x, y, a, r * 0.92, o);
}

/** 樓下的住戶 @param {CanvasRenderingContext2D} g @param {any} B @param {any} G @param {number} T */
function tacDrawByOut(g, B, G, T) {
  const L = B.by ? B.by.ppl : B.asm;
  TAC_BY_BUB.p = null;
  if (!L || !L.length) return;
  const r = tacPR(G.t),
    side = tacAsmSide(B);
  /** @type {any} */
  let sp = null;
  const hz = side === 'n' || side === 's',
    e = tacDoor(G, side);
  let all = 0,
    at = 0, // 人龍離門口最遠的一端（沿著外牆）
    dep = 0, // 人龍離外牆的平均位置
    n = 0;
  for (const p of L) {
    if (p.st !== 'out') continue;
    all++;
    const q = tacBySpot(G, B, p.sl);
    if (q[3]) continue;
    const wk = p.u < 1,
      d = tacDoor(G, p.es || side),
      x = d[0] + (q[0] - d[0]) * p.u,
      y = d[1] + (q[1] - d[1]) * p.u,
      a = wk ? Math.atan2(q[1] - d[1], q[0] - d[0]) : q[2] + Math.sin(T * 0.4 + p.seed) * 0.35;
    tacByMan(g, B, p, x, y, a, r, wk, null, T);
    if (!wk) {
      const u = hz ? x - e[0] : y - e[1];
      if (Math.abs(u) > Math.abs(at)) at = u;
      dep += hz ? y : x;
      n++;
    }
    if (p.sayT > 0) sp = [x, y, p.say];
  }
  if (n) {
    // 人數寫在人龍的尾端，不壓到車輛與小組
    g.font = '600 9.5px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const s = (B.by ? '樓下' + B.by.nm + ' ' : B.rtf ? '外圍集合點 ' : '集合點 ') + all + ' 人',
      w = g.measureText(s).width + 10,
      b = G.band[side],
      dir = at < 0 ? -1 : 1,
      x = hz
        ? Math.max(b[0] + w / 2 + 2, Math.min(b[0] + b[2] - w / 2 - 2, e[0] + at + dir * (w / 2 + r * 1.6)))
        : dep / n,
      y = hz ? dep / n : e[1] + at + dir * (r * 1.6 + 8);
    g.fillStyle = 'rgba(20,24,30,.78)';
    scRR(g, x - w / 2, y - 7, w, 14, 4);
    g.fill();
    g.fillStyle = '#b8c4d2';
    g.fillText(s, x, y);
  }
  // 說的話等小組畫完再畫，才不會被擔架蓋住
  TAC_BY_BUB.p = sp && [sp[0], sp[1] - r, sp[2]];
}
/** 樓下住戶正在說的話 @type {{ p: any[] | null }} */
const TAC_BY_BUB = { p: null };
/** @param {CanvasRenderingContext2D} g */
function tacDrawBySay(g) {
  const p = TAC_BY_BUB.p;
  TAC_BY_BUB.p = null;
  if (p) tacPsychBubble(g, p[0], p[1], p[2]);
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
      wk = p.wp.length > 0,
      lv = tacFreeLow(B, p);
    tacByMan(g, B, p, x, y, p.a + (wk ? 0 : Math.sin(T * 0.5 + p.seed) * 0.3), r, wk, '', T, tacLowEase(lv.v, 0, lv.to, lv.dt)); // prettier-ignore
    const t = tag.get(p.hh);
    if (!t || y > t[1]) tag.set(p.hh, [x, y, by.nm + (p.st === 'shelter' ? '・關門等候' : '')]);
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
