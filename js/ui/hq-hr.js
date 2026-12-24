// 局本部 · 人事室：員額編制、勤休制度、士氣與超勤加班費
'use strict';

function hrEsc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] || c);
}

/** 政策按鈕列 */
function hrPolicyRow(title, key, table, cur, costOf, attr) {
  let h = '<div class="shopg">' + title + '</div><div class="buy hqbuy ems-train">';
  for (const k in table) {
    const o = table[k];
    const on = String(cur) === String(k);
    h +=
      '<button data-' +
      (attr || 'hrpol') +
      '="' +
      key +
      ':' +
      k +
      '"' +
      (on ? ' class="on"' : '') +
      '><b>' +
      hrEsc(o.n) +
      '</b>' +
      (costOf ? ' <span class="sub">' + costOf(k) + '</span>' : '') +
      '<br><span class="sub">' +
      hrEsc(o.d) +
      '</span></button>';
  }
  return h + '</div>';
}

/** 試算：若改用指定政策，每週勤務時數與每日超勤費 */
function hrSimulate(key, val) {
  const H = hrEnsure();
  const save = { rot: H.rot, rest: H.rest, ot: H.ot };
  if (key === 'rest') H.rest = Number(val);
  else H[key] = val;
  const wk = hrWeekHours();
  const cost = Math.round(hrOtLocal());
  H.rot = save.rot;
  H.rest = save.rest;
  H.ot = save.ot;
  return { wk, cost };
}

/** 近期影響士氣的事件（殉職、議會刪減、撐過災害…） */
/** 人員流向與素質：士氣低出 > 入、士氣高入 > 出 */
function hrXferHTML(H) {
  hrXfEnsure(H);
  const R = hrXfRates(H.morale);
  const staff = hrTotals().staff;
  const out = staff * R.out,
    inn = staff * R.in;
  const q = Math.round(H.q);
  const col = q >= 65 ? 'var(--grn)' : q >= 50 ? 'var(--amb)' : 'var(--red)';
  return (
    '<div class="sub">人員流向：每日約調出 <b>' +
    out.toFixed(1) +
    '</b> 人、願意調入 <b>' +
    inn.toFixed(1) +
    '</b> 人（調入補缺額，素質約 ' +
    hrXfInQ(H.morale) +
    '）。全市人員素質 <b style="color:' +
    col +
    '">' +
    q +
    '</b>，每點 ±0.2% 作業效率。士氣低於 ' +
    HR_XF_EQ +
    ' 時離職與請調其他縣市多於調入，走的是有能力的人；士氣高時其他縣市高分人員爭取調入' +
    '，士氣 ' +
    HR_XF_TP_MOR +
    ' 以上約一成五是 EMT-P。</div>'
  );
}

function hrEvLogHTML(H) {
  const L = (H.evLog || []).filter((e) => S.day - e.day <= 5);
  if (!L.length) return '';
  return (
    '<div class="sub">近期事件：' +
    L.slice(0, 5)
      .map((e) => hrEsc(e.why) + ' ' + (e.d > 0 ? '+' : '') + e.d + '（D' + e.day + '）')
      .join(' · ') +
    '</div>'
  );
}

function hqHrHTML() {
  const H = hrEnsure();
  const T = hrTotals();
  const M = hrMoraleTarget();
  const mo = Math.round(H.morale);
  const col = mo >= 65 ? 'var(--grn)' : mo >= 45 ? 'var(--amb)' : 'var(--red)';
  const arrow = M.t > mo ? '↗' : M.t < mo ? '↘' : '→';
  const wk = hrWeekHours();
  const otDay = Math.round(hrOtLocal(H.ot, T.staff));
  const P = M.parts;
  const part = (n, v) => (Math.round(v) ? n + ' ' + (v > 0 ? '+' : '') + Math.round(v) : '');
  const why = [
    part('勤務疲勞', P.fat),
    part('超勤收入', P.pay),
    part('缺員', P.under),
    part('停休命令', P.recall),
    part('欠發加班費', P.short),
    part('近期事件', P.ev),
    part('民意觀感', P.pub),
    part('老車與廳舍待重建', P.old),
    part('隊員對局長的觀感', P.who),
  ]
    .filter(Boolean)
    .join(' · ');
  let h = '<div class="shopg">全市員額</div>';
  h +=
    '<div class="ems-skill"><div class="sub">編制 <b class="mono">' +
    T.auth +
    '</b> 人 · 現員 <b class="mono">' +
    T.staff +
    '</b> 人（' +
    (T.auth ? Math.round((T.staff / T.auth) * 100) : 100) +
    '%）· 本日當班 <b class="mono">' +
    T.on +
    '</b> 人 · 消防學校受訓中 <b class="mono">' +
    T.pipe +
    '</b> 人</div>' +
    '<div class="sub">每週勤務 <b class="mono">' +
    Math.round(wk) +
    '</b> 小時（法定 40）· 隊員實領超勤 <b class="mono">' +
    Math.round(hrPaidOtWk()) +
    '</b> 小時／週（理想 ' +
    HR_OT_WANT +
    '）· 預估每日超勤加班費 <b class="mono">' +
    fmtMoney(otDay) +
    '</b>（局內負擔部分；本薪與制度內超勤 ' +
    Math.round(HR_OT_SUB * 100) +
    '% 由市府人事預算支應）</div>' +
    '<div class="sub">市府人事補助基準 <b class="mono">' +
    H.base +
    '</b> 人；超出部分每人每日局內負擔 ' +
    HR_STAFF_DAY +
    ' 萬（裝備、保險、訓練攤提），目前每日 <b class="mono">' +
    fmtMoney(hrBurden()) +
    '</b>。新購車輛、新設分隊需要的人力越多，固定支出越高。</div>' +
    '<div class="sub">基層收入＝本薪＋超勤。勤一休一 20/4 是實務常態，超勤領滿，隊員最開心；16/8 同時上班的人少，超勤領不滿；勤二休一連續在隊，容易過勞。局方想消化超勤、多發補休：省錢，對議會也好交代（目前議會觀感 ' +
    (hrCouncilFace() >= 0 ? '+' : '') +
    hrCouncilFace().toFixed(1) +
    '）。</div>' +
    (H.stop
      ? '<div class="sub" style="color:var(--amb)"><b>停休命令中</b>：全體休假人員返隊，返隊時數計超勤，士氣 −' +
        HR_STOP_MOR +
        '，災害解除自動撤銷。</div>'
      : '') +
    '</div>';
  h +=
    '<div class="ems-skill"><div class="ems-skill-hd"><b style="color:' +
    col +
    '">基層士氣 <span class="mono">' +
    mo +
    '</span></b><span class="sub">' +
    arrow +
    ' 目標 <span class="mono">' +
    M.t +
    '</span>' +
    (why ? '（' + hrEsc(why) + '）' : '') +
    '</span></div>' +
    '<div class="ems-skill-bar"><i style="width:' +
    mo +
    '%;background:' +
    col +
    '"></i><s style="left:' +
    M.t +
    '%"></s></div>' +
    hrEvLogHTML(H) +
    '<div class="sub">士氣影響現場作業效率（每點 ±0.2%）與請假人數；低於 50 救護給藥失誤和出勤車禍變多，70 以上開車較穩。</div>' +
    '<div class="sub">隊員在現場怎麼對待民眾，局裡沒辦法逐件掌握，只能從網路輿論和民意變化察覺。</div>' +
    hrXferHTML(H) +
    '</div>';
  h += hrPolicyRow('輪休模式', 'rot', HR_ROT, H.rot, (k) => {
    const r = hrSimulate('rot', k);
    return '週 ' + Math.round(r.wk) + 'h · 每日 ' + fmtMoney(r.cost);
  });
  h += hrPolicyRow('勤中作息（勤務／休息）', 'rest', HR_REST, H.rest, (k) => {
    const r = hrSimulate('rest', k);
    return '週 ' + Math.round(r.wk) + 'h · 每日 ' + fmtMoney(r.cost);
  });
  h += hrPolicyRow('超勤加班費', 'ot', HR_OT, H.ot, (k) => '每日 ' + fmtMoney(hrSimulate('ot', k).cost));
  h +=
    '<div class="sub" style="margin:4px 0 8px">出勤時先動用清醒的當班人員；不足時喚醒勤中休息人員（延遲約 ' +
    HR_DELAY_WAKE +
    ' 秒），仍不足則該車無法出勤。平時不召回休假人員；只有災害預警或災害期間可於災害管理科下達停休命令，全體返隊（補位延遲約 ' +
    HR_DELAY_RECALL +
    ' 秒、返隊時數計超勤）。送訓、EMT-P 受訓、公務勤務與防火宣導都會佔用分隊人力。</div>';
  {
    const X = emsXEnsure();
    const st = Math.round(X.stress);
    const sc = st >= 60 ? 'var(--red)' : st >= 30 ? 'var(--amber)' : 'var(--green)';
    h +=
      '<div class="ems-skill"><div class="ems-skill-hd"><b style="color:' +
      sc +
      '">累積心理壓力 <span class="mono">' +
      st +
      '</span></b><span class="sub">超過 30 開始拉低士氣（目前 −' +
      Math.round(emsStressMor()) +
      '）</span></div><div class="ems-skill-bar"><i style="width:' +
      Math.min(100, st) +
      '%;background:' +
      sc +
      '"></i></div><div class="sub">兒童、OHCA 未恢復、大量傷患、殉職事件會累積壓力；心理支持方案與 PFA 心理急救證照可加速消化。</div></div>';
    h += hrPolicyRow('心理支持方案', 'psy', EMSX_PSY, X.psy, (k) => '每日 ' + fmtMoney(EMSX_PSY[k].cost), 'emsx');
  }
  h += cityLinkHTML('council', '議會員額審議', hrCouncilIn() + ' 天後審議 · 議會關係 ' + Math.round(hrPol()));
  h +=
    '<div class="shopg">各分隊人力</div><table class="hr-tbl"><tr><th>分隊</th><th>需求</th><th>編制</th><th>現員</th><th>當班</th><th>清醒</th><th>外出</th><th>出勤中</th></tr>';
  for (let si = 0; si < S.nst; si++) {
    const sh = hrShift(si);
    const dep = hrDeployed(si);
    const low = sh.staff < sh.auth * 0.8;
    const want = hrWant(si);
    const busy = dep > sh.on;
    h +=
      '<tr><td>' +
      hrEsc(SPOT[si] ? SPOT[si].n : '#' + si) +
      '</td><td class="mono">' +
      want +
      '</td><td class="mono"' +
      (want > sh.auth ? ' style="color:var(--red)"' : '') +
      '>' +
      sh.auth +
      '</td><td class="mono"' +
      (low ? ' style="color:var(--red)"' : '') +
      '>' +
      sh.staff +
      '</td><td class="mono">' +
      sh.on +
      '</td><td class="mono">' +
      sh.awake +
      '</td><td class="mono">' +
      sh.away +
      '</td><td class="mono"' +
      (busy ? ' style="color:var(--amb)"' : '') +
      '>' +
      dep +
      '</td></tr>';
  }
  h += '</table>';
  if (H.log.length) {
    h += '<div class="shopg">人事日誌</div>';
    for (const r of H.log)
      h +=
        '<div class="sub">第 ' +
        r.day +
        ' 天 · 超勤費 ' +
        fmtMoney(r.ot) +
        (r.short ? '（<b style="color:var(--red)">欠發</b>）' : '') +
        ' · 士氣 ' +
        Math.round(r.morale) +
        (r.quit
          ? ' · <b style="color:var(--red)">離職／調出 ' +
            r.quit +
            (r.quitTp ? '（EMT-P ' + r.quitTp + '）' : '') +
            '</b>'
          : '') +
        (r.xin
          ? ' · <b style="color:var(--grn)">調入 ' + r.xin + (r.xinTp ? '（EMT-P ' + r.xinTp + '）' : '') + '</b>'
          : '') +
        (r.q ? ' · 素質 ' + r.q : '') +
        (r.hired ? ' · 招募 ' + r.hired : '') +
        (r.arrived ? ' · 結訓分發 ' + r.arrived : '') +
        (r.tpSent ? ' · EMT-P 送考 ' + r.tpSent : '') +
        (r.tpGrad ? ' · EMT-P 結訓 ' + r.tpGrad : '') +
        (r.napSent ? ' · 轉調特搜 ' + r.napSent : '') +
        (r.napGrad ? ' · NAP 結訓 ' + r.napGrad : '') +
        (r.stop ? ' · <b style="color:var(--amb)">停休命令</b>' : '') +
        '</div>';
  }
  return h;
}

/** 議會員額審議區塊（顯示在市議會面板） */
function hqHrCouncilHTML() {
  const H = hrEnsure();
  const pol = Math.round(hrPol());
  const f = hrCouncilFrac(pol);
  const col = pol >= 60 ? 'var(--grn)' : pol >= 35 ? 'var(--amb)' : 'var(--red)';
  const R = hrReqAmount(H.req);
  let h = '<div class="shopg">議會員額審議</div>';
  // 分隊編制調整（分隊巡視頁）：上修的缺口計入本期請增，下修空出的員額留在局內機動員額
  let setN = 0;
  for (const st of H.st) if (st && st.tgt != null) setN++;
  if (setN || H.pool)
    h +=
      '<div class="sub">已調整 ' +
      setN +
      ' 個分隊的目標編制（在分隊巡視頁設定）；局內機動員額 ' +
      (H.pool | 0) +
      ' 人，分隊上修時優先動用，不必等議會。</div>';
  h +=
    '<div class="ems-skill"><div class="ems-skill-hd"><b style="color:' +
    col +
    '">議會關係 <span class="mono">' +
    pol +
    '</span></b><span class="sub">' +
    hrCouncilIn() +
    ' 天後審議 · 預估核准率 <span class="mono">' +
    Math.round(f * 100) +
    '%</span></span></div>' +
    '<div class="ems-skill-bar"><i style="width:' +
    pol +
    '%;background:' +
    col +
    '"></i><s style="left:30%"></s><s style="left:70%"></s></div>' +
    '<div class="sub">新購車輛需要的人力不會自動增加編制，須每 ' +
    HR_COUNCIL_DAYS +
    ' 天送議會審議。議會關係 25 以下不核准（25～30 保底一成五），30 以下刪減三成出缺員額，70 以上全額核准。' +
    (R.gap ? ' <b style="color:var(--red)">目前全市需求缺口 ' + R.gap + ' 人。</b>' : '') +
    '</div></div>';
  {
    const P = pubEnsure();
    const pv = Math.round(P.v);
    const last = P.hist.length ? P.hist[P.hist.length - 1] : null;
    const why = last
      ? Object.keys(last.why)
          .filter((k) => Math.abs(last.why[k]) >= 0.1)
          .map((k) => k + ' ' + (last.why[k] > 0 ? '+' : '') + last.why[k].toFixed(1))
          .join(' · ')
      : '';
    h +=
      '<div class="ems-skill"><div class="ems-skill-hd"><b>民意輿情 <span class="mono">' +
      pv +
      '</span>（' +
      pubLabel(pv) +
      '）</b><span class="sub">議會關係每日往民意值回歸 ' +
      (pol < pv ? '↗' : pol > pv ? '↘' : '→') +
      '</span></div>' +
      '<div class="sub">議會關係回歸目標＝民意 ' +
      pv +
      ' ' +
      (hrCouncilFace() >= 0 ? '+ ' : '− ') +
      Math.abs(hrCouncilFace()).toFixed(1) +
      '（帳面超勤 ' +
      Math.round(hrReportedOtWk()) +
      ' 小時／週的交代）' +
      (hazRepFace() >= 0 ? ' + ' : ' − ') +
      Math.abs(hazRepFace()).toFixed(1) +
      '（評鑑 ' +
      Math.round(S.rep) +
      ' 的帳面成績）。議會關係也決定市府預算的議會審議係數（×' +
      econPolFactor().toFixed(2) +
      '）。</div><div class="sub">由日常勤務表現累積：結案成功率、重大案件迅速結案、受困救出、OHCA 救回加分；案件逾時（重大案件加重）、弊案曝光、救護國賠扣分。' +
      (last ? '昨日 ' + (last.d > 0 ? '+' : '') + last.d.toFixed(1) + (why ? '（' + hrEsc(why) + '）' : '') : '') +
      '</div></div>';
  }
  h += hrPolicyRow(
    '本期員額提案',
    'req',
    HR_REQ,
    H.req,
    (k) => {
      const r = hrReqAmount(k);
      return r.n ? '請增 ' + r.n + ' · 預估核准 ' + Math.floor(r.n * f) : '—';
    },
    'hrplan',
  );
  for (const c of H.cLog.slice(0, 4))
    h +=
      '<div class="sub">第 ' +
      c.day +
      ' 天審議 · ' +
      (c.asked ? '請增 ' + c.asked + '、核准 ' + c.approved : '未提案') +
      (c.cut ? ' · <b style="color:var(--red)">刪減出缺 ' + c.cut + '</b>' : '') +
      ' · 議會關係 ' +
      c.pol +
      '</div>';
  return h;
}

/** 緊急救護科：EMT-P 比例政策（取代各分隊單獨招募） */
function hqEmtpPolicyHTML(si) {
  const H = hrEnsure();
  let tot = 0,
    tgt = 0,
    staff = 0;
  for (let i = 0; i < S.nst; i++) {
    tot += S.tp[i] || 0;
    tgt += hrEmtpTarget(i);
    staff += H.st[i] ? H.st[i].staff : 0;
  }
  const inTrain = H.tpPipe.length;
  let h = hrPolicyRow(
    'EMT-P 比例政策',
    'emtp',
    HR_EMTP,
    H.emtp,
    (k) => {
      const r = HR_EMTP[k].r;
      let need = 0;
      for (let i = 0; i < S.nst; i++)
        need += r && H.st[i] ? Math.max(0, Math.ceil(H.st[i].staff * r) - (S.tp[i] || 0)) : 0;
      return need ? '需招考 ' + need + ' 名 · ' + fmtMoney(need * HR_EMTP_COST) : '不需招考';
    },
    'hrplan',
  );
  h +=
    '<div class="sub" style="margin:2px 0 8px">全市 EMT-P <b class="mono">' +
    tot +
    '</b> 名（現員 ' +
    (staff ? Math.round((tot / staff) * 100) : 0) +
    '%）· 目標 ' +
    tgt +
    ' · 受訓中（離開分隊）' +
    inTrain +
    ' · 本分隊 ' +
    (S.tp[si] || 0) +
    ' 名。EMT-P 為另行特考的特殊職系，由分隊現員報考，受訓期間離開分隊勤務、結訓回原分隊；考取即同時完成 PHTLS、ACLS、TECC、ETTC。每名養成 ' +
    fmtMoney(HR_EMTP_COST) +
    '、需訓練 ' +
    HR_EMTP_DAYS +
    ' 天（' +
    HR_EMTP_HRS +
    ' 小時），每日最多錄取 ' +
    HR_EMTP_SEATS +
    ' 名；專業加給每人每日 ' +
    HR_EMTP_PAY +
    '萬' +
    '（目前每日 ' +
    fmtMoney(Math.round(tot * HR_EMTP_PAY)) +
    '）。</div>';
  return h;
}
