// 現場與指揮中心的持續環境音（Web Audio 即時合成，不需音檔）：
// 指揮站無線電雜訊與通話、大量傷患現場的人群嘈雜與哭喊、住警器 T3 警報、
// 破壞器材（油壓剪／擴張器、圓盤切割機、鏈鋸）、船外機、雨聲、颱風風聲、119 受理台（電話鈴、多線對話與鍵盤）
// 聲音內容用固定種子事先烘好，只讀畫面狀態，不用模擬亂數
import { SFX, sfxNoiseBuf, sfxReady } from './sfx';
import { type AmbVoice, ambBake, ambRnd, loopNoise, voiceOut } from './sfx-amb-core';

export type AmbKey2 =
  'radio' | 'crowd' | 'smoke' | 'hydr' | 'rsaw' | 'csaw' | 'boat' | 'rain' | 'wind' | 'breath' | 'phones' | 'desk';

/** 二階共振器（模擬聲道共鳴峰）：每次呼叫推進一個取樣 */
function reson(f: number, sr: number, r: number): (x: number) => number {
  const c = 2 * r * Math.cos((2 * Math.PI * f) / sr),
    r2 = r * r;
  let y1 = 0,
    y2 = 0;
  return (x) => {
    const y = (1 - r) * x + c * y1 - r2 * y2;
    y2 = y1;
    y1 = y;
    return y;
  };
}
/** 一個人說話（聽不清內容）：聲帶脈衝＋氣音經共鳴峰，每個音節換母音，音節間有停頓 */
function speak(
  ch: Float32Array,
  sr: number,
  t0: number,
  dur: number,
  rnd: () => number,
  f0: number,
  amp: number,
  wrap?: boolean,
): void {
  const len = ch.length;
  let t = t0;
  while (t < t0 + dur) {
    const sl = 0.09 + rnd() * 0.16;
    const fa = 300 + rnd() * 600,
      fb = 900 + rnd() * 1500;
    const ra = reson(fa, sr, 0.985),
      rb = reson(fb, sr, 0.98);
    const pitch = f0 * (0.9 + rnd() * 0.25);
    const n = Math.floor(sl * sr),
      i0 = Math.floor(t * sr);
    let ph = 0;
    for (let k = 0; k < n; k++) {
      const e = Math.sin((Math.PI * k) / n);
      ph += (pitch * (1 + 0.08 * (1 - k / n))) / sr;
      const pulse = ph % 1 < 0.08 ? 1 : 0;
      const x = pulse * 0.9 + (rnd() * 2 - 1) * 0.25;
      let i = i0 + k;
      if (i >= len) {
        if (!wrap) break;
        i -= len;
      }
      ch[i] += (ra(x) * 3 + rb(x) * 2) * amp * e;
    }
    t += sl + (rnd() < 0.25 ? 0.15 + rnd() * 0.5 : 0.01 + rnd() * 0.05);
  }
}
/** 哭喊：基頻由高往低滑、帶顫音的嗚咽（含 2、3 倍泛音） */
function wail(ch: Float32Array, sr: number, t0: number, rnd: () => number, kid: boolean, amp: number): void {
  const n = Math.floor((kid ? 0.9 : 1.3 + rnd() * 0.9) * sr),
    i0 = Math.floor(t0 * sr);
  const fHi = kid ? 820 + rnd() * 180 : 520 + rnd() * 140,
    fLo = fHi * (kid ? 0.72 : 0.7);
  const rf = reson(kid ? 1400 : 1000, sr, 0.97);
  let ph = 0;
  for (let k = 0; k < n && i0 + k < ch.length; k++) {
    const u = k / n;
    const f =
      (u < 0.15 ? fLo + (fHi - fLo) * (u / 0.15) : fHi - (fHi - fLo) * ((u - 0.15) / 0.85)) *
      (1 + 0.035 * Math.sin(2 * Math.PI * 5.5 * (k / sr)));
    ph += f / sr;
    const s = Math.sin(2 * Math.PI * ph) + 0.5 * Math.sin(4 * Math.PI * ph) + 0.25 * Math.sin(6 * Math.PI * ph);
    const e = Math.min(1, u / 0.06) * Math.pow(1 - u, 0.6) * (0.75 + 0.25 * Math.sin(2 * Math.PI * 3.1 * (k / sr)));
    ch[i0 + k] += (s * 0.6 + rf((rnd() * 2 - 1) * 0.4)) * amp * e;
  }
}
/** 短促噪音（無線電靜噪開關、碎裂聲） */
function burst(ch: Float32Array, sr: number, t0: number, dur: number, amp: number, rnd: () => number): void {
  const n = Math.floor(dur * sr),
    i0 = Math.floor(t0 * sr);
  for (let k = 0; k < n && i0 + k < ch.length; k++) ch[i0 + k] += (rnd() * 2 - 1) * amp * (1 - k / n);
}
function tone(ch: Float32Array, sr: number, t0: number, dur: number, f: number, amp: number): void {
  const n = Math.floor(dur * sr),
    i0 = Math.floor(t0 * sr);
  for (let k = 0; k < n && i0 + k < ch.length; k++) {
    const e = Math.min(1, k / (sr * 0.004), (n - k) / (sr * 0.004));
    ch[i0 + k] += Math.sin((2 * Math.PI * f * k) / sr) * amp * e;
  }
}
function filt(ac: AudioContext, type: BiquadFilterType, f: number, q?: number): BiquadFilterNode {
  const b = ac.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  if (q !== undefined) b.Q.value = q;
  return b;
}
function gain(ac: AudioContext, v: number): GainNode {
  const g = ac.createGain();
  g.gain.value = v;
  return g;
}
function osc(ac: AudioContext, type: OscillatorType, f: number): OscillatorNode {
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.value = f;
  return o;
}
function chain(...n: (AudioNode | AudioParam)[]): void {
  for (let i = 0; i + 1 < n.length; i++) (n[i] as AudioNode).connect(n[i + 1] as AudioNode);
}

// 指揮站無線電：底噪嘶聲＋一段段聽不清的通話，每段前後有靜噪開關聲與結尾嗶聲
function makeRadio(ac: AudioContext): AmbVoice {
  const g = voiceOut(ac);
  const buf = ambBake(ac, 12, (ch, sr, len) => {
    const rnd = ambRnd(5521);
    for (let i = 0; i < len; i++) ch[i] = (rnd() * 2 - 1) * 0.035;
    for (let t = 0.5; t < 10.5;) {
      const d = 0.9 + rnd() * 1.8;
      burst(ch, sr, t, 0.03, 0.5, rnd);
      speak(ch, sr, t + 0.05, d, rnd, rnd() < 0.7 ? 115 + rnd() * 40 : 210 + rnd() * 40, 0.55);
      for (let i = Math.floor((t + 0.03) * sr); i < Math.floor((t + d + 0.05) * sr) && i < len; i++)
        ch[i] += (rnd() * 2 - 1) * 0.06;
      if (rnd() < 0.6) tone(ch, sr, t + d + 0.08, 0.09, 1400, 0.35);
      burst(ch, sr, t + d + 0.2, 0.14, 0.55, rnd);
      t += d + 1.2 + rnd() * 2.4;
    }
  });
  const s = loopNoise(ac, buf);
  chain(s, filt(ac, 'highpass', 320), filt(ac, 'lowpass', 3000), filt(ac, 'peaking', 1600, 1), g);
  s.start();
  return { src: [s], g };
}
// 大量傷患現場：十多人同時說話的嘈雜、遠近不一，夾雜大人與小孩的哭喊
function makeCrowd(ac: AudioContext): AmbVoice {
  const g = voiceOut(ac);
  const dur = 10;
  const buf = ambBake(ac, dur, (ch, sr) => {
    const rnd = ambRnd(7717);
    for (let p = 0; p < 12; p++) {
      const f0 = rnd() < 0.5 ? 105 + rnd() * 50 : 190 + rnd() * 70;
      speak(ch, sr, rnd() * 0.8, dur, rnd, f0, 0.12 + rnd() * 0.18, true);
    }
    for (const [t, kid] of [
      [1.2, false],
      [4.4, true],
      [6.1, false],
      [8.0, true],
    ] as const)
      wail(ch, sr, t + rnd() * 0.3, rnd, kid, kid ? 0.32 : 0.4);
  });
  const s = loopNoise(ac, buf);
  chain(s, filt(ac, 'lowpass', 2600), filt(ac, 'highpass', 90), g);
  s.start();
  return { src: [s], g };
}
// 住警器 T3 警報：約 3.2 kHz 壓電蜂鳴，響 0.5 秒、停 0.5 秒連三聲後停 1.5 秒，一直循環
function makeSmoke(ac: AudioContext): AmbVoice {
  const g = voiceOut(ac);
  const o = osc(ac, 'square', 3150);
  const gate = gain(ac, 0);
  const env = loopNoise(
    ac,
    ambBake(ac, 4, (ch, sr, len) => {
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        ch[i] = t < 3 && t % 1 < 0.5 ? 1 : 0;
      }
    }),
  );
  env.connect(gate.gain);
  chain(o, filt(ac, 'bandpass', 3150, 4), gate, g);
  o.start();
  env.start();
  return { src: [o, env], g };
}
/** 住警器電池沒電：每隔一陣子「啾」一聲短促高音 */
export function sfxSmokeChirp(pan?: number): void {
  const ac = sfxReady('fx', 8000, 'smkchirp');
  if (!ac) return;
  const t0 = ac.currentTime + 0.01;
  const m = gain(ac, 0.05 * SFX.vol);
  m.connect(ac.destination);
  let dst: AudioNode = m;
  if (typeof pan === 'number') {
    const p = ac.createStereoPanner();
    p.pan.value = Math.max(-0.9, Math.min(0.9, pan));
    p.connect(m);
    dst = p;
  }
  const o = osc(ac, 'square', 3300);
  const e = gain(ac, 0);
  e.gain.setValueAtTime(0, t0);
  e.gain.linearRampToValueAtTime(1, t0 + 0.004);
  e.gain.setValueAtTime(1, t0 + 0.06);
  e.gain.linearRampToValueAtTime(0, t0 + 0.075);
  chain(o, filt(ac, 'bandpass', 3300, 4), e, dst);
  o.start(t0);
  o.stop(t0 + 0.1);
}
// 油壓破壞器材：動力單元小引擎＋油壓嗡聲，夾雜擴張器撐開金屬的嘎吱聲與油壓剪剪斷的清脆斷裂聲
function makeHydr(ac: AudioContext): AmbVoice {
  const g = voiceOut(ac);
  const e1 = osc(ac, 'sawtooth', 58),
    e2 = osc(ac, 'square', 117);
  const el = filt(ac, 'lowpass', 420);
  chain(e1, el);
  chain(e2, gain(ac, 0.3), el);
  chain(el, gain(ac, 1.4), g);
  const wh = osc(ac, 'sawtooth', 300);
  const wg = gain(ac, 0.4);
  const wob = osc(ac, 'sine', 0.18);
  chain(wob, gain(ac, 40), wh.frequency);
  chain(wh, filt(ac, 'bandpass', 900, 2), wg, g);
  const crunch = loopNoise(
    ac,
    ambBake(ac, 7, (ch, sr) => {
      const rnd = ambRnd(3391);
      for (let t = 0.3; t < 6.4; t += 0.9 + rnd() * 1.1) {
        if (rnd() < 0.55) {
          // 擴張器撐開鈑金：低頻不規則的金屬嘎吱
          const n = Math.floor((0.5 + rnd() * 0.7) * sr),
            i0 = Math.floor(t * sr);
          const r = reson(260 + rnd() * 420, sr, 0.992);
          for (let k = 0; k < n && i0 + k < ch.length; k++) {
            const u = k / n;
            const jit = rnd() < 0.02 ? 3 : 1;
            ch[i0 + k] += r((rnd() * 2 - 1) * jit) * 6 * Math.sin(Math.PI * u);
          }
        } else {
          // 油壓剪剪斷：一聲脆響＋金屬餘韻
          burst(ch, sr, t, 0.012, 1, rnd);
          const f = 1800 + rnd() * 2200,
            i0 = Math.floor(t * sr),
            n = Math.floor(0.25 * sr);
          for (let k = 0; k < n && i0 + k < ch.length; k++)
            ch[i0 + k] += 0.4 * Math.exp((-k / sr) * 22) * Math.sin((2 * Math.PI * f * k) / sr);
        }
      }
    }),
  );
  chain(crunch, gain(ac, 2.2), g);
  for (const s of [e1, e2, wh, wob, crunch]) s.start();
  return { src: [e1, e2, wh, wob, crunch], g };
}
/** 二行程引擎手持鋸：f0 為引擎基頻；grind 為切削聲中心頻率；chainF 為鏈條拍擊（0 = 無，圓盤切割） */
function makeSaw(ac: AudioContext, f0: number, grind: number, chainF: number): AmbVoice {
  const g = voiceOut(ac);
  const e1 = osc(ac, 'sawtooth', f0),
    e2 = osc(ac, 'square', f0 * 2);
  const el = filt(ac, 'lowpass', f0 * 6, 1.4);
  chain(e1, el);
  chain(e2, gain(ac, 0.35), el);
  chain(el, gain(ac, 0.5), g);
  // 吃料時轉速往下掉再拉回來
  const load = osc(ac, 'sine', 0.23);
  const lg = gain(ac, f0 * 0.12);
  chain(load, lg);
  lg.connect(e1.frequency);
  const lg2 = gain(ac, f0 * 0.24);
  chain(load, lg2, e2.frequency);
  const n = loopNoise(ac, sfxNoiseBuf(ac, 1.3, chainF ? 6271 : 2203, 0));
  const ng = gain(ac, 0.45);
  chain(n, filt(ac, 'bandpass', grind, chainF ? 1.2 : 2.5), ng, g);
  const srcs: AudioScheduledSourceNode[] = [e1, e2, load, n];
  if (chainF) {
    const am = osc(ac, 'square', chainF);
    chain(am, gain(ac, 0.2), ng.gain);
    srcs.push(am);
  }
  for (const s of srcs) s.start();
  return { src: srcs, g };
}
// 船外機：引擎嗡鳴（怠速→前進加速）＋船身拍水與水花
function makeBoat(ac: AudioContext): AmbVoice {
  const g = voiceOut(ac);
  const e1 = osc(ac, 'sawtooth', 70),
    e2 = osc(ac, 'square', 140);
  const lp = filt(ac, 'lowpass', 520, 1.1);
  chain(e1, lp);
  chain(e2, gain(ac, 0.3), lp);
  chain(lp, gain(ac, 1.6), g);
  const slap = loopNoise(
    ac,
    ambBake(ac, 5, (ch, sr, len) => {
      const rnd = ambRnd(1187);
      let lpv = 0;
      for (let i = 0; i < len; i++) {
        lpv += (rnd() * 2 - 1 - lpv) * 0.08;
        ch[i] = lpv * 0.5;
      }
      for (let t = 0.2; t < 4.6; t += 0.35 + rnd() * 0.6) burst(ch, sr, t, 0.08 + rnd() * 0.1, 0.35 + rnd() * 0.3, rnd);
    }),
  );
  const sg = gain(ac, 1);
  chain(slap, filt(ac, 'lowpass', 1800), sg, g);
  for (const s of [e1, e2, slap]) s.start();
  return {
    src: [e1, e2, slap],
    g,
    set: (a, x) => {
      const rpm = Math.max(0, Math.min(1, (x - 0.55) / 0.45));
      e1.frequency.setTargetAtTime(70 + 55 * rpm, a.currentTime, 0.6);
      e2.frequency.setTargetAtTime(140 + 110 * rpm, a.currentTime, 0.6);
      lp.frequency.setTargetAtTime(520 + 600 * rpm, a.currentTime, 0.6);
      sg.gain.setTargetAtTime(0.8 + 1.2 * rpm, a.currentTime, 0.6);
    },
  };
}
// 雨聲：細密雨絲的嘶聲＋雨滴打在地面與車頂的密集滴答＋低頻水聲
function makeRain(ac: AudioContext): AmbVoice {
  const g = voiceOut(ac);
  const hiss = loopNoise(ac, sfxNoiseBuf(ac, 2.1, 3119, 0));
  chain(hiss, filt(ac, 'highpass', 2600), gain(ac, 0.35), g);
  const pat = loopNoise(ac, sfxNoiseBuf(ac, 1.7, 9431, 0));
  chain(pat, filt(ac, 'bandpass', 800, 0.6), gain(ac, 0.45), g);
  const drops = loopNoise(
    ac,
    ambBake(ac, 3.3, (ch, sr) => {
      const rnd = ambRnd(2729);
      for (let t = 0; t < 3.25; t += 0.004 + rnd() * 0.02)
        burst(ch, sr, t, 0.002 + rnd() * 0.004, 0.2 + rnd() * 0.5, rnd);
    }),
  );
  chain(drops, filt(ac, 'highpass', 1500), gain(ac, 0.35), g);
  for (const s of [hiss, pat, drops]) s.start();
  return { src: [hiss, pat, drops], g };
}
// 颱風風聲：低頻呼嘯隨陣風起伏，加上掃頻的尖嘯（強度越高越明顯）
function makeWind(ac: AudioContext): AmbVoice {
  const g = voiceOut(ac);
  const n = loopNoise(ac, sfxNoiseBuf(ac, 2.7, 4517, 0));
  const body = gain(ac, 2.4);
  chain(n, filt(ac, 'lowpass', 520), body, g);
  const gust1 = osc(ac, 'sine', 0.071),
    gust2 = osc(ac, 'sine', 0.133);
  chain(gust1, gain(ac, 1.2), body.gain);
  chain(gust2, gain(ac, 0.7), body.gain);
  const howlF = filt(ac, 'bandpass', 480, 9);
  const howl = gain(ac, 0.8);
  chain(n, howlF, howl, g);
  const sweep = osc(ac, 'sine', 0.09);
  chain(sweep, gain(ac, 220), howlF.frequency);
  chain(gust1, gain(ac, 0.4), howl.gain);
  for (const s of [n, gust1, gust2, sweep]) s.start();
  return {
    src: [n, gust1, gust2, sweep],
    g,
    set: (a, x) => howl.gain.setTargetAtTime(0.4 + 1.4 * x, a.currentTime, 1),
  };
}
// MAYDAY：空氣呼吸器裡急促的呼吸（供氣閥吸氣的嘶聲＋較低的吐氣）
function makeBreath(ac: AudioContext): AmbVoice {
  const g = voiceOut(ac);
  const s = loopNoise(
    ac,
    ambBake(ac, 3.6, (ch, sr) => {
      const rnd = ambRnd(6151);
      const puff = (t0: number, dur: number, amp: number, k: number): void => {
        const a = Math.floor(t0 * sr),
          n = Math.floor(dur * sr);
        let lp = 0;
        for (let i = 0; i < n && a + i < ch.length; i++) {
          lp += (rnd() * 2 - 1 - lp) * k;
          ch[a + i] += lp * amp * Math.pow(Math.sin((Math.PI * i) / n), 0.7);
        }
      };
      for (const t of [0.05, 1.85]) {
        puff(t, 0.62, 0.75, 0.75);
        puff(t + 0.78, 0.8, 1.5, 0.16);
      }
    }),
  );
  chain(s, filt(ac, 'lowpass', 4200), filt(ac, 'highpass', 220), g);
  s.start();
  return { src: [s], g };
}
/** 分軌聲部：每一軌各自循環，set 的強度 x 就是同時開幾軌（多出來的保持靜音） */
function layered(ac: AudioContext, bufs: AudioBuffer[], out: AudioNode): Pick<AmbVoice, 'src' | 'set'> {
  const gs: GainNode[] = [],
    src: AudioBufferSourceNode[] = [];
  for (const b of bufs) {
    const s = loopNoise(ac, b),
      g = ac.createGain();
    g.gain.value = 0;
    chain(s, g, out);
    s.start();
    gs.push(g);
    src.push(s);
  }
  return {
    src,
    set: (c, x) => gs.forEach((g, i) => g.gain.setTargetAtTime(i < Math.floor(x) ? 1 : 0, c.currentTime, 0.25)),
  };
}
// 119 受理台：還沒接的電話鈴（電子顫音，響 1 秒停 2 秒），遠近不一；強度就是幾支在響（最多 3 支）
function makePhones(ac: AudioContext): AmbVoice {
  const g = voiceOut(ac),
    lp = filt(ac, 'lowpass', 3400);
  lp.connect(g);
  const bufs = (
    [
      [0.2, 0.6, 1150],
      [1.4, 0.42, 980],
      [2.3, 0.3, 1270],
    ] as const
  ).map(([off, amp, f]) =>
    ambBake(ac, 3, (ch, sr, len) => {
      const i0 = Math.floor(off * sr),
        n = Math.floor(sr);
      for (let k = 0; k < n; k++) {
        const tri = Math.floor((k / sr) * 32) % 2 ? 1 : 1.22;
        const e = Math.min(1, k / (sr * 0.01), (n - k) / (sr * 0.01));
        ch[(i0 + k) % len] += Math.sin((2 * Math.PI * f * tri * k) / sr) * amp * e;
      }
    }),
  );
  return { ...layered(ac, bufs, lp), g };
}
// 119 受理台：鍵盤敲擊與偶爾的無線電靜噪一直有；通話聲依處理中案件數，一件就一個人在講（最多 5 人）
function makeDesk(ac: AudioContext): AmbVoice {
  const g = voiceOut(ac),
    lp = filt(ac, 'lowpass', 3200),
    hp = filt(ac, 'highpass', 100);
  chain(lp, hp, g);
  const dur = 11,
    rnd = ambRnd(6143);
  const talk = [0, 1, 2, 3, 4].map((p) =>
    ambBake(ac, dur, (ch, sr) => {
      const f0 = p % 2 ? 210 + rnd() * 40 : 115 + rnd() * 30,
        t0 = rnd() * 3,
        amp = 0.18 + rnd() * 0.12;
      speak(ch, sr, t0, 2 + rnd() * 3, rnd, f0, amp);
      speak(ch, sr, t0 + 5.5, 2 + rnd() * 2.5, rnd, f0, amp);
    }),
  );
  const keys = loopNoise(
    ac,
    ambBake(ac, dur, (ch, sr) => {
      // 鍵盤：一串串短促的喀喀聲
      for (let t = 0.4; t < dur - 1; t += 0.8 + rnd() * 1.6) {
        const m = 4 + Math.floor(rnd() * 10);
        for (let k = 0; k < m; k++) burst(ch, sr, t + k * (0.07 + rnd() * 0.08), 0.006, 0.35 + rnd() * 0.2, rnd);
      }
      burst(ch, sr, 3.7, 0.12, 0.25, rnd);
      burst(ch, sr, 8.9, 0.12, 0.25, rnd);
    }),
  );
  chain(keys, lp);
  keys.start();
  const t = layered(ac, talk, lp);
  return { src: [keys, ...t.src], g, set: t.set };
}

export const AMB_SPEC_SCENE: Record<AmbKey2, [number, (ac: AudioContext) => AmbVoice]> = {
  radio: [0.07, makeRadio],
  crowd: [0.11, makeCrowd],
  smoke: [0.035, makeSmoke],
  hydr: [0.1, makeHydr],
  rsaw: [0.08, (ac) => makeSaw(ac, 165, 3800, 0)],
  csaw: [0.09, (ac) => makeSaw(ac, 108, 1900, 62)],
  boat: [0.1, makeBoat],
  rain: [0.1, makeRain],
  wind: [0.1, makeWind],
  breath: [0.12, makeBreath],
  phones: [0.015, makePhones],
  desk: [0.024, makeDesk],
};
