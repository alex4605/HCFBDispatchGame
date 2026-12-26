// 核心互動測試：夜晚與雨天的車輛、選到小組的回話、兩層車庫
'use strict';
const { check, createAppSandbox } = require('./harness');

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
    o.dark = skyRoomDark({ bf: 1 }, 0, { s: 1 }, false) === 1 && skyRoomDark({ bf: 0 }, 1, { s: 0 }, true) < 0.7;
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
