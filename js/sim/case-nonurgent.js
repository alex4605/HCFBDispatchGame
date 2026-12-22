// 非緊急來電：亂罵、癲癇已醒、代叫疑裝病、失智長者來電。增聘派遣員會協助研判（約八成準），
// 但多數仍以派車確認為主；到場確認無緊急需求就改為「簽署拒送」，救護車不後送
'use strict';

const DISP_HINT_ACC = 0.8; // 增聘派遣員研判非緊急來電的準確率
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
 * 非緊急來電與酒醉路倒的受理對話；回傳 true 表示已處理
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

/** 非緊急來電的回撥查證；回傳 null 表示不是這類案件 */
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
    evalNurseTriage(inc);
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
