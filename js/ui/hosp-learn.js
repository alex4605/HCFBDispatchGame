// 醫院裡的學員與門口警衛：護理實習生、剛來的醫師、EMT-P 與 EMT-2 實習生（右欄急診俯視圖）
// 誰在哪天出現由日期與醫院換算，不用亂數
'use strict';

/**
 * 今天這間醫院有哪些學員。EMT-P 實習生只在重度級醫院、而且訓練中心有 EMT-P 班在訓時出現
 * @param {number} hi @param {any} E @returns {{ sn: number, fresh: number, emtp: number, emt2: number }}
 */
function hospLearners(hi, E) {
  const d = S.day || 1,
    h = (/** @type {number} */ k) => hsh(d * 17 + hi * 5, k),
    pipe = S.hr && S.hr.tpPipe ? S.hr.tpPipe.length : 0,
    psy = E.tier === 'psych';
  return {
    sn: h(71) < 0.35 ? 1 + (h(72) < 0.5 ? 1 : 0) : 0,
    fresh: h(73) < 0.4 ? 1 : 0,
    emtp: E.tier === 'heavy' ? Math.min(3, pipe) : 0,
    emt2: !psy && h(74) < 0.06 ? 1 : 0,
  };
}

/** 學員名單的文字說明；沒有就回傳空字串 @param {number} hi @param {any} E */
function hospLearnText(hi, E) {
  const L = hospLearners(hi, E);
  return [L.sn && '護理實習生 ' + L.sn + ' 位', L.fresh && '新進醫師 1 位', L.emtp && 'EMT-P 實習生 ' + L.emtp + ' 位', L.emt2 && 'EMT-2 實習生 1 位'].filter(Boolean).join('、'); // prettier-ignore
}

/** 畫出學員 @param {any} G @param {any} P @param {any} E @param {number} hi @param {number} t @param {HospSay} say */
function hospLearnDraw(G, P, E, hi, t, say) {
  const { Q } = P,
    n = hospLearners(hi, E),
    r0 = Q.rows[0],
    r1 = Q.rows[1];
  // 在兩點之間走走停停
  const pace = (
    /** @type {number} */ x0,
    /** @type {number} */ x1,
    /** @type {number} */ y,
    /** @type {string} */ role,
    /** @type {number} */ id,
    /** @type {string} */ tag,
    /** @type {number} */ per,
    o = {},
  ) => {
    const q = (t / per + id * 0.37) % 2,
      f = gateEase(Math.max(0, Math.min(1, (Math.abs(q - 1) - 0.2) / 0.6))),
      mv = f > 0.02 && f < 0.98,
      x = x0 + (x1 - x0) * f;
    G.staff(x, y, mv ? (q > 1 === x1 > x0 ? 0 : Math.PI) : Math.PI / 2, role, id, {
      ...o,
      step: mv ? hospStep(t, id) : 0,
    });
    say([x, y], tag, 'aide', 'stu');
  };
  for (let i = 0; i < n.sn; i++) pace(Q.st.x + 1.5 + i * 1.2, 4 + i * 13, r0.ay - 0.4, 'sn', hi + i, 'sn', 9 + i * 2, { clip: 1 }); // prettier-ignore
  if (n.fresh) {
    // 新醫師：站在走道中間，左看右看找不到床
    const x = 6 + (hi % 3) * 4;
    G.staff(x, r1.ay + 0.4, Math.PI / 2 + Math.sin(t * 0.9) * 1.3, 'doc', hi + 9, { clip: 1 });
    say([x, r1.ay + 0.4], 'fresh', 'aide', 'stu');
  }
  const spot = [[Q.desk.x + 2.9, Q.desk.y + 1.2], [Q.resus[0].x - 0.5, Q.yB + Q.rh - 0.6]]; // prettier-ignore
  for (let i = 0; i < n.emtp; i++) {
    if (i === 2) pace(5, 12, r0.ay + 0.4, 'emt', 7, 'emtp', 12, { clip: 1 });
    else {
      G.staff(spot[i][0], spot[i][1], i ? -0.6 : Math.PI, 'emt', i + 5, { clip: i ? 0 : 1 });
      say(spot[i], 'emtp', 'aide', 'stu');
    }
  }
  if (n.emt2) {
    const at = n.emtp ? [Q.st.x + 5, r0.ay - 0.3] : spot[0];
    G.staff(at[0], at[1], Math.PI, 'emt', 8, { clip: 1 });
    say(at, 'emt2', 'aide', 'stu');
  }
}

/** 急診門口的警衛與小崗亭 @param {any} G @param {any} L @param {number} t @param {HospSay} say */
function hospGuardOut(G, L, t, say) {
  const x = L.door - (3 + Math.max(0, Math.sin(t * 0.25)) * 0.5),
    y = HOSPV_TOP - 0.95;
  G.R(L.door - 5.6, y - 0.42, 1.2, 0.95, '#475569');
  G.R(L.door - 5.5, y - 0.32, 1, 0.5, '#7dd3fc');
  G.staff(x, y, Math.sin(t * 0.4) * 0.9 - Math.PI / 2, 'guard', 3, {});
  say([x, y], 'gate');
}
