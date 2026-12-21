// 槍械、震撼彈與狗叫聲（Web Audio 即時合成，不需音檔；只讀畫面狀態，不用模擬亂數）
// 槍聲依武器分型：手槍（員警／持槍嫌犯）單發清脆；衝鋒槍（霹靂小組 MP5）三發短連發、聲音較輕；
// 突擊步槍（維安特勤隊、步兵、陸戰隊、持步槍歹徒）帶超音速彈頭「啪」的爆裂聲與較長的回音；散彈槍一聲低沉巨響
import { SFX, sfxNoiseBuf, sfxReady } from './sfx';

export type SfxGunKind = 'pistol' | 'smg' | 'rifle' | 'shotgun';

function out(ac: AudioContext, g: number, pan?: number): AudioNode {
  const m = ac.createGain();
  m.gain.value = g * SFX.vol;
  m.connect(ac.destination);
  if (typeof pan !== 'number') return m;
  const p = ac.createStereoPanner();
  p.pan.value = Math.max(-0.9, Math.min(0.9, pan));
  p.connect(m);
  return p;
}
function burst(
  ac: AudioContext,
  dst: AudioNode,
  t: number,
  dur: number,
  seed: number,
  type: BiquadFilterType,
  f0: number,
  f1: number,
  gain: number,
): void {
  const s = ac.createBufferSource();
  s.buffer = sfxNoiseBuf(ac, dur, seed, 2);
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f);
  f.connect(g);
  g.connect(dst);
  s.start(t);
}
function kick(ac: AudioContext, dst: AudioNode, t: number, f0: number, dur: number, gain: number): void {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f0 * 0.3, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(dst);
  o.start(t);
  o.stop(t + dur + 0.02);
}
// 單發：seed 變化讓連發每一發略有不同
function oneShot(ac: AudioContext, dst: AudioNode, t: number, kind: SfxGunKind, seed: number): void {
  if (kind === 'pistol') {
    burst(ac, dst, t, 0.09, seed, 'lowpass', 2800, 480, 0.95);
    kick(ac, dst, t, 190, 0.07, 0.5);
    burst(ac, dst, t + 0.09, 0.22, seed + 1, 'lowpass', 900, 250, 0.16); // 建物回音
  } else if (kind === 'smg') {
    burst(ac, dst, t, 0.06, seed, 'bandpass', 2400, 900, 0.85);
    kick(ac, dst, t, 210, 0.05, 0.35);
  } else if (kind === 'rifle') {
    burst(ac, dst, t, 0.022, seed + 7, 'highpass', 3500, 2500, 0.9); // 超音速彈頭爆裂聲
    burst(ac, dst, t + 0.004, 0.16, seed, 'lowpass', 1700, 300, 1);
    kick(ac, dst, t, 120, 0.12, 0.75);
    burst(ac, dst, t + 0.14, 0.4, seed + 3, 'lowpass', 700, 180, 0.2);
  } else {
    burst(ac, dst, t, 0.26, seed, 'lowpass', 1300, 200, 1);
    kick(ac, dst, t, 85, 0.22, 0.95);
    burst(ac, dst, t + 0.2, 0.45, seed + 5, 'lowpass', 500, 150, 0.22);
  }
}
/** 開槍：kind 依武器分型；n 發（衝鋒槍預設三發點放、步槍兩發、其他一發）；pan 左右定位 */
export function sfxGun(kind?: SfxGunKind | string, n?: number, pan?: number): void {
  const k: SfxGunKind = kind === 'smg' || kind === 'rifle' || kind === 'shotgun' ? kind : 'pistol';
  const ac = sfxReady('fx', k === 'smg' ? 260 : 190, 'gun-' + k);
  if (!ac) return;
  const t0 = ac.currentTime + 0.003;
  const vol = { pistol: 0.1, smg: 0.085, rifle: 0.13, shotgun: 0.14 }[k];
  const dst = out(ac, vol, pan);
  const cnt = Math.max(1, Math.min(6, n || (k === 'smg' ? 3 : k === 'rifle' ? 2 : 1)));
  const gap = { pistol: 0.22, smg: 0.072, rifle: 0.11, shotgun: 0.6 }[k];
  const sd = (performance.now() | 0) % 997;
  for (let i = 0; i < cnt; i++) oneShot(ac, dst, t0 + i * gap, k, 5101 + sd * 7 + i * 31);
}
/** 震撼彈：極強的爆響＋爆風，之後是耳鳴般的高頻嗡聲慢慢退去 */
export function sfxFlashbang(): void {
  const ac = sfxReady('fx', 800, 'flashbang');
  if (!ac) return;
  const t0 = ac.currentTime + 0.004;
  const dst = out(ac, 0.17);
  burst(ac, dst, t0, 0.03, 8801, 'highpass', 3000, 2000, 1);
  burst(ac, dst, t0, 0.32, 8821, 'lowpass', 2600, 260, 0.9);
  kick(ac, dst, t0, 160, 0.28, 1);
  burst(ac, dst, t0 + 0.25, 0.6, 8833, 'lowpass', 600, 140, 0.25);
  // 耳鳴
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'sine';
  o.frequency.value = 4150;
  g.gain.setValueAtTime(0.0001, t0 + 0.05);
  g.gain.linearRampToValueAtTime(0.09, t0 + 0.2);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.4);
  o.connect(g);
  g.connect(dst);
  o.start(t0 + 0.05);
  o.stop(t0 + 2.45);
}

// 狗叫：鋸齒波聲帶＋兩個共振峰帶通，音高快速下滑；whine 為哀鳴（高音上下飄）
function bark(ac: AudioContext, dst: AudioNode, t: number, f0: number, dur: number, gain: number): void {
  const o = ac.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f0, t);
  o.frequency.linearRampToValueAtTime(f0 * 1.15, t + dur * 0.25);
  o.frequency.exponentialRampToValueAtTime(f0 * 0.7, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  for (const [fq, q, a] of [
    [f0 * 2.2, 3, 1],
    [f0 * 5, 4, 0.45],
  ] as const) {
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = fq;
    bp.Q.value = q;
    const bg = ac.createGain();
    bg.gain.value = a;
    o.connect(bp);
    bp.connect(bg);
    bg.connect(g);
  }
  g.connect(dst);
  o.start(t);
  o.stop(t + dur + 0.02);
  // 氣音
  burst(ac, dst, t, dur * 0.6, 6301 + (f0 | 0), 'bandpass', 1500, 900, gain * 0.35);
}
/**
 * 狗叫聲：bark=大狗連吠兩三聲、yap=小狗尖聲吠、whine=受困／受傷哀鳴、k9=搜救犬找到目標的吠叫
 */
export function sfxDog(kind?: string, pan?: number): void {
  const ac = sfxReady('fx', 900, 'dog');
  if (!ac) return;
  const t0 = ac.currentTime + 0.005;
  const dst = out(ac, 0.11, pan);
  const sd = (performance.now() | 0) % 13;
  if (kind === 'whine') {
    const o = ac.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(820, t0);
    o.frequency.linearRampToValueAtTime(1250, t0 + 0.28);
    o.frequency.linearRampToValueAtTime(980, t0 + 0.5);
    o.frequency.linearRampToValueAtTime(1150, t0 + 0.75);
    o.frequency.exponentialRampToValueAtTime(700, t0 + 1.05);
    const v = ac.createOscillator();
    v.frequency.value = 7;
    const vg = ac.createGain();
    vg.gain.value = 25;
    v.connect(vg);
    vg.connect(o.frequency);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.45, t0 + 0.08);
    g.gain.setValueAtTime(0.45, t0 + 0.85);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.08);
    o.connect(g);
    g.connect(dst);
    o.start(t0);
    v.start(t0);
    o.stop(t0 + 1.1);
    v.stop(t0 + 1.1);
    return;
  }
  const big = kind !== 'yap';
  const n = kind === 'k9' ? 3 : 2 + (sd % 2);
  const f0 = big ? 300 + sd * 6 : 620 + sd * 10;
  const gap = big ? 0.26 : 0.17;
  for (let i = 0; i < n; i++)
    bark(ac, dst, t0 + i * gap + (i === n - 1 ? 0.04 : 0), f0 * (1 - i * 0.03), big ? 0.17 : 0.1, 0.9);
}

/** 貓叫：「喵～」鼻音共振的上滑再下滑；purr=低沉呼嚕聲 */
export function sfxCat(kind?: string, pan?: number): void {
  const ac = sfxReady('fx', 1200, 'cat');
  if (!ac) return;
  const t0 = ac.currentTime + 0.005;
  const dst = out(ac, 0.07, pan);
  if (kind === 'purr') {
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 26;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 300;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.8, t0 + 0.3);
    g.gain.setValueAtTime(0.8, t0 + 1.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2);
    const am = ac.createOscillator();
    am.frequency.value = 1.1;
    const ag = ac.createGain();
    ag.gain.value = 0.35;
    am.connect(ag);
    ag.connect(g.gain);
    o.connect(lp);
    lp.connect(g);
    g.connect(dst);
    o.start(t0);
    am.start(t0);
    o.stop(t0 + 2.05);
    am.stop(t0 + 2.05);
    return;
  }
  const o = ac.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(520, t0);
  o.frequency.linearRampToValueAtTime(760, t0 + 0.22);
  o.frequency.exponentialRampToValueAtTime(430, t0 + 0.62);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(0.7, t0 + 0.06);
  g.gain.setValueAtTime(0.7, t0 + 0.4);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.64);
  // 「咪」→「啊」→「嗚」：第一共振峰由低往高再往低
  const f1 = ac.createBiquadFilter();
  f1.type = 'bandpass';
  f1.Q.value = 4;
  f1.frequency.setValueAtTime(900, t0);
  f1.frequency.linearRampToValueAtTime(1600, t0 + 0.25);
  f1.frequency.linearRampToValueAtTime(800, t0 + 0.6);
  const f2 = ac.createBiquadFilter();
  f2.type = 'bandpass';
  f2.Q.value = 6;
  f2.frequency.value = 2900;
  const g2 = ac.createGain();
  g2.gain.value = 0.4;
  o.connect(f1);
  o.connect(f2);
  f2.connect(g2);
  f1.connect(g);
  g2.connect(g);
  g.connect(dst);
  o.start(t0);
  o.stop(t0 + 0.66);
}
