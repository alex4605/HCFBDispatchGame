// CIT 現場旁人的繪製：面向當事人、拿手機拍攝；同一段走廊或人行道合併成一個名牌（行為在 tac-cit-crowd.js）
'use strict';

/** 舉在胸前的手機 @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} a @param {number} r @param {number} T @param {number} sd */
function tacCrowdPhone(g, x, y, a, r, T, sd) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = '#0f172a';
  scRR(g, r * 0.95, -r * 0.42, r * 0.26, r * 0.84, 1);
  g.fill();
  // 錄影中的紅點
  if (Math.sin(T * 5 + sd) > -0.3) {
    g.fillStyle = '#ef4444';
    g.beginPath();
    g.arc(r * 1.4, -r * 0.42, r * 0.15, 0, TAU);
    g.fill();
  }
  g.restore();
}

/** @param {CanvasRenderingContext2D} g @param {any} B @param {any} G @param {number} vf @param {number} T */
function tacDrawCrowd(g, B, G, vf, T) {
  const P = B.psych,
    C = P && P.crowd;
  if (!C || !C.ppl.length) return;
  const r = tacPR(G.t),
    /** @type {Map<string, number[]>} */ tag = new Map();
  /** @type {any} */
  let sp = null;
  for (const p of C.ppl) {
    if (p.f !== vf || p.st === 'wait' || p.st === 'gone') continue;
    const x = G.bx + p.gx * G.t,
      y = G.by + p.gy * G.t,
      wk = p.wp.length > 0,
      a = wk ? p.a : Math.atan2(P.pat.vgy - p.gy, P.pat.vgx - p.gx) + Math.sin(T * 0.5 + p.seed) * 0.15,
      film = p.film && !wk && !p.bye,
      duty = p.nm === '值班同仁',
      look = duty ? { coat: '#1e3a5f', pant: '#1f2937', cut: 'shirt', teen: 0 } : p.lead ? { teen: 0 } : C.k === 'campus' ? { teen: 1 } : C.k === 'home' ? tacByWho(B, { ...p, hh: 0, hf: p.f, hc: p.c }) : {}; // prettier-ignore
    civAt(g, x, y, a, r * 0.92, tacByLook(p, { walk: wk ? Math.sin(T * 8 + p.id) : 0, arms: film ? 'phone' : p.lead && p.bye ? 'open' : '', ...look })); // prettier-ignore
    if (film) tacCrowdPhone(g, x, y, a, r * 0.92, T, p.seed);
    if (!wk) {
      // 名牌依稱呼與所在空間合併，人多時不會疊在一起
      const k = p.nm + '|' + p.c,
        t = tag.get(k) || [0, 0, 0];
      tag.set(k, [t[0] + x, Math.max(t[1], y), t[2] + 1]);
    }
    if (p.sayT > 0) sp = [x, y, p.say];
  }
  g.font = '600 9px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  /** @type {number[][]} */
  const put = [];
  for (const [k, t] of tag) {
    const s = k.split('|')[0] + (t[2] > 1 ? ' ' + t[2] + ' 人' : ''),
      w = g.measureText(s).width + 6,
      x = t[0] / t[2];
    let y = t[1] + r * 1.5;
    // 與前一個名牌重疊就往下移
    for (const q of put) if (Math.abs(q[0] - x) < (q[2] + w) / 2 && Math.abs(q[1] - y) < 12) y = q[1] + 12;
    put.push([x, y, w]);
    g.fillStyle = 'rgba(12,14,18,.7)';
    g.fillRect(x - w / 2, y, w, 11);
    g.fillStyle = '#a9b6c6';
    g.fillText(s, x, y + 1);
  }
  if (sp) tacPsychBubble(g, sp[0], sp[1] - r, sp[2]);
}
