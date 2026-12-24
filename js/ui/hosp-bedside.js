// 急診俯視圖的巡床：每一排病床有一位醫師或護理師，走到床尾停下來問診、發藥、衛教、聊天，再走去下一床；第三排是帶實習醫師的主治
// 純畫面：停在哪一床由時間與雜湊決定，不寫狀態、不用亂數
'use strict';

const HOSP_BED_STOP = 38, // 每一床停多久（秒，含走過去）
  HOSP_BED_WALK = 1.4; // 走路的速度（公尺／秒）
/** 各排是誰在巡 */
const HOSP_BED_WHO = ['doc', 'nurse', 'teach', 'nurse', 'doc'];

/** 這一排巡床的人現在在哪、對著哪一床 @param {any} Q @param {number} r 第幾排 @param {number} hi @param {number} t */
function hospRoundAt(Q, r, hi, t) {
  const row = Q.rows[r],
    beds = Q.beds.filter((/** @type {any} */ b) => b.y === row.y),
    u = t / HOSP_BED_STOP + hsh(r * 7 + hi, 81),
    n = Math.floor(u),
    pick = (/** @type {number} */ k) => beds[Math.floor(hsh(k * 13 + r * 5 + hi, 82) * beds.length)],
    b = pick(n),
    x0 = pick(n - 1).x + 0.75,
    x1 = b.x + 0.75,
    q = Math.min(1, ((u - n) * HOSP_BED_STOP * HOSP_BED_WALK) / Math.max(1, Math.abs(x1 - x0))),
    mv = q < 1 && Math.abs(x1 - x0) > 0.1;
  return {
    b,
    mv,
    x: x0 + (x1 - x0) * gateEase(q),
    y: row.ay + (row.up ? -0.65 : 0.65),
    a: mv ? (x1 > x0 ? 0 : Math.PI) : row.up ? -Math.PI / 2 : Math.PI / 2,
  };
}

/** 畫出各排巡床的人，並登記床邊的對話 @param {any} G @param {any} Q @param {Map<any, { c: number } | false>} occ @param {number} hi @param {number} t @param {HospSay} say */
function hospvRounds(G, Q, occ, hi, t, say) {
  Q.rows.forEach((/** @type {any} */ _, /** @type {number} */ r) => {
    const v = hospRoundAt(Q, r, hi, t),
      who = HOSP_BED_WHO[r % HOSP_BED_WHO.length],
      step = v.mv ? hospStep(t, r) : 0,
      rm = 'bed' + r,
      at = [v.x, v.y];
    G.staff(v.x, v.y, v.a, who === 'nurse' ? 'nurse' : 'doc', r + hi, { clip: 1, step });
    say(at, 'aide', '', 'stu');
    const cx = v.x + (v.x > 18 ? -1.1 : 1.1);
    if (who === 'teach') G.staff(cx, v.y, v.a, 'scrub', r + hi + 4, { clip: 1, step });
    if (v.mv) return;
    if (who === 'teach') {
      say(at, 'teach', 'clerk', rm);
      say([cx, v.y], 'clerk', 'teach', rm);
    }
    if (!occ.get(v.b)) {
      if (who === 'nurse') say(at, 'tidy');
      return;
    }
    // 精神專科另有一套話題
    const s = who === 'nurse' ? 'bNurse' : 'bDoc',
      p = s === 'bNurse' ? 'ptNurse' : 'ptDoc',
      k = Q.psy ? 'Psy' : '';
    say(at, s + k, p + k, rm);
    say([v.b.x + 0.75, v.b.y + v.b.h / 2], p + k, s + k, rm);
  });
}

/** 留觀床旁家屬坐的位置；沒有家屬回傳 null @param {any} b */
const hospKinAt = (b) =>
  b.z > 1 && hsh(Math.floor(b.x * 5 + b.y * 3), 61) < 0.3 ? [b.x + b.w + 0.25, b.up ? b.y + 1.85 : b.y + 0.5] : null;

/** 陪病家屬與病人、急救室裡的團隊 @param {any} Q @param {Map<any, { c: number } | false>} occ @param {HospSay} say @param {HospStyle} st */
function hospBedSay(Q, occ, say, st) {
  Q.beds.forEach((/** @type {any} */ b, /** @type {number} */ i) => {
    const k = occ.get(b) && hospKinAt(b);
    if (!k) return;
    const m = hospMedicBy(st, hospBedWho(b, occ.get(b)));
    say(k, m ? 'milMed' : 'kin', m ? 'milPt' : 'kp', 'kin' + i);
    say([b.x + 0.75, b.y + b.h / 2], m ? 'milPt' : 'kp', m ? 'milMed' : 'kin', 'kin' + i);
  });
  if (Q.psy) return;
  Q.resus.forEach((/** @type {any} */ b, /** @type {number} */ i) => {
    if (!occ.get(b)) return;
    say([b.x + 2.3, Q.yB + 3.3], 'resDoc', 'resNurse', 'res' + i);
    say([b.x - 0.5, Q.yB + 2.8], 'resNurse', 'resDoc', 'res' + i);
    say([b.x + 2.3, Q.yB + 3.3], 'aide', '', 'stu');
  });
}
