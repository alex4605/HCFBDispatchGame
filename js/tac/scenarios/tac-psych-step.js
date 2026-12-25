// 精神急症場景的每幀推演（資料與輔助判斷在 tac-psych.js）
'use strict';

function tacPsychStep(inc, B, dt) {
  const P = B.psych;
  if (!P) return;
  // 當事人送醫之後，旁人還要走完離開的路
  tacCrowdStep(inc, B, dt);
  if (P.transported) return;
  // 警方到場時，巡邏警網與隨警同步之公衛人員抵達現場
  if (!P.polArrived && P.prof.polMode !== 'none' && inc.pol >= POL_ST.here) tacPsychArrivePolHealth(inc, B);
  const pat = P.pat;
  // 現場已無可用救護組：自動向指揮中心請求增派救護車
  if (!B.sq.some((q) => q.ty === 'ems' && !q.down)) {
    P.noEmsT = (P.noEmsT || 0) + dt;
    if (P.noEmsT > 15 && !(P.reqAmbT > S.t) && !inc.train) {
      P.reqAmbT = S.t + 90;
      radio(inc, '現場回報', '現場已無救護人員，當事人需評估與送醫，請求指揮中心增派救護車！');
      tacReinf(inc, B, 'amb');
    }
  } else P.noEmsT = 0;

  tacPsychMateStep(inc, B, dt);
  // 若正處於 RTF 暴力昇階階段，交由 tacRtfStep 運行警方制伏；這裡只同步視覺座標
  if (P.phase === 'rtf') {
    if (B.rtf && B.rtf.threats && B.rtf.threats[0]) {
      const t = B.rtf.threats[0];
      const syncObj = P.rtfTarget === 'perp' && tacPsychPerp(P) ? tacPsychPerp(P) : pat;
      syncObj.f = t.f;
      syncObj.c = t.c;
      if (t.vgx !== undefined) {
        syncObj.vgx = t.vgx;
        syncObj.vgy = t.vgy;
      }
    }
    return;
  }
  // 自傷後：出血等待止血，拖越久評鑑越差
  if (P.phase === 'injured' && !P.bleedCtl) {
    P.injT = (P.injT || 0) + dt;
    if (P.injT > 90 && !P.injLate) {
      P.injLate = 1;
      repLose(2, '自傷患者未及時止血', inc);
      radio(inc, '現場警告', '自傷患者出血超過 90 秒未止血，意識逐漸模糊（評鑑 -2）！請盡快派救護組止血急救！');
    }
  }
  if (P.phase === 'injured' && !pat.carried) {
    pat.ang = pat.ang || 0;
    return;
  }

  // 患者已被約束並隨救護搬運／自願步出撤出中（身旁的友善家屬與 CIT 員警同步隨行陪同就醫）
  if (pat.state === 'restrained' || pat.state === 'walking' || pat.carried) {
    tacPsychStepCarry(B, P, dt);
    return;
  }

  tacPsychMateOpen(inc, B);
  if (P.phase === 'active' && !P.unresponsive && tacPsychStepMood(inc, B, P, dt)) return;
  if (P.phase === 'active') tacPsychStepDrift(inc, B, P, dt);
  // 牽制中的員警跟著家屬／施暴方移動
  for (const p of P.pol) {
    if (p.holdFam == null) continue;
    const f = P.fams.find((x) => x.id === p.holdFam);
    if (!f || (f.type === 'perpetrator' && P.perpCuffed)) {
      p.holdFam = null;
      continue;
    }
    if (p.f !== f.f || p.c !== f.c) {
      p.f = f.f;
      p.c = f.c;
      p.ox = (f.ox || 0) + 0.2;
      p.oy = (f.oy || 0) + 0.12;
    }
  }

  tacPsychStepPat(B, P, dt);
  tacPsychStepFams(B, P, dt);
  tacPsychStepPol(B, P, dt);
  if (P.health) tacPsychStepHealth(B, P, dt);
}

// 擔架搬運或自願步出途中：陪同的家屬與員警跟在當事人身旁
function tacPsychStepCarry(B, P, dt) {
  const pat = P.pat;

  const escQ = B.sq.find((q) => q.psychCarry || (q.task === 'guide' && q.psychTgt && q.psychTgt.kind === 'pat'));
  if (escQ && escQ.f >= 0) {
    pat.carried = 1;
    const qp = tacPsychCellPt(B, escQ.f, escQ.c);
    pat.f = escQ.f;
    pat.c = escQ.c;
    pat.vgx += (qp[0] + 0.18 - pat.vgx) * Math.min(1, dt * 6);
    pat.vgy += (qp[1] + 0.14 - pat.vgy) * Math.min(1, dt * 6);
    tacPsychWalkAlong(P, P.fams, -0.22, -0.12, 0.16, TAC_PSYCH_FAM_META.soothe.walkLines, dt);
    tacPsychWalkAlong(P, P.pol, 0.24, 0.12, 0.18, TAC_PSYCH_POL_META.deesc.walkLines, dt);
  }
  if (pat.speechT > 0) pat.speechT = Math.max(0, pat.speechT - dt);
  if (P.health && P.health.speechT > 0) P.health.speechT = Math.max(0, P.health.speechT - dt);
}

// 陪同者跟在當事人旁邊走並偶爾說話；ox＋第幾人×gap 為左右位置，oy 為前後位置
function tacPsychWalkAlong(P, list, ox, gap, oy, wl, dt) {
  const pat = P.pat,
    k = Math.min(1, dt * 6);
  let i = 0;
  for (const f of list) {
    if (f.speechT > 0) f.speechT = Math.max(0, f.speechT - dt);
    if (!f.accompanying || f.boarded) continue;
    f.f = pat.f;
    f.c = pat.c;
    f.vgx += (pat.vgx + ox + i * gap - f.vgx) * k;
    f.vgy += (pat.vgy + oy - f.vgy) * k;
    i++;
    f.ang = Math.atan2(pat.vgy - f.vgy, pat.vgx - f.vgx);
    f.sayCd -= dt;
    if (f.sayCd <= 0) {
      f.sayCd = 5.5 + rng() * 3;
      f.speech = wl[Math.floor(rng() * wl.length)];
      f.speechT = 3.2;
    }
  }
}

// 情緒、暴力傾向與認知的變化；回傳 true＝已爆發轉場，這一幀不再往下推
function tacPsychStepMood(inc, B, P, dt) {
  const pat = P.pat;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const trM = P.isTrain7 ? 0.65 : 1;
  const sqHere = B.sq.filter(
    (q) =>
      tacIn(q) && !q.down && q.f === pat.f && (q.c === pat.c || (P.doorLocked && P.lockAdj && P.lockAdj.includes(q.c))),
  );
  const sqInRoom = B.sq.filter((q) => tacIn(q) && !q.down && q.f === pat.f && q.c === pat.c);
  let [dEmo, dViol] = tacPsychMoodDelta(B, P, sqInRoom, trM);
  // 正在進行言語降階（含隔門勸導）時，阻斷大部分自然惡化
  const activeDeesc = sqHere.some((q) => q.task === 'deesc');
  if (activeDeesc && dEmo > 0) dEmo *= 0.3;
  if (activeDeesc && dViol > 0) dViol *= 0.25;

  P.emo = clamp(P.emo + dEmo * dt, 5, 100);
  const maxViol = P.dvMode && P.perpCuffed ? 35 : P.prof.polMode === 'none' ? 38 : 100;
  P.viol = clamp(P.viol + dViol * dt, 0, maxViol);
  // 認知功能受極端情緒微幅波動
  const targetCog = clamp(P.cog0 - (P.emo > 75 ? (P.emo - 75) * 0.35 : 0) + (P.emo < 40 ? 4 : 0), 10, 95);
  P.cog += (targetCog - P.cog) * Math.min(1, dt * 0.25);

  pat.state = P.emo <= 42 ? 'calm' : 'agitated';

  if (P.viol >= 82 && S.t - P.lastWarnT > 16) tacPsychViolWarn(inc, P);
  return tacPsychStepDanger(inc, B, P, { inRoom: sqInRoom.length, activeDeesc }, dt);
}

// 現場的人與狀況每秒讓情緒、暴力傾向上升或下降多少
function tacPsychMoodDelta(B, P, sqInRoom, trM) {
  const pat = P.pat;
  let dEmo = 0,
    dViol = 0;
  for (const f of P.fams) {
    if (f.type === 'perpetrator' && P.perpCuffed) continue;
    const rel = tacPsychSameOrAdj(B, f, pat);
    if (f.type === 'perpetrator') {
      if (rel > 0) {
        if (f.heldBy != null) {
          dEmo += 0.12;
          dViol -= 0.35;
        } else {
          const w = (rel === 2 ? 1.25 : 0.68) * trM;
          dEmo += 1.05 * w;
          dViol += 1.2 * w;
        }
      } else if (f.heldBy != null) {
        dViol -= 0.55;
      }
    } else if (f.type === 'hostile' && rel > 0) {
      const w = (rel === 2 ? 1 : 0.45) * trM * (f.heldBy != null ? 0.35 : 1);
      dEmo += 0.92 * w;
      dViol += 0.82 * w;
    } else if (f.type === 'agitate' && rel > 0) {
      const w = (rel === 2 ? 1 : 0.4) * trM * (f.heldBy != null ? 0.15 : 1);
      dEmo += 0.68 * w;
      dViol += 0.5 * w;
    } else if (f.type === 'soothe' && rel === 2) {
      dEmo -= 0.58;
      dViol -= 0.34;
    }
  }

  for (const p of P.pol) {
    const rel = tacPsychSameOrAdj(B, p, pat);
    if (p.behavior === 'escalate' && rel > 0) {
      const w = (rel === 2 ? 1 : 0.45) * trM;
      dEmo += 0.85 * w;
      dViol += 0.9 * w;
    } else if (p.behavior === 'deesc' && rel > 0) {
      const w = rel === 2 ? 1 : 0.5;
      dEmo -= 0.52 * w;
      dViol -= 0.38 * w;
    }
  }

  // 協同專業人員（衛生局／自殺防治／校護輔導師）在同層協助緩解
  if (P.health && P.health.f === pat.f && !P.doorLocked) {
    dEmo -= 0.34;
    dViol -= 0.2;
  }

  // 家暴案件：施暴方已上銬或安全隔離時，現場暴力風險自然大幅消退
  if (P.dvMode && tacPsychPerpSafe(B, P)) {
    dViol -= 0.7;
  }

  // 圍觀的旁人：看得到當事人才有影響
  if (P.crowd) dEmo += tacCrowdEmo(B);

  // 過度圍逼懲罰：患者同室若超過 2 組人員且無正在降階，易造成壓迫
  if (!P.doorLocked && sqInRoom.length >= 2 && !sqInRoom.some((q) => q.task === 'deesc')) {
    dEmo += 0.48 * trM;
    dViol += 0.4 * trM;
  }

  // 情緒溫度高時自然連動推升暴力傾向；情緒低時緩慢緩和暴力傾向
  if (!P.dvMode) {
    if (P.emo >= 82) dViol += 0.62 * trM;
    else if (P.emo >= 70) dViol += 0.25 * trM;
    else if (P.emo <= 42) dViol -= 0.55;
  } else if (P.perpCuffed) {
    dViol -= 0.8;
  }

  // 只剩一個救護員陪著激動的當事人
  if (P.emo >= 70 && sqInRoom.some((q) => tacPsychAlone(B, q))) dViol += PSY_ALONE_V;

  return [dEmo, dViol];
}

// 暴力傾向過高的無線電預警
function tacPsychViolWarn(inc, P) {
  P.lastWarnT = S.t;
  radio(
    inc,
    '現場警告',
    P.dvMode
      ? '施暴方情緒與暴力風險已升至 ' +
          Math.round(P.viol) +
          '！請立即以右欄「👮 牽制」或「引導移動」請警方隔離施暴方，否則即將爆發攻擊！'
      : '當事人暴力傾向已升至 ' +
          Math.round(P.viol) +
          '！請立即以「引導移動」隔離敵意／激化家屬與昇階員警，並進行「言語降階」，否則警方將接手強制上銬！',
  );
}

// 衝動自傷與暴力失控；回傳 true＝已爆發
function tacPsychStepDanger(inc, B, P, here, dt) {
  const pat = P.pat;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const bad = (TAC_PSYCH_SCN[P.scn] || {}).bad || 'attack';
  // 衝動風險：自傷／本人來電／校園危機在情緒極高、被圍逼、員警刺激或安撫者被帶走時累積
  if (!P.isTrain7 && !P.dvMode && (bad === 'impulse' || (bad === 'both' && P.selfHarm))) {
    const escNear = P.pol.some((p) => p.behavior === 'escalate' && tacPsychSameOrAdj(B, p, pat) > 0);
    let dImp =
      P.emo >= 85
        ? 1.5 * (1 + (here.inRoom >= 2 ? 0.7 : 0) + (escNear ? 0.6 : 0) + (P.sootheMoved ? 0.5 : 0))
        : P.emo >= 76
          ? 0.45 * (escNear || here.inRoom >= 2 ? 2 : 1)
          : 0;
    if (here.activeDeesc) dImp = -5;
    else if (P.emo < 70) dImp -= 2.4;
    P.imp = clamp((P.imp || 0) + dImp * dt, 0, 100);
    if (P.imp >= 60 && !P.impWarn) {
      P.impWarn = 1;
      radio(
        inc,
        '現場警告',
        '當事人情緒崩潰、出現' +
          (tacPsychHigh(B, pat) ? '往窗邊／欄杆移動' : '拿起利器比劃自己') +
          '的衝動徵兆（衝動風險 ' +
          Math.round(P.imp) +
          '）！請立即派救護組「言語降階」、減少同室人員並讓安撫者留在身旁！',
      );
      tacEvt(inc, B, 'warn', '當事人出現衝動自傷徵兆');
    }
    if (P.imp < 35) P.impWarn = 0;
    if (P.imp >= 100) {
      tacPsychImpulse(inc, B);
      return true;
    }
  }
  if (P.viol >= 96) {
    P.outbreakGrace -= dt;
    if (P.outbreakGrace <= 0) {
      if (bad === 'impulse' && !P.isTrain7 && !P.dvMode) {
        tacPsychImpulse(inc, B);
        return true;
      }
      const w = tacPsychWpn(P);
      if (P.dvMode && !P.perpCuffed) {
        tacPsychEscalateRTF(
          inc,
          B,
          w.ico +
            ' 施暴方徹底失控，' +
            (P.wpn === 'fists' ? '猛衝推打現場人員' : '抓起' + w.nm + '攻擊受害方與救護人員'),
        );
        return true;
      }
      tacPsychEscalateRTF(
        inc,
        B,
        w.ico + ' 患者暴力傾向失控，' + (P.wpn === 'fists' ? '揮拳推撞現場人員' : '抓起' + w.nm + '攻擊現場人員'),
      );
      return true;
    }
  }
  return false;
}

// 激化家屬與未受牽制的施暴方，被口頭帶開後會再靠回當事人身邊
function tacPsychStepDrift(inc, B, P, dt) {
  const pat = P.pat;
  for (const f of P.fams) {
    if (f.type === 'perpetrator' && P.perpCuffed) {
      f.driftT = 0;
      continue;
    }
    if ((f.type !== 'agitate' && f.type !== 'perpetrator') || f.heldBy != null) {
      f.driftT = 0;
      continue;
    }
    if (tacPsychSameOrAdj(B, f, pat) > 0) {
      f.driftT = 0;
      continue;
    }
    f.driftT += dt;
    if (f.driftT < f.driftAt) continue;
    f.driftT = 0;
    f.driftAt = f.type === 'perpetrator' ? 18 + rng() * 10 : 24 + rng() * 14;
    const nb = ((B.L.N[pat.c] && B.L.N[pat.c].nb) || []).filter((c) => {
      const n = B.L.N[c];
      return n && n.ty !== 'stair';
    });
    const back = P.doorLocked
      ? P.lockAdj && P.lockAdj[0] !== undefined
        ? P.lockAdj[0]
        : pat.c
      : nb.length && rng() < 0.6
        ? nb[Math.floor(rng() * nb.length)]
        : pat.c;
    f.f = pat.f;
    f.c = back;
    f.isolated = 0;
    f.ox = (rng() - 0.5) * 0.5;
    f.oy = (rng() - 0.5) * 0.44;
    if (f.type === 'perpetrator') {
      radio(
        inc,
        '現場警告',
        '⚠ 施暴方不理會口頭勸離，又衝回' + tacNm(B, f.f, f.c) + '威嚇受害者！請點右欄「👮 牽制」請警方就近壓制隔離。',
      );
      tacEvt(inc, B, 'warn', '施暴方再度逼近受害者');
    } else {
      radio(
        inc,
        '現場回報',
        f.nm +
          '（激化家屬）又跑回' +
          tacNm(B, f.f, f.c) +
          '想「開導」當事人，一直說教幫倒忙反而刺激情緒！可用「👮 牽制」讓員警就近看顧。',
      );
      tacEvt(inc, B, 'warn', '激化家屬（' + f.nm + '）再度靠近當事人');
    }
  }
}

// 當事人的踱步與說話
function tacPsychStepPat(B, P, dt) {
  const pat = P.pat;
  if (!P.unresponsive) {
    pat.paceT -= dt;
    if (pat.paceT <= 0) {
      pat.paceT = pat.state === 'calm' ? 4.5 : 1.6 + rng() * 1.4;
      const amp = pat.state === 'calm' ? 0.05 : 0.22;
      pat.paceOx = (rng() - 0.5) * amp * 2;
      pat.paceOy = (rng() - 0.5) * amp * 2;
    }
    const pBase = tacPsychCellPt(B, pat.f, pat.c);
    const ptx = pBase[0] + pat.paceOx,
      pty = pBase[1] + pat.paceOy;
    const pdx = ptx - pat.vgx,
      pdy = pty - pat.vgy;
    if (Math.hypot(pdx, pdy) > 0.01) pat.ang = Math.atan2(pdy, pdx);
    pat.vgx += pdx * Math.min(1, dt * 3.2);
    pat.vgy += pdy * Math.min(1, dt * 3.2);
  }

  if (pat.speechT > 0) pat.speechT = Math.max(0, pat.speechT - dt);
  pat.sayCd -= dt;
  if (pat.sayCd <= 0 && !P.unresponsive) {
    pat.sayCd = 6.5 + rng() * 4.5;
    const lines = tacPsychPatLines(B, P);
    pat.speech = lines[Math.floor(rng() * lines.length)];
    pat.speechT = 3.4;
  }
}

// 依現場狀況挑當事人會說的話
function tacPsychPatLines(B, P) {
  const pat = P.pat;
  const sc = TAC_PSYCH_SCN[P.scn] || TAC_PSYCH_SCN.psychosis;
  const confused =
    P.scn === 'dementia' ||
    P.scn === 'diabetic' ||
    P.scn === 'drunk' ||
    P.scn === 'drunk_street' ||
    P.scn === 'overdose';
  const agiNear = P.fams.some((f) => f.type === 'agitate' && f.heldBy == null && tacPsychSameOrAdj(B, f, pat) === 2);
  const hosNear = P.fams.some(
    (f) =>
      (f.type === 'hostile' || f.type === 'perpetrator') &&
      !(f.type === 'perpetrator' && P.perpCuffed) &&
      f.heldBy == null &&
      tacPsychSameOrAdj(B, f, pat) === 2,
  );
  const escNear = P.pol.some((p) => p.behavior === 'escalate' && tacPsychSameOrAdj(B, p, pat) === 2);
  const hasComp = tacPsychCompanions(B, P);
  const withFriendly = hasComp.fams.length + hasComp.pol.length > 0;
  const hRole = P.health ? P.health.role : '';
  return P.doorLocked
    ? P.dvMode
      ? ['門我鎖起來了！警察有把他隔開了我才敢開門…', '他還在門外吼，我不敢開門！', '救護人員，外面現在安全了嗎？']
      : [
          '不要進來！我把門反鎖了，你們全部退後！',
          '不要硬撞門！有話隔著門講就好…',
          '我現在不想見任何人…讓我一個人靜一靜…',
        ]
    : P.phase === 'handover'
      ? ['不要拉我！手銬很緊…', '我不是壞人…為什麼要銬我…', '手好痛…放開我啦…']
      : P.health && P.health.coAssess && rng() < 0.45
        ? hRole === 'school'
          ? ['校護阿姨…老師…我不是故意的…', '量血氧可以，但不要馬上叫我爸進來罵我…']
          : hRole === 'suicide'
            ? ['你是自殺防治中心的關懷員嗎…', '你們真的不會笑我軟弱嗎…']
            : confused
              ? ['你們要幫我量血壓喔…', '頭好暈…不要太大力…', '這是什麼夾在手指上的？']
              : ['你是衛生局的護理師嗎…？', '量一下血氧跟血糖可以，但不要隨便關我…', '你們真的只是來幫忙評估的嗎…']
        : escNear && P.emo >= 55 && rng() < 0.38
          ? confused
            ? ['警察幹嘛這麼兇！我又沒偷東西！', '叫那個大聲的出去！']
            : ['警察不要靠近我！我又沒有犯罪！', '你再兇我就真的不配合了！', '叫警察退開，我只跟救護人員講！']
          : agiNear && P.emo >= 50 && rng() < 0.45
            ? confused
              ? ['不要一直在那邊唸了！我頭很痛！', '你講的我都聽不懂啦，吵死了！']
              : [
                  '你根本不懂我有多痛苦！別再叫我「不要想那麼多」了！',
                  '什麼叫大驚小怪？！叫他閉嘴！',
                  '就是你每次都在說教，我才更崩潰！',
                  '不要再講大道理了，我如果能想開早就想開了！',
                  '叫他出去！我不想再聽他說「都是為我好」！',
                ]
            : hosNear && P.emo >= 55 && rng() < 0.35
              ? P.dvMode
                ? ['不要讓他靠近我！拜託請警察把他帶走！', '他剛剛還打我，不要讓他待在這裡！']
                : confused
                  ? ['你不要一直罵我啦！好吵！', '不要兇我！']
                  : [
                      '都是你在逼我！不要再罵了！',
                      '叫他走開，我一句都不想跟他吵！',
                      '每次都只會怪我，你們乾脆讓我走算了！',
                    ]
              : P.emo >= 75
                ? sc.hi.concat(confused || P.dvMode ? [] : ['不要再逼我了！你們全部退後！'])
                : P.emo >= 45
                  ? sc.mid.concat(confused || P.dvMode ? [] : ['我腦袋很亂…先讓我喘口氣好不好…'])
                  : sc.lo.concat(
                      confused
                        ? withFriendly
                          ? ['有你在旁邊我比較不怕了…']
                          : []
                        : withFriendly
                          ? ['謝謝你們願意聽我講…', '有你在旁邊陪我，我安心多了…']
                          : ['謝謝你們沒有一直唸我…', '好，我試著慢慢冷靜下來…'],
                    );
}

// 家屬與施暴方的移動與說話
function tacPsychStepFams(B, P, dt) {
  const pat = P.pat;
  let outFamSlot = 0;
  for (const f of P.fams) {
    if (f.boarded || (f.type === 'perpetrator' && P.perpCuffed)) continue;
    const slot = f.f < 0 ? (outFamSlot++ % 2 === 0 ? -0.78 : 0.78) : 0;
    const fb = tacPsychCellPt(B, f.f, f.c, slot);
    const tx = fb[0] + (f.f < 0 ? 0 : f.ox || 0),
      ty = fb[1] + (f.f < 0 ? 0 : f.oy || 0);
    f.vgx += (tx - f.vgx) * Math.min(1, dt * 4.5);
    f.vgy += (ty - f.vgy) * Math.min(1, dt * 4.5);
    if (f.f === pat.f && f.c === pat.c) f.ang = Math.atan2(pat.vgy - f.vgy, pat.vgx - f.vgx);
    if (f.speechT > 0) f.speechT = Math.max(0, f.speechT - dt);
    f.sayCd -= dt;
    if (f.sayCd <= 0 && (tacPsychSameOrAdj(B, f, pat) > 0 || f.type === 'perpetrator')) {
      f.sayCd = 7.5 + rng() * 5;
      const scf = (TAC_PSYCH_SCN[P.scn] || {}).fam || {};
      const arr =
        f.heldBy != null && f.type === 'perpetrator'
          ? ['警察不要推我！我沒動手了！', '好啦我站在這裡行了吧！']
          : f.heldBy != null && f.type === 'hostile'
            ? ['好啦…我不講了，你們處理。', '我只是氣他不聽話…']
            : f.heldBy != null && f.type === 'agitate'
              ? [
                  '警察先生，我是在開導他欸，怎麼叫我出來…',
                  '好啦我不講了，我只是怕他想不開嘛…',
                  '我真的是為他好啊，現在怎麼說不得…',
                ]
              : (scf[f.type] || []).concat(
                  scf[f.type] || [],
                  (TAC_PSYCH_FAM_META[f.type] || TAC_PSYCH_FAM_META.soothe).lines,
                );
      if (arr.length) {
        f.speech = arr[Math.floor(rng() * arr.length)];
        f.speechT = 3.2;
      }
    }
  }
}

// 員警的移動與說話
function tacPsychStepPol(B, P, dt) {
  const pat = P.pat;
  for (const p of P.pol) {
    if (p.boarded) continue;
    const pb = tacPsychCellPt(B, p.f, p.c, p.f < 0 ? p.outSlot || -0.36 : 0),
      hf0 = p.holdFam != null && P.fams.find((x) => x.id === p.holdFam);
    let tx = pb[0] + (p.f < 0 ? 0 : p.ox || 0),
      ty = pb[1] + (p.f < 0 ? 0 : p.oy || 0);
    if (hf0 && hf0.f === p.f) {
      const dx = pat.f === hf0.f ? pat.vgx - hf0.vgx : 0,
        dy = pat.f === hf0.f ? pat.vgy - hf0.vgy : 1,
        dl = Math.hypot(dx, dy) || 1,
        st = Math.min(0.3, dl * 0.38);
      tx = hf0.vgx + (dx / dl) * st;
      ty = hf0.vgy + (dy / dl) * st;
    }
    p.vgx += (tx - p.vgx) * Math.min(1, dt * 4.5);
    p.vgy += (ty - p.vgy) * Math.min(1, dt * 4.5);
    const hf = p.holdFam != null && P.fams.find((x) => x.id === p.holdFam);
    if (hf) p.ang = Math.atan2(hf.vgy - p.vgy, hf.vgx - p.vgx);
    else if (p.f === pat.f) p.ang = Math.atan2(pat.vgy - p.vgy, pat.vgx - p.vgx);
    else if (p.f < 0) {
      const sd = B.arr || 's';
      p.ang = sd === 'n' ? Math.PI / 2 : sd === 's' ? -Math.PI / 2 : sd === 'w' ? 0 : Math.PI;
    }
    if (p.speechT > 0) p.speechT = Math.max(0, p.speechT - dt);
    p.sayCd -= dt;
    if (p.sayCd <= 0) {
      p.sayCd = p.behavior === 'escalate' ? 7 + rng() * 4 : 11 + rng() * 6;
      const pm = TAC_PSYCH_POL_META[p.behavior];
      const arr = p.f < 0 && p.behavior === 'watch' && pm.outLines ? pm.outLines : pm.lines;
      if (arr.length && (p.behavior !== 'watch' || rng() < 0.55) && (p.f < 0 || p.f === pat.f)) {
        p.speech = arr[Math.floor(rng() * arr.length)];
        p.speechT = 3.2;
      }
    }
  }
}

// 協同專業人員（衛生局公衛師、自殺防治訪視員、校護與輔導老師）的移動與說話
function tacPsychStepHealth(B, P, dt) {
  const pat = P.pat;

  const h = P.health,
    cm = tacPsychCollabMeta(h);
  let htx, hty;
  if (h.coAssess && h.f === pat.f && h.c === pat.c) {
    htx = pat.vgx - 0.26;
    hty = pat.vgy + 0.22;
  } else {
    const hb = tacPsychCellPt(B, h.f, h.c, h.f < 0 ? h.outSlot || 0.54 : 0);
    htx = hb[0] + (h.f < 0 ? 0 : h.ox || 0);
    hty = hb[1] + (h.f < 0 ? 0 : h.oy || 0);
  }
  h.vgx += (htx - h.vgx) * Math.min(1, dt * 4.5);
  h.vgy += (hty - h.vgy) * Math.min(1, dt * 4.5);
  if (h.f === pat.f && h.c === pat.c) h.ang = Math.atan2(pat.vgy - h.vgy, pat.vgx - h.vgx);
  else if (h.f < 0) {
    const sd = B.arr || 's';
    h.ang = sd === 'n' ? Math.PI / 2 : sd === 's' ? -Math.PI / 2 : sd === 'w' ? 0 : Math.PI;
  }
  if (h.speechT > 0) h.speechT = Math.max(0, h.speechT - dt);
  h.sayCd -= dt;
  if (h.sayCd <= 0 && P.phase === 'active') {
    h.sayCd = h.coAssess ? 5.5 + rng() * 3 : 10 + rng() * 5;
    const scN = (TAC_PSYCH_SCN[P.scn] || {}).nurse;
    const lines = h.coAssess
      ? (cm.assess || []).concat(scN ? [scN] : [])
      : h.coDone
        ? cm.done || []
        : (cm.wait || []).concat(scN ? [scN] : []);
    if (lines.length) {
      h.speech = lines[Math.floor(rng() * lines.length)];
      h.speechT = 3.6;
    }
  }
}
