// 人物俯視圖的共用細節：立體感、每個人的身形差異、隨身小裝備與消防頭盔（人形本體在 tac-draw-crew.js、tac-draw-man.js）
// 細節只在人物夠大時才畫，遠看維持原本的筆數；外觀由編號決定，不用亂數，也不影響模擬
'use strict';

/** 人物半徑在螢幕上至少幾個像素才畫小配件 */
const TAC_P_FINE = 9;
/** 現在的縮放下看不看得清楚小配件 @param {any} g @param {number} r */
function tacPFine(g, r) {
  const m = g.getTransform && g.getTransform();
  return r * (m ? Math.hypot(m.a, m.b) || 1 : 1) >= TAC_P_FINE;
}
/** 小配件的筆刷：橢圓 E、圓角方塊 R、線 L，座標都以 r 為單位 @param {any} g @param {number} r */
function tacPBrush(g, r) {
  return {
    /** @param {number} x @param {number} y @param {number} a @param {number} b @param {string} c */
    E(x, y, a, b, c) {
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(x * r, y * r, a * r, b * r, 0, 0, TAU);
      g.fill();
    },
    /** @param {number} x @param {number} y @param {number} w @param {number} h @param {string} c @param {number} [d] 圓角 */
    R(x, y, w, h, c, d = 0.05) {
      g.fillStyle = c;
      // 圓角不到一個單位時看不出來，直接畫方塊比較快
      if (d * r < 1) g.fillRect(x * r, y * r, w * r, h * r);
      else {
        scRR(g, x * r, y * r, w * r, h * r, d * r);
        g.fill();
      }
    },
    /** @param {number[]} p 依序的 x、y @param {number} w @param {string} c */
    L(p, w, c) {
      g.strokeStyle = c;
      g.lineWidth = Math.max(0.4, w * r);
      g.beginPath();
      g.moveTo(p[0] * r, p[1] * r);
      for (let i = 2; i < p.length; i += 2) g.lineTo(p[i] * r, p[i + 1] * r);
      g.stroke();
    },
  };
}
/**
 * 第 id 位隊員的身形與習慣：高矮胖瘦、女性、無線電掛哪一邊、腰間帶什麼；沒有編號就用標準身形
 * @param {number | undefined} id
 */
function tacPWho(id) {
  if (id === undefined)
    return { ht: 1, wd: 1, fem: false, side: 1, kit: 0, mark: 0, skin: CIV_SKIN[1], hair: CIV_HAIR[0] };
  const n = Math.abs(id | 0) + 1,
    H = (/** @type {number} */ k) => hsh(n, 820 + k),
    fem = H(0) < 0.22;
  return {
    ht: (fem ? 0.95 : 0.98) + H(1) * 0.06,
    wd: (fem ? 0.92 : 0.96) + H(2) * 0.1,
    fem,
    side: H(3) < 0.5 ? -1 : 1,
    kit: Math.floor(H(4) * 4),
    mark: Math.floor(H(5) * 4),
    skin: CIV_SKIN[Math.floor(H(6) * CIV_SKIN.length)],
    hair: CIV_HAIR[Math.floor(H(7) * CIV_HAIR.length)],
  };
}
/** 每組每人一個固定編號 @param {any} q 小組 @param {number} i 第幾位 */
const tacPId = (q, i) => tacUidN(q.u) * 8 + i;

/** 立體感：兩肩受光、頭在身體上的影子；畫在軀幹之後、頭之前 @param {any} g @param {number} r */
function tacPForm(g, r) {
  const { E } = tacPBrush(g, r);
  for (const s of [-1, 1]) E(0.04, s * 0.8, 0.36, 0.24, 'rgba(255,255,255,.15)');
  E(-0.06, 0.03, 0.66, 0.63, 'rgba(0,0,0,.24)');
}
/** 頭頂的反光：看得出帽殼是圓的 @param {any} g @param {number} r @param {number} [x] @param {number} [k] 強度 */
function tacPGloss(g, r, x = 0, k = 0.34) {
  const { E } = tacPBrush(g, r);
  E(x - 0.1, -0.2, 0.2, 0.11, 'rgba(255,255,255,' + k + ')');
}
/** 深色制服外圈的淡邊，站在暗處也看得出輪廓 @param {any} g @param {number} r @param {string} col @param {number} [k] */
function tacPRim(g, r, col, k = 1) {
  g.strokeStyle = col;
  g.lineWidth = Math.max(0.5, r * 0.09);
  tacPTorsoPath(g, r, k * 1.03);
  g.stroke();
}

/**
 * 消防衣上的小配件：立領、肩上的無線電與麥克風線、胸前手電筒，腰間依人不同帶繩袋、消防斧或工具包
 * @param {any} g @param {number} r @param {ReturnType<typeof tacPWho>} w @param {string} dark 衣服的深色；空字串不畫立領（壓低時頭往前伸，領子會露出來）
 */
function tacPTurnout(g, r, w, dark) {
  const { E, R, L } = tacPBrush(g, r),
    s = w.side;
  if (dark) E(0.06, 0, 0.5, 0.56, dark); // 立領
  // 無線電：肩前一塊，天線往後
  L([0.06, s * 0.82, -0.42, s * 1.0], 0.07, '#0b0f17');
  R(0.02, s * 0.82 - 0.13, 0.3, 0.26, '#111827', 0.06);
  R(0.2, s * 0.82 - 0.05, 0.07, 0.1, '#ef4444', 0.02);
  L([0.3, s * 0.74, 0.5, s * 0.5, 0.52, s * 0.34], 0.06, '#111827');
  // 另一側胸前的直角手電筒
  R(0.36, -s * 0.72 - 0.1, 0.3, 0.2, '#f97316', 0.06);
  R(0.6, -s * 0.72 - 0.08, 0.1, 0.16, '#fef3c7', 0.03);
  if (w.kit === 1) {
    // 腰側繩袋
    R(-0.44, s * 1.06 - 0.17, 0.52, 0.34, '#b91c1c', 0.14);
    L([-0.3, s * 1.06, -0.04, s * 1.06], 0.07, '#fca5a5');
  } else if (w.kit === 2) {
    // 消防斧
    L([-0.72, s * 0.96, 0.12, s * 1.12], 0.1, '#a16207');
    R(-0.86, s * 0.94 - 0.2, 0.18, 0.4, '#cbd5e1', 0.04);
  } else if (w.kit === 3) R(-0.36, s * 1.04 - 0.14, 0.42, 0.28, '#374151', 0.08);
}

/**
 * 消防頭盔：後簷較寬、中央盔脊、前方盔徽、兩側反光片，有人盔側夾著頭燈
 * @param {any} g @param {number} r @param {string} hc 盔色 @param {string} ridge 盔脊顏色
 * @param {ReturnType<typeof tacPWho>} w @param {boolean} fine
 */
function tacPFireHelm(g, r, hc, ridge, w, fine) {
  const { E, R } = tacPBrush(g, r);
  E(-0.1, 0, 0.58, 0.55, 'rgba(0,0,0,.5)');
  E(-0.1, 0, 0.52, 0.5, hc); // 後簷
  E(-0.1, 0, 0.52, 0.5, 'rgba(0,0,0,.2)');
  E(0.02, 0, 0.5, 0.45, hc); // 盔體
  if (fine) {
    for (const s of [-1, 1]) {
      R(-0.34, s * 0.34 - 0.05, 0.22, 0.1, '#e7f59a', 0.02); // 反光片
      R(-0.16, s * 0.19 - 0.025, 0.46, 0.05, 'rgba(0,0,0,.2)', 0.02);
    }
    if (w.mark === 1)
      E(0.1, 0.24, 0.16, 0.1, 'rgba(38,28,20,.4)'); // 燻黑的痕跡
    else if (w.mark === 2) E(-0.14, -0.2, 0.18, 0.1, 'rgba(38,28,20,.32)');
  }
  R(-0.52, -0.075, 0.92, 0.15, ridge, 0.06);
  tacPGloss(g, r, 0.1);
  if (!fine) return;
  R(0.34, -0.13, 0.12, 0.26, '#f1c84b', 0.04); // 盔徽
  if (w.mark !== 3) {
    // 盔側頭燈
    R(0.12, w.side * 0.46 - 0.07, 0.34, 0.14, '#1f2937', 0.05);
    R(0.42, w.side * 0.46 - 0.06, 0.08, 0.12, '#fef9c3', 0.02);
  }
}
/** 頭盔或便帽後面露出來的馬尾、包頭（戴面罩、穿防護衣時收在頭套裡，不畫） @param {any} g @param {number} r @param {ReturnType<typeof tacPWho>} w */
function tacPHairBack(g, r, w) {
  if (!w.fem) return;
  const { E } = tacPBrush(g, r);
  if (w.mark < 2) E(-0.58, 0, 0.19, 0.19, w.hair);
  else E(-0.66, 0.03, 0.32, 0.14, w.hair);
}
/**
 * 救護員身上的東西：兩肩銀色反光帶、肩上無線電、胸前口袋的剪刀與筆燈；高級救護技術員掛聽診器
 * @param {any} g @param {number} r @param {ReturnType<typeof tacPWho>} w @param {boolean} als
 */
function tacPMedic(g, r, w, als) {
  const { E, R, L } = tacPBrush(g, r),
    s = w.side;
  for (const k of [-1, 1]) R(-0.46, k * 0.7 - 0.06, 0.98, 0.12, '#e8eef4', 0.03);
  L([0.1, s * 0.9, -0.36, s * 1.04], 0.07, '#0b0f17');
  R(0.04, s * 0.88 - 0.11, 0.28, 0.22, '#111827', 0.05);
  // 剪刀的橘色握把與筆燈
  E(0.5, -s * 0.52, 0.08, 0.08, '#f97316');
  E(0.5, -s * 0.68, 0.08, 0.08, '#f97316');
  R(0.44, -s * 0.4 - 0.03, 0.2, 0.06, '#e5e7eb', 0.02);
  if (als) {
    g.strokeStyle = '#0f172a';
    g.lineWidth = Math.max(0.5, r * 0.09);
    g.beginPath();
    g.arc(r * 0.1, 0, r * 0.6, -1.15, 1.15);
    g.stroke();
    E(0.62, 0.34, 0.09, 0.09, '#cbd5e1');
  }
}
