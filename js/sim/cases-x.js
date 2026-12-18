// 追加案類的模擬邏輯（資料在 js/data/kinds-more.js）
// 1) 無意義電話：亂罵、癲癇已醒、代叫疑裝病、失智長者來電。增聘派遣員會協助研判（約八成準），
//    但多數仍以派車確認為主；到場確認無緊急需求就改為「簽署拒送」，救護車不後送。
// 2) 轉報待命（高鐵行控／機場塔台）、收容人戒護就醫、出勤車禍傷者：依病況池抽主訴。
// 3) 鋰電池火警（廢車場、垃圾場、電動機車）：結案後可能復燃，稍後在原地再成案。
// 4) 救溺第一時間未尋獲：戰略（AI）用固定機率、戰術畫面看溺者是否被沖出下游，結案後轉「岸際搜索」。
//    岸際搜索沒派、逾時或提早結束：扣評鑑，並有中等機率引來議員關切。
// 5) 出勤車禍：依機率在車禍地點成立傷者案件；處理好壞影響士氣。
'use strict';

const SHORE_MISS_P = 0.3; // AI 處理救溺時，第一時間未尋獲的固定機率
const SHORE_K = /^(drown|swift|mob|kayak)$/;
const SHORE_POL_P = 0.55; // 岸際搜索沒做完時，議員關切的機率
const SHORE_QUIT_REP = 6;
const RELIGHT_P = { site: 0.4, car: 0.25 }; // 鋰電池復燃機率（電池堆／電動機車）
const UCRASH_P = { severe: 0.75, mild: 0.35 }; // 出勤車禍在現場成立傷者案件的機率
const DISP_HINT_ACC = 0.8; // 增聘派遣員研判無意義電話的準確率
const LI_CAR_DLG = [
  ['騎樓下一台電動機車在充電，突然冒煙噴火', '旁邊停了一整排機車，火越燒越大'],
  ['地下室機車停車格有台電動機車起火，一直有爆裂聲', '煙很濃，管理員已經在疏散'],
];

/** 依病況池抽主訴，回傳 MED 索引 */
function cxPickCc(pool) {
  let r = rng() * pool.reduce((s, x) => s + x[1], 0);
  for (const [im, w] of pool) {
    r -= w;
    if (r < 0) return medIdxByImp(im);
  }
  return medIdxByImp(pool[pool.length - 1][0]);
}

/** 危急主訴卻只派 BLS：升級為 ALS 救護車 */
function cxAlsUp(inc) {
  if (!inc.pm.als || inc.need.some((g) => g.als)) return;
  const gi = inc.need.findIndex((g) => g.k === 'ems');
  if (gi >= 0) inc.need[gi] = mkGroup('ems', inc.need[gi].n, 1, inc.need[gi].items);
}

/** makeInc 建立案件時：抽病況、決定是否為無意義電話、鋰電池變體 */
function caseXSpawn(inc, d) {
  const pm = inc.pm;
  if (d.ccPool && !d.call) {
    const ci = cxPickCc(d.ccPool);
    if (ci >= 0) {
      pm.cc = ci;
      pm.als = MED[ci].lv >= 1;
      pm.ohca = MED[ci].lv === 2;
      cxAlsUp(inc);
    }
  }
  if (d.ns) pm.ns = rng() < d.ns ? 1 : 0;
  // 轉報待命的旅客：一部分休息後好轉、拒絕送醫（危急者一律送）
  if (d.stby && !pm.als) pm.refuse = rng() < 0.25 ? 1 : 0;
  if (d.li) pm.li = 1;
  if (inc.k === 'carfire' && rng() < 0.3) {
    pm.li = 1;
    inc.nm = '電動機車火警（鋰電池）';
    pm.sc = pick(LI_CAR_DLG);
  }
  if (d.shore) pm.shore = 1;
  if (inc.k === 'tree') cxTreeBlock(inc);
  cxLangSpawn(inc, d);
}

/** 增聘派遣員的研判提示（約八成準） */
function cxDispHint(inc, add) {
  if (!S.cc || !(S.cc.disp >= 2) || inc.pm.ns === undefined) return;
  const right = rng() < DISP_HINT_ACC;
  const guessNs = right ? !!inc.pm.ns : !inc.pm.ns;
  inc.pm.dispHint = guessNs ? 'ns' : 'real';
  add(
    '台',
    guessNs
      ? '（派遣員協助研判）通話內容看起來沒有緊急需求，可以先回撥查證；依規定仍可派車確認。'
      : '（派遣員協助研判）背景聲音不太對，可能真的需要救護，建議直接派車。',
  );
}

/**
 * 無意義電話與酒醉路倒的受理對話；回傳 true 表示已處理
 * @param {any} inc @param {any} d @param {(w: string, s: string, f?: any) => void} add
 */
function nsLog(inc, d, add) {
  const pm = inc.pm;
  const M = pm.cc !== undefined ? MED[pm.cc] : null;
  const hi = !!(M && M.lv >= 1);
  if (d.call === 'rant') {
    add(
      '民',
      pick([
        '（口齒不清）你們消防局都在睡覺喔！我繳稅養你們欸',
        '（大吼）叫你們長官出來聽！上次救護車開那麼慢',
        '（一連串髒話）你們是不是都不用做事？',
      ]),
    );
    add('台', '先生，請問你現在需不需要救護？人在哪裡？');
    add(
      '民',
      pm.ns
        ? pick(['我沒事啦！我就是要罵你們', '你管我在哪裡（繼續罵）'])
        : pick(['我…我跌倒了頭在流血啦！都是你們害的', '頭撞到很痛啦，快點來']),
    );
    add('台', '（系統）以來電基地台與市話登記定位：' + inc.addr + '。', { addrLine: 1 });
    cxDispHint(inc, add);
    add('台', '我們會派救護人員過去確認你的狀況。');
    return true;
  }
  if (d.call === 'szawake') {
    add('民', pick(['我朋友剛剛倒在地上一直抽，口吐白沫！', '我媽在客廳突然全身抽搐，叫不回來']));
    add('台', '地址給我一下。');
    add('民', inc.addr + '。', { addrLine: 1 });
    add('台', d.q);
    add(
      '民',
      pm.ns
        ? pick(['啊…他醒了，現在坐起來說他沒事，叫我不要叫救護車', '停了停了，她醒了，說她有在吃藥，不用來了'])
        : hi
          ? '停下來了，可是叫不太醒，眼睛一直往上吊'
          : '醒了，可是講話怪怪的，好像搞不清楚自己在哪裡',
    );
    cxDispHint(inc, add);
    add('台', '先讓他側躺，不要塞東西到嘴巴，我們還是派救護車過去評估。');
    return true;
  }
  if (d.call === 'fakesick') {
    add(
      '民',
      pick([
        '我男朋友吵架吵到一半就倒下去，叫不醒！',
        '我同事說他胸口痛手麻，躺在地上不起來',
        '我兒子說他不舒服不能上學，躺在地上不動',
      ]),
    );
    add('台', '地址給我一下。');
    add('民', inc.addr + '。', { addrLine: 1 });
    add('台', d.q);
    add(
      '民',
      pm.ns
        ? pick(['…他眼睛好像有偷偷在動，可是叫他都不理', '我搖他他會皺眉頭，就是不講話'])
        : pick(['他一直喘，手指頭在抽筋', '他臉色很白，一直冒冷汗']),
    );
    cxDispHint(inc, add);
    add('台', '我們馬上派救護車，先讓他躺著，把衣服鬆開。');
    return true;
  }
  if (d.call === 'misdial') {
    add(
      '民',
      pick([
        '（年長者）喂？阿明嗎？我找阿明啦…',
        '（年長者）我家裡有人進來拿我的東西…',
        '（年長者）我要回家，我找不到我家…',
      ]),
    );
    add('台', '阿嬤，這裡是 119，你有沒有哪裡不舒服？你現在在哪裡？');
    add(
      '民',
      pm.ns
        ? '我沒有不舒服啊…我在家裡…你是誰？'
        : hi
          ? '我頭暈暈的…一直想睡…'
          : pick(['我跌倒了…站不起來…', '我好幾天沒吃東西了…']),
    );
    add('台', '（系統）以市話登記地址定位：' + inc.addr + '。', { addrLine: 1 });
    cxDispHint(inc, add);
    add('台', '阿嬤，我們派人過去看你，電話先不要掛。');
    return true;
  }
  if (d.call === 'drunkdn') {
    add(
      '民',
      pick([
        '騎樓有一個人躺在地上，旁邊都是酒瓶',
        '公車站有人倒在地上，一身酒味',
        '路邊有人趴在機車旁邊不動，好像喝醉了',
      ]),
    );
    add('台', '確切位置？');
    add('民', inc.addr + '附近。', { addrLine: 1 });
    add('台', d.q);
    add(
      '民',
      hi
        ? pick(['叫不太醒，頭旁邊地上好像有血', '打呼很大聲，怎麼叫都沒反應'])
        : pick(['推他會罵人，可是站不起來', '會哼兩聲，眼睛睜不開']),
    );
    add('台', '先不要搬動他，幫我看他有沒有在呼吸，我們馬上派救護車。');
    return true;
  }
  return false;
}

/** 無意義電話的回撥查證；回傳 null 表示不是這類案件 */
function nsCallback(inc) {
  const d = KIND[inc.k];
  const pm = inc.pm;
  const T = Math.max(0.5, S.t - inc.t0);
  const log = (s) => inc.log.push({ w: '台', s, t: T });
  const unmask = () => {
    if (!pm.unk) return;
    pm.unk = 0;
    pm.cbOk = 1;
    pm.als = !!pm.alsH;
    cxAlsUp(inc);
    if (typeof evalNurseTriage === 'function') evalNurseTriage(inc);
  };
  if (d.call === 'rant') {
    if (pm.ns && rng() < 0.6) {
      log('（回撥）對方仍在酒醉謾罵，表示沒有受傷、不需要救護');
      return { msg: '回撥查證：確認無救護需求，免派車', closePrank: true };
    }
    if (!pm.ns) {
      log('（回撥）對方說跌倒撞到頭，還在流血');
      unmask();
      return { msg: '回撥查證：對方確實受傷，應派車', closePrank: false };
    }
    log('（回撥）對方掛斷，無法確認');
    return { msg: '回撥查證：對方掛斷，無法確認', closePrank: false };
  }
  if (d.call === 'szawake') {
    if (pm.ns && rng() < 0.5) {
      log('（回撥）家屬說人已完全清醒、能正常對答，有固定服藥，堅持不用救護車');
      return { msg: '回撥查證：家屬確認已清醒並婉拒，免派車', closePrank: true };
    }
    log(pm.ns ? '（回撥）家屬說人醒了，但還在猶豫要不要送醫' : '（回撥）家屬說人還是叫不太醒');
    return { msg: '回撥查證：仍無法排除危險，建議派車', closePrank: false };
  }
  if (d.call === 'fakesick') {
    log('（回撥）報案人支吾其詞，說「你們來看就知道了」');
    return { msg: '回撥查證：無法確認真假，依規定派車', closePrank: false };
  }
  if (d.call === 'misdial') {
    if (pm.ns && rng() < 0.6) {
      log('（回撥）家屬接聽：長輩有失智，剛剛在玩電話，家人就在旁邊，沒事');
      return { msg: '回撥查證：家屬確認無需救護，免派車', closePrank: true };
    }
    if (!pm.ns && rng() < 0.5) {
      log('（回撥）鄰居過去查看，說長輩倒在客廳');
      unmask();
      return { msg: '回撥查證：鄰居確認長輩倒地，應派車', closePrank: false };
    }
    log('（回撥）電話無人接聽');
    return { msg: '回撥查證：無人接聽，無法確認（獨居長者建議派車訪視）', closePrank: false };
  }
  if (d.call === 'drunkdn') {
    log('（回撥）報案人已經離開現場，無法再確認');
    return { msg: '回撥查證：報案人已離開，無法確認', closePrank: false };
  }
  return null;
}

/** 改為免送醫：當事人拒送或確認無緊急需求 */
function cxNoTx(inc, u, s) {
  const pm = inc.pm;
  pm.noTx = 1;
  pm.als = false;
  pm.unk = 0;
  inc.phs = PH_NOTX.slice();
  inc.dur = Math.max(8, Math.round(inc.dur * 0.55));
  inc.work = Math.min(inc.work, inc.dur * 0.2);
  inc.need = inc.need.slice(0, 1);
  radio(inc, u.cs, s);
}

const NS_REVEAL = {
  rant: '到達現場，當事人酒醉情緒激動，無外傷、生命徵象穩定，拒絕送醫，已請警方協助勸離。',
  szawake: '到達現場，患者已完全清醒、可正常對答，生命徵象穩定，有癲癇病史並規律服藥，拒絕送醫，已衛教並請其簽署。',
  fakesick: '到達現場，患者對痛刺激有閃避反應，生命徵象正常，研判非急症；當事人拒絕送醫，已請家屬簽署拒送。',
  misdial: '到達現場，長者有失智病史，獨自在家無不適，已聯絡家屬返家照顧，並通報社會局關懷。',
};

/** 到場揭露；回傳 true 表示已處理（不走一般到場無線電） */
function caseXReveal(inc, u) {
  const d = KIND[inc.k];
  const pm = inc.pm;
  if (inc.k === 'schoolfood') cxSchoolReveal(inc, u);
  if (cxLangReveal(inc, u)) return true;
  if (pm.ns && NS_REVEAL[inc.k]) {
    inc.nm = d.n;
    cxNoTx(inc, u, NS_REVEAL[inc.k]);
    return true;
  }
  // 酒醉路倒：單純酒醉、清醒後拒絕送醫，交由警方
  if (inc.k === 'drunkdown' && pm.cc !== undefined && /^酒精中毒$/.test(MED[pm.cc].imp) && rng() < 0.4) {
    cxNoTx(inc, u, '到達現場，當事人酒醉但可對答，無外傷、生命徵象穩定，拒絕送醫，已請警方協助通知家屬。');
    return true;
  }
  if (d.stby && pm.refuse) {
    cxNoTx(
      inc,
      u,
      '到達現場，旅客由' +
        (inc.k === 'hsrmed' ? '站務人員' : '空服員') +
        '以輪椅推出，休息後好轉、生命徵象穩定，拒絕送醫，已請其簽署。',
    );
    return true;
  }
  // 救溺第一時間未尋獲（戰略 AI 處理）：岸際未見溺者，結案後轉岸際搜索
  if (SHORE_K.test(inc.k) && !inc.tac && !inc.train && !inc.sd && rng() < SHORE_MISS_P) {
    pm.swept = 1;
    pm.noTx = 1;
    pm.als = false;
    inc.dur = Math.max(10, Math.round(inc.dur * 0.5));
    radio(inc, u.cs, '到達現場，岸際與水面未見溺者，已標記最後目擊點，完成初期搜索後轉為岸際搜索。');
    return true;
  }
  return false;
}

/** 戰術畫面：溺者漂到下游邊界無處再漂，視為被沖走 */
function caseXSwept(inc, B, x) {
  inc.pm.swept = (inc.pm.swept || 0) + x.vic;
  B.vtot = Math.max(0, B.vtot - x.vic);
  x.vic = 0;
  x.drift = 0;
  radio(inc, '觀察員', '落水者已被水流沖出視線範圍，現場無法再目視，結束後轉為岸際搜索！');
}

/** 延後成案佇列（復燃、岸際搜索、車禍傷者） */
function cxQueue(k, x, y, delay, ov) {
  S.xq = S.xq || [];
  S.xq.push({ t: S.t + delay, k, x, y, ov: ov || null });
}
function caseXStep() {
  cxSignStep();
  if (!S.xq || !S.xq.length) return;
  for (let i = S.xq.length - 1; i >= 0; i--) {
    const q = S.xq[i];
    if (S.t < q.t) continue;
    S.xq.splice(i, 1);
    const ni = spawn({ k: q.k, where: (x, y) => Math.abs(x - q.x) + Math.abs(y - q.y) <= 4, ov: q.ov });
    if (ni && q.ov && q.ov.pmx) Object.assign(ni.pm, q.ov.pmx);
    // 由系統或本局車輛自動成案：受理紀錄改為系統訊息（不是民眾來電）
    if (ni && q.ov && q.ov.sys)
      ni.log = q.ov.sys.map((s, j) => ({ w: '台', s, t: j * 2.4, addrLine: j === 0 ? 1 : 0 }));
    if (ni && q.ov && q.ov.msg) msg = q.ov.msg;
  }
}

/** 結案時：復燃、岸際搜索、出勤車禍傷者的士氣 */
function caseXClose(inc) {
  const pm = inc.pm;
  if (inc.k === 'tree' && S.blk) for (const tk in S.blk) if (S.blk[tk] === inc.id) delete S.blk[tk];
  if (inc.train) return;
  if (pm.li && !pm.relit) {
    const p = KIND[inc.k] && KIND[inc.k].li ? RELIGHT_P.site : RELIGHT_P.car;
    if (rng() < p)
      cxQueue('scrapfire', inc.x, inc.y, 40 + rng() * 50, {
        nm: '鋰電池復燃（' + (inc.addr || '原地') + '）',
        sc: ['剛剛滅掉的電池堆又冒煙了，一直有爆裂聲', '消防車走了之後又燒起來，跟剛才同一個地方'],
        pmx: { relit: 1 },
        msg: '⚠ 鋰電池復燃：' + (inc.addr || '') + '原地再度起火，已成立案件',
      });
  }
  if (pm.swept && !pm.shoreDone) {
    pm.shoreDone = 1;
    cxQueue('shore', inc.x, inc.y, 2, {
      nm: '岸際搜索·溺者未尋獲（' + (inc.addr || '') + '）',
      sys: [
        '（系統）救溺案件溺者未尋獲，自動成立岸際搜索：最後目擊點 ' + (inc.addr || '原地') + '。',
        '（系統）家屬在岸邊等候，請派救生艇與人力持續岸際、水面搜索。',
      ],
      msg: '溺者未尋獲：已成立「岸際搜索」，請持續派員搜索，提早撤收可能引來議員關切',
    });
  }
  if (inc.k === 'shore') {
    const body = rng() < 0.85;
    radio(
      inc,
      '現場',
      body
        ? '岸際搜索於下游尋獲溺者遺體，已交付警方相驗並通知家屬。'
        : '搜索人員於下游岸邊尋獲溺者，尚有微弱呼吸，已交救護後送。',
    );
    if (typeof pubAdd === 'function') pubAdd(0.3, '岸際搜索持續到尋獲，家屬感謝');
  }
  if (pm.ucrash && typeof hrMorale === 'function') {
    const fast = S.t - inc.t0 < 150;
    hrMorale(fast ? 2 : 1);
  }
}

/** 逾時（沒派或沒做完）時：岸際搜索的議員關切、出勤車禍傷者的士氣 */
function caseXTimeout(inc) {
  if (inc.train) return;
  if (inc.k === 'shore') cxShorePol(inc, '岸際搜索逾時未完成');
  if (inc.pm.ucrash && typeof hrMorale === 'function') hrMorale(-4);
}

function cxShorePol(inc, why) {
  if (rng() >= SHORE_POL_P) return;
  if (typeof polAdd === 'function') polAdd(-3);
  if (typeof pubAdd === 'function') pubAdd(-0.6, why);
  const t = '議員關切：「溺者都還沒找到，消防局就收隊了？」';
  if (typeof uiToast === 'function') uiToast('議員關切', t + '（議會關係 -3）', 'err', 6000);
  msg = t + '（議會關係 -3）';
}

/** 玩家提早結束岸際搜索 */
function shoreQuit(inc) {
  if (!inc || inc.k !== 'shore') return false;
  S.rep -= SHORE_QUIT_REP;
  if (typeof statsRecord === 'function') statsRecord(inc, 0, -SHORE_QUIT_REP);
  release(inc, 0);
  S.inc.splice(S.inc.indexOf(inc), 1);
  msg = '已提早結束岸際搜索：' + inc.addr + '（評鑑 -' + SHORE_QUIT_REP + '）';
  cxShorePol(inc, '岸際搜索提早撤收');
  return true;
}

/** 出勤車禍：依嚴重度機率在車禍地點成立傷者案件，並先扣一點士氣（同仁受驚） */
function caseXCrash(u, severe) {
  if (typeof hrMorale === 'function') hrMorale(-1);
  if (typeof lodRiskCrash === 'function') lodRiskCrash(u, severe);
  if (rng() >= (severe ? UCRASH_P.severe : UCRASH_P.mild)) return;
  const trap = severe && rng() < 0.3;
  cxQueue(trap ? 'rtc' : 'ucrash', Math.round(u.x), Math.round(u.y), 1, {
    nm: trap ? '出勤車禍·對方受困' : '出勤車禍·現場傷者',
    sys: [
      '（' + u.cs + ' 回報）出勤途中發生交通事故，對方' + (trap ? '受困車內' : '倒地受傷') + '，請就近派遣。',
      '（系統）已依車輛 GPS 定位事故地點。',
    ],
    pmx: { ucrash: 1 },
    msg: '出勤車禍現場有傷者，已成立案件待派（處理好壞會影響士氣）',
  });
}

// ── 語言不通的報案（外籍旅客、移工、新住民） ──
const LANG_P = 0.04; // 一般地區
const LANG_P_HOT = 0.15; // 機場、地標（觀光客多）
const LANG_P_IND = 0.08; // 工業區（移工多）
const LANG_INTERP_T = 15; // 三方通譯花掉的受理時間
const LANG_SKIP = /^(ohca|doa|doacrime|dead)$/;

/** 依地區挑語言：觀光區偏旅客語言，工業區偏移工語言 */
function cxLangPick(tour, mig) {
  const ws = LANG.map((L) => L.w * (tour && L.tour ? 3 : 1) * (mig && !L.tour ? 3 : 1));
  let r = rng() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < LANG.length; i++) if ((r -= ws[i]) < 0) return LANG[i];
  return LANG[0];
}

/** 成案時判定是否語言不通；救護案嚴重度先遮起來（聽不懂就不知道多嚴重） */
function cxLangSpawn(inc, d) {
  const pm = inc.pm;
  if (d.cls !== '救護' && d.cls !== '火警') return;
  if (d.police || d.call || d.stby || d.prank || d.ns || d.lmkOnly || inc.train || inc.sd) return;
  if (pm.ohca || pm.dead || pm.ns || LANG_SKIP.test(inc.k)) return;
  const tour = inc.z === 'airport' || /^lmk/.test(inc.addrKind || '');
  const mig = inc.z === 'industry';
  if (rng() >= (tour ? LANG_P_HOT : mig ? LANG_P_IND : LANG_P)) return;
  const L = cxLangPick(tour, mig);
  pm.lang = { k: L.k, who: pick(L.who) };
  if (d.cls === '救護' && pm.cc !== undefined) {
    pm.unk = 1;
    pm.alsH = pm.als ? 1 : 0;
    pm.als = false;
    inc.need = inc.need.map((g) => (g.k === 'ems' && g.als ? mkGroup('ems', g.n, 0, g.items) : g));
  }
}

const cxLangOf = (inc) => (inc.pm.lang ? LANG.find((L) => L.k === inc.pm.lang.k) : null);

/** 受理紀錄改成外語：只聽得懂手機定位，其餘要靠通譯 */
function caseXLog(inc, d) {
  const L = cxLangOf(inc);
  if (!L) return;
  const pm = inc.pm;
  pm.langLog = inc.log;
  const lines = d.cls === '火警' ? L.fire : L.ems;
  const out = [];
  const add = (w, s, f) => out.push(Object.assign({ w, s, t: out.length * 2.4 }, f || {}));
  add('台', '119 消防隊，請說您的位置和狀況。');
  add('民', pick(lines));
  add('台', '您好，請問您在哪裡？Where are you?');
  add('民', pick(lines));
  add('台', '（系統）報案手機定位：' + (inc.addrCue || inc.addr || '定位中'), { addrLine: 1 });
  add('台', '報案人為' + pm.lang.who + '，講' + L.n + '，可轉接' + L.via + '。');
  inc.log = out;
  // 增聘派遣員能直接以英語問案
  if (L.k === 'en' && S.cc && S.cc.disp >= 2) langInterp(inc, true);
}

/** 轉接三方通譯：花一點受理時間，問出完整案情 */
function langInterp(inc, free) {
  const pm = inc && inc.pm;
  const L = pm && cxLangOf(inc);
  if (!L || pm.langOk) return null;
  pm.langOk = 1;
  if (!free) inc.left = Math.max(1, inc.left - LANG_INTERP_T);
  const T = Math.max(0.5, S.t - inc.t0);
  const push = (s) => inc.log.push({ w: '台', s, t: T });
  push(free ? '（派遣員改以英語問案）' : '（轉接' + L.via + '）');
  for (const e of pm.langLog || []) if (e.w !== '台' && !e.addrLine) push('（通譯）' + e.s);
  unkResolveCall(inc);
  const M = pm.cc !== undefined ? MED[pm.cc] : null;
  return (free ? '英語問案' : '三方通譯') + '完成' + (M ? '：' + M.n : '');
}

/** 到場：沒先通譯的，靠手勢與翻譯 App 了解；嚴重度到場才曉得 */
function cxLangReveal(inc, u) {
  const pm = inc.pm;
  const L = cxLangOf(inc);
  if (!L || pm.langOk || pm.langRev) return false;
  pm.langRev = 1;
  radio(inc, u.cs, '到達現場，當事人只能講' + L.n + '，以手勢與翻譯 App 溝通了解狀況。');
  return unkResolveScene(inc, u);
}

// ── 學校集體食物中毒：到場回報人數與檢傷 ──
function cxSchoolReveal(inc, u) {
  const pm = inc.pm;
  if (pm.sfN) return;
  const n = 12 + Math.floor(rng() * 24);
  const red = rng() < 0.3 ? 1 : 0;
  const yel = 2 + Math.floor(n * (0.1 + rng() * 0.1));
  pm.sfN = n;
  radio(
    inc,
    u.cs,
    '到達現場，學校護理師集合有症狀學生共 ' +
      n +
      ' 名，檢傷紅 ' +
      red +
      '、黃 ' +
      yel +
      '、綠 ' +
      (n - red - yel) +
      '，分區後送多家醫院，已通報衛生局、教育局。',
  );
}

// ── 強風招牌搖晃：拖太久會掉下來 ──
const SIGN_FALL_AT = 0.55; // 剩餘時間低於此比例仍未到場就掉落
const SIGN_HURT_P = 0.5;
function cxSignStep() {
  for (const inc of S.inc) {
    if (inc.k !== 'signfall' || inc.rev || inc.pm.fell || inc.left > inc.max * SIGN_FALL_AT) continue;
    inc.pm.fell = 1;
    if (rng() < SIGN_HURT_P) {
      const ci = medIdxByImp(pick(['頭部外傷', '四肢外傷']));
      if (ci >= 0) inc.pm.cc = ci;
      inc.need = inc.need.concat([mkGroup('ems', 1, 0, ['創傷處置'])]);
      inc.log.push({ w: '民', s: '招牌掉下來了！砸到一個路人，頭在流血！', t: Math.max(0.5, S.t - inc.t0) });
      inc.nm = '招牌掉落砸傷路人';
      pubAdd(-0.3, '招牌掉落砸傷路人');
      msg = '民眾再次來電：招牌已掉落，砸傷一名路人！請加派救護車';
    } else {
      inc.log.push({ w: '民', s: '招牌整片掉下來了，還好旁邊沒人。', t: Math.max(0.5, S.t - inc.t0) });
      msg = '民眾再次來電：招牌已掉落，無人受傷';
    }
  }
}

// ── 颱風路樹倒塌：封住周邊道路，處理完才通 ──
const TREE_SLOW = 0.3;
function cxTreeBlock(inc) {
  S.blk = S.blk || {};
  for (let dx = -1; dx <= 1; dx++)
    for (let dy = -1; dy <= 1; dy++) {
      const x = inc.ax + dx,
        y = inc.ay + dy;
      if (Math.abs(dx) + Math.abs(dy) <= 1 && cls(x, y)) S.blk[K(x, y)] = inc.id;
    }
}
/** 行車速度倍率：路樹還沒清掉就只能慢慢鑽過去 */
function cxRoadSlow(tk) {
  const id = S.blk && S.blk[tk];
  if (id === undefined) return 1;
  if (S.inc.some((i) => i.id === id)) return TREE_SLOW;
  delete S.blk[tk];
  return 1;
}
