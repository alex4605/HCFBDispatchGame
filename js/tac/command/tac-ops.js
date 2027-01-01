// 戰術指揮的現場後勤：站點開設（需對應車輛或人員量能）、救護分流（檢傷、等待、後送）、職務指派
// 接續檔：tac-ops-ems.js（站點每步更新與傷病患後送）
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
    fx: '任一輛救助器材車到場即由司機自動開設（不佔用救助組）；救助器材車不帶瓶子，只把各組用過的空瓶灌滿（一支約 2～6 分鐘，看空壓機等級，再來一輛會更快）。現場的備用瓶只有每輛幫浦車一組 3 支，用完又還沒灌好就要等',
  },
  {
    k: 'rehab',
    n: '後勤照護區',
    need: '救護車或大傷巴士一輛',
    codes: ['91', '95'],
    fx: '隊員休息、補水與生命徵象監測，疲勞恢復快近一倍（累壞的小組約 13 分鐘可再入室，沒有照護區要 23 分鐘以上）',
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
    fx: '設在起火層下兩層，帶上現場幫浦車的備用氣瓶（每車 3 支，最多 12 支）：低壓的小組就近換瓶休息，不必下到一樓',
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
/** 站點名稱 @param {string} k */
const tacStnNm = (k) => (tacStnDef(k) || { n: '站點' }).n;
/** 幕僚角色名稱 @param {string} k */
const tacRoleNm = (k) => (TAC_ROLE.find((x) => x.k === k) || { n: '幕僚' }).n;
// 某單位是否已被站點佔用
const tacStnBusy = (B, uid) => Object.values(B.st).some((s) => s && s.u === uid);
// 可擔任站點的單位：小組須在屋外閒置；救護車不能正在裝載後送
function tacStnPick(inc, B, k, auto) {
  const d = tacStnDef(k);
  if (k === 'morgue') {
    if (!tacIsHistoric(inc, B)) return { why: '僅歷史性重大案件需開設遺體暫置處' };
    if (inc.pol === POL_ST.here || B.st.icp) return { u: null };
    return { why: '需警方到場協助圍設或先開設指揮站' };
  }
  if (k === 'media' && !B.st.icp) return { why: '需先開設指揮站' };
  if (k === 'media' && inc.pol === POL_ST.here) return { u: null };
  if (k === 'fwd' && (!B.st.icp || B.F - B.bf < 5)) return { why: !B.st.icp ? '需先開設指揮站' : '五層以上建物才需要' };
  if (!d) return { why: '沒有這個站點' };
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
      !tacIn(q) &&
      !q.down &&
      !q.cont &&
      !q.tmv &&
      (q.task === 'idle' || q.task === 'rit' || q.task === 'emsby') &&
      !tacStnBusy(B, q.u);
    // 屋外乾淨的支援組（幫浦／排煙／救助）
    const support = (q) =>
      (q.ty === 'pump' || q.ty === 'vent' || q.ty === 'resc') &&
      !q.vol &&
      !q.sdb &&
      !q.tcert &&
      !q.line &&
      cleanFree(q);
    // 若還有偵檢／止漏需求，優先由屋外乾淨的幫浦／排煙／救助組操作除污站，保留化災／毒化災專責人員執行熱區作業
    if (needHz) {
      const sup = B.sq.find(support);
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
    const sup = B.sq.find(support);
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
    const okQ = (q) =>
      !q ||
      (!q.down && !q.carry && !q.cont && !q.tmv && (q.task === 'idle' || q.task === 'hold' || q.task === 'emsby'));
    const sel = !auto && TAC.sq != null ? B.sq.find((x) => x.u === TAC.sq) : null;
    if (sel && /** @type {string[]} */ (d.codes).includes(sel.code)) {
      const u = findUnit(sel.u);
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
      if (q && (tacIn(q) || q.down || q.cont || (q.task !== 'idle' && q.task !== 'rit' && q.task !== 'emsby') || q.tmv))
        continue; // 受污染的小組要先除污
      return { u: u.id };
    }
  return { why: '需要' + d.need };
}
function tacStnOpen(inc, B, k, quiet) {
  if (B.st[k]) return true;
  const r = tacStnPick(inc, B, k, !!quiet);
  if (r.why) {
    if (!quiet) msg = tacStnNm(k) + '：' + r.why;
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
    tacEvt(inc, B, 'milestone', '開設' + tacStnNm(k));
    radio(inc, '指揮站', tacStnNm(k) + '由幕僚於' + TAC_SDN[hSide] + '側開設完成，後續到場小組至集結區報到。');
    return true;
  }
  if (r.selfDcn) {
    tacEvt(inc, B, 'milestone', '開設' + tacStnNm(k));
    radio(inc, '現場', tacStnNm(k) + '已架設完成（由化災器材／司機支援），受污染人員可前往除污。');
    return true;
  }
  if (k === 'air') B.airOff = 0;
  if ((tacStnDef(k) || {}).drv) {
    const u = findUnit(r.u);
    tacEvt(inc, B, 'milestone', '開設' + tacStnNm(k));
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
  tacEvt(inc, B, 'milestone', '開設' + tacStnNm(k));
  if (k === 'fwd' && q) {
    B.fwd = { f: B.fwdF, stock: tacFwdStock(B) };
    q.task = 'fwdgo';
    q.tf = B.fwd.f;
    q.tc = 0;
    q.ent = null;
    radio(inc, q.cs, '攜帶備用氣瓶前往' + tacFlr(B, B.fwd.f) + '設置前進指揮所。');
    return true;
  }
  const u = findUnit(r.u);
  const t99 = u && u.code === '99' && u.cfg && u.cfg.body ? u.cfg.body.medtent : 'tent';
  const tentNm = t99 === 'neg_tent' ? '速充式負壓帳' : t99 === 'canopy' ? '醫療天幕' : '醫療帳篷';
  const tentNote =
    u && u.code === '99' && (k === 'triage' || k === 'treat') ? '，已搭設' + tentNm + '並展開大傷包' : '';
  radio(
    inc,
    u ? u.cs : q ? q.cs : '110',
    tacStnNm(k) +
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
    const Bs = tacHistBoards(inc);
    inc.hist.morgue.open = Bs.some((b) => b && b.st && b.st.morgue) ? 1 : 0;
  }
  if (k === 'triage') tacTriStop(inc, B);
  const q = B.sq.find((x) => x.u === s.u);
  if (q && (q.task === 'station' || q.task === 'fwdgo')) {
    q.task = 'idle';
    q.stn = null;
  }
  if (k === 'fwd') B.fwd = null;
  radio(inc, '受理', tacStnNm(k) + (why || '撤除') + '。');
  if (k === 'icp') for (const r in B.role) B.role[r] = 0;
}
// 幕僚使用數：職務與由幕僚開設的站點（集結區）
const tacStaffUsed = (B) =>
  Object.values(B.role).filter(Boolean).length + TAC_STN.filter((d) => d.staff && B.st[d.k]).length;
// 職務名額：指揮站開設後，每輛在場指揮車 2 名；資通後勤義消在場可額外提供幕僚協勤（最多 +2）
function tacRoleSlots(inc, B) {
  if (!B.st.icp) return 0;
  const pool = inc.hist && B.st.icp.histOv ? tacSecRaw(inc) : onScene(inc);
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
    radio(inc, '受理', '指派' + tacRoleNm(k) + '。');
  } else if (!on && B.role[k]) {
    B.role[k] = 0;
    radio(inc, '受理', '解除' + tacRoleNm(k) + '。');
  }
}
