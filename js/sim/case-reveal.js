// 到場後揭露的災情、火勢變化、現場請求與回覆
'use strict';
function pmText(inc) {
  const d = KIND[inc.k],
    p = inc.pm;
  if (d.fire)
    return [
      ['火警分級', ['', '一級', '二級', '三級', '四級'][p.lvl] + '火警'],
      ['火載量', p.load],
      ['燃燒面積', p.area + ' ㎡'],
      ['受困人數', p.trap + ' 人'],
      ['結構穩定度', p.stab],
    ];
  if (d.med)
    return [
      ['救護等級', p.als ? 'ALS' : 'BLS'],
      ['處置', p.als ? '須 EMT-P 隨車' : '基本救護即可'],
    ];
  if (p.trap !== undefined) return [['受困人數', p.trap + ' 人']];
  return [];
}
function reveal(inc, u) {
  if (sdayReveal(inc, u)) return;
  if (inc.pm.fake) {
    inc.rev = 1;
    radio(inc, u.cs, '到達現場，當事人表示手錶掉落誤觸，無人受傷，任務取消。');
    return;
  }
  const d = KIND[inc.k];
  inc.rev = 1;
  if (inc.tcert && !inc.tcertR) {
    inc.tcertR = 1;
    if (!inc.tac && inc.work < inc.dur * 0.08) inc.work = Math.min(inc.dur * 0.08, inc.dur * 0.06);
    radio(
      inc,
      (inc.tcertN || '社區') + ' T-CERT',
      '我們是社區防災士，正在現場安全區進行初期輕搜救與民眾疏導；裝備與訓練有限，請消防隊接手主攻與重型搜救！',
    );
  }
  if (inc.pol === POL_ST.none && !inc.train && polNeedsAuto(inc)) callPol(inc);
  if (!inc.cga && cgaNeeds(inc)) cgaCall(inc, 1);
  if (caseXReveal(inc, u)) return;
  if (d.call && unclearReveal(inc, u)) return;
  if (d.fake) {
    radio(
      inc,
      u.cs,
      '到達現場，患者可自行對答與行走，生命徵象正常，' +
        pick(['主訴與檢查所見不符，仍依規定戒護送醫。', '研判無立即危險，依規定送醫由急診評估。']),
    );
    return;
  }
  // 誤報謊報：到場先查證（可進入戰術指揮逐層查證），查證完才研判
  if (d.hoax) {
    inc.dur = Math.max(inc.dur, 45);
    radio(inc, u.cs, '到達現場，外觀未見明顯火光與煙霧，逐層查證中。');
    return;
  }
  // 救護案件精簡無線電：正常個案僅報「到達現場」，避免冗長敘述洗版
  if (isEmsCase(inc)) {
    const isDoa = inc.k === 'doa' || inc.k === 'doacrime' || !!(inc.pm && inc.pm.dead);
    const crit = isEmsCritical(inc);
    radio(
      inc,
      u.cs,
      isDoa
        ? '到達現場，患者明顯死亡，請警方到場保全相驗。'
        : inc.pm.ohca
          ? '到達現場，確認 OHCA 無呼吸脈搏，立即接手壓胸並貼上電擊貼片！'
          : crit
            ? '到達現場，接觸危急病患。'
            : '到達現場。',
    );
    return;
  }
  radio(
    inc,
    u.cs,
    '到達現場，' +
      (d.fire
        ? ['', '一級', '二級', '三級', '四級'][inc.pm.lvl] +
          '火警，燃燒面積約 ' +
          inc.pm.area +
          ' ㎡' +
          (inc.pm.trap ? '，受困 ' + inc.pm.trap + ' 人' : '，暫無受困') +
          (inc.pm.claim === 'up'
            ? '，現場比報案描述輕微'
            : inc.pm.claim === 'down'
              ? '，火勢比報案描述大，請求增援'
              : '')
        : d.med
          ? '病患' +
            (inc.pm.ohca
              ? '無呼吸心跳，立即開始急救'
              : inc.pm.als
                ? '意識不清、呼吸窘迫，需高級救護處置'
                : '意識清楚、生命徵象穩定')
          : '現場為' + (inc.nm || d.n)) +
      '。',
  );
  if (d.fire && inc.pm.lvl < 3 && rng() < 0.3) {
    inc.pm.lvl++;
    inc.pm.area += 60;
    const add = arrNeed(inc.pm.lvl, !!d.wild, inc.pm.trap);
    inc.need = add.concat(inc.need.filter((g) => !add.some((a) => a.l === g.l)));
    inc.pay = Math.round(inc.pay * 1.35);
    inc.left = Math.min(inc.max, inc.left + 25);
    radio(
      inc,
      u.cs,
      '火勢延燒隔棟，升級為' + ['', '一級', '二級', '三級', '四級'][inc.pm.lvl] + '火警，請安民依編組增派。',
    );
  } else if (rng() < 0.2) {
    const g = pick(inc.need);
    g.n++;
    inc.pay = Math.round(inc.pay * 1.2);
    inc.left = Math.min(inc.max, inc.left + 15);
    radio(inc, u.cs, '現場狀況超出預估，請求增派' + g.l + '一組。');
  }
}
function fireEvent(inc, u) {
  const list = EV[inc.phs[inc.ph]];
  if (!list || inc.req) return;
  const ems = isEmsCase(inc);
  const pool = ems ? list.filter((x) => x.t !== 'note') : list;
  if (!pool.length) return;
  const e = pickFit(pool, inc, (x) => x.s);
  if (!e) return;
  inc.req = { t: e.t, s: e.s, c: e.c, als: e.als || 0, cs: u ? u.cs : '現場' };
  inc.reqT = 22;
  radio(inc, u ? u.cs : '現場', e.s);
}
/** 同意增派後，把這輛車加進案件的編組需求 @param {any} inc @param {string} c 車種 @param {any} als */
function reqNeedAdd(inc, c, als) {
  let g = inc.need.find((x) => x.c.indexOf(c) >= 0 && !!x.als === !!als);
  if (g) {
    g.n++;
    return;
  }
  const bk = CODEQ[c];
  if (bk) {
    for (const row of mkItems(bk, 1, als, (KITEM[inc.k] && KITEM[inc.k][bk]) || null)) {
      const same = inc.need.find((x) => x.item === row.item);
      if (same) same.n++;
      else inc.need.push(row);
    }
  } else {
    g = G(ALT[c] || [c], 1, LB[c], als);
    inc.need.push(g);
  }
}
/**
 * 現場一次請求多輛救護車（r.n 個傷患車位，其中 r.nA 個要高級救護）：大傷巴士一輛抵三個車位；
 * 高級救護技術員不夠時先派一般救護車，不讓傷患空等
 * @param {any} inc @param {any} r
 */
function answerAmb(inc, r) {
  const codes = ALT[r.c] || [r.c];
  let seats = 0,
    sent = 0;
  while (seats < r.n) {
    const als = seats < r.nA ? 1 : 0,
      uA = als ? nearest(inc, codes, 1) : null,
      u = uA || nearest(inc, codes, 0);
    if (!u || !send(inc, u, uA ? 'ALS' : 'BLS')) break;
    reqNeedAdd(inc, r.c, uA ? 1 : 0);
    seats += Math.max(1, ambSeats(u));
    sent++;
  }
  if (!sent) {
    reqNeedAdd(inc, r.c, r.als);
    msg = '無可調度的' + LB[r.c] + '，請自行指派';
  }
  inc.pay = Math.round(inc.pay * 1.08);
  radio(
    inc,
    CC_CALLSIGN,
    r.cs +
      '，安民同意增派' +
      LB[r.c] +
      (sent > 1 ? ' ' + sent + ' 輛' : '') +
      (!sent
        ? '，但目前無車可派，待調度後補派。'
        : seats < r.n
          ? '，已下達出動；其餘目前無車可派，待調度後補派。'
          : '，已下達出動。'),
  );
}
function answer(inc, yes, timeout) {
  const r = inc.req;
  if (!r) return;
  inc.req = null;
  inc.reqT = 0;
  if (r.t === 'note') {
    if (!timeout) radio(inc, CC_CALLSIGN, ccNoteReply(r.cs));
    return;
  }
  if (r.t === 'call') {
    if (yes) {
      inc.log.push({
        w: '民',
        s: pick([
          '我在' + inc.addr + '的後面那條巷子，你們從側門進來。',
          '不好意思，是隔壁棟，門口有一台白色機車。',
          '我在三樓，鐵門沒鎖，直接上來就好。',
        ]),
        t: S.t - inc.t0,
      });
      radio(inc, r.cs, '位置確認，續行任務。');
    } else {
      inc.left -= 14;
      radio(inc, r.cs, '自行搜索中，耗費較多時間。');
    }
    return;
  }
  // need
  if (yes) {
    if (r.n) {
      answerAmb(inc, r);
      return;
    }
    const codes = ALT[r.c] || [r.c];
    reqNeedAdd(inc, r.c, r.als);
    inc.pay = Math.round(inc.pay * 1.08);
    // 受訓不足請求：優先派具該專長的分隊
    const u2 = (r.cert && certSkilledUnit(inc, r.cert, codes)) || nearest(inc, codes, r.als);
    const sent = u2 && send(inc, u2, isAmb(u2) ? (r.als ? 'ALS' : 'BLS') : null);
    if (!sent && !u2) msg = '無可調度的' + LB[r.c] + '，請自行指派';
    radio(
      inc,
      CC_CALLSIGN,
      sent
        ? r.cs + '，安民同意增派' + LB[r.c] + '，已下達出動。'
        : r.cs + '，安民同意增派' + LB[r.c] + '，但目前無車可派，待調度後補派。',
    );
  } else if (r.gate) {
    radio(inc, r.cs, '了解，現場先行處置，持續等待器材到場。');
  } else {
    inc.slow = Math.max(0.62, (inc.slow || 1) * 0.85);
    radio(inc, r.cs, '了解，現場以現有人力續行，進度會慢一些。');
  }
}
function suggested(inc) {
  if (!inc.rev) return [];
  const f = fill(inc, 0);
  return inc.need.filter((g, i) => f[i] < g.n);
}
