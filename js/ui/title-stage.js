// 標題畫面的背景：真的開一座城市，讓一場集合住宅火警自己跑，鏡頭在全市地圖、出勤的車與火場平面圖之間切換
// 這座城市標記 S.side = 'title'：不存檔、不記成就與統計、不出聲；開新局時用同一個種子重建，結果和沒看過示範一樣
'use strict';

/**
 * on：示範進行中；shot：現在的鏡頭；t：這個鏡頭演了幾秒；i：播到第幾個；hero：主角案件；u：跟拍的車；from、to：鏡頭起訖（格）；
 * still：減少動態效果，只留一張靜止的地圖
 * @type {{ on: boolean, ready: boolean, still: boolean, shot: string, t: number, i: number, hero: number, u: number, from: number[], to: number[] }}
 */
const TSTG = { on: false, ready: false, still: false, shot: '', t: 0, i: 0, hero: 0, u: 0, from: [0, 0], to: [0, 0] };
/** 鏡頭順序 */
const TSTG_LIST = ['city', 'run', 'tac', 'stn', 'fire', 'tac'];
/** 各鏡頭的長度（秒）與地圖倍率（每格像素；手機不超過畫面能容納的大小） */
const TSTG_SHOT = { city: [10, 30], run: [13, 92], fire: [9, 96], stn: [8, 84], tac: [20, 0] };
/** 黃昏開始，一路演到入夜；快到換日就重來 */
const TSTG_T0 = 160,
  TSTG_T1 = 350;

/** 用指定種子重建城市，編號從頭算起，和剛載入時完全一樣 @param {number} [seed] */
function titleStageReset(seed) {
  uid = 1;
  reset(seed);
  $('btnPause').textContent = '暫停';
  mapBgReset(true);
}
/** 標題畫面打開（沒有進行中的局）：鋪滿畫面，實際的案件等第一幀再建立 */
function titleStageOpen() {
  if (paused && RNG_QS.get('pause') === '1') return; // 測試模式：模擬只由測試推進
  TSTG.on = true;
  TSTG.ready = false;
  TSTG.still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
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
  size();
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
  for (const k of ['rtc', 'mfire', 'fall']) spawn({ k, where: (x, y) => inCity(x, y) });
  for (const x of S.inc) x.addrAt = 0; // 地址都問到了：地圖上不出現「定位中」的大圈
  reindex();
  TSTG.ready = true;
  TSTG.i = 0;
  titleStageCut();
}

/** 這個鏡頭現在拍得成嗎；可以就擺好起訖位置 @param {string} k */
function titleStageSet(k) {
  const inc = findInc(TSTG.hero),
    c = cell();
  if (k === 'city') {
    const o = inc || { x: SPOT[0].p[0], y: SPOT[0].p[1] },
      d = Math.max(4, cw / c / 7);
    TSTG.from = [o.x - d, o.y + d * 0.35];
    TSTG.to = [o.x + d, o.y - d * 0.35];
    return true;
  }
  if (k === 'stn') {
    const si = Math.floor(hsh(TSTG.i + 1, 61) * NST0),
      p = SPOT[si].p;
    TSTG.from = [p[0] - 0.8, p[1] + 0.3];
    TSTG.to = [p[0] + 0.8, p[1]];
    return true;
  }
  if (!inc) return false;
  if (k === 'run') {
    const go = onScene(inc).filter((u) => u.st === 'go' && !(u.turn > 0) && u.path && u.path.length > 6);
    const u = go.sort((a, b) => a.path.length - b.path.length)[0];
    if (!u) return false;
    TSTG.u = u.id;
    TSTG.from = [u.x, u.y];
    return true;
  }
  if (k === 'fire') {
    TSTG.from = [inc.x - 0.5, inc.y + 0.3];
    TSTG.to = [inc.x + 0.5, inc.y];
    return !!inc.rev;
  }
  return !!inc.rev && tacHas(inc) && !inc.wrap && !(inc.tac && (inc.tac.done || inc.tac.lodd));
}
/** 換下一個鏡頭；拍不成的跳過，都不行就回到全市 */
function titleStageCut() {
  if (TAC.open) tacClose('換鏡頭');
  TSTG.t = 0;
  let k = 'city';
  if (!TSTG.still)
    for (let n = 0; n < TSTG_LIST.length; n++) {
      const x = TSTG_LIST[TSTG.i++ % TSTG_LIST.length];
      const z = Math.min(TSTG_SHOT[x][1], Math.max(34, Math.min(cw, ch) / 5));
      if (z) {
        zoom = z / base;
        zoomT = performance.now();
      }
      if (titleStageSet(x)) {
        k = x;
        break;
      }
    }
  if (TSTG.still) {
    zoom = TSTG_SHOT.city[1] / base;
    titleStageSet('city');
  }
  TSTG.shot = k;
  sel = null;
  if (k === 'tac') {
    const inc = findInc(TSTG.hero);
    if (inc) {
      tacOpen(inc);
      inc.tac.played = 0; // 沒有玩家：全程由 AI 指揮，結束也不出報告
    }
  }
}
/** 主體在畫面上的位置：選單在左邊（手機在上面），主體往空的那一側放 */
const titleStageAt = () => (cw > 820 ? [cw * 0.64, ch * 0.5] : [cw * 0.5, ch * 0.8]);

/** 每幀：推進模擬、移動鏡頭、轉場淡入淡出 @param {number} dt */
function titleStageStep(dt) {
  if (!TSTG.on || !TITLE.on) return;
  const keep = msg; // 存檔頁會顯示 msg：示範案件的訊息不能混進去
  size();
  if (!TSTG.ready) titleStageBuild();
  TSTG.t += dt;
  const tac = TSTG.shot === 'tac',
    d = TSTG_SHOT[TSTG.shot][0];
  if (!TSTG.still) step(dt * (tac ? 0.8 : 1));
  if (tac && !TAC.open) TSTG.t = d; // 案件提早結束
  if (TSTG.t >= d && !TSTG.still) {
    if (S.over || S.t > TSTG_T1 || !findInc(TSTG.hero)) titleStageBuild();
    else titleStageCut();
  } else if (TSTG.shot !== 'tac') {
    const c = cell(),
      p = TSTG.still ? 0.5 : TSTG.t / d,
      at = titleStageAt();
    let x = TSTG.from[0] + (TSTG.to[0] - TSTG.from[0]) * p,
      y = TSTG.from[1] + (TSTG.to[1] - TSTG.from[1]) * p;
    if (TSTG.shot === 'run') {
      const u = findUnit(TSTG.u);
      if (u) {
        const k = Math.min(1, dt * 5);
        TSTG.from[0] += (u.x - TSTG.from[0]) * k;
        TSTG.from[1] += (u.y - TSTG.from[1]) * k;
      }
      [x, y] = TSTG.from;
    }
    cam.x = (x + 0.5) * c - at[0];
    cam.y = (y + 0.5) * c - at[1];
    clamp();
  } else titleStageTacCam();
  const f = $('ttFade');
  if (f) {
    const a = TSTG.still ? 0 : Math.max(0, 1 - TSTG.t / 0.8, 1 - (TSTG_SHOT[TSTG.shot][0] - TSTG.t) / 0.5);
    f.style.opacity = Math.min(1, a).toFixed(2);
  }
  msg = keep;
}
/** 火場平面圖的鏡頭：慢慢推近，建物放在選單以外的空間 */
function titleStageTacCam() {
  const inc = findInc(TSTG.hero);
  if (!TAC.open || !inc || !inc.tac || TSTG.t < 0.1) return;
  const vz = tacVz(inc),
    at = tW > 820 ? [0.64, 0.5] : [0.5, 0.74],
    z = (tW > 820 ? 0.92 : 0.8) + 0.18 * (TSTG.t / TSTG_SHOT.tac[0]),
    r = tacRailW(inc.tac);
  tacCamBox(vz, inc);
  vz.z = z;
  vz.x = (tW + r) / 2 - (at[0] * tW) / vz.z;
  vz.y = tH / 2 - (at[1] * tH) / vz.z;
}
