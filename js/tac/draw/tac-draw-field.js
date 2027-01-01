// 水域與山域救援的穿著：下水救援穿防寒衣、救生衣、水域頭盔；山搜穿橘色救助服、岩盔、大背包
// 只管畫面；滅火、救助編組在這兩種現場不穿消防衣、不背氣瓶（救護、防災士、軍警照原本的畫法）
'use strict';

/** 這個現場的消防、救助隊員該穿哪一種：'water'｜'wild'｜''（照常穿消防衣） @param {any} B @returns {string} */
const tacFieldWear = (B) => (B.water ? 'water' : B.sar ? 'wild' : '');

/** 山搜背包的顏色 */
const TAC_FIELD_BAG = ['#37475a', '#8c2f2a', '#3f5a3a', '#26415c'];

/** 畫一位穿水域或山域裝備的隊員：面向 +x、半徑 r，軀幹與手腳的畫法和 tacManBody 共用 @param {any} g @param {number} r @param {any} opt 同 tacMan */
function tacManField(g, r, opt) {
  const wet = opt.field === 'water',
    low = opt.low || 0,
    act = opt.act || '',
    pose = act || opt.pose || '',
    step = act ? 0 : opt.step || 0,
    who = tacPWho(opt.id),
    fine = tacPFine(g, r),
    { E, R, L } = tacPBrush(g, r),
    suit = opt.rookie ? '#2b3447' : wet ? '#20303f' : '#d9571f',
    boot = wet ? '#0f1720' : '#4a3526',
    glove = wet ? '#111827' : '#2a1d14',
    cuff = wet ? '#e8452c' : '#e5e7eb';
  if (low) tacPLowShadow(g, r, low);
  else tacPShadow(g, r);
  if (low) tacPLowLegs(g, r, low, step, suit, boot);
  else tacPFeet(g, r, step, boot, null);
  if (low > 1 && !pose) tacPLowArms(g, r, step, suit, glove, undefined, cuff);
  else tacPArms(g, r, pose, step, suit, glove, undefined, opt.t || 0, cuff);
  tacPLowBody(g, r, low, () => {
    tacPTorso(g, r, suit, 'rgba(0,0,0,.4)');
    tacPClip(g, r, () => {
      if (wet) {
        // 救生衣：前後浮力塊露出肩膀，兩條肩帶、背後反光條
        R(-0.74, -0.9, 1.42, 1.8, '#a83a12', 0.2);
        R(-0.7, -0.86, 1.34, 1.72, '#f2792b', 0.18);
        R(-0.62, -0.8, 0.16, 1.6, '#f1f5f9');
        for (const s of [-1, 1]) {
          R(-0.4, s * 0.6 - 0.06, 0.9, 0.12, '#1f2937', 0.03);
          if (fine) R(0.3, s * 0.36 - 0.13, 0.28, 0.26, 'rgba(0,0,0,.2)', 0.05);
        }
      } else {
        // 救助服：肩上銀色反光帶
        R(0.24, -1.2, 0.1, 2.4, '#e5e7eb');
        for (const s of [-1, 1]) R(-0.7, s * 0.98 - 0.16, 1.4, 0.32, '#1f2a44');
      }
      if (opt.rookie) R(0.36, -1.2, 0.12, 2.4, '#16a34a');
    });
    if (wet) {
      // 胸前拋繩袋、救生刀與哨子
      if (fine) {
        R(0.34, who.side * 0.56 - 0.07, 0.3, 0.14, '#facc15', 0.05);
        L([0.3, -who.side * 0.5, 0.52, -who.side * 0.42], 0.07, '#e5e7eb');
      }
    } else if (!low) {
      // 大背包：頂袋、兩側壓縮帶，外面掛睡墊或繩圈
      const bag = TAC_FIELD_BAG[Math.floor(hsh((opt.id | 0) + 1, 41) * 4) % 4];
      for (const s of [-1, 1]) L([-0.5, s * 0.5, 0.34, s * 0.56], 0.13, '#111827');
      R(-1.36, -0.66, 0.98, 1.32, 'rgba(0,0,0,.45)', 0.24);
      R(-1.3, -0.6, 0.88, 1.2, bag, 0.22);
      R(-0.78, -0.5, 0.34, 1.0, 'rgba(255,255,255,.14)', 0.14);
      if (fine) {
        for (const s of [-1, 1]) R(-1.24, s * 0.3 - 0.04, 0.5, 0.08, 'rgba(0,0,0,.35)');
        R(-1.16, -0.1, 0.16, 0.2, '#e7f59a', 0.03);
      }
      if (opt.lead) R(-1.52, -0.62, 0.24, 1.24, '#5b7fa6', 0.12);
      else {
        g.strokeStyle = '#f3c43b';
        g.lineWidth = Math.max(0.5, r * 0.09);
        g.beginPath();
        g.ellipse(-1.0 * r, who.side * 0.5 * r, r * 0.26, r * 0.2, 0, 0, TAU);
        g.stroke();
      }
    }
  });
  tacPLowHead(g, r, low, () => {
    if (fine) tacPHairBack(g, r, who);
    // 無帽簷的圓頂盔：隊長白色，其他人黃色（水域）或紅色（山域）；菜鳥灰白
    const hc = opt.rookie ? '#d1d5db' : opt.lead ? '#f8fafc' : wet ? '#f2c230' : '#dc3a2c';
    E(0.04, 0, 0.55, 0.52, 'rgba(0,0,0,.5)');
    E(0.06, 0, 0.5, 0.47, hc);
    for (const s of wet ? [-1, 1] : [-1, 0, 1]) R(-0.24, s * 0.2 - 0.035, 0.46, 0.07, 'rgba(0,0,0,.32)', 0.03);
    if (wet) for (const s of [-1, 1]) E(0.02, s * 0.46, 0.16, 0.08, '#1f2937'); // 護耳
    R(0.44, -0.13, 0.14, 0.26, wet ? '#e2e8f0' : '#1f2937', 0.04); // 頭燈
    tacPGloss(g, r, 0.08, 0.4);
  });
  tacPProp(g, r, act, opt.t || 0, opt.gl);
}
