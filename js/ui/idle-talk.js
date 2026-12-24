// 俯視圖的閒聊泡泡：分隊、局本部各科室、指揮中心共用
// 純畫面：用現實時間與雜湊選人選句，不讀寫存檔、不用模擬亂數；兩個人輪流講，一句 5 秒、一段兩到四句
'use strict';

const TALK_SAY = 5; // 一句話的長度（秒，含換人的空檔）
const TALK_PER = TALK_SAY * 2; // 一輪（一問一答）的長度；三、四句的對話佔兩輪
/** 各畫面目前的對話 @type {Map<string, any>} */
const TALK_CUR = new Map();

const TALK_COOL = 300; // 同一段話講過之後的冷卻（現實秒數）；分隊、科室、指揮中心共用，換畫面也不會馬上重聽
/** 每段話（以第一句為代號）上次講的時間 @type {Map<string, number>} */
const TALK_HEARD = new Map();

/** 還在冷卻中 @param {string[]} l @param {number} t */
const talkCooling = (l, t) => TALK_HEARD.has(l[0]) && Math.abs(t - (TALK_HEARD.get(l[0]) || 0)) < TALK_COOL;

/** 從池子挑一段沒在冷卻的；全部都講過時，挑最久沒講的 @param {string[][]} all @param {number} h 雜湊 @param {number} t @returns {string[] | null} */
function talkPick(all, h, t) {
  const pool = talkPool(all); // 只留此刻說得通的（case-when.js）
  if (!pool.length) return null;
  const fresh = pool.filter((l) => !talkCooling(l, t));
  const l = fresh.length
    ? fresh[h % fresh.length]
    : pool.reduce((a, b) => ((TALK_HEARD.get(b[0]) || 0) < (TALK_HEARD.get(a[0]) || 0) ? b : a));
  TALK_HEARD.set(l[0], t);
  if (TALK_HEARD.size > 1500) for (const [k, v] of TALK_HEARD) if (Math.abs(t - v) >= TALK_COOL) TALK_HEARD.delete(k);
  return l;
}

/** 穩定雜湊 @param {string} s */
function talkHash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 13;
  return Math.imul(h, 2654435761) >>> 0;
}

/** 今天聊的幾個話題：每個地方不同、隔天換一批 @param {string[][][]} T 話題表 @param {string} key 地點代號 @param {number} n 幾個 @returns {string[][]} */
function talkTopics(T, key, n) {
  const o = [];
  for (let i = 0; i < n; i++) o.push(...T[(talkHash(key) + (S.day || 1) * n + i) % T.length]);
  return o;
}

/** 這個時段的台詞；結束超過 24 表示跨到隔天 @param {[number, number, string[][]][]} T @param {number} hr @returns {string[][]} */
const talkHours = (T, hr) => T.flatMap(([a, b, l]) => (hourIn(hr, a, b) ? l : []));

/**
 * 決定這一刻誰在說什麼；同一段對話中說話的人離開位置就結束
 * @param {string} key 畫面代號（換分隊、換科室就是不同代號）
 * @param {number} t 秒
 * @param {Array<{ x: number, y: number, tag: string, rm?: string, to?: string }>} spk 可以說話的人；rm 相同才會互相回話，有 to 時只由那一類人回話
 * @param {(tag: string) => string[][]} lines 某類人可說的對話：一句，或兩人輪流的二到四句
 * @param {number} [rate] 有人說話的比例
 * @param {(tag: string) => string[][]} [hot] 剛發生、該優先聊的話題；還沒講過的有六成機率先講，講過就回到平常的池子
 * @returns {{ x: number, y: number, s: string, a: number } | null}
 */
function talkNow(key, t, spk, lines, rate = 0.8, hot) {
  const slot = Math.floor(t / TALK_PER);
  let c = TALK_CUR.get(key);
  if (!c || slot < c.slot || slot >= c.slot + c.n) {
    c = { slot, n: 1, ln: null, at: [] };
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
      const can = (/** @type {string[]} */ l) => l.length === 1 || !!mate,
        h2 = talkHash(key + '#' + slot);
      const now = hot && h2 % 10 < 6 ? hot(A.tag).filter((l) => can(l) && !talkCooling(l, t)) : [];
      c.ln = talkPick(now.length ? now : lines(A.tag).filter(can), h2 >>> 4, t);
      if (c.ln) {
        c.n = Math.ceil(c.ln.length / 2);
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
