// 案件生成：火災與受困的災情參數（救護在 case-ems.js、報案對話在 call-log.js）
'use strict';
function nearHyd(inc) {
  const f = getF(inc, 0);
  let b = null,
    bd = INF;
  for (const h of S.hyd) {
    const d = f.D[K(h[0], h[1])];
    if (d < bd) {
      bd = d;
      b = h;
    }
  }
  if (!b) return { h: null, d: 999, p: null, cl: 0 };
  let k = K(b[0], b[1]);
  const p = [];
  while (f.P[k] >= 0) {
    k = f.P[k];
    const c = cellOf(k);
    p.push([(c / N) | 0, c % N]);
  }
  return { h: b, d: Math.round(bd), p, cl: RD[K(b[0], b[1])] || 2 };
}

function arrNeed(level, wild, trap) {
  const acc = {},
    tbl = wild ? WARR : ARR;
  for (let l = 1; l <= level; l++) for (const it of tbl[l] || []) acc[it[0]] = (acc[it[0]] || 0) + it[1];
  const order = ['11', '21', '57', '61', '75', '71', '履', '41', '91'];
  return order
    .filter((c) => acc[c])
    .map((c) => {
      const als = c === '91' && trap >= 1;
      // 山區（WARR）：越野警備車可代替指揮車與救助車
      const codes = (ALT[c] || [c]).concat(wild && (c === '41' || c === '71') ? ['43'] : []);
      return G(codes, acc[c], LB[c] + (c === '91' ? (als ? ' ALS' : ' BLS') : ''), als ? 1 : 0);
    });
}
function mkFire(d) {
  const area = Math.round((30 + rng() * rng() * (d.wild ? 520 : 300)) / 5) * 5;
  const load = d.fac
    ? wpick({ 高: 0.45, 極高: 0.4, 中: 0.15 })
    : d.wild
      ? wpick({ 中: 0.5, 高: 0.4, 低: 0.1 })
      : wpick({ 低: 0.28, 中: 0.42, 高: 0.24, 極高: 0.06 });
  const r = rng();
  const trap = d.wild
    ? r < 0.85
      ? 0
      : 1
    : r < 0.4
      ? 0
      : r < 0.66
        ? 1
        : r < 0.84
          ? 2
          : r < 0.94
            ? 3
            : 4 + Math.floor(rng() * 3);
  const stab = wpick({ 高: 0.74, 中: 0.2, 低: 0.06 });
  let lvl = 1;
  if (area >= 120 || trap >= 2 || load === '高' || load === '極高' || d.hi) lvl = 2;
  if (area >= 340 || trap >= 5 || (stab === '低' && area >= 180) || (load === '極高' && area >= 240)) lvl = 3;
  const need = arrNeed(lvl, d.wild, trap);
  if (trap >= 1 && !need.some((g) => g.c.indexOf('71') >= 0)) need.push(G(['71'], 1, '救助器材車'));
  if (stab === '低' && !d.wild) need.push(G(['履'], 1, '消防機器人'));
  if (load === '極高' && !need.some((g) => g.c.indexOf('57') >= 0) && !d.wild) need.push(G(['57'], 1, '泡沫車'));
  const LF = { 低: 0.85, 中: 1, 高: 1.25, 極高: 1.5 }[load] || 1;
  const tot = need.reduce((a, g) => a + g.n, 0);
  return {
    need,
    pm: { area, load, trap, stab, lvl },
    dur: Math.round((10 + tot * 1.5) * LF * (1 + area / 420)),
    t: 130 + lvl * 30 + (d.wild ? 40 : 0),
    pay: Math.round(700 + area * 8 + trap * 600 + lvl * 900),
    pen: 7 + trap * 3 + lvl * 2 + (stab === '低' ? 5 : 0),
  };
}
function mkTrap() {
  const trap = 1 + Math.floor(rng() * 3),
    als = trap >= 2;
  const need = [
    G(['71'], 1, '救助器材車'),
    G(['91'], Math.max(1, Math.ceil(trap / 2)), als ? '救護 ALS' : '救護 BLS', als ? 1 : 0),
    G(['11', '16'], 2, '幫浦車'),
  ];
  if (trap >= 2) need.push(G(['41'], 1, '指揮車'));
  return { need, pm: { trap }, dur: 12 + trap * 2, pay: 1100 + trap * 520, pen: 10 + trap * 2 };
}
/** 每一格屬於哪一區，第一次問到才算；地圖重建（spawnCands）時清掉 @type {string[]} */
let ZONEC = [];
/** @param {number} x @param {number} y @returns {string} */
function zoneOf(x, y) {
  if (!(Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < N && y < N)) return zoneCalc(x, y);
  const k = K(x, y);
  return ZONEC[k] || (ZONEC[k] = zoneCalc(x, y));
}
function zoneCalc(x, y) {
  for (let i = 0; i < 4; i++) {
    const c = cls(x + DIR[i][0], y + DIR[i][1]);
    if (c === 4 || c === 7) return 'hiway';
  }
  if (ter(x, y) === 7) return 'industry';
  for (let i = 0; i < 4; i++) if (ter(x + DIR[i][0], y + DIR[i][1]) === 7) return 'industry';
  if (ter(x, y) === 4) return 'airport';
  if (ter(x, y) === 3) return 'port';
  for (let i = 0; i < 4; i++) if (ter(x + DIR[i][0], y + DIR[i][1]) === 3) return 'port';
  if (ter(x, y) === 2) return 'forest';
  for (let i = 0; i < 4; i++) if (ter(x + DIR[i][0], y + DIR[i][1]) === 2) return 'forest';
  for (let i = 0; i < 4; i++) if (ter(x + DIR[i][0], y + DIR[i][1]) === 1) return 'water';
  return inCity(x, y) ? 'city' : 'rural';
}
