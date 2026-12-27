// 精神急症場景的每幀推演（資料與輔助判斷在 tac-psych.js）
// 接續檔：tac-psych-step-people.js（患者說話、家屬、員警與衛生局）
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
    const k = P.isTrain7 || P.health.role === 'school' ? 1 : citDohMult(); // 和衛生局越熟，越接得上話
    dEmo -= 0.34 * k;
    dViol -= 0.2 * k;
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
