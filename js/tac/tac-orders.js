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
  const pOpt = q && q.ty === 'robot' ? { ty: 'robot' } : null;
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
  {
    const lc = tacLadCan(B, q, k, f, c);
    if (lc !== null) return lc;
  }
  {
    const w =
      tacOutCan(B, q, k, f, c) ||
      tacHazCan(B, q, k) ||
      tacScCan(B, q, k, f, c) ||
      tacSdbCan(q, k) ||
      tacTcertCan(B, q, k, f, c);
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
