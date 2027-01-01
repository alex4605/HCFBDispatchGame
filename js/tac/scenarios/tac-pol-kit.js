// 軍警人員手上與身上的裝備俯視圖：步槍、防彈盾牌、勤務腰帶、反光背心與各人不同的背負裝備（人物本體在 tac-pol-draw.js）
// 隨身裝備由編號決定，只影響畫面
'use strict';

/** 各層級步槍的配色：槍身、護木、槍托、彈匣 @type {Record<string, string[]>} */
const TAC_RIFLE_COL = {
  patrol: ['#141a24', '#1f2733', '#141a24', '#0b0f17'],
  swat: ['#141a24', '#232c3b', '#1b2330', '#0b0f17'],
  npasog: ['#17181b', '#2b2c30', '#1f2024', '#0b0b0d'],
  marine: ['#33342c', '#8a7550', '#8a7550', '#3f3a2c'],
  infantry: ['#252622', '#4e5d34', '#39432a', '#1c1e18'],
  reserve: ['#252622', '#3c423d', '#2e322e', '#1c1e18'],
};
/**
 * 步槍：槍托抵肩、彈匣、護木、槍管與瞄具，槍口朝 +x
 * @param {any} g @param {number} r @param {string} tier @param {number} ln 槍口位置 @param {number} rc 後座位移 @param {boolean} saw 班用機槍 @param {boolean} fine
 */
function tacPolRifle(g, r, tier, ln, rc, saw, fine) {
  const { R, L } = tacPBrush(g, r),
    [body, guard, stock, mag] = TAC_RIFLE_COL[tier] || TAC_RIFLE_COL.patrol,
    hg = ln - 0.52; // 護木前緣
  g.save();
  g.translate(-rc, r * 0.3);
  g.rotate(-0.08);
  if (fine) L([0.1, 0.05, 0.42, 0.42, hg - 0.2, 0.1], 0.06, 'rgba(20,20,18,.75)'); // 背帶
  R(0.72, 0.02, 0.22, saw ? 0.42 : 0.34, mag, 0.05); // 彈匣往旁邊露出來
  if (saw) R(0.62, 0.12, 0.42, 0.34, '#364420', 0.05); // 彈箱
  R(-0.02, -0.13, 0.46, 0.26, stock, 0.07);
  R(0.36, -0.15, 0.72, 0.3, body, 0.05);
  R(1.02, -0.13, hg - 1.02, 0.26, guard, 0.05);
  R(hg, -0.06, ln - hg, 0.12, '#0b0d10', 0.02);
  if (tier === 'npasog')
    R(ln - 0.12, -0.1, 0.5, 0.2, '#0d0d0f', 0.06); // 滅音器
  else R(ln - 0.1, -0.085, 0.12, 0.17, '#0b0d10', 0.02);
  R(0.58, -0.09, 0.36, 0.18, '#475569', 0.05); // 光學瞄具
  if (fine) {
    R(0.86, -0.06, 0.07, 0.12, '#7dd3fc', 0.02);
    for (let x = 1.12; x < hg - 0.08; x += 0.16) R(x, -0.1, 0.05, 0.2, 'rgba(0,0,0,.35)', 0.01);
    L([0.38, -0.1, hg, -0.09], 0.04, 'rgba(255,255,255,.25)');
    if (saw) for (const s of [-1, 1]) L([hg - 0.1, s * 0.08, hg + 0.34, s * 0.3], 0.06, '#1c1e18'); // 兩腳架
  }
  g.restore();
}

/** 防彈盾牌：弧形盾面、邊框、透明觀察窗與白色識別字帶 @param {any} g @param {number} r @param {boolean} fine */
function tacPolShield(g, r, fine) {
  const arc = (/** @type {number} */ R, /** @type {number} */ h, /** @type {number} */ w, /** @type {string} */ c) => {
    g.strokeStyle = c;
    g.lineWidth = r * w;
    g.beginPath();
    g.arc(-r * 0.2, 0, r * R, -h, h);
    g.stroke();
  };
  arc(1.6, 0.8, 0.44, 'rgba(0,0,0,.4)');
  arc(1.56, 0.78, 0.36, '#1e293b');
  arc(1.72, 0.77, 0.1, '#7b8aa0');
  arc(1.58, 0.2, 0.3, '#8fc4ea');
  arc(1.62, 0.16, 0.08, 'rgba(255,255,255,.75)');
  if (!fine) return;
  g.fillStyle = '#f1f5f9';
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      // 盾面兩側的白字遠看就是幾個短劃
      const a = s * (0.36 + i * 0.13);
      g.save();
      g.translate(-r * 0.2 + Math.cos(a) * r * 1.56, Math.sin(a) * r * 1.56);
      g.rotate(a);
      g.fillRect(-r * 0.07, -r * 0.05, r * 0.14, r * 0.1);
      g.restore();
    }
}

/**
 * 員警身上的東西：勤務腰帶上的槍套、手銬與警棍套，肩上無線電與麥克風線、胸前密錄器；
 * viz 是指揮交通、守封鎖線時套的螢光黃反光背心
 * @param {any} g @param {number} r @param {ReturnType<typeof tacPWho>} w @param {boolean} viz @param {boolean} armed 槍拿在手上
 */
function tacPolDuty(g, r, w, viz, armed) {
  const { E, R, L } = tacPBrush(g, r),
    s = w.side;
  if (viz) {
    tacPClip(g, r, () => {
      R(-0.68, -0.96, 1.3, 1.92, '#d9ec3c', 0.34);
      for (const k of [-1, 1]) R(-0.68, k * 0.58 - 0.08, 1.3, 0.16, '#f4f7fa', 0);
      R(-0.56, -0.9, 0.14, 1.8, '#f4f7fa', 0);
      R(0.3, -0.9, 0.1, 1.8, '#f4f7fa', 0);
    });
    R(-0.74, -0.34, 0.2, 0.68, '#1e3a8a', 0.04);
  }
  // 腰帶：右側槍套、左側手銬袋與警棍套
  R(-0.34, 0.9, 0.44, 0.24, '#0d1117', 0.07);
  if (!armed) R(-0.14, 0.94, 0.16, 0.16, '#374151', 0.04);
  R(-0.3, -1.1, 0.24, 0.2, '#0d1117', 0.06);
  R(0.0, -1.08, 0.26, 0.15, '#20262f', 0.06);
  // 肩上麥克風與線
  L([-0.3, s * 0.94, -0.06, s * 0.66, 0.2, s * 0.6], 0.06, '#0b0f17');
  R(0.14, s * 0.56 - 0.1, 0.22, 0.2, '#0b0f17', 0.05);
  // 密錄器
  R(0.44, -s * 0.34 - 0.09, 0.14, 0.18, '#0b0f17', 0.03);
  E(0.54, -s * 0.34, 0.035, 0.035, '#f87171');
}

/**
 * 特勤與國軍各人不同的背負裝備（畫在背後）：0 沒有、1 背包、2 破門槌（特勤）或無線電（國軍）、3 醫護包
 * @param {any} g @param {number} r @param {string} tier @param {number} kd
 */
function tacPolPack(g, r, tier, kd) {
  const { R, L } = tacPBrush(g, r),
    mil = tier === 'marine' || tier === 'infantry' || tier === 'reserve',
    c = tier === 'swat' ? '#26324c' : tier === 'npasog' ? '#303136' : tier === 'marine' ? '#5d6340' : '#56603a';
  if (kd === 1) {
    R(-1.18, -0.5, 0.62, 1.0, 'rgba(0,0,0,.35)', 0.18);
    R(-1.14, -0.46, 0.56, 0.92, c, 0.16);
    L([-0.98, -0.34, -0.98, 0.34], 0.06, 'rgba(0,0,0,.4)');
    R(-1.2, -0.26, 0.2, 0.52, c, 0.06);
  } else if (kd === 2 && mil) {
    R(-1.08, -0.38, 0.5, 0.62, '#3b4330', 0.06);
    R(-0.98, -0.28, 0.14, 0.14, '#9aa58a', 0.03);
    L([-0.9, 0.14, -1.7, 0.5], 0.06, '#14180f');
  } else if (kd === 2) {
    // 破門槌橫揹在背後
    R(-0.96, -0.92, 0.3, 1.84, '#15181f', 0.12);
    R(-1.0, -0.98, 0.38, 0.24, '#8a1f1f', 0.05);
    L([-1.02, 0.1, -1.02, 0.5], 0.07, '#64748b');
  } else if (kd === 3) {
    R(-1.1, -0.44, 0.52, 0.88, c, 0.14);
    R(-1.02, -0.2, 0.26, 0.4, '#e8ecef', 0.04);
    R(-0.93, -0.14, 0.08, 0.28, '#c42b2b', 0);
    R(-1.0, -0.045, 0.22, 0.09, '#c42b2b', 0);
  }
}
/** 一組裡第 i 位背什麼：第三位醫護包、第四位破門槌或無線電，其餘一半揹背包；一組不會好幾個人都揹醫護包 @param {number} i */
const tacPolKd = (i) => [0, 1, 3, 2, 1, 0][i % 6];
