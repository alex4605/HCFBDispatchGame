// 戰術命令驗證（tacCan／tacRefuse）與下達執行（tacOrder／tacOrderDo）
'use strict';
// 耐熱上限（無水線掩護）：超過就拒絕進入；所在空間再熱一點（+.05）就自動撤退。機器人不受限
// h .55 約 460°C（正職、特搜）；菜鳥與義消經驗不足，.45 約 370°C 就不進入；混紡消防衣＋HI3 消防鞋可提升耐熱上限
const tacHotLim = (q) =>
  q.ty === 'robot'
    ? 9
    : q.tcert
      ? 0.22
      : q.sdb
        ? 0.3
        : (q.rookie || q.sk === 'rookie' || q.sk === 'vol' || q.sk === 'volp' || q.sk === 'vol_log' ? 0.45 : 0.55) +
          hqGearStats().fire.hotAdd;
// 殘火處理需要水線的空間：深層悶燒（堆積物）、鋰電池、油品、可燃物多的倉儲與賣場
const tacOvhWet = (B, x) =>
  !!(x && (x.deep || x.li || x.fuel || (x.ty === 'room' && (TAC_RK[tacK(B, x.f, x.c)] || { fk: 1 }).fk >= 1.4)));
// 帶著有水、壓力足夠的水線：可以邊射水邊推進，不受耐熱上限限制
const tacCovered = (q, eff) => !!((TAC_WET[q.task] || tacHsr(q)) && q.line && eff > 0 && q.pf > 0.15 && !(q.burst > 0));
const tacTmp = (B, x) => tacParam(B, x).temp;
// 從目前位置（屋外時從最近入口）到目標經過的空間
function tacRoute(B, q, f, c) {
  const pOpt = tacPathOpt(B, q);
  if (q.f >= 0) return tacPath(B, q.f, q.c, f, c, pOpt);
  const e = tacBestEnt(B, q.side, f, c, false, q);
  return e ? [[tacEF(B, e), e.c]].concat(tacPath(B, tacEF(B, e), e.c, f, c, pOpt)) : [];
}
// 會帶水線出水的任務：靠水線掩護推進，不用耐熱上限拒絕（沒有水線時由移動中的檢查擋下）
const TAC_HOSEK = { dcool: 1, attack: 1, confine: 1, hydro: 1, guard: 1 };
// 安全區：沒有煙、熱（含熱煙層）、化學品、缺氧的空間，可以不戴面罩（不接肺力閥、不耗氣）
// czOk：車輛油箱破損的少量汽油在室外是可燃（禁火源）而非呼吸危害，不必接肺力閥（見 tac-indus 車禍漏油）
const tacSafe = (x) =>
  x.s < 0.12 && x.h < 0.04 && (x.gh || 0) < 0.15 && !(x.hz > 0) && x.o2 >= 19.5 && !((x.cz || 0) > 0.03 && !x.czOk);
// 一般義消可進入做初期搜索的乾淨無煙空間（無明火、無濃煙、無熱煙層、無化災/瓦礫、氧氣正常）
const tacVolClean = (x) =>
  !!x &&
  !x.rub &&
  x.h < 0.03 &&
  x.s < 0.15 &&
  (x.gh || 0) < 0.12 &&
  !(x.hz > 0) &&
  x.o2 >= 19.5 &&
  !((x.cz || 0) > 0.03);
// 高樓：起火層的直下層是安全區邊界，進入起火層（以上）前一定要先接上肺力閥
const tacHiR = (B) => B.F - B.bf >= 5;
// 接上肺力閥的時機：要進入不安全的空間（低樓層在燃燒門外、高樓在起火層直下層）
function tacMaskNeed(B, q, ns) {
  if (
    q.mk ||
    q.ty === 'robot' ||
    q.ty === 'ladder' ||
    q.ty === 'boat' ||
    q.ty === 'ems' ||
    B.wild ||
    B.water ||
    B.rtf ||
    B.psych ||
    (q.ppe || 'F') === 'C'
  )
    return false;
  if (!tacSafe(tacCel(B, ns[0], ns[1]))) return true;
  return tacHiR(B) && ns[0] >= B.of && B.cells.some((x) => x.f === B.of && (x.h > 0.05 || x.s > 0.2));
}
/** 已經知道位置、沒被壓住的受困者：找到的、在窗邊呼救的（民眾只說「裡面有人」的還要搜） @param {any} x */
const tacFetchOn = (x) => !!x && tacPinFree(x) > 0 && (x.srch >= 1 || !!x.call);
/** 「搬運傷者」這一格能不能下；其餘條件與搜索相同 @param {any} B @param {any} q @param {number} f @param {number} c */
function tacFetchCan(B, q, f, c) {
  const x = f === undefined || f < 0 ? null : tacCel(B, f, c);
  if (x && x.vic > 0 && (x.pin || 0) > 0 && !tacFetchOn(x))
    return x.rub ? '傷患被壓住，要先「支撐」再「破壞救援」才搬得動' : '傷患被夾住，要先「破壞救援」脫困才搬得動';
  return tacFetchOn(x) ? tacCan(B, q, 'search', f, c) : '這裡沒有看得到的受困者';
}
// 小組拒絕命令：回傳以「拒絕：」開頭的原因（'' 表示接受）。機器人不會拒絕
function tacRefuse(B, q, k, f, c) {
  if (k === 'fetch') k = 'search';
  if (q.ty === 'robot' || q.ty === 'ladder' || q.down) return '';
  if (
    k === 'exit' ||
    k === 'rit' ||
    k === 'truck' ||
    k === 'ppv' ||
    k === 'stand' ||
    k === 'hyd' ||
    k === 'cover' ||
    k === 'sky' ||
    k === 'trans' ||
    k === 'relay' ||
    /^ppe/.test(k)
  )
    return '';
  {
    const w = tacSdbRefuse(B, q, k, f, c) || tacTcertRefuse(B, q, k, f, c);
    if (w) return w;
  }
  if (q.fat >= 0.85 && (f === undefined || f >= 0 || k === 'roof' || k === 'roofres'))
    return '拒絕：隊員體力透支（疲勞 ' + Math.round(q.fat * 100) + '%），需先撤出休息';
  if (f === undefined || f < 0) return '';
  {
    const w = tacScRefuse(B, q, k, f, c);
    if (w) return w;
  }
  // 化學防護衣不耐火：穿著去打火，走到火邊就得撤出來
  if (k === 'attack' && !TAC_PPE[q.ppe || 'F'].fire && tacCel(B, f, c).h > 0.25 * ((q.vcfg && q.vcfg.hazFire) || 1))
    return '拒絕：' + TAC_PPE[q.ppe].n + '防護衣不耐火，要先在屋外換回消防衣才能進去滅火';
  if (TAC_HOSEK[k] || k === 'hsearch' || (k === 'search' && tacHsrOrd) || (k === 'neut' && B.chem && tacCP(B.chem).wr))
    return '';
  const lim = tacHotLim(q),
    tf = k === 'roof' || k === 'roofres' ? B.F - 1 : f;
  const rt = tacRoute(B, q, tf, k === 'roof' || k === 'roofres' ? tacNearStair(B, B.F - 1, 0) : c),
    hot = rt.find((p) => tacHx(B, tacCel(B, p[0], p[1])) > lim);
  if (hot) {
    const x = tacCel(B, hot[0], hot[1]),
      tg = hot[0] === f && hot[1] === c;
    return (
      '拒絕：' +
      (tg ? '目標' : '路線經過的') +
      tacNm(B, hot[0], hot[1]) +
      '煙層溫度約 ' +
      tacTmp(B, x) +
      '°C，沒有水線掩護無法進入' +
      (lim < 0.5 ? '（' + tacSk(q).n + '耐熱上限較低）' : '') +
      '，請先射水降溫'
    );
  }
  return '';
}
const tacCanFoam = (q) => !!(q && (q.code === '57' || q.code === '機' || q.cafs || (q.vcfg && q.vcfg.foamSys)));
// 下達指令
// 命令被拒絕或無法執行：畫面提示；小組自己拒絕的（「拒絕：」開頭）另以無線電回報
function tacNo(inc, q, why) {
  const r = /^拒絕：/.test(why);
  msg = q.cs + '：' + (r ? why.slice(3) : why);
  if (r) radio(inc, q.cs, '報告指揮官，無法執行：' + why.slice(3) + '。');
}
// 雲梯車可停靠的一側：wins 為窗戶方向（null 表示任一側，用於屋頂），優先目前所在側
function tacLadSide(B, q, wins) {
  const ok = (wins || TAC_SIDES).filter((s) => !tacCanSide(B, q, s));
  return ok.includes(q.tside) ? q.tside : ok[0] || null;
}
// 親自指揮的程度（0～1）：親自下令過的小組數（每個親自做的決策也算 1）相對全部小組（6 成以上、至少 2 組全額）；同一組反覆下令不會加分
const tacPlayF = (B) => {
  const pc = B.pcU || {},
    n = Object.keys(pc).length + (B.decN || 0),
    all = B.sq.filter((q) => q.ty !== 'ems' || pc[q.u]).length; // 救護組照 SOP 待命不算你沒指揮
  return n < 1 ? 0 : Math.min(1, n / Math.max(2, Math.ceil(all * 0.6)));
};
