// 戰術畫面的時間節奏：平時 1:3，規劃時（擺放、水源部署圖、道路配置圖、道路現場拖曳車輛）暫時 1:2，結束後回到原本的速度。後到的車分梯次報到；出事前的徵兆照玩家的時間計
'use strict';
/** 規劃中 1:2、平時 1:3、恢復交通 1:5、只是在等拖吊時 1:10（TAC.spd 的倍率，1＝1:10） */
const TAC_PACE = { hold: 0.2, slow: 0.3, rec: 0.5, recF: 1 };
/** 玩家選了別的速度時，每案最多自動換回 1:3 幾次；歷史性案件另計 */
const TAC_PACE_MAX = 5,
  TAC_PACE_MAXH = 12;
const TAC_PACE_KEY = 'hcfb.tacPace';

/** 自動換檔的狀態：on 開關、sel 玩家自己選的速度（0＝沒選，照 1:3） */
const PACE = { on: true, sel: 0, shown: '' };
try {
  PACE.on = localStorage.getItem(TAC_PACE_KEY) !== 'off';
} catch (e) {}

/** 玩家正在規劃：開著水源部署圖或道路配置圖、拖曳車輛或站點、選了站點還沒放、選了指令還沒指定目標 @param {Incident | undefined} inc */
function tacPaceHold(inc) {
  if (borrowOn || WMU.on) return true;
  if (!inc) return false;
  const H = inc.hist;
  if (H && ((H.drag && H.drag.moved) || (H.map && H.map.selStn && H.view === 'ov'))) return true;
  // 道路現場平時就在道路畫布上，拖曳車輛時才算規劃
  const rd = inc.tac && inc.tac.traf && inc.tac.traf.rd;
  if (rd && tacRoadOn(inc) && rd.rec !== 1 && (!tacRsInc(inc) || !!(TAC.rv && TAC.rv.drag && TAC.rv.drag.mv)))
    return true;
  return !!TAC.ord;
}

/** 這個案件現在該用的速度 @param {Incident | undefined} inc */
function tacPaceWant(inc) {
  if (tacPaceHold(inc)) return TAC_PACE.hold;
  if (!PACE.sel && inc && inc.tac && inc.tac.traf && inc.tac.traf.rd && inc.tac.traf.rd.rec === 1)
    return inc.tac.traf.rd.fast ? TAC_PACE.recF : TAC_PACE.rec;
  return PACE.sel || TAC_PACE.slow;
}

/** 每幀（沒暫停時）：換檔 */
function tacPaceTick() {
  TAC.spd = tacPaceWant(findInc(TAC.id));
  tacPaceShow();
}

/** 畫面邊緣的擺放標示、速度鈕亮燈；有變化才更新 */
function tacPaceShow() {
  const hold = tacPaceHold(findInc(TAC.id)),
    k = TAC.spd + (hold ? 'h' : '') + (PACE.on ? 'a' : '') + PACE.sel;
  if (k === PACE.shown) return;
  PACE.shown = k;
  const el = document.getElementById('tac');
  if (el) el.classList.toggle('pace-hold', hold);
  tTopH = '';
}

/** 打開戰術畫面：從自動節奏重新開始 */
function tacPaceOpen(inc) {
  if (PACE.on) PACE.sel = 0;
  tacPaceCue(inc, 'open');
  TAC.spd = tacPaceWant(inc);
}

/** 玩家自己選速度：照玩家的，直到下一個事件 @param {number} v */
function tacPaceSet(v) {
  PACE.sel = v;
  TAC.spd = v;
}

/** 開關自動換檔 */
function tacPaceToggle() {
  PACE.on = !PACE.on;
  PACE.sel = PACE.on ? 0 : TAC.spd > TAC_PACE.hold ? TAC.spd : TAC_PACE.slow;
  try {
    localStorage.setItem(TAC_PACE_KEY, PACE.on ? 'on' : 'off');
  } catch (e) {}
}

/**
 * 出事或有新決定：玩家選了別的速度也換回 1:3。同一個原因每案只換一次，超過次數就不再換
 * @param {Incident} inc @param {string} k 原因的鍵
 */
function tacPaceCue(inc, k) {
  if (!PACE.on || !TAC.open || !inc || TAC.id !== inc.id) return false;
  const c = inc.pace || (inc.pace = { n: 0, k: {} });
  if (c.k[k] || c.n >= (inc.hist ? TAC_PACE_MAXH : TAC_PACE_MAX)) return false;
  c.k[k] = 1;
  c.n++;
  PACE.sel = 0;
  return true;
}

/** 把模擬秒換成玩家感受到的真實秒（沒開戰術畫面時 1 秒就是 1 秒） @param {number} dt */
const tacWall = (dt) => (TAC.open ? dt / TAC.spd : dt);

/** 速度按鈕列 */
function tacPaceHTML() {
  const auto = PACE.on;
  return (
    '<span class="tspd" title="戰術畫面中 1 秒相當於現實幾秒。平時 1:3，規劃時暫時 1:2">' +
    '<button data-tpace="1"' +
    (auto ? ' class="on"' : '') +
    ' title="自動換檔：平時 1:3，規劃時暫時 1:2。自己選的速度維持到下一個事件；再按一次就一直照自己選的">自動</button>時間 1:' +
    TAC_SPDS.map(
      (v) =>
        '<button data-tspd="' +
        v +
        '"' +
        (Math.abs(TAC.spd - v) < 0.001 ? ' class="on"' : '') +
        '>' +
        Math.round(v * 10) +
        '</button>',
    ).join('') +
    '</span>'
  );
}

// ===== 分梯次報到 =====
/** 第一台車到場後多久內算第一梯（遊戲秒，約現場 2 分鐘） */
const TAC_WAVE_1ST = 12;
/** 後到的車最多等多久湊成一梯；湊滿幾台就提前報到 */
const TAC_WAVE_T = 10,
  TAC_WAVE_N = 4;

/** 後面還有車要來 @param {Incident} inc */
const tacWaveMore = (inc) => S.units.some((u) => u.inc === inc.id && u.st === 'go' && TAC_SQ[u.code]);

/**
 * 後到的車先在外圍等，湊成一梯再報到。只在玩家看著這個現場時；歷史性案件有自己的集結區
 * @param {Incident} inc @param {TacticalState} B @param {Unit} u @returns {boolean} true＝還在外圍
 */
function tacWaveHeld(inc, B, u) {
  const w = B.wv || (B.wv = { t0: S.t, n: 1, q: [], qt: 0 });
  const live = TAC.open && TAC.id === inc.id && !inc.hist && !inc.tacS && !inc.train && !B.mayday && !inc.dry;
  if (!live || S.t - w.t0 < TAC_WAVE_1ST || !TAC_SQ[u.code]) return false;
  if (!w.q.includes(u.id)) {
    if (!w.q.length) w.qt = S.t;
    w.q.push(u.id);
  }
  return true;
}

/** 每幀：外圍的車湊滿、等夠久或後面沒車了，就整梯報到 @param {Incident} inc @param {TacticalState} B */
function tacWaveStep(inc, B) {
  const w = B.wv;
  if (!w || !w.q.length) return;
  const left = TAC_WAVE_T - (S.t - w.qt);
  if (w.q.length < TAC_WAVE_N && left > 0 && tacWaveMore(inc)) return;
  const us = w.q.flatMap((id) => {
    const u = findUnit(id);
    return u && u.inc === inc.id && u.st === 'work' ? [u] : [];
  });
  w.q = [];
  if (!us.length) return;
  w.n++;
  for (const u of us) u.wvB = inc.id;
  const s = '第' + (w.n <= 10 ? '一二三四五六七八九十'[w.n - 1] : w.n) + '梯 ' + us.length + ' 台到了';
  radio(inc, us[0].cs, s + '：' + us.map((u) => u.cs).join('、') + '，向現場指揮報到。');
  msg = '🚒 ' + s;
}

/** 還在外圍等候報到的車 @param {TacticalState} B @param {Unit} u */
const tacWaveOut = (B, u) => !!(B.wv && B.wv.q.includes(u.id));

// ===== 後方來車的徵兆 =====
/**
 * 判定會有車衝進來時先出現徵兆，留時間讓玩家撤人或補屏障；時間到仍沒有防護才真的撞上
 * @param {Incident} inc @param {TacticalState} B @param {(string|number)} id 首當其衝的小組
 */
function tacNearMiss(inc, B, id) {
  if (!B.traf || B.traf.nm) return;
  B.traf.nm = { t: TAC_LEAD, id };
  radio(inc, '安全官', '上游有民車急煞、交通錐被撞飛！車道上的人員注意，快補屏障或退到路肩！');
  tacEvt(inc, B, 'warn', '民車急煞，差點撞進作業區');
  tacPaceCue(inc, 'near');
}

/**
 * 徵兆倒數：回傳要撞上的小組；還沒到或已避開時回傳 null
 * @param {Incident} inc @param {TacticalState} B @param {number} dt @param {Squad[]} ex 仍暴露在車道上的小組
 */
function tacNearMissStep(inc, B, dt, ex) {
  const T = B.traf,
    m = T && T.nm;
  if (!T || !m) return null;
  m.t -= tacWall(dt);
  if (m.t > 0) return null;
  T.nm = null;
  if (ex.length) return ex.find((q) => q.u === m.id) || ex[0];
  radio(inc, '安全官', '來車擦過交通錐停住了，沒有人受傷。');
  tacEvt(inc, B, 'milestone', '後方來車沒有撞進作業區');
  return null;
}
