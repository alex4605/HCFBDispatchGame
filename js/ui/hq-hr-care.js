// 局本部 · 人事室：健康措施開關
'use strict';

/** 措施目前的狀況 @param {string} k */
function hrCareState(k) {
  const H = hrEnsure();
  if (k === 'chk' && hrChkOk())
    return (
      '本年度已完成，效果到第 ' +
      (H.chkDay + TERM_YR - 1) +
      ' 天' +
      (S.day < (H.sickTo || 0) ? '；' + H.sickN + ' 人暫停外勤' : '')
    );
  if (k === 'anon' && H.anonLog.length)
    return (
      '近 7 天使用 ' +
      H.anonLog.slice(-7).reduce((/** @type {number} */ a, /** @type {number} */ b) => a + b, 0) +
      ' 人次'
    );
  if (k === 'wash' && H.washFree > 0) return '捐贈的備用衣還可抵 ' + H.washFree + ' 天費用';
  if (k === 'rest' && H.restDay >= S.day) return H.restDay === S.day ? '今天有人休恢復假' : '明天排恢復假';
  return '';
}

/** 健康措施一區 */
function hrCareHTML() {
  const H = hrEnsure(),
    left = hrExhLeft().length,
    btn = (
      /** @type {string} */ k,
      /** @type {boolean} */ on,
      /** @type {string} */ n,
      /** @type {string} */ c,
      /** @type {string} */ d,
      dis = false,
    ) =>
      '<button data-hrcare="' +
      k +
      '"' +
      (on ? ' class="on"' : '') +
      (dis ? ' disabled' : '') +
      '><b>' +
      n +
      '</b> <span class="sub">' +
      c +
      '</span><br><span class="sub">' +
      d +
      '</span></button>';
  let h =
    '<div class="shopg">健康措施 <span class="sub">（可各自開關；目前每日 ' +
    fmtMoney(hrCareCost()) +
    '）</span></div><div class="buy hqbuy ems-train">';
  for (const k in HR_CARE) {
    const st = hrCareState(k);
    h += btn(k, !!H.care[k], HR_CARE[k].n, HR_CARE[k].cost(), HR_CARE[k].d + (st ? '<br>' + st : ''));
  }
  h += btn(
    'exh',
    !left,
    '車庫廢氣排除',
    left ? '每分隊 ' + fmtMoney(HR_EXH_COST) + '，還有 ' + left + ' 隊' : '全部完工',
    '柴油廢氣直接抽到屋外，隊員健康最多 +2，依完成的分隊比例計算；分隊車庫看得到排氣管',
    !left,
  );
  return (
    h +
    '</div><div class="sub" style="margin:4px 0 8px">開辦三項以上，議會觀感 +1。經費不足時，每日付費的措施會先暫停。匿名諮商和下面的心理支持方案分開：心理支持由局裡安排，匿名諮商由隊員自己去。</div>'
  );
}
