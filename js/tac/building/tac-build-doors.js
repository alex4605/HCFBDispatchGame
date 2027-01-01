// 建立戰術板：門鎖、窗戶、防火門、戶門與瓦斯桶（入口 tacBuild 在 tac-init.js）
'use strict';
/** 入口上鎖與窗戶能不能打開 */
function tacBuildLocks(inc, B) {
  const { bf, L } = B;
  // 上鎖：建物約半數入口是鐵捲門或上鎖的鐵門（露天場區改由 tacOutPerimInit 依圍籬／開放邊界處理）；約 15% 的房門上鎖，需破壞進入
  if (!B.out) for (const e of B.ents) if (!e.back) e.lock = rng() < (e.shop ? 0.85 : e.ramp ? 0.3 : 0.5) ? 1 : 0;
  // 窗戶可否直接開啟（開窗為主、破壞為輔）：超高層／百貨多為固定玻璃帷幕，其餘建物多數可推開開啟，少數為固定窗或卡死
  const wFixP = KIND_SET.curtainWall.has(inc.k) ? 0.75 : 0.18;
  for (const x of B.cells) {
    const n = L.N[x.c];
    if (n && n.win && x.f >= bf) x.wFix = rng() < wFixP ? 1 : 0;
  }
}
/** 防火門（樓梯間與各層之間）：常閉式（自動關門器）、常開式（偵煙連動關閉）、被物品卡住常開、被拆除；經濟狀況差的老舊公寓、宿舍常見防火門被拆走或卡住 */
function tacBuildFireDoors(inc, B, T) {
  const { F, L } = B;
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
}
/** 房門上鎖與分戶住宅的戶門 */
function tacBuildRoomDoors(B) {
  const { F, L } = B;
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
}
/** 瓦斯桶：民宅與煮食不慎常見（多在廚房）；非火災情境不隨機生成 */
function tacBuildGas(inc, B, T, rooms) {
  const { F, bf, L, of } = B;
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
}
/** 屋主不在：起火戶的戶門上鎖 */
function tacBuildAwayLock(B) {
  const { L, of, oc } = B;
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
