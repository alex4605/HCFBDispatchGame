// 高危 RTF 的火煙與路障：嫌犯堆置樓梯路障（借雙節梯／攻堅梯車／破除路障）、濃煙困住嫌犯、按警鈴時縱火；每種情況都要能結案（不卡關）
'use strict';
const { check, createAppSandbox } = require('./harness');

/** 建一個 2 層以上的 tactical 案，把嫌犯放到樓上並在樓梯間設路障；mode：pump／nopump／smoke／breach */
function rtfRun(mode) {
  const sb = createAppSandbox({ seed: 21 });
  return sb.run(`(() => {
    S.spawn = 999;
    const inc = spawnK({ k: 'tactical' });
    if (!inc) return { why: 'noinc' };
    sendLv(inc, 2); reindex(); auto(inc);
    let n = 0;
    while (!inc.rev && n < 20000) { step(0.05); n++; }
    tacInit(inc);
    const B = inc.tac, R = B.rtf, ex = tacRtfEx(B);
    if (B.F < 2) return { why: 'flat' };
    // 借梯情境：先等幫浦車到場再設路障（救護車可能先到，那時現場還沒有梯可借）
    if ('${mode}' === 'pump') for (let i = 0; i < 2000 && !B.sq.some((q) => q.ty === 'pump'); i++) step(0.05);
    const room = B.L.N.find((x) => x.ty === 'room' && x.wins && x.wins.length);
    for (const t of R.threats) { t.f = ex.f + 1; t.c = room.c; }
    R.hz = { smk: 0, arson: 0, lit: null, barr: { f: ex.f }, lad: null, breachT: 0, unT: 0 };
    B.sbar = { [ex.f]: 1 };
    B._pv = -1;
    const mode = '${mode}';
    if (mode === 'breach') R.hz.lad = { none: 1 };
    const o = { blocked: !tacRtfReach(B, ex.f, ex.c, ex.f + 1, room.c) };
    let t = 0, ladAt = -1, polIn = 0;
    for (; t < 16000 && S.inc.includes(inc); t++) {
      if (mode === 'nopump') for (const q of B.sq) if (q.ty === 'pump') q.ty = 'resc';
      if (mode === 'smoke')
        for (const th of R.threats) {
          if (th.state === 'down') continue;
          for (const c of [th.c, ...B.L.N[th.c].nb]) { const y = tacCel(B, th.f, c); if (y) y.s = 0.95; }
        }
      step(0.05);
      if (inc.req && t % 20 === 0) answer(inc, true, false);
      if (ladAt < 0 && (B.ladders || []).some((l) => l.pol)) ladAt = t;
      // 煙熱中不應有員警（拖帶傷患除外）
      if (mode === 'smoke' && R.pol.some((p) => !p.carry && p.f >= 0 && tacRtfSmoky(B, p.f, p.c) && p.mt <= 0)) polIn++;
    }
    o.lad = R.hz.lad ? R.hz.lad.kind || 'none' : '';
    o.veh = !!(R.hz.lad && R.hz.lad.veh && R.hz.lad.veh.tier === 'aladder');
    o.ladAt = Math.round(ladAt * 0.05);
    o.smkDown = R.threats.some((x) => x.smkDown);
    o.barrGone = !R.hz.barr && !B.sbar;
    o.closed = !S.inc.includes(inc);
    o.polIn = polIn;
    o.t = Math.round(t * 0.05);
    return o;
  })()`);
}
const r74 = { pump: rtfRun('pump'), nopump: rtfRun('nopump'), smoke: rtfRun('smoke'), breach: rtfRun('breach') };
// 縱火：按下警鈴時在鄰近空間點火、警方不回報「查無火煙」；沒縱火時 15 秒後回報；結案檢討揭露縱火
const arson74 = (() => {
  const sb = createAppSandbox({ seed: 22 });
  return sb.run(`(() => {
    S.spawn = 999;
    const inc = spawnK({ k: 'lonewolf' });
    tacInit(inc);
    const B = inc.tac, R = B.rtf, t = R.threats[0];
    const said = () => (inc.log || []).filter((x) => /查無火煙/.test(JSON.stringify(x))).length;
    R.hz = { smk: 0, arson: 0, lit: null, barr: null, lad: null, breachT: 0, unT: 0 };
    tacRtfAlarmPressed(inc, B, R, t);
    for (let i = 0; i < 400; i++) tacRtfHazStep(inc, B, R, R.threats, 0.05);
    const o = { decoyNote: said() >= 1 && !R.hz.lit };
    const n0 = said();
    R.hz.arson = 1;
    R.alarmT = 18;
    tacRtfAlarmPressed(inc, B, R, t);
    for (let i = 0; i < 400; i++) tacRtfHazStep(inc, B, R, R.threats, 0.05);
    const x = R.hz.lit && tacCel(B, R.hz.lit.f, R.hz.lit.c);
    o.lit = !!x && x.h > 0.2;
    o.quiet = said() === n0;
    o.ringing = tacAlarmRinging(B);
    return o;
  })()`);
})();
// 還沒進門就接到撤出：不能一直掛在「撤出中」（會擋住收尾）
const exit74 = createAppSandbox({ seed: 27 }).run(`(() => {
  S.spawn = 999;
  const inc = spawnK({ k: 'tactical' });
  sendLv(inc, 2); reindex(); auto(inc);
  let n = 0;
  while (!inc.rev && n < 20000) { step(0.05); n++; }
  tacInit(inc);
  const B = inc.tac;
  for (let i = 0; i < 4000 && !B.sq.some((q) => q.ty === 'ems'); i++) step(0.05);
  const q = B.sq.find((x) => x.ty === 'ems');
  Object.assign(q, { f: -1, c: 0, nf: -1, mt: 0, tf: -1, task: 'exit', prev: null, carry: 0, rtfLock: 0 });
  for (let i = 0; i < 200 && q.task === 'exit'; i++) step(0.05);
  return { task: q.task, ok: q.task !== 'exit' };
})()`);
const ok74 =
  exit74.ok &&
  r74.pump.closed &&
  r74.pump.lad === 'ground' &&
  r74.pump.blocked &&
  r74.nopump.closed &&
  r74.nopump.lad === 'assault' &&
  r74.nopump.veh &&
  !r74.pump.veh &&
  r74.smoke.closed &&
  r74.smoke.smkDown &&
  r74.smoke.polIn === 0 &&
  r74.breach.closed &&
  r74.breach.barrGone &&
  arson74.decoyNote &&
  arson74.lit &&
  arson74.quiet &&
  arson74.ringing;
check(
  '74. RTF 不卡關：樓梯路障時借幫浦車雙節梯、無幫浦車改請攻堅梯車（到場停外圍車位、特勤扛梯架設）、太高則破除路障；嫌犯困在濃煙中嗆倒改列傷患（員警不進煙熱區）；按警鈴可能縱火且警方不回報查無火煙',
  ok74,
  { ...r74, arson74, exit74 },
);

// ===== 83. 大地圖天色、煙火與天氣（js/render/map-sky.js）=====
const sky83 = (() => {
  const sb = createAppSandbox({ seed: 83 });
  return sb.run(`(() => {
    const o = {};
    const at = (h) => { S.t += (DAY_LEN * ((((h * 60 - gameMinOfDay()) % 1440) + 1440) % 1440)) / 1440; };
    at(12); o.noon = skyTint()[3] < 0.005 && dayNF() === 0;
    at(18.5); const du = skyTint(); o.dusk = du[3] > 0.03 && du[0] > du[2];
    at(5.9); const da = skyTint(); o.dawn = da[3] > 0.03 && da[2] > da[0];
    at(20); const h20 = skyHome(); at(3); o.home = h20 === 1 && skyHome() < 0.6;
    // 停電：範圍內陸續熄燈，範圍外不受影響
    S.sday = sdayS();
    S.sday.cur = { id: 9, k: 'outage', lv: 0, t0: S.t, t1: S.t + 60, prep: {}, st: {}, area: [40, 40, 72, 72] };
    const cnt = () => { let n = 0; for (let x = 40; x < 72; x += 8) for (let y = 40; y < 72; y += 8) if (skyDark(x, y)) n++; return n; };
    S.t += 2.5; const mid = cnt(); S.t += 3;
    o.outage = mid > 0 && mid < 16 && cnt() === 16 && !skyDark(39, 50) && !skyDark(72, 50);
    // 未到場的火警不畫煙；到場後畫，結案後留一會兒再散
    S.sday.cur = null;
    const inc = spawnK({ k: 'mfire' });
    const real = skyPlume, calls = [];
    skyPlume = (...a) => calls.push([a[5], a[9]]);
    const fires = () => { calls.length = 0; mapSkyFires(16, 0, N - 1, 0, N - 1, 0); return calls.find((x) => x[0] === inc.id); };
    inc.known = 1; inc.rev = false;
    const before = fires();
    inc.rev = true;
    const knew = addrKnown(inc), on = fires();
    inc.work = inc.dur * 0.9;
    const late = fires();
    S.inc = S.inc.filter((x) => x !== inc);
    const left = fires();
    S.t += 20;
    o.fire = !before && (!knew || (!!on && on[1] > late[1] && !!left && left[1] === 0 && !fires()));
    o.knew = knew;
    skyPlume = real;
    // 閃電與搖晃可關閉
    const bolts = () => { let n = 0; const t = S.t; for (let i = 0; i < 4000; i++) { S.t = t + i * 0.05; if (skyBolt({ rain: 1, wind: 1 }) > 0) n++; } S.t = t; return n; };
    SKYFX.on = true; o.bolt = bolts() > 0;
    S.sday.cur = { k: 'quake', lv: 1, t0: S.t - 1, t1: S.t + 60, prep: {}, st: {} };
    paused = false;
    mapSkyQuake(); o.shake = /translate/.test(cv.style.transform || '');
    skyFxToggle(); mapSkyQuake();
    o.off = !SKYFX.on && bolts() === 0 && !cv.style.transform && sfxPopHTML().includes('data-sfxtog="flash" class=""');
    // 完整畫一輪不改變遊戲狀態、不消耗亂數
    S.sday.cur = { id: 9, k: 'typhoon', lv: 1, t0: S.t - 30, t1: S.t + 30, prep: {}, st: {} };
    const snap = () => JSON.stringify([S.t, S.inc.length, S.units.map((u) => [u.x, u.y, u.st]), S.rep, S.money]);
    const s0 = snap(), r0 = rng;
    let used = 0;
    rng = () => { used++; return r0(); };
    for (const z of [5, 16, 40, 60]) { zoom = z / base; draw(); draw(); }
    rng = r0;
    o.pure = snap() === s0 && used === 0;
    o.ok = o.noon && o.dusk && o.dawn && o.home && o.outage && o.fire && o.knew && o.bolt && o.shake && o.off && o.pure;
    return o;
  })()`);
})();
check(
  '83. 大地圖：黃昏偏橘清晨偏冷、深夜窗光變少；停電區陸續熄燈；到場後才看得到煙柱、隨壓制變白、結案後散去；閃電與地震搖晃可關閉；繪製不改狀態',
  sky83.ok,
  sky83,
);

// ===== 84. 戰術畫面的關鍵時刻（js/tac/tac-fx.js）=====
const fx84 = (() => {
  const sb = createAppSandbox({ seed: 84 });
  return sb.run(`(() => {
    const o = {};
    let clock = 100000;
    performance.now = () => clock;
    const inc = spawnK({ k: 'mfire' });
    S.spawn = 999;
    sendLv(inc, 2);
    reindex();
    auto(inc);
    for (let n = 0; n < 20000 && !(inc.rev && inc.tac && inc.tac.sq.filter((x) => x.ty !== 'robot' && tacSquadStn(x)).length >= 3); n++) {
      step(0.05);
      if (inc.rev && !inc.tac) tacInit(inc);
    }
    const B = inc.tac;
    const own = B ? B.sq.filter((x) => x.ty !== 'robot' && tacSquadStn(x)) : [];
    if (own.length < 3) return { n: own.length, ok: false };
    const [q, r, z] = own;
    // 沒在看這個現場：不演
    tacFxEvt(B, 'collapse', '1F 樓板坍塌');
    tacFxMayday(B, q, '空氣瓶耗盡');
    o.hidden = !TFX.shake && !TFX.say.length && !TFX.focus;
    TAC.open = true; TAC.id = inc.id; TAC.B = B; TAC.vf = 0; TAC.autoPause = true; paused = false;
    SKYFX.on = true;
    // 每一種倒地原因都有對應的喊法
    const whys = ['空氣瓶耗盡', '空間迷向、氣瓶低壓', '高溫受困', '蒸汽燙傷', '遭遇閃燃', '遭天花板掉落物砸傷', '二次崩塌', '粉塵爆炸', '氣爆', 'BLEVE 火球', '遭後方來車撞擊', '下水救援時遭急流捲入', '化學暴露', '防護衣受熱損壞', '遭坍塌壓困', '遭武裝嫌犯攻擊倒地'];
    o.why = whys.every((w) => TAC_MD_WHY.some((x) => x[0].test(w)));
    // 呼救內容：三次 MAYDAY、分隊與代號、樓層位置、原因；指揮站與 RIT 回話；切到出事樓層
    q.f = 1; q.c = 0; r.task = 'rit';
    let used = 0;
    const r0 = rng;
    tacDown(inc, B, q, '空氣瓶耗盡');
    const L = TFX.say.find((x) => x.u === q.u).L;
    o.lines = L[0] === 'MAYDAY、MAYDAY、MAYDAY！' && L[1].includes(tacSquadStn(q) + ' ' + q.cs) && /分隊/.test(L[1]) && L[1].includes(tacNm(B, 1, 0)) && /氣瓶.*請求救援/.test(L[2]);
    o.reply = TFX.say.some((x) => !x.u && /靜默/.test(x.L[0])) && TFX.say.some((x) => x.u === r.u && /RIT 收到/.test(x.L[0]));
    o.floor = paused && TAC.vf === 1;
    clock += 1000;
    o.amb = tacFxFocus() === 1 && tacFxAmb().breath === 1 && !tacFxAmb().fire;
    // 第二組倒地：指揮站不重複回
    rng = () => { used++; return r0(); };
    z.f = 1; z.c = 0;
    tacFxMayday(B, z, '高溫受困');
    o.once = TFX.say.filter((x) => !x.u).length === 1;
    drawTac();
    clock += 8000;
    o.fade = tacFxFocus() === 0 && tacFxAmb() === null;
    paused = false;
    tacFxSaved(B, r, q);
    o.saved = TFX.say.some((x) => x.u === r.u && x.L[0].includes(q.cs));
    // 震動與閃光：提示類不震，關閉後不震
    TFX.shake = TFX.flash = null;
    tacFxEvt(B, 'danger', '決策：是否撤出'); tacFxEvt(B, 'danger', 'BLEVE 警戒（槽體）');
    o.calm = !TFX.shake;
    tacFxEvt(B, 'danger', tacFlr(B, TAC.vf) + '-1 室爆燃（Backdraft）');
    o.boom = !!TFX.shake && !!TFX.flash;
    drawTac(); o.moved = /translate/.test(tcv.style.transform || '');
    clock += 3000; drawTac(); o.still = !tcv.style.transform;
    SKYFX.on = false; TFX.shake = TFX.flash = null;
    tacFxEvt(B, 'collapse', '1F 樓板坍塌');
    o.off = !TFX.shake && !TFX.flash;
    // 收尾：先演再出報告；離開畫面時直接出報告；殉職沒有對白
    const el = document.getElementById('tacRep');
    B.played = 1; el.hidden = true; q.down = 0;
    const rep = tacReport(inc, B);
    o.out = tacOutro(inc, B, rep) && el.hidden;
    drawTac(); clock += 1000; drawTac(); o.wait = el.hidden && !!TFX.out;
    S.inc = S.inc.filter((x) => x !== inc);
    clock += 5000; drawTac();
    o.rep = !el.hidden && !TFX.out;
    S.inc.push(inc); TAC.open = true; TAC.id = inc.id; TAC.B = B; el.hidden = true;
    B.lodd = 1; tacOutro(inc, B, rep);
    o.lodd = TFX.out.say.length === 0 && Object.keys(tacFxAmb()).length === 0;
    tacClose();
    o.leave = !el.hidden && !TFX.out && !tacOutro(inc, B, rep);
    rng = r0;
    o.pure = used === 0;
    o.ok = Object.values(o).every(Boolean);
    return o;
  })()`);
})();
check(
  '84. 戰術關鍵時刻：MAYDAY 喊出分隊、代號、樓層與原因，指揮站與 RIT 回話、暫停時切到出事樓層；閃燃爆炸震動可關閉；結案先收尾再出報告，殉職時安靜；不影響模擬',
  fx84.ok,
  fx84,
);

// ===== 85. 爆炸與倒塌、現場的夜晚與雨天（js/tac/tac-boom.js、tac-sky.js）=====
const sky85 = (() => {
  const sb = createAppSandbox({ seed: 85 });
  return sb.run(`(() => {
    const o = {};
    let clock = 100000;
    performance.now = () => clock;
    const inc = spawnK({ k: 'mfire' });
    inc.rev = true;
    tacInit(inc);
    const B = inc.tac;
    // 事件文字 → 演出種類：警戒、決策、一般危險不算
    const kd = (s, ty) => { const b = tacBoomKind(ty || 'danger', s); return b ? b.k : ''; };
    o.kind = kd('1F-3 廚房瓦斯桶爆炸') === 'blast' && kd('氣爆：1F-2（火花）') === 'blast' && kd('BLEVE：槽車') === 'blast' && kd('二次粉塵爆炸：2F（餘燼）') === 'blast' && kd('二次崩塌') === 'dust' && kd('3F 樓板坍塌', 'collapse') === 'dust' && !kd('BLEVE 警戒（槽車）') && !kd('決策：瓦斯桶爆炸風險') && !kd('無警力保護下暴力爆發！') && !kd('人員受傷') && !kd('未爆氣囊爆開', 'warn');
    // 沒在看：不演
    tacEvt(inc, B, 'danger', '瓦斯桶爆炸', 0, [0, 1]);
    o.hidden = TAC_BOOMS.length === 0;
    TAC.open = true; TAC.id = inc.id; TAC.B = B; TAC.vf = 0; TAC.road = false; SKYFX.on = true;
    const heard = [], b0 = sfxBlast, c0 = sfxCollapse, a0 = sfxAlert;
    sfxBlast = (big, far) => heard.push('blast' + (far ? '-far' : ''));
    sfxCollapse = (big, far) => heard.push('fall' + (far ? '-far' : ''));
    sfxAlert = () => heard.push('alert');
    let used = 0;
    const r0 = rng;
    rng = () => { used++; return r0(); };
    tacEvt(inc, B, 'danger', '瓦斯桶爆炸', 0, [0, 1]);
    tacEvt(inc, B, 'danger', '瓦斯桶爆炸', 0, [1, 1]);
    B.cz = new Set([1]);
    tacEvt(inc, B, 'collapse', '2F 樓板坍塌', 0);
    tacEvt(inc, B, 'danger', '人員受傷', 0);
    o.sound = heard.join() === 'blast,blast-far,fall-far,alert';
    for (const vf of [0, 1, B.F]) { TAC.vf = vf; for (let i = 0; i < 9; i++) { drawTac(); clock += 200; } }
    clock += 9000;
    tacEvt(inc, B, 'danger', '瓦斯桶爆炸', 0, [0, 1]);
    o.clean = TAC_BOOMS.length === 1;
    sfxBlast = b0; sfxCollapse = c0; sfxAlert = a0;
    // 夜晚、颱風、停電：各樓層與屋頂都畫得出來，且不動狀態
    const lit = { n: 0 }, gl = tacSkyGlow;
    tacSkyGlow = (...a) => { lit.n++; gl(...a); };
    const at = (d) => { S.t = (Math.floor(S.t / DAY_LEN) + 1 + d) * DAY_LEN; lit.n = 0; TAC.vf = 0; drawTac(); return lit.n; };
    const day = at(0.3), night = at(0.75);
    o.night = day === 0 && night > 0;
    S.sday = S.sday || {};
    const cur0 = S.sday.cur;
    S.sday.cur = { k: 'typhoon', lv: 1, t0: S.t - 50, t1: S.t + 50 };
    let drops = 0;
    const rn = tacSkyRain;
    tacSkyRain = (...a) => { drops++; rn(...a); };
    const snap = JSON.stringify(B.cells);
    for (const vf of [0, 1, B.F]) { TAC.vf = vf; drawTac(); }
    o.rain = drops === 3;
    S.sday.cur = cur0;
    drawTac();
    o.dry = drops === 3;
    o.pure = used === 0 && JSON.stringify(B.cells) === snap;
    rng = r0;
    o.ok = Object.values(o).every(Boolean);
    return o;
  })()`);
})();
check(
  '85. 爆炸與倒塌有火球、揚塵與專屬音效（別的樓層只有悶響，警戒與決策不觸發）；現場隨大地圖有夜晚燈光與雨天；不影響模擬',
  sky85.ok,
  sky85,
);

// ===== 86. 火與水的細節、熱顯像與濃煙、地震、淹水（js/tac/tac-fire-fx.js、tac-tic.js）=====
const fx86 = (() => {
  const sb = createAppSandbox({ seed: 86 });
  return sb.run(`(() => {
    const o = {};
    let clock = 100000;
    performance.now = () => clock;
    const inc = spawnK({ k: 'mfire' });
    inc.rev = true;
    S.spawn = 999;
    sendLv(inc, 2); reindex(); auto(inc);
    for (let i = 0; i < 60000 && !(inc.tac && inc.tac.sq.length >= 3); i++) { step(0.05); if (inc.rev && !inc.tac) tacInit(inc); }
    const B = inc.tac;
    SKYFX.on = true;
    TAC.open = true; TAC.id = inc.id; TAC.B = B; TAC.vf = B.bf; TAC.road = false;
    let used = 0;
    const r0 = rng;
    rng = () => { used++; return r0(); };
    const n = B.L.N.find((a) => a.wins && a.wins.length && a.ty === 'room'), c = n.c, x = tacCel(B, B.bf, c);
    // 煙：燒旺時黑、射水幾秒後轉白、停水慢慢變回來
    Object.assign(x, { h: 0.9, s: 0.7, v: 1, bd: 1, wet: 0, vic: 1, srch: 0 });
    const lum = () => +tacSmokeCol(x).puff.split(',')[0];
    S.t += 20; lum(); S.t += 20;
    const black = lum();
    x.wet = 1; for (let i = 0; i < 4; i++) { S.t += 1; lum(); }
    const white = lum();
    x.wet = 0; S.t += 3;
    const back = lum();
    o.smoke = black < 80 && white > 190 && back < white && back > black;
    const cnt = { fire: 0, steam: 0 }, fg = tacFlameGlow, em = tacEmbers;
    tacFlameGlow = (...a) => { cnt.fire++; fg(...a); };
    let ember = 0;
    tacEmbers = (...a) => { ember++; em(...a); };
    const G = tacGeo(B), g = tctx;
    for (const y of B.cells) if (y !== x) y.h = 0;
    B.exp = B.exp || {};
    const e0 = { ...B.exp };
    for (const s of TAC_SIDES) B.exp[s] = 0;
    tacFireFx(g, B, G, B.bf);
    const tongue = cnt.fire;
    o.tongue = tongue > 0 && ember === n.wins.length;
    B.exp.n = 0.6; cnt.fire = 0;
    tacFireFx(g, B, G, B.bf);
    o.brand = cnt.fire > tongue;
    x.v = 0; B.exp.n = 0; cnt.fire = 0;
    tacFireFx(g, B, G, B.bf);
    o.closed = cnt.fire === 0;
    tacFlameGlow = fg; tacEmbers = em; Object.assign(B.exp, e0);
    // 熱顯像：只有在屋內、有 TIC 的小組能開；沒搜到的人不畫，搜到的才畫；隔著關上的門看不到
    const q = B.sq.find((a) => a.ty !== 'robot');
    Object.assign(q, { f: -1, down: 0, vcfg: { ...(q.vcfg || {}), ticLv: 1 } });
    TAC.sq = q.u;
    o.out = !tacTicBtn(B) && (tacTicToggle(B), !TAC.tic);
    Object.assign(q, { f: B.bf, c });
    tacTicToggle(B);
    o.on = TAC.tic && /熱顯像中/.test(tacTicBtn(B)) && tacTicOn(B, B.bf) === q && !tacTicOn(B, B.bf + 1);
    q.vcfg.ticLv = 0; o.noTic = !tacTicOn(B, B.bf); q.vcfg.ticLv = 1;
    let sig = [];
    const spr = skySpr;
    skySpr = (...a) => { sig.push(a[0]); return spr(...a); };
    Object.assign(x, { h: 0, gh: 0 });
    const look = () => { sig = []; tacTicDraw(g, B, G, B.bf); return sig.length; };
    x.vic = 0; const none = look();
    x.vic = 1; x.srch = 0; const hid = look();
    x.srch = 1; const seen = look();
    skySpr = spr;
    o.fog = none === hid && seen > hid;
    const see = tacTicSee(B, q);
    o.wall = see.has(c) && [...see].every((a) => a === c || tacNb(B, q.f, c).includes(a)) && see.size < B.L.N.length;
    // 濃煙裡：呼吸聲、其他聲音變小
    x.s = 0.9;
    const lv = tacSmokeAmb(B, { fire: 0.8, pass: 1 });
    o.ear = lv.breath > 0.5 && lv.fire < 0.8 && lv.pass === 1;
    x.s = 0.1;
    o.clear = tacSmokeAmb(B, { fire: 0.8 }).fire === 0.8;
    // 地震：每次只搖一下、有聲音
    let rum = 0;
    const qk = sfxQuake, cur0 = (S.sday = S.sday || {}).cur;
    sfxQuake = () => rum++;
    S.sday.cur = { k: 'quake', lv: 1, t0: S.t, t1: S.t + 99 };
    TFX.shake = null;
    const snap = JSON.stringify(B.cells);
    for (let i = 0; i < 12; i++) { drawTac(); clock += 400; }
    o.quake = rum === 1 && !!tacQuake;
    S.sday.cur = { k: 'quake', lv: 0, t0: S.t + 1, t1: S.t + 99 };
    S.t += 1; drawTac();
    o.after = rum === 2;
    S.sday.cur = cur0; sfxQuake = qk;
    o.pure = used === 0 && JSON.stringify(B.cells) === snap;
    TAC.tic = false;
    rng = r0;
    // 淹水：水退就不畫
    let f = spawnK({ k: 'flood' });
    while (f.k !== 'flood') f = spawnK({ k: 'flood' }); // 大型車到不了的地點會改開一般救護案
    f.rev = true; tacInit(f);
    let fills = 0;
    const F = f.tac, fk = new Proxy(g, { get: (t, k) => (k === 'fillRect' ? () => { fills++; } : typeof t[k] === 'function' ? t[k].bind(t) : t[k]), set: (t, k, v) => ((t[k] = v), true) });
    TAC.id = f.id; TAC.B = F; TAC.vf = 0;
    F.water.floodLv = 0.85; tacFloodDraw(fk, F, tacGeo(F)); const wet = fills;
    fills = 0; F.water.floodLv = 0; tacFloodDraw(fk, F, tacGeo(F));
    o.flood = wet > 3 && fills === 0;
    TAC.open = false;
    o.ok = Object.values(o).every(Boolean);
    return o;
  })()`);
})();
check(
  '86. 破窗火舌、火星與鄰棟飛火；射水後黑煙轉白；熱顯像只看得到所在空間與門開著的隔壁、不顯示還沒搜到的人；濃煙裡變悶並有呼吸聲；餘震搖晃落灰；淹水流動；不影響模擬',
  fx86.ok,
  fx86,
);

// ===== 87. 夜晚與雨天的車輛（js/render/sky-veh.js）=====
const veh87 = (() => {
  const sb = createAppSandbox({ seed: 87 });
  return sb.run(`(() => {
    const o = {};
    let used = 0;
    const r0 = rng;
    rng = () => { used++; return r0(); };
    const u = S.units.find((a) => a.code === '11');
    const see = { body: 0, beam: 0, shaft: 0, sum: 0 };
    const gx = { ellipse() {}, getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), setTransform() {}, clip() {}, save() {}, restore() {}, translate() {}, rotate() {}, globalAlpha: 1,
      fillRect() {}, beginPath() {}, moveTo() {}, arcTo() {}, lineTo() {}, quadraticCurveTo() {}, closePath() {}, roundRect() {}, arc() {}, rect() {},
      fill() { see.body = this.globalAlpha; }, drawImage(im) { if (im === skyBeam()) see.beam = this.globalAlpha; else if (im === skyShaft()) see.shaft++; else see.sum++; } };
    const look = (d, rain, lights) => {
      S.t = (Math.floor(S.t / DAY_LEN) + 1 + d) * DAY_LEN;
      S.sday = { ...S.sday, cur: rain ? { k: 'typhoon', lv: 1, t0: S.t - 50, t1: S.t + 50 } : null };
      Object.assign(see, { body: 0, beam: 0, shaft: 0, sum: 0 });
      gx.globalAlpha = 1;
      // 光柱用上一幀登記的車頭燈，畫兩幀
      for (let k = 0; k < 2; k++) { skyScene(gx, 't87' + lights); gx.globalAlpha = 1; skyVeh(gx, u, 60, 20, lights); skySceneEnd(); }
      return { ...see };
    };
    const day = look(0.3, 0, true), night = look(0.75, 0, true), dayRain = look(0.3, 1, true), wet = look(0.75, 1, true), off = look(0.75, 1, false);
    o.day = !day.body && !day.sum;
    o.dim = night.body > 0.4 && dayRain.body > 0.15 && wet.body > night.body;
    o.beam = !night.beam && !night.shaft && dayRain.beam > 0 && wet.beam > dayRain.beam && wet.shaft === 0;
    // 旋轉燈具才有掃動的光束；LED 照亮四周，亮暗跟燈條序列走
    const old = { ...u, trainee: true };
    const uu = u.trainee;
    u.trainee = true;
    o.halogen = look(0.75, 1, true).shaft === 4; u.trainee = uu;
    const F = skyLamps(u, u.id), P = skyLamps(old, u.id);
    o.led = F.an === null && P.an !== null && F.l >= 0 && F.l <= 1 && tacSideCol(0.1, null, false, false) === '#ff3b30' && tacSideCol(0.6, null, false, false) === '';
    o.off = off.body > 0.4 && !off.beam && !off.shaft && !off.sum;
    // 車高：大車燈照亮警車車頂、救護車一點點、消防車照不到；人在燈前較亮，室內的人不變暗
    const roof = (h, high) => {
      let a = 0, d = 0;
      const g2 = { ...gx, clip() { d = 1; }, drawImage() { a = Math.max(a, d * this.globalAlpha); } };
      SKY_LAST = { key: 'r', beams: [{ id: 'x', x: -60, y: 0, a: 0, c: 1, s: 0, W: 20, R: 150, high, hd: 0.5 }] };
      skyScene(g2, 'r'); d = 0; a = 0;
      g2.globalAlpha = 1;
      skyRoofLit(g2, 'y', 60, 20, h);
      SKY_OUT = null;
      return a;
    };
    S.t = (Math.floor(S.t / DAY_LEN) + 1.75) * DAY_LEN;
    o.roof = roof(0, 1) > 0.4 && roof(1, 1) > 0 && roof(1, 1) < 0.2 && roof(2, 1) === 0 && roof(2, 0) === 0 && roof(0, 0) < roof(0, 1);
    const man = (beams, inside) => {
      SKY_LAST = { key: 'm', beams };
      skyScene(gx, 'm', inside); see.body = 0; gx.globalAlpha = 1; skyMan(gx, 5); SKY_OUT = null;
      return see.body;
    };
    const near = [{ id: 'x', x: -20, y: 0, a: 0, c: 1, s: 0, W: 20, R: 150, high: 1, hd: 0.5 }];
    o.man = man([], null) > 0.3 && man(near, null) < man([], null) && man([], () => true) === 0;
    o.dark = skyRoomDark({ pwOn: false, bf: 1 }, 0, { s: 1 }) === 1 && skyRoomDark({ bf: 0 }, 1, { s: 0 }) < 0.7;
    // 胸燈不照站著的人頭頂、照得到蹲著的人；救護車前燈與燈條各段都有光
    SKY_CREW.now = []; skyCrewStart(gx); skyMan(gx, 5, false, true);
    const lowN = SKY_CREW.heads.length;
    skyMan(gx, 5, false, false);
    o.chest = lowN === 0 && SKY_CREW.heads.length === 1;
    skyCrewChest(gx, 'k'); skyCrewLamp(gx, [0, 0, 90, 90], 9, 9, 0, 5, 1, 0, true);
    const one = SKY_CREW.now.length;
    skyCrewLamp(gx, [0, 0, 90, 90], 9, 9, 0, 5, 1, 0, false);
    o.chest = o.chest && one === 1 && SKY_CREW.now.length === 1;
    const amb = S.units.find((x) => isAmb(x)), fire = S.units.find((x) => x.code === '11');
    const clk = tacLightClock, sees = (u, lv, light) => {
      const v = { ...u, trainee: 0, st: 'go', vstats: null, cfg: { body: { chassis: lv, light } } }, k = new Set();
      for (let i = 0; i < 60; i++) { tacLightClock = () => i * 0.05; const F = skyLamps(v, 0); k.add([F.bar.L.map(Number).join(''), F.bar.R.map(Number).join(''), Number(F.front), F.w].join('/')); }
      return [...k];
    };
    const a3 = sees(amb, 3), f2 = sees(fire, 2), f3 = sees(fire, 3), s2 = sees(fire, 2, 'strobe');
    tacLightClock = clk;
    o.lv23 = a3.includes('11/11/0/0') && a3.includes('00/00/1/0') && f2.includes('010/010/0/0') && f2.includes('111/111/0/0') && f3.includes('011/011/0/0') && f3.includes('100/100/0/0') && s2.some((x) => /1$/.test(x));
    // 室內場地裡的車不受影響
    let out = 0;
    const sv = skyVeh;
    skyVeh = () => out++;
    TAC_HIST_OUTDOOR = false; tacHistVeh(tctx, u, 0, [60, 20]);
    const inside = out;
    TAC_HIST_OUTDOOR = true; tacHistVeh(tctx, u, 0, [60, 20]);
    o.indoor = inside === 0 && out === 1;
    skyVeh = sv;
    o.pure = used === 0;
    rng = r0;
    o.ok = Object.values(o).every(Boolean);
    return o;
  })()`);
})();
check(
  '87. 夜晚與雨天車身跟著變暗；下雨時車頭燈才照出光柱；舊式旋轉燈掃動、LED 照亮四周；車頂亮不亮看車高，人員跟著變暗；胸燈不照頭頂；Lv.2、Lv.3 燈條各段與車前燈都有光；沒開燈的車與室內場地不畫；不影響模擬',
  veh87.ok,
  veh87,
);

// ===== 88. 選到小組的無線電回話；車多的分隊兩層車庫 =====
const ack88 = (() => {
  const sb = createAppSandbox({ seed: 88 });
  return sb.run(`(() => {
    const o = {};
    let clock = 1e6;
    performance.now = () => clock;
    const inc = spawnK({ k: 'mfire' });
    S.spawn = 999;
    sendLv(inc, 2); reindex(); auto(inc);
    const own = () => (inc.tac ? inc.tac.sq.filter((x) => x.ty !== 'robot' && tacSquadStn(x)) : []);
    for (let n = 0; n < 20000 && !(inc.rev && own().length >= 3); n++) {
      step(0.05);
      if (inc.rev && !inc.tac) tacInit(inc);
    }
    if (own().length < 3) return { n: own().length, ok: false };
    const B = inc.tac, [q, r, z] = own();
    let used = 0;
    const r0 = rng;
    rng = () => { used++; return r0(); };
    TAC.id = inc.id; TAC.B = B; TAC.open = false;
    tacSel(B, q.u);
    o.closed = !TFX.say.length;
    TAC.open = true; B.out = 0;
    const last = () => TFX.say.filter((x) => x.ack);
    // 每次換一組，等冷卻過了再選
    const say = (x, set) => { Object.assign(x, { f: -1, c: -1, carry: 0, fat: 0, refill: 0, air: 1, down: 0, gone: 0 }, set); clock += 11000; tacSel(B, x.u); return last()[0]; };
    S.hr.morale = 60; S.stnMor = {};
    const a = say(q, {});
    o.name = !!a && a.u === q.u && a.L[0].includes(q.cs) && last().length === 1;
    // 冷卻：同一組 10 秒內不重複；不同組可換人回話，但不會連珠炮
    clock += 3000; TFX.say = []; tacSel(B, q.u);
    o.same = !last().length;
    tacSel(B, r.u); clock += 200; tacSel(B, z.u);
    o.gap = last().length === 1 && last()[0].u === r.u;
    clock += 1000; tacSel(B, z.u);
    o.next = last().length === 1 && last()[0].u === z.u && tacAckOn(z.u) && !tacAckOn(r.u);
    // 語氣：氣量、高溫、疲勞、士氣
    const tone = (set, mor) => { S.hr.morale = mor || 60; Object.assign(q, { f: -1, c: -1, carry: 0, fat: 0, refill: 0, air: 1 }, set); return tacAckTone(B, q); };
    const x0 = tacCel(B, 0, 0); x0.h = 0;
    o.tone = tone({ f: 0, c: 0, air: 0.2 }) === 'air' && tone({ fat: 0.8 }) === 'tired' && tone({}, 30) === 'low' && tone({}, 90) === 'high' && tone({}) === 'norm' && tone({ carry: 1, air: 0.2 }) === 'carry';
    x0.h = 0.6; o.tone = o.tone && tone({ f: 0, c: 0 }) === 'hot'; x0.h = 0;
    o.air = /28%/.test(say(q, { f: 0, c: 0, air: 0.28 }).L[0]);
    o.fill = Object.values(TAC_ACK_L).every((L) => L.every((s) => s.includes('#')));
    // 倒地與 MAYDAY 靜默時不回
    TFX.say = []; clock += 11000; q.down = 1; tacSel(B, q.u); q.down = 0;
    TFX.focus = { B, k: 'mayday', t: clock - 1000, cs: '' }; tacSel(B, r.u);
    o.quiet = !last().length;
    TFX.focus = null;
    drawTac();
    o.pure = used === 0;
    rng = r0;
    // 車庫：超過 10 台才多一層，車的大小不縮
    const g = Object.create(document.createElement('canvas').getContext('2d')); g.getTransform = () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
    const lay = (n) => {
      const us = Array.from({ length: n }, () => ({ ...S.units.find((x) => x.code === '11') })), L = stnLayout(340, stnViewH(n), stnLevels(n));
      return { L, b: stnDrawGarage(g, L, us, {}, '#000', 0) };
    };
    const g8 = lay(8), g13 = lay(13);
    o.one = g8.L.lv === 1 && stnViewH(10) === STN_H;
    o.two = g13.L.lv === 2 && g13.b[0].sz.L >= g8.b[0].sz.L && g13.b[12].y > g13.b[0].y + STN_GH && g13.b[12].cy + g13.b[12].sz.L / 2 < g13.L.cy0 && g13.L.hG === g8.L.hG;
    // 前後層同一欄的裝備櫃不重疊
    o.rack = g13.b.every((b) => b.bw / g13.L.lv > 18);
    o.ok = Object.values(o).every(Boolean);
    return o;
  })()`);
})();
check(
  '88. 選到小組會報呼號回話，語氣反映氣量、高溫、疲勞與士氣；有冷卻、MAYDAY 時靜默、不影響模擬；超過 10 台車的分隊車庫多一層，車不縮小',
  ack88.ok,
  ack88,
);
