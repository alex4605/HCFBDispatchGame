// 爆炸與倒塌的演出：火球、衝擊波、碎片與揚塵，配上爆炸聲與倒塌聲（事件由 tac-fx.js 的 tacFxEvt 轉來）
// 用真實時間播放，事件暫停時照樣演完；碎片方向由雜湊決定，不用 rng()、不改遊戲狀態
'use strict';
const TAC_BOOM_MS = { blast: 4200, dust: 7000 };
/** @type {{B: any, k: 'blast' | 'dust', f: number, c: number, t: number, big: number}[]} */
const TAC_BOOMS = [];
/**
 * 從事件文字判斷是不是爆炸或倒塌；不是就回傳 null
 * @param {string} ty @param {string} s @returns {{k: 'blast' | 'dust', big: number, own?: boolean} | null}
 */
function tacBoomKind(ty, s) {
  if (ty === 'collapse') return { k: 'dust', big: 1.6 };
  if (ty !== 'danger' || /^決策|警戒|閃燃|暴力/.test(s)) return null;
  if (/崩塌/.test(s)) return { k: 'dust', big: 0.7 };
  if (/爆燃/.test(s)) return { k: 'blast', big: 0.7, own: true }; // 爆燃另有自己的聲音（tacBackdraft）
  if (/BLEVE/.test(s)) return { k: 'blast', big: 1.7 };
  return /爆/.test(s) ? { k: 'blast', big: 1 } : null;
}
/** @param {number[] | undefined} at 發生位置 [樓層, 格]；倒塌沒有單一位置時不給 */
function tacBoom(B, ty, s, at) {
  const b = tacBoomKind(ty, s);
  if (!b) return null;
  const t = performance.now(),
    fl = at ? [at[0]] : ty === 'collapse' && B.cz ? [...B.cz] : [TAC.vf],
    here = B.out || fl.includes(TAC.vf);
  for (let i = TAC_BOOMS.length - 1; i >= 0; i--)
    if (TAC_BOOMS[i].B !== B || t - TAC_BOOMS[i].t > TAC_BOOM_MS[TAC_BOOMS[i].k]) TAC_BOOMS.splice(i, 1);
  for (const f of fl) TAC_BOOMS.push({ B, k: b.k, f, c: at ? at[1] : -1, t, big: b.big });
  if (b.k === 'dust') sfxCollapse(b.big, !here);
  else if (!b.own) sfxBlast(b.big, !here);
  return { ...b, here };
}
/** @param {number} vf 目前樓層；別的樓層倒塌時只落下一點灰 */
function tacBoomDraw(g, B, G, vf) {
  const now = performance.now();
  for (const b of TAC_BOOMS) {
    const ms = now - b.t;
    if (b.B !== B || ms < 0 || ms > TAC_BOOM_MS[b.k]) continue;
    const here = B.out || b.f === vf;
    if (!here && (b.k === 'blast' || vf >= b.f)) continue;
    const p = b.c >= 0 ? G.ctr(b.c) : [G.bx + G.bw / 2, G.by + G.bh / 2];
    g.save();
    if (b.k === 'blast') tacBlastDraw(g, p, G.t * b.big, ms);
    else
      tacDustDraw(g, p, b.c >= 0 ? [G.t * 1.8, G.t * 1.8] : [G.bw * 0.55, G.bh * 0.55], G.t, ms, here ? 1 : 0.3, b.t);
    g.restore();
  }
}
/** 火球 → 衝擊波 → 碎片 → 濃煙 @param {number} u 火球大小 */
function tacBlastDraw(g, p, u, ms) {
  const [x, y] = p;
  const puff = (rgb, a, px, py, r) => {
    g.globalAlpha = Math.max(0, Math.min(1, a));
    g.drawImage(skySpr(rgb, 0.9), px - r, py - r, r * 2, r * 2);
  };
  // 濃煙：火球收縮時接著翻出來
  const q = (ms - 250) / 3900;
  if (q > 0 && q < 1)
    for (let i = 0; i < 14; i++) {
      const an = hsh(i, 81) * TAU,
        d = u * (0.3 + 1.5 * Math.pow(q, 0.5) * hsh(i, 82));
      puff(
        i % 3 ? '58,50,46' : '92,82,74',
        0.8 * Math.pow(1 - q, 1.2) * Math.min(1, q * 9),
        x + Math.cos(an) * d,
        y + Math.sin(an) * d - u * 0.6 * q,
        u * (0.5 + 0.8 * q),
      );
    }
  // 火球：0.12 秒內衝到最大，一秒內燒完
  const f = ms / 1000;
  if (f < 1) {
    const r = u * 1.7 * Math.min(1, Math.pow(ms / 120, 0.6)) * (1 - 0.25 * f),
      a = Math.pow(1 - f, 1.3);
    g.globalCompositeOperation = 'lighter';
    puff('255,84,20', a, x, y, r);
    for (let i = 0; i < 9; i++) {
      const an = hsh(i, 83) * TAU + f * 0.6,
        d = r * (0.3 + 0.4 * hsh(i, 84));
      puff(i % 2 ? '255,140,40' : '255,190,80', a * 0.8, x + Math.cos(an) * d, y + Math.sin(an) * d, r * 0.42);
    }
    puff('255,244,214', Math.max(0, 1 - f * 2.6), x, y, r * 0.6);
    g.globalCompositeOperation = 'source-over';
  }
  // 衝擊波
  const w = ms / 480;
  if (w < 1) {
    g.globalAlpha = 0.7 * (1 - w);
    g.strokeStyle = '#fff3dc';
    g.lineWidth = 1 + 7 * (1 - w);
    g.beginPath();
    g.arc(x, y, u * (0.5 + 3.4 * Math.pow(w, 0.6)), 0, TAU);
    g.stroke();
  }
  tacDebris(g, p, u * 2.6, ms, 1300, 20, '#ffb45a', '#3a322c');
}
/** 往外飛散、減速後落地的碎片 @param {string} hot 剛飛出時的顏色 @param {string} cold */
function tacDebris(g, p, reach, ms, dur, n, hot, cold) {
  const k = ms / dur;
  if (k >= 1.6) return;
  const m = Math.min(1, k);
  g.globalAlpha = Math.min(1, (1.6 - k) * 1.7);
  g.fillStyle = k < 0.45 ? hot : cold;
  for (let i = 0; i < n; i++) {
    const an = hsh(i, 86) * TAU,
      d = reach * (0.3 + 0.7 * hsh(i, 87)) * (1 - Math.pow(1 - m, 2.6)),
      z = 1.4 + 2.6 * hsh(i, 88);
    g.save();
    g.translate(p[0] + Math.cos(an) * d, p[1] + Math.sin(an) * d);
    g.rotate(an + m * 9 * hsh(i, 89));
    g.fillRect(-z / 2, -z / 3, z, z * 0.66);
    g.restore();
  }
}
/** 倒塌揚塵：先噴出、再瀰漫、慢慢沉降 @param {number[]} R 範圍半徑 @param {number} al 濃度 @param {number} sd 種子 */
function tacDustDraw(g, p, R, t, ms, al, sd) {
  const k = ms / TAC_BOOM_MS.dust,
    a = Math.min(1, ms / 260) * Math.pow(1 - k, 1.1) * al,
    sp = 0.55 + 0.6 * (1 - Math.pow(1 - Math.min(1, ms / 1500), 3)),
    s0 = Math.round(sd) % 97;
  if (al === 1) tacDebris(g, p, Math.max(R[0], R[1]) * 0.9, ms, 900, 26, '#a89c8a', '#5d564c');
  const n = 44;
  for (let i = 0; i < n; i++) {
    const an = hsh(i + s0, 91) * TAU + ms * 0.00006 * (i % 2 ? 1 : -1),
      d = Math.sqrt(hsh(i + s0, 92)) * sp,
      r = Math.max(t * 0.7, R[0] * 0.3) * (0.7 + 0.6 * hsh(i + s0, 93)) * (0.7 + 0.5 * k);
    g.globalAlpha = a * (0.75 + 0.25 * hsh(i + s0, 94));
    g.drawImage(
      skySpr(i % 3 ? '156,144,126' : '112,102,90', 0.95),
      p[0] + Math.cos(an) * d * R[0] - r,
      p[1] + Math.sin(an) * d * R[1] - r,
      r * 2,
      r * 2,
    );
  }
}
