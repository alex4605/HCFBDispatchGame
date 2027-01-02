// 戰術火場與分隊平面圖的持續環境音（Web Audio 即時合成，不需音檔）：
// 燃燒、出水、幫浦／車輛引擎轉速（怠速→加壓）、隊員倒地的救命器（PASS）警報、雲梯液壓、車禍現場車流、
// 正壓排煙送風機、繩索系統架設（橫渡、立坑三腳架、垂降）
// 每畫格以各聲部的強度（0 = 關）呼叫 sfxAmbTick，音量與轉速平滑變化；只讀畫面狀態，不用模擬亂數
import { SFX, sfxCtx, sfxNoiseBuf } from './sfx';
import { type AmbVoice, ambMaster, ambOutNode, loopNoise, voiceOut } from './sfx-amb-core';
import { AMB_SPEC_SCENE, type AmbKey2 } from './sfx-amb-scene';
import { AMB_SPEC3, type AmbKey3 } from './sfx-fire';
/** 各環境聲部的強度 0～1；pumpRpm 為引擎轉速 0（怠速）～1（全速加壓） */
export interface SfxAmbLevels {
  fire?: number;
  water?: number;
  pump?: number;
  pumpRpm?: number;
  pass?: number;
  hyd?: number;
  traffic?: number;
  ppv?: number;
  rig?: number;
  extg?: number;
  radio?: number;
  crowd?: number;
  smoke?: number;
  hydr?: number;
  rsaw?: number;
  csaw?: number;
  boat?: number;
  rain?: number;
  wind?: number;
  breath?: number;
  desk?: number;
  fireSyn?: number;
  fireLi?: number;
  steam?: number;
  stream?: number;
  foam?: number;
}
type AmbKey = 'fire' | 'water' | 'pump' | 'pass' | 'hyd' | 'traffic' | 'ppv' | 'rig' | 'extg' | AmbKey2 | AmbKey3;
const AMB_V = new Map<AmbKey, AmbVoice>();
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
  const cgs: GainNode[] = [];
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
    cgs.push(cg);
    srcs.push(c);
  }
  srcs.push(lfo);
  for (const s of srcs) s.start();
  // 依火勢調整音色：小火以劈啪聲為主，越大轟鳴越低沉厚重、起伏越快
  const set = (a: AudioContext, x: number): void => {
    const t = a.currentTime;
    lp.frequency.setTargetAtTime(220 + 520 * x, t, 0.8);
    rg.gain.setTargetAtTime(0.35 + 0.75 * x, t, 0.8);
    lfo.frequency.setTargetAtTime(0.3 + 0.5 * x, t, 1);
    for (const cg of cgs) cg.gain.setTargetAtTime(0.75 - 0.35 * x, t, 0.8);
  };
  return { src: srcs, g, set };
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
// 柴油引擎（幫浦車／車輛）：點火脈衝的鋸齒波基頻＋二倍頻，低通後再疊低頻震動；轉速隨出水需求升降
const RPM_F0 = 26,
  RPM_F1 = 58;
function makePump(ac: AudioContext): AmbVoice {
  const g = voiceOut(ac);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 360;
  lp.Q.value = 1.2;
  lp.connect(g);
  const o1 = ac.createOscillator();
  const o2 = ac.createOscillator();
  o1.type = 'sawtooth';
  o2.type = 'square';
  o1.frequency.value = RPM_F0;
  o2.frequency.value = RPM_F0 * 2.01;
  const g1 = ac.createGain();
  const g2 = ac.createGain();
  g1.gain.value = 0.6;
  g2.gain.value = 0.22;
  o1.connect(g1);
  o2.connect(g2);
  g1.connect(lp);
  g2.connect(lp);
  // 進排氣嘶聲（高轉速才明顯）
  const n = loopNoise(ac, sfxNoiseBuf(ac, 1.7, 6007, 0));
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 900;
  bp.Q.value = 0.8;
  const ng = ac.createGain();
  ng.gain.value = 0.05;
  n.connect(bp);
  bp.connect(ng);
  ng.connect(g);
  for (const s of [o1, o2, n]) s.start();
  return {
    src: [o1, o2, n],
    g,
    set: (a, _x, rpm) => {
      const f = RPM_F0 + (RPM_F1 - RPM_F0) * rpm;
      o1.frequency.setTargetAtTime(f, a.currentTime, 0.9);
      o2.frequency.setTargetAtTime(f * 2.01, a.currentTime, 0.9);
      lp.frequency.setTargetAtTime(360 + 520 * rpm, a.currentTime, 0.9);
      ng.gain.setTargetAtTime(0.05 + 0.3 * rpm, a.currentTime, 0.9);
    },
  };
}
// 救命器（PASS）倒地警報：高頻尖銳、三音階快速上下循環，持續不停直到隊員被救出
function makePass(ac: AudioContext): AmbVoice {
  const g = voiceOut(ac);
  const o = ac.createOscillator();
  o.type = 'square';
  o.frequency.value = 3100;
  const lfo = ac.createOscillator();
  lfo.type = 'sawtooth';
  lfo.frequency.value = 2.6;
  const lg = ac.createGain();
  lg.gain.value = 520;
  lfo.connect(lg);
  lg.connect(o.frequency);
  // 每秒約 5 次的斷續感
  const gate = ac.createGain();
  gate.gain.value = 0.6;
  const am = ac.createOscillator();
  am.type = 'square';
  am.frequency.value = 5.2;
  const ag = ac.createGain();
  ag.gain.value = 0.4;
  am.connect(ag);
  ag.connect(gate.gain);
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 3200;
  bp.Q.value = 0.9;
  o.connect(bp);
  bp.connect(gate);
  gate.connect(g);
  for (const s of [o, lfo, am]) s.start();
  return { src: [o, lfo, am], g };
}
// 雲梯液壓：油壓泵浦的嗡鳴（約 180 Hz）＋液壓油流動嘶聲
function makeHyd(ac: AudioContext): AmbVoice {
  const g = voiceOut(ac);
  const o = ac.createOscillator();
  o.type = 'sawtooth';
  o.frequency.value = 176;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 700;
  const og = ac.createGain();
  og.gain.value = 0.35;
  o.connect(lp);
  lp.connect(og);
  og.connect(g);
  const wob = ac.createOscillator();
  wob.frequency.value = 0.9;
  const wg = ac.createGain();
  wg.gain.value = 6;
  wob.connect(wg);
  wg.connect(o.frequency);
  const n = loopNoise(ac, sfxNoiseBuf(ac, 1.5, 5303, 0));
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 2400;
  bp.Q.value = 2;
  const ng = ac.createGain();
  ng.gain.value = 0.3;
  n.connect(bp);
  bp.connect(ng);
  ng.connect(g);
  for (const s of [o, wob, n]) s.start();
  return { src: [o, wob, n], g };
}
// 車流：預先烘好的 11 秒車輛呼嘯而過包絡（大小車、遠近不一），低通後再疊胎噪；左右聲道緩慢擺動
function trafficBuf(ac: AudioContext): AudioBuffer {
  const sr = ac.sampleRate || 44100;
  const dur = 11;
  const len = Math.floor(sr * dur);
  const buf = ac.createBuffer(1, len, sr);
  const ch = buf.getChannelData(0);
  let sd = 4243;
  const rnd = (): number => (sd = (sd * 1664525 + 1013904223) >>> 0) / 0xffffffff;
  const cars: [number, number, number][] = [];
  for (let t = 0.2; t < dur; t += 0.9 + rnd() * 1.8) cars.push([t, 0.6 + rnd() * 1.3, 0.35 + rnd() * 0.65]);
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    let a = 0.08;
    for (const [c, w, amp] of cars) {
      // 迴圈接縫處也連續：與前後一輪的同一台車都算進去
      for (const cc of [c - dur, c, c + dur]) {
        const d = (t - cc) / w;
        if (d > -3 && d < 3) a += amp * Math.exp(-d * d * 2);
      }
    }
    ch[i] = (rnd() * 2 - 1) * Math.min(1, a);
  }
  return buf;
}
function makeTraffic(ac: AudioContext): AmbVoice {
  const g = voiceOut(ac);
  const n = loopNoise(ac, trafficBuf(ac));
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 650;
  const tb = ac.createBiquadFilter();
  tb.type = 'bandpass';
  tb.frequency.value = 1300;
  tb.Q.value = 0.9;
  const tg = ac.createGain();
  tg.gain.value = 0.35;
  const pan = ac.createStereoPanner();
  const pl = ac.createOscillator();
  pl.frequency.value = 0.21;
  const pg = ac.createGain();
  pg.gain.value = 0.6;
  pl.connect(pg);
  pg.connect(pan.pan);
  n.connect(lp);
  n.connect(tb);
  tb.connect(tg);
  lp.connect(pan);
  tg.connect(pan);
  pan.connect(g);
  for (const s of [n, pl]) s.start();
  return { src: [n, pl], g };
}
// 正壓排煙送風機：小型汽油引擎的高頻嗡聲（約 95 Hz）＋大量氣流呼嘯
function makePpv(ac: AudioContext): AmbVoice {
  const g = voiceOut(ac);
  const o = ac.createOscillator();
  o.type = 'sawtooth';
  o.frequency.value = 96;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 520;
  const og = ac.createGain();
  og.gain.value = 0.4;
  o.connect(lp);
  lp.connect(og);
  og.connect(g);
  // 葉片拍擊氣流（約 48 Hz 調變的寬頻呼嘯）
  const n = loopNoise(ac, sfxNoiseBuf(ac, 1.6, 7121, 0));
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 700;
  bp.Q.value = 0.5;
  const ng = ac.createGain();
  ng.gain.value = 0.5;
  const am = ac.createOscillator();
  am.frequency.value = 48;
  const ag = ac.createGain();
  ag.gain.value = 0.18;
  am.connect(ag);
  ag.connect(ng.gain);
  n.connect(bp);
  bp.connect(ng);
  ng.connect(g);
  for (const s of [o, n, am]) s.start();
  return { src: [o, n, am], g };
}
// 繩索系統架設：鉤環、滑輪金屬碰撞的叮噹聲與繩索拉過下降器的摩擦聲（預先烘好 5 秒迴圈）
function rigBuf(ac: AudioContext): AudioBuffer {
  const sr = ac.sampleRate || 44100;
  const dur = 5;
  const len = Math.floor(sr * dur);
  const buf = ac.createBuffer(1, len, sr);
  const ch = buf.getChannelData(0);
  let sd = 9157;
  const rnd = (): number => (sd = (sd * 1664525 + 1013904223) >>> 0) / 0xffffffff;
  // 金屬叮噹（兩個不諧和泛音的衰減正弦）
  for (let t = 0.1; t < dur - 0.3; t += 0.25 + rnd() * 0.9) {
    const f1 = 2400 + rnd() * 2600,
      f2 = f1 * 2.7,
      a = 0.25 + rnd() * 0.45;
    const i0 = Math.floor(t * sr),
      n = Math.floor(0.18 * sr);
    for (let k = 0; k < n && i0 + k < len; k++) {
      const tt = k / sr;
      ch[i0 + k] += a * Math.exp(-tt * 28) * (Math.sin(2 * Math.PI * f1 * tt) + 0.4 * Math.sin(2 * Math.PI * f2 * tt));
    }
  }
  // 繩索拉過的摩擦聲（一段段的柔和噪音）
  for (let t = 0.3; t < dur - 0.8; t += 0.9 + rnd() * 1.2) {
    const i0 = Math.floor(t * sr),
      n = Math.floor((0.3 + rnd() * 0.4) * sr);
    let lp = 0;
    for (let k = 0; k < n && i0 + k < len; k++) {
      lp += (rnd() * 2 - 1 - lp) * 0.25;
      ch[i0 + k] += lp * 0.6 * Math.sin((Math.PI * k) / n);
    }
  }
  return buf;
}
function makeRig(ac: AudioContext): AmbVoice {
  const g = voiceOut(ac);
  const n = loopNoise(ac, rigBuf(ac));
  n.connect(g);
  n.start();
  return { src: [n], g };
}
// 乾粉滅火器噴放：高壓氣體夾帶粉末的嘶——聲（寬頻高通噪音＋手按壓把的斷續起伏）
function makeExtg(ac: AudioContext): AmbVoice {
  const g = voiceOut(ac);
  const n = loopNoise(ac, sfxNoiseBuf(ac, 1.4, 8311, 0));
  const hp = ac.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 1800;
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 650;
  bp.Q.value = 0.7;
  const pulse = ac.createGain();
  pulse.gain.value = 0.75;
  const am = ac.createOscillator();
  am.frequency.value = 1.3;
  const ag = ac.createGain();
  ag.gain.value = 0.25;
  am.connect(ag);
  ag.connect(pulse.gain);
  const bg = ac.createGain();
  bg.gain.value = 0.5;
  n.connect(hp);
  hp.connect(pulse);
  n.connect(bp);
  bp.connect(bg);
  bg.connect(pulse);
  pulse.connect(g);
  for (const s of [n, am]) s.start();
  return { src: [n, am], g };
}

const AMB_SPEC: Record<AmbKey, [number, (ac: AudioContext) => AmbVoice]> = {
  fire: [0.16, makeFire],
  water: [0.1, makeWater],
  pump: [0.12, makePump],
  pass: [0.06, makePass],
  hyd: [0.07, makeHyd],
  traffic: [0.11, makeTraffic],
  ppv: [0.09, makePpv],
  rig: [0.12, makeRig],
  extg: [0.1, makeExtg],
  ...AMB_SPEC_SCENE,
  ...AMB_SPEC3,
};
function ambKill(k: AmbKey): void {
  const v = AMB_V.get(k);
  const ac = sfxCtx();
  AMB_V.delete(k);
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
/** 停止所有環境音 */
export function sfxAmbStop(): void {
  for (const k of [...AMB_V.keys()]) ambKill(k);
}
/** 每畫格呼叫：各聲部強度（沒給或 0 = 淡出並釋放）；音效關閉時全部停止 */
export function sfxAmbTick(lv: SfxAmbLevels | null): void {
  const ok = lv && SFX.on && SFX.unlocked && SFX.fx;
  const ac = ok ? sfxCtx() : null;
  if (!lv || !ac || ac.state === 'suspended') {
    if (AMB_V.size) sfxAmbStop();
    return;
  }
  let made = false;
  for (const k of Object.keys(AMB_SPEC) as AmbKey[]) {
    const x = lv[k] || 0;
    if (!(x > 0.01)) {
      if (AMB_V.has(k)) ambKill(k);
      continue;
    }
    const [peak, mk] = AMB_SPEC[k];
    let v = AMB_V.get(k);
    if (!v) {
      if (made) continue; // 產生聲音要算很多取樣點：一次只加一種，下次（0.25 秒後）再加
      made = true;
      v = mk(ac);
      AMB_V.set(k, v);
    }
    v.g.gain.setTargetAtTime(peak * Math.min(1, x), ac.currentTime, 0.4);
    if (v.set) v.set(ac, x, Math.max(0, Math.min(1, lv.pumpRpm || 0)));
  }
  const mo = ambOutNode();
  if (mo) mo.gain.setTargetAtTime(SFX.vol, ac.currentTime, 0.1);
}
