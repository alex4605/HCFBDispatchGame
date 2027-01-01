// 戰術畫面的關鍵時刻：閃燃與爆炸的震動閃光、MAYDAY 呼救對話與聚焦、殉職默哀、結案前的收尾
// 只負責畫面與聲音：用真實時間（事件暫停時照樣演出），不用 rng()、不改模擬狀態；震動與閃光可在音效設定關閉
'use strict';
const TAC_MD_FOCUS = 7000; // MAYDAY 聚焦時間（毫秒）
const TAC_LODD_MS = 5000; // 殉職默哀
const TFX = {
  /** 震動 @type {{t: number, a: number, d: number} | null} */
  shake: null,
  /** 閃光 @type {{t: number, c: string, a: number, d: number} | null} */
  flash: null,
  /** 聚焦：MAYDAY 小組或殉職 @type {{B: any, k: string, t: number, cs: string} | null} */
  focus: null,
  /** 呼救對話，依時間出現；u 為 0 代表指揮站 @type {{B: any, u: number, t0: number, t1: number, L: string[], red: boolean, ack?: boolean}[]} */
  say: [],
  /** 收尾演出 @type {any} */
  out: null,
  shook: false,
  quiet: false,
};
const tfxLive = (B) => TAC.open && TAC.B === B;

// ===== 震動與閃光 =====
/** @param {number} a 震幅（像素） @param {number} d 長度（毫秒） */
function tfxShake(a, d) {
  if (!SKYFX.on) return;
  const now = performance.now(),
    c = TFX.shake;
  if (c && now - c.t < c.d && c.a * (1 - (now - c.t) / c.d) > a) return; // 正在更大的震動中
  TFX.shake = { t: now, a, d };
}
/** 閃光至少間隔 1.5 秒，避免連續閃爍 */
function tfxFlash(c, a, d) {
  const now = performance.now();
  if (!SKYFX.on || (TFX.flash && now - TFX.flash.t < 1500)) return;
  TFX.flash = { t: now, c, a, d };
}
/** 事件時間軸有新事件（tacEvt 呼叫）；回傳 true 表示已經播了爆炸或倒塌的聲音 */
function tacFxEvt(B, ty, s, at) {
  if (!tfxLive(B)) return false;
  if (ty === 'danger' && /^殉職/.test(s)) {
    TFX.focus = { B, k: 'lodd', t: performance.now(), cs: s.replace(/^殉職：/, '') };
    TFX.say = [];
    return false;
  }
  if (ty === 'danger' && /閃燃/.test(s) && !/^決策/.test(s)) {
    const near = B.out || (!!at && at[0] === TAC.vf);
    tfxShake(near ? 5 : 2.5, 500);
    if (near) tfxFlash('255,176,96', 0.5, 650);
    return false;
  }
  const b = tacBoom(B, ty, s, at);
  if (!b) return false;
  // 不在目前看的樓層：輕微震動、沒有閃光
  const k = b.here ? 1 : 0.45;
  if (b.k === 'dust') tfxShake((ty === 'collapse' ? 13 : 9) * k, ty === 'collapse' ? 1700 : 1100);
  else {
    tfxShake((b.big > 1 ? 15 : 12) * k, 700 + 250 * b.big);
    if (b.here) tfxFlash('255,236,206', 0.62, 420);
  }
  return !b.own;
}
/** 每幀：移動戰術畫布 */
function tfxShakeStep(now) {
  // 演出期間先收起通知卡，免得蓋住呼救對話
  const quiet = !!TFX.out || tacFxFocus() > 0.05;
  if (quiet !== TFX.quiet) {
    TFX.quiet = quiet;
    document.body.classList.toggle('tacfx', quiet);
  }
  const s = TFX.shake,
    p = s ? (now - s.t) / s.d : 1;
  if (s && p < 1) {
    const a = s.a * Math.pow(1 - p, 1.5),
      t = now / 1000;
    tcv.style.transform =
      'translate(' + (Math.sin(t * 71) * a).toFixed(1) + 'px,' + (Math.sin(t * 89 + 1) * a * 0.8).toFixed(1) + 'px)';
    TFX.shook = true;
  } else if (TFX.shook) {
    tcv.style.transform = '';
    TFX.shook = false;
    TFX.shake = null;
  }
}

// ===== MAYDAY =====
/** 倒地原因 → 無線電裡怎麼喊；依序比對 @type {[RegExp, string][]} */
const TAC_MD_WHY = [
  [/氣瓶|空氣/, '氣瓶見底，出不去！'],
  [/迷向/, '找不到出口，氣量快沒了！'],
  [/閃燃/, '剛剛閃燃，有人燒傷！'],
  [/高溫/, '四面都是火，退不出來！'],
  [/蒸汽/, '被蒸汽燙傷，走不動！'],
  [/掉落/, '天花板砸下來，有人受傷！'],
  [/坍塌|崩塌/, '上面塌下來，人被壓住！'],
  [/爆|BLEVE/, '剛剛爆炸，有人受傷倒地！'],
  [/落水|急流/, '有人落水，被沖走了！'],
  [/化學|防護衣/, '防護衣破了，人不舒服！'],
  [/來車/, '有隊員被車撞到！'],
  [/攻擊|擊傷|反抗/, '隊員遭攻擊，傷勢很重！'],
];
/** 小組所屬分隊的全名；民間、自衛編組等沒有分隊的回傳空字串 */
function tacSquadStn(q) {
  const u = findUnit(q.u);
  return u && SPOT[u.si] ? stnName(u.si) : '';
}
/** 呼救三句：代號、誰在哪裡、發生什麼事 @returns {string[]} */
function tacMaydayLines(B, q, why) {
  const w = TAC_MD_WHY.find((x) => x[0].test(why || ''));
  return [
    'MAYDAY、MAYDAY、MAYDAY！',
    tacSquadStn(q) + ' ' + q.cs + '，' + q.n + ' 人在' + (tacIn(q) ? tacNm(B, q.f, q.c) : '外面') + '！',
    (w ? w[1] : '有人倒地，走不動！') + '請求救援！',
  ].map((s) => s.trim());
}
/** 小組倒地（tacDown 呼叫）：呼救、指揮站回覆、RIT 出發 */
function tacFxMayday(B, q, why) {
  if (!tfxLive(B) || q.ty === 'robot') return;
  sfxAlert('danger');
  const now = performance.now(),
    add = (u, a, d, L, red) => TFX.say.push({ B, u, t0: now + a, t1: now + a + d, L, red });
  TFX.say = TFX.say.filter((x) => x.B === B && x.t1 > now && x.u !== q.u);
  TFX.focus = { B, k: 'mayday', t: now, cs: q.cs };
  // 事件暫停時切到出事的樓層，讓人一眼看到在哪裡
  if (paused && !B.out && q.f >= 0 && q.f <= B.F) TAC.vf = q.f;
  add(q.u, 0, 6500, tacMaydayLines(B, q, why), true);
  // 同時多組倒地時，指揮站與 RIT 只回一次
  if (TFX.say.some((x) => !x.u)) return;
  // 只有真的來救這一組的 RIT 才會回話；正在救別組的不算
  const rits = B.sq.filter((x) => x.task === 'ritgo' && !x.down),
    r = rits.find((x) => x.resc === q.u);
  add(0, 2200, 4800, ['指揮站收到 MAYDAY！其他人保持靜默，回報人數！'], false);
  if (r) add(r.u, 3600, 3600, ['RIT 收到，馬上進去！撐住！'], false);
  else add(0, 7000, 3500, [(rits.length ? 'RIT 還在救別組' : '現場沒有 RIT') + '！最近的小組立刻過去支援！'], true);
}
/** RIT 接觸到倒地小組 */
function tacFxSaved(B, r, dn) {
  if (!tfxLive(B)) return;
  const now = performance.now();
  TFX.say = TFX.say.filter((x) => x.u !== dn.u && x.u !== r.u);
  TFX.say.push({ B, u: r.u, t0: now, t1: now + 3200, L: ['找到 ' + dn.cs + ' 了！先接氣，走！'], red: false });
  TFX.say.push({ B, u: dn.u, t0: now + 1600, t1: now + 4800, L: ['有氣了……謝謝，走！'], red: false });
}
/** 等待救援時斷斷續續的呼叫，每 9 秒一次 */
const TAC_MD_WAIT = ['我們在這裡！聽 PASS 的聲音！', '有人聽到嗎？我們還在裡面！', '氣不多了，拜託快一點！'];
function tacMdWait(B, q, now) {
  if (paused || TFX.say.some((x) => x.u === q.u)) return null;
  const k = Math.floor(now / 9000) + tacUidN(q.u); // 義消、自衛編組等小組的編號是文字
  return now % 9000 < 2800 ? [TAC_MD_WAIT[k % TAC_MD_WAIT.length]] : null;
}
/** 聚焦的強度 0～1（暫停中也照樣淡出） */
function tacFxFocus() {
  const f = TFX.focus;
  if (!f || !tfxLive(f.B)) return 0;
  const t = performance.now() - f.t,
    d = f.k === 'lodd' ? TAC_LODD_MS : TAC_MD_FOCUS;
  if (t >= d) {
    TFX.focus = null;
    return 0;
  }
  return Math.min(1, t / 350, (d - t) / 1200);
}
/** 聚焦時的環境音：MAYDAY 只剩呼吸、PASS 與無線電；殉職完全安靜；沒有聚焦回傳 null */
function tacFxAmb() {
  const o = TFX.out;
  if (o && tfxLive(o.B)) return o.lodd ? {} : { radio: 0.4, pump: 0.4 };
  if (tacFxFocus() < 0.05 || !TFX.focus) return null;
  return TFX.focus.k === 'lodd' ? {} : { breath: 1, pass: 0.7, radio: 0.35 };
}

/** 對話泡泡（可多行） @param {number[]} p 尖端位置 */
function tfxBubble(g, p, L, red, a, tail) {
  g.save();
  g.globalAlpha = a;
  g.font = '700 12px ' + FONT;
  const w = Math.max(...L.map((s) => g.measureText(s).width)) + 18,
    h = L.length * 17 + 9,
    x = Math.max(tacVr().x + 4, Math.min(tacVr().x + tacVr().w - w - 4, p[0] - w / 2)),
    y = Math.max(tacVr().y + 4, p[1] - h - 8),
    tip = Math.max(x + 10, Math.min(x + w - 10, p[0]));
  g.fillStyle = red ? '#c62f2a' : 'rgba(250,248,240,.97)';
  scRR(g, x, y, w, h, 7);
  g.fill();
  if (tail && y + h < p[1]) {
    g.beginPath();
    g.moveTo(tip - 5, y + h - 0.5);
    g.lineTo(tip + 5, y + h - 0.5);
    g.lineTo(tip, y + h + 7);
    g.fill();
  }
  g.fillStyle = red ? '#fff' : '#1a1a18';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  L.forEach((s, i) => g.fillText(s, x + w / 2, y + 13 + i * 17));
  g.restore();
}
/** 小組在畫面上的位置；不在目前樓層時回傳 null */
function tfxPos(B, q, vf) {
  const p = TAC.sqp && TAC.sqp[q.u];
  return p && (tacIn(q) ? q.f === vf : vf === B.bf || B.out) ? p : null;
}
/** 疊在戰術平面圖上（drawTacView 最後呼叫） */
function tacFxDraw(g, B, G, vf) {
  const now = performance.now(),
    r = tacPR(G.t),
    f = TFX.focus,
    a = tacFxFocus();
  if (f && a > 0) {
    const at = f.k === 'mayday' ? B.sq.filter((q) => q.down && tfxPos(B, q, vf)).map((q) => tfxPos(B, q, vf)) : [];
    g.save();
    g.fillStyle = 'rgba(4,6,10,' + (a * (f.k === 'lodd' ? 0.74 : 0.6)).toFixed(3) + ')';
    g.beginPath();
    g.rect(tacVr().x, tacVr().y, tacVr().w, tacVr().h);
    for (const p of at) {
      g.moveTo(p[0] + r * 8, p[1]);
      g.arc(p[0], p[1], r * 8, 0, TAU, true);
    }
    g.fill('evenodd');
    if (f.k === 'mayday') {
      const pu = ((now - f.t) % 1100) / 1100;
      g.strokeStyle = 'rgba(239,83,80,' + (a * (1 - pu)).toFixed(3) + ')';
      g.lineWidth = 2.5;
      for (const p of at) {
        g.beginPath();
        g.arc(p[0], p[1], r * (3 + 5 * pu), 0, TAU);
        g.stroke();
      }
    } else tfxCaption(g, a, [f.cs, '搶救無效，全員默哀']);
    g.restore();
  }
  tacBoomDraw(g, B, G, vf);
  // 呼救對話：指揮站的話與看不到的樓層都放在平面圖上方
  TFX.say = TFX.say.filter((x) => x.B === B && x.t1 > now);
  let top = 20;
  const show = (q, L, red, al) => {
    const p = q && tfxPos(B, q, vf);
    if (p) tfxBubble(g, [p[0], p[1] - r * 3.6], L, red, al, true);
    else {
      const T = q ? ['📻 ' + L[0], ...L.slice(1)] : L.map((s) => '📻 ' + s);
      top += T.length * 17 + 14;
      tfxBubble(
        g,
        [Math.max(tacVr().xl, Math.min(tacVr().x + tacVr().w, G.bx + G.bw / 2)), tacVr().y + top + 4],
        T,
        red,
        al,
        false,
      );
    }
  };
  // 呼救畫在最上層，不被回覆蓋住
  for (const x of [...TFX.say].sort((a, b) => Number(a.red) - Number(b.red))) {
    if (now < x.t0) continue;
    const q = x.u ? B.sq.find((y) => y.u === x.u) : null;
    if (x.u && !q) continue;
    show(q, x.L, x.red, Math.min(1, (now - x.t0) / 150, (x.t1 - now) / 400));
  }
  for (const q of B.sq) {
    if (!q.down || q.ty === 'robot' || !tfxPos(B, q, vf)) continue;
    const L = tacMdWait(B, q, now);
    if (L) show(q, L, true, 0.95);
  }
}
/** 畫面中央的兩行字 */
function tfxCaption(g, a, L) {
  g.save();
  g.globalAlpha = a;
  const v = tacVr();
  g.translate(v.x, v.y);
  g.scale(v.w / tW, v.h / tH);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#f3f1ea';
  g.font = '700 22px ' + FONT;
  tacTxtFit(g, L[0], tW / 2, tH / 2 - 14, tW - 30);
  g.fillStyle = 'rgba(243,241,234,.72)';
  g.font = '500 14px ' + FONT;
  tacTxtFit(g, L[1], tW / 2, tH / 2 + 16, tW - 30);
  g.restore();
}
/** 每幀最後：閃光與震動（所有戰術畫面共用） */
function tacFxFrame() {
  tacQuakeStep();
  const now = performance.now(),
    f = TFX.flash;
  if (f && now - f.t < f.d) {
    tctx.fillStyle = 'rgba(' + f.c + ',' + (f.a * Math.pow(1 - (now - f.t) / f.d, 1.6)).toFixed(3) + ')';
    tctx.fillRect(0, 0, tW, tH);
  }
  tfxShakeStep(now);
}

// ===== 結案收尾：停在現場兩三秒，再出成績 =====
const TAC_OUT_SAY = {
  fire: [
    '火熄了，收水帶！',
    '面罩可以拿下來了。',
    '大家都在，沒有少人。',
    '辛苦了，先喝口水。',
    '器材點一點，準備歸隊。',
  ],
  resc: [
    '好了，器材收一收。',
    '人都平安，走吧。',
    '大家都在，沒有少人。',
    '辛苦了，先喝口水。',
    '現場交給警方，準備歸隊。',
  ],
  lodd: [],
};
/** 收尾泡泡位置太近就往上錯開 @param {{p: number[], s: string}[]} L */
function tfxStack(L) {
  L.sort((a, b) => b.p[1] - a.p[1]);
  L.forEach((x, i) => {
    for (let n = 0; n < 6; n++)
      if (L.slice(0, i).some((y) => Math.abs(y.p[0] - x.p[0]) < 190 && Math.abs(y.p[1] - x.p[1]) < 34)) x.p[1] -= 34;
  });
  return L;
}
/**
 * 案件剛結束：玩家正在看這個現場就先演收尾，結束後才顯示報告；回傳 false 表示不演，由呼叫端直接顯示
 * @param {Incident} inc @param {any} B @param {any} rep
 */
function tacOutro(inc, B, rep) {
  if (!tfxLive(B) || TAC.id !== inc.id || inc.train || inc.hist || S.over) return false;
  const lodd = B.lodd > 0,
    dry = tacNoFire(B);
  // 案件隨時會從清單移除：先重畫一次現場並存下來當背景
  TFX.focus = TFX.flash = null;
  TFX.say = [];
  for (const q of B.sq) q.say = null; // 作業中的對話不留在背景裡
  drawTac();
  const im = document.createElement('canvas');
  im.width = tcv.width;
  im.height = tcv.height;
  cv2d(im).drawImage(tcv, 0, 0);
  const ok = B.sq.filter((q) => !q.down && q.ty !== 'robot' && tfxPos(B, q, TAC.vf)).slice(0, 4);
  const L = lodd ? [] : TAC_OUT_SAY[dry ? 'resc' : 'fire'];
  TFX.out = {
    B,
    rep,
    lodd,
    dry,
    t: performance.now(),
    d: lodd ? 4600 : 3200,
    im,
    say: tfxStack(
      ok.map((q, i) => ({ p: tacToScr(TAC.sqp[q.u]), s: L[(i + inc.id) % (L.length || 1)] })).filter((x) => x.s),
    ),
    cap: lodd
      ? ['任務結束', '有人沒有回來，全員默哀']
      : [
          B.hoax ? '查證完畢' : dry ? '現場處置完成' : '火勢撲滅',
          B.lost
            ? '救出 ' + B.resc + ' 人，' + B.lost + ' 人罹難'
            : B.resc
              ? '救出 ' + B.resc + ' 人'
              : B.mdN
                ? '隊員受傷送醫'
                : '全員平安',
        ],
  };
  return true;
}
/** 收尾結束（時間到、點一下或離開畫面）：顯示結案報告 */
function tacOutroEnd() {
  const o = TFX.out;
  if (!o) return;
  TFX.out = null;
  tacShowRep(o.rep);
}
/** 畫收尾；回傳 true 表示這一幀已經畫好，不必再畫現場 */
function tacOutroDraw() {
  const o = TFX.out;
  if (!o) return false;
  const now = performance.now(),
    t = now - o.t;
  if (!tfxLive(o.B) || t >= o.d) {
    tacOutroEnd();
    return false;
  }
  tacCamVis(null, null);
  const g = tctx,
    p = t / o.d,
    a = Math.min(1, t / 500);
  g.save();
  g.drawImage(o.im, 0, 0, tW, tH);
  g.fillStyle = 'rgba(6,8,12,' + (a * (o.lodd ? 0.72 : 0.34)).toFixed(3) + ')';
  g.fillRect(0, 0, tW, tH);
  // 火場餘煙：緩緩上升的白霧
  if (!o.dry && !o.lodd) {
    const im = skySpr('214,218,224', 0.5);
    for (let i = 0; i < 9; i++) {
      const ph = (now * 0.00016 + i / 9) % 1,
        r = tH * (0.09 + 0.14 * ph);
      g.globalAlpha = a * 0.3 * Math.sin(Math.PI * ph);
      g.drawImage(im, tW * (0.24 + 0.52 * hsh(i, 5)) - r, tH * (0.72 - 0.42 * ph) - r, r * 2, r * 2);
    }
    g.globalAlpha = 1;
  }
  // 上下黑邊
  const bar = Math.round(Math.min(46, tH * 0.09) * a);
  g.fillStyle = '#05070a';
  g.fillRect(0, 0, tW, bar);
  g.fillRect(0, tH - bar, tW, bar);
  o.say.forEach((x, i) => {
    const b = t - 350 - i * 620;
    if (b > 0) tfxBubble(g, [x.p[0], x.p[1] - 16], [x.s], false, Math.min(1, b / 150, (1 - p) * 8), true);
  });
  tfxCaption(g, a * Math.min(1, (1 - p) * 8), o.cap);
  g.globalAlpha = 0.6 * a;
  g.fillStyle = '#c9c6bd';
  g.font = '500 11px ' + FONT;
  g.textAlign = 'right';
  g.textBaseline = 'middle';
  g.fillText('點一下略過', tW - 12, tH - bar / 2);
  g.restore();
  return true;
}
// 收尾期間點任何地方或按任何鍵：直接看報告，不觸發底下的按鈕
for (const ev of ['pointerdown', 'click', 'keydown'])
  document.addEventListener(
    ev,
    (e) => {
      if (!TFX.out) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      if (ev !== 'pointerdown') tacOutroEnd();
    },
    true,
  );
