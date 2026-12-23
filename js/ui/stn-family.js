// 隊員家人來分隊：下班放學後，偶爾有媽媽或爸爸帶小朋友來找值班的另一半
// 依分隊與日期的雜湊決定，不寫存檔、不用模擬亂數；人出勤不在隊時就在值班台旁邊等，出勤鈴響時揮手送行
'use strict';
const STN_FAM_M0 = 960, // 下午四點到晚上八點半，分三段，每段最多一組
  STN_FAM_LEN = 90;
/** 帶來的東西或在做的事 @type {Array<'hug' | 'hat' | 'draw' | 'food' | 'hw'>} */
const STN_FAM_DO = ['hug', 'hat', 'draw', 'food', 'hw'];

/** 這個時刻來找隊員的家人；mom 為在隊上的是媽媽 @param {number} si @param {any} life */
function stnFamily(si, life) {
  const n = Math.floor((life.m - STN_FAM_M0) / STN_FAM_LEN);
  if (n < 0 || n > 2 || life.mode === 'brief' || life.mode === 'roll' || life.mode === 'night') return null;
  const h = stnLifeHash(si, 'fam' + n);
  if (h % 6) return null;
  const mom = (h >>> 5) % 5 < 2,
    kids = 1 + ((h >>> 8) % 3 === 0 ? 1 : 0);
  return {
    k: 'fam',
    why: (mom ? '爸爸' : '媽媽') + '帶小朋友來找' + (mom ? '媽媽' : '爸爸'),
    kids,
    mom,
    act: STN_FAM_DO[(h >>> 11) % STN_FAM_DO.length],
    at: STN_FAM_M0 + n * STN_FAM_LEN,
    seed: (h >>> 14) % 40,
  };
}
/** 從 i 起第一個指定性別的人物編號（髮型依編號決定） */
function stnFamI(i, fem) {
  while (stnFemale(i) !== fem) i++;
  return i;
}
/** 隊員從待命的人裡起身去陪家人；沒有人在隊上時回傳 false @param {any[]} ready */
function stnFamTake(v, ready) {
  for (let i = ready.length - 1; i >= 0; i--)
    if (ready[i][4] === 'desk' || ready[i][4] === 'dine') {
      ready.splice(i, 1);
      return true;
    }
  return false;
}
/** 各人的位置：走進來、待著、離開 @returns {{ me: number[], mate: number[], kid: number[][], walk: boolean, dir: number }} */
function stnFamPos(L, v, life) {
  const R = L.desk,
    // 時刻以分為單位會一格一格跳，這裡用連續時間
    m = GAME_DAY_START_MIN + ((((S.t % DAY_LEN) + DAY_LEN) % DAY_LEN) / DAY_LEN) * 1440,
    el = (((m % 1440) + 1440) % 1440) - v.at,
    inn = Math.min(1, Math.max(0, el / 9)),
    out = Math.min(1, Math.max(0, (el - (STN_FAM_LEN - 9)) / 9)),
    f = (life.m >= v.at ? inn : 1) * (1 - out),
    x0 = R.x + 3,
    // 小朋友跑比較快
    at = (x, y, q) => [x0 + (x - x0) * Math.min(1, f * q), R.y + 66 + (y - R.y - 66) * Math.min(1, f * q)];
  return {
    me: [R.x + 54, R.y + 55],
    mate: at(R.x + 36, R.y + 47, 1),
    kid: [at(R.x + 45, R.y + 58, 1.5), at(R.x + 45, R.y + 67, 1.3)].slice(0, v.kids),
    walk: f < 0.99 && f > 0,
    dir: out > 0 ? Math.PI : 0,
  };
}
/**
 * 畫來訪的家人 @param {any} v @param {boolean} here 隊員在不在隊 @param {boolean} alarm 正在出勤：揮手送行
 */
function stnDrawFamily(g, L, v, life, here, alarm, t) {
  const Q = stnFamPos(L, v, life),
    still = !Q.walk;
  const wave = alarm ? 'both' : '',
    step = Q.walk ? Math.sin(t * 9) : 0;
  if (here && !alarm) stnPerson(g, Q.me[0], Q.me[1], Math.PI, { i: stnFamI(20 + v.seed, v.mom), t });
  const mate = { seed: 60 + v.seed, T: t, old: 0, hs: v.mom ? 'short' : 'pony', coat: v.mom ? '#0f766e' : '#be185d' };
  civAt(g, Q.mate[0], Q.mate[1], Q.walk ? Q.dir : alarm ? -Math.PI / 2 : 0.4, STN_CIV_R, { ...mate, walk: step, arms: wave }); // prettier-ignore
  if (v.act === 'food' && !alarm) {
    // 便當袋：到了就交給隊員
    const p = still && here ? [Q.me[0] - 4.5, Q.me[1] - 3] : [Q.mate[0] + 4, Q.mate[1] + 2];
    stnBox(g, p[0] - 2, p[1] - 1.8, 4, 3.6, '#f97316', 0.8);
    g.fillStyle = '#fff7ed';
    g.fillRect(p[0] - 1.2, p[1] - 0.4, 2.4, 0.8);
  }
  Q.kid.forEach((p, k) => {
    const hop = still && !alarm && v.act !== 'hw' ? Math.abs(Math.sin(t * 3.4 + k * 1.3)) * 1.8 : 0;
    g.save();
    g.translate(p[0], p[1] - hop);
    civAt(g, 0, 0, Q.walk ? Q.dir : alarm ? -Math.PI / 2 : Math.sin(t * 0.8 + k) * 0.4, STN_CIV_R, {
      seed: 90 + v.seed + k * 7,
      T: t,
      kid: 1,
      coat: ['#facc15', '#38bdf8'][k],
      walk: step,
      crouch: still && v.act === 'hw' && !alarm,
      arms: wave || (still && here && v.act === 'hug' && !k ? 'open' : ''),
    });
    g.scale(0.68, 0.68);
    if (v.act === 'hat' && here && still && !k) {
      // 戴著太大的消防頭盔
      g.fillStyle = '#facc15';
      g.beginPath();
      g.ellipse(0, -0.2, 4.2, 4.6, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#dc2626';
      g.fillRect(1.8, -1.1, 1.6, 2.2);
      g.fillStyle = 'rgba(120,53,15,.5)';
      g.fillRect(-3, -0.4, 6, 0.8);
    }
    g.restore();
  });
  const k0 = Q.kid[0];
  if (still && v.act === 'draw' && !alarm) {
    // 自己畫的消防車
    stnBox(g, k0[0] + 2.4, k0[1] - 2.6, 5, 4, '#f8fafc', 0.4);
    g.fillStyle = '#dc2626';
    g.fillRect(k0[0] + 3.2, k0[1] - 1.4, 3.2, 1.4);
  } else if (still && v.act === 'hw' && !alarm) {
    stnBox(g, k0[0] + 3, k0[1] - 3.4, 4.6, 7, '#a47b4a', 0.8);
    g.fillStyle = '#f8fafc';
    g.fillRect(k0[0] + 3.7, k0[1] - 2.2, 3.2, 4.4);
    g.strokeStyle = '#2563eb';
    g.lineWidth = 0.4;
    for (let i = 0; i < 1 + (Math.floor(t * 0.6) % 4); i++) {
      g.beginPath();
      g.moveTo(k0[0] + 4.1, k0[1] - 1.5 + i);
      g.lineTo(k0[0] + 6.4, k0[1] - 1.5 + i);
      g.stroke();
    }
  }
}

/** 對話：kid 小朋友說、me 隊員說、mate 帶來的家長說；# 代入「爸爸」或「媽媽」（隊上的那位） @type {Record<string, Record<string, string[][]>>} */
const STN_FAM_L = {
  any: {
    kid: [
      ['#！我今天有乖！', '真的嗎？那給你按一下警示燈。'],
      ['#，你什麼時候回家？', '明天早上，你起床就看到了。'],
      ['#，這台車是你的嗎？', '是大家的，今天輪到我開。'],
      ['#身上有煙的味道。', '洗過三次了耶！'],
      ['#，我可以住這裡嗎？', '半夜很吵喔，會一直響。'],
      ['我同學說消防員最厲害！', '你同學很有眼光。'],
      ['#，你今天有救人嗎？', '有一個阿嬤說謝謝我們。'],
      ['我長大也要開這台！', '那要先把青菜吃完。'],
      ['為什麼你們的床都一樣？', '因為每個人都很快要跑走。'],
    ],
    me: [
      ['作業寫完了沒？', '…快了。'],
      ['來，抱一下，等一下又要忙了。', '#抱緊一點！'],
      ['在家有沒有聽話？', '有！大概有。'],
      ['車子旁邊不要跑，地上會滑。', '好——'],
    ],
    mate: [
      ['他一直說要來看你。', '我也想你們。'],
      ['你看起來好累，有沒有睡？', '有啦，瞇了一下。'],
      ['明天下班記得去接小孩。', '記得，三點五十。'],
      ['我們待一下就走，不吵你。', '沒關係，難得今天比較閒。'],
      ['家裡水管又漏了。', '明天回去我修。'],
      ['颱風天你都不在家，我會怕。', '我也怕，所以更要去。'],
    ],
  },
  hug: { kid: [['#！抱抱！', '哇，又變重了！']], me: [['跑這麼快，小心跌倒！', '#接住我！']], mate: [] },
  hat: {
    kid: [
      ['好重喔！我看不到了！', '這頂比你的頭大兩倍。'],
      ['我是消防員！哪裡有火！', '報告隊長，這裡沒有火！'],
    ],
    me: [['扶好，不要掉下來。', '#你看！帥不帥！']],
    mate: [['我幫你們拍一張。', '等等，我帽子也戴一下。']],
  },
  draw: {
    kid: [
      ['這是我畫的消防車！', '畫得比真的還好看！'],
      ['這個是#，這個是火。', '我怎麼比火還大隻！'],
    ],
    me: [['我貼在我櫃子上，每天看。', '不可以弄丟喔！']],
    mate: [['他畫了一整個下午。', '我要拿去護貝。']],
  },
  food: {
    kid: [
      ['這個蛋是我煎的！', '你會煎蛋了喔！'],
      ['便當裡有我最喜歡的蛋，分你。', '這麼好！'],
    ],
    me: [['好香，今天是什麼？', '有滷肉，快趁熱吃！']],
    mate: [
      ['趁熱吃，不要又放到冷掉。', '我現在就吃，誰都不准響。'],
      ['多帶了幾份，給你同事。', '他們會感動到哭。'],
    ],
  },
  hw: {
    kid: [
      ['#，這題數學我不會。', '…我去問一下分隊長。'],
      ['作文題目是「我的家人」。', '要寫我嗎？寫帥一點。'],
    ],
    me: [['字寫整齊一點。', '你的字也很醜啊。']],
    mate: [['老師說要家長簽名。', '好，我簽，考幾分？']],
  },
};
/** 人出勤了，在值班台等 @type {Record<string, string[][]>} */
const STN_FAM_WAIT = {
  kid: [
    ['#去哪裡了？', '出去救人了，等一下就回來。'],
    ['#會不會有危險？', '大家一起去，會互相照顧。'],
    ['我可以等到他們回來嗎？', '再等十分鐘好不好？'],
  ],
  mate: [
    ['東西先放桌上，他回來就看得到。', '我要寫一張紙條！'],
    ['剛剛路上聽到警笛，就猜是你們家的。', '那是#的車嗎？'],
  ],
};
/** 這組家人此刻會講的話 @param {string} tag @param {boolean} here @returns {string[][]} */
function stnFamLines(v, tag, here) {
  const P = v.mom ? '媽媽' : '爸爸',
    L = here
      ? [...(STN_FAM_L.any[tag] || []), ...(STN_FAM_L[v.act][tag] || []), ...(STN_FAM_L[v.act][tag] || [])]
      : STN_FAM_WAIT[tag] || [];
  return L.map((l) => l.map((s) => s.replace(/#/g, P)));
}
/** 家人之間的對話泡泡 */
function stnFamTalk(g, L, si, v, life, here, t, used) {
  const Q = stnFamPos(L, v, life);
  if (Q.walk) return;
  const spk = [
    { x: Q.kid[0][0], y: Q.kid[0][1] - 1, tag: 'kid', rm: 'fam', to: here ? 'me' : 'mate' },
    { x: Q.mate[0], y: Q.mate[1], tag: 'mate', rm: 'fam', to: here ? 'me' : 'kid' },
  ];
  if (here) spk.push({ x: Q.me[0], y: Q.me[1], tag: 'me', rm: 'fam', to: 'kid' });
  talkDraw(
    g,
    talkNow('fam' + si + v.at + here, t, spk, (tag) => stnFamLines(v, tag, here), 0.95),
    L.W,
    8.5,
    6,
    used,
  );
}
/** 警鈴響：小朋友揮手送行 @param {number} p 整裝進度 */
function stnFamBye(g, L, v, life, p) {
  const Q = stnFamPos(L, v, life),
    a = Math.min(1, (p - 0.6) / 0.05, (0.97 - p) / 0.05);
  if (a <= 0 || Q.walk) return;
  const s = ['大家加油！要平安回來喔！', '消防車出動了！小心一點！', '我們在這裡等你們回來！'][v.seed % 3];
  talkDraw(g, { x: Q.kid[0][0], y: Q.kid[0][1], s, a }, L.W, 8.5, 6);
}
