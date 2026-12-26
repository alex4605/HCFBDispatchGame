// 受困者會出現在哪裡、走不了的比例，以及開場時樓梯間有沒有煙（建立戰術板時由 tac-init.js 呼叫）
'use strict';

/** 各種空間有人的相對機會：一般時段、深夜；沒列的都是 1 @type {Record<string, [number, number]>} */
const TAC_VP_W = {
  bed: [5, 9],
  guestrm: [5, 9],
  bunk: [5, 9],
  care: [5, 9],
  ward: [5, 9],
  living: [5, 2],
  kitchen: [1.5, 0.4],
  bath: [0.4, 0.3],
  wc: [0.4, 0.2],
  pantry: [0.6, 0.2],
  shrine: [0.5, 0.2],
  nurse: [0.6, 0.6],
  act: [2, 0.4],
  clinic: [2, 0.4],
  mech: [0.2, 0.2],
  park: [0.6, 0.3],
};
/** 臥床的人只會在這些空間 */
const TAC_VP_BED = new Set(['ward', 'care', 'bed', 'bunk', 'guestrm']);
/** 走不了的比例：leg 行動不便、hurt 受傷、block 被物品擋住；熟睡另依時段，只有住人的建物才有 @type {Record<string, { leg: number, hurt: number, block: number }>} */
const TAC_VP_STAY = {
  home: { leg: 0.2, hurt: 0, block: 0 },
  work: { leg: 0.05, hurt: 0.1, block: 0.1 },
  public: { leg: 0.1, hurt: 0.05, block: 0 },
};
/** 住宅火警開場時樓梯間就有煙的比例 */
const TAC_VP_STAIR = 0.3;
const TAC_VP_STAIR_K = new Set(['hifire', 'cook', 'mfire', 'dorm', 'hotelfire']);

/** 現在是幾點（0～24） */
const tacHour = () => ((S.t % DAY_LEN) / DAY_LEN) * 24;
/** 建物的使用型態：home 有人住、work 廠房市場倉庫、public 其他 @param {string} k */
function tacVpSort(k) {
  const L = TAC_KINDS[k] || (KIND_SET.askOwner.has(k) ? ['bed'] : []);
  if (k === 'skyscraper') return 'public';
  if (L.some((x) => TAC_VP_BED.has(x))) return 'home';
  return L.some((x) => /machine|rack|stall|store/.test(x)) ? 'work' : 'public';
}
/** 熟睡的比例：深夜 40%、睡前與清晨 20%、其他時段 5% @param {number} h */
const tacVpSleep = (h) => (h >= 23 || h < 6 ? 0.4 : h >= 21 || h < 8 ? 0.2 : 0.05);

/** 依空間用途挑一間有人的房間（只用一次亂數） @param {any} B @param {number[]} rooms @param {number} f */
function tacVpRoom(B, rooms, f) {
  const h = tacHour(),
    late = h >= 23 || h < 6 ? 1 : 0,
    work = tacVpSort(B.k) === 'work',
    ws = rooms.map((c) => {
      const k = tacK(B, f, c);
      // 住家與辦公的儲藏室很少有人；廠房、店面的倉庫是工作的地方
      if (k === 'store') return work || f === B.bf ? 1 : 0.3;
      return TAC_VP_W[k] ? TAC_VP_W[k][late] : 1;
    });
  let r = rng() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < rooms.length; i++) if ((r -= ws[i]) < 0) return rooms[i];
  return rooms[rooms.length - 1];
}

/** 臥床者的位置：從 f 樓往上找有病房或寢室的最低樓層，上面都沒有才往下找 @param {any} B @param {number[]} rooms @param {number} f @returns {[number, number]} */
function tacVpBed(B, rooms, f) {
  const at = (/** @type {number} */ y) => rooms.filter((c) => TAC_VP_BED.has(tacK(B, y, c)));
  for (let y = f; y < B.F; y++) if (at(y).length) return [y, pick(at(y))];
  for (let y = f - 1; y >= 0; y--) if (at(y).length) return [y, pick(at(y))];
  return [Math.max(B.bf, f), pick(rooms)];
}

/** 開場時樓梯間有沒有煙：報案內容講了就照報案內容（誇大的報案除外），沒講到的住宅約三成 @param {any} inc @param {any} T */
function tacStairSmoky(inc, T) {
  if (inc.train || inc.hist || T.hoax || T.nofire || T.smk || T.away || T.ext || T.roofF || T.out || T.sc) return false;
  const t = tacTxt(inc),
    said = (inc.log || []).filter((/** @type {any} */ l) => l.w === '民').map((/** @type {any} */ l) => l.s);
  if (/樓梯間?(都是|全是)煙/.test(t)) return true;
  if (/樓梯/.test(t)) return false;
  if (inc.pm.claim !== 'up' && said.some((/** @type {string} */ s) => /樓梯間都是煙/.test(s))) return true;
  return TAC_VP_STAIR_K.has(inc.k) && hsh(inc.id * 31, 821) < TAC_VP_STAIR;
}

/** 開場的樓梯間煙：起火戶的門沒關，煙已經進了該層走廊與往上的樓梯間 @param {any} inc @param {any} B */
function tacStairFill(inc, B) {
  if (!B.stSmk) return;
  for (const x of B.cells) {
    if (x.f < B.of || x.f < B.bf) continue;
    if (x.ty === 'stair') x.s = Math.max(x.s, 0.55 + hsh(inc.id * 31 + x.f, 822) * 0.2);
    else if (x.ty === 'hall' && x.f === B.of) x.s = Math.max(x.s, 0.45);
  }
}
