// 傷患集結處與現場醫療區的傷患：躺著、坐著等車的每一位都畫出來，人數和等級就是 B.pts
// 街廓圖（tac-stn-spots.js）與道路現場（road/tac-road-spots.js）共用
'use strict';

/** 檢傷等級的順序與顏色 @type {Record<string, [number, string]>} */
const TAC_CCP_SEV = { red: [0, '#e2564f'], yellow: [1, '#e9a13b'], green: [2, '#5dcaa5'] };

/** 依輕重排好；同一級先到的在前 @param {any[]} pts */
const tacCcpSort = (pts) => pts.slice().sort((a, b) => TAC_CCP_SEV[a.sev][0] - TAC_CCP_SEV[b.sev][0] || a.id - b.id);

/** 設了醫療區時，最重的那一位在醫療區的擔架上 @param {any} B @returns {any} */
const tacTreatPat = (B) => (B && B.st && B.st.treat ? tacCcpSort(B.pts).find((p) => p.sev !== 'green') || null : null);

/** 排得下 n 個人的身體大小與每排人數 @param {number} n @param {number} w @param {number} h */
function tacCcpFit(n, w, h) {
  let L = Math.min(h * 0.28, w * 0.12);
  for (let i = 0; i < 14; i++, L *= 0.9) {
    const nc = Math.max(1, Math.floor(w / (L * 1.25))),
      nr = Math.max(1, Math.floor(h / (L * 2.15)));
    if (nc * nr >= n) return { L, nc, nr: Math.max(1, Math.min(nr, Math.ceil(n / nc))) };
  }
  return { L, nc: Math.max(1, Math.floor(w / (L * 1.25))), nr: Math.max(1, Math.floor(h / (L * 2.15))) };
}

/**
 * 集結處的傷患：(0, 0) 為墊子中心；紅黃躺著、綠的坐著，身體下面是檢傷顏色的墊子
 * @param {CanvasRenderingContext2D} g @param {any} B @param {number} w @param {number} h @param {number} T
 */
function tacCcpPeople(g, B, w, h, T) {
  const on = tacTreatPat(B),
    ps = tacCcpSort(B.pts).filter((p) => p !== on),
    { L, nc, nr } = tacCcpFit(ps.length, w, h),
    dx = w / nc,
    dy = h / nr;
  ps.slice(0, nc * nr).forEach((p, i) => {
    const col = TAC_CCP_SEV[p.sev][1],
      sit = p.sev === 'green';
    g.save();
    g.translate(-w / 2 + ((i % nc) + 0.5) * dx, -h / 2 + (Math.floor(i / nc) + 0.5) * dy);
    g.rotate(sit ? Math.PI / 2 : -Math.PI / 2);
    g.fillStyle = col;
    scRR(g, -L * (sit ? 0.55 : 1), -L * 0.52, L * (sit ? 1.1 : 2), L * 1.04, L * 0.12);
    g.fill();
    if (p.cont > 0) {
      // 還沒除污
      g.strokeStyle = '#d9f99d';
      g.lineWidth = 1.2;
      g.setLineDash([2, 1.5]);
      g.stroke();
      g.setLineDash([]);
    }
    if (sit) tacCivFig(g, L * 0.5, { seed: p.id, T, crouch: 1, arms: p.id % 3 ? 'lap' : 'headhold' });
    else {
      const hp = p.hp === undefined ? 0.6 : p.hp;
      civLie(g, L * 0.92, civLook(p.id), {
        pale: hp < 0.4 ? 1 : 0,
        br: Math.sin(T * (p.sev === 'red' ? 4 : 2) + p.id) * 0.012,
        blanket: p.id % 3 ? undefined : '#d8b55b',
        fold: -0.06,
      });
    }
    g.restore();
  });
}
