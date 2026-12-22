// 交誼廳電視旁的遊戲機：每個分隊固定一台 S 家或 N 家的，午休與晚上有人坐沙發時會一起玩
// 今天玩哪一款依日期雜湊；純畫面，不寫存檔、不用模擬亂數
'use strict';

/** 這個分隊的遊戲機是哪一家的（固定不變） @param {number} si @returns {'s' | 'n'} */
const stnConBrand = (si) => (talkHash('console' + si) % 100 < 50 ? 's' : 'n');
/** 各家會玩的遊戲 */
const STN_CON_GAMES = { n: ['brawl', 'kart', 'kitchen'], s: ['soccer', 'fight', 'hunt'] };
/** 沙發上的位子 */
const stnConSeat = (L, s) => s[4] === 'desk' && s[3] === 'sit' && s[1] > L.desk.y + L.desk.h - 20;

/** 此刻在玩哪一款；沒人玩時回傳空字串 @param {number} si @param {any} life @param {any[]} ready */
function stnConNow(si, life, L, ready) {
  const { hr } = life;
  if ((life.mode !== 'day' && life.mode !== 'gym') || life.tea || stnQuiet(si)) return '';
  if (hr !== 12 && (hr < 18 || hr >= 22)) return '';
  const h = stnLifeHash(si, 'con' + (hr >> 1));
  if (h % 5 > 2 || !ready.some((s) => stnConSeat(L, s))) return '';
  return STN_CON_GAMES[stnConBrand(si)][(h >>> 6) % 3];
}

/** 電視、電視下的主機與手把 */
function stnDrawConsole(g, L, si, life, ready, t) {
  const D = L.desk,
    x = D.x + D.w * 0.48 + 4,
    y = D.y + 17,
    on = !!life.con,
    n = stnConBrand(si) === 'n';
  stnBox(g, x + 2, y, 26, 5.6, '#5b4630', 0.8);
  if (n) {
    // N 家：底座插著主機，兩側紅藍手把
    stnBox(g, x + 4, y + 1, 9, 3.6, '#111827', 0.6);
    g.fillStyle = '#ef4444';
    g.fillRect(x + 12, y + 1.3, 1.6, 3);
    g.fillStyle = '#38bdf8';
    g.fillRect(x + 3.4, y + 1.3, 1.6, 3);
  } else {
    // S 家：白色外殼、中間黑色，開機時亮藍燈
    stnBox(g, x + 4, y + 0.8, 10, 4.2, '#f8fafc', 1.6);
    g.fillStyle = '#111827';
    g.fillRect(x + 5, y + 2.1, 8, 1.6);
    g.fillStyle = on ? '#60a5fa' : '#475569';
    g.fillRect(x + 5, y + 1.7, 8, 0.5);
  }
  // 沒人玩時手把放在櫃子上
  const pad = (px, py, k) => {
    stnBox(g, px - 2, py - 1, 4, 2, n ? '#1f2937' : '#e2e8f0', 0.9);
    g.fillStyle = n ? ['#ef4444', '#38bdf8'][k % 2] : '#3b82f6';
    g.fillRect(px + (k % 2 ? 0.9 : -1.9), py - 0.8, 1, 1.6);
  };
  if (!on) {
    pad(x + 18, y + 2.8, 0);
    pad(x + 24, y + 2.8, 1);
    return;
  }
  // 分割畫面，依遊戲換顏色
  const C = {
    brawl: ['#f472b6', '#fde047'],
    kart: ['#4ade80', '#f87171'],
    kitchen: ['#fb923c', '#fef3c7'],
    soccer: ['#22c55e', '#16a34a'],
    fight: ['#ef4444', '#3b82f6'],
    hunt: ['#7c3aed', '#84cc16'],
  }[life.con];
  for (let k = 0; k < 2; k++) {
    g.fillStyle = C[k];
    g.fillRect(x + 1 + k * 14, y - 3.6, 14, 2.2);
    g.fillStyle = '#fff';
    g.fillRect(x + 7 + k * 14 + Math.sin(t * (2.3 + k) + k * 2) * 5, y - 3.2, 1.6, 1.4);
  }
  ready.filter((s) => stnConSeat(L, s)).forEach((s, k) => pad(s[0] + Math.sin(t * 9 + k * 2) * 0.35, s[1] - 4.6, k));
}

/** 玩哪一款講哪些話 @type {Record<string, string[][]>} */
const STN_CON_TALK = {
  brawl: [
    ['你怎麼又選那個粉色角色？', '可愛又會飛，不行嗎？'],
    ['粉色那隻又把我吞掉了！', '還學你的招式打你。'],
    ['說好不丟道具的！', '那是它自己掉下來的。'],
    ['我掉下去了，拉我！', '這個遊戲沒有拉人。'],
    ['你都躲在旁邊等我們打完。', '這叫戰術撤退。'],
  ],
  kart: [
    ['誰丟的龜殼！', '不是我，是後面那個。'],
    ['終點前被打到，我不玩了！', '再一場啦。'],
    ['你開消防車也這樣過彎嗎？', '那台不能甩尾。'],
    ['手把一歪身體也跟著歪。', '這樣比較快。'],
    ['香蕉皮放在門口很沒品。', '有用就好。'],
  ],
  kitchen: [
    ['盤子！我要盤子！', '你自己洗！'],
    ['鍋子燒起來了！滅火器！', '我們是專業的…怎麼還在燒。'],
    ['誰把番茄丟到水裡？', '手滑。'],
    ['連遊戲裡都要救火。', '這個沒有加班費。'],
  ],
  soccer: [
    ['這樣也不算犯規？', '裁判是電腦，去跟它講。'],
    ['傳給我！傳給我！', '你站在越位的地方。'],
    ['你又選最強那隊。', '有得選為什麼不選？'],
    ['進了！進了！', '小聲點，值班台在講電話。'],
  ],
  fight: [
    ['你只會一直按同一招。', '會贏就是好招。'],
    ['剛剛那下我有擋！', '手把說沒有。'],
    ['輸的去洗碗。', '…三戰兩勝。'],
    ['我練這角色練了一個月。', '看不出來。'],
  ],
  hunt: [
    ['補血！先補血！', '我藥水全喝完了。'],
    ['這隻王打了三天了。', '比考試還難。'],
    ['等更新等了四十分鐘。', '然後就出勤了。'],
    ['你剛剛是不是打到我？', '你站太近。'],
  ],
};
/** 跟機器有關的話 @type {Record<string, string[][]>} */
const STN_CON_BRAND = {
  n: [
    ['手把又自己往左飄了。', '拿去送修，這支是老毛病。'],
    ['紅色那支給我。', '紅色是我的，你拿藍色。'],
    ['這台可以帶去值班台玩嗎？', '你想被寫報告嗎？'],
  ],
  s: [
    ['這台開機聲音好大。', '比空壓機小聲啦。'],
    ['手把沒電了。', '插著線玩，不要絆到人。'],
    ['當初大家湊錢買的，愛惜一點。', '我出最多，我先玩。'],
  ],
};
/** 玩遊戲機的人會講的話 @param {number} si @param {string} game @returns {string[][]} */
function stnConLines(si, game) {
  return game ? [...STN_CON_TALK[game], ...STN_CON_TALK[game], ...STN_CON_BRAND[stnConBrand(si)]] : [];
}
