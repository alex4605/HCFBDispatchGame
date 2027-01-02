// 客機遭劫持（Squawk 7500）：現場由警方指揮，攻堅只由維安特勤隊（前門）與陸戰隊特勤隊（後門）執行，
// 霹靂小組跟在後面接應旅客，一般員警只守外圍、不進機身。消防局的工作是外圍待命、準備接傷患、起火時滅火。
// 狀態 B.hj：ph 0 談判、1 攻堅、2 已控制；prep 四件準備；畫面在 tac-hijack-draw.js
'use strict';

Object.assign(TACK, {
  hijack: { f: [1, 1], lay: 'yard', yard: 'ramp', k: [3, 3], b: 0, out: 1, nofire: 1, sc: 'hijack' },
});

const HJ_PH = { talk: 0, raid: 1, safe: 2 };
/** 秒數：攻堅前最多多等消防就位多久、攻堅、檢查可疑物品、抬出一位傷者 */
const HJ_T = { wait: 30, raid: 12, eod: 18, carry: 5 };
/** 談判期間消防局要準備的事：n 按鈕、t 秒數、why 為什麼、tip 提示、say 下令、who/end 完成時 */
const HJ_PREP = {
  back: {
    n: '關燈退到車後',
    t: 5,
    why: '歹徒從窗戶看到警示燈和人走動，會以為要攻堅',
    tip: '約 5 秒；不做，歹徒比較不肯放人',
    say: '所有車輛關警示燈，人員退到車輛後面，不要走到飛機旁邊。',
    who: '現場',
    end: '警示燈都關了，人員都在車輛後面。',
  },
  ccp: {
    n: '設傷患集結點',
    t: 8,
    why: '攻堅一開始，傷患會一次出來好幾位',
    tip: '約 8 秒；沒先設好，傷者送出來沒有人接，傷勢會變重',
    say: '在車輛後面開設傷患集結點，擔架和止血器材先拿下來。',
    who: '救護組',
    end: '傷患集結點開好了，特勤隊把人送到這裡就由我們接手。',
  },
  line: {
    n: '泡沫水線待命',
    t: 7,
    why: '機上有燃油，攻堅時可能起火',
    tip: '約 7 秒；先備好，起火時火勢小很多',
    say: '泡沫車和水線先部署好，沒有命令不要靠近機身。',
    who: '現場',
    end: '泡沫和水線都備便，可以馬上出水。',
  },
  steps: {
    n: '備妥接駁梯',
    t: 10,
    why: '控制之後旅客要能馬上離開',
    tip: '約 10 秒；沒準備就只能用滑梯，會有人扭傷',
    say: '請地勤把接駁梯和巴士開到外圍等，控制之後馬上靠上去。',
    who: '地勤',
    end: '接駁梯和巴士都在外圍等了。',
  },
};
const HJ_KEYS = /** @type {('back' | 'ccp' | 'line' | 'steps')[]} */ (Object.keys(HJ_PREP));
/** 準備好了沒 @param {any} H @param {string} k */
const hjOk = (H, k) => H.prep[k] >= HJ_PREP[/** @type {'back'} */ (k)].t;
/** 遭劫持的客機還沒控制、已經下令關燈：現場的車不亮警示燈 @param {any} u */
function hjDark(u) {
  const inc = u.st === 'work' && S.inc.find((i) => i.id === u.inc),
    H = inc && inc.tac && inc.tac.hj;
  return !!H && H.ph !== HJ_PH.safe && hjOk(H, 'back');
}
/** @param {any} B */
const hjFuse = (B) => B.L.N.filter((/** @type {any} */ n) => n.kind === 'fuse');

/** @param {any} inc @param {any} B */
function tacHijackInit(inc, B) {
  tacRampSides(B, '草坪');
  const fs = hjFuse(B),
    o = pick(fs),
    tail = B.L.N.find((/** @type {any} */ n) => n.kind === 'tail');
  B.of = 0;
  B.oc = o.c;
  B.hint = 0;
  B.hj = {
    ph: HJ_PH.talk,
    t: 0,
    w: 0,
    bad: tacRint(2, 4),
    // 約三成談判成功、歹徒自己投降
    give: rng() < 0.3,
    talk: 15,
    left: tacRint(2, 4),
    rel: 0,
    relT: 0,
    np: 6 + rng() * 8,
    mar: 16 + rng() * 14,
    saidN: 0,
    saidM: 0,
    seen: 0,
    /** @type {Record<string, number>} 沒有這個鍵是還沒下令，有就是做了幾秒 */
    prep: {},
    carry: 0,
    ct: 0,
    late: 0,
    eod: tail.c,
    et: -1,
    P: airPax(tacRint(84, 168)),
  };
  // 一般流程裡特勤隊已經控制機上，之後才打開現場圖：第一步就直接進到旅客下機
  if (inc.fl.tc) {
    for (const k of HJ_KEYS) B.hj.prep[k] = HJ_PREP[k].t;
    B.hj.late = 1;
  }
  B.sc.brief =
    '客機遭劫持：應答機 7500，機上約 ' +
    B.hj.P.n +
    ' 人，歹徒 ' +
    B.hj.bad +
    ' 名。現場由警方指揮，攻堅由維安特勤隊與陸戰隊特勤隊執行，霹靂小組支援，員警只守外圍。警方宣布控制以前，消防與救護都不能靠近飛機；先關警示燈退到車後、設好傷患集結點、備妥泡沫水線和接駁梯。';
  return true;
}
/** 側欄按鈕 @param {any} inc @param {any} B @param {string} k */
function tacHijackDo(inc, B, k) {
  const H = B.hj,
    D = Object.prototype.hasOwnProperty.call(HJ_PREP, k) ? HJ_PREP[/** @type {'back'} */ (k)] : null;
  if (!D || H.ph === HJ_PH.safe || H.prep[k] !== undefined) return;
  H.prep[k] = 0;
  radio(inc, '指揮官', D.say);
}
/** 有一批人質獲釋 @param {any} inc @param {any} B */
function tacHijackRelease(inc, B) {
  const H = B.hj,
    n = Math.min(H.P.n - 30, tacRint(4, 11));
  if (n <= 0) return;
  H.P.n -= n;
  H.P.out += n;
  H.rel += n;
  H.relT = 9;
  radio(inc, '談判組', '歹徒同意放 ' + n + ' 個人，老人跟小孩先下來，由霹靂小組帶出來。');
  tacEvt(inc, B, 'milestone', '獲釋人質 ' + n + ' 名');
  if (rng() < 0.6) {
    H.P.out--;
    H.P.hurt++;
    B.vtot++;
    tacPatient(inc, B, 0.84, '霹靂小組');
  }
}
/** 談判：沒有關燈退開時歹徒比較不肯放人 @param {any} inc @param {any} B @param {number} dt */
function tacHijackTalk(inc, B, dt) {
  const H = B.hj;
  if (!H.saidN && H.t >= H.np) {
    H.saidN = 1;
    radio(inc, '警方指揮所', '維安特勤隊到位，負責前艙門。員警守外圍，不要靠近機身。');
  }
  if (!H.saidM && H.t >= H.mar) {
    H.saidM = 1;
    radio(inc, '警方指揮所', '陸戰隊特勤隊到位，負責後艙門；霹靂小組在機身旁接應旅客。');
  }
  if (!H.seen && H.t > 14 && !hjOk(H, 'back')) {
    H.seen = 1;
    radio(inc, '談判組', '歹徒看到消防車的燈了，很激動，請你們關燈，人退到車子後面！');
    tacEvt(inc, B, 'danger', '歹徒發現消防車', 1);
  }
  if (H.left > 0) {
    if ((H.talk -= dt) > 0) return;
    H.talk = 15;
    H.left--;
    if (rng() < (hjOk(H, 'back') ? 0.65 : 0.2)) tacHijackRelease(inc, B);
    return;
  }
  // 談不下去：等兩支特勤隊到齊，也等消防救護就位，但不會一直等
  if (!H.saidN || !H.saidM) return;
  if (H.give) {
    radio(inc, '談判組', '歹徒同意投降，已經放下武器，由維安特勤隊上機帶走！');
    tacEvt(inc, B, 'milestone', '歹徒投降');
    tacHijackSafe(inc, B, false);
    return;
  }
  const ready = HJ_KEYS.every((k) => hjOk(H, k));
  H.w += dt;
  if (!ready && H.w < HJ_T.wait) {
    if (H.w - dt <= 0) radio(inc, '警方指揮所', '談判破裂，準備攻堅。請消防救護盡快就位，我們等不了太久。');
    return;
  }
  H.ph = HJ_PH.raid;
  H.t = 0;
  radio(inc, '警方指揮所', '攻堅開始！維安特勤隊走前門，陸戰隊特勤隊走後門，消防救護留在原地，等我們通知。');
  tacEvt(inc, B, 'danger', '特勤隊攻堅', 1);
}
/** 機上已控制：旅客開始離開、傷者由特勤隊抬出來，消防救護可以靠近 @param {any} inc @param {any} B @param {boolean} late 打開現場圖時早就控制了 */
function tacHijackSafe(inc, B, late) {
  const H = B.hj,
    P = H.P,
    raid = H.ph === HJ_PH.raid,
    fs = hjFuse(B);
  H.ph = HJ_PH.safe;
  H.t = 0;
  H.et = 0;
  inc.clr = 0;
  inc.fl.tc = 1;
  // 客艙要一排一排找：可能有人躲在廁所裡不敢出來
  for (const n of fs) {
    const y = tacCel(B, 0, n.c);
    y.sl = 0;
    y.srch = 0;
  }
  if (rng() < 0.5) {
    const y = tacCel(B, 0, pick(fs).c);
    y.hid++;
    y.vh = 0.7;
    B.vtot++;
    P.n--;
    P.hurt++;
  }
  const fire = raid && rng() < 0.35;
  H.carry = raid ? tacRint(2, 4) : tacRint(0, 1);
  P.n -= H.carry;
  P.hurt += H.carry;
  P.way = fire || !hjOk(H, 'steps') ? 'slide' : 'stairs';
  P.t = 0;
  if (raid) {
    radio(inc, '警方指揮所', '客艙控制，歹徒全部制伏！消防救護可以靠近，機尾有可疑背包，那邊先不要去。');
    tacEvt(inc, B, 'milestone', '特勤隊控制客艙');
    // 受傷的歹徒一樣送醫，由霹靂小組戒護；偶爾有特勤隊員受傷
    if (rng() < 0.5) {
      B.vtot++;
      tacPatient(inc, B, 0.5, '霹靂小組');
      radio(inc, '霹靂小組', '這一位是嫌犯，我們派人跟車戒護送醫。');
    }
    if (rng() < 0.25) {
      B.vtot++;
      tacPatient(inc, B, 0.72, '維安特勤隊');
      radio(inc, '維安特勤隊', '我們有一位隊員受傷，麻煩你們。');
    }
  } else if (!late)
    radio(inc, '警方指揮所', '歹徒都帶下來了，消防救護可以靠近。機尾有可疑背包，防爆小組在看，先不要過去。');
  if (fire) {
    const x = tacCel(B, 0, B.oc),
      ok = hjOk(H, 'line');
    x.h = ok ? 0.14 : 0.4;
    x.s = ok ? 0.35 : 0.6;
    x.fu = Math.max(x.fu, 0.4);
    for (const n of fs) {
      const y = tacCel(B, 0, n.c);
      y.s = Math.max(y.s, 0.25);
    }
    radio(
      inc,
      '維安特勤隊',
      '客艙起火，歹徒潑了汽油！旅客從滑梯離開，' + (ok ? '請消防馬上進來！' : '消防的水線在哪裡？'),
    );
    tacEvt(inc, B, 'danger', '客艙起火', 1, [0, B.oc]);
  } else if (!late)
    radio(
      inc,
      '指揮官',
      P.way === 'stairs' ? '接駁梯靠上去，旅客走樓梯下機。' : '接駁梯還沒到，請組員放滑梯，旅客先離開。',
    );
}
/** 控制之後：旅客離開、抬出傷者、檢查可疑背包 @param {any} inc @param {any} B @param {number} dt */
function tacHijackAfter(inc, B, dt) {
  const H = B.hj,
    P = H.P;
  if (P.n > 0) {
    if (P.way === 'stairs') airPaxGo(P, { pre: 6, per: 0.2, hurt: 0 }, dt, () => {});
    else airPaxGo(P, { pre: 3, per: 0.1, hurt: 30 }, dt, () => airSprain(inc, B));
    if (!P.n) airPaxSay(inc, B, P);
  }
  if (H.carry > 0 && (H.ct += dt) >= HJ_T.carry) {
    H.ct = 0;
    H.carry--;
    B.vtot++;
    // 沒有先設集結點：送出來時沒有人馬上接手止血
    tacPatient(inc, B, 0.42 + rng() * 0.36 - (hjOk(H, 'ccp') ? 0 : 0.14), rng() < 0.5 ? '霹靂小組' : '陸戰隊特勤隊');
  }
  if (H.et >= 0 && (H.et += dt) >= HJ_T.eod) {
    H.et = -1;
    const y = tacCel(B, 0, H.eod);
    y.sl = 0;
    y.srch = 0;
    radio(inc, '防爆小組', '背包裡是衣服跟電線，沒有爆裂物，機尾可以進去了。');
    tacEvt(inc, B, 'milestone', '可疑背包排除');
  }
}
/** @param {any} inc @param {any} B @param {number} dt */
function tacHijackStep(inc, B, dt) {
  const H = B.hj;
  if (H.late && H.ph !== HJ_PH.safe) tacHijackSafe(inc, B, true);
  H.t += dt;
  H.relT = Math.max(0, H.relT - dt);
  if (H.ph === HJ_PH.safe) {
    tacHijackAfter(inc, B, dt);
    return;
  }
  // 標準作業：沒有人指揮時照順序準備
  if (airSop(B) && H.ph === HJ_PH.talk)
    HJ_KEYS.forEach((k, i) => {
      if (H.t > 3 + i * 3) tacHijackDo(inc, B, k);
    });
  for (const k of HJ_KEYS) {
    if (H.prep[k] === undefined || hjOk(H, k)) continue;
    H.prep[k] += dt;
    if (!hjOk(H, k)) continue;
    radio(inc, HJ_PREP[k].who, HJ_PREP[k].end);
    tacEvt(inc, B, 'milestone', HJ_PREP[k].n);
    if (k === 'ccp') tacStnOpen(inc, B, 'triage', 1);
  }
  if (H.ph === HJ_PH.talk) tacHijackTalk(inc, B, dt);
  else if (H.t >= HJ_T.raid) tacHijackSafe(inc, B, false);
}
/** @param {any} B @param {boolean} [fire] 火還在燒：交給滅火的提示 @returns {TacHow | null} */
function tacHijackHow(B, fire) {
  const H = B.hj;
  if (fire) return null;
  if (H.ph === HJ_PH.safe)
    return H.P.n
      ? { how: '旅客正在離開，再等一下' }
      : H.carry > 0
        ? { how: '特勤隊正在把傷者抬出來，集結點準備接手' }
        : { how: '防爆小組正在檢查機尾的背包，先不要過去', f: 0, c: H.eod };
  const k = HJ_KEYS.find((q) => H.prep[q] === undefined);
  if (k) return { how: HJ_PREP[k].why + '：到「結構與設施」按「' + HJ_PREP[k].n + '」' };
  if (H.ph === HJ_PH.raid) return { how: '特勤隊正在攻堅，所有人留在外圍，等警方通知' };
  return {
    how: HJ_KEYS.every((q) => hjOk(H, q))
      ? '都準備好了，留在外圍待命，由警方談判或決定攻堅'
      : '正在準備，做完就留在外圍待命',
  };
}
/** 結案清單 @param {any} B @returns {any[]} */
function tacHijackItems(B) {
  const H = B.hj,
    w = tacHijackHow(B) || {},
    safe = H.ph === HJ_PH.safe,
    out = [{ ok: safe, tx: safe ? '警方已控制客機' : '警方還沒控制客機', ...w }];
  if (!safe) return out;
  out.push({ ok: !H.P.n, tx: H.P.n ? '旅客 ' + H.P.n + ' 位還沒離開' : '旅客都離開了', ...w });
  out.push({ ok: !H.carry, tx: H.carry ? '特勤隊還在抬出傷者' : '傷者都已抬出', ...w });
  out.push({ ok: H.et < 0, tx: H.et < 0 ? '可疑背包已排除' : '可疑背包檢查中', ...w });
  return out;
}
/** @param {any} B */
function tacHijackHTML(B) {
  const H = B.hj,
    P = H.P,
    safe = H.ph === HJ_PH.safe,
    here = (/** @type {number} */ v) => (v ? '已就位' : '還在路上');
  return (
    airRow(
      '機上狀況',
      '<b style="color:var(--' +
        (safe ? 'grn' : 'red') +
        ')">' +
        (safe ? '已控制' : H.ph === HJ_PH.raid ? '特勤隊攻堅中' : '警方談判中') +
        '</b>' +
        (H.rel ? '，已放出 ' + H.rel + ' 人' : ''),
    ) +
    (safe
      ? ''
      : airRow('維安特勤隊', here(H.saidN)) +
        airRow('陸戰隊特勤隊', here(H.saidM)) +
        airRow('霹靂小組', '機身旁接應') +
        airRow('員警', '只守外圍')) +
    HJ_KEYS.map((k) =>
      hjOk(H, k)
        ? airRow(HJ_PREP[k].n, '<b style="color:var(--grn)">完成</b>')
        : safe
          ? ''
          : airRow(
              H.prep[k] === undefined ? '待命準備' : HJ_PREP[k].n,
              H.prep[k] === undefined ? airBtn(k, HJ_PREP[k].n, HJ_PREP[k].tip, 0) : '進行中',
            ),
    ).join('') +
    (safe ? airPaxRow(P, { stairs: '正在走接駁梯', slide: '正在用滑梯' }) : airRow('機上人數', '約 ' + P.n + ' 位')) +
    (safe ? airRow('可疑背包', H.et < 0 ? '沒有爆裂物' : '防爆小組檢查中，不要去機尾') : '')
  );
}

registerTacScenario({
  id: 'hijack',
  priority: 46,
  init: (inc, B, T) => (T.sc === 'hijack' ? tacHijackInit(inc, B) : false),
  refuse: (B, _q, k, _f, c, rt) => {
    const H = B.hj;
    if (!H || k === 'exit') return '';
    if (H.ph !== HJ_PH.safe) return '拒絕：警方還沒控制飛機，消防與救護只能在外圍待命';
    return H.et >= 0 && (c === H.eod || rt.some((/** @type {number[]} */ p) => p[1] === H.eod))
      ? '拒絕：機尾有可疑背包，等防爆小組檢查完再過去'
      : '';
  },
  ai: (inc, B) => {
    if (!B.hj || B.hj.ph !== HJ_PH.safe) return;
    if (tacTriWant(inc, B)) tacStnOpen(inc, B, 'triage', 1);
    tacMciAmb(inc, B, 8, 2);
  },
  prog: (B) => {
    const H = B.hj;
    if (!H || B.peak > 0) return null;
    if (H.ph === HJ_PH.safe) return 0.5 + 0.5 * (1 - H.P.n / H.P.n0);
    return H.ph === HJ_PH.raid ? 0.4 : Math.min(0.35, H.t * 0.005);
  },
  readyDone: (B) => !B.hj || (B.hj.ph === HJ_PH.safe && !B.hj.P.n && !B.hj.carry && B.hj.et < 0),
  civ: (_inc, B, k) => {
    const H = B.hj;
    if (!H) return undefined;
    const safe = H.ph === HJ_PH.safe;
    return {
      who: safe ? '旅客正在下來，組員在點名。' : '機上大概 ' + H.P.n + ' 個人，都被叫去坐在位子上。',
      fire: B.cells.some((/** @type {any} */ x) => x.h > 0.04) ? '客艙裡面燒起來了！' : '沒有看到起火。',
      gas: '油箱裡還有不少油，附近不要有火。',
      lock: safe ? '前後艙門都開了。' : '艙門要聽警方的，我們不能開。',
      layout: '前後各有艙門，中間一條走道，廁所在最前面跟最後面。',
    }[k];
  },
  done: (B) => (B.hj ? '警方控制客機，旅客都已離機、傷患後送完成' : ''),
  overlay: tacHijackOver,
});
