// 戰術側欄：化學物質、結構與氣體偵測的內容
'use strict';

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
      (B.steel ? '（鐵皮鋼構，不耐燒）' : inc.pm.stab ? '（耐燒程度' + inc.pm.stab + '）' : '') +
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
    sh += tacDefHTML(B);
  }
  sh += tacExcHTML(B);
  sh += tacKtvHTML(B) + tacHotelHTML(B) + tacIdolHTML(B) + tacRidgeHTML(B) + tacGasxHTML(B) + tacDuctHTML(B);
  sh +=
    tacRollHTML(B) +
    tacHoistHTML(B) +
    tacMrowHTML(B) +
    tacSandHTML(B) +
    tacBarnHTML(B) +
    tacCineHTML(B) +
    tacAirHTML(B) +
    tacPactHTML(B) +
    tacPopHTML(B);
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
      (B.sc && B.sc.k === 'tunnel' ? '逃生通道防火門' : tacFdWhere(B) + '防火門') +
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
