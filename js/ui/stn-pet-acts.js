// 分隊貓狗此刻在做什麼：貓換地方時真的走過去、把杯子推下桌、看鳥、鑽紙箱、追紅點、蹭人、半夜暴衝；
// 門口的黑狗「水帶」追尾巴、討食、聞輪胎、車出去時坐在車庫門口等、車回來衝去迎接；搜救犬拋接與聞箱子輪流練
// 用現實時間與雜湊決定，只讀狀態、不用模擬亂數
'use strict';

const PET_STAY = 34, // 貓在一個地方待多久（秒），前 4 秒走過去
  PET_WALK = 4,
  PET_ACT = 10; // 同一個動作做多久
/** 目前畫面上的貓狗在做什麼，給隊員的對話用 @type {{ si: number, t: number, acts: string[] }} */
const PET_NOW = { si: -1, t: 0, acts: [] };

/** 貓在各個地方會做的事 @type {Record<string, string[]>} */
const CAT_ACTS = {
  desk: ['sleep', 'push', 'sleep', 'groom'],
  office: ['window', 'window', 'stretch', 'groom'],
  dine: ['sleep', 'groom', 'sit'],
  store: ['box', 'box', 'sleep'],
  lounge: ['laser', 'rub', 'knead', 'sit', 'stretch'],
  crew: ['sleep', 'sleep', 'sleep', 'knead'],
};

/** 貓在各房間的位置與進出的門 @returns {Record<string, [number, number]>} */
function catSpots(L) {
  return {
    desk: [L.desk.x + 30, L.desk.y + 16],
    office: [L.office.x + L.office.w - 10, L.office.y + 10],
    dine: [L.dine.x + L.dine.w * 0.5, L.dine.y + L.dine.h * 0.5 + 2],
    store: [L.store.x + L.store.w - 9, L.store.y + L.store.h - 9],
    lounge: [L.desk.x + L.desk.w * 0.62, L.desk.y + L.desk.h - 14],
    crew: [L.crew.x + L.crew.w * 0.2, L.crew.y + L.crew.h * 0.42],
  };
}

/** 這一段時間貓待在哪裡 @param {any} cat @param {number} slot @param {boolean} night */
function catPlace(cat, slot, night) {
  const h = talkHash('cat' + cat.h + '|' + slot);
  if (night) return h % 5 ? 'crew' : 'lounge';
  return ['desk', 'office', 'dine', 'store', 'lounge', 'lounge'][h % 6];
}

/** 貓此刻的位置與動作；p 是動作進度 0～1 @returns {{ x: number, y: number, act: string, p: number, dir: number, dot?: number[] }} */
function catNow(L, cat, life, lead, t, ready) {
  const P = catSpots(L);
  if (lead) return { x: P.dine[0], y: P.dine[1], act: 'hide', p: 0, dir: 1 };
  const night = life.mode === 'night',
    slot = Math.floor(t / PET_STAY),
    ph = t - slot * PET_STAY,
    at = catPlace(cat, slot, night),
    was = catPlace(cat, slot - 1, night),
    [x, y] = P[at];
  // 半夜暴衝：沿二樓走廊來回跑
  if (night && at === 'lounge') {
    const k = (ph / 3.2) % 2,
      x0 = L.boss.x + 8,
      x1 = L.wash.x + L.wash.w - 8;
    return { x: x0 + (x1 - x0) * (k < 1 ? k : 2 - k), y: L.h2Y + 1, act: 'zoom', p: 0, dir: k < 1 ? 1 : -1 };
  }
  if (ph < PET_WALK && was !== at) {
    // 走走廊過去，不從家具上面穿
    const [a, b] = P[was];
    const [wx, wy, ang] = stnAlong(
      [
        [a, b],
        [a, L.h1Y],
        [x, L.h1Y],
        [x, y],
      ],
      ph / PET_WALK,
    );
    return { x: wx, y: wy, act: 'walk', p: 0, dir: Math.cos(ang) < -0.01 ? -1 : 1 };
  }
  const i = Math.max(0, Math.floor((ph - PET_WALK) / PET_ACT)),
    A = CAT_ACTS[at],
    p = Math.max(0, Math.min(1, (ph - PET_WALK - i * PET_ACT) / PET_ACT));
  let act = A[(talkHash('act' + cat.h + '|' + slot) + i) % A.length];
  if (act === 'rub') {
    // 在交誼廳的人腳邊繞；沒有人就坐著
    const s = ready.find((r) => r[4] === 'desk' && !r[5] && r[3] !== 'shower');
    if (!s) act = 'sit';
    else
      return {
        x: s[0] + Math.cos(t * 1.1) * 7,
        y: s[1] + 3 + Math.sin(t * 1.1) * 4,
        act,
        p,
        dir: Math.sin(t * 1.1) > 0 ? -1 : 1,
      };
  }
  if (act === 'laser') {
    const dot = catLaser(x, y, t),
      [cx, cy] = catLaser(x, y, t - 0.45);
    return { x: cx, y: cy, act, p, dir: dot[0] >= cx ? 1 : -1, dot };
  }
  return { x, y, act, p, dir: 1 };
}

/** 測距儀的紅點在地上亂跑 @returns {[number, number]} */
const catLaser = (x, y, t) => [x + Math.sin(t * 1.7) * 16 + Math.sin(t * 4.1) * 4, y + Math.cos(t * 2.3) * 6];

/** 小小的狀聲字，往上飄 */
function petSound(g, x, y, s, t) {
  const p = (t * 0.4) % 1;
  g.save();
  g.globalAlpha = Math.sin(p * Math.PI) * 0.9;
  g.fillStyle = '#fde68a';
  g.font = '600 6.5px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(s, x, y - 9 - p * 4);
  g.restore();
}

/** 側身的貓：走、跑、伸懶腰、蹭人 */
function catSide(g, cat, act, t, dir) {
  const [c0, c1] = cat.col,
    fast = act === 'zoom' || act === 'laser',
    s = Math.sin(t * (fast ? 20 : 9)),
    st = act === 'stretch';
  g.save();
  g.scale(dir, 1);
  g.strokeStyle = c1;
  g.lineWidth = 1.1;
  g.beginPath();
  // 四條腿
  for (const [x, k] of [
    [-3, 1],
    [-2, -1],
    [2.4, -1],
    [3.2, 1],
  ]) {
    g.moveTo(x, 0.6);
    g.lineTo(x + (st ? (x > 0 ? 2.6 : -0.2) : s * k * (fast ? 2.2 : 1.2)), 3.4);
  }
  // 尾巴：蹭人和伸懶腰時豎起來
  g.moveTo(-4, -0.6);
  if (st || act === 'rub') g.quadraticCurveTo(-6.4, -3, -5 + Math.sin(t * 3) * 0.8, -6.4);
  else g.quadraticCurveTo(-7, -1.4 + s * 0.5, -8.4, fast ? -1 : -3.4);
  g.stroke();
  g.save();
  if (st) g.rotate(0.28);
  g.fillStyle = c0;
  g.beginPath();
  g.ellipse(0, -0.6, fast ? 5 : 4.4, 2, 0, 0, TAU);
  g.fill();
  g.beginPath();
  g.arc(4.8, -1.8, 1.9, 0, TAU);
  g.fill();
  g.beginPath();
  g.moveTo(3.6, -3);
  g.lineTo(3.9, -4.7);
  g.lineTo(4.9, -3.6);
  g.moveTo(5.1, -3.6);
  g.lineTo(6, -4.6);
  g.lineTo(6.3, -2.8);
  g.fill();
  g.fillStyle = '#a3e635';
  g.fillRect(5.4, -2.3, 0.7, 0.6);
  g.restore();
  g.restore();
}

/** 畫貓與牠的道具 */
function stnDrawCat(g, cat, c, t) {
  const { x, y, act, p } = c;
  if (act === 'laser') {
    g.fillStyle = 'rgba(239,68,68,.95)';
    g.beginPath();
    g.arc(c.dot[0], c.dot[1], 1.2, 0, TAU);
    g.fill();
  }
  if (['walk', 'zoom', 'laser', 'rub', 'stretch'].includes(act)) {
    g.save();
    g.translate(x, y);
    catSide(g, cat, act, t, c.dir);
    g.restore();
    if (act === 'rub') petSound(g, x, y, '呼嚕…', t);
    return;
  }
  if (act === 'box') {
    // 躲在紙箱裡，只露出耳朵和眼睛
    stnCatSprite(g, x, y - 0.5 - Math.max(0, Math.sin(t * 0.8)) * 2, cat, 'sit', t);
    stnBox(g, x - 5.5, y - 1.5, 11, 6.5, '#b0824f', 0.8);
    g.strokeStyle = '#8a6237';
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(x, y - 1.5);
    g.lineTo(x, y + 5);
    g.stroke();
    return;
  }
  const pose = act === 'sleep' || act === 'hide' ? act : 'sit';
  stnCatSprite(g, x, y, cat, pose, t);
  g.lineWidth = 1.4;
  g.lineCap = 'round';
  g.strokeStyle = cat.col[0];
  if (act === 'groom') {
    // 舔手洗臉
    const k = Math.sin(t * 5);
    g.beginPath();
    g.moveTo(x + 1.6, y + 0.4);
    g.quadraticCurveTo(x + 3.6, y - 1.6, x + 1.4 + k * 0.5, y - 3.4 + k);
    g.stroke();
  } else if (act === 'knead') {
    // 踏踏：兩隻前腳輪流按
    const k = Math.sin(t * 4);
    g.beginPath();
    g.moveTo(x - 1.4, y + 2);
    g.lineTo(x - 1.6, y + 4.2 + Math.max(0, k));
    g.moveTo(x + 1.4, y + 2);
    g.lineTo(x + 1.6, y + 4.2 + Math.max(0, -k));
    g.stroke();
    petSound(g, x, y, '呼嚕…', t);
  } else if (act === 'push') {
    // 盯著你，一下一下把杯子推到桌邊，掉下去
    const e = Math.min(1, p / 0.7),
      step = (Math.floor(e * 4) + Math.min(1, ((e * 4) % 1) * 3)) / 4,
      fall = Math.max(0, Math.min(1, (p - 0.72) / 0.06)),
      cx = x + 5 + step * 7,
      cy = y + 1 + fall * 17;
    if (p < 0.72) {
      g.beginPath();
      g.moveTo(x + 1.6, y + 1);
      g.lineTo(cx - 1.6, cy);
      g.stroke();
    }
    g.fillStyle = '#e2e8f0';
    if (fall < 1) {
      g.beginPath();
      g.arc(cx, cy, 1.7, 0, TAU);
      g.fill();
    } else {
      for (let i = 0; i < 4; i++) g.fillRect(cx - 3 + i * 1.8, cy + ((i * 7) % 3) - 1, 1.2, 1);
      petSound(g, cx, cy + 6, '匡啷！', t);
    }
  } else if (act === 'window') {
    // 窗外飛過的小鳥
    const k = (t * 0.18) % 1,
      bx = x - 14 + k * 26,
      f = Math.sin(t * 14) * 1.2;
    g.strokeStyle = 'rgba(226,232,240,.85)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(bx - 2, y - 8 - f);
    g.lineTo(bx, y - 7);
    g.lineTo(bx + 2, y - 8 - f);
    g.stroke();
    petSound(g, x + 11, y + 8, '喀喀', t);
  }
}

/** 黑狗「水帶」此刻的位置與動作 @returns {{ x: number, y: number, act: string, ang: number }} */
function dogNow(o) {
  const { L, W, life, lead, t, si, us, bays } = o,
    home = [L.desk.x + L.desk.w - 22, L.yA + 52];
  if (lead) return { x: W - 30 + Math.sin(t * 6) * 2, y: L.gy + 8, act: 'alert', ang: Math.PI };
  // 車剛倒進來：衝去車邊搖尾巴
  const back = bays.find((b) => STN_HOME_T.has(b.u.id));
  if (back) return { x: back.cx + back.sz.W / 2 + 6, y: back.cy - 4 + Math.sin(t * 5) * 3, act: 'greet', ang: Math.PI };
  if (life.mode === 'night') return { x: home[0], y: home[1], act: 'sleep', ang: 0 };
  const slot = Math.floor(t / 24),
    h = talkHash('dog' + si + '|' + slot);
  const A = ['sleep', 'tail', 'belly'];
  if (stnMealHour(life)) A.push('beg', 'beg');
  if (us.some((u) => stnUnitWhere(u) === 'out')) A.push('wait', 'wait');
  const parked = bays.filter((b) => stnUnitWhere(b.u) === 'home');
  if (parked.length) A.push('wheel');
  const act = A[h % A.length];
  if (act === 'beg') return { x: L.dine.x + 14, y: L.dine.y + L.dine.h * 0.62, act, ang: 0 };
  if (act === 'wait') return { x: W - 34, y: L.gy + 9, act, ang: -Math.PI / 2 };
  if (act === 'wheel') {
    // 沿著一台車的輪胎聞過去
    const b = parked[(h >>> 8) % parked.length],
      k = (Math.sin(t * 0.5) + 1) / 2;
    return {
      x: b.cx - b.sz.W / 2 - 4,
      y: b.cy + (k - 0.5) * b.sz.L * 0.7,
      act,
      ang: Math.cos(t * 0.5) > 0 ? Math.PI / 2 : -Math.PI / 2,
    };
  }
  if (act === 'tail') return { x: home[0], y: home[1], act, ang: Math.sin(t * 0.7) > -0.4 ? t * 7 : 0 };
  return { x: home[0], y: home[1], act, ang: 0 };
}

/** 黑狗的造型（俯視） */
function stnDrawDog(g, d, t) {
  const { x, y, act, ang } = d,
    happy = act === 'greet' || act === 'alert' || act === 'beg';
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  g.fillStyle = '#0b0b0b';
  g.strokeStyle = '#0b0b0b';
  g.lineWidth = 1.1;
  if (act === 'belly') {
    // 翻肚：四腳朝天扭來扭去
    g.rotate(Math.sin(t * 5) * 0.15);
    for (const lx of [-3.4, 2.4]) {
      g.beginPath();
      g.moveTo(lx, -2);
      g.lineTo(lx + Math.sin(t * 7 + lx) * 1.4, -5.4);
      g.moveTo(lx, 2);
      g.lineTo(lx - Math.sin(t * 7 + lx) * 1.4, 5.4);
      g.stroke();
    }
  }
  scRR(g, -6, -2.5, 12, 5, 2.5);
  g.fill();
  g.beginPath();
  g.arc(6 + (act === 'wheel' ? Math.sin(t * 9) * 0.6 : 0), 0, 2.7, 0, TAU);
  g.fill();
  g.fillStyle = act === 'belly' ? '#d6b98c' : '#dc2626'; // 肚皮／紅項圈
  if (act === 'belly') {
    g.beginPath();
    g.ellipse(-0.4, 0, 3.6, 1.5, 0, 0, TAU);
    g.fill();
  } else g.fillRect(3, -2.3, 1, 4.6);
  g.fillStyle = '#3f3f46'; // 耳朵與鼻子
  g.fillRect(4.6, -3, 1.8, 1.1);
  g.fillRect(4.6, 1.9, 1.8, 1.1);
  g.fillRect(8, -0.5, 0.9, 1);
  g.beginPath();
  g.moveTo(-6, 0);
  g.lineTo(-9.4, Math.sin(t * (happy ? 16 : act === 'sleep' ? 0.8 : 5)) * (happy ? 2.6 : 1.4));
  g.stroke();
  g.restore();
  if (act === 'greet' || act === 'alert') petSound(g, x, y, '汪！', t);
  else if (act === 'sleep') petSound(g, x, y, 'z', t * 0.6);
  else if (act === 'wheel') petSound(g, x, y, '聞聞', t);
}

/** 搜救犬練嗅聞：三個箱子聞過去，在有人味的那個坐下吠叫 */
function stnDrawK9Nose(g, L, t, si) {
  const x0 = L.desk.x + L.desk.w * 0.58,
    x1 = L.desk.x + L.desk.w * 0.86,
    y = L.desk.y + 30,
    p = (t / 11.25) % 1;
  for (let k = 0; k < 3; k++) stnBox(g, x0 + ((x1 - x0) * k) / 2 - 3, y - 8, 6, 5, '#8b6b43', 0.8);
  stnPerson(g, x0 - 14, y + 3, 0, { i: 31 + si, t, col: '#1e3a5f' });
  const run = p < 0.75,
    k = Math.min(1, p / 0.75) * 3,
    i = Math.min(2, Math.floor(k)),
    f = Math.min(1, (k - i) * 2.2), // 走到箱子前停下來聞
    from = i ? x0 + ((x1 - x0) * (i - 1)) / 2 : x0 - 9,
    to = x0 + ((x1 - x0) * i) / 2;
  const x = from + (to - from) * f,
    sniff = f >= 1;
  stnK9Sprite(g, x, y + 2 + (sniff && run ? Math.sin(t * 10) * 0.5 : 0), sniff ? -Math.PI / 2 : 0, !sniff, t);
  if (!run) petSound(g, x, y - 6, '汪！', t * 2);
}

/** 分隊平面圖畫動物（貓、黑狗、搜救犬），並記下牠們在做什麼 @param {any} g @param {any} o */
function stnDrawPets(g, o) {
  const { L, life, lead, t, si, us, ready } = o,
    cat = stnCatOf(si);
  /** @type {string[]} */
  const acts = [];
  if (o.dog) {
    const d = dogNow(o);
    stnDrawDog(g, d, t);
    acts.push(d.act);
  }
  if (cat) {
    const c = catNow(L, cat, life, lead, t, ready);
    stnDrawCat(g, cat, c, t);
    // 杯子還沒掉之前不破梗
    if (c.act !== 'push' || c.p > 0.7) acts.push(c.act);
  }
  if (!lead && stnK9Home(si, us)) {
    // 拋接五輪、嗅聞兩輪，輪流
    const nose = Math.floor(t / 22.5) % 2 === 1;
    if (nose) stnDrawK9Nose(g, L, t, si);
    else stnDrawK9Play(g, L, t, si);
    acts.push(nose ? 'nose' : 'fetch');
  }
  Object.assign(PET_NOW, { si, t, acts });
}

/** 隊員對貓狗此刻行為的反應 @param {number} si @returns {string[][]} */
function stnPetLines(si) {
  if (PET_NOW.si !== si) return [];
  const cat = stnCatOf(si),
    nm = cat ? cat.nm : '';
  return PET_NOW.acts.flatMap((a) => (TALK_PET[a] || []).map((l) => l.map((s) => s.replace(/#/g, nm))));
}
