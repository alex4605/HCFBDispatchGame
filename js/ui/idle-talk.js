// 俯視圖的閒聊泡泡：分隊、局本部各科室、指揮中心共用
// 純畫面：用現實時間與雜湊選人選句，不讀寫存檔、不用模擬亂數；兩個人輪流講，一句 5 秒、一段兩到四句
'use strict';

const TALK_SAY = 5; // 一句話的長度（秒，含換人的空檔）
const TALK_PER = TALK_SAY * 2; // 一輪（一問一答）的長度；三、四句的對話佔兩輪
/** 各畫面目前的對話 @type {Map<string, any>} */
const TALK_CUR = new Map();

/** 穩定雜湊 @param {string} s */
function talkHash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 13;
  return Math.imul(h, 2654435761) >>> 0;
}

/**
 * 決定這一刻誰在說什麼；同一段對話中說話的人離開位置就結束
 * @param {string} key 畫面代號（換分隊、換科室就是不同代號）
 * @param {number} t 秒
 * @param {Array<{ x: number, y: number, tag: string, rm?: string, to?: string }>} spk 可以說話的人；rm 相同才會互相回話，有 to 時只由那一類人回話
 * @param {(tag: string) => string[][]} lines 某類人可說的對話：一句，或兩人輪流的二到四句
 * @param {number} [rate] 有人說話的比例
 * @returns {{ x: number, y: number, s: string, a: number } | null}
 */
function talkNow(key, t, spk, lines, rate = 0.8) {
  const slot = Math.floor(t / TALK_PER);
  let c = TALK_CUR.get(key);
  if (!c || slot < c.slot || slot >= c.slot + c.n) {
    c = { slot, n: 1, ln: null, said: c ? c.said : [], at: [] };
    TALK_CUR.set(key, c);
    const h = talkHash(key + '|' + slot);
    if (spk.length && (h % 1000) / 1000 < rate) {
      const A = spk[(h >>> 10) % spk.length];
      // 回話的人：最近、而且夠近的另一個人
      let mate = null,
        bd = 60;
      for (const p of spk) {
        const d = Math.hypot(p.x - A.x, p.y - A.y);
        if (p !== A && p.rm === A.rm && (!A.to || p.tag === A.to) && d > 3 && d < bd) {
          bd = d;
          mate = p;
        }
      }
      const all = lines(A.tag).filter((l) => l.length === 1 || mate),
        // 台詞少的場合只避開最近講過的七成，才不會全部都算講過
        recent = c.said.slice(0, Math.max(1, Math.floor(all.length * 0.7))),
        pool = all.filter((l) => !recent.includes(l[0]));
      if (pool.length) {
        c.ln = pool[talkHash(key + '#' + slot) % pool.length];
        c.n = Math.ceil(c.ln.length / 2);
        c.said = [c.ln[0], ...c.said].slice(0, 12);
        c.at = [A, mate].map((p) => p && [p.x, p.y]);
      }
    }
  }
  if (!c.ln) return null;
  const ph = t - c.slot * TALK_PER,
    k = Math.floor(ph / TALK_SAY),
    s = c.ln[k],
    p = c.at[k % 2];
  if (!s || !p || !spk.some((q) => Math.abs(q.x - p[0]) < 4 && Math.abs(q.y - p[1]) < 4)) return null;
  const e = ph - k * TALK_SAY,
    a = Math.min(1, e / 0.25, (TALK_SAY - 0.7 - e) / 0.4);
  return a > 0.02 ? { x: p[0], y: p[1], s, a } : null;
}

/** 畫一個泡泡：在人頭上方，超出畫面時往內收；太靠上緣時改畫在下方。used 記錄已畫的泡泡，重疊時往上錯開 */
function talkDraw(g, b, W, sz, gap, used) {
  if (!b) return;
  g.save();
  g.globalAlpha = b.a;
  g.font = '600 ' + sz + 'px ' + FONT;
  const w = g.measureText(b.s).width + sz * 1.2,
    h = sz * 1.75,
    x = Math.max(3, Math.min(W - w - 3, b.x - w / 2)),
    up = b.y - gap - h > 2;
  let y = up ? b.y - gap - h : b.y + gap;
  if (used) {
    for (let n = 0; n < 4; n++) {
      const r = used.find((q) => x < q[0] + q[2] && x + w > q[0] && y < q[1] + q[3] + 1 && y + h + 1 > q[1]);
      if (!r) break;
      y = up && r[1] - h - 2 > 2 ? r[1] - h - 2 : r[1] + r[3] + 2;
    }
    used.push([x, y, w, h]);
  }
  const tip = Math.max(x + 5, Math.min(x + w - 5, b.x));
  g.fillStyle = 'rgba(0,0,0,.35)';
  scRR(g, x + 0.8, y + 1, w, h, h * 0.35);
  g.fill();
  g.fillStyle = 'rgba(250,248,240,.97)';
  scRR(g, x, y, w, h, h * 0.35);
  g.fill();
  g.beginPath();
  g.moveTo(tip - 2.6, up ? y + h - 0.3 : y + 0.3);
  g.lineTo(tip + 2.6, up ? y + h - 0.3 : y + 0.3);
  g.lineTo(tip, up ? y + h + 3.6 : y - 3.6);
  g.fill();
  g.fillStyle = '#1a1a18';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(b.s, x + w / 2, y + h / 2 + 0.4);
  g.restore();
}

/** 冒煙的熱氣（咖啡、電鍋、炒菜） */
function talkSteam(g, x, y, t, k) {
  g.lineWidth = 0.7;
  for (let i = 0; i < 2; i++) {
    const p = (t * 0.45 + i * 0.5 + k * 0.17) % 1;
    g.strokeStyle = 'rgba(226,232,240,' + (0.4 * (1 - p)).toFixed(2) + ')';
    g.beginPath();
    g.moveTo(x + i * 1.6 - 0.8, y - p * 6);
    g.quadraticCurveTo(x + i * 1.6 + Math.sin(t * 2 + i) * 1.5, y - 2 - p * 6, x + i * 1.6 - 0.8, y - 4 - p * 6);
    g.stroke();
  }
}
