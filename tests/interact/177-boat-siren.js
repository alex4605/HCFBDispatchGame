// 救生艇由拖車拖著走：警笛、發動聲與警示燈只來自拖車，艇自己沒有
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  const b = S.units.find((u) => u.code === '艇' && !u.ma && boatTowOf(u));
  const inc = spawn({ k: 'ship', where: (x, y) => Math.abs(x - b.x) + Math.abs(y - b.y) <= 14 });
  o.sent = send(inc, b);
  const t = findUnit(b.towBy), ids = (L) => L.map((w) => w[0]);
  // 整裝：車庫只有拖車發動
  sirenEngOn.clear();
  sirenAmbStn(b.si);
  o.engine = sirenEngOn.has(t.id) && !sirenEngOn.has(b.id);
  for (let i = 0; i < 4000 && (b.turn > 0 || t.turn > 0); i++) step(0.05);
  // 路上：戰術、地圖、分隊三種畫面都只聽到拖車
  const p0 = [t.path, b.path];
  t.path = t.path.slice(-5); b.path = b.path.slice(-5);
  const tac = ids(sirenWanted(inc));
  [t.path, b.path] = p0;
  o.tac = tac.includes('u' + t.id) && !tac.includes('u' + b.id);
  setZoom((zoom * SC_MAP * 1.1) / cell());
  cam = { x: (t.x + 0.5) * cell() - cw / 2, y: (t.y + 0.5) * cell() - ch / 2 };
  const map = ids(sirenWantedMap());
  o.map = map.includes('mu' + t.id) && !map.includes('mu' + b.id);
  const stn = ids(sirenWantedStn(b.si));
  o.stn = stn.includes('sv' + t.id) && !stn.includes('sv' + b.id);
  o.lampGo = tacLightOff(b) && !tacLightOff(t);
  // 到場下水後也沒有燈；機器人在載運車上有、卸下作業後沒有
  o.lampWork = tacLightOff({ code: '艇', st: 'work' });
  o.robot = !unitNoLamp({ code: '履', st: 'go' }) && unitNoLamp({ code: '履', st: 'work' });
  // 外縣市支援的艇自帶載運車，照常鳴笛
  o.ma = !sirenNone({ code: '艇', ma: 1 });
  return o;
})()`);
check(
  '662. 救生艇沒有自己的警笛、發動聲與警示燈，只有拖車有',
  Object.values(r).every((v) => v === true),
  r,
);
