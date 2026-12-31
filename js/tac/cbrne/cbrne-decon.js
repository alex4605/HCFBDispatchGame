// CBRNE 除污：除污站容量、排隊、傷患除污、大量除污與廢水
'use strict';
// ===== 除污 =====
// 除污站：B.dcn={mode:'wet'|'dry', side}；一般一次一組、開設大量除污（mdecon）時可同時 3 組，其餘排隊；設在下風處時除污人員會再暴露、速度變慢
function tacDcn(B) {
  if (!B.dcn) B.dcn = { mode: B.chemK ? tacCP(B.chem).dec : 'wet', side: (B.st.decon && B.st.decon.side) || B.arr };
  return B.dcn;
}
function tacDeconCap(B) {
  return B.st && B.st.mdecon ? 3 : 1;
}
function tacDeconAct(B) {
  if (!Array.isArray(B.dqs)) B.dqs = B.dq ? [B.dq] : [];
  const cap = tacDeconCap(B);
  B.dqs = B.dqs.filter((id, i, a) => a.indexOf(id) === i && B.sq.some((y) => y.u === id && y.task === 'decon'));
  if (B.dqs.length > cap) B.dqs.length = cap;
  B.dq = B.dqs[0] || null;
  return B.dqs;
}
function tacDeconStep(inc, B, q, dt) {
  const D = tacDcn(B),
    P = tacCP(B.chem);
  q.side = D.side;
  const cap = tacDeconCap(B),
    dqs = tacDeconAct(B);
  if (!dqs.includes(q.u)) {
    if (dqs.length >= cap) {
      q.dqw = 1;
      q.dcNeed = 0;
      return;
    }
    dqs.push(q.u);
    B.dq = dqs[0] || null;
  }
  q.dqw = 0;
  const down = tacDownSide(B, D.side),
    dry = D.mode === 'dry';
  let dcM = 1;
  for (const u of onScene(inc)) if (u.st === 'work' && u.vstats && u.vstats.deconMult > dcM) dcM = u.vstats.deconMult;
  const need = (((dry ? 6 : 10) + (q.cont || 1) * (dry ? 3 : 5)) * (down ? 1.5 : 1)) / dcM; // 乾除污約 9～15 秒、濕除污約 15～25 秒（加溫除污帳加速）
  q.dcNeed = need;
  q.wk += dt;
  if (q.wk < need) return;
  q.wk = 0;
  q.dcNeed = 0;
  const idx = dqs.indexOf(q.u);
  if (idx >= 0) dqs.splice(idx, 1);
  B.dq = dqs[0] || null;
  if (down && !(B.viol || {}).dcDown) {
    (B.viol || (B.viol = {})).dcDown = 1;
    tacEvt(inc, B, 'warn', '除污站設在下風處');
    radio(inc, '安全官', '除污站在下風處，除污人員一直吸到飄過來的化學品，請把除污站移到上風處！');
  }
  if (B.chemK && P.wr && !dry) {
    q.hp -= 0.15;
    radio(inc, q.cs, '濕除污碰到' + B.chem.n + '遇水反應，人員灼傷！這種化學品只能乾除污。');
    (B.viol || (B.viol = {})).wr = 1;
  }
  if (dry && P.dec === 'wet' && (P.ph === 'l' || P.cor) && q.cont >= 2) {
    q.cont--;
    radio(
      inc,
      q.cs,
      '乾除污完成，但' +
        (B.chemK ? B.chem.n : '化學品') +
        '是' +
        (P.cor ? '腐蝕性' : '') +
        '液體，乾除污不夠，還要濕除污（污染剩 ' +
        q.cont +
        ' 級）。',
    );
    q.task = 'idle';
    return;
  }
  q.cont = 0;
  q.task = 'idle';
  radio(inc, q.cs, (dry ? '乾除污' : '濕除污') + '完成，人員可再派遣。');
}
// 受污染的傷患：除污站開設後依序除污（大量除污時每人約 4 秒、同時 3 人），除污完成才能後送；
// 沒有除污就送醫，救護車與急診被污染
function tacDkPat(inc, B, dt) {
  if (!B.st.decon) return;
  const D = tacDcn(B),
    m = B.st.mdecon;
  let dcM = 1;
  for (const u of onScene(inc)) if (u.st === 'work' && u.vstats && u.vstats.deconMult > dcM) dcM = u.vstats.deconMult;
  // 紅色優先除污；每人約 6 秒（大量除污 3 秒、同時 3 人），污染越重越久
  const ps = B.pts
    .filter((p) => p.cont > 0)
    .sort((a, b) => TAC_SEVP[a.sev] - TAC_SEVP[b.sev])
    .slice(0, m ? 3 : 1);
  for (const p of ps) {
    p.dcT = (p.dcT || 0) + dt * dcM;
    if (p.dcT >= (m ? 3 : D.mode === 'dry' ? 5 : 6) * (0.6 + 0.4 * p.cont)) {
      p.cont = 0;
      p.dcT = 0;
      if (!B.dkpW || S.t - B.dkpW > 20) {
        B.dkpW = S.t;
        radio(inc, '除污站', '受污染傷患除污完成，交救護組後送。');
      }
    }
  }
}
// ===== 下風處民眾 =====
// 洩漏中、化學品飄出（室外場區或開著的窗）時，下風處民眾持續暴露；疏散（要警方協助，約 60 秒完成）或就地避難（關窗、關空調）可降低暴露
function tacDwStep(inc, B, dt) {
  if (!tacCbOn(B)) return;
  const D = B.dwn || (B.dwn = { exp: 0, mode: '', t: 0, r: 0 });
  let r = 0;
  for (const x of B.cells) if ((B.out || x.v) && (x.cz || 0) > r) r = x.cz;
  r *= B.chem.lv >= 3 ? 1 : B.chem.lv >= 2 ? 0.6 : 0.3;
  if (!(B.leak && B.leak.on)) r *= 0.4;
  if (B.chem.util && B.chem.h2s) r = 0; // 人孔、水肥坑裡的硫化氫積在底下，不會飄到附近住家
  D.r = r;
  // 化學品飄向下風處：自動轉報 110 協助疏散與交通管制（不論玩家或 AI 指揮）
  if (r > 0.06 && inc.pol === POL_ST.none && !D.polAsk) {
    D.polAsk = 1;
    callPol(inc);
    radio(inc, '指揮官', '化學品往下風處飄散，已轉報 110 協助下風處民眾疏散與交通管制。');
  }
  // 警方到場後，原本就地避難的下風處民眾改為疏散
  if (D.mode === 'shelter' && inc.pol === POL_ST.here && r > 0.05) {
    D.mode = '';
    tacDwSet(inc, B, 'evac');
  }
  if (D.mode === 'evac0' && S.t >= D.t) {
    D.mode = 'evac';
    radio(inc, '110', '下風處民眾疏散完成。');
    tacEvt(inc, B, 'milestone', '下風處民眾疏散完成');
  }
  if (r > 0.12 && !D.mode) tacDecDw(inc, B);
  D.exp += dt * r * (D.mode === 'evac' ? 0.05 : D.mode === 'shelter' ? 0.35 : 1);
  for (const [th, n] of [
    [25, 1],
    [55, 2],
  ]) {
    // 瓦斯外洩怕的是爆炸，疏散照做，但不會有人咳嗽、需要除污
    if (D.exp >= th && !(D.hit >= th) && !B.chem.util) {
      D.hit = th;
      for (let i = 0; i < n; i++)
        B.pts.push({
          id: (B.pid = (B.pid || 0) + 1),
          sev: i === 0 && th > 30 ? 'yellow' : 'green',
          hp: 0.9,
          t: S.t,
          cont: 1,
        });
      radio(inc, '受理', '下風處民眾 ' + n + ' 名出現咳嗽、眼睛刺痛，自行到傷患集結處（需除污）。');
      tacEvt(inc, B, 'warn', '下風處民眾 ' + n + ' 名受化學品影響');
    }
  }
}
function tacDwSet(inc, B, mode) {
  const D = B.dwn || (B.dwn = { exp: 0, mode: '', t: 0, r: 0 });
  if (mode === 'evac') {
    if (D.mode === 'evac' || D.mode === 'evac0') return;
    D.mode = 'evac0';
    D.t = S.t + (inc.pol === POL_ST.here ? 60 : 120);
    radio(
      inc,
      '指揮官',
      '下風處民眾開始疏散' + (inc.pol === POL_ST.here ? '，請警方協助管制。' : '（警方未到場，進度較慢）。'),
    );
  } else {
    D.mode = 'shelter';
    radio(inc, '指揮官', '廣播下風處民眾就地避難：關閉門窗與空調，待在室內。');
  }
}
/** 還在排隊、沒輪到沖洗的小組數 @param {any} B */
const tacDcnWait = (B) =>
  Math.max(0, B.sq.filter((/** @type {any} */ q) => q.task === 'decon' && !q.down).length - (B.st.mdecon ? 3 : 1));
/** 等除污時的「下一步」：說出排隊幾組，隊伍長就提醒開大量除污 @param {any} B */
function tacHowDecon(B) {
  const w = tacDcnWait(B);
  if (!w) return '到除污站沖洗乾淨才能送醫、再出勤';
  return (
    '除污站前面還有 ' +
    w +
    ' 組在排隊' +
    (B.st.mdecon ? '，輪流沖洗中' : '，一次只能洗一組：開設「大量除污」可以同時洗三組')
  );
}
