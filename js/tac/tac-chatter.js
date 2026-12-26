// 戰術現場：圍觀民眾的討論聲（灰色斜體字，偶爾從畫面邊緣飄過）
// 有些是真線索（還沒搜到的受困者樓層、起火樓層、遲遲沒出水），
// 未開設聯訪處前會混進錯誤訊息（樓層講錯、傷亡誇大、起火原因亂猜）。
// 純表現層：以案件編號與時間雜湊選句，不耗用模擬 rng，也不改變任何狀態。
'use strict';

const TAC_CHAT_WIN = 7; // 每句佔一個時間窗（遊戲秒）
const TAC_CN_NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

/** 0～1 的固定雜湊 @param {number} a @param {number} b */
function tacChatHash(a, b) {
  let h = (Math.imul((a | 0) + 0x9e37, 2654435761) ^ Math.imul((b | 0) + 7, 40503)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 民眾口語的樓層（三樓、地下室） @param {any} B @param {number} f */
function tacChatFloor(B, f) {
  if (B.ship) return tacFlr(B, f);
  if (f < B.bf) return '地下室';
  const n = f - B.bf + 1;
  return (n <= 10 ? TAC_CN_NUM[n] : String(n)) + '樓';
}

/**
 * 依現場狀況挑一句民眾討論；沒有要說的時回傳 null
 * @param {any} inc @param {any} B @param {number} T
 * @returns {{ s: string, a: number, w: number } | null}
 */
function tacChatterLine(inc, B, T) {
  if (!B || B.done || typeof B.t0 !== 'number') return null;
  const el = T - B.t0;
  if (el < 4) return null;
  const w = Math.floor(el / TAC_CHAT_WIN);
  const id = inc.id | 0;
  if (tacChatHash(id, w * 11 + 1) > 0.55) return null;
  const ph = (el - w * TAC_CHAT_WIN) / TAC_CHAT_WIN;
  if (ph > 0.8) return null;
  // 淡入淡出
  const a = Math.min(1, ph / 0.12, (0.8 - ph) / 0.18);
  const r = (k) => tacChatHash(id, w * 11 + k);
  const pickOf = (arr, k) => arr[Math.floor(r(k) * arr.length) % arr.length];

  const fire = !tacNoFire(B) && !B.out;
  const media = !!(B.st && B.st.media);
  const burning = fire && B.cells.some((x) => x.fl);
  const attacking = B.sq.some((q) => q.task === 'attack');
  /** @type {string[]} */
  const clue = [];
  /** @type {string[]} */
  const rumor = [];
  /** @type {string[]} */
  const talk = [];

  // 真線索：還沒搜過、仍有人的房間所在樓層
  const hid = B.cells.find((x) => x.vic > 0 && !(x.srch >= 1) && x.f >= 0 && x.f < B.F);
  // 戶外現場沒有樓層，只說「那邊」
  const yard = !!(B.out || (B.T && B.T.out));
  if (hid && yard) {
    clue.push('…那邊好像有人…', '…剛剛那邊有人在揮手…', '…我有聽到那邊有人在喊救命…');
  } else if (hid) {
    const fl = tacChatFloor(B, hid.f);
    clue.push(
      '…這裡' + fl + '好像有人…',
      '…剛剛' + fl + '窗戶那邊有人在揮手…',
      '…' +
        fl +
        (B.ship
          ? '那邊是船員睡覺的地方…'
          : KIND_SET.askOwner.has(B.k)
            ? '那戶的阿婆平常都在家…'
            : '那邊剛剛還有人在裡面…'),
      '…我有聽到' + fl + '有人在喊救命…',
    );
  } else if (B.vtot > 0 && B.resc >= B.vtot) {
    talk.push('…聽說裡面的人都救出來了…', '…剛剛背出來的那個好像還有意識…');
  }
  if (fire) {
    if (burning && !attacking && el > 25) clue.push('…你看是不是沒水…', '…怎麼還沒開始噴水…', '…消防栓是不是在對面…');
    if (burning && attacking) talk.push('…有水了有水了…', '…煙變白了，應該有壓下來…');
    if (!yard && typeof B.of === 'number' && B.of < B.F) clue.push('…火好像是從' + tacChatFloor(B, B.of) + '開始燒的…');
    talk.push('…好嗆喔，往後退一點…', '…我家機車停在那邊啦…', '…拍一下拍一下…');
    if (!yard && !B.ship) talk.push('…這棟之前就有人在亂堆東西…');
    if (!media) {
      const wrongF = Math.max(B.bf, Math.min(B.F - 1, (B.of | 0) + (r(5) < 0.5 ? 2 : -1)));
      if (wrongF !== B.of) rumor.push('…聽說是' + tacChatFloor(B, wrongF) + '起火的啦…');
      rumor.push(
        '…裡面還有十幾個人沒出來…',
        '…是瓦斯爆炸啦，我朋友說的…',
        '…新聞說已經死好幾個了…',
        '…聽說消防車水箱是空的…',
        '…是不是有人故意放火…',
      );
    }
  } else {
    // 露天的火警（車輛、垃圾場）：看得到火和煙
    if (!tacNoFire(B)) talk.push('…煙好黑，往後退一點…', '…拍一下拍一下…', '…那邊會不會燒到旁邊的車…');
    talk.push('…發生什麼事…', '…救護車來了，讓一下…', '…好可怕喔…', '…不要擠啦…');
    if (!media)
      rumor.push(
        '…聽說有人死掉了…',
        yard ? '…聽說裡面還有人沒出來…' : '…好像是有人在打架…',
        !tacNoFire(B) ? '…聽說燒起來之前有爆一聲…' : B.traf ? '…我同學說是被車撞的…' : '…我朋友說新聞已經在報了…',
      );
  }
  talk.push(...tacChatMore(B, fire));
  if (media) talk.push('…剛剛發言人有出來講了…', hid ? '…記者會說還在搜索…' : '…記者會說現場都在控制中…');

  let pool;
  const roll = r(3);
  if (clue.length && roll < 0.4) pool = clue;
  else if (rumor.length && roll < 0.72) pool = rumor;
  else pool = talk.length ? talk : clue.length ? clue : rumor;
  if (!pool.length) return null;
  return { s: pickOf(pool, 4), a: Math.max(0, a), w };
}

/** 在戰術畫面下緣繪製民眾討論聲（螢幕座標） @param {CanvasRenderingContext2D} g @param {any} inc @param {any} B @param {any} G */
function tacDrawChatter(g, inc, B, G) {
  const ln = tacChatterLine(inc, B, S.t);
  if (!ln || ln.a <= 0.02) return;
  const left = G.sw > 0 ? G.sx + G.sw + 16 : 12;
  const span = Math.max(40, tW * 0.55 - left);
  const x = left + tacChatHash(inc.id | 0, ln.w * 11 + 7) * span;
  const y = tH - 44 - tacChatHash(inc.id | 0, ln.w * 11 + 8) * 70;
  g.save();
  g.font = 'italic ' + (tW <= 680 ? '11px ' : '12px ') + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillStyle = 'rgba(0,0,0,' + (0.45 * ln.a).toFixed(2) + ')';
  g.fillText(ln.s, x + 1, y + 1);
  g.fillStyle = 'rgba(168,172,180,' + (0.85 * ln.a).toFixed(2) + ')';
  g.fillText(ln.s, x, y);
  g.restore();
}
