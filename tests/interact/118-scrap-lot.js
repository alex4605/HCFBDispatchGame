// 報廢的車照先後停進訓練中心舊車停車場
'use strict';
const { check, createAppSandbox } = require('./harness');

const a = createAppSandbox({ seed: 8 }).run(`(() => {
  const o = {}, F = tcLotFrame(), cap = tcLotSlots(F).length - 1;
  const mine = () => tcLotCars(F).filter((x) => x.r).sort((p, q) => p.r.n - q.r.n);
  const at = (cs) => { const m = mine().find((x) => x.r.cs === cs); return m ? m.p.join() : ''; };
  o.none = mine().length === 0;
  const us = S.units.filter((u) => fleetCounted(u) && u.st === 'idle').slice(0, cap + 1);
  // 一般報廢與事故報廢都停進來，照先後排；轉備用車不會
  fleetAct('rsv', us[0].id); o.rsv = mine().length === 0; fleetAct('rsv', us[0].id);
  fleetAct('scrap', us[0].id);
  const r0 = rng; rng = () => 0; econTriggerCrash(us[1]); rng = r0;
  const m = mine();
  o.order = m.map((x) => x.r.cs).join() === [us[0].cs, us[1].cs].join();
  o.kind = !m[0].wreck && m[1].wreck && us[0].gone === 1 && us[1].gone === 1;
  // 已經停好的車不換格子；停滿後新車換掉停最久的那輛
  const p0 = at(us[0].cs), p1 = at(us[1].cs);
  for (const u of us.slice(2, cap)) fleetAct('scrap', u.id);
  o.full = mine().length === cap && new Set(mine().map((x) => x.p.join())).size === cap && at(us[0].cs) === p0;
  fleetAct('scrap', us[cap].id);
  o.ring = !at(us[0].cs) && at(us[cap].cs) === p0 && at(us[1].cs) === p1 && mine().length === cap;
  o.hose = tcLotCars(F).some((x) => x.old && x.code === '11');
  // 存檔讀檔後還在原位；沒有紀錄的舊存檔接上理賠紀錄裡撞毀的車
  const was = JSON.stringify(mine()), snap = saveSnapshot(), old = JSON.parse(JSON.stringify(snap));
  saveApply(snap); o.save = JSON.stringify(mine()) === was;
  delete old.s.scrapLot; saveApply(old);
  o.old = mine().length === 1 && mine()[0].r.cs === us[1].cs && mine()[0].wreck;
  reset(8); o.reset = mine().length === 0;
  return o;
})()`);
check('430. 報廢與撞毀的車照先後停進舊車停車場，停滿換掉最舊的，存檔留得住', Object.values(a).every(Boolean), a);

const b = createAppSandbox({ seed: 8 }).run(`(() => {
  const o = {}, u = S.units.find((x) => fleetCounted(x) && x.st === 'idle');
  const has = (k) => stnUnitBtns(u).includes('data-flt="' + k + ':' + u.id + '"');
  o.show = has('rsv') && has('scrap');
  // 轉備用車按一次就換，按鈕變成恢復現役
  fleetPress('rsv', u.id); o.rsv = u.rsv === 1 && stnUnitState(u) === '備用車' && stnUnitBtns(u).includes('恢復現役');
  fleetPress('rsv', u.id); o.back = !u.rsv;
  // 報廢第一次只提醒，中間按了別的就重來，再按一次才報廢
  fleetPress('scrap', u.id); o.arm = !u.gone && stnUnitBtns(u).includes('再按一次報廢') && msg.includes('不能復原');
  fleetPress('rsv', u.id); fleetPress('rsv', u.id); o.off = !stnUnitBtns(u).includes('再按一次報廢');
  fleetPress('scrap', u.id); SCRAP_ARM.till = 0; fleetPress('scrap', u.id); o.late = !u.gone;
  fleetPress('scrap', u.id); o.done = u.gone === 1;
  // 出勤中不出現
  const v = S.units.find((x) => fleetCounted(x) && x.st === 'idle' && x !== u); v.st = 'go';
  o.busy = !stnUnitBtns(v).includes('data-flt="scrap');
  return o;
})()`);
check('431. 分隊頁面可以轉備用車與報廢，報廢要再按一次', Object.values(b).every(Boolean), b);
