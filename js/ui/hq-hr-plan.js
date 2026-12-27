// 局本部 · 人事室：勤休方案四選一、隊員健康／超勤狀況／本俸三個參數
'use strict';

/** 一條 0～100 的參數長條 @param {string} n @param {number} v @param {string} unit @param {string} why @param {number} [t] 目標值 */
function hrBarHTML(n, v, unit, why, t) {
  const x = Math.round(v),
    col = x >= 60 ? 'var(--grn)' : x >= 45 ? 'var(--amb)' : 'var(--red)';
  return (
    '<div class="ems-skill"><div class="ems-skill-hd"><b style="color:' +
    col +
    '">' +
    n +
    ' <span class="mono">' +
    x +
    unit +
    '</span></b><span class="sub">' +
    why +
    '</span></div><div class="ems-skill-bar"><i style="width:' +
    x +
    '%;background:' +
    col +
    '"></i>' +
    (t != null ? '<s style="left:' + Math.round(t) + '%"></s>' : '') +
    '</div></div>'
  );
}
/** 組成說明：只列四捨五入後不是 0 的項目 @param {Array<[string, number]>} L */
const hrPartsText = (L) =>
  L.filter((x) => Math.round(x[1]))
    .map((x) => x[0] + ' ' + (x[1] > 0 ? '+' : '') + Math.round(x[1]))
    .join(' · ');

/** 三個參數：健康與超勤由系統計算，本俸由玩家調整 */
function hrParamHTML() {
  const H = hrEnsure(),
    M = hrHealthTarget(),
    P = M.parts,
    t = Math.round(M.t),
    hp = Math.round(hrHealth()),
    pct = hrOtPct(),
    wait = hrPayWait();
  let h =
    '<div class="shopg">隊員健康、超勤與本俸</div>' +
    hrBarHTML(
      '隊員健康',
      hp,
      '',
      (t > hp ? '↗' : t < hp ? '↘' : '→') +
        ' 目標 <span class="mono">' +
        t +
        '</span>（' +
        hrPartsText([
          ['工時', P.wk],
          ['搶救負荷', P.load],
          ['缺員', P.short],
          ['停休', P.stop],
          ['健康措施', P.care],
          ['搬運設備', P.lift],
        ]) +
        '）',
      t,
    ) +
    '<div class="sub">60 為中線：高於 60 士氣加分；低於 60，受傷、車禍、請假和過勞猝發疾病會變多。較好的消防衣、消防鞋與肺力閥只減輕搶救負荷' +
    (hrGearCut() ? '（目前 −' + Math.round(hrGearCut() * 100) + '%）' : '') +
    '，抵不掉長工時。</div>' +
    hrLiftHTML() +
    hrBarHTML(
      '超勤狀況',
      pct,
      '%',
      '每週領到 ' +
        Math.round(hrPaidOtWk()) +
        ' 小時（領滿為 ' +
        HR_OT_WANT +
        '）' +
        (pct >= 100
          ? ''
          : H.ot !== 'full'
            ? ' · 上了班卻沒領到，全體不滿'
            : HR_OT_WANT - hrPaidOtWk() - H.pay > HR_SENIOR_OK
              ? ' · 資深隊員也領不滿'
              : ' · 資淺隊員可能領不滿'),
    );
  h += '<div class="shopg">本俸</div><div class="buy hqbuy ems-train">';
  for (const v of HR_PAY) {
    const on = H.pay === v,
      off = !on && wait > 0;
    h +=
      '<button data-hrpol="pay:' +
      v +
      '"' +
      (on ? ' class="on"' : '') +
      (off ? ' disabled' : '') +
      '><b>' +
      (v ? '+' + v + '%' : '維持') +
      '</b><br><span class="sub">' +
      (v ? '每日 ' + fmtMoney(Math.round(hrPayCost(v))) : '不另支出') +
      '</span></button>';
  }
  return (
    h +
    '</div><div class="sub">調高本俸可以補回少領的超勤。調上去容易，調下來會被當成減薪（士氣 −' +
    HR_PAY_CUT_MOR +
    '）。每 ' +
    HR_PAY_CD +
    ' 天可調一次' +
    (wait ? '，還要 ' + wait + ' 天' : '') +
    '。</div>'
  );
}

/** 方案按鈕上的門檻或補員說明 @param {string} k */
function hrPlanNote(k) {
  const n = hrStaffN(),
    need = hrPlanNeed(k);
  if (n < need)
    return (
      '<span style="color:var(--amb)">現員 ' +
      n +
      '／需要 ' +
      need +
      '</span>' +
      (k === 'off2'
        ? '。人員編制不足：現在實施，在隊人力會少三分之一，車開不出去。請先提高編制並補足現員'
        : '。缺員時再減班，在隊人力會疊加減少，請先補足現員')
    );
  if (k !== 'less') return '';
  const full = Math.ceil((hrSeatNeed() * HR_PLAN.p20.r) / HR_PLAN.less.r);
  return n < full ? '現員 ' + n + '，補到 ' + full + ' 人，在隊人力可維持原樣' : '';
}

/** 勤休方案四選一與全局增員提案 */
function hrPlanHTML() {
  const H = hrEnsure();
  let h = '<div class="shopg">勤休方案（勤務／休息）</div><div class="buy hqbuy ems-train">';
  for (const k in HR_PLAN) {
    const P = HR_PLAN[k],
      on = H.plan === k,
      r = hrSimulate('plan', k),
      note = hrPlanNote(k);
    h +=
      '<button data-hrpol="plan:' +
      k +
      '"' +
      (on ? ' class="on"' : hrPlanOk(k) ? '' : ' disabled') +
      '><b>' +
      hrEsc(P.n) +
      '</b> <span class="sub">週 ' +
      Math.round(r.wk) +
      'h · 超勤 ' +
      r.pct +
      '% · 每日 ' +
      fmtMoney(r.cost) +
      ' · 議會 ' +
      (r.face >= 0 ? '+' : '') +
      r.face.toFixed(1) +
      '</span><br><span class="sub">' +
      hrEsc(P.d) +
      '</span>' +
      (note ? '<br><span class="sub">' + note + '</span>' : '') +
      '</button>';
  }
  h += '</div>';
  if (H.planLow)
    h +=
      '<div class="sub" style="color:var(--red)">現員低於勤一休二所需的九成，' +
      Math.max(0, H.planLow + HR_PLAN_GRACE - S.day) +
      ' 天內沒補上會改回勤一休一。</div>';
  const need = hrPlanNeed('off2');
  return (
    h +
    '<div class="buy hqbuy ems-train"><button data-hrplan="wide:' +
    (H.wide ? 0 : 1) +
    '"' +
    (H.wide ? ' class="on"' : '') +
    '><b>' +
    (H.wide ? '全局增員提案中（按此取消）' : '全局編制提高到 1.5 倍') +
    '</b><br><span class="sub">為勤一休二準備 ' +
    need +
    ' 人，不必逐隊調整。仍照規則每 ' +
    HR_COUNCIL_DAYS +
    ' 天送議會審議、每天招募有上限；補足後每日增員負擔約 ' +
    fmtMoney(Math.round(Math.max(0, need - H.base) * HR_STAFF_DAY)) +
    '</span></button></div>'
  );
}
