// 格局排好之後檢查房間用途：同一戶不會有並排或過多的浴室；辦公、商場類一層只留一間廁所，其餘小間改成茶水間、會議室、儲藏室
'use strict';

/** 有人過夜的建物才有附浴缸的浴室 */
const TAC_SLEEP = /^(bed|bunk|care|ward|home)$/;

/** @param {any} T @param {string} kind @param {any} L */
function tacLayUse(T, kind, L) {
  if (T.lay === 'yard' || T.out) return;
  /** @type {any[]} */
  const N = L.N,
    rooms = N.filter((/** @type {any} */ n) => n.ty === 'room' && !n.court),
    area = (/** @type {any} */ n) => n.gw * n.gh,
    slim = (/** @type {any} */ n) => Math.min(n.gw, n.gh) < 0.48;
  // 分戶住宅：一戶一間浴室，六間以上的大戶可以有第二間（不和第一間相鄰）
  /** @type {Record<string, any[]>} */
  const us = {};
  for (const n of rooms) if (n.u !== undefined) (us[n.u] || (us[n.u] = [])).push(n);
  for (const ns of Object.values(us)) {
    /** @type {any[]} */
    const keep = [];
    for (const n of ns.filter((x) => x.kind === 'bath').sort((a, b) => area(a) - area(b))) {
      const by = keep.some((k) => n.nb.includes(k.c) || n.wl.includes(k.c));
      if (!keep.length || (keep.length < 2 && ns.length >= 6 && !by)) keep.push(n);
      else n.kind = slim(n) ? 'store' : ns.some((x) => x.kind === 'kitchen') ? 'bed' : 'kitchen';
    }
  }
  // 沒有人過夜的建物：離樓梯最近的一間當廁所
  /** @type {string[]} */
  const ks = T.kinds || TAC_KINDS[kind] || ['bed'];
  if (T.lay === 'house' || ks.some((k) => TAC_SLEEP.test(k))) return;
  const alt = ks.includes('office') ? ['pantry', 'meet', 'store'] : ['store']; // 茶水間與會議室只出現在有辦公室的建物
  const s = N[0],
    far = (/** @type {any} */ n) => Math.hypot(n.gx + n.gw / 2 - s.gx - s.gw / 2, n.gy + n.gh / 2 - s.gy - s.gh / 2),
    free = rooms.filter((n) => n.u === undefined),
    bs = free.filter((n) => n.kind === 'bath').sort((a, b) => far(a) - far(b));
  if (!bs.length && T.lay === 'corridor') {
    const n = free.filter((x) => x.small && x.kind === 'store').sort((a, b) => far(a) - far(b))[0];
    if (n) bs.push(n);
  }
  bs.forEach((n, i) => (n.kind = !i ? 'wc' : slim(n) ? 'store' : n.small ? alt[(i - 1) % alt.length] : ks[0]));
}
