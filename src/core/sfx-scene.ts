// 戰術火場音效（Web Audio 即時合成，不需音檔）：
// 1) 單發：窗戶受熱爆裂、人員破窗、破門（鐵撬／斧頭反覆敲擊＋木框裂開）、鐵捲門切割
//    閃燃（火焰一口氣捲滿整間的「呼——轟」）、爆燃（悶聲巨響）、車輛發動、救護車後門開關
// 2) 持續環境音見 sfx-amb.ts
// 只讀畫面狀態，不使用模擬亂數（rng），不影響模擬結果
import { SFX, sfxNoiseBuf, sfxReady } from './sfx';

function master(ac: AudioContext, g: number): GainNode {
  const m = ac.createGain();
  m.gain.value = g * SFX.vol;
  m.connect(ac.destination);
  return m;
}
// 濾波後的噪音短擊
export function noiseHit(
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
export function shatter(ac: AudioContext, out: AudioNode, t: number, seed: number, big: number): void {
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

/** 閃燃：空氣被吸入的「呼——」上升氣流聲，接整個空間同時著火的轟鳴（約 1.8 秒） */
export function sfxFlashover(): void {
  const ac = sfxReady('fx', 1500, 'flashover');
  if (!ac) return;
  const t0 = ac.currentTime + 0.005;
  const m = master(ac, 0.17);
  const s = ac.createBufferSource();
  s.buffer = sfxNoiseBuf(ac, 1.9, 6661, 0);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(220, t0);
  lp.frequency.exponentialRampToValueAtTime(2400, t0 + 0.55);
  lp.frequency.exponentialRampToValueAtTime(380, t0 + 1.85);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(1, t0 + 0.55);
  g.gain.setValueAtTime(1, t0 + 0.8);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.85);
  s.connect(lp);
  lp.connect(g);
  g.connect(m);
  s.start(t0);
  thump(ac, m, t0 + 0.5, 70, 0.8);
}
/** 爆燃（Backdraft）：瞬間的悶聲巨響＋爆風，比閃燃短而猛 */
export function sfxBackdraft(): void {
  const ac = sfxReady('fx', 1500, 'backdraft');
  if (!ac) return;
  const t0 = ac.currentTime + 0.005;
  const m = master(ac, 0.22);
  const o = ac.createOscillator();
  const og = ac.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(95, t0);
  o.frequency.exponentialRampToValueAtTime(28, t0 + 0.6);
  og.gain.setValueAtTime(0.0001, t0);
  og.gain.linearRampToValueAtTime(1, t0 + 0.008);
  og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.7);
  o.connect(og);
  og.connect(m);
  o.start(t0);
  o.stop(t0 + 0.75);
  noiseHit(ac, m, t0, 1.1, 9091, 'lowpass', 900, 0.7, 0.9, 1.6);
  noiseHit(ac, m, t0, 0.12, 9113, 'bandpass', 2400, 0.8, 0.5, 2);
  shatter(ac, m, t0 + 0.05, 3301, 0.7);
}
/** 柴油車發動：起動馬達「嘰嘰嘰」三下後點火，引擎一陣拉轉再回怠速；pan 為左右定位 */
export function sfxEngineStart(pan?: number): void {
  const ac = sfxReady('fx', 900, 'engStart');
  if (!ac) return;
  const t0 = ac.currentTime + 0.005;
  const m = master(ac, 0.12);
  let out: AudioNode = m;
  if (typeof pan === 'number') {
    const p = ac.createStereoPanner();
    p.pan.value = Math.max(-0.9, Math.min(0.9, pan));
    p.connect(m);
    out = p;
  }
  // 起動馬達
  const st = ac.createOscillator();
  st.type = 'sawtooth';
  st.frequency.value = 95;
  const sa = ac.createOscillator();
  sa.type = 'square';
  sa.frequency.value = 7.5;
  const sg = ac.createGain();
  sg.gain.value = 0;
  const sag = ac.createGain();
  sag.gain.value = 0.25;
  sa.connect(sag);
  sag.connect(sg.gain);
  const slp = ac.createBiquadFilter();
  slp.type = 'lowpass';
  slp.frequency.value = 900;
  st.connect(slp);
  slp.connect(sg);
  sg.connect(out);
  st.start(t0);
  sa.start(t0);
  st.stop(t0 + 0.5);
  sa.stop(t0 + 0.5);
  // 點火拉轉：轉速 25→70→32 Hz
  const t1 = t0 + 0.45;
  const e = ac.createOscillator();
  e.type = 'sawtooth';
  e.frequency.setValueAtTime(18, t1);
  e.frequency.exponentialRampToValueAtTime(70, t1 + 0.35);
  e.frequency.exponentialRampToValueAtTime(30, t1 + 1.4);
  const elp = ac.createBiquadFilter();
  elp.type = 'lowpass';
  elp.frequency.setValueAtTime(300, t1);
  elp.frequency.linearRampToValueAtTime(900, t1 + 0.35);
  elp.frequency.linearRampToValueAtTime(380, t1 + 1.4);
  const eg = ac.createGain();
  eg.gain.setValueAtTime(0.0001, t1);
  eg.gain.linearRampToValueAtTime(0.75, t1 + 0.08);
  eg.gain.setValueAtTime(0.75, t1 + 0.5);
  eg.gain.exponentialRampToValueAtTime(0.0001, t1 + 1.6);
  e.connect(elp);
  elp.connect(eg);
  eg.connect(out);
  e.start(t1);
  e.stop(t1 + 1.65);
  noiseHit(ac, out, t1, 0.25, 4111, 'lowpass', 500, 0.7, 0.7, 1.5);
}
/** 救護車後門：open=開門（門鎖喀一聲＋鉸鍊吱聲），否則關門（砰一聲＋門鎖扣上） */
export function sfxAmbDoor(open?: boolean): void {
  const ac = sfxReady('fx', 500, open ? 'ambOpen' : 'ambClose');
  if (!ac) return;
  const t0 = ac.currentTime + 0.005;
  const m = master(ac, 0.12);
  if (open) {
    noiseHit(ac, m, t0, 0.03, 2221, 'bandpass', 3000, 2, 0.8, 2);
    clank(ac, m, t0 + 0.02, 1500, 0.15);
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(520, t0 + 0.08);
    o.frequency.linearRampToValueAtTime(760, t0 + 0.42);
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    bp.Q.value = 4;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0 + 0.08);
    g.gain.linearRampToValueAtTime(0.3, t0 + 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.45);
    o.connect(bp);
    bp.connect(g);
    g.connect(m);
    o.start(t0 + 0.08);
    o.stop(t0 + 0.47);
  } else {
    thump(ac, m, t0, 110, 0.95);
    noiseHit(ac, m, t0, 0.14, 2237, 'lowpass', 1100, 0.7, 0.8, 2);
    clank(ac, m, t0 + 0.05, 1250, 0.25);
    noiseHit(ac, m, t0 + 0.05, 0.03, 2251, 'bandpass', 3400, 2, 0.6, 2);
  }
}

/** 開門（推開室內門）：門把喀一聲＋鉸鍊短促吱聲 */
export function sfxDoorOpen(): void {
  const ac = sfxReady('fx', 700, 'doorOpen');
  if (!ac) return;
  const t0 = ac.currentTime + 0.005;
  const m = master(ac, 0.09);
  noiseHit(ac, m, t0, 0.025, 1811, 'bandpass', 2600, 2, 0.8, 2);
  clank(ac, m, t0 + 0.01, 1900, 0.12);
  const o = ac.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(420, t0 + 0.06);
  o.frequency.linearRampToValueAtTime(610, t0 + 0.3);
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1100;
  bp.Q.value = 5;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0 + 0.06);
  g.gain.linearRampToValueAtTime(0.22, t0 + 0.12);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.32);
  o.connect(bp);
  bp.connect(g);
  g.connect(m);
  o.start(t0 + 0.06);
  o.stop(t0 + 0.34);
}
/** 門控脈衝一輪：開門 → 短促「噗」射水冷卻煙層（水碰到熱煙的嘶聲）→ 關門悶響；openSec 為開門秒數 */
export function sfxDoorPulse(openSec?: number): void {
  const ac = sfxReady('fx', 600, 'dpulse');
  if (!ac) return;
  const t0 = ac.currentTime + 0.005;
  const T = Math.max(0.25, Math.min(0.8, openSec || 0.3));
  const m = master(ac, 0.11);
  noiseHit(ac, m, t0, 0.025, 1907, 'bandpass', 2400, 2, 0.6, 2);
  // 短促射水
  const w = ac.createBufferSource();
  w.buffer = sfxNoiseBuf(ac, T, 3163, 0.3);
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1500;
  bp.Q.value = 0.9;
  const wg = ac.createGain();
  wg.gain.setValueAtTime(0.0001, t0 + 0.04);
  wg.gain.linearRampToValueAtTime(0.8, t0 + 0.08);
  wg.gain.exponentialRampToValueAtTime(0.0001, t0 + T);
  w.connect(bp);
  bp.connect(wg);
  wg.connect(m);
  w.start(t0 + 0.04);
  // 水霧碰熱煙的蒸汽嘶聲
  noiseHit(ac, m, t0 + T * 0.5, 0.5, 3181, 'highpass', 4200, 0.7, 0.35, 1.2);
  // 關門
  thump(ac, m, t0 + T + 0.02, 120, 0.55);
}
/**
 * 接消防栓：kind='u' 地下式（掀開鐵蓋的刮擦與落地鏗鏘、旋上立管的棘輪聲）、
 * 'a' 地上式（扳手敲開栓蓋、轉開閥門），最後接頭扣上與水灌進水帶的湧水聲；'d' 架設吸水管（接頭＋吸水泵浦啟動）
 */
export function sfxHydrant(kind?: string): void {
  const ac = sfxReady('fx', 1500, 'hydrant');
  if (!ac) return;
  const t0 = ac.currentTime + 0.005;
  const m = master(ac, 0.12);
  let t = t0;
  if (kind === 'u') {
    // 鐵蓋刮擦
    const sc = ac.createBufferSource();
    sc.buffer = sfxNoiseBuf(ac, 0.45, 2083, 0.3);
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1700;
    f.Q.value = 6;
    const g = ac.createGain();
    g.gain.value = 0.55;
    sc.connect(f);
    f.connect(g);
    g.connect(m);
    sc.start(t);
    clank(ac, m, t + 0.48, 380, 0.6);
    thump(ac, m, t + 0.48, 140, 0.5);
    t += 0.75;
    // 立管旋上：棘輪喀喀
    for (let i = 0; i < 6; i++) noiseHit(ac, m, t + i * 0.09, 0.02, 2111 + i, 'bandpass', 3200, 3, 0.45, 2);
    t += 0.6;
  } else if (kind === 'd') {
    clank(ac, m, t, 640, 0.4);
    t += 0.2;
  } else {
    for (let i = 0; i < 2; i++) clank(ac, m, t + i * 0.22, 900 - i * 40, 0.45);
    t += 0.5;
    // 轉開閥門的金屬摩擦
    noiseHit(ac, m, t, 0.35, 2141, 'bandpass', 900, 5, 0.4, 0.5);
    t += 0.35;
  }
  // 接頭扣上
  clank(ac, m, t, 1250, 0.35);
  noiseHit(ac, m, t, 0.02, 2161, 'bandpass', 3600, 2, 0.6, 2);
  // 水灌進水帶的湧水聲
  const w = ac.createBufferSource();
  w.buffer = sfxNoiseBuf(ac, 1.2, 2179, 0.6);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(300, t + 0.1);
  lp.frequency.linearRampToValueAtTime(1100, t + 0.6);
  const wg = ac.createGain();
  wg.gain.setValueAtTime(0.0001, t + 0.1);
  wg.gain.linearRampToValueAtTime(0.7, t + 0.35);
  wg.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
  w.connect(lp);
  lp.connect(wg);
  wg.connect(m);
  w.start(t + 0.1);
}
