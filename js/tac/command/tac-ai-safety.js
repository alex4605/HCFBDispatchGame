// 戰術 AI：安全——結構撤出、門控進入、RIT 編成與轉任救援、個別小組撤出
'use strict';

/** 立即撤出：放下手邊任務往外走 @param {any} q */
function tacAiPull(q) {
  q.prev = null;
  q.task = 'exit';
  q.tf = -1;
  q.tc = 0;
}

/** 還在屋外、正要進到危險樓層的小組停下來 @param {any} B */
function tacStructHold(B) {
  for (const q of B.sq) if (!tacIn(q) && !q.down && q.tf >= 0 && tacCanStruct(B, q, q.task, q.tf)) tacAiPull(q);
}
/** 結構嚴重受損：起火樓層以上的小組全部撤出 @param {any} A */
function tacAiEvac(A) {
  const { inc, B } = A;
  if (B.dmg >= 0.8 && !B.evacS) {
    B.evacS = 1;
    for (const q of B.sq)
      if (tacIn(q) && !q.down && q.task !== 'carry' && q.task !== 'ritgo' && q.task !== 'station') {
        tacAiPull(q);
      }
    tacStructHold(B);
    radio(inc, '安全官', '結構有坍塌危險，入室小組全部撤出，改採外部防禦！');
    // 玩家正在決定要不要放棄搶救時，不替他決定
    if (!B.dec || B.dec.id !== 'def') tacDefGo(inc, B);
  }
}

/** 火已熄、煙已散、沒有洩漏、坍塌或 MAYDAY 時，不再需要一組在入口待命 @param {any} B */
function tacRitDone(B) {
  return (
    !B.mayday &&
    !B.sc &&
    !B.chem &&
    !B.cz &&
    !B.sq.some((/** @type {any} */ q) => q.down) &&
    B.cells.some((/** @type {any} */ x) => x.char > 0.05) &&
    B.cells.every((/** @type {any} */ x) => x.h < 0.05 && x.s < 0.15 && !(x.hz > 0))
  );
}
/** 火場轉為安全後，RIT 改投入搜索，跟疲累的小組輪替 @param {any} A */
function tacAiRitFree(A) {
  const { inc, B, free } = A;
  if (!B.sq.some((/** @type {any} */ q) => q.task === 'rit' && !q.pc) || !tacRitDone(B)) return;
  if (!tacNeedS2(B) && !B.cells.some((/** @type {any} */ x) => x.ty === 'room' && x.sl < 1)) return;
  for (const q of B.sq)
    if (q.task === 'rit' && !q.pc) {
      q.task = 'idle';
      free.push(q);
      radio(inc, q.cs, '火勢已熄、煙已排除，解除 RIT 待命，投入搜索輪替。');
    }
}

/** SOP（沒有安全官時）：四組以上到場就以一組編成 RIT（2 進 2 出），救人優先時不等 @param {any} A */
function tacAiSopRit(A) {
  const { inc, B, free, take } = A;
  if (
    !B.water &&
    !B.rtf &&
    !B.wild &&
    tacCombatN(B) >= 4 &&
    !B.sq.some((q) => q.task === 'rit' || q.task === 'ritgo') &&
    !tacRitDone(B)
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
}

/** 發現悶燒缺氧（門縫冒黑煙、煙往內吸）的空間：ROE 改為門控進入 @param {any} A */
function tacAiRoe(A) {
  const { inc, B } = A;
  if (
    (B.roe || 'force') === 'force' &&
    !B.roeSet &&
    ((B.T && B.T.away) || B.cells.some((x) => tacVL(x) && (x.dcw || x.srch >= 1 || x.rep)))
  ) {
    B.roeSet = 1;
    B.roe = 'dctrl';
    radio(inc, '安全官', '發現悶燒缺氧的空間，各組改採門控進入，開門前先射水降溫，避免爆燃！');
  }
}

/** 安全官編成 RIT（山林、草地火警沒有入室，不編）；現場只剩一組時解除 @param {any} A */
function tacAiRit(A) {
  const { inc, B, free, take } = A;
  if (!B.mayday) {
    const act = B.sq.filter(
      (q) =>
        !q.down && q.task !== 'station' && q.ty !== 'ladder' && q.ty !== 'robot' && q.ty !== 'boat' && q.ty !== 'ems',
    );
    if (act.length < 2 && !B.sq.some((q) => tacIn(q)))
      for (const rt of act)
        if (rt.task === 'rit') {
          rt.task = 'idle';
          free.push(rt);
        }
  }
  if (
    !B.water &&
    !B.rtf &&
    !B.wild &&
    !B.psych &&
    !B.sq.some((q) => q.task === 'rit' || q.task === 'ritgo') &&
    tacCombatN(B) >= 3 &&
    !tacRitDone(B)
  ) {
    // 侷限空間或倒塌／瓦礫救助：救助組要執行支撐、生命探測與救援，RIT 改由幫浦組優先編成
    const needR = B.sc && /^(pit|collapse|crane|sink)$/.test(B.sc.k),
      r =
        (needR ? null : free.find((q) => q.ty === 'resc' && !tacIn(q))) ||
        free.find((q) => q.ty === 'pump' && !tacIn(q) && !q.line) ||
        // 只有一組救助組時不編 RIT，不然沒有人可以下去救
        ((!needR || B.sq.filter((q) => q.ty === 'resc' && !q.down).length > 1) &&
          free.find((q) => q.ty === 'resc' && !tacIn(q)));
    if (r) {
      tacOrder(inc, r, 'rit', -1, 0, 1);
      radio(inc, r.cs, (B.role.safety ? '奉安全官指派' : '依標準作業') + '編成 RIT，於入口待命。');
      take(r);
    }
  }
}

/** MAYDAY：最近的小組轉任 RIT 前往救援 @param {any} A */
function tacAiMayday(A) {
  const { inc, B, take } = A;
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
            q.ty !== 'ems' &&
            q.air > 0.45 &&
            q.task !== 'carry' &&
            q.task !== 'station',
        )
        .sort((a, b) => Math.abs(a.f - dn.f) + Math.abs(a.c - dn.c) - (Math.abs(b.f - dn.f) + Math.abs(b.c - dn.c)))[0];
    if (r) {
      tacOrder(inc, r, 'rit', -1, 0, 1);
      radio(inc, r.cs, '轉任 RIT，前往救援 ' + dn.cs + '。');
      take(r);
    }
  }
}

/** 化學品超過防護等級或出現閃燃前兆的小組撤出 @param {any} A */
function tacAiWithdraw(A) {
  const { inc, B } = A;
  for (const q of B.sq) {
    if (!tacIn(q) || q.down || q.ty === 'robot' || q.task === 'exit' || q.task === 'carry' || q.task === 'ritgo')
      continue;
    const x = tacCel(B, q.f, q.c),
      prot = q.task === 'attack' && q.line && q.pf > 0.3 && q.f === q.tf && q.c === q.tc;
    // 化學品濃度超過防護等級：撤出（已設除污站且正持水線／泡沫壓制 2 級可燃液體火時，完成壓制後再撤出除污）
    // 屋外射不到、輪流短時間強攻的小組：還撐得住就讓他壓完，暴露時間到了自己會出來（見 tacHazStep）
    const flAtk =
      (q.task === 'attack' && q.hzPush && B.st.decon && q.hp >= 0.6) ||
      (q.task === 'attack' &&
        q.line &&
        B.st.decon &&
        B.chem &&
        B.chem.fl &&
        !B.chem.tox &&
        (x.hz || 0) <= 2 &&
        q.hp > 0.55);
    if ((x.hz || 0) > tacPPEx(q, q.task) && !flAtk && q.task !== 'exit') {
      tacAiPull(q);
      radio(inc, '安全官', tacNm(B, q.f, q.c) + '化學品濃度超過' + q.cs + '的防護等級，立即撤出！');
      continue;
    }
    // 地下室熱煙排不出去，閃燃前兆的門檻較低
    const ub = q.f < B.bf ? 0.12 : 0;
    if (
      !prot &&
      !x.fl &&
      ((x.h > 0.7 - ub && x.s > 0.6 - ub) || (tacLayV(x) < 0.15 && x.h > 0.65 && (x.layD || 0) < 0))
    ) {
      tacAiPull(q);
      radio(inc, '安全官', tacNm(B, q.f, q.c) + '出現閃燃前兆（煙層下降、溫度急升），' + q.cs + ' 立即撤出！');
    }
  }
}

/** 安全官負責的事 @param {any} A */
function tacAiSafety(A) {
  tacAiRoe(A);
  tacAiRit(A);
  tacAiMayday(A);
  tacAiWithdraw(A);
}
