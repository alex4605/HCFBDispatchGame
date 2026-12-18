// 戰術指揮：精神急症昇階為高危 RTF（患者持械失控時轉由員警／特勤接手）
'use strict';
function tacPsychEscalateRTF(inc, B, reason) {
  const P = B.psych;
  if (!P || P.escalated) return;
  const perp = tacPsychPerp(P);
  const targetPerp = !!(P.dvMode && perp && !P.perpCuffed);
  P.escalated = 1;
  P.phase = 'rtf';
  P.rtfTarget = targetPerp ? 'perp' : 'pat';
  if (!targetPerp) {
    P.pat.state = 'violent';
    P.emo = Math.min(100, Math.max(P.emo, 92));
  }
  P.viol = 100;
  const tgtObj = targetPerp ? perp : P.pat;
  if (P.doorLocked && !targetPerp) {
    for (const k of P.lockKeys || []) {
      B.lk.delete(k);
      B.cd.delete(k);
    }
    P.doorLocked = 0;
  }
  const pf = tgtObj.f,
    pc = tgtObj.c,
    pt = tacPsychCellPt(B, pf, pc);
  const N = B.L.N;
  const reachRooms = B.cells.filter((x) => x.ty === 'room' && !(N[x.c] && N[x.c].court));

  // 動態建立 RTF 現場模式（警方全面接手壓制上銬）
  const threat = {
    id: 1,
    nm: targetPerp ? '施暴方（暴力攻擊）' : '失控患者（暴力攻擊）',
    f: pf,
    c: pc,
    vf: pf,
    vgx: tgtObj.vgx || pt[0],
    vgy: tgtObj.vgy || pt[1],
    ang: tgtObj.ang || 0,
    hp: 0.52,
    state: 'active',
    seen: 1,
    seenBy: 'contact',
    lkpF: pf,
    lkpC: pc,
    mvT: 14,
    atkT: 12,
    fireT: 1.2,
    mobile: 0,
    knife: tacPsychWpn(P).blade ? 1 : 0,
    psych: 1,
    wpn: tacPsychWpn(P).nm,
    pwk: P.wpn,
  };
  const rtfPol = [];
  let seq = 0;
  const ent0 = (B.ents && B.ents.find((e) => e.side === B.arr)) || (B.ents && B.ents[0]);
  const entF = B.bf || 0,
    entC = ent0 && ent0.c !== undefined ? ent0.c : pc;
  for (const op of P.pol) {
    seq++;
    const sf = op.f >= 0 ? op.f : entF,
      sc2 = op.f >= 0 ? op.c : entC;
    const pp = tacPsychCellPt(B, sf, sc2);
    rtfPol.push({
      id: seq,
      cs: op.cs,
      tier: 'patrol',
      n: op.n || 2,
      f: sf,
      c: sc2,
      vf: sf,
      vgx: op.f >= 0 && op.vgx !== undefined ? op.vgx : pp[0],
      vgy: op.f >= 0 && op.vgy !== undefined ? op.vgy : pp[1],
      ang: 0,
      state: 'advance',
      mt: 0.4,
      fireT: 0.6,
      tgtF: pf,
      tgtC: pc,
      tgtK: null,
      rtfQ: null,
      carry: 0,
      cvh: 0.75,
      aidT: 0,
      brT: 0,
      srT: 0,
      swT: 0,
      blindT: 0,
      supT: 0,
    });
  }
  if (P.health) {
    const cm = tacPsychCollabMeta(P.health);
    P.health.coAssess = 0;
    P.health.f = -1;
    P.health.c = 0;
    P.health.speech = '衝突昇階，' + cm.short + '退往門外安全區！';
    P.health.speechT = 3.5;
  }
  const noPol = !P.polArrived || !P.pol.length || inc.pol < 2;
  if (noPol && inc.pol === 0 && typeof callPol === 'function') {
    callPol(inc);
    if (inc.pol === 1) inc.polT = Math.min(inc.polT || 25, 20);
  }
  B.rtf = {
    mode: 'psych',
    threats: [threat],
    pol: rtfPol,
    maxPol: 3,
    polSeq: seq,
    nextPolT: 10,
    polQ: [],
    polQSeq: 0,
    polWant: 0,
    wave: rtfPol.length,
    waitPol: noPol ? 1 : 0,
    zones: {},
    cleared: 0,
    t0: S.t,
    swept: new Set(),
    locks: new Set(),
    smokes: [],
    sprays: [],
    flashes: [],
    marks: [],
    dust: new Map(),
    srchd: new Map(),
    phase: 'assault',
    intel: 100,
    alarmT: 0,
    sweepTot: reachRooms.length || 1,
    sweepDone: 0,
    shots: [],
    polRepCnt: 0,
    lastComT: 0,
    civs: [],
    civEscaped: 0,
    civWounded: 0,
    polWounded: 0,
    ffWounded: 0,
    maxPolInj: 1,
  };
  if (!noPol && rtfPol.length < 2 && typeof tacRtfSpawnPol === 'function') tacRtfSpawnPol(inc, B, 'patrol', true);
  if (typeof tacRtfZones === 'function') tacRtfZones(B, true);

  // 室內的救護人員若與暴力目標同室（或無警力保護時處於相鄰空間），進行突發攻擊判定
  const emsG = typeof hqGearStats === 'function' ? hqGearStats().ems : null;
  const atkLbl = targetPerp ? '施暴方' : '患者';
  for (const q of B.sq) {
    if (q.down || q.f < 0) continue;
    const rel = tacPsychSameOrAdj(B, q, tgtObj);
    if (rel === 2 || (noPol && rel === 1)) {
      const w = tacPsychWpn(P),
        vest = q.ty === 'ems' && !!(emsG && emsG.stabVest);
      const hHitM = typeof tacHelmetHitMult === 'function' ? tacHelmetHitMult(q, !!w.blade) : 1;
      const hDmgM = typeof tacHelmetDmgMult === 'function' ? tacHelmetDmgMult(q, !!w.blade) : 1;
      const helmOn = hDmgM < 1;
      const baseHit = rel === 2 ? (noPol ? 0.88 : 0.55) : 0.42;
      const vestHitM = vest ? (noPol ? Math.min(1, emsG.stabHitMult * 1.18) : emsG.stabHitMult) : 1;
      const hitP = Math.min(0.95, baseHit * w.hit * vestHitM * hHitM);
      if (rng() < hitP) {
        const baseDmg = rel === 2 ? (noPol ? 0.3 + rng() * 0.18 : 0.2 + rng() * 0.14) : 0.18 + rng() * 0.12;
        const dmg = baseDmg * w.dmg * (vest ? w.vest : 1) * (vest ? emsG.stabDmgMult : 1) * hDmgM;
        q.hp = Math.max(P.isTrain7 ? 0.45 : 0.12, q.hp - dmg);
        q.inj = 1;
        const noPolTag = noPol ? '（現場無警力保護！）' : '';
        const protTxt =
          vest && helmOn
            ? '防刺背心與' + (q.ty === 'ems' ? 'ABS 救護岩盔' : '救助盔') + '吸收主要衝擊'
            : vest
              ? '防刺背心' + (w.blade ? '擋下刀刃' : '吸收部分衝擊')
              : helmOn
                ? q.ty === 'ems'
                  ? 'ABS 救護岩盔護住頭部大幅緩衝鈍擊'
                  : '專業救助盔緩衝頭部與身體衝擊'
                : '';
        radio(
          inc,
          q.cs,
          protTxt
            ? atkLbl +
                '突然以' +
                w.nm +
                '攻擊' +
                noPolTag +
                '！' +
                protTxt +
                '，隊員' +
                (q.hp < 0.45 ? '仍受傷' : '僅輕微擦傷') +
                '，立即撤出' +
                (noPol ? '等待警方到場！' : '交由警方制伏！')
            : atkLbl +
                '突然以' +
                w.nm +
                '攻擊' +
                noPolTag +
                '！' +
                (q.ty === 'ems' ? '未配發防刺背心' + (w.blade ? '' : '與岩盔') + '，' : '') +
                '隊員遭' +
                (w.blade ? '割傷' : '擊傷') +
                '負傷，緊急撤出' +
                (noPol ? '等待警方馳援！' : '交由警方接手！'),
        );
        tacEvt(inc, B, 'danger', q.cs + ' 遭' + atkLbl + '以' + w.nm + '攻擊負傷' + (noPol ? '（無警力保護）' : ''));
        q.psyHitT = S.t + 8;
        if (q.hp < 0.3 && typeof tacDown === 'function') {
          tacDown(inc, B, q, '遭' + atkLbl + '以' + w.nm + '攻擊重傷');
          continue;
        }
      } else {
        const dodgeTxt =
          vest && helmOn
            ? '防刺背心與岩盔有效防護'
            : vest
              ? '防刺背心有效防護'
              : helmOn
                ? q.ty === 'ems'
                  ? 'ABS 救護岩盔有效擋下鈍擊'
                  : '救助盔有效防護'
                : '';
        radio(
          inc,
          q.cs,
          dodgeTxt
            ? atkLbl +
                '突發暴力行為！' +
                dodgeTxt +
                '，本組平安撤離熱區' +
                (noPol ? '，等待 110 警方到場壓制！' : '交由警方壓制上銬！')
            : atkLbl +
                '突發暴力行為！本組緊急拉開距離退往安全區' +
                (noPol ? '，急待 110 警方到場接手！' : '，由警方接手壓制！'),
        );
      }
    }
    q.task = 'exit';
    q.tf = -1;
    q.tc = 0;
    q.wk = 0;
    q.psychTgt = null;
  }

  if (noPol) {
    radio(
      inc,
      '現場警告',
      '【無警力保護・暴力爆發】' +
        (reason || atkLbl + '暴力傾向破表並出現攻擊行為') +
        '！現場缺乏警力保護、救護人員受傷風險大增，請全員撤離至屋外安全區等待 110 警力趕抵接手壓制！',
    );
    tacEvt(inc, B, 'danger', '無警力保護下暴力爆發！急待 110 警方到場壓制', 1);
  } else {
    radio(
      inc,
      '警方指揮',
      '【暴力昇階・切換 RTF 控場模式】' +
        (reason || atkLbl + '暴力傾向破表並出現攻擊行為') +
        '！警方立即全面接手現場壓制上銬' +
        atkLbl +
        (targetPerp
          ? '，排除威脅後救護組即可安全入室評估受害方！'
          : '，救護人員請暫退安全區待警方交接後再行強制約束！'),
    );
    tacEvt(
      inc,
      B,
      'danger',
      targetPerp ? '施暴方暴力攻擊！警方接手切換 RTF 模式壓制上銬' : '暴力爆發！警方接手切換 RTF 模式壓制上銬',
      1,
    );
  }
}
