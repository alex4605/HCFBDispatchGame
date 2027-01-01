// 戰術指揮：火煙模擬（煙囪效應、通風路徑 Flow Path、熱煙層傳導預熱、外牆竄火 Auto-Exposure、毒性、漸進炭化與受困者狀況）
'use strict';
// 煙囪效應強度（0～約 1.2）：地上樓層數、火勢、頂部開口
function tacStack(B) {
  let mh = 0;
  for (const x of B.cells) if (x.h > mh) mh = x.h;
  return (
    Math.min(1.2, 0.25 + Math.min(1, (B.F - B.bf) / 10) * 0.5 + mh * 0.3 + (B.roof ? 0.25 : 0)) *
    (mh > 0.05 || B.cells.some((x) => x.ty === 'stair' && (x.s > 0.2 || (x.gh || 0) > 0.2)) ? 1 : 0)
  );
}
// 煙沿樓梯間竄到起火層以上三層以上：安全官提醒（一次）
function tacStackWarn(inc, B, stk) {
  if (B.stkW || !stk || B.F - B.bf < 4) return;
  const hi = B.cells.find(
    (x) =>
      x.f >= B.of + 3 &&
      x.ty !== 'stair' &&
      (x.s > 0.3 || (x.gh || 0) > 0.3) &&
      B.L.N[x.c].nb.some((o) => B.L.N[o].ty === 'stair'),
  );
  if (hi) {
    B.stkW = 1;
    radio(
      inc,
      '安全官',
      '煙囪效應：樓梯間的高溫濃煙已竄到 ' +
        tacFlr(B, hi.f) +
        '，請確認各層樓梯間防火門關閉' +
        (B.sp ? '、上方樓層住戶就地避難' : '') +
        '！',
    );
    tacEvt(inc, B, 'warn', '煙囪效應：煙熱竄至 ' + tacFlr(B, hi.f));
  }
}
// 通風路徑（Flow Path）：計算「進氣口 → 火源 → 排氣口」的氣流壓差路徑
// 沿火源朝排氣口的路徑會強力拉動熱煙與火舌加速延燒；上風進氣側則相對降溫
const TAC_ESET = new Set(),
  TAC_FP0 = { dIn: null, hotEdges: TAC_ESET, hotNodes: TAC_ESET };
function tacFlowPath(B, npv) {
  const W = B.W,
    F = B.F,
    N = B.cells.length,
    INF2 = 999;
  const dEx = (B._dEx && B._dEx.length === N ? B._dEx : (B._dEx = new Int16Array(N))).fill(INF2);
  const dIn = (B._dIn && B._dIn.length === N ? B._dIn : (B._dIn = new Int16Array(N))).fill(INF2);
  const qEx = [],
    qIn = [];
  const push = (arr, q, idx) => {
    if (arr[idx] > 0) {
      arr[idx] = 0;
      q.push(idx);
    }
  };
  if (!B.out) {
    for (const e of B.ents) {
      if (e.lock && B.ppvSide !== e.side) continue;
      const ef = tacEF(B, e);
      if (ef >= 0 && ef < F) {
        push(dIn, qIn, ef * W + e.c);
        // 大門沒關：下半部進氣、上半部排煙，也是一個排煙口
        if (tacDmFlow(B, e) && tacCel(B, ef, e.c).s > 0.12) push(dEx, qEx, ef * W + e.c);
      }
    }
    for (let i = 0; i < N; i++) {
      const x = B.cells[i],
        nd = B.L.N[x.c];
      if (x.vv || npv.has(i) || (nd.ty === 'stair' && x.f === F - 1 && B.roof)) push(dEx, qEx, i);
      if (x.v && !nd.court) {
        if (x.h > 0.12 || x.s > 0.28 || (x.gh || 0) > 0.2) push(dEx, qEx, i);
        if (x.h < 0.15 && x.s < 0.35) push(dIn, qIn, i);
      }
      if (nd.court && !nd.ev && x.f >= B.bf) {
        push(dIn, qIn, i);
        if (x.s > 0.2) push(dEx, qEx, i);
      }
    }
  }
  const bfs = (arr, q) => {
    let qi = 0;
    while (qi < q.length) {
      const i = q[qi++],
        d = arr[i] + 1,
        f = (i / W) | 0,
        c = i % W,
        nd = B.L.N[c];
      for (const o of tacNb(B, f, c)) {
        if (tacShut(B, f, c, o)) continue;
        const j = f * W + o;
        if (arr[j] > d) {
          arr[j] = d;
          q.push(j);
        }
      }
      if (nd.ty === 'stair' || nd.atr) {
        if (f + 1 < F) {
          const j = (f + 1) * W + c;
          if (arr[j] > d) {
            arr[j] = d;
            q.push(j);
          }
        }
        if (f > 0) {
          const j = (f - 1) * W + c;
          if (arr[j] > d) {
            arr[j] = d;
            q.push(j);
          }
        }
      }
    }
  };
  bfs(dEx, qEx);
  bfs(dIn, qIn);
  const hotEdges = new Set(),
    hotNodes = new Set();
  for (let i = 0; i < N; i++) {
    const x = B.cells[i];
    if (x.h < 0.22 && (x.gh || 0) < 0.35) continue;
    if (dEx[i] >= INF2) continue;
    const hasIn = dIn[i] < INF2 || x.v || B.ppv;
    if (!hasIn) continue;
    const f = (i / W) | 0,
      c = i % W,
      nd = B.L.N[c];
    for (const o of tacNb(B, f, c)) {
      if (tacShut(B, f, c, o)) continue;
      const j = f * W + o;
      if (dEx[j] < dEx[i]) {
        hotEdges.add(i * N + j);
        hotNodes.add(i);
        hotNodes.add(j);
      }
    }
    if ((nd.ty === 'stair' || nd.atr) && f + 1 < F) {
      const j = (f + 1) * W + c;
      if (dEx[j] < dEx[i]) {
        hotEdges.add(i * N + j);
        hotNodes.add(i);
        hotNodes.add(j);
      }
    }
  }
  return { dIn, hotEdges, hotNodes };
}
// 受困者吸入火災煙氣的惡化速度：CO（煙濃、缺氧時高）與 HCN（合成材質多的空間高）
function tacToxV(B, x) {
  const sm = Math.max(0, (18 - x.o2) / 6),
    co = (x.s * 700 + x.h * 1400 + (x.gh || 0) * 450) * (1 + sm),
    hf = x.ty === 'room' ? TAC_HCNK[tacK(B, x.f, x.c)] || 1 : 1,
    hcn = (x.s * 22 + x.h * 18) * hf;
  return (x.s * 0.0012 + Math.min(2, co / 800) * 0.002 + Math.min(2.5, hcn / 25) * 0.002) * tacLayTox(x);
}
// 靜止空間：無火、無煙、無熱煙氣、含氧正常、未濕未燒、無閃燃。對這種空間，主迴圈各項更新都是原值寫回，可整格略過（結果逐位元相同）
const tacQuiet = (x) =>
  x.h === 0 && x.s === 0 && x.gh === 0 && x.o2 === 20.9 && !x.wet && !(x.wmark > 0) && !x.bd && !x.fl;
// 同層相鄰空間配對（煙熱交換用）：佈局在 tacInit 後固定，第一次用到時依原本巢狀迴圈順序展開成平面陣列
// pf 樓層、pa/pb 兩側節點、pi/pj 兩側格索引、pst 樓梯旗標（1＝a 是樓梯、2＝b 是樓梯）
function tacPairs(B) {
  if (B._pp && B._pp.L === B.L) return B._pp;
  const W = B.W,
    F = B.F,
    pf = [],
    pa = [],
    pb = [],
    pst = [];
  for (let f = 0; f < F; f++)
    for (const n of B.L.N)
      for (const cc of tacNb(B, f, n.c)) {
        if (cc < n.c) continue;
        pf.push(f);
        pa.push(n.c);
        pb.push(cc);
        pst.push((n.ty === 'stair' ? 1 : 0) | (B.L.N[cc].ty === 'stair' ? 2 : 0));
      }
  const pi = pf.map((f, k) => f * W + pa[k]),
    pj = pf.map((f, k) => f * W + pb[k]);
  return (B._pp = {
    L: B.L,
    n: pf.length,
    pf: Int32Array.from(pf),
    pa: Int32Array.from(pa),
    pb: Int32Array.from(pb),
    pi: Int32Array.from(pi),
    pj: Int32Array.from(pj),
    pst: Uint8Array.from(pst),
  });
}
/**
 * 火煙計算這一幀共用的資料（tac-fire.js、tac-fire-spread.js、tac-fire-smoke.js）
 * dh 各空間這一幀增加的火勢；npv 負壓排煙、dcN 門控的位置；pset 正壓送風路徑；fp 通風路徑
 * @typedef {{ inc: any, B: any, dt: number, dh: Float32Array, W: number, F: number, N: number, npv: Set<number>, dcN: Set<number>, pset: any, fp: any, thinWall: boolean }} FireCtx
 */
// 火煙動態：成長、延燒、閃燃、通風路徑、熱煙層傳導、外牆竄火、漸進炭化、排煙、受困者存活
function tacFire(inc, B, dt) {
  const N = B.cells.length,
    dh = (B._dh && B._dh.length === N ? B._dh : (B._dh = new Float32Array(N))).fill(0);
  tacFDStep(inc, B, dt);
  tacExtFire(inc, B, dt);
  const { npv, dcN } = tacFireVent(inc, B, dt);
  /** @type {FireCtx} */
  const X = {
    inc,
    B,
    dt,
    dh,
    W: B.W,
    F: B.F,
    N,
    npv,
    dcN,
    pset: B.ppvS || TAC_ESET,
    fp: B.fp || TAC_FP0,
    thinWall: !!(B.thin || B.L.thinW || B.radd),
  };
  for (let idx = 0; idx < N; idx++) if (!tacQuiet(B.cells[idx])) tacFireCell(X, B.cells[idx], idx);
  if (B.out) tacRadiant(inc, B, dt, dh); // 露天輻射熱（tac-outdoor.js）
  tacFireApply(X);
  const stk = B.out ? 0 : tacStack(B);
  tacSmokeFlow(X, stk);
  tacWallSmoke(B, dt); // 燒穿的牆
  tacSmokeRise(X, stk);
  tacStackWarn(inc, B, stk);
  tacFirePathWarn(X);
  const fan = tacVentFans(X);
  for (let idx = 0; idx < N; idx++) {
    const x = B.cells[idx];
    if (tacQuiet(x) && !x.emb && !(x.vic > 0)) continue; // 無煙可排、無餘燼、無受困者：本段全為原值寫回
    const out = tacSmokeOut(X, x, idx, fan);
    if (x.ty === 'room') tacEmberStep(X, x);
    x.s = Math.max(0, Math.min(1, x.s - dt * out * Math.max(0.3, x.s) * 2));
    if (x.vic > 0) tacVicHarm(X, x);
  }
}
/** 排煙開口提醒、負壓排煙與門控的位置，並定期更新送風與通風路徑 */
function tacFireVent(inc, B, dt) {
  const W = B.W;
  let openings = B.roof;
  for (const x of B.cells) if (x.v) openings++;
  if (B.ppv && !openings && !B.ppvW) {
    B.ppvW = 1;
    radio(inc, '安全官', '正壓排煙中但建物沒有排煙開口，請先建立出風口！');
  }
  // 負壓排煙與門控的位置（每幀由小組狀態算出）
  const npv = new Set(),
    dcN = new Set(),
    dcS = new Set();
  for (const q of B.sq) {
    if (q.down || q.mt) continue;
    if (q.task === 'npv' && q.f === q.tf && q.c === q.tc && tacIn(q)) npv.add(q.f * W + q.c);
    if (q.task === 'dctrl') {
      if (tacIn(q) && q.f === q.tf && q.c === q.tc) dcN.add(q.f * W + q.c);
      else if (!tacIn(q) && q.side === q.dside) dcS.add(q.dside);
    }
  }
  B.npvS = npv;
  B.dcS = dcS;
  B.dcN = dcN;
  // 定期更新正壓送風路徑與通風路徑（Flow Path）
  B.ppvT = (B.ppvT || 0) - dt;
  if (B.ppvT <= 0) {
    B.ppvT = 0.5;
    B.ppvS = tacPpvSet(B);
    B.fp = tacFlowPath(B, npv);
    tacDoorMainWarn(inc, B);
  }
  return { npv, dcN };
}
/** 一個空間的火勢：含氧、撒水、炭化、成長、閃燃、延燒 @param {FireCtx} X @param {any} x @param {number} idx */
function tacFireCell(X, x, idx) {
  const { B, dt, F } = X,
    onFP = X.fp.hotNodes.has(idx),
    oa = tacOpenAir(B, x); // 露天：空氣隨時補充，含氧量不會下降
  tacFireAir(X, x, idx, onFP, oa);
  if (x.ty === 'stair') {
    // 樓梯間不自燃，但會吸收與冷卻湧入的高溫熱煙層
    x.gh = Math.max(0, (x.gh || 0) - dt * (0.035 + (x.wet ? 0.25 : 0) + (x.f === F - 1 && B.roof ? 0.12 : 0)));
    // 爆炸、爆燃把火帶進樓梯間：沒有東西可燒，十幾秒就熄
    if (x.h > 0) x.h = Math.max(0, x.h - dt * 0.05);
    return;
  }
  if (B.spk) tacFireSprinkler(X, x);
  tacFireDamage(X, x);
  tacFireGrow(X, x, idx, onFP, oa);
  tacFireFlash(X, x, oa);
  tacFirePreheat(X, x, idx, oa);
  // 水平與垂直延燒：射水中的猛烈火室改為大幅衰減（而非瞬間歸零）
  if (x.h > 0.45 && (!x.wet || x.h > 0.6)) {
    const srcW = x.spkOn ? 0.12 : x.wet ? 0.32 : 1;
    tacSpreadDoors(X, x, idx, srcW);
    tacSpreadWalls(X, x, srcW);
    if (x.f + 1 < F) tacSpreadUp(X, x, srcW);
  }
}
/** 含氧量、射水濕漬與煙燻 */
function tacFireAir(X, x, idx, onFP, oa) {
  const { B, dt, npv } = X;
  // 含氧量：火燒與濃煙消耗，開口與通風路徑越多回復越快（8% 以下幾乎無法燃燒）
  const op = x.v || x.vv || npv.has(idx) || tacDmAt(B, x);
  // 無火無煙時 tg 恆為 20.9，不必判斷房間是否密閉
  const sealed =
    (x.h > 0 || x.s > 0) &&
    !op &&
    x.ty === 'room' &&
    tacNb(B, x.f, x.c).every((o) => tacShut(B, x.f, x.c, o) || B.lk.has(tacDK(B, x.f, x.c, o)));
  const tg = oa
    ? 20.9
    : Math.max(8, 20.9 - (sealed ? x.h * 10.5 + x.s * 8 : (x.h * 7 + x.s * 7) * (op ? 0.32 : onFP ? 0.55 : 1)));
  x.o2 += (tg - x.o2) * Math.min(1, dt * (onFP ? 0.45 : 0.3));
  // 射水濕漬追蹤（水線與撒水累積，高溫烘烤緩慢蒸發）
  if (x.wet) x.wmark = Math.min(1, (x.wmark || 0) + dt * 0.14);
  else if (x.wmark > 0) x.wmark = Math.max(0, x.wmark - dt * (0.0025 + x.h * 0.025 + (x.gh || 0) * 0.01));
  // 煙燻度累積（不可逆）：長期遭高濃煙或高溫熱煙灌入即留下煙燻暗化
  if (x.s > 0.32 || (x.gh || 0) > 0.22)
    x.soot = Math.min(
      1,
      (x.soot || 0) + dt * (Math.max(0, x.s - 0.3) * 0.0045 + Math.max(0, (x.gh || 0) - 0.2) * 0.014 + x.h * 0.018),
    );
}
/** 自動撒水設備 */
function tacFireSprinkler(X, x) {
  const { inc, B, dt } = X;
  // 自動撒水設備：房間溫度升高（h>.25）時撒水頭動作，壓制火勢、大幅阻止延燒；送水口加壓時效果較好
  if (B.spk.ok && x.ty === 'room' && x.f >= B.bf && x.h > 0.25 && x.fu > 0) {
    if (!x.spkOn) {
      x.spkOn = 1;
      if (!B.spk.fl[x.f]) {
        B.spk.fl[x.f] = 1;
        radio(inc, '受理', '火警受信總機顯示' + tacFlr(B, x.f) + '撒水頭動作。');
        tacEvt(inc, B, 'milestone', tacFlr(B, x.f) + '撒水頭動作');
      }
    }
    x.wet = 1;
    x.wmark = Math.min(1, (x.wmark || 0) + dt * 0.1);
    tacWaterAdd(B, x, dt * 0.4);
    if (x.h > 0.32) x.h = Math.max(0.32, x.h - dt * (x.h > 0.85 ? 0.004 : 0.01) * (B.sp && B.sp.on ? 1.5 : 1));
  }
}
/** 炭化與窗戶受熱破裂 */
function tacFireDamage(X, x) {
  const { inc, B, dt } = X,
    nd = B.L.N[x.c];
  if (x.h > 0.2) {
    x.bd = 1;
    x.ovh = 0;
  }
  // 漸進炭化度（不可逆）：隨火勢平方與時間累積；燃料耗盡同步拉高炭化
  if (x.h > 0.12) x.char = Math.min(1, (x.char || 0) + dt * x.h * x.h * 0.024 * (x.gr ? 3.5 : 1));
  if (x.bd && x.fu < 0.45) x.char = Math.max(x.char || 0, Math.min(1, (1 - x.fu / 0.45) * 0.9));
  // 窗戶受熱：高溫先龜裂；猛烈燃燒時玻璃爆裂成開口（自然排煙、也讓火吃到新鮮空氣並造成外牆竄火）
  if (x.h > 0.55 && !x.wcr && nd.win && x.f >= B.bf) x.wcr = 1;
  // 一般單層玻璃在 400～600 °C 持續幾分鐘就會掉落：約 550 °C 要 20 分鐘，全面燃燒 6 分鐘左右（現場時間）
  if (x.h > 0.62 && !x.v && x.wcr && nd.win && x.f >= B.bf && rng() < dt * (0.008 + 0.05 * (x.h - 0.62))) {
    x.v = 1;
    tacSfx(B, 'glassB');
    radio(inc, '安全官', tacNm(B, x.f, x.c) + '窗戶受熱爆裂，濃煙火舌竄出窗外！');
  }
}
/** 火勢成長、燃料消耗、發煙與上層熱煙氣 */
function tacFireGrow(X, x, idx, onFP, oa) {
  const { B, dt, W, dcN, pset } = X;
  if (x.fu > 0 && x.h > 0.02) {
    let ox =
      0.45 +
      0.55 * x.v +
      (x.v && pset.has(idx) ? 0.6 : 0) +
      (x.vv ? 0.2 : 0) +
      (onFP && !x.v ? 0.32 : 0) -
      (x.s > 0.85 && !x.v && !onFP ? 0.2 : 0);
    if (dcN.size && tacNb(B, x.f, x.c).some((o) => dcN.has(x.f * W + o))) ox -= 0.3;
    ox = Math.max(0.05, ox) * Math.max(0.15, Math.min(1.15, (x.o2 - 9) / 11));
    // 燃料衰退曲線：殘餘燃料 < 20% 時火勢上限自然平緩衰退至悶燒焦炭
    const fcap = x.fu < 0.2 ? Math.max(0.18, x.fu / 0.2) : 1;
    if (!x.wet) {
      if (x.h < fcap)
        x.h = Math.min(fcap, x.h + dt * (0.0043 + 0.03 * x.h * (1 - x.h * 0.5)) * ox * B.fk * x.fk * (x.dw ? 0.35 : 1));
      else x.h = Math.max(fcap, x.h - dt * 0.008);
    }
    x.fu = Math.max(0, x.fu - dt * x.h * 0.0028 * (x.gr ? 4 : 1));
  } else if (x.fu <= 0) x.h = Math.max(0, x.h - dt * 0.018);
  x.s = Math.min(1, x.s + dt * x.h * 0.09 * (x.fin !== undefined ? TAC_FINM[x.fin].sm : 1)); // 可燃裝潢發煙多
  // 空間上層熱氣體強度 gh：起火室直接拉升，並隨輻射／冷卻／排煙／射水衰減
  x.gh = Math.max(
    x.h * 0.95,
    Math.max(
      0,
      (x.gh || 0) - dt * (0.045 + (x.wet ? 0.32 : 0) + (x.v ? 0.04 : 0) + (x.vv ? 0.1 : 0) + (oa ? 0.22 : 0)),
    ),
  );
}
/** 閃燃 */
function tacFireFlash(X, x, oa) {
  const { inc, B } = X;
  if (!oa && !x.fl && !x.vv && x.h > (x.fin !== undefined ? TAC_FINM[x.fin].fo : 0.82) && x.s > 0.7 && !x.wet) {
    x.fl = 1;
    x.h = 1;
    x.gh = 1;
    x.char = Math.max(x.char || 0, 0.68);
    x.soot = Math.max(x.soot || 0, 0.82); // 閃燃只發生在有牆、有頂的空間；可燃裝潢的門檻較低
    tacSfx(B, 'fo');
    radio(inc, '安全官', tacNm(B, x.f, x.c) + '發生閃燃！');
    const crew = B.sq.some((q) => q.f === x.f && q.c === x.c && !q.down);
    if (crew) B.foN = (B.foN || 0) + 1;
    tacEvt(inc, B, 'danger', tacNm(B, x.f, x.c) + '閃燃' + (crew ? '（有小組在內）' : ''), crew, [x.f, x.c]);
    for (const q of B.sq)
      if (q.f === x.f && q.c === x.c && q.ty !== 'robot' && !q.down) {
        q.hp = Math.max(0.2, q.hp - 0.4);
        if (q.hp < 0.3) tacDown(inc, B, q, '遭遇閃燃');
      }
  }
  if (x.fl && x.h < 0.25) x.fl = 0;
}
