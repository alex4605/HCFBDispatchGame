// 戰術指令列：選取中的小組、小組籤與底部面板
'use strict';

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
    const on2 = TAC.ord && tacAltN(B, TAC.ord);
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
    (qs.length === 1 ? tacNzChip(inc, B, q) + tacDuoChip(B, q) : '') +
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
  const stTxt = q.down ? 'MAYDAY' : q.task === 'idle' ? tacRibDoing(B, q) || '待命' : tacQN(B, q) || q.task;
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
/** 管制牌看板與 SOP @param {Incident} inc @param {any} B @param {Squad[]} idle 待分派的小組 */
function tacBoardHTML(inc, B, idle) {
  // 沒有小組的欄位縮窄，讓有小組的欄位寬一點
  /** @type {Array<[Squad, number]>} */
  const indexedSq = B.sq.map((q, i) => /** @type {[Squad, number]} */ ([q, i]));
  /** @type {Array<[string[], Array<[Squad, number]>]>} */
  const cols = TAC_COLS.map((c) => [c, indexedSq.filter((x) => tacCat(x[0]) === c[0])]);
  const sop = tacSopOn(inc, B),
    nS = B.sq.filter((/** @type {Squad} */ q) => !q.pc).length;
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
  return h + '</div>';
}
/**
 * @param {Incident} inc
 * @param {string | null} [pane] 手機目前打開的抽屜；給了就只輸出打開的那一個。沒給是全部輸出
 */
function tacBotHTML(inc, pane = null) {
  if (inc.hist && inc.hist.view === 'ov') return tacHistBotHTML(inc);
  if (inc.hist && inc.hist.view === 'stn') return tacHistStnBotHTML(inc);
  const B = inc.tac;
  if (!B) return '';
  const idle = tacIdleQ(inc, B);
  let h = pane === null || pane === 'board' ? tacBoardHTML(inc, B, idle) : '';
  // 指令列收著也要算：常用列與快捷鍵靠它記下的「不能下的原因」
  const cmd = tacCmdHTML(inc, B);
  if (pane === null || pane === 'cmd')
    h +=
      '<div class="tb-cmd-wrap">' +
      '<div class="msheet-hd mob-only"><b>⚡ 下達戰術指令</b><button data-tmpane="cmd">✕ 關閉</button></div>' +
      cmd +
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
            const st = q.down ? 'MAYDAY' : q.task === 'idle' ? tacRibDoing(B, q) || '待命' : tacQN(B, q) || q.task;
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
