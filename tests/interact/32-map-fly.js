// 選取案件時的鏡頭飛行
'use strict';
const { check, createAppSandbox } = require('./harness');

const fly82 = createAppSandbox({ seed: 82 }).run(`(() => {
  paused = true;
  const go = (from, to, cut) => {
      fly = null;
      zoom = FLY_C / base;
      center(from);
      flyTo(to);
      const dur = fly.dur, xs = [], cs = [];
      let v = 0, n = 0;
      for (let t = 1000; fly && n < 400; t += 16, n++) {
        if (cut && n === cut) { setZoom(zoom); break; }
        flyStep(t);
        const c = cell(), x = (cam.x + cw / 2) / c;
        if (![c, cam.x, cam.y].every(Number.isFinite)) v = 1;
        xs.push(x);
        cs.push(c);
      }
      return { dur, xs, cs, bad: v, fly: !!fly };
    },
    P = { x: 60, y: 60 }, Q = { x: 190, y: 180 }, R = { x: 62, y: 60 },
    far = go(P, Q),
    want = { x: cam.x, y: cam.y };
  center(Q);
  // 停在案件正中央、倍率回到現場
  const land = !far.bad && Math.abs(want.x - cam.x) < 0.01 && Math.abs(want.y - cam.y) < 0.01 && Math.abs(cell() - FLY_C) < 0.01;
  // 距離遠：途中拉遠到看得出全市位置；一路往目的地走、不來回
  const high = Math.min(...far.cs) < MAP_LOD_MID && far.xs.every((x, i) => !i || x >= far.xs[i - 1] - 0.05);
  // 就在附近：直接滑過去，不會退到遠景
  const near = go(P, R), nearOk = !near.bad && Math.min(...near.cs) > SC_MAP && near.dur <= far.dur;
  // 原地再點一次、途中被玩家的操作打斷
  const same = go(P, P), sameOk = !same.bad && !same.fly;
  const cut = go(P, Q, 20), cutOk = !cut.bad && !cut.fly;
  return { ok: land && high && nearOk && sameOk && cutOk && far.dur <= 1.3, land, high, nearOk, sameOk, cutOk, dur: far.dur, min: Math.min(...far.cs), nmin: Math.min(...near.cs) };
})()`);
check('82. 切換案件的鏡頭：遠處先拉遠再拉近、附近直接滑過去、準確停在案件上，途中操作可打斷', fly82.ok, fly82);
