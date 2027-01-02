// 戰術小組室內作業：搜索與帶出受困者、RIT 救援隊員
'use strict';

/** 改成往屋外走的任務（撤出、搬運） */
function tacInGoOut(q, task) {
  q.task = task;
  q.tf = -1;
  q.tc = 0;
}

/** 帶著受困者往外走：能自己走的徒步引導，其餘搬運（q.carry 等由呼叫端先填） */
function tacInCarryOut(q, amb, mask) {
  q.escort = amb ? 1 : 0;
  q.buddyMask = mask ? 1 : 0;
  q._escSay = 0;
  q._bmSay = 0;
  q._escHotW = 0;
  q.escWait = 0;
  tacInGoOut(q, 'carry');
}

/** 這一格每次推進多少搜索進度：車種、瓦礫、房型、濃煙、人數 */
function tacInSearchRate(inc, B, q, cl, dt, cmd) {
  const rW = q.ty === 'resc' ? hqGearStats().rescue.workMult : 1;
  return (
    (dt /
      (q.ty === 'resc' ? 5 : 8) /
      (cl.rub ? (q.usar ? 1.2 : q.ty === 'resc' ? 2.5 : 4) * ((cl.shore ? 0.7 : 1) / tacExcRate(inc, cl)) : 1) /
      (q.usar ? 1.3 : 1) /
      (TAC_RK[tacK(B, q.f, q.c)] || { sr: 1 }).sr /
      (1 + cl.s * (tacTIC(q) ? 0.6 : 1.5)) /
      tacLowPost(cl)) *
    (q.n / 3) *
    cmd *
    (q.vcfg ? q.vcfg.srchMult : 1) *
    tacHistQuietM(inc) *
    rW
  );
}

/** 初期搜索進度；搜完可能發現桶裝瓦斯 */
function tacInSearchPrim(inc, B, q, cl, rate) {
  // 沒有煙的房間開門看一圈、喊一聲就好（約 25 秒），不用摸牆搜
  cl.srch = Math.min(1, cl.srch + (rate / 0.6) * (cl.s < 0.05 && !cl.rub ? 1.8 : 1));
  if (cl.srch >= 1) {
    if (!cl.sl) tacPrim(B, cl, 0);
    if (B.gas !== undefined && !B.gasK && !B.gasX && !B.gasOut && q.f === B.gasF && q.c === B.gas) {
      B.gasK = 1;
      radio(
        inc,
        q.cs,
        '搜索時在' + tacNm(B, B.gasF, B.gas) + '發現桶裝瓦斯！高溫下有爆炸風險，建議降溫後執行「搬離瓦斯桶」。',
      );
      tacEvt(inc, B, 'warn', '發現桶裝瓦斯（' + tacNm(B, B.gasF, B.gas) + '）');
    }
  }
}

/** 次級搜索進度；搜完可能找到初搜遺漏的人 */
function tacInSearchSec(inc, B, q, cl, rate) {
  cl.s2 = Math.min(1, cl.s2 + rate / 1.4);
  if (cl.s2 >= 1) {
    cl.sl = 2;
    cl.srch = 1;
    if (cl.hid && cl.rub && !cl.loc && B.sq.some((y) => (y.ty === 'resc' || y.usar) && y.task !== 'rit' && !y.down)) {
      if (!cl.hidW) {
        cl.hidW = 1;
        radio(
          inc,
          q.cs,
          tacNm(B, q.f, q.c) + '瓦礫深處目視、呼叫都找不到人，建議以生命探測（搜救犬、音響生命探測器）確認。',
        );
      }
    } else if (cl.hid) {
      radio(
        inc,
        q.cs,
        tacNm(B, q.f, q.c) +
          (cl.rub ? '以敲擊呼叫法在瓦礫中' : '次級搜索') +
          '發現初搜遺漏的受困者 ' +
          cl.hid +
          ' 名！',
      );
      cl.vic += cl.hid;
      cl.hid = 0;
    }
  }
}

/** 本組氣量夠不夠把人帶到安全處；不夠回傳 true */
function tacInSearchAirLow(B, q, cl, isAmb) {
  const fw = tacFwdOK(B) && q.f > B.fwd.f && (B.fwd.stock > 0 || (B.airS || 0) >= (q.n || 1));
  const sf = q.mkF >= 0 && q.mkF < q.f ? q.mkF : null;
  let need,
    needScba = !!q.mk;
  if (isAmb) {
    const ep = tacEscortExitPath(B, q);
    if (ep.length) {
      let airS = 0;
      for (const p of ep) {
        if (p[0] < 0) continue;
        const y = tacCel(B, p[0], p[1]);
        const smk = tacEscortSmoky(y);
        if (smk) needScba = true;
        airS += smk ? 2.4 * 2.0 : needScba ? 2.0 * 1.05 : 0;
      }
      need = airS / TAC_AIR + 0.04;
    } else need = 0.18;
  } else {
    const xp = fw
      ? tacPath(B, q.f, q.c, B.fwd.f, tacNearStair(B, B.fwd.f, 0))
      : sf !== null
        ? tacPath(B, q.f, q.c, sf, tacNearStair(B, sf, 0))
        : tacPath(B, q.f, q.c, -1, 0);
    if (xp.some((p) => p[0] >= 0 && !tacSafe(tacCel(B, p[0], p[1])))) needScba = true;
    need = (xp.length * 2.6 * 1.3 * ((cl.bedv || 0) > 0 ? (tacBedSlow(q) / 1.5) * 1.45 : 1.3)) / TAC_AIR + 0.05;
  }
  return needScba && q.air < need;
}

/** 氣量不足：回報位置後撤出，由後續小組接手 */
function tacInSearchAirOut(inc, B, q, cl, isAmb) {
  q.prev = null;
  tacInGoOut(q, 'exit');
  radio(
    inc,
    q.cs,
    tacNm(B, q.f, q.c) +
      (q.fch ? '有' : '發現') +
      '受困者 ' +
      cl.vic +
      ' 名，本組氣量不足以' +
      (isAmb ? '引導撤出' : '搬運') +
      '，回報位置撤出，請後續小組接手。',
  );
}

/** 受困者被壓住或夾住：回報需要的作業（每格一次） */
function tacInSearchPin(inc, B, q, cl) {
  if (!(cl.pin > 0 && !tacPinFree(cl) && !cl.pinW)) return;
  cl.pinW = 1;
  radio(
    inc,
    q.cs,
    tacNm(B, q.f, q.c) +
      (cl.rub
        ? '受困者被倒塌結構壓住，需要支撐後頂升。'
        : cl.ledge
          ? '受困者懸在窗外，室內搆不到，要由上方繩索或雲梯接下來。'
          : inc.k === 'kidcar'
            ? '孩子被鎖在車裡，要破窗或開鎖才能抱出來。'
            : '受困者被夾住，需要穩固後破壞救援。'),
  );
}

/** 找到人：決定搬運或引導，帶離現場 */
function tacInSearchTake(inc, B, q, cl) {
  const lb = (cl.lbv || 0) > 0,
    bed = lb || (cl.bedv || 0) > 0;
  const amb = !bed && tacVicAmbulatory(cl);
  const take = bed ? 1 : Math.min(tacPinFree(cl), q.n >= 4 ? 2 : 1);
  q.pk = tacVicTake(cl, take, !amb);
  cl.vic -= take;
  if (lb) {
    cl.lbv--;
    if (q.n < 4)
      radio(
        inc,
        q.cs,
        '脫困傷患要上' +
          (B._bedSlowMult && B._bedSlowMult < 1 ? '抽吸式固定擔架' : '長背板、頸圈固定') +
          '，4 人以上抬比較穩，本組只有 ' +
          q.n +
          ' 人，搬運會較慢。',
      );
  } else if (bed) {
    cl.bedv--;
    if (q.n < 4 && tacCarryWho(B, q, 0).crib)
      radio(inc, q.cs, '新生兒要連同嬰兒床與維生設備一起移動，本組只有 ' + q.n + ' 人，搬運會很慢。');
    else if (q.n < 4) radio(inc, q.cs, '臥床病患要 4 人以上抬，本組只有 ' + q.n + ' 人，搬運會很慢。');
  }
  q.cbed = bed ? 1 : 0;
  q.carry = take;
  q.cvh = cl.vh;
  q.cvc = cl.vcz || 0;
  tacInCarryOut(q, amb, amb && tacCanBuddyMask(q) && tacEscortSmoky(cl));
  const who = amb ? '可行動民眾 ' : '受困者 ',
    odd = tacWhoTag(tacCarryWho(B, q, 0)),
    tag = odd ? '（' + odd + '）' : tacWhyTxt(cl);
  const how = amb
    ? '徒步引導撤出' + (q.buddyMask ? '（已配戴共生面罩）' : tacNoFire(B) ? '' : '（優先走無煙路線）')
    : '搬運撤出';
  const vb = q.fch ? '接到' : '發現';
  q.fch = 0;
  radio(inc, q.cs, tacNm(B, q.f, q.c) + vb + who + take + ' 名' + tag + '，' + how + '。');
  q.sayT = 0;
  tacSay(q, amb ? (q.buddyMask ? 'buddy' : tacNoFire(B) || cl.s < 0.08 ? 'escortClean' : 'escort') : 'found', B);
  tacEvt(inc, B, 'victim', tacNm(B, q.f, q.c) + vb + who + take + ' 名（' + q.cs + '）');
}

/** 本格搜完：找同層下一間，沒有就往下一層 */
function tacInSearchNext(inc, B, q, k) {
  // 救護組不在火場裡逐間找人：這一處沒有人要搬了就撤出待命
  if (q.ty === 'ems' && !B.out && !tacNoFire(B)) {
    tacInGoOut(q, 'exit');
    return;
  }
  // 已經結案：不再換間、換樓層，收拾出來
  if (B.done && !q.pc) {
    tacInGoOut(q, 'exit');
    return;
  }
  const lv = k === 'search' ? 1 : 2;
  const best = tacNear(
    B,
    q.f,
    q.c,
    (x) =>
      (x.ty === 'room' || (lv === 2 && ((B.L.N[x.c] && B.L.N[x.c].trk) || x.hid > 0))) &&
      x.sl < lv &&
      x.h < tacHotLim(q) &&
      !tacPsAt(B, x.c) &&
      (!B.water || tacWCanLand(B, x.c)) && // 不會為了找人走進深水
      (q.sk !== 'vol' || tacVolClean(x)) &&
      !B.sq.some((y) => y !== q && y.task === k && y.tf === q.f && y.tc === x.c),
  );
  if (best !== null) q.tc = best;
  else if (!tacNextFloor(inc, B, q, k)) {
    q.task = 'idle';
    // 同一層還有別組在搜就由最後一組回報
    if (q.pc || !B.sq.some((y) => y !== q && y.task === k && y.tf === q.f))
      tacFlrSay(inc, B, q, k, k === 'search' ? '初期搜索完成。' : '次級搜索完成，本層確認淨空。');
  }
}

/** 搬運傷者：不搜索，直接帶走看得到的人；已經被別組帶走就原地待命 */
function tacInFetch(inc, B, q, cl) {
  if (tacPinFree(cl) <= 0) {
    tacInSearchPin(inc, B, q, cl);
    q.fch = 0;
    q.task = 'idle';
    if (!(cl.vic > 0)) radio(inc, q.cs, tacNm(B, q.f, q.c) + '的受困者已經被帶走，原地待命。');
    return;
  }
  const isAmb = tacVicAmbulatory(cl);
  if (tacInSearchAirLow(B, q, cl, isAmb)) tacInSearchAirOut(inc, B, q, cl, isAmb);
  else if (!tacEmsMateSplit(inc, B, q, cl)) tacInSearchTake(inc, B, q, cl);
}

/** 初期搜索（search）與次級搜索（search2） */
function tacInSearch(inc, B, q, cl, dt, _eff, cmd, k) {
  if (k === 'search' && q.fch) {
    tacInFetch(inc, B, q, cl);
    return;
  }
  const r0 = tacInSearchRate(inc, B, q, cl, dt, cmd),
    done = k === 'search' ? cl.srch >= 1 : cl.sl >= 2,
    // 初搜、複搜同一間一起算：人多也是擠在同一個空間
    rate = done ? r0 : r0 * tacTeamF(inc, B, q, 'search', tacTeamKey('search', q.f, q.c), r0 / dt, dt);
  if (!cl.vic && rng() < dt * 0.15)
    tacSay(q, !tacTIC(q) && cl.s > 0.7 ? 'smoke' : k === 'search2' ? 'search2' : 'search', B);
  if (k === 'search' && cl.srch < 1) {
    tacInSearchPrim(inc, B, q, cl, rate);
    return;
  }
  // 已由他人（如警方逐室清場、通報）確認過但尚未標記初搜的空間：到場即完成初搜，避免小組原地重複指派同一空間
  if (k === 'search' && !cl.sl) tacPrim(B, cl, 0);
  if (k === 'search2' && cl.sl < 2) {
    tacInSearchSec(inc, B, q, cl, rate);
    return;
  }
  if (cl.vic > 0) {
    const isAmb = tacVicAmbulatory(cl);
    if (tacInSearchAirLow(B, q, cl, isAmb)) {
      tacInSearchAirOut(inc, B, q, cl, isAmb);
      return;
    }
  }
  tacInSearchPin(inc, B, q, cl);
  if (tacPinFree(cl) > 0 && tacEmsMateSplit(inc, B, q, cl)) return;
  if (tacPinFree(cl) > 0) tacInSearchTake(inc, B, q, cl);
  else tacInSearchNext(inc, B, q, k);
}

/** RIT 找到倒下的隊員：接氣、協同撤出 */
function tacInRitGo(inc, B, q, _cl, dt) {
  const dn = B.sq.find((x) => x.u === q.resc);
  if (!dn || !dn.down || dn.gone) {
    tacInGoOut(q, 'rit');
    return;
  }
  if (dn.f !== q.f || dn.c !== q.c) {
    q.tf = dn.f;
    q.tc = dn.c;
    return;
  }
  const ritSpd = (q.vcfg ? q.vcfg.ritSpd || 1 : 1) * hqGearStats().fire.ritDragMult,
    ritAir = q.vcfg ? q.vcfg.ritAir || 0.7 : 0.7,
    ritHp = q.vcfg ? q.vcfg.ritHp || 0.5 : 0.5;
  if (tacTeamWk(inc, B, q, 'ritgo', 'ritgo:' + dn.u, dt, 4 / ritSpd, dt, { keep: true })) {
    dn.down = 0;
    dn.hp = Math.max(dn.hp, ritHp);
    dn.air = Math.max(dn.air, ritAir);
    dn.low = 1;
    B.mayday = Math.max(0, B.mayday - 1);
    tacFxSaved(B, q, dn);
    tacInGoOut(dn, 'exit');
    dn.prev = null;
    tacInGoOut(q, 'exit');
    q.prev = { task: 'rit', tf: -1, tc: 0 };
    radio(
      inc,
      q.cs,
      'RIT 已接觸 ' +
        dn.cs +
        '，' +
        (ritSpd > 1.2 ? '以高壓快充管快速接氣並拉起混紡衣拖拉帶，迅速協同撤出。' : '更換備用氣瓶，協同撤出。'),
    );
  }
}
