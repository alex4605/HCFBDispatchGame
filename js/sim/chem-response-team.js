// 外部支援：毒化災應變隊（環境部毒化災應變隊；所有案件皆可主動呼叫，到場後精通化物辨識、氣體偵檢、止漏與除污）
'use strict';
const EPA_KS = [
  'wastefire',
  'landfill',
  'gasstn',
  'schoollab',
  'sewer',
  'chemfire',
  'tanker',
  'chem',
  'poolgas',
  'subchem',
  'nh3leak',
  'terror',
];
const EPA_K = (k) => !!(KIND[k] && (KIND[k].hz || EPA_KS.includes(k)));
// 應變隊駐地：林港（工業區附近），找不到就用大埕或第一個分隊
/** 毒化災應變隊出發據點（林港／大埕分隊旁） @returns {[number,number]} */
function epaBase() {
  const s = SPOT.find((x) => x.n === '林港') || SPOT.find((x) => x.n === '大埕') || SPOT[0];
  return s ? [s.p[0], s.p[1]] : [N - 2, N - 2];
}
/** 剩餘時間：開了現場圖就用現場時間 @param {any} inc */
const epaTxt = (inc) => (inc.tac ? tacRS(inc.epaT) : fmt(inc.epaT));
function epaCall(inc, ai) {
  if (inc.epa) return;
  inc.epa = EPA_ST.muster;
  inc.epaT = 120 + rng() * 80; // 隊員 24 小時輪值，約現場 20～35 分鐘出發
  inc.epaB = epaBase();
  radio(inc, '受理', (ai ? '（AI 代理）' : '') + '已通報毒化災應變隊，隊員集結中，約 ' + epaTxt(inc) + '後出發。');
}
// 狀態：1 集結中 → 2 前往現場 → 3 到場
function epaStep(inc, dt) {
  if (!inc.epa || inc.epa === EPA_ST.here) return;
  // 協作默契只影響集結（確認化學品資訊與路線），不影響路程
  inc.epaT -= inc.epa === EPA_ST.muster ? dt / syncMult('epa') : dt;
  if (inc.epaT > 0) return;
  if (inc.epa === EPA_ST.muster) {
    inc.epa = EPA_ST.going;
    const d = Math.hypot(inc.x - inc.epaB[0], inc.y - inc.epaB[1]);
    inc.epaT0 = inc.epaT = 30 + d * 1.4;
    radio(inc, '毒化隊', '毒化災應變隊集結完成，偵檢車與除污車出發，約 ' + epaTxt(inc) + '到場。');
  } else {
    inc.epa = EPA_ST.here;
    syncOp('epa');
    radio(inc, '毒化隊', '毒化災應變隊到場（配備攜帶式 FTIR／拉曼光譜儀），可協助快速化物辨識、氣體偵檢、止漏與除污。');
  }
}
// 地圖上的位置：集結中在駐地，前往中沿直線移動
function epaPos(inc) {
  const k = inc.epa === EPA_ST.going ? Math.max(0, 1 - inc.epaT / inc.epaT0) : inc.epa === EPA_ST.here ? 1 : 0;
  return [inc.epaB[0] + (inc.x - inc.epaB[0]) * k, inc.epaB[1] + (inc.y - inc.epaB[1]) * k];
}
// 大地圖標示：駐地集結（脈動圈與倒數）、前往中的車隊（虛線指向案件）、到場（案件旁標記）
function epaDraw(ctx, c) {
  for (const inc of S.inc) {
    if (!inc.epa) continue;
    const p = epaPos(inc),
      x = (p[0] + 0.5) * c,
      y = (p[1] + 0.5) * c,
      s = Math.max(8, c * 0.62);
    if (inc.epa === EPA_ST.going) {
      ctx.strokeStyle = 'rgba(175,169,236,.6)';
      ctx.lineWidth = Math.max(1, c * 0.06);
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo((inc.x + 0.5) * c, (inc.y + 0.5) * c);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (inc.epa === EPA_ST.muster) {
      const pl = 0.5 + 0.5 * Math.sin(S.t * 3);
      ctx.strokeStyle = 'rgba(175,169,236,' + (0.3 + 0.5 * pl).toFixed(2) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, s * (0.9 + 0.3 * pl), 0, TAU);
      ctx.stroke();
    }
    const ox = inc.epa === EPA_ST.here ? c * 0.75 : 0,
      oy = inc.epa === EPA_ST.here ? -c * 0.75 : 0;
    ctx.fillStyle = '#7f77dd';
    rr(x + ox - s / 2, y + oy - s / 2, s, s, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (c >= 10) {
      ctx.fillStyle = '#fff';
      ctx.font = '600 ' + s * 0.55 + 'px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('毒', x + ox, y + oy);
    }
    if (c >= 18 && inc.epa < EPA_ST.here) {
      const lb = inc.epa === EPA_ST.muster ? '毒化隊集結 ' + fmt(inc.epaT) : '毒化隊 ' + Math.ceil(inc.epaT) + ' 秒';
      ctx.font = '500 ' + Math.max(10, c * 0.26) + 'px ' + FONT;
      const tw = ctx.measureText(lb).width + 8;
      ctx.fillStyle = 'rgba(0,0,0,.8)';
      rr(x - tw / 2, y + s * 0.62, tw, c * 0.34, 3);
      ctx.fill();
      ctx.fillStyle = '#d8d4f6';
      ctx.fillText(lb, x, y + s * 0.62 + c * 0.17);
    }
  }
}
