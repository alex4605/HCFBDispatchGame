// 消防栓的狀況與進水方式：故障、壓力不足、被車擋住、埋沒；自然進水（一般水帶）或加壓抽水（硬管）。
// 狀況由案件編號與栓的位置決定，同一案同一支栓永遠一樣；這裡一律不呼叫 rng()
'use strict';
/** 一支消防栓有狀況的機率 */
const WS_FLT_P = 0.1;
/** 警察到場後把違停車移走要幾秒；訓練案沒有警察，由現場人員處理較久 */
const WS_CLR_T = 45,
  WS_CLR_TRAIN = 90;
/** 第一台車到場幾秒後，看得到附近消防栓有沒有被擋住或埋住 */
const WS_SCOUT_T = 20;
/** 加壓抽水：水量倍率；壓力不足的栓，自然進水與加壓抽水各剩幾成 */
const WS_HARD_Q = 1.25,
  WS_LOW_Q = 0.5,
  WS_LOW_HARD = 0.8;
/** 同管網的另一支栓分走多少水：自然進水、加壓抽水 */
const WS_MAIN_SH = 0.5,
  WS_MAIN_HARD = 0.75;
/** 狀況的說法 @type {Record<string, string>} */
const WS_FLT_NM = { dry: '故障沒水', low: '壓力不足', blk: '被車擋住', bury: '埋住了' };
/** 這個水源的狀況名稱；沒有狀況是空字串 @param {WaterSource} s */
const wspFltNm = (s) => (s.flt ? WS_FLT_NM[s.flt] : '');

/** 這個水源現在完全接不到水 @param {WaterSource} s */
const wspNoUse = (s) => s.flt === 'dry' || s.flt === 'blk' || s.flt === 'bury';
/** 狀況與進水方式對水量的影響 @param {WaterSource} s */
const wspInQ = (s) => (s.flt === 'low' ? (s.hard ? WS_LOW_HARD : WS_LOW_Q) : s.hard ? WS_HARD_Q : 1);

/** 這支栓在這一案的狀況 @param {Incident} inc @param {WaterSource} s @returns {'' | 'dry' | 'low' | 'blk' | 'bury'} */
function wspFate(inc, s) {
  if (!s.at) return '';
  const k = 1000 + s.at[0] * 131 + s.at[1];
  if (wspRnd(inc, k) >= WS_FLT_P) return '';
  const t = wspRnd(inc, k + 0.5);
  if (t < 0.25) return 'dry';
  if (t < 0.55) return 'low';
  // 只有地下式的蓋子會被路面埋住
  return t < 0.85 ? 'blk' : mapHydType(s.at[0], s.at[1]) === 'u' ? 'bury' : 'dry';
}
/** 被車擋住：請警察，到場後才開始移車 @param {Incident} inc @param {WaterSource} s @param {string} cs */
function wspBlocked(inc, s, cs) {
  s.clrT = inc.train ? WS_CLR_TRAIN : WS_CLR_T;
  radio(
    inc,
    cs,
    wspSrcName(s) +
      '（約 ' +
      s.m +
      ' m）被違停車壓住，接不上去' +
      (inc.train ? '，請現場人員協助移車。' : inc.pol === POL_ST.here ? '，請警方協助移車。' : '，請警察到場移車。'),
  );
  if (!inc.train) callPol(inc, wspNext(inc));
}
/** 打開消防栓時判定一次 @param {Incident} inc @param {WaterSource} s @param {string} cs */
function wspFltRoll(inc, s, cs) {
  s.chk = 1;
  const f = wspFate(inc, s);
  if (!f) return;
  s.flt = f;
  if (f === 'blk') wspBlocked(inc, s, cs);
  else if (f === 'low')
    radio(inc, cs, '這支消防栓壓力不足，自然進水只有一半左右；停一台有硬管的車在旁邊加壓抽水，或改接其他消防栓。');
  else if (f === 'bury') radio(inc, cs, '地下式消防栓的蓋子被路面埋住，打不開，請改接其他水源。');
  else radio(inc, cs, '消防栓開了沒有水（管線檢修或故障），無法佔水！請改接其他水源。');
}
/** 每步：到場後看出附近哪些栓被擋住或埋住；警察到了就移車 @param {Incident} inc @param {number} dt */
function wspHydStep(inc, dt) {
  const w = wspOf(inc);
  if (w.altOK && !w.scOK) {
    w.scT = (w.scT || 0) + dt;
    if (w.scT >= WS_SCOUT_T) {
      w.scOK = 1;
      for (const s of w.src) {
        const f = /^hyd/.test(s.kind) && s.at && !s.chk ? wspFate(inc, s) : '';
        if (f === 'blk' || f === 'bury') wspFltRoll(inc, s, '水源組');
      }
    }
  }
  for (const s of w.src) {
    if (s.flt !== 'blk' || !s.clrT || s.clrT <= 0 || !(inc.train || inc.pol === POL_ST.here)) continue;
    s.clrT -= dt;
    if (s.clrT > 0) continue;
    delete s.flt;
    radio(inc, inc.train ? '水源組' : '警方', '壓在消防栓上的車移走了，' + wspSrcName(s) + '可以接水。');
  }
}

/** 這條水帶是從消防栓接進車子的那一段 @param {WaterMapLine} l @returns {l is WaterMapLine & { to: { t: 'car', id?: number } }} */
const wmpInlet = (l) => l.from.t === 'hyd' && !!l.to && l.to.t === 'car';
/** 能不能用硬管接：車要有硬管，而且就停在栓旁邊 @param {WaterMapLine} l @returns {string} 不行的原因 */
function wmpHardWhy(l) {
  const u = wmpInlet(l) && findUnit(l.to.id);
  if (!u) return '硬管只能接在消防栓和車子之間';
  if (!WMP_HARD[u.code]) return u.cs + ' 沒有硬管';
  return l.cells.length > 2 ? '硬管很短，車要停到消防栓旁邊' : '';
}
/** 換進水方式：自然進水用一般水帶，加壓抽水用硬管 @param {Incident} inc @param {WaterMapLine} l @returns {string} 不行的原因 */
function wmpInletSet(inc, l) {
  if (l.hose === 'hard') {
    l.hose = '65';
    return '';
  }
  const why = wmpHardWhy(l);
  if (!why) l.hose = 'hard';
  return why;
}
