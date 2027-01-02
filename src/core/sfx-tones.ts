// 器材與節點音效：救命器、無線電拍馬、殘壓警報、破門、出水、救出、結案
import { SFX, sfxNoiseBuf, sfxReady, sfxSeq } from './sfx';

interface PasskeySegment {
  start: number;
  dur: number;
  f0: number;
  f1: number;
  atk: number;
  /** 持平到全長的幾成才開始衰減 */
  hold: number;
}

/** 救命器「咕（0.52 秒）－啾（0.26 秒）－啾（0.28 秒）」聲學規格，整體約 1.1 秒（比實機快，遊戲裡聽起來較俐落） */
export const SFX_PASSKEY_SPEC = {
  bloop: { start: 0.0, dur: 0.52, f0: 350, f1: 650, atk: 0.018, hold: 0.9 } as PasskeySegment,
  gap1: 0.03,
  chirp1: { start: 0.55, dur: 0.26, f0: 1620, f1: 1920, atk: 0.008, hold: 0.72 } as PasskeySegment,
  gap2: 0.03,
  chirp2: { start: 0.84, dur: 0.28, f0: 1760, f1: 2100, atk: 0.008, hold: 0.72 } as PasskeySegment,
  totalDur: 1.12,
};

/** 交 PASSKEY／SCBA 救命器開機自檢初始化聲（「咕－啾－啾」，共約 1.1 秒） */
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
    t1: { start: 0.0, atk: 0.002, decay: 0.05, f0: 1480, f1: 1620 } as PttToneSeg,
    gap: 0.01,
    t2: { start: 0.03, atk: 0.002, decay: 0.058, f0: 1740, f1: 1810 } as PttToneSeg,
    totalDur: 0.09,
  },
  disp: {
    t1: { start: 0.0, atk: 0.002, decay: 0.046, f0: 1380, f1: 1460 } as PttToneSeg,
    gap: 0.012,
    t2: { start: 0.04, atk: 0.002, decay: 0.064, f0: 1720, f1: 1850 } as PttToneSeg,
    totalDur: 0.106,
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

/** 特勤震撼彈悶爆聲（攻堅破門瞬間低頻衝擊波） */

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

/** 成就解鎖：比結案音長一點的上行琶音，最後一個音留長 */
export function sfxAch(): void {
  const ac = sfxReady('fx', 1500, 'ach');
  if (!ac) return;
  sfxSeq(
    ac,
    [
      [0, 0.09, 523, 523, 'triangle', 0.55],
      [0.09, 0.09, 659, 659, 'triangle', 0.6],
      [0.18, 0.09, 784, 784, 'triangle', 0.65],
      [0.27, 0.5, 1047, 1047, 'sine', 0.8],
      [0.27, 0.5, 1319, 1319, 'sine', 0.35],
    ],
    0.085,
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
