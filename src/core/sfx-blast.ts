// 爆炸與倒塌的音效（Web Audio 即時合成，不需音檔）；爆炸後環境音悶住幾秒並帶輕微耳鳴
// far：發生在別的樓層，只聽得到悶響
import { ambDuck } from './sfx-amb-core';
import { SFX, sfxReady } from './sfx';
import { noiseHit, shatter } from './sfx-scene';

function out(ac: AudioContext, g: number, far?: boolean): GainNode {
  const m = ac.createGain();
  m.gain.value = g * SFX.vol * (far ? 0.5 : 1);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = far ? 260 : 16000;
  m.connect(lp);
  lp.connect(ac.destination);
  return m;
}
/** 往下滑的低頻重擊 */
function boom(ac: AudioContext, m: AudioNode, t: number, f0: number, f1: number, dur: number, gain: number): void {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.8);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(m);
  o.start(t);
  o.stop(t + dur + 0.05);
}
/** 碎塊陸續落地：由密到疏 */
function rubble(ac: AudioContext, m: AudioNode, t: number, span: number, n: number, seed: number): void {
  let sd = seed;
  for (let i = 0; i < n; i++) {
    sd = (sd * 1664525 + 1013904223) >>> 0;
    const u = sd / 0xffffffff;
    const tt = t + Math.pow(u, 1.7) * span;
    noiseHit(
      ac,
      m,
      tt,
      0.05 + 0.12 * (1 - u),
      7001 + i,
      'bandpass',
      260 + ((sd >>> 9) % 1500),
      1.6,
      0.75 * (1 - u * 0.7),
      2,
    );
  }
}
/** 爆炸：爆裂的一擊、低沉轟鳴、回聲與碎片落地 @param big 規模（瓦斯桶約 1，BLEVE 約 1.7） */
export function sfxBlast(big = 1, far?: boolean): void {
  const ac = sfxReady('fx', 700, 'blast');
  if (!ac) return;
  const t = ac.currentTime + 0.005;
  const m = out(ac, 0.2 + 0.03 * big, far);
  const d = 0.8 + 0.7 * big;
  noiseHit(ac, m, t, 0.09, 4201, 'highpass', 1200, 0.7, 0.85, 2.4);
  boom(ac, m, t, 120, 24, d, 1);
  noiseHit(ac, m, t, d + 0.9, 4219, 'lowpass', 620, 0.7, 1.6, 1);
  noiseHit(ac, m, t + 0.32, 1.1, 4231, 'lowpass', 300, 0.7, 0.7, 1);
  if (far) return;
  shatter(ac, m, t + 0.12, 4243, 0.6);
  rubble(ac, m, t + 0.35, 1.7, Math.round(10 + 6 * big), 4253);
  ambDuck(ac, 1.6 + big);
  // 耳鳴：很小聲，三秒內淡出
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'sine';
  o.frequency.value = 5200;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.045, t + 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 3);
  o.connect(g);
  g.connect(m);
  o.start(t);
  o.stop(t + 3.05);
}
/** 倒塌：結構先斷裂，接著整片砸落的轟隆聲，最後零星碎塊 @param big 規模（局部崩落約 0.7，樓板坍塌約 1.6） */
export function sfxCollapse(big = 1, far?: boolean): void {
  const ac = sfxReady('fx', 900, 'collapse');
  if (!ac) return;
  const t = ac.currentTime + 0.005;
  const m = out(ac, 0.2, far);
  const hit = 0.25 + 0.2 * big;
  for (let i = 0; i < 3; i++)
    noiseHit(ac, m, t + i * hit * 0.3, 0.07, 5101 + i, 'bandpass', 1500 - i * 350, 2.2, 0.8, 2.2);
  boom(ac, m, t + hit, 78, 26, 0.7 + 0.5 * big, 1);
  noiseHit(ac, m, t + hit, 1.1 + 1.1 * big, 5119, 'lowpass', 420, 0.7, 1.2, 1.1);
  boom(ac, m, t + hit + 0.4 * big, 60, 24, 0.7, 0.7);
  if (far) return;
  noiseHit(ac, m, t + hit, 0.8 + 1.4 * big, 5147, 'bandpass', 1300, 0.6, 0.32, 1.2);
  rubble(ac, m, t + hit + 0.15, 1.2 + 1.3 * big, Math.round(12 + 10 * big), 5153);
}
/** 地震：低沉的隆隆聲由小變大再退去，門窗與物品跟著震動 @param big 規模（餘震約 0.8，主震約 1.4） */
export function sfxQuake(big = 1): void {
  const ac = sfxReady('fx', 3000, 'quake');
  if (!ac) return;
  const t = ac.currentTime + 0.005;
  const m = out(ac, 0.13 + 0.05 * big);
  const d = 2.4 + 2 * big;
  for (let i = 0; i < 5; i++) {
    const at = t + (d * i) / 6;
    const k = Math.sin((Math.PI * (i + 1)) / 6);
    boom(ac, m, at, 46 + 8 * (i % 2), 26, d / 3, 0.75 * k);
    noiseHit(ac, m, at, d / 3, 8101 + i, 'lowpass', 190, 0.7, 1.1 * k, 1);
  }
  // 門窗、櫥櫃喀啦作響
  for (let i = 0; i < 26; i++) {
    const u = (i + 0.5 * (i % 3)) / 27;
    const f = 1700 + ((i * 577) % 1900);
    noiseHit(ac, m, t + 0.25 + u * (d - 0.6), 0.035, 8201 + i, 'bandpass', f, 5, 0.5 * Math.sin(Math.PI * u), 2);
  }
}
/** 撤離信號：消防車氣笛長鳴，連續三次 */
export function sfxEvacHorn(): void {
  const ac = sfxReady('fx', 5000, 'evacHorn');
  if (!ac) return;
  const t = ac.currentTime + 0.005;
  const m = out(ac, 0.1);
  for (let i = 0; i < 3; i++)
    for (const f of [185, 233, 311]) {
      const o = ac.createOscillator();
      const g = ac.createGain();
      const at = t + i * 1.15;
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * 0.94, at);
      o.frequency.linearRampToValueAtTime(f, at + 0.08);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(0.3, at + 0.05);
      g.gain.setValueAtTime(0.3, at + 0.8);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.95);
      o.connect(g);
      g.connect(m);
      o.start(at);
      o.stop(at + 1);
    }
}
/** 車庫鐵捲門捲起：馬達低鳴、葉片一節節卡進捲箱，最後撞到頂 */
export function sfxRollDoor(): void {
  const ac = sfxReady('fx', 2600, 'rollDoor');
  if (!ac) return;
  const t = ac.currentTime + 0.005;
  const m = out(ac, 0.13);
  const d = 2.3;
  const o = ac.createOscillator();
  const lp = ac.createBiquadFilter();
  const g = ac.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(62, t);
  o.frequency.linearRampToValueAtTime(96, t + 0.35);
  lp.type = 'lowpass';
  lp.frequency.value = 520;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.4, t + 0.15);
  g.gain.setValueAtTime(0.4, t + d);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.25);
  o.connect(lp);
  lp.connect(g);
  g.connect(m);
  o.start(t);
  o.stop(t + d + 0.3);
  for (let i = 0; i < 26; i++) {
    const at = t + 0.1 + (d - 0.1) * Math.pow(i / 26, 0.88);
    noiseHit(ac, m, at, 0.05, 8301 + i, 'bandpass', 900 + ((i * 389) % 900), 2.4, 0.75, 2);
  }
  noiseHit(ac, m, t + d, 0.12, 8347, 'bandpass', 420, 1.6, 1.3, 2);
}
