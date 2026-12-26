// 精神急症場景的每幀推演：患者說話、家屬、員警與衛生局
'use strict';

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
