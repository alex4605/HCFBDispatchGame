// 救護待命：救護組把擔架、氧氣與急救包推到入口外就位，傷患一出來就接手
// 等車的傷患惡化較慢（和一人在集結處照顧相同）、上自己的車較快；第一次當場接手時民眾看在眼裡，評鑑小幅增加
'use strict';
/** 備妥擔架與器材的秒數；待命的組裝載傷患的時間倍率；第一次當場接手的評鑑 */
const EMR_T = 5,
  EMR_LOAD = 0.6,
  EMR_REP = 0.3;

/** 就位的那一側：和傷患集結處同一個入口 @param {any} B */
const tacEmsReadySide = (B) => (B.ents.find((/** @type {any} */ e) => e.side === B.arr) || B.ents[0]).side;
/** 能不能待命；'' 表示可以 @param {any} B @param {any} q */
function tacEmsReadyWhy(B, q) {
  if (q.ty !== 'ems') return '只有救護組（91／95 的人員）能帶擔架待命';
  if (q.down) return '該組已倒地，等待 RIT 救援';
  if (B.psych) return '精神急症現場的擔架會在約束或護送時推出來';
  if (q.task === 'station') return '駐守站點中，請先撤除站點';
  if (q.carry) return '正在搬運傷患，請先送到屋外';
  return q.task === 'emsby' ? '已經在入口外待命' : '';
}
/** 這一組已經帶著擔架就位 @param {any} q */
const tacEmsReadySet = (q) => q.task === 'emsby' && q.f < 0 && !q.down && q.wk >= EMR_T;
/** 現場有沒有就位的救護組 @param {any} B */
const tacEmsReadyOn = (B) => B.sq.some(tacEmsReadySet);
/** 這輛車的救護組是否就位 @param {any} B @param {any} uid */
const tacEmsReadyOf = (B, uid) => B.sq.some((/** @type {any} */ q) => q.u === uid && tacEmsReadySet(q));
/** 還可能有傷患出來：起火中、裡面還有已知的受困者，或人還沒找齊 @param {any} B */
const tacEmsReadyNeed = (B) =>
  !B.done && ((!B.out && !tacNoFire(B)) || B.cells.some((/** @type {any} */ x) => x.vic > 0 || x.h > 0.05));

/** 走到入口外、備妥器材 @param {any} inc @param {any} q @param {number} dt */
function tacEmsReadyWork(inc, q, dt) {
  if (q.wkS > 0 || q.wk >= EMR_T) return;
  q.wk += dt;
  if (q.wk >= EMR_T) radio(inc, q.cs, '擔架、氧氣與急救包已備妥，在' + TAC_SDN[q.side] + '側入口外待命。');
}
/** 傷患送出來時有人在門口接手 @param {any} inc @param {any} B */
function tacEmsReadyTake(inc, B) {
  const q = B.sq.find(tacEmsReadySet);
  if (!q || B.emsTk) return;
  B.emsTk = 1;
  radio(inc, q.cs, '傷患一出來就上擔架給氧評估，家屬與圍觀民眾都看在眼裡。');
  repGain(EMR_REP, '救護組待命接手', inc);
}

// ===== 畫面：擔架、氧氣瓶與急救包放在入口旁，隊員各站一個位置 =====
/** 小組的位置：入口外、集結處的另一邊；多組往外排開 @param {any} G @param {any} B @param {any} q */
function tacEmsReadyAt(G, B, q) {
  const d = tacDoor(tacQuayG(G), q.ws),
    v = TAC_SDV[q.ws],
    i = B.sq.filter((/** @type {any} */ y) => y.task === 'emsby').indexOf(q),
    r = tacPR(G.t),
    o = -(G.t * 0.9 + Math.max(0, i) * r * 8.8),
    // 有民眾站在靠牆那一排時，擔架再往外一點
    ppl = B.by ? B.by.ppl : B.asm,
    dep = ppl && ppl.length && !B.rtf && tacAsmSide(B) === q.ws ? Math.max(24, r * 5) : 24;
  return [d[0] + v[0] * dep + (v[0] ? 0 : o), d[1] + v[1] * dep + (v[1] ? 0 : o)];
}
/** 已經在這一側備妥擔架的小組，沿著牆面的位置 @param {any} G @param {any} B @param {string} s @returns {number[]} */
function tacEmsReadyLats(G, B, s) {
  const hz = s === 'n' || s === 's';
  return (B.sq || [])
    .filter((/** @type {any} */ q) => q.task === 'emsby' && q.ws === s && q.f < 0)
    .map((/** @type {any} */ q) => tacEmsReadyAt(G, B, q)[hz ? 0 : 1]);
}
/** 擔架的方向：和牆面平行 @param {any} q */
const tacEmsReadyAng = (q) => (TAC_SDV[q.side] && TAC_SDV[q.side][0] ? Math.PI / 2 : 0);
/** 隊員站位：床頭、床側、床尾，面向入口 @param {any} q @param {number} i @param {number[]} p @param {number} fr */
function tacEmsReadyCrew(q, i, p, fr) {
  const v = TAC_SDV[q.side] || [0, 1],
    [al, ou] = [
      [-3.1, 0.2],
      [0.3, 2.3],
      [3.1, 0.2],
      [-1.4, 2.4],
    ][i % 4];
  return {
    x: p[0] + (v[0] ? v[0] * ou : al) * fr,
    y: p[1] + (v[0] ? al : v[1] * ou) * fr,
    a: Math.atan2(-v[1], -v[0]),
  };
}
/** 器材放在靠牆的那一邊，不擋隊員站的位置 @param {any} q */
const tacEmsReadyGearY = (q) => (q.side === 's' || q.side === 'w' ? -0.95 : 0.6);
/** 空擔架與旁邊的器材；走過去的路上推在前面 @param {any} X @param {any} Q */
function tacEmsReadyDraw(X, Q) {
  const { g, fr } = X,
    { q, p, a, moving } = Q,
    L = Math.max(5.5, fr * 1.95);
  /** @param {number} x @param {number} y @param {number} w @param {number} h @param {string} c */
  const R = (x, y, w, h, c) => {
    g.fillStyle = c;
    g.fillRect(L * x, L * y, L * w, L * h);
  };
  g.save();
  if (moving) g.translate(p[0] + Math.cos(a) * L * 2.1, p[1] + Math.sin(a) * L * 2.1);
  else g.translate(p[0], p[1]);
  g.rotate(moving ? a : tacEmsReadyAng(q));
  tacCotFrame(g, L, 0.42);
  R(-1.0, -0.3, 0.42, 0.6, '#93c5fd'); // 摺好的毯子
  R(-0.8, -0.3, 0.03, 0.6, 'rgba(30,64,110,.35)');
  for (const sx of [-0.36, 0.14]) R(sx, -0.4, 0.09, 0.8, 'rgba(30,41,59,.75)'); // 固定帶
  // 急救包與氧氣瓶：推著走時放在床上，就位後放在床邊地上
  const y = moving ? -0.18 : tacEmsReadyGearY(q);
  R(-0.3, y, 0.4, 0.36, '#dc2626');
  R(-0.16, y + 0.05, 0.12, 0.26, '#ffffff');
  R(0.26, y + 0.04, 0.5, 0.2, '#16a34a');
  R(0.76, y + 0.08, 0.1, 0.12, '#e5e7eb');
  g.restore();
}
