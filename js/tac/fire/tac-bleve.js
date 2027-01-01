// 壓力容器（液化石油氣槽車、鋼瓶區）受火燒烤：升壓、射水冷卻、安全閥與 BLEVE
'use strict';

// 壓力容器（LPG 槽體、鋼瓶區）受火焰直接燒烤時壓力上升；射水冷卻（防護射水、雲梯射水、攻擊）讓壓力下降；
// 50% 安全閥起跳（尖嘯、噴出火炬）；75% 安全官警告；100% BLEVE：火球與破片，半徑內的人員、受困者全部波及
function tacBvCool(B, q) {
  const bv = B.bv,
    set = [bv.c].concat(B.L.N[bv.c].nb);
  if (!q.line || !(q.pf > 0) || q.down || q.burst > 0) return 0;
  if (q.ty === 'ladder' && q.task === 'master' && set.includes(q.lc)) return q.pf * 1.3;
  if (
    (q.task === 'guard' || q.task === 'attack' || q.task === 'confine' || q.task === 'hold') &&
    q.f === bv.f &&
    set.includes(q.c)
  )
    return q.pf;
  return 0;
}

function tacBvStep(inc, B, dt) {
  const bv = B.bv;
  if (!bv || bv.boom) return;
  const x = tacCel(B, bv.f, bv.c);
  let heat = x.h;
  for (const o of B.L.N[bv.c].nb) heat = Math.max(heat, tacCel(B, bv.f, o).h * 0.8);
  let cool = 0;
  for (const q of B.sq) cool += tacBvCool(B, q);
  bv.cool = cool;
  bv.p = Math.max(0, bv.p + dt * (heat * 0.0042 * bv.k - cool * 0.011 - (bv.rel ? 0.0008 : 0)));
  if (bv.p > 0.5 && !bv.rel) {
    bv.rel = 1;
    radio(inc, '安全官', bv.n + '安全閥起跳，發出尖嘯聲、噴出火炬！容器過熱，立即大量射水冷卻。');
    tacEvt(inc, B, 'danger', bv.n + '安全閥起跳', 1);
  }
  if (bv.rel && bv.p < 0.35) bv.rel = 0;
  if (bv.rel && x.fu > 0) x.h = Math.max(x.h, 0.45);
  if (bv.p > 0.75 && !bv.w75) {
    bv.w75 = 1;
    radio(
      inc,
      '安全官',
      bv.n + '壓力約 ' + Math.round(bv.p * 100) + '%，BLEVE 危險！冷卻不足就全員撤離（全員撤出），只留冷卻水線。',
    );
    tacEvt(inc, B, 'danger', 'BLEVE 警戒（' + bv.n + '）', 1);
  }
  if (bv.p < 0.6) bv.w75 = 0;
  if (bv.p >= 1) tacBleve(inc, B);
}

function tacBleve(inc, B) {
  const bv = B.bv;
  bv.boom = 1;
  bv.p = 1;
  radio(inc, '安全官', bv.n + '發生 BLEVE！火球與破片波及半徑內所有人員（評鑑 -8）！');
  tacEvt(inc, B, 'danger', 'BLEVE：' + bv.n, 1, [bv.f, bv.c]);
  repLose(8, 'BLEVE 爆炸', inc);
  B.viol.bleve = 1;
  const d = (c) => tacGd(B, bv.c, c);
  for (const y of B.cells) {
    if (y.f !== bv.f) continue;
    const r = d(y.c);
    if (r > bv.r) continue;
    if (y.fu > 0) y.h = Math.max(y.h, 1 - (r / bv.r) * 0.5);
    y.s = 1;
    if (y.vic > 0) {
      B.lost += y.vic;
      repLose(3 * y.vic, '受困者罹難', inc);
      radio(inc, '受理', tacNm(B, y.f, y.c) + '受困者 ' + y.vic + ' 名遭 BLEVE 波及罹難（評鑑 -' + 3 * y.vic + '）。');
      y.vic = 0;
      y.hid = 0;
    }
  }
  for (const q of B.sq) {
    if (q.down || q.ty === 'robot') continue;
    if (tacIn(q) && q.f === bv.f && d(q.c) <= bv.r) {
      q.hp -= 0.95 - (d(q.c) / bv.r) * 0.4;
      if (q.hp < 0.3) tacDown(inc, B, q, 'BLEVE 火球');
    } else if (!tacIn(q) && B.out && !q.wd) {
      const hm = tacHelmetDmgMult(q);
      q.hp -= (bv.big ? 0.5 : 0.25) * hm;
      radio(inc, q.cs, '人員遭 BLEVE 破片與熱輻射波及' + (hm < 1 ? '（頭盔緩衝部分破片衝擊）' : '') + '！');
      if (q.hp < 0.3) tacDown(inc, B, q, 'BLEVE 破片');
    }
  }
  if (B.leak && B.leak.c === bv.c) B.leak.on = 0;
  if (B.chem) B.chem.vap = 0;
  B.dmg = Math.max(B.dmg, 0.4);
}

// 戰術 AI：BLEVE 冷卻與撤離、國道上游阻擋
function tacBvAI(inc, B, free, take) {
  const bv = B.bv;
  if (bv && !bv.boom) {
    const hot = tacCel(B, bv.f, bv.c).h > 0.05 || B.L.N[bv.c].nb.some((o) => tacCel(B, bv.f, o).h > 0.1);
    if (bv.p > 0.85 && bv.cool < 1 && !B.aiWd) {
      B.aiWd = 1;
      tacEvac(inc, B);
      radio(inc, '安全官', '冷卻水量不足，BLEVE 迫在眉睫，全員撤離！');
    } else if ((hot || bv.p > 0.2) && !B.aiWd && B.sq.filter((q) => q.task === 'guard' && q.tc === bv.c).length < 2) {
      const set = [bv.c].concat(B.L.N[bv.c].nb),
        p =
          free.find((q) => q.ty === 'pump' && (q.ppe || 'F') === 'F') ||
          B.sq.find(
            (q) => q.ty === 'pump' && !q.down && !q.wd && q.task === 'attack' && !set.includes(q.tc) && q.air > 0.4,
          );
      if (p && tacOrder(inc, p, 'guard', bv.f, bv.c, 1)) {
        take(p);
        radio(inc, p.cs, '對' + bv.n + '射水冷卻。');
      }
    }
  }
  const T = B.traf;
  // 車禍道路場面由 tacRoadAuto 依範本配置屏障車
  if (T && !T.rd && !T.blk && !B.sq.some((q) => q.tmv && q.tgt === T.up)) {
    const p = free.find((q) => q.ty === 'pump' && !tacIn(q) && !q.line && !tacCanSide(B, q, T.up));
    if (p && tacTruck(inc, B, p, T.up, 1)) {
      take(p);
      radio(inc, p.cs, '移車至' + TAC_SDN[T.up] + '側斜停，阻擋後方來車。');
    }
  }
}
