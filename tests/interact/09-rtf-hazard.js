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
const ok74 =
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
  { ...r74, arson74 },
);
