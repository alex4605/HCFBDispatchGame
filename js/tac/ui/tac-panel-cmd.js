// 戰術指令列：不可執行的原因、快速指令、全隊命令與底部面板
// 接續檔：tac-panel-squad.js（選取中的小組、小組籤與底部面板）
'use strict';

// 指令能否下給這一組：回傳不可執行的原因（'' 表示可以）；需點目標的指令只看小組本身，目標相關的限制等點了再判斷
/** @param {TacticalState} B @param {Squad} q @param {string} k */
function tacOrdWhy(B, q, k) {
  if (q.rtfLock) return '該組正由警方護衛執行 RTF 任務，暫時不受消防單獨控制';
  if (/^ppe/.test(k))
    return q.ty === 'ladder' || q.ty === 'robot' || q.ty === 'boat'
      ? '此組不需換裝'
      : tacIn(q)
        ? '人員在室內，需先撤出才能換裝'
        : q.down
          ? '該組已倒地'
          : q.task === 'station'
            ? '駐守站點中，請先撤除站點'
            : '';
  if (k === 'ask') return tacAskWhy(B, q);
  if (k === 'emsby') return tacEmsReadyWhy(B, q);
  if (k === 'duo') return tacDuoWhy(B, q);
  if (k === 'noz') return tacNzWhy(findInc(TAC.id), B, q);
  if (k === 'dcool')
    return tacIsBasicVol(q)
      ? '拒絕：' + tacSk(q).n + '限屋外水線，不執行室內門控冷卻（可改派義消+或正職）'
      : q.ty !== 'pump' && q.sk !== 'volp'
        ? '門控冷卻需要幫浦組或義消+（帶水線）'
        : q.sk === 'volp' && !tacVolPump(B) && !(B.sp && B.sp.on)
          ? '現場無停妥之警消幫浦車可供拉水線'
          : tacRefuse(B, q, k);
  if (k === 'veis')
    return q.ty === 'robot'
      ? '機器人無法執行'
      : q.sdb
        ? '自衛消防編組不執行入室搜救'
        : q.tcert
          ? 'T-CERT 防災士僅執行安全區輕搜救'
          : tacIsBasicVol(q)
            ? '拒絕：' + tacSk(q).n + '不執行入室搜救（可改派義消+或正職）'
            : tacIn(q)
              ? '人員要在屋外（由窗口進入）'
              : B.out
                ? '室外場景不適用'
                : '';
  if (tacIsBasicVol(q) && TAC_VOLNO[k])
    return '拒絕：' + tacSk(q).n + '僅負責外圍水線、後勤與乾淨空間初搜，不執行高危任務（可改派義消+或正職）';
  const t = TAC_NEEDT[k],
    pr = (
      B.L.N.find((n) => n.ty === 'room' && n.wins && n.wins.some((w) => ((B.sd || {})[w] || {}).road)) ||
      B.L.N.find((n) => n.ty === 'room') ||
      B.L.N[0]
    ).c;
  let why =
    k === 'truck'
      ? tacCan(B, q, 'truck')
      : k === 'roofres' || k === 'roof'
        ? tacCan(B, q, k, B.F - 1, 0)
        : tacCan(B, q, k, t ? B.bf : -1, t ? pr : 0);
  // 要點目標的指令：試探的空間不合適（例如沒有受困者）時，改找全場有沒有任何可以執行的目標（每組每指令快取 1 秒）
  if (why && t && !/高度|道路|窗|地下|樓梯|搜索|頂樓|房間|請點/.test(why)) {
    const C = TAC.wc || (TAC.wc = {}),
      ck = q.u + '|' + k,
      e = C[ck];
    if (e && Math.abs(S.t - e.t) < 1) why = e.w;
    else {
      for (const x of B.cells)
        if (x.ty !== 'stair' && !tacCan(B, q, k, x.f, x.c)) {
          why = '';
          break;
        }
      C[ck] = { t: S.t, w: why };
    }
  }
  return why && !(t && /高度|道路|窗|地下|樓梯|搜索|頂樓|房間|請點/.test(why)) ? why : tacRefuse(B, q, k);
}
/** 為什麼這組還沒有水線 @param {TacticalState} B @param {Squad} q @param {number} L 可用水線數 */
function tacNoLineWhy(B, q, L) {
  if (L < 1) return '現在沒有水可以出水線（接水源，或等水箱補水）';
  if (tacHandLine(B, q) && !q.hl) return '小組手上還沒有水線，拿到水帶後才會出水';
  const n = B.sq.filter((x) => x.line).length + (B.dl || []).filter((d) => d.live).length;
  if (n >= L) return '未分到水：可用 ' + L + ' 線已用完（增加幫浦車或接水源）';
  if (TAC_WET_HEAVY[q.task] && n + 2 > L) return '未分到水：這個任務要用 2 線，只剩 ' + (L - n) + ' 線';
  return '還沒就位，到位後才會出水';
}
// 水線下方一行：供水車 出水 N kg/cm²（影響原因）
/** @param {Incident} inc @param {TacticalState} B @param {Squad} q @param {number} L @param {string} cs 水線從哪台車出來 */
function tacLineWhy(inc, B, q, L, cs) {
  const sup = q.src === 'sp' ? '連結送水管' : cs;
  if (!q.line) return '<div class="tlr"><i>' + tacNoLineWhy(B, q, L) + '</i></div>';
  const base = q.task === 'trans' || q.task === 'cover' || q.task === 'guard' ? 5 : 7,
    wo = waterOK(inc);
  const kg = wo ? Math.round(base * Math.max(0, q.pf) * 10) / 10 : 0;
  const why = (q.pfR || []).map((r) => r[0]);
  if (!wo) why.unshift('水源見底，射水中斷');
  return (
    '<div class="tlr">' +
    esc(sup) +
    ' 出水 <b>' +
    kg +
    '</b> kg/cm²（' +
    (why.length
      ? why.map((w) => (/−|見底|燒破|沒有|未接/.test(w) ? '<i>' + esc(w) + '</i>' : esc(w))).join('、')
      : '正常') +
    '）</div>'
  );
}
// 指令說明拆成欄位：可執行／目標／效果／注意
function tacDescF(d) {
  d = tacRStr(d);
  const p = d.split('｜');
  return p.length < 3 ? { fx: d } : { who: p[0], tgt: p[1], fx: p[2], note: p[3] || '' };
}
// 指令面板：上方說明列（選取的小組、滑過或選定的指令說明與不可執行原因），下方依類別分組的按鈕
/** @param {Incident} inc @param {TacticalState} B */
function tacCmdHTML(inc, B) {
  const qs = tacSelList(B),
    hzOn = !!B.chem || !!B.eod || tacPPECap(inc).A > 0 || B.sq.some((q) => q.epa || q.ty === 'hazmat');
  /** @type {Record<string, string>} */
  const why = {};
  TAC.cwhy = why;
  // 「下一步」提到的指令：標出來，手機也排進常用
  const nx = B.done ? null : tacNextOf(inc, B, tacCloseItems(inc, B)),
    named = (/** @type {any} */ o) =>
      !!nx && (nx.how.includes('「' + (tacTN(B, o[0]) || o[1]) + '」') || nx.how.includes('「' + o[1] + '」'));
  const btn = (o) => {
    const k = o[0],
      t = TAC_NEEDT[k],
      on2 = tacAltN(B, k);
    let ok = 0,
      r = '';
    for (const q of qs) {
      const w = tacOrdWhy(B, q, k);
      if (!w) ok++;
      else if (!r) r = (qs.length > 1 ? q.cs + '：' : '') + w;
    }
    if (!qs.length) r = '請先選擇小組';
    if (!ok) why[k] = r;
    const cls = (TAC.ord === k ? 'on ' : '') + (ok ? '' : 'dis ') + (t ? 'otg' : 'onw') + (named(o) ? ' nxt' : '');
    return (
      '<button data-tord="' +
      k +
      '" class="' +
      cls +
      '"><i class="emo">' +
      (TAC_EMO[k] || '') +
      '</i>' +
      (on2 ? on2[0] : o[1]) +
      (qs.length > 1 && ok && ok < qs.length ? ' <i class="cnt">' + ok + '/' + qs.length + '</i>' : '') +
      (named(o) ? ' <i class="nxl">下一步</i>' : '') +
      (o[2] ? ' <span class="key">' + o[2] + '</span>' : '') +
      '</button>'
    );
  };
  let h = '',
    hid = 0;
  /** @type {any[]} 本案顯示中的指令（依群組順序），供手機「常用」列挑選 */
  const shown = [];
  /** 這件案件有沒有這個指令 @param {string} k */
  const here = (k) => {
    const w = TAC_ORD_ONLY[k];
    if (!w) return true;
    if (w === 'haz') return hzOn;
    if (w === 'wild') return !!B.wild;
    return TAC.allCmd || (w === 'rtf' ? !!(B.rtf && !B.rtf.cleared) : !!B.psych);
  };
  for (const gp of TAC_GRP) {
    const all = gp[1].filter((o) => here(o[0])),
      os = all.filter((o) => TAC.allCmd || TAC.ord === o[0] || tacCmdRel(B, o[0]));
    hid += all.length - os.length;
    if (!os.length) continue;
    shown.push(...os);
    h += '<div class="tgrp"><span class="tgl">' + gp[0] + '</span>' + os.map(btn).join('') + '</div>';
  }
  if (hid || TAC.allCmd)
    h +=
      '<div class="tgrp"><button data-tall="1" class="tmore" title="本案用不到的指令（例如建物案件的化災、救助指令）預設隱藏">' +
      (TAC.allCmd ? '▴ 只顯示本案指令' : '▾ 全部指令（另有 ' + hid + ' 個）') +
      '</button></div>';
  // 手機直式：抽屜預設只列 6 個常用指令（正在選的、SOP 建議的、可下達的優先），其餘收進「全部指令」
  const sug = qs.length === 1 ? tacSuggest(inc, B, qs[0]) : null;
  const rank = (o) => {
    const k = o[0];
    if (TAC.ord === k) return -3;
    if (sug && sug[0] === k) return -2;
    if (named(o)) return (why[k] ? 99 : 0) - 1;
    const p = TAC_QUICK.indexOf(k);
    return (why[k] ? 100 : 0) + (p < 0 ? 50 + shown.indexOf(o) : p);
  };
  const top = shown
    .slice()
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, 6);
  // 選了小組就只列他做得到的，做不到的收在「其他」（那裡會說原因）
  const can = top.filter((o) => !why[o[0]] || TAC.ord === o[0]);
  const quick = can.length > 1 ? can : top;
  const more = shown.length - quick.length;
  if (quick.length)
    h +=
      '<div class="tgrp tquick mob-only"><span class="tgl">常用</span>' +
      quick.map(btn).join('') +
      (more > 0 || TAC.mAll
        ? '<button data-tmall="1" class="tmore">' + (TAC.mAll ? '▴ 收合' : '▾ 其他 ' + more + ' 個') + '</button>'
        : '') +
      '</div>';
  return (
    '<div class="tinfo' +
    (tacBarHidden() ? ' pcfold' : ' tfix') +
    '">' +
    tacCmdInfo(B, qs, why) +
    '</div><div class="tgrps' +
    (tacBarHidden() ? ' pcfold' : '') +
    (TAC.mAll ? '' : ' mfold') +
    '">' +
    h +
    '</div>'
  );
}
// 手機「常用」列的預設排序：最常下的指令在前
const TAC_QUICK = [
  'attack',
  'search',
  'fetch',
  'force',
  'vent',
  'trans',
  'ladder',
  'care',
  'emsby',
  'extr',
  'search2',
  'ppv',
  'move',
  'exit',
  'overhaul',
  'confine',
  'rit',
  'stab',
  'cover',
  'sky',
];
// 指令是否和本案有關（無關的預設隱藏；正在執行的任務一定顯示）
/** @param {TacticalState} B @param {string} k */
function tacCmdRel(B, k) {
  if (B.sq.some((q) => q.task === k)) return true;
  const sc = B.sc && B.sc.k,
    has = (f) => B.cells.some(f),
    bld = !B.out,
    nf = tacNoFire(B);
  switch (k) {
    case 'deesc':
    case 'assess':
    case 'guide':
    case 'restrain':
      return !!B.psych;
    case 'cush':
      return sc === 'ledge';
    case 'rope':
      return sc === 'ledge' || has((x) => !!x.ledge && x.vic > 0);
    case 'bsrch':
    case 'throw':
    case 'trv':
      return !!B.water;
    case 'drain':
      return !!(B.water && B.water.mode === 'flood');
    case 'rtf':
      return !!(B.rtf && !B.rtf.cleared);
    case 'clear':
      return has((x) => x.crowd > 0);
    case 'stab':
      return has((x) => x.pin > 0 && !x.rub && !x.stab);
    case 'extr':
      return has((x) => x.pin > 0) || (B.treeC !== undefined && !B.treeClr);
    case 'cvl':
      return tacRdHas(B) && (tacRdFuelOn(B) || has((x) => !!x.vhz || x.pin > 0));
    case 'emsby':
      return !B.psych && B.sq.some((q) => q.ty === 'ems');
    case 'care':
      return has((x) => (x.pin > 0 || x.hypo) && x.vic > 0);
    case 'locate':
    case 'shore':
      return has((x) => x.rub);
    case 'zone':
      return !!B.chem || !!B.eod;
    case 'ident':
      return !!B.chem || !!B.eod;
    case 'roofres':
      return bld && !!B.rfCells && (!nf || B.roofV > 0);
    case 'roof':
      return bld && !!B.roof;
    case 'dcool':
    case 'veis':
    case 'trans':
    case 'cover':
    case 'hydro':
    case 'vvent':
      return !nf && (bld || has((x) => B.L.N[x.c].walled && x.h > 0.05));
    case 'dctrl':
      return (!nf && bld) || sc === 'gas' || has((x) => B.L.N[x.c].walled && x.h > 0.05);
    case 'vent':
    case 'ppv':
    case 'npv':
      return (!nf && bld) || !!B.chem || sc === 'gas' || sc === 'co' || has((x) => B.L.N[x.c].walled && x.h > 0.05);
    case 'extg':
      return sc === 'elec' || sc === 'air' || sc === 'car' || (!nf && bld);
    case 'ladder':
      return B.sq.some((q) => q.ty === 'ladder');
    case 'aeriallad':
      return bld && B.F > 1 && B.sq.some((q) => q.ty === 'ladder');
    case 'pitchlad':
      return bld && B.F > 1;
    case 'master':
      return !nf && B.sq.some((q) => q.ty === 'ladder');
    case 'stand':
      return !nf && !!B.sp;
    case 'relay':
    case 'hyd':
      return !nf || !!B.chem || !!(B.water && B.water.mode === 'flood');
    case 'rit':
      return tacNeedSCBA(B) || has((x) => x.rub);
    case 'gas':
      return (
        (!nf && bld) ||
        !!B.chem ||
        !!B.eod ||
        sc === 'pit' ||
        sc === 'gas' ||
        sc === 'co' ||
        sc === 'lab' ||
        sc === 'pool'
      );
    case 'ask':
      return tacCivOn(B);
    case 'carrygas':
      return B.gas !== undefined && !!B.gasK && !B.gasX && B.gasOut !== 2;
    case 'fetch':
      return !B.psych && has(tacFetchOn);
    case 'search2':
      return (!nf && bld) || has((x) => x.ty === 'room' && !!B.L.N[x.c].walled) || !!B.sar;
    case 'hsearch':
      return (!nf && bld) || has((x) => x.h > 0.05);
    case 'duo':
      return B.sq.some((q) => q.ty === 'ems' && q.n >= 2);
    case 'noz':
      return B.sq.some((q) => TAC_NZ_ANY[q.task] && tacHandLine(B, q));
    case 'reel':
      return !!(B.dl && B.dl.length) || B.sq.some((q) => q.hl);
    case 'confine':
      return (!nf && bld) || !!B.wild || has((x) => x.h > 0.05);
    case 'overhaul':
      return B.peak > 0 || has((x) => x.h > 0.05 || x.emb);
    case 'attack':
    case 'sky':
      return !nf || B.peak > 0 || !!(B.chem && B.chem.fuel) || has((x) => x.h > 0.05 || x.fuel);
    case 'force':
      return bld || has((x) => B.L.N[x.c].walled);
    case 'exit':
      return bld || B.sq.some((q) => tacIn(q));
    default:
      return true;
  }
}
/** @param {Incident} inc @param {TacticalState} B */
function tacGlobHTML(inc, B) {
  let h = '';
  const roe = tacRoe(B);
  const lkN = { knock: '敲門', lock: '破鎖', panel: '破板', hold: '待機' }[roe.doorLock] || '破鎖';
  const dpN = roe.doorPass === 'close' ? '隨手關門' : '保持打開';
  h +=
    '<div class="tgrp tglob"><button data-troeopen="1" class="desk-only" title="開啟獨立 ROE 作戰規則頁面（本案即時微調／全域預設）">⚙ ROE｜' +
    dpN +
    '・' +
    lkN +
    '</button>' +
    '<button data-tsop="1"' +
    (tacSopOn(inc, B) ? ' class="on"' : '') +
    ' title="到場標準作業（點一下切換：全部 → 安全後勤 → 關）。全部：沒被你下過令的小組自動攻擊、佔水、搜索、編 RIT，你一下令該組就歸你指揮，待命 30 秒後交回 SOP；安全後勤：SOP 只管佔水、救護、RIT，攻擊與搜索都由你下令">🤖 SOP ' +
    (B.sop === 1 ? '全部' : B.sop === 2 ? '安全後勤' : '關') +
    '</button>' +
    (tacAlarmRinging(B) && B.sq.some((q) => q.f >= 0 && !q.down)
      ? '<button data-talarm="1" title="由入室小組按下住警器的靜音鍵，現場不再被警報聲干擾（火大了或被水淹本來就會停）">🔕 關閉住警器</button>'
      : '') +
    '<button data-tord="evac" class="evac" title="所有入室小組立即撤出建物，人員清點">⚠ 全員撤出</button></div>';
  return h;
}
