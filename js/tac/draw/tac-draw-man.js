// 人員俯視圖：迷彩、防彈裝備、化學防護衣與整個人的繪製（肢體與手持器材在 tac-draw-crew.js）
'use strict';

// 數位迷彩（依座標雜湊固定色塊，不閃爍）；須先 clip
function tacPCamo(g, x, y, w, h, cols, cell) {
  for (let i = 0, px = x; px < x + w; px += cell, i++)
    for (let j = 0, py = y; py < y + h; py += cell, j++) {
      const hs = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453,
        f = hs - Math.floor(hs);
      g.fillStyle = cols[Math.floor(f * cols.length)];
      g.fillRect(px, py, cell + 0.2, cell + 0.2);
    }
}
// 在軀幹範圍內繪製（clip 到軀幹橢圓）
function tacPClip(g, r, fn, k) {
  g.save();
  tacPTorsoPath(g, r, k);
  g.clip();
  fn();
  g.restore();
}

// RTF 防彈裝備外罩（iiia 軟式防彈衣／plate 快穿複合板甲）；tab 為角色識別色
function tacPArmor(g, r, kind, tab) {
  if (kind === 'plate') {
    g.fillStyle = '#4b4a3f';
    scRR(g, -r * 0.66, -r * 1.0, r * 1.3, r * 2.0, r * 0.26);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.5)';
    g.lineWidth = Math.max(0.5, r * 0.1);
    g.stroke();
    g.strokeStyle = 'rgba(214,211,190,.45)';
    g.lineWidth = Math.max(0.4, r * 0.07);
    g.strokeRect(-r * 0.5, -r * 0.62, r * 0.5, r * 1.24);
    g.strokeRect(r * 0.06, -r * 0.62, r * 0.42, r * 1.24); // 前後插板
    g.strokeStyle = 'rgba(0,0,0,.35)';
    for (let k = -2; k <= 2; k++) {
      g.beginPath();
      g.moveTo(r * 0.1, k * r * 0.24);
      g.lineTo(r * 0.46, k * r * 0.24);
      g.stroke();
    } // MOLLE
    g.fillStyle = '#dc2626';
    g.fillRect(r * 0.2, -r * 0.84, r * 0.24, r * 0.2); // 止血帶
    g.fillStyle = tab;
    g.fillRect(-r * 0.3, -r * 0.96, r * 0.3, r * 0.16);
    g.fillRect(-r * 0.3, r * 0.8, r * 0.3, r * 0.16);
  } else {
    g.fillStyle = '#1f2633';
    scRR(g, -r * 0.6, -r * 0.94, r * 1.16, r * 1.88, r * 0.32);
    g.fill();
    g.strokeStyle = 'rgba(148,163,184,.55)';
    g.lineWidth = Math.max(0.5, r * 0.09);
    g.stroke();
    g.fillStyle = '#e5e7eb';
    g.fillRect(-r * 0.5, -r * 0.7, r * 0.16, r * 1.4); // 背後反光識別條
    g.fillStyle = tab;
    g.fillRect(-r * 0.22, -r * 0.92, r * 0.26, r * 0.16);
    g.fillRect(-r * 0.22, r * 0.76, r * 0.26, r * 0.16);
  }
}
// 防刺背心（救護裝備線）
function tacPStab(g, r) {
  g.fillStyle = '#0f172a';
  scRR(g, -r * 0.62, -r * 0.92, r * 1.24, r * 1.84, r * 0.28);
  g.fill();
  g.strokeStyle = '#38bdf8';
  g.lineWidth = Math.max(0.8, r * 0.12);
  g.stroke();
  g.fillStyle = '#1e293b';
  scRR(g, -r * 0.46, -r * 0.66, r * 0.92, r * 1.32, r * 0.16);
  g.fill();
  g.fillStyle = '#e2e8f0';
  g.fillRect(-r * 0.16, -r * 0.86, r * 0.22, r * 1.72);
  g.fillStyle = '#38bdf8';
  g.fillRect(-r * 0.48, -r * 0.24, r * 0.16, r * 0.48);
  g.fillRect(r * 0.32, -r * 0.24, r * 0.16, r * 0.48);
}
// 彈道頭盔（RTF 防彈裝備附帶）：深灰盔體＋角色色帶
function tacPBallisticHelmet(g, r, band) {
  g.fillStyle = '#273142';
  g.beginPath();
  g.arc(r * 0.06, 0, r * 0.58, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.5)';
  g.lineWidth = Math.max(0.5, r * 0.1);
  g.stroke();
  g.fillStyle = band;
  g.fillRect(-r * 0.5, -r * 0.08, r * 1.0, r * 0.16);
  g.fillStyle = '#0b0f17';
  g.fillRect(r * 0.42, -r * 0.3, r * 0.16, r * 0.6);
}

// 化災防護衣（A：氣密全身式、B：防濺式＋外背 SCBA、C：連身防護衣＋全面罩濾毒罐）
function tacPHaz(g, r, lv, o) {
  // 材質升級（防火纖維）仍用該級的底色，認得出 A／B／C；輕量款顏色較亮
  const lt = o.mat === 2,
    suit =
      lv === 'A'
        ? lt
          ? '#dbe85a'
          : '#c9d63c'
        : lv === 'B'
          ? lt
            ? '#fb923c'
            : '#ea7a1e'
          : lt
            ? '#ffffff'
            : '#eef2f6',
    dark = lv === 'A' ? '#8f9c22' : lv === 'B' ? '#a8530f' : '#b6bfcc';
  const glove = lv === 'C' ? '#22c55e' : lv === 'B' ? '#1f2937' : '#14532d';
  const low = o.low || 0,
    mat = o.mat || 0,
    boot = lv === 'C' ? '#facc15' : '#111827',
    armW = lv === 'A' ? 0.46 : 0.4;
  if (low) tacPLowLegs(g, r, low, o.step, suit, boot, mat ? (lv === 'C' ? '#94a3b8' : '#e2e8f0') : undefined);
  else tacPFeet(g, r, o.step, boot);
  if (low > 1 && !o.pose) tacPLowArms(g, r, o.step, suit, glove, armW);
  else tacPArms(g, r, o.pose, o.step, suit, glove, armW, o.t, lv === 'A' ? '#8f9c22' : '#d8c26a'); // 袖口用膠帶封住
  tacPLowBody(g, r, low, () => {
    tacPHazBody(g, r, lv, suit, dark);
    if (mat) tacPHazMat(g, r, lv, mat);
    if (!low && tacPFine(g, r)) tacPHazKit(g, r, lv, tacPWho(o.id));
  });
  if (lv === 'B')
    tacPCyl(g, r, low, o.cyl || 0); // 外背 SCBA
  else if (lv === 'A' && low) {
    // 趴低時，衣內的氣瓶在背上撐出一條長形隆起
    g.fillStyle = 'rgba(70,82,10,.32)';
    g.beginPath();
    g.ellipse(-r * tacLowMix(low, 0.6, 0.7, 0.86), 0, r * tacLowMix(low, 0.4, 0.5, 0.66), r * 0.36, 0, 0, TAU);
    g.fill();
  }
  tacPLowHead(g, r, low, () => tacPHazHead(g, r, lv, suit, o.ldv || ''));
}
/** 化災衣上的小東西：背後編號布、胸前氣體偵測器、腰間除污粉撲；氣密衣另有排氣閥與斜拉鍊 @param {any} g @param {number} r @param {string} lv @param {ReturnType<typeof tacPWho>} w */
function tacPHazKit(g, r, lv, w) {
  const { E, R, L } = tacPBrush(g, r),
    s = w.side;
  // 肩上的編組色條：同組兩人不同色，遠看分得出誰是誰
  R(-0.34, -s * 0.94 - 0.1, 0.42, 0.2, ['#2563eb', '#dc2626', '#16a34a', '#f8fafc'][w.mark], 0.04);
  if (lv === 'A') {
    E(-0.44, s * 0.56, 0.13, 0.13, '#5f6a14');
    E(-0.44, s * 0.56, 0.07, 0.07, '#1f2937');
    L([0.56, -s * 0.66, 0.66, s * 0.3], 0.07, 'rgba(60,70,10,.75)');
  } else {
    // 胸前偵測器與無線電
    R(0.34, s * 0.62 - 0.12, 0.26, 0.24, '#facc15', 0.05);
    R(0.4, s * 0.62 - 0.07, 0.12, 0.14, '#1f2937', 0.02);
    L([0.3, -s * 0.66, -0.1, -s * 0.84], 0.06, '#111827');
    R(0.24, -s * 0.66 - 0.1, 0.26, 0.2, '#111827', 0.05);
  }
}
/** 防火纖維材質：雙肩深灰耐磨片＋反光條；輕量款肩片較窄、兩條反光 @param {number} mat 1 防火薄膜、2 輕量 */
function tacPHazMat(g, r, lv, mat) {
  tacPClip(
    g,
    r,
    () => {
      const w = r * (mat === 2 ? 0.36 : 0.56);
      g.fillStyle = '#374151';
      g.fillRect(-r, -r * 1.3, r * 2, w);
      g.fillRect(-r, r * 1.3 - w, r * 2, w);
      g.fillStyle = lv === 'C' ? '#94a3b8' : '#f8fafc';
      g.fillRect(-r * 0.56, -r * 1.3, r * 0.13, r * 2.6);
      if (mat === 2) g.fillRect(r * 0.3, -r * 1.3, r * 0.11, r * 2.6);
    },
    lv === 'A' ? 1.1 : 1,
  );
  // 肩片與反光條蓋到了外框，補回來
  tacPTorsoPath(g, r, lv === 'A' ? 1.1 : 1);
  g.strokeStyle = 'rgba(0,0,0,.45)';
  g.lineWidth = Math.max(0.5, r * 0.1);
  g.stroke();
}
function tacPHazBody(g, r, lv, suit, dark) {
  if (lv === 'A') {
    // 氣密衣把 SCBA 包在衣內：背後明顯隆起
    g.fillStyle = dark;
    g.beginPath();
    g.ellipse(-r * 0.5, 0, r * 0.5, r * 0.72, 0, 0, TAU);
    g.fill();
    tacPTorso(g, r, suit, 'rgba(60,70,10,.6)', 1.1);
    g.strokeStyle = dark;
    g.lineWidth = Math.max(0.5, r * 0.08);
    g.beginPath();
    g.moveTo(-r * 0.8, 0);
    g.lineTo(r * 0.2, 0);
    g.stroke(); // 背部拉鍊縫線
    return;
  }
  tacPTorso(g, r, suit, 'rgba(0,0,0,.4)');
  tacPClip(g, r, () => {
    g.fillStyle = dark;
    g.fillRect(-r, -r * 0.06, r * 2, r * 0.12);
    g.fillRect(-r * 0.2, -r * 1.2, r * 0.1, r * 2.4);
  }); // 膠條縫線
  if (lv === 'B') {
    g.strokeStyle = '#4b5563';
    g.lineWidth = Math.max(0.6, r * 0.14);
    g.beginPath();
    g.moveTo(-r * 0.6, -r * 0.5);
    g.lineTo(r * 0.3, -r * 0.7);
    g.moveTo(-r * 0.6, r * 0.5);
    g.lineTo(r * 0.3, r * 0.7);
    g.stroke();
  } // 背帶
}
function tacPHazHead(g, r, lv, suit, ldv) {
  if (lv === 'A') {
    g.fillStyle = suit;
    g.beginPath();
    g.arc(r * 0.18, 0, r * 0.66, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(60,70,10,.6)';
    g.lineWidth = Math.max(0.5, r * 0.08);
    g.stroke();
    g.fillStyle = 'rgba(30,58,95,.85)';
    g.beginPath();
    g.ellipse(r * 0.5, 0, r * 0.28, r * 0.48, 0, 0, TAU);
    g.fill(); // 大面積面窗
    g.fillStyle = 'rgba(224,242,254,.55)';
    g.beginPath();
    g.ellipse(r * 0.56, -r * 0.18, r * 0.08, r * 0.14, 0, 0, TAU);
    g.fill();
    return;
  }
  // 頭罩＋面罩
  g.fillStyle = suit;
  g.beginPath();
  g.arc(r * 0.1, 0, r * 0.6, 0, TAU);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.35)';
  g.lineWidth = Math.max(0.5, r * 0.08);
  g.stroke();
  g.fillStyle = '#1f2937';
  g.beginPath();
  g.ellipse(r * 0.44, 0, r * 0.2, r * 0.34, 0, 0, TAU);
  g.fill();
  if (lv === 'C') {
    g.fillStyle = '#a3a31a';
    g.beginPath();
    g.arc(r * 0.56, -r * 0.3, r * 0.15, 0, TAU);
    g.arc(r * 0.56, r * 0.3, r * 0.15, 0, TAU);
    g.fill();
  } // 雙濾毒罐
  else tacPValve(g, r, ldv);
}

// 消防／救助／救護人員（面向 +x）
// opt：role fire|rescue|ems|tcert（防災士是便服民眾，見 tac-draw-tcert.js）、lead 小隊長、rookie 菜鳥、haz 防護等級（F/A/B/C）、hiRisk RTF／精神急症高危現場、
//      armor iiia|plate、stab 防刺背心、scba、cyl 氣瓶等級、hazMat 防護衣材質、prox 近火防護衣（見 tac-draw-gear.js 的 tacKitOf）、step、kit、pose、down、
//      low 低姿勢 1、爬行 2（可以是中間值，見 tac-draw-low.js）、
//      id 這個人的固定編號（身形與隨身配件，見 tac-draw-form.js 的 tacPWho；沒給就用標準身形）、
//      emsR 救護分工：als 高級救護技術員（金色肩帶＋ALS 臂章）、vol 鳳凰救護義消（淡藍制服＋淡藍帽）
function tacMan(g, x, y, r, col, a, opt) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  const w = opt && opt.id !== undefined ? tacPWho(opt.id) : null;
  if (w) g.scale(w.ht, w.ht * w.wd);
  if (opt && opt.role === 'tcert') tacManTcert(g, r, opt);
  else {
    tacManBody(g, r, col, opt || {});
    skyMan(g, r, true);
  }
  g.restore();
}
function tacManBody(g, r, col, opt) {
  const rookie = !!opt.rookie,
    gs = rookie ? null : hqGearStats();
  const role = opt.role || 'fire',
    haz = opt.haz === 'A' || opt.haz === 'B' || opt.haz === 'C' ? opt.haz : '';
  if (opt.field && !haz && !opt.armor && (role === 'fire' || role === 'rescue')) return tacManField(g, r, opt);
  const armor = opt.hiRisk ? opt.armor || '' : '',
    stab = !!(opt.hiRisk && role === 'ems' && opt.stab);
  const who = tacPWho(opt.id),
    fine = tacPFine(g, r);
  const act = opt.act || '',
    pose = act || opt.pose || '',
    step = act ? 0 : opt.step || 0,
    t = opt.t || 0,
    low = opt.low || 0; // 低姿勢、爬行（見 tac-draw-low.js）
  if (low) tacPLowShadow(g, r, low);
  else tacPShadow(g, r);
  if (haz) {
    tacPHaz(g, r, haz, { id: opt.id, step, pose, t, low, mat: opt.hazMat, cyl: opt.cyl, ldv: gs ? gs.fire.ldv : '' });
    if (armor) tacPLowBody(g, r, low, () => tacPArmor(g, r, armor, '#facc15'));
    tacPProp(g, r, act, t, opt.gl);
    return;
  }
  if (role === 'ems') {
    tacManEms(g, r, gs, {
      pose,
      step,
      t,
      kit: act ? undefined : opt.kit,
      armor,
      stab,
      rookie,
      emsR: opt.emsR || '',
      low,
      who,
      fine,
    });
    tacPProp(g, r, act, t, opt.gl);
    return;
  }
  // ---- 滅火編組（消防衣帽鞋）／救助編組（救助服＋救助盔）／菜鳥（固定訓練裝） ----
  const resc = role === 'rescue' && !rookie,
    lead = !!opt.lead && !rookie;
  // 機場消防車的近火防護衣：1 傳統鍍鋁銀衣、2 輕量複合；菜鳥穿訓練裝
  const prox = resc || rookie ? 0 : opt.prox || 0;
  const blend = !prox && !!(gs && gs.fire.suit === 'blend_drd'),
    gtx = !!(gs && gs.rescue.suit === 'goretex');
  const coat = rookie
    ? '#2b3447'
    : resc
      ? gtx
        ? '#fde047'
        : '#eab308'
      : prox
        ? TAC_PROX_COL[prox - 1]
        : lead
          ? blend
            ? '#d6a321'
            : '#e6b422'
          : blend
            ? '#1d4ed8'
            : '#1e3a8a';
  const trimA = rookie
      ? '#cbd5e1'
      : resc
        ? '#e5e7eb'
        : prox
          ? prox === 2
            ? '#bef264'
            : '#8b95a3'
          : blend
            ? '#d9f99d'
            : lead
              ? '#e5e7eb'
              : '#facc15',
    trimB = blend || resc ? '#f1f5f9' : '#cbd5e1';
  const hi3 = !!(gs && gs.fire.boots === 'hi3') && !resc;
  const glove = resc ? '#111827' : '#2a1d14';
  if (low) tacPLowLegs(g, r, low, step, coat, '#14141a', hi3 ? '#f59e0b' : trimA);
  else tacPFeet(g, r, step, '#14141a', hi3 ? '#f59e0b' : null);
  if (low > 1 && !pose) tacPLowArms(g, r, step, coat, glove, undefined, trimA);
  else tacPArms(g, r, pose, step, coat, glove, undefined, t, trimA);
  const ldv = gs ? gs.fire.ldv : '',
    lite = ldv === 'lite_ldv';
  tacPLowBody(g, r, low, () => {
    tacPTorso(g, r, coat, 'rgba(0,0,0,.4)');
    tacPClip(g, r, () => {
      if (resc && gtx) {
        g.fillStyle = '#1e3a5f';
        g.fillRect(-r, -r * 1.2, r * 0.6, r * 0.5);
        g.fillRect(-r, r * 0.7, r * 0.6, r * 0.5);
      } // 高爾特深藍肩片
      if (prox) tacPProx(g, r, prox);
      // 反光條：背後橫向雙條（高視度／混紡為三條）
      g.fillStyle = trimA;
      g.fillRect(-r * 0.52, -r * 1.2, r * 0.13, r * 2.4);
      g.fillStyle = trimB;
      g.fillRect(-r * 0.36, -r * 1.2, r * 0.06, r * 2.4);
      if (blend || resc) {
        g.fillStyle = trimA;
        g.fillRect(r * 0.22, -r * 1.2, r * 0.1, r * 2.4);
      }
      if (rookie) {
        g.fillStyle = '#16a34a';
        g.fillRect(-r * 0.1, -r * 1.2, r * 0.12, r * 2.4);
      }
    }); // 訓練中心綠色識別條
    if (fine && !armor)
      tacPTurnout(g, r, who, low ? '' : prox ? '#8b95a3' : resc ? '#a16207' : lead ? '#a8780f' : '#16264f');
    if (opt.scba) {
      // SCBA 背帶
      g.strokeStyle = '#1f2937';
      g.lineWidth = Math.max(0.6, r * 0.13);
      g.beginPath();
      g.moveTo(-r * 0.5, -r * 0.62);
      g.lineTo(r * 0.3, -r * 0.72);
      g.moveTo(-r * 0.5, r * 0.62);
      g.lineTo(r * 0.3, r * 0.72);
      g.stroke();
    }
    if (gs && gs.fire.pass === 'tele' && !resc) {
      g.fillStyle = opt.down ? '#ef4444' : '#34d399';
      g.beginPath();
      g.arc(r * 0.18, -r * 0.84, r * 0.17, 0, TAU);
      g.fill();
    } // 遙測救命器
    if (armor) tacPArmor(g, r, armor, resc ? '#facc15' : lead ? '#f8fafc' : '#facc15');
  });
  // 背上的氣瓶要蓋在防彈衣外面；後領的拖拉帶把手在氣瓶與頭盔之間
  if (opt.scba) tacPCyl(g, r, low, opt.cyl || 0);
  if (blend && !resc && !rookie) {
    g.fillStyle = '#ef4444';
    g.fillRect(-r * tacLowMix(low, 0.5, 0.42, 0.44), -r * 0.2, r * 0.22, r * 0.4);
  }
  tacPLowHead(g, r, low, () => {
    // 頭部
    if (fine && !opt.scba) tacPHairBack(g, r, who);
    if (armor) tacPBallisticHelmet(g, r, resc ? '#facc15' : lead ? '#f8fafc' : '#facc15');
    else if (resc) {
      const rh = gs ? gs.rescue.helmet : 'abs',
        hc = rh === 'kevlar' ? '#1f2937' : rh === 'pchdpe' ? '#f97316' : '#f8fafc';
      g.fillStyle = hc;
      g.beginPath();
      g.arc(r * 0.1, 0, r * 0.52, 0, TAU);
      g.fill();
      g.strokeStyle = 'rgba(0,0,0,.4)';
      g.lineWidth = Math.max(0.5, r * 0.08);
      g.stroke();
      g.strokeStyle = rh === 'kevlar' ? '#475569' : 'rgba(0,0,0,.25)';
      g.lineWidth = Math.max(0.4, r * 0.07); // 頂部通風槽
      g.beginPath();
      g.moveTo(-r * 0.24, -r * 0.16);
      g.lineTo(r * 0.3, -r * 0.16);
      g.moveTo(-r * 0.24, r * 0.16);
      g.lineTo(r * 0.3, r * 0.16);
      g.stroke();
      tacPGloss(g, r, 0.1, rh === 'kevlar' ? 0.2 : 0.4);
      if (rh === 'kevlar') {
        g.fillStyle = '#fde047';
        g.beginPath();
        g.arc(r * 0.58, -r * 0.2, r * 0.12, 0, TAU);
        g.arc(r * 0.58, r * 0.2, r * 0.12, 0, TAU);
        g.fill();
      } // 雙軌頭燈
      else if (rh === 'pchdpe') {
        g.fillStyle = '#0f172a';
        g.fillRect(r * 0.4, -r * 0.36, r * 0.18, r * 0.72);
      } // 護目鏡
      else {
        g.fillStyle = '#64748b';
        g.fillRect(r * 0.48, -r * 0.12, r * 0.12, r * 0.24);
      } // 頭燈扣
      if (opt.scba) tacPValve(g, r, ldv);
    } else {
      // 消防頭盔：盔體＋後簷；小隊長白盔紅脊、隊員黃盔；菜鳥灰白盔綠條
      const hc =
        prox && !lead ? '#dfe5ec' : rookie ? '#d1d5db' : lead ? '#f8fafc' : col && col !== '#f3c43b' ? col : '#f3c43b';
      tacPFireHelm(g, r, hc, lead ? '#dc2626' : rookie ? '#16a34a' : 'rgba(0,0,0,.2)', who, fine);
      if (opt.scba) {
        // 近火防護衣是鍍金面窗
        g.fillStyle = prox ? '#d9a21b' : '#111827';
        g.beginPath();
        g.ellipse(r * 0.48, 0, r * (lite ? 0.14 : 0.2), r * (prox ? 0.42 : 0.34), 0, 0, TAU);
        g.fill();
        tacPValve(g, r, ldv);
      } // 面罩與肺力閥
      else {
        g.fillStyle = 'rgba(15,23,42,.55)';
        g.fillRect(r * 0.4, -r * 0.3, r * 0.18, r * 0.6);
      } // 面罩護目鏡
      if (gs && gs.fire.helmet === 'bone') {
        g.fillStyle = '#38bdf8';
        g.beginPath();
        g.arc(r * 0.04, -r * 0.6, r * 0.14, 0, TAU);
        g.arc(r * 0.04, r * 0.6, r * 0.14, 0, TAU);
        g.fill();
      }
    }
  });
  tacPProp(g, r, act, t, opt.gl);
}

/** 近火防護衣的底色：傳統鍍鋁、輕量複合 */
const TAC_PROX_COL = ['#d3dae2', '#aeb9c6'];
/** 近火防護衣的布面（已裁在軀幹內）：傳統款是整片鍍鋁皺褶反光，輕量款雙肩是深藍複合布 */
function tacPProx(g, r, lv) {
  if (lv === 2) {
    g.fillStyle = '#1e3a5f';
    g.fillRect(-r, -r * 1.2, r * 2, r * 0.5);
    g.fillRect(-r, r * 0.7, r * 2, r * 0.5);
    return;
  }
  g.lineWidth = Math.max(0.5, r * 0.09);
  for (let k = -3; k <= 3; k++) {
    g.strokeStyle = k % 2 ? 'rgba(255,255,255,.85)' : 'rgba(100,116,139,.5)';
    g.beginPath();
    g.moveTo(-r * 0.8, k * r * 0.3);
    g.lineTo(-r * 0.1, k * r * 0.3 + r * 0.14);
    g.lineTo(r * 0.8, k * r * 0.3 - r * 0.06);
    g.stroke();
  }
}

// 救護人員：只依救護裝備線變化；RTF／精神急症高危現場另顯示防刺背心或防彈衣
function tacManEms(g, r, gs, o) {
  const e = gs ? gs.ems : { helmet: 'cap', vest: 'std', pants: 'cargo', boots: 'steel', stabVest: 0 };
  const low = o.low || 0,
    boot = e.boots === 'comp' ? '#334155' : '#14141a';
  if (low) tacPLowLegs(g, r, low, o.step, '#1f2a44', boot);
  else tacPFeet(g, r, o.step, boot, e.boots === 'comp' ? '#94a3b8' : null);
  // 鳳凰救護義消：制服比正職救護淡一階的藍，背心款式跟著全市救護裝備線變化
  const vol = o.emsR === 'vol',
    vT = e.vest;
  const sleeve = vol ? '#3d6b9e' : '#1e3a5f',
    glove = vol ? '#93c5fd' : '#60a5fa';
  const cuff = '#dbe4ee';
  if (low > 1 && !o.pose) tacPLowArms(g, r, o.step, sleeve, glove, undefined, cuff);
  else tacPArms(g, r, o.pose, o.step, sleeve, glove, undefined, o.t, cuff);
  tacPLowBody(g, r, low, () => {
    tacPTorso(g, r, vol ? '#3a5a85' : '#1f2a44', 'rgba(0,0,0,.4)');
    g.fillStyle =
      vT === 'hiviz'
        ? vol
          ? '#d9f99d'
          : '#bef264'
        : vT === 'molle'
          ? vol
            ? '#4a7db3'
            : '#1e3a5f'
          : vol
            ? '#60a5fa'
            : '#2563eb';
    g.beginPath();
    g.ellipse(0, 0, r * 0.68, r * 1.0, 0, 0, TAU);
    g.fill();
    if (e.pants === 'fluid') {
      g.strokeStyle = '#cbd5e1';
      g.lineWidth = Math.max(0.5, r * 0.08);
      g.beginPath();
      g.ellipse(0, 0, r * 0.68, r * 1.0, 0, 0, TAU);
      g.stroke();
    }
    if (vT === 'molle') {
      g.fillStyle = '#a3e635';
      g.fillRect(-r * 0.14, -r * 0.9, r * 0.24, r * 1.8);
      g.fillStyle = '#0f172a';
      g.fillRect(r * 0.18, -r * 0.62, r * 0.26, r * 0.4);
      g.fillRect(r * 0.18, r * 0.22, r * 0.26, r * 0.4);
    } else if (vT === 'hiviz') {
      g.fillStyle = '#f8fafc';
      g.fillRect(-r * 0.1, -r * 0.9, r * 0.18, r * 1.8);
    }
    if (o.emsR === 'als' && !o.armor) {
      // 高級救護技術員：金色肩帶橫過雙肩＋紅色 ALS 臂章
      g.fillStyle = '#fbbf24';
      g.fillRect(r * 0.12, -r * 1.0, r * 0.26, r * 2.0);
      g.fillStyle = '#dc2626';
      g.fillRect(-r * 0.2, -r * 1.12, r * 0.36, r * 0.26);
      g.fillRect(-r * 0.2, r * 0.86, r * 0.36, r * 0.26);
    }
    if (o.armor) tacPArmor(g, r, o.armor, '#ef4444');
    else if (o.stab) tacPStab(g, r);
    else {
      // 背後反光條＋生命之星
      g.fillStyle = 'rgba(226,232,240,.85)';
      g.fillRect(-r * 0.5, -r * 0.88, r * 0.12, r * 1.76);
      g.fillStyle = '#f8fafc';
      g.beginPath();
      g.arc(-r * 0.2, 0, r * 0.3, 0, TAU);
      g.fill();
      g.strokeStyle = '#1d4ed8';
      g.lineWidth = Math.max(0.8, r * 0.12);
      g.beginPath();
      for (let k = 0; k < 3; k++) {
        const an = (k * Math.PI) / 3;
        g.moveTo(-r * 0.2 + Math.cos(an) * r * 0.22, Math.sin(an) * r * 0.22);
        g.lineTo(-r * 0.2 - Math.cos(an) * r * 0.22, -Math.sin(an) * r * 0.22);
      }
      g.stroke();
    }
    if (o.fine && !o.armor && !o.stab) tacPMedic(g, r, o.who, o.emsR === 'als');
    // 隨身器材（依組員分工）：0 急救包、1 AED／心電監視器、2 氧氣瓶、3 長背板、4 鏟式擔架（義消）
    const kit = o.kit;
    if (kit === 0) {
      g.fillStyle = '#dc2626';
      scRR(g, -r * 0.35, r * 0.92, r * 0.9, r * 0.5, r * 0.12);
      g.fill();
      g.fillStyle = '#f8fafc';
      g.fillRect(r * 0.02, r * 1.04, r * 0.16, r * 0.26);
      g.fillRect(-r * 0.05, r * 1.11, r * 0.3, r * 0.12);
    } else if (kit === 1) {
      g.fillStyle = '#facc15';
      scRR(g, -r * 0.3, -r * 1.42, r * 0.72, r * 0.52, r * 0.1);
      g.fill();
      g.fillStyle = '#16a34a';
      g.fillRect(-r * 0.15, -r * 1.32, r * 0.42, r * 0.3);
    } else if (kit === 2) {
      g.fillStyle = '#16a34a';
      scRR(g, -r * 1.08, -r * 0.2, r * 0.36, r * 0.9, r * 0.16);
      g.fill();
      g.fillStyle = '#e5e7eb';
      g.fillRect(-r * 1.02, -r * 0.34, r * 0.24, r * 0.16);
    } else if (kit === 3) {
      g.fillStyle = '#f97316';
      scRR(g, -r * 1.15, -r * 0.55, r * 0.3, r * 1.1, r * 0.1);
      g.fill();
    } else if (kit === 4) {
      // 鏟式擔架（Scoop & Run）：兩片可分離的鋁合金骨架
      g.strokeStyle = '#cbd5e1';
      g.lineWidth = Math.max(0.6, r * 0.1);
      g.strokeRect(-r * 1.3, -r * 0.62, r * 0.36, r * 1.24);
      g.beginPath();
      g.moveTo(-r * 1.12, -r * 0.62);
      g.lineTo(-r * 1.12, r * 0.62);
      g.stroke();
      g.fillStyle = '#dc2626';
      g.fillRect(-r * 1.3, -r * 0.7, r * 0.36, r * 0.1);
    }
  });
  tacPLowHead(g, r, low, () => {
    // 頭部：彈道頭盔（防彈裝備）／ABS 救護岩盔／救護便帽
    if (o.armor) {
      tacPBallisticHelmet(g, r, '#ef4444');
      return;
    }
    if (o.fine) tacPHairBack(g, r, o.who);
    const abs = e.helmet === 'abs',
      hr = r * (abs ? 0.52 : 0.48);
    g.fillStyle = abs ? '#f8fafc' : vol ? '#3b82f6' : '#1e3a8a';
    g.beginPath();
    g.arc(r * 0.08, 0, hr, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(15,23,42,.45)';
    g.lineWidth = Math.max(0.5, r * 0.08);
    g.stroke();
    if (abs) {
      g.fillStyle = '#38bdf8';
      g.beginPath();
      g.arc(r * 0.5, 0, r * 0.12, 0, TAU);
      g.fill();
    } else {
      g.fillStyle = vol ? '#1d4ed8' : '#172554';
      g.beginPath();
      g.ellipse(r * 0.5, 0, r * 0.16, r * 0.36, 0, 0, TAU);
      g.fill();
    } // 便帽帽簷
    g.fillStyle = '#dc2626';
    g.fillRect(r * 0.0, -r * 0.06, r * 0.2, r * 0.12);
    g.fillRect(r * 0.04, -r * 0.16, r * 0.12, r * 0.32);
  });
}
