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
          (typeof hqGearStats === 'function' ? hqGearStats().fire.hotAdd : 0);
// 殘火處理需要水線的空間：深層悶燒（堆積物）、鋰電池、油品、可燃物多的倉儲與賣場
const tacOvhWet = (B, x) =>
  !!(x && (x.deep || x.li || x.fuel || (x.ty === 'room' && (TAC_RK[tacK(B, x.f, x.c)] || { fk: 1 }).fk >= 1.4)));
// 帶著有水、壓力足夠的水線：可以邊射水邊推進，不受耐熱上限限制
const tacCovered = (q, eff) => !!((TAC_WET[q.task] || tacHsr(q)) && q.line && eff > 0 && q.pf > 0.15 && !(q.burst > 0));
const tacTmp = (B, x) => tacParam(B, x).temp;
// 從目前位置（屋外時從最近入口）到目標經過的空間
function tacRoute(B, q, f, c) {
  const pOpt = q && q.ty === 'robot' ? { ty: 'robot' } : null;
  if (q.f >= 0) return tacPath(B, q.f, q.c, f, c, pOpt);
  const e = tacBestEnt(B, q.side, f, c, false, q);
  return e ? [[tacEF(B, e), e.c]].concat(tacPath(B, tacEF(B, e), e.c, f, c, pOpt)) : [];
}
// 會帶水線出水的任務：靠水線掩護推進，不用耐熱上限拒絕（沒有水線時由移動中的檢查擋下）
const TAC_HOSEK = { dcool: 1, attack: 1, confine: 1, hydro: 1, guard: 1 };
// 安全區：沒有煙、熱（含熱煙層）、化學品、缺氧的空間，可以不戴面罩（不接肺力閥、不耗氣）
// czOk：車輛油箱破損的少量汽油在室外是可燃（禁火源）而非呼吸危害，不必接肺力閥（見 tac-sc3 車禍漏油）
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
// 小組拒絕命令：回傳以「拒絕：」開頭的原因（'' 表示接受）。機器人不會拒絕
function tacRefuse(B, q, k, f, c) {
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
    const w =
      tacSdbRefuse(B, q, k, f, c) || (typeof tacTcertRefuse === 'function' ? tacTcertRefuse(B, q, k, f, c) : '');
    if (w) return w;
  }
  if (q.fat >= 0.85 && (f === undefined || f >= 0 || k === 'roof' || k === 'roofres'))
    return '拒絕：隊員體力透支（疲勞 ' + Math.round(q.fat * 100) + '%），需先撤出休息';
  if (f === undefined || f < 0) return '';
  {
    const w = tacScRefuse(B, q, k, f, c);
    if (w) return w;
  }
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
// 能力：回傳 '' 表示可以，否則為不可執行的原因
const tacCanFoam = (q) => !!(q && (q.code === '57' || q.code === '機' || q.cafs || (q.vcfg && q.vcfg.foamSys)));
function tacCan(B, q, k, f, c) {
  if (q.down) return '該組已倒地，等待 RIT 救援';
  if (k === 'reel') return tacReelCan(B, q);
  if (k === 'hsearch')
    return q.ty === 'robot' ? '機器人不做搜索' : tacCan(B, q, 'attack', f, c) || tacCan(B, q, 'search', f, c);
  {
    const tv = tacTriCan(B, q, k, f, c);
    if (tv) return tv;
  }
  {
    const em = tacEmsCan(B, q, k, f, c);
    if (em) return em;
  }
  {
    const sco = tacScCanOverride(B, q, k, f, c);
    if (sco !== null) return sco;
  }
  {
    const cb = tacCbCan(B, q, k, f, c);
    if (cb !== null) return cb;
  }
  {
    const rs = tacRescCan(B, q, k, f, c);
    if (rs !== null) return rs;
  }
  if (typeof tacLadCan === 'function') {
    const lc = tacLadCan(B, q, k, f, c);
    if (lc !== null) return lc;
  }
  {
    const w =
      tacOutCan(B, q, k, f, c) ||
      tacHazCan(B, q, k) ||
      tacScCan(B, q, k, f, c) ||
      tacSdbCan(q, k) ||
      (typeof tacTcertCan === 'function' ? tacTcertCan(B, q, k, f, c) : '');
    if (w) return w;
  }
  if (tacIsBasicVol(q) && (TAC_VOLNO[k] || (k === 'dctrl' && f >= 0)))
    return (
      '拒絕：' +
      tacSk(q).n +
      '限屋外水線、後勤與乾淨無煙空間初期搜索，不執行入室攻擊或深入火場任務（可改派義消+或正職）'
    );
  if (tacIsBasicVol(q) && (k === 'search' || k === 'move') && f >= 0) {
    const vx = tacCel(B, f, c);
    if (!tacVolClean(vx) || tacRoute(B, q, f, c).some((p) => !tacVolClean(tacCel(B, p[0], p[1]))))
      return (
        '拒絕：' +
        tacSk(q).n +
        '僅能在乾淨無煙的空間' +
        (k === 'search' ? '進行初期搜索' : '移動') +
        '（該處或路線有煙熱／危害，請改派義消+或正職）'
      );
  }
  if (q.vol && k === 'sky') return '義消徒步到場，沒有車頂砲塔';
  if (
    q.vol &&
    (k === 'attack' || k === 'confine' || k === 'trans' || k === 'cover' || k === 'hydro' || k === 'guard') &&
    !tacVolPump(B) &&
    !(
      q.sk === 'volp' &&
      (k === 'attack' || k === 'confine' || k === 'hydro' || k === 'guard') &&
      B.sp &&
      B.sp.on &&
      f !== undefined &&
      f > B.bf
    )
  )
    return '現場無停妥之警消幫浦車可供拉水線';
  if (q.ty === 'med' && k !== 'move' && k !== 'exit') return '特搜醫療組在屋外支援傷患處置，不進入建物';
  if (
    q.ty === 'ems' &&
    k !== 'move' &&
    k !== 'exit' &&
    k !== 'deesc' &&
    k !== 'assess' &&
    k !== 'guide' &&
    k !== 'restrain' &&
    k !== 'rtf' &&
    k !== 'care' &&
    k !== 'search'
  )
    return '救護組專責救護與精神急症處置，不執行此項消防任務';
  if (k === 'beat' || k === 'brk') return tacWildCan(B, q, k, c);
  if (q.task === 'station') return '駐守' + tacStnDef(q.stn).n + '，請先撤除站點';
  if (B.cz && f !== undefined && B.cz.has(f) && k !== 'exit') return '該樓層已坍塌，禁止進入';
  if (
    B.dmg >= 0.8 &&
    f !== undefined &&
    f >= B.of &&
    q.ty !== 'ladder' &&
    q.ty !== 'robot' &&
    k !== 'exit' &&
    k !== 'rit' &&
    k !== 'truck' &&
    k !== 'stand' &&
    k !== 'ppv' &&
    k !== 'cover'
  )
    return '結構有坍塌危險，起火樓層以上禁止入室（請用雲梯射水等外部防禦）';
  const lad = q.ty === 'ladder';
  if (k === 'exit') return lad ? '雲梯組在建物外作業' : '';
  if (k === 'relay') return tacRelayCan(B, q);
  if (k === 'truck') return q.ty === 'pump' || lad ? '' : '只有幫浦車與雲梯車需要移車';
  if (k === 'stand')
    return q.ty !== 'pump'
      ? '只有幫浦組能做送水口加壓'
      : !B.sp
        ? '本建物沒有連結送水管（七層以上，或五層以上的大型場所才有）'
        : B.sp.on && B.sp.u !== q.u
          ? '送水口已由其他車接妥'
          : tacIn(q)
            ? '人員在室內'
            : tacCanSide(B, q, B.sp.side);
  if (k === 'ppv')
    return q.ty === 'vent' || (q.ty === 'pump' && (q.code === '11' || (q.vcfg && q.vcfg.hasPortFan)))
      ? ''
      : '需要排煙組或配置正壓排煙機的幫浦車';
  if (k === 'hyd')
    return q.ty !== 'pump'
      ? '只有幫浦車能佔水'
      : !B.hyd
        ? '附近沒有消防栓或可吸水的水域（水庫車循環送水）'
        : tacIn(q)
          ? '人員在室內'
          : q.tside === B.hyd.side && !q.tmv
            ? '已在' + tacHydN(B) + '那一側'
            : tacCanSide(B, q, B.hyd.side);
  if (k === 'rit') return lad || q.ty === 'robot' ? '此組無法編為 RIT' : '';
  if (k === 'cover')
    return q.ty !== 'pump' && !q.vol
      ? '只有幫浦組或義消（自現場幫浦車拉線）能做周界防護'
      : Object.keys(B.exp).length
        ? ''
        : '四周沒有鄰棟';
  if (q.air < 0.3 && !lad && q.ty !== 'robot' && q.ty !== 'ems' && k !== 'exit' && k !== 'force' && k !== 'dctrl')
    return '空氣瓶不足，需先撤出換瓶';
  if ((k === 'force' || k === 'dctrl') && (f === undefined || f < 0))
    return q.ty === 'robot' ? '機器人無法執行' : tacIn(q) ? '人員在室內' : '';
  if (f === undefined || f < 0) return '請點選建物內的位置';
  if (f === B.F) {
    if (B.out || !B.rfCells) return '室外場景沒有屋頂分區';
    if (q.ty === 'robot') return '拒絕：機器人無法登上屋頂分區';
    if (lad) {
      const lmax = tacLadMax(q);
      if (B.F - B.bf > lmax) return '屋頂超出雲梯可達高度（限 ' + lmax + 'F）';
      if (k === 'roofres' || k === 'roof' || k === 'master')
        return tacLadSide(B, q, null) ? '' : '沒有大型車可停靠的道路，雲梯無法架設';
      return '雲梯在屋頂只能執行屋頂救援、屋頂排煙或高空射水';
    }
    if (k === 'attack' || k === 'confine' || k === 'guard')
      return q.ty === 'pump' || q.sk === 'volp' ? '' : '此組沒有水線';
    if (k === 'overhaul' || k === 'move' || k === 'gas' || k === 'roofres' || k === 'roof' || k === 'extg') return '';
    return '屋頂分區不適用「' + (TAC_TASK[k] || k) + '」';
  }
  if (k === 'shore') return tacShoreCan(B, q, f, c);
  if (lad) {
    const lmax = tacLadMax(q);
    if (f < B.bf) return '地下室無法使用雲梯';
    if (k === 'roofres') return B.F - B.bf > lmax ? '屋頂超出雲梯可達高度（限 ' + lmax + 'F）' : '';
    if (f - B.bf >= lmax) return '超出雲梯可達高度（' + lmax + 'F 以下）';
    if (k === 'roof') return tacLadSide(B, q, null) ? '' : '沒有大型車可停靠的道路，雲梯無法架設';
    if (k === 'vvent')
      return f !== B.F - 1 || B.L.N[c].ty !== 'room'
        ? '垂直排煙請點頂樓的房間'
        : B.F - B.bf > lmax
          ? '屋頂超出雲梯可達高度（限 ' + lmax + 'F）'
          : tacLadSide(B, q, null)
            ? ''
            : '沒有大型車可停靠的道路';
    if (k === 'ladder' || k === 'master' || k === 'vent') {
      const n = B.L.N[c];
      if (!n.wins) return '雲梯須靠對外窗作業';
      return tacLadSide(B, q, n.wins)
        ? ''
        : '此室的窗戶面向' + n.wins.map((w) => TAC_SDN[w] + '側' + B.sd[w].nm).join('、') + '，雲梯車無法停靠';
    }
    return '雲梯組只能雲梯救援、雲梯射水、架雲梯通道或經窗排煙';
  }
  if (k === 'master' || k === 'ladder') return '需要雲梯車';
  if (k === 'move' || k === 'gas' || k === 'ident' || k === 'plug') return '';
  if (k === 'sky') {
    if (q.ty !== 'pump') return '車頂砲塔需要幫浦車';
    if (tacIn(q)) return '人員在室內，請先撤出';
    if (tacSkyOpen(B, c))
      return tacSkySides(B, q, c).length
        ? ''
        : '超出車頂砲塔射程（約 ' + TAC_SKYR * 5 + ' 公尺，從幫浦車可停靠的道路量起）';
    if (f < B.bf || f - B.bf > 2) return '車頂砲塔只能打 1F～3F 的窗口';
    if (!tacSkySides(B, q, c).length) return '此室的窗戶不面向幫浦車可停靠的道路';
    return '';
  }
  if (k === 'guard' && !B.out) return '周界防護只針對鄰接的建築物，請點選鄰棟那一側';
  if (k === 'attack' || k === 'guard' || k === 'confine')
    return q.ty === 'pump' || q.ty === 'robot' || q.sk === 'volp' || (q.vol && k === 'guard' && B.out)
      ? ''
      : '此組沒有水線';
  if (k === 'force' || k === 'dctrl')
    return q.ty === 'robot'
      ? '機器人無法執行'
      : q.ty === 'ems'
        ? '救護組無破門器材（可於門外「言語降階」隔門勸導開門，或派救助／幫浦組「破壞進入」）'
        : '';
  if (k === 'overhaul') return q.ty === 'robot' ? '機器人無法翻搜殘火' : B.L.N[c].ty !== 'room' ? '請點選房間' : '';
  if (k === 'npv')
    return q.ty !== 'vent'
      ? '負壓排煙需要排煙組的排風機'
      : f < B.bf
        ? '地下室沒有對外窗'
        : !B.L.N[c].wins
          ? '此處沒有對外窗'
          : '';
  if (k === 'vvent')
    return q.ty === 'robot'
      ? '機器人無法上屋頂'
      : f !== B.F - 1 || B.L.N[c].ty !== 'room'
        ? '垂直排煙請點頂樓的房間（在其正上方屋頂開孔）'
        : '';
  if (k === 'hydro')
    return q.ty !== 'pump' && q.sk !== 'volp'
      ? '水霧排煙需要幫浦組或義消+的水線'
      : f < B.bf
        ? '地下室沒有對外窗'
        : !B.L.N[c].wins
          ? '此處沒有對外窗'
          : '';
  if (k === 'trans') {
    if (q.ty !== 'pump' && !q.vol) return '過渡射水需要幫浦組或義消（自現場幫浦車拉線）';
    if (tacIn(q)) return '過渡射水只能由室外經窗口往室內打，人員要先在屋外';
    if (f < B.bf || f - B.bf > 1) return '過渡射水只能從地面打 1F、2F 的窗口';
    const n = B.L.N[c];
    if (!n.wins || !n.wins.some((w) => B.sd[w].road)) return '此室的窗戶不面向可站位的道路';
    return '';
  }
  if (k === 'search2')
    return q.ty === 'robot' ? '機器人無法搜索搬運' : B.L.N[c].ty !== 'room' ? '只有房間需要搜索' : '';
  if (k === 'search')
    return q.ty === 'robot'
      ? '機器人無法搜索搬運'
      : B.L.N[c].ty !== 'room' && !(f >= 0 && tacCel(B, f, c).vic)
        ? '只有房間需要搜索'
        : '';
  if (k === 'carrygas') {
    if (
      q.ty === 'robot' ||
      q.ty === 'ladder' ||
      q.ty === 'boat' ||
      q.ty === 'med' ||
      q.sk === 'vol' ||
      q.sdb ||
      q.tcert
    )
      return '此組無法執行搬離瓦斯桶（需正職或義消+）';
    if (B.gas === undefined || !B.gasK || B.gasX || B.gasOut === 2) return '現場無待搬離的瓦斯桶';
    if (B.gasOut === 1) return '已有其他小組正在搬離瓦斯桶';
    if (f !== B.gasF || c !== B.gas) return '請點選瓦斯桶所在的空間（' + tacNm(B, B.gasF, B.gas) + '）';
    const gx = tacCel(B, f, c);
    if (gx.h >= 0.25 || (gx.gh || 0) >= 0.3 || (gx.h >= 0.12 && !gx.wet))
      return (
        '拒絕：' +
        tacNm(B, f, c) +
        '溫度過高（約 ' +
        tacTmp(B, gx) +
        '°C），直接搬運瓦斯桶極易引爆，請先射水降溫後再搬離'
      );
    return '';
  }
  if (k === 'roofres') return q.ty === 'robot' ? '機器人無法上屋頂' : '';
  if (k === 'vent' && f < B.bf) return '地下室沒有對外窗，只能經樓梯與屋頂排煙';
  if (k === 'vent')
    return q.ty === 'robot'
      ? '機器人無法操作窗戶'
      : !B.L.N[c].win
        ? tacStair(B, c)
          ? '屋頂排煙請點頂樓樓梯間'
          : '此處沒有對外窗'
        : '';
  if (k === 'roof') return q.ty === 'robot' ? '機器人無法上屋頂' : '';
  return '';
}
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
  const n = Object.keys(B.pcU || {}).length + (B.decN || 0);
  return n < 1 ? 0 : Math.min(1, n / Math.max(2, Math.ceil(B.sq.length * 0.6)));
};
function tacOrder(inc, q, k, f, c, quiet, side, door) {
  const B = inc.tac,
    ok = tacOrderDo(inc, B, q, k, f, c, quiet, side, door);
  if (ok) {
    q.hsr = k === 'hsearch' && q.task === 'search' ? 1 : 0;
    q.wd = 0;
    if (!tacAIRun) {
      q.pc = 1;
      q.pcI = 0;
      B.pcN = (B.pcN || 0) + 1;
      (B.pcU || (B.pcU = {}))[q.u] = 1;
      if (!quiet && typeof TAC !== 'undefined' && TAC.open && typeof sfxPtt === 'function') sfxPtt('order');
    }
  }
  return ok;
}
// 帶線搜索：手上帶水線（或先取得水線）再做初期搜索；有水線掩護，不受耐熱上限拒絕
let tacHsrOrd = 0;
function tacHsearchOrder(inc, B, q, f, c, quiet, side, door) {
  const why = tacCan(B, q, 'hsearch', f, c) || tacRefuse(B, q, 'hsearch', f, c);
  if (why) {
    if (!quiet) tacNo(inc, q, why);
    return false;
  }
  if (!q.hl && !tacLineTo(B, q, f, c)) {
    if (!quiet) msg = q.cs + '：水帶長度不足（上限 ' + TAC_HOSE + ' 條），請改派一般搜索或移車到較近入口那側';
    return false;
  }
  tacHsrOrd = 1;
  const ok = tacOrderDo(inc, B, q, 'search', f, c, 1, side, door);
  tacHsrOrd = 0;
  if (!ok) {
    if (!quiet) msg = q.cs + '：無法前往該處帶線搜索';
    return false;
  }
  q.hsr = 1;
  q.lt = S.t;
  if (!quiet)
    radio(
      inc,
      q.cs,
      '收到，帶線搜索，目標 ' + tacNm(B, f, c) + '，' + (q.hl ? '帶著手上的水線推進。' : '先取得水線再推進。'),
    );
  return true;
}
function tacOrderDo(inc, B, q, k, f, c, quiet, side, door) {
  if (q.tri) {
    if (!quiet) msg = q.cs + '：擔任檢傷官中，撤除檢傷官後才能改派';
    return false;
  }
  if (q.rtfLock) {
    if (!quiet) tacNo(inc, q, '該組正由警方護衛執行 RTF 任務，暫時不受消防單獨控制');
    return false;
  }
  if (q.carryGas && k !== 'exit') {
    if (!quiet) msg = q.cs + '：正在搬離瓦斯桶撤出中，待放置屋外安全區後再下令';
    return false;
  }
  if (/^ppe/.test(k)) return tacPPE(inc, B, q, k.slice(3), quiet);
  if (k === 'relay') return tacRelayOrder(inc, B, q, quiet);
  if (k === 'reel') return tacReelOrder(inc, B, q, quiet);
  if (k === 'hsearch') return tacHsearchOrder(inc, B, q, f, c, quiet, side, door);
  let rOpen = 0;
  if (k === 'vent' && f === B.F - 1 && tacStair(B, c)) {
    k = 'roof';
    rOpen = 1;
  } // 經窗排煙點頂樓樓梯間＝開啟屋頂出入口
  if (k === 'truck') return tacTruck(inc, B, q, side, quiet);
  if (k === 'hyd') {
    const why = tacCan(B, q, 'hyd');
    if (why) {
      if (!quiet) msg = q.cs + '：' + why;
      return false;
    }
    if (tacTruck(inc, B, q, B.hyd.side, 1)) {
      radio(
        inc,
        q.cs,
        '收到，移車至' + TAC_SDN[B.hyd.side] + '側' + tacHydN(B) + (B.hyd.draft ? '架設吸水管取水。' : '佔水。'),
      );
      return true;
    }
    return false;
  }
  if (k === 'guard' && side) {
    k = 'cover';
  }
  if (k === 'cover') {
    if (q.vol) {
      const why = !side || B.exp[side] === undefined ? '請點選鄰棟那一側' : tacIn(q) ? '人員在室內' : '';
      const p = why ? null : tacVolPump(B, null, side);
      const ws =
        why || !p
          ? null
          : TAC_SIDES.filter((x) => x !== side && !tacOpp(x, side) && B.sd[x].road).sort(
              (a, b) => tacOutLen(p.tside, a) - tacOutLen(p.tside, b),
            )[0] || null;
      if (why || !p || !ws) {
        if (!quiet) msg = q.cs + '：' + (why || (!p ? '現場無停妥之警消幫浦車可供拉水線' : '沒有相鄰道路可站位射水'));
        return false;
      }
      q.prev = null;
      q.task = 'cover';
      q.cside = side;
      q.tf = -1;
      q.tc = 0;
      q.lt = S.t;
      q.ws = ws;
      q.lu = p.u;
      if (!quiet)
        radio(
          inc,
          q.cs,
          '收到，自 ' + p.cs + ' 拉水線於' + TAC_SDN[ws] + '側對' + TAC_SDN[side] + '側鄰棟外牆周界防護。',
        );
      return true;
    }
    const why =
      q.ty !== 'pump'
        ? '只有幫浦組能做周界防護'
        : !side || B.exp[side] === undefined
          ? '請點選鄰棟那一側'
          : tacIn(q)
            ? '人員在室內'
            : '';
    const ts = why ? null : tacCoverSide(B, q, side);
    if (why || !ts) {
      if (!quiet) msg = q.cs + '：' + (why || '沒有相鄰道路可停車射水');
      return false;
    }
    if (B.sp && B.sp.u === q.u) {
      B.sp.on = 0;
      B.sp.u = null;
      radio(inc, q.cs, '離開送水口，連結送水管停止加壓！');
    }
    q.prev = null;
    q.task = 'cover';
    q.cside = side;
    q.tf = -1;
    q.tc = 0;
    q.lt = S.t;
    q.ws = null;
    if (ts !== q.tside) tacTruck(inc, B, q, ts, 1);
    if (!quiet) radio(inc, q.cs, '收到，於' + TAC_SDN[ts] + '側對' + TAC_SDN[side] + '側鄰棟外牆周界防護。');
    return true;
  }
  {
    const po = tacScPreOrder(inc, B, q, k, f, c, quiet);
    if (po !== null) return po;
  }
  if (k === 'dcool') return tacDcoolOrder(inc, B, q, f, c, quiet);
  if (k === 'veis') return tacVeisOrder(inc, B, q, f, c, quiet);
  const why = tacCan(B, q, k, f, c) || tacRefuse(B, q, k, f, c);
  if (why) {
    if (!quiet) tacNo(inc, q, why);
    return false;
  }
  q._clnSay = 0;
  q.ladCut = 0;
  q.cutSide = null;
  if (q.ty === 'ladder' && k !== 'aeriallad' && typeof tacClearAerialBy === 'function') tacClearAerialBy(B, q.u);
  if (typeof tacLadOrder === 'function') {
    const lo = tacLadOrder(inc, B, q, k, f, c, quiet);
    if (lo !== null) return lo;
  }
  {
    const so = tacScOrder(inc, B, q, k, f, c, quiet);
    if (so !== null) return so;
  }
  // AI 下令（quiet）：路線或目標經過超過本組防護等級的化學品區域就不派
  if (
    quiet &&
    B.chem &&
    f >= 0 &&
    k !== 'exit' &&
    k !== 'trans' &&
    k !== 'sky' &&
    q.ty !== 'ladder' &&
    q.ty !== 'robot'
  ) {
    const p = tacPPEx(q, k) + (k === 'attack' && B.st.decon && B.chem.fl && !B.chem.tox ? 1 : 0),
      st = q.f >= 0 ? [q.f, q.c] : null;
    const e = st ? null : tacBestEnt(B, q.side, f, c, false, q),
      path = st
        ? tacPath(B, st[0], st[1], f, c)
        : e
          ? [[tacEF(B, e), e.c]].concat(tacPath(B, tacEF(B, e), e.c, f, c))
          : [];
    if (path.some((x) => (tacCel(B, x[0], x[1]).hz || 0) > p)) return false;
  }
  // 攻擊線：先確認水帶拉得到
  let ln = null;
  if ((k === 'force' || k === 'dctrl') && side) {
    const se = B.ents.find((e) => e.side === side);
    if (!se) {
      if (!quiet) msg = q.cs + '：該側沒有入口';
      return false;
    }
    if (B.openPerim || se.free) {
      if (!quiet) msg = q.cs + '：此側為開放式露天邊界，可直接步入，不需破壞或門控';
      return false;
    }
    if (k === 'dctrl' && se.gate) {
      if (!quiet) msg = q.cs + '：圍籬閘門無需室內門控，請直接進入或視上鎖狀態下令破壞進入';
      return false;
    }
    if (B.sp && B.sp.u === q.u) {
      B.sp.on = 0;
      B.sp.u = null;
    }
    q.prev = null;
    q.wk = 0;
    q.dcd = 0;
    q.task = k;
    q.tf = -1;
    q.tc = 0;
    q.ws = side;
    q.dside = side;
    q.ent = null;
    if (!quiet)
      radio(
        inc,
        q.cs,
        '收到，' + TAC_TASK[k] + '，' + TAC_SDN[side] + '側' + (se.gate ? se.gateNm || '圍籬閘門' : '入口') + '。',
      );
    return true;
  }
  if (k === 'vvent' && q.ty !== 'ladder') {
    q.prev = null;
    q.wk = 0;
    q.task = 'vvent';
    q.vc = c;
    q.tf = B.F - 1;
    q.tc = tacNearStair(B, B.F - 1, c);
    q.ent = tacBestEnt(B, q.side, q.tf, q.tc, false, q);
    if (!quiet) radio(inc, q.cs, '收到，上屋頂於' + tacNm(B, f, c) + '正上方開孔垂直排煙。');
    return true;
  }
  if (k === 'trans') {
    const p = q.vol ? tacVolPump(B, q.side) : q;
    if (q.vol && !p) {
      if (!quiet) msg = q.cs + '：現場無停妥之警消幫浦車可供拉水線';
      return false;
    }
    const sd = B.L.N[c].wins
      .filter((w) => B.sd[w].road)
      .sort((a, b) => tacOutLen(p.tside, a) - tacOutLen(p.tside, b))[0];
    const p2 = q.vol ? tacVolPump(B, sd) || p : q;
    if (B.sp && B.sp.u === q.u) {
      B.sp.on = 0;
      B.sp.u = null;
      radio(inc, q.cs, '離開送水口，連結送水管停止加壓！');
    }
    q.prev = null;
    q.wk = 0;
    q.task = 'trans';
    q.tf = -1;
    q.tc = 0;
    q.lf = f;
    q.lc = c;
    q.ws = sd;
    q.lt = S.t;
    q.ent = null;
    q.lu = p2.u;
    q.warn = 0;
    q.tHold = 0;
    q.tWhy = '';
    q.tMan = quiet ? 0 : 1;
    if (!quiet)
      radio(
        inc,
        q.cs,
        '收到，' +
          (q.vol ? '自 ' + p2.cs + ' 拉水線' : '') +
          '由' +
          TAC_SDN[sd] +
          '側窗口對' +
          tacNm(B, f, c) +
          '過渡射水，壓制降溫並持線警戒（室內有人時自動停放）。',
      );
    return true;
  }
  if (k === 'sky') {
    const sd = tacSkySides(B, q, c).sort((a, b) => (a === q.tside ? 0 : 1) - (b === q.tside ? 0 : 1))[0];
    if (B.sp && B.sp.u === q.u) {
      B.sp.on = 0;
      B.sp.u = null;
      radio(inc, q.cs, '離開送水口，連結送水管停止加壓！');
    }
    q.prev = null;
    q.wk = 0;
    q.task = 'sky';
    q.tf = -1;
    q.tc = 0;
    q.lf = f;
    q.lc = c;
    q.ws = sd;
    q.lt = S.t;
    q.ent = null;
    q.warn = 0;
    if (sd !== q.tside) tacTruck(inc, B, q, sd, 1);
    if (!quiet)
      radio(
        inc,
        q.cs,
        '收到，' +
          (sd !== q.tside ? '移車至' + TAC_SDN[sd] + '側，' : '') +
          '以車頂砲塔對' +
          tacNm(B, f, c) +
          '射水壓制' +
          (tacSkyOpen(B, c) ? '（直接打露天火點）' : '（經窗口打進室內）') +
          '。',
      );
    return true;
  }
  if (k === 'attack' || k === 'guard' || k === 'hydro' || k === 'confine') {
    ln = tacLineTo(B, q, f, c);
    if (!ln) {
      if (!quiet)
        msg =
          q.cs +
          '：水帶長度不足（上限 ' +
          TAC_HOSE +
          ' 條）' +
          (B.sp && f >= 1 ? '，請先做送水口加壓，改由各樓層出水口接線' : '') +
          '，或移車到較近入口那側';
      return false;
    }
  }
  if (B.sp && B.sp.u === q.u && k !== 'stand') {
    B.sp.on = 0;
    B.sp.u = null;
    radio(inc, q.cs, '離開送水口，連結送水管停止加壓！');
  }
  q.prev = null;
  q.wk = 0;
  q.ext = 0;
  q.ws = null;
  q.dcd = 0;
  q.dpK = null;
  q.dpO = 0;
  q.dpRisk = 0;
  q.dpOpen = 0;
  q.dpDone = null;
  q.cSwpK = null;
  q.cSwpI = null;
  q.cSwpT = 0;
  q.cSwpDone = null;
  if (k !== 'fwdref') q.refill = null;
  q.dto = (k === 'force' || k === 'dctrl') && door != null ? door : null;
  if (ln) q.lu = ln.u;
  q.ent =
    ln && ln.ent && ln.src === 'pump' && (ln.u === q.u || q.vol)
      ? ln.ent
      : f >= 0 && q.ty !== 'ladder'
        ? tacBestEnt(B, q.side, f, c, false, q)
        : null;
  if (k === 'exit') {
    q.task = 'exit';
    q.tf = -1;
    q.tc = 0;
  } else if (k === 'stand') {
    q.task = 'stand';
    q.tf = -1;
    q.tc = 0;
    if (q.tside !== B.sp.side) tacTruck(inc, B, q, B.sp.side, 1);
  } else if (k === 'rit') {
    q.task = 'rit';
    q.tf = -1;
    q.tc = 0;
    const dn = B.sq.find((x) => x.down && !B.sq.some((y) => y.task === 'ritgo' && y.resc === x.u));
    if (dn) {
      q.task = 'ritgo';
      q.resc = dn.u;
      q.tf = dn.f;
      q.tc = dn.c;
    }
  } else if (k === 'ppv') {
    if (B.ppv && q.task === 'ppv') {
      B.ppv = 0;
      q.task = 'idle';
      if (!quiet) radio(inc, q.cs, '正壓排煙停止，送風機關閉。');
      return true;
    }
    q.task = 'ppv';
    q.tf = -1;
    q.tc = 0;
    q.ws =
      side && B.ents.some((e) => e.side === side) ? side : (B.ents.find((e) => e.side === q.side) || B.ents[0]).side;
  } else if (k === 'roof') {
    q.task = 'roof';
    q.roofOp = B.roof && !rOpen ? 'close' : 'open';
    q.tf = q.ty === 'ladder' ? -1 : B.F - 1;
    q.tc = 0;
    q.lf = B.F - 1;
    q.lc = 0;
  } else if (k === 'roofres') {
    q.task = 'roofres';
    q.tf = q.ty === 'ladder' ? -1 : B.F - 1;
    q.tc = 0;
    q.lf = B.F;
    q.lc = 0;
  } else if (k === 'vvent') {
    q.task = 'vvent';
    q.tf = -1;
    q.tc = 0;
    q.lf = B.F;
    q.lc = 0;
    q.vc = c;
  } else if (q.ty === 'ladder') {
    q.task = k;
    q.tf = -1;
    q.tc = 0;
    q.lf = f;
    q.lc = c;
  }
  if (
    q.ty === 'ladder' &&
    (k === 'ladder' || k === 'master' || k === 'vent' || k === 'roof' || k === 'roofres' || k === 'vvent')
  ) {
    const sd = tacLadSide(B, q, k === 'roof' || k === 'roofres' || k === 'vvent' || f === B.F ? null : B.L.N[c].wins);
    q.lside = sd;
    if (sd !== q.tside) tacTruck(inc, B, q, sd, 1);
  } else if (k !== 'stand' && k !== 'ppv' && k !== 'exit' && k !== 'rit' && k !== 'roof') {
    q.task = k;
    q.tf = f;
    q.tc = c;
  }
  if (TAC_WET[k]) q.lt = S.t;
  if (!quiet)
    radio(
      inc,
      q.cs,
      '收到，' +
        TAC_TASK[q.task] +
        (f >= 0 && k !== 'rit' && k !== 'exit' && k !== 'ppv'
          ? '，' + (k === 'move' ? '前往 ' : '目標 ') + (k === 'roof' || k === 'roofres' ? '屋頂' : tacNm(B, f, c))
          : '') +
        '。',
    );
  return true;
}
function tacDown(inc, B, q, why) {
  if (q.down) return;
  if (q.carry && q.f >= 0) {
    const x = tacCel(B, q.f, q.c);
    x.vh = x.vic > 0 ? Math.min(x.vh || 1, q.cvh || 0.7) : q.cvh || 0.7;
    x.vic += q.carry;
    if (q.cbed) x.bedv = (x.bedv || 0) + 1;
    q.cbed = 0;
  }
  if (q.carryGas && q.f >= 0) {
    B.gasF = q.f;
    B.gas = q.c;
    B.gasOut = 0;
    q.carryGas = 0;
  }
  q.down = 1;
  q.carry = 0;
  q.escort = 0;
  q.buddyMask = 0;
  q.escWait = 0;
  q._escSay = 0;
  q._bmSay = 0;
  q._escHotW = 0;
  if (typeof tacDPClear === 'function') tacDPClear(q);
  q.dpDone = null;
  q.cSwpK = null;
  q.cSwpI = null;
  q.cSwpDone = null;
  B.mayday++;
  B.mdN = (B.mdN || 0) + 1;
  q.inj = 1;
  q.downWhy = why || q.downWhy || '現場救災重傷';
  tacEvt(inc, B, 'mayday', 'MAYDAY：' + q.cs + ' ' + why + '（' + tacNm(B, q.f, q.c) + '）', 1);
  radio(inc, q.cs, 'MAYDAY！MAYDAY！MAYDAY！' + why + '，位置 ' + tacNm(B, q.f, q.c) + '，' + q.n + ' 名隊員。');
  const r = B.sq.find((x) => x.task === 'rit' && !x.down);
  if (r) {
    r.task = 'ritgo';
    r.resc = q.u;
    r.tf = q.f;
    r.tc = q.c;
    radio(inc, r.cs, 'RIT 收到，立即入室救援 ' + q.cs + '。');
  } else {
    B.noRit++;
    radio(inc, '受理', '現場未編成 RIT！請立即指派小組救援 ' + q.cs + '。');
  }
}
// 已發現但還沒有人去搬的受困者（換瓶回來的小組優先去接手）
function tacKnownVic(B, q) {
  if (q.ty === 'robot' || q.ty === 'ladder' || q.sk === 'vol') return null;
  return (
    B.cells.find(
      (x) =>
        tacPinFree(x) > 0 &&
        x.srch >= 1 &&
        x.h < 0.6 &&
        !B.sq.some((y) => y !== q && (y.task === 'search' || y.task === 'search2') && y.tf === x.f && y.tc === x.c),
    ) || null
  );
}
// 換瓶休息後回原任務；有已發現的受困者待搬運就先去接手
function tacResume(inc, B, q, p, where) {
  const kv = tacKnownVic(B, q);
  if (kv) {
    q.task = 'search';
    q.tf = kv.f;
    q.tc = kv.c;
    radio(inc, q.cs, where + '換瓶完成，前往' + tacNm(B, kv.f, kv.c) + '接手搬運受困者。');
    return;
  }
  q.task = p.task;
  q.tf = p.tf;
  q.tc = p.tc;
  radio(inc, q.cs, where + '換瓶完成，返回' + tacFlr(B, p.tf) + '續行' + TAC_TASK[p.task] + '。');
}
