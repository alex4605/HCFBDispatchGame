// 282–283：保養廠接手車輛業務與保養股長的建議；民力科的總幹事、總隊長
'use strict';
const { check, createAppSandbox } = require('./harness');
const run = (code) => createAppSandbox({ seed: 8 }).run(code);

const a = run(`(() => {
  STAGE_ALL = true; fleetEnsure();
  const o = {};
  const T = depotAdvAt();
  for (const u of S.units) if (fleetCounted(u)) { u.cond = 90; u.ovh = 0; }
  o.none = depotAdviceList().length === 0 && tcDepotHTML().includes('目前沒有需要');
  const w = S.units.filter((u) => u.code === '11' && fleetCounted(u) && u.st === 'idle');
  S.money = 90000;
  // 還修得回來就建議大修；大修三次後改建議換新車；停駛排最前面
  w[0].cond = 40; w[1].cond = 35; w[1].ovh = 3; w[2].cond = 5;
  const L = depotAdviceList(), of = (u) => L.find((x) => x.u === u);
  o.ovh = of(w[0]).act === 'ovh' && of(w[0]).why.includes('85');
  o.rep = of(w[1]).act === 'replace';
  o.first = L[0].u === w[2] && L[0].why.includes('停駛');
  // 備用車修不回來：報廢
  w[1].rsv = 1; o.scrap = depotAdvice(w[1]).act === 'scrap'; w[1].rsv = 0;
  // 經費不夠、執勤中都會說先等
  S.money = 1; o.poor = depotAdvice(w[0]).hold.includes('經費'); S.money = 90000;
  w[0].st = 'go'; o.busy = depotAdvice(w[0]).hold.includes('執勤'); w[0].st = 'idle';
  // 同隊同型車夠多：最舊的一輛轉備用
  const s = w.find((u) => ![w[0], w[1], w[2]].includes(u)), extra = w.slice(-2);
  const keep = extra.map((u) => u.si);
  extra.forEach((u) => (u.si = s.si)); s.cond = Math.max(T, 55) + 3;
  o.rsv = s.cond >= 65 || depotAdvice(s).act === 'rsv';
  extra.forEach((u, i) => (u.si = keep[i])); s.cond = 90;
  // 頁面：只看畫面不改狀態、不動亂數；採購頁只剩入口
  const r0 = JSON.stringify([S.units.map((u) => [u.id, u.cond, u.st, u.rsv]), S.money]);
  handleHqClick({ hqtab: 'depot:refit' });
  o.go = sel === SCHOOL_ID && TC_TAB === 'depot' && depotTab === 'refit' && schoolHTML().includes('data-garage="tpl:11"');
  handleHqClick({ hqtab: 'depot:shop' }); o.shop = schoolHTML().includes('id="tcView"') && schoolHTML().includes('自動排程大修');
  handleHqClick({ hqtab: 'depot' });
  const h = schoolHTML();
  o.care = depotTab === 'care' && h.includes('保養股股長') && h.includes('建議大修延役') && h.includes('data-flt="ovh:' + w[0].id + '" class="on"');
  o.same = r0 === JSON.stringify([S.units.map((u) => [u.id, u.cond, u.st, u.rsv]), S.money]);
  hqRescTab = 'buy'; const b = hqRescueHTML();
  o.hq = b.includes('data-hqtab="depot"') && !b.includes('data-garage=') && !b.includes('data-flt=');
  // 照建議按下去就送廠，建議跟著消失
  fleetAct('ovh', w[0].id); o.sent = depotNeeds(w[0]) && !depotAdvice(w[0]);
  return o;
})()`);
check('282. 保養廠：保養股長逐車建議大修、汰換、報廢、備用；搶救科只留採購入口', Object.values(a).every(Boolean), a);

const b = run(`(() => {
  STAGE_ALL = true; S.money = 90000;
  const o = {}, c = civEnsure();
  c.ui.sub = 'train'; const t = hqCivilFullHTML();
  c.ui.sub = 'act'; const v = hqCivilFullHTML();
  c.ui.sub = 'ov'; const ov = hqCivilFullHTML();
  o.train = t.includes('義消總隊總幹事') && !t.includes('義消總隊總隊長') && /局長(早|午安|晚安)/.test(t) && t.includes('總幹事推薦');
  o.act = v.includes('義消總隊總隊長') && !v.includes('義消總隊總幹事') && /局長(早|午安|晚安)/.test(v) && v.includes('總隊長推薦');
  o.ov = !ov.includes('總幹事') && !ov.includes('總隊長推薦');
  // 推薦跟著現況：外洩風險高先講保密，關係差先坐下來談；冷卻中的不推薦
  const s = c.sectors.urban;
  s.info = 90; o.leak = civVolActPick('urban').k === 'infosec';
  s.info = 40; s.rel = 30; o.rel = civVolActPick('urban').k === 'cadre_meet' && civVolTrainPick('urban').k === 'basic';
  s.rel = 60; s.prof = 60; s.maskEquipped = false; o.mask = civVolTrainPick('urban').k === 'mask_pkg';
  s.maskEquipped = true; o.noMask = civVolTrainPick('urban').k !== 'mask_pkg';
  const k0 = civVolTrainPick('urban').k; civRunTrain('urban', k0);
  o.cd = !civVolTrainPick('urban') || civVolTrainPick('urban').k !== k0;
  // 每一句都組得出來：各模式、各天、兩個板塊
  o.lines = true;
  for (const mode of ['new', 'cont', 'rescue']) for (let d = 1; d < 14; d++) for (const k of ['urban', 'rural']) {
    S.mode = mode; S.day = d;
    for (const [r, L] of [['vol_sec', VOL_SEC_LINES], ['vol_chief', VOL_CHIEF_LINES]]) {
      const m = civMetrics(k), x = civVolLine(L, m);
      if (!x || (mode === 'rescue' && x.includes('老局長'))) o.lines = false;
    }
  }
  o.svg = ['depot_chief', 'vol_sec', 'vol_chief'].every((r) => portraitHqAvatarSVG(r).includes(HQ_PORTRAIT_META[r].n) && portraitHqAvatarSVG(r).length > 2500);
  return o;
})()`);
check('283. 民力科：總幹事與總隊長的問好、看法與推薦', Object.values(b).every(Boolean), b);
