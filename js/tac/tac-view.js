// 戰術畫面：樓層平面（俯視）繪製、樓層選擇列、小組卡片、指令列、鍵盤與滑鼠輸入
'use strict';
const tcv = /** @type {HTMLCanvasElement} */ (document.getElementById('tcv')),
  tctx = tcv.getContext('2d');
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
    const c = cv.getContext('2d');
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
  const mid = tcv.parentElement,
    r = mid.getBoundingClientRect(),
    sd = document.getElementById('tacSide');
  const sideFloat = getComputedStyle(sd).position === 'fixed';
  const col = !sideFloat && getComputedStyle(mid).flexDirection === 'column';
  const cw = Math.max(260, Math.floor(r.width - (sideFloat ? 8 : col ? 12 : sd.offsetWidth + 18))),
    ch = Math.max(220, Math.floor(r.height - (sideFloat ? 8 : col ? sd.offsetHeight + 18 : 12)));
  // 寬螢幕（1900 以上，例如 2560×1440）：整個戰術畫面（平面、樓層列、文字）等比例放大，最多 1.5 倍
  TAC_UIS =
    innerWidth >= 1900 && !col && !sideFloat
      ? Math.min(1.5, Math.max(1, Math.min(innerWidth / 1700, innerHeight / 950)))
      : 1;
  tW = Math.floor(cw / TAC_UIS);
  tH = Math.floor(ch / TAC_UIS);
  tcv.style.width = cw + 'px';
  tcv.style.height = ch + 'px';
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
  TAC.pin = null;
  TAC.lastClk = null;
  TAC.mPane = '';
  TAC.road = false;
  TAC.rv = null;
  TAC.vz = null;
  stratT = 0;
  inc.tac.played = 1;
  if (typeof tacHistOpen === 'function' && typeof tacIsHistoric === 'function' && tacIsHistoric(inc, inc.tac)) {
    tacHistOpen(inc);
  }
  const tacEl = document.getElementById('tac');
  tacEl.hidden = false;
  tacEl.dataset.mpane = '';
  tTopH = tWarnH = tSideH = tBotH = '';
  tacUI();
  // 實際案件第一次親自下場：主任秘書的反應（訓練關卡不算）
  if (typeof secLoreTacFirst === 'function' && !(typeof TRAIN !== 'undefined' && TRAIN.inc === inc.id))
    secLoreTacFirst();
  sizeTac();
}
// 底部面板或視窗大小改變時，重算畫布大小
if (window.ResizeObserver)
  new ResizeObserver(() => {
    if (TAC.open) sizeTac();
  }).observe(document.getElementById('tacMid'));
function tacClose(why) {
  const inc = S.inc.find((i) => i.id === TAC.id);
  if (inc && typeof tacHistOnClose === 'function') tacHistOnClose(inc);
  if (inc && inc.tac && !why) radio(inc, '受理', '指揮中心退出戰術畫面，現場戰術交由 AI 指揮官。');
  TAC.open = false;
  TAC.id = null;
  TAC.sq = null;
  TAC.ord = null;
  TAC.guideTgt = null;
  TAC.pin = null;
  TAC.lastClk = null;
  TAC.mPane = '';
  const tacEl = document.getElementById('tac');
  tacEl.hidden = true;
  tacEl.dataset.mpane = '';
  if (why) msg = why;
  size();
  dirty();
}
// 點空間時的智慧預設指令（右鍵或雙擊觸發）：依小組類型、場景與該空間狀態
function tacDefault(B, q, f, c) {
  if (f < 0) return q.ty === 'vent' ? 'ppv' : 'exit';
  const x = tacCel(B, f, c),
    n = B.L.N[c],
    sc = B.sc && B.sc.k,
    srch = x.sl >= 1 ? 'search2' : 'search';
  const can = (k) => !(tacCan(B, q, k, f, c) || tacRefuse(B, q, k, f, c));
  const wrX = B.chemK && B.chem && tacCP(B.chem).wr;
  // 屋頂分區（RF）智慧預設：避難民眾優先救援、帶電太陽能優先滅火器、火點射水、餘燼殘火
  if (f === B.F) {
    if (q.ty === 'ladder')
      return B.roofV > 0 && can('roofres') ? 'roofres' : x.h > 0.03 && can('master') ? 'master' : 'roof';
    if (B.roofV > 0 && x.rfKind === 'open' && can('roofres')) return 'roofres';
    const ic = S.inc.find((i) => i.tac === B);
    if (x.rfKind === 'solar' && x.h > 0.03 && (!ic || ic.pow < 2) && can('extg')) return 'extg';
    if (x.h > 0.03 && can('attack')) return 'attack';
    if (x.emb && can('overhaul')) return 'overhaul';
    if (x.rfKind === 'stair' && can('roof')) return 'roof';
    return 'move';
  }
  // 救生艇／水域救助／高危 RTF 智慧預設
  if (q.ty === 'boat') return B.water ? 'bsrch' : 'exit';
  if (B.water) {
    if (B.water.mode === 'flood' && (B.water.floodLv || 0) > 0.25 && q.ty === 'pump' && can('drain')) return 'drain';
    if ((n.bar || n.tetra) && !x.rope && can('trv')) return 'trv';
    if (n.water && !x.sub && can('throw')) return 'throw';
    if (can('search')) return 'search';
    return 'move';
  }
  if (B.eod && !B.eod.disarmed) {
    if (x.crowd > 0.3 && can('clear')) return 'clear';
    if (!B.zone && can('zone')) return 'zone';
    if (c === B.eod.c && !B.eod.found && (q.ty === 'hazmat' || q.ty === 'robot' || q.epa) && can('ident'))
      return 'ident';
  }
  if (B.rtf && !B.rtf.cleared) {
    if (tacRtfZone(B, f, c) === 'warm' && can('rtf')) return 'rtf';
    if (tacRtfZone(B, f, c) === 'cold' && can('search')) return 'search';
  }
  // 救護編組（醫療大傷場與條件式案類）：受困者先醫療處置，其餘傷患搬運
  if (q.ty === 'ems' && !B.psych) {
    if (x.vic > 0 && x.pin > 0 && can('care')) return 'care';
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
      ? 'roof'
      : x.h > 0.05 && x.srch >= 1 && !x.vic
        ? 'master'
        : x.vic > 0 || x.sl < 1
          ? 'ladder'
          : 'master';
  // 特搜醫療組
  if (q.ty === 'med') return x.pin > 0 && x.vic > 0 && can('care') ? 'care' : 'move';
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
  if (x.crowd > 0.3 && can('clear')) return 'clear';
  if (x.rub) {
    if (!x.shore && can('shore')) return 'shore';
    if (!x.loc && can('locate')) return 'locate';
    if (x.pin > 0 && x.shore && can('extr')) return 'extr';
    if (x.pin > 0 && x.vic > 0 && !tacCared(x) && can('care')) return 'care';
  }
  if (x.pin > 0 && !x.rub) {
    if (!x.stab && can('stab')) return 'stab';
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
        ? 'roof'
        : 'move';
  if (q.ty === 'pump' || q.ty === 'robot') {
    if (x.h > 0.05 && !(wrX && (x.cz || 0) > 0.03)) return 'attack';
    if (q.ty === 'robot') return 'attack';
    return (x.hz || 0) > tacPPEx(q, 'search') ? 'move' : srch;
  }
  if (q.ty === 'vent') return !B.out && can('vent') ? 'vent' : srch;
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
  else TAC.ms.push(id);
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
  }
}
function tacFloor(B, d) {
  TAC.vf = Math.max(0, Math.min(B.F, TAC.vf + d));
  TAC.pin = null;
  TAC.hov = null;
}
function tacCmd(k) {
  const inc = S.inc.find((i) => i.id === TAC.id);
  if (!inc) return;
  const B = inc.tac;
  if (k === 'evac') {
    const n = tacEvac(inc, B);
    radio(
      inc,
      '受理',
      B.bv && !B.bv.boom
        ? '緊急撤離！全員撤到安全距離外，人員清點。'
        : '緊急撤退！所有入室小組立即撤出建物，人員清點。',
    );
    msg = n ? '已下令 ' + n + ' 組撤出' : '';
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
  if (ok && inc.hist && typeof tacHistCmdOf === 'function' && tacHistCmdOf(inc, B) === 'ai') {
    tacHistSetCmd(inc, tacHistIdxOf(inc, B), 'player');
  }
  if (qs.length > 1) msg = TAC_TASK[k] + '：' + ok + ' / ' + qs.length + ' 組受令';
  TAC.ord = null;
  TAC.guideTgt = null;
  if (isPhone() && TAC.mPane === 'cmd') TAC.mPane = '';
}
tcv.addEventListener('contextmenu', (e) => e.preventDefault());
// 指令按鈕滑過時，說明列顯示該指令的說明與不可執行的原因
{
  const tb = document.getElementById('tacBot'),
    hv = (k) => {
      if (k !== TAC.hord) {
        TAC.hord = k;
        tBotH = '';
        tacUI();
      }
    };
  tb.addEventListener('mouseover', (e) => {
    const b = evEl(e).closest('[data-tord]');
    hv(b ? b.dataset.tord : null);
  });
  tb.addEventListener('mouseleave', () => hv(null));
}
// 指標事件 → 戰術畫布座標（含寬螢幕放大與雙指縮放）
function tacPt(e) {
  const r = tcv.getBoundingClientRect();
  return viewToWorld(TAC.vz, (e.clientX - r.left) / TAC_UIS, (e.clientY - r.top) / TAC_UIS);
}
// 目前畫面的縮放鍵（換畫面就重置縮放）；道路配置模式有自己的縮放
function tacVzKey(inc) {
  if (!inc || !inc.tac) return '';
  if (inc.hist && inc.hist.view === 'ov') return 'ov';
  if (inc.hist && inc.hist.view === 'stn') return 'stn:' + inc.hist.stnView;
  if (tacRoadOn(inc)) return 'road';
  return 'tac:' + inc.id;
}
function tacVz(inc) {
  const k = tacVzKey(inc);
  if (!TAC.vz || TAC.vz.key !== k) TAC.vz = viewZoomNew(k);
  return TAC.vz;
}
// 縮放時右上角顯示倍率與還原鈕
const tacZoomBtn = document.createElement('button');
tacZoomBtn.id = 'tacZoomBtn';
tacZoomBtn.hidden = true;
tacZoomBtn.title = '還原縮放（兩指捏合縮放、兩指拖曳平移）';
tacZoomBtn.onclick = () => {
  if (TAC.vz) viewClamp(Object.assign(TAC.vz, { z: 1 }), tW, tH);
  tacZoomSync();
};
tcv.parentElement.appendChild(tacZoomBtn);
function tacZoomSync() {
  const z = TAC.vz && viewZoomed(TAC.vz) ? TAC.vz.z : 1;
  const on = z > 1.001;
  if (tacZoomBtn.hidden === on) tacZoomBtn.hidden = !on;
  const t = '🔍 ' + z.toFixed(1) + '× 還原';
  if (on && tacZoomBtn.textContent !== t) tacZoomBtn.textContent = t;
}
function tacZoomBy(f, sx, sy, dx, dy) {
  const inc = S.inc.find((i) => i.id === TAC.id);
  if (!inc || !inc.tac) return;
  if (tacRoadOn(inc)) {
    tacRoadZoom(f);
    return;
  }
  viewZoomAt(tacVz(inc), f, sx, sy, tW, tH, dx, dy);
  tacZoomSync();
}
attachPinch(tcv, {
  start: () => {
    TAC.drag = null;
    TAC.hov = null;
    const inc = S.inc.find((i) => i.id === TAC.id);
    if (inc && inc.hist) {
      inc.hist.drag = null;
      if (inc.hist.routes) inc.hist.routes._drawing = null;
    }
  },
  move: (f, cx, cy, dx, dy) => {
    const r = tcv.getBoundingClientRect();
    tacZoomBy(f, (cx - r.left) / TAC_UIS, (cy - r.top) / TAC_UIS, dx / TAC_UIS, dy / TAC_UIS);
  },
});
tcv.addEventListener('pointermove', (e) => {
  const { x, y } = tacPt(e);
  const inc = S.inc.find((i) => i.id === TAC.id);
  if (inc && inc.hist && inc.hist.view === 'ov' && typeof tacHistPtrMove === 'function') {
    if (tacHistPtrMove(inc, x, y)) return;
  }
  if (inc && tacRoadOn(inc) && tacRoadPtr('move', inc, x, y, e)) return;
  if (TAC.drag) {
    TAC.drag.x1 = x;
    TAC.drag.y1 = y;
  }
  if (e.pointerType !== 'touch' && !TAC.pin) TAC.hov = { x, y };
});
tcv.addEventListener('pointerleave', (e) => {
  if (e.pointerType !== 'touch' && !TAC.pin) TAC.hov = null;
});
// 樓層只用按鈕（上方 ▲▼、左側樓層列）或 [ ] 鍵切換；滾輪不換層，避免誤觸
tcv.addEventListener(
  'wheel',
  (e) => {
    if (TAC.open) e.preventDefault();
    const inc = TAC.open && S.inc.find((i) => i.id === TAC.id);
    if (inc && tacRoadOn(inc)) tacRoadZoom(e.deltaY < 0 ? 1.2 : 1 / 1.2);
    else if (inc && e.ctrlKey) {
      // 觸控板捏合（瀏覽器送出 ctrl＋滾輪）：以游標為中心縮放
      const r = tcv.getBoundingClientRect();
      tacZoomBy(Math.exp(-e.deltaY * 0.01), (e.clientX - r.left) / TAC_UIS, (e.clientY - r.top) / TAC_UIS, 0, 0);
    }
  },
  { passive: false },
);
// 畫面點擊：未選指令時左鍵房間＝查看並釘選房況，右鍵或雙擊＝下智慧預設指令；已選指令時左鍵直接下令
tcv.addEventListener('pointerdown', (e) => {
  const inc = S.inc.find((i) => i.id === TAC.id);
  if (!inc || !inc.tac) return;
  const B = inc.tac,
    { x, y } = tacPt(e);
  if (inc.hist && inc.hist.view === 'ov' && typeof tacHistPtrDown === 'function') {
    tacHistPtrDown(inc, x, y, e);
    return;
  }
  // 道路配置模式：拖曳車輛、平移與按鈕，不走一般的點選與框選
  if (tacRoadOn(inc)) {
    tacRoadPtr('down', inc, x, y, e);
    tcv.setPointerCapture(e.pointerId);
    return;
  }
  const hit = TAC.hits.find((h) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h);
  if (inc.hist && inc.hist.view === 'stn' && typeof tacHistStnCanvasClick === 'function') {
    if (hit) tacHistStnCanvasClick(inc, hit);
    return;
  }
  if (e.pointerType === 'touch') {
    TAC.hov = { x, y, pin: 1 };
    if (TAC.mPane === 'tools' || TAC.mPane === 'side') {
      TAC.mPane = '';
      tTopH = tBotH = tSideH = '';
      tacUI();
    }
  }
  if (hit && hit.t === 'flr') {
    TAC.vf = hit.f;
    TAC.pin = null;
    TAC.hov = null;
    return;
  }
  if (
    hit &&
    hit.t === 'psychAct' &&
    TAC.ord === 'guide' &&
    e.button !== 2 &&
    !(TAC.guideTgt && TAC.guideTgt.kind === 'pol' && hit.kind === 'fam')
  ) {
    TAC.guideTgt = { kind: hit.kind, id: hit.id, label: hit.label };
    msg = '已選定引導對象【' + hit.label + '】，請點選目標房間或屋外安全區';
    tBotH = tSideH = '';
    tacUI();
    return;
  }
  if (hit && hit.t === 'sq' && e.button !== 2) {
    if (e.shiftKey || e.ctrlKey || e.metaKey) tacToggle(B, hit.id);
    else tacSel(B, hit.id);
    tBotH = '';
    tacUI();
    return;
  }
  if (e.button === 2) {
    TAC.pin = null;
    TAC.lastClk = null;
    tacClick(inc, B, hit, e, x, y);
    return;
  }
  TAC.drag = { x0: x, y0: y, x1: x, y1: y, add: e.shiftKey || e.ctrlKey || e.metaKey, hit };
  tcv.setPointerCapture(e.pointerId);
});
tcv.addEventListener('pointerup', (e) => {
  const inc0 = S.inc.find((i) => i.id === TAC.id);
  if (inc0 && inc0.hist && inc0.hist.view === 'ov' && typeof tacHistPtrUp === 'function') {
    const { x: x0, y: y0 } = tacPt(e);
    if (tacHistPtrUp(inc0, x0, y0)) return;
  }
  if (inc0 && tacRoadOn(inc0)) {
    const p1 = tacPt(e);
    tacRoadPtr('up', inc0, p1.x, p1.y, e);
    return;
  }
  const d = TAC.drag;
  TAC.drag = null;
  if (!d) return;
  const inc = S.inc.find((i) => i.id === TAC.id);
  if (!inc || !inc.tac) return;
  const B = inc.tac;
  if (Math.hypot(d.x1 - d.x0, d.y1 - d.y0) > 8) {
    // 框選
    const x0 = Math.min(d.x0, d.x1),
      x1 = Math.max(d.x0, d.x1),
      y0 = Math.min(d.y0, d.y1),
      y1 = Math.max(d.y0, d.y1);
    const ids = Object.keys(TAC.sqp || {})
      .map((k) => (/^\d+$/.test(k) ? +k : k))
      .filter((id) => {
        const p = TAC.sqp[id];
        return p && p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1;
      });
    if (d.add) {
      for (const id of ids) if (TAC.ms.indexOf(id) < 0) TAC.ms.push(id);
    } else TAC.ms = ids;
    TAC.sq = TAC.ms[0] || null;
    TAC.ord = null;
    TAC.guideTgt = null;
    TAC.pin = null;
    if (ids.length) msg = '已選取 ' + TAC.ms.length + ' 組';
    tBotH = '';
    tacUI();
    return;
  }
  if (TAC.ord) {
    TAC.pin = null;
    TAC.lastClk = null;
    tacClick(inc, B, d.hit, e, d.x0, d.y0);
    return;
  }
  if (d.hit && d.hit.t === 'cell') {
    const now = performance.now(),
      ck = 'c:' + d.hit.f + ',' + d.hit.c;
    if (TAC.lastClk && TAC.lastClk.k === ck && now - TAC.lastClk.t < 360) {
      TAC.lastClk = null;
      TAC.pin = null;
      tacClick(inc, B, d.hit, e, d.x0, d.y0);
      return;
    }
    TAC.lastClk = { k: ck, t: now };
    TAC.pin = { f: d.hit.f, c: d.hit.c, x: d.x0, y: d.y0 };
    TAC.hov = { x: d.x0, y: d.y0, pin: 1 };
    return;
  }
  if (TAC.pin) {
    TAC.pin = null;
    TAC.hov = null;
    TAC.lastClk = null;
    return;
  }
  TAC.lastClk = null;
  tacClick(inc, B, d.hit, e, d.x0, d.y0);
});
tcv.addEventListener('pointercancel', () => {
  TAC.drag = null;
  const inc = S.inc.find((i) => i.id === TAC.id);
  if (inc && inc.hist) {
    inc.hist.drag = null;
    if (inc.hist.routes) inc.hist.routes._drawing = null;
  }
});
// 歷史性案件右側站點調色盤手拉至左側總覽地圖（支援滑鼠與觸控）
{
  const sdEl = document.getElementById('tacSide');
  if (sdEl) {
    sdEl.addEventListener('pointerdown', (e) => {
      if (e.button === 2) return;
      const el = evEl(e);
      if (el.closest('button')) return;
      const item = el.closest('[data-thdrag]');
      if (!item) return;
      const inc = S.inc.find((i) => i.id === TAC.id);
      if (!inc || !inc.hist || inc.hist.view !== 'ov') return;
      if (typeof tacHistStartDragFromUI === 'function') tacHistStartDragFromUI(inc, item.dataset.thdrag, e);
    });
  }
  window.addEventListener('pointermove', (e) => {
    if (!TAC.open) return;
    const inc = S.inc.find((i) => i.id === TAC.id);
    if (!inc || !inc.hist || inc.hist.view !== 'ov' || !inc.hist.drag) return;
    const { x, y } = tacPt(e);
    if (typeof tacHistPtrMove === 'function') tacHistPtrMove(inc, x, y);
  });
  window.addEventListener('pointerup', (e) => {
    if (!TAC.open) return;
    const inc = S.inc.find((i) => i.id === TAC.id);
    if (!inc || !inc.hist || inc.hist.view !== 'ov' || !inc.hist.drag) return;
    const { x, y } = tacPt(e);
    if (typeof tacHistPtrUp === 'function') tacHistPtrUp(inc, x, y);
  });
}
function tacClick(inc, B, hit, e, x, y) {
  const qs = tacSelList(B),
    q = qs[0];
  if (!q) {
    if (hit && hit.t === 'cell') {
      TAC.pin = { f: hit.f, c: hit.c, x, y };
      TAC.hov = { x, y, pin: 1 };
    }
    return;
  }
  // 精神急症「引導移動」兩步驟流程：先選對象（患者／家屬／員警），再點目的地（房間或屋外安全區）
  if (TAC.ord === 'guide' && e.button !== 2) {
    if (hit && hit.t === 'psychAct' && TAC.guideTgt && TAC.guideTgt.kind === 'pol' && hit.kind === 'fam') {
      TAC.guideTgt.holdFam = hit.id;
    } else if (hit && hit.t === 'psychAct') {
      TAC.guideTgt = { kind: hit.kind, id: hit.id, label: hit.label };
      msg = '已選定引導對象【' + hit.label + '】，請點選目標房間或屋外安全區';
      tBotH = tSideH = '';
      tacUI();
      return;
    }
    if (!TAC.guideTgt) {
      msg = '請先點選要引導的對象（畫布上的患者／家屬／員警，或右側欄快速選擇鈕）';
      tBotH = '';
      tacUI();
      return;
    }
  }
  let f = -1,
    c = 0,
    side = null;
  if (hit && hit.t === 'roof') {
    qs.forEach((s, i) => tacOrder(inc, s, 'roofres', B.F - 1, 0, i > 0));
    TAC.ord = null;
    TAC.guideTgt = null;
    tBotH = '';
    tacUI();
    return;
  }
  if (hit && hit.t === 'cell') {
    f = hit.f;
    c = hit.c;
  } else if (hit && hit.t === 'psychAct') {
    f = hit.f;
    c = hit.c;
  } else if (hit && hit.t === 'side') side = hit.s;
  else return;
  let ok = 0;
  qs.forEach((q, i) => {
    let k = e.button === 2 || !TAC.ord ? tacDefault(B, q, f, c) : TAC.ord;
    // 點道路：幫浦／雲梯車移車；排煙組在該側入口做正壓排煙；室內小組撤出（精神急症引導移動至屋外時保留 guide）
    if (side && k === 'guide') {
      /* 保留 guide，目的地為屋外安全區（f=-1） */
    } else if (side && B.exp[side] !== undefined && !B.sd[side].road) k = q.ty === 'pump' || q.vol ? 'cover' : '';
    else if (side && k !== 'truck' && k !== 'cover' && k !== 'guard' && k !== 'force' && k !== 'dctrl')
      k = tacIn(q)
        ? 'exit'
        : (q.ty === 'pump' || q.ty === 'ladder') && side !== q.tside
          ? 'truck'
          : q.ty === 'vent'
            ? 'ppv'
            : k;
    if (k === 'guard' && side) k = 'cover';
    if (k === 'cover' && !side && B.out && f >= 0) k = 'guard'; // 室外場景：點要保護的建物
    if (!k) {
      if (!i) msg = '點鄰棟可下令幫浦組或義消做鄰棟周界防護';
      return;
    }
    if ((k === 'truck' || k === 'cover') && !side) {
      if (!i) msg = k === 'truck' ? '移車請點選建物外的道路' : '鄰棟周界防護請點選鄰棟那一側';
      return;
    }
    if (
      TAC_NEEDT[k] &&
      k !== 'truck' &&
      k !== 'cover' &&
      k !== 'guard' &&
      k !== 'guide' &&
      !((k === 'force' || k === 'dctrl') && side) &&
      f < 0
    ) {
      if (!i) msg = '請點選建物內的房間';
      return;
    }
    // 破壞進入／門控進入：點在門附近就指定那扇門（站在較安全的一側）
    let door = null,
      c2 = c;
    if ((k === 'force' || k === 'dctrl') && f >= 0) {
      const G = tacGeo(B);
      let bd = 20;
      for (const o of B.L.N[c].nb) {
        const [mx, my] = tacDoorMid(G, c, o),
          d = Math.hypot(mx - x, my - y);
        if (d < bd) {
          bd = d;
          door = o;
        }
      }
      if (door !== null) {
        const a = tacCel(B, f, c),
          b = tacCel(B, f, door);
        if (a.h + a.s * 0.3 > b.h + b.s * 0.3) {
          c2 = door;
          door = c;
        }
      }
    }
    if (tacOrder(inc, q, k, f, c2, i > 0, side, door)) ok++;
  });
  if (ok && inc.hist && typeof tacHistCmdOf === 'function' && tacHistCmdOf(inc, B) === 'ai') {
    tacHistSetCmd(inc, tacHistIdxOf(inc, B), 'player');
  }
  if (qs.length > 1) msg = '下令 ' + ok + ' / ' + qs.length + ' 組';
  TAC.ord = null;
  TAC.guideTgt = null;
  tBotH = tSideH = '';
  tacUI();
}
// 戰術畫面的按鈕：點擊時依 data-* 屬性分派（新增時加進 TAC_CLICK）
const TAC_CLICK = [
  'tdec',
  'tall',
  'tmall',
  'tpow',
  'tdcm',
  'tdcs',
  'tdw',
  'tsop',
  'talarm',
  'tunsop',
  'tsug',
  'tsugall',
  'tidle',
  'tbmin',
  'tfin',
  'tsys',
  'troe',
  'troeopen',
  'tfl',
  'ttab',
  'tsq',
  'tord',
  'tpause',
  'texit',
  'thand',
  'tabdrill',
  'tamb',
  'tstn',
  'trole',
  'task',
  'treq',
  'tlv',
  'telev',
  'tspd',
  'tsnd',
  'text',
  'tret',
  'twsp',
  'troad',
  'tap',
  'tepa',
  'tma',
  'tpg',
  'trbrief',
  'tstrat',
  'tsec',
  'tsecmv',
  'thov',
  'thtake',
  'thai',
  'thsend',
  'thret',
  'thbal',
  'thhold',
  'thotab',
  'thauto',
  'thlv',
  'thsv',
  'thmorg',
  'thsup',
  'thpress',
  'thstn',
  'thdrag',
  'thplace',
  'thrm',
  'thpol',
  'thrmode',
  'thrclr',
  'thmreg',
  'thmregall',
  'thmhosp',
  'thmpol',
  'thmtab',
  'thmboost',
  'thmord',
  'thmpair',
  'thminc',
  'thfam',
  'thlz',
  'thvol',
  'thsrole',
  'threst',
  'thambmode',
  'thrauto',
  'thtrfa',
  'thpolreq',
  'tsfx',
  'thelp',
  'tmpane',
  'tmcancel',
];
const TAC_CLICK_SEL = TAC_CLICK.map((k) => '[data-' + k + ']').join(',');
document.getElementById('tac').addEventListener('click', (e) => {
  const b = evEl(e).closest(TAC_CLICK_SEL);
  if (!b) return;
  const D = b.dataset;
  if (D.tmpane) {
    TAC.mPane = TAC.mPane === D.tmpane ? '' : D.tmpane;
    tTopH = tBotH = tSideH = '';
    tacUI();
    requestAnimationFrame(sizeTac);
    return;
  }
  if (D.tmcancel) {
    TAC.ord = null;
    TAC.guideTgt = null;
    TAC.pin = null;
    TAC.hov = null;
    msg = '已取消目標選擇';
    tBotH = '';
    tacUI();
    return;
  }
  msg = '';
  const ic = S.inc.find((i) => i.id === TAC.id);
  if (ic && ic.tac) {
    const B = ic.tac;
    if (D.tamb) tacAmbReq(ic, B);
    if (D.tsys) tacSysTog(ic, B, D.tsys);
    if (D.task) tacAsk(ic, B, D.task);
    if (D.treq) tacReinf(ic, B, D.treq);
    if (D.tlv) tacUpgradeLv(ic, B, +D.tlv);
    if (D.tepa) epaCall(ic);
    if (D.text) tacExtCall(ic, B, D.text);
    if (D.tret) tacRetTog(ic, +D.tret);
    if (D.tma) maCall(ic, D.tma);
    if (D.twsp) {
      msg = wspClick(ic, D.twsp) || '供水鏈已調整';
      tSideH = '';
    }
    if (typeof tacHistClick === 'function' && tacHistClick(ic, D)) {
      tTopH = tWarnH = tBotH = tSideH = '';
      tacUI();
      return;
    }
    if (D.tsec !== undefined) {
      if (ic.tacS) tacSecSwitch(ic, +D.tsec);
      else if (typeof tacHistInspect === 'function') tacHistInspect(ic, +D.tsec);
      tacUI();
      return;
    }
    if (D.tsecmv !== undefined) tacSecMove(ic, B, +D.tsecmv);
    if (D.telev && B.elev && !B.elOn && !(B.elT > 0)) {
      B.elT = 10;
      radio(ic, '受理', '消防專用升降機切換消防模式中。');
    }
  }
  if (D.tspd) {
    TAC.spd = +D.tspd;
  }
  if (D.troad) {
    TAC.road = !TAC.road;
    TAC.rv = null;
    tTopH = '';
    tacUI();
    return;
  }
  if (D.tsnd) {
    sirenToggle();
    if (typeof sfxSyncHeaderBtn === 'function') sfxSyncHeaderBtn();
    tTopH = '';
    tacUI();
    return;
  }
  if (D.tsfx) {
    if (typeof sfxPopToggle === 'function') sfxPopToggle();
    return;
  }
  if (D.thelp) {
    if (typeof helpToggle === 'function') helpToggle();
    return;
  }
  if (D.troeopen) {
    if (typeof roeOpen === 'function') roeOpen('inc');
    return;
  }
  if (D.troe) {
    const ic = S.inc.find((i) => i.id === TAC.id);
    if (ic && ic.tac) {
      ic.tac.roe = D.troe;
      ic.tac.roeSet = 1;
      if (typeof tacRoe === 'function') tacRoe(ic.tac).entryMode = D.troe;
      const desc =
        D.troe === 'dctrl'
          ? '門控進入（在門口反覆開關門、短促射水冷卻後才進去；較慢，悶燒空間不易爆燃）'
          : '破壞進入（較快，悶燒空間容易爆燃）';
      radio(ic, '受理', '進入方式 ROE：' + desc + '。');
      tBotH = '';
    }
  }
  if (D.tap) {
    TAC.autoPause = !TAC.autoPause;
  }
  if (D.tbmin) {
    TAC.bmin = !TAC.bmin;
    tBotH = '';
    tacUI();
    return;
  }
  if (ic && ic.tac) {
    const B = ic.tac;
    if (D.tstn) {
      if (B.st[D.tstn]) {
        tacStnClose(ic, B, D.tstn);
        if (D.tstn === 'air') B.airOff = 1;
        if (D.tstn === 'icp') B.icpOff = 1;
        if (D.tstn === 'stage') (B.staffOff || (B.staffOff = {})).stage = 1;
      } else {
        if (D.tstn === 'icp') B.icpOff = 0;
        if (D.tstn === 'stage' && B.staffOff) delete B.staffOff.stage;
        tacStnOpen(ic, B, D.tstn);
      }
    }
    if (D.trole) {
      const nxt = !B.role[D.trole];
      if (!nxt) (B.staffOff || (B.staffOff = {}))[D.trole] = 1;
      else if (B.staffOff) delete B.staffOff[D.trole];
      tacRoleSet(ic, B, D.trole, nxt);
    }
    if (D.talarm && !B.alarmOff) {
      const q = B.sq.find((x) => x.f >= 0 && !x.down);
      B.alarmOff = 1;
      radio(ic, q ? q.cs : '現場', '住警器已按下靜音，警報解除，現場通訊恢復清楚。');
    }
    if (D.tsop) {
      B.sop = B.sop === 1 ? 2 : B.sop === 2 ? 0 : 1;
      if (!B.sop) for (const q of B.sq) q.pc = 1;
      radio(
        ic,
        '指揮官',
        B.sop === 1
          ? '各組依到場標準作業（SOP）行動，另有指示再下令。'
          : B.sop === 2
            ? 'SOP 只管安全與後勤（佔水、救護、RIT），攻擊與搜索由指揮官下令。'
            : '取消 SOP，各組待命，等指揮官下令。',
      );
    }
    if (D.tunsop) {
      const id = /^\d+$/.test(D.tunsop) ? +D.tunsop : D.tunsop,
        q = B.sq.find((x) => x.u === id);
      if (q) {
        q.pc = 0;
        q.pcI = 0;
        msg = q.cs + ' 已交回 SOP 接手';
        radio(ic, '指揮官', q.cs + ' 交回標準作業（SOP）自動調度。');
      }
    }
    if (D.tsug) {
      const q = B.sq.find((x) => x.u === TAC.sq);
      if (q && !tacDoSuggest(ic, B, q)) msg = q.cs + '：目前沒有合適的建議任務';
    }
    if (D.tsugall) {
      let n = 0;
      for (const q of tacIdleQ(ic, B)) if (tacDoSuggest(ic, B, q)) n++;
      msg = n ? '已套用 ' + n + ' 組建議任務' : '目前沒有合適的建議任務';
    }
    if (D.tidle) {
      const l = tacIdleQ(ic, B);
      if (l.length) {
        const i = l.findIndex((q) => q.u === TAC.sq);
        tacSel(B, l[(i + 1) % l.length].u);
      }
    }
    if (D.tfin) tacFinishGo(ic, B, D.tfin);
    if (D.tdcm) {
      const d = tacDcn(B);
      d.mode = d.mode === 'dry' ? 'wet' : 'dry';
      radio(
        ic,
        '除污站',
        '除污方式改為' + (d.mode === 'dry' ? '乾除污（脫除外層防護衣、刷除、吸附）' : '濕除污（沖淋、中和）') + '。',
      );
    }
    if (D.tdcs) {
      const d = tacDcn(B),
        ss = ['n', 'e', 's', 'w'];
      if (ss.length) {
        d.side = ss[(ss.indexOf(d.side) + 1) % ss.length];
        if (B.st.decon) B.st.decon.side = d.side;
        radio(
          ic,
          '除污站',
          '除污站移到' + TAC_SDN[d.side] + '側' + (tacDownSide(B, d.side) ? '（下風處！）' : '') + '。',
        );
      }
    }
    if (D.tdw) tacDwSet(ic, B, D.tdw);
    if (D.tdec !== undefined) tacDecPick(ic, B, +D.tdec);
    if (D.tmall) {
      TAC.mAll = !TAC.mAll;
      tBotH = '';
    }
    if (D.tall) {
      TAC.allCmd = !TAC.allCmd;
      tBotH = '';
    }
    if (D.tpow) tacPowReq(ic, B);
    if (D.tpg && B.psych && typeof tacPsychPickGuide === 'function') {
      tacPsychPickGuide(B, D.tpg);
    }
  }
  if (D.ttab) {
    TAC.tab = D.ttab;
    tacUI();
    return;
  }
  if (D.tstrat) {
    TAC.stratOp = !TAC.stratOp;
    tacUI();
    return;
  }
  if (D.trbrief !== undefined) {
    trainFold(D.trbrief);
    tacUI();
    return;
  }
  if (D.tfl) {
    const ic = S.inc.find((i) => i.id === TAC.id);
    if (ic && ic.tac) {
      tacFloor(ic.tac, +D.tfl);
      tacUI();
    }
    return;
  }
  if (D.texit) {
    const ic = S.inc.find((i) => i.id === TAC.id);
    if (ic && ic.hist) {
      const now = Date.now();
      if (ic.hist.exitArmAt && now < ic.hist.exitArmAt) {
        ic.hist.exitArmAt = 0;
        tacClose();
        return;
      }
      ic.hist.exitArmAt = now + 4000;
      msg = '防誤觸確認：4 秒內再點一次「返回指揮中心」即可離開歷史性案件';
      tTopH = '';
      tacUI();
      setTimeout(() => {
        if (ic && ic.hist && ic.hist.exitArmAt && Date.now() >= ic.hist.exitArmAt) {
          ic.hist.exitArmAt = 0;
          tTopH = '';
          if (TAC.open && TAC.id === ic.id) tacUI();
        }
      }, 4100);
      return;
    }
    tacClose();
    return;
  }
  if (D.thand) {
    const ic = S.inc.find((i) => i.id === TAC.id);
    if (ic && ic.tac) tacHandoff(ic, ic.tac);
    return;
  }
  if (D.tabdrill) {
    const ic = S.inc.find((i) => i.id === TAC.id);
    if (ic && typeof sdayAbortDrill === 'function') sdayAbortDrill(ic);
    return;
  }
  if (D.tpause) {
    paused = !paused;
    if (!paused) TAC.pmsg = '';
    $('btnPause').textContent = paused ? '繼續' : '暫停';
  }
  if (D.tsq) {
    const inc = S.inc.find((i) => i.id === TAC.id);
    if (inc) {
      const id = /^\d+$/.test(D.tsq) ? +D.tsq : D.tsq;
      if (e.shiftKey || e.ctrlKey || e.metaKey) tacToggle(inc.tac, id);
      else tacSel(inc.tac, id);
    }
  }
  if (D.tord) tacCmd(D.tord);
  tTopH = tWarnH = tBotH = tSideH = '';
  tacUI();
});
document.addEventListener('keydown', (e) => {
  if (!TAC.open || /INPUT|TEXTAREA|SELECT/.test(evEl(e).tagName)) return;
  if (typeof helpOn !== 'undefined' && helpOn) return;
  if (typeof sfxPopOn !== 'undefined' && sfxPopOn) return;
  const inc = S.inc.find((i) => i.id === TAC.id);
  if (!inc) return;
  const k = e.key.toLowerCase();
  if (k === 'escape') {
    if (typeof roeOn !== 'undefined' && roeOn) {
      roeClose();
      return;
    }
    if (TAC.ord) {
      TAC.ord = null;
      TAC.guideTgt = null;
    } else if (TAC.pin) {
      TAC.pin = null;
      TAC.hov = null;
    } else if (inc.hist && typeof tacHistOpenOverview === 'function') {
      // 歷史性案件按 Esc 僅退回總指揮總覽或取消手拉模式，絕不誤觸離開案件
      if (inc.hist.view !== 'ov') {
        tacHistOpenOverview(inc);
      } else {
        if (inc.hist.routes) {
          inc.hist.routes.mode = null;
          inc.hist.routes._drawing = null;
        }
        if (inc.hist.map) inc.hist.map.selStn = null;
        inc.hist.drag = null;
        inc.hist.exitArmAt = 0;
        msg = '已留在總指揮總覽（若要離開歷史性案件，請雙擊右上「返回指揮中心」）';
      }
    } else tacClose();
  } else if (k === 'tab' || k === '`') {
    e.preventDefault();
    if (k === 'tab' && !e.shiftKey && inc.hist && typeof tacHistBoards === 'function') {
      const Bs = tacHistBoards(inc);
      if (inc.hist.view === 'ov') tacHistInspect(inc, 0);
      else if (inc.tacS && (inc.tacA || 0) + 1 < Bs.length) tacSecSwitch(inc, (inc.tacA || 0) + 1);
      else tacHistOpenOverview(inc);
    } else if (k === 'tab' && !e.shiftKey && inc.tacS && inc.tacS.length > 1) {
      const next = ((inc.tacA || 0) + 1) % inc.tacS.length;
      tacSecSwitch(inc, next);
    } else {
      const idle = inc.tac.sq.filter((q) => (q.task === 'idle' || q.task === 'hold') && !q.down && !q.gone);
      if (idle.length) {
        const curIdx = idle.findIndex((q) => q.u === TAC.sq);
        const nxt = idle[(curIdx + 1) % idle.length];
        tacSel(inc.tac, nxt.u);
      } else {
        msg = '目前沒有待命中的小組';
      }
    }
  } else if (k === ' ') {
    e.preventDefault();
    paused = !paused;
    if (!paused) TAC.pmsg = '';
    $('btnPause').textContent = paused ? '繼續' : '暫停';
  } else if (/^[1-9]$/.test(k)) {
    const q = inc.tac.sq[+k - 1];
    if (q) tacSel(inc.tac, q.u);
  } else if (k === '[' || k === 'pagedown') {
    e.preventDefault();
    tacFloor(inc.tac, -1);
  } else if (k === ']' || k === 'pageup') {
    e.preventDefault();
    tacFloor(inc.tac, 1);
  } else if (TAC_KEYS[k]) {
    msg = '';
    tacCmd(TAC_KEYS[k]);
  } else return;
  tTopH = tWarnH = tBotH = '';
  tacUI();
});
