// 戰術與放大地圖：警笛與分隊出勤警鈴音效（Web Audio 即時合成，不需音檔）
// 1) 戰術畫面：前往本案的車輛越接近現場聲音越大，到場即關閉；多台同時趕到時各自發聲、互相重疊
// 2) 戰略地圖最放大圖層（cell() >= SC_MAP）：靠近出勤趕赴中的車輛聽到該車警笛（到場即關）；靠近準備出勤中的分隊聽到出勤警鈴
//    - 救護／救助出勤：燈鄧登鄧・類日本救護車 Pi-Po 雙音交替（960 Hz / 770 Hz）
//    - 火警出勤：類台鐵關門非常急促的高頻電鈴聲（每秒 16 次連續急響）
// 3) 分隊平面圖：本分隊出勤車的警笛由近而遠漸弱
// 4) 警笛型式依車種：救護車 Hi-Lo；雲梯車、水庫車機械式 Wail 較快；升級底盤的 11 車電子式 Wail（兩種音域，每車固定）；其他機械式 Wail；醫院的 Doctor Car 各院不同（hosp-doccar.js）
'use strict';
const SIREN_KEY = 'hcfb.siren';
const SIREN_R = 32; // 戰術畫面：剩餘路程（格）小於此值才聽得到
const SIREN_MAP_R = 11; // 最放大地圖圖層：距鏡頭中心（格）小於此值聽到路過出勤車警笛
const SIREN_ST_R = 11; // 最放大地圖圖層：距鏡頭中心（格）小於此值聽到分隊準備出勤警鈴
const SIREN_MAXV = 8; // 同時發聲上限（取最近的幾台）
const SIREN_POL_T = 20; // 警力增援倒數最後幾秒開始聽得到
const SIREN_STN_R = 14; // 分隊平面圖：出勤車離開分隊多遠（格）後警笛完全聽不到
// 各警笛與分隊出勤鈴型式
const SIREN_TYPE = {
  hilo: {
    wave: 'square',
    wave2: 'triangle',
    mix: [0.55, 0.45],
    f: 1015,
    spread: 10,
    lfo: 'pulse',
    hiDur: 0.3846,
    loDur: 0.6154,
    lf: 1,
    lfSpread: 0.025,
    dev: 200,
    cut: 2200,
    q: 1.0,
  },
  wail: {
    wave: 'square',
    wave2: 'triangle',
    mix: [0.55, 0.45],
    f: 1050,
    spread: 4,
    lfo: 'triangle',
    lf: 0.22,
    lfSpread: 0.03,
    dev: 420,
    cut: 2400,
    q: 1.0,
  },
  // 雲梯車（21／31）、水庫車（61）：機械式 Wail 週期較短，起落較快
  wailF: {
    wave: 'square',
    wave2: 'triangle',
    mix: [0.55, 0.45],
    f: 1040,
    spread: 4,
    lfo: 'triangle',
    lf: 0.36,
    lfSpread: 0.03,
    dev: 400,
    cut: 2400,
    q: 1.0,
  },
  // 較新的 11 車（升級底盤）：電子式 Wail，整體音域高、泛音多而尖銳，升到頂端時陡升、停在高音的時間較長
  wailE: {
    wave: 'square',
    wave2: 'sawtooth',
    mix: [0.42, 0.45],
    f: 1420,
    spread: 4,
    lfo: 'ewail',
    lf: 0.26,
    lfSpread: 0.03,
    dev: 580,
    cut: 6000,
    q: 1.4,
  },
  // 同樣是電子式 Wail 的另一款喇叭：頂端差不多高，但降下來時低音也停在高處，聽起來一路偏尖
  wailH: {
    wave: 'square',
    wave2: 'sawtooth',
    mix: [0.42, 0.45],
    f: 1640,
    spread: 4,
    lfo: 'ewail',
    lf: 0.28,
    lfSpread: 0.03,
    dev: 360,
    cut: 6200,
    q: 1.4,
  },
  yelp: {
    wave: 'square',
    wave2: 'triangle',
    mix: [0.55, 0.45],
    f: 1050,
    spread: 4,
    lfo: 'triangle',
    lf: 3.5,
    lfSpread: 0.015,
    dev: 400,
    cut: 2600,
    q: 1.1,
  },
  // 以下三種是醫院自己的 Doctor Car：低沉的慢速 Hi-Lo、老式慢速長鳴、短促的顫音
  dcHilo: {
    wave: 'triangle',
    wave2: 'square',
    mix: [0.7, 0.3],
    f: 700,
    spread: 0,
    lfo: 'pulse',
    hiDur: 0.7,
    loDur: 0.7,
    lf: 1,
    lfSpread: 0,
    dev: 110,
    cut: 1900,
    q: 0.9,
  },
  dcWail: {
    wave: 'sawtooth',
    wave2: 'triangle',
    mix: [0.35, 0.65],
    f: 760,
    spread: 0,
    lfo: 'triangle',
    lf: 0.14,
    lfSpread: 0,
    dev: 300,
    cut: 1700,
    q: 0.8,
  },
  dcWarble: {
    wave: 'square',
    wave2: 'triangle',
    mix: [0.45, 0.55],
    f: 1240,
    spread: 0,
    lfo: 'triangle',
    lf: 1.7,
    lfSpread: 0,
    dev: 210,
    cut: 2900,
    q: 1.1,
  },
  // 分隊救護／救助出勤：Pi-Po-Pi-Po 四聲即停（960 Hz / 770 Hz 交替，每聲 0.55 秒，共 2.2 秒）
  st_ems: {
    wave: 'sine',
    wave2: 'triangle',
    mix: [0.7, 0.3],
    f: 865,
    spread: 3,
    lfo: 'pulse',
    hiDur: 0.55,
    loDur: 0.55,
    lf: 1,
    lfSpread: 0,
    dur: 2.2,
    dev: 95,
    cut: 1950,
    q: 0.8,
  },
  // 分隊火警出勤：類台鐵關門急促的高頻金屬電鈴（2350 Hz + 3130 Hz 雙金屬泛音、每秒 16 次急響），響 1.8 秒即停
  st_fire: {
    bell: true,
    dur: 1.8,
    wave: 'triangle',
    wave2: 'square',
    mix: [0.55, 0.45],
    f: 2350,
    f2: 3130,
    spread: 14,
    rateHz: 16,
    cut: 6200,
    q: 1.4,
  },
};
const SIREN = {
  ctx: /** @type {AudioContext | null} */ (null),
  master: /** @type {GainNode | null} */ (null),
  v: new Map(),
  on: (() => {
    try {
      return localStorage.getItem(SIREN_KEY) !== '0';
    } catch {
      return true;
    }
  })(),
};
Object.assign(globalThis, { SIREN }); // const 不會掛上全域物件，音效設定面板從這裡讀開關狀態
function sirenToggle() {
  SIREN.on = !SIREN.on;
  try {
    localStorage.setItem(SIREN_KEY, SIREN.on ? '1' : '0');
  } catch {}
  if (!SIREN.on) sirenStopAll();
}
function sirenSyncGain() {
  if (SIREN.master && SIREN.ctx) {
    const vol = SFX.vol;
    SIREN.master.gain.setTargetAtTime(0.07 * vol, SIREN.ctx.currentTime, 0.05);
  }
}
function sirenCtx() {
  if (SIREN.ctx) return SIREN.ctx;
  const shared = sfxCtx();
  const AC = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
  if (!shared && !AC) return null;
  try {
    const ctx = shared || new AC(),
      master = ctx.createGain();
    SIREN.ctx = ctx;
    SIREN.master = master;
    master.gain.value = 0.07 * SFX.vol;
    master.connect(ctx.destination);
  } catch {
    SIREN.ctx = null;
  }
  return SIREN.ctx;
}
// 瀏覽器要求使用者互動後才能出聲：第一次點擊時喚醒
document.addEventListener('pointerdown', () => {
  if (SIREN.ctx && SIREN.ctx.state === 'suspended') SIREN.ctx.resume().catch(() => {});
});
/** 建立非對稱 Hi-Lo／Pi-Po 週期脈衝調變源（高音 hiDur 秒 +1、低音 loDur 秒 -1，附 4ms 柔化切換避免爆音） */
function sirenPulseLfo(ac, hiDur, loDur, rateMul) {
  const period = hiDur + loDur;
  const sr = ac.sampleRate || 44100;
  const len = Math.max(64, Math.round(sr * period));
  const hiN = Math.round(len * (hiDur / period));
  const edge = Math.max(2, Math.min(Math.floor(hiN / 4), Math.round(sr * 0.004)));
  const buf = ac.createBuffer(1, len, sr);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    if (i < hiN - edge) ch[i] = 1;
    else if (i < hiN) ch[i] = 1 - (2 * (i - (hiN - edge))) / edge;
    else if (i < len - edge) ch[i] = -1;
    else ch[i] = -1 + (2 * (i - (len - edge))) / edge;
  }
  const src = ac.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  src.playbackRate.value = rateMul;
  return src;
}
/** 建立急促金屬電鈴包絡（類台鐵關門鈴：每秒 rateHz 次短促敲擊＋快速金屬餘韻） */
function sirenBellLfo(ac, rateHz) {
  const sr = ac.sampleRate || 44100;
  const len = Math.max(64, Math.round(sr / rateHz));
  const atk = Math.max(2, Math.round(len * 0.06));
  const buf = ac.createBuffer(1, len, sr);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    if (i < atk) ch[i] = i / atk;
    else ch[i] = Math.pow(1 - (i - atk) / (len - atk), 2.1);
  }
  const src = ac.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  return src;
}
/** 電子式 Wail 掃頻：前段緩升、接近頂端陡升成尖峰，之後較慢降回（-1～+1，一個週期） */
function sirenEwailLfo(ac, period, rateMul) {
  const sr = ac.sampleRate || 44100;
  const len = Math.max(64, Math.round(sr * period));
  const up = Math.round(len * 0.42);
  const buf = ac.createBuffer(1, len, sr);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const x = i < up ? Math.pow(i / up, 1.8) : Math.pow(1 - (i - up) / (len - up), 1.1);
    ch[i] = x * 2 - 1;
  }
  const src = ac.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  src.playbackRate.value = rateMul;
  return src;
}
/** 依車種決定警笛：救護車 Hi-Lo；雲梯車與水庫車較快的 Wail；升級底盤的 11 車電子式 Wail（兩款各約一半，同一台車固定一款）；其他機械式 Wail */
function sirenTypeOf(u) {
  if (isAmb(u)) return 'hilo';
  const code = u.code;
  if (code === '21' || code === '31' || code === '61') return 'wailF';
  if (code === '11' && tacVehLv(u) >= 2) return hsh(u.id, 71) < 0.5 ? 'wailE' : 'wailH';
  return 'wail';
}
/** 自己沒有引擎與警笛的單位：救生艇由拖車拖著走，聲音只來自拖車（外縣市支援的艇自帶載運車，照常鳴笛） @param {any} u */
const sirenNone = (u) => boatNeedsTow(u);
function sirenVoice(ty, seed, initPan) {
  const ac = sirenCtx();
  if (!ac) return null;
  const P = SIREN_TYPE[ty];
  if (!P) return null;
  const osc = ac.createOscillator(),
    osc2 = ac.createOscillator(),
    g1 = ac.createGain(),
    g2 = ac.createGain(),
    lp = ac.createBiquadFilter(),
    g = ac.createGain(),
    pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
  const f0 = P.f + ((seed % 7) - 3) * (P.spread || 4);
  osc.type = /** @type {OscillatorType} */ (P.wave);
  osc.frequency.value = f0;
  osc2.type = /** @type {OscillatorType} */ (P.wave2 || 'triangle');
  osc2.frequency.value = P.f2 ? P.f2 + ((seed % 7) - 3) * (P.spread || 4) : f0;
  const mix = P.mix || [0.55, 0.45];
  g1.gain.value = mix[0];
  g2.gain.value = mix[1];
  lp.type = 'lowpass';
  lp.frequency.value = P.cut;
  lp.Q.value = P.q || 1.0;
  g.gain.value = 0;
  osc.connect(g1);
  osc2.connect(g2);
  g1.connect(lp);
  g2.connect(lp);
  /** @type {OscillatorNode | AudioBufferSourceNode} */
  let lfo;
  if (P.bell) {
    // 急促電鈴：AM 包絡敲擊（鐘錘每秒高速連敲）
    const envG = ac.createGain();
    envG.gain.value = 0;
    lfo = sirenBellLfo(ac, P.rateHz || 12.5);
    lfo.connect(envG.gain);
    lp.connect(envG);
    envG.connect(g);
  } else {
    const dev = ac.createGain();
    const rateMul = 1 + ((seed % 5) - 2) * (P.lfSpread || 0.03);
    if (P.lfo === 'pulse' && P.hiDur && P.loDur) {
      lfo = sirenPulseLfo(ac, P.hiDur, P.loDur, rateMul);
    } else if (P.lfo === 'ewail') {
      lfo = sirenEwailLfo(ac, 1 / P.lf, rateMul);
    } else {
      const lo = ac.createOscillator();
      lo.type = /** @type {OscillatorType} */ (P.lfo);
      lo.frequency.value = P.lf * rateMul;
      lfo = lo;
    }
    dev.gain.value = P.dev;
    lfo.connect(dev);
    dev.connect(osc.frequency);
    dev.connect(osc2.frequency);
    lp.connect(g);
  }
  // 固定長度的出勤警鈴：閘門在 dur 秒後收掉，聲部留著（不重響）直到分隊出發
  let out = g;
  if (P.dur) {
    const gate = ac.createGain(),
      t0 = ac.currentTime;
    gate.gain.setValueAtTime(1, t0);
    gate.gain.setValueAtTime(1, t0 + P.dur - 0.04);
    gate.gain.linearRampToValueAtTime(0, t0 + P.dur);
    g.connect(gate);
    out = gate;
  }
  const end = SIREN.master || ac.destination;
  if (pan) {
    pan.pan.value = typeof initPan === 'number' ? initPan : ((seed % 9) - 4) / 6;
    out.connect(pan);
    pan.connect(end);
  } else out.connect(end);
  osc.start();
  osc2.start();
  lfo.start();
  return { osc, osc2, lfo, g, pan, ty };
}
function sirenKill(k, o) {
  const ac = SIREN.ctx;
  if (!ac) {
    SIREN.v.delete(k);
    return;
  }
  o.g.gain.setTargetAtTime(0, ac.currentTime, 0.06);
  const t = ac.currentTime + 0.4;
  try {
    o.osc.stop(t);
    if (o.osc2) o.osc2.stop(t);
    o.lfo.stop(t);
  } catch {}
  SIREN.v.delete(k);
}
function sirenStopAll() {
  for (const [k, o] of [...SIREN.v]) sirenKill(k, o);
}
/** 試聽分隊出勤警鈴（st_fire 台鐵急促電鈴 1.8 秒／st_ems Pi-Po-Pi-Po 四聲 2.2 秒）；分隊平面圖出勤時也用這個 */
function sfxStationBell(kind) {
  if (!SFX.on || !SFX.unlocked) return;
  const ty = kind === 'st_fire' ? 'st_fire' : 'st_ems';
  const ac = sirenCtx();
  if (!ac || ac.state === 'suspended') return;
  const k = 'preview-' + ty;
  const prev = SIREN.v.get(k);
  if (prev) sirenKill(k, prev);
  const o = sirenVoice(ty, 3, 0);
  if (!o) return;
  SIREN.v.set(k, o);
  o.g.gain.setTargetAtTime(0.95, ac.currentTime, 0.01);
  setTimeout(
    () => {
      if (SIREN.v.get(k) === o) sirenKill(k, o);
    },
    (SIREN_TYPE[ty].dur || 1.5) * 1000 + 150,
  );
}
// 戰術畫面需要發聲的車輛：[key, 型式, 音量 0～1, 種子]
function sirenWanted(inc) {
  const out = /** @type {SirenWant[]} */ ([]);
  for (const u of S.units) {
    if (u.inc !== inc.id || u.st !== 'go' || u.turn > 0 || !u.path || sirenNone(u)) continue;
    const d = u.path.length;
    if (d >= SIREN_R) continue;
    const v = Math.pow(1 - d / SIREN_R, 2);
    out.push(['u' + u.id, sirenTypeOf(u), v, u.id | 0]);
  }
  // 非 RTF（含一般警戒／交管／DOA 與精神急症）支援警力：倒數最後 20 秒由遠而近的警車 Yelp 警笛聲
  if (inc.pol === POL_ST.going && inc.polT > 0 && inc.polT < SIREN_POL_T) {
    out.push(['pol-' + inc.id, 'yelp', Math.pow(1 - inc.polT / SIREN_POL_T, 2), (inc.id | 0) + 7]);
  }
  // RTF 警力增援：同時在路上的 1～3 組警力凡進入倒數 20 秒內各自發出由遠而近的 Yelp 警笛聲
  for (const B of inc.tacS || [inc.tac]) {
    const R = B && B.rtf;
    if (!R || R.pol.length >= R.maxPol || R.cleared) continue;
    if (R.mode === 'psych' && inc.pol < POL_ST.here) continue;
    const secI = B.sec ? B.sec.i : 0;
    if (Array.isArray(R.polQ) && R.polQ.length) {
      for (const e of R.polQ) {
        if (!(e.eta > 0) || e.eta >= SIREN_POL_T) continue;
        out.push(['pq' + secI + '-' + e.id, 'yelp', Math.pow(1 - e.eta / SIREN_POL_T, 2), (e.id | 0) + 3]);
      }
    } else if (R.nextPolT > 0 && R.nextPolT < SIREN_POL_T) {
      out.push(['p' + secI + '-' + R.pol.length, 'yelp', Math.pow(1 - R.nextPolT / SIREN_POL_T, 2), R.pol.length + 3]);
    }
  }
  return out.sort((a, b) => b[2] - a[2]).slice(0, SIREN_MAXV);
}
// 戰略地圖最放大圖層（cell() >= SC_MAP）：靠近出勤車輛聽警笛、靠近準備出勤分隊聽出勤警鈴
function sirenWantedMap() {
  const c = cell();
  const minC = SC_MAP;
  if (!(c >= minC)) return [];
  const cx = (cam.x + cw / 2) / c,
    cy = (cam.y + ch / 2) / c;
  const out = /** @type {SirenWant[]} */ ([]);
  /** @type {Map<number, 'st_fire'|'st_ems'>} 準備出勤中之分隊 → 警鈴種類（火警優先） */
  const stPrep = new Map();
  for (const u of S.units) {
    if (u.st === 'go' && u.turn > 0) {
      const inc = u.inc != null ? findInc(u.inc) : null;
      const Kd = inc && KIND[inc.k];
      const isFire = !!(Kd && (/火警/.test(Kd.cls) || Kd.w));
      const prev = stPrep.get(u.si);
      if (isFire || !prev) stPrep.set(u.si, isFire ? 'st_fire' : 'st_ems');
      continue;
    }
    // 僅在出勤趕赴途中（go 且已出發）或救護急送途中（tx）鳴笛；到場 work／交接 give／返隊 back 即停止
    if ((u.st !== 'go' && u.st !== 'tx') || sirenNone(u)) continue;
    const d = Math.hypot(u.x + 0.5 - cx, u.y + 0.5 - cy);
    if (d >= SIREN_MAP_R) continue;
    const v = Math.pow(1 - d / SIREN_MAP_R, 1.7);
    const pan = Math.max(-0.85, Math.min(0.85, (u.x + 0.5 - cx) / SIREN_MAP_R));
    out.push(['mu' + u.id, sirenTypeOf(u), v, u.id | 0, pan]);
  }
  for (const [si, ty] of stPrep) {
    const st = SPOT[si];
    if (!st || !st.p) continue;
    const sx = st.p[0] + 0.5,
      sy = st.p[1] + 0.5;
    const d = Math.hypot(sx - cx, sy - cy);
    if (d >= SIREN_ST_R) continue;
    const v = Math.pow(1 - d / SIREN_ST_R, 1.5);
    const pan = Math.max(-0.85, Math.min(0.85, (sx - cx) / SIREN_ST_R));
    out.push(['st' + si + '-' + ty, ty, v, si + 11, pan]);
  }
  return out.sort((a, b) => b[2] - a[2]).slice(0, SIREN_MAXV);
}
// 分隊平面圖開著時：本分隊剛出勤的車輛警笛由近而遠漸弱（依離開分隊的直線距離），往哪邊開就往哪邊偏
function sirenWantedStn(si) {
  const st = SPOT[si];
  if (!st || !st.p) return [];
  const out = /** @type {SirenWant[]} */ ([]);
  for (const u of S.units) {
    if (u.si !== si || (u.st !== 'go' && u.st !== 'tx') || u.turn > 0 || sirenNone(u)) continue;
    const dx = u.x - st.p[0],
      d = Math.hypot(dx, u.y - st.p[1]);
    if (d >= SIREN_STN_R) continue;
    const v = Math.pow(1 - d / SIREN_STN_R, 1.6);
    const pan = Math.max(-0.85, Math.min(0.85, dx / 6));
    out.push(['sv' + u.id, sirenTypeOf(u), v, u.id | 0, pan]);
  }
  return out.sort((a, b) => b[2] - a[2]).slice(0, SIREN_MAXV);
}

let sirenAmbT = 0;
function sirenAmb(live) {
  if (live && TAC.open && TAC.B) sirenShots();

  const B = live && TAC.open ? TAC.B : null;
  const stn = live && !TAC.open && selStn !== null;
  if (!live || (TAC.open && !(B && B.cells))) {
    sirenEngOn.clear();
    sfxAmbMuffle(false);
    sfxAmbTick(null);
    return;
  }
  if (!stn) sirenEngOn.clear();
  const now = performance.now();
  if (now - sirenAmbT < 250) return;
  sirenAmbT = now;
  const fx = B ? tacFxAmb() : null;
  if (fx) {
    sfxAmbTick(fx);
    return;
  }
  const lv = B ? sirenAmbTac(B) : stn ? sirenAmbStn(selStn) : sirenAmbMap();
  const all = sirenAddWx(lv, stn);
  if (!B) sfxAmbMuffle(false);
  sfxAmbTick(B ? tacSmokeAmb(B, all) : all);
}
// 每畫格呼叫：依戰術畫面或放大地圖狀態增減聲部並平滑調整音量與立體聲定位
function sirenTick() {
  const inc = TAC.open ? findInc(TAC.id) : null;
  const live = SIREN.on && SFX.on && !paused && !mgmtHeld();
  sirenAmb((!paused && !mgmtHeld()) || tacFxFocus() > 0);
  if (!live) {
    for (const [k, o] of [...SIREN.v]) if (!k.startsWith('preview-')) sirenKill(k, o);
    return;
  }
  const stnOpen = !TAC.open && selStn !== null;
  const base = TAC.open ? (inc ? sirenWanted(inc) : []) : stnOpen ? sirenWantedStn(selStn) : sirenWantedMap();
  // 醫院的 Doctor Car 與戒護的警車：分隊平面圖開著時聽不到
  const want =
    stnOpen || (TAC.open && !inc)
      ? base
      : /** @type {SirenWant[]} */ (inc ? [] : escSirens()).concat(hospDcSirens(inc), base).slice(0, SIREN_MAXV);
  if (!want.length && !SIREN.v.size) return;
  const ac = sirenCtx();
  if (!ac) return;
  const keep = new Set();
  for (const [k, ty, v, seed, pan] of want) {
    let o = SIREN.v.get(k);
    if (!o) {
      o = sirenVoice(ty, seed, pan);
      if (!o) continue;
      SIREN.v.set(k, o);
    }
    keep.add(k);
    // 出勤警鈴要第一聲就清楚：起音時間常數縮短
    o.g.gain.setTargetAtTime(0.08 + v * 0.92, ac.currentTime, SIREN_TYPE[ty].dur ? 0.01 : 0.2);
    if (o.pan && typeof pan === 'number') o.pan.pan.setTargetAtTime(pan, ac.currentTime, 0.14);
  }
  for (const [k, o] of [...SIREN.v]) if (!keep.has(k) && !k.startsWith('preview-')) sirenKill(k, o);
}
