// 供水計畫：候選水源、改接、加中繼、水源狀況與水源組長的供水鏈管理
// 所有隨機都用案件自己的確定性亂數（wspRnd），不呼叫全域 rng()，
// 這樣水源狀況不會改變其他案件與系統的亂數序列。
'use strict';

/** 供水鏈中繼上限：出動時自動編組最多 2 台（WATER_RELAY_MAX），現場手動或水源組長加派最多 3 台 */
const WS_RELAY_MAX = 3;
/** 消防栓故障率（到場佔水時判定）與各類比例：無水、壓力不足、被車擋住 */
const WS_FLT_P = 0.07;
/** 供水管線爆管：每秒機率 × 水帶條數 / 10；修復秒數（有水源組長時較快） */
const WS_BURST_P = 0.0012,
  WS_BURST_FIX = 25,
  WS_BURST_FIX_OFF = 12;
/** 吸水點：濾水器堵塞每秒機率與清除秒數；長時間吸水後水位下降 */
const WS_CLOG_P = 0.0012,
  WS_CLOG_FIX = 25;

/**
 * 案件自己的確定性亂數（0～1）：同一案件、同一序號永遠得到同一個值
 * @param {Incident} inc @param {number} k
 */
function wspRnd(inc, k) {
  const v = Math.sin((inc.id || 0) * 12.9898 + k * 78.233 + 0.5) * 43758.5453;
  return v - Math.floor(v);
}
/** 取下一個確定性亂數（序號存在 inc.wsp.rk） @param {Incident} inc */
function wspNext(inc) {
  const w = wspOf(inc);
  w.rk = (w.rk || 0) + 1;
  return wspRnd(inc, w.rk);
}

/**
 * 候選水源：出動時的水源之外，再找最近的 3 支消防栓（沿用同一個路網距離場，不另外尋路），
 * 以及附近的河道、湖泊、魚塭吸水點。第一次需要時才建立，結果存進 inc.wsp.src。
 * @param {Incident} inc
 */
function wspAlts(inc) {
  const w = wspOf(inc);
  if (w.altOK) return w.src;
  w.altOK = 1;
  const k0 = w.src[0].kind;
  if (k0 === 'fill' || k0 === 'shuttle') return w.src;
  const f = getF(inc, 0),
    a0 = w.src[0].at,
    list = [];
  for (const h of S.hyd) {
    if (a0 && h[0] === a0[0] && h[1] === a0[1]) continue;
    const d = f.D[K(h[0], h[1])];
    if (d === INF) continue;
    list.push([d, h]);
  }
  list.sort((a, b) => a[0] - b[0]);
  for (const [dd, h] of list) {
    if (w.src.length >= 4) break;
    const d = Math.round(dd),
      m = wspM(d);
    if (wspRelayNeed(m) > WS_RELAY_MAX) break;
    const cl = RD[K(h[0], h[1])] || 2,
      kind = cl === 3 ? 'hyd3' : cl === 2 ? 'hyd2' : 'hyd1';
    w.src.push({
      id: w.src.length,
      kind,
      at: [h[0], h[1]],
      d,
      m,
      q: cl === 3 ? 600 : cl === 2 ? 480 : 340,
      nm: '消防栓',
      main: kind + ':' + ((h[0] / WS_MAIN_GRID) | 0) + ',' + ((h[1] / WS_MAIN_GRID) | 0),
      elev: 0,
    });
  }
  if (k0 !== 'draft') {
    const wt = nearWater(inc.x, inc.y, 3);
    if (wt)
      w.src.push({
        id: w.src.length,
        kind: 'draft',
        at: [wt.x, wt.y],
        d: wt.d,
        m: wspM(wt.d),
        q: DRAFT_IN,
        nm: wt.nm,
        main: null,
        elev: 0,
      });
  }
  return w.src;
}
/** 自來水公司到場時間（秒，乘協作默契倍率） */
const WS_WAT_T = 180;
/** 某個水源需要幾台中繼（吸水點不另計中繼） @param {WaterSource} s @param {string} [h] 水帶種類 */
const wspNeedRelay = (s, h) => (s.kind === 'draft' ? 0 : wspRelayNeed(s.m, s.elev, h));
/** 水源目前能供多少（含故障）：未佔水時的預估，給候選比較與卡片用 @param {Incident} inc @param {WaterSource} s @param {number} P */
function wspSrcEst(inc, s, P) {
  if (s.flt === 'dry') return 0;
  const q = s.q * (s.flt === 'low' ? 0.5 : 1) * (s.kind === 'draft' ? WS_DRAFT_F : 1) * wspWatQ(inc, s);
  return Math.min(q, wspCap(inc, s, P, wspChain(inc).hose));
}
/** 現場有沒有帶大口徑供水帶的車（水槽升級「快展輕量水槽＋高流量 LDH」） @param {Incident} inc */
const wspLdhOn = (inc) => onScene(inc).some((u) => u.st === 'work' && u.vstats && u.vstats.ldh);

/**
 * 改接水源：換成第 i 個候選水源，供水鏈依新距離重編（需要的中繼台數），重新佔水
 * @param {Incident} inc @param {number} i @param {string} [who] 'player' 時記為手動（水源組長只建議、不覆寫）
 * @returns {string} 不能改接的原因；空字串表示成功
 */
function wspSwitch(inc, i, who) {
  const w = wspOf(inc),
    src = wspAlts(inc),
    s = src[i];
  if (!s || (w.sel || 0) === i) return '已經在用這個水源';
  if (w.chains[1] && w.chains[1].src === i) return '這是第二條供水鏈的水源';
  if (s.flt === 'dry') return '這支消防栓沒有水';
  const r = wspNeedRelay(s, w.chains[0].hose);
  if (r > WS_RELAY_MAX) return '太遠，中繼超過 ' + WS_RELAY_MAX + ' 台';
  const ch = w.chains[0];
  wmpOff(inc);
  w.sel = i;
  ch.src = i;
  ch.relayN = r;
  ch.n = 1 + r;
  w.burst = 0;
  w.clog = 0;
  if (who === 'player') w.auto = false;
  w.swN = (w.swN || 0) + 1;
  inc.hooked = 0;
  inc.hook = 0;
  if (inc.tac) tacHydPlace(inc, inc.tac);
  const p = pumpsOn(inc);
  radio(
    inc,
    '水源組',
    '改接' +
      wspSrcName(s) +
      '（約 ' +
      s.m +
      ' m' +
      (r ? '，需 ' + r + ' 輛中繼' : '') +
      '），重新' +
      (s.kind === 'draft' ? '架設吸水' : '佔水') +
      (p < ch.n ? '；現場幫浦車只有 ' + p + ' 輛，還差 ' + (ch.n - p) + ' 輛。' : '。'),
  );
  return '';
}
/** 水源名稱（卡片與無線電） @param {WaterSource} s */
function wspSrcName(s) {
  return s.kind === 'draft'
    ? s.nm + '吸水點'
    : s.kind === 'hyd3'
      ? '幹道消防栓'
      : s.kind === 'hyd2'
        ? '一般道路消防栓'
        : s.kind === 'hyd1'
          ? '巷弄消防栓'
          : s.kind === 'fill'
            ? '水庫車循環'
            : '幫浦車往返運水';
}
/**
 * 供水鏈加一台中繼：分段變短，管線能送的水量回升。要有現場閒置的幫浦車（不抽調攻擊車）。
 * @param {Incident} inc @param {string} [who]
 * @returns {string} 不能加的原因；空字串表示成功
 */
function wspAddRelay(inc, who) {
  const w = wspOf(inc),
    ch = w.chains[0],
    s = wspSrc(inc);
  if (!/^hyd/.test(s.kind)) return '只有消防栓供水鏈可以加中繼';
  if (ch.relayN >= WS_RELAY_MAX) return '中繼已達 ' + WS_RELAY_MAX + ' 台';
  if (ch.ids) return '供水線由指揮官配置，請在遠水圖上調整';
  if (pumpsOn(inc) <= ch.n) return '現場沒有閒置的幫浦車可以中繼';
  if (wspChainCap(s.m, ch.n + 1, s.elev, ch.hose) <= wspChainCap(s.m, ch.n, s.elev, ch.hose) + 1)
    return '管線很短，加中繼沒有幫助';
  ch.relayN++;
  ch.n++;
  if (who === 'player') w.auto = false;
  radio(
    inc,
    '水源組',
    '加派 1 輛幫浦車到供水線中段中繼（共 ' +
      ch.relayN +
      ' 輛），管線可送水量提高到約 ' +
      wspLpm(wspChainCap(s.m, ch.n, s.elev, ch.hose)) +
      ' L/min。',
  );
  return '';
}
/**
 * 第二條供水鏈的候選水源：不是主水源、有水、現場幫浦車夠編（主鏈＋第二條鏈＋至少一台攻擊車），
 * 優先不同管網（同管網會互相分流）
 * @param {Incident} inc
 */
function wspTwinPick(inc) {
  const w = wspOf(inc),
    cur = wspSrc(inc),
    n0 = w.chains[0].n,
    p = wspPumpN(inc);
  let best = null,
    bv = 0;
  for (const s of wspAlts(inc)) {
    if (s === cur || s.flt === 'dry' || !(s.kind === 'draft' || /^hyd/.test(s.kind))) continue;
    const n = 1 + wspNeedRelay(s, w.chains[0].hose);
    if (n > WS_RELAY_MAX + 1 || n0 + n + 1 > p) continue;
    const v = wspSrcEst(inc, s, n) * (s.main && s.main === cur.main ? 0.67 : 1);
    if (v > bv + 1) {
      bv = v;
      best = s;
    }
  }
  return best;
}
/**
 * 加開第二條供水鏈：另一支消防栓或吸水點，自己的佔水時間，送來的水與主鏈相加
 * @param {Incident} inc @param {string} [who]
 * @returns {string} 不能開的原因；空字串表示成功
 */
function wspTwinOpen(inc, who) {
  const w = wspOf(inc),
    s0 = wspSrc(inc);
  if (w.chains[1]) return '已經有第二條供水鏈';
  if (!w.chains[0].n || !(s0.kind === 'draft' || /^hyd/.test(s0.kind))) return '水庫車循環或往返運水不能另開供水鏈';
  const s = wspTwinPick(inc);
  if (!s) return '沒有可用的第二水源，或現場幫浦車不夠（主鏈＋第二條鏈＋至少一台攻擊車）';
  const r = wspNeedRelay(s, w.chains[0].hose);
  w.chains[1] = {
    src: s.id,
    n: 1 + r,
    relayN: r,
    hook: null,
    relay: [],
    atk: [],
    hose: w.chains[0].hose,
    hk: s.kind === 'draft' ? HOOKT * 2.5 : HOOKT,
    on: 0,
  };
  if (who === 'player') w.auto = false;
  radio(
    inc,
    '水源組',
    '加開第二條供水鏈：' +
      wspSrcName(s) +
      '（約 ' +
      s.m +
      ' m' +
      (r ? '，' + r + ' 輛中繼' : '') +
      (s.main && s.main === s0.main ? '，與主水源同管網，會互相分流' : '') +
      '），約 ' +
      Math.round(w.chains[1].hk || 0) +
      ' 秒後送水。',
  );
  return '';
}
/** 收回第二條供水鏈 @param {Incident} inc */
function wspTwinClose(inc) {
  const w = wspOf(inc);
  if (!w.chains[1]) return '沒有第二條供水鏈';
  w.chains.length = 1;
  radio(inc, '水源組', '第二條供水鏈收線，幫浦車回到攻擊或待命。');
  return '';
}
/** 大轉小切換：每線改成分水器接兩條 38 mm（用水 1.2 倍、效果 1.15 倍） @param {Incident} inc @param {string} [who] */
function wspWye(inc, who) {
  const w = wspOf(inc);
  w.wye = w.wye ? 0 : 1;
  if (who === 'player') w.auto = false;
  radio(
    inc,
    '水源組',
    w.wye
      ? '攻擊線改大轉小：65 mm 幹線接分水器，各分兩條 38 mm 入室，用水增加約兩成。'
      : '收掉分水器，攻擊線改回 65 mm 直攻。',
  );
  return '';
}
/**
 * 請求自來水公司協作：管網加壓、緊急開閥。到場時間看協作默契；到場後同管網不再分流、
 * 無水或壓力不足的消防栓恢復、消防栓水量 ×1.2
 * @param {Incident} inc @param {string} [who]
 */
function wspWatReq(inc, who) {
  const w = wspOf(inc);
  if (w.wat) return w.wat === 1 ? '自來水公司已在處理' : '自來水公司已經加壓';
  if (!w.src.some((s) => /^hyd/.test(s.kind))) return '這個現場沒有接消防栓';
  w.wat = 1;
  w.watT = (WS_WAT_T + wspNext(inc) * 120) * syncMult('wat');
  radio(
    inc,
    '119',
    (who === 'off' ? '水源組長請求，' : '') +
      '已通知自來水公司調度中心，協調管網加壓與緊急開閥，預計約 ' +
      Math.round(w.watT / 60) +
      ' 分鐘。' +
      syncNote('wat'),
  );
  return '';
}
/** 收掉指揮官的配置，照出動時的水源重新接 @param {Incident} inc @param {WaterPlan} w */
function wspAutoBack(inc, w) {
  const ch = w.chains[0],
    s = w.src[0];
  wmpOff(inc);
  w.sel = ch.src = 0;
  ch.relayN = /^hyd/.test(s.kind) ? inc.relay || 0 : 0;
  ch.n = s.kind === 'draft' || /^hyd/.test(s.kind) ? 1 + ch.relayN : 0;
  inc.hooked = 0;
  inc.hook = 0;
}
/** 玩家按鈕 @param {Incident} inc @param {string} v 's1' 改接、'r' 加中繼、'a' 交回自動、'd' 第二條鏈、'x' 收第二條鏈、'w' 大轉小、'u' 自來水公司 */
function wspClick(inc, v) {
  if (!KIND[inc.k] || !KIND[inc.k].w) return '';
  if (v === 'a') {
    const w = wspOf(inc);
    if (w.chains[0].ids) wspAutoBack(inc, w);
    w.auto = true;
    return '供水鏈交回自動調整';
  }
  const why =
    v === 'r'
      ? wspAddRelay(inc, 'player')
      : v === 'd'
        ? wspTwinOpen(inc, 'player')
        : v === 'x'
          ? wspTwinClose(inc)
          : v === 'w'
            ? wspWye(inc, 'player')
            : v === 'u'
              ? wspWatReq(inc, 'player')
              : v[0] === 's'
                ? wspSwitch(inc, +v.slice(1), 'player')
                : '';
  return why ? '無法調整供水：' + why : '';
}

/** 供水鏈的管理者：'off' 水源組長（戰術已指派）、'ai' 戰術 SOP、'auto' 戰略層現場指揮、'none' 沒有人管 @param {Incident} inc */
function wspMgr(inc) {
  const B = inc.tac;
  if (!B || !B.role) return 'auto';
  if (B.role.water) return 'off';
  // 戰術 AI 指揮（玩家沒在看這個現場）或 SOP 開著：由 SOP 處理（較慢）；玩家親自指揮又關掉 SOP：沒人管
  if (!(TAC.open && TAC.id === inc.id)) return 'ai';
  return tacSopOn(inc, B) ? 'ai' : 'none';
}
/** 主水源目前斷水中（故障、爆管、濾水器堵塞） @param {Incident} inc */
function wspDown(inc) {
  const w = wspOf(inc),
    s = wspSrc(inc);
  return s.flt === 'dry' || (w.burst || 0) > 0 || (w.clog || 0) > 0;
}

/**
 * 每秒（由 stepWater 呼叫）：水源狀況、斷水計時、管理者自動調整與提早預警
 * @param {Incident} inc @param {number} dt @param {Unit} first
 */
function wspStep(inc, dt, first) {
  const w = wspOf(inc),
    s = wspSrc(inc),
    mgr = wspMgr(inc),
    hyd = /^hyd/.test(s.kind);
  if (!first) return;
  wmpStep(inc, dt);
  // 消防栓狀況：開始佔水時判定一次（每個水源只判定一次）
  if (hyd && inc.hook > 0 && !s.chk) wspFltRoll(inc, s, first.cs, 1);
  wspStepLdhTwin(inc, dt);
  if (inc.hooked) {
    // 供水管線爆管（越長越容易）、吸水點堵塞與水位下降
    if (w.burst > 0) {
      w.burst -= dt;
      if (w.burst <= 0) {
        w.burst = 0;
        radio(inc, '水源組', '供水線破損水帶已更換，恢復送水。');
      }
    } else if (hyd && wspHoses(s.m) > 3 && wspNext(inc) < WS_BURST_P * dt * (wspHoses(s.m) / 10)) {
      w.burst = mgr === 'off' ? WS_BURST_FIX_OFF : WS_BURST_FIX;
      radio(
        inc,
        '水源組',
        '供水線中段水帶爆管，前線暫時只靠水箱！' + (mgr === 'off' ? '水源組長已派員更換。' : '正在更換水帶。'),
      );
    }
    if (s.kind === 'draft') {
      if (w.clog > 0) {
        w.clog -= dt;
        if (w.clog <= 0) {
          w.clog = 0;
          radio(inc, '水源組', '濾水器清除完成，恢復吸水。');
        }
      } else if (wspNext(inc) < WS_CLOG_P * dt) {
        w.clog = mgr === 'off' ? WS_CLOG_FIX * 0.5 : WS_CLOG_FIX;
        radio(inc, '水源組', '吸水管濾水器被雜物堵住，暫停吸水，正在清除。');
      }
      w.drT = (w.drT || 0) + dt;
      if (w.drT > 300 && !s.lowLv) {
        s.lowLv = 1;
        s.q = Math.round(s.q * 0.8);
        radio(inc, '水源組', s.nm + '水位下降，吸水量減少約兩成。');
      }
    }
    if (wspDown(inc)) w.out = (w.out || 0) + dt;
  } else if (hyd && s.flt === 'dry' && s.chk) w.out = (w.out || 0) + dt;
  wspManage(inc, dt, mgr);
}

/**
 * 消防栓狀況判定（主鏈開始佔水、第二條鏈開始送水時各判定一次）
 * @param {Incident} inc @param {WaterSource} s @param {string} cs @param {number} [main] 主鏈（被車擋住時延長佔水）
 */
function wspFltRoll(inc, s, cs, main) {
  s.chk = 1;
  if (wspNext(inc) >= WS_FLT_P) return;
  const t = wspNext(inc);
  s.flt = t < 0.35 ? 'dry' : t < 0.75 ? 'low' : 'blk';
  if (s.flt === 'blk') {
    if (main) inc.hook += 40;
    radio(inc, cs, '消防栓被違停車輛擋住，水帶要繞過去接，佔水多花約 40 秒。');
  } else if (s.flt === 'low')
    radio(inc, cs, '這支消防栓壓力不足，出水只有一半左右，請考慮改接其他消防栓或加派水庫車。');
  else radio(inc, cs, '消防栓開了沒有水（管線檢修或故障），無法佔水！請改接其他水源。');
}
/**
 * 大口徑供水帶改鋪、第二條鏈佔水、自來水公司到場
 * @param {Incident} inc @param {number} dt */
function wspStepLdhTwin(inc, dt) {
  const w = wspOf(inc),
    ch = w.chains[0];
  // 帶 LDH 的車到場：佔水完成後約 45 秒改鋪大口徑供水帶（第二條鏈一起換）
  if (ch.n && ch.hose !== 'ldh' && inc.hooked && wspLdhOn(inc)) {
    w.ldhT = (w.ldhT === undefined ? 45 : w.ldhT) - dt;
    if (w.ldhT <= 0) {
      ch.hose = 'ldh';
      if (w.chains[1]) w.chains[1].hose = 'ldh';
      const s = wspSrc(inc);
      radio(
        inc,
        '水源組',
        '大口徑供水帶鋪設完成，供水線改單線 LDH，管線可送水量提高到約 ' +
          wspLpm(wspChainCap(s.m, Math.max(1, wspPumpsInChain(inc)), s.elev, 'ldh')) +
          ' L/min。',
      );
    }
  }
  const c = w.chains[1];
  if (c && !c.on && wspTwinPumps(inc) >= 1) {
    c.hk = (c.hk || 0) - dt;
    if (c.hk <= 0) {
      c.on = 1;
      const s2 = w.src[c.src];
      if (s2 && /^hyd/.test(s2.kind) && !s2.chk) wspFltRoll(inc, s2, '水源組');
      if (!s2 || s2.flt !== 'dry') radio(inc, '水源組', '第二條供水鏈完成佔水，開始送水。');
    }
  }
  if (w.wat === 1) {
    w.watT = (w.watT || 0) - dt;
    if (w.watT <= 0) {
      w.wat = 2;
      syncOp('wat');
      let fix = 0;
      for (const s of w.src)
        if (/^hyd/.test(s.kind) && (s.flt === 'dry' || s.flt === 'low')) {
          delete s.flt;
          fix++;
        }
      radio(
        inc,
        '自來水公司',
        '已提高本區管網壓力' + (fix ? '並開啟檢修中的分段閥，故障消防栓恢復供水' : '') + '；同管網不再互相搶水。',
      );
    }
  }
}

/**
 * 管理者自動調整：
 * - 水源組長（off）：5 秒內改接、加中繼、提早預警（見底前約 3 分鐘）
 * - 戰術 SOP（ai）與戰略層現場指揮（auto）：較慢（20～30 秒）才改接，不預警
 * - 沒有人管（none）：只發警告，由玩家用供水卡片處理
 * 玩家手動調整過（auto 為 false）時只建議、不覆寫。
 * @param {Incident} inc @param {number} dt @param {string} mgr
 */
function wspManage(inc, dt, mgr) {
  const w = wspOf(inc),
    s = wspSrc(inc),
    ch = w.chains[0];
  if (s.kind === 'fill' || s.kind === 'shuttle') {
    if (mgr === 'off') wspWarnTank(inc, w);
    return;
  }
  const bad = s.flt === 'dry' || s.flt === 'low' || wspShare(inc) < 0.7;
  w.badT = bad ? (w.badT || 0) + dt : 0;
  const lag = mgr === 'off' ? 5 : mgr === 'auto' ? 30 : 20;
  if (bad && w.badT >= lag) {
    w.badT = -60; // 處理過後一分鐘內不再重複
    const alt = wspBestAlt(inc);
    if (mgr === 'none' || !w.auto) {
      if (s.wn === (alt ? alt.id : -1)) return;
      s.wn = alt ? alt.id : -1;
      radio(
        inc,
        '水源組',
        wspSrcName(s) +
          (s.flt === 'dry' ? '沒有水' : s.flt === 'low' ? '壓力不足' : '同管網多案共用，水量被分走') +
          (alt
            ? '，建議改接' + wspSrcName(alt) + '（約 ' + alt.m + ' m）。'
            : /^hyd/.test(s.kind) && !w.wat
              ? '，附近沒有更好的水源，建議請求自來水公司加壓或加派水庫車。'
              : '，附近沒有更好的水源，建議加派水庫車。'),
      );
    } else if (alt) {
      if (!wspSwitch(inc, alt.id, mgr)) w.ivN = (w.ivN || 0) + 1;
    } else if (mgr === 'off' && /^hyd/.test(s.kind) && !w.wat) {
      // 水源組長：沒有更好的栓就請自來水公司加壓
      if (!wspWatReq(inc, 'off')) w.ivN = (w.ivN || 0) + 1;
    } else if (mgr === 'off' && !s.wn) {
      s.wn = -1;
      radio(inc, '水源組', '附近沒有更好的水源，建議請求水庫車循環送水補水。');
      w.ivN = (w.ivN || 0) + 1;
    }
  }
  if (mgr === 'off' && w.auto && inc.hooked) wspOffTune(inc, w);
  // 水源組長：管線長、送水量不夠時加派閒置幫浦車中繼
  if (mgr === 'off' && w.auto && inc.hooked && !(w.rlT > S.t)) {
    const use = effLines(inc) * LPS,
      sup = wspSupply(inc);
    if (sup < use && sup < s.q * wspShare(inc) - 1 && ch.relayN < WS_RELAY_MAX && pumpsOn(inc) > ch.n) {
      w.rlT = S.t + 30;
      if (!wspAddRelay(inc, 'off')) w.ivN = (w.ivN || 0) + 1;
    }
  }
  if (mgr === 'off') wspWarnTank(inc, w);
}
/**
 * 水源組長的進階調整：主鏈加了中繼還不夠（或斷水）時加開第二條鏈；水量充足但出水口不夠時改大轉小，水不夠時收回
 * @param {Incident} inc @param {WaterPlan} w
 */
function wspOffTune(inc, w) {
  if (w.p3T > S.t) return;
  const use = effLines(inc) * LPS * wspWyeW(inc),
    inflow = inflowOf(inc),
    ch = w.chains[0];
  if (
    !w.chains[1] &&
    inflow < use &&
    (wspDown(inc) || ch.relayN >= WS_RELAY_MAX || wspPumpN(inc) > ch.n + 1) &&
    wspTwinPick(inc)
  ) {
    w.p3T = S.t + 30;
    if (!wspTwinOpen(inc, 'off')) w.ivN = (w.ivN || 0) + 1;
    return;
  }
  const outL = effLines(inc) >= pumpsOn(inc) * 2 && effLines(inc) < recLines(inc);
  if (!w.wye && outL && inflow >= effLines(inc) * LPS * WS_WYE_W * 1.15) {
    w.p3T = S.t + 60;
    wspWye(inc, 'off');
    w.ivN = (w.ivN || 0) + 1;
  } else if (w.wye && inflow < use * 0.95 && !wspDown(inc)) {
    w.p3T = S.t + 60;
    wspWye(inc, 'off');
    w.ivN = (w.ivN || 0) + 1;
  }
}
/** 比目前水源好的候選（能供更多水、現場幫浦車夠編鏈），沒有就回傳 null @param {Incident} inc */
function wspBestAlt(inc) {
  const cur = wspSrc(inc),
    p = Math.max(1, pumpsOn(inc)),
    curV = wspSrcEst(inc, cur, wspPumpsInChain(inc)) * (/^hyd/.test(cur.kind) ? wspShare(inc) : 1);
  let best = null,
    bv = curV * 1.15 + 20;
  const c2 = wspOf(inc).chains[1];
  for (const s of wspAlts(inc)) {
    if (s === cur || s.flt === 'dry' || (c2 && c2.src === s.id)) continue;
    const n = 1 + wspNeedRelay(s, wspChain(inc).hose);
    if (n > WS_RELAY_MAX + 1 || n > p) continue;
    const v = wspSrcEst(inc, s, n);
    if (v > bv) {
      bv = v;
      best = s;
    }
  }
  return best;
}
/** 水源組長的見底預警：水箱（含移動式水槽）照目前收支約 3 分鐘內見底時提醒 @param {Incident} inc @param {WaterPlan} w */
function wspWarnTank(inc, w) {
  if (w.tkW > S.t) return;
  const use = effLines(inc) * LPS,
    net = use - inflowOf(inc);
  if (net <= 0) return;
  const tp = tankPool(inc),
    left = tp[0] + (inc.dk && inc.dk.on ? inc.dk.v : 0),
    sec = left / net;
  if (sec > 0 && sec < 180) {
    w.tkW = S.t + 120;
    radio(
      inc,
      '水源組',
      '照目前用水，水箱約 ' +
        wspMMSS(sec) +
        ' 後見底。' +
        (tenderOn(inc) ? '建議請求第二台水庫車。' : '建議減少一線，或改接水量較大的水源。'),
    );
  }
}
/** 秒數顯示 m:ss @param {number} s */
const wspMMSS = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
