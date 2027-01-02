// 分隊編制調整：玩家可逐分隊設定目標編制（S.hr.st[si].tgt）
// - 下修：核定編制馬上減少，空出的員額留在局內機動員額（S.hr.pool），多出來的現員調往有缺的分隊
// - 上修：先用局內機動員額；不夠的部分是「缺編」，要等議會員額審議核增（hrWant 會改看目標編制）
// - 核定員額補實靠會計人事室的招募與消防學校結訓分發，所以調整後會先缺人一段時間
'use strict';
const HR_EST_MIN = 4; // 每分隊最少編制（至少開得動一台車）

/** 分隊滿編人數 @param {number} seats 車輛滿編座位數 @param {number} def 預設需求 */
const hrEstMax = (seats, def) => Math.max(def, Math.ceil(seats * HR_AUTH_K));

/** 分隊預設需求 @param {number} si @param {number} seats 車輛滿編座位數 */
const hrEstDef = (si, seats) => (hrPortSi(si) ? 0 : Math.max(6, Math.ceil(seats * HR_AUTH_K * hrAuthFrac(si))));

/** 分隊編制現況：目標、預設需求、核定、現員、受訓中、上限 */
function hrEstGet(si) {
  const H = hrEnsure();
  const s = H.st[si] || { auth: 0, staff: 0 };
  let pipe = 0;
  for (const p of H.pipe) if (p.si === si) pipe += p.n;
  const seats = hrStationSeats(si);
  const def = hrEstDef(si, seats);
  return {
    tgt: s.tgt != null ? s.tgt : def,
    set: s.tgt != null,
    def,
    auth: s.auth,
    staff: s.staff,
    pipe,
    max: hrEstMax(seats, def),
    pool: H.pool || 0,
  };
}

/** 調整分隊目標編制：d 為增減人數；d === 0 表示恢復預設。回傳說明文字 */
function hrEstSet(si, d) {
  const H = hrEnsure();
  const s = H.st[si];
  if (!s || hrPortSi(si)) return '';
  const E = hrEstGet(si);
  if (!d) delete s.tgt;
  else s.tgt = Math.max(HR_EST_MIN, Math.min(E.max, E.tgt + d));
  const tgt = s.tgt != null ? s.tgt : E.def;
  let note = '';
  if (tgt < s.auth) {
    // 下修：員額回收到局內機動員額，多的人調去有缺的分隊
    const free = s.auth - tgt;
    s.auth = tgt;
    H.pool = (H.pool || 0) + free;
    const moved = hrEstShift(si);
    note = '核定編制減 ' + free + ' 人（併入局內機動員額）' + (moved ? '，' + moved + ' 人調往缺人的分隊' : '');
  } else if (tgt > s.auth) {
    const use = Math.min(H.pool || 0, tgt - s.auth);
    s.auth += use;
    H.pool = (H.pool || 0) - use;
    const gap = tgt - s.auth;
    note =
      (use ? '動用局內機動員額 ' + use + ' 人' : '') +
      (gap
        ? (use ? '；' : '') + '尚缺員額 ' + gap + ' 人，須送議會員額審議（' + hrCouncilIn() + ' 天後）'
        : '，由會計人事室招募補實');
  }
  hrDirty();
  return note;
}

/** 超編的現員調往缺人最多的分隊（不跨港務等特殊分隊）；回傳調動人數 */
function hrEstShift(si) {
  const H = hrEnsure();
  const s = H.st[si];
  let moved = 0;
  while (s.staff > s.auth) {
    let bi = -1,
      bv = 0;
    for (let j = 0; j < S.nst; j++) {
      const t = H.st[j];
      if (!t || j === si || hrPortSi(j)) continue;
      let pipe = 0;
      for (const p of H.pipe) if (p.si === j) pipe += p.n;
      const v = t.auth - t.staff - pipe;
      if (v > bv) {
        bv = v;
        bi = j;
      }
    }
    if (bi < 0) break;
    s.staff--;
    H.st[bi].staff++;
    moved++;
  }
  return moved;
}
