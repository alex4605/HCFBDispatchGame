// 火場聲音多樣化（Web Audio 即時合成，不需音檔）：
// 1) 持續聲部：塑膠／合成材料燃燒（嘶嘶聲夾雜熔滴爆響）、鋰電池熱失控（噴射嘶鳴＋電弧爆裂）、
//    水打到火的蒸汽嘶聲（滅火聲）、大口徑瞄子／雲梯射水的厚重水柱、泡沫瞄子的綿密氣泡聲
// 2) 單發：結構受熱的木樑嘎吱、噴罐／瓶罐受熱爆開、天花板材料掉落、水柱剛打進火點的「嘶——」
// 只讀畫面狀態，不使用模擬亂數（rng），不影響模擬結果
import { SFX, sfxNoiseBuf, sfxReady } from './sfx';
import { type AmbVoice, ambBake, ambRnd, loopNoise, voiceOut } from './sfx-amb-core';

export type AmbKey3 = 'fireSyn' | 'fireLi' | 'steam' | 'stream' | 'foam';

function filt(ac: AudioContext, type: BiquadFilterType, f: number, q?: number): BiquadFilterNode {
  const b = ac.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  if (q !== undefined) b.Q.value = q;
  return b;
}
function gainN(ac: AudioContext, v: number): GainNode {
  const g = ac.createGain();
  g.gain.value = v;
  return g;
}
/** 稀疏的短脈衝（爆響、氣泡、熔滴）：dens 每秒個數，len 每個長度（秒） */
function pops(ac: AudioContext, dur: number, seed: number, dens: number, len: number, tone: number): AudioBuffer {
  return ambBake(ac, dur, (ch, sr, n) => {
    const r = ambRnd(seed);
    let i = 0;
    while (i < n) {
      i += Math.floor(sr * (-Math.log(1 - r() * 0.999) / dens));
      const a = 0.3 + Math.pow(r(), 2) * 0.7;
      const m = Math.floor(sr * len * (0.5 + r()));
      const f = tone * (0.7 + r() * 0.6);
      for (let k = 0; k < m && i + k < n; k++) {
        const e = Math.pow(1 - k / m, 3);
        ch[i + k] += (tone ? Math.sin((2 * Math.PI * f * k) / sr) * 0.6 + (r() * 2 - 1) * 0.4 : r() * 2 - 1) * a * e;
      }
    }
  });
}
// 塑膠、泡棉、貨架商品：比木頭燃燒更尖銳的嘶嘶聲＋熔化滴落的「啪滋」爆響
function makeFireSyn(ac: AudioContext): AmbVoice {
  const g = voiceOut(ac);
  const hiss = loopNoise(ac, sfxNoiseBuf(ac, 2.7, 6151, 0));
  const bp = filt(ac, 'bandpass', 2600, 0.7);
  const hg = gainN(ac, 0.5);
  const lfo = ac.createOscillator();
  lfo.frequency.value = 0.83;
  const lg = gainN(ac, 0.22);
  lfo.connect(lg);
  lg.connect(hg.gain);
  hiss.connect(bp);
  bp.connect(hg);
  hg.connect(g);
  const pp = loopNoise(ac, pops(ac, 3.7, 7717, 7, 0.02, 0));
  const php = filt(ac, 'highpass', 1400);
  const pg = gainN(ac, 0.7);
  pp.connect(php);
  php.connect(pg);
  pg.connect(g);
  for (const s of [hiss, lfo, pp]) s.start();
  return { src: [hiss, lfo, pp], g };
}
// 鋰電池熱失控：洩壓閥噴出的高壓噴射嘶鳴（音高隨強度上揚）＋電芯連鎖爆裂的電弧劈啪
function makeFireLi(ac: AudioContext): AmbVoice {
  const g = voiceOut(ac);
  const jet = loopNoise(ac, sfxNoiseBuf(ac, 1.7, 9311, 0));
  const bp = filt(ac, 'bandpass', 3400, 2.2);
  const jg = gainN(ac, 0.55);
  jet.connect(bp);
  bp.connect(jg);
  jg.connect(g);
  const hum = ac.createOscillator();
  hum.type = 'sawtooth';
  hum.frequency.value = 120;
  const hl = filt(ac, 'bandpass', 240, 3);
  const hm = gainN(ac, 0.12);
  hum.connect(hl);
  hl.connect(hm);
  hm.connect(g);
  const arc = loopNoise(ac, pops(ac, 2.9, 4421, 3.5, 0.035, 0));
  const ag = gainN(ac, 0.8);
  arc.connect(ag);
  ag.connect(g);
  for (const s of [jet, hum, arc]) s.start();
  return {
    src: [jet, hum, arc],
    g,
    set: (a, x) => bp.frequency.setTargetAtTime(2600 + 2200 * x, a.currentTime, 0.6),
  };
}
// 滅火聲：水打在高溫物體上瞬間汽化的嘶聲，夾雜水滴落在燒紅表面的「滋」
function makeSteam(ac: AudioContext): AmbVoice {
  const g = voiceOut(ac);
  const s = loopNoise(ac, sfxNoiseBuf(ac, 2.1, 5503, 0));
  const hp = filt(ac, 'highpass', 3800, 0.5);
  const sg = gainN(ac, 0.6);
  const lfo = ac.createOscillator();
  lfo.frequency.value = 1.7;
  const lg = gainN(ac, 0.3);
  lfo.connect(lg);
  lg.connect(sg.gain);
  s.connect(hp);
  hp.connect(sg);
  sg.connect(g);
  const sz = loopNoise(ac, pops(ac, 3.3, 3907, 11, 0.06, 0));
  const zb = filt(ac, 'bandpass', 5200, 1.2);
  const zg = gainN(ac, 0.5);
  sz.connect(zb);
  zb.connect(zg);
  zg.connect(g);
  for (const x of [s, lfo, sz]) x.start();
  return { src: [s, lfo, sz], g };
}
// 大口徑瞄子／雲梯射水：厚重低沉的水柱衝擊聲＋水牆拍打建物的水花
function makeStream(ac: AudioContext): AmbVoice {
  const g = voiceOut(ac);
  const rush = loopNoise(ac, sfxNoiseBuf(ac, 2.5, 2711, 0));
  const lp = filt(ac, 'lowpass', 650, 0.7);
  const rg = gainN(ac, 0.9);
  rush.connect(lp);
  lp.connect(rg);
  rg.connect(g);
  const sp = loopNoise(ac, pops(ac, 2.3, 8863, 16, 0.05, 0));
  const sb = filt(ac, 'bandpass', 1500, 0.8);
  const sg = gainN(ac, 0.45);
  sp.connect(sb);
  sb.connect(sg);
  sg.connect(g);
  for (const x of [rush, sp]) x.start();
  return { src: [rush, sp], g };
}
// 泡沫瞄子：吸入空氣的嘶聲較柔、混著細密氣泡破裂（CAFS 更綿密）
function makeFoam(ac: AudioContext): AmbVoice {
  const g = voiceOut(ac);
  const air = loopNoise(ac, sfxNoiseBuf(ac, 1.9, 6029, 0));
  const bp = filt(ac, 'bandpass', 1800, 0.9);
  const ag = gainN(ac, 0.45);
  air.connect(bp);
  bp.connect(ag);
  ag.connect(g);
  const bub = loopNoise(ac, pops(ac, 2.6, 1931, 38, 0.012, 2300));
  const bg = gainN(ac, 0.35);
  bub.connect(bg);
  bg.connect(g);
  for (const x of [air, bub]) x.start();
  return { src: [air, bub], g };
}

export const AMB_SPEC3: Record<AmbKey3, [number, (ac: AudioContext) => AmbVoice]> = {
  fireSyn: [0.1, makeFireSyn],
  fireLi: [0.12, makeFireLi],
  steam: [0.09, makeSteam],
  stream: [0.12, makeStream],
  foam: [0.08, makeFoam],
};

// ===== 單發 =====
function out(ac: AudioContext, v: number, pan: number): GainNode {
  const m = ac.createGain();
  m.gain.value = v * SFX.vol;
  if (ac.createStereoPanner) {
    const p = ac.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    m.connect(p);
    p.connect(ac.destination);
  } else m.connect(ac.destination);
  return m;
}
function burst(ac: AudioContext, m: AudioNode, t: number, dur: number, seed: number, f: BiquadFilterNode, v: number) {
  const s = ac.createBufferSource();
  s.buffer = sfxNoiseBuf(ac, dur, seed, 1.4);
  const g = gainN(ac, v);
  s.connect(f);
  f.connect(g);
  g.connect(m);
  s.start(t);
}
/** 火場單發音效：creak 木樑受熱嘎吱、pop 噴罐／瓶罐爆開、fall 天花板材料掉落、hit 水柱剛打進火點 @param {string} k @param {number} [pan] */
export function sfxFireEvt(k: 'creak' | 'pop' | 'fall' | 'hit', pan?: number): void {
  const ac = sfxReady('fx', k === 'hit' ? 2500 : 900, 'fire_' + k);
  if (!ac) return;
  const t0 = ac.currentTime + 0.01;
  const sd = (performance.now() | 0) % 997;
  const p = pan || 0;
  if (k === 'creak') {
    // 鋸齒波慢慢滑音，經窄帶通模擬木頭摩擦
    const m = out(ac, 0.09, p);
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    const f0 = 70 + (sd % 40);
    o.frequency.setValueAtTime(f0, t0);
    o.frequency.linearRampToValueAtTime(f0 * 1.6, t0 + 0.7);
    o.frequency.linearRampToValueAtTime(f0 * 1.2, t0 + 1.3);
    const b = filt(ac, 'bandpass', 520, 6);
    const g = gainN(ac, 0);
    g.gain.linearRampToValueAtTime(0.8, t0 + 0.15);
    g.gain.setTargetAtTime(0, t0 + 1.0, 0.2);
    o.connect(b);
    b.connect(g);
    g.connect(m);
    o.start(t0);
    o.stop(t0 + 1.8);
  } else if (k === 'pop') {
    const m = out(ac, 0.12, p);
    const o = ac.createOscillator();
    o.frequency.setValueAtTime(180, t0);
    o.frequency.exponentialRampToValueAtTime(50, t0 + 0.12);
    const g = gainN(ac, 0.9);
    g.gain.setTargetAtTime(0, t0 + 0.02, 0.04);
    o.connect(g);
    g.connect(m);
    o.start(t0);
    o.stop(t0 + 0.3);
    burst(ac, m, t0, 0.5, 1700 + sd, filt(ac, 'highpass', 2500), 0.5);
  } else if (k === 'fall') {
    const m = out(ac, 0.12, p);
    burst(ac, m, t0, 0.7, 3100 + sd, filt(ac, 'lowpass', 400, 0.7), 1);
    for (let i = 0; i < 4; i++)
      burst(
        ac,
        m,
        t0 + 0.08 + i * 0.07 + (sd % 7) * 0.01,
        0.12,
        50 + sd + i,
        filt(ac, 'bandpass', 1200 + i * 400, 1.5),
        0.4,
      );
  } else {
    // 水柱打進火點：先是爆開的蒸汽「噗」，再拖長嘶聲
    const m = out(ac, 0.1, p);
    burst(ac, m, t0, 0.25, 900 + sd, filt(ac, 'lowpass', 900), 0.7);
    const s = ac.createBufferSource();
    s.buffer = sfxNoiseBuf(ac, 1.6, 4400 + sd, 0.8);
    const f = filt(ac, 'highpass', 3200);
    const g = gainN(ac, 0);
    g.gain.linearRampToValueAtTime(0.7, t0 + 0.12);
    g.gain.setTargetAtTime(0, t0 + 0.5, 0.35);
    s.connect(f);
    f.connect(g);
    g.connect(m);
    s.start(t0);
  }
}
