// 戰術指揮：建物初始化、小組同步、路徑搜尋、能力判定與下令處理
'use strict';
function tacInit(inc) {
  const T = tacVar(inc);
  // 分區指揮（大型現場切成多個戰術板，tac-sec.js；教學關卡僅於 T.trainSecs 明確啟用多分區）
  if (T.secs && (!inc.train || T.trainSecs)) {
    tacSecInit(inc, T);
    return;
  }
  const B = tacBuild(inc, T);
  inc.tac = B;
  tacSync(inc);
  tacInitRadio(inc, B, T);
}
// 建立一個戰術板（建物或場區）：不設定 inc.tac、不發無線電（分區指揮會建多個）
// 各步驟在 tac-build-*.js；步驟順序就是取亂數的順序，調動會改變模擬結果
function tacBuild(inc, T) {
  const bf = T.bfN !== undefined ? T.bfN : rng() < T.b ? 1 : 0,
    Fa = tacRint(T.f[0], T.f[1]),
    F = Fa + bf,
    ev = tacLiftN(inc, T, Fa),
    L = tacLayout(
      T,
      tacRint(T.k[0], T.k[1]),
      inc.k,
      T.lay === 'corridor' && (Fa >= 5 || inc.k === 'hospfire' || !!T.bed),
      ev,
    );
  const load = { 低: 0.8, 中: 1, 高: 1.2, 極高: 1.4 }[inc.pm.load] || 1;
  const B = tacBuildBlank(F, bf, L, tacBuildCells(L, F), load);
  const rooms = L.N.filter((n) => n.ty === 'room' && !n.court).map((n) => n.c);
  const mech = L.N.find((n) => n.ty === 'room' && n.small); // 地下室留作機房的小房
  if (bf) tacBuildBasement(L, mech);
  tacBuildUse(inc, B, T, rooms, mech);
  const [of, oc] = tacBuildOrigin(inc, B, T, rooms);
  B.of = of;
  B.oc = oc;
  B.hoax = !!T.hoax;
  B.T = T;
  B.k = inc.k;
  B.stSmk = tacStairSmoky(inc, T);
  // 建物防護：對應作戰圖上受威脅的民宅格，防護期間作戰圖不再直接延燒它
  if (T.wui && inc.wf) {
    const W = inc.wf;
    B.wui = 1;
    B.wk = W.trainWk !== undefined ? W.trainWk : wfWuiTodo(W)[0];
    (W.prot || (W.prot = new Set())).add(B.wk);
    B.doneT = 0;
  }
  if (T.out) tacYardInit(inc, B, T);
  tacBuildChem(inc, B, rooms);
  tacBuildIgnite(inc, B, T, rooms, load);
  tacBuildSpecial(B, T, rooms);
  B.vtot = tacBuildVictims(inc, B, T, rooms);
  tacSite(inc, B);
  if (B.out) tacYardPost(inc, B, T);
  tacBuildLocks(inc, B);
  B.lk = new Set();
  B.eo = {};
  tacBuildFireDoors(inc, B, T);
  tacBuildRoomDoors(B);
  tacBuildGas(inc, B, T, rooms);
  tacCivInit(inc, B, T);
  B.thin = !!T.thin;
  B.fdK = new Set([bf]);
  tacWallInit(inc, B); // 牆體材質與裝潢耐燃等級（tac-wall.js）
  B.steel = tacIsSteel(B) ? 1 : 0; // 鐵皮鋼構：燒久會塌屋頂（tac-steel.js）
  // 自動撒水設備：約 20% 因關閉、故障或水源不足而未動作（spk 為 2：剛檢修過，一定正常）
  if (T.spk) B.spk = { ok: rng() > 0.2 || T.spk === 2, fl: {} };
  // 養護機構：值班護理人員進行水平避難
  if (T.staff) B.staff = { n: tacRint(2, 3), t: 20 };
  if (T.away || T.elder) tacBuildAwayLock(B);
  B.t0 = S.t;
  B.ev = [];
  B.viol = {};
  B.stab = TAC_STAB[inc.pm.stab] || 1;
  B.dmg = T.blast ? 0.4 : 0;
  B.elev = Fa >= 6 && !!L.ev.length && T.sc !== 'lift'; // 六層以上有消防專用升降機（用第一座井道的第一部）
  B.fwdF = Math.max(bf + 1, of >= bf + 3 ? of - 2 : bf + Math.floor((F - bf) / 2)); // 火在低樓層時設在建物中段，方便上方樓層搜索
  tacLayPost(inc, B);
  tacDoorInit(inc, B);
  tacRoofInit(inc, B);
  tacWinBarInit(inc, B);
  tacRaddPost(inc, B, T);
  const roe = roeClone(ROE_GLOBAL);
  B.roeCfg = roe;
  B.roe = roe.entryMode;
  tacSdbInit(inc, B);
  tacTcertInit(inc, B);
  if (T.sc) tacScInit(inc, B, T);
  if (B.out) tacOutPerimInit(B, T);
  tacDoorSyncLock(B);
  tacMobCivInit(inc, B);
  tacShopPost(inc, B, T);
  tacCramPost(inc, B);
  tacArcadePost(inc, B);
  tacJossPost(inc, B);
  tacHotelInit(inc, B);
  tacSelfInit(inc, B); // 誰走不了、誰會自己下樓（tac-self-evac.js）
  tacKtvInit(inc, B);
  tacTempleInit(inc, B);
  tacOldInit(inc, B);
  tacOfficeInit(inc, B);
  tacDuctInit(inc, B);
  tacSandInit(inc, B);
  tacGarageInit(inc, B);
  tacBarnInit(inc, B);
  tacSysInit(inc, B);
  if (T.secBld === 'adj') {
    for (const x of B.cells) {
      if (x.h > 0) x.h = Math.max(0.18, x.h * 0.48);
      if (x.s > 0) x.s *= 0.55;
    }
  }
  hazTacInit(inc, B);
  fiTacInit(inc, B);
  tacLiftInit(inc, B); // 電梯車廂停在哪一層（tac-layout-lift.js）
  tacByInit(inc, B, T); // 同棟其他住戶與管理室（tac-bystander.js）
  tacDoorMainInit(inc, B); // 大門鎖不鎖、有沒有關（tac-door-main.js）
  tacIllInit(inc, B); // 違停（tac-illegal.js）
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
  else if (B.sc || B.intro) radio(inc, '受理', '指揮中心接管現場戰術指揮：' + (B.intro || B.sc.brief));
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
        (x) => TAC_SDN[x] + '側' + tacSideNm(B, x) + (B.sd[x].road && !B.sd[x].big ? '（大型車禁入）' : ''),
      ).join('、') +
      (showW
        ? (B.hyd
            ? '；' + tacHydN(B) + '在' + TAC_SDN[B.hyd.side] + '側約 ' + B.hyd.d + ' m'
            : wspSrc(inc).kind === 'fill'
              ? (incNoHyd(inc) ? '；國道上沒有消防栓' : '；附近無消防栓') + '，水庫車循環送水'
              : '；附近無消防栓') + (B.sp && !tacNoFire(B) ? '；送水口在' + TAC_SDN[B.sp.side] + '側' : '')
        : '') +
      '。',
  );
}
