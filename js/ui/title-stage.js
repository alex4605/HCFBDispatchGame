// 標題畫面的背景：真的開一座城市，讓一場集合住宅火警自己跑，鏡頭在全市地圖、出勤的車與火場平面圖之間切換
// 這座城市標記 S.side = 'title'：不存檔、不記成就與統計、不出聲；開新局時用同一個種子重建，結果和沒看過示範一樣
'use strict';

/**
 * on：示範進行中；calm：鏡頭固定（車、火、人照動）；shot：現在的鏡頭；t：這個鏡頭演了幾秒；i：播到第幾個；hero：主角案件；
 * u：跟拍的車；cap：右下角說明正在看什麼；from、to：鏡頭起訖（格）
 * @type {{ on: boolean, ready: boolean, calm: boolean, shot: string, t: number, i: number, hero: number, u: number, cap: string, from: number[], to: number[] }}
 */
const TSTG = {
  on: false,
  ready: false,
  calm: false,
  shot: '',
  t: 0,
  i: 0,
  hero: 0,
  u: 0,
  cap: '',
  from: [0, 0],
  to: [0, 0],
};
/** 鏡頭順序：一打開就是疾駛的消防車 */
const TSTG_LIST = ['run', 'city', 'run', 'tac', 'fire', 'run', 'tac', 'stn'];
/** 各鏡頭的長度（秒）與地圖倍率（每格像素；手機不超過畫面能容納的大小） */
const TSTG_SHOT = { city: [7, 34], run: [10, 92], fire: [6, 96], stn: [6, 84], tac: [12, 0] };
/** 示範的模擬速度：車跑得快一點、火場進展看得出來 */
const TSTG_RATE = { map: 1.5, tac: 1.6 };
/** 鏡頭移動的設定；沒選過時照系統的「減少動態效果」 */
const TSTG_KEY = 'hcfb.titleCam';
function titleStageCalm() {
  let v = null;
  try {
    v = localStorage.getItem(TSTG_KEY);
  } catch {}
  return v ? v === 'off' : !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}
/** 開關鏡頭移動，從下一個鏡頭重新開始 */
function titleStageToggle() {
  TSTG.calm = !TSTG.calm;
  try {
    localStorage.setItem(TSTG_KEY, TSTG.calm ? 'off' : 'on');
  } catch {}
  if (TSTG.on && TSTG.ready) titleStageCut();
}
/** 黃昏開始，一路演到入夜；快到換日就重來 */
const TSTG_T0 = 160,
  TSTG_T1 = 350;

/** 清掉存在模組變數、不跟著局面重建的暫存；沒清的話，同一個種子會因為上一場打過什麼而不同 */
function simCarryReset() {
  hrDirty();
  HR_STN_U = null;
  HR_STN_K = '';
  stratT = 0;
  FLEET_ACC = 0;
  DEPOT_AUTO_ACC = 0;
  DEPOT_ON = new Set();
  DEPOT_Q = [];
}
/** 用指定種子重建城市，編號從頭算起，和剛載入時完全一樣 @param {number} [seed] */
function titleStageReset(seed) {
  uid = 1;
  reset(seed);
  simCarryReset();
  $('btnPause').textContent = '暫停';
  mapBgReset(true);
}
/** 標題畫面打開（沒有進行中的局）：鋪滿畫面，實際的案件等第一幀再建立 */
function titleStageOpen() {
  if (paused && RNG_QS.get('pause') === '1') return; // 測試模式：模擬只由測試推進
  TSTG.on = true;
  TSTG.ready = false;
  TSTG.calm = titleStageCalm();
  if (S.side === 'quick' && TAC.open) tacClose('回主畫面');
  document.body.classList.add('tt-live');
}
/** 標題畫面關閉：版面還原 */
function titleStageClose() {
  if (!TSTG.on) return;
  if (TAC.open) tacClose('示範結束');
  TSTG.on = false;
  msg = '';
  document.body.classList.remove('tt-live');
  cv.style.transform = tcv.style.transform = '';
  size();
}

/** 派車，並且馬上出門：不拍著裝的空檔 @param {any} inc */
function titleStageRoll(inc) {
  if (!onScene(inc).length) auto(inc);
  reindex();
  for (const u of onScene(inc)) if (u.st === 'go') u.turn = Math.min(u.turn || 0, hsh(u.id, 62) * 2);
}
/** 跑在路上、離現場還遠的車；都到了就再報一件火警 */
function titleStageUnit() {
  const far = () =>
    S.units
      .filter(
        (u) => u.st === 'go' && u.inc != null && !(u.turn > 0.3) && u.path && u.path.length > 8 && inCity(u.x, u.y),
      )
      // 先拍還沒拍過的車，再來是消防車、路程長的
      .sort(
        (a, b) =>
          (a.id === TSTG.u ? 1 : 0) - (b.id === TSTG.u ? 1 : 0) ||
          (TAC_SQ[b.code] ? 1 : 0) - (TAC_SQ[a.code] ? 1 : 0) ||
          b.path.length - a.path.length,
      )[0];
  const u = far();
  if (u || S.inc.length > 6) return u;
  const inc = spawn({ k: 'mfire', where: (x, y) => quickHome(x, y) });
  if (!inc) return undefined;
  inc.addrAt = 0;
  sendLv(inc, 1);
  titleStageRoll(inc);
  for (const v of onScene(inc)) v.turn = 0;
  return far();
}
/** 建立示範：市區一場集合住宅火警，加上幾件日常案件 */
function titleStageBuild() {
  // 剛載入、還沒動過的那一局直接用；看過的示範沿用同一個種子；其他（任期結束、快速戰術）換一座城市
  if (S.side === 'title') titleStageReset(S.seed);
  else if (S.t > 0 || S.over || S.mode || S.side) titleStageReset();
  S.side = 'title';
  S.t = TSTG_T0;
  S.spawn = S.dspawn = 1e9;
  S.stageAll = 1;
  const near = (x, y) => {
    let d = 1e9;
    for (let i = 0; i < S.nst; i++) d = Math.min(d, Math.abs(SPOT[i].p[0] - x) + Math.abs(SPOT[i].p[1] - y));
    return d;
  };
  const inc = quickSpawn(QUICK.apt, (x, y) => quickHome(x, y) && near(x, y) >= 9 && near(x, y) <= 18);
  TSTG.hero = inc ? inc.id : 0;
  for (const k of ['rtc', 'fall']) spawn({ k, where: (x, y) => inCity(x, y) });
  for (const x of S.inc) {
    x.addrAt = 0; // 地址都問到了：地圖上不出現「定位中」的大圈
    titleStageRoll(x);
  }
  TSTG.ready = true;
  TSTG.i = 0;
  titleStageCut();
}

/** 這個鏡頭現在拍得成嗎；可以就擺好起訖位置與說明 @param {string} k */
function titleStageSet(k) {
  const inc = findInc(TSTG.hero),
    c = cell();
  if (k === 'city') {
    const o = inc || { x: SPOT[0].p[0], y: SPOT[0].p[1] },
      d = Math.max(5, cw / c / 4);
    TSTG.from = [o.x - d, o.y + d * 0.4];
    TSTG.to = [o.x + d, o.y - d * 0.4];
    TSTG.cap = '港都市區 · 出勤中 ' + S.units.filter((u) => u.inc != null).length + ' 車';
    return true;
  }
  if (k === 'stn') {
    const si = Math.floor(hsh(TSTG.i + 1, 61) * NST0),
      p = SPOT[si].p;
    TSTG.from = [p[0] - 1.6, p[1] + 0.6];
    TSTG.to = [p[0] + 1.6, p[1] - 0.3];
    TSTG.cap = stnName(si);
    return true;
  }
  if (k === 'run') {
    const u = titleStageUnit(),
      to = u && findInc(u.inc);
    if (!u || !to) return false;
    TSTG.u = u.id;
    TSTG.from = [u.x, u.y];
    TSTG.cap = u.cs + ' 出勤 · ' + to.addr;
    return true;
  }
  if (!inc) return false;
  TSTG.cap = '集合住宅火警 · ' + inc.addr;
  if (k === 'fire') {
    TSTG.from = [inc.x - 1.4, inc.y + 0.6];
    TSTG.to = [inc.x + 1.4, inc.y - 0.2];
    return !!inc.rev;
  }
  return !!inc.rev && tacHas(inc) && !inc.wrap && !(inc.tac && (inc.tac.done || inc.tac.lodd));
}
/** 換下一個鏡頭；拍不成的跳過，都不行就回到全市 */
function titleStageCut() {
  if (TAC.open) tacClose('換鏡頭');
  TSTG.t = 0;
  let k = '';
  for (let n = 0; n <= TSTG_LIST.length && !k; n++) {
    const x = n < TSTG_LIST.length ? TSTG_LIST[TSTG.i++ % TSTG_LIST.length] : 'city',
      z = Math.min(TSTG_SHOT[x][1], Math.max(34, Math.min(cw, ch) / 5));
    if (z) {
      zoom = z / base;
      zoomT = performance.now();
    }
    if (titleStageSet(x)) k = x;
  }
  TSTG.shot = k;
  sel = null;
  if (k === 'tac') {
    const inc = findInc(TSTG.hero);
    if (inc) {
      tacOpen(inc);
      if (inc.tac) inc.tac.played = 0; // 沒有玩家：全程由 AI 指揮，結束也不出報告
    }
  }
  const el = $('ttCap');
  if (el) el.textContent = TSTG.cap;
}
/** 主體在畫面上的位置：選單在左邊（手機在上面），主體往空的那一側放 */
const titleStageAt = () => (cw > 820 ? [cw * 0.66, ch * 0.5] : [cw * 0.5, ch * 0.76]);

/** 每幀：推進模擬、移動鏡頭、轉場淡入淡出 @param {number} dt */
function titleStageStep(dt) {
  if (!TSTG.on || !TITLE.on) return;
  const keep = msg; // 存檔頁會顯示 msg：示範案件的訊息不能混進去
  size();
  if (!TSTG.ready) titleStageBuild();
  TSTG.t += dt;
  const tac = TSTG.shot === 'tac',
    d = TSTG_SHOT[TSTG.shot][0];
  // 分兩小步，和平常一樣的步長
  for (let i = 0; i < 2; i++) step((dt * (tac ? TSTG_RATE.tac : TSTG_RATE.map)) / 2);
  if (tac && !TAC.open) TSTG.t = d; // 案件提早結束
  if (TSTG.shot === 'run') {
    const u = findUnit(TSTG.u);
    // 車到了就收鏡頭，不拍停著的車
    if (!u || u.st !== 'go') TSTG.t = Math.max(TSTG.t, d - 1);
  }
  if (TSTG.t >= d) {
    if (S.over || S.t > TSTG_T1 || !findInc(TSTG.hero)) titleStageBuild();
    else titleStageCut();
  }
  if (TSTG.shot === 'tac') titleStageTacCam();
  else titleStageMapCam(dt);
  const f = $('ttFade');
  if (f)
    f.style.opacity = Math.min(1, Math.max(0, 1 - TSTG.t / 0.5, 1 - (TSTG_SHOT[TSTG.shot][0] - TSTG.t) / 0.35)).toFixed(
      2,
    );
  msg = keep;
}
/** 地圖鏡頭：平移或跟車，同時用畫布縮放慢慢推近（不重烤底圖） @param {number} dt */
function titleStageMapCam(dt) {
  const c = cell(),
    p = TSTG.calm ? 0.5 : TSTG.t / TSTG_SHOT[TSTG.shot][0],
    at = titleStageAt();
  let x = TSTG.from[0] + (TSTG.to[0] - TSTG.from[0]) * p,
    y = TSTG.from[1] + (TSTG.to[1] - TSTG.from[1]) * p;
  if (TSTG.shot === 'run') {
    const u = findUnit(TSTG.u);
    if (u && TSTG.calm) {
      // 固定鏡頭：車開出畫面才換到它現在的位置
      if (Math.abs(u.x - TSTG.from[0]) * c > cw * 0.3 || Math.abs(u.y - TSTG.from[1]) * c > ch * 0.22)
        TSTG.from = [u.x, u.y];
    } else if (u) {
      const k = Math.min(1, dt * 5);
      TSTG.from[0] += (u.x - TSTG.from[0]) * k;
      TSTG.from[1] += (u.y - TSTG.from[1]) * k;
    }
    [x, y] = TSTG.from;
  }
  cam.x = (x + 0.5) * c - at[0];
  cam.y = (y + 0.5) * c - at[1];
  clamp();
  cv.style.transformOrigin = at[0] + 'px ' + at[1] + 'px';
  cv.style.transform = TSTG.calm ? '' : 'scale(' + (1 + 0.1 * p).toFixed(4) + ')';
}
/** 火場平面圖的鏡頭：從門口的消防車移到起火戶，同時推近 */
function titleStageTacCam() {
  const inc = findInc(TSTG.hero);
  if (!TAC.open || !inc || !inc.tac) return;
  const B = inc.tac,
    G = tacGeo(B),
    vz = tacVz(inc),
    wide = tW > 820,
    at = wide ? [0.66, 0.5] : [0.5, 0.76],
    p = TSTG.calm ? 0.45 : TSTG.t / TSTG_SHOT.tac[0],
    e = p * p * (3 - 2 * p);
  // 起火戶：目前樓層燒得最旺的房間
  let hot = null;
  for (const x of B.cells) if (x.f === B.of && x.h > 0.05 && (!hot || x.h > hot.h)) hot = x;
  const mid = [G.bx + G.bw / 2, G.by + G.bh / 2],
    r = hot ? G.r(hot.c) : null,
    end = r ? [r[0] + r[2] / 2, r[1] + r[3] / 2] : mid,
    b = B.arr && G.band[B.arr],
    from = b
      ? [
          Math.max(G.bx - 40, Math.min(G.bx + G.bw + 40, b[0] + b[2] / 2)),
          Math.max(G.by - 40, Math.min(G.by + G.bh + 40, b[1] + b[3] / 2)),
        ]
      : mid;
  TAC.vf = B.of;
  tacCamBox(vz, inc);
  vz.z = (wide ? 1.05 : 1.3) + 0.4 * e;
  vz.x = from[0] + (end[0] - from[0]) * e - (at[0] * tW) / vz.z;
  vz.y = from[1] + (end[1] - from[1]) * e - (at[1] * tH) / vz.z;
}
