// 人事系統：每日結算、政策設定與員額爭取（由 hr.js 拆出，緊接其後載入）
'use strict';
/** 每日：發放超勤加班費、士氣趨近、離職、新進人員分發與招募 */
function hrDaily() {
  const H = hrEnsure();
  const T = hrTotals();
  const ot = HR_OT[H.ot] || HR_OT.full;
  // 超勤加班費：制度內超勤＋召回加班
  const cost = Math.round(hrOtLocal(H.ot, T.staff) + H.recallH * HR_OT_RATE * ot.pay);
  let paid = cost;
  H.short = 0;
  if (cost > 0) {
    if (S.money < cost) {
      paid = Math.max(0, Math.floor(S.money));
      H.short = 1;
    }
    S.money -= paid;
    if (paid) acctLog('ot', -paid);
  }
  // 人事負擔：超出市府補助基準的員額由局內負擔（規模越大固定支出越高）
  const burden = hrBurden();
  if (burden > 0) {
    const pb = Math.min(burden, Math.max(0, Math.floor(S.money)));
    S.money -= pb;
    if (pb) acctLog('staffBurden', -pb);
    if (pb < burden) H.short = 1;
  }
  hrPlanDaily();
  hrCareDaily();
  hrHealthDaily();
  // 士氣（日常事件的短期加減每日消退一成五）
  H.ev = Math.round(H.ev * 0.85 * 10) / 10;
  const tg = hrMoraleTarget().t;
  H.morale = Math.round((H.morale + (tg - H.morale) * 0.25) * 10) / 10;
  // 離職與跨縣市調動：士氣低時出 > 入、士氣高時入 > 出
  const xf = hrXferDaily(H, T);
  const quit = xf.out;
  // 結訓分發
  let arrived = 0;
  const staff0 = hrTotals().staff;
  H.pipe = H.pipe.filter((p) => {
    if (p.day > S.day) return true;
    const s = H.st[p.si];
    if (s) {
      const n = Math.min(p.n, s.auth - s.staff);
      s.staff += Math.max(0, n);
      arrived += Math.max(0, n);
    }
    return false;
  });
  hrQGrads(H, staff0, arrived);
  // 每 7 天議會審議員額（新購車輛所需人力須經議會核增編制）
  if (S.day % HR_COUNCIL_DAYS === 0) hrCouncil();
  // EMT-P 養成：依緊急救護科比例政策送訓、結訓、發專業加給
  const tpR = hrEmtpDaily();
  // 特搜擴編：一般分隊人員轉調受 NAP 訓練
  const napR = hrUsarDaily();
  // 招募：補足編制缺額（每日梯次上限依分隊數）
  let quota = Math.max(2, Math.ceil(S.nst * 0.3));
  let hired = 0;
  for (let si = 0; si < S.nst && quota > 0; si++) {
    const s = H.st[si];
    if (!s) continue;
    let inPipe = 0;
    for (const p of H.pipe) if (p.si === si) inPipe += p.n;
    const vac = s.auth - s.staff - inPipe;
    if (vac <= 0) continue;
    const n = Math.min(vac, quota);
    const c = n * HR_HIRE_COST;
    if (S.money < c) break;
    S.money -= c;
    acctLog('hire', -c);
    H.pipe.push({ si, n, day: S.day + HR_TRAIN_DAYS });
    quota -= n;
    hired += n;
  }
  H.log.unshift({
    day: S.day,
    ot: paid,
    short: H.short,
    morale: H.morale,
    quit,
    quitTp: xf.outTp,
    xin: xf.in,
    xinTp: xf.inTp,
    q: Math.round(H.q || 0),
    arrived,
    hired,
    tpGrad: tpR.grad,
    tpSent: tpR.sent,
    napSent: napR.sent,
    napGrad: napR.grad,
    stop: H.stop ? 1 : 0,
  });
  if (H.log.length > 10) H.log.length = 10;
  H.recallH = 0;
  for (const si in H.call) if (S.day > H.call[si].day + HR_CALL_DAYS) delete H.call[si];
  if (H.short) msg = '⚠ 經費不足，超勤加班費僅發放 ' + fmtMoney(paid) + '（應發 ' + fmtMoney(cost) + '），基層士氣下滑';
  // 發完後剩不到一天的超勤費、又是全額發放時，提醒可以改上限或補休（第一次與之後每 5 天提醒一次）
  else if (H.ot === 'full' && cost > 0 && S.money < cost && hrOtTipDay <= S.day) {
    hrOtTipDay = S.day + 5;
    msg =
      '💡 經費快見底：局本部「會計人事室」可把超勤改成「' +
      HR_OT.cap.n +
      '」或「' +
      HR_OT.comp.n +
      '」省下加班費（士氣會降）';
  }
}

/** 設定勤休方案、超勤政策與本俸 @param {string} key @param {string} val */
function hrSetPolicy(key, val) {
  if (key === 'plan') hrPlanSet(val);
  else if (key === 'pay') hrPaySet(Number(val));
  else if (key === 'ot' && HR_OT[val]) {
    hrEnsure().ot = val;
    hrDirty();
    msg = '超勤加班費改為「' + HR_OT[val].n + '」，預估每日超勤費 ' + fmtMoney(Math.round(hrOtLocal()));
  }
}

/** 每日人事負擔（萬元）：員額超出市府補助基準的部分 */
function hrBurden() {
  const H = hrEnsure();
  let auth = 0;
  for (const s of H.st) if (s) auth += s.staff;
  return Math.round(Math.max(0, auth - H.base) * HR_STAFF_DAY);
}

/** 士氣對作業速度的影響（士氣 70 為基準，±0.2%／點） */
function hrWorkMult() {
  if (!S.hr) return 1;
  return (1 + (S.hr.morale - 70) * 0.002) * hrQMult();
}

/** 士氣低落時救護給藥失誤率倍率 */
function hrErrMult() {
  if (!S.hr) return 1;
  return 1 + Math.max(0, 50 - S.hr.morale) / 50;
}

/** 疲勞與士氣對出勤車禍風險的倍率 */
function hrCrashMult() {
  if (!S.hr) return 1;
  // 低士氣：開車忽快忽慢；高士氣：駕駛平穩，車禍率下降（最多 -20%）
  const m = S.hr.morale;
  const calm = 1 - Math.min(0.2, Math.max(0, m - 70) / 100);
  return (1 + Math.max(0, 50 - m) / 100 + Math.min(0.15, hrHealthLow() / 100)) * calm;
}

/** 分隊依車輛座位推算的需求編制 */
function hrWant(si) {
  if (hrPortSi(si)) return 0;
  const st = S.hr && S.hr.st && S.hr.st[si];
  const def = Math.max(6, Math.ceil(hrStationSeats(si) * HR_AUTH_K * hrAuthFrac(si)));
  // 玩家設定的目標編制（hr-establishment.js）優先；全局增員（勤一休二要用的人）時至少補到 1.5 倍
  const want = st && st.tgt != null ? st.tgt : def;
  return S.hr && S.hr.wide ? Math.max(want, Math.ceil(def * HR_WIDE_K)) : want;
}

/** 核定編制佔滿編的比例：鄉間分隊 1/2、其他 2/3 */
function hrAuthFrac(si) {
  const n = SPOT[si] ? SPOT[si].n : '';
  return civSectorOfStation(n) === 'rural' ? HR_AUTH_RURAL : HR_AUTH_URBAN;
}

/** 議會核准比例：關係 30～70 線性、70 以上全額；25～30 保底一成五，25 以下不核准 */
function hrCouncilFrac(pol) {
  // 議會關係 25 以上至少核准一成五（新購車輛的基本人力很難全數否決），25 以下才全面凍結
  return Math.max(pol >= 25 ? 0.15 : 0, Math.min(1, (pol - 30) / 40));
}

/** 目前議會關係（0–100，50 中性） */
function hrPol() {
  return S.hz && S.hz.rel ? S.hz.rel.pol : 50;
}

/** 本期員額提案的人數 */
function hrReqAmount(req) {
  const H = hrEnsure();
  let gap = 0;
  for (let si = 0; si < S.nst; si++) if (H.st[si]) gap += Math.max(0, hrWant(si) - H.st[si].auth);
  if (req === 'none') return { gap, n: 0 };
  if (req === 'plus') return { gap, n: gap + Math.ceil(hrTotals().auth * 0.03) };
  return { gap, n: gap };
}

/** 議會員額審議：依議會關係核增編制；關係惡劣時凍結並刪減出缺員額 */
function hrCouncil() {
  const H = hrEnsure();
  const req = H.req;
  const R = hrReqAmount(req);
  if (req === 'plus') hazRel('pol', -3);
  const pol = hrPol();
  const f = hrCouncilFrac(pol);
  let ok = Math.floor(R.n * f);
  const asked = R.n;
  const approved = ok;
  // 分配：先補各分隊需求缺口（缺口大者優先），其餘平均加到規模大的分隊
  while (ok > 0) {
    let bi = -1,
      bg = 0;
    for (let si = 0; si < S.nst; si++) {
      const s = H.st[si];
      if (!s) continue;
      const g = hrWant(si) - s.auth;
      if (g > bg) {
        bg = g;
        bi = si;
      }
    }
    if (bi < 0) {
      let br = Infinity;
      for (let si = 0; si < S.nst; si++) {
        const s = H.st[si];
        if (!s) continue;
        const r = s.auth / hrWant(si);
        if (r < br) {
          br = r;
          bi = si;
        }
      }
    }
    if (bi < 0) break;
    H.st[bi].auth++;
    ok--;
  }
  // 關係惡劣：凍結出缺員額，刪減三成空缺（只刪未補實的缺，不裁現員）
  let cut = 0;
  if (pol < 30) {
    for (let si = 0; si < S.nst; si++) {
      const s = H.st[si];
      if (!s) continue;
      let inPipe = 0;
      for (const p of H.pipe) if (p.si === si) inPipe += p.n;
      const vac = s.auth - s.staff - inPipe;
      const c = vac > 0 ? Math.ceil(vac * 0.3) : 0;
      s.auth -= c;
      cut += c;
    }
  }
  const row = { day: S.day, req, asked, approved, cut, pol: Math.round(pol), gap: R.gap };
  // 議會刪減員額：基層覺得被犧牲；增員核准：補人有望
  if (cut) hrMoraleEv(-3, '議會刪減員額');
  else if (approved >= 5) hrMoraleEv(1, '議會核准增員');
  H.cLog.unshift(row);
  if (H.cLog.length > 8) H.cLog.length = 8;
  if (asked || cut)
    msg =
      '議會員額審議：' +
      (asked ? '請增 ' + asked + ' 人，核准 ' + approved + ' 人' : '本期未提案') +
      (cut ? '；議會關係惡劣，刪減出缺員額 ' + cut + ' 人' : '') +
      '（議會關係 ' +
      Math.round(pol) +
      '）';
  return row;
}

/** 距下次議會審議天數 */
function hrCouncilIn() {
  const r = S.day % HR_COUNCIL_DAYS;
  return r === 0 ? HR_COUNCIL_DAYS : HR_COUNCIL_DAYS - r;
}

/** 分隊 EMT-P 目標人數 */
function hrEmtpTarget(si) {
  const H = hrEnsure();
  const pol = HR_EMTP[H.emtp] || HR_EMTP.keep;
  const s = H.st[si];
  if (!pol.r || !s) return S.tp[si] || 0;
  return Math.max(S.tp[si] || 0, Math.ceil(s.staff * pol.r));
}

/** 每日：EMT-P 結訓分發、依比例政策送訓、發放專業加給 */
function hrEmtpDaily() {
  const H = hrEnsure();
  let grad = 0;
  H.tpPipe = H.tpPipe.filter((p) => {
    if (p.day > S.day) return true;
    const s = H.st[p.si];
    if (s && (S.tp[p.si] || 0) < s.staff) {
      S.tp[p.si] = (S.tp[p.si] || 0) + 1;
      grad++;
      emsSkillOnHire();
    }
    return false;
  });
  let sent = 0;
  const pol = HR_EMTP[H.emtp] || HR_EMTP.keep;
  if (pol.r) {
    for (let k = 0; k < HR_EMTP_SEATS; k++) {
      // 送訓：與目標差距比例最大的分隊優先
      let bi = -1,
        bg = 0;
      for (let si = 0; si < S.nst; si++) {
        const s = H.st[si];
        if (!s) continue;
        let inPipe = 0;
        for (const p of H.tpPipe) if (p.si === si) inPipe++;
        const g = (hrEmtpTarget(si) - (S.tp[si] || 0) - inPipe) / Math.max(1, s.staff);
        if (g > bg) {
          bg = g;
          bi = si;
        }
      }
      if (bi < 0 || S.money < HR_EMTP_COST) break;
      S.money -= HR_EMTP_COST;
      acctLog('emtpTrain', -HR_EMTP_COST);
      H.tpPipe.push({ si: bi, day: S.day + HR_EMTP_DAYS });
      sent++;
    }
  }
  let tot = 0;
  for (let i = 0; i < S.nst; i++) tot += S.tp[i] || 0;
  const pay = Math.round(Math.max(0, tot - ((S.tr && S.tr.tp) || 0)) * HR_EMTP_PAY);
  if (pay > 0 && S.money >= pay) {
    S.money -= pay;
    acctLog('emtpPay', -pay);
  }
  return { grad, sent, pay };
}

/** 特搜分隊（特一、特二） */
function hrUsarSts() {
  const a = [];
  for (let si = 0; si < S.nst; si++) if (stnKind(si) === 'usar') a.push(si);
  return a;
}

/** 每日：特搜擴編，由人力最充裕的一般分隊轉調（原分隊編制與現員各 -1），NAP 訓練結訓後編入特搜 */
function hrUsarDaily() {
  const H = hrEnsure();
  let grad = 0,
    sent = 0;
  H.napPipe = H.napPipe.filter((p) => {
    if (p.day > S.day) return true;
    const s = H.st[p.to];
    if (s) {
      s.auth++;
      s.staff++;
      H.usarN++;
      grad++;
    }
    return false;
  });
  const us = hrUsarSts();
  const want = HR_USAR_X[H.usarX] || 0;
  for (let k = 0; k < 2 && us.length && H.usarN + H.napPipe.length < want; k++) {
    let bi = -1,
      br = 0.85;
    for (let si = 0; si < S.nst; si++) {
      const s = H.st[si];
      if (!s || !SPOT[si] || SFIX[SPOT[si].n] || s.staff <= 6) continue;
      const r = s.staff / Math.max(1, hrWant(si));
      if (r > br) {
        br = r;
        bi = si;
      }
    }
    if (bi < 0 || S.money < HR_NAP_COST) break;
    S.money -= HR_NAP_COST;
    acctLog('train', -HR_NAP_COST);
    const s = H.st[bi];
    s.staff--;
    s.auth--;
    if (S.tp && S.tp[bi] > s.staff) S.tp[bi] = s.staff;
    const to = us[(H.usarN + H.napPipe.length) % us.length];
    H.napPipe.push({ from: bi, to, day: S.day + HR_NAP_DAYS });
    sent++;
  }
  return { grad, sent };
}

/** 特搜擴編進度（0～1，供 NAP 集結加成） */
function hrUsarFrac() {
  const H = hrEnsure();
  return Math.min(1, H.usarN / HR_USAR_X[HR_USAR_X.length - 1]);
}

/** 停休命令：只能在災害預警或進行中下達；on=1 下達、0 不下達（或撤銷） */
function hrStopOrder(on) {
  const H = hrEnsure();
  if (on && !hrDisaster()) {
    msg = '停休命令只能在災害預警或災害期間下達';
    return false;
  }
  H.stopFor = hrDisasterKey();
  if (!!H.stop === !!on) return true;
  H.stop = on ? 1 : 0;
  hrDirty();
  let x = 0;
  for (let si = 0; si < S.nst; si++) x += hrShift(si).stopX;
  msg = on
    ? '已下達停休命令：全體休假人員返隊待命，各分隊增加 ' +
      x +
      ' 人可出勤；返隊時數全額計超勤，士氣承壓，災害解除自動撤銷'
    : '不下達停休命令：維持正常輪休';
  return true;
}

/** 員額提案與 EMT-P 政策設定 */
function hrSetPlan(key, val) {
  const H = hrEnsure();
  if (key === 'wide') {
    H.wide = val === '1' ? 1 : 0;
    const gap = hrReqAmount('need').gap;
    msg = H.wide
      ? '全局增員提案：各分隊目標編制提高到 1.5 倍，尚缺員額 ' + gap + ' 人，每 ' + HR_COUNCIL_DAYS + ' 天送議會審議'
      : '取消全局增員：不再提案，議會已核定的員額保留';
    return;
  }
  if (key === 'stop') {
    hrStopOrder(val === '1');
    return;
  }
  if (key === 'usar' && HR_USAR_X[Number(val)] !== undefined) {
    H.usarX = Number(val);
    const w = HR_USAR_X[H.usarX];
    const left = Math.max(0, w - H.usarN - H.napPipe.length);
    msg =
      '特搜擴編目標：轉調 ' +
      w +
      ' 人' +
      (left
        ? '，還需由一般分隊抽調 ' + left + ' 人（每名 ' + fmtMoney(HR_NAP_COST) + '、NAP 訓練 ' + HR_NAP_DAYS + ' 天）'
        : '');
    return;
  }
  if (key === 'req' && HR_REQ[val]) {
    H.req = val;
    const R = hrReqAmount(val);
    msg =
      '下次議會員額審議（' +
      hrCouncilIn() +
      ' 天後）提案：' +
      HR_REQ[val].n +
      (R.n ? '，請增 ' + R.n + ' 人，依目前議會關係預估核准 ' + Math.floor(R.n * hrCouncilFrac(hrPol())) + ' 人' : '');
  } else if (key === 'emtp' && HR_EMTP[val]) {
    H.emtp = val;
    let need = 0;
    for (let si = 0; si < S.nst; si++) need += Math.max(0, hrEmtpTarget(si) - (S.tp[si] || 0));
    msg =
      'EMT-P 比例政策：' +
      HR_EMTP[val].n +
      (need
        ? '，需再招考 ' +
          need +
          ' 名（每名 ' +
          fmtMoney(HR_EMTP_COST) +
          '、需訓練 ' +
          HR_EMTP_DAYS +
          ' 天（' +
          HR_EMTP_HRS +
          ' 小時），每日最多 ' +
          HR_EMTP_SEATS +
          ' 名）'
        : '');
  }
}
