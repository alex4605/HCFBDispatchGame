// 局本部俯視圖（續）：會計室、民力運用科（由 hq-dept-views.js 拆出）
'use strict';
// 3) 會計室（acct）：金庫＋出納櫃台點鈔＋理賠／預算會議
function drawDeptAcct(g, W, H, t) {
  const nextBud = econDailyBudget(S.day + 1, S.rep, S.nst);
  const crashN = (S.crashLog || []).length;
  const lowMoney = S.money < 300; // 單位：萬元（約一日預算）
  hqDeptShell(g, W, H, {
    accent: lowMoney ? '#e2564f' : '#5dcaa5',
    wallTitle: '會計室 · 歲計預算與保險理賠',
    wallSub: '現有經費 ' + fmtMoney(S.money) + ' · 明日預估 ' + fmtMoney(nextBud),
    wallColor: lowMoney ? '#f87171' : '#6ee7b7',
    leftTxt: '在席：會計主任 1 · 出納 1 · 佐理員 2' + (crashN ? ' · 保險公估 1' : ''),
    rightTxt: lowMoney ? '⚠ 經費吃緊 · 撙節會議' : crashN ? '車損理賠紀錄 ' + crashN + ' 件' : '財務收支平穩',
    rightColor: lowMoney ? '#f87171' : crashN ? '#f59e0b' : '#5dcaa5',
    alertTint: lowMoney ? `rgba(239,68,68,${(0.03 + 0.02 * Math.sin(t * 3)).toFixed(3)})` : null,
  });

  // 左側金庫：門開啟、庫內現金綑數對應經費；轉盤緩慢轉動
  const vx = 14,
    vy = 50,
    vw = 64,
    vh = 104;
  hqBox(g, vx, vy, vw, vh, '#2b3036', lowMoney ? '#ef4444' : '#94a3b8', 4);
  hqBox(g, vx + 5, vy + 5, vw - 10, vh - 10, '#15191e', null, 2);
  const bars = Math.min(12, Math.max(0, Math.ceil(S.money / 250)));
  for (let i = 0; i < 12; i++) {
    const col = i % 2,
      row = Math.floor(i / 2),
      x = vx + 10 + col * 24,
      y = vy + vh - 20 - row * 13;
    if (i < bars) {
      hqBox(g, x, y, 20, 10, '#3f7d4e', '#86efac', 1);
      g.fillStyle = '#fef3c7';
      g.fillRect(x + 8, y, 3, 10);
    }
  }
  // 金庫門（右側鉸鏈，向室內打開約 60°；轉盤緩慢轉動）
  g.save();
  g.translate(vx + vw - 2, vy + 4);
  g.rotate(0.75 + 0.05 * Math.sin(t * 0.7));
  hqBox(g, 0, -4, 42, 8, '#4b5563', '#9ca3af', 2);
  g.translate(22, 0);
  g.rotate(t * 0.8);
  g.strokeStyle = '#e5e7eb';
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(0, 0, 3.2, 0, TAU);
  for (let k = 0; k < 3; k++) {
    g.moveTo(0, 0);
    g.lineTo(Math.cos((k * TAU) / 3) * 5, Math.sin((k * TAU) / 3) * 5);
  }
  g.stroke();
  g.restore();
  if (lowMoney && Math.sin(t * 6) > 0) {
    g.fillStyle = '#ef4444';
    g.beginPath();
    g.arc(vx + vw - 6, vy + 6, 3, 0, TAU);
    g.fill();
  }
  hqTxt(g, '歲計金庫', vx + vw / 2, vy + vh + 7, 'rgba(203,213,225,.7)');

  // 中央出納櫃台：防彈玻璃窗＋點鈔機（鈔票翻動）
  const cx = W * 0.44,
    cy = 78;
  hqBox(g, cx - 42, cy - 8, 84, 14, '#262d36', '#6ee7b7', 3);
  g.strokeStyle = 'rgba(186,230,253,.5)';
  g.lineWidth = 1;
  for (let k = 0; k < 5; k++) {
    g.beginPath();
    g.moveTo(cx - 40 + k * 20, cy - 8);
    g.lineTo(cx - 40 + k * 20, cy - 14);
    g.stroke();
  }
  hqBox(g, cx - 8, cy - 5, 16, 9, '#111827', '#9ca3af', 1.5);
  for (let k = 0; k < 4; k++) {
    const ph = (t * 6 + k / 4) % 1;
    g.fillStyle = '#86efac';
    g.globalAlpha = 1 - ph;
    g.fillRect(cx - 6 + ph * 12, cy - 3, 3, 5);
  }
  g.globalAlpha = 1;
  hqDrawStaff(g, cx, cy + 16, { sleeve: '#21443a', trim: '#6ee7b7', t, idx: 1, busy: true });
  hqTxt(g, '出納 · 點鈔', cx, cy + 34, 'rgba(203,213,225,.7)');

  // 右側：理賠公估（有車損）／撙節或預算會議
  const rx = W * 0.79;
  if (crashN) {
    // 車損照片板
    hqBox(g, rx - 34, 44, 68, 30, '#1f2937', '#f59e0b', 2);
    for (let i = 0; i < Math.min(4, crashN); i++) {
      const px = rx - 30 + i * 16;
      hqBox(g, px, 50, 13, 18, '#e5e7eb', null, 1);
      hqBox(g, px + 3, 53, 7, 12, '#b91c1c', null, 1);
      g.strokeStyle = '#111827';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(px + 3, 57);
      g.lineTo(px + 6, 59);
      g.lineTo(px + 4, 61);
      g.lineTo(px + 9, 63);
      g.stroke();
    }
    hqDrawDesk(g, rx, 104, 50, 16, { accent: '#f59e0b', t, idx: 2, busy: true, papers: true, label: '理賠稽核' });
    hqGuest(g, rx + 34, 122, -0.6, t, 2, 'hold'); // 保險公估人
    hqBubble(g, rx + 40, 106, t, '#fde68a', '$', 2);
  } else {
    // 圓桌預算會議
    const my = 112;
    g.fillStyle = '#2a323c';
    g.strokeStyle = lowMoney ? '#ef4444' : '#5dcaa5';
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(rx, my, 17, 0, TAU);
    g.fill();
    g.stroke();
    g.fillStyle = '#e2e8f0';
    g.fillRect(rx - 8, my - 6, 7, 9);
    g.fillRect(rx + 2, my - 2, 7, 9);
    const n = lowMoney ? 4 : 2;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i * TAU) / n + 0.4;
      hqDrawStaff(g, rx + Math.cos(a) * 27, my + Math.sin(a) * 27, {
        ang: a - Math.PI / 2,
        sleeve: i === 0 ? '#1f2a44' : '#21443a',
        trim: lowMoney ? '#f87171' : '#6ee7b7',
        t,
        idx: 3 + i,
        busy: lowMoney,
        badge: i === 0 ? 'gold' : '',
      });
    }
    if (lowMoney) hqBubble(g, rx + 22, my - 30, t, '#fca5a5', '!', 1);
    hqTxt(g, lowMoney ? '撙節會議' : '預算編列', rx, my + 46, lowMoney ? '#fca5a5' : 'rgba(203,213,225,.7)');
  }
  // 佐理員座位：兩張併桌、計算機、帳冊與待核銷單據（車損理賠多時單據疊高）
  const ax = W * 0.33,
    aw = Math.min(W * 0.3, 110),
    ay = 128;
  hqBox(g, ax, ay, aw, 14, '#2f3a46', '#64748b', 2);
  g.fillStyle = 'rgba(255,255,255,.18)';
  g.fillRect(ax + aw / 2 - 0.5, ay + 1, 1, 12);
  for (let k = 0; k < 2; k++) {
    const sx = ax + (aw / 4) * (1 + k * 2);
    hqBox(g, sx - 12, ay + 2, 9, 6, '#0d1117', null, 1);
    g.fillStyle = 'rgba(110,231,183,.7)';
    g.fillRect(sx - 11, ay + 3, 7, 4);
    hqBox(g, sx + 1, ay + 3, 6, 8, '#d1d5db', null, 1); // 計算機
    g.fillStyle = '#374151';
    for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) g.fillRect(sx + 2 + c * 2.4, ay + 5.5 + r * 1.8, 1.4, 1);
    const pile = Math.min(5, 1 + crashN);
    for (let i = 0; i < pile; i++) {
      g.fillStyle = i % 2 ? '#f8fafc' : '#e2e8f0';
      g.fillRect(sx + 8 + (k ? -26 : 0), ay + 9 - i * 1.2, 8, 4);
    }
    hqDrawStaff(g, sx, ay + 22, { ang: 0, sleeve: '#21443a', trim: '#6ee7b7', t, idx: 3 + k, busy: true });
  }
  hqTxt(g, crashN ? '理賠核銷 · 單據 ' + crashN + ' 件' : '帳務核銷', ax + aw / 2, ay + 36, 'rgba(203,213,225,.7)');
}

// 4) 民力運用科（civil）：義消大隊部（態勢白板、裝備櫃、訓練墊、會議／表揚區）
function drawDeptCivil(g, W, H, t) {
  const gs = hqGearStore().fire;
  const cg = civGlobalMetrics();
  const c = civEnsure();
  const cr = c && c.crisis,
    def = cr && typeof CIV_CRISES !== 'undefined' ? CIV_CRISES[cr.type] : null,
    good = !!(def && def.good),
    hasCrisis = !!cr && !good;
  const leakWarn = !!(cg && (cg.u.leakRisk === 'high' || cg.r.leakRisk === 'high'));
  const drd = gs.suit === 'blend_drd';
  const volUp = (gs.ldv && gs.ldv !== 'vol_none') || !!(cg && (cg.u.maskEquipped || cg.r.maskEquipped));
  const sp = cg
    ? {
        ems: cg.u.specs.ems || cg.r.specs.ems,
        resc: cg.u.specs.resc || cg.r.specs.resc,
        log: cg.u.specs.log || cg.r.specs.log,
      }
    : {};
  const specsOn = (sp.ems ? 1 : 0) + (sp.resc ? 1 : 0) + (sp.log ? 1 : 0);
  hqDeptShell(g, W, H, {
    accent: hasCrisis ? '#e2564f' : good ? '#facc15' : '#e9a13b',
    wallTitle: '民力運用科 · 義消大隊部與裝備整備室',
    wallSub: cg
      ? '都市義消+ ' + cg.u.volpRate + '% · 鄉間義消+ ' + cg.r.volpRate + '% · 總隊關係 ' + cg.rel
      : drd
        ? 'DRD 複合防護服'
        : '義消裝備整備',
    wallColor: hasCrisis ? '#f87171' : '#f59e0b',
    leftTxt: '在席：民力科長 1 · 承辦 2 · 義消幹部 ' + (1 + specsOn),
    rightTxt: hasCrisis
      ? '⚠ ' + (def ? def.tag : '危機') + ' · 協調會'
      : good
        ? '✨ ' + def.tag + ' · 待裁示'
        : leakWarn
          ? '⚠ 資訊紅線警戒'
          : specsOn
            ? '專責分科 ' + specsOn + '/3 編成'
            : '雙板塊常態運轉',
    rightColor: hasCrisis ? '#f87171' : good ? '#facc15' : leakWarn ? '#fbbf24' : '#5dcaa5',
  });

  // 左上：雙板塊態勢白板（掛牆）
  const rx = 12,
    ry = 42,
    rw = Math.round(W * 0.4),
    rh = 52;
  hqBox(g, rx, ry, rw, rh, '#e5e7eb', '#94a3b8', 3);
  if (cg) {
    const bw = rw / 2 - 14;
    /** @type {Array<[string, any, number]>} */ ([
      ['都市', cg.u, rx + 7],
      ['鄉間', cg.r, rx + rw / 2 + 5],
    ]).forEach(([nm, m, bx]) => {
      hqTxt(g, nm + ' +' + m.volpRate + '%', bx, ry + 8, '#1f2937', 7.5, 'left');
      [
        [m.rel, m.rel <= 32 ? '#dc2626' : '#16a34a'],
        [m.prof, '#d97706'],
        [m.info, m.leakRisk === 'high' ? '#dc2626' : '#0284c7'],
        [m.youth, '#2563eb'],
      ].forEach(([v, col], k) => {
        g.fillStyle = '#cbd5e1';
        g.fillRect(bx, ry + 17 + k * 8, bw, 4);
        g.fillStyle = col;
        g.fillRect(bx, ry + 17 + k * 8, (bw * Math.max(0, Math.min(100, v))) / 100, 4);
      });
    });
  }
  // 右上：義消裝備櫃（消防衣＋頭盔；配發面罩時掛面罩）
  const lx = W * 0.47,
    lw = W - 14 - lx,
    nL = Math.max(5, Math.floor(lw / 17));
  for (let i = 0; i < nL; i++) {
    const x = lx + (i * lw) / nL,
      w = lw / nL - 2,
      open = (Math.floor(t / 2.5) + i * 3) % 7 === 0;
    hqBox(g, x, 42, w, 24, '#1f2937', '#4b5563', 1.5);
    hqBox(g, x + 2, 46, w - 4, 15, drd ? '#c8a96a' : '#3f3a2a', null, 2);
    g.fillStyle = '#facc15';
    g.fillRect(x + 2, 52, w - 4, 1.6);
    g.fillStyle = '#e5e7eb';
    g.beginPath();
    g.arc(x + w / 2, 44.5, 2.6, 0, TAU);
    g.fill();
    if (volUp) {
      g.fillStyle = '#475569';
      g.beginPath();
      g.arc(x + w - 3, 63, 2, 0, TAU);
      g.fill();
    }
    if (open) hqBox(g, x + w - 1, 42, 3, 24, '#6b7280', null, 0.5);
  }
  hqTxt(g, volUp ? '裝備櫃 · 面罩已列管' : '義消裝備櫃', lx + lw / 2, 72, 'rgba(203,213,225,.65)');

  // 左下：訓練墊（依專責分科開設訓練站：鳳凰 CPR／搜義 繩索／資通 無線電）
  const mx = 12,
    my = 100,
    mw = rw,
    mh = 66;
  hqZone(g, mx, my, mw, mh, '#16324a', 'rgba(56,189,248,.35)', '專訓墊', '#7dd3fc');
  const sx = [mx + mw * 0.2, mx + mw * 0.5, mx + mw * 0.8],
    syy = my + 40;
  // 鳳凰：安妮＋按壓
  hqBox(g, sx[0] - 4, syy - 14, 8, 16, '#fde68a', null, 3);
  if (sp.ems)
    hqDrawStaff(g, sx[0], syy + 8, { sleeve: '#1e3a5f', trim: '#f97316', t, idx: 1, chair: false, pose: 'cpr' });
  // 搜義：繩索（拉繩來回）
  const pull = Math.sin(t * 2.4) * 3;
  g.strokeStyle = '#f59e0b';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(sx[1], syy - 18);
  g.quadraticCurveTo(sx[1] + 6, syy - 6, sx[1], syy + pull);
  g.stroke();
  if (sp.resc)
    hqDrawStaff(g, sx[1], syy + 6 + pull, {
      sleeve: '#1e3a5f',
      trim: '#f97316',
      t,
      idx: 2,
      chair: false,
      pose: 'hold',
    });
  // 資通：無線電機＋天線訊號
  hqBox(g, sx[2] - 6, syy - 14, 12, 8, '#374151', '#9ca3af', 1);
  if (sp.log) {
    hqRing(g, sx[2], syy - 16, t, '#5dcaa5');
    hqDrawStaff(g, sx[2], syy + 6, { sleeve: '#1e3a5f', trim: '#f97316', t, idx: 3, busy: true });
  }
  if (!specsOn) hqTxt(g, '尚未編成專責分科', mx + mw / 2, my + mh - 8, 'rgba(157,154,146,.6)');

  // 右下：依事件切換（危機協調會／表揚與邀約／資安警戒／日常點裝）
  const ex = W * 0.47 + lw / 2,
    ey = 124;
  if (hasCrisis) {
    g.fillStyle = '#2a323c';
    g.strokeStyle = '#ef4444';
    g.lineWidth = 1.3;
    g.beginPath();
    g.ellipse(ex, ey, 30, 15, 0, 0, TAU);
    g.fill();
    g.stroke();
    const seat = [
      [-44, 0, Math.PI / 2],
      [44, 0, -Math.PI / 2],
      [-16, -24, Math.PI],
      [16, -24, Math.PI],
      [0, 24, 0],
    ];
    seat.forEach(([dx, dy, a], i) =>
      hqDrawStaff(g, ex + dx, ey + dy, {
        ang: a,
        sleeve: i === 4 ? '#1f2a44' : '#1e3a5f',
        trim: i === 4 ? '#f59e0b' : '#f97316',
        t,
        idx: 6 + i,
        busy: true,
        badge: i === 4 ? 'gold' : '',
      }),
    );
    hqBubble(g, ex - 30 + (Math.floor(t * 0.8) % 3) * 30, ey - 34, t, '#fca5a5', '!', 0);
    hqTxt(g, def ? def.tag + ' 協調會' : '危機協調會', ex, ey + 44, '#fca5a5');
  } else if (good) {
    // 表揚／邀約：紅布條、講台、受獎義消與拍照
    hqBox(g, ex - 40, 80, 80, 9, '#b91c1c', '#facc15', 2);
    hqTxt(g, def ? def.tag : '表揚', ex, 84.5, '#fde68a', 7);
    hqBox(g, ex - 9, 94, 18, 9, '#78350f', '#d97706', 2);
    hqDrawStaff(g, ex, 110, {
      ang: Math.PI,
      sleeve: '#1f2a44',
      trim: '#f59e0b',
      t,
      idx: 6,
      chair: false,
      pose: 'hold',
      badge: 'gold',
    });
    for (let i = 0; i < 3; i++)
      hqDrawStaff(g, ex - 24 + i * 24, 140, {
        sleeve: '#1e3a5f',
        trim: '#f97316',
        t,
        idx: 7 + i,
        chair: false,
        pose: 'stand',
      });
    hqFlash(g, ex + 36, 126, t, 2.2);
    hqGuest(g, ex + 38, 132, -2.2, t, 4, 'hold');
  } else if (leakWarn) {
    hqBox(g, ex - 18, ey - 10, 36, 18, '#111827', '#fbbf24', 2);
    const on = Math.sin(t * 6) > 0;
    g.strokeStyle = on ? '#ef4444' : '#7f1d1d';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(ex, ey - 3, 3, Math.PI, 0);
    g.stroke();
    g.fillStyle = on ? '#ef4444' : '#7f1d1d';
    g.fillRect(ex - 4, ey - 3, 8, 6);
    hqDrawStaff(g, ex, ey + 20, { sleeve: '#1e3a5f', trim: '#fbbf24', t, idx: 6, busy: true });
    hqTxt(g, '資安稽核中', ex, ey + 40, '#fde68a');
  } else {
    // 日常點裝：幹部拿清冊沿裝備櫃巡檢，義消開櫃
    hqDrawStaff(g, lx + 10 + (Math.sin(t * 0.4) * 0.5 + 0.5) * (lw - 20), 88, {
      ang: Math.PI,
      sleeve: '#1f2a44',
      trim: '#f59e0b',
      t,
      idx: 6,
      chair: false,
      pose: 'hold',
      badge: 'gold',
    });
    hqDesk2(g, ex, 136, t);
  }
}

// 統一入口：依目前局本部分頁繪製對應局處即時俯視圖
/** 今天的局長信箱（畫面每一幀都要用，每天、每次士氣或經費變動才重算） */
let HQ_MAIL_C = { key: '', v: /** @type {any[]} */ ([]) };
function hqMailToday() {
  const key = S.day + '|' + S.money + '|' + (S.hr ? Math.round(S.hr.morale || 0) : 0);
  if (HQ_MAIL_C.key !== key) HQ_MAIL_C = { key, v: mailLetters() };
  return HQ_MAIL_C.v;
}

function drawHQDeptView(tab) {
  const cv = /** @type {HTMLCanvasElement} */ (document.getElementById('hqDeptView'));
  if (!cv) return;
  // 辦公室放大：內容以 196 高的邏輯座標等比放大（邏輯寬度至少留 270），畫布高度跟著放大比例
  const CW = cv.clientWidth || 340;
  const s = Math.max(1, Math.min(1.35, CW / 270));
  // 下方再接一條科室辦公區（Cubicle 與日常）
  const OH = HQ_OFF_H;
  const CH = Math.round((196 + OH) * s);
  if (cv.style.height !== CH + 'px') cv.style.height = CH + 'px';
  const W = CW / s,
    H = 196;
  const d = (window.devicePixelRatio || 1) * s;
  const pw = Math.round(CW * (d / s)),
    ph = Math.round(CH * (d / s));
  if (cv.width !== pw || cv.height !== ph) {
    cv.width = pw;
    cv.height = ph;
  }
  const g = cv.getContext('2d');
  if (!g) return;
  g.setTransform(d, 0, 0, d, 0, 0);
  const t = performance.now() / 1000;
  HQ_SPK = [];
  if (tab === 'stats' || (tab === 'insp' && typeof inspSub !== 'undefined' && inspSub === 'stats'))
    drawDeptStats(g, W, H, t);
  else if (tab === 'sec') drawDeptSec(g, W, H, t);
  else if (tab === 'acct') drawDeptAcct(g, W, H, t);
  else if (tab === 'civil') drawDeptCivil(g, W, H, t);
  else if (tab === 'ems') drawDeptEms(g, W, H, t);
  else if (tab === 'rescue') {
    if (typeof hqRescTab !== 'undefined' && hqRescTab === 'gear') drawDeptGear(g, W, H, t);
    else drawDeptRescue(g, W, H, t);
  } else if (tab === 'prev' || tab === 'haz' || tab === 'fi') drawDeptPrev(g, W, H, t);
  else if (tab === 'insp') drawDeptInsp(g, W, H, t);
  else drawDeptMgmt(g, W, H, t);
  if (OH) {
    g.translate(0, H);
    drawHQOffice(g, W, tab === 'haz' || tab === 'fi' ? 'prev' : tab, t);
    g.setTransform(d, 0, 0, d, 0, 0);
  }
  hqDrawTalk(g, W, H, tab === 'haz' || tab === 'fi' ? 'prev' : tab, d, t);
  HQ_SPK = null;
}
