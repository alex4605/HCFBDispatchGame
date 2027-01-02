// 火煙模擬（續）：熱煙層預熱、經門窗與牆體延燒、外牆竄火與樓板導熱、把累積的熱量寫回各空間
'use strict';

/** 熱煙層預熱鄰近可燃物、挑空往上竄 @param {FireCtx} X @param {any} x @param {number} idx @param {boolean} oa 露天 */
function tacFirePreheat(X, x, idx, oa) {
  const { B, dt, dh, W, F } = X,
    nd = B.L.N[x.c];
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
}
/** 同層經門與開口延燒，關著的門持續受熱 @param {FireCtx} X @param {any} x @param {number} idx @param {number} srcW 射水或撒水對火源的壓制 */
function tacSpreadDoors(X, x, idx, srcW) {
  const { inc, B, dt, dh, W, N, fp } = X;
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
}
/** 隔牆穿燒 @param {FireCtx} X @param {any} x @param {number} srcW */
function tacSpreadWalls(X, x, srcW) {
  const { inc, B, dt, dh, W, thinWall } = X,
    nd = B.L.N[x.c];
  // 隔牆穿燒：跳過地下室打通（nbO）與 1F 店面打通（nb1）；輕隔間／鐵皮／木板套房穿燒極快
  for (const cc of nd.wl) {
    if (
      (x.f < B.bf && nd.nbO && nd.nbO.includes(cc)) ||
      (x.f === B.bf && nd.nb1 && nd.nb1.includes(cc)) ||
      (x.f > B.bf && nd.nbF && nd.nbF[x.f] && nd.nbF[x.f].includes(cc))
    )
      continue;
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
}
/** 往上一層延燒：外牆竄火與樓板熱傳導 @param {FireCtx} X @param {any} x @param {number} srcW */
function tacSpreadUp(X, x, srcW) {
  const { inc, B, dt, dh, W, thinWall } = X,
    nd = B.L.N[x.c];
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
            if (tacSayGap(B, 'ae', 45))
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
/** 把這一幀累積的熱量寫回：未起火空間先預熱到燃點才起火；預熱與外牆受熱隨時間消退 @param {FireCtx} X */
function tacFireApply(X) {
  const { B, dt, dh, W } = X;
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
    // 已經起火：累積的預熱用掉了，撲滅後要重新受熱才會再被隔壁引燃（和屋頂分區的算法一致）
    if (x.h >= 0.02) x.pre = 0;
    if (x.pre > 0 && x.h < 0.02)
      x.pre = Math.max(0, x.pre - dt * (x.wet ? 0.012 : (x.wmark || 0) > 0.4 ? 0.003 : 0.0006));
    if (x.ae > 0 && !x.v) {
      const dn = x.f > B.bf ? B.cells[(x.f - 1) * W + x.c] : null;
      if (x.wet || !dn || !dn.v || dn.h < 0.45) x.ae = Math.max(0, x.ae - dt * (x.wet ? 0.035 : 0.006));
    }
  }
}
