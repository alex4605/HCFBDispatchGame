// 躺著的人：倒地或受困、臥床、擔架與白布覆蓋；醫院病床與歷史性案件的醫療站也用同一套身體
'use strict';

/**
 * 躺著的身體：頭朝 +x、腳朝 -x，身長約 1.9 L0（再乘上身高）；衣著與髮型見 civLook
 * @param {CanvasRenderingContext2D} g @param {number} L0 @param {any} k civLook 的結果
 * @param {{ lie?: string, pale?: number, br?: number, wave?: number, gown?: string, blanket?: string, fold?: number, cast?: number, face?: number, tied?: number, chest?: number }} o
 *   lie 姿勢（supine 仰躺、side 側躺、prone 趴著）、pale 臉色蒼白、br 呼吸起伏、wave 舉手求救的擺動、gown 病人服顏色、
 *   blanket 被子顏色、fold 被子上緣位置、cast 1 為一腳打石膏露在被子外、
 *   chest 1 為剪開上衣急救或做心電圖、雙手放身側（未成年維持衣物，見 tac-draw-pack.js），
 *   tied 為四肢被約束（一手在頭側、一手在身側），數值是掙扎幅度
 */
function civLie(g, L0, k, o) {
  // 高矮：頭的位置不變，腳往上縮；胖瘦：肩、腰與肚子的寬度
  const L = L0 * k.ht,
    wd = k.wd;
  const lie = o.lie || 'supine',
    skin = o.pale ? '#e9d8cd' : k.skin,
    bare = !!o.chest && !civCover(k),
    top = bare ? skin : o.gown || k.coat,
    br = o.br || 0,
    limb = (/** @type {number[]} */ p, /** @type {number} */ w, /** @type {string} */ c) => {
      g.strokeStyle = c;
      g.lineWidth = L * w;
      g.beginPath();
      g.moveTo(L * p[0], L * p[1]);
      for (let i = 2; i < p.length; i += 2) g.lineTo(L * p[i], L * p[i + 1]);
      g.stroke();
    },
    dot = (
      /** @type {number} */ x,
      /** @type {number} */ y,
      /** @type {number} */ a,
      /** @type {number} */ b,
      /** @type {string} */ c,
    ) => {
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(L * x, L * y, L * a, L * b, 0, 0, TAU);
      g.fill();
    };
  g.save();
  g.translate(0.64 * (L0 - L), 0);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  // 雙腿：仰躺微開、側躺彎曲、趴著一腳彎起；病人服露小腿
  const legs = lie === 'side' ? [[-0.12, 0.02, -0.42, 0.24, -0.78, 0.1], [-0.12, -0.08, -0.36, 0.16, -0.7, -0.02]] : lie === 'prone' ? [[-0.12, -0.12, -0.46, -0.16, -0.86, -0.14], [-0.12, 0.12, -0.38, 0.34, -0.66, 0.2]] : [[-0.12, -0.11, -0.5, -0.17, -0.88, -0.15], [-0.12, 0.11, -0.48, 0.22, -0.84, 0.22]]; // prettier-ignore
  const legC = o.gown || k.bare ? skin : k.pant;
  legs.forEach((p, i) => {
    if (o.blanket && !(o.cast && !i)) return;
    limb(p, 0.19, o.cast && !i ? '#f8fafc' : legC);
    const [fx, fy] = p.slice(-2);
    dot(fx - 0.06, fy, 0.1, 0.07, o.gown || o.cast || k.wear === 'pj' ? skin : civShoe(k));
  });
  const kj = o.tied ? Math.sin(performance.now() / 75) * o.tied * 0.05 : 0;
  if (k.skirt && !o.gown && !o.blanket) {
    // 百褶裙：腰到膝上
    g.fillStyle = k.skc || k.un.low;
    g.beginPath();
    g.moveTo(-L * 0.12, -L * 0.2);
    g.lineTo(-L * 0.46, -L * 0.31);
    g.lineTo(-L * 0.46, L * 0.33);
    g.lineTo(-L * 0.12, L * 0.21);
    g.closePath();
    g.fill();
    for (const i of [-2, -1, 0, 1, 2]) limb([-0.2, i * 0.07, -0.46, i * 0.11], 0.012, 'rgba(255,255,255,.35)');
  }
  // 手臂：先畫在身體下面，仰躺時一手放在肚子上
  const short = !!o.gown || bare || CIV_SHORT.has(k.cut),
    sl = short ? skin : top,
    arm = (/** @type {number[]} */ p) => {
      limb(p, short ? 0.12 : 0.15, sl);
      if (short) limb([p[0], p[1], (p[0] + p[2]) / 2, (p[1] + p[3]) / 2], 0.17, top);
      const [hx, hy] = p.slice(-2);
      dot(hx, hy, 0.075, 0.065, skin);
    },
    w = o.wave || 0;
  if (lie === 'prone') {
    arm([0.32, -0.26, 0.5, -0.44, 0.76, -0.3]);
    arm([0.32, 0.26, 0.12, 0.44, -0.12, 0.4]);
  } else if (o.tied !== undefined) {
    arm([0.32, -0.28, 0.42, -0.46, 0.66 + kj, -0.42]);
    arm([0.3, 0.27, 0.1, 0.44, -0.16 - kj, 0.42]);
  } else if (lie === 'supine') arm(o.wave === undefined ? [0.32, -0.28, 0.08, -0.4, -0.14, -0.34] : [0.32, -0.28, 0.46, -0.44, 0.66 + w, -0.54 + w * 0.5]); // prettier-ignore
  // 軀幹：肩寬腰窄
  const sh = (lie === 'side' ? 0.23 : k.fem ? 0.28 : 0.31) * (0.5 + wd * 0.5) + br,
    wa = Math.max(0.14, (lie === 'side' ? 0.17 : k.fem ? 0.2 : 0.23) * (wd * 2.1 - 1.1));
  g.beginPath();
  g.moveTo(L * 0.43, -L * 0.12);
  g.quadraticCurveTo(L * 0.42, -L * sh, L * 0.24, -L * sh);
  g.quadraticCurveTo(L * 0.02, -L * wa, -L * 0.2, -L * (wa + 0.03));
  g.quadraticCurveTo(-L * 0.27, 0, -L * 0.2, L * (wa + 0.03));
  g.quadraticCurveTo(L * 0.02, L * wa, L * 0.24, L * sh);
  g.quadraticCurveTo(L * 0.42, L * sh, L * 0.43, L * 0.12);
  g.closePath();
  g.fillStyle = top;
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.3)';
  g.lineWidth = L * 0.035;
  g.stroke();
  g.save();
  g.clip();
  const R = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ rw, /** @type {number} */ rh, /** @type {string} */ c) => { g.fillStyle = c; g.fillRect(L * x, L * y, L * rw, L * rh); }; // prettier-ignore
  if (bare) civChestOpen(R, k, skin);
  else if (o.gown) {
    // 病人服：小點與交叉的領口
    for (let i = 0; i < 12; i++)
      R(-0.18 + (i % 4) * 0.16, -0.26 + Math.floor(i / 4) * 0.22 + (i % 2) * 0.08, 0.035, 0.035, 'rgba(37,99,235,.45)');
  } else if (k.cut === 'mil') tacPCamo(g, -L * 0.3, -L * 0.36, L * 0.76, L * 0.72, k.mil.pal, L * 0.09);
  else if (k.cut === 'stripe') for (let i = 0; i < 4; i++) R(-0.2 + i * 0.16, -0.4, 0.07, 0.8, 'rgba(255,255,255,.42)');
  else if (k.cut === 'plaid')
    for (let i = 0; i < 4; i++) (R(-0.2 + i * 0.17, -0.4, 0.035, 0.8, 'rgba(0,0,0,.28)'), R(-0.3, -0.27 + i * 0.17, 0.8, 0.03, 'rgba(255,255,255,.32)')); // prettier-ignore
  else if (k.cut === 'open' && lie === 'supine') R(-0.26, -0.1, 0.6, 0.2, '#e9e4d8');
  else if (k.cut === 'shirt' && lie === 'supine') R(-0.26, -0.015, 0.68, 0.03, 'rgba(255,255,255,.6)');
  else if (k.cut === 'unim')
    (R(0.3, -0.13, 0.1, 0.26, '#cfd8e3'), R(-0.08, -0.03, 0.4, 0.06, k.un.tie), R(0.14, 0.08, 0.1, 0.1, 'rgba(30,41,59,.2)')); // prettier-ignore
  else if (k.cut === 'unif')
    (R(0.22, -0.3, 0.2, 0.6, k.un.col), R(0.24, -0.3, 0.025, 0.6, 'rgba(255,255,255,.8)'), dot(0.2, -0.05, 0.05, 0.05, k.un.tie), dot(0.2, 0.05, 0.05, 0.05, k.un.tie)); // prettier-ignore
  else if (k.cut === 'pe')
    (R(-0.1, -0.4, 0.4, 0.18, '#f1f5f9'), R(-0.1, 0.22, 0.4, 0.18, '#f1f5f9'), R(0.12, -0.2, 0.05, 0.4, 'rgba(255,255,255,.85)')); // prettier-ignore
  else if (k.cut === 'hood') dot(0.4, 0, 0.14, 0.2, 'rgba(0,0,0,.22)');
  else civWearLie(k, R, lie === 'supine');
  g.restore();
  // 放在身體上面的那隻手
  if (lie === 'side') {
    arm([0.28, 0.12, 0.34, 0.38, 0.58, 0.32]);
    arm([0.26, -0.04, 0.14, 0.3, 0.36, 0.4]);
  } else if (lie === 'supine' && o.tied === undefined)
    arm(o.chest ? [0.32, 0.28, 0.08, 0.4, -0.14, 0.36] : [0.3, 0.27, 0.06, 0.36, 0.0, 0.08]);
  if (o.blanket) {
    // 被子：上緣反折、中間一道腿的摺痕
    const f = o.fold === undefined ? 0.02 : o.fold;
    // 被子大小跟著床，不跟著人
    g.save();
    g.translate(-0.64 * (L0 - L), 0);
    g.fillStyle = o.blanket;
    scRR(g, -L0 * 0.95, -L0 * 0.36, L0 * (0.95 + f), L0 * 0.72, L0 * 0.07);
    if (o.cast) {
      // 打石膏的腳露在外面
      g.fill();
      limb(legs[0], 0.2, '#f8fafc');
      limb([-0.5, -0.17, -0.5, -0.16], 0.21, '#e2e8f0');
      dot(-0.95, -0.15, 0.06, 0.07, skin);
    } else g.fill();
    g.fillStyle = 'rgba(255,255,255,.5)';
    g.fillRect(L0 * (f - 0.11), -L0 * 0.36, L0 * 0.11, L0 * 0.72);
    g.strokeStyle = 'rgba(15,23,42,.14)';
    g.lineWidth = L * 0.03;
    g.beginPath();
    g.moveTo(L * (f - 0.16), L * 0.02);
    g.quadraticCurveTo(-L * 0.5, L * (lie === 'side' ? 0.2 : 0.05), -L * 0.88, 0);
    g.stroke();
    if (wd > 1.1) {
      // 被子下的肚子
      g.fillStyle = 'rgba(15,23,42,.07)';
      g.beginPath();
      g.ellipse(L * (f - 0.24), 0, L * 0.16, L * 0.26, 0, 0, TAU);
      g.fill();
    }
    g.restore();
  }
  // 頭：仰躺看得到臉（閉眼、嘴），側躺與趴著多半是頭髮
  // 小朋友的頭占身體的比例較大
  const hx = 0.64,
    hk = civHeadK(k);
  g.translate(L * hx * (1 - hk), 0);
  g.scale(hk, hk);
  if (CIV_EARLESS.has(k.hs)) dot(hx + 0.08, 0, 0.21, k.hs === 'long' || k.hs === 'half' ? 0.28 : 0.25, k.hair);
  else if (k.hs === 'braid' || k.hs === 'high')
    limb([hx + 0.1, -0.08, hx + 0.2, -0.24, hx + 0.04, -0.34], 0.09, k.hair);
  else if (k.hs === 'twin') for (const s of [-1, 1]) limb([hx + 0.06, s * 0.16, hx + 0.02, s * 0.33], 0.1, k.hair);
  else if (k.hs === 'pony') limb([hx + 0.12, 0.08, hx + 0.24, 0.24], 0.1, k.hair);
  else if (k.hs === 'bun') dot(hx + 0.23, 0, 0.09, 0.1, k.hair);
  dot(0.45, 0, 0.09, 0.08, skin);
  if (lie === 'prone') {
    dot(hx, 0, 0.2, 0.19, k.hair);
    dot(hx - 0.02, -0.18, 0.07, 0.05, skin);
  } else {
    const sy = lie === 'side' ? 0.05 : 0;
    dot(hx + 0.05, -sy, 0.2, 0.2, k.hair);
    dot(hx - 0.02, sy, 0.17, 0.165, skin);
    if (k.hs === 'buzz' || k.hs === 'bald' || k.hs === 'balding') dot(hx + 0.06, sy, 0.13, 0.15, skin);
    if (lie === 'supine') {
      limb([hx + 0.02, -0.1, hx + 0.02, -0.05], 0.025, 'rgba(41,28,20,.8)');
      limb([hx + 0.02, 0.05, hx + 0.02, 0.1], 0.025, 'rgba(41,28,20,.8)');
      limb([hx - 0.1, -0.035, hx - 0.1, 0.035], 0.022, o.pale ? '#8b7a86' : '#a8574b');
      if (k.old) limb([hx + 0.09, -0.07, hx + 0.09, 0.07], 0.015, 'rgba(90,60,40,.4)');
    } else limb([hx + 0.02, 0.12, hx + 0.02, 0.16], 0.025, 'rgba(41,28,20,.8)');
  }
  g.restore();
}

/** 生命徵象微血條：低於 95% 才顯示 @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} L @param {number} vh */
function tacVicBar(g, x, y, L, vh) {
  if (vh >= 0.95) return;
  const bw = Math.max(14, L * 1.7),
    bx = x - bw / 2;
  g.fillStyle = 'rgba(0,0,0,.7)';
  g.fillRect(bx, y, bw, 2.8);
  g.fillStyle = vh > 0.6 ? '#5dcaa5' : vh > 0.35 ? '#f59e0b' : '#ef4444';
  g.fillRect(bx, y, bw * Math.max(0, Math.min(1, vh)), 2.8);
}

/** 明顯死亡：白布覆蓋輪廓 @param {CanvasRenderingContext2D} g @param {number} L @param {boolean} pol 警方到場後放鑑識標示牌 */
function tacVicSheet(g, L, pol) {
  // 明顯死亡：白布覆蓋輪廓＋布摺陰影＋鑑識標記（01）與靜止警戒框
  g.fillStyle = 'rgba(0,0,0,.38)';
  g.beginPath();
  g.ellipse(1, 1.8, L * 1.04, L * 0.5, 0, 0, TAU);
  g.fill();
  // 白布覆蓋本體（頭側微隆、腳側略收）
  g.fillStyle = '#f1f5f9';
  scRR(g, -L * 0.96, -L * 0.42, L * 1.92, L * 0.84, L * 0.34);
  g.fill();
  g.strokeStyle = '#94a3b8';
  g.lineWidth = Math.max(0.8, L * 0.08);
  g.stroke();
  // 頭部覆蓋隆起與自然布褶
  g.fillStyle = '#e2e8f0';
  g.beginPath();
  g.ellipse(L * 0.56, 0, L * 0.26, L * 0.22, 0, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(100,116,139,.48)';
  g.lineWidth = Math.max(0.6, L * 0.06);
  g.beginPath();
  g.moveTo(L * 0.24, -L * 0.34);
  g.quadraticCurveTo(L * 0.16, 0, L * 0.28, L * 0.34);
  g.moveTo(-L * 0.32, -L * 0.36);
  g.quadraticCurveTo(-L * 0.4, 0, -L * 0.26, L * 0.36);
  g.stroke();
  // 鑑識標示牌（警方到場保全或刑案）
  if (pol) {
    g.fillStyle = '#facc15';
    g.fillRect(L * 0.92, -L * 0.62, L * 0.42, L * 0.36);
    g.strokeStyle = '#854d0e';
    g.lineWidth = 0.7;
    g.strokeRect(L * 0.92, -L * 0.62, L * 0.42, L * 0.36);
  }
}

/**
 * 俯視受困、待救民眾：pose 為 lie 倒地（still 為熟睡，不揮手）、bed 臥床、crib 新生兒的嬰兒床、carry 擔架、doa 明顯死亡、stand 站立、crouch／sit 蹲坐；vh 為生命值
 * carry 另有 pack 包裝（見 emsPack）、cpr 急救中（敞開上衣、貼去顫貼片、胸口不綁帶子）、aed 電擊器的位置
 * @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} sc @param {number} ang @param {any} [opt]
 */
function tacVicDraw(g, x, y, sc, ang, opt = {}) {
  const pose = opt.pose || 'lie',
    sd = Math.abs((opt.seed || 0) | 0),
    vh = opt.vh === undefined ? 1 : opt.vh,
    T = opt.T || 0,
    L = sc;
  g.save();
  g.translate(x, y);
  g.rotate(ang || 0);
  if (pose === 'stand' || pose === 'crouch' || pose === 'sit') {
    tacCivFig(g, sc, {
      ...opt,
      seed: sd,
      T,
      arms: opt.arms || (opt.wave ? (sd % 3 ? 'wave' : 'both') : pose === 'stand' ? '' : 'crouch'),
      crouch: pose !== 'stand',
    });
    g.restore();
    if (opt.vh !== undefined) tacVicBar(g, x, y + L * 1.6, L, vh);
    return;
  }
  if (pose === 'crib' || (opt.crib && pose === 'carry')) {
    // 新生兒：整台嬰兒床推出來
    civCrib(g, L, sd, T);
    g.restore();
    if (pose === 'crib') tacVicBar(g, x, y + L * 0.56, L, vh);
    return;
  }
  if (pose === 'doa') {
    tacVicSheet(g, L, !!opt.pol);
    g.restore();
    return;
  }
  const crit = vh < 0.5,
    pu = 0.5 + 0.5 * Math.sin(T * (crit ? 7 : 3.5) + sd),
    k = civLook(sd, opt),
    br = Math.sin(T * (crit ? 3.4 : 1.8) + sd) * 0.012,
    pale = crit ? 1 : 0;
  if (pose === 'bed') {
    // 床架、床墊、枕頭；蓋著棉被
    g.fillStyle = 'rgba(0,0,0,.34)';
    scRR(g, -L * 1.08 + 1.5, -L * 0.58 + 1.5, L * 2.18, L * 1.16, L * 0.16);
    g.fill();
    g.fillStyle = '#dce4ec';
    scRR(g, -L * 1.08, -L * 0.58, L * 2.18, L * 1.16, L * 0.16);
    g.fill();
    g.strokeStyle = crit ? 'rgba(239,68,68,' + (0.45 + 0.45 * pu).toFixed(2) + ')' : 'rgba(70,85,105,.65)';
    g.lineWidth = crit ? 1.4 : 0.9;
    g.stroke();
    g.fillStyle = '#8b6b4c';
    g.fillRect(L * 1.0, -L * 0.58, L * 0.1, L * 1.16);
    g.fillStyle = '#f8fafc';
    scRR(g, L * 0.46, -L * 0.36, L * 0.48, L * 0.72, L * 0.12);
    g.fill();
    civLie(g, L, k, { lie: sd % 4 === 1 ? 'side' : 'supine', pale, br, blanket: ['#7ca8c9', '#c98f9d', '#9bb58a', '#b9a27c'][sd % 4], fold: 0.06 }); // prettier-ignore
    if (opt.baby) civBaby(g, L * 0.3, L * 0.4, 0, L * 0.3, sd, T);
    g.restore();
    tacVicBar(g, x, y + L * 0.72, L, vh);
    return;
  }
  if (pose === 'carry') {
    // 橘色／鋁合金救護擔架＋固定帶（opt.bed === 'none'：擔架由呼叫端另畫，例如救護車推床）
    if (opt.bed !== 'none' && !opt.pack) {
      g.fillStyle = 'rgba(0,0,0,.38)';
      scRR(g, -L * 1.05 + 1, -L * 0.52 + 1, L * 2.1, L * 1.04, L * 0.2);
      g.fill();
      g.fillStyle = '#e5e7eb';
      scRR(g, -L * 1.05, -L * 0.52, L * 2.1, L * 1.04, L * 0.2);
      g.fill();
      g.strokeStyle = '#d97706';
      g.lineWidth = Math.max(1.2, L * 0.12);
      g.stroke();
    }
    if (opt.pack) tacPackUnder(g, L, opt.pack);
    civLie(g, L, k, { pale, br: opt.cpr ? 0 : br, chest: opt.cpr ? 1 : 0 });
    if (opt.cpr) civPads(g, L, k, opt.aed);
    if (opt.pack) tacPackOver(g, L, opt.pack, !!opt.cpr);
    else
      for (const sx of opt.cpr ? [-0.66, -0.4] : [-0.56, -0.24, 0.16]) tacPackStrap(g, L, sx + 0.05, 0.44, 'rgba(30,41,59,.78)', '#ea580c'); // prettier-ignore
    if (opt.baby) civBaby(g, L * 0.16, 0, 0, L * 0.3, sd, T);
    g.restore();
    return;
  }
  // 倒地：外圈標示危急程度；危急的多半趴著或側躺，還清醒的仰躺舉手求救
  g.strokeStyle = crit
    ? 'rgba(239,68,68,' + (0.35 + 0.45 * pu).toFixed(2) + ')'
    : 'rgba(251,191,36,' + (0.22 + 0.32 * pu).toFixed(2) + ')';
  g.lineWidth = Math.max(1.1, L * 0.1);
  g.beginPath();
  g.ellipse(0, 0, L * 1.12, L * 0.72, 0, 0, TAU);
  g.stroke();
  g.fillStyle = 'rgba(0,0,0,.32)';
  g.beginPath();
  g.ellipse(1, 1.5, L * 0.94, L * 0.42, 0, 0, TAU);
  g.fill();
  const lie = crit ? ['prone', 'side', 'supine'][sd % 3] : sd % 4 === 3 ? 'side' : 'supine';
  civLie(g, L, k, { lie, pale, br, wave: !crit && !opt.still && lie === 'supine' ? Math.sin(T * 5 + sd) * 0.14 : undefined }); // prettier-ignore
  if (opt.baby) civBaby(g, L * 0.2, L * 0.48, 0, L * 0.3, sd, T);
  g.restore();
  // 生命徵象微血條（低於 95% 時顯示，方便判讀優先搶救）
  tacVicBar(g, x, y + L * 0.78, L, vh);
}
