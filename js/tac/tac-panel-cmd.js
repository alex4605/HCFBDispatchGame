// 戰術指令列：不可執行的原因、快速指令、全隊命令與底部面板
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
      B.L.N.find((n) => n.ty === 'room' && n.wins && n.wins.some((w) => B.sd[w].road)) ||
      B.L.N.find((n) => n.ty === 'room')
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
      return !!(B.traf && B.traf.rd) && (tacRdFuelOn(B) || has((x) => !!x.vhz || x.pin > 0));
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
      return bld && B.F > 1 && (!nf || B.roofV > 0);
    case 'dcool':
    case 'veis':
    case 'trans':
    case 'cover':
    case 'hydro':
    case 'vvent':
    case 'roof':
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
    case 'search2':
      return (!nf && bld) || has((x) => x.ty === 'room' && x.walled) || !!B.sar;
    case 'hsearch':
      return (!nf && bld) || has((x) => x.h > 0.05);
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
/** @param {TacticalState} B @param {Squad[]} qs @param {Record<string, string>} why */
function tacCmdInfo(B, qs, why) {
  const k = TAC.hord && TAC.hord !== 'evac' ? TAC.hord : TAC.ord,
    o = k && TAC_ORD.find((x) => x[0] === k);
  let sel;
  if (!qs.length) sel = '<span class="sub">未選小組</span>';
  else if (qs.length === 1) {
    const q = qs[0];
    sel = '<b>' + q.cs + '</b> <span class="sub">' + (TAC_TYN[q.ty] || '') + ' ' + q.n + '人</span>';
  } else
    sel =
      '<b>' +
      qs.length +
      ' 組</b> <span class="sub">' +
      qs
        .slice(0, 4)
        .map((q) => q.cs)
        .join('、') +
      (qs.length > 4 ? '…' : '') +
      '</span>';
  sel = '<div class="tisel">' + sel + '</div>';
  if (!o) {
    const tip = !qs.length
      ? isMob()
        ? '先選小組：點下方的小組牌或平面圖上的人員，再點房間下指示'
        : '先選小組：點看板上的牌、畫面上的人員或按 1–9；Shift＋拖曳可框選多組；滑鼠停在房間上可看房況'
      : TAC.hord === 'evac'
        ? '⚠ 全員撤出：所有入室小組立即撤出建物，人員清點'
        : tacBarHidden()
          ? '在平面圖上右鍵點房間或道路下指示，最上面是推薦行動；右鍵點小組牌＝換裝、RIT 等不用選地點的指令'
          : '點下方指令（<b class="otg">◎</b> 需點目標、<b class="onw">⚡</b> 立即執行）' +
            (TAC.touch || isMob()
              ? '；未選指令時，點房間看房況、點兩下下預設行動'
              : '；或直接在平面圖上右鍵點房間或道路');
    let sg = '';
    if (qs.length === 1 && qs[0].task === 'idle') {
      const ic = findInc(TAC.id),
        s = ic && tacSuggest(ic, B, qs[0]);
      if (s) sg = ' <button data-tsug="1" class="sugb">💡 建議：' + esc(s[3]) + '</button>';
    }
    return sel + '<div class="tidesc"><span class="sub">' + tip + '</span>' + sg + '</div>';
  }
  const on2 = tacAltN(B, k),
    d = tacDescF(on2 ? on2[1] : o[3]),
    f = (l, v) => (v ? '<span><i>' + l + '</i>' + esc(v) + '</span>' : '');
  const goTxt =
    k === 'guide'
      ? TAC.guideTgt
        ? '▶ ② 已選定【' +
          esc(TAC.guideTgt.label) +
          '】，請點選目標房間或屋外安全區' +
          (TAC.guideTgt.kind === 'pol' ? '；直接點激化／敵意家屬即可讓員警就近牽制' : '') +
          '（Esc 取消）'
        : '▶ ① 請先點選畫布或右側欄之引導對象：患者／家屬／員警（Esc 取消）'
      : '▶ 請點畫面上的目標（Esc 取消）';
  const head =
    (TAC.ord === k && !TAC.hord ? '<b class="go">' + goTxt + '</b>' : '') +
    '<b>' +
    (TAC_EMO[k] || '') +
    ' ' +
    (on2 ? on2[0] : o[1]) +
    '</b>' +
    (o[2] ? ' <span class="key">' + o[2] + '</span>' : '') +
    ' <span class="sub">' +
    (TAC_NEEDT[k] ? '◎ 需點目標' : '⚡ 立即執行') +
    '</span>';
  return (
    sel +
    '<div class="tidesc"><div class="tih">' +
    head +
    (why[k] ? '<span class="no">✕ ' + esc(why[k]) + '</span>' : '') +
    '</div><div class="tif">' +
    f('可執行', d.who) +
    f('目標', d.tgt) +
    f('效果', d.fx) +
    f('注意', d.note) +
    '</div></div>'
  );
}
/**
 * 指令列收合時，看板表頭顯示的「已選」欄：選了誰、正在選哪個目標、待命時的建議（不另佔一列）
 * @param {Incident} inc @param {TacticalState} B
 */
function tacSelBarHTML(inc, B) {
  if (!tacBarHidden()) return '';
  const qs = tacSelList(B),
    o = TAC.ord && TAC.ord !== 'evac' && TAC_ORD.find((x) => x[0] === TAC.ord);
  if (!qs.length) return '<span class="tbsel sub">點小組牌或平面圖人員選取，右鍵下指示</span>';
  const who = qs.length === 1 ? qs[0].cs : qs.length + ' 組';
  if (o) {
    const on2 = tacAltN(B, TAC.ord);
    return (
      '<span class="tbsel go">▶ <b>' + who + '</b>：' + (on2 ? on2[0] : o[1]) + '，請點畫面上的目標（Esc 取消）</span>'
    );
  }
  const q = qs[0],
    s = qs.length === 1 && q.task === 'idle' ? tacSuggest(inc, B, q) : null,
    tip =
      qs.length === 1
        ? tacTagTip(B, q)
        : qs
            .slice(0, 6)
            .map((x) => x.cs)
            .join('、');
  return (
    '<span class="tbsel" title="' +
    esc(tip) +
    '">已選 <b>' +
    who +
    '</b> <span class="sub">' +
    esc(tip) +
    '</span></span>' +
    (s ? '<button data-tsug="1" class="sugb">💡 建議：' + esc(s[3]) + '</button>' : '')
  );
}
/** 小組的一行小標籤（看板收合時，以及待命組較多時使用） @param {TacticalState} B @param {Squad} q @param {number} i @param {any} sop @param {boolean} [bare] 不寫任務 */
function tacChipHTML(B, q, i, sop, bare) {
  const cls =
    'mchip ty-' +
    q.ty +
    (q.u === TAC.sq || TAC.ms.indexOf(q.u) >= 0 ? ' sel' : '') +
    (q.down ? ' dn' : '') +
    (q.task === 'idle' && S.t - (q.seen || 0) < 15 ? ' new' : '');
  const stTxt = q.down ? 'MAYDAY' : q.task === 'idle' ? '待命' : tacQN(B, q) || q.task;
  const sopTag =
    sop && !q.pc
      ? ' <i>SOP</i>'
      : sop && q.pc
        ? ' <button class="unsop" data-tunsop="' + q.u + '" title="交回 SOP">↩SOP</button>'
        : '';
  return (
    '<span class="' +
    cls +
    '" data-tsq="' +
    q.u +
    '"><b>' +
    (i < 9 ? i + 1 + ' ' : '') +
    q.cs +
    '</b> ' +
    (bare ? '' : esc(stTxt)) +
    sopTag +
    '</span>'
  );
}
/** @param {Incident} inc */
function tacBotHTML(inc) {
  if (inc.hist && inc.hist.view === 'ov') return tacHistBotHTML(inc);
  if (inc.hist && inc.hist.view === 'stn') return tacHistStnBotHTML(inc);
  const B = inc.tac;
  // 沒有小組的欄位縮窄，讓有小組的欄位寬一點
  /** @type {Array<[Squad, number]>} */
  const indexedSq = B.sq.map((q, i) => /** @type {[Squad, number]} */ ([q, i]));
  /** @type {Array<[string[], Array<[Squad, number]>]>} */
  const cols = TAC_COLS.map((c) => [c, indexedSq.filter((x) => tacCat(x[0]) === c[0])]);
  const idle = tacIdleQ(inc, B),
    sop = tacSopOn(inc, B),
    nS = B.sq.filter((q) => !q.pc).length;
  let h =
    '<div class="tb-board-wrap">' +
    '<div class="msheet-hd mob-only"><b>👥 管制牌看板與 SOP</b><button data-tmpane="board">✕ 關閉</button></div>' +
    '<div class="tbhd">' +
    (idle.length
      ? '<button data-tidle="1" class="pendq" title="依序選取在屋外待命、等你下令的小組">⚑ 待分派 ' +
        idle.length +
        ' 組</button><button data-tsugall="1" title="每組套用畫面建議的任務">💡 全部套用建議</button>'
      : '') +
    '<span class="sub">' +
    (sop
      ? '🤖 SOP ' + (B.sop === 2 ? '安全後勤' : '自動') + ' ' + nS + ' 組・你 ' + (B.sq.length - nS) + ' 組'
      : '🤖 SOP 關閉：全部由你指揮') +
    '</span>' +
    tacSelBarHTML(inc, B) +
    '<span class="sp"></span>' +
    tacSecMoveHTML(inc, B) +
    tacGlobHTML(inc, B) +
    '<button data-tbmin="1" class="tb-minbtn" title="展開或收合小組看板">' +
    (TAC.bmin ? '▴ 看板' : '▾ 看板') +
    '</button>' +
    (tacBarMouse()
      ? '<button data-tcmdbar="1" class="tb-minbtn' +
        (tacBarHidden() && tacSelList(B).length ? ' hot' : '') +
        '" title="展開或收合指令列；平面圖上按右鍵就能下同樣的指令">' +
        (tacBarHidden() ? '⚡ 下指令 ▴' : '⚡ 下指令 ▾') +
        '</button>'
      : '') +
    '</div>';
  if (TAC.bmin) {
    h += '<div class="tbmini">' + B.sq.map((q, i) => tacChipHTML(B, q, i, sop)).join('') + '</div>';
  } else {
    h +=
      '<div class="tboard' +
      (B.sq.length >= 10 && tacBarHidden() ? ' big' : '') +
      '" style="--cols:' +
      cols.map((x) => (x[1].length ? 'minmax(0,' + Math.min(3, 1 + x[1].length * 0.25) + 'fr)' : '72px')).join(' ') +
      '">';
    for (const [c, qs] of cols) {
      if (c[0] === 'in') qs.sort((a, b) => b[0].down - a[0].down || b[0].f - a[0].f);
      h +=
        '<div class="tcol c-' +
        c[0] +
        (qs.length ? '' : ' empty') +
        '"><div class="tch2">' +
        c[1] +
        ' <span>' +
        qs.length +
        '</span></div>' +
        // 待命組多時改用小標籤，一次看得到全部
        (c[0] === 'idle' && qs.length > 2
          ? '<div class="tbmini">' + qs.map((x) => tacChipHTML(B, x[0], x[1], sop, true)).join('')
          : '<div class="tcards">' + qs.map((x) => tacTagHTML(inc, B, x[0], x[1])).join('')) +
        '</div></div>';
    }
    h += '</div>';
  }
  if (!B.sq.length) h += '<div class="sub">尚無可編組的小組到場（幫浦、雲梯、救助、排煙、機器人）。</div>';
  h += '</div>';
  h +=
    '<div class="tb-cmd-wrap">' +
    '<div class="msheet-hd mob-only"><b>⚡ 下達戰術指令</b><button data-tmpane="cmd">✕ 關閉</button></div>' +
    tacCmdHTML(inc, B) +
    '</div>';
  // 手機版常駐底部戰術操作列（目標取消橫幅＋橫向小組滑軌＋4 顆抽屜切換鍵）
  const curOrd = TAC.ord && TAC_ORD.find((x) => x[0] === TAC.ord);
  let tgtBanner = '';
  if (TAC.ord && curOrd) {
    const on2 = tacAltN(B, TAC.ord);
    const lbl = (TAC_EMO[TAC.ord] || '') + ' ' + (on2 ? on2[0] : curOrd[1]);
    const stepTxt =
      TAC.ord === 'guide'
        ? TAC.guideTgt
          ? '已選【' + esc(TAC.guideTgt.label) + '】→ 點目的地'
          : '① 先點要引導對象'
        : '請點平面圖目標';
    tgtBanner =
      '<div class="tmob-tgt"><span>🎯 <b>' +
      esc(lbl) +
      '</b> · ' +
      stepTxt +
      '</span><button data-tmcancel="1">✕ 取消</button></div>';
  }
  // 訓練第一關：手機看不到側欄，教官提示改放在底部操作列上方
  const coach = !TAC.ord && inc.train ? trainCoach(inc, B) : '';
  if (coach) tgtBanner = '<div class="tmob-coach">🧭 ' + esc(coach) + '</div>';
  const acc = tacAcc(B);
  const sqStrip =
    (idle.length ? '<button data-tidle="1" class="tmob-idle">⚑待命 ' + idle.length + '</button>' : '') +
    (B.sq.length
      ? B.sq
          .map((q) => {
            const isSel = q.u === TAC.sq || TAC.ms.indexOf(q.u) >= 0;
            const st = q.down ? 'MAYDAY' : q.task === 'idle' ? '待命' : tacQN(B, q) || q.task;
            const hasAir = q.ty !== 'robot' && q.ty !== 'ladder' && q.ty !== 'boat' && q.ty !== 'ems';
            const tele = !!((q.vcfg && q.vcfg.scbaTele) || hqGearStats().fire.telePass);
            const airCol = q.air < 0.33 ? 'var(--red)' : q.air < 0.5 ? 'var(--amb)' : 'var(--grn)';
            const airBar =
              hasAir && (acc || tele)
                ? '<i class="tmob-air"><b style="width:' +
                  Math.round(q.air * 100) +
                  '%;background:' +
                  airCol +
                  '"></b></i>'
                : '';
            return (
              '<button class="tmob-chip ty-' +
              q.ty +
              (isSel ? ' sel' : '') +
              (q.down ? ' dn' : '') +
              (q.task === 'idle' && S.t - (q.seen || 0) < 15 ? ' new' : '') +
              '" data-tsq="' +
              q.u +
              '"><b>' +
              esc(q.cs) +
              '</b><span>' +
              esc(st) +
              '</span>' +
              airBar +
              '</button>'
            );
          })
          .join('')
      : '<span class="sub" style="padding:4px 6px">等待小組到場…</span>');
  const qsNow = tacSelList(B);
  const mp = TAC.mPane || '';
  h +=
    '<div class="tmob-dock mob-only">' +
    tgtBanner +
    (tacHistReady(inc)
      ? '<div class="th-mnext"><span><i>📣</i>現場規模很大，可以宣告歷史性案件</span><button data-thlv="1">📣 宣告</button></div>'
      : '') +
    '<div class="tmob-sq">' +
    sqStrip +
    '</div>' +
    '<div class="tmob-bar">' +
    '<button data-tmpane="cmd" class="' +
    (mp === 'cmd' ? 'on' : '') +
    '">⚡ 指令' +
    (qsNow.length ? '<i>' + esc(qsNow.length === 1 ? qsNow[0].cs : qsNow.length + '組') + '</i>' : '') +
    '</button>' +
    '<button data-tmpane="board" class="' +
    (mp === 'board' ? 'on' : '') +
    '">👥 看板' +
    (idle.length ? '<b class="bdg">' + idle.length + '</b>' : '') +
    '</button>' +
    '<button data-tmpane="side" class="' +
    (mp === 'side' ? 'on' : '') +
    (B.dec || B.mayday ? ' alert' : '') +
    '">📊 態勢' +
    (B.dec || B.mayday ? '<b class="bdg urg">!</b>' : '') +
    '</button>' +
    tacQuickDock(inc, B) +
    '<button data-tmpane="tools" class="' +
    (mp === 'tools' ? 'on' : '') +
    '">⚙ 工具</button>' +
    '</div></div>';
  return h;
}
