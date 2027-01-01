// 樓下（外圍）集合點：自己走出來的民眾留在門外一側，不會直接消失；可以派小組去問他們
// 只影響畫面與問話，用固定雜湊決定外觀，不耗用模擬亂數
'use strict';

/** 集合點在哪一側：有路的入口側；RTF 的入口側停滿救護車與警車，改到另一條路上 @param {any} B */
const tacAsmSide = (B) => {
  if (B.by && B.by.side) return B.by.side;
  const o = B.rtf && TAC_SIDES.find((s) => s !== B.arr && B.sd[s].road);
  return o || (B.sd[B.arr] && B.sd[B.arr].road ? B.arr : TAC_SIDES.find((s) => B.sd[s].road) || B.arr);
};

/** 一個人走出來 @param {any} B @param {number} seed @param {string} [es] 從哪一側的門出來 @param {any[]} [pk] 原本是哪一位（見 tac-who.js） */
function tacAsmAdd(B, seed, es, pk) {
  tacDoorLeave(B, es);
  const by = B.by,
    p = { hh: -1, st: 'out', u: 0, f: -1, c: 0, es, seed: seed & 0xffff, kid: 0, old: hsh(seed, 851) < 0.15 ? 1 : 0, say: '', sayT: 0, wp: [], pk }; // prettier-ignore
  if (by && by.mode === 'fire') {
    // 同棟住戶已經在樓下的，跟他們站在一起
    by.ppl.push({ ...p, id: by.ppl.length });
    tacByCount(by);
    return;
  }
  const L = B.asm || (B.asm = []);
  L.push({ ...p, id: L.length, sl: L.length + 1 });
}
/** 走到集合點的動畫 @param {any} B @param {number} dt */
function tacAsmStep(B, dt) {
  for (const p of B.asm || []) if (p.u < 1) p.u = Math.min(1, p.u + dt / 5);
}
