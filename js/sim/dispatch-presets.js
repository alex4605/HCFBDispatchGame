// 案類 ARR（預設派遣編組）：每個案類一組「車種 × 數量（救護車可標 ALS）」
// 預設值由案類編制推導；玩家可在「救災救護指揮中心」逐案類自訂，自訂結果寫在 S.arr 並隨存檔保存
// 救護案件另依報案主訴分流：心跳停止走「@ohca」、明顯死亡走「@dead」，其他危急主訴把 BLS 救護車升為 ALS
'use strict';
/** 虛擬案類：不屬於單一案類，依主訴套用 */
const ARR_VIRT = {
  '@ohca': {
    n: '到院前心跳停止（任何案類）',
    l: [
      ['91', 1, 1],
      ['11', 1],
    ],
  },
  '@dead': { n: '明顯死亡（任何案類）', l: [['91', 1]] },
};
/** 器材可由多種車攜帶時，ARR 預設挑最常見的那一種 */
const ARR_PREF = ['11', '61', '57', '21', '75', '51', '71', '艇', '91', '警', '41', '搜', '履', '機'];
/** ARR 編輯器可加入的車種 */
const ARR_CODES = ['11', '16', '61', '57', '21', '71', '75', '51', '91', '41', '艇', '警', '搜', '履'];
/** @param {string[]} c */
function arrPick(c) {
  for (const p of ARR_PREF) if (c.indexOf(p) >= 0) return p;
  return c[0];
}
/** 流程用得到、但案類編制沒有的器材，由哪種車帶來（依序挑第一個帶得到的車種） */
const ARR_GEAR = ['71', '57', '51', '91', '艇', '機'];
/** 流程每一階段的必要器材若編組內沒有車載，補一輛帶得到的車，避免到場後卡關 @param {string} k @param {Array<[string,number,number?]>} l */
function arrGear(k, l) {
  const need = new Set(phasesFor(k, KIND[k]).flatMap((p) => PHREQ[p] || []));
  for (const it of need) {
    if (l.some((x) => invSet(x[0]).has(it))) continue;
    const c = ARR_GEAR.find((x) => invSet(x).has(it));
    if (c) l.push([c, 1]);
  }
  return l;
}
/** @param {string} k @returns {Array<[string,number,number?]>} */
function arrDefault(k) {
  if (ARR_VIRT[k]) return ARR_VIRT[k].l.map((x) => /** @type {[string,number,number?]} */ (x.slice()));
  const d = KIND[k];
  if (!d) return [['11', 1]];
  if (!d.base || !d.base.length) {
    if (d.fire)
      return arrGear(
        k,
        ((d.wild ? WARR[1] : ARR[1]) || []).map((x) => /** @type {[string,number,number?]} */ (x.slice())),
      );
    if (d.cls === '救護') return [['91', 1]];
    return [
      ['71', 1],
      ['11', 1],
      ['91', 1, 1],
    ];
  }
  const m = new Map();
  for (const g of d.base) {
    if (!g.c || !g.c.length) continue;
    const c = arrPick(g.c),
      a = c === '91' && g.als ? 1 : 0,
      key = c + '|' + a;
    m.set(key, Math.max(m.get(key) || 0, g.n));
  }
  const out = Array.from(m, ([key, n]) => {
    const [c, a] = key.split('|');
    return /** @type {[string,number,number?]} */ (a === '1' ? [c, n, 1] : [c, n]);
  });
  return arrGear(k, out);
}
/** 玩家自訂過的案類 @param {string} k */
const arrCustom = (k) => !!(S.arr && S.arr[k] && !(KIND[k] && KIND[k].disguise));
/** @param {string} k @returns {Array<[string,number,number?]>} */
function arrGet(k) {
  const o = arrCustom(k) && S.arr && S.arr[k];
  return o ? o.map((x) => /** @type {[string,number,number?]} */ (x.slice())) : arrDefault(k);
}
/** 這個案件適用的 ARR 鍵 @param {Incident} inc */
function arrKey(inc) {
  const pm = inc.pm || {};
  if (pm.dead) return '@dead';
  if (pm.ohca) return '@ohca';
  // 惡作劇偽裝成某個案類時，照那個案類的編組
  const d = KIND[inc.k];
  if (d && d.disguise && inc.nm) for (const k in KIND) if (KIND[k].n === inc.nm && !KIND[k].disguise) return k;
  return inc.k;
}
/** 這個案件的 ARR 編組（含危急主訴升 ALS） @param {Incident} inc */
function arrFor(inc) {
  const key = arrKey(inc),
    l = arrGet(key);
  const d = KIND[inc.k],
    als = (inc.pm && inc.pm.als) || (d && d.disguise && inc.need.some((g) => g.als));
  if (key === inc.k && als && !l.some((x) => x[0] === '91' && x[2])) {
    const i = l.findIndex((x) => x[0] === '91');
    if (i >= 0) l[i] = ['91', l[i][1], 1];
  }
  return l;
}
/** ARR 名稱 @param {string} k */
const arrName = (k) => (ARR_VIRT[k] ? ARR_VIRT[k].n : KIND[k] ? KIND[k].n : k);
/** ARR 編組文字 @param {Array<[string,number,number?]>} l */
const arrText = (l) => l.map((x) => (LB[x[0]] || x[0]) + (x[2] ? '(ALS)' : '') + '×' + x[1]).join('、') || '（不派車）';
/**
 * ARR 還差哪些車：扣掉已派給這件案件的車（自動派遣或玩家先前派的都算），避免重複派同一組
 * @param {Incident} inc @returns {Array<[string,number,number?]>}
 */
function arrRemain(inc) {
  // 直接看車輛清單：分區指揮的大型現場，onScene 只列出目前分區的車
  const us = S.units.filter((u) => u.inc === inc.id && u.st !== 'idle' && u.st !== 'back'),
    out = [];
  // 先扣要 ALS 的救護車，剩下的再抵一般救護車
  const l = arrFor(inc).sort((a, b) => (b[2] || 0) - (a[2] || 0));
  for (const [c, n, als] of l) {
    const codes = ALT[c] || [c];
    let left = n;
    while (left > 0) {
      const i = us.findIndex((u) => codes.indexOf(u.code) >= 0 && (!als || u.tp || u.mode === 'ALS'));
      if (i < 0) break;
      us.splice(i, 1);
      left--;
    }
    if (left > 0) out.push(/** @type {[string,number,number?]} */ (als ? [c, left, als] : [c, left]));
  }
  return out;
}
/** 依案件 ARR 派遣（只派還沒派出的部分） @param {Incident} inc */
function arrSend(inc) {
  const d = KIND[inc.k] || {};
  return sendPkg(inc, { g: 'ARR', n: 'ARR', pol: d.pol ? 1 : 0, cls: [], l: arrRemain(inc) });
}
/**
 * 編輯 ARR：op 為 inc／dec／als／add／reset
 * @param {string} k @param {string} op @param {number|string} [arg]
 */
function arrEdit(k, op, arg) {
  if (!KIND[k] && !ARR_VIRT[k]) return;
  if (op === 'reset') {
    if (S.arr) delete S.arr[k];
    return;
  }
  const l = arrGet(k),
    i = +(arg || 0);
  if (op === 'add') {
    const c = String(arg);
    if (ARR_CODES.indexOf(c) < 0) return;
    const j = l.findIndex((x) => x[0] === c && !x[2]);
    if (j >= 0) l[j][1] = Math.min(9, l[j][1] + 1);
    else l.push([c, 1]);
  } else if (!l[i]) return;
  else if (op === 'inc') l[i][1] = Math.min(9, l[i][1] + 1);
  else if (op === 'dec') {
    l[i][1]--;
    if (l[i][1] <= 0) l.splice(i, 1);
  } else if (op === 'als' && l[i][0] === '91') l[i] = l[i][2] ? ['91', l[i][1]] : ['91', l[i][1], 1];
  // 同車種同 ALS 合併
  const m = new Map();
  for (const x of l) {
    const key = x[0] + '|' + (x[2] ? 1 : 0);
    m.set(key, (m.get(key) || 0) + x[1]);
  }
  const out = Array.from(m, ([key, n]) => {
    const [c, a] = key.split('|');
    return /** @type {[string,number,number?]} */ (a === '1' ? [c, Math.min(9, n), 1] : [c, Math.min(9, n)]);
  });
  if (!S.arr) S.arr = {};
  if (JSON.stringify(out) === JSON.stringify(arrDefault(k))) delete S.arr[k];
  else S.arr[k] = out;
}
