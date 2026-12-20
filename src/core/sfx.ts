// 指揮中心與戰術音效系統（Web Audio 即時合成，零外掛音檔）
// 119 進線提示音、重大事件警報（MAYDAY／閃燃／爆燃／結構／衝突昇階）、無線電重要節點短音，並與警笛（tac-siren.js）共用音量與主開關

export type SfxChannel = 'call' | 'alert' | 'radio' | 'fx' | 'chat';
export type SfxToggleTarget = SfxChannel | 'siren';
export type SfxNote = readonly [
  startSec: number,
  durSec: number,
  freqHz: number,
  endFreqHz?: number,
  wave?: OscillatorType,
  gainMult?: number,
];

export interface SfxState {
  on: boolean;
  vol: number;
  call: boolean;
  alert: boolean;
  radio: boolean;
  fx: boolean;
  chat: boolean;
  ctx: AudioContext | null;
  cd: Record<string, number>;
  unlocked: boolean;
}

interface LegacyAudioHost {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
  SIREN?: { on: boolean; v?: { size: number } };
  sirenSyncGain?: () => void;
  sirenStopAll?: () => void;
  sirenToggle?: () => void;
  chatFlush?: () => void;
}

function audioHost(): LegacyAudioHost {
  return globalThis as unknown as LegacyAudioHost;
}

let chatFlushHook: (() => void) | null = null;

export function registerChatFlush(fn: () => void): void {
  chatFlushHook = fn;
}

export const SFX_KEY = 'hcfb.sfx';

export const SFX: SfxState = {
  on: true,
  vol: 0.7,
  call: true,
  alert: true,
  radio: true,
  fx: true,
  chat: true,
  ctx: null,
  cd: {},
  unlocked: false,
};

function sfxLoad(): void {
  try {
    const raw = localStorage.getItem(SFX_KEY);
    if (!raw) return;
    const d: unknown = JSON.parse(raw);
    if (d && typeof d === 'object') {
      const rec = d as Record<string, unknown>;
      if (typeof rec.on === 'boolean') SFX.on = rec.on;
      if (typeof rec.vol === 'number' && Number.isFinite(rec.vol)) SFX.vol = Math.max(0.1, Math.min(1, rec.vol));
      if (typeof rec.call === 'boolean') SFX.call = rec.call;
      if (typeof rec.alert === 'boolean') SFX.alert = rec.alert;
      if (typeof rec.radio === 'boolean') SFX.radio = rec.radio;
      if (typeof rec.fx === 'boolean') SFX.fx = rec.fx;
      if (typeof rec.chat === 'boolean') SFX.chat = rec.chat;
    }
  } catch {
    // localStorage 不可用或資料損毀時沿用預設值
  }
}

export function sfxSave(): void {
  try {
    localStorage.setItem(
      SFX_KEY,
      JSON.stringify({
        on: SFX.on,
        vol: +SFX.vol.toFixed(2),
        call: SFX.call,
        alert: SFX.alert,
        radio: SFX.radio,
        fx: SFX.fx,
        chat: SFX.chat,
      }),
    );
  } catch {
    // 忽略隱私模式或儲存空間限制錯誤
  }
}

export function sfxCtx(): AudioContext | null {
  if (SFX.ctx) return SFX.ctx;
  const host = audioHost();
  const AC = host.AudioContext || host.webkitAudioContext;
  if (!AC) return null;
  try {
    SFX.ctx = new AC();
  } catch {
    SFX.ctx = null;
  }
  return SFX.ctx;
}

export function sfxUnlock(): void {
  SFX.unlocked = true;
  if (SFX.ctx && SFX.ctx.state === 'suspended') {
    SFX.ctx.resume().catch(() => {});
  }
}

export function initSfx(): void {
  sfxLoad();
  if (typeof document !== 'undefined') {
    document.addEventListener('pointerdown', sfxUnlock);
    document.addEventListener('keydown', sfxUnlock);
  }
}

export function sfxReady(ch?: SfxChannel, cdMs?: number, cdKey?: string): AudioContext | null {
  if (!SFX.on || !SFX.unlocked) return null;
  if (ch && !SFX[ch]) return null;
  const now = performance.now();
  const k = cdKey || ch || 'all';
  if (cdMs && now - (SFX.cd[k] || 0) < cdMs) return null;
  const ac = sfxCtx();
  if (!ac || ac.state === 'suspended') return null;
  SFX.cd[k] = now;
  return ac;
}

/** 產生固定種子短雜訊緩衝（純確定性，不消耗模擬 rng） */
export function sfxNoiseBuf(ac: AudioContext, durSec: number, seed0: number, decayPow?: number): AudioBuffer {
  const sr = ac.sampleRate || 44100;
  const len = Math.max(64, Math.floor(sr * durSec));
  const buf = ac.createBuffer(1, len, sr);
  const ch = buf.getChannelData(0);
  let sd = seed0 >>> 0 || 1337;
  const pw = decayPow || 1;
  for (let i = 0; i < len; i++) {
    sd = (sd * 1664525 + 1013904223) >>> 0;
    const env = Math.pow(1 - i / len, pw);
    ch[i] = ((sd / 0xffffffff) * 2 - 1) * env;
  }
  return buf;
}

/** 播放一組短合成音符：notes 為 [startSec, durSec, freqHz, endFreqHz?, wave?, gainMult?] */
export function sfxSeq(ac: AudioContext, notes: readonly SfxNote[], baseGain?: number): void {
  const t0 = ac.currentTime + 0.008;
  const master = ac.createGain();
  master.gain.value = (baseGain || 0.14) * SFX.vol;
  master.connect(ac.destination);
  for (const n of notes) {
    const st = t0 + n[0];
    const dur = n[1];
    const f0 = n[2];
    const f1 = n[3] || f0;
    const wave: OscillatorType = n[4] || 'sine';
    const gm = n[5] || 1;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(f0, st);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, st + dur);
    g.gain.setValueAtTime(0.0001, st);
    g.gain.linearRampToValueAtTime(gm, st + Math.min(0.014, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(st);
    osc.stop(st + dur + 0.02);
  }
}

/** 119 新進線提示音（依火警／重大案件／一般勤務區分音色） */
export function sfxCall(lv: number, cat?: string): void {
  const ac = sfxReady('call', 1500);
  if (!ac) return;
  if (lv >= 3 || cat === '重大') {
    sfxSeq(
      ac,
      [
        [0, 0.11, 784, 784, 'triangle', 1],
        [0.12, 0.11, 988, 988, 'triangle', 1],
        [0.24, 0.22, 1175, 1175, 'triangle', 1.05],
      ],
      0.13,
    );
  } else if (cat === '火警') {
    sfxSeq(
      ac,
      [
        [0, 0.13, 659, 659, 'triangle', 0.95],
        [0.14, 0.2, 880, 880, 'triangle', 1],
      ],
      0.12,
    );
  } else {
    sfxSeq(
      ac,
      [
        [0, 0.09, 698, 698, 'sine', 0.85],
        [0.1, 0.14, 880, 880, 'sine', 0.78],
      ],
      0.1,
    );
  }
}

/** 重大事件警報音（danger: MAYDAY／閃燃／爆燃／崩塌／衝突昇階；warn: 一般警示） */
export function sfxAlert(kind?: string): void {
  const ac = sfxReady('alert', 1800);
  if (!ac) return;
  if (kind === 'danger') {
    sfxSeq(
      ac,
      [
        [0, 0.1, 960, 740, 'sawtooth', 0.72],
        [0.13, 0.1, 960, 740, 'sawtooth', 0.72],
        [0.26, 0.16, 960, 680, 'sawtooth', 0.78],
      ],
      0.11,
    );
  } else {
    sfxSeq(
      ac,
      [
        [0, 0.1, 760, 760, 'triangle', 0.8],
        [0.13, 0.14, 620, 620, 'triangle', 0.75],
      ],
      0.1,
    );
  }
}

/**
 * 分隊派遣音（局長巡視分隊平面圖時才會聽到）：上揚的三段提示音
 * 火警較急（鋸齒波、四段），救護與其他為三段三角波
 */
export function sfxStation(cls?: string): void {
  const ac = sfxReady('alert', 2400, 'station');
  if (!ac) return;
  const fire = cls === 'red';
  const base = cls === 'blue' ? 660 : fire ? 520 : 590;
  const wave: OscillatorType = fire ? 'sawtooth' : 'triangle';
  const n = fire ? 4 : 3;
  const notes: SfxNote[] = [];
  for (let i = 0; i < n; i++) notes.push([i * 0.32, 0.26, base * (1 + i * 0.25), base * (1.12 + i * 0.25), wave, 0.7]);
  sfxSeq(ac, notes, fire ? 0.08 : 0.1);
}

/** 無線電重要節點短音（prio=1 里程碑雙響，prio=0 輕微通話提示） */
export function sfxRadio(prio?: number | boolean): void {
  const ac = sfxReady('radio', prio ? 1200 : 3600);
  if (!ac) return;
  if (prio) {
    sfxSeq(
      ac,
      [
        [0, 0.045, 1046, 1046, 'sine', 0.7],
        [0.06, 0.07, 1318, 1318, 'sine', 0.8],
      ],
      0.08,
    );
  } else {
    sfxSeq(ac, [[0, 0.032, 1240, 1180, 'sine', 0.55]], 0.065);
  }
}

interface PasskeySegment {
  start: number;
  dur: number;
  f0: number;
  f1: number;
  atk: number;
  /** 持平到全長的幾成才開始衰減 */
  hold: number;
}

/** 救命器「咕（0.6 秒）－啾（0.3 秒）－啾（0.32 秒）」聲學規格，整體約 1.3 秒（比實機快，遊戲裡聽起來較俐落） */
export const SFX_PASSKEY_SPEC = {
  bloop: { start: 0.0, dur: 0.6, f0: 350, f1: 650, atk: 0.02, hold: 0.9 } as PasskeySegment,
  gap1: 0.03,
  chirp1: { start: 0.63, dur: 0.3, f0: 1620, f1: 1920, atk: 0.008, hold: 0.72 } as PasskeySegment,
  gap2: 0.03,
  chirp2: { start: 0.96, dur: 0.32, f0: 1760, f1: 2100, atk: 0.008, hold: 0.72 } as PasskeySegment,
  totalDur: 1.3,
};

/** 交 PASSKEY／SCBA 救命器開機自檢初始化聲（「咕－啾－啾」，共約 1.3 秒） */
export function sfxPasskey(): void {
  const ac = sfxReady('radio', 1400, 'passkey');
  if (!ac) return;
  const S0 = SFX_PASSKEY_SPEC;
  const t0 = ac.currentTime + 0.008;
  const master = ac.createGain();
  master.gain.value = 0.135 * SFX.vol;
  master.connect(ac.destination);

  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2800;
  lp.Q.value = 0.8;
  lp.connect(master);

  const playTone = (seg: PasskeySegment, wave: OscillatorType, gainPeak: number, dest: AudioNode) => {
    const st = t0 + seg.start;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(seg.f0, st);
    osc.frequency.exponentialRampToValueAtTime(seg.f1, st + seg.dur);
    g.gain.setValueAtTime(0.0001, st);
    g.gain.linearRampToValueAtTime(gainPeak, st + seg.atk);
    g.gain.setValueAtTime(gainPeak, st + seg.dur * seg.hold);
    g.gain.exponentialRampToValueAtTime(0.0001, st + seg.dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(st);
    osc.stop(st + seg.dur + 0.02);
  };

  playTone(S0.bloop, 'sine', 0.92, master);
  playTone(S0.bloop, 'triangle', 0.24, lp);
  playTone(S0.chirp1, 'sine', 0.82, master);
  playTone(S0.chirp1, 'square', 0.18, lp);
  playTone(S0.chirp2, 'sine', 0.88, master);
  playTone(S0.chirp2, 'square', 0.2, lp);
}

interface PttToneSeg {
  start: number;
  atk: number;
  decay: number;
  f0: number;
  f1: number;
}

/** 無線電拍馬音（Short crisp digital beep / transient click-tone）聲學規格 */
export const SFX_PTT_SPEC = {
  order: {
    t1: { start: 0.0, atk: 0.002, decay: 0.036, f0: 1480, f1: 1620 } as PttToneSeg,
    gap: 0.01,
    t2: { start: 0.022, atk: 0.002, decay: 0.038, f0: 1740, f1: 1810 } as PttToneSeg,
    totalDur: 0.062,
  },
  disp: {
    t1: { start: 0.0, atk: 0.002, decay: 0.032, f0: 1380, f1: 1460 } as PttToneSeg,
    gap: 0.012,
    t2: { start: 0.03, atk: 0.002, decay: 0.044, f0: 1720, f1: 1850 } as PttToneSeg,
    totalDur: 0.076,
  },
  hpFreq: 900,
  bpFreq: 1650,
  bpQ: 1.2,
};

/** 下達指令／派遣時的無線電拍馬音（俐落數位短鳴＋微點擊瞬態，無拖尾與嗡嗡聲） */
export function sfxPtt(kind?: string): void {
  const ac = sfxReady('radio', 180, 'ptt');
  if (!ac) return;
  const sp = kind === 'disp' ? SFX_PTT_SPEC.disp : SFX_PTT_SPEC.order;
  const t0 = ac.currentTime + 0.004;
  const master = ac.createGain();
  master.gain.value = 0.125 * SFX.vol;
  master.connect(ac.destination);

  const hp = ac.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = SFX_PTT_SPEC.hpFreq;
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = SFX_PTT_SPEC.bpFreq;
  bp.Q.value = SFX_PTT_SPEC.bpQ;
  hp.connect(bp);
  bp.connect(master);

  const clk = ac.createBufferSource();
  clk.buffer = sfxNoiseBuf(ac, 0.004, kind === 'disp' ? 1337 : 4242, 2.2);
  const cg = ac.createGain();
  cg.gain.setValueAtTime(0.28, t0);
  cg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.004);
  clk.connect(cg);
  cg.connect(hp);
  clk.start(t0);

  const partials: ReadonlyArray<readonly [OscillatorType, number, number]> = [
    ['sine', 1, 0.76],
    ['triangle', 2, 0.22],
  ];

  const emit = (seg: PttToneSeg, amp: number) => {
    const st = t0 + seg.start;
    const end = st + seg.atk + seg.decay;
    for (const [wave, ratio, mul] of partials) {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(seg.f0 * ratio, st);
      osc.frequency.exponentialRampToValueAtTime(seg.f1 * ratio, end);
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(amp * mul, st + seg.atk);
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(g);
      g.connect(hp);
      osc.start(st);
      osc.stop(end + 0.005);
    }
  };
  emit(sp.t1, 0.85);
  emit(sp.t2, 0.95);
}

/** SCBA 殘壓警報聲（氣量跌破 25% 時清脆高頻雙響哨鳴） */
/** 空氣呼吸器殘壓警報：連續不間斷的高頻警笛哨音約 3 秒（真實為持續鳴響至關閥，遊戲中鳴 3 秒提醒） */
export const SFX_LOWAIR_DUR = 3;
export function sfxLowAir(): void {
  const ac = sfxReady('fx', SFX_LOWAIR_DUR * 1000 + 400, 'lowair');
  if (!ac) return;
  const t0 = ac.currentTime + 0.005;
  const T = SFX_LOWAIR_DUR;
  const master = ac.createGain();
  master.gain.value = 0.085 * SFX.vol;
  master.connect(ac.destination);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(0.85, t0 + 0.04);
  g.gain.setValueAtTime(0.85, t0 + T - 0.12);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + T);
  g.connect(master);
  // 哨音主頻（約 3 kHz）帶輕微顫動；第二聲部略偏頻產生拍頻，聽起來像氣流吹哨而非電子嗶聲
  const vib = ac.createOscillator();
  const vg = ac.createGain();
  vib.frequency.value = 11;
  vg.gain.value = 45;
  vib.connect(vg);
  for (const [f, w, a] of [
    [2980, 'sine', 0.75],
    [3035, 'triangle', 0.35],
  ] as const) {
    const o = ac.createOscillator();
    const og = ac.createGain();
    o.type = w;
    o.frequency.value = f;
    vg.connect(o.frequency);
    og.gain.value = a;
    o.connect(og);
    og.connect(g);
    o.start(t0);
    o.stop(t0 + T + 0.02);
  }
  // 氣流嘶聲
  const n = ac.createBufferSource();
  n.buffer = sfxNoiseBuf(ac, T, 2711, 0);
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 3000;
  bp.Q.value = 6;
  const ng = ac.createGain();
  ng.gain.value = 0.25;
  n.connect(bp);
  bp.connect(ng);
  ng.connect(g);
  n.start(t0);
  vib.start(t0);
  vib.stop(t0 + T + 0.02);
}
export function sfxBreach(): void {
  const ac = sfxReady('fx', 450, 'breach');
  if (!ac) return;
  const t0 = ac.currentTime + 0.004;
  const master = ac.createGain();
  master.gain.value = 0.14 * SFX.vol;
  master.connect(ac.destination);

  const thud = ac.createOscillator();
  const tg = ac.createGain();
  thud.type = 'triangle';
  thud.frequency.setValueAtTime(135, t0);
  thud.frequency.exponentialRampToValueAtTime(44, t0 + 0.11);
  tg.gain.setValueAtTime(0.0001, t0);
  tg.gain.linearRampToValueAtTime(0.9, t0 + 0.006);
  tg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
  thud.connect(tg);
  tg.connect(master);
  thud.start(t0);
  thud.stop(t0 + 0.13);

  const snap = ac.createBufferSource();
  snap.buffer = sfxNoiseBuf(ac, 0.095, 7319, 1.8);
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1450;
  bp.Q.value = 1.1;
  const sg = ac.createGain();
  sg.gain.setValueAtTime(0.65, t0 + 0.005);
  sg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.095);
  snap.connect(bp);
  bp.connect(sg);
  sg.connect(master);
  snap.start(t0 + 0.005);
}

/** RTF 現場遠距槍響（室內隔牆悶響，heavy=true 為長槍／衝鋒槍，false 為手槍） */
export function sfxShot(heavy?: boolean): void {
  const ac = sfxReady('fx', 190, 'shot');
  if (!ac) return;
  const t0 = ac.currentTime + 0.003;
  const dur = heavy ? 0.12 : 0.085;
  const master = ac.createGain();
  master.gain.value = (heavy ? 0.12 : 0.095) * SFX.vol;
  master.connect(ac.destination);

  const src = ac.createBufferSource();
  src.buffer = sfxNoiseBuf(ac, dur, heavy ? 9011 : 5527, 2.1);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(heavy ? 1800 : 2400, t0);
  lp.frequency.exponentialRampToValueAtTime(420, t0 + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.95, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(lp);
  lp.connect(g);
  g.connect(master);
  src.start(t0);
}

/** 特勤震撼彈悶爆聲（攻堅破門瞬間低頻衝擊波） */
export function sfxFlashbang(): void {
  const ac = sfxReady('fx', 800, 'flashbang');
  if (!ac) return;
  const t0 = ac.currentTime + 0.004;
  const master = ac.createGain();
  master.gain.value = 0.16 * SFX.vol;
  master.connect(ac.destination);

  const boom = ac.createOscillator();
  const bg = ac.createGain();
  boom.type = 'sine';
  boom.frequency.setValueAtTime(165, t0);
  boom.frequency.exponentialRampToValueAtTime(36, t0 + 0.24);
  bg.gain.setValueAtTime(0.0001, t0);
  bg.gain.linearRampToValueAtTime(1, t0 + 0.008);
  bg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.26);
  boom.connect(bg);
  bg.connect(master);
  boom.start(t0);
  boom.stop(t0 + 0.28);

  const blast = ac.createBufferSource();
  blast.buffer = sfxNoiseBuf(ac, 0.26, 8821, 1.5);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(2200, t0);
  lp.frequency.exponentialRampToValueAtTime(320, t0 + 0.25);
  const ng = ac.createGain();
  ng.gain.setValueAtTime(0.7, t0);
  ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.26);
  blast.connect(lp);
  lp.connect(ng);
  ng.connect(master);
  blast.start(t0);
}

/** 水線出水／佔水供水建立聲（短促水壓湧流掃頻） */
export function sfxWater(): void {
  const ac = sfxReady('fx', 4200, 'water');
  if (!ac) return;
  const t0 = ac.currentTime + 0.005;
  const master = ac.createGain();
  master.gain.value = 0.095 * SFX.vol;
  master.connect(ac.destination);

  const src = ac.createBufferSource();
  src.buffer = sfxNoiseBuf(ac, 0.26, 3141, 0.9);
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(520, t0);
  bp.frequency.exponentialRampToValueAtTime(1250, t0 + 0.22);
  bp.Q.value = 1.4;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(0.75, t0 + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.26);
  src.connect(bp);
  bp.connect(g);
  g.connect(master);
  src.start(t0);
}

/** 受困民眾安全救出確認音（溫暖俐落上行雙音） */
export function sfxRescue(): void {
  const ac = sfxReady('fx', 1400, 'rescue');
  if (!ac) return;
  sfxSeq(
    ac,
    [
      [0, 0.075, 587, 587, 'sine', 0.72],
      [0.08, 0.13, 880, 880, 'triangle', 0.78],
    ],
    0.095,
  );
}

/** 案件順利結案確認音（沉穩 CAD 三音和弦） */
export function sfxClear(): void {
  const ac = sfxReady('fx', 1800, 'clear');
  if (!ac) return;
  sfxSeq(
    ac,
    [
      [0, 0.07, 523, 523, 'sine', 0.65],
      [0.075, 0.075, 659, 659, 'sine', 0.72],
      [0.155, 0.14, 784, 784, 'triangle', 0.75],
    ],
    0.085,
  );
}

export function sfxSetMaster(on: boolean): void {
  SFX.on = !!on;
  sfxSave();
  const host = audioHost();
  if (typeof host.sirenSyncGain === 'function') host.sirenSyncGain();
  if (!SFX.on && typeof host.sirenStopAll === 'function') host.sirenStopAll();
}

export function sfxSetVol(v: number | string): void {
  SFX.vol = Math.max(0.1, Math.min(1, Number(v) || 0.7));
  sfxSave();
  const host = audioHost();
  if (typeof host.sirenSyncGain === 'function') host.sirenSyncGain();
}

export function sfxToggleChannel(ch: string): void {
  const host = audioHost();
  if (ch === 'siren') {
    if (typeof host.sirenToggle === 'function') host.sirenToggle();
    return;
  }
  if (ch === 'call' || ch === 'alert' || ch === 'radio' || ch === 'fx' || ch === 'chat') {
    SFX[ch] = !SFX[ch];
    sfxSave();
    if (ch === 'chat' && !SFX.chat) {
      if (chatFlushHook) chatFlushHook();
      else if (typeof host.chatFlush === 'function') host.chatFlush();
    }
  }
}

export function sfxSyncHeaderBtn(): void {
  const b = document.getElementById('btnSfx');
  if (!b) return;
  const host = audioHost();
  const anyOn =
    SFX.on && (SFX.call || SFX.alert || SFX.radio || SFX.fx || SFX.chat || Boolean(host.SIREN && host.SIREN.on));
  // 標籤包在 span 裡，手機頂欄只顯示圖示
  b.innerHTML = (anyOn ? '🔊' : '🔇') + '<span class="sfx-lbl"> ' + (anyOn ? '音效' : '靜音') + '</span>';
  b.classList.toggle('on', anyOn);
}

let sfxPopOpen = false;

export function getSfxPopOn(): boolean {
  return sfxPopOpen;
}

export function setSfxPopOn(v: boolean): void {
  sfxPopOpen = Boolean(v);
}

export function sfxPopHTML(): string {
  const host = audioHost();
  const sirOn = host.SIREN ? host.SIREN.on : true;
  const pct = Math.round(SFX.vol * 100);
  const row = (k: SfxToggleTarget, label: string, desc: string, on: boolean): string =>
    '<div class="sfxr"><div><b>' +
    label +
    '</b><div class="sub">' +
    desc +
    '</div></div><button data-sfxtog="' +
    k +
    '" class="' +
    (on ? 'on' : '') +
    '">' +
    (on ? '開啟' : '關閉') +
    '</button></div>';
  return (
    '<div class="sfxhd"><b>🔊 音效與警示設定</b><button data-sfxclose="1" aria-label="關閉">✕</button></div>' +
    '<div class="sfxr"><div><b>總開關</b><div class="sub">一鍵靜音所有指揮中心與戰術音效</div></div>' +
    '<button data-sfxmaster="1" class="' +
    (SFX.on ? 'on' : '') +
    '">' +
    (SFX.on ? '開啟' : '已靜音') +
    '</button></div>' +
    '<div class="sfxvol"><span>主音量</span><input id="sfxVol" type="range" min="10" max="100" step="5" value="' +
    pct +
    '"><b class="mono">' +
    pct +
    '%</b></div>' +
    '<div class="sfxlist">' +
    row('call', '119 進線提示音', '新案件進線時依火警／重大／一般案件提示', SFX.call) +
    row('alert', '緊急事件警報', 'MAYDAY、閃燃、爆燃、結構警告與衝突昇階', SFX.alert) +
    row('radio', '無線電／PASS 音效', '俐落數位拍馬音、交 PASSKEY 初始化聲與通聯節點', SFX.radio) +
    row(
      'chat',
      '背景無線電通聯',
      '戰術與指揮中心背景通話聲；MAYDAY／低氣壓／閃燃／負傷／交火等高危通聯自動加速升調並加重靜噪',
      SFX.chat,
    ) +
    row('fx', '現場動作與結案音效', '破門、SCBA 殘壓警報、水線供水、RTF 交火、獲救與結案', SFX.fx) +
    row(
      'siren',
      '警笛與分隊出勤鈴',
      '戰術與最放大地圖的車輛警笛（到場關閉），以及分隊準備出勤鈴（救護救助雙音／火警急促鈴）',
      sirOn,
    ) +
    '</div>' +
    '<div class="sfxtest"><button data-sfxtest="call">進線</button><button data-sfxtest="alert">警報</button><button data-sfxtest="ptt">拍馬音</button><button data-sfxtest="chat">通聯</button><button data-sfxtest="mayday">危急通聯</button><button data-sfxtest="st_fire">火警鈴</button><button data-sfxtest="st_ems">救護鈴</button><button data-sfxtest="passkey">PASS</button><button data-sfxtest="lowair">殘壓</button><button data-sfxtest="breach">破門</button><button data-sfxtest="clear">結案</button></div>'
  );
}

export function sfxPopRender(): void {
  const el = document.getElementById('sfxPop');
  if (!el) return;
  if (!sfxPopOpen) {
    el.classList.remove('open');
    return;
  }
  el.innerHTML = sfxPopHTML();
  el.classList.add('open');
}

export function sfxPopToggle(): void {
  sfxUnlock();
  sfxPopOpen = !sfxPopOpen;
  sfxPopRender();
}

export function sfxPopClose(): void {
  if (!sfxPopOpen) return;
  sfxPopOpen = false;
  const el = document.getElementById('sfxPop');
  if (el) el.classList.remove('open');
}
