// 建立戰術板：起火位置、火勢、化學品與受困者（入口 tacBuild 在 tac-init.js）
'use strict';
/** 起火層：有地下室時約三分之一從 B1 起火（停車場、機房） */
function tacBuildOriginFloor(inc, B, T) {
  const { F, bf } = B,
    Fa = F - bf;
  return T.ofB !== undefined
    ? T.ofB
    : T.ofF !== undefined
      ? bf + Math.min(Fa - 1, T.ofF)
      : T.food || T.roofF
        ? F - 1
        : T.blast
          ? bf
          : T.bas
            ? 0
            : bf && rng() < 0.35
              ? 0
              : bf +
                (inc.k === 'mfire' || inc.k === 'fact'
                  ? tacRint(0, Math.min(1, Fa - 1))
                  : tacRint(Math.floor(Fa * 0.25), Math.floor(Fa * 0.6)));
}
/** 場區的起火位置：加油站起火在加油島（卸油時在油槽區），回收場起火在堆置區；oc 是原本抽到的房間 */
function tacBuildYardOrigin(inc, L, T, rooms, oc) {
  if (T.yard === 'gas') {
    const is = rooms.filter((c) => L.N[c].isl),
      tk = rooms.find((c) => L.N[c].kind === 'tank');
    const bi = is.filter((c) => L.N[c].big);
    return /卸油/.test(tacTxt(inc)) && tk !== undefined
      ? tk
      : /大貨車|柴油/.test(tacTxt(inc)) && bi.length
        ? bi[0]
        : is.length
          ? pick(is)
          : oc;
  }
  if (T.yard === 'wui') {
    const fs = rooms.filter((c) => L.N[c].kind === 'forest');
    if (fs.length) return pick(fs);
  }
  if (T.yard === 'grass') {
    const tn = rooms.filter((c) => L.N[c].kind === 'tent'),
      gs =
        T.camp && tn.length
          ? tn
          : rooms.filter((c) => (T.river ? L.N[c].riv : L.N[c].kind !== 'shack' && L.N[c].kind !== 'cars'));
    if (gs.length) return pick(gs);
  }
  if (T.yard === 'waste') {
    const ps = rooms.filter((c) => !L.N[c].walled && L.N[c].kind !== 'drum' && L.N[c].kind !== 'metal');
    if (ps.length) return pick(ps);
  }
  return oc;
}
/** 起火的樓層與房間，回傳 [樓層, 房間] */
function tacBuildOrigin(inc, B, T, rooms) {
  const { F, bf, W, L, cells } = B,
    Fa = F - bf;
  let of = tacBuildOriginFloor(inc, B, T);
  let oc = pick(rooms);
  if ((T.cook || T.ext || T.elder || T.smk) && of === bf && Fa > 1 && (T.unit || TAC_UNIT[inc.k])) of = bf + 1;
  if (T.food) for (const c of rooms) if (!L.N[c].small) tacBuildSetUse(B, F - 1, c, 'food');
  if (T.ofK) {
    const ks = rooms.filter((c) => tacK(/** @type {any} */ ({ cells, W, L }), of, c) === T.ofK);
    if (ks.length) oc = pick(ks);
  }
  oc = tacBuildYardOrigin(inc, L, T, rooms, oc);
  // 室外機：起火戶要有面向道路的窗
  if (T.ext) {
    const hw = rooms.filter((c) => L.N[c].wins && L.N[c].wins.length),
      ws = hw.filter((c) => !L.N[c].small);
    if (hw.length) oc = pick(ws.length ? ws : hw);
  }
  if (T.smk || T.elder) {
    const ks = rooms.filter((c) => L.N[c].kind === (T.smk ? 'kitchen' : 'bed'));
    if (ks.length) oc = pick(ks);
  }
  if (T.cook) {
    const ks = rooms.filter((c) => L.N[c].kind === 'kitchen');
    if (ks.length) oc = pick(ks);
    else L.N[oc].kind = 'kitchen';
  }
  return [of, oc];
}
/** 化工廠：約三分之二有化學品洩漏（起火層的廠區或倉庫） */
function tacBuildChem(inc, B, rooms) {
  const { L, of, oc } = B;
  if (inc.k === 'chemfire' && (inc.train === 4 || rng() < 0.65)) {
    B.chem = pick(TAC_CHEM);
    const ks = rooms.filter((c) => /machine|store/.test(L.N[c].kind));
    B.leak = { f: of, c: ks.length ? pick(ks) : oc, on: 1 };
  }
}
/** 起火：最靠近起火點的幾間先燒起來，離火未熄、油鍋、室外機各有不同的起始火勢 */
function tacBuildIgnite(inc, B, T, rooms, load) {
  const { F, R, L, of, oc } = B;
  const prog = Math.min(0.8, inc.work / inc.dur);
  const nIgn =
    T.hoax || T.nofire || T.roofF
      ? 0
      : T.cook || T.ext
        ? 1
        : T.blast || T.wui
          ? 2
          : Math.max(1, Math.min(R, Math.round((inc.pm.area || 60) / 100)));
  const cand = [];
  for (let f = of; f < Math.min(F, of + 2); f++)
    for (const c of rooms) cand.push([tacGd(B, c, oc) + (f - of) * 1.6 + (L.N[c].win === L.N[oc].win ? 0 : 0.5), f, c]);
  cand.sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < Math.min(nIgn, cand.length); i++) {
    const x = tacCel(B, cand[i][1], cand[i][2]);
    x.h = Math.max(0.12, (0.62 - i * 0.2) * (0.75 + 0.25 * load) * (1 - prog) + rng() * 0.1);
    x.s = Math.min(1, x.h * 0.9);
    if (T.cook) {
      x.h = 0.3 + rng() * 0.25;
      x.s = 0.8;
      x.o2 = 17;
    }
    // 離火未熄：門窗緊閉的悶燒，含氧低、煙濃，開門有爆燃風險
    if (T.away) {
      x.h = 0.25 + rng() * 0.1;
      x.s = 0.95;
      x.o2 = 12.5;
      for (const o of L.N[cand[i][2]].nb) if (!tacOpn(B, cand[i][2], o)) B.cd.add(tacDK(B, cand[i][1], cand[i][2], o));
    }
    if (T.ext) {
      x.h = 0.12;
      x.s = 0.4;
    }
    if (T.li && i === 0) x.li = 1;
  }
}
/** 特殊起火情形：住警器誤動作、誤報、氣爆、堆積貨物與外牆或屋頂的火源 */
function tacBuildSpecial(B, T, rooms) {
  const { bf, L, of, oc } = B;
  // 住警器（煎魚）：廚房有點煙，沒有火
  if (T.smk) {
    const x = tacCel(B, of, oc);
    x.s = 0.3;
  }
  // 誤報謊報：查證報案指稱的樓層；偶爾只是燒焦味（微量煙、無火）
  if (T.hoax) {
    B.hint = of;
    if (rng() < 0.35) {
      const x = tacCel(B, of, oc);
      x.s = 0.35;
    }
  }
  // 氣爆：起火點附近 2～3 間炸成瓦礫（搜救很慢），結構一開始就受損，瓦斯管線持續供氣
  if (T.blast) {
    B.rub = rooms
      .slice()
      .sort((a, b) => tacGd(B, a, oc) - tacGd(B, b, oc))
      .slice(0, tacRint(2, 3));
    for (const c of B.rub) {
      const x = tacCel(B, bf, c);
      x.rub = 1;
      x.fu = Math.min(x.fu, 0.5);
      x.s = Math.max(x.s, 0.6);
    }
    B.gasL = { c: oc, t: 150 + rng() * 90 };
  }
  // 貨櫃裡與倉庫高架上的貨物堆得密，表面熄了裡面還在燒，要翻開灌水
  for (const x of B.cells) if (x.ty === 'room' && ['cont', 'rack', 'ware'].includes(tacK(B, x.f, x.c))) x.deep = 1;
  // 外部火源：室外機（外牆）、太陽能板（屋頂）
  if (T.ext) B.ext = { f: of, c: oc, h: 0.7, side: (L.N[oc].wins || [])[0] || 's' };
  if (T.roofF) B.rf = { h: 0.65 };
}
/** 受困者：起火層與以上樓層；回傳總人數 */
function tacBuildVictims(inc, B, T, rooms) {
  const { F, bf, L, of, oc } = B,
    Fa = F - bf;
  let trap =
    T.hoax || T.away
      ? 0
      : T.elder
        ? 1
        : T.cook
          ? rng() < 0.3
            ? 1
            : 0
          : Number.isFinite(inc.pm.trap)
            ? inc.pm.trap
            : T.vic
              ? tacRint(T.vic[0], T.vic[1])
              : 0;
  for (let i = 0; i < trap; i++) {
    // 五層以上的建物，往下的樓梯有煙時有人會往屋頂避難
    if (Fa >= 5 && of < F - 2 && rng() < 0.25 && B.stSmk) {
      B.roofV++;
      continue;
    }
    let f = Math.min(F - 1, of + tacRint(0, Math.min(2, F - 1 - of))),
      c = tacVpRoom(B, rooms, f);
    if (T.elder) {
      f = of;
      c = oc;
    }
    // 建物防護：還沒撤離的住戶在民宅裡
    if (T.wui) {
      const hs = rooms.filter((c) => L.N[c].kind === 'home');
      if (hs.length) c = pick(hs);
    }
    // 氣爆：受困者多半埋在 1F 瓦礫中
    if (T.blast && B.rub && B.rub.length && i < B.rub.length * 2) {
      f = bf;
      c = B.rub[i % B.rub.length];
    }
    tacCel(B, f, c).vic++;
    if (B.hint < 0) B.hint = f;
  }
  // 醫院：另有臥床病患無法自行避難
  if (inc.k === 'hospfire' || T.bed)
    for (let i = 0, n = T.bed ? tacRint(T.bed[0], T.bed[1]) : tacRint(2, 4); i < n; i++) {
      const x = tacCel(B, ...tacVpBed(B, rooms, Math.min(F - 1, of + tacRint(0, 1))));
      x.vic++;
      x.bedv = (x.bedv || 0) + 1;
      trap++;
    }
  return trap;
}
