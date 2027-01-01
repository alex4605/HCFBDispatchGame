// 互動回歸測試 435：急救外觀——搬運包裝（ems-pack.js）、去顫貼片與衣著（tac-draw-pack.js）、車內的到場與到院下車（amb-cabin-off.js）
'use strict';

const { check, createAppSandbox } = require('./harness');

const pack = createAppSandbox({ seed: 43 }).run(`(() => {
  paused = true;
  const o = {}, r0 = RNG_ST, g = document.createElement('canvas').getContext('2d');
  const rate = (k, want, v) => { let n = 0; for (let i = 0; i < 400; i++) if (emsPack({ id: i, k, pm: {} }, i * 7, v) === want) n++; return n / 400; };
  // 局限空間多半用 SKED、車禍用長背板（改裝後換抽吸式），火災與一般救護不包
  o.kind = rate('confined', 'sked') > 0.85 && rate('rtc', 'board') > 0.7 && rate('rtc', 'vac', { spineVac: 1 }) > 0.7 && rate('rtc', 'board', { spineVac: 1 }) === 0 && rate('ems', '') === 1 && rate('mfire', '') === 1;
  o.dx = EMS_PACK_DX.test('骨盆骨折併出血性休克') && !EMS_PACK_DX.test('單純擦挫傷') && !EMS_PACK_DX.test('踝關節扭傷');
  // 衣著：未成年維持衣物；女性與未成年做心電圖時蓋著
  const S0 = { ...AMBC_BASE, ty: 'acs' };
  o.cover = civCover(civLook(5, { kid: 1 })) && civCover(civLook(5, { teen: 1, uni: 1 })) && !civCover(civLook(5, { teen: 0, old: 1 })) &&
    ambcCovered({ ...S0, pt: { fem: 1, teen: 0, old: 1 } }) && ambcCovered({ ...S0, pt: { kid: 1 } }) && !ambcCovered({ ...S0, pt: { fem: 0, old: 1 } });
  for (const k of ['', 'board', 'vac', 'sked']) for (const cpr of [0, 1]) for (const w of [{ fem: 1 }, { fem: 0 }, { kid: 1 }])
    tacVicDraw(g, 0, 0, 20, 0, { pose: 'carry', seed: 9, pack: k, cpr, aed: [0.1, -1], ...w });
  // 車內：到場先下車、之後空車；查明前看不到病人
  const c = SPAWNC.map((c) => ({ c, a: nbRoad(c[0], c[1]) })).find((x) => x.a), amb = S.units.find((u) => isAmb(u) && u.code === '91');
  const i = makeInc('ems', c.c, c.a, 'city', true, { ax: c.a[0], ay: c.a[1] });
  Object.assign(i.pm, { cc: MED.findIndex((m) => m.dx === 'stemiAnt'), ohca: false }); i.log = []; i.rev = 0; i.work = 0; S.inc = [i];
  Object.assign(amb, { inc: i.id, st: 'work', at: S.t, x: i.ax, y: i.ay, path: [], tp: 1, crew: 3, mode: 'ALS', volEms: 0 }); reindex();
  const T0 = S.t;
  S.t = T0 + 1.5; const A = ambcState(i); S.t = T0 + 9; const B = ambcState(i);
  o.out = A.k === 'out' && A.p > 0.3 && A.p < 0.7 && B.k === 'wait' && B.i === -1 && !B.imp && ambcInfoHTML(A, false).includes('到場下車');
  i.rev = 1; o.rev = ambcState(i).k === 'wait' && ambcState(i).ty === 'acs';
  // 到院：推床往車尾移、離開後車廂是空的；支援的車沒有病人就沒有畫面
  const H = HOSP[0], T = HAND_BASE;
  amb.hpt = [{ d: 'cath', c: 1, z: 0, pk: 'board' }];
  Object.assign(amb, { st: 'give', x: H.x[0], y: H.x[1], path: [], wait: T }); hospAdmit(amb, 0, T); HOSP_HAND.set(amb, { T, ex: 0, down: 0 });
  o.keep = S.hospPt[S.hospPt.length - 1].pk === 'board';
  const P = []; for (let e = 0; e < 8; e += 0.2) { amb.wait = T - e; const s = ambcState(i); P.push([s.k, s.p, ambcSlide(s)]); ambcCabin(g, s, e); for (const [q, x] of [['ohca', {}], ['trauma', { pack: 'sked' }], ['med', { cop: true, kin: { r: '太太', fem: 1, old: 0, back: 0, call: 0 } }]]) ambcCabin(g, { ...s, ty: q, steps: [...AMBC_PLAN[q], AMBC_OFF], i: AMBC_PLAN[q].length, ...x }, e); }
  o.off = P.every((x) => x[0] === 'off') && P.every((x, n) => !n || (x[1] >= P[n - 1][1] && x[2] >= P[n - 1][2])) && P[0][2] === 0 && P[P.length - 1][2] > 3;
  o.rows = ambcRows(ambcState(i)).some((r) => r[0] === '送往');
  amb.hpt = []; o.none = ambcState(i) === null;
  o.rng = RNG_ST === r0 || 'makeInc';
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('435. 急救外觀：SKED 與長背板看案類與傷勢、未成年維持衣物、車內到場與到院下車', pack.ok, pack);
