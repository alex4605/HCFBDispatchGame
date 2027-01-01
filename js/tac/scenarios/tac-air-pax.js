// 機場旅客的俯視小人：客艙座位上、走道排隊、滑梯、接駁梯與候機室都用同一批人
// 一次要畫上百位，所以用民眾小圖（tac-draw-civ-stamp.js）貼；同一個編號永遠是同一位。只影響畫面
'use strict';

/** 姿勢 → tacCivFig 的參數；walk0～walk3 是一步的四格 @type {Record<string, any>} */
const AIR_POSE = {
  sit: { crouch: 1, arms: 'lap' },
  phone: { crouch: 1, arms: 'phone' },
  stand: {},
  cover: { arms: 'cover' },
  slide: { crouch: 1, arms: 'hands' },
  walk0: { walk: 0.9 },
  walk1: { walk: 0.2 },
  walk2: { walk: -0.9 },
  walk3: { walk: -0.2 },
};
const AIR_LOOKS = 48; // 幾種長相
/** 第 i 位旅客的樣子 @param {number} i */
const airWho = (i) => tacWhoAt(7100 + (((i % AIR_LOOKS) + AIR_LOOKS) % AIR_LOOKS) * 13, 'gatelg');
/** 走路的第幾格 @param {number} ph 走了幾步（可以有小數） */
const airStep = (ph) => 'walk' + civStep(ph);

/** 在 (x, y) 畫一位旅客，a 為面向 @param {CanvasRenderingContext2D} g @param {number} i 第幾位 @param {number} x @param {number} y @param {number} a @param {number} r @param {string} pose */
function airMan(g, i, x, y, a, r, pose) {
  const k = ((i % AIR_LOOKS) + AIR_LOOKS) % AIR_LOOKS;
  civStamp(g, 'air' + k + pose, x, y, a, r, () => ({ ...airWho(k), ...AIR_POSE[pose] }));
}
/** 沿著折線走路的一排人：n 位平均分布、循環往前 @param {CanvasRenderingContext2D} g @param {number[][]} pts @param {number} n @param {number} r @param {number} sp 每秒走幾個 r @param {{ id?: number, off?: number, pose?: string }} [o] off 左右錯開幾個 r */
function airFile(g, pts, n, r, sp, o = {}) {
  const seg = [];
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    seg.push(d);
    len += d;
  }
  if (!len || n < 1) return;
  for (let i = 0; i < n; i++) {
    const go = (S.t * sp * r) / len + (i + hsh(i, 21) * 0.5) / n,
      lap = Math.floor(go),
      id = (o.id || 0) + i + lap * n; // 走完一圈換一位，不會同一個人一直出現
    let d = (go - lap) * len,
      k = 0;
    while (k < seg.length - 1 && d > seg[k]) d -= seg[k++];
    const u = seg[k] ? d / seg[k] : 0,
      a = pts[k],
      b = pts[k + 1],
      ang = Math.atan2(b[1] - a[1], b[0] - a[0]),
      s = (hsh(id, 23) - 0.5) * 2 * (o.off || 0) * r;
    airMan(
      g,
      id,
      a[0] + (b[0] - a[0]) * u - Math.sin(ang) * s,
      a[1] + (b[1] - a[1]) * u + Math.cos(ang) * s,
      ang,
      r,
      o.pose || airStep(S.t * 1.6 + hsh(id, 25)),
    );
  }
}
/** 已經離開、在集合點等的人：站著、講電話、坐在地上；大致排成幾排 @param {CanvasRenderingContext2D} g @param {number[]} b 範圍 [x, y, w, h] @param {number} n @param {number} r @param {number} a 大致的面向 @param {number} id 第一位的編號 */
function airGroup(g, b, n, r, a, id) {
  const cols = Math.max(1, Math.floor(b[2] / (r * 3))),
    rows = Math.max(1, Math.floor(b[3] / (r * 3))),
    m = Math.min(n, cols * rows);
  for (let i = 0; i < m; i++) {
    const c = i % cols,
      w = Math.floor(i / cols),
      h = hsh(id + i, 27);
    airMan(
      g,
      id + i,
      b[0] + ((c + 0.5) * b[2]) / cols + (hsh(id + i, 28) - 0.5) * r * 1.3,
      b[1] + ((w + 0.5) * b[3]) / rows + (hsh(id + i, 29) - 0.5) * r * 1.3,
      a + (h - 0.5) * 2.4,
      r,
      h < 0.2 ? 'sit' : h < 0.36 ? 'phone' : 'stand',
    );
  }
}
