// 戰術火場音效（Web Audio 即時合成，不需音檔）：
// 1) 單發：窗戶受熱爆裂、人員破窗、破門（鐵撬／斧頭反覆敲擊＋木框裂開）、鐵捲門切割
// 2) 持續環境音：火焰燃燒（低頻轟鳴＋隨機劈啪）與出水（水柱嘶嘶聲），音量隨火勢與出水線數平滑變化
// 只讀畫面狀態，不使用模擬亂數（rng），不影響模擬結果
import { SFX, sfxCtx, sfxNoiseBuf, sfxReady } from './sfx';

function master(ac: AudioContext, g: number): GainNode {
  const m = ac.createGain();
  m.gain.value = g * SFX.vol;
  m.connect(ac.destination);
  return m;
}
// 濾波後的噪音短擊
function noiseHit(
  ac: AudioContext,
  out: AudioNode,
  t: number,
  dur: number,
  seed: number,
  type: BiquadFilterType,
  freq: number,
  q: number,
  gain: number,
  pow?: number,
): void {
  const s = ac.createBufferSource();
  s.buffer = sfxNoiseBuf(ac, dur, seed, pow || 1.6);
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ac.createGain();
  g.gain.value = gain;
  s.connect(f);
  f.connect(g);
  g.connect(out);
  s.start(t);
}
// 金屬敲擊（鐵撬、斧背）：兩個不諧和泛音快速衰減
function clank(ac: AudioContext, out: AudioNode, t: number, f0: number, gain: number): void {
  for (const [r, a] of [
    [1, 1],
    [2.76, 0.55],
    [5.4, 0.3],
  ] as const) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = 'sine';
    o.frequency.value = f0 * r;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain * a, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22 / r + 0.05);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + 0.3);
  }
}
// 低頻撞擊（門板受力）
function thump(ac: AudioContext, out: AudioNode, t: number, f0: number, gain: number): void {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f0 * 0.35, t + 0.12);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + 0.16);
}
// 玻璃碎裂：高頻破裂聲＋數十片碎玻璃落地的叮噹聲
function shatter(ac: AudioContext, out: AudioNode, t: number, seed: number, big: number): void {
  noiseHit(ac, out, t, 0.18 + 0.12 * big, seed, 'highpass', 2600, 0.7, 0.9, 2.2);
  noiseHit(ac, out, t, 0.08, seed + 5, 'bandpass', 5200, 2.5, 0.6, 1.4);
  let sd = seed;
  const n = 9 + Math.round(big * 10);
  for (let i = 0; i < n; i++) {
    sd = (sd * 1664525 + 1013904223) >>> 0;
    const u = sd / 0xffffffff;
    const tt = t + 0.04 + Math.pow(u, 1.6) * (0.55 + big * 0.35);
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = 'sine';
    o.frequency.value = 3200 + ((sd >>> 8) % 4200);
    const a = 0.09 * (1 - u * 0.7);
    g.gain.setValueAtTime(0.0001, tt);
    g.gain.linearRampToValueAtTime(a, tt + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.05 + u * 0.05);
    o.connect(g);
    g.connect(out);
    o.start(tt);
    o.stop(tt + 0.12);
  }
}

/** 窗戶受熱爆裂（火場自己燒破）：悶響的「砰」再接大片玻璃碎落 */
export function sfxGlassBurst(): void {
  const ac = sfxReady('fx', 700, 'glassB');
  if (!ac) return;
  const t0 = ac.currentTime + 0.005;
  const m = master(ac, 0.15);
  thump(ac, m, t0, 90, 0.7);
  noiseHit(ac, m, t0, 0.35, 911, 'lowpass', 700, 0.7, 0.55, 1.2);
  shatter(ac, m, t0 + 0.02, 4049 + ((performance.now() | 0) % 97), 1);
}
/** 人員破窗：鐵撬一擊（金屬敲擊）後玻璃碎裂 */
export function sfxForceWin(): void {
  const ac = sfxReady('fx', 600, 'forceW');
  if (!ac) return;
  const t0 = ac.currentTime + 0.005;
  const m = master(ac, 0.13);
  clank(ac, m, t0, 820, 0.5);
  thump(ac, m, t0, 160, 0.35);
  shatter(ac, m, t0 + 0.03, 2203 + ((performance.now() | 0) % 89), 0.55);
}
/** 開窗排煙（可推開的窗）：窗框滑動的短促摩擦聲 */
export function sfxOpenWin(): void {
  const ac = sfxReady('fx', 600, 'openW');
  if (!ac) return;
  const t0 = ac.currentTime + 0.005;
  const m = master(ac, 0.09);
  const s = ac.createBufferSource();
  s.buffer = sfxNoiseBuf(ac, 0.32, 5501, 0.4);
  const f = ac.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(900, t0);
  f.frequency.linearRampToValueAtTime(1500, t0 + 0.3);
  f.Q.value = 3;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(0.7, t0 + 0.04);
  g.gain.setValueAtTime(0.7, t0 + 0.26);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.32);
  s.connect(f);
  f.connect(g);
  g.connect(m);
  s.start(t0);
  thump(ac, m, t0 + 0.3, 220, 0.3);
}
/** 破門：鐵撬插入門縫連撬三下（金屬鏗鏘＋門板悶撞），最後門框木材裂開；panel=破開門板（斧頭）較重 */
export function sfxForceDoor(panel?: boolean): void {
  const ac = sfxReady('fx', 900, 'forceD');
  if (!ac) return;
  const t0 = ac.currentTime + 0.005;
  const m = master(ac, 0.14);
  const gap = panel ? 0.24 : 0.19;
  for (let i = 0; i < 3; i++) {
    const t = t0 + i * gap;
    clank(ac, m, t, panel ? 560 : 700 + i * 25, 0.45);
    thump(ac, m, t, panel ? 120 : 150, panel ? 0.75 : 0.5);
  }
  // 門框／門板裂開
  const tc = t0 + 3 * gap;
  noiseHit(ac, m, tc, 0.22, 7333, 'bandpass', panel ? 900 : 1300, 0.9, 0.85, 2.4);
  noiseHit(ac, m, tc + 0.05, 0.12, 7351, 'bandpass', 2200, 1.4, 0.4, 2);
  thump(ac, m, tc, 95, 0.8);
}
/** 鐵捲門／鐵門切割：破壞器材（圓盤切割機）高頻尖嘯約 1.4 秒 */
export function sfxCutSaw(): void {
  const ac = sfxReady('fx', 1800, 'saw');
  if (!ac) return;
  const t0 = ac.currentTime + 0.005;
  const m = master(ac, 0.08);
  const o = ac.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(1500, t0);
  o.frequency.linearRampToValueAtTime(2300, t0 + 0.25);
  o.frequency.setValueAtTime(2300, t0 + 1.2);
  o.frequency.linearRampToValueAtTime(1200, t0 + 1.45);
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 2600;
  bp.Q.value = 1.3;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(0.35, t0 + 0.12);
  g.gain.setValueAtTime(0.35, t0 + 1.2);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.45);
  o.connect(bp);
  bp.connect(g);
  g.connect(m);
  o.start(t0);
  o.stop(t0 + 1.5);
  noiseHit(ac, g, t0, 1.45, 6113, 'highpass', 4000, 0.7, 0.5, 0.2);
}

// ── 持續環境音 ──
interface AmbVoice {
  src: AudioScheduledSourceNode[];
  g: GainNode;
}
const AMB: { fire: AmbVoice | null; water: AmbVoice | null; master: GainNode | null } = {
  fire: null,
  water: null,
  master: null,
};
// 劈啪聲：稀疏、大小不一的短脈衝（木材爆裂）
function crackleBuf(ac: AudioContext, dur: number, seed: number): AudioBuffer {
  const sr = ac.sampleRate || 44100;
  const len = Math.floor(sr * dur);
  const buf = ac.createBuffer(1, len, sr);
  const ch = buf.getChannelData(0);
  let sd = seed;
  const rnd = (): number => (sd = (sd * 1664525 + 1013904223) >>> 0) / 0xffffffff;
  let i = 0;
  while (i < len) {
    i += Math.floor(sr * (0.008 + Math.pow(rnd(), 2.2) * 0.16));
    const a = 0.25 + Math.pow(rnd(), 3) * 0.75;
    const n = Math.floor(sr * (0.002 + rnd() * 0.012));
    for (let k = 0; k < n && i + k < len; k++) ch[i + k] += (rnd() * 2 - 1) * a * Math.pow(1 - k / n, 2);
  }
  return buf;
}
function loopNoise(ac: AudioContext, buf: AudioBuffer): AudioBufferSourceNode {
  const s = ac.createBufferSource();
  s.buffer = buf;
  s.loop = true;
  return s;
}
function ambMaster(ac: AudioContext): GainNode {
  if (!AMB.master) {
    AMB.master = ac.createGain();
    AMB.master.connect(ac.destination);
  }
  AMB.master.gain.setTargetAtTime(SFX.vol, ac.currentTime, 0.1);
  return AMB.master;
}
function makeFire(ac: AudioContext): AmbVoice {
  const g = ac.createGain();
  g.gain.value = 0;
  g.connect(ambMaster(ac));
  // 低頻轟鳴
  const roar = loopNoise(ac, sfxNoiseBuf(ac, 2.3, 8081, 0));
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 320;
  lp.Q.value = 0.6;
  const rg = ac.createGain();
  rg.gain.value = 0.7;
  // 火焰呼吸般的起伏
  const lfo = ac.createOscillator();
  const lg = ac.createGain();
  lfo.frequency.value = 0.37;
  lg.gain.value = 0.25;
  lfo.connect(lg);
  lg.connect(rg.gain);
  roar.connect(lp);
  lp.connect(rg);
  rg.connect(g);
  // 劈啪聲（兩段不同長度的迴圈錯開，避免聽出規律）
  const srcs: AudioScheduledSourceNode[] = [roar];
  for (const [d, sd, f] of [
    [3.1, 1201, 1800],
    [4.7, 3307, 3200],
  ] as const) {
    const c = loopNoise(ac, crackleBuf(ac, d, sd));
    const hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = f;
    const cg = ac.createGain();
    cg.gain.value = 0.55;
    c.connect(hp);
    hp.connect(cg);
    cg.connect(g);
    srcs.push(c);
  }
  srcs.push(lfo);
  for (const s of srcs) s.start();
  return { src: srcs, g };
}
function makeWater(ac: AudioContext): AmbVoice {
  const g = ac.createGain();
  g.gain.value = 0;
  g.connect(ambMaster(ac));
  const s = loopNoise(ac, sfxNoiseBuf(ac, 1.9, 4441, 0));
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1100;
  bp.Q.value = 0.55;
  const hs = loopNoise(ac, sfxNoiseBuf(ac, 1.3, 919, 0));
  const hp = ac.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 5200;
  const hg = ac.createGain();
  hg.gain.value = 0.35;
  s.connect(bp);
  bp.connect(g);
  hs.connect(hp);
  hp.connect(hg);
  hg.connect(g);
  s.start();
  hs.start();
  return { src: [s, hs], g };
}
function ambKill(k: 'fire' | 'water'): void {
  const v = AMB[k];
  const ac = sfxCtx();
  AMB[k] = null;
  if (!v || !ac) return;
  v.g.gain.setTargetAtTime(0, ac.currentTime, 0.25);
  const t = ac.currentTime + 1.5;
  for (const s of v.src) {
    try {
      s.stop(t);
    } catch {
      /* 已停止 */
    }
  }
}
/** 停止所有火場環境音 */
export function sfxAmbStop(): void {
  ambKill('fire');
  ambKill('water');
}
/**
 * 每畫格呼叫：fire 為火勢強度 0～1（0 = 無火）、water 為出水強度 0～1（0 = 未出水）；
 * 兩者皆 0 或音效關閉時淡出並釋放聲部
 */
export function sfxAmbTick(fire: number, water: number): void {
  const ok = SFX.on && SFX.unlocked && SFX.fx;
  const ac = ok ? sfxCtx() : null;
  if (!ac || ac.state === 'suspended') {
    sfxAmbStop();
    return;
  }
  const lv: ['fire' | 'water', number, number, (a: AudioContext) => AmbVoice][] = [
    ['fire', fire, 0.16, makeFire],
    ['water', water, 0.1, makeWater],
  ];
  for (const [k, x, peak, mk] of lv) {
    if (!(x > 0.01)) {
      if (AMB[k]) ambKill(k);
      continue;
    }
    if (!AMB[k]) AMB[k] = mk(ac);
    (AMB[k] as AmbVoice).g.gain.setTargetAtTime(peak * Math.min(1, x), ac.currentTime, 0.4);
  }
  if (AMB.master) AMB.master.gain.setTargetAtTime(SFX.vol, ac.currentTime, 0.1);
}
