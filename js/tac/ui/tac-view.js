// 戰術畫面：畫布尺寸、開關、選取小組、樓層切換與下令
'use strict';
const tcv = /** @type {HTMLCanvasElement} */ (document.getElementById('tcv')),
  tctx = cv2d(tcv);
let tW = 800,
  tH = 500,
  tTopH = '',
  tWarnH = '',
  tSideH = '',
  tBotH = '';
// 小組編號轉數值雜湊（支援義消、化災應變隊等字串識別碼，避免三角函數運算出現 NaN）
function tacUidN(u) {
  if (typeof u === 'number') return u;
  let h = 0;
  const s = String(u);
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h & 1023;
}
// 預繪火焰光暈離屏畫布，避免每幀為每個火焰點重複建立 createRadialGradient
let _tacGlow = null;
function tacFlameGlow(g, fx, fy, rad, alpha) {
  if (!_tacGlow) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const c = cv2d(cv);
    const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,230,120,.95)');
    gr.addColorStop(0.45, 'rgba(255,140,40,.85)');
    gr.addColorStop(1, 'rgba(255,80,20,0)');
    c.fillStyle = gr;
    c.fillRect(0, 0, 64, 64);
    _tacGlow = cv;
  }
  if (alpha !== undefined && alpha < 1) {
    g.save();
    g.globalAlpha = alpha;
    g.drawImage(_tacGlow, fx - rad, fy - rad, rad * 2, rad * 2);
    g.restore();
  } else g.drawImage(_tacGlow, fx - rad, fy - rad, rad * 2, rad * 2);
}
let TAC_UIS = 1; // 戰術畫面的縮放倍率（寬螢幕放大）
function sizeTac() {
  const mid = domEl('tacMid'),
    r = mid.getBoundingClientRect(),
    sd = domEl('tacSide');
  const sideFloat = getComputedStyle(sd).position === 'fixed';
  const col = !sideFloat && getComputedStyle(mid).flexDirection === 'column';
  // 標題背景的示範沒有側欄與邊距，畫布鋪滿整個畫面
  const cw = TSTG.on
      ? Math.ceil(r.width)
      : Math.max(260, Math.floor(r.width - (sideFloat ? 8 : col ? 12 : sd.offsetWidth + 18))),
    ch = TSTG.on
      ? Math.ceil(r.height)
      : Math.max(220, Math.floor(r.height - (sideFloat ? 8 : col ? sd.offsetHeight + 18 : 12)));
  // 寬螢幕（1900 以上，例如 2560×1440）：整個戰術畫面（平面、樓層列、文字）等比例放大，最多 1.5 倍
  TAC_UIS =
    innerWidth >= 1900 && !col && !sideFloat
      ? Math.min(1.5, Math.max(1, Math.min(innerWidth / 1700, innerHeight / 950)))
      : 1;
  tW = Math.floor(cw / TAC_UIS);
  tH = Math.floor(ch / TAC_UIS);
  tcv.style.width = cw + 'px';
  tcv.style.height = ch + 'px';
  tacZoomBtn.style.right = Math.round(r.right - tcv.getBoundingClientRect().right) + 8 + 'px';
  tcv.width = Math.round(cw * dpr);
  tcv.height = Math.round(ch * dpr);
  tctx.setTransform(dpr * TAC_UIS, 0, 0, dpr * TAC_UIS, 0, 0);
}
function tacOpen(inc) {
  if (!tacHas(inc)) {
    msg = '此案類沒有戰術指揮';
    return;
  }
  if (!inc.rev) {
    msg = '首車到場回報後才能進入戰術指揮';
    return;
  }
  if (inc.wrap) {
    msg = '現場已在收整，無法進入戰術指揮';
    return;
  }
  if (!inc.tac) tacInit(inc);
  TAC.open = true;
  TAC.id = inc.id;
  TAC.B = inc.tac;
  TAC.vf = inc.tac.of;
  TAC.sq = null;
  TAC.ms = [];
  TAC.ord = null;
  TAC.guideTgt = null;
  TAC.see = null; // 上一案標示的位置，這一案的平面圖不一定有
  TAC.hov = null;
  TAC.mnu = null;
  TAC.pin = null;
  TAC.lastClk = null;
  TAC.mPane = '';
  TAC.road = false;
  TAC.rv = null;
  TAC.vz = null;
  TAC.pl = null;
  tacPanKeys.clear();
  stratT = 0;
  inc.tac.played = 1;
  tacPaceOpen(inc);
  tacHereMark(inc);
  const tacEl = domEl('tac');
  tacEl.hidden = false;
  tacEl.dataset.mpane = '';
  tTopH = tWarnH = tSideH = tBotH = '';
  tacUI();
  // 實際案件第一次親自下場：主任秘書的反應（訓練關卡不算）
  if (!(TRAIN.inc === inc.id) && !S.side) secLoreTacFirst();
  sizeTac();
}
// 面板或視窗大小改變：只改看得到的範圍，地圖不重排（見 tac-cam.js）
if (window.ResizeObserver)
  new ResizeObserver(() => {
    if (!TAC.open) return;
    sizeTac();
    drawTac(); // 改尺寸會清空畫布，馬上補畫，不留一幀空白
  }).observe(domEl('tacMid'));
function tacClose(why) {
  const inc = findInc(TAC.id);
  if (inc) tacHistOnClose(inc);
  if (inc && inc.tac && !why) radio(inc, '受理', '指揮中心退出戰術畫面，現場戰術交由 AI 指揮官。');
  TAC.open = false;
  tacOutroEnd();
  TAC.id = null;
  TAC.sq = null;
  TAC.ord = null;
  TAC.guideTgt = null;
  TAC.pin = null;
  TAC.lastClk = null;
  TAC.mPane = '';
  tacMenuClose();
  const tacEl = domEl('tac');
  tacEl.hidden = true;
  tacEl.dataset.mpane = '';
  if (why) msg = why;
  size();
  dirty();
  uiT = 1; // 下一格就把戰術期間沒更新的案件列表與詳情欄補上
}
// 點空間時的推薦行動（滑鼠右鍵選單第一項；觸控連點兩下）：依小組類型、場景與該空間狀態
function tacDefault(B, q, f, c) {
  if (f < 0) return q.ty === 'vent' ? 'ppv' : 'exit';
  const x = tacCel(B, f, c),
    n = B.L.N[c],
    sc = B.sc && B.sc.k,
    srch = x.sl >= 1 ? 'search2' : 'search';
  const can = (k) => !(tacCan(B, q, k, f, c) || tacRefuse(B, q, k, f, c));
  const wrX = B.chemK && B.chem && tacCP(B.chem).wr;
  // 人已經看得到：搬運；還沒找到才搜索
  const fetch = tacFetchOn(x) && !((x.hz || 0) > tacPPEx(q, 'search')) && can('fetch');
  // 屋頂分區（RF）智慧預設：避難民眾優先救援、帶電太陽能優先滅火器、火點射水、餘燼殘火
  if (f === B.F) {
    if (q.ty === 'ladder') return !(B.roofV > 0) && x.h > 0.03 && can('master') ? 'master' : 'roofres';
    if (B.roofV > 0 && (c === tacRoofSpot(B) || x.rfKind === 'open') && can('roofres')) return 'roofres';
    const ic = S.inc.find((i) => i.tac === B);
    if (x.rfKind === 'solar' && x.h > 0.03 && (!ic || ic.pow < 2) && can('extg')) return 'extg';
    if (x.h > 0.03 && can('attack')) return 'attack';
    if (x.emb && can('overhaul')) return 'overhaul';
    if (x.rfKind === 'stair' && !B.roof && can('roofres')) return 'roofres';
    return 'move';
  }
  // 救生艇／水域救助／高危 RTF 智慧預設
  if (q.ty === 'boat') return B.water ? 'bsrch' : 'exit';
  if (B.water) {
    if (B.water.mode === 'flood' && (B.water.floodLv || 0) > 0.25 && q.ty === 'pump' && can('drain')) return 'drain';
    if ((n.bar || n.tetra) && !x.rope && can('trv')) return 'trv';
    if (n.water && !x.sub && can('throw')) return 'throw';
    if (fetch) return 'fetch';
    if (can('search')) return 'search';
    return 'move';
  }
  if (B.eod && !B.eod.disarmed) {
    if ((x.crowd || 0) > 0.3 && can('clear')) return 'clear';
    if (!B.zone && can('zone')) return 'zone';
    if (c === B.eod.c && !B.eod.found && (q.ty === 'hazmat' || q.ty === 'robot' || q.epa) && can('ident'))
      return 'ident';
  }
  if (B.rtf && !B.rtf.cleared) {
    if (tacRtfZone(B, f, c) === 'warm' && can('rtf')) return 'rtf';
    if (tacRtfZone(B, f, c) === 'cold' && can('search')) return fetch ? 'fetch' : 'search';
  }
  // 救護編組（醫療大傷場與條件式案類）：受困者先醫療處置，其餘傷患搬運
  if (q.ty === 'ems' && !B.psych) {
    if (x.vic > 0 && (x.pin || 0) > 0 && can('care')) return 'care';
    if (fetch) return 'fetch';
    if (x.vic > 0 && can('search')) return 'search';
    return 'move';
  }
  if (B.psych) {
    const P = B.psych;
    const onPat = P.pat && f === P.pat.f && (c === P.pat.c || (P.doorLocked && P.lockAdj && P.lockAdj.includes(c)));
    if (q.ty === 'ems') {
      if (onPat) {
        if (P.doorLocked && can('deesc')) return 'deesc';
        if (P.handedOver && can('restrain')) return 'restrain';
        if (P.assessed && (P.cog < 45 || P.legalMet) && can('restrain')) return 'restrain';
        if (!P.assessed && P.emo <= 58 && can('assess')) return 'assess';
        if (can('deesc')) return 'deesc';
      }
      return 'move';
    }
    if (onPat) {
      if (P.doorLocked && can('force')) return 'force';
      if (!P.doorLocked && can('deesc')) return 'deesc';
    }
  }
  // 雲梯組
  if (q.ty === 'ladder')
    return tacStair(B, c)
      ? 'roofres'
      : x.h > 0.05 && x.srch >= 1 && !x.vic
        ? 'master'
        : x.vic > 0 || x.sl < 1
          ? 'ladder'
          : 'master';
  // 特搜醫療組
  if (q.ty === 'med') return (x.pin || 0) > 0 && x.vic > 0 && can('care') ? 'care' : 'move';
  // 化災專責（化災組、環保署化災應變隊）
  if ((q.ty === 'hazmat' || q.epa) && B.chem && !B.chem.fuel) {
    if (B.leak && B.leak.f === f && B.leak.c === c) {
      if (!B.chemK && can('ident')) return 'ident';
      if (B.leak.on && !B.leak.np && can('plug')) return 'plug';
    }
    if ((x.cz || 0) > 0.03) {
      if (!x.dike && can('dike')) return 'dike';
      if (!(x.neu || x.foam || x.cover) && can('neut')) return 'neut';
    }
  }
  // 電氣帶電火點：未斷電優先用滅火器（避免誤射水觸電）
  if (sc === 'elec' && B.pwOn && c === B.ebx && x.h > 0.03) return can('extg') ? 'extg' : 'move';
  // 非火災／特災關鍵動作（高空、人潮、倒塌、車禍、油氣止漏）
  if (sc === 'ledge' && x.ledge && x.vic > 0) return can('rope') ? 'rope' : !B.cush && can('cush') ? 'cush' : 'move';
  if ((x.crowd || 0) > 0.3 && can('clear')) return 'clear';
  if (x.rub) {
    if (!x.shore && can('shore')) return 'shore';
    if (fetch) return 'fetch';
    if (!x.loc && can('locate')) return 'locate';
    if ((x.pin || 0) > 0 && x.shore && can('extr')) return 'extr';
    if ((x.pin || 0) > 0 && x.vic > 0 && !tacCared(x) && can('care')) return 'care';
  }
  if ((x.pin || 0) > 0 && !x.rub) {
    if (!x.stab && can('stab')) return 'stab';
    if (fetch) return 'fetch';
    if (x.stab && can('extr')) return 'extr';
    if (x.vic > 0 && !tacCared(x) && can('care')) return 'care';
  }
  if (B.leak && B.leak.on && !B.leak.np && B.leak.f === f && B.leak.c === c && can('plug')) return 'plug';
  // 野火
  if (B.wild) {
    if (x.h > 0.05)
      return (q.ty === 'pump' || q.sk === 'volp') && can('attack') ? 'attack' : can('beat') ? 'beat' : 'move';
    return x.emb && can('overhaul') ? 'overhaul' : can('brk') ? 'brk' : 'move';
  }
  // 看得到的人先帶出來；火還在燒的，有水線的組先打火
  if (fetch && !(x.h > 0.05 && (q.ty === 'pump' || q.vol))) return 'fetch';
  // 一般義消（屋外過渡射水／周界／殘火／乾淨無煙空間初期搜索）
  if (q.sk === 'vol') {
    if (x.h > 0.05 && can('trans')) return 'trans';
    if (x.h > 0.05 && B.out && can('guard')) return 'guard';
    if (x.emb && x.h < 0.05 && can('overhaul')) return 'overhaul';
    if (n.ty === 'room' && x.sl < 1 && tacVolClean(x) && can('search')) return 'search';
    return can('move') ? 'move' : 'trans';
  }
  // 已知可搬離的桶裝瓦斯（已降溫）
  if (B.gas !== undefined && B.gasK && !B.gasX && !B.gasOut && f === B.gasF && c === B.gas && can('carrygas'))
    return 'carrygas';
  // 義消+（可拉水線入室攻擊、殘火、搜索）
  if (q.sk === 'volp') {
    if (x.h > 0.05 && !(wrX && (x.cz || 0) > 0.03) && can('attack')) return 'attack';
    if (x.emb && x.h < 0.05 && can('overhaul')) return 'overhaul';
    if (n.ty === 'room' && can(srch)) return srch;
    return 'move';
  }
  // 幫浦組、機器人、排煙組、救助組
  if (x.emb && x.h < 0.05 && q.ty !== 'robot' && can('overhaul')) return 'overhaul';
  if (n.ty !== 'room')
    return x.h > 0.05 && !(wrX && (x.cz || 0) > 0.03) && (q.ty === 'pump' || q.ty === 'robot')
      ? 'attack'
      : tacStair(B, c) && f === B.F - 1 && q.ty !== 'pump'
        ? 'roofres'
        : 'move';
  if (q.ty === 'pump' || q.ty === 'robot') {
    if (x.h > 0.05 && !(wrX && (x.cz || 0) > 0.03)) return 'attack';
    if (q.ty === 'robot') return 'attack';
    return (x.hz || 0) > tacPPEx(q, 'search') ? 'move' : srch;
  }
  if (q.ty === 'vent') return !B.out && tacCmdRel(B, 'vent') && can('vent') ? 'vent' : srch;
  return (x.hz || 0) > tacPPEx(q, 'search') ? 'move' : srch;
}
// 選取：一般點選＝單選；Shift／Ctrl＝加入或移除；框選＝框內全部
const tacSelList = (B) => {
  const ids = TAC.ms.length ? TAC.ms : TAC.sq ? [TAC.sq] : [];
  return ids.map((id) => B.sq.find((q) => q.u === id)).filter(Boolean);
};
function tacToggle(B, id) {
  const i = TAC.ms.indexOf(id);
  if (!TAC.ms.length && TAC.sq) TAC.ms = [TAC.sq];
  if (i >= 0) TAC.ms.splice(TAC.ms.indexOf(id), 1);
  else {
    TAC.ms.push(id);
    tacAck(B, id);
  }
  TAC.sq = TAC.ms[0] || null;
  TAC.ord = null;
  TAC.guideTgt = null;
}
function tacSel(B, id) {
  TAC.sq = id;
  TAC.ms = [id];
  TAC.ord = null;
  TAC.guideTgt = null;
  const q = B.sq.find((x) => x.u === id);
  if (q) {
    const f = q.ty === 'ladder' ? (q.task !== 'idle' && q.lf !== undefined ? q.lf : -1) : q.f;
    if (f >= 0) TAC.vf = f;
    // 在平面圖上閃一下這組的位置，已經選著再按也看得出反應
    if (f >= 0) TAC.see = { f, c: q.c, t: performance.now() };
    else msg = '已選 ' + q.cs + '（在屋外），接著點房間或按「下指令」';
  }
  tacAck(B, id);
}
function tacFloor(B, d) {
  tacMenuClose();
  TAC.vf = Math.max(0, Math.min(B.F, TAC.vf + d));
  TAC.pin = null;
  TAC.hov = null;
}
function tacCmd(k) {
  const inc = findInc(TAC.id);
  if (!inc) return;
  const B = inc.tac;
  if (!B) return;
  if (k === 'evac') {
    const n = tacEvac(inc, B);
    radio(
      inc,
      '受理',
      B.bv && !B.bv.boom
        ? '緊急撤離！全員撤到安全距離外，人員清點。'
        : '緊急撤退！所有入室小組立即撤出建物，人員清點。',
    );
    msg = n ? '已下令 ' + n + ' 組撤出' : '目前沒有小組在裡面，不用撤出';
    TAC.ord = null;
    TAC.guideTgt = null;
    return;
  }
  const qs = tacSelList(B);
  if (!qs.length) {
    msg = '請先選擇小組';
    return;
  }
  if (TAC.cwhy && TAC.cwhy[k]) {
    msg = TAC.cwhy[k];
    for (const q of qs) {
      const w = tacOrdWhy(B, q, k);
      if (/^拒絕：/.test(w)) tacNo(inc, q, w);
    }
    if (qs.length > 1) msg = TAC.cwhy[k];
    TAC.ord = null;
    TAC.guideTgt = null;
    return;
  }
  if (TAC_NEEDT[k]) {
    TAC.ord = TAC.ord === k ? null : k;
    TAC.guideTgt = null;
    if (TAC.ord && isPhone()) TAC.mPane = '';
    return;
  }
  let ok = 0;
  qs.forEach((q, i) => {
    if (tacOrder(inc, q, k, k === 'roof' || k === 'roofres' ? B.F - 1 : -1, 0, i > 0)) ok++;
  });
  if (ok && inc.hist && tacHistCmdOf(inc, B) === 'ai') {
    tacHistSetCmd(inc, tacHistIdxOf(inc, B), 'player');
  }
  if (qs.length > 1) msg = TAC_TASK[k] + '：' + ok + ' / ' + qs.length + ' 組受令';
  TAC.ord = null;
  TAC.guideTgt = null;
  if (isPhone() && TAC.mPane === 'cmd') TAC.mPane = '';
}
