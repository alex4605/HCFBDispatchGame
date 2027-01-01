// 室內陳設：每種房間都有家具、不超出房間、不擋門口、同一間每次一樣；只負責畫，不動模擬亂數
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 7 }).run(`(() => {
  S.spawn = S.dspawn = 9e9;
  paused = true;
  const bad = [], r0 = RNG_ST, g = ctx;
  const sizes = [[150, 110], [90, 130], [60, 46], [320, 90], [260, 240], [30, 30]];
  for (const kind in FN_FIT)
    sizes.forEach(([w, h], i) => {
      for (let seed = 1; seed < 9; seed++) {
        const r = [10, 20, w, h], M = fnScale(Math.min(w, h), 110, kind), door = [10 + w / 2, 20 + h];
        const mk = () => { const R = new FnRoom(r, M, seed * 77, [door]); FN_FIT[kind](R); return R; };
        const R = mk(), id = kind + ' ' + w + 'x' + h + ' #' + seed;
        if (!R.it.length && i < 2) bad.push(id + '：沒有家具');
        if (JSON.stringify(mk().it) !== JSON.stringify(R.it)) bad.push(id + '：兩次不一樣');
        for (const q of R.it) {
          const hz = q.rot % 2 === 0, bw = (hz ? q.w : q.d) / 2, bh = (hz ? q.d : q.w) / 2;
          if (!FN_ART[q.k]) bad.push(id + '：沒有畫法 ' + q.k);
          if (q.o.flat || q.o.force) continue;
          if (q.x - bw < 8 || q.y - bh < 18 || q.x + bw > 12 + w || q.y + bh > 22 + h) bad.push(id + '：超出房間 ' + q.k);
          if (Math.abs(q.x - door[0]) < bw && q.y + bh > door[1] - 0.4 * M) bad.push(id + '：擋住門口 ' + q.k);
        }
        if (seed < 3) for (const ch of [0, 0.9]) if (!fnRoomDraw(g, r, kind, seed, ch, 110, [door])) bad.push(id + '：沒有畫');
      }
    });
  for (const k in FN_FLOOR_KIND) for (const f of FN_FLOOR_OF[FN_FLOOR_KIND[k]] || [0]) if (!FN_FLOOR[f]) bad.push('地板 ' + k);
  if (RNG_ST !== r0) bad.push('用掉了模擬亂數');
  return { n: Object.keys(FN_FIT).length, bad: bad.slice(0, 12), more: bad.length };
})()`);
check('520. 室內陳設：每種房間都有家具、不超出房間、不擋門口、同一間每次一樣', r.n > 40 && !r.more, r);
