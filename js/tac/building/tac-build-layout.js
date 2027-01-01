// 建立戰術板：每格的初始狀態、地下室隔間與各樓層用途（入口 tacBuild 在 tac-init.js）
'use strict';
/** 每一層每一間的初始狀態 */
function tacBuildCells(L, F) {
  const cells = [];
  for (let f = 0; f < F; f++)
    for (const n of L.N)
      cells.push({
        f,
        c: n.c,
        ty: n.ty,
        sl: 0,
        s2: 0,
        hid: 0,
        o2: 20.9,
        emb: 0,
        fk: n.ty === 'room' ? TAC_RK[n.kind].fk : 0.5,
        h: 0,
        gh: 0,
        fu: n.ty === 'room' ? (n.court ? 0 : 1) : n.ty === 'hall' ? 0.35 : 0,
        s: 0,
        v: 0,
        vic: 0,
        vh: 1,
        srch: n.ty === 'room' ? 0 : 1,
        fl: 0,
        wet: 0,
        char: 0,
        soot: 0,
        wmark: 0,
      });
  return cells;
}
/** 空白的戰術板 @returns {TacticalState} */
function tacBuildBlank(F, bf, L, cells, load) {
  return /** @type {TacticalState} */ (
    /** @type {any} */ ({
      F,
      bf,
      R: L.nr,
      W: L.N.length,
      L,
      cells,
      cd: new Set(),
      roofV: 0,
      roofS: 0,
      roofH: 1,
      st: {},
      role: {},
      pts: [],
      tx: 0,
      exp: {},
      expW: {},
      expL: {},
      roof: 0,
      ppv: 0,
      ppvW: 0,
      sq: [],
      resc: 0,
      lost: 0,
      vtot: 0,
      peak: 0,
      p: 0,
      done: 0,
      doneT: 0,
      paid: 0,
      mayday: 0,
      lodd: 0,
      hint: -1,
      aiT: 0,
      fk: load,
      of: 0,
      noRit: 0,
    })
  );
}
/** 地下室：一間小房留作機房（有牆），其餘打通成停車場 */
function tacBuildBasement(L, mech) {
  const op = (n) => n.ty !== 'stair' && n !== mech && !n.ev;
  for (const n of L.N) if (op(n)) n.nbO = n.nb.concat(n.wl.filter((o) => op(L.N[o]) && !n.nb.includes(o)));
}
/** 把某層某間改成指定用途，可燃物跟著變 */
function tacBuildSetUse(B, f, c, k) {
  const x = B.cells[f * B.W + c];
  x.k = k;
  x.fk = TAC_RK[k].fk;
}
/** 各樓層用途：地下室為停車場與機房；公寓 1F 為店面、大樓 1F 為大廳；各場所再依案類調整 */
function tacBuildUse(inc, B, T, rooms, mech) {
  const { F, bf, L, cells } = B,
    Fa = F - bf;
  const use = (f, c, k) => tacBuildSetUse(B, f, c, k);
  for (const c of rooms) {
    const n = L.N[c];
    for (let f = 0; f < bf; f++) use(f, c, n === mech ? 'mech' : 'park');
    if (Fa >= 3 && (T.unit || TAC_UNIT[inc.k]) && !T.blast)
      use(bf, c, n.uent ? 'shop' : n.kind === 'bath' ? 'wc' : 'store');
    if (inc.k === 'skyscraper' && !n.small) use(bf, c, 'lobby');
  }
  // 各樓層用途差異（隨機）：透天樓上是臥室、頂樓神明廳；醫院 1F 門診；機構 1F 活動室；百貨地下室可能是美食街
  for (const c of rooms) {
    const n = L.N[c];
    if (inc.k === 'mfire')
      for (let f = bf + 1; f < F; f++) {
        if (n.kind === 'living') use(f, c, f === F - 1 && Fa >= 3 ? 'shrine' : rng() < 0.6 ? 'bed' : 'living');
        else if (n.kind === 'kitchen') use(f, c, rng() < 0.5 ? 'bed' : 'store');
      }
    if (inc.k === 'hospfire' && !n.small) use(bf, c, rng() < 0.7 ? 'clinic' : 'office');
    if (inc.k === 'nursing' && !n.small && rng() < 0.5) use(bf, c, 'act');
  }
  tacFloorVary(inc, B, T, use);
  tacRaddFloors(B, T, use);
  tacKtvFloors(inc, B, use);
  tacTempleFloors(inc, B, use);
  tacHotelFloors(inc, B, use);
  tacShopFloors(inc, B, T, use);
  tacOldFloors(inc, B);
  tacOfficeFloors(inc, B, T, use);
  tacDuctFloors(inc, B, use);
  tacCramFloors(inc, B, use);
  tacGarageFloors(inc, B, use);
  tacArcadeFloors(inc, B, use);
  tacJossFloors(inc, B, use);
  tacCineFloors(inc, B, T, use);
  tacTermFloors(inc, B, T, use);
  if (inc.k === 'deptfire' && bf && T.ofB === undefined && rng() < 0.5)
    for (const c of rooms) if (L.N[c] !== mech) for (let f = 0; f < bf; f++) use(f, c, 'food');
  // 醫院：每層走廊旁最近樓梯的一間小房為護理站
  if (inc.k === 'hospfire' || inc.k === 'nursing') {
    const ns = rooms
      .filter((c) => L.N[c].nb.some((o) => L.N[o].ty === 'hall'))
      .sort((a, b) => tacGd({ L }, a, 0) - tacGd({ L }, b, 0));
    if (ns.length)
      ((L.N[ns[0]].kind = 'nurse'), cells.filter((x) => x.c === ns[0]).forEach((x) => (x.fk = TAC_RK.nurse.fk)));
  }
}
