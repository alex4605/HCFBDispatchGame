// 電影院火警：觀眾坐在黑漆漆的影廳裡。走大廳出去最快，但煙會嗆傷人；太平門安全，要先派一組去把門打開
'use strict';

Object.assign(TACK, {
  cinemafire: { f: [5, 7], lay: 'corridor', k: [2, 3], b: 0, vic: [0, 1], ofF: 1, ofK: 'snackbar' },
});
Object.assign(TAC_RK, {
  cinehall: { n: '影廳', fk: 1.15, sr: 0.8 },
  snackbar: { n: '販賣部', fk: 1.35, sr: 1.2 },
});
TAC_KINDS.cinemafire = ['shelf', 'office', 'food'];
TAC_CVW.cinemafire = TAC_OFW;

/** 打開太平門要幾秒、每人走出去幾秒、沒有人帶時多久嗆倒一人、走大廳幾人裡會嗆傷一人 */
const TAC_CINE_T = { door: 6, go: 0.35, wait: 14, hurt: 13 };

/** 樓上某一層是影城：最大兩間是影廳，最小一間是販賣部；要在起火點決定之前呼叫 @param {any} inc @param {any} B @param {any} T @param {(f: number, c: number, k: string) => void} use */
function tacCineFloors(inc, B, T, use) {
  if (inc.k !== 'cinemafire') return;
  const f = B.bf + 1 + Math.floor(rng() * Math.max(1, B.F - B.bf - 1)),
    rooms = B.L.N.filter(
      (/** @type {any} */ n) => n.ty === 'room' && !n.court && !n.ev && !/^(bath|wc)$/.test(n.kind),
    ).sort((/** @type {any} */ a, /** @type {any} */ b) => b.gw * b.gh - a.gw * a.gh);
  if (rooms.length < 3) return;
  T.ofF = f - B.bf;
  rooms.forEach((/** @type {any} */ n, /** @type {number} */ i) =>
    use(f, n.c, i < 2 ? 'cinehall' : i === rooms.length - 1 ? 'snackbar' : i % 2 ? 'office' : 'food'),
  );
  B.L.nm = '影城大樓';
  B.cine = { f, c: rooms[0].c, n: 26 + Math.floor(rng() * 20), st: 'sit', t: 0, w: 0, out: 0, hurt: 0 };
  B.cine.n0 = B.cine.n;
  B.intro =
    '電影院火警：' +
    tacNm(B, f, rooms[0].c) +
    '還有 ' +
    B.cine.n +
    ' 位觀眾坐在裡面。走大廳最快，但會嗆傷人；太平門安全，要先派一組到影廳把門打開。';
}

/** 影廳外面的走廊有沒有煙 @param {any} B */
const tacCineSmoky = (B) =>
  B.cells.some((/** @type {any} */ x) => x.f === B.cine.f && x.ty === 'hall' && x.s > 0.25) ||
  tacCel(B, B.of, B.oc).h > 0.3;
/** 在影廳裡、能開太平門的小組 @param {any} B */
const tacCineCrew = (B) =>
  B.sq.find((/** @type {any} */ q) => !q.down && q.ty !== 'robot' && q.f === B.cine.f && q.c === B.cine.c);

/** 決定怎麼帶觀眾出去：lobby 走大廳、door 開太平門 @param {any} inc @param {any} B @param {string} k */
function tacCineGo(inc, B, k) {
  const G = B.cine;
  if (!G || G.st === 'open' || G.st === 'done' || G.st === k) return;
  G.st = k;
  G.t = 0;
  radio(
    inc,
    '指揮官',
    k === 'lobby'
      ? '影廳開燈、停止播放，請工作人員帶觀眾壓低身體走大廳樓梯下來。'
      : '影廳開燈、停止播放，請觀眾先留在座位，一組過去打開太平門。',
  );
}

/** 影廳裡嗆倒一人 @param {any} inc @param {any} B */
function tacCineHurt(inc, B) {
  const G = B.cine,
    x = tacCel(B, G.f, G.c);
  G.n--;
  G.hurt++;
  x.vic++;
  x.rep = 1;
  x.vh = Math.min(x.vh || 1, 0.8);
  x.why = 'hurt';
  B.vtot++;
}

/** @param {any} inc @param {any} B @param {number} dt */
function tacCineStep(inc, B, dt) {
  const G = B.cine;
  if (!G || G.st === 'done') return;
  G.w += dt;
  const sop = B.sop || !B.played;
  if (G.st === 'sit') {
    if (sop && G.w > 7) tacCineGo(inc, B, tacCineSmoky(B) ? 'door' : 'lobby');
    // 沒有人帶：影廳很暗，有人往煙裡跑
    if (tacCineSmoky(B) && (G.k = (G.k || 0) + dt) >= TAC_CINE_T.wait && G.hurt < 3) {
      G.k = 0;
      tacCineHurt(inc, B);
      radio(inc, '影城人員', '裡面很暗，有觀眾自己往外跑，在門口嗆倒了！');
      tacEvt(inc, B, 'danger', '影廳有觀眾嗆倒', 1);
    }
    return;
  }
  if (G.st === 'door') {
    // 開始開門之後就算小組往裡面找人，門也會繼續打開
    if (G.t > 0 || tacCineCrew(B)) {
      G.t += dt;
      if (G.t >= TAC_CINE_T.door) {
        G.st = 'open';
        G.via = 'door';
        G.t = 0;
        radio(inc, '現場', '太平門打開了，外面的安全梯沒有煙，觀眾正在往下走。');
        tacEvt(inc, B, 'milestone', '太平門打開');
      }
    } else if (sop && (G.ai = (G.ai || 0) - dt) <= 0) {
      // 標準作業：派一組閒著的過去；等太久就改走大廳
      G.ai = 6;
      const s = B.sq.find(
        (/** @type {any} */ z) =>
          !z.down && (z.ty === 'resc' || z.ty === 'pump') && (z.task === 'idle' || z.task === 'hold'),
      );
      if (s && !B.sq.some((/** @type {any} */ z) => z.task === 'search' && z.tf === G.f && z.tc === G.c))
        tacOrder(inc, s, 'search', G.f, G.c, 1);
    }
    return;
  }
  // 觀眾一個一個走出去
  G.t += dt;
  while (G.n > 0 && G.t >= TAC_CINE_T.go) {
    G.t -= TAC_CINE_T.go;
    if (G.st === 'lobby' && tacCineSmoky(B) && (G.m = (G.m || 0) + 1) >= TAC_CINE_T.hurt) {
      G.m = 0;
      tacCineHurt(inc, B);
      radio(inc, '影城人員', '大廳煙太濃，有觀眾走到一半嗆倒了！');
      tacEvt(inc, B, 'danger', '走大廳的觀眾嗆倒', 1);
      continue;
    }
    G.n--;
    G.out++;
  }
  if (G.n > 0) return;
  G.st = 'done';
  radio(
    inc,
    '影城人員',
    '影廳的觀眾都出來了，' + G.out + ' 位在樓下集合' + (G.hurt ? '，還有 ' + G.hurt + ' 位嗆傷走不動。' : '。'),
  );
  tacEvt(inc, B, 'milestone', '影廳觀眾疏散完成');
}

/** 「下一步」；已經有小組去開門時，火場那邊的提示照常往下走（fire） @param {any} B @param {boolean} [fire] @returns {TacHow | null} */
function tacCineHow(B, fire) {
  const G = B.cine;
  if (!G || G.st === 'done' || G.st === 'open' || G.st === 'lobby') return null;
  const at = { f: G.f, c: G.c },
    nm = tacNm(B, G.f, G.c);
  if (G.st === 'sit')
    return {
      how: tacCineSmoky(B)
        ? '影廳還有 ' + G.n + ' 位觀眾，大廳有煙：到「結構與設施」按「開太平門」'
        : '影廳還有 ' + G.n + ' 位觀眾，大廳還沒有煙：到「結構與設施」按「走大廳出去」',
      ...at,
    };
  const go = B.sq.some((/** @type {any} */ q) => !q.down && q.tf === G.f && q.tc === G.c && q.task !== 'idle');
  if (fire && (go || G.t > 0)) return null;
  if (G.t > 0) return { how: '小組正在打開' + nm + '的太平門，再幾秒就好', ...at };
  if (go) return { how: '小組正要到' + nm + '，到了就會打開太平門', ...at };
  return { how: '派一組到' + nm + '「初期搜索」，到了就會打開太平門帶觀眾出去', ...at };
}

/** 結案清單 @param {any} B @returns {any[]} */
function tacCineItems(B) {
  const G = B.cine;
  if (!G) return [];
  const ok = G.st === 'done',
    h = ok ? null : tacCineHow(B);
  return [{ ok, tx: ok ? '觀眾都出來了' : '影廳 ' + G.n + ' 位觀眾', how: '觀眾正在往外走，再等一下', ...(h || {}) }];
}

const TAC_CINE_ST = {
  sit: '還坐在裡面',
  door: '等太平門打開',
  lobby: '正在走大廳',
  open: '正在走太平門',
  done: '都出來了',
};
/** @param {any} B */
function tacCineHTML(B) {
  const G = B.cine;
  if (!G) return '';
  const b = (/** @type {string} */ k, /** @type {string} */ n, /** @type {string} */ t) =>
    ' <button data-tcine="' + k + '" title="' + t + '">' + n + '</button>';
  return (
    '<div class="row"><span>影廳觀眾</span><span>' +
    (G.st === 'done' ? '' : G.n + ' 位，') +
    TAC_CINE_ST[/** @type {'sit'} */ (G.st)] +
    (G.hurt ? '，嗆傷 ' + G.hurt + ' 位' : '') +
    '</span></div>' +
    (G.st === 'sit' || G.st === 'door'
      ? '<div class="row"><span>怎麼出去</span><span>' +
        (G.st === 'sit' ? b('door', '開太平門', '要派一組到影廳，約 6 秒打開；沒有煙，不會有人嗆傷') : '') +
        b('lobby', '走大廳出去', '馬上就能走；大廳有煙時，會有人嗆傷') +
        '</span></div>'
      : '')
  );
}

/** 影廳：銀幕、一排排座位，還坐著的觀眾畫成小圓點 @param {CanvasRenderingContext2D} g @param {any} B @param {number[]} r @param {boolean} dark */
function tacCineDraw(g, B, r, dark) {
  const G = B.cine,
    u = Math.min(r[2], r[3]),
    x0 = r[0] + u * 0.1,
    y0 = r[1] + u * 0.2,
    w = r[2] - u * 0.2,
    h = r[3] - u * 0.32,
    nx = Math.max(4, Math.min(12, Math.floor(w / 15))),
    ny = Math.max(3, Math.min(8, Math.floor(h / 17)));
  g.fillStyle = dark ? '#2a2723' : G.st === 'sit' ? '#a8c4dc' : '#5b6670';
  g.fillRect(r[0] + r[2] * 0.15, r[1] + 6, r[2] * 0.7, 4);
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const x = x0 + ((i + 0.5) * w) / nx,
        y = y0 + ((j + 0.5) * h) / ny,
        // 坐滿的順序打散，人走掉就空出位子
        on = Math.floor(hsh(j * nx + i, 17) * nx * ny) < (G.n * nx * ny) / Math.max(nx * ny, G.n0);
      g.fillStyle = dark ? '#1b1916' : '#7a2f36';
      g.fillRect(x - 4.5, y - 3, 9, 7);
      if (!on || dark) continue;
      g.fillStyle = ['#e0c3a0', '#c9d3dc', '#d8b48c', '#b9c7a8'][(i * 5 + j * 3) % 4];
      g.beginPath();
      g.arc(x, y, 3.1, 0, TAU);
      g.fill();
    }
}

// 觀眾還沒出來就不能結案
registerTacScenario({
  id: 'cine',
  priority: 83,
  readyDone: (/** @type {any} */ B) => !B.cine || B.cine.st === 'done',
});
