// 人事室 · 離職與跨縣市調動：士氣決定人員流向，也決定調入人員的素質
// - 士氣低：離職、請調其他縣市多於調入（出 > 入），而且走的是有能力的人；肯調來的人素質偏低
// - 士氣高：其他縣市高分人員爭取調入（入 > 出），調入素質高，部分是 EMT-P
// - 全市人員素質（0～100）影響現場作業效率
// 本模組不呼叫 rng()：以確定性比例與小數累積計算，維持固定種子可重現
'use strict';

const HR_XF_EQ = 60; // 士氣在此值時調出與調入大致平衡
const HR_XF_BASE = 0.0003; // 每人每日基本流動率（退休、家庭因素請調）
const HR_XF_K = 0.0003; // 士氣每偏離 1 點增加的流動率
const HR_Q0 = 60; // 開局全市人員素質
const HR_Q_GRAD = 50; // 新進結訓人員素質
const HR_XF_TP_MOR = 70; // 士氣達此值，調入人員中約一成五是 EMT-P
const HR_XF_TP_SHARE = 0.15;
const HR_XF_TP_SKILL = 80; // 高分調入 EMT-P 的能力值

/** 確保調動狀態（舊存檔補預設） */
function hrXfEnsure(H) {
  if (!(H.q >= 0)) H.q = HR_Q0;
  if (!(H.attrAcc >= 0)) H.attrAcc = 0;
  if (!(H.xinAcc >= 0)) H.xinAcc = 0;
  if (!(H.tpOutAcc >= 0)) H.tpOutAcc = 0;
  if (!(H.tpInAcc >= 0)) H.tpInAcc = 0;
  return H;
}

/** 每人每日調出（含離職）率與調入意願率 */
function hrXfRates(m) {
  return {
    out: HR_XF_BASE + Math.max(0, HR_XF_EQ - m) * HR_XF_K,
    in: HR_XF_BASE + Math.max(0, m - HR_XF_EQ) * HR_XF_K,
  };
}

/** 調入人員素質：士氣 80 約 80 分、40 約 40 分 */
function hrXfInQ(m) {
  return Math.max(35, Math.min(90, m));
}

/** 調出人員素質：士氣低時是有能力的人先走；士氣高時走的多是退休或不適任者 */
function hrXfOutQ(H, m) {
  return m < HR_XF_EQ ? H.q + (HR_XF_EQ - m) * 0.5 : H.q - 5;
}

/** 依加減人數更新全市素質（加權平均） */
function hrQMix(H, staff, n, q) {
  const tot = staff + n;
  if (tot <= 0) return;
  H.q = Math.max(20, Math.min(95, (H.q * staff + q * n) / tot));
}

/** 調出：從編制最滿的分隊走人；EMT-P 依佔比一起流失 */
function hrXfOut(H, T, m) {
  H.attrAcc += T.staff * hrXfRates(m).out;
  let n = 0,
    tp = 0;
  const qOut = hrXfOutQ(H, m);
  while (H.attrAcc >= 1) {
    let bi = -1,
      br = -1;
    for (let si = 0; si < S.nst; si++) {
      const s = H.st[si];
      if (!s || s.staff <= 2) continue;
      const r = s.staff / Math.max(1, s.auth);
      if (r > br) {
        br = r;
        bi = si;
      }
    }
    if (bi < 0) break;
    const s = H.st[bi];
    hrQMix(H, T.staff - n, -1, qOut);
    s.staff--;
    H.attrAcc -= 1;
    n++;
    // EMT-P 依全市佔比累積流失
    const tpTot = S.tp ? S.tp.reduce((a, b) => a + (b || 0), 0) : 0;
    H.tpOutAcc += tpTot / Math.max(1, T.staff);
    if (H.tpOutAcc >= 1 && tpTot > 0) {
      H.tpOutAcc -= 1;
      const ti = S.tp[bi] > 0 ? bi : S.tp.findIndex((v) => v > 0);
      if (ti >= 0) {
        S.tp[ti]--;
        tp++;
      }
    }
    if (S.tp && S.tp[bi] > s.staff) S.tp[bi] = s.staff;
  }
  return { n, tp };
}

/** 調入：補缺額最大的分隊（扣掉結訓中的人）；高士氣時部分為 EMT-P */
function hrXfIn(H, T, m, base) {
  let vac = 0;
  const gap = [];
  for (let si = 0; si < S.nst; si++) {
    const s = H.st[si];
    if (!s) continue;
    let inPipe = 0;
    for (const p of H.pipe) if (p.si === si) inPipe += p.n;
    const g = s.auth - s.staff - inPipe;
    gap[si] = g;
    if (g > 0) vac += g;
  }
  H.xinAcc = Math.min(H.xinAcc + T.staff * hrXfRates(m).in, vac);
  let n = 0,
    tp = 0;
  const qIn = hrXfInQ(m);
  while (H.xinAcc >= 1) {
    let bi = -1,
      bg = 0;
    for (let si = 0; si < S.nst; si++) {
      const s = H.st[si];
      if (!s || !(gap[si] > 0)) continue;
      const r = gap[si] / Math.max(1, s.auth);
      if (r > bg) {
        bg = r;
        bi = si;
      }
    }
    if (bi < 0) break;
    const s = H.st[bi];
    hrQMix(H, base + n, 1, qIn);
    s.staff++;
    gap[bi]--;
    H.xinAcc -= 1;
    n++;
    if (m >= HR_XF_TP_MOR && S.tp) {
      H.tpInAcc += HR_XF_TP_SHARE;
      if (H.tpInAcc >= 1 && (S.tp[bi] || 0) < s.staff) {
        H.tpInAcc -= 1;
        S.tp[bi] = (S.tp[bi] || 0) + 1;
        if (typeof emsSkillOnHire === 'function') emsSkillOnHire(HR_XF_TP_SKILL);
        tp++;
      }
    }
  }
  return { n, tp, q: qIn };
}

/** 每日：離職與跨縣市調動（在招募之前，先由調入補缺） */
function hrXferDaily(H, T) {
  hrXfEnsure(H);
  const m = H.morale;
  const o = hrXfOut(H, T, m);
  const i = hrXfIn(H, T, m, T.staff - o.n);
  if (o.n > i.n && m < 45 && o.n >= 2)
    msg =
      '士氣低落：本日 ' +
      o.n +
      ' 人離職或請調其他縣市' +
      (o.tp ? '（含 EMT-P ' + o.tp + ' 人）' : '') +
      '，調入僅 ' +
      i.n +
      ' 人';
  return { out: o.n, outTp: o.tp, in: i.n, inTp: i.tp, inQ: i.q };
}

/** 結訓新進人員併入素質 */
function hrQGrads(H, staffBefore, n) {
  if (n > 0) hrQMix(hrXfEnsure(H), staffBefore, n, HR_Q_GRAD);
}

/** 人員素質對作業效率的影響（素質每點 ±0.2%） */
function hrQMult() {
  const H = S.hr;
  return H && H.q >= 0 ? 1 + (H.q - HR_Q0) * 0.002 : 1;
}
