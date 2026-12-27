// CBRNE 側欄、結案報告缺失與戰術 AI
'use strict';

// ===== 側欄：化學品性質、管制區、除污站、下風處民眾 =====
function tacCbHTML(inc, B) {
  if (!tacCbOn(B)) return '';
  const P = tacCP(B.chem),
    D = tacDcn(B),
    rw = (a, b) => '<div class="row"><span>' + a + '</span><span>' + b + '</span></div>';
  let h = '';
  if (B.chemK) {
    h += rw(
      '性質',
      TAC_PHN[P.ph] +
        ' · UN ' +
        P.un +
        ' · ' +
        (P.vd > 1.15 ? '比空氣重（往低處、地下室沉）' : P.vd < 0.85 ? '比空氣輕（往上散）' : '與空氣相近') +
        (P.wr ? ' · <b style="color:var(--red)">遇水反應禁水</b>' : '') +
        (P.cor ? ' · 腐蝕性' : '') +
        (P.sol >= 0.5 ? ' · 溶於水' : '') +
        (P.bio ? ' · 疑似生物' : ''),
    );
    h += rw('處置', P.neu + '；建議' + (P.dec === 'dry' ? '乾' : '濕') + '除污');
  }
  const up = tacUpSide(B),
    w = tacOWind(B);
  h += rw('風向', w.nm + (up ? ' · 上風處：' + TAC_SDN[up] + '側' : ''));
  h += rw(
    '管制區',
    B.zone
      ? '<b style="color:var(--grn)">已劃設</b>（隔離約 ' + P.iso + ' m）'
      : '<b style="color:var(--amb)">未劃設</b>',
  );
  if (B.st.decon) {
    const dn = tacDownSide(B, D.side),
      cap = tacDeconCap(B),
      actN = tacDeconAct(B).length,
      qn = B.sq.filter((q) => q.task === 'decon').length,
      wn = Math.max(0, qn - actN),
      pn = B.pts.filter((p) => p.cont > 0).length;
    h += rw(
      '除污站',
      '<button data-tdcm="1" title="切換乾除污（脫除外層、刷除、吸附，較快）／濕除污（沖淋、中和，液體與腐蝕性一定要）">' +
        (D.mode === 'dry' ? '乾除污' : '濕除污') +
        '</button> <button data-tdcs="1" title="把除污站移到另一側（應設在上風處）">' +
        TAC_SDN[D.side] +
        '側' +
        (dn ? '（下風！）' : '') +
        '</button>' +
        (qn ? ' · 除污中 ' + actN + '/' + cap + ' 組' + (wn ? '（排隊 ' + wn + '）' : '') : '') +
        (pn ? ' · 傷患待除污 ' + pn : ''),
    );
  } else if (B.sq.some((q) => q.cont) || B.pts.some((p) => p.cont))
    h += rw('除污站', '<b style="color:var(--red)">未開設</b>（有人受污染）');
  const R = B.dwn || { exp: 0, mode: '', r: 0 };
  h += rw(
    '下風處民眾',
    (R.r > 0.05 ? '<b style="color:var(--amb)">受影響中</b>' : '暫無影響') +
      ' · 累積暴露 ' +
      Math.round(R.exp) +
      ' · ' +
      (R.mode === 'evac' ? '已疏散' : R.mode === 'evac0' ? '疏散中' : R.mode === 'shelter' ? '就地避難' : '未處置') +
      (R.mode !== 'evac' && R.mode !== 'evac0' ? ' <button data-tdw="evac">疏散</button>' : '') +
      (!R.mode ? ' <button data-tdw="shelter">就地避難</button>' : ''),
  );
  if (B.runoff > 5)
    h += rw(
      '化學廢水',
      Math.round(B.runoff) +
        ' L' +
        ((B.viol || {}).env ? '（<b style="color:var(--red)">已流入排水溝</b>）' : '（尚在場內，請圍堵）'),
    );
  return h;
}
// ===== 結案報告：化災缺失 =====
function tacCbRep(B, sc, notes) {
  const v = B.viol || {};
  if (v.noZone) {
    sc.safe -= 8;
    notes.push('化物辨識後沒有及時劃設管制區');
  }
  if (v.dcDown) {
    sc.safe -= 8;
    notes.push('除污站設在下風處，除污人員再暴露');
  }
  if (v.wr) {
    sc.safe -= 12;
    notes.push('遇水反應的化學品碰到水（射水或濕除污）');
  }
  if (v.env) {
    sc.loss -= 15;
    notes.push('含化學品的廢水流入排水溝（沒有先圍堵）');
  }
  if (B.ctx) {
    sc.safe -= 6 * B.ctx;
    notes.push('受污染傷患未除污即送醫 ' + B.ctx + ' 名，救護車與急診受污染');
  }
  if (B.dwn && B.dwn.exp > 25)
    notes.push('下風處民眾暴露偏高（累積 ' + Math.round(B.dwn.exp) + '），應及早疏散或就地避難');
  sc.safe = Math.max(0, sc.safe);
  sc.loss = Math.max(0, sc.loss);
}
/** 污染區裡有已知的受困者、還沒有人過去：穿好防護衣的小組先救人，通風、圍堵往後排 @param {any} B */
const tacSuitVic = (B) =>
  tacCbOn(B) &&
  B.cells.some(
    (/** @type {any} */ x) => x.vic > 0 && (x.hz || 0) >= 2 && (x.rep || x.srch >= 1) && !tacFocusBy(B, x.f, x.c),
  );
/** 快速救援的路上每一格都要撐得住，不然會走到一半折返、白跑一趟 @param {any} B @param {any} q @param {any} x */
const tacSnWay = (B, q, x) =>
  tacRoute(B, q, x.f, x.c).every(
    (/** @type {number[]} */ r) => (tacCel(B, r[0], r[1]).hz || 0) <= tacPPEx(q, 'snatch'),
  );
/** 危害太高、穿消防衣連快速救援都進不去：化災車到了就讓一組先換 B 級，不等辨識完 @param {any} inc @param {any} B @param {any} x @param {any[]} free @param {(q: any) => void} take */
function tacSnDress(inc, B, x, free, take) {
  if (x.hz < 3 || !tacPPECap(inc).B) return;
  // 幾間有人就換幾組，最多三組同時進去；人多時一組來回跑會來不及
  const rooms = B.cells.filter(
      (/** @type {any} */ y) => y.vic > 0 && y.hz >= 3 && (y.rep || y.srch >= 1) && !tacFocusBy(B, y.f, y.c),
    ).length,
    on = B.sq.filter((/** @type {any} */ q) => q.task === 'dress' && q.ppeT === 'B').length;
  if (on >= Math.max(1, Math.min(3, rooms))) return;
  const ok = free.filter(
      (/** @type {any} */ q) => (q.ty === 'resc' || q.ty === 'pump') && !q.vol && !tacIn(q) && !q.cont && q.fat < 0.7,
    ),
    r = ok.find((/** @type {any} */ q) => q.ty === 'resc') || ok[0];
  if (r && tacPPE(inc, B, r, 'B', 1)) {
    take(r);
    radio(inc, r.cs, '換穿 B 級防護衣，準備進' + tacNm(B, x.f, x.c) + '快速救援。');
  }
}
// ===== 戰術 AI：管制區、除污站方式與位置、大量除污、圍堵、中和覆蓋、下風處民眾、快速救援 =====
function tacCbAI(inc, B, free, take) {
  if (!B.chem) return;
  // 快速救援：已知位置的受困者在危害區，現場沒有足夠防護能搜救時，派背空氣呼吸器的小組進去抓人
  for (const x of B.cells) {
    if (
      !(x.hz > 0) ||
      !(tacPinFree(x) > 0) ||
      !(x.rep || x.srch >= 1 || B.out) ||
      B.sq.some((q) => (q.task === 'snatch' || q.task === 'search') && q.tf === x.f && q.tc === x.c)
    )
      continue;
    const r = free.find(
      (q) =>
        // 還沒止漏前，化災組要留著換裝去辨識、止漏，不要先衝進去沾污
        !((q.ty === 'hazmat' || q.epa) && B.leak && B.leak.on) &&
        !tacCbCan(B, q, 'snatch', x.f, x.c) &&
        tacSnWay(B, q, x) &&
        !tacIn(q) &&
        !q.cont &&
        q.air > 0.7 &&
        TAC_PPE[q.ppe || 'F'].p < x.hz,
    );
    if (r && tacOrder(inc, r, 'snatch', x.f, x.c, 1)) {
      take(r);
      radio(inc, r.cs, '快速救援：衝進' + tacNm(B, x.f, x.c) + '把人帶出來！');
    } else tacSnDress(inc, B, x, free, take);
  }
  if (!tacCbOn(B)) return;
  const P = tacCP(B.chem),
    rk = { F: 0, C: 1, B: 2, A: 3 },
    need = B.chemK ? ['', 'C', 'B', 'A'][B.chem.lv] : 'A';
  const out = (q) =>
    !tacIn(q) && q.ty !== 'robot' && q.ty !== 'ladder' && !q.sdb && !q.tcert && !q.vol && !q.cont && q.fat < 0.85;
  if (!B.zone && (B.chemK || B.cells.some((x) => x.hz > 0))) {
    const r = free.find((q) => out(q) && (q.ty === 'hazmat' || q.epa)) || free.find(out);
    if (r && tacOrder(inc, r, 'zone', -1, 0, 1)) take(r);
  }
  if (B.st.decon) {
    const D = tacDcn(B);
    if (B.dcnAI !== (B.chemK ? B.chem.n : '?')) {
      B.dcnAI = B.chemK ? B.chem.n : '?';
      D.mode = B.chemK ? P.dec : 'wet';
      const up = tacUpSide(B);
      if (up) {
        D.side = up;
        B.st.decon.side = up;
      }
    }
    if (!B.st.mdecon && (B.pts.filter((p) => p.cont > 0).length >= 3 || tacDcnWait(B) >= 2))
      tacStnOpen(inc, B, 'mdecon', 1);
  }
  const lk = B.leak;
  if (!B.chemK || !lk) return;
  const lc = tacCel(B, lk.f, lk.c);
  const pick = (k, tf, tc) => {
    const inOk = free.find(
      (q) =>
        tacIn(q) &&
        (q.ty === 'hazmat' || q.epa) &&
        q.fat < 0.85 &&
        rk[q.ppe || 'F'] >= rk[need] &&
        !tacCbCan(B, q, k, tf, tc),
    );
    if (inOk) return inOk;
    const ok = free.filter((q) => out(q) && !tacCbCan(B, q, k, tf, tc));
    const r = ok.find((q) => rk[q.ppe || 'F'] >= rk[need]);
    if (r) return r;
    const d = ok.find((q) => q.ty === 'hazmat' || q.ty === 'resc');
    if (d && tacPPE(inc, B, d, need, 1)) take(d);
    return null;
  };
  // 裡面還有人時先止漏，圍堵等止漏後再做
  if (
    P.ph === 'l' &&
    lc.h <= 0.25 &&
    !lc.dike &&
    !(lk.on && B.cells.some((x) => x.vic > 0)) &&
    !B.sq.some((y) => y.task === 'dike')
  ) {
    const r = pick('dike', lk.f, lk.c);
    if (r && tacOrder(inc, r, 'dike', lk.f, lk.c, 1)) take(r);
  }
  if (P.ph !== 'g' && (!lk.on || P.wr)) {
    const nBusy = B.sq.filter((y) => y.task === 'neut').length;
    if (nBusy < (P.wr ? 2 : 1)) {
      const cands = B.cells
        .filter(
          (x) =>
            (x.cz || 0) > (P.wr ? 0.12 : 0.1) &&
            !(x.neu || x.foam || x.cover) &&
            (P.wr || x.h <= 0.25) &&
            !B.sq.some((y) => y.task === 'neut' && y.tf === x.f && y.tc === x.c),
        )
        .sort(
          (a, b) =>
            (P.wr ? (b.h > 0.05 ? 1 : 0) - (a.h > 0.05 ? 1 : 0) : 0) ||
            (b.f === lk.f && b.c === lk.c ? 1 : 0) - (a.f === lk.f && a.c === lk.c ? 1 : 0) ||
            b.cz - a.cz,
        );
      const nt = cands[0];
      if (nt) {
        const r = pick('neut', nt.f, nt.c);
        if (r && tacOrder(inc, r, 'neut', nt.f, nt.c, 1)) take(r);
      }
    }
  }
  const R = B.dwn;
  if (R && R.r > 0.05 && !R.mode) tacDwSet(inc, B, inc.pol === POL_ST.here ? 'evac' : 'shelter');
}
