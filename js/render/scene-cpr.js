// 現場的心肺復甦：救護車到之前，報案人依線上指導壓胸、急救先鋒接手；到場後救護員在車尾急救，兩分鐘一輪分析心律並換手
// 大地圖與現場畫面共用；只給畫面用，急救結果在 sim/ems-ohca.js
'use strict';

/** 一輪的秒數（畫面時間，不是遊戲時間）：壓胸到 stop 停手分析，shock 電擊，swap 起兩人換位 */
const SC_CPR = { len: 15, stop: 11.4, shock: 12.8, swap: 13.4 };

/** 這一輪做到哪裡：n 第幾輪、off 大家離手、zap 正在電擊、sw 換位做到幾成 @param {number} T @param {boolean} shk 可電擊心律 */
function scCprBeat(T, shk) {
  const t = T % SC_CPR.len;
  return {
    n: Math.floor(T / SC_CPR.len) % 2,
    off: t >= SC_CPR.stop && t < SC_CPR.swap,
    zap: shk && t >= SC_CPR.shock && t < SC_CPR.shock + 0.35,
    sw: gateEase(hosp01((t - SC_CPR.swap) / (SC_CPR.len - SC_CPR.swap))),
  };
}

/** 病人旁的短語 @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {string} s @param {string} col */
function scCprSay(g, x, y, s, col) {
  g.font = '700 10px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const w = g.measureText(s).width + 10;
  g.fillStyle = 'rgba(15,23,42,.86)';
  scRR(g, x - w / 2, y - 8, w, 16, 4);
  g.fill();
  g.fillStyle = col;
  g.fillText(s, x, y + 0.5);
}

/** 貼片放電：兩片貼片之間一閃 @param {CanvasRenderingContext2D} g @param {number} L */
function scCprZap(g, L) {
  g.save();
  g.globalAlpha *= 0.75;
  g.fillStyle = '#fef9c3';
  g.beginPath();
  g.ellipse(L * 0.2, 0, L * 0.34, L * 0.3, 0, 0, TAU);
  g.fill();
  g.restore();
}

/**
 * 救護車還沒到：看得到報案人或急救先鋒在壓胸；報案人不敢壓時，人待在旁邊講電話
 * @param {any} inc @param {any[]} crew @returns {'' | 'call' | 'kin' | 'pio'}
 */
function scCprBy(inc, crew) {
  if (!inc.pm || inc.pm.dead || KIND[inc.k].cls !== '救護') return '';
  // 救護車到了就由救護員接手（拉出推床後改畫車尾的急救）
  if (crew.some((u) => isAmb(u) && (u.load > 0 || (u.st === 'work' && S.t - (u.at || 0) >= SC_ALIGHT.go)))) return '';
  if (inc.rev && !inc.pm.ohca) return '';
  if (inc.pio === 2) return 'pio';
  return inc.dai === 'cpr' ? (inc.daiRef ? 'call' : 'kin') : '';
}

/**
 * @param {CanvasRenderingContext2D} g @param {any} inc @param {any[]} crew @param {number} c
 * @param {(x: number) => number} X @param {(y: number) => number} Y @param {number} cx @param {number} cy 案件位置 @param {boolean} onMap
 */
function scBystander(g, inc, crew, c, X, Y, cx, cy, onMap) {
  if (c < 40) return;
  const who = scCprBy(inc, crew);
  if (!who) return;
  const ppm = scPpm(c, onMap),
    fr = Math.max(2.6, Math.min(7.2, ppm * 0.62)),
    L = fr * 1.95,
    T = tacLightClock(),
    // 門口靠路的那一側，讓開案件圖示
    dx = X(inc.ax) + c / 2 - cx,
    dy = Y(inc.ay) + c / 2 - cy,
    d = Math.hypot(dx, dy) || 1,
    k = Math.min(d, c * 0.62) / d,
    seed = inc.id * 7 + 3,
    aed = who === 'pio' && !!inc.pioAed,
    B = scCprBeat(T, false),
    kin = emsKin(inc);
  g.save();
  g.translate(cx + dx * k, cy + dy * k);
  tacPShadow(g, L * 0.5, 0.9);
  if (aed) civAedBox(g, L, [0.1, -1.05]);
  // 核定無人機投遞後：急救先鋒還沒到，AED 已經先落地
  if (inc.dai === 'cpr' && S.emsProto && emsProtoHas('drone_aed'))
    scOrdDraw(g, L, SC_ORD.drone_aed, 1, T, { on: false, slot: 0, ride: false });
  // 貼了貼片才剪開上衣；報案人壓胸時衣服還在
  tacVicDraw(g, 0, 0, L, 0, { pose: 'carry', bed: 'none', vh: 0.2, ...tacEmsWho(inc, seed), cpr: aed ? 1 : 0, aed: aed ? [0.1, -1.05] : undefined, T }); // prettier-ignore
  const stop = aed && B.off,
    push = who === 'call' || stop ? 0 : Math.max(0, Math.sin(T * 11)) * fr * 0.16,
    fig = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, /** @type {any} */ o) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      tacCivFig(g, fr, { T, ...o });
      g.restore();
    },
    K = { seed: seed + 11, ...(kin ? { fem: kin.fem, old: kin.old } : { old: 0 }), kid: 0, teen: 0 };
  // 壓胸的人跪在胸側；急救先鋒接手後，報案人退到腳邊講電話
  if (who !== 'call')
    fig(L * 0.22, L * 0.5 + fr * (stop ? 1.7 : 1.25) - push, -Math.PI / 2, {
      ...(who === 'pio'
        ? { seed: seed + 29, kid: 0, teen: 0, old: 0, gear: { vest: '#f97316', hat: '', kit: '' } }
        : K),
      crouch: 1,
      arms: stop ? 'lap' : 'phone',
    });
  if (who !== 'kin') fig(-L * 0.9, L * 0.5 + fr * 1.5, -0.9, { ...K, arms: 'phone', prop: 'phone' });
  if (stop && c >= 70) scCprSay(g, 0, -L * 1.05 - 14, 'AED 分析中，不要碰', '#fde68a');
  g.restore();
}

/** 到場後：救護車尾一人壓胸一人給氣；有 LUCAS 時機器壓胸，救護員空出手做處置
 * @param {CanvasRenderingContext2D} g @param {any} inc @param {any[]} crew */
function scOhca(g, inc, crew, c, X, Y, cx, cy, onMap) {
  const pm = inc.pm;
  if (c < 40 || !inc.rev || !pm || !pm.ohca || pm.dead) return;
  const u = crew.find((v) => v.st === 'work' && isAmb(v) && !v.load);
  if (!u || S.t - (u.at || 0) < SC_ALIGHT.go) return; // 先下車、拉出推床
  if (scBoardQ(inc, u) >= SC_BOARD.tail) return; // 正推上車（scene-board.js）
  scAtCar(g, u, c, X, Y, cx, cy, onMap, (len, _wid, ppm) => {
    const fr = Math.max(2.6, Math.min(7.2, ppm * 0.62)),
      L = fr * 1.95,
      T = tacLightClock(),
      luc = crew.some((v) => v.vstats && v.vstats.lucasOn),
      rosc = !!pm.ohcaRosc,
      B = scCprBeat(T, !!pm.ohcaShockable),
      off = B.off && !rosc;
    g.translate(-len / 2 - L * 2.5, 0);
    // 電擊器放在壓胸那個人的對側，導線接到兩片貼片
    const seed = u.id * 7 + 3,
      aed = [0.1, -1.05];
    civAedBox(g, L, aed);
    tacVicDraw(g, 0, 0, L, 0, { pose: 'carry', bed: 'none', vh: rosc ? 0.7 : 0.2, ...tacEmsWho(inc, seed), cpr: 1, aed, pack: emsPack(inc, seed, u.vstats), T }); // prettier-ignore
    if (luc && !rosc) tacLucasDraw(g, L, off ? 0 : T);
    if (B.zap && !rosc) scCprZap(g, L);
    // 依醫囑的處置：監視器、插管、給藥、點滴…疊在急救上
    const ords = scOrdList(inc),
      od = scOrdAt(inc, ords.length);
    scOrdGear(g, L, ords, od.i, od.p, T);
    if (ords.some((x) => x.id === 'prehosp_md' || x.doc))
      scOrdDoc(g, -L * 0.45, -L * 0.48 - fr * 1.25, Math.PI / 2, fr, T);
    const hand = !luc && !rosc,
      // 胸側與頭側兩個位置；換手時沿著肩膀外側交換
      side = [L * (hand ? 0.22 : -0.5), L * 0.5 + fr * (!hand ? 1.7 : off ? 1.9 : 1.35), -Math.PI / 2],
      head = [L * 1.1 + fr * (off ? 1.9 : 1.35), 0, -Math.PI],
      sw = hand ? B.sw : 0,
      mv = sw > 0 && sw < 1;
    for (const i of [0, 1]) {
      // 第一位是高級救護員；一輪一輪輪流壓胸
      const at = hand ? (i + B.n) % 2 : i,
        a = at ? head : side,
        b = at ? side : head,
        bow = Math.sin(sw * Math.PI) * L * 0.5;
      tacMan(g, a[0] + (b[0] - a[0]) * sw + bow * (at ? -0.3 : 1.5), a[1] + (b[1] - a[1]) * sw + bow * (at ? -0.2 : 1.3), fr, '#f3c43b', a[2] + (b[2] - a[2]) * sw, {
        role: 'ems',
        t: T,
        act: hand && !at && !off && !mv ? 'aid' : '',
        pose: off || mv ? '' : 'hands',
        step: mv ? Math.sin(T * 9) : 0,
        kit: undefined,
        emsR: !i && u.mode === 'ALS' ? 'als' : '',
      }); // prettier-ignore
    }
    const hd = onMap ? mapUnitVisual(u, c).hd : u.hd || 0;
    if (!off) scOrdLabel(g, inc, L, hd, c, { L: ords, ...od });
    if (off && c >= 70) {
      // 字保持水平
      g.translate(-L * 2.2, -L * 1.5);
      g.rotate(-hd);
      scCprSay(g, 0, -10, B.zap ? '電擊！' : '分析心律，離開病人', B.zap ? '#fca5a5' : '#fde68a');
    }
  });
}
