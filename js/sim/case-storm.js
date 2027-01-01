// 強風案件：招牌搖晃拖太久會掉落砸人；路樹倒塌封住周邊道路，處理完才通
'use strict';

// ── 強風招牌搖晃：拖太久會掉下來 ──
const SIGN_FALL_AT = 0.55; // 剩餘時間低於此比例仍未到場就掉落
const SIGN_HURT_P = 0.5;
function cxSignStep() {
  for (const inc of S.inc) {
    if (inc.k !== 'signfall' || inc.rev || inc.pm.fell || inc.left > inc.max * SIGN_FALL_AT) continue;
    inc.pm.fell = 1;
    if (rng() < SIGN_HURT_P) {
      const ci = medIdxByImp(pick(['頭部外傷', '四肢外傷']));
      if (ci >= 0) inc.pm.cc = ci;
      inc.need = inc.need.concat([mkGroup('ems', 1, 0, ['創傷處置'])]);
      inc.log.push({ w: '民', s: '招牌掉下來了！砸到一個路人，頭在流血！', t: Math.max(0.5, S.t - inc.t0) });
      inc.nm = '招牌掉落砸傷路人';
      pubAdd(-0.3, '招牌掉落砸傷路人');
      msg = '民眾再次來電：招牌已掉落，砸傷一名路人！請加派救護車';
    } else {
      inc.log.push({ w: '民', s: '招牌整片掉下來了，還好旁邊沒人。', t: Math.max(0.5, S.t - inc.t0) });
      msg = '民眾再次來電：招牌已掉落，無人受傷';
    }
  }
}

// ── 颱風路樹倒塌：封住周邊道路，處理完才通 ──
const TREE_SLOW = 0.3;
function cxTreeBlock(inc) {
  S.blk = S.blk || {};
  for (let dx = -1; dx <= 1; dx++)
    for (let dy = -1; dy <= 1; dy++) {
      const x = inc.ax + dx,
        y = inc.ay + dy;
      if (Math.abs(dx) + Math.abs(dy) <= 1 && cls(x, y)) S.blk[K(x, y)] = inc.id;
    }
}
/** 行車速度倍率：路樹還沒清掉就只能慢慢鑽過去 */
function cxRoadSlow(tk) {
  const B = S.blk,
    id = B && B[tk];
  if (!B || id === undefined) return 1;
  if (S.inc.some((i) => i.id === id)) return TREE_SLOW;
  delete B[tk];
  return 1;
}
