// 鐵皮鋼構建物（鐵皮屋、農舍、工廠、倉庫、冷凍倉庫、畜舍）燒久會塌屋頂：接在 tac-command-support.js 的結構穩定度之後
// 裸露的鋼材約 550°C 就剩一半強度，所以看的是「燒得最旺的那一間烤了多久」，不像水泥建物看燒了幾間；射水能讓鋼材降溫、拖慢變形
// 塌下來的是燒得最旺的那一層以上，屋頂掀開後，車頂砲塔可以直接從上面打火
'use strict';

/** 從猛烈燃燒到坍塌的秒數（模擬秒，乘 TAC_RT 是現場時間）：整層都在燒約 17 分鐘，只有一角在燒約 33 分鐘 */
const TAC_STEEL_T = 100;
/** 耐燒程度的影響：有沒有防火被覆、鋼料粗細 @type {Record<string, number>} */
const TAC_STEEL_K = { 高: 1.25, 中: 1, 低: 0.8 };
/** 射水中的空間，鋼材受熱剩幾成 */
const TAC_STEEL_WET = 0.25;

/** 屋頂掀開、牆板倒了之後，輻射熱與飛火烤隔壁多兇（關著窗是 1、破窗是 2） */
const TAC_STEEL_EXP = 3;
/** 這一層是塌開的鐵皮屋 @param {any} B @param {number} f */
const tacSteelOpen = (B, f) => !!(B.steel && B.cz && B.cz.has(f));

/** 是不是鐵皮鋼構：有屋頂的單層或低矮開放式廠房 @param {any} B */
const tacIsSteel = (B) =>
  !B.out && !!B.T && !B.T.sc && B.T.lay === 'open' && (B.wprof === 'tin' || B.wprof === 'plant') && B.F - B.bf <= 2;

/** 最旺的一間燒得多烈（0～1，火勢過半才算）、那間在幾樓、那層有幾成的房間在猛燒；地下室不算 @param {any} B */
function tacSteelHeat(B) {
  let hot = 0,
    f = B.bf;
  /** @type {Record<number, number[]>} */
  const fl = {};
  for (const x of B.cells) {
    if (x.ty !== 'room' || x.f < B.bf) continue;
    const v = Math.min(1, Math.max(0, (x.h - 0.5) / 0.4)) * (x.wet ? TAC_STEEL_WET : 1),
      a = (fl[x.f] ||= [0, 0]);
    a[0]++;
    a[1] += v;
    if (v > hot) {
      hot = v;
      f = x.f;
    }
  }
  return { hot, f, part: fl[f] ? fl[f][1] / fl[f][0] : 0 };
}

/** 屋頂整片掉下來：上面的人、火和光電板都落到頂樓，屋頂不再另外燒 @param {any} B */
function tacSteelRoofDown(B) {
  const top = B.F - 1;
  for (const q of B.sq) if (q.f === B.F) q.f = top;
  for (const x of B.rfCells || []) {
    const y = tacCel(B, top, x.c);
    if (x.h > 0.02 && y.fu > 0) y.h = Math.max(y.h, x.h * 0.7);
    y.vic += x.vic || 0;
    Object.assign(x, { h: 0, fu: 0, emb: 0, vic: 0, s: 0 });
  }
  if (B.rf) B.rf.h = 0;
}

/** 每一步累積受熱變形，警告兩次後塌屋頂 @param {any} inc @param {any} B @param {number} dt */
function tacSteelStep(inc, B, dt) {
  const { hot, f, part } = tacSteelHeat(B);
  if (hot > 0) {
    B.dmg = Math.min(
      1.2,
      (B.dmg || 0) + (dt * hot * (0.5 + 0.5 * part)) / (TAC_STEEL_T * (TAC_STEEL_K[inc.pm.stab] || 1)),
    );
    B.steelF = f;
  }
  const warn = (/** @type {'sw1' | 'sw2'} */ k, /** @type {number} */ lv, /** @type {string} */ s) => {
    if (B.dmg < lv || B[k]) return;
    B[k] = 1;
    radio(inc, '安全官', s);
    tacEvt(inc, B, 'struct', s, 1);
    if (k === 'sw2') tacDefAsk(inc, B);
  };
  warn('sw1', 0.5, '鐵皮屋頂開始變形，鋼樑往下垂。這種房子塌得很快，裡面的人動作要快！');
  if (B.sw2) B.sw2T = (B.sw2T || 0) + tacWall(dt);
  warn('sw2', 0.8, '鋼構快撐不住，屋頂隨時會塌！全部撤出來，離牆遠一點，改從屋外射水。');
  // 火已經壓下來就不會再塌；從警告到坍塌至少留給玩家幾秒
  if (B.cz || B.dmg < 1 || !(hot > 0) || !(B.sw2T >= TAC_LEAD)) return;
  B.cz = new Set();
  for (let y = B.steelF ?? B.bf; y < B.F; y++) B.cz.add(y);
  tacSteelRoofDown(B);
  tacCollapse(inc, B, '鐵皮屋頂坍塌');
  if (Object.keys(B.exp).some((s) => !B.expL[s]))
    radio(inc, '安全官', '屋頂掀開了，熱和火星直接往隔壁撲，周界防護的水線不要停！');
}

/** 結構快塌或已經塌了：火只能從屋外打，「下一步」不再叫人進去；還能進去就回傳空字串 @param {any} B @param {any} x 起火的那一室 */
function tacHowDefend(B, x) {
  if (!tacCanStruct(B, { ty: 'pump' }, 'attack', x.f)) return '';
  const why = B.cz && B.cz.has(x.f) ? (B.steel ? '屋頂已經塌了' : '樓板已經塌了') : '結構快塌了',
    inN = B.sq.filter((/** @type {any} */ q) => tacIn(q) && !q.down && q.ty !== 'robot' && q.f >= B.of).length;
  if (inN && !B.cz) return why + '：裡面還有 ' + inN + ' 組，按「放棄搶救」撤出來';
  const ext = B.sq.find((/** @type {any} */ q) => !q.down && q.line && ['sky', 'trans', 'master'].includes(q.task));
  if (ext) return why + '，不要再派人進去：' + ext.cs + '正從屋外射水，等火壓下來';
  const can = B.sq.some(
    (/** @type {any} */ q) => !q.down && ['sky', 'trans', 'master'].some((k) => !tacCan(B, q, k, x.f, x.c)),
  );
  return (
    why +
    '，不要再派人進去：' +
    (can ? '派幫浦組「車頂砲塔射水」或「過渡射水」、雲梯「雲梯射水」' : '這裡從屋外射不到，守住四周別讓火燒到隔壁')
  );
}
