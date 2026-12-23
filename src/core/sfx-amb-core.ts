// 環境音共用：總輸出、聲部輸出、迴圈噪音與固定種子的亂數（烘焙聲音緩衝用，不碰模擬亂數）
import { SFX } from './sfx';

export interface AmbVoice {
  src: AudioScheduledSourceNode[];
  g: GainNode;
  /** 依強度調整聲部參數（例如引擎轉速） */
  set?: (ac: AudioContext, x: number, p: number) => void;
}
let ambOut: GainNode | null = null;
let ambLp: BiquadFilterNode | null = null;
let muffled = false;
export function ambMaster(ac: AudioContext): GainNode {
  if (!ambOut) {
    ambOut = ac.createGain();
    ambLp = ac.createBiquadFilter();
    ambLp.type = 'lowpass';
    ambLp.frequency.value = 20000;
    ambOut.connect(ambLp);
    ambLp.connect(ac.destination);
  }
  ambOut.gain.setTargetAtTime(SFX.vol, ac.currentTime, 0.1);
  return ambOut;
}
/** 爆炸後耳朵悶住：環境音高頻先被蓋掉，sec 秒後慢慢恢復 */
export function ambDuck(ac: AudioContext, sec: number): void {
  if (!ambLp) return;
  const f = ambLp.frequency,
    t = ac.currentTime;
  f.cancelScheduledValues(t);
  f.setValueAtTime(260, t);
  f.setValueAtTime(260, t + sec);
  f.exponentialRampToValueAtTime(muffled ? 900 : 20000, t + sec + 2.5);
}
/** 戴面罩身在濃煙裡：環境音高頻一直悶著，離開後恢復 */
export function sfxAmbMuffle(on: boolean): void {
  if (on === muffled || !ambLp || !ambOut) return;
  muffled = on;
  const f = ambLp.frequency,
    t = ambOut.context.currentTime;
  f.cancelScheduledValues(t);
  f.setTargetAtTime(on ? 900 : 20000, t, 0.35);
}
/** 已建立的總輸出（還沒建立時為 null） */
export function ambOutNode(): GainNode | null {
  return ambOut;
}
export function voiceOut(ac: AudioContext): GainNode {
  const g = ac.createGain();
  g.gain.value = 0;
  g.connect(ambMaster(ac));
  return g;
}
export function loopNoise(ac: AudioContext, buf: AudioBuffer): AudioBufferSourceNode {
  const s = ac.createBufferSource();
  s.buffer = buf;
  s.loop = true;
  return s;
}
/** 固定種子的線性同餘亂數（0～1） */
export function ambRnd(seed: number): () => number {
  let sd = seed >>> 0;
  return () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 0xffffffff;
}
/** 建立指定秒數的單聲道緩衝並交給 fill 填入取樣 */
export function ambBake(
  ac: AudioContext,
  dur: number,
  fill: (ch: Float32Array, sr: number, len: number) => void,
): AudioBuffer {
  const sr = ac.sampleRate || 44100;
  const len = Math.floor(sr * dur);
  const buf = ac.createBuffer(1, len, sr);
  const ch = buf.getChannelData(0);
  fill(ch, sr, len);
  let pk = 0;
  for (let i = 0; i < len; i++) pk = Math.max(pk, Math.abs(ch[i]));
  if (pk > 1) for (let i = 0; i < len; i++) ch[i] /= pk;
  return buf;
}

/** 濾波器節點 */
export function filt(ac: AudioContext, type: BiquadFilterType, f: number, q?: number): BiquadFilterNode {
  const b = ac.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  if (q !== undefined) b.Q.value = q;
  return b;
}
/** 音量節點 */
export function gainN(ac: AudioContext, v: number): GainNode {
  const g = ac.createGain();
  g.gain.value = v;
  return g;
}
