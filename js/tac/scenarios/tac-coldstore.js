// 冷凍倉庫火警：牆板是鐵皮夾保麗龍，火會躲在牆板裡往隔壁燒，外面看不到。用熱顯像找出火路，再派一組切開牆板截斷
'use strict';

Object.assign(TACK, {
  coldstore: { f: [1, 1], lay: 'open', k: [3, 4], st: 1, b: 0, vic: [0, 2] },
});
Object.assign(TAC_RK, {
  coldrm: { n: '冷凍庫', fk: 1.35, sr: 1.5 },
  packrm: { n: '理貨區', fk: 1.2, sr: 1.1 },
});
TAC_KINDS.coldstore = ['coldrm', 'coldrm', 'packrm'];

/** 火在牆板裡走到隔壁、熱顯像掃一圈、切開牆板各要幾秒；切斷以後隔多久會再找到別的路 */
const TAC_SAND_T = { walk: 30, scan: 7, cut: 8, again: 34 };

/** 要在火勢初始化之後呼叫 @param {any} inc @param {any} B */
function tacSandInit(inc, B) {
  if (inc.k !== 'coldstore') return;
  B.L.nm = '冷凍倉庫';
  B.sand = { st: 'idle', t: 0, c: -1, src: -1, known: 0, w: 0, nx: 2, cut: 0, clear: 0 };
  B.intro =
    '冷凍倉庫火警：牆板裡夾著保麗龍，火會躲在裡面往隔壁燒，外面看不到。用熱顯像掃牆板，找到火路就派一組過去切開；裡面待久了屋頂可能塌。';
}

/** 牆板裡的火接下來會走到哪一間：正在燒的房間隔壁、還沒燒過的 @param {any} B @returns {[number, number] | null} */
function tacSandPick(B) {
  /** @type {[number, number][]} */
  const L = [];
  for (const x of B.cells) {
    if (x.f !== B.bf || x.h < 0.25) continue;
    const a = B.L.N[x.c];
    for (const b of B.L.N) {
      if (b.ty !== 'room' || b.court || b.c === a.c) continue;
      const y = tacCel(B, B.bf, b.c);
      if (y.h > 0.05 || y.wet || y.sandCut) continue;
      // 共用一面牆
      const ox = Math.min(a.gx + a.gw, b.gx + b.gw) - Math.max(a.gx, b.gx),
        oy = Math.min(a.gy + a.gh, b.gy + b.gh) - Math.max(a.gy, b.gy);
      if ((ox > 0 && oy >= 0) || (oy > 0 && ox >= 0)) L.push([a.c, b.c]);
    }
  }
  return L.length ? pick(L) : null;
}

/** 還在燒的房間 @param {any} B */
const tacSandFire = (B) => B.cells.some((/** @type {any} */ x) => x.h >= 0.04);
/** 牆板都確認過了：火滅了、裡面沒有火路，也用熱顯像看過 @param {any} B */
const tacSandOk = (B) => !B.sand || (!!B.sand.clear && !tacSandFire(B));

/** 用熱顯像掃牆板；做不到時回傳原因 @param {any} inc @param {any} B */
function tacSandScan(inc, B) {
  const W = B.sand;
  if (!W || W.st === 'scan') return '';
  const q = B.sq.find((/** @type {any} */ z) => !z.down && z.ty !== 'ems' && z.ty !== 'robot');
  if (!q) return '還沒有消防小組到場，沒有人可以拿熱顯像儀';
  W.st = 'scan';
  W.t = TAC_SAND_T.scan;
  radio(inc, q.cs, '用熱顯像儀掃牆板，看哪一面在發燙。');
  return '';
}

/** 掃完了 @param {any} inc @param {any} B */
function tacSandSeen(inc, B) {
  const W = B.sand;
  W.st = 'idle';
  W.seen = B.t;
  if (W.c >= 0) {
    W.known = 1;
    radio(inc, '現場', '熱顯像看到了，' + tacNm(B, B.bf, W.c) + '的牆板裡面在燒，外面摸不出來！');
    tacEvt(inc, B, 'warn', '牆板裡有火路', 0, [B.bf, W.c]);
    return;
  }
  if (!tacSandFire(B)) {
    W.clear = 1;
    radio(inc, '現場', '每一面牆板都掃過了，沒有發燙的地方，可以收了。');
    tacEvt(inc, B, 'milestone', '牆板確認沒有餘火');
    return;
  }
  radio(inc, '現場', '目前牆板溫度都正常，火還在燒，過一下要再掃一次。');
}

/** 在那一間、可以切牆板的小組 @param {any} B */
const tacSandCrew = (B) =>
  B.sq.find(
    (/** @type {any} */ q) =>
      !q.down && q.f === B.bf && q.c === B.sand.c && q.ty !== 'robot' && q.ty !== 'ems' && q.f >= 0,
  );

/** @param {any} inc @param {any} B @param {number} dt */
function tacSandStep(inc, B, dt) {
  const W = B.sand;
  if (!W) return;
  const sop = B.sop || !B.played;
  W.idle = (W.idle || 0) + dt;
  if (W.st === 'scan') {
    W.idle = 0;
    if ((W.t -= dt) <= 0) tacSandSeen(inc, B);
  }
  // 沒有人下令：火在燒時每隔一陣子掃一次，滅了再確認一次
  if (sop && W.st === 'idle' && !W.known && !W.clear && W.idle > (tacSandFire(B) ? 22 : 5)) tacSandScan(inc, B);
  if (W.c < 0) {
    if (W.clear || !tacSandFire(B)) return;
    if ((W.nx -= dt) > 0) return;
    const p = tacSandPick(B);
    W.nx = 8;
    if (!p) return;
    [W.src, W.c] = p;
    W.w = 0;
    W.known = 0;
    W.hose = 0;
    return;
  }
  W.w += dt;
  if (W.known && tacSandCrew(B)) {
    if (!W.hose) radio(inc, tacSandCrew(B).cs, '到了，正在切開牆板，把裡面的保麗龍挖掉。');
    W.hose += dt;
    if (W.hose >= TAC_SAND_T.cut) {
      radio(inc, '現場', tacNm(B, B.bf, W.c) + '的牆板切開了，火路斷了。');
      tacEvt(inc, B, 'milestone', '切開牆板，截斷火路');
      tacCel(B, B.bf, W.c).sandCut = 1;
      Object.assign(W, { c: -1, known: 0, hose: 0, nx: TAC_SAND_T.again });
      W.cut++;
      return;
    }
  } else if (sop && W.known && (W.ai = (W.ai || 0) - dt) <= 0) {
    // 標準作業：派一組閒著的過去
    W.ai = 6;
    if (!B.sq.some((/** @type {any} */ s) => s.task === 'search' && s.tf === B.bf && s.tc === W.c)) {
      const s = B.sq.find(
        (/** @type {any} */ z) =>
          !z.down && (z.ty === 'resc' || z.ty === 'pump') && (z.task === 'idle' || z.task === 'hold'),
      );
      if (s) tacOrder(inc, s, 'search', B.bf, W.c, 1);
    }
  }
  // 已經有人在切就先不會燒出來
  if (W.w < TAC_SAND_T.walk || W.hose) return;
  const x = tacCel(B, B.bf, W.c);
  x.h = Math.max(x.h, 0.22);
  x.s = Math.max(x.s, 0.4);
  radio(inc, '現場', '火從牆板裡面燒出來了，' + tacNm(B, B.bf, W.c) + '開始冒火！');
  tacEvt(inc, B, 'warn', '火從牆板燒到隔壁', 0, [B.bf, W.c]);
  Object.assign(W, { c: -1, known: 0, hose: 0, nx: TAC_SAND_T.again });
}

/** 「下一步」 @param {any} B @returns {TacHow | null} */
function tacSandHow(B) {
  const W = B.sand;
  if (!W || W.clear) return null;
  if (W.known && W.c >= 0) {
    const at = { f: B.bf, c: W.c },
      nm = tacNm(B, B.bf, W.c);
    if (tacSandCrew(B)) return { how: '小組正在' + nm + '切開牆板，再幾秒就好', ...at };
    if (
      B.sq.some(
        (/** @type {any} */ q) => !q.down && q.ty !== 'ems' && q.tf === B.bf && q.tc === W.c && q.task !== 'idle',
      )
    )
      return { how: '小組正要到' + nm + '，到了就會切開牆板', ...at };
    return { how: '牆板裡的火快燒到' + nm + '：派一組過去「初期搜索」，到了就會切開牆板', ...at };
  }
  if (W.st === 'scan') return tacSandFire(B) ? null : { how: '小組正在用熱顯像掃牆板，再幾秒就好' };
  if (!tacSandFire(B)) return { how: '火滅了，牆板裡可能還在燒：到「結構與設施」按「熱顯像掃牆板」' };
  // 先有人對付看得到的火，再掃牆板
  if (tacBusyOn(B, ['attack']) && (W.seen === undefined || W.idle > 25))
    return { how: '火會躲在牆板裡往隔壁燒：到「結構與設施」按「熱顯像掃牆板」' };
  return null;
}

/** 結案清單 @param {any} B @returns {any[]} */
function tacSandItems(B) {
  if (!B.sand) return [];
  const ok = tacSandOk(B),
    h = ok ? null : tacSandHow(B);
  return [{ ok, tx: ok ? '牆板沒有餘火' : '牆板還沒確認', how: '火滅了之後，用熱顯像把牆板再掃一次', ...(h || {}) }];
}

/** @param {any} B */
function tacSandHTML(B) {
  const W = B.sand;
  if (!W) return '';
  const tx =
    W.st === 'scan'
      ? '熱顯像掃描中（' + Math.ceil(W.t) + ' 秒）'
      : W.clear
        ? '沒有餘火'
        : W.known && W.c >= 0
          ? tacNm(B, B.bf, W.c) + '裡面在燒'
          : W.seen === undefined
            ? '還沒掃過'
            : '上次掃過沒有異常';
  return (
    '<div class="row"><span>夾層牆板</span><span>' +
    tx +
    (W.st === 'idle' && !W.clear && !W.known
      ? ' <button data-tsand="1" title="約 7 秒；找出火躲在哪一面牆板裡">熱顯像掃牆板</button>'
      : '') +
    '</span></div>' +
    (W.cut ? '<div class="row"><span>切斷火路</span><span>' + W.cut + ' 處</span></div>' : '')
  );
}

/** 找到火路的房間：牆邊一圈紅色斜線 @param {CanvasRenderingContext2D} g @param {any} B @param {number[]} r @param {number} c */
function tacSandDraw(g, B, r, c) {
  const W = B.sand;
  if (!W.known || W.c !== c) return;
  g.save();
  g.strokeStyle = 'rgba(255,96,48,.85)';
  g.lineWidth = 5;
  g.setLineDash([9, 6]);
  g.strokeRect(r[0] + 6, r[1] + 6, r[2] - 12, r[3] - 12);
  g.restore();
}

// 牆板還沒確認就不能結案
registerTacScenario({ id: 'sand', priority: 82, readyDone: tacSandOk });
