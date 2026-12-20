// 戰術指揮：面板 HTML（頂列、側欄、小組看板、指令列）
'use strict';
// 面板 HTML
/** @param {Incident} inc */
function tacTopHTML(inc) {
  const B = inc.tac,
    others = S.inc.filter((i) => i !== inc),
    wait = others.filter((i) => !onScene(i).length).length;
  let idle = 0;
  for (const u of S.units) if (u.st === 'idle') idle++;
  const hw = !B.hOK && !B.done && B.peak > 0 && B.p >= 0.5 ? tacHandWhy(inc, B) : [];
  const handHtml =
    (B.hOK && !B.done
      ? '<button data-thand="1" class="hand" title="火勢已撲滅、受困者與傷患都已處置：留轄區分隊一輛幫浦車殘火處理，其餘車輛返隊，回到指揮中心">交給轄區分隊善後</button>'
      : hw.length && hw.length <= 2
        ? '<span class="handw" title="達成全部條件後即可交給轄區分隊善後">善後尚差：' + esc(hw.join('、')) + '</span>'
        : '') +
    (inc.drill && !B.done
      ? '<button data-tabdrill="1" style="border-color:rgba(248,113,113,.65);color:#fecaca;margin-left:4px" title="提前終止本項演習並釋放全部參演車輛返隊（將承受評鑑／議會／媒體代價）">⏹ 終止演習</button>'
      : '');
  return (
    '<b class="tt">' +
    (inc.drill
      ? '🪖 演習指揮'
      : typeof tacIsHistoric === 'function' && tacIsHistoric(inc, B)
        ? '🏛 歷史性案件'
        : '⚔ 戰術指揮') +
    '</b>' +
    '<span class="tadr" title="' +
    esc((inc.nm || KIND[inc.k].n) + ' · ' + inc.addr) +
    '">' +
    esc(inc.nm || KIND[inc.k].n) +
    ' · ' +
    esc(inc.addr) +
    '</span>' +
    tacSecTabsHTML(inc) +
    '<span class="chip chip-time" title="自進入戰術指揮起經過的現場時間（場內以約 1:10 模擬；說明、無線電與報告的時間都以現場時間表示）。外部世界時刻：第 ' +
    S.day +
    ' 天 ' +
    gameClock() +
    '"><i>現場</i><b>' +
    tacFmt((S.t - (B.ti ?? (B.ti = S.t))) * TAC_RT) +
    '</b></span>' +
    '<span class="chip chip-prog"><i>進度</i><b>' +
    Math.round(Math.min(1, inc.work / inc.dur) * 100) +
    '%</b></span>' +
    '<span class="chip chip-rep"><i>評鑑</i><b>' +
    Math.round(S.rep) +
    '</b></span>' +
    '<span class="strat">戰略 AI 代理中：其他案件 ' +
    others.length +
    ' 件' +
    (wait ? '（待派 ' + wait + '）' : '') +
    ' · 待命 ' +
    idle +
    ' 車</span>' +
    '<span class="sp"></span><span class="tmsg" title="' +
    esc(msg || '') +
    '">' +
    esc(msg || '') +
    '</span>' +
    '<div class="tt-tools">' +
    '<div class="msheet-hd mob-only"><b>⚙ 戰術工具與速度</b><button data-tmpane="tools">✕ 關閉</button></div>' +
    '<div class="sub mob-only tt-mstrat">現場 ' +
    tacFmt((S.t - (B.ti ?? (B.ti = S.t))) * TAC_RT) +
    ' · 評鑑 ' +
    Math.round(S.rep) +
    ' · 其他案件 ' +
    others.length +
    ' 件' +
    (wait ? '（待派 ' + wait + '）' : '') +
    ' · 待命 ' +
    idle +
    ' 車</div>' +
    '<span class="tspd" title="戰術畫面中 1 秒相當於現實幾秒（場內動作以約 1:10 模擬，倍率 0.3 即 1:3）">時間 1:' +
    TAC_SPDS.map(
      (v) =>
        '<button data-tspd="' +
        v +
        '"' +
        (Math.abs(TAC.spd - v) < 0.001 ? ' class="on"' : '') +
        '>' +
        Math.round(v * 10) +
        '</button>',
    ).join('') +
    '</span>' +
    '<button data-tsnd="1"' +
    (SIREN.on && (typeof SFX === 'undefined' || SFX.on) ? ' class="on"' : '') +
    ' title="快速開關警笛音效（Hi-Lo／Wail／Yelp）">' +
    (SIREN.on && (typeof SFX === 'undefined' || SFX.on) ? '🔊' : '🔇') +
    ' 警笛</button>' +
    '<button data-tsfx="1" title="開啟完整音效與音量設定（119 進線、緊急警報、無線電、警笛）">🎛</button>' +
    (B && B.traf && B.traf.rd
      ? '<button data-troad="1"' +
        (TAC.road ? ' class="on"' : '') +
        ' title="道路配置：拖曳車輛停放位置、選封路範本；再按一次回到救援現場">🛣 道路配置</button>'
      : '') +
    '<button data-tap="1"' +
    (TAC.autoPause ? ' class="on"' : '') +
    ' title="MAYDAY、閃燃、爆燃、結構警告等重大事件時自動暫停">事件暫停</button>' +
    '<button data-troeopen="1" title="開啟獨立 ROE 作戰規則頁面（本案即時微調／全域預設：41自動開站、幕僚優先序、進門關門、遇門鎖策略）">⚙ ROE</button>' +
    '<button data-thelp="1" title="開啟快捷鍵與操作速查表（按 ?）">?</button>' +
    '<button data-texit="1" class="tt-exit-mob mob-only' +
    (inc.hist && inc.hist.exitArmAt && Date.now() < inc.hist.exitArmAt ? ' arm' : '') +
    '">' +
    (inc.hist && inc.hist.exitArmAt && Date.now() < inc.hist.exitArmAt
      ? '⚠ 再點一次確認返回指揮中心'
      : inc.hist
        ? '返回指揮中心（雙擊確認）'
        : '返回指揮中心（交由 AI 指揮）') +
    '</button>' +
    '</div>' +
    (inc.hist && (inc.hist.view === 'ov' || inc.hist.view === 'stn')
      ? ''
      : '<span class="tspd tfl-ctl"><i class="tfl-lbl">樓層 </i>' +
        tacFlr(B, TAC.vf) +
        ' <button data-tfl="1" title="上一層（]）">▲</button><button data-tfl="-1" title="下一層（[）">▼</button></span>') +
    '<button data-tpause="1">' +
    (paused ? '繼續' : '暫停') +
    '</button>' +
    handHtml +
    '<button data-texit="1" class="tt-exit-desk' +
    (inc.hist && inc.hist.exitArmAt && Date.now() < inc.hist.exitArmAt ? ' arm' : '') +
    '" title="' +
    (inc.hist ? '歷史性案件防誤觸：需雙擊確認才會離開戰區回到指揮中心' : '返回指揮中心（交由 AI 指揮）') +
    '">' +
    (inc.hist && inc.hist.exitArmAt && Date.now() < inc.hist.exitArmAt
      ? '⚠ 再點一次確認返回指揮中心'
      : inc.hist
        ? '返回指揮中心<i class="tt-exit-x">（雙擊）</i>'
        : '返回指揮中心<i class="tt-exit-x">（交由 AI 指揮）</i>') +
    '</button>' +
    '<button data-tmpane="tools" class="mob-only tmob-toolbtn' +
    (TAC.mPane === 'tools' ? ' on' : '') +
    '" aria-label="戰術工具">⋯</button>'
  );
}
/** @param {Incident} inc */
function tacWarnHTML(inc) {
  const B = inc.tac,
    al = tacAlerts(inc, B);
  if (!al.length) return '';
  return al
    .map((a) => '<span class="twi ' + a.lv + '">' + (a.lv === 'crit' ? '🚨 ' : '⚠ ') + esc(a.tx) + '</span>')
    .join('');
}
/** @param {Incident} inc */
function tacSideHTML(inc) {
  if (inc.hist && inc.hist.view === 'ov' && typeof tacHistSideHTML === 'function') return tacHistSideHTML(inc);
  if (inc.hist && inc.hist.view === 'stn' && typeof tacHistStnSideHTML === 'function') return tacHistStnSideHTML(inc);
  const B = inc.tac,
    L = tacCapAll(inc, B),
    used = B.sq.filter((q) => q.line).length;
  let unk = 0;
  for (const x of B.cells) if (x.ty === 'room' && x.sl < 1) unk++;
  let sumH = 0;
  for (const x of B.cells) sumH += x.h;
  if (typeof tacRoofSumH === 'function') sumH += tacRoofSumH(B).sumH;
  const rit = B.sq.filter((q) => q.task === 'rit' || q.task === 'ritgo').map((q) => q.cs);
  // 精簡概況：一行
  const nf = tacNoFire(B),
    needAir = tacNeedSCBA(B),
    hasRub = B.cells.some((x) => x.rub);
  const chip = (k, v, c) =>
    '<span class="tch"><i>' + k + '</i><b' + (c ? ' style="color:' + c + '"' : '') + '>' + v + '</b></span>';
  let c12;
  if (!nf)
    c12 =
      chip(B.hoax ? '報案樓層' : '起火', tacFlr(B, B.of)) +
      chip('火勢', B.hoax ? '無' : Math.round((sumH / Math.max(0.001, B.peak, sumH)) * 100) + '%');
  else if (B.water) {
    const W = B.water,
      subN = B.cells.filter((x) => x.sub).length;
    c12 =
      chip('水流', (W.flow >= 0.75 ? '急流' : W.flow >= 0.5 ? '中強流' : '緩流') + (W.dir > 0 ? ' →' : ' ←')) +
      chip('水下失聯', subN + ' 名', subN ? 'var(--amb)' : '');
  } else if (B.psych) {
    const P = B.psych;
    const eC = P.emo >= 75 ? 'var(--red)' : P.emo >= 46 ? 'var(--amb)' : 'var(--grn)';
    const cC = P.cog >= 45 ? '#38bdf8' : '#c084fc';
    const vC = P.viol >= 75 ? 'var(--red)' : P.viol >= 45 ? 'var(--amb)' : '';
    const st = P.declined
      ? '已結案'
      : P.transported
        ? '已送醫'
        : P.phase === 'rtf'
          ? 'RTF控場'
          : P.phase === 'handover'
            ? '待約束'
            : P.doorLocked
              ? '🔒反鎖'
              : P.assessed
                ? '已評估'
                : '處置中';
    c12 =
      chip('情緒', Math.round(P.emo), eC) +
      chip('認知', Math.round(P.cog), cC) +
      chip(P.dvMode ? '施暴' : '暴力', Math.round(P.viol), vC) +
      chip(
        '狀態',
        st,
        P.phase === 'rtf' ? 'var(--red)' : P.transported ? 'var(--grn)' : P.doorLocked ? 'var(--amb)' : '',
      );
  } else if (B.rtf) {
    const act = B.rtf.threats.filter((t) => t.state !== 'down').length;
    const enr = B.rtf.polQ ? B.rtf.polQ.length : 0;
    const isF = B.rtf.mode === 'fist';
    c12 =
      chip(
        isF ? '衝突' : '威脅',
        act ? act + (isF ? ' 名互毆' : ' 名活動') : isF ? '已控場' : '已排除',
        act ? 'var(--red)' : 'var(--grn)',
      ) + chip('警力', B.rtf.pol.length + '/' + B.rtf.maxPol + ' 組' + (enr ? '（+' + enr + '途中）' : ''));
  } else if (B.chem && !B.chem.nochem) {
    c12 =
      chip('洩漏', B.leak && B.leak.on ? '外洩中' : '已止漏', B.leak && B.leak.on ? 'var(--red)' : 'var(--grn)') +
      chip(
        '防護',
        B.chemK ? (B.chem.lv ? ['', 'C', 'B', 'A'][B.chem.lv] + ' 級' : '消防衣（禁火源）') : '待辨識',
        B.chemK ? '' : '#b9a0ee',
      );
  } else if (B.lift) {
    c12 =
      chip('位置', tacFlr(B, B.of)) +
      chip('電梯', B.leak && B.leak.on ? '未斷電' : '已鎖定', B.leak && B.leak.on ? 'var(--red)' : 'var(--grn)');
  } else if (B.cells.some((x) => x.pin > 0 || x.rub)) {
    const pn = B.cells.filter((x) => x.pin > 0 || x.rub).length;
    c12 = chip('現場', B.out ? '室外場區' : tacFlr(B, B.of)) + chip('夾困', pn + ' 處', 'var(--amb)');
  } else c12 = chip('位置', B.out ? '室外場區' : tacFlr(B, B.of)) + chip('狀態', '處置中');
  let h =
    (typeof tacHistBannerHTML === 'function' ? tacHistBannerHTML(inc, B) : '') +
    '<div class="tstat">' +
    c12 +
    (B.psych
      ? ''
      : chip('受困', B.vtot) +
        chip('救出', B.resc + (B.lost ? ' · 罹難 ' + B.lost : ''), B.lost ? 'var(--red)' : '') +
        chip('未搜', unk + (B.out ? ' 區' : ' 室'))) +
    (needAir || hasRub || rit.length
      ? chip('RIT', rit.length ? rit.join('、') : '未編成', rit.length ? '' : 'var(--amb)')
      : '') +
    '</div>';
  h += tacCloseHTML(inc, B);
  h += tacDecHTML(B);
  h += trainGoalsHTML(inc);
  h += tacStratHTML(inc, B);
  h += tacFinishHTML(inc, B);
  if (!tacAcc(B) && (needAir || hasRub))
    h +=
      '<div class="note">尚未設置人員管制板：看不到各組入室時間與氣量。開設指揮站並指派安全官後約 ' +
      tacRS(10) +
      '完成設置。</div>';
  if (B.mayday)
    h +=
      '<div class="note" style="background:var(--red);color:#111">MAYDAY：' +
      B.sq
        .filter((q) => q.down)
        .map((q) => q.cs + ' ' + tacFlr(B, q.f))
        .join('、') +
      '</div>';
  if (B.lodd) h += '<div class="note">殉職 ' + B.lodd + ' 組</div>';
  // ===== 分頁：概況 =====
  h += '\u0001ov';
  // 幕僚建議（有開設指揮站才有幕僚）
  const hs = tacHints(inc, B);
  h +=
    '<div class="hd mt">幕僚建議</div>' +
    (hs
      ? hs.length
        ? hs.map((x) => '<div class="thint">' + esc(x) + '</div>').join('')
        : '<div class="sub">目前沒有特別建議。</div>'
      : '<div class="sub" style="color:var(--fg3)">未開設指揮站，沒有幕僚提供建議。</div>');
  // 受困者（被夾、被壓）與水域／高危態勢：放在最前面
  h += tacRescHTML(B);
  h += tacScSideHTML(inc, B);
  // 化學災害：化學品、洩漏、防護衣套數、除污站、化災應變隊
  const cap = tacPPECap(inc);
  if ((B.chem && !B.chem.nochem) || cap.A || B.sq.some((q) => q.epa)) {
    const rw = (a, b) => '<div class="row"><span>' + a + '</span><span>' + b + '</span></div>';
    h += '<div class="hd mt">化學災害</div><div class="twater">';
    if (B.chem)
      h += rw(
        '化學品',
        B.chemK
          ? '<b>' +
              esc(B.chem.n) +
              '</b>（' +
              (B.chem.ppeN || (B.chem.fuel ? '消防衣＋空氣呼吸器' : ['', 'C', 'B', 'A'][B.chem.lv] + ' 級以上')) +
              '）'
          : '<b style="color:#b9a0ee">未辨識</b>',
      );
    if (B.leak)
      h += rw(
        '洩漏',
        B.leak.on ? '<b style="color:var(--red)">持續外洩（' + esc(tacNm(B, B.leak.f, B.leak.c)) + '）</b>' : '已止漏',
      );
    h += rw(
      '防護衣',
      cap.A || cap.B
        ? 'A 級 ' +
            (cap.A - tacPPEUsed(B, 'A')) +
            '/' +
            cap.A +
            '　B 級 ' +
            (cap.B - tacPPEUsed(B, 'B')) +
            '/' +
            cap.B +
            '　C 級 不限'
        : '<span class="sub">無化災車（僅 C 級）</span>',
    );
    if (B.chem && !B.chem.fuel)
      h += rw(
        '除污站',
        B.st.decon
          ? '已開設'
          : '<span style="color:var(--amb)">未開設</span>' +
              (B.sq.some((q) => q.cont) ? '（' + B.sq.filter((q) => q.cont).length + ' 組待除污）' : ''),
      );
    h += rw(
      '毒化災應變隊',
      !inc.epa
        ? '<button data-tepa="1">呼叫毒化災應變隊</button>'
        : inc.epa === 1
          ? '集結中 ' + tacRF(inc.epaT)
          : inc.epa === 2
            ? '前往中 ' + tacRS(inc.epaT)
            : '<b style="color:var(--grn)">已到場</b>',
    );
    if (inc.epa > 0 && typeof portraitEpaHTML === 'function') h += portraitEpaHTML(inc, B, { compact: 1 });
    if (B.wind && !tacCbOn(B)) h += rw('風向', B.wind.nm);
    h += tacCbHTML(inc, B);
    h += '</div>';
  } else if (B.wind && !nf) {
    h +=
      '<div class="hd mt">風向</div><div class="twater"><div class="row"><span>' +
      B.wind.nm +
      '</span><span class="sub">順風延燒快、會飛火</span></div>';
    if (B.wui) {
      h +=
        '<div class="row"><span>外圍山火' +
        (B.fside ? '（' + TAC_SDN[B.fside] + '側）' : '') +
        '</span>' +
        '<span>' +
        (B.wh > 0.05 ? '<b style="color:var(--red)">逼近中 ' + Math.round(B.wh * 100) + '%</b>' : '已過境') +
        '</span></div>' +
        '<div class="row"><span>民宅</span><span>' +
        (B.homeLost ? '<b style="color:var(--red)">燒毀 ' + B.homeLost + ' 棟</b>' : '安全') +
        '</span></div>';
    }
    h += '</div>';
  }
  // 結構與設施（非火災時隱藏不相關的火場欄位，若全空則不顯示標題）
  let sh = '';
  if ((!B.hoax && !nf) || B.dmg > 0 || B.cz) {
    const dm = Math.min(1, B.dmg || 0),
      dmCol = dm >= 0.8 ? 'var(--red)' : dm >= 0.5 ? 'var(--amb)' : 'var(--grn)';
    sh +=
      '<div class="row"><span>結構受損（穩定度' +
      (inc.pm.stab || '—') +
      '）</span>' +
      '<span>' +
      Math.round(dm * 100) +
      '% <span class="tbar"><i style="width:' +
      Math.round(dm * 100) +
      '%;background:' +
      dmCol +
      '"></i></span></span></div>';
    if (B.cz)
      sh +=
        '<div class="row"><span>坍塌樓層</span><b style="color:var(--red)">' +
        [...B.cz].map((f) => tacFlr(B, f)).join('、') +
        '</b></div>';
  }
  if (B.spk && !nf) {
    const spkSt = !B.spk.ok
      ? '<b style="color:var(--red)">未動作（關閉或故障）</b>'
      : Object.keys(B.spk.fl).length
        ? '<b style="color:#7db3e8">動作中：' +
          Object.keys(B.spk.fl)
            .map((f) => tacFlr(B, +f))
            .join('、') +
          '</b>' +
          (B.sp && !B.sp.on ? '（送水口加壓可增強）' : '')
        : '待機';
    sh += '<div class="row"><span>自動撒水設備</span><span>' + spkSt + '</span></div>';
  }
  if (B.staff)
    sh +=
      '<div class="row"><span>機構人員</span><span>' +
      (B.staff.n > 0 ? B.staff.n + ' 名進行水平避難' : '已撤離') +
      '</span></div>';
  if (B.gasL)
    sh +=
      '<div class="row"><span>瓦斯管線</span><span>' +
      (B.gasL.t > 0 ? '<b style="color:var(--red)">持續供氣，欣高關閥約 ' + tacRS(B.gasL.t) + '</b>' : '已關閥') +
      '</span></div>';
  if (B.gas !== undefined && B.gasK) {
    const gasSt = B.gasX
      ? '<b style="color:var(--red)">已爆炸</b>'
      : B.gasOut === 2
        ? '<b style="color:var(--grn)">已安全搬離至屋外</b>'
        : B.gasOut === 1
          ? '<b style="color:var(--blu)">搬離撤出中</b>'
          : '<b style="color:var(--amb)">' + esc(tacNm(B, B.gasF, B.gas)) + '（待降溫／搬離）</b>';
    sh += '<div class="row"><span>桶裝瓦斯</span><span>' + gasSt + '</span></div>';
  }
  if (B.rf)
    sh +=
      '<div class="row"><span>屋頂光電板</span><span>' +
      (B.rf.h > 0
        ? '<b style="color:var(--red)">燃燒 ' +
          Math.round(B.rf.h * 100) +
          '%</b>　' +
          (inc.pow >= 2 ? '已斷電' : '帶電中')
        : '已撲滅') +
      '</span></div>';
  if (B.ext)
    sh +=
      '<div class="row"><span>外牆室外機</span><span>' +
      (B.ext.h > 0
        ? '<b style="color:var(--red)">燃燒 ' +
          Math.round(B.ext.h * 100) +
          '%</b>（' +
          tacNm(B, B.ext.f, B.ext.c) +
          '窗外）'
        : '已撲滅') +
      '</span></div>';
  if (B.fd && B.fd.size && !nf) {
    const kv = [...B.fd.values()].filter((d) => B.fdK.has(d.f)),
      bad = kv.filter((d) => d.t === 'gone' || d.t === 'wedge');
    sh +=
      '<div class="row"><span>' +
      (B.sc && B.sc.k === 'tunnel' ? '逃生通道防火門' : '樓梯間防火門') +
      '</span><span>' +
      (!kv.length
        ? '未查明'
        : bad.length
          ? '<b style="color:var(--red)">' + [...new Set(bad.map((d) => tacFlr(B, d.f)))].join('、') + ' 異常</b>'
          : '已查 ' + B.fdK.size + ' 層正常') +
      '</span></div>';
  }
  if (B.elev && (!nf || B.elOn || B.elT > 0)) {
    const elSt = B.elOn
      ? '<b style="color:var(--grn)">消防模式運轉（至 ' + tacFlr(B, Math.max(B.bf, tacElevTop(B))) + '）</b>'
      : B.elT > 0
        ? '切換中…'
        : '<button data-telev="1"' + (B.st.icp ? '' : ' disabled title="需先開設指揮站"') + '>啟用</button>';
    sh += '<div class="row"><span>消防專用升降機</span><span>' + elSt + '</span></div>';
  }
  sh += tacSysHTML(B);
  sh += tacSdbHTML(B);
  if (typeof tacTcertHTML === 'function') sh += tacTcertHTML(B);
  const chkDoa = !!(B.chk && tacCel(B, B.chk.f, B.chk.c).doa);
  if (chkDoa && typeof portraitDoaHTML === 'function') sh += portraitDoaHTML(inc, { compact: 1 });
  else if (B.sc && (B.sc.k === 'forced' || B.sc.k === 'odor') && typeof portraitForcedWitnessHTML === 'function')
    sh += portraitForcedWitnessHTML(inc, B, { compact: 1 });
  sh += tacScStructHTML(inc, B);
  if (B.lift)
    sh +=
      '<div class="row"><span>電梯</span><span>' +
      (B.leak.on
        ? '<b style="color:var(--red)">未斷電</b>（機房 ' + tacNm(B, B.leak.f, B.leak.c) + '）'
        : '已斷電、煞車鎖定') +
      '</span></div>';
  if (B.bv) {
    const bvCol = B.bv.p > 0.75 ? 'var(--red)' : B.bv.p > 0.5 ? 'var(--amb)' : 'var(--grn)';
    const bvSt = B.bv.boom
      ? '<b style="color:var(--red)">已 BLEVE</b>'
      : '<b style="color:' +
        bvCol +
        '">' +
        Math.round(B.bv.p * 100) +
        '%</b>' +
        (B.bv.rel ? '　安全閥起跳' : '') +
        '　冷卻 ' +
        (B.bv.cool || 0).toFixed(1) +
        ' 線';
    sh += '<div class="row"><span>' + B.bv.n + '壓力</span><span>' + bvSt + '</span></div>';
  }
  if (!B.out && (!nf || B.roof))
    sh +=
      '<div class="row"><span>屋頂出入口</span><span>' +
      (B.roof ? '<b style="color:var(--amb)">開啟（樓梯間往上排煙）</b>' : '關閉') +
      '</span></div>';
  if (B.ladders && B.ladders.length) {
    const opL = B.ladders.filter(
      (l) => l.ready && (!tacWinBar(B, l.f, l.c, l.side) || tacWinBar(B, l.f, l.c, l.side).cut),
    ).length;
    sh +=
      '<div class="row"><span>固定梯出入口</span><span><b style="color:var(--grn)">' +
      opL +
      ' 處暢通</b>（各組皆可進出）</span></div>';
  }
  if (B.civs && B.civs.some((v) => v.atWin && v.state !== 'rescued' && v.state !== 'dead')) {
    const ws = B.civs
      .filter((v) => v.atWin && v.state !== 'rescued' && v.state !== 'dead')
      .map((v) => tacNm(B, v.f, v.c));
    sh +=
      '<div class="row"><span>臨窗呼救</span><span><b style="color:var(--amb)">' +
      esc(ws.join('、')) +
      '（關門待救）</b></span></div>';
  }
  if (B.fwd)
    sh +=
      '<div class="row"><span>前進指揮所</span><span>' +
      tacFlr(B, B.fwd.f) +
      ' · ' +
      (tacFwdOK(B) ? '就位' : '前往中') +
      ' · 備用瓶 ' +
      (B.st.air ? '充填區供應' : B.fwd.stock) +
      '</span></div>';
  if (sh) h += '<div class="hd mt">結構與設施</div><div class="twater">' + sh + '</div>';
  // 氣體偵測紀錄（最近 4 筆）
  {
    const gs = B.cells
      .filter((x) => x.gm)
      .sort((a, b) => b.gm.t - a.gm.t)
      .slice(0, 4);
    if (gs.length) {
      h += '<div class="hd mt">氣體偵測</div>';
      for (const x of gs) {
        const r = x.gm;
        h +=
          '<div class="row" style="flex-wrap:wrap"><span>' +
          esc(tacNm(B, x.f, x.c)) +
          '</span><span>' +
          TAC_GAS.map((k) => '<b style="color:' + tacGasCol(k[0], r[k[0]]) + '">' + k[1] + ' ' + r[k[0]] + '</b>').join(
            ' ',
          ) +
          '</span></div>';
      }
    }
  }
  // 現場民眾
  // 現場民眾：對談紀錄（進場時民眾先描述火場基本狀況），下方為還沒問過的問題
  if (B.civ && (tacCivOn(B) || B.civ.log)) {
    if (tacCivOn(B)) tacCivOpen(inc, B);
    h +=
      '<div class="hd mt">現場' +
      tacCivWho(inc) +
      (tacCivOn(B) ? '（' + B.civ.n + ' 人，可詢問' + (B.out ? '現場' : '屋內') + '資訊）' : '（已離開）') +
      '</div><div class="civlog">';
    for (const l of (B.civ.log || []).slice().reverse())
      h +=
        '<div class="' +
        (l.w === '民' ? 'cm' : 'cf') +
        '"><b>' +
        (l.w === '民' ? tacCivWho(inc) : '指揮官') +
        '</b>' +
        esc(l.s) +
        '</div>';
    h += '</div>';
    if (tacCivOn(B) && TAC_ASK.some((a) => !B.civ.asked[a.k])) h += '<div class="sub">指揮官持續詢問中…</div>';
  }
  // 單位動態、請求增援、外部支援、跨縣市支援（tac-reinf-ui.js）
  h += tacReinfHTML(inc, B, nf);
  // ===== 分頁：水線 =====
  h += '\u0001wt';
  // 水源與水線
  const tp = tankPool(inc),
    inflow = Math.round(inflowOf(inc)),
    flowing = B.sq.filter((q) => q.line && q.pf > 0 && !(q.burst > 0));
  const use = flowing.length * LPS * wspWyeW(inc),
    hydU = B.hyd && B.sq.find((q) => q.ty === 'pump' && q.tside === B.hyd.side && !q.tmv);
  const bar = (v, c) =>
    '<span class="tbar"><i style="width:' +
    Math.round(Math.max(0, Math.min(1, v)) * 100) +
    '%;background:' +
    c +
    '"></i></span>';
  h += '<div class="hd mt">水源與水線</div><div class="twater">';
  const card = wspCardHTML(inc, use, L, true);
  // 有供水鏈卡片時，水源與供水／用水已在卡片摘要列，不重複列
  if (!card)
    h +=
      '<div class="row"><span>水源</span><span>' +
      (B.hyd
        ? tacHydN(B) +
          ' ' +
          TAC_SDN[B.hyd.side] +
          '側 ' +
          B.hyd.d +
          ' m · ' +
          (hydU
            ? '<b style="color:var(--grn)">' + hydU.cs + (B.hyd.draft ? ' 吸水' : ' 佔水') + '</b>'
            : '<b style="color:var(--red)">未佔水，只能用水箱</b>')
        : wspSrc(inc).kind === 'shuttle'
          ? '無消防栓，幫浦車輪流補水'
          : wspSrc(inc).kind === 'fill'
            ? '無消防栓，水庫車循環送水'
            : '—') +
      '</span></div>';
  h += tenderHTML(inc);
  h += card;
  if (!card)
    h +=
      '<div class="row"><span>供水／用水</span><span>' +
      wspLpm(inflow) +
      ' / ' +
      wspLpm(use) +
      ' L/min ' +
      bar(inflow ? use / inflow : use ? 1 : 0, use > inflow ? 'var(--red)' : 'var(--blu)') +
      '</span></div>';
  if (tp[1])
    h +=
      '<div class="row"><span>車上水箱</span><span>' +
      Math.round((tp[0] / tp[1]) * 100) +
      '% ' +
      bar(tp[0] / tp[1], tp[0] / tp[1] < 0.25 ? 'var(--red)' : 'var(--blu)') +
      '</span></div>';
  if (B.sp)
    h +=
      '<div class="row"><span>送水口</span><span>' +
      TAC_SDN[B.sp.side] +
      '側 ' +
      (B.sp.on ? '<b style="color:var(--grn)">加壓中</b>' : '未接') +
      '</span></div>';
  h +=
    '<div class="row"><span>水線</span><span>出水 ' +
    flowing.length +
    ' · 佈設 ' +
    used +
    ' / 可用 ' +
    L +
    ' 線</span></div>';
  const ls = B.sq.filter((q) => q.ty !== 'ladder' && (q.line || TAC_WET[q.task]));
  for (const q of ls) {
    const st =
      q.burst > 0
        ? ['燒破', 'var(--red)']
        : !q.line
          ? ['扁帶・未分到水', 'var(--fg3)']
          : q.pf <= 0
            ? ['扁帶・無壓', 'var(--fg3)']
            : [Math.round(q.pf * 100) + '%', q.pf >= 0.7 ? 'var(--blu)' : q.pf >= 0.4 ? 'var(--amb)' : 'var(--red)'];
    const srcTxt =
      q.src === 'sp' && q.line
        ? '連結送水管'
        : q.task === 'cover'
          ? '鄰棟周界防護'
          : '自 ' +
            (B.sq.find((x) => x.u === q.lu) || q).cs +
            (q.lent || q.inEnt ? ' · ' + TAC_SDN[(q.lent || q.inEnt).side] + '側入口' : '');
    h +=
      '<div class="tline"><b class="mono">' +
      q.cs +
      '</b><span class="sub">' +
      srcTxt +
      (q.line ? ' · ' + q.len + ' 條' : '') +
      (q.line && q.fs < 0.97 ? ' · <b style="color:var(--amb)">分流 ' + Math.round(q.fs * 100) + '%</b>' : '') +
      '</span>' +
      '<span>' +
      bar(q.line ? q.pf : 0, st[1]) +
      ' <b style="color:' +
      st[1] +
      '">' +
      st[0] +
      '</b></span>' +
      tacLineWhy(inc, B, q, L) +
      '</div>';
  }
  h += '</div>';
  // ===== 分頁：ICS（救護與編組） =====
  h += '\u0001ics';
  // 傷患集結與後送
  const cnt = { red: 0, yellow: 0, green: 0 };
  for (const p of B.pts) cnt[p.sev]++;
  const amb = onScene(inc).filter((u) => u.code === '91' && u.st === 'work'),
    ambF = tacAmbFree(inc, B);
  h +=
    '<div class="hd mt">傷患集結與後送</div><div class="row" style="padding:2px 0;flex-wrap:wrap;gap:6px"><span>' +
    '<span class="tag" style="background:var(--red)">紅 ' +
    cnt.red +
    '</span> <span class="tag" style="background:var(--amb)">黃 ' +
    cnt.yellow +
    '</span> <span class="tag" style="background:var(--grn)">綠 ' +
    cnt.green +
    '</span></span>' +
    '<span class="sub">救護車 可用 ' +
    ambF +
    ' / 在場 ' +
    amb.length +
    ' · 已送醫 ' +
    B.tx +
    (B.noTx ? ' · 免送醫 ' + B.noTx : '') +
    '</span>' +
    '<button data-tamb="1"' +
    (inc.req ? ' disabled' : '') +
    '>請求救護車</button></div>';
  if (B.pts.length && !ambF) h += '<div class="sub" style="color:var(--red)">傷患在現場等待後送，傷勢持續惡化！</div>';
  // ICS 架構圖：指揮站、幕僚（安全官、聯訪處）、作業組、後勤組、救護組；每個方塊可開關（站點開設／撤除、職務指派／解除）
  h += tacIcsHTML(inc, B);
  // ===== 分頁：無線電（含周邊） =====
  h += '\u0001rd';
  // 周邊：一行
  h +=
    '<div class="hd mt">周邊</div><div class="sub">' +
    TAC_SIDES.map((x) => {
      const d = B.sd[x],
        showE = B.exp[x] !== undefined && (!nf || B.exp[x] > 0 || B.expL[x]);
      return (
        TAC_SDN[x] +
        ' ' +
        (d.road ? d.nm + (d.big ? '' : '（大型車禁入）') : d.nm) +
        (showE
          ? B.expL[x]
            ? '<b style="color:var(--red)"> 已延燒</b>'
            : ' 受熱 ' +
              Math.round(B.exp[x] * 100) +
              '%' +
              (B.sq.some((q) => q.task === 'cover' && q.cside === x) ? '・防護中' : '')
          : '')
      );
    }).join('　') +
    '</div>';
  h += '<div class="hd mt">無線電</div><div class="tlog">';
  for (const l of inc.log.slice(-30).reverse())
    h += '<div class="' + (l.w === '台' ? 'lt' : l.w === '民' ? 'lm' : 'lf') + '">' + esc(l.s) + '</div>';
  h += '</div>';
  // 組合分頁：上方概況列固定，下方依分頁顯示
  const parts = h.split('\u0001'),
    tab = {};
  for (const p of parts.slice(1)) {
    const k = p.match(/^(ov|wt|ics|rd)/)[1];
    tab[k] = p.slice(k.length);
  }
  const flow = B.sq.filter((q) => q.line && q.pf > 0).length,
    slots = tacRoleSlots(inc, B),
    ru = Object.values(B.role).filter(Boolean).length;
  const showWt = !nf || !!B.chem || flow > 0;
  const TABS = [
    ['ov', '概況', hs && hs.length ? hs.length : ''],
    ...(showWt ? [['wt', '水線', flow + '/' + L]] : []),
    ['ics', 'ICS', Object.keys(B.st).filter((k) => B.st[k]).length + (slots ? ' · ' + ru + '/' + slots : '')],
    ['rd', '無線電', ''],
  ];
  const cur = TABS.some((t) => t[0] === (TAC.tab || 'ov')) ? TAC.tab || 'ov' : 'ov';
  return (
    '<div class="msheet-hd mob-only"><b>📊 現場態勢・ICS・無線電</b><button data-tmpane="side">✕ 關閉</button></div>' +
    parts[0] +
    '<div class="ttabs">' +
    TABS.map(
      (t) =>
        '<button data-ttab="' +
        t[0] +
        '"' +
        (cur === t[0] ? ' class="on"' : '') +
        '>' +
        t[1] +
        (t[2] !== '' ? '<i>' + t[2] + '</i>' : '') +
        '</button>',
    ).join('') +
    '</div><div class="ttabc">' +
    (tab[cur] || '') +
    '</div>'
  );
}

function tacUI() {
  const inc = S.inc.find((i) => i.id === TAC.id);
  if (!inc || !inc.tac) return;
  const tacEl = $('tac');
  const mp = TAC.mPane || '';
  if (tacEl && tacEl.dataset.mpane !== mp) tacEl.dataset.mpane = mp;
  const a = tacTopHTML(inc),
    w = tacWarnHTML(inc),
    b = tacSideHTML(inc),
    c = tacBotHTML(inc);
  if (a !== tTopH) {
    tTopH = a;
    morph($('tacTop'), a);
  }
  const elW = $('tacWarn');
  if (w !== tWarnH || (elW && elW.hidden !== !w)) {
    tWarnH = w;
    if (elW) {
      elW.hidden = !w;
      if (w) morph(elW, w);
      else elW.innerHTML = '';
    }
  }
  if (b !== tSideH) {
    tSideH = b;
    morph($('tacSide'), b);
  }
  if (c !== tBotH) {
    tBotH = c;
    morph($('tacBot'), c);
  }
}
