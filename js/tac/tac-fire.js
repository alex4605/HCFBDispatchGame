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
  TAC_FP0 = { dEx: null, dIn: null, hotEdges: TAC_ESET, hotNodes: TAC_ESET };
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
      if (ef >= 0 && ef < F) push(dIn, qIn, ef * W + e.c);
    }
    for (let i = 0; i < N; i++) {
      const x = B.cells[i],
        nd = B.L.N[x.c];
      if (x.vv || npv.has(i) || (nd.ty === 'stair' && x.f === F - 1 && B.roof)) push(dEx, qEx, i);
      if (x.v && !nd.court) {
        if (x.h > 0.12 || x.s > 0.28 || (x.gh || 0) > 0.2) push(dEx, qEx, i);
        if (x.h < 0.15 && x.s < 0.35) push(dIn, qIn, i);
      }
      if (nd.court && x.f >= B.bf) {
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
  return { dEx, dIn, hotEdges, hotNodes };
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
// 火煙動態：成長、延燒、閃燃、通風路徑、熱煙層傳導、外牆竄火、漸進炭化、排煙、受困者存活
function tacFire(inc, B, dt) {
  const W = B.W,
    F = B.F,
    N = B.cells.length,
    dh = (B._dh && B._dh.length === N ? B._dh : (B._dh = new Float32Array(N))).fill(0);
  tacFDStep(inc, B, dt);
  tacExtFire(inc, B, dt);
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
  }
  const pset = B.ppvS || TAC_ESET,
    fp = B.fp || TAC_FP0;
  const thinWall = !!(B.thin || B.L.thinW);
  for (let idx = 0; idx < N; idx++) {
    const x = B.cells[idx];
    if (tacQuiet(x)) continue;
    const nd = B.L.N[x.c];
    // 含氧量：火燒與濃煙消耗，開口與通風路徑越多回復越快（8% 以下幾乎無法燃燒）
    const op = x.v || x.vv || npv.has(idx);
    const onFP = fp.hotNodes.has(idx);
    // 無火無煙時 tg 恆為 20.9，不必判斷房間是否密閉
    const sealed =
      (x.h > 0 || x.s > 0) &&
      !op &&
      x.ty === 'room' &&
      tacNb(B, x.f, x.c).every((o) => tacShut(B, x.f, x.c, o) || B.lk.has(tacDK(B, x.f, x.c, o)));
    const oa = tacOpenAir(B, x); // 露天：空氣隨時補充，含氧量不會下降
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
    if (x.ty === 'stair') {
      // 樓梯間不自燃，但會吸收與冷卻湧入的高溫熱煙層
      x.gh = Math.max(0, (x.gh || 0) - dt * (0.035 + (x.wet ? 0.25 : 0) + (x.f === F - 1 && B.roof ? 0.12 : 0)));
      continue;
    }
    // 自動撒水設備：房間溫度升高（h>.25）時撒水頭動作，壓制火勢、大幅阻止延燒；送水口加壓時效果較好
    if (B.spk && B.spk.ok && x.ty === 'room' && x.f >= B.bf && x.h > 0.25 && x.fu > 0) {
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
      if (x.h > 0.32) x.h = Math.max(0.32, x.h - dt * (x.h > 0.85 ? 0.004 : 0.01) * (B.sp && B.sp.on ? 1.5 : 1));
    }
    if (x.h > 0.2) {
      x.bd = 1;
      x.ovh = 0;
    }
    // 漸進炭化度（不可逆）：隨火勢平方與時間累積；燃料耗盡同步拉高炭化
    if (x.h > 0.12) x.char = Math.min(1, (x.char || 0) + dt * x.h * x.h * 0.024 * (x.gr ? 3.5 : 1));
    if (x.bd && x.fu < 0.45) x.char = Math.max(x.char || 0, Math.min(1, (1 - x.fu / 0.45) * 0.9));
    // 窗戶受熱：高溫先龜裂；猛烈燃燒時玻璃爆裂成開口（自然排煙、也讓火吃到新鮮空氣並造成外牆竄火）
    if (x.h > 0.55 && !x.wcr && nd.win && x.f >= B.bf) x.wcr = 1;
    if (x.h > 0.9 && !x.v && x.wcr && nd.win && x.f >= B.bf && rng() < dt * 0.014) {
      x.v = 1;
      tacSfx(B, 'glassB');
      radio(inc, '安全官', tacNm(B, x.f, x.c) + '窗戶受熱爆裂，濃煙火舌竄出窗外！');
    }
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
          x.h = Math.min(
            fcap,
            x.h + dt * (0.0043 + 0.03 * x.h * (1 - x.h * 0.5)) * ox * B.fk * x.fk * (x.dw ? 0.35 : 1),
          );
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
    // 滾燃／熱煙層預熱：非起火或低火室若持續充斥高溫低沉熱煙（gh > .36, 煙層壓低），會對可燃物預熱甚至引燃
    if (!oa && x.fu > 0 && x.h < 0.25 && (x.gh || 0) > 0.36 && x.s > 0.42 && tacLayV(x) < 0.58) {
      const wProt = x.wet ? 0.18 : (x.wmark || 0) > 0.4 ? 0.55 : 1;
      dh[idx] += dt * 0.0058 * ((x.gh || 0) - 0.34) * (1 - tacLayV(x)) * wProt;
    }
    // 挑空：熱氣與火焰經電扶梯／中庭開口直接往上層竄
    if (nd.atr && x.f + 1 < F && (x.h > 0.25 || (x.gh || 0) > 0.45)) {
      const srcW = x.spkOn ? 0.15 : x.wet ? 0.35 : 1;
      dh[(x.f + 1) * W + x.c] += dt * 0.014 * Math.max(x.h - 0.25, ((x.gh || 0) - 0.45) * 0.6) * srcW;
    }
    // 水平與垂直延燒：射水中的猛烈火室改為大幅衰減（而非瞬間歸零）
    if (x.h > 0.45 && (!x.wet || x.h > 0.6)) {
      const srcW = x.spkOn ? 0.12 : x.wet ? 0.32 : 1;
      for (const cc of tacNb(B, x.f, x.c)) {
        const j = x.f * W + cc,
          nb = B.cells[j];
        if (nb.fu <= 0) continue;
        const opA = tacOpn(B, x.c, cc, x.f),
          sh = !opA && tacShut(B, x.f, x.c, cc),
          lc = !opA && !sh && tacLeakC(B, x.f, x.c, cc);
        // 無牆開放開口（天花板射流無門楣阻擋，約 2.0x）vs 一般開門（1.0x）vs 漏煙門（0.55x）vs 密閉門（0.16x）
        const baseK = opA ? 0.0135 : sh ? 0.0011 : lc ? 0.0038 : 0.0068;
        // 通風路徑（Flow Path）導向：順排氣路徑拉火 1.85x，逆向進氣側抑制為 0.65x
        const fpF = fp.hotEdges.has(idx * N + j) ? 1.85 : fp.dIn && fp.dIn[j] < fp.dIn[idx] ? 0.65 : 1;
        const nbW = nb.wet ? 0.18 : (nb.wmark || 0) > 0.4 ? 0.55 : 1;
        dh[j] += dt * baseK * (x.h - 0.45) * srcW * nbW * fpF * (B.wind ? tacWF(B, x.c, cc) : 1) * (nb.gr ? 2.5 : 1);
        // 關著的門持續受熱：塑膠門熔毀、玻璃破裂、木門燒穿、鐵門變形卡死
        if (!opA && B.cd.has(tacDK(B, x.f, x.c, cc))) tacDoorHeat(inc, B, x, cc, dt);
      }
      // 隔牆穿燒：跳過地下室打通（nbO）與 1F 店面打通（nb1）；輕隔間／鐵皮／木板套房穿燒極快
      for (const cc of nd.wl) {
        if ((x.f < B.bf && nd.nbO && nd.nbO.includes(cc)) || (x.f === B.bf && nd.nb1 && nd.nb1.includes(cc))) continue;
        if (!B.out && B.wmat) {
          tacWallHeat(inc, B, dt, dh, x, cc, srcW);
          continue;
        } // 室內：依牆體材質的防火時效與熱傳導（tac-wall.js）
        const nb = B.cells[x.f * W + cc];
        if (nb.fu > 0) {
          const nbW = nb.wet ? 0.18 : (nb.wmark || 0) > 0.4 ? 0.55 : 1;
          dh[x.f * W + cc] +=
            dt * (thinWall ? 0.0058 : 0.0009) * (B.out && B.L.N[cc].walled ? 0.45 : 1) * (x.h - 0.4) * srcW * nbW;
        }
      }
      // 垂直延燒：區分外牆竄火（Auto-Exposure）與樓板熱傳導
      if (x.f + 1 < F) {
        const uj = (x.f + 1) * W + x.c,
          up = B.cells[uj],
          upNd = B.L.N[x.c];
        if (up.fu > 0) {
          const upW = up.wet ? 0.2 : (up.wmark || 0) > 0.4 ? 0.55 : 1;
          if (nd.win && x.f >= B.bf && (x.v || x.wcr)) {
            // 外牆竄火（Auto-Exposure）：火焰出窗舔燒上層窗戶
            if (x.v) {
              if (upNd.win) {
                up.ae = Math.min(1, (up.ae || 0) + dt * 0.022 * (x.h - 0.45) * srcW * upW);
                if (up.ae > 0.14 && !up.wcr) up.wcr = 1;
                if (up.ae > 0.35 && !up.v) {
                  up.v = 1;
                  tacSfx(B, 'glassB');
                  radio(inc, '安全官', tacNm(B, x.f, x.c) + '火舌沿外牆上竄，烤破' + tacNm(B, x.f + 1, x.c) + '窗戶！');
                }
              }
              dh[uj] += dt * (up.v ? 0.0085 : 0.002) * (x.h - 0.5) * srcW * upW;
            } else dh[uj] += dt * 0.001 * (x.h - 0.55) * srcW * upW;
          } else {
            // 無窗室內樓板：一般 RC 鋼筋混凝土樓板極慢；鐵皮／木造夾層較快
            dh[uj] += dt * (thinWall ? 0.0024 : 0.00035) * (x.h - 0.5) * srcW * upW;
          }
        }
      }
    }
  }
  if (B.out) tacRadiant(inc, B, dt, dh); // 露天輻射熱（tac-out.js）
  for (let i = 0; i < dh.length; i++)
    if (dh[i] > 0) {
      const x = B.cells[i];
      // 未起火空間需先累積預熱達燃點門檻（室外有牆建物門檻較高，射水會降溫）
      if (x.h < 0.02) {
        x.pre = (x.pre || 0) + dh[i] * (x.wet ? 0.2 : (x.wmark || 0) > 0.4 ? 0.55 : 1);
        if (x.pre < (B.out && B.L.N[x.c].walled ? 0.08 : 0.05)) continue;
      }
      x.h = Math.min(1, Math.max(x.h, 0.02) + dh[i]);
    }
  for (const x of B.cells) {
    if (x.pre > 0 && x.h < 0.02)
      x.pre = Math.max(0, x.pre - dt * (x.wet ? 0.012 : (x.wmark || 0) > 0.4 ? 0.003 : 0.0006));
    if (x.ae > 0 && !x.v) {
      const dn = x.f > B.bf ? B.cells[(x.f - 1) * W + x.c] : null;
      if (x.wet || !dn || !dn.v || dn.h < 0.45) x.ae = Math.max(0, x.ae - dt * (x.wet ? 0.035 : 0.006));
    }
  }
  // 煙與高溫熱煙氣（gh）流動：同層經門／開放口交換（含通風路徑加速），樓梯間與挑空區往上竄（煙囪效應同步帶熱）
  const stk = B.out ? 0 : tacStack(B),
    midF = B.bf + (F - B.bf) / 2;
  const PP = tacPairs(B);
  for (let p = 0; p < PP.n; p++) {
    const ia = PP.pi[p],
      ib = PP.pj[p],
      a = B.cells[ia],
      b = B.cells[ib];
    if (a.s === b.s && (a.gh || 0) === (b.gh || 0)) continue; // 兩側煙與熱煙氣相同：交換量為 0，略過門窗狀態查詢
    const f = PP.pf[p],
      na = PP.pa[p],
      cc = PP.pb[p];
    const opA = tacOpn(B, na, cc, f),
      sh = !opA && tacShut(B, f, na, cc),
      lc = !opA && !sh && tacLeakC(B, f, na, cc);
    let k = opA ? 0.42 : sh ? 0.035 : lc ? 0.14 : 0.25;
    if (stk && f >= midF) {
      const sa = PP.pst[p] & 1,
        sb = PP.pst[p] & 2;
      if ((sa && a.s > b.s) || (sb && b.s > a.s)) k *= 1 + stk * 0.85;
    }
    if (B.out && B.wind) k *= a.s > b.s ? tacWF(B, na, cc) : tacWF(B, cc, na);
    // 通風路徑（Flow Path）加速熱煙流往排氣口方向
    const fpAB = fp.hotEdges.has(ia * N + ib),
      fpBA = fp.hotEdges.has(ib * N + ia);
    const kS = k * (fpAB && a.s >= b.s ? 1.9 : fpBA && b.s >= a.s ? 1.9 : 1);
    const m = (a.s - b.s) * dt * kS;
    a.s -= m;
    b.s += m;
    // 熱煙氣（gh）對流交換：開門／開放空間與通風路徑下熱氣迅速湧出；防火門關上可大幅阻隔
    const kG =
      (opA ? 0.38 : sh ? 0.015 : lc ? 0.11 : 0.22) *
      (fpAB && (a.gh || 0) >= (b.gh || 0) ? 1.85 : fpBA && (b.gh || 0) >= (a.gh || 0) ? 1.85 : 1);
    const mg = ((a.gh || 0) - (b.gh || 0)) * dt * kG;
    if (mg > 0) {
      b.gh = Math.min(1, (b.gh || 0) + mg);
      a.gh = Math.max(a.h * 0.9, (a.gh || 0) - mg * 0.35);
    } else if (mg < 0) {
      a.gh = Math.min(1, (a.gh || 0) - mg);
      b.gh = Math.max(b.h * 0.9, (b.gh || 0) + mg * 0.35);
    }
  }
  tacWallSmoke(B, dt); // 燒穿的牆
  // 樓梯間與挑空區垂直煙柱與熱柱（煙囪效應）
  for (const n of B.L.N)
    if (n.ty === 'stair' || n.atr)
      for (let f = 0; f < F - 1; f++) {
        const a = B.cells[f * W + n.c],
          b = B.cells[(f + 1) * W + n.c];
        const ms = a.s * dt * (n.atr ? 0.32 : 0.2) * (n.atr ? 1 : 0.6 + stk) * (1 - b.s);
        a.s -= ms;
        b.s += ms;
        if ((a.gh || 0) > 0.08) {
          const mg = (a.gh || 0) * dt * (n.atr ? 0.42 : 0.18 + stk * 0.24) * (1 - (b.gh || 0));
          b.gh = Math.min(1, (b.gh || 0) + mg);
          a.gh = Math.max(a.h * 0.9, (a.gh || 0) - mg * 0.3);
        }
      }
  tacStackWarn(inc, B, stk);
  // 通風路徑拉火提醒（一次）：當未壓制的猛烈火勢沿通風路徑往相鄰空間拉動熱煙
  if (!B.fpWarn && !B.out && fp.hotEdges.size >= 2) {
    for (const e of fp.hotEdges) {
      const sa = (e / N) | 0,
        sb = e % N,
        ca = B.cells[sa],
        cb = B.cells[sb];
      if (ca.h > 0.45 && !ca.wet && cb.h < 0.2 && (cb.gh || 0) > 0.32) {
        B.fpWarn = 1;
        radio(
          inc,
          '安全官',
          '通風路徑成形！' +
            tacNm(B, ca.f, ca.c) +
            '的高溫火煙正被拉往' +
            tacNm(B, cb.f, cb.c) +
            '方向，請關門控煙或盡快壓制火點！',
        );
        tacEvt(inc, B, 'warn', '通風路徑拉火：' + tacNm(B, ca.f, ca.c) + '→' + tacNm(B, cb.f, cb.c));
        break;
      }
    }
  }
  let ppvM = 1,
    ppvCool = 0,
    npvM = 1,
    npvCool = 0;
  const rvSet = new Set();
  for (const q of B.sq) {
    if (q.down || !q.vcfg) continue;
    if (q.task === 'ppv') {
      const pm = (q.vcfg.ventMult || 1) + (q.vcfg.portFanQuiet ? 0.12 : 0);
      if (pm > ppvM) ppvM = pm;
      if (q.vcfg.ventCool) ppvCool = 1;
    }
    if (q.task === 'npv' && tacIn(q)) {
      if ((q.vcfg.ventMult || 1) > npvM) npvM = q.vcfg.ventMult;
      if (q.vcfg.ventCool) npvCool = 1;
    }
    if (q.ty === 'robot' && q.vcfg.roboVent && tacIn(q)) rvSet.add(q.f * W + q.c);
  }
  for (let idx = 0; idx < N; idx++) {
    const x = B.cells[idx];
    if (tacQuiet(x) && !x.emb && !(x.vic > 0)) continue; // 無煙可排、無餘燼、無受困者：本段全為原值寫回
    let out = tacOpenAir(B, x) ? tacOutSmokeOut(B) : 0.004; // 露天的煙順風飄散
    const onP = pset.has(idx);
    if (x.v) out += 0.1 + (onP ? 0.18 * ppvM : 0);
    if (onP) out += 0.08 * ppvM;
    if (onP && ppvCool) {
      if (x.h > 0.04) x.h = Math.max(0.02, x.h - dt * 0.018);
      x.gh = Math.max(0, (x.gh || 0) - dt * 0.045);
    }
    if (rvSet.has(idx)) {
      out += 0.28;
      if (x.h > 0.04) x.h = Math.max(0.02, x.h - dt * 0.015);
      x.gh = Math.max(0, (x.gh || 0) - dt * 0.045);
    }
    if (x.ty === 'stair' && x.f === F - 1 && B.roof) out += 0.25;
    if (x.vv) out += 0.3;
    if (npv.has(idx)) {
      out += 0.35 * npvM;
      if (npvCool) {
        if (x.h > 0.04) x.h = Math.max(0.02, x.h - dt * 0.022);
        x.gh = Math.max(0, (x.gh || 0) - dt * 0.055);
      }
    } else if (npv.size && tacNb(B, x.f, x.c).some((o) => npv.has(x.f * W + o) && !tacShut(B, x.f, x.c, o)))
      out += 0.1 * npvM;
    // 餘燼：燒過、撲滅後還有可燃物，沒做殘火處理就留著；沒人在場時偶爾復燃
    if (x.ty === 'room') {
      if (x.bd && x.h < 0.02 && x.fu > 0.1 && !x.ovh && !x.emb) {
        x.emb = 1;
        x.embT = x.li ? 420 : x.deep ? 300 : x.gr ? 30 : 150;
      }
      if (x.emb && (x.embT -= dt) <= 0) {
        x.emb = 0;
        x.ovh = 1;
      }
      if (
        x.emb &&
        x.h < 0.02 &&
        !B.sq.some((q) => q.f === x.f && q.c === x.c) &&
        rng() < dt * (x.li ? 0.012 : x.deep ? 0.005 : 0.0015)
      ) {
        x.h = x.li ? 0.3 : 0.15;
        x.emb = 0;
        x.dw = 0;
        radio(
          inc,
          '安全官',
          tacNm(B, x.f, x.c) + (x.li ? '鋰電池熱失控復燃！需持續大量灌水冷卻。' : '殘火復燃！請派員殘火處理。'),
        );
        B.rkN = (B.rkN || 0) + 1;
        tacEvt(inc, B, 'warn', tacNm(B, x.f, x.c) + '殘火復燃');
      }
    }
    x.s = Math.max(0, Math.min(1, x.s - dt * out * Math.max(0.3, x.s) * 2));
    if (x.vic > 0) {
      x.vh = Math.min(
        1,
        x.vh - dt * (tacToxV(B, x) + Math.max(0, Math.max(x.h, (x.gh || 0) * 0.7) - 0.35) * 0.03 + tacTrauma(B, x)),
      );
      if (x.vh <= 0) {
        B.lost += x.vic;
        S.rep -= 3 * x.vic;
        radio(inc, '受理', tacNm(B, x.f, x.c) + '受困者 ' + x.vic + ' 名罹難（評鑑 -' + 3 * x.vic + '）。');
        x.vic = 0;
        if (S.rep <= 0) {
          S.rep = 0;
          S.over = true;
        }
      }
    }
  }
}
