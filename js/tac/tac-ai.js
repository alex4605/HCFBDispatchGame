// 戰術指揮：戰術 AI 的指揮模組
'use strict';
// 戰術 AI：分成可個別啟用的模組。AI 指揮時全部啟用；玩家指揮時只啟用已指派職務對應的模組
// M：{safety, water, search, ems, attack, ladder, stn}
function tacAI(inc, B, dt, M) {
  if (B.handed || B.done || (inc && (inc.handed || inc.wrap > 0))) return;
  B.aiT -= dt;
  if (B.aiT > 0) return;
  B.aiT = 1.5;
  const free = B.sq.filter(
    (q) =>
      !q.down &&
      !q.tmv &&
      !q.wd &&
      !q.rtfLock &&
      (q.task === 'idle' || q.task === 'hold') &&
      !q.prev &&
      (q.ty === 'ladder' || q.ty === 'robot' || q.ty === 'boat' || q.air > (tacIn(q) ? 0.45 : 0.6)) &&
      (!M.only || M.only(q)),
  );
  const take = (q) => {
    const i = free.indexOf(q);
    if (i >= 0) free.splice(i, 1);
  };
  // 醫療大傷場與條件式案類的救護組：不參與一般消防 AI 分派，由救護 AI 處理（醫療處置、安全區搬運）
  if (!B.psych && tacEmsKind(inc.k)) {
    const ef = free.filter((q) => q.ty === 'ems');
    for (const q of ef) take(q);
    if (M.ems) tacEmsAI(inc, B, ef);
  }
  // 已知遇水反應的化學品所在：AI 不射水（改由化災 AI 乾砂覆蓋）
  const wrX = B.chemK && B.chem && tacCP(B.chem).wr;
  const burning = (B.rfCells ? B.cells.concat(B.rfCells) : B.cells)
    .filter((x) => x.h > 0.05 && !(wrX && (x.cz || 0) > 0.12 && !x.cover && !x.neu))
    .sort((a, b) => (a.ty === 'stair' ? 1 : 0) - (b.ty === 'stair' ? 1 : 0) || a.f - b.f || b.h - a.h);
  // 站點（AI 指揮）：指揮站、氣瓶充填區、後勤照護區、聯訪處、集結區
  if (M.stn) {
    if (!B.st.icp) tacStnOpen(inc, B, 'icp', 1);
    // 沒有救助器材車就無法開設氣瓶充填區：有人開始用備用瓶時請求一輛救助車（只請求一次）
    if (
      !inc.train &&
      !B.st.air &&
      !B.req71 &&
      !onScene(inc).some((u) => u.code === '71') &&
      B.sq.some((q) => q.cyl < 2 || q.refill === 'none')
    ) {
      B.req71 = 1;
      tacReinf(inc, B, 'resc');
    }
    if (!B.st.media && B.vtot && B.st.icp) tacStnOpen(inc, B, 'media', 1);
    if (!B.st.stage && B.st.icp) tacStnOpen(inc, B, 'stage', 1);
    if (!B.st.rehab && B.sq.length >= 6 && tacAmbFree(inc, B) >= 2) tacStnOpen(inc, B, 'rehab', 1);
    for (const q of free.slice()) if (q.task === 'station') take(q);
  }
  // 救護：檢傷官、醫療站、請求救護車
  if (M.ems) {
    // 醫療大傷場（傷患 4 名以上）：救護組長一到就先指派檢傷官、開設醫療站，不等傷患堆積
    const mciF = tacEmsKind(inc.k) === 'full' && B.vtot >= 4;
    if (!B.st.triage && (((B.pts.length >= 2 || mciF) && tacAmbFree(inc, B) >= 2) || tacTriWant(inc, B)))
      tacStnOpen(inc, B, 'triage', 1);
    if (!B.st.treat && ((B.pts.some((p) => p.sev === 'red') && B.pts.length >= 2) || (mciF && B.vtot >= 6)))
      tacStnOpen(inc, B, 'treat', 1);
    if (B.pts.length > tacAmbFree(inc, B) && B.ambT <= 0 && !inc.req) tacAmbReq(inc, B, 1);
  }
  // 高樓（AI）：前進指揮所、消防專用升降機
  // 現場需要警方警戒／交管／保全或人潮疏導時，自動通報 110 到場
  if (
    !inc.train &&
    inc.pol === 0 &&
    typeof callPol === 'function' &&
    (B.traf ||
      (B.sc && /^(crowd|odor|forced|eod|haz|rail|mvc|sink)$/.test(B.sc.k)) ||
      (typeof polNeedsAuto === 'function' && polNeedsAuto(inc)))
  ) {
    callPol(inc);
  }
  // 屋頂光電板起火：通報電力公司斷電（斷電前雲梯只能水霧遠距射水）
  if ((M.stn || M.water) && B.rf && B.rf.h > 0 && inc.pow === 0) {
    inc.pow = 1;
    inc.powT = 30 + rng() * 30;
    radio(inc, '受理', '現場請求通報電力公司斷電，預估 ' + tacRS(inc.powT) + '完成。');
  }
  // 指揮站開設後指派安全官（入口設人員管制板）
  if (M.stn && B.st.icp && !B.role.safety && Object.values(B.role).filter(Boolean).length < tacRoleSlots(inc, B))
    tacRoleSet(inc, B, 'safety', 1);
  // A 級化學品但 A 級防護衣不足 2 套：請求增派化災車
  if (!inc.train && M.stn && B.chem && B.chem.lv >= 3 && !B.chem.fuel && tacPPECap(inc).A < 2 && !B.hzReq) {
    B.hzReq = 1;
    tacReinf(inc, B, 'hazmat');
  }
  // 油料火或油料外洩（油池可能被引燃）：清水只能打散油火，現場（含途中）沒有泡沫車、機場化學車或 CAFS 車時請求泡沫車
  // 幫浦車往返運水（大車進不去、無水庫車）：水箱見底而火勢仍大時，加派幫浦車輪替（最多 3 輛，間隔 90 秒）
  if (
    !inc.train &&
    M.stn &&
    wspSrc(inc).kind === 'shuttle' &&
    (B.shReq || 0) < 3 &&
    S.t - (B.shT || -1e9) > 90 &&
    B.cells.filter((x) => x.h > 0.4).length >= 2
  ) {
    const tp = tankPool(inc);
    if (tp[0] < tp[1] * 0.3) {
      B.shReq = (B.shReq || 0) + 1;
      B.shT = S.t;
      tacReinf(inc, B, 'pump');
    }
  }
  if (
    !inc.train &&
    M.stn &&
    B.chem &&
    B.chem.fuel &&
    !B.foamReq &&
    (B.cells.some((x) => x.fuel && x.h > 0.1) || (B.leak && B.leak.on && B.sc)) &&
    !incHasUnit(inc, (u) => u.code === '57' || u.code === '機' || u.cafs || (u.vstats && u.vstats.foamSys))
  ) {
    B.foamReq = 1;
    tacReinf(inc, B, 'foam');
  }
  // 高樓：起火層在 3F 以上，或火在低樓層但上方樓層還要搜索時，開設前進指揮所
  const upS = B.F - B.bf >= 5 && B.cells.some((x) => x.f - B.bf >= 3 && x.ty === 'room' && (x.sl < 2 || x.vic > 0));
  if (M.stn && B.F - B.bf >= 5 && (B.of - B.bf >= 3 || B.of < B.bf || upS)) {
    if (!B.st.fwd && B.st.icp && (B.of - B.bf >= 3 || upS)) tacStnOpen(inc, B, 'fwd', 1);
    if (B.elev && !B.elOn && !(B.elT > 0)) {
      B.elT = 10;
      radio(inc, '受理', '消防專用升降機切換消防模式中。');
    }
  }
  // 安全：結構嚴重受損，撤出起火樓層以上的小組
  if (M.safety && B.dmg >= 0.8 && !B.evacS) {
    B.evacS = 1;
    for (const q of B.sq)
      if (tacIn(q) && !q.down && q.task !== 'carry' && q.task !== 'ritgo' && q.task !== 'station') {
        q.prev = null;
        q.task = 'exit';
        q.tf = -1;
        q.tc = 0;
      }
    radio(inc, '安全官', '結構有坍塌危險，入室小組全部撤出，改採外部防禦！');
  }
  // SOP（沒有安全官時）：四組以上到場就以一組編成 RIT（2 進 2 出），救人優先時不等
  if (
    M.rit &&
    !M.safety &&
    !B.water &&
    !B.rtf &&
    B.sq.length >= 4 &&
    !B.sq.some((q) => q.task === 'rit' || q.task === 'ritgo')
  ) {
    const hzBusy = !!(B.chem && !B.chem.fuel && (!B.chemK || tacLeakOn(B)));
    const r =
      free.find(
        (q) =>
          q.ty !== 'ladder' &&
          q.ty !== 'robot' &&
          q.ty !== 'boat' &&
          !q.vol &&
          !q.sdb &&
          !q.tcert &&
          !tacIn(q) &&
          q.ty !== 'pump' &&
          !(hzBusy && (q.ty === 'hazmat' || q.epa)),
      ) || free.filter((q) => q.ty === 'pump' && !tacIn(q) && !q.line).pop();
    if (r && tacOrder(inc, r, 'rit', -1, 0, 1)) {
      take(r);
      radio(inc, r.cs, '依標準作業編成 RIT，於入口待命。');
    }
  }
  // 安全：RIT、MAYDAY、閃燃前兆撤出
  if (M.safety) {
    // 發現悶燒缺氧（門縫冒黑煙、煙往內吸）的空間：ROE 改為門控進入
    if (
      (B.roe || 'force') === 'force' &&
      !B.roeSet &&
      ((B.T && B.T.away) || B.cells.some((x) => tacVL(x) && (x.dcw || x.srch >= 1 || x.rep)))
    ) {
      B.roeSet = 1;
      B.roe = 'dctrl';
      radio(inc, '安全官', '發現悶燒缺氧的空間，各組改採門控進入，開門前先射水降溫，避免爆燃！');
    }
    if (!B.mayday) {
      const act = B.sq.filter(
        (q) => !q.down && q.task !== 'station' && q.ty !== 'ladder' && q.ty !== 'robot' && q.ty !== 'boat',
      );
      if (act.length < 2 && !B.sq.some((q) => tacIn(q)))
        for (const rt of act)
          if (rt.task === 'rit') {
            rt.task = 'idle';
            free.push(rt);
          }
    }
    if (!B.water && !B.rtf && !B.sq.some((q) => q.task === 'rit' || q.task === 'ritgo') && B.sq.length >= 3) {
      // 侷限空間或倒塌／瓦礫救助：救助組要執行支撐、生命探測與救援，RIT 改由幫浦組優先編成
      const needR = B.sc && /^(pit|collapse|crane|sink)$/.test(B.sc.k),
        r =
          (needR ? null : free.find((q) => q.ty === 'resc' && !tacIn(q))) ||
          free.find((q) => q.ty === 'pump' && !tacIn(q) && !q.line) ||
          free.find((q) => q.ty === 'resc' && !tacIn(q));
      if (r) {
        tacOrder(inc, r, 'rit', -1, 0, 1);
        radio(inc, r.cs, '奉安全官指派編成 RIT，於入口待命。');
        take(r);
      }
    }
    if (B.mayday && !B.sq.some((q) => q.task === 'ritgo')) {
      const dn = B.sq.find((q) => q.down);
      const r =
        dn &&
        B.sq
          .filter(
            (q) =>
              !q.down &&
              q.ty !== 'ladder' &&
              q.ty !== 'robot' &&
              q.air > 0.45 &&
              q.task !== 'carry' &&
              q.task !== 'station',
          )
          .sort(
            (a, b) => Math.abs(a.f - dn.f) + Math.abs(a.c - dn.c) - (Math.abs(b.f - dn.f) + Math.abs(b.c - dn.c)),
          )[0];
      if (r) {
        tacOrder(inc, r, 'rit', -1, 0, 1);
        radio(inc, r.cs, '轉任 RIT，前往救援 ' + dn.cs + '。');
        take(r);
      }
    }
    for (const q of B.sq) {
      if (!tacIn(q) || q.down || q.ty === 'robot' || q.task === 'exit' || q.task === 'carry' || q.task === 'ritgo')
        continue;
      const x = tacCel(B, q.f, q.c),
        prot = q.task === 'attack' && q.line && q.pf > 0.3 && q.f === q.tf && q.c === q.tc;
      // 化學品濃度超過防護等級：撤出（已設除污站且正持水線／泡沫壓制 2 級可燃液體火時，完成壓制後再撤出除污）
      const flAtk =
        q.task === 'attack' &&
        q.line &&
        B.st.decon &&
        B.chem &&
        B.chem.fl &&
        !B.chem.tox &&
        (x.hz || 0) <= 2 &&
        q.hp > 0.55;
      if ((x.hz || 0) > tacPPEx(q, q.task) && !flAtk && q.task !== 'exit') {
        q.prev = null;
        q.task = 'exit';
        q.tf = -1;
        q.tc = 0;
        radio(inc, '安全官', tacNm(B, q.f, q.c) + '化學品濃度超過' + q.cs + '的防護等級，立即撤出！');
        continue;
      }
      // 地下室熱煙排不出去，閃燃前兆的門檻較低
      const ub = q.f < B.bf ? 0.12 : 0;
      if (!prot && !x.fl && ((x.h > 0.7 - ub && x.s > 0.6 - ub) || (tacLayV(x) < 0.15 && x.h > 0.65 && x.layD < 0))) {
        q.prev = null;
        q.task = 'exit';
        q.tf = -1;
        q.tc = 0;
        radio(inc, '安全官', tacNm(B, q.f, q.c) + '出現閃燃前兆（煙層下降、溫度急升），' + q.cs + ' 立即撤出！');
      }
    }
  }
  // 水源：佔水、送水口、鄰棟防護
  let spare = tacCapAll(inc, B) - B.sq.filter((q) => q.line).length;
  if (M.water) {
    if (!tacHydOK(inc, B) && !B.sq.some((q) => q.tmv && q.tgt === B.hyd.side)) {
      const p = free.find((q) => q.ty === 'pump' && !tacIn(q) && !tacCanSide(B, q, B.hyd.side));
      if (p && tacTruck(inc, B, p, B.hyd.side)) {
        take(p);
        radio(inc, p.cs, '前往' + TAC_SDN[B.hyd.side] + '側' + tacHydN(B) + (B.hyd.draft ? '吸水。' : '佔水。'));
      }
    }
    if (B.sp && !B.sp.on && B.of - B.bf >= 2 && !B.sq.some((q) => q.task === 'stand')) {
      const p = free.find((q) => q.ty === 'pump' && !tacIn(q) && !tacCan(B, q, 'stand', -1, 0));
      if (p && tacOrder(inc, p, 'stand', -1, 0, 1)) {
        take(p);
        radio(inc, p.cs, '前往' + TAC_SDN[B.sp.side] + '側送水口加壓。');
      }
    }
    for (const sd of Object.keys(B.exp)) {
      if (B.exp[sd] < 0.35 || B.expL[sd] || spare <= 0 || B.sq.some((q) => q.task === 'cover' && q.cside === sd))
        continue;
      const p =
        free.find((q) => q.vol && !tacIn(q) && !q.line && tacVolPump(B, null, sd)) ||
        free.find((q) => q.ty === 'pump' && !tacIn(q) && !q.line);
      if (p && tacOrder(inc, p, 'cover', -1, 0, 1, sd)) {
        take(p);
        spare--;
      }
    }
  }
  if (M.attack && B.wild) tacWildAI(inc, B, free, take, spare);
  // 化災（AI）：開設除污站；化災應變隊或化災組換上足夠的防護後辨識、止漏；油料外洩由幫浦組關閉遮斷止漏
  if (M.attack && B.chem) {
    if (
      !B.chem.fuel &&
      !B.st.decon &&
      (B.sq.some((q) => q.cont) || B.pts.some((p) => p.cont) || B.cells.some((x) => x.hz >= 2))
    )
      tacStnOpen(inc, B, 'decon', 1);
    tacCbAI(inc, B, free, take);
    if (!B.chem.fuel && !inc.epa && EPA_K(inc.k)) epaCall(inc, 1);
    const lk = B.leak,
      rk = { F: 0, C: 1, B: 2, A: 3 };
    if (B.chem.fuel || B.chem.util) {
      if (lk && lk.on && !lk.np && !B.sq.some((y) => y.task === 'plug') && tacCel(B, lk.f, lk.c).h <= 0.4) {
        const r =
          free.find(
            (q) => (q.ty === 'pump' || q.ty === 'resc' || q.ty === 'hazmat' || q.ty === 'vent') && !tacIn(q) && !q.line,
          ) ||
          (B.out && B.sq.find((q) => q.task === 'rit' && !tacIn(q) && !q.down && (q.ty === 'resc' || q.ty === 'pump')));
        if (r && tacOrder(inc, r, 'plug', lk.f, lk.c, 1)) {
          take(r);
          radio(
            inc,
            r.cs,
            '前往' +
              tacNm(B, lk.f, lk.c) +
              (B.chem.veh ? '封堵油箱破口止漏。' : B.chem.fuel ? '關閉緊急遮斷閥止漏。' : '關斷氣源。'),
          );
        }
      }
      // 車輛漏油：止漏後（或同時）撒木屑、吸油棉吸附地面油料
      if (B.chem.veh && !B.sq.some((y) => y.task === 'neut')) {
        const x = B.cells.find(
          (y) =>
            (y.pool || y.fuel) && y.fu > 0 && y.h < 0.05 && !y.cover && !(lk && lk.on && lk.f === y.f && lk.c === y.c),
        );
        const r =
          x &&
          free.find((q) => (q.ty === 'pump' || q.ty === 'resc') && !q.line && tacCan(B, q, 'neut', x.f, x.c) === '');
        if (r && tacOrder(inc, r, 'neut', x.f, x.c, 1)) {
          take(r);
          radio(inc, r.cs, '前往' + tacNm(B, x.f, x.c) + '撒木屑吸附油料。');
        }
      }
    } else if (lk && (!B.chemK || lk.on)) {
      const need = B.chemK ? ['', 'C', 'B', 'A'][B.chem.lv] : 'A',
        lc = tacCel(B, lk.f, lk.c),
        P = tacCP(B.chem);
      const hzOK = (q) =>
        (q.epa || q.ty === 'hazmat') && q.fat < 0.85 && (tacIn(q) ? rk[q.ppe || 'F'] >= rk[need] : !q.cont);
      const who = free.find((q) => q.epa && hzOK(q)) || free.find((q) => q.ty === 'hazmat' && hzOK(q));
      if (who) {
        if (rk[who.ppe || 'F'] < rk[need]) {
          if (!tacIn(who) && tacPPE(inc, B, who, need, 1)) take(who);
        } else if (!B.chemK) {
          // 化物辨識：若洩漏點正在起火，改於暖區／相鄰無明火且檢出濃度（cz>.03）處偵檢，避免 A 級衣衝進明火
          const edge =
            lc.h > 0.2 ? B.cells.filter((x) => x.cz > 0.03 && x.h <= 0.2).sort((a, b) => b.cz - a.cz)[0] : lc;
          if (edge && tacOrder(inc, who, 'ident', edge.f, edge.c, 1)) take(who);
        } else if (lk.on && !(P.wr && P.ph === 's') && lc.h <= 0.24 && tacOrder(inc, who, 'plug', lk.f, lk.c, 1))
          take(who);
      }
    }
  }
  // 氣體偵測（AI）：悶燒、鋰電池、瓦斯外洩、住警器等案件，先派一組到起火點量測
  tacScAI(inc, B, free, take, M);
  if (M.stn) tacSysAI(inc, B);
  if (M.water) tacRelayAI(inc, B, free, take);
  if (M.attack || M.safety) tacBvAI(inc, B, free, take);
  if (
    M.attack &&
    !B.aiGas &&
    (B.T.away || B.T.li || B.T.smk || B.T.elder || B.gasL || B.k === 'chemfire' || (B.sc && B.chem && B.chem.util))
  ) {
    const r =
      free.find((q) => (q.ty === 'resc' || q.ty === 'vent') && !tacIn(q)) ||
      free.find((q) => q.ty === 'pump' && !tacIn(q) && !q.line);
    if (r && tacOrder(inc, r, 'gas', B.of, B.oc, 1)) {
      B.aiGas = 1;
      take(r);
      radio(inc, r.cs, '攜五用氣體偵測器前往' + tacNm(B, B.of, B.oc) + '量測。');
    }
  }
  // 進入（AI）：入口都上鎖時先派救助組破壞；人手夠時派一組門控主入口
  if (M.attack) {
    if (B.ents.length && B.ents.every((e) => e.lock) && !B.sq.some((y) => y.task === 'force')) {
      const r =
        free.find((q) => q.ty === 'resc' && !tacIn(q)) ||
        free.find((q) => q.ty !== 'ladder' && q.ty !== 'robot' && !tacIn(q) && !q.line);
      const e = r && B.ents.slice().sort((a, b) => tacWalk(r.side, a.side) - tacWalk(r.side, b.side))[0];
      if (r && e && tacOrder(inc, r, 'force', -1, 0, 1, e.side)) take(r);
    }
  }
  // 進入建物前先編成 RIT（2 進 2 出）；人手不足時最多等 45 秒，已知有受困者時立即進入
  const entryOK =
    B.sq.some((q) => q.task === 'rit' || q.task === 'ritgo') ||
    S.t - B.t0 > 45 ||
    B.cells.some((x) => x.vic > 0 && (x.rep || x.rub || x.srch >= 1)) ||
    !M.safety;
  // 兩座樓梯（AI）：離火點較遠的一座為避難梯，派員關上起火層與上一層避難梯的防火門
  if (M.attack && B.fd && B.of >= B.bf && !(B.T && B.T.nofire) && (burning.length || B.cells.some((x) => x.s > 0.15))) {
    const st = B.L.N.filter((n) => n.ty === 'stair');
    if (st.length > 1) {
      if (B.evS === undefined) B.evS = st.slice().sort((a, b) => tacGd(B, b.c, B.oc) - tacGd(B, a.c, B.oc))[0].c;
      for (const f of [B.of, B.of + 1]) {
        if (f >= B.F || (B.evC && B.evC[f])) continue;
        const bad = [...B.fd.values()].some((d) => d.f === f && d.s === B.evS && d.t !== 'auto' && d.t !== 'gone');
        if (!bad) continue;
        const r = free.find((q) => (q.ty === 'resc' || q.ty === 'vent' || q.ty === 'hazmat') && !q.line);
        if (r && tacOrder(inc, r, 'dctrl', f, B.evS, 1)) {
          (B.evC || (B.evC = {}))[f] = 1;
          take(r);
          radio(inc, r.cs, tacFlr(B, f) + '避難梯防火門關閉，確保避難路線無煙。');
        }
      }
    }
  }
  for (const q of free.slice()) {
    // 殘火處理（AI）：同層沒有火點了，就翻搜有餘燼的房間
    if (M.attack && q.ty !== 'ladder' && q.ty !== 'robot' && q.ty !== 'boat') {
      const em = (B.rfCells ? B.cells.concat(B.rfCells) : B.cells)
        .filter(
          (x) =>
            x.emb && x.h < 0.05 && !B.sq.some((y) => y !== q && y.task === 'overhaul' && y.tf === x.f && y.tc === x.c),
        )
        .sort((a, b) => Math.abs(a.f - (q.f < 0 ? B.bf : q.f)) - Math.abs(b.f - (q.f < 0 ? B.bf : q.f)));
      const fireOnFloor = q.f >= 0 && burning.some((x) => x.f === q.f);
      if (
        em.length &&
        !fireOnFloor &&
        (q.ty !== 'pump' || !burning.length || q.task === 'hold') &&
        tacOrder(inc, q, 'overhaul', em[0].f, em[0].c, 1)
      )
        continue;
    }
    // 救人優先（AI）：已知有受困者（民眾指稱、瓦礫、已發現）而搜救人手不足時，沒分到水線的幫浦組先去救人
    if (M.attack && M.search && q.ty === 'pump' && !q.line && !tacIn(q) && entryOK) {
      const kv = B.cells.filter(
        (x) =>
          tacPinFree(x) > 0 &&
          (x.srch >= 1 || x.rep || x.rub) &&
          x.h < 0.45 &&
          !B.sq.some((y) => y !== q && (y.task === 'search' || y.task === 'search2') && y.tf === x.f && y.tc === x.c),
      );
      const nS = B.sq.filter((y) => y.task === 'search' || y.task === 'carry').length;
      const kt =
        kv.length && nS < kv.length + 1 ? kv.slice(0, 4).find((t) => tacOrder(inc, q, 'search', t.f, t.c, 1)) : null;
      if (kt) {
        radio(inc, q.cs, '救人優先，前往' + tacNm(B, kt.f, kt.c) + '搜救。');
        continue;
      }
    }
    // 一般義消：優先接手 1F～2F 窗外過渡射水降溫（自現場警消幫浦車拉線，不入室），騰出正職內攻
    if (M.attack && q.sk === 'vol' && !tacIn(q) && !q.line && spare > 0 && tacVolPump(B)) {
      const vt = burning.find(
        (x) =>
          x.h > 0.35 &&
          !B.sq.some((y) => y.task === 'trans' && y.lf === x.f && y.lc === x.c) &&
          !tacCan(B, q, 'trans', x.f, x.c),
      );
      if (vt && tacOrder(inc, q, 'trans', vt.f, vt.c, 1)) {
        spare--;
        continue;
      }
    }
    // 攻擊（AI 指揮）：幫浦組、機器人、義消+（自幫浦車拉線）
    if (
      M.attack &&
      (q.ty === 'pump' || q.ty === 'robot' || (q.sk === 'volp' && (tacVolPump(B) || (B.sp && B.sp.on)))) &&
      (spare > 0 || q.line) &&
      (entryOK || tacIn(q))
    ) {
      // 有受困者的空間優先壓制（先救人：把通往受困者的火打掉）
      const nearV = (x) =>
        B.cells.some(
          (y) =>
            y.f === x.f && y.vic > 0 && (y.srch >= 1 || y.rep || y.rub) && (y.c === x.c || B.L.N[x.c].nb.includes(y.c)),
        )
          ? 0
          : 1;
      const allB = burning
        .filter((x) => q.ty !== 'robot' || x.f < B.F)
        .sort((a, b) => (q.ty === 'robot' ? (b.hz || 0) - (a.hz || 0) : 0) || nearV(a) - nearV(b))
        .filter((x) => !B.sq.some((y) => y !== q && y.task === 'attack' && y.tf === x.f && y.tc === x.c));
      const ts = q.ty === 'robot' ? allB : allB.filter((x) => !((x.hz || 0) >= 2 && (q.ppe || 'F') === 'F'));
      // 化災起火點：先由屋外砲塔／過渡射水壓制火勢（不讓人員暴露在熱區內）
      const extT = allB.find((x) => (x.hz || 0) >= 2 && x.h > 0.22) || ts[0];
      if (
        q.ty === 'pump' &&
        !tacIn(q) &&
        !q.line &&
        ts.length &&
        !(B.hyd && q.tside === B.hyd.side && B.sq.filter((x) => x.ty === 'pump' && x.tside === B.hyd.side).length < 2)
      ) {
        const t = ts[0],
          bs = tacBestSide(B, q, t.f, t.c),
          cur = tacLineTo(B, q, t.f, t.c);
        if (bs && bs.side !== q.tside && (!cur || cur.len - bs.len >= 3) && !(cur && cur.src === 'sp')) {
          tacTruck(inc, B, q, bs.side, 1);
          radio(inc, q.cs, '移車至' + TAC_SDN[bs.side] + '側，縮短水帶佈線。');
          continue;
        }
      }
      // 1F～3F 已全面燃燒或化災火點、室內沒有小組：先以車頂砲塔快速壓制（占兩條水線）
      if (
        q.ty === 'pump' &&
        !tacIn(q) &&
        extT &&
        (extT.h > 0.75 || (extT.hz || 0) >= 2) &&
        spare >= 2 &&
        !B.sq.some((y) => y.task === 'sky' || (tacIn(y) && y.f === extT.f)) &&
        !tacCan(B, q, 'sky', extT.f, extT.c) &&
        tacOrder(inc, q, 'sky', extT.f, extT.c, 1)
      ) {
        radio(inc, q.cs, '火勢猛烈，以車頂砲塔對' + tacNm(B, extT.f, extT.c) + '快速壓制。');
        spare -= 2;
        continue;
      }
      if (
        (q.ty === 'pump' || q.sk === 'volp') &&
        !tacIn(q) &&
        extT &&
        (extT.h > 0.5 || (extT.hz || 0) >= 2) &&
        !tacCan(B, q, 'trans', extT.f, extT.c) &&
        !B.sq.some((y) => y.task === 'trans' && y.lf === extT.f && y.lc === extT.c) &&
        tacOrder(inc, q, 'trans', extT.f, extT.c, 1)
      ) {
        spare--;
        continue;
      }
      // 若為無窗高危害火點且現場無機器人、已設除污站：允許幫浦組持水線強攻壓制後除污
      const atkList = ts.length
        ? ts
        : B.st.decon &&
            !B.sq.some((y) => y.ty === 'robot') &&
            !B.cells.some((x) => (x.hz || 0) >= 2 && x.h > 0.22 && !tacCan(B, q, 'trans', x.f, x.c))
          ? allB
          : [];
      let ok = false;
      for (const t of atkList)
        if (tacOrder(inc, q, 'attack', t.f, t.c, 1)) {
          ok = true;
          break;
        }
      if (ok) {
        if (!q.line) spare--;
        continue;
      }
    }
    // 水霧排煙（AI）：守線組所在空間濃煙仍重，又有窗可開
    if (
      M.attack &&
      q.task === 'hold' &&
      q.line &&
      tacIn(q) &&
      tacCel(B, q.f, q.c).s > 0.5 &&
      !tacCan(B, q, 'hydro', q.f, q.c) &&
      tacOrder(inc, q, 'hydro', q.f, q.c, 1)
    )
      continue;
    // 門控（AI）：水線不夠打所有火點時，派非幫浦組到火點旁的走廊把門關上控住
    if (
      M.attack &&
      (q.ty === 'resc' || q.ty === 'vent') &&
      spare <= 0 &&
      burning.length > B.sq.filter((y) => y.line).length + 1
    ) {
      const fl = burning[0].f;
      B.confF = B.confF || {};
      if (!B.confF[fl]) {
        const hn = B.L.N.find(
          (n) => n.ty === 'hall' && n.nb.some((o) => tacCel(B, fl, o).h > 0.1) && tacCel(B, fl, n.c).h < 0.1,
        );
        if (hn && tacOrder(inc, q, 'dctrl', fl, hn.c, 1)) {
          B.confF[fl] = 1;
          continue;
        }
      }
    }
    // 排煙（AI 指揮）：配合射水破窗、正壓排煙
    if (M.attack && q.ty === 'vent') {
      const atk = B.sq.find(
        (y) => y.task === 'attack' && y.line && y.f === y.tf && y.c === y.tc && tacIn(y) && y.f >= B.bf,
      );
      if (atk && B.L.N[atk.c].wins && !tacCel(B, atk.f, atk.c).v && tacOrder(inc, q, 'vent', atk.f, atk.c, 1)) continue;
      if (atk && !B.ppv && !tacIn(q) && tacOrder(inc, q, 'ppv', -1, 0, 1)) continue;
      // 沒有火的空間濃煙或化學蒸氣仍重：在有窗的房間負壓排煙
      const sm = B.cells
        .filter(
          (x) =>
            x.ty === 'room' &&
            x.f >= B.bf &&
            (x.s > 0.6 || (B.chem && B.chem.vap && (x.cz || 0) > 0.08 && TAC_PPE[q.ppe || 'F'].p >= (x.hz || 0))) &&
            x.h < 0.1 &&
            B.L.N[x.c].wins &&
            !B.npvS.has(x.f * B.W + x.c),
        )
        .sort((a, b) => b.s + (b.cz || 0) - (a.s + (a.cz || 0)))[0];
      if (!atk && sm && tacOrder(inc, q, 'npv', sm.f, sm.c, 1)) continue;
    }
    // 搜索：救助組（AI 指揮時幫浦組、排煙組與義消+也會搜；化災時化災組／化災應變隊於辨識止漏完成後或有受困者時亦可搜救）
    const hzHold = !!(B.chem && !B.chem.fuel && (!B.chemK || tacLeakOn(B)) && !B.vtot && (q.ty === 'hazmat' || q.epa));
    if (
      M.search &&
      !hzHold &&
      !B.water &&
      !(B.rtf && !B.rtf.cleared) &&
      (entryOK || tacIn(q)) &&
      (q.ty === 'resc' ||
        (M.attack &&
          (q.ty === 'pump' || q.ty === 'vent' || q.sk === 'volp' || (B.chem && (q.ty === 'hazmat' || q.epa)))))
    ) {
      // 屋頂避難民眾：救助組優先，現場沒有救助組時由其他小組上屋頂
      if (
        B.roofV &&
        !B.roofS &&
        !B.sq.some((y) => y.task === 'roofres') &&
        (q.ty === 'resc' || !B.sq.some((y) => y.ty === 'resc' && !y.down && free.includes(y))) &&
        tacOrder(inc, q, 'roofres', B.F - 1, 0, 1)
      )
        continue;
      if (
        B.roofS &&
        B.roofV > 0 &&
        !B.sq.some((y) => y.task === 'roofres') &&
        tacOrder(inc, q, 'roofres', B.F - 1, 0, 1)
      )
        continue;
      const un = B.cells.filter(
        (x) =>
          ((x.ty === 'room' && x.sl < 1) || tacPinFree(x) > 0) &&
          x.h < 0.45 &&
          !((x.hz || 0) > tacPPEx(q, 'search')) &&
          !B.sq.some((y) => y !== q && y.task === 'search' && y.tf === x.f && y.tc === x.c),
      );
      // 搜索順序：受困通報樓層 → 起火層 → 上一層 → 下一層，再往外擴（上方略優先）
      const pri = (x) =>
        (x.vic > 0 && x.srch >= 1 ? -30 : 0) +
        (x.rep ? -15 : 0) +
        (x.rub ? -12 : 0) +
        (x.f === B.hint ? -20 : 0) +
        Math.abs(x.f - B.of) -
        (x.f > B.of ? 0.5 : 0) +
        tacGd(B, 0, x.c) * 0.1;
      un.sort((a, b) => pri(a) - pri(b));
      if (un.slice(0, 6).some((t) => tacOrder(inc, q, 'search', t.f, t.c, 1))) continue;
      // 初搜都做完但人數還對不上：次級搜索（起火層與上方優先）
      let found = B.resc + B.lost + B.roofV;
      for (const x of B.cells) found += x.vic;
      for (const y of B.sq) found += y.carry;
      // 人數已對上但仍有漏搜者（例如自行逃生使總數下修）也要次級搜索，避免卡關
      if (!un.length && (found < B.vtot || B.cells.some((x) => x.hid > 0))) {
        const s2 = B.cells
          .filter(
            (x) =>
              (x.ty === 'room' || (B.L.N[x.c] && B.L.N[x.c].trk) || x.hid > 0) &&
              x.sl === 1 &&
              x.h < 0.45 &&
              !((x.hz || 0) > tacPPEx(q, 'search')) &&
              !B.sq.some((y) => y !== q && y.task === 'search2' && y.tf === x.f && y.tc === x.c),
          )
          .sort((a, b) => pri(a) - pri(b) - ((a.ps || 0) - (b.ps || 0)) * 6);
        // 次級搜索：初搜時煙最濃的房間最可能漏人，優先複查
        if (s2.slice(0, 6).some((t) => tacOrder(inc, q, 'search2', t.f, t.c, 1))) continue;
      }
    }
    // 雲梯：窗口救援、屋頂救援（搜救組長或 AI）；屋頂排煙與外部射水（AI）
    if (q.ty === 'ladder' && (M.search || M.attack)) {
      const reach = typeof tacLadMax === 'function' ? tacLadMax(q) : TAC_LADR[q.code] || 7;
      if (
        B.roofV > 0 &&
        !B.sq.some((y) => y.task === 'roofres' && y.ty === 'ladder') &&
        tacOrder(inc, q, 'roofres', B.F - 1, 0, 1)
      )
        continue;
      const v = B.cells.find((x) => x.ty === 'room' && x.f >= B.bf && x.f - B.bf < reach && x.vic > 0 && x.srch >= 1);
      if (v && tacOrder(inc, q, 'ladder', v.f, v.c, 1)) continue;
      if (M.attack) {
        const top = tacCel(B, B.F - 1, 0);
        if (!B.roof && top.s > 0.5 && B.F - 1 - B.bf < reach && tacOrder(inc, q, 'roof', B.F - 1, 0, 1)) continue;
        // 屋頂光電板、外牆室外機：雲梯射水
        if (spare > 0 && B.rf && B.rf.h > 0 && !B.sq.some((y) => y.task === 'master' && y.lf === B.F - 1)) {
          const tr = B.L.N.find((n) => n.ty === 'room' && n.wins && !tacCan(B, q, 'master', B.F - 1, n.c));
          if (tr && tacOrder(inc, q, 'master', B.F - 1, tr.c, 1)) {
            spare--;
            continue;
          }
        }
        if (
          spare > 0 &&
          B.ext &&
          B.ext.h > 0 &&
          !B.sq.some((y) => y.task === 'master' && y.lf === B.ext.f) &&
          tacOrder(inc, q, 'master', B.ext.f, B.ext.c, 1)
        ) {
          spare--;
          continue;
        }
        const ex = burning.find(
          (x) => x.ty === 'room' && x.f >= B.bf && x.f - B.bf < reach && !B.sq.some((y) => tacIn(y) && y.f === x.f),
        );
        if (ex && spare > 0 && tacOrder(inc, q, 'master', ex.f, ex.c, 1)) {
          spare--;
          continue;
        }
      }
    }
    // 收回沒在用的水線（AI 指揮）：火勢撲滅後收拾現場；出水口都被地上的水線佔住時，放了 30 秒以上沒人接手的先收
    if (M.attack && q.ty !== 'ladder' && q.ty !== 'robot' && q.ty !== 'boat' && q.ty !== 'ems' && !q.line) {
      // 路線經過超過本組防護等級的化學品區域就不收（避免沒換裝走進污染區、又得去除污）
      const ppe = B.chem ? tacPPEx(q, 'reel') : 9;
      const live = (B.dl || []).filter(
        (d) =>
          d.live &&
          !tacDlBusy(B, q, d) &&
          !(B.chem && tacRoute(B, q, d.f, d.c).some((x) => (tacCel(B, x[0], x[1]).hz || 0) > ppe)),
      );
      if (
        live.length &&
        (!burning.length || (spare - live.length <= 0 && live.some((d) => S.t - d.t > 30))) &&
        !B.sq.some((y) => y.task === 'reel' && y.rl && y.rl.ph < 2) &&
        tacOrder(inc, q, 'reel', -1, 0, 1)
      )
        continue;
    }
    // 室內沒事做：退回屋外待命（AI 指揮）
    if (M.attack && tacIn(q) && q.task === 'idle') tacOrder(inc, q, 'exit', -1, 0, 1);
  }
}
