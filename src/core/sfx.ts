// 指揮中心與戰術音效系統（Web Audio 即時合成，零外掛音檔）
// 119 進線提示音、重大事件警報（MAYDAY／閃燃／爆燃／結構／衝突昇階）、無線電重要節點短音，並與警笛（tac-siren.js）共用音量與主開關

export type SfxChannel = 'call' | 'alert' | 'radio' | 'fx' | 'chat';
export type SfxToggleTarget = SfxChannel | 'siren' | 'flash';
export type SfxNote = readonly [
  startSec: number,
  durSec: number,
  freqHz: number,
  endFreqHz?: number,
  wave?: OscillatorType,
  gainMult?: number,
];

export interface SfxState {
  on: boolean;
  vol: number;
  call: boolean;
  alert: boolean;
  radio: boolean;
  fx: boolean;
  chat: boolean;
  ctx: AudioContext | null;
  cd: Record<string, number>;
  unlocked: boolean;
  /** 標題畫面背景的示範現場：這一幀的模擬與繪圖不出聲 */
  hush: boolean;
}

interface LegacyAudioHost {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
  SIREN?: { on: boolean; v?: { size: number } };
  sirenSyncGain?: () => void;
  sirenStopAll?: () => void;
  sirenToggle?: () => void;
  SKYFX?: { on: boolean };
  skyFxToggle?: () => void;
  chatFlush?: () => void;
}

function audioHost(): LegacyAudioHost {
  return globalThis as unknown as LegacyAudioHost;
}

let chatFlushHook: (() => void) | null = null;

export function registerChatFlush(fn: () => void): void {
  chatFlushHook = fn;
}

export const SFX_KEY = 'hcfb.sfx';

export const SFX: SfxState = {
  on: true,
  vol: 0.7,
  call: true,
  alert: true,
  radio: true,
  fx: true,
  chat: true,
  ctx: null,
  cd: {},
  unlocked: false,
  hush: false,
};

function sfxLoad(): void {
  try {
    const raw = localStorage.getItem(SFX_KEY);
    if (!raw) return;
    const d: unknown = JSON.parse(raw);
    if (d && typeof d === 'object') {
      const rec = d as Record<string, unknown>;
      if (typeof rec.on === 'boolean') SFX.on = rec.on;
      if (typeof rec.vol === 'number' && Number.isFinite(rec.vol)) SFX.vol = Math.max(0.1, Math.min(1, rec.vol));
      if (typeof rec.call === 'boolean') SFX.call = rec.call;
      if (typeof rec.alert === 'boolean') SFX.alert = rec.alert;
      if (typeof rec.radio === 'boolean') SFX.radio = rec.radio;
      if (typeof rec.fx === 'boolean') SFX.fx = rec.fx;
      if (typeof rec.chat === 'boolean') SFX.chat = rec.chat;
    }
  } catch {
    // localStorage 不可用或資料損毀時沿用預設值
  }
}

export function sfxSave(): void {
  try {
    localStorage.setItem(
      SFX_KEY,
      JSON.stringify({
        on: SFX.on,
        vol: +SFX.vol.toFixed(2),
        call: SFX.call,
        alert: SFX.alert,
        radio: SFX.radio,
        fx: SFX.fx,
        chat: SFX.chat,
      }),
    );
  } catch {
    // 忽略隱私模式或儲存空間限制錯誤
  }
}

export function sfxCtx(): AudioContext | null {
  if (SFX.ctx) return SFX.ctx;
  const host = audioHost();
  const AC = host.AudioContext || host.webkitAudioContext;
  if (!AC) return null;
  try {
    SFX.ctx = new AC();
  } catch {
    SFX.ctx = null;
  }
  return SFX.ctx;
}

export function sfxUnlock(): void {
  SFX.unlocked = true;
  if (SFX.ctx && SFX.ctx.state !== 'running') {
    SFX.ctx.resume().catch(() => {});
  }
}

export function initSfx(): void {
  sfxLoad();
  if (typeof document !== 'undefined') {
    document.addEventListener('pointerdown', sfxUnlock);
    // iPhone 的觸控要放開手指才算操作，按下時還不能開聲音；切出去再回來也要重新開
    document.addEventListener('pointerup', sfxUnlock);
    document.addEventListener('keydown', sfxUnlock);
  }
}

export function sfxReady(ch?: SfxChannel, cdMs?: number, cdKey?: string): AudioContext | null {
  if (!SFX.on || !SFX.unlocked || SFX.hush) return null;
  if (ch && !SFX[ch]) return null;
  const now = performance.now();
  const k = cdKey || ch || 'all';
  if (cdMs && now - (SFX.cd[k] || 0) < cdMs) return null;
  const ac = sfxCtx();
  if (!ac || ac.state !== 'running') return null;
  SFX.cd[k] = now;
  return ac;
}

/** 產生固定種子短雜訊緩衝（純確定性，不消耗模擬 rng） */
export function sfxNoiseBuf(ac: AudioContext, durSec: number, seed0: number, decayPow?: number): AudioBuffer {
  const sr = ac.sampleRate || 44100;
  const len = Math.max(64, Math.floor(sr * durSec));
  const buf = ac.createBuffer(1, len, sr);
  const ch = buf.getChannelData(0);
  let sd = seed0 >>> 0 || 1337;
  const pw = decayPow || 1;
  for (let i = 0; i < len; i++) {
    sd = (sd * 1664525 + 1013904223) >>> 0;
    const env = Math.pow(1 - i / len, pw);
    ch[i] = ((sd / 0xffffffff) * 2 - 1) * env;
  }
  return buf;
}

/** 播放一組短合成音符：notes 為 [startSec, durSec, freqHz, endFreqHz?, wave?, gainMult?] */
export function sfxSeq(ac: AudioContext, notes: readonly SfxNote[], baseGain?: number): void {
  const t0 = ac.currentTime + 0.008;
  const master = ac.createGain();
  master.gain.value = (baseGain || 0.14) * SFX.vol;
  master.connect(ac.destination);
  for (const n of notes) {
    const st = t0 + n[0];
    const dur = n[1];
    const f0 = n[2];
    const f1 = n[3] || f0;
    const wave: OscillatorType = n[4] || 'sine';
    const gm = n[5] || 1;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(f0, st);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, st + dur);
    g.gain.setValueAtTime(0.0001, st);
    g.gain.linearRampToValueAtTime(gm, st + Math.min(0.014, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(st);
    osc.stop(st + dur + 0.02);
  }
}

/** 119 新進線提示音（依火警／重大案件／一般勤務區分音色），只響一次；同時進線幾通在點開案件時由 sfxRings 播 */
export function sfxCall(lv: number, cat?: string): void {
  const ac = sfxReady('call', 1500);
  if (!ac) return;
  let one: SfxNote[];
  let gain: number;
  if (lv >= 3 || cat === '重大') {
    one = [
      [0, 0.11, 784, 784, 'triangle', 1],
      [0.12, 0.11, 988, 988, 'triangle', 1],
      [0.24, 0.22, 1175, 1175, 'triangle', 1.05],
    ];
    gain = 0.13;
  } else if (cat === '火警') {
    one = [
      [0, 0.13, 659, 659, 'triangle', 0.95],
      [0.14, 0.2, 880, 880, 'triangle', 1],
    ];
    gain = 0.12;
  } else {
    one = [
      [0, 0.09, 698, 698, 'sine', 0.85],
      [0.1, 0.14, 880, 880, 'sine', 0.78],
    ];
    gain = 0.1;
  }
  sfxSeq(ac, one, gain);
}

/** 點開還沒派遣的案件：同時進線幾通，電話就響幾聲 */
export function sfxRings(n: number): void {
  const ac = sfxReady('call', 400, 'rings');
  if (ac) sfxSeq(ac, sfxRingNotes(n), 0.08);
}

/** 電話響 n 聲的音符：每聲是約四分之一秒的電子顫音，聲與聲之間明顯停頓 */
export function sfxRingNotes(n: number): SfxNote[] {
  const out: SfxNote[] = [];
  for (let i = 0; i < Math.max(1, Math.round(n || 1)); i++)
    for (let k = 0; k < 6; k++) out.push([i * 0.5 + k * 0.04, 0.045, k % 2 ? 1400 : 1150, undefined, 'sine', 0.8]);
  return out;
}

/** 重大事件警報音（danger: MAYDAY／閃燃／爆燃／崩塌／衝突昇階；warn: 一般警示） */
export function sfxAlert(kind?: string): void {
  const ac = sfxReady('alert', 1800);
  if (!ac) return;
  if (kind === 'danger') {
    sfxSeq(
      ac,
      [
        [0, 0.1, 960, 740, 'sawtooth', 0.72],
        [0.13, 0.1, 960, 740, 'sawtooth', 0.72],
        [0.26, 0.16, 960, 680, 'sawtooth', 0.78],
      ],
      0.11,
    );
  } else {
    sfxSeq(
      ac,
      [
        [0, 0.1, 760, 760, 'triangle', 0.8],
        [0.13, 0.14, 620, 620, 'triangle', 0.75],
      ],
      0.1,
    );
  }
}

/** 無線電重要節點短音（prio=1 里程碑雙響，prio=0 輕微通話提示） */
export function sfxRadio(prio?: number | boolean): void {
  const ac = sfxReady('radio', prio ? 1200 : 3600);
  if (!ac) return;
  if (prio) {
    sfxSeq(
      ac,
      [
        [0, 0.045, 1046, 1046, 'sine', 0.7],
        [0.06, 0.07, 1318, 1318, 'sine', 0.8],
      ],
      0.08,
    );
  } else {
    sfxSeq(ac, [[0, 0.032, 1240, 1180, 'sine', 0.55]], 0.065);
  }
}

export function sfxSetMaster(on: boolean): void {
  SFX.on = !!on;
  sfxSave();
  const host = audioHost();
  if (typeof host.sirenSyncGain === 'function') host.sirenSyncGain();
  if (!SFX.on && typeof host.sirenStopAll === 'function') host.sirenStopAll();
}

export function sfxSetVol(v: number | string): void {
  SFX.vol = Math.max(0.1, Math.min(1, Number(v) || 0.7));
  sfxSave();
  const host = audioHost();
  if (typeof host.sirenSyncGain === 'function') host.sirenSyncGain();
}

export function sfxToggleChannel(ch: string): void {
  const host = audioHost();
  if (ch === 'siren') {
    if (typeof host.sirenToggle === 'function') host.sirenToggle();
    return;
  }
  if (ch === 'flash') {
    if (typeof host.skyFxToggle === 'function') host.skyFxToggle();
    return;
  }
  if (ch === 'call' || ch === 'alert' || ch === 'radio' || ch === 'fx' || ch === 'chat') {
    SFX[ch] = !SFX[ch];
    sfxSave();
    if (ch === 'chat' && !SFX.chat) {
      if (chatFlushHook) chatFlushHook();
      else if (typeof host.chatFlush === 'function') host.chatFlush();
    }
  }
}

/** 遊戲選單「聲音與畫面」的內容 */
export function sfxPanelHTML(): string {
  const host = audioHost();
  const sirOn = host.SIREN ? host.SIREN.on : true;
  const pct = Math.round(SFX.vol * 100);
  const row = (k: SfxToggleTarget, label: string, desc: string, on: boolean): string =>
    '<div class="sfxr"><div><b>' +
    label +
    '</b><div class="sub">' +
    desc +
    '</div></div><button data-sfxtog="' +
    k +
    '" class="' +
    (on ? 'on' : '') +
    '">' +
    (on ? '開啟' : '關閉') +
    '</button></div>';
  return (
    '<div id="sfxPanel"><div class="sfxr"><div><b>總開關</b><div class="sub">一鍵靜音所有指揮中心與戰術音效</div></div>' +
    '<button data-sfxmaster="1" class="' +
    (SFX.on ? 'on' : '') +
    '">' +
    (SFX.on ? '開啟' : '已靜音') +
    '</button></div>' +
    '<div class="sfxvol"><span>主音量</span><input id="sfxVol" type="range" min="10" max="100" step="5" value="' +
    pct +
    '"><b class="mono">' +
    pct +
    '%</b></div>' +
    '<div class="sfxlist">' +
    row('call', '119 進線提示音', '新案件進線時提示一次；點開還沒派遣的案件時，同時進線幾通就響幾聲', SFX.call) +
    row('alert', '緊急事件警報', 'MAYDAY、閃燃、爆燃、建物快倒塌、現場衝突升高', SFX.alert) +
    row('radio', '無線電按鍵與救命器', '按下無線電的短音、交 PASSKEY 進場的提示聲', SFX.radio) +
    row('chat', '背景無線電通聯', '指揮中心與現場的背景通話聲；情況危急時，說話會變快、變高，雜訊也變重', SFX.chat) +
    row('fx', '現場動作與結案音效', '破門、氣瓶快用完的警報、出水、槍聲、救出民眾與結案', SFX.fx) +
    row(
      'siren',
      '警笛與分隊出勤鈴',
      '戰術畫面與地圖放到最大時的警笛（到場後關閉），以及分隊的出勤鈴（救護、救助是雙音，火警較急促）',
      sirOn,
    ) +
    row('flash', '畫面震動與閃光', '地震搖晃、雷雨閃電，以及戰術畫面的閃燃與爆炸', host.SKYFX ? host.SKYFX.on : true) +
    '</div>' +
    '<div class="sfxtest"><button data-sfxtest="call">進線</button><button data-sfxtest="alert">警報</button><button data-sfxtest="ptt">拍馬音</button><button data-sfxtest="chat">通聯</button><button data-sfxtest="mayday">危急通聯</button><button data-sfxtest="st_fire">火警鈴</button><button data-sfxtest="st_ems">救護鈴</button><button data-sfxtest="passkey">PASS</button><button data-sfxtest="lowair">殘壓</button><button data-sfxtest="breach">破門</button><button data-sfxtest="clear">結案</button></div></div>'
  );
}
