// 5G 救護車的車內畫面（雛形，先做胸痛）：哪些案件看得到、演到哪一步、每一步說什麼，以及面板的 HTML
// 只讀案件狀態、不用 rng()，不影響處置與送醫；醫囑說明裡的示範用同一套畫面，資料寫在 AMBC_DEMO
// 接續檔：amb-cabin-draw.js（車廂俯視圖）、amb-cabin-screen.js（監視器與 12 導程）
'use strict';

/**
 * 每一步：k 代號、n 名稱、w 占送醫路程的比例（load 在現場上車時演，不占路程）
 * @type {ReadonlyArray<{ k: string, n: string, w: number }>}
 */
const AMBC_STEPS = [
  { k: 'load', n: '上車固定', w: 0 },
  { k: 'lead', n: '貼電極片', w: 0.16 },
  { k: 'acq', n: '擷取 12 導程', w: 0.14 },
  { k: 'send', n: '5G 上傳', w: 0.1 },
  { k: 'read', n: '醫師判讀', w: 0.16 },
  { k: 'rx', n: '依醫囑處置', w: 0.18 },
  { k: 'call', n: '通知醫院', w: 0.12 },
  { k: 'watch', n: '持續監測', w: 0.14 },
];
/** 現場處置做到幾成時推病人上車（到 0.6 就出發送醫，見 PH.med 的「車內照護」） */
const AMBC_BOARD = [0.5, 0.6];
const AMBC_DEMO_SEC = 6; // 示範每一步幾秒

/** 醫師看完 12 導程說的話 @type {Record<string, string>} */
const AMBC_READ = {
  stemiAnt: 'V1 到 V4 的 ST 段上升，是前壁心肌梗塞。',
  stemiLat: 'I、aVL、V5、V6 的 ST 段上升，是側壁心肌梗塞。',
  stemiInf: 'II、III、aVF 的 ST 段上升，是下壁心肌梗塞。',
  stemiRv: '下壁 ST 段上升，加做的 V4R 也上升，右心室有影響。',
  stemiAvr: 'aVR 上升、其他導程廣泛下降，要小心左主幹病變。',
  stemiPost: 'V1 到 V3 下降，加做的 V7 到 V9 有上升，是後壁心肌梗塞。',
  nstemi: '有 ST 段下降，沒有明確上升，先當急性冠心症處理。',
  arWellens: 'V2、V3 的 T 波變化像 Wellens，左前降支可能很窄。',
  ad: '沒有 ST 段上升，兩手血壓又差很多，要小心主動脈剝離。',
  teleAmi: '這張是急性心肌梗塞，照流程處理。',
};
/** 報案時講明了性別的主訴，車上的病人要對得上（1 女、0 男） @type {Record<string, number>} */
const AMBC_FEM = { stemiAnt: 0, stemiLat: 0, stemiInf: 0, stemiRv: 1, stemiAvr: 0, ad: 0 };
/** 車上會做的胸痛醫囑；其餘醫囑（判讀、系統建置）不在這裡念 */
const AMBC_RX = ['aspirin_po', 'prasugrel', 'ntg_sl', 'fentanyl', 'atropine_iv', 'norepi', 'tcp', 'cpap_bipap', 'hfnc'];

/**
 * 車內畫面的一格狀態
 * @typedef {object} AmbcState
 * @property {string} k 步驟代號，wait 為病人還沒上車 @property {number} i AMBC_STEPS 的索引，wait 是 -1 @property {number} p 這一步做到幾成
 * @property {number} id @property {any} pt civLook 的選項 @property {any} vs 生命徵象 @property {[string[], string[]]} st ST 段上升與下降的導程
 * @property {string} say 判讀的話 @property {string[]} ids 已執行的醫囑 @property {string[]} rx @property {string[]} held 因禁忌暫緩的
 * @property {string} hosp @property {string} prep 請醫院準備的團隊 @property {number} men 後車廂有幾位救護員 @property {boolean} als @property {boolean} drive 車子在走
 */

/** 示範用的個案：前壁心肌梗塞 @type {Omit<AmbcState, 'k' | 'i' | 'p' | 'drive'>} */
const AMBC_DEMO = {
  id: 12,
  pt: { fem: 0, old: 1, coat: '#7d9db5' },
  vs: { hr: 104, bp: '138/84', sp: 95, bt: 36.4, av: 'A' },
  st: EMS_DX_LEADS.stemiAnt,
  say: AMBC_READ.stemiAnt,
  ids: ['aspirin_po', 'ntg_sl'],
  rx: ['Aspirin 300 mg PO', 'Nitroglycerin SL'],
  held: [],
  hosp: '收治醫院',
  prep: '心導管室',
  men: 2,
  als: true,
};
/** 示範播放：at 為起點（秒），hold 為暫停時停在第幾秒，null 是播放中 @type {{ at: number, hold: number | null }} */
const ambcDemo = { at: 0, hold: null };

/** 這件是不是有車內畫面的胸痛個案（OHCA 與明顯死亡不算） @param {any} inc */
function ambcCase(inc) {
  if (!inc || !inc.rev || !inc.pm || inc.pm.ohca || !vsStream(inc)) return false;
  const c = emsCaseTags(inc);
  return !c.dead && c.tags.has('acs');
}

/** 送醫走到幾成；車子塞住時不倒退 @type {Map<string, { t: number, q: number }>} */
const AMBC_FAR = new Map();
function ambcFar(u) {
  const t = u.txT || 0,
    left = (u.path ? u.path.length : 0) / (CODE[u.code] || CODE['91']).s,
    q = t / Math.max(0.1, t + left),
    old = AMBC_FAR.get(u.id),
    v = old && old.t <= t ? Math.max(old.q, q) : q;
  AMBC_FAR.set(u.id, { t, q: v });
  return Math.min(0.999, v);
}

/** 路程的幾成 → 第幾步與那一步的進度 @param {number} q */
function ambcStepAt(q) {
  let a = 0;
  for (let i = 1; i < AMBC_STEPS.length; i++) {
    const w = AMBC_STEPS[i].w;
    if (q < a + w || i === AMBC_STEPS.length - 1) return { i, p: Math.max(0, Math.min(1, (q - a) / w)) };
    a += w;
  }
  return { i: 1, p: 0 };
}

/** 案件現在的車內畫面 @param {any} inc @returns {AmbcState | null} */
function ambcState(inc) {
  if (!ambcCase(inc)) return null;
  const cars = onScene(inc).filter((x) => isAmb(x) && (x.st === 'work' || x.st === 'tx')),
    u = cars.find((x) => x.st === 'tx') || cars.find((x) => x.tp) || cars[0];
  if (!u) return null;
  const M = MED[inc.pm.cc],
    O = emsAppliedOrders(inc),
    rd = O.read,
    sd = emsShownDx(inc),
    dx = rd.read || '',
    // 只有 EMT-2 時由醫師判讀，心電圖照實際波形畫；其餘照現場目前的判讀，和立繪卡一致
    st = EMS_DX_LEADS[rd.src === 'tele' ? rd.dx : dx] || EMS_DX_LEADS[emsCaseTags(inc).tags.has('stemi') && !dx ? 'stemiAnt' : 'none'], // prettier-ignore
    f = inc.dur ? (inc.work || 0) / inc.dur : 0,
    [b0, b1] = AMBC_BOARD;
  let at = { i: -1, p: 0 };
  if (u.st === 'tx') at = ambcStepAt(ambcFar(u));
  else if (f >= b0) at = { i: 0, p: Math.min(1, (f - b0) / (b1 - b0)) };
  const end = u.st === 'tx' && u.path && u.path[u.path.length - 1],
    H = end && HOSP.find((h) => h.x[0] === end[0] && h.x[1] === end[1]),
    hf = H || hospFor(inc.ax, inc.ay, inc).h,
    ids = O.ids.concat(O.ciGiven.map((x) => x.id)).filter((id) => AMBC_RX.includes(id));
  return {
    k: at.i < 0 ? 'wait' : AMBC_STEPS[at.i].k,
    ...at,
    id: inc.id,
    pt: { fem: AMBC_FEM[rd.dx], old: rd.dx in AMBC_FEM ? 1 : undefined },
    vs: inc.pm.vs2 || inc.pm.vs1 || null,
    st,
    // EMT-P 沒有判讀複訓時，現場可能看錯；醫師不替這個判讀背書，也不透露對錯
    say:
      rd.src === 'tp'
        ? '心電圖收到了，先照現場的判讀處理，到院前再傳一張給我。'
        : AMBC_READ[dx] || '心電圖收到了，先照「' + sd.imp + '」的方向處理。',
    ids,
    rx: ids.map(emsOrderName),
    held: O.held.filter((n) => AMBC_RX.some((id) => emsOrderName(id) === n)),
    hosp: hf ? hf.n : '後送醫院',
    prep: emsPrepTeam(inc, M) || '急救室',
    men: (u.crew || 0) >= 3 ? 2 : 1,
    als: !!u.tp,
    drive: u.st === 'tx',
  };
}

/** 示範播到哪裡 @param {number} t 秒 @returns {AmbcState} */
function ambcDemoState(t) {
  const n = AMBC_STEPS.length * AMBC_DEMO_SEC,
    e = ambcDemo.hold === null ? (((t - ambcDemo.at) % n) + n) % n : ambcDemo.hold,
    i = Math.min(AMBC_STEPS.length - 1, Math.floor(e / AMBC_DEMO_SEC)),
    k = AMBC_STEPS[i].k;
  return { ...AMBC_DEMO, k, i, p: e / AMBC_DEMO_SEC - i, drive: k !== 'load' };
}

/** 視訊裡的醫師現在說什麼 @param {AmbcState} s */
function ambcDocSay(s) {
  switch (s.k) {
    case 'wait':
      return '我在線上。病人上車後，我就能從車內鏡頭看到。';
    case 'load':
      return '畫面看得到。先把病人固定好，再貼電極。';
    case 'lead':
      return 'V1、V2 貼在第四肋間，我從鏡頭幫你看位置。';
    case 'acq':
      return '請病人放鬆別動，車子開穩了再按擷取。';
    case 'send':
      return '心電圖正在進來，等我一下。';
    case 'read':
      return s.p < 0.4 ? '我看一下 ST 段。' : s.say;
    case 'rx':
      return (
        (s.rx.length ? '依醫囑執行：' + s.rx.join('、') + '。' : '先維持監測，不急著用藥。') +
        (s.held.length ? s.held.join('、') + ' 有禁忌，先不要給。' : '') +
        (s.ids.includes('ntg_sl') ? '給 NTG 前再量一次血壓。' : '')
      );
    case 'call':
      return s.hosp + '我來聯絡，請' + s.prep + '先準備。';
    default:
      return '快到院了，血壓和心律會一直傳給我，有變化馬上叫我。';
  }
}

/** 車廂裡的對話泡泡：who 為 man 救護員或 pt 病人 @param {AmbcState} s @returns {{ who: string, s: string } | null} */
function ambcTalk(s) {
  const clear = !!s.vs && s.vs.av === 'A',
    man = (/** @type {string} */ x) => ({ who: 'man', s: x });
  if (s.k === 'load') return s.p > 0.5 ? man('幫您把帶子扣好') : null;
  if (s.k === 'lead') return man('胸口貼幾片電極，會涼涼的');
  if (s.k === 'acq') return man('先不要動，也不要講話');
  if (s.k === 'send') return man('心電圖傳出去了');
  if (s.k === 'read') return clear ? { who: 'pt', s: '胸口還是很悶…' } : man('血壓再量一次');
  if (s.k === 'rx') {
    const L = [
      s.ids.includes('aspirin_po') ? '這個藥嚼碎再吞下去' : '',
      s.ids.includes('ntg_sl') ? '這顆含在舌下，不要吞' : '',
    ].filter(Boolean);
    return man(L.length ? L[Math.min(L.length - 1, Math.floor(s.p * L.length))] : '有不舒服馬上跟我說');
  }
  if (s.k === 'call') return man('醫院已經在準備了');
  if (s.k === 'watch') return man('快到醫院了，放輕鬆');
  return null;
}

/** 醫師視訊與步驟列（畫布以外的部分）；demo 為 true 時步驟可以點 @param {AmbcState} s @param {boolean} demo */
function ambcInfoHTML(s, demo) {
  const on = s.i >= 0 ? AMBC_STEPS[s.i].n : '病人還沒上車';
  return (
    '<div class="ambc-steps">' +
    AMBC_STEPS.map((x, i) => {
      const cls = i < s.i ? 'done' : i === s.i ? 'on' : '';
      return demo
        ? '<button type="button" class="' +
            cls +
            '" data-ambc="' +
            i +
            '" title="' +
            x.n +
            '" aria-label="' +
            x.n +
            '"></button>'
        : '<i class="' + cls + '" title="' + x.n + '"></i>';
    }).join('') +
    '</div><div class="ambc-now"><b>' +
    on +
    '</b>' +
    (demo
      ? '<button type="button" data-ambc="play">' + (ambcDemo.hold === null ? '⏸ 暫停' : '▶ 播放') + '</button>'
      : '<span class="sub">' + (s.drive ? '往' + esc(s.hosp) + '途中' : '救護車停在現場') + '</span>') +
    '</div><div class="ambc-doc">' +
    portraitHqAvatarSVG('med_dir', 46) +
    '<div><span class="ambc-tag">● 視訊中</span><span class="sub">醫療指導醫師</span><p>' +
    esc(ambcDocSay(s)) +
    '</p></div></div>'
  );
}

/** 案件面板的「5G 車內畫面」；不是胸痛個案或沒有 5G 時是空字串 @param {any} inc */
function ambcPanelHTML(inc) {
  const s = ambcState(inc);
  if (!s) return '';
  return (
    fh('ambcab', '5G 車內畫面', 1) +
    '<div class="stnwrap"><canvas class="ambc" id="ambCabin"></canvas></div>' +
    ambcInfoHTML(s, false) +
    '</div>'
  );
}

/** 預立醫囑科技樹「5G 遠距救護車」說明裡的示範 */
function ambcDemoHTML() {
  ambcDemo.at = performance.now() / 1000;
  ambcDemo.hold = null;
  return (
    '<div class="ems-insp-sec">車內畫面示範：胸痛（疑似心肌梗塞）</div>' +
    '<div><div class="stnwrap"><canvas class="ambc" id="ambCabinDemo"></canvas></div><div id="ambcInfo">' +
    ambcInfoHTML(ambcDemoState(ambcDemo.at), true) +
    '</div><div class="sub">核定後，胸痛個案送醫時會在案件面板出現；目前只做了胸痛。</div></div>'
  );
}

/** 示範的按鈕：play 播放或暫停，數字為跳到那一步 @param {string} v */
function ambcDemoAct(v) {
  const t = performance.now() / 1000,
    s = ambcDemoState(t),
    e = (s.i + s.p) * AMBC_DEMO_SEC;
  if (v !== 'play') {
    // 跳到那一步的開頭；暫停中就停在做到一半的樣子
    if (ambcDemo.hold === null) ambcDemo.at = t - +v * AMBC_DEMO_SEC;
    else ambcDemo.hold = (+v + 0.6) * AMBC_DEMO_SEC;
  } else if (ambcDemo.hold === null) ambcDemo.hold = e;
  else {
    ambcDemo.at = t - ambcDemo.hold;
    ambcDemo.hold = null;
  }
  drawAmbCabins();
}

/** 畫面上有車內畫面就更新：案件面板一張、示範一張 */
function drawAmbCabins() {
  const t = performance.now() / 1000,
    live = /** @type {HTMLCanvasElement | null} */ (document.getElementById('ambCabin')),
    demo = /** @type {HTMLCanvasElement | null} */ (document.getElementById('ambCabinDemo'));
  if (live) {
    const s = ambcState(findInc(sel));
    if (s) ambcPaint(live, s, t);
  }
  if (demo) {
    const s = ambcDemoState(t);
    ambcPaint(demo, s, t);
    morph(document.getElementById('ambcInfo'), ambcInfoHTML(s, true));
  }
}
