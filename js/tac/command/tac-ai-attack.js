// 戰術 AI：水源與攻擊——佔水、送水口、鄰棟防護、破門、避難梯門控、內攻、砲塔、過渡射水、排煙、殘火與收線
'use strict';

/** 要不要先把水打上樓：有火，或有可燃氣體隨時會燒；單純救人的案件不用 @param {any} B */
const tacStandNeed = (B) => !tacNoFire(B) || !!(B.chem && B.chem.fl);

/** 目前有火的最高樓層（含屋頂）：地下室或低樓層起火後往上燒，也要靠送水口 @param {any} B */
const tacFireTop = (B) => [...B.cells, ...(B.rfCells || [])].reduce((m, x) => (x.h > 0.15 && x.f > m ? x.f : m), B.of);

/** 水源：佔水、送水口、鄰棟防護 @param {any} A */
function tacAiWater(A) {
  const { inc, B, free, take, burning } = A;
  if (!tacHydOK(inc, B) && !B.sq.some((q) => q.tmv && q.tgt === B.hyd.side)) {
    const p = free.find((q) => q.ty === 'pump' && !tacIn(q) && !tacCanSide(B, q, B.hyd.side));
    if (p && tacTruck(inc, B, p, B.hyd.side)) {
      take(p);
      radio(inc, p.cs, '前往' + TAC_SDN[B.hyd.side] + '側' + tacHydN(B) + (B.hyd.draft ? '吸水。' : '佔水。'));
    }
  }
  if (tacStandNeed(B) && B.sp && !B.sp.on && tacFireTop(B) - B.bf >= 2 && !B.sq.some((q) => q.task === 'stand')) {
    const p = free.find((q) => q.ty === 'pump' && !tacIn(q) && !tacCan(B, q, 'stand', -1, 0));
    // 還沒看到火、又只來一組能進去查看的：先查看樓層，不能把人綁在送水口
    const look = burning.length || B.sq.some((q) => q !== p && !q.down && /^(pump|resc|vent)$/.test(q.ty));
    if (p && look && tacOrder(inc, p, 'stand', -1, 0, 1)) {
      take(p);
      radio(inc, p.cs, '前往' + TAC_SDN[B.sp.side] + '側送水口加壓。');
    }
  }
  for (const sd of Object.keys(B.exp)) {
    if (B.exp[sd] < 0.35 || B.expL[sd] || A.spare <= 0 || B.sq.some((q) => q.task === 'cover' && q.cside === sd))
      continue;
    const p =
      free.find((q) => q.vol && !tacIn(q) && !q.line && tacVolPump(B, null, sd)) ||
      free.find((q) => q.ty === 'pump' && !tacIn(q) && !q.line);
    if (p && tacOrder(inc, p, 'cover', -1, 0, 1, sd)) {
      take(p);
      A.spare--;
    }
  }
}

/** 入口都上鎖時先派救助組破壞 @param {any} A */
function tacAiForce(A) {
  const { inc, B, free, take } = A;
  if (B.ents.length && B.ents.every((e) => e.lock) && !B.sq.some((y) => y.task === 'force')) {
    const r =
      free.find((q) => q.ty === 'resc' && !tacIn(q)) ||
      free.find((q) => q.ty !== 'ladder' && q.ty !== 'robot' && !tacIn(q) && !q.line);
    const e = r && B.ents.slice().sort((a, b) => tacWalk(r.side, a.side) - tacWalk(r.side, b.side))[0];
    if (r && e && tacOrder(inc, r, 'force', -1, 0, 1, e.side)) take(r);
  }
}

/** 兩座樓梯：離火點較遠的一座為避難梯，派員關上起火層與上一層避難梯的防火門 @param {any} A */
function tacAiStairDoor(A) {
  const { inc, B, free, take, burning } = A;
  if (B.fd && B.of >= B.bf && !(B.T && B.T.nofire) && (burning.length || B.cells.some((x) => x.s > 0.15))) {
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
}

/** 殘火處理：同層沒有火點了，就翻搜有餘燼的房間 @param {any} A @param {any} q 小組 @returns {boolean} 已下令 */
function tacAiOverhaul(A, q) {
  const { inc, B, burning } = A;
  if (q.ty !== 'ladder' && q.ty !== 'robot' && q.ty !== 'boat') {
    const em = (B.rfCells ? B.cells.concat(B.rfCells) : B.cells)
      .filter(
        (x) =>
          x.emb &&
          x.h < 0.05 &&
          !B.sq.some((y) => y !== q && y.task === 'overhaul' && y.tf === x.f && y.tc === x.c) &&
          // 一般義消走不過去的地方不派，免得一直進去又退回來
          !(q.sk === 'vol' && tacRoute(B, q, x.f, x.c).some((n) => !tacVolClean(tacCel(B, n[0], n[1])))),
      )
      .sort((a, b) => Math.abs(a.f - (q.f < 0 ? B.bf : q.f)) - Math.abs(b.f - (q.f < 0 ? B.bf : q.f)));
    const fireOnFloor = q.f >= 0 && burning.some((x) => x.f === q.f);
    if (
      em.length &&
      !fireOnFloor &&
      (q.ty !== 'pump' || !burning.length || q.task === 'hold') &&
      tacOrder(inc, q, 'overhaul', em[0].f, em[0].c, 1)
    )
      return true;
  }
  return false;
}

/** 一般義消：優先接手 1F～2F 窗外過渡射水降溫（自現場警消幫浦車拉線，不入室），騰出正職內攻 @param {any} A @param {any} q 小組 @returns {boolean} 已下令 */
function tacAiVolTrans(A, q) {
  const { inc, B, burning } = A;
  if (q.sk === 'vol' && !tacIn(q) && !q.line && A.spare > 0 && tacVolPump(B)) {
    const vt = burning.find(
      (x) =>
        x.h > 0.35 &&
        !B.sq.some((y) => y.task === 'trans' && y.lf === x.f && y.lc === x.c) &&
        !tacCan(B, q, 'trans', x.f, x.c),
    );
    if (vt && tacOrder(inc, q, 'trans', vt.f, vt.c, 1)) {
      A.spare--;
      return true;
    }
  }
  return false;
}

/** 還有 B 類原液的幫浦組，沒有倒地 @param {any} q */
const tacHasB = (q) => q.ty === 'pump' && !q.down && foamLeft(foamUnit(q)) > 0;
/** 帶 B 類原液的車要先壓油火：油還在燒就不去搜索，火壓下來受困的人才活得了 @param {any} A @param {any} q */
const tacOilFirst = (A, q) => tacHasB(q) && A.burning.some((x) => wagLiquid(A.B, x) && x.h > 0.15);

/** 泡沫車、機場消防車一到，先用車頂砲塔蓋住燒著的油料，再談穩定、破壞與搜救 @param {any} A */
function tacAiOil(A) {
  const { inc, B, free, take, burning } = A;
  for (const q of free.slice()) {
    if (!tacOilFirst(A, q) || tacIn(q) || q.line || A.spare < 1) continue;
    const t = burning
      .filter(
        (x) =>
          wagLiquid(B, x) &&
          x.h > 0.15 &&
          !B.sq.some((y) => y !== q && y.task === 'sky' && y.lf === x.f && y.lc === x.c) &&
          !B.sq.some((y) => tacIn(y) && y.f === x.f && y.c === x.c),
      )
      .find((x) => !tacCan(B, q, 'sky', x.f, x.c));
    if (!t || !tacOrder(inc, q, 'sky', t.f, t.c, 1)) continue;
    radio(inc, q.cs, '先以車頂砲塔打泡沫，蓋住' + tacNm(B, t.f, t.c) + '的油火。');
    A.spare -= 2;
    take(q);
  }
}

/** 還有已知位置的人困在污染區 @param {any} B */
const tacKnownIn = (B) => B.cells.some((x) => x.vic > 0 && (x.hz || 0) >= 2 && (x.rep || x.srch >= 1));

/** 攻擊：幫浦組、機器人、義消+（自幫浦車拉線） @param {any} A @param {any} q 小組 @returns {boolean} 已下令 */
function tacAiAttack(A, q) {
  const { inc, B, burning, entryOK } = A;
  if (
    (q.ty === 'pump' || q.ty === 'robot' || (q.sk === 'volp' && (tacVolPump(B) || (B.sp && B.sp.on)))) &&
    (A.spare > 0 || q.line) &&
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
    // 油料火留給帶 B 類原液的車；那輛車在忙別的或原液用完，才由其他水線先擋著
    const myB = tacHasB(q),
      oilB = !myB && B.sq.some((y) => tacHasB(y) && !y.tmv && (y.task === 'idle' || y.task === 'attack'));
    const onIt = (x) =>
      B.sq.filter(
        (y) =>
          y !== q && y.task === 'attack' && y.tf === x.f && y.tc === x.c && !(myB && !tacHasB(y) && wagLiquid(B, x)),
      ).length;
    // 化學品還在漏的那一間先壓下來：溫度降了，化災組才進得去止漏
    const lk = B.leak && B.leak.on && B.chemK && tacCbOn(B) ? B.leak : null,
      atLeak = (x) => (lk && x.f === lk.f && x.c === lk.c && !onIt(x) ? 1 : 0);
    const allB = burning
      .filter((x) => q.ty !== 'robot' || x.f < B.F)
      .filter((x) => !(oilB && wagLiquid(B, x)))
      .sort(
        (a, b) =>
          (q.ty === 'robot' ? (b.hz || 0) - (a.hz || 0) : 0) ||
          atLeak(b) - atLeak(a) ||
          onIt(a) - onIt(b) ||
          nearV(a) - nearV(b) ||
          (myB ? (wagLiquid(B, b) ? 1 : 0) - (wagLiquid(B, a) ? 1 : 0) : 0),
      )
      .filter(
        (x) =>
          // 燒得正旺的空間要有第二條線掩護、換瓶時才不會斷；其餘一組就夠
          onIt(x) < (x.h > 0.6 && q.ty !== 'robot' ? 2 : 1),
      );
    // 消防衣進不去的火點（本身或路上是污染區）：機器人不受限
    // 結構快塌或已經塌了的樓層也一樣，只從屋外打
    const noGo = (x) =>
      !!tacCanStruct(B, q, 'attack', x.f) ||
      (q.ty !== 'robot' && (((x.hz || 0) >= 2 && (q.ppe || 'F') === 'F') || !tacGearOK(inc, B, q, x)));
    // 化學防護衣不耐火：穿著它就不進去打火，沒有人要救時換回消防衣
    const suit = q.ty === 'pump' && (q.ppe || 'F') !== 'F';
    if (suit && !tacIn(q) && !q.cont && allB.length && !tacKnownIn(B) && tacPPE(inc, B, q, 'F', 1)) {
      radio(inc, q.cs, '換回消防衣，準備拉水線。');
      return true;
    }
    const ts = allB.filter((x) => !noGo(x));
    // 這種火點先由屋外砲塔／過渡射水壓制，不讓人員暴露在熱區內；挑一個真的射得到、還沒有人在射的
    const extOn = (x) => B.sq.some((y) => (y.task === 'sky' || y.task === 'trans') && y.lf === x.f && y.lc === x.c),
      extCan = (x) => !tacCan(B, q, 'trans', x.f, x.c) || !tacCan(B, q, 'sky', x.f, x.c);
    const extT = (tacIn(q) ? null : allB.find((x) => noGo(x) && !extOn(x) && extCan(x))) || ts[0],
      extHz = !!extT && noGo(extT);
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
        return true;
      }
    }
    // 1F～3F 已全面燃燒或化災火點、室內沒有小組：先以車頂砲塔快速壓制（占兩條水線）
    if (
      q.ty === 'pump' &&
      !tacIn(q) &&
      extT &&
      (extT.h > 0.75 || extHz) &&
      A.spare >= 2 &&
      !B.sq.some((y) => y.task === 'sky' || (tacIn(y) && y.f === extT.f)) &&
      !tacCan(B, q, 'sky', extT.f, extT.c) &&
      tacOrder(inc, q, 'sky', extT.f, extT.c, 1)
    ) {
      radio(inc, q.cs, '火勢猛烈，以車頂砲塔對' + tacNm(B, extT.f, extT.c) + '快速壓制。');
      A.spare -= 2;
      return true;
    }
    if (
      (q.ty === 'pump' || q.sk === 'volp') &&
      !tacIn(q) &&
      extT &&
      (extT.h > 0.5 || extHz) &&
      !tacCan(B, q, 'trans', extT.f, extT.c) &&
      !B.sq.some((y) => y.task === 'trans' && y.lf === extT.f && y.lc === extT.c) &&
      tacOrder(inc, q, 'trans', extT.f, extT.c, 1)
    ) {
      A.spare--;
      return true;
    }
    // 污染區裡、屋外又射不到的火點，現場也沒有能用的機器人：設好除污站後，消防衣能耐熱的幫浦組輪流持水線短時間強攻，出來除污
    const push =
      q.ty === 'pump' && !suit && B.st.decon && q.hp > 0.8 && !B.sq.some((y) => y.ty === 'robot' && !y.down)
        ? allB.filter((x) => noGo(x) && !onIt(x) && !extOn(x) && !extCan(x))
        : [];
    let ok = false;
    for (const t of suit ? [] : ts.concat(push)) {
      q.hzPush = push.includes(t) ? 1 : 0;
      if (tacOrder(inc, q, 'attack', t.f, t.c, 1)) {
        ok = true;
        break;
      }
    }
    if (ok && q.hzPush) radio(inc, q.cs, '屋外射不到，帶水線短時間進' + tacNm(B, q.tf, q.tc) + '壓制，出來就去除污。');
    if (ok) {
      if (!q.line) A.spare--;
      return true;
    }
  }
  return false;
}

/**
 * 火舌已經竄出窗外、正在烤上一層：起火空間有人在打之後，再派一組帶水線到上一層守住，火一進來就打掉
 * @param {any} A @param {any} q 小組 @returns {boolean} 已下令
 */
function tacAiAbove(A, q) {
  const { inc, B, burning } = A;
  if (B.out || q.ty !== 'pump' || !(A.spare > 0 || q.line) || !(A.entryOK || tacIn(q))) return false;
  const has = (f, c) =>
    B.sq.some((y) => y !== q && (y.task === 'attack' || y.task === 'hold') && y.tf === f && y.tc === c);
  for (const x of burning) {
    const f = x.f + 1;
    if (x.h < 0.5 || !x.v || x.f < B.bf || f >= B.F || !B.L.N[x.c].win) continue;
    const up = tacCel(B, f, x.c);
    if (up.h > 0.05 || !(up.fu > 0) || !((up.ae || 0) > 0.05) || !has(x.f, x.c) || has(f, x.c)) continue;
    // 已經守在這扇窗口的小組留在原地，不重複下令
    if (q.line && q.f === f && q.c === x.c) {
      q.task = 'hold';
      q.tf = f;
      q.tc = x.c;
      return true;
    }
    if (!tacGearOK(inc, B, q, up) || !tacOrder(inc, q, 'attack', f, x.c, 1)) continue;
    if (tacSayGap(B, 'above' + q.u + '_' + f + '_' + x.c, 60))
      radio(inc, q.cs, '帶水線到' + tacNm(B, f, x.c) + '守住窗口，不讓火沿外牆往上燒。');
    if (!q.line) A.spare--;
    return true;
  }
  return false;
}

/** 水霧排煙：守線組所在空間濃煙仍重，又有窗可開 @param {any} A @param {any} q 小組 @returns {boolean} 已下令 */
function tacAiHydro(A, q) {
  const { inc, B } = A;
  return (
    q.task === 'hold' &&
    q.line &&
    tacIn(q) &&
    tacCel(B, q.f, q.c).s > 0.5 &&
    !tacCan(B, q, 'hydro', q.f, q.c) &&
    tacOrder(inc, q, 'hydro', q.f, q.c, 1)
  );
}

/** 門控：水線不夠打所有火點時，派非幫浦組到火點旁的走廊把門關上控住 @param {any} A @param {any} q 小組 @returns {boolean} 已下令 */
function tacAiDoorCtrl(A, q) {
  const { inc, B, burning } = A;
  if ((q.ty === 'resc' || q.ty === 'vent') && A.spare <= 0 && burning.length > B.sq.filter((y) => y.line).length + 1) {
    const fl = burning[0].f;
    B.confF = B.confF || {};
    if (!B.confF[fl]) {
      const hn = B.L.N.find(
        (n) => n.ty === 'hall' && n.nb.some((o) => tacCel(B, fl, o).h > 0.1) && tacCel(B, fl, n.c).h < 0.1,
      );
      if (hn && tacOrder(inc, q, 'dctrl', fl, hn.c, 1)) {
        B.confF[fl] = 1;
        return true;
      }
    }
  }
  return false;
}

/** 排煙：配合射水破窗、正壓排煙；沒有火的空間負壓排煙 @param {any} A @param {any} q 小組 @returns {boolean} 已下令 */
function tacAiVent(A, q) {
  const { inc, B } = A;
  if (q.ty === 'vent') {
    const atk = B.sq.find(
      (y) => y.task === 'attack' && y.line && y.f === y.tf && y.c === y.tc && tacIn(y) && y.f >= B.bf,
    );
    if (atk && B.L.N[atk.c].wins && !tacCel(B, atk.f, atk.c).v && tacOrder(inc, q, 'vent', atk.f, atk.c, 1))
      return true;
    if (atk && !B.ppv && !tacIn(q) && tacOrder(inc, q, 'ppv', -1, 0, 1)) return true;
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
    if (!atk && sm && tacOrder(inc, q, 'npv', sm.f, sm.c, 1)) return true;
  }
  return false;
}

/** 收回沒在用的水線：火勢撲滅後收拾現場；出水口都被地上的水線佔住時，放了 30 秒以上沒人接手的先收 @param {any} A @param {any} q 小組 @returns {boolean} 已下令 */
function tacAiReel(A, q) {
  const { inc, B, burning } = A;
  if (q.ty !== 'ladder' && q.ty !== 'robot' && q.ty !== 'boat' && q.ty !== 'ems' && !q.line) {
    // 路線經過超過本組防護等級的化學品區域就不收（避免沒換裝走進污染區、又得去除污）
    const ppe = B.chem ? tacPPEx(q, 'reel') : 9;
    const live = (B.dl || []).filter(
      (d) =>
        d.live &&
        !tacDlBusy(B, q, d) &&
        !(B.chem && tacRoute(B, q, d.f, d.c).some((x) => (tacCel(B, x[0], x[1]).hz || 0) > ppe)) &&
        tacGearOK(inc, B, q, tacCel(B, d.f, d.c)) &&
        // 一般義消只能走乾淨的空間：路上有煙熱或瓦礫就不派，免得一直進去又退回來
        !(q.sk === 'vol' && tacRoute(B, q, d.f, d.c).some((x) => !tacVolClean(tacCel(B, x[0], x[1])))),
    );
    if (
      live.length &&
      (!burning.length || (A.spare - live.length <= 0 && live.some((d) => S.t - d.t > 30))) &&
      !B.sq.some((y) => y.task === 'reel' && y.rl && y.rl.ph < 2) &&
      tacOrder(inc, q, 'reel', -1, 0, 1)
    )
      return true;
  }
  return false;
}
