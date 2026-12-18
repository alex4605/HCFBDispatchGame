// 戰術與戰略模式背景無線電通聯：以 Web Audio 程序化合成「偽語音」（共振峰母音＋聲調曲線＋子音雜訊），
// 再經無線電頻寬濾波、輕度失真、底噪與靜噪尾音處理；聽得出在講話、刻意聽不清內容，避免干擾玩家判讀。
// 由 radio() 觸發，戰術畫面播放本案、戰略模式播放指揮中心通聯；不消耗模擬 rng、不影響確定性。

import { SFX, sfxCtx, sfxNoiseBuf } from './sfx';

export interface ChatOptions {
  bg?: boolean;
  strat?: number;
  urgent?: boolean;
  stress?: number;
}

export interface ChatStressSpec {
  rateMul: number;
  pitchMul: number;
  fkMul: number;
  bedGain: number;
  tailGain: number;
  tailDur: number;
  drive: number;
  lfoHz: number;
  lfoSpan: number;
  lfoDepth: number;
  pauseMul: number;
  volBoost: number;
}

export interface ChatQueueItem {
  cs: string;
  s: string;
  opt: ChatOptions | null;
}

export interface ChatState {
  q: ChatQueueItem[];
  busy: boolean;
  nextAt: number;
  timer: ReturnType<typeof setTimeout> | null;
}

export interface ChatVoice {
  f0: number;
  rate: number;
  fk: number;
}

export interface ChatSyllable {
  p?: number;
  v?: number;
  tn?: number;
  c?: boolean;
  d?: number;
}

interface LegacyChatterHost {
  paused?: boolean;
  mgmtHeld?: () => boolean;
  SIREN?: { v?: { size: number } };
}

function chatterHost(): LegacyChatterHost {
  return globalThis as unknown as LegacyChatterHost;
}

export const CHAT: ChatState = {
  q: [],
  busy: false,
  nextAt: 0,
  timer: null,
};

// 通聯緊張度 0（例行）／1（緊急）／2（高危失控）對應的語速、音高、失真與無線電靜噪雜訊參數
export const CHAT_STRESS_SPEC: ReadonlyArray<ChatStressSpec> = [
  {
    rateMul: 1,
    pitchMul: 1,
    fkMul: 1,
    bedGain: 0.06,
    tailGain: 0.42,
    tailDur: 0.11,
    drive: 2.6,
    lfoHz: 7,
    lfoSpan: 6,
    lfoDepth: 0.18,
    pauseMul: 1,
    volBoost: 1,
  },
  {
    rateMul: 1.16,
    pitchMul: 1.1,
    fkMul: 1.03,
    bedGain: 0.11,
    tailGain: 0.56,
    tailDur: 0.14,
    drive: 3.0,
    lfoHz: 11,
    lfoSpan: 7,
    lfoDepth: 0.22,
    pauseMul: 0.78,
    volBoost: 1.08,
  },
  {
    rateMul: 1.34,
    pitchMul: 1.22,
    fkMul: 1.07,
    bedGain: 0.18,
    tailGain: 0.74,
    tailDur: 0.18,
    drive: 3.5,
    lfoHz: 15,
    lfoSpan: 8,
    lfoDepth: 0.26,
    pauseMul: 0.56,
    volBoost: 1.22,
  },
];

// 高危失控通聯關鍵詞（MAYDAY、低氣壓／殘壓、閃燃／爆燃、員警或消防同仁負傷、交火／槍擊、爆炸／倒塌／撤離）
export const CHAT_CRIT_RE =
  /MAYDAY|求救|受困火場|低氣壓|殘壓|氣瓶見底|氣瓶不足|閃燃|爆燃|全面燃燒|轟燃|員警負傷|警員負傷|員警中彈|隊員負傷|同仁負傷|同仁倒地|同仁失聯|倒地|交火|槍聲|開火|開槍|持槍|爆炸|倒塌|坍塌|緊急撤退|立即撤離|全面撤出|火勢失控|突破防線|失去意識|OHCA|心跳停止|沒呼吸/i;

// 緊急升壓通聯關鍵詞（火勢擴大、高溫濃煙、急需增援、水源告急、重傷失血、受困待救）
export const CHAT_URG_RE =
  /火勢猛烈|猛烈燃燒|火勢擴大|延燒|高溫|熱輻射|濃煙密布|能見度極差|能見度接近零|急需|緊急|請求增援|請求支援|快沒水|水壓下降|供水中斷|無水|受困|救命|大出血|休克|命危|危急|失聯|衝突升高|持械|逼近|壓制不住/i;

/** 判讀通聯緊張等級：0 例行、1 緊急、2 高危失控（不消耗模擬 rng） */
export function chatStress(s: string, opt?: ChatOptions | null): 0 | 1 | 2 {
  let lv: 0 | 1 | 2 = 0;
  if (opt && typeof opt.stress === 'number') {
    if (opt.stress >= 2) lv = 2;
    else if (opt.stress >= 1) lv = 1;
  } else if (opt && opt.urgent) {
    lv = 1;
  }
  const txt = String(s || '');
  if (CHAT_CRIT_RE.test(txt)) return 2;
  if (lv < 1 && CHAT_URG_RE.test(txt)) return 1;
  return lv;
}

// 普通話母音共振峰近似值（F1, F2, F3）
export const CHAT_VOW: ReadonlyArray<readonly [number, number, number]> = [
  [800, 1300, 2600],
  [300, 2300, 3000],
  [330, 850, 2400],
  [500, 1900, 2600],
  [550, 950, 2500],
  [300, 1900, 2500],
  [520, 1400, 2500],
];

// 四聲＋輕聲音高曲線（相對於說話者基頻的倍率：起、中、迄）
export const CHAT_TONE: ReadonlyArray<readonly [number, number, number]> = [
  [1.18, 1.18, 1.16],
  [0.98, 1.06, 1.22],
  [0.94, 0.8, 0.98],
  [1.24, 1.06, 0.82],
  [1.0, 0.96, 0.92],
];

export function chatHash(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619) >>> 0;
  return h || 1;
}

/** 呼號 → 說話者聲線（基頻、語速、共振峰偏移），同一呼號固定同一個聲音 */
export function chatVoice(cs?: string): ChatVoice {
  const h = chatHash(cs || '台');
  const disp = cs === '受理' || cs === '安民';
  return {
    f0: disp ? 205 + (h % 30) : 98 + (h % 70),
    rate: 0.9 + ((h >>> 8) % 25) / 100,
    fk: disp ? 1.14 : 0.94 + ((h >>> 16) % 14) / 100,
  };
}

/** 文字 → 音節序列（每字一個音節，標點為停頓，英數字串視為 1～3 音節），最多約 3 秒 */
export function chatSyllables(s: string, seed = 0): ChatSyllable[] {
  let sd = seed >>> 0;
  const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 0xffffffff;
  const out: ChatSyllable[] = [];
  let tot = 0;
  const txt = String(s || '').replace(/[（(][^）)]*[）)]/g, '');
  for (const ch of txt) {
    if (tot > 3.1) break;
    if (/[，。、！？；：,.!?;:…—]/.test(ch)) {
      if (out.length && !out[out.length - 1].p) {
        const p = /[。！？!?]/.test(ch) ? 0.26 : 0.15;
        out.push({ p });
        tot += p;
      }
      continue;
    }
    if (/\s/.test(ch)) continue;
    const d = 0.1 + rnd() * 0.07;
    out.push({ v: Math.floor(rnd() * CHAT_VOW.length), tn: Math.floor(rnd() * 5), c: rnd() < 0.38, d });
    tot += d;
  }
  while (out.length && out[out.length - 1].p) out.pop();
  return out;
}

/** 合成並播放一段通聯；回傳整段長度（秒），未播放回傳 0 */
export function chatSpeak(cs: string, s: string, opt?: ChatOptions | null): number {
  const host = chatterHost();
  if (host.paused) return 0;
  if (typeof host.mgmtHeld === 'function' && host.mgmtHeld()) return 0;
  const ac = sfxCtx();
  if (!ac || ac.state !== 'running') return 0;
  const vc = chatVoice(cs);
  const stress = chatStress(s, opt);
  const sp = CHAT_STRESS_SPEC[stress];
  const seed = chatHash(cs + '|' + s);
  const syl = chatSyllables(s, seed);
  if (!syl.length) return 0;
  let sd = seed ^ 0x9e3779b9;
  const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 0xffffffff;
  const sirenOn = Boolean(host.SIREN && host.SIREN.v && host.SIREN.v.size > 0);
  const volMul = opt && opt.bg && stress < 2 ? 0.56 : opt && opt.strat ? 0.8 : 1;
  const t0 = ac.currentTime + 0.03;

  const out = ac.createGain();
  out.gain.value = 0.12 * SFX.vol * (sirenOn ? 0.7 : 1) * volMul * sp.volBoost;
  out.connect(ac.destination);
  const flut = ac.createGain();
  flut.gain.value = Math.max(0.65, 1 - sp.lfoDepth);
  flut.connect(out);
  const lfo = ac.createOscillator();
  const lfoG = ac.createGain();
  lfo.frequency.value = sp.lfoHz + rnd() * sp.lfoSpan;
  lfoG.gain.value = sp.lfoDepth;
  lfo.connect(lfoG);
  lfoG.connect(flut.gain);
  const ws = ac.createWaveShaper();
  const curve = new Float32Array(256);
  const drive = sp.drive;
  for (let i = 0; i < 256; i++) {
    const x = (i / 255) * 2 - 1;
    curve[i] = Math.tanh(x * drive) / Math.tanh(drive);
  }
  ws.curve = curve;
  ws.connect(flut);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 3000;
  lp.Q.value = 0.9;
  lp.connect(ws);
  const hp = ac.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 350;
  hp.Q.value = 0.8;
  hp.connect(lp);

  const src = ac.createOscillator();
  src.type = 'sawtooth';
  const vg = ac.createGain();
  vg.gain.value = 0;
  src.connect(vg);
  const fm = [0, 1, 2].map((k) => {
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = k === 0 ? 5 : 8;
    const g = ac.createGain();
    g.gain.value = k === 0 ? 1.5 : k === 1 ? 1.1 : 0.45;
    vg.connect(bp);
    bp.connect(g);
    g.connect(hp);
    return bp;
  });
  const nb = sfxNoiseBuf(ac, 0.08, seed, 0.6);

  let t = t0 + 0.07;
  const f0 = vc.f0 * sp.pitchMul;
  const rate = vc.rate * sp.rateMul;
  const fk = vc.fk * sp.fkMul;
  src.frequency.setValueAtTime(f0, t0);
  for (let i = 0; i < syl.length; i++) {
    const sy = syl[i];
    if (sy.p) {
      t += (sy.p * sp.pauseMul) / rate;
      continue;
    }
    const d = (sy.d || 0.12) / rate;
    const tn = CHAT_TONE[sy.tn || 0];
    // 高危緊張時語尾不再自然下沉，反而帶出急促緊繃感
    const dec = stress >= 2 ? 0.98 + (0.05 * i) / syl.length : 1 - (0.12 * i) / syl.length;
    const V = CHAT_VOW[sy.v || 0];
    if (sy.c) {
      const n = ac.createBufferSource();
      n.buffer = nb;
      const nh = ac.createBiquadFilter();
      nh.type = 'highpass';
      nh.frequency.value = 1800 + rnd() * 1600;
      const ng = ac.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(0.55 + stress * 0.08, t + 0.008);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      n.connect(nh);
      nh.connect(ng);
      ng.connect(hp);
      n.start(t);
      n.stop(t + 0.06);
      t += 0.028 * sp.pauseMul;
    }
    vg.gain.setValueAtTime(0.0001, t);
    vg.gain.linearRampToValueAtTime(0.32 + stress * 0.03, t + 0.014);
    vg.gain.setValueAtTime(0.3 + stress * 0.03, t + d * 0.7);
    vg.gain.linearRampToValueAtTime(0.0001, t + d);
    src.frequency.setValueAtTime(f0 * tn[0] * dec, t);
    src.frequency.linearRampToValueAtTime(f0 * tn[1] * dec, t + d * 0.5);
    src.frequency.linearRampToValueAtTime(f0 * tn[2] * dec, t + d);
    for (let k = 0; k < 3; k++) fm[k].frequency.setTargetAtTime(V[k] * fk * (0.95 + rnd() * 0.1), t, 0.02);
    t += d + 0.012 * sp.pauseMul;
  }
  const tEnd = t;
  src.start(t0);
  src.stop(tEnd + 0.05);
  lfo.start(t0);
  lfo.stop(tEnd + 0.2);

  // 高危通聯提高底噪與靜噪尾音，模擬前線訊號干擾與急促鬆鍵
  const bedBuf = sfxNoiseBuf(ac, Math.min(4.5, tEnd - t0 + 0.2), seed ^ 77, 0.05 + stress * 0.035);
  const bed = ac.createBufferSource();
  bed.buffer = bedBuf;
  const bedG = ac.createGain();
  bedG.gain.setValueAtTime(0.0001, t0);
  bedG.gain.linearRampToValueAtTime(sp.bedGain, t0 + 0.02);
  bedG.gain.setValueAtTime(sp.bedGain, tEnd);
  bedG.gain.linearRampToValueAtTime(0.0001, tEnd + 0.035);
  bed.connect(bedG);
  bedG.connect(hp);
  bed.start(t0);
  bed.stop(tEnd + 0.06);
  const clk = ac.createBufferSource();
  clk.buffer = sfxNoiseBuf(ac, 0.006, seed ^ 5, 2 + stress * 0.35);
  const cg = ac.createGain();
  cg.gain.value = 0.5 + stress * 0.12;
  clk.connect(cg);
  cg.connect(hp);
  clk.start(t0);
  const tail = ac.createBufferSource();
  tail.buffer = sfxNoiseBuf(ac, sp.tailDur, seed ^ 9, 1.4 + stress * 0.45);
  const tg = ac.createGain();
  tg.gain.value = sp.tailGain;
  tail.connect(tg);
  tg.connect(hp);
  tail.start(tEnd + 0.02);
  return tEnd + sp.tailDur + 0.04 - ac.currentTime;
}

export function chatPump(): void {
  CHAT.timer = null;
  if (CHAT.busy || !CHAT.q.length) return;
  const now = performance.now();
  if (now < CHAT.nextAt) {
    CHAT.timer = setTimeout(chatPump, CHAT.nextAt - now + 5);
    return;
  }
  const m = CHAT.q.shift();
  if (!m) return;
  let dur: number;
  try {
    dur = chatSpeak(m.cs, m.s, m.opt);
  } catch {
    dur = 0;
  }
  if (dur <= 0) {
    if (CHAT.q.length) CHAT.timer = setTimeout(chatPump, 50);
    return;
  }
  CHAT.busy = true;
  const stress = chatStress(m.s, m.opt);
  let gapMin = m.opt && m.opt.bg ? 1800 : m.opt && m.opt.strat ? 1100 : 600;
  let gapSpan = m.opt && m.opt.bg ? 2200 : m.opt && m.opt.strat ? 1600 : 1400;
  if (stress >= 2) {
    gapMin = 240;
    gapSpan = 320;
  } else if (stress === 1) {
    gapMin = Math.round(gapMin * 0.65);
    gapSpan = Math.round(gapSpan * 0.65);
  }
  setTimeout(
    () => {
      CHAT.busy = false;
      CHAT.nextAt = performance.now() + gapMin + (chatHash(String(performance.now())) % gapSpan);
      chatPump();
    },
    dur * 1000 + 20,
  );
}

/** 排入一段背景通聯（同時只播一路，佇列最多 2 句；高危通聯可插隊直出、不被背景規則略過） */
export function chatSay(cs?: string, s?: string, opt?: ChatOptions | null): void {
  if (!SFX.on || !SFX.unlocked || !SFX.chat) return;
  const msg = String(s || '');
  const stress = chatStress(msg, opt);
  if (stress >= 2) {
    CHAT.q.unshift({ cs: String(cs || ''), s: msg, opt: opt || null });
    while (CHAT.q.length > 2) CHAT.q.pop();
    if (!CHAT.busy) {
      if (CHAT.timer) {
        clearTimeout(CHAT.timer);
        CHAT.timer = null;
      }
      CHAT.nextAt = 0;
      chatPump();
    }
    return;
  }
  if (opt && opt.bg && CHAT.q.some((m) => !m.opt || !m.opt.bg)) return;
  CHAT.q.push({ cs: String(cs || ''), s: msg, opt: opt || null });
  while (CHAT.q.length > 2) CHAT.q.shift();
  if (!CHAT.busy && !CHAT.timer) chatPump();
}

/** 離開戰術畫面或關閉頻道時清空待播佇列（正在播的那句自然結束） */
export function chatFlush(): void {
  CHAT.q.length = 0;
  if (CHAT.timer) clearTimeout(CHAT.timer);
  CHAT.timer = null;
}
