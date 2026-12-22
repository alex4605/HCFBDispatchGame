// 分隊車庫裡的報停處理：救護車血汙清消三階段、隊上自行檢修，以及作業的人講的話
// 階段只看報停剩餘時間；純畫面，不用模擬亂數、不寫存檔。零件（噴霧、引擎、人）在 veh-service.js
'use strict';

/** 留在分隊車庫處理的報停：wash 血汙清消、fix 隊上自行檢修；其他回傳空字串 */
function stnSvcKind(u) {
  if (u.st !== 'oos' || u.gone || depotNeeds(u) || stnDrillHeld(u)) return '';
  return u.oosReason === '清消' ? 'wash' : u.oosReason ? '' : 'fix';
}
/** 清消的階段（清消全程約 40～70 秒，看剩餘時間） @returns {0 | 1 | 2} */
const stnWashStage = (u) => (u.oosT > 34 ? 0 : u.oosT > 14 ? 1 : 2);
const STN_WASH_TXT = ['擔架噴消毒水', '沖洗車廂', '紫外線殺菌'];
/** 清消時車往門外拉出一截，車尾留空間作業 */
const STN_WASH_OUT = 20;

/**
 * 分隊車庫裡的清消與檢修；(cx, cy) 為停車格中心、車頭朝上，bot 為停車格下緣
 * @param {any} b 車位 @param {number} bot @param {number} t
 */
function stnDrawSvc(g, b, bot, t) {
  const { u, cx, cy, sz, bw } = b,
    kind = stnSvcKind(u),
    wash = kind === 'wash',
    y = cy - (wash ? STN_WASH_OUT : 0),
    rear = y + sz.L / 2,
    k = stnWashStage(u);
  if (wash) stnWashFloor(g, cx, rear, bot, bw, k, t);
  g.save();
  g.translate(cx, y);
  g.rotate(-Math.PI / 2);
  tacVeh(g, u, 0, sz.L, sz.W, 0);
  if (wash && k < 2) tacAmbDoors(g, u, sz.L, sz.W, 1, 'all');
  g.restore();
  if (wash) stnWashCrew(g, cx, y, rear, bot, sz, bw, k, t, u.id);
  else {
    // 車頭蓋掀開，一人修、一人遞工具；工具箱放地上
    const top = y - sz.L / 2,
      s = 0.85;
    stnBox(g, cx - sz.W * 0.36, top + sz.L * 0.03, sz.W * 0.72, sz.L * 0.13, '#0f172a', 1);
    g.save();
    g.translate(cx, top + sz.L * 0.095);
    g.rotate(-Math.PI / 2);
    svcEngine(g, 0, 0, sz.L * 0.11, t, false);
    g.restore();
    svcMan(g, cx + sz.W * 0.1, top - 3.5, Math.PI / 2, s, { i: 4 + (u.id % 5), t, pose: 'tool' });
    const mx = cx - Math.min(bw / 2 - 4, sz.W / 2 + 4),
      my = cy + 8 + Math.sin(t * 0.6) * 9;
    svcMan(g, mx, my, -Math.PI / 2, s, { i: 9 + (u.id % 5), t, walk: Math.abs(Math.cos(t * 0.6)) > 0.35 });
    stnBox(g, cx - 5, bot - 9, 10, 5, '#b91c1c', 1);
    g.fillStyle = '#e2e8f0';
    for (let i = 0; i < 3; i++) g.fillRect(cx - 3.5 + i * 2.8, bot - 7.6, 1.6, 2.2);
  }
}
/** 清消的地面：排水溝與往溝裡流的水，血水愈沖愈清；泡沫 */
function stnWashFloor(g, cx, rear, bot, bw, k, t) {
  stnBox(g, cx - bw * 0.3, bot - 4, bw * 0.6, 2.6, '#0b0f14', 0.6);
  g.fillStyle = '#64748b';
  for (let i = 0; i < 6; i++) g.fillRect(cx - bw * 0.27 + i * bw * 0.1, bot - 3.6, 1, 1.8);
  if (k === 2) return;
  const col = k ? '147,197,253' : '190,60,60';
  g.fillStyle = 'rgba(' + col + ',.28)';
  g.beginPath();
  g.moveTo(cx - 6, rear);
  g.quadraticCurveTo(cx - 10 - Math.sin(t), (rear + bot) / 2, cx - bw * 0.2, bot - 3);
  g.lineTo(cx + bw * 0.2, bot - 3);
  g.quadraticCurveTo(cx + 9 + Math.sin(t * 1.3), (rear + bot) / 2, cx + 6, rear);
  g.fill();
  g.strokeStyle = 'rgba(226,240,255,.5)';
  g.lineWidth = 0.6;
  for (let i = 0; i < 4; i++) {
    const v = (t * 0.7 + i / 4) % 1;
    g.beginPath();
    g.moveTo(cx - 5 + i * 3, rear + v * (bot - 5 - rear));
    g.lineTo(cx - 5 + i * 3 + Math.sin(i) * 1.5, rear + v * (bot - 5 - rear) + 2.6);
    g.stroke();
  }
  if (k)
    for (let i = 0; i < 9; i++) {
      g.fillStyle = 'rgba(248,250,252,' + (0.5 + 0.3 * Math.sin(t * 2 + i)).toFixed(2) + ')';
      g.beginPath();
      g.arc(cx - 11 + hsh(i, 201) * 22, rear + 2 + hsh(i, 202) * (bot - rear - 9), 0.8 + hsh(i, 203) * 1.3, 0, TAU);
      g.fill();
    }
}
/** 清消的人員與器材：兩人穿 C 級防護衣 */
function stnWashCrew(g, cx, y, rear, bot, sz, bw, k, t, id) {
  const s = 0.85,
    P = (x, yy, a, i) => svcMan(g, x, yy, a, s, { i: i + (id % 5), t, cloth: 'cppe', pose: 'cppe' }),
    lx = cx - bw / 2 + 7,
    rx = cx + bw / 2 - 6;
  // 車廂裡的東西搬出來：擔架
  const cot = (x, yy) => {
    stnBox(g, x - 3.6, yy - 8, 7.2, 16, '#94a3b8', 1.4);
    stnBox(g, x - 2.8, yy - 7, 5.6, 14, '#f59e0b', 1.2);
    stnBox(g, x - 2.2, yy - 6.4, 4.4, 3.4, '#f8fafc', 0.8);
  };
  if (k === 0) {
    const yy = rear + 11;
    cot(lx + 1, yy);
    g.fillStyle = 'rgba(153,27,27,' + (0.75 * Math.min(1, 0.25 + 0.5 * Math.abs(Math.sin(t * 0.2)))).toFixed(2) + ')';
    g.beginPath();
    g.ellipse(lx + 1.6, yy + 1, 1.8, 2.8, 0.4, 0, TAU);
    g.fill();
    const a = Math.PI + Math.sin(t * 1.1) * 0.5;
    P(cx + 5, yy + 1, a, 3);
    svcMist(g, cx, yy + 1 + Math.sin(a) * 2, a, 9, '186,230,253', t);
    // 另一人把沾血的耗材丟進感染性廢棄物袋（紅色）
    P(rx - 1, y + 4, Math.PI / 2, 8);
    stnBox(g, rx - 3, y + 10, 5.5, 5.5, '#dc2626', 2);
  } else if (k === 1) {
    // 高壓水管從牆邊拉過來，對著車廂沖
    const px = cx + Math.sin(t * 0.9) * 4;
    g.strokeStyle = '#22c55e';
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(rx + 1, bot - 6);
    g.quadraticCurveTo(cx + 9, bot - 2, px + 2, rear + 14);
    g.stroke();
    svcMist(g, px, rear + 9, -Math.PI / 2, 12, '191,219,254', t * 1.4);
    P(px, rear + 13, -Math.PI / 2, 3);
    // 另一人刷擔架
    cot(lx + 1, rear + 11);
    P(rx, y + 6 + Math.sin(t * 0.7) * 6, Math.PI, 8);
    g.fillStyle = '#facc15';
    g.fillRect(rx - 6, y + 5 + Math.sin(t * 0.7) * 6 + Math.sin(t * 7), 2, 3);
  } else {
    // 車門關上，紫外線燈從車窗與門縫透出紫光；車尾立警示牌
    const f = 0.75 + 0.15 * Math.sin(t * 5);
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = f * 0.8;
    skyPut(g, skySpr('139,92,246', 0.7), cx, y + sz.L * 0.12, sz.L * 0.42);
    g.fillStyle = '#c4b5fd';
    g.fillRect(cx - sz.W * 0.32, rear - 1.6, sz.W * 0.64, 1.2);
    g.restore();
    g.fillStyle = '#facc15';
    g.beginPath();
    g.moveTo(cx, rear + 6);
    g.lineTo(cx + 5, rear + 14);
    g.lineTo(cx - 5, rear + 14);
    g.fill();
    g.fillStyle = '#111827';
    g.fillRect(cx - 0.6, rear + 9, 1.2, 2.6);
    g.fillRect(cx - 0.6, rear + 12.2, 1.2, 1);
    // 一人脫手套、一人登記
    svcMan(g, rx - 2, rear + 11, Math.PI, s, { i: 3 + (id % 5), t, cloth: 'cppe' });
    svcMan(g, lx + 1, rear + 12, 0, s, { i: 8 + (id % 5), t, pose: 'board' });
  }
}
/** 清消、檢修時兩個人的對話 @type {Record<string, string[][]>} */
const STN_SVC_TALK = {
  wash0: [
    ['擔架縫隙多噴一點，等十分鐘。', '計時開始。'],
    ['沾血的紗布丟紅色那袋。', '綁兩層。'],
    ['護目鏡戴好再噴。', '戴了，起霧而已。'],
  ],
  wash1: [
    ['角落那邊再沖一次。', '還有一點紅的。'],
    ['水往排水溝那邊帶。', '好，你退一步。'],
    ['扶手跟安全帶也要刷。', '剛剛刷過一輪了。'],
  ],
  wash2: [
    ['紫外線燈開了，不要開門。', '還有幾分鐘？'],
    ['手套脫完先洗手。', '知道，內翻外。'],
    ['耗材補齊就能回報復歸了。', '我來寫紀錄。'],
  ],
  fix: [
    ['十二號板手給我。', '這支嗎？'],
    ['皮帶有點鬆，鎖緊看看。', '小心手。'],
    ['應該是接頭沒接好。', '還好不用送廠。'],
    ['等一下發動聽聽看。', '好，我去坐前面。'],
  ],
};
/** 車庫裡清消、檢修的人講話 */
function stnSvcTalk(g, L, si, bays, t, used) {
  const spk = [],
    now = [];
  for (const b of bays) {
    const k = stnSvcKind(b.u);
    if (!k) continue;
    const tag = k === 'wash' ? 'wash' + stnWashStage(b.u) : 'fix',
      yy = k === 'wash' ? b.cy - STN_WASH_OUT + b.sz.L / 2 + 10 : b.cy - b.sz.L / 2;
    spk.push({ x: b.cx + 5, y: yy, tag, rm: 'b' + b.u.id }, { x: b.cx - 8, y: yy + 3, tag, rm: 'b' + b.u.id });
    now.push(tag);
  }
  if (!spk.length) return;
  const c = talkNow('svc' + si + now.join(), t + TALK_PER * 0.3, spk, (tag) => STN_SVC_TALK[tag] || [], 0.8);
  talkDraw(g, c, L.W, 8.5, 6, used);
}
