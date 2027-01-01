// 站點、聯訪區與醫院示意圖裡的人：和現場人員用同一套人形，先存成小圖再貼，站著不動的一群人不必逐筆重畫
'use strict';

/** 站點人員的身分：依衣服與帽子顏色對應到真正的人物畫法 @type {Record<string, 'fire' | 'ems'>} */
const TAC_STN_ROLE = { '#2b2f36': 'fire', '#1e3a8a': 'ems' };
/** 顏色亮不亮：亮的當帽子，暗的當頭髮 @param {string} c */
const tacHexLit = (c) =>
  parseInt(c.slice(1, 3), 16) * 0.3 + parseInt(c.slice(3, 5), 16) * 0.6 + parseInt(c.slice(5, 7), 16) * 0.1 > 90;
/**
 * @param {any} q @param {number} R @param {string} body @param {string} head @param {number} id @param {boolean} busy 雙手拿著東西
 */
function tacStnFig(q, R, body, head, id, busy) {
  const role = TAC_STN_ROLE[body],
    lit = tacHexLit(head),
    pose = busy ? 'hands' : '';
  if (role === 'ems' && !lit) tacRtfOfficer(q, 'patrol', R, { step: 0, gun: null, hands: busy, id, viz: id % 2 === 0 });
  else if (role && (lit || role === 'ems' || head !== '#1c1917'))
    tacMan(q, 0, 0, R, head, 0, { role, id, pose, lead: role === 'fire' && head === '#f8fafc' });
  else
    tacCivFig(q, R, {
      seed: id * 7 + 5,
      teen: 0,
      old: 0,
      // 休息的隊員脫下消防衣，穿隊上的深藍短袖
      coat: role ? '#24385f' : body,
      cut: role ? 'tee' : undefined,
      hair: lit ? undefined : head,
      arms: busy ? 'hands' : '',
      gear: body === '#f97316' || body === '#be185d' ? { vest: body } : lit ? { hat: head } : undefined,
    });
}
/**
 * 站點裡的人，面向 a；it：'cam' 肩扛攝影機、'mic' 長桿麥克風、'hand' 錄音筆、'clip' 記錄板
 * @param {any} g @param {number} x @param {number} y @param {number} a @param {string} body @param {string} head @param {string | null} it @param {number} T @param {number} [id]
 */
function tacStnMan(g, x, y, a, body, head, it, T, id) {
  const r = 3,
    n = Math.abs(Math.round(id === undefined ? x * 7 + y * 13 : id * 5 + 1)),
    busy = it === 'clip' || it === 'hand' || it === 'mic';
  civStamp(g, ['stn', body, head, n, busy].join(), x, y, a, r, () => ({
    fig: (/** @type {any} */ q, /** @type {number} */ R) => tacStnFig(q, R, body, head, n, busy),
  }));
  g.save();
  g.translate(x, y);
  g.rotate(a);
  const { E, R, L } = tacPBrush(g, r);
  if (it === 'cam') {
    // 肩扛式攝影機：機身、鏡頭遮光罩與電池
    R(-0.55, 0.36, 1.5, 0.52, '#15191f', 0.08);
    R(-0.75, 0.4, 0.26, 0.44, '#374151', 0.05);
    R(0.9, 0.4, 0.46, 0.44, '#2b323c', 0.04);
    E(1.38, 0.62, 0.07, 0.19, '#7aa7c7');
    R(0.1, 0.22, 0.42, 0.18, '#2b323c', 0.04);
    if (((T || 0) * 1.7 + (id || 0) * 0.37) % 1 < 0.06) E(1.7, 0.62, 0.8, 0.8, 'rgba(254,249,195,.95)');
  } else if (it === 'mic') {
    L([0.3, -0.55, 3.2, -0.9], 0.13, '#9ca3af');
    E(3.4, -0.92, 0.52, 0.27, '#4b5563');
    E(3.3, -0.98, 0.3, 0.1, 'rgba(255,255,255,.2)');
  } else if (it === 'hand') {
    R(0.9, -0.5, 0.5, 0.22, '#1f2937', 0.05);
    E(1.44, -0.39, 0.1, 0.12, '#dc2626');
  } else if (it === 'clip') {
    R(0.72, -0.48, 0.64, 0.96, '#8a5a2b', 0.05);
    R(0.78, -0.42, 0.52, 0.84, '#f8fafc', 0.02);
    for (const k of [0.9, 1.02, 1.14]) L([k, -0.3, k, 0.28], 0.05, '#94a3b8');
    R(1.28, -0.14, 0.1, 0.28, '#64748b', 0.02);
  }
  skyMan(g, r);
  g.restore();
}
