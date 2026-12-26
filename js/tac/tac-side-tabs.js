// 戰術側欄的內容：上方概況列與四個分頁（概況、水線、ICS、無線電）；只算目前打開的那一頁
'use strict';
/** 概況列的小標籤 */
const tacChip = (k, v, c) =>
  '<span class="tch"><i>' + k + '</i><b' + (c ? ' style="color:' + c + '"' : '') + '>' + v + '</b></span>';
/** 概況列前兩格：依案類顯示火勢、水流、情緒、警力、洩漏等 */
function tacSideChips(B, nf) {
  const sumH = B.cells.reduce((a, x) => a + x.h, 0) + tacRoofSumH(B).sumH;
  const chip = tacChip;
  let c12;
  if (!nf)
    c12 =
      (B.out ? '' : chip(B.hoax ? '報案樓層' : '起火', tacFlr(B, B.of))) +
      chip(
        '火勢',
        B.hoax || (!B.peak && !sumH) ? '無' : Math.round((sumH / Math.max(0.001, B.peak, sumH)) * 100) + '%',
      );
  else if (B.water) {
    const W = B.water,
      subN = B.cells.filter((x) => x.sub).length;
    c12 =
      chip('水流', (W.flow >= 0.75 ? '急流' : W.flow >= 0.5 ? '中強流' : '緩流') + (W.dir > 0 ? ' →' : ' ←')) +
      (subN ? chip('水下失聯', subN + ' 名', 'var(--amb)') : '');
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
      (B.leak && B.leak.np
        ? chip('毒氣', tacVapLeft(B) ? '還沒散' : '已降低', tacVapLeft(B) ? 'var(--red)' : 'var(--grn)')
        : chip('洩漏', B.leak && B.leak.on ? '外洩中' : '已止漏', B.leak && B.leak.on ? 'var(--red)' : 'var(--grn)')) +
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
    // 瓦礫不一定有人，跟真的被夾住的人分開數
    const pn = B.cells.filter((x) => x.pin > 0 && x.vic > 0).length,
      rb = B.cells.filter((x) => x.rub).length;
    c12 =
      (B.out ? '' : chip('位置', tacFlr(B, B.of))) +
      (pn ? chip('夾困', pn + ' 處', 'var(--amb)') : '') +
      (rb ? chip('瓦礫', rb + ' 處') : '');
  } else c12 = B.out ? '' : chip('位置', tacFlr(B, B.of));
  const jam = Math.max(0, ...B.cells.map((x) => x.crowd || 0));
  if (jam > 0.3) c12 += chip('人群', jam > 0.5 ? '擠到進不去' : '擁擠', jam > 0.5 ? 'var(--red)' : 'var(--amb)');
  return c12;
}
/** 側欄上方固定區：概況列、決策卡、結束條件與緊急提醒 */
function tacSideHead(inc, B, nf, noAcc) {
  const chip = tacChip,
    rit = B.sq.filter((q) => q.task === 'rit' || q.task === 'ritgo').map((q) => q.cs),
    rubble = B.cells.some((x) => x.rub),
    unk = B.cells.filter((x) => x.ty === 'room' && x.sl < 1).length,
    all = Math.max(B.vtot, B.resc + B.lost + (B.psych ? 0 : tacLeftN(B)));
  let h =
    tacHistOfferHTML(inc) +
    tacHistBannerHTML(inc, B) +
    '<div class="tstat">' +
    tacSideChips(B, nf) +
    (B.psych
      ? ''
      : (all
          ? chip('救出', B.resc + '／' + all + ' 人' + (B.lost ? ' · 罹難 ' + B.lost : ''), B.lost ? 'var(--red)' : '')
          : '') + (unk || !B.out ? chip('未搜', unk + (B.out ? ' 區' : ' 室')) : '')) +
    (tacNeedSCBA(B) || rubble || rit.length
      ? chip(
          'RIT',
          rit.length ? rit.join('、') : tacRitDone(B) ? '已解除' : '未編成',
          rit.length || tacRitDone(B) ? '' : 'var(--amb)',
        )
      : '') +
    '</div>';
  h += tacCloseHTML(inc, B);
  h += tacDecHTML(B);
  if (tacRrHead(inc, B)) h += tacRrHTML(inc, B);
  h += trainGoalsHTML(inc);
  h += tacStratHTML(inc, B);
  h += tacFinishHTML(inc, B);
  h += tacIcpHTML(inc, B, noAcc);
  if (B.mayday)
    h +=
      '<div class="note" style="background:var(--red);color:#111">MAYDAY：' +
      B.sq
        .filter((q) => q.down)
        .map((q) => q.cs + ' ' + tacFlr(B, q.f))
        .join('、') +
      '</div>';
  if (B.lodd) h += '<div class="note">殉職 ' + B.lodd + ' 組</div>';
  return h;
}
/** 分頁：概況 @param {string[] | null} hs 幕僚建議（沒開設指揮站時沒有） */
function tacTabOverview(inc, B, nf, hs) {
  // 最常要找的放最前面：誰在哪裡等人救，再來才是建議（還沒開指揮站時，上方已經有開設按鈕）
  let h =
    tacBriefHTML(B) +
    tacFocusHTML(inc, B) +
    tacRescHTML(B) +
    (hs
      ? '<div class="hd mt">幕僚建議</div>' +
        (hs.length
          ? hs.map((x) => '<div class="thint">' + esc(x) + '</div>').join('')
          : '<div class="sub">目前沒有特別建議。</div>')
      : '');
  h += tacEmsMateHTML(B);
  h += tacLineHTML(inc, B);
  if (!tacRrHead(inc, B)) h += tacRrHTML(inc, B);
  h += tacScSideHTML(inc, B);
  h += tacChemHTML(inc, B, nf);
  h += tacStructHTML(inc, B, nf);
  h += tacGasLogHTML(B);
  // 車輛動態與呼叫支援在「現場車輛」面板（tac-fleet-ui.js）
  return h + tacAskHTML(inc, B);
}
/** 化學災害：化學品、洩漏、防護衣套數、除污站、化災應變隊；沒有化學品時顯示風向與外圍山火 */
function tacChemHTML(inc, B, nf) {
  let h = '';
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
        B.leak.np
          ? '堵不住，靠送風降低濃度（' + esc(tacNm(B, B.leak.f, B.leak.c)) + '）'
          : B.leak.on
            ? '<b style="color:var(--red)">持續外洩（' + esc(tacNm(B, B.leak.f, B.leak.c)) + '）</b>'
            : '已止漏',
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
        : inc.epa === EPA_ST.muster
          ? '集結中 ' + tacRF(inc.epaT)
          : inc.epa === EPA_ST.going
            ? '前往中 ' + tacRS(inc.epaT)
            : '<b style="color:var(--grn)">已到場</b>',
    );
    if (inc.epa > EPA_ST.none) h += portraitEpaHTML(inc, B, { compact: 1 });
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
  return h;
}
/** 結構與設施（非火災時隱藏不相關的火場欄位，全空就不顯示標題） */
function tacStructHTML(inc, B, nf) {
  let sh = '';
  if ((!B.hoax && !nf && !B.out) || B.dmg > 0.005 || B.cz) {
    const dm = Math.min(1, B.dmg || 0),
      dmCol = dm >= 0.8 ? 'var(--red)' : dm >= 0.5 ? 'var(--amb)' : 'var(--grn)';
    sh +=
      '<div class="row"><span>結構受損' +
      (inc.pm.stab ? '（耐燒程度' + inc.pm.stab + '）' : '') +
      '</span>' +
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
        : B.st.icp
          ? '<button data-telev="1">啟用</button>'
          : '<span class="sub">開設指揮站後才能啟用</span>';
    sh += '<div class="row"><span>消防專用升降機</span><span>' + elSt + '</span></div>';
  }
  sh += tacSysHTML(B);
  sh += tacByHTML(B);
  sh += tacSdbHTML(B);
  sh += tacTcertHTML(B);
  const chkDoa = !!(B.chk && tacCel(B, B.chk.f, B.chk.c).doa);
  if (chkDoa) sh += portraitDoaHTML(inc, { compact: 1 });
  else if (B.sc && (B.sc.k === 'forced' || B.sc.k === 'odor')) sh += portraitForcedWitnessHTML(inc, B, { compact: 1 });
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
  if (!B.out && B.roof)
    sh +=
      '<div class="row"><span>屋頂出入口</span><span><b style="color:var(--amb)">開啟（樓梯間往上排煙）</b></span></div>';
  if (B.ladders && B.ladders.length) {
    const opL = B.ladders.filter(
      (l) => l.ready && (!tacWinBar(B, l.f, l.c, l.side) || tacWinBar(B, l.f, l.c, l.side).cut),
    ).length;
    sh +=
      '<div class="row"><span>固定梯出入口</span><span><b style="color:var(--grn)">' +
      opL +
      ' 處暢通</b>（各組皆可進出）</span></div>';
  }
  if (B.fwd)
    sh +=
      '<div class="row"><span>前進指揮所</span><span>' +
      tacFlr(B, B.fwd.f) +
      ' · ' +
      (tacFwdOK(B) ? '就位' : '前往中') +
      ' · 備用瓶 ' +
      (B.fwd.stock * 3 + ' 支' + (B.st.air ? '，充填區灌好 ' + Math.floor(B.airS || 0) + ' 支' : '')) +
      '</span></div>';
  // 只有自帶標題的內容（斷電、氣墊、人群）時，不再疊一層空標題
  if (sh.startsWith('<div class="hd')) return sh;
  return sh ? '<div class="hd mt">結構與設施</div><div class="twater">' + sh + '</div>' : '';
}
/** 氣體偵測紀錄（最近 4 筆） */
function tacGasLogHTML(B) {
  let h = '';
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
  return h;
}
/** 正在出水的小組 @param {TacticalState} B */
const tacFlowing = (B) => B.sq.filter((q) => q.line && q.pf > 0 && !(q.burst > 0));
/** 分頁：水線，只有沒有「水源」按鈕的案件（訓練、車禍的戒護水線）才出現。供水的細節與操作都在水源部署圖，這裡只留狀態、警示與有問題的水線 @param {number} L 可用水線數 */
function tacTabWater(inc, B, L) {
  const h = '<div class="hd mt">水源與水線</div><div class="twater">' + tacWaterHTML(inc, B, L, false) + '</div>',
    b = wmBtnHTML(inc);
  // 桌機側欄最上面已經有「水源」按鈕，這裡不重複放；手機的態勢面板會蓋住底部按鈕，所以留著
  return b && !isMob() && tacWaterOn(inc, B) ? h.replace('<div class="wsmap">' + b + '</div>', '').replace(b, '') : h;
}
/** 水量、水壓的橫條 @param {number} v @param {string} c */
const tacWaterBar = (v, c) =>
  '<span class="tbar"><i style="width:' +
  Math.round(Math.max(0, Math.min(1, v)) * 100) +
  '%;background:' +
  c +
  '"></i></span>';
/** 水源與水線的內容 @param {Incident} inc @param {TacticalState} B @param {number} L @param {boolean} map 放在水源部署圖裡（完整版） */
function tacWaterHTML(inc, B, L, map) {
  const tp = tankPool(inc),
    inflow = Math.round(inflowOf(inc)),
    flowing = tacFlowing(B),
    full = map || !wmBtnHTML(inc);
  const use = wagUse(inc, effLines(inc)),
    hydU = B.hyd && B.sq.find((q) => q.ty === 'pump' && q.tside === B.hyd.side && !q.tmv);
  const bar = tacWaterBar;
  let h = '';
  const card = map ? wspCardHTML(inc, use, L, 'map') : wspBriefHTML(inc, use, L, true);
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
  h += tenderHTML(inc, map);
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
    B.sq.filter((q) => q.line).length +
    ' / 可用 ' +
    L +
    ' 線</span></div>';
  h += (map ? '' : wyeHTML(inc, true)) + wagFoamHTML(inc, B);
  return h + tacLineRows(inc, B, L, map, full);
}
/**
 * 每條水線的水壓與不足的原因 @param {any} inc @param {any} B @param {number} L 可用水線數
 * @param {boolean} map 放在水源部署圖裡 @param {boolean} full 全部列出；否則只列有問題的
 */
function tacLineRows(inc, B, L, map, full) {
  let h = '';
  const bar = tacWaterBar;
  const all = B.sq.filter((q) => q.ty !== 'ladder' && (q.line || TAC_WET[q.task])),
    ls = full ? all : all.filter((q) => q.burst > 0 || !q.line || q.pf < 0.7);
  for (const q of ls) {
    const st =
      q.burst > 0
        ? ['燒破', 'var(--red)']
        : !q.line
          ? [tacHandLine(B, q) && !q.hl ? '還沒拿到水線' : '扁帶・未分到水', 'var(--fg3)']
          : q.pf <= 0
            ? ['扁帶・無壓', 'var(--fg3)']
            : [Math.round(q.pf * 100) + '%', q.pf >= 0.7 ? 'var(--blu)' : q.pf >= 0.4 ? 'var(--amb)' : 'var(--red)'];
    // 圖上的水線一律由攻擊車出去，這裡跟圖上寫一樣的車
    const lu = map ? wmLineCar(inc, +(q.lu || q.u)) : null,
      sup = (lu || B.sq.find((x) => x.u === q.lu) || q).cs;
    const srcTxt =
      q.src === 'sp' && q.line
        ? '連結送水管'
        : q.task === 'cover'
          ? '鄰棟周界防護'
          : '自 ' + sup + (q.lent || q.inEnt ? ' · ' + TAC_SDN[(q.lent || q.inEnt).side] + '側入口' : '');
    h +=
      '<div class="tline"><b class="mono">' +
      q.cs +
      '</b><span class="sub">' +
      srcTxt +
      (q.line ? ' · ' + q.len + ' 條' : '') +
      (q.wyP ? ' · 分水器' : '') +
      (q.line && q.fs < 0.97 ? ' · <b style="color:var(--amb)">分流 ' + Math.round(q.fs * 100) + '%</b>' : '') +
      '</span>' +
      '<span>' +
      bar(q.line ? q.pf : 0, st[1]) +
      ' <b style="color:' +
      st[1] +
      '">' +
      st[0] +
      '</b></span>' +
      tacLineWhy(inc, B, q, L, sup) +
      '</div>';
  }
  return h;
}
/** 概況分頁：有問題的水線與大轉小。水源、供水量與正常的水線都在「水源」面板 @param {any} inc @param {any} B */
function tacLineHTML(inc, B) {
  if (B.done || !tacWaterOn(inc, B)) return '';
  const w = wspOf(inc),
    // 還有水線沒人拿時先派組，不急著大轉小
    free = tacCapAll(inc, B) - B.sq.filter((/** @type {any} */ q) => q.line).length,
    h =
      (w.wye || w.wyeT || (!wyeGain(inc).why && free <= 0) ? wyeHTML(inc, true) : '') +
      tacLineRows(inc, B, tacCapAll(inc, B), false, false);
  return h ? '<div class="hd mt">水線</div><div class="twater">' + h + '</div>' : '';
}
/** 分頁：ICS（救護與編組） */
function tacTabIcs(inc, B) {
  // 傷患集結與後送
  const cnt = { red: 0, yellow: 0, green: 0 };
  for (const p of B.pts) cnt[p.sev]++;
  const amb = onScene(inc).reduce((a, u) => a + (u.st === 'work' ? ambSeats(u) : 0), 0),
    ambF = tacAmbFree(inc, B);
  let h =
    '<div class="hd mt">傷患集結與後送</div><div class="row" style="padding:2px 0;flex-wrap:wrap;gap:6px"><span>' +
    '<span class="tag" style="background:var(--red)">紅 ' +
    cnt.red +
    '</span> <span class="tag" style="background:var(--amb)">黃 ' +
    cnt.yellow +
    '</span> <span class="tag" style="background:var(--grn)">綠 ' +
    cnt.green +
    '</span></span>' +
    '<span class="sub">救護車還能載 ' +
    ambF +
    ' / 全部 ' +
    amb +
    ' 人 · 已送醫 ' +
    B.tx +
    (B.noTx ? ' · 免送醫 ' + B.noTx : '') +
    '</span></div>';
  if (B.pts.length && !ambF)
    h +=
      '<div class="row" style="gap:6px"><span style="color:var(--red)">傷患在等後送，傷勢持續惡化</span><button data-treq="amb">叫救護車</button></div>';
  // ICS 架構圖：指揮站、幕僚（安全官、聯訪處）、作業組、後勤組、救護組；每個方塊可開關（站點開設／撤除、職務指派／解除）
  h += tacIcsHTML(inc, B);
  return h;
}
/** 分頁：無線電（含周邊） */
function tacTabRadio(inc, B, nf) {
  let h =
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
  return h;
}
