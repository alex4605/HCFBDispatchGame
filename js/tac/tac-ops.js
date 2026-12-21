// 戰術指揮的現場後勤：站點開設（需對應車輛或人員量能）、救護分流（檢傷、等待、後送）、職務指派
'use strict';
// 站點：需要的車種（u 為擔任的單位；media 可由到場警方擔任）、名稱、效果說明
const TAC_STN = [
  {
    k: 'icp',
    n: '指揮站',
    need: '指揮車或行動指揮車',
    codes: ['指', '41'],
    fx: '作業效率 +15%；每輛指揮車提供 2 名幕僚、行動指揮車（MCV）提供 4 名幕僚可指派職務',
  },
  {
    k: 'stage',
    n: '待命集結區',
    need: '指揮站已開設，由一名幕僚開設（佔用一個幕僚名額）',
    codes: [],
    staff: 1,
    fx: '新到小組直接在集結區整裝報到，約 2～3 秒即可派用；沒有集結區時，小組要先自行整裝（要背空氣呼吸器的案件約 10～12 秒，沒有煙火的救助案件約 3～6 秒）；幫浦組不足時自動請求增援',
  },
  {
    k: 'air',
    n: '氣瓶充填區',
    need: '救助器材車（氣瓶灌充機）',
    codes: ['71'],
    drv: 1,
    fx: '任一輛救助器材車到場即由司機自動開設（不佔用救助組）；換瓶 3 秒、不限數量。未開設前每組只有車上 2 支備用瓶，用完就無法再換瓶',
  },
  {
    k: 'rehab',
    n: '後勤照護區',
    need: '救護車或大傷巴士一輛',
    codes: ['91', '95'],
    fx: '隊員休息、補水與生命徵象監測，疲勞恢復快 5 倍',
  },
  {
    k: 'triage',
    n: '檢傷官',
    need: '救護車、大傷巴士或特搜醫療車（先選取一組救護組就由該組擔任）',
    codes: ['91', '95', '99'],
    fx: '檢傷官進場以擴音器呼叫能行走的傷患集合（約 75% 配合，其中約一成留下編成志願者協助搬運），再逐一到已知傷患處貼紅黃綠標籤（打開呼吸道、止血）；傷患集結處依顏色優先後送、裝載較快；紅色傷患惡化減緩',
  },
  {
    k: 'treat',
    n: '救護醫療站',
    need: '有 EMT-P 的救護車、大傷巴士或特搜醫療車',
    codes: ['91', '95', '99'],
    tp: 1,
    fx: '等待後送的傷患惡化減為三成（搭配升級救護器材或醫療帳篷效果更佳）',
  },
  {
    k: 'fwd',
    n: '前進指揮所',
    need: '指揮站已開設，五層以上建物，且一組屋外待命的幫浦或救助組',
    codes: ['11', '16', '57', '71', '搜'],
    fx: '設在起火層下兩層、備用氣瓶 8 支：低壓的小組就近換瓶休息，不必下到一樓',
  },
  {
    k: 'decon',
    n: '除污站',
    need: '化災車、機場化學消防車或環保署化災應變隊',
    codes: ['51', '機'],
    fx: '設在上風處的暖區；可切換乾除污（快，蒸氣與粉末、遇水反應的化學品）或濕除污（液體、腐蝕性一定要）；一次一組，其餘排隊；受污染傷患要先除污才能送醫；化災車或環保署應變隊在場時，亦可由待命幫浦／支援組操作以保留化災專責人員偵檢止漏',
  },
  {
    k: 'mdecon',
    n: '大量除污',
    need: '除污站已開設，且一輛屋外待命的幫浦車',
    codes: ['11', '16', '57'],
    fx: '兩側消防車噴霧形成沖淋通道：消防小組可同時 3 組除污；受污染民眾與傷患每人約 4 秒、同時 3 人除污',
  },
  {
    k: 'media',
    n: '聯訪處',
    need: '指揮站已開設，且警方到場或另一輛指揮車',
    codes: ['41', '警'],
    fx: '統一對媒體與家屬發布，避免扣評鑑；結案評鑑 +2',
  },
  {
    k: 'morgue',
    n: '遺體暫置處',
    need: '警方到場協助圍設或指揮站已開設（歷史性重大案件專屬）',
    codes: ['警'],
    hist: 1,
    fx: '於隱蔽方位搭設隱私圍幕與遺體暫時放置處（應與聯訪處分開），妥善安置罹難者維護尊嚴；結案評鑑 +1',
  },
];
const TAC_ROLE = [
  {
    k: 'safety',
    n: '安全官',
    fx: '在入口設置人員管制板（之後才看得到各組氣量）；自動編成 RIT、MAYDAY 時派員救援、閃燃前兆時撤出小組',
  },
  {
    k: 'water',
    n: '水源組長',
    fx: '自動佔水、送水口加壓、鄰棟周界防護；管理供水鏈：水源故障或分流時 5 秒內改接、供水不足時加派閒置幫浦車中繼、水箱見底前 3 分鐘預警、爆管修復較快',
  },
  { k: 'search', n: '搜救組長', fx: '自動派閒置的救助組搜索、雲梯救援窗口與屋頂受困者' },
  { k: 'ems', n: '救護組長', fx: '自動請求救護車、指派檢傷官與開設醫療站' },
];
const tacStnDef = (k) => TAC_STN.find((x) => x.k === k);
// 某單位是否已被站點佔用
const tacStnBusy = (B, uid) => Object.values(B.st).some((s) => s && s.u === uid);
// 可擔任站點的單位：小組須在屋外閒置；救護車不能正在裝載後送
function tacStnPick(inc, B, k, auto) {
  const d = tacStnDef(k);
  if (k === 'morgue') {
    if (!(typeof tacIsHistoric === 'function' && tacIsHistoric(inc, B)))
      return { why: '僅歷史性重大案件需開設遺體暫置處' };
    if (inc.pol === 2 || B.st.icp) return { u: null };
    return { why: '需警方到場協助圍設或先開設指揮站' };
  }
  if (k === 'media' && !B.st.icp) return { why: '需先開設指揮站' };
  if (k === 'media' && inc.pol === 2) return { u: null };
  if (k === 'fwd' && (!B.st.icp || B.F - B.bf < 5)) return { why: !B.st.icp ? '需先開設指揮站' : '五層以上建物才需要' };
  if (d.staff) {
    if (!B.st.icp) return { why: '需先開設指揮站（由幕僚開設）' };
    if (tacStaffUsed(B) >= tacRoleSlots(inc, B)) return { why: '幕僚不足（指揮車 2 名、行動指揮車 4 名）' };
    return { u: null, staff: 1 };
  }
  if (k === 'decon') {
    const hasHzEq =
      onScene(inc).some((u) => (u.code === '51' || u.code === '機') && u.st === 'work') || B.sq.some((q) => q.epa);
    if (!hasHzEq) return { why: '需要' + d.need };
    const hzActive = B.sq.filter((q) => (q.ty === 'hazmat' || q.epa) && !q.down && q.task !== 'station');
    const needHz = !!(B.chem && !B.chem.fuel && (!B.chemK || tacLeakOn(B)));
    const cleanFree = (q) =>
      !tacIn(q) && !q.down && !q.cont && !q.tmv && (q.task === 'idle' || q.task === 'rit') && !tacStnBusy(B, q.u);
    // 若還有偵檢／止漏需求，優先由屋外乾淨的幫浦／排煙／救助組操作除污站，保留化災／毒化災專責人員執行熱區作業
    if (needHz) {
      const sup = B.sq.find(
        (q) =>
          (q.ty === 'pump' || q.ty === 'vent' || q.ty === 'resc') &&
          !q.vol &&
          !q.sdb &&
          !q.tcert &&
          !q.line &&
          cleanFree(q),
      );
      if (sup) return { u: sup.u };
    }
    if (!needHz || hzActive.length >= 2) {
      const e = B.sq.find((q) => q.epa && cleanFree(q));
      if (e) return { u: e.u };
      for (const code of d.codes) {
        const u = onScene(inc).find((x) => x.code === code && x.st === 'work' && !tacStnBusy(B, x.id) && !x.load);
        const q = u && B.sq.find((x) => x.u === u.id);
        if (u && (!q || cleanFree(q))) return { u: u.id };
      }
    }
    const sup = B.sq.find(
      (q) =>
        (q.ty === 'pump' || q.ty === 'vent' || q.ty === 'resc') &&
        !q.vol &&
        !q.sdb &&
        !q.tcert &&
        !q.line &&
        cleanFree(q),
    );
    if (sup) return { u: sup.u };
    // 僅當無支援組且非自動 SOP（玩家手動開設）或已無熱區任務時，才讓唯一的化災／環保組顧站
    if (!auto || !needHz) {
      const e = B.sq.find((q) => q.epa && cleanFree(q));
      if (e) return { u: e.u };
      for (const code of d.codes) {
        const u = onScene(inc).find((x) => x.code === code && x.st === 'work' && !tacStnBusy(B, x.id) && !x.load);
        const q = u && B.sq.find((x) => x.u === u.id);
        if (u && (!q || cleanFree(q))) return { u: u.id };
      }
    }
    // 若有受污染人員或傷患且場內已無乾淨待命組可顧站，由化災車司機／既有除污器材架設簡易除污走廊，避免自鎖
    if ((!needHz || !auto) && (B.sq.some((q) => q.cont) || B.pts.some((p) => p.cont))) return { u: null, selfDcn: 1 };
    return { why: needHz ? '化災專責需留作偵檢／止漏，且無屋外待命支援組可顧除污站' : '需要屋外未受污染的待命小組' };
  }
  if (k === 'mdecon' && !B.st.decon) return { why: '需先開設除污站' };
  // 檢傷官：玩家選取中的救護組優先；救護組在場內待命也可以（不必回到車旁）
  if (k === 'triage') {
    const okQ = (q) => !q || (!q.down && !q.carry && !q.cont && !q.tmv && (q.task === 'idle' || q.task === 'hold'));
    const sel = !auto && typeof TAC !== 'undefined' && TAC.sq != null ? B.sq.find((x) => x.u === TAC.sq) : null;
    if (sel && d.codes.includes(sel.code)) {
      const u = S.units.find((x) => x.id === sel.u);
      if (u && !u.load && !tacStnBusy(B, u.id) && okQ(sel)) return { u: u.id };
    }
    for (const code of d.codes)
      for (const u of onScene(inc)) {
        if (u.code !== code || u.st !== 'work' || tacStnBusy(B, u.id) || u.load) continue;
        if (okQ(B.sq.find((x) => x.u === u.id))) return { u: u.id };
      }
    return { why: '需要' + d.need + '，且人員沒有在作業或搬運中' };
  }
  for (const code of d.codes)
    for (const u of onScene(inc)) {
      if (u.code !== code || u.st !== 'work' || tacStnBusy(B, u.id) || u.load) continue;
      if (d.drv) return { u: u.id }; // 由司機操作，不看小組狀態
      if (d.tp && !u.tp && u.code !== '99') continue;
      const q = B.sq.find((x) => x.u === u.id);
      if (q && (tacIn(q) || q.down || q.cont || (q.task !== 'idle' && q.task !== 'rit') || q.tmv)) continue; // 受污染的小組要先除污
      return { u: u.id };
    }
  return { why: '需要' + d.need };
}
function tacStnOpen(inc, B, k, quiet) {
  if (B.st[k]) return true;
  const r = tacStnPick(inc, B, k, !!quiet);
  if (r.why) {
    if (!quiet) msg = tacStnDef(k).n + '：' + r.why;
    return false;
  }
  const hSide =
    k === 'stage' && inc.hist && inc.hist.stageSide
      ? inc.hist.stageSide
      : inc.hist && inc.hist.zones && inc.hist.zones[k]
        ? inc.hist.zones[k]
        : B.arr;
  B.st[k] = { u: r.u, side: hSide, t: S.t, staff: r.staff || 0 };
  if (k === 'morgue' && inc.hist && inc.hist.morgue) {
    inc.hist.morgue.open = 1;
    if (inc.hist.morgue.exposed > 0) {
      inc.hist.morgue.bodies += inc.hist.morgue.exposed;
      inc.hist.morgue.exposed = 0;
    }
  }
  if (r.staff) {
    tacEvt(inc, B, 'milestone', '開設' + tacStnDef(k).n);
    radio(inc, '指揮站', tacStnDef(k).n + '由幕僚於' + TAC_SDN[hSide] + '側開設完成，後續到場小組至集結區報到。');
    return true;
  }
  if (r.selfDcn) {
    tacEvt(inc, B, 'milestone', '開設' + tacStnDef(k).n);
    radio(inc, '現場', tacStnDef(k).n + '已架設完成（由化災器材／司機支援），受污染人員可前往除污。');
    return true;
  }
  if (k === 'air') B.airOff = 0;
  if (tacStnDef(k).drv) {
    const u = S.units.find((x) => x.id === r.u);
    tacEvt(inc, B, 'milestone', '開設' + tacStnDef(k).n);
    const cpId = u && u.cfg && u.cfg.body ? u.cfg.body.comp : 'mech';
    const cpNm =
      cpId === 'digital' ? '數位空壓機（極速自動灌充）' : cpId === 'elec' ? '電動空壓機（高速灌充）' : '機械空壓機';
    radio(inc, u ? u.cs : '現場', (u ? u.cs + '司機' : '司機') + '開設氣瓶充填區，' + cpNm + '運轉，各組可前來換瓶。');
    for (const q of B.sq) if (q.refill === 'none') q.refill = null;
    return true;
  }
  if (k === 'triage' && r.u != null) {
    tacEvt(inc, B, 'milestone', '指派檢傷官');
    tacTriStart(inc, B, r.u);
    return true;
  }
  const q = B.sq.find((x) => x.u === r.u);
  if (q) {
    q.task = 'station';
    q.stn = k;
    q.prev = null;
  }
  tacEvt(inc, B, 'milestone', '開設' + tacStnDef(k).n);
  if (k === 'fwd' && q) {
    B.fwd = { f: B.fwdF, stock: 8 };
    q.task = 'fwdgo';
    q.tf = B.fwd.f;
    q.tc = 0;
    q.ent = null;
    radio(inc, q.cs, '攜帶備用氣瓶前往' + tacFlr(B, B.fwd.f) + '設置前進指揮所。');
    return true;
  }
  const u = S.units.find((x) => x.id === r.u);
  const t99 = u && u.code === '99' && u.cfg && u.cfg.body ? u.cfg.body.medtent : 'tent';
  const tentNm = t99 === 'neg_tent' ? '速充式負壓帳' : t99 === 'canopy' ? '醫療天幕' : '醫療帳篷';
  const tentNote =
    u && u.code === '99' && (k === 'triage' || k === 'treat') ? '，已搭設' + tentNm + '並展開大傷包' : '';
  radio(
    inc,
    u ? u.cs : q ? q.cs : '110',
    tacStnDef(k).n +
      '開設完成' +
      (u || q ? '，由本車人員負責' + tentNote : k === 'morgue' ? '，已架設隱私圍幕與警戒區' : '，由到場警方協助') +
      '。',
  );
  return true;
}
function tacStnClose(inc, B, k, why) {
  const s = B.st[k];
  if (!s) return;
  delete B.st[k];
  if (k === 'morgue' && inc.hist && inc.hist.morgue) {
    const Bs = typeof tacHistBoards === 'function' ? tacHistBoards(inc) : [B];
    inc.hist.morgue.open = Bs.some((b) => b && b.st && b.st.morgue) ? 1 : 0;
  }
  if (k === 'triage') tacTriStop(inc, B);
  const q = B.sq.find((x) => x.u === s.u);
  if (q && (q.task === 'station' || q.task === 'fwdgo')) {
    q.task = 'idle';
    q.stn = null;
  }
  if (k === 'fwd') B.fwd = null;
  radio(inc, '受理', tacStnDef(k).n + (why || '撤除') + '。');
  if (k === 'icp') for (const r in B.role) B.role[r] = 0;
}
// 幕僚使用數：職務與由幕僚開設的站點（集結區）
const tacStaffUsed = (B) =>
  Object.values(B.role).filter(Boolean).length + TAC_STN.filter((d) => d.staff && B.st[d.k]).length;
// 職務名額：指揮站開設後，每輛在場指揮車 2 名；資通後勤義消在場可額外提供幕僚協勤（最多 +2）
function tacRoleSlots(inc, B) {
  if (!B.st.icp) return 0;
  const pool = inc.hist && B.st.icp.histOv && typeof tacSecRaw === 'function' ? tacSecRaw(inc) : onScene(inc);
  let vehSlots = pool
    .filter((u) => u.st === 'work')
    .reduce((a, u) => a + (u.code === '41' ? 2 : u.code === '指' ? 4 + (u.vstats && u.vstats.cmdWall ? 1 : 0) : 0), 0);
  if (inc.hist && B.st.icp.histOv && vehSlots < 2) vehSlots = 2;
  const logBonus = Math.min(2, B.volLog || 0);
  return vehSlots + logBonus;
}
function tacRoleSet(inc, B, k, on) {
  if (on && !B.role[k]) {
    if (tacStaffUsed(B) >= tacRoleSlots(inc, B)) {
      msg = B.st.icp ? '幕僚不足（指揮車 2 名、行動指揮車 4 名）' : '需先開設指揮站';
      return;
    }
    B.role[k] = 1;
    radio(inc, '受理', '指派' + TAC_ROLE.find((x) => x.k === k).n + '。');
  } else if (!on && B.role[k]) {
    B.role[k] = 0;
    radio(inc, '受理', '解除' + TAC_ROLE.find((x) => x.k === k).n + '。');
  }
}
// 人員管制板：安全官就位約 10 秒後設好，或指揮站具備「遙測管制站／指揮螢幕牆」時自動啟用電子管制
const tacAcc = (B) => !!((B.role.safety && B.accT >= 10) || (B.st.icp && B._teleBoard));
// 每幀：站點人員仍在場、聯訪處、集結區增援、人員管制板
function tacStnStep(inc, B, dt) {
  B._teleBoard =
    B.st.icp &&
    onScene(inc).some((u) => u.st === 'work' && (u.code === '41' || u.code === '指') && u.vstats && u.vstats.teleBoard)
      ? 1
      : 0;
  if (B.role.safety) {
    const was = B.accT || 0;
    B.accT = was + dt;
    if (was < 10 && B.accT >= 10) {
      const e = B.ents.find((x) => x.side === B.arr) || B.ents[0];
      radio(
        inc,
        '安全官',
        '已於' + (e ? TAC_SDN[e.side] + '側' : '') + '入口設置人員管制板，開始登錄各組入室時間與氣量。',
      );
      tacEvt(inc, B, 'milestone', '設置人員管制板');
    }
  } else B.accT = 0;
  // 安全官無線電：偶爾詢問入室小組的入室時間與殘餘氣量（不影響遊戲，增加臨場感）
  if (tacAcc(B) && !B.done) {
    if (B.chat && S.t >= B.chat.t) {
      const q = B.sq.find((x) => x.u === B.chat.u);
      B.chat = null;
      if (q && tacIn(q) && !q.down) {
        const p = Math.max(5, Math.round((q.air * 100) / 5) * 5),
          bar = Math.round((q.air * 300) / 10) * 10;
        radio(
          inc,
          q.cs,
          '收到，' +
            q.cs +
            ' 在' +
            tacNm(B, q.f, q.c) +
            '，殘餘氣量約 ' +
            bar +
            ' bar（' +
            p +
            '%）' +
            (q.air < 0.5 ? '，準備撤出換瓶。' : '，繼續作業。'),
        );
      }
    }
    B.chatT = (B.chatT === undefined ? 45 : B.chatT) - dt;
    if (B.chatT <= 0 && !B.chat) {
      B.chatT = 50 + rng() * 50;
      const qs = B.sq.filter(
        (q) =>
          tacIn(q) &&
          !q.down &&
          q.inT &&
          S.t - q.inT > 60 &&
          q.ty !== 'robot' &&
          q.ty !== 'ems' &&
          (!q.chatAt || S.t - q.chatAt > 120),
      );
      if (qs.length) {
        const q = qs[Math.floor(rng() * qs.length)],
          m = Math.floor(((S.t - q.inT) * TAC_RT) / 60),
          sec = 0;
        q.chatAt = S.t;
        radio(
          inc,
          '安全官',
          q.cs + '，你們已入室 ' + m + ' 分' + (sec ? ' ' + sec + ' 秒' : '') + '，請回報殘餘氣量。',
        );
        B.chat = { t: S.t + 3 + rng() * 3, u: q.u };
      }
    }
  }
  // 氣瓶充填區：任一輛救助器材車到場即由司機自動開設（指揮官手動撤除後不再自動開設）
  if (!B.st.air && !B.airOff && onScene(inc).some((u) => u.code === '71' && u.st === 'work'))
    tacStnOpen(inc, B, 'air', 1);
  // ROE 自動開設指揮站（41／行動指揮車到場）與依幕僚優先序自動分派
  if (!B.done && typeof tacRoe === 'function') {
    const roe = tacRoe(B);
    if (
      roe.autoIcp &&
      !B.st.icp &&
      !B.icpOff &&
      onScene(inc).some((u) => (u.code === '41' || u.code === '指') && u.st === 'work')
    )
      tacStnOpen(inc, B, 'icp', 1);
    if (B.st.icp && tacStaffUsed(B) < tacRoleSlots(inc, B)) {
      // 無火煙的場景不需要水源組長；醫療大傷場把救護組長排第一
      const noW = tacNoFire(B) && !B.chem,
        medF = tacEmsKind(inc.k) === 'full';
      const ord = roe.staffOrder
        .filter((k) => !(noW && k === 'water'))
        .sort((a, b) => (medF ? +(b === 'ems') - +(a === 'ems') : 0));
      for (const k of ord) {
        if (tacStaffUsed(B) >= tacRoleSlots(inc, B)) break;
        if (roe.staffEn && roe.staffEn[k] === false) continue;
        if (B.staffOff && B.staffOff[k]) continue;
        if (k === 'stage') {
          if (!B.st.stage) tacStnOpen(inc, B, 'stage', 1);
        } else if (!B.role[k]) tacRoleSet(inc, B, k, true);
      }
    }
  }
  for (const k of Object.keys(B.st)) {
    const s = B.st[k];
    if (!s || s.histOv) continue;
    if (s.staff) {
      if (!B.st.icp) tacStnClose(inc, B, k, '指揮站撤除，幕僚撤離');
      continue;
    }
    if (s.u !== null && !B.sq.some((q) => (q.epa || q.vol || q.sdb || q.tcert) && q.u === s.u)) {
      const u = S.units.find((x) => x.id === s.u);
      if (!u || u.inc !== inc.id || u.st !== 'work') tacStnClose(inc, B, k, '人員離場，站點關閉');
    } else if (k === 'media' && inc.pol !== 2) tacStnClose(inc, B, k, '警方離場，關閉');
  }
  // 沒有聯訪處：有受困者的案件，媒體與家屬聚集，第 90 秒起每 90 秒扣評鑑（最多 4 次）
  // 警方到場：由警方協助自動開設聯訪處（不必先開設指揮站；結案評鑑只 +1，自己開設的 +2）
  if (inc.pol === 2 && !B.st.media && !B.done && B.vtot) {
    B.st.media = { u: null, side: B.arr, t: S.t, staff: 0, auto: 1 };
    tacEvt(inc, B, 'milestone', '警方協助開設聯訪處');
    radio(inc, '110', '警方協助於' + TAC_SDN[B.arr] + '側封鎖線外開設聯訪處，統一對媒體與家屬發布。');
  }
  if (B.vtot && !B.st.media && !B.done) {
    B.mediaT = (B.mediaT || 90) - dt;
    if (B.mediaT <= 0) {
      B.mediaT = 90;
      if ((B.mediaN || 0) < 4) {
        B.mediaN = (B.mediaN || 0) + 1;
        S.rep -= 1;
        radio(inc, '受理', '媒體與家屬在封鎖線外聚集詢問，現場沒有聯訪處統一發布（評鑑 -1）。');
      }
    }
  }
  // 集結區：沒有屋外待命的幫浦組又還有火點，請求增派一輛幫浦車
  if (B.st.stage) {
    B.stgT = (B.stgT || 20) - dt;
    if (B.stgT <= 0) {
      B.stgT = 60;
      const burning = B.cells.filter((x) => x.ty === 'room' && x.h > 0.3).length >= 3 && S.t - B.st.stage.t > 60,
        spare = B.sq.some((q) => q.ty === 'pump' && !tacIn(q) && q.task === 'idle' && !q.tmv);
      if (burning && !spare && !inc.req) {
        inc.req = { t: 'need', s: '集結區已無待命幫浦組，請求增派幫浦車一輛。', c: '11', als: 0, cs: '集結區' };
        inc.reqT = 22;
        radio(inc, '集結區', '集結區已無待命幫浦組，請求增派幫浦車一輛。');
      }
    }
  }
}
// 救出的受困者：依受困時的狀況檢傷（紅、黃、綠），在傷患集結處等待救護車後送
// 若為可自行行走且無化災污染、生命徵象穩定之民眾（opt.walk），僅低機率需要救護車；不需送醫者直接安全疏散、不佔用現場救護車需求
function tacPatient(inc, B, vh, who, cont, opt) {
  const v = vh === undefined ? 0.75 : vh;
  if (opt && opt.walk && !cont && !inc.train && v >= 0.55) {
    const pAmb = v >= 0.85 ? 0.15 : v >= 0.7 ? 0.25 : 0.38;
    if (rng() >= pAmb) {
      B.resc++;
      B.noTx = (B.noTx || 0) + 1;
      if (typeof TAC !== 'undefined' && TAC.open && TAC.id === inc.id && typeof sfxRescue === 'function') sfxRescue();
      tacEvt(inc, B, 'victim', '安全疏散可行動民眾 1 名（無明顯傷勢，免送醫）');
      radio(inc, who || '現場', '已引導可行動民眾 1 名安全撤出，經現場評估無明顯傷勢、免送醫（不佔用救護車）。');
      return false;
    }
  }
  const sev = v < 0.45 ? 'red' : v < 0.8 ? 'yellow' : 'green';
  if (inc && inc.hist && typeof tacHistMedPush === 'function') {
    tacHistMedPush(inc, B, { sev, hp: Math.min(1, v + 0.15), cont: cont || 0 });
  } else {
    B.pts.push({ id: (B.pid = (B.pid || 0) + 1), sev, hp: Math.min(1, v + 0.15), t: S.t, cont: cont || 0 });
  }
  B.resc++;
  if (typeof TAC !== 'undefined' && TAC.open && TAC.id === inc.id && typeof sfxRescue === 'function') sfxRescue();
  if (cont) radio(inc, '救護組', '救出的受困者受化學品污染，要先除污才能後送。');
  tacEvt(inc, B, 'victim', (opt && opt.walk ? '疏散民眾 1 名需送醫（' : '救出受困者 1 名（') + TAC_SEVN[sev] + '）');
  radio(
    inc,
    who || '現場',
    (opt && opt.walk ? '引導可行動民眾 1 名撤出，有輕微不適／嗆傷需救護車評估（' : '救出受困者 1 名（') +
      { red: '紅色・危急', yellow: '黃色・嚴重', green: '綠色・輕傷' }[sev] +
      (inc && inc.hist ? '），已轉送至總覽醫療站進行後送登記。' : '），送至傷患集結處。'),
  );
  return true;
}
const TAC_SEVN = { red: '紅', yellow: '黃', green: '綠' },
  TAC_SEVP = { red: 0, yellow: 1, green: 2 };
function tacEMS(inc, B, dt) {
  // 等待中惡化：醫療站處置可大幅減緩，檢傷官也能減緩紅色；91 升級監視器／IVIO 輸液包與 99 醫療帳篷進一步穩固傷患
  const emsG = typeof hqGearStats === 'function' ? hqGearStats().ems : null;
  let bestStab = emsG ? emsG.stabMult : 1,
    bestTri = 1,
    bestTent = 1,
    bestStair = emsG ? emsG.stairMult : 1,
    bestBed = 1;
  for (const u of onScene(inc)) {
    if (u.st === 'work' && u.vstats) {
      const stStab =
        (u.vstats.emsStab || 1) * (emsG ? emsG.stabMult : 1) * (u.code === '95' && u.vstats.negPress ? 0.9 : 1);
      if (stStab < bestStab) bestStab = stStab;
      if (u.vstats.triSpd > bestTri) bestTri = u.vstats.triSpd;
      const stStair = (u.vstats.stairMult || 1) * (emsG ? emsG.stairMult : 1);
      if (stStair < bestStair) bestStair = stStair;
      if (u.vstats.bedSlowMult && u.vstats.bedSlowMult < bestBed) bestBed = u.vstats.bedSlowMult;
      if (u.code === '99' && u.vstats.tentMult > bestTent)
        bestTent = u.vstats.tentMult * (u.vstats.negPress ? 1.15 : 1);
    }
  }
  B._stairMult = bestStair;
  B._bedSlowMult = bestBed;
  const has99 =
    B.sq.some((q) => q.ty === 'med' && !tacIn(q)) || onScene(inc).some((u) => u.code === '99' && u.st === 'work');
  const hmTreat = typeof tacHistTreatMult === 'function' ? tacHistTreatMult(inc, B) : 1;
  for (const p of B.pts.slice()) {
    let r = p.sev === 'red' ? 0.006 : p.sev === 'yellow' ? 0.0018 : 0;
    if (B.st.treat) r *= 0.3 * hmTreat;
    else if (B.st.triage && p.sev === 'red') r *= 0.75 * Math.min(1.2, Math.max(0.9, hmTreat));
    if (bestStab < 1) r *= bestStab;
    if (has99) r *= 0.42 / bestTent; // 特搜醫療組（大傷包＋醫療帳篷／負壓帳）在場：現場醫療處置與帳篷收治
    p.hp -= dt * r;
    if (p.sev === 'yellow' && p.hp < 0.4) {
      p.sev = 'red';
      radio(inc, '救護組', '一名黃色傷患惡化為紅色。');
    }
    if (p.hp <= 0) {
      B.pts.splice(B.pts.indexOf(p), 1);
      B.lost++;
      B.dws = (B.dws || 0) + 1;
      S.rep -= 3;
      radio(inc, '救護組', '一名傷患在現場等待後送期間死亡（評鑑 -3）。');
      tacEvt(inc, B, 'danger', '傷患等待後送期間死亡');
      if (S.rep <= 0) {
        S.rep = 0;
        S.over = true;
      }
    }
  }
  // 歷史性案件由總覽集中醫療站（tacHistMedStep）統一裝載後送；作業區僅於無集中佇列時才處理舊有路邊載運
  if (inc && inc.hist && !B.pts.length && typeof tacHistMedStep === 'function') {
    B.ambT = (B.ambT || 0) - dt;
    return;
  }
  // 救護車／大傷巴士裝載與後送（95 大傷巴士一次可載運 6 名傷患）
  const evM = typeof tacHistEvacMult === 'function' ? tacHistEvacMult(inc) : 1;
  for (const u of onScene(inc)) {
    if (!isAmb(u) || u.st !== 'work' || tacStnBusy(B, u.id)) continue;
    if (u.load > 0) {
      u.load -= dt;
      if (u.load <= 0) {
        u.load = 0;
        const th = toHosp(u);
        if (th.p) {
          const n = u.carryP.length,
            red = u.carryP.some((p) => p.sev === 'red');
          tacSfx(B, 'ambClose');
          u.path = th.p;
          u.st = 'tx';
          u.txT = 0;
          unpark(u);
          if (inc.train && u.trainee) u.trInc = inc.id;
          u.inc = null;
          B.tx = (B.tx || 0) + n;
          tacEvt(inc, B, 'victim', u.cs + ' 載運傷患 ' + n + ' 名送醫');
          radio(
            inc,
            u.cs,
            '載運傷患 ' + n + ' 名' + (red ? '（含紅色）' : '') + '離開現場，前往' + (th.h ? th.h.n : '醫院') + '。',
          );
        } else {
          B.pts.push(...u.carryP);
        }
        u.carryP = null;
      }
      continue;
    }
    if (!B.pts.length) continue;
    // 有檢傷官才依傷勢排序，否則照救出先後
    const q = (
      B.st.triage ? B.pts.slice().sort((a, b) => TAC_SEVP[a.sev] - TAC_SEVP[b.sev] || a.t - b.t) : B.pts.slice()
    ).filter((p) => !(p.cont > 0));
    // 沒有除污站：受污染傷患等 60 秒後由救護組就地粗除污（脫除外衣、清水沖洗）再後送
    if (!B.st.decon) {
      let g = 0;
      for (const p of B.pts)
        if (p.cont > 0) {
          p.ct = p.ct || S.t;
          if (S.t - p.ct > 60) {
            p.cont = 0;
            g++;
          }
        }
      if (g) radio(inc, u.cs, '沒有除污站，就地為 ' + g + ' 名受污染傷患粗除污（脫除外衣、清水沖洗）後後送。');
    }
    if (!q.length) {
      if (B.pts.some((p) => p.cont > 0) && !B.st.decon && S.t - (B.contW || -99) > 60) {
        B.contW = S.t;
        radio(
          inc,
          u.cs,
          '傷患集結處有受污染的傷患，要先除污才能上救護車：請開設除污站（化災車），否則約 1 分鐘後就地粗除污再後送。',
        );
      }
      continue;
    }
    if (!tacEmsLoadOK(inc, B, u)) continue; // 救護組還在場內作業，等收隊再裝載
    const take =
      u.code === '95' ? q.slice(0, 6) : q[0].sev !== 'red' && q[1] && q[1].sev !== 'red' ? [q[0], q[1]] : [q[0]];
    for (const p of take) B.pts.splice(B.pts.indexOf(p), 1);
    {
      const cn = take.filter((p) => p.cont > 0).length;
      if (cn) {
        B.ctx = (B.ctx || 0) + cn;
        S.rep -= cn;
        tacEvt(inc, B, 'warn', '受污染傷患未除污即送醫（' + u.cs + '）');
        radio(inc, '受理', u.cs + '載運未除污的受污染傷患，救護車與急診受到污染（評鑑 -' + cn + '）！');
      }
    }
    const lm =
      ((u.vstats ? (u.vstats.loadMult || 1) * (u.vstats.stairMult || 1) : 1) *
        (emsG ? emsG.loadMult * emsG.stairMult : 1) *
        (u.volEms ? 0.72 : 1) *
        evM *
        (typeof tacRoadLoadM === 'function' ? tacRoadLoadM(B, u) : 1)) /
      bestTri;
    u.carryP = take;
    tacSfx(B, 'ambOpen');
    u.load = (u.code === '95' ? (B.st.triage ? 6 : 9) : B.st.triage ? 4 : 7) * lm;
  }
  B.ambT = (B.ambT || 0) - dt;
}
// 請求救護車（玩家按鈕或救護組長自動）
function tacAmbReq(inc, B, quiet) {
  if (inc.req) {
    if (!quiet) msg = '已有一則現場請求等待回覆';
    return false;
  }
  const histQ = inc.hist && inc.hist.med ? inc.hist.med.queue : [];
  const totN = B.pts.length + histQ.length;
  const red = B.pts.some((p) => p.sev === 'red') || histQ.some((p) => p.sev === 'red');
  inc.req = {
    t: 'need',
    s:
      (inc.hist ? '總覽醫療站與作業區共 ' : '現場傷患 ') +
      totN +
      ' 名待送醫，請求增派救護車' +
      (red ? '（含 EMT-P）' : '') +
      '。',
    c: '91',
    als: red ? 1 : 0,
    cs: inc.hist ? '醫療站' : '救護組',
  };
  inc.reqT = 22;
  radio(inc, inc.hist ? '醫療站' : '救護組', inc.req.s);
  B.ambT = 40;
  return true;
}
const tacAmbFree = (inc, B) =>
  onScene(inc)
    .filter((u) => isAmb(u) && u.st === 'work' && !tacStnBusy(B, u.id) && !u.load)
    .reduce((a, u) => a + (u.code === '95' ? 3 : 1), 0);
// 現場民眾：剛到場時有避難出來的住戶或管理員可詢問屋內資訊（答案可能不完全正確）
const TAC_ASK = [
  { k: 'who', q: '裡面還有人嗎？在哪裡？' },
  { k: 'fire', q: '火是從哪裡燒起來的？' },
  { k: 'gas', q: '裡面有瓦斯桶或危險物品嗎？' },
  { k: 'lock', q: '門有沒有鎖？有鑰匙嗎？' },
  { k: 'layout', q: '樓上住幾戶？樓梯在哪？' },
];
// 依情境調整指揮官提問用語，避免非火災案件問「火是從哪裡燒起來的？」
function tacAskQ(B, k) {
  {
    const o = typeof TAC_CIV_KIND !== 'undefined' && TAC_CIV_KIND[B.k];
    if (o && o.q && o.q[k]) return o.q[k];
  }
  if (k === 'who')
    return B.water
      ? '落水／受困大概有幾個人？最後看到在哪裡？'
      : B.rtf
        ? '裡面還有多少人沒出來？有傷患嗎？'
        : B.out
          ? '現場還有多少人受困或受傷？'
          : '裡面還有人嗎？在哪裡？';
  if (k === 'fire')
    return B.water
      ? '落水者最後出現在哪裡？水流往哪邊？'
      : B.rtf
        ? '嫌犯目前在哪裡？持有什麼武器？'
        : B.chem
          ? '是哪裡在洩漏？有聞到什麼氣味嗎？'
          : tacNoFire(B)
            ? '事發位置在哪裡？現場狀況怎麼樣？'
            : '火是從哪裡燒起來的？';
  if (k === 'gas') return tacNoFire(B) ? '現場有漏氣、漏電或危險物品嗎？' : '裡面有瓦斯桶或危險物品嗎？';
  if (k === 'lock') return B.out ? '現場周邊動線有沒有封閉或障礙？' : '門有沒有鎖？有鑰匙嗎？';
  if (k === 'layout')
    return B.water ? '哪邊可以讓救生艇下水或接近岸邊？' : B.out ? '場區動線和出入口怎麼走？' : '樓上住幾戶？樓梯在哪？';
  return (TAC_ASK.find((x) => x.k === k) || {}).q || '';
}
function tacCivInit(inc, B) {
  B.civ = { n: 1 + (rng() < 0.5 ? 1 : 0), asked: {}, until: S.t + 240, log: null };
}
// 現場民眾的身分（依建物用途或案類）
function tacCivWho(inc) {
  const k = inc.k;
  if (inc.tac && inc.tac.sdb) return '自衛消防隊';
  return /nursing|hospfire/.test(k)
    ? '護理人員'
    : /fact|warehouse|chemfire|tinfire|wastefire|majorind|gasstn|chem|machine/.test(k)
      ? '員工'
      : /dept|market/.test(k)
        ? '店員'
        : /dorm/.test(k)
          ? '移工'
          : /drown|swift|flood|rip|fishing|diveacc/.test(k)
            ? '目擊民眾'
            : /active|hostage|standoff/.test(k)
              ? '逃出民眾'
              : /rtc|pileup|buscrash|kidcar|car/.test(k)
                ? '目擊駕駛'
                : /train/.test(k)
                  ? '站務員'
                  : /schoollab/.test(k)
                    ? '老師'
                    : /pool/.test(k)
                      ? '救生員'
                      : /crane|sinkhole|sewer|confined|drainfall/.test(k)
                        ? '工班領班'
                        : /crowd|elec|powerline|foodpois/.test(k)
                          ? '現場人員'
                          : /hifire|skyscraper|lift|height|balcony|forced/.test(k)
                            ? '管理員'
                            : '住戶';
}
// 進入戰術畫面時，民眾先主動描述現場基本狀況（像 119 報案通話）；之後的詢問也接在同一段對話
function tacCivOpen(inc, B) {
  if (!B.civ || B.civ.log) return;
  const L = (B.civ.log = []),
    who = tacCivWho(inc),
    say = (s) => {
      L.push({ w: '民', s });
      inc.log.push({ w: '民', s: '（現場' + who + '）' + s, t: S.t - inc.t0 });
    },
    me = (s) => {
      L.push({ w: '場', s });
      inc.log.push({ w: '場', s: '（現場指揮官）' + s, t: S.t - inc.t0 });
    };
  me('我是消防隊現場指揮官，' + (B.out ? '現場' : '裡面') + '的狀況可以跟我說嗎？');
  if (B.sdb && !B.sc) {
    for (const s of tacSdbOpen(B)) say(s);
    me('收到，請自衛消防編組到指揮站待命，協助引導。');
    B.civ.next = S.t + 5;
    return;
  }
  if (B.sc) {
    for (const s of tacScCiv(inc, B, 'open')) say(s);
    me('收到，請先退到安全的地方，有其他狀況再告訴我們。');
    B.civ.next = S.t + 5;
    return;
  }
  if (B.hoax) {
    say(
      inc.k === 'smokerep'
        ? '停電後' +
            tacFlr(B, B.hint >= 0 ? B.hint : B.of) +
            '那邊一直冒白煙，還有轟轟的引擎聲，黑漆漆的不確定是不是發電機。'
        : '我只是聞到燒焦味，有人說' + tacFlr(B, B.hint >= 0 ? B.hint : B.of) + '在冒煙，我自己沒看到火。',
    );
    me('收到，我們會逐層查證，請先在外面等。');
    return;
  }
  if (tacNoFire(B)) {
    say('聽見' + tacFlr(B, B.hint >= 0 ? B.hint : B.of) + '住警器一直在響，但沒有看到煙或火光，敲門都沒人應。');
    me('收到，我們馬上上樓查證並確認住戶安全。');
    B.civ.next = S.t + 5;
    return;
  }
  const f = rng() < 0.85 ? B.of : Math.max(B.bf, Math.min(B.F - 1, B.of + (rng() < 0.5 ? -1 : 1)));
  const st = B.cells.filter((x) => x.ty === 'stair' && x.s > 0.3).length;
  let s =
    (f < B.bf ? '地下室' : tacFlr(B, f)) +
    '在燒，' +
    (B.cells.some((x) => x.h > 0.5) ? '看得到火光，' : '') +
    (st ? '樓梯間都是煙，' : '煙很大，') +
    '我是從' +
    (f > B.bf ? '樓梯' : '門口') +
    '跑出來的。';
  say(s);
  say(
    B.vtot > 0
      ? rng() < 0.65
        ? '裡面好像還有人沒出來！拜託快一點！'
        : '我不確定大家有沒有都出來。'
      : rng() < 0.8
        ? '我們這邊的人都出來了。'
        : '不知道樓上還有沒有人。',
  );
  if (B.gas !== undefined && rng() < 0.35) say('廚房好像有瓦斯桶，要小心。');
  me('收到，請先退到警戒線外，有其他狀況再告訴我們。');
  B.civ.next = S.t + 5;
}
// 對談自動進行：指揮官每隔約 6 秒依序追問下一個問題（不需玩家按按鈕），民眾離開或問完為止
function tacCivStep(inc, B) {
  if (!tacCivOn(B)) return;
  if (!B.civ.log) {
    tacCivOpen(inc, B);
    return;
  }
  if (S.t < (B.civ.next || 0)) return;
  const a = TAC_ASK.find((x) => !B.civ.asked[x.k]);
  if (!a) return;
  tacAsk(inc, B, a.k);
  B.civ.next = S.t + 6;
}
const tacCivOn = (B) => B.civ && S.t < B.civ.until && Object.keys(B.civ.asked).length < TAC_ASK.length;
function tacAsk(inc, B, k) {
  if (!tacCivOn(B) || B.civ.asked[k]) return;
  B.civ.asked[k] = 1;
  tacCivOpen(inc, B);
  const who = tacCivWho(inc),
    say = (s) => {
      B.civ.log.push({ w: '民', s });
      inc.log.push({ w: '民', s: '（現場' + who + '）' + s, t: S.t - inc.t0 });
    },
    Q = tacAskQ(B, k);
  B.civ.log.push({ w: '場', s: Q });
  inc.log.push({ w: '場', s: '（現場指揮官）' + Q, t: S.t - inc.t0 });
  if (B.sc) {
    const a = tacScCiv(inc, B, k);
    if (a) say(a);
    return;
  }
  if (B.sdb) {
    const a = tacSdbAsk(inc, B, k);
    if (a) {
      say(a);
      return;
    }
  }
  if (k === 'who') {
    const rs = B.cells.filter((x) => x.ty === 'room' && x.vic + x.hid > 0),
      told = [];
    for (const x of rs)
      if (rng() < 0.75) {
        x.rep = 1;
        told.push(tacNm(B, x.f, x.c));
      }
    if (rng() < 0.15) {
      const x = pick(B.cells.filter((y) => y.ty === 'room' && !y.vic && !y.hid));
      if (x) {
        x.rep = 1;
        told.push(tacNm(B, x.f, x.c));
      }
    }
    if (B.roofV) told.push('頂樓屋頂（有人往上跑）');
    say(
      told.length
        ? '我知道還有人在' + told.join('、') + '，拜託快去救！'
        : B.hoax
          ? '應該沒有人，我們都出來了，我也沒看到火。'
          : '我們這戶都出來了，其他人我不確定。',
    );
  } else if (k === 'fire') {
    if (B.hoax) {
      say('我沒看到火，只是聞到怪味道，有人說那層在冒煙。');
      return;
    }
    if (tacNoFire(B)) {
      B.ocKnown = 1;
      say('通報的位置就在' + tacNm(B, B.of, B.oc) + '，沒有看到火或煙，但敲門沒人回應。');
      return;
    }
    const oc = rng() < 0.85 ? B.oc : B.L.N[B.oc].nb.find((o) => B.L.N[o].ty === 'room') || B.oc;
    B.ocKnown = 1;
    const nm = tacNm(B, B.of, oc);
    say(
      '是從' +
        nm +
        (tacK(B, B.of, oc) === 'kitchen' && !nm.includes('廚房') ? '（廚房）' : '') +
        '那邊燒起來的，煙很大。',
    );
  } else if (k === 'gas') {
    if (B.gas !== undefined) {
      B.gasK = 1;
      say('有！' + tacNm(B, B.gasF, B.gas) + '有一桶瓦斯，你們要小心。');
    } else say(tacNoFire(B) ? '沒有聞到瓦斯味，也沒有看到漏電或危險物品。' : '應該沒有，這棟都是天然氣管線。');
  } else if (k === 'lock') {
    if (B.openPerim) {
      say('現場是開放式露天區域，沿馬路都可以直接進去，沒有門鎖。');
      return;
    }
    for (const e of B.ents) e.known = 1;
    const lk = B.ents.filter((e) => e.lock);
    if (!lk.length) {
      say(B.fenced ? '圍籬閘門都開著沒上鎖，可以直接進去。' : '門都沒鎖，可以直接進去。');
      return;
    }
    if (rng() < 0.5) {
      const e = lk[0];
      e.lock = 0;
      if (e.gate) e.open = 1;
      say(
        TAC_SDN[e.side] +
          '側的' +
          (e.gate ? e.gateNm || '閘門' : '鐵捲門') +
          '我有鑰匙／遙控器，我幫你們打開。' +
          (lk.length > 1 ? '其他門是鎖著的。' : ''),
      );
    } else
      say(
        lk.map((e) => TAC_SDN[e.side] + '側' + (e.gate ? e.gateNm || '閘門' : '')).join('、') +
          '是鎖著的，我沒有鑰匙。',
      );
  } else if (k === 'layout') {
    say(
      '這棟' +
        (B.F - B.bf) +
        '層' +
        (B.bf ? '、還有地下室' : '') +
        '，每層大概 ' +
        Math.max(1, Math.round(B.R / 2)) +
        ' 戶，樓梯在' +
        TAC_SDN.w +
        '邊' +
        (!tacNoFire(B) && B.sp ? '，一樓外面有送水口' : '') +
        '。',
    );
  }
}
// 瓦斯桶：火燒到時爆炸，波及本室與相鄰空間
function tacGas(inc, B) {
  if (B.gas === undefined || B.gasX || B.gasOut) return;
  const x = tacCel(B, B.gasF, B.gas);
  if (x.h < 0.75 || x.wet) return;
  B.gasX = 1;
  x.h = 1;
  x.fl = 1;
  for (const o of B.L.N[B.gas].nb) {
    const y = tacCel(B, B.gasF, o);
    y.h = Math.min(1, Math.max(y.h, 0.4) + 0.3);
  }
  radio(inc, '安全官', tacNm(B, B.gasF, B.gas) + '桶裝瓦斯爆炸！');
  tacEvt(inc, B, 'danger', tacNm(B, B.gasF, B.gas) + '瓦斯桶爆炸', 1);
  for (const q of B.sq)
    if (tacIn(q) && q.f === B.gasF && (q.c === B.gas || B.L.N[B.gas].nb.includes(q.c)) && q.ty !== 'robot' && !q.down) {
      const hm = typeof tacHelmetDmgMult === 'function' ? tacHelmetDmgMult(q) : 1;
      q.hp = Math.max(0.1, q.hp - 0.45 * hm);
      if (q.hp < 0.3) tacDown(inc, B, q, '瓦斯爆炸');
    }
}
