// 環境音共用：總輸出、聲部輸出、迴圈噪音與固定種子的亂數（烘焙聲音緩衝用，不碰模擬亂數）
import { SFX } from './sfx';

export interface AmbVoice {
  src: AudioScheduledSourceNode[];
  g: GainNode;
  /** 依強度調整聲部參數（例如引擎轉速） */
  set?: (ac: AudioContext, x: number, p: number) => void;
}
let ambOut: GainNode | null = null;
export function ambMaster(ac: AudioContext): GainNode {
  if (!ambOut) {
    ambOut = ac.createGain();
    ambOut.connect(ac.destination);
  }
  ambOut.gain.setTargetAtTime(SFX.vol, ac.currentTime, 0.1);
  return ambOut;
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
