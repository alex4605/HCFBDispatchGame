// 救護車車內畫面：哪些案件看得到、演到哪一步，以及案件面板、車輛資料與示範的 HTML
// 有「5G 遠距救護車」才有車內畫面，點了這件救護或這輛救護車就會出現；只讀案件狀態、不用 rng()，不影響處置與送醫
// 接續檔：amb-cabin-case.js（各類個案的步驟與文字）、amb-cabin-draw.js（車廂俯視圖）、amb-cabin-room.js（車廂格局與同行者）、
// amb-cabin-care.js（處置與人員）、
// amb-cabin-off.js（到場與到院下車）、amb-cabin-screen.js（監視器與 12 導程）、amb-cabin-form.js（CPR 與救護紀錄表）
'use strict';

const AMBC_DEMO_SEC = 6; // 示範每一步幾秒

/** 12 導程的判讀，由現場的 EMT-P 說明 @type {Record<string, string>} */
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
/**
 * 車內畫面的一格狀態
 * @typedef {object} AmbcState
 * @property {string} ty 哪一套（見 AMBC_PLAN） @property {AmbcStep[]} steps 這件要演的步驟
 * @property {string} k 步驟代號，wait 為病人還沒上車、go 為前往現場 @property {number} i steps 的索引，wait 是 -1 @property {number} p 這一步做到幾成
 * @property {number} id 病人外觀的編號 @property {any} pt civLook 的選項 @property {any} vs 指揮中心看得到的生命徵象
 * @property {boolean} o2 血氧低，正在給氧 @property {boolean} awake 清醒、能對答 @property {boolean} kid @property {boolean} crit
 * @property {Set<string>} tags @property {string} imp 現場判讀的診斷 @property {{ at: string[], open?: 1, fix?: 1, burn?: 1 }} hurt
 * @property {[string[], string[]]} st ST 段上升與下降的導程 @property {string} say 判讀的話 @property {boolean} tele 由醫療指導醫師群組判讀
 * @property {string[]} ids 已執行的醫囑 @property {string[]} rx 其中的給藥與處置 @property {boolean} gave 在現場就給了（scene-orders.js），車上改成追蹤反應 @property {string[]} held 因禁忌暫緩的
 * @property {string[]} olmc 經線上醫療指導才執行的 @property {boolean} iv
 * @property {string} rhy OHCA 心律 @property {boolean} shk 可電擊 @property {number} shocks @property {boolean} lucas
 * @property {string} hosp @property {string} prep 請醫院準備的團隊 @property {string} addr
 * @property {number} men 後車廂有幾位救護員 @property {boolean} als @property {boolean} drive 車子在走
 * @property {number} back 去程坐後座的人數 @property {boolean} prep2 去程先備器材（ALS 案件）
 * @property {ReturnType<typeof ambcFit>} fit 車廂配備 @property {EmsKin | null} kin 同行親友 @property {boolean} cop 員警同車戒護
 * @property {string} pack 長背板、抽吸式固定擔架或 SKED（見 emsPack）
 * @property {string} said 親友報案時說過的話
 */

/** 各欄位的預設值 @type {AmbcState} */
const AMBC_BASE = {
  ty: 'med',
  steps: [],
  k: 'wait',
  i: -1,
  p: 0,
  id: 12,
  pt: {},
  vs: null,
  o2: false,
  awake: true,
  kid: false,
  crit: false,
  tags: new Set(),
  imp: '',
  hurt: { at: [] },
  st: [[], []],
  say: '',
  tele: false,
  ids: [],
  rx: [],
  gave: false,
  held: [],
  olmc: [],
  iv: false,
  rhy: '',
  shk: false,
  shocks: 0,
  lucas: false,
  hosp: '收治醫院',
  prep: '急救室',
  addr: '',
  men: 2,
  als: false,
  drive: false,
  back: 0,
  prep2: false,
  fit: { lv: 1, bed: 'std', mon: 'aed12', lock: false, gear: [] },
  kin: null,
  cop: false,
  pack: '',
  said: '',
};
/** 示範用的個案：前壁心肌梗塞，NTG 還在線上醫療指導階段 @type {AmbcState} */
const AMBC_DEMO = {
  ...AMBC_BASE,
  ty: 'acs',
  steps: [...AMBC_PLAN.acs, AMBC_OFF],
  pt: { fem: 0, old: 1, coat: '#7d9db5' },
  vs: { hr: 104, bp: '138/84', sp: 95, bt: 36.4, av: 'A' },
  crit: true,
  tags: new Set(['acs', 'stemi']),
  imp: '急性前壁心肌梗塞',
  st: EMS_DX_LEADS.stemiAnt,
  say: AMBC_READ.stemiAnt,
  ids: ['aspirin_po', 'ntg_sl'],
  rx: ['Aspirin 300 mg PO', 'Nitroglycerin SL'],
  olmc: ['Nitroglycerin SL'],
  prep: '心導管室',
  als: true,
  fit: { lv: 2, bed: 'elec', mon: 'portable', lock: true, gear: ['airway', 'trauma', 'cooler', 'ultrasound'] },
  kin: { r: '太太', fem: 1, old: 1, back: 0, call: 1 },
  said: '他胸口悶了快半小時',
};
/** 示範播放：at 為起點（秒），hold 為暫停時停在第幾秒，null 是播放中 @type {{ at: number, hold: number | null }} */
const ambcDemo = { at: 0, hold: null };

/** 這件的車廂裡會不會有病人：救護案、已到場查明，明顯死亡與惡作劇不算 @param {any} inc */
function ambcCase(inc) {
  const d = inc && KIND[inc.k];
  if (!d || !inc.rev || !inc.pm || inc.pm.cc === undefined || inc.pm.fake || d.fake || d.prank || d.tac) return false;
  if (d.cls === '救助' || !inc.phs.includes('車內照護')) return false;
  return !emsCaseTags(inc).dead;
}

/** 畫面跟著哪一輛救護車：送醫的優先，再來是現場的 EMT-P 車、前往中的 @param {any} inc */
function ambcCar(inc) {
  const L = onScene(inc).filter(isAmb),
    on = L.filter((x) => x.st === 'work');
  return (
    L.find((x) => x.st === 'tx' || x.st === 'give') ||
    on.find((x) => x.tp) ||
    on[0] ||
    L.find((x) => x.st === 'go') ||
    null
  );
}

/** 這趟路走到幾成；車子塞住時不倒退。鍵是車輛與去程或送醫 @type {Map<string, { inc: number, n: number, q: number }>} */
const AMBC_FAR = new Map();
function ambcFar(u) {
  const key = u.id + u.st,
    left = u.path ? u.path.length : 0,
    old = AMBC_FAR.get(key),
    // 送醫有計時（txT），讀檔後也接得上；去程用看過最長的剩餘路程
    n0 = u.st === 'tx' ? left + (u.txT || 0) * (CODE[u.code] || CODE['91']).s : left,
    same = !!old && old.inc === u.inc && left <= old.n * 1.5,
    n = Math.max(1, n0, same ? old.n : 0),
    q = Math.max(same ? old.q : 0, 1 - left / n);
  AMBC_FAR.set(key, { inc: u.inc, n, q });
  return Math.min(0.999, q);
}

/** 路程的幾成 → 第幾步與那一步的進度 @param {number} q @param {AmbcStep[]} L */
function ambcStepAt(q, L) {
  const on = L.filter((x) => x.w > 0),
    sum = on.reduce((a, x) => a + x.w, 0);
  let a = 0;
  for (const x of on) {
    const w = x.w / sum;
    if (q < a + w || x === on[on.length - 1]) return { i: L.indexOf(x), p: Math.max(0, Math.min(1, (q - a) / w)) };
    a += w;
  }
  return { i: 0, p: 0 };
}

/** 現場處置做到幾成 → 在現場就演的步驟；還沒輪到是 wait @param {number} f 開始處置到出發的幾成 @param {AmbcStep[]} L */
function ambcSceneAt(f, L) {
  let at = { i: -1, p: 0 };
  L.forEach((x, i) => {
    if (x.on && f >= x.on[0]) at = { i, p: Math.min(1, (f - x.on[0]) / (x.on[1] - x.on[0])) };
  });
  return at;
}

/** 去程：前座兩人，三人編組時一人在後座；ALS 案件由後座的人先備器材 @param {any} inc @param {any} u @returns {AmbcState} */
function ambcGoState(inc, u) {
  const back = Math.max(0, (u.crew || 2) - 2);
  return {
    ...AMBC_BASE,
    ty: 'go',
    steps: AMBC_PLAN.go,
    k: 'go',
    i: 0,
    p: ambcFar(u),
    addr: addrText(inc),
    fit: ambcFit(u),
    men: 0,
    als: !!u.tp,
    drive: !(u.turn > 0),
    back,
    prep2: back > 0 && u.mode === 'ALS',
  };
}

/** 病人的外觀，和現場擔架上的是同一個人 @param {any} inc @param {any} u @param {string} dx */
function ambcWho(inc, u, dx) {
  const seed = u.id * 7 + 3,
    pt = { ...tacEmsWho(inc, seed) };
  if (/^p[A-Z]/.test(dx)) Object.assign(pt, { kid: 1, old: 0, teen: 0, tod: AMBC_TOD.has(dx) ? 1 : pt.tod });
  else if (dx in AMBC_FEM) Object.assign(pt, { fem: AMBC_FEM[dx], old: 1 });
  return { id: seed, pt };
}

/** 案件（或指定的救護車）現在的車內畫面 @param {any} inc @param {any} [u0] @returns {AmbcState | null} */
function ambcState(inc, u0) {
  if (!inc) return null;
  const main = ambcCar(inc),
    u = u0 || main;
  if (!u) return null;
  if (u.st === 'go') return ambcGoState(inc, u);
  // 剛到場先演下車；還沒查明前車廂是空的
  if (u.st === 'work' && isEmsCase(inc) && (!inc.rev || (ambcOutP(u) < 1 && !u.load))) return ambcOutState(inc, u);
  if ((u.st !== 'work' && u.st !== 'tx' && u.st !== 'give') || !ambcCase(inc)) return null;
  // 支援的車沒有載病人
  if (u.st === 'give' && u.hpt && !u.hpt.length) return null;
  const M = MED[inc.pm.cc],
    O = emsAppliedOrders(inc),
    rd = O.read,
    // 照現場的判讀演，看錯時不透露
    tags = rd.read !== rd.dx && EMS_DX_READ_TAGS[rd.read] ? new Set(EMS_DX_READ_TAGS[rd.read]) : emsCaseTags(inc).tags,
    imp = emsShownDx(inc).imp,
    ty = ambcType(inc, tags, imp),
    shown = vsShown(inc),
    raw = inc.pm.roscVs || inc.pm.vs2 || inc.pm.vs1 || M,
    who = ambcWho(inc, u, rd.dx),
    given = [...O.ids, ...O.ciGiven.map((x) => x.id)].filter((id) => !AMBC_NOT_RX.has(id)),
    // 兒童的劑量照體重，不寫成人劑量
    nm = (/** @type {string} */ n) => (who.pt.kid ? n.replace(/ \d.*$/, '（依體重）') : n),
    rx = given.map((x) => nm(emsOrderName(x))),
    end = u.st === 'tx' && u.path && u.path[u.path.length - 1],
    H = end && HOSP.find((h) => h.x[0] === end[0] && h.x[1] === end[1]),
    hf = H || hospFor(inc.ax, inc.ay, inc).h,
    crit = isEmsCritical(inc) || M.lv >= 1;
  /** @type {AmbcState} */
  const s = {
    ...AMBC_BASE,
    ...who,
    ty,
    kid: !!who.pt.kid,
    crit,
    tags,
    imp,
    hurt: (ty === 'inj' || ty === 'trauma') && AMBC_HURT[imp] ? AMBC_HURT[imp] : { at: [] },
    vs: shown && shown.v,
    o2: ty !== 'ohca' && !!raw.sp && raw.sp < 90,
    awake: !inc.pm.ohca && raw.av === 'A',
    // 只有 EMT-2 時由醫師群組判讀，心電圖照實際波形畫；其餘照現場目前的判讀，和立繪卡一致
    st: EMS_DX_LEADS[rd.src === 'tele' ? rd.dx : rd.read || ''] || EMS_DX_LEADS[tags.has('stemi') && !rd.read ? 'stemiAnt' : 'none'], // prettier-ignore
    say:
      rd.src === 'tp'
        ? '先照現場看到的波形處理，到院前再做一張比對。'
        : (rd.src === 'tele' ? '醫療指導醫師群組回覆：' : '') +
          (AMBC_READ[rd.read || ''] || '波形不典型，先照「' + imp + '」的方向處理。'),
    tele: rd.src === 'tele',
    ids: given,
    rx,
    // 胸痛要先做完 12 導程、急產在車上接生、OHCA 每幾分鐘重複給藥，這三種在車上給
    gave: ty !== 'acs' && ty !== 'birth' && ty !== 'ohca',
    held: O.held.slice(),
    olmc: (O.olmc || []).map(nm).filter((/** @type {string} */ n) => rx.includes(n)),
    fit: ambcFit(u),
    kin: emsKin(inc),
    cop: emsEscort(inc),
    pack: emsPack(inc, who.id, u.vstats),
    said: ambcSaid(inc),
    // 有身體病因的危急個案才打點滴；情緒危機沒有病況標籤
    iv: M.lv >= 1 && !who.pt.kid && !tags.has('agitation') && [...tags].some((x) => x !== 'crit'),
    rhy: inc.pm.ohcaRhythm || 'asystole',
    shk: !!inc.pm.ohcaShockable,
    shocks: inc.pm.ohcaShocks || 0,
    lucas: onScene(inc).some((x) => x.vstats && x.vstats.lucasOn),
    hosp: hf ? hf.n : '後送醫院',
    prep: emsPrepTeam(inc, M) || '急救室',
    men: (u.crew || 0) >= 3 ? 2 : 1,
    als: !!u.tp && !u.volEms,
    drive: u.st === 'tx',
  };
  s.steps = ambcPlan(s);
  const f = inc.dur ? (inc.work || 0) / inc.dur : 0,
    go = inc.phs.indexOf('車內照護') / inc.phs.length;
  // 病人只上一輛車，其他救護車的車廂是空的
  if (u.st === 'tx') Object.assign(s, ambcStepAt(ambcFar(u), s.steps));
  else if (u.st === 'give') Object.assign(s, { i: s.steps.length - 1, p: ambcOffP(u) });
  else if (u === main) Object.assign(s, ambcSceneAt(f / go, s.steps));
  s.k = s.i < 0 ? 'wait' : s.steps[s.i].k;
  return s;
}

/** 親友可以照著說的病史：報案時的第二句，太長或有旁白的不用 @param {any} inc */
function ambcSaid(inc) {
  const s = emsKinSaid(inc)[1] || '';
  return s.length <= 24 && !/[（）「」]/.test(s) ? s.replace(/^他|^她/, '') : '';
}

/** 示範播到哪裡 @param {number} t 秒 @returns {AmbcState} */
function ambcDemoState(t) {
  const L = AMBC_DEMO.steps,
    n = L.length * AMBC_DEMO_SEC,
    e = ambcDemo.hold === null ? (((t - ambcDemo.at) % n) + n) % n : ambcDemo.hold,
    i = Math.min(L.length - 1, Math.floor(e / AMBC_DEMO_SEC)),
    k = L[i].k;
  return { ...AMBC_DEMO, k, i, p: e / AMBC_DEMO_SEC - i, drive: k !== 'load' && k !== 'off' };
}

/** 車廂裡的對話泡泡：who 為 man 救護員、pt 病人或 kin 親友 @param {AmbcState} s @returns {{ who: string, s: string } | null} */
function ambcTalk(s) {
  const b = ambcTalkOf(s);
  return b && { who: b[0], s: b[1] };
}

/** 醫師現在有沒有連線：只有正在執行「線上醫療指導」的醫囑時才有 @param {AmbcState} s */
const ambcDocOn = (s) => s.k === 'rx' && s.olmc.length > 0;

/** 步驟列與說明（畫布以外的部分）；demo 為 true 時步驟可以點 @param {AmbcState} s @param {boolean} demo */
function ambcInfoHTML(s, demo) {
  const where =
      s.k === 'go'
        ? s.drive
          ? '前往現場'
          : '準備出動'
        : s.drive
          ? '往' + s.hosp + '途中'
          : s.k === 'off'
            ? '抵達' + s.hosp
            : '救護車停在現場',
    bar = s.steps.length > 1;
  return (
    '<div class="ambc-steps"' +
    (bar ? '' : ' hidden') +
    '>' +
    (bar ? s.steps : [])
      .map((x, i) => {
        const cls = i < s.i ? 'done' : i === s.i ? 'on' : '';
        return demo
          ? '<button type="button" class="' + cls + '" data-ambc="' + i + '" title="' + x.n + '" aria-label="' + x.n + '"></button>' // prettier-ignore
          : '<i class="' + cls + '" title="' + x.n + '"></i>';
      })
      .join('') +
    '</div><div class="ambc-now"><b>' +
    (s.i >= 0 ? s.steps[s.i].n : '病人還沒上車') +
    '</b>' +
    (demo
      ? '<button type="button" data-ambc="play">' + (ambcDemo.hold === null ? '⏸ 暫停' : '▶ 播放') + '</button>'
      : '<span class="sub">' + esc(where) + '</span>') +
    '</div><div class="ambc-doc' +
    (ambcDocOn(s) ? ' on' : '') +
    '">' +
    (ambcDocOn(s)
      ? portraitHqAvatarSVG('med_dir', 46) +
        '<div><span class="ambc-tag">● 視訊中</span><span class="sub">線上醫療指導</span><p>' +
        esc(
          s.p < 0.45
            ? '我看一下病人的狀況和生命徵象。'
            : s.gave
              ? '收到，' + s.olmc.join('、') + ' 已經給了。繼續觀察，有變化馬上說。'
              : '可以執行：' + s.olmc.join('、') + '。給完再量一次血壓。',
        ) +
        '</p></div>'
      : '<div><p>' + esc(ambcNote(s)) + '</p></div>') +
    '</div>' +
    (ambcWith(s) ? '<div class="sub">' + esc(ambcWith(s)) + '</div>' : '')
  );
}

/** 誰跟車、坐哪裡 @param {AmbcState} s */
function ambcWith(s) {
  if (s.i < 0 || s.ty === 'go' || s.k === 'off') return '';
  return [
    s.kin ? (s.kin.back ? '後座' : '副駕駛座') + '：' + s.kin.r + (s.kin.back ? '陪同' : '，說明病史') : '',
    s.cop ? '後座：員警一名戒護就醫' : '',
  ]
    .filter(Boolean)
    .join('　');
}

/** 這輛車有沒有車內鏡頭：核定「5G 遠距救護車」以後，本市的救護車才有 @param {any} u */
const ambcHas = (u) => !!u && !u.ma && !!emsProtoEnsure().unlocked.tele5g;

/** 一塊車內畫面 @param {AmbcState | null} s */
function ambcBoxHTML(s) {
  if (!s) return '';
  return (
    fh('ambcab', '救護車車內', 1) +
    '<div class="stnwrap"><canvas class="ambc" id="ambCabin"></canvas></div>' +
    ambcInfoHTML(s, false) +
    '</div>'
  );
}

/** 案件面板的車內畫面：查明前只有救護案的去程 @param {any} inc */
function ambcPanelHTML(inc) {
  return ambcBoxHTML(inc && isEmsCase(inc) && ambcHas(ambcCar(inc)) ? ambcState(inc) : null);
}

/** 車輛資料的車內畫面：點了這輛救護車才有 @param {any} u */
function ambcUnitHTML(u) {
  return ambcBoxHTML(isAmb(u) && u.inc != null && ambcHas(u) ? ambcState(findInc(u.inc), u) : null);
}

/** 預立醫囑科技樹「5G 遠距救護車」說明裡的示範 */
function ambcDemoHTML() {
  ambcDemo.at = performance.now() / 1000;
  ambcDemo.hold = null;
  return (
    '<div class="ems-insp-sec">車內畫面示範：胸痛（疑似心肌梗塞）</div>' +
    '<div><div class="stnwrap"><canvas class="ambc" id="ambCabinDemo"></canvas></div><div id="ambcInfo">' +
    ambcInfoHTML(ambcDemoState(ambcDemo.at), true) +
    '</div><div class="sub">核定後，點選救護案或救護車才看得到車內與即時生命徵象；執行「線上醫療指導」的醫囑時，醫師改用視訊連線。</div></div>'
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
    const u = selU ? findUnit(selU) : null,
      inc = u ? findInc(u.inc) : findInc(sel),
      s = inc && ambcHas(u || ambcCar(inc)) ? ambcState(inc, u || undefined) : null;
    if (s) ambcPaint(live, s, t);
  }
  if (demo) {
    const s = ambcDemoState(t);
    ambcPaint(demo, s, t);
    morph(document.getElementById('ambcInfo'), ambcInfoHTML(s, true));
  }
}
