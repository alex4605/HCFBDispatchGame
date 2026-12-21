// 戰術指揮：建物初始化、小組同步、路徑搜尋、能力判定與下令處理
'use strict';
function tacInit(inc) {
  const T = tacVar(inc);
  // 分區指揮（大型現場切成多個戰術板，tac-sec.js；教學關卡僅於 T.trainSecs 明確啟用多分區）
  if (T.secs && typeof tacSecInit === 'function' && (!inc.train || T.trainSecs)) {
    tacSecInit(inc, T);
    return;
  }
  const B = tacBuild(inc, T);
  inc.tac = B;
  tacSync(inc);
  tacInitRadio(inc, B, T);
}
// 建立一個戰術板（建物或場區）：不設定 inc.tac、不發無線電（分區指揮會建多個）
function tacBuild(inc, T) {
  const bf = T.bfN !== undefined ? T.bfN : rng() < T.b ? 1 : 0,
    Fa = tacRint(T.f[0], T.f[1]),
    F = Fa + bf,
    L = tacLayout(
      T,
      tacRint(T.k[0], T.k[1]),
      inc.k,
      T.lay === 'corridor' && (Fa >= 5 || inc.k === 'hospfire' || !!T.bed),
    ),
    W = L.N.length,
    R = L.nr;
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
  const load = { 低: 0.8, 中: 1, 高: 1.2, 極高: 1.4 }[inc.pm.load] || 1;
  const B = /** @type {TacticalState} */ (
    /** @type {any} */ ({
      F,
      bf,
      R,
      W,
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
  const rooms = L.N.filter((n) => n.ty === 'room' && !n.court).map((n) => n.c);
  // 地下室：一間小房留作機房（有牆），其餘打通成停車場
  const mech = L.N.find((n) => n.ty === 'room' && n.small);
  if (bf) {
    const op = (n) => n.ty !== 'stair' && n !== mech;
    for (const n of L.N) if (op(n)) n.nbO = n.nb.concat(n.wl.filter((o) => op(L.N[o]) && !n.nb.includes(o)));
  }
  // 各樓層用途：地下室為停車場與機房；公寓 1F 為店面、大樓 1F 為大廳
  const use = (f, c, k) => {
    const x = cells[f * W + c];
    x.k = k;
    x.fk = TAC_RK[k].fk;
  };
  for (const c of rooms) {
    const n = L.N[c];
    for (let f = 0; f < bf; f++) use(f, c, n === mech ? 'mech' : 'park');
    if (Fa >= 3 && (T.unit || TAC_UNIT[inc.k]) && !T.blast) use(bf, c, n.uent ? 'shop' : n.small ? 'bath' : 'store');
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
  // 起火層：有地下室時約三分之一從 B1 起火（停車場、機房）
  let of =
    T.ofB !== undefined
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
  let oc = pick(rooms);
  if ((T.cook || T.ext || T.elder || T.smk) && of === bf && Fa > 1 && (T.unit || TAC_UNIT[inc.k])) of = bf + 1;
  if (T.food) for (const c of rooms) if (!L.N[c].small) use(F - 1, c, 'food');
  if (T.ofK) {
    const ks = rooms.filter((c) => tacK(/** @type {any} */ ({ cells, W, L }), of, c) === T.ofK);
    if (ks.length) oc = pick(ks);
  }
  // 場區：加油站起火在加油島（卸油時在油槽區），回收場起火在堆置區
  if (T.yard === 'gas') {
    const is = rooms.filter((c) => L.N[c].isl),
      tk = rooms.find((c) => L.N[c].kind === 'tank');
    const bi = is.filter((c) => L.N[c].big);
    oc =
      /卸油/.test(tacTxt(inc)) && tk !== undefined
        ? tk
        : /大貨車|柴油/.test(tacTxt(inc)) && bi.length
          ? bi[0]
          : is.length
            ? pick(is)
            : oc;
  }
  if (T.yard === 'wui') {
    const fs = rooms.filter((c) => L.N[c].kind === 'forest');
    if (fs.length) oc = pick(fs);
  }
  if (T.yard === 'grass') {
    const tn = rooms.filter((c) => L.N[c].kind === 'tent'),
      gs =
        T.camp && tn.length
          ? tn
          : rooms.filter((c) => (T.river ? L.N[c].riv : L.N[c].kind !== 'shack' && L.N[c].kind !== 'cars'));
    if (gs.length) oc = pick(gs);
  }
  if (T.yard === 'waste') {
    const ps = rooms.filter((c) => !L.N[c].walled && L.N[c].kind !== 'drum' && L.N[c].kind !== 'metal');
    if (ps.length) oc = pick(ps);
  }
  // 室外機：起火戶要有面向道路的窗
  if (T.ext) {
    const ws = rooms.filter((c) => L.N[c].wins && !L.N[c].small);
    if (ws.length) oc = pick(ws);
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
  B.of = of;
  B.oc = oc;
  B.hoax = !!T.hoax;
  B.T = T;
  B.k = inc.k;
  // 建物防護：對應作戰圖上受威脅的民宅格，防護期間作戰圖不再直接延燒它
  if (T.wui && inc.wf) {
    const W = inc.wf;
    B.wui = 1;
    B.wk = W.trainWk !== undefined ? W.trainWk : wfWuiTodo(W)[0];
    (W.prot || (W.prot = new Set())).add(B.wk);
    B.doneT = 0;
  }
  if (T.out) tacYardInit(inc, B, T);
  // 化工廠：約三分之二有化學品洩漏（起火層的廠區或倉庫）
  if (inc.k === 'chemfire' && (inc.train === 4 || rng() < 0.65)) {
    B.chem = pick(TAC_CHEM);
    const ks = rooms.filter((c) => /machine|store/.test(L.N[c].kind));
    B.leak = { f: of, c: ks.length ? pick(ks) : oc, on: 1 };
  }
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
  // 外部火源：室外機（外牆）、太陽能板（屋頂）
  if (T.ext) B.ext = { f: of, c: oc, h: 0.7, side: L.N[oc].wins[0] };
  if (T.roofF) B.rf = { h: 0.65 };
  // 受困者：起火層與以上樓層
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
    // 五層以上的建物，火在下方時有人會往屋頂避難
    if (Fa >= 5 && of < F - 2 && rng() < 0.25) {
      B.roofV++;
      continue;
    }
    let f = Math.min(F - 1, of + tacRint(0, Math.min(2, F - 1 - of))),
      c = pick(rooms);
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
      const f = Math.min(F - 1, of + tacRint(0, 1));
      {
        const x = tacCel(B, f, pick(rooms));
        x.vic++;
        x.bedv = (x.bedv || 0) + 1;
      }
      trap++;
    }
  B.vtot = trap;
  tacSite(inc, B);
  if (B.out) tacYardPost(inc, B, T);
  // 上鎖：建物約半數入口是鐵捲門或上鎖的鐵門（露天場區改由 tacOutPerimInit 依圍籬／開放邊界處理）；約 15% 的房門上鎖，需破壞進入
  if (!B.out) for (const e of B.ents) e.lock = rng() < (e.shop ? 0.85 : e.ramp ? 0.3 : 0.5) ? 1 : 0;
  // 窗戶可否直接開啟（開窗為主、破壞為輔）：超高層／百貨多為固定玻璃帷幕，其餘建物多數可推開開啟，少數為固定窗或卡死
  const wFixP = /^(skyscraper|deptfire)$/.test(inc.k) ? 0.75 : 0.18;
  for (const x of B.cells) {
    const n = L.N[x.c];
    if (n && n.win && x.f >= bf) x.wFix = rng() < wFixP ? 1 : 0;
  }
  B.lk = new Set();
  B.eo = {};
  // 防火門（樓梯間與各層之間）：常閉式（自動關門器）、常開式（偵煙連動關閉）、被物品卡住常開、被拆除
  // 經濟狀況差的老舊公寓、宿舍常見防火門被拆走或卡住
  B.fd = new Map();
  B.fdO = new Map();
  B.poor = rng() < (T.poor || (TAC_UNIT[inc.k] ? 0.35 : inc.k === 'mfire' ? 0 : 0.1));
  if (T.lay !== 'house')
    for (let f = 0; f < F; f++)
      for (const n of L.N)
        if (n.ty === 'stair')
          for (const o of n.nb) {
            if (L.N[o].ty === 'stair') continue;
            const r = rng(),
              t = B.poor
                ? r < 0.35
                  ? 'gone'
                  : r < 0.65
                    ? 'wedge'
                    : 'auto'
                : r < 0.07
                  ? 'wedge'
                  : r < 0.4 && T.lay !== 'house'
                    ? 'mag'
                    : 'auto';
            const key = tacDK(B, f, n.c, o);
            B.fd.set(key, { t, f, s: n.c, o });
            if (t === 'auto') B.cd.add(key);
          }
  for (let f = 0; f < F; f++)
    for (const n of L.N)
      if (n.ty === 'room' && !n.small && rng() < 0.15)
        for (const o of n.nb)
          if (L.N[o].ty !== 'room' && !tacOpn(B, n.c, o, f)) {
            const key = tacDK(B, f, n.c, o);
            if (B.fd.has(key) && B.fd.get(key).t === 'gone') continue;
            B.lk.add(key);
            B.cd.add(key);
          }
  // 分戶住宅的戶門平常是關著的（避難的住戶約兩成會沒關門）：火與煙經戶門外洩慢很多，直到有人開門或門被燒穿
  for (let f = 0; f < F; f++)
    for (const n of L.N)
      if (n.uent && rng() < 0.8)
        for (const o of n.nb) if (L.N[o].ty !== 'room' && !tacOpn(B, n.c, o, f)) B.cd.add(tacDK(B, f, n.c, o));
  // 瓦斯桶：民宅與煮食不慎常見（多在廚房）；非火災情境不隨機生成
  if (
    !T.hoax &&
    !T.nofire &&
    !(inc.train && inc.train <= 3) &&
    rng() < (T.gas || (inc.k === 'mfire' || inc.k === 'cook' ? 0.45 : 0.2))
  ) {
    const ks = rooms.filter((c) => /kitchen|store|stall|machine/.test(L.N[c].kind));
    if (ks.length) {
      B.gas = pick(ks);
      B.gasF = Math.max(bf, Math.min(F - 1, of + tacRint(-1, 1)));
    }
  }
  tacCivInit(inc, B);
  B.thin = !!T.thin;
  B.fdK = new Set([bf]);
  tacWallInit(inc, B); // 牆體材質與裝潢耐燃等級（tac-wall.js）
  // 自動撒水設備：約 20% 因關閉、故障或水源不足而未動作
  if (T.spk) B.spk = { ok: rng() > 0.2, fl: {} };
  // 養護機構：值班護理人員進行水平避難
  if (T.staff) B.staff = { n: tacRint(2, 3), t: 20 };
  // 屋主不在：起火戶的戶門上鎖
  if (T.away || T.elder) {
    const u = L.N[oc].u,
      en = u !== undefined ? L.N.find((n) => n.u === u && n.uent) : L.N[oc];
    if (en)
      for (const o of en.nb)
        if (L.N[o].ty !== 'room' && !tacOpn(B, en.c, o, of)) {
          const key = tacDK(B, of, en.c, o);
          B.lk.add(key);
          B.cd.add(key);
        }
  }
  B.t0 = S.t;
  B.ev = [];
  B.viol = {};
  B.stab = TAC_STAB[inc.pm.stab] || 1;
  B.dmg = T.blast ? 0.4 : 0;
  B.elev = Fa >= 6 && T.lay === 'corridor'; // 六層以上走廊式建物有消防專用升降機
  B.fwdF = Math.max(bf + 1, of >= bf + 3 ? of - 2 : bf + Math.floor((F - bf) / 2)); // 火在低樓層時設在建物中段，方便上方樓層搜索
  tacLayPost(inc, B);
  tacDoorInit(inc, B);
  if (typeof tacRoofInit === 'function') tacRoofInit(inc, B);
  if (typeof tacWinBarInit === 'function') tacWinBarInit(inc, B);
  if (typeof roeClone === 'function' && typeof ROE_GLOBAL !== 'undefined') {
    B.roeCfg = roeClone(ROE_GLOBAL);
    B.roe = B.roeCfg.entryMode;
  }
  tacSdbInit(inc, B);
  if (typeof tacTcertInit === 'function') tacTcertInit(inc, B);
  if (T.sc) tacScInit(inc, B, T);
  if (B.out && typeof tacOutPerimInit === 'function') tacOutPerimInit(B, T);
  tacDoorSyncLock(B);
  if (typeof tacMobCivInit === 'function') tacMobCivInit(inc, B);
  tacSysInit(inc, B);
  if (T.secBld === 'adj') {
    for (const x of B.cells) {
      if (x.h > 0) x.h = Math.max(0.18, x.h * 0.48);
      if (x.s > 0) x.s *= 0.55;
    }
  }
  if (typeof hazTacInit === 'function') hazTacInit(inc, B);
  if (typeof fiTacInit === 'function') fiTacInit(inc, B);
  return B;
}
function tacInitRadio(inc, B, T) {
  const of = B.of,
    oc = B.oc,
    Fa = B.F - B.bf,
    bf = B.bf,
    R = B.R,
    trap = B.vtot;
  if (T.hoax)
    radio(
      inc,
      '受理',
      '指揮中心接管現場戰術指揮：報案指稱' + tacFlr(B, of) + '冒煙，現場未見明顯火光，請查證該層各戶。',
    );
  else if (B.sc) radio(inc, '受理', '指揮中心接管現場戰術指揮：' + B.sc.brief);
  else if (T.nofire)
    radio(
      inc,
      '受理',
      '指揮中心接管現場戰術指揮：地上 ' +
        Fa +
        ' 層' +
        (bf ? '、地下 1 層' : '') +
        '建物、每層 ' +
        R +
        ' 室，通報位置 ' +
        tacNm(B, of, oc) +
        (trap && B.hint >= 0 ? '，現場研判 ' + tacFlr(B, B.hint) + ' 有人待援' : '') +
        '。',
    );
  else if (B.out && B.L.varN)
    radio(
      inc,
      '受理',
      '指揮中心接管現場戰術指揮：現場為' +
        B.L.varN +
        '，起火點 ' +
        tacNm(B, of, oc) +
        (trap && B.hint >= 0 ? '，報案人表示場內有人受困' : '') +
        '。',
    );
  else
    radio(
      inc,
      '受理',
      '指揮中心接管現場戰術指揮：地上 ' +
        Fa +
        ' 層' +
        (bf ? '、地下 1 層' : '') +
        '建物、每層 ' +
        R +
        ' 室，起火點 ' +
        (T.roofF ? '屋頂太陽能光電板（RF）' : tacNm(B, of, oc)) +
        (trap && B.hint >= 0 ? '，報案人表示 ' + tacFlr(B, B.hint) + ' 有人受困' : '') +
        (B.roofV ? '，有民眾逃往屋頂' : '') +
        (bf ? '；本建物有地下室（B1），地下室沒有對外窗，只能經樓梯排煙' : '') +
        '。',
    );
  const showW = !tacNoFire(B) || !!(B.chem && !B.chem.nochem);
  radio(
    inc,
    '受理',
    '周邊：' +
      TAC_SIDES.map(
        (x) => TAC_SDN[x] + '側' + B.sd[x].nm + (B.sd[x].road && !B.sd[x].big ? '（大型車禁入）' : ''),
      ).join('、') +
      (showW
        ? (B.hyd
            ? '；' + tacHydN(B) + '在' + TAC_SDN[B.hyd.side] + '側約 ' + B.hyd.d + ' m'
            : wspSrc(inc).kind === 'fill'
              ? '；附近無消防栓，水庫車循環送水'
              : '；附近無消防栓') + (B.sp && !tacNoFire(B) ? '；送水口在' + TAC_SDN[B.sp.side] + '側' : '')
        : '') +
      '。',
  );
}
// 在場作業的車輛 → 戰術小組（新到場加入，離場移除）
function tacSync(inc) {
  const B = inc.tac;
  for (const u of onScene(inc)) {
    // 救護編組：精神急症／CIT、醫療大傷場與條件式案類的 91／95 下車編組（救護車正在裝載傷患時人員在車上，不編組）
    const isPsychEms = !!(tacEmsSqOn(inc, B) && (u.code === '91' || u.code === '95') && !tacAmbLoading(u));
    if (u.st !== 'work' || (!TAC_SQ[u.code] && !isPsychEms)) continue;
    if (B.sq.some((q) => q.u === u.id)) continue;
    const ty = isPsychEms ? 'ems' : TAC_SQ[u.code];
    const isAls = isPsychEms ? !!(u.mode === 'ALS' || u.als || u.volEms || (u.mode !== 'BLS' && u.tp)) : false;
    const sq = {
      rookie: u.trainee ? 1 : 0,
      cafs: u.cafs || u.code === '機' ? 1 : 0,
      foam: 0,
      vcfg: u.vstats ? Object.assign({}, u.vstats) : null,
      usar: u.usar ? 1 : 0,
      ma: u.ma || null,
      ck: typeof certTacSq === 'function' ? certTacSq(u, ty) : null,
      als: isAls ? 1 : 0,
      volEms: isPsychEms && u.volEms ? 1 : 0,
      u: u.id,
      cs: u.cs,
      code: u.code,
      ty,
      n: ty === 'robot' ? 1 : isPsychEms ? (u.volEms || isAls ? 3 : 2) : crewOf(u),
      f: -1,
      c: 0,
      nf: -1,
      nc: 0,
      mt: 0,
      tf: -1,
      tc: 0,
      task: 'idle',
      air: 1,
      hp: 1,
      down: 0,
      carry: 0,
      line: 0,
      lt: 0,
      prev: null,
      resc: null,
      low: 0,
      ext: 0,
      wk: 0,
      tside: B.arr,
      side: B.arr,
      tmv: 0,
      pf: 0,
      len: 0,
      src: null,
      burst: 0,
      ent: null,
      ws: null,
      fat: 0,
      cyl: 2,
    };
    sq.foam = typeof tacFoamUse === 'function' && tacFoamUse(B, sq, null) ? 1 : 0;
    B.sq.push(sq);
  }
  tacEpaSync(inc, B);
  tacSdbSync(inc, B);
  if (typeof tacTcertSync === 'function') tacTcertSync(inc, B);
  // 集結區開設後，新到小組直接在集結區那側整裝待命
  if (B.st && B.st.stage)
    for (const q of B.sq)
      if (!q.seen) {
        q.seen = 1;
        if (q.ty !== 'ladder') q.side = B.st.stage.side;
      }
  tacVolSync(inc, B);
  B.sq = B.sq.filter((q) => {
    if (q.epa || q.vol || q.sdb || q.tcert) return true;
    const u = S.units.find((x) => x.id === q.u);
    if (
      u &&
      u.inc === inc.id &&
      u.st === 'work' &&
      !(q.ty === 'ems' && !B.psych && tacAmbLoading(u)) &&
      (!B.sec || (u.tsec === B.sec.i && !(u.tsecT > S.t)))
    )
      return true;
    if (q.down) B.mayday = Math.max(0, B.mayday - 1);
    if (B.sp && B.sp.u === q.u) {
      B.sp.on = 0;
      B.sp.u = null;
    }
    if (q.ty === 'ladder' && typeof tacClearAerialBy === 'function') tacClearAerialBy(B, q.u);
    return false;
  });
}
const tacIn = (q) => q.f >= 0;
// 可通行的鄰點：同層經門相通；樓梯間上下樓（含登頂至 RF 屋頂分區）；1F 入口或已開通之架梯窗口通往屋外（機器人禁走梯與登頂）
function tacAdj(B, f, c, opt) {
  const isBot = !!(opt && opt.ty === 'robot'),
    noLad = isBot || !!(opt && opt.noLad);
  if (f === B.F && B.rfCells) {
    const r = (typeof tacRoofNb === 'function' ? tacRoofNb(B, c) : B.L.N[c].nb).map((x) => [B.F, x]);
    if (tacStair(B, c) && !(B.cz && B.cz.has(B.F - 1)) && !(B.sbar && B.sbar[B.F - 1])) r.push([B.F - 1, c]);
    return r;
  }
  const r = tacNb(B, f, c).map((x) => [f, x]);
  if (tacStair(B, c)) {
    // B.sbar：樓梯間路障（以下層樓號為鍵，擋住上下兩層之間的樓梯）
    const ok = (x) => !(B.cz && B.cz.has(x)) && !(B.sbar && B.sbar[Math.min(f, x)]);
    if (f > 0 && ok(f - 1)) r.push([f - 1, c]);
    if (f < B.F - 1 && ok(f + 1)) r.push([f + 1, c]);
    if (f === B.F - 1 && !B.out && B.rfCells && !isBot) r.push([B.F, c]);
  }
  if (f <= B.bf && B.ents.some((e) => e.c === c && tacEF(B, e) === f && !(e.shop && e.lock))) r.push([-1, 0]);
  else if (!noLad && f >= B.bf && f < B.F && typeof tacLadderOpenAt === 'function' && tacLadderOpenAt(B, f, c).length)
    r.push([-1, 0]);
  return r;
}
// 室外現場的「實體物件」格（車輛、建物、儲槽、攤位、堆料…）：動線不穿越，只能作為起點或目的地；草地、邊坡、人群、空車格等面狀區域可通行
const TAC_OBST = new Set([
  'car',
  'cab',
  'cargo',
  'tankr',
  'bus',
  'rcar',
  'loco',
  'cont',
  'cfs',
  'tank',
  'island',
  'wash',
  'mart',
  'drum',
  'cylz',
  'paper',
  'metal',
  'plastic',
  'ewaste',
  'stall',
  'stallr',
  'cars',
  'shack',
  'home',
  'yoff',
  'proc',
  'tankc',
  'rackp',
  'crane',
  'debris',
  'tent',
  'wing',
  'nose',
  'fuse',
  'tail',
  'stage',
  'sink',
  'store',
  'shopf',
  'hut',
]);
const tacObst = (B, c) => {
  const n = B.L.N[c];
  return !!(n && n.ty === 'room' && TAC_OBST.has(n.kind));
};
// 從 (f0,c0) 到 (tf,tc) 的最短路徑（廣度優先，含拓樸版本快取）；回傳整條路徑，不含起點
function tacPath(B, f0, c0, tf, tc, opt) {
  const key = (f, c) => (f < 0 ? -1 : f * B.W + c),
    goal = key(tf, tc),
    start = key(f0, c0);
  if (goal === start) return [];
  const isBot = !!(opt && opt.ty === 'robot'),
    noLad = opt === true || isBot || !!(opt && opt.noLad);
  let pv = (B.cz ? B.cz.size : 0) * 31 + (B.ents ? B.ents.length : 0) + (B.sbar ? 7919 : 0);
  if (B.ents) for (let i = 0; i < B.ents.length; i++) if (B.ents[i].shop && B.ents[i].lock) pv += 1024 * (i + 1);
  if (B.ladders && B.ladders.length) {
    let lo = 0;
    for (let i = 0; i < B.ladders.length; i++) {
      const l = B.ladders[i],
        b = typeof tacWinBar === 'function' ? tacWinBar(B, l.f, l.c, l.side) : null;
      if (l.ready && (!b || b.type === 'none' || b.cut)) lo += (i + 1) * 131;
    }
    pv += lo * 17 + B.ladders.length * 7;
  }
  if (B._pv !== pv) {
    B._pv = pv;
    B._pc = new Map();
  }
  const modeTag = isBot ? 2 : noLad ? 1 : 0,
    ck = (start * 100003 + goal) * 4 + modeTag,
    hit = B._pc.get(ck);
  if (hit !== undefined) return hit;
  const adjOpt = { ty: isBot ? 'robot' : null, noLad };
  // 室外先找不穿越實體物件的路線（物件格只能當起點或終點），找不到才退回一般最短路徑
  const bfs = (avoid) => {
    const prev = new Map([[start, null]]),
      qu = [[f0, c0]];
    let qi = 0;
    while (qi < qu.length) {
      const n = qu[qi++],
        nk = key(n[0], n[1]);
      if (nk === goal) break;
      if (n[0] < 0) continue;
      if (avoid && nk !== start && tacObst(B, n[1])) continue;
      for (const m of tacAdj(B, n[0], n[1], adjOpt)) {
        const k = key(m[0], m[1]);
        if (!prev.has(k)) {
          prev.set(k, n);
          qu.push(m);
        }
      }
    }
    return prev;
  };
  let prev = B.out ? bfs(true) : null;
  if (!prev || !prev.has(goal)) prev = bfs(false);
  if (!prev.has(goal)) {
    B._pc.set(ck, []);
    return [];
  }
  const out = [];
  let cur = tf < 0 ? [-1, 0] : [tf, tc];
  while (key(cur[0], cur[1]) !== start) {
    out.push(cur);
    cur = prev.get(key(cur[0], cur[1]));
  }
  out.reverse();
  B._pc.set(ck, out);
  return out;
}
// 換瓶前的任務已經沒有意義（射水目標火已熄）
const tacStale = (B, p) => !!TAC_WET[p.task] && p.task !== 'cover' && p.tf >= 0 && tacCel(B, p.tf, p.tc).h < 0.05;
function tacNext(B, q) {
  {
    const sn = tacScNext(B, q);
    if (sn !== undefined) return sn;
  }
  if (typeof tacRetreatNext === 'function') {
    const rn = tacRetreatNext(B, q);
    if (rn !== undefined) return rn;
  }
  if (q.hf && typeof tacHoseNext === 'function') {
    const hn = tacHoseNext(B, q);
    if (hn !== undefined) return hn;
  }
  if (q.rl && typeof tacReelNext === 'function') {
    const rn = tacReelNext(B, q);
    if (rn !== undefined) return rn;
  }
  if (q.f === q.tf && q.c === q.tc) return null;
  if (q.f < 0) {
    if (!q.ent) q.ent = tacBestEnt(B, q.side, q.tf, q.tc, false, q);
    return q.ent ? [tacEF(B, q.ent), q.ent.c] : null;
  }
  return tacPath(B, q.f, q.c, q.tf, q.tc, q.ty === 'robot' ? { ty: 'robot' } : null)[0] || null;
}
function tacStepTime(B, q, ns) {
  if (q.ty === 'boat') return 1.3 / (q.vcfg && q.vcfg.boatSpd ? q.vcfg.boatSpd : 1);
  const viaLad =
    (q.f < 0 && q.ent && q.ent.isLad) ||
    (ns[0] < 0 &&
      q.f >= 0 &&
      typeof tacLadderOpenAt === 'function' &&
      tacLadderOpenAt(B, q.f, q.c).length > 0 &&
      !(q.f <= B.bf && B.ents.some((e) => e.c === q.c && tacEF(B, e) === q.f)));
  const openEdge = (q.f < 0 && q.ent && q.ent.free) || (ns[0] < 0 && B.openPerim);
  let t = viaLad
    ? q.carry
      ? q.escort
        ? 3.5
        : 4.5
      : 2.8
    : openEdge
      ? 0.9
      : q.f < 0 || ns[0] < 0
        ? 1.5
        : ns[0] !== q.f
          ? tacElevOK(B, q.f, ns[0])
            ? 0.6
            : 2.2
          : 1.8;
  if ((q.ppe === 'A' || q.ppe === 'B' || q.ppe === 'C') && q.vcfg && q.vcfg.hazSpd) t /= q.vcfg.hazSpd;
  const cl = ns[0] >= 0 ? tacCel(B, ns[0], ns[1]) : null;
  if (cl) {
    const tlv = q && q.vcfg ? q.vcfg.ticLv : tacTIC(q) ? 1 : 0;
    const rLidar = q.ty === 'robot' && q.vcfg && q.vcfg.roboComm;
    t *= 1 + cl.s * (rLidar ? 0.15 : tlv >= 3 ? 0.2 : tlv === 2 ? 0.35 : tlv === 1 ? 0.5 : 1.4);
  }
  if (cl && cl.f === B.F && cl.rfKind === 'tank') t *= 1.45; // 屋頂蓄水塔：物理障礙繞行較慢
  if (cl && q.ty !== 'robot') t *= tacLowPost(cl); // 煙層低：蹲低、爬行前進          // 濃煙中摸索前進：有 TIC 較快
  if (q.task === 'attack' && q.line) t *= 1.4;
  if (q.hl && typeof tacHsr === 'function' && tacHsr(q)) t *= 1.3; // 帶線搜索：拖著水帶前進
  if (q.rl && q.rl.ph === 2) t *= 1.15; // 收線：沿水帶拖出
  if (q.carry && !viaLad) {
    t *= q.escort ? (q.buddyMask ? 1.2 : 1.1) : q.cbed ? tacBedSlow(q) * (B._bedSlowMult || 1) : 1.5;
    if (q.volEms) t *= 0.8;
    if (ns[0] !== q.f && ns[0] >= 0 && q.f >= 0 && B._stairMult && B._stairMult < 1) t *= B._stairMult;
  }
  if (q.carryGas) t *= 1.35;
  if (ns[0] >= 0 && (B.L.N[ns[1]].hole || (q.f >= 0 && B.L.N[q.c].hole)))
    t *= (q.carry ? 5 : 2.5) / (q.vcfg && q.vcfg.ropeMult ? q.vcfg.ropeMult : 1); // 人孔：垂降、以三腳架吊升（電動上升器＋複合三腳架可顯著加速）
  if (q.ty === 'robot') {
    t *=
      1.6 *
      (q.vcfg && q.vcfg.roboComm ? 0.76 : 1) *
      (q.vcfg && q.vcfg.roboFront && cl && cl.rub ? 0.72 : q.vcfg && q.vcfg.roboFront ? 0.88 : 1);
  }
  const gs = typeof hqGearStats === 'function' ? hqGearStats() : null;
  if (gs && q.ty !== 'robot' && q.ty !== 'ladder' && q.ty !== 'boat')
    t *= q.ty === 'resc' ? gs.rescue.moveMult : gs.fire.moveMult;
  t *= tacSk(q).t * (q.ck ? q.ck.t : 1); // 能力分級：菜鳥、義消較慢，特搜較快；證照持證比例加成
  if (q.task === 'ritgo') t *= 0.8;
  return t * (1 + (q.fat || 0) * 0.6);
}
