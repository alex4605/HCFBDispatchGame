// 報案講不清楚：小朋友報案（家人不舒服／叫不醒）、惡作劇電話、SWATTING、謊報病情叫車代步
// - 真正病況在 spawn 抽好但不公開（unk），到場或「回撥查證」後才知道；到場發現危急再請求 ALS
// - 惡作劇與真的小朋友報案刻意長得很像：笑聲、斷線、講不出地址兩邊都有可能
// - 回撥查證：花 12 秒時限，可能得到大人接聽（揭露病況）、家長道歉（確認惡作劇）、網路電話無法回撥（SWATTING 常見）
'use strict';

/** @param {any} inc @param {any} d */
function unclearSpawn(inc, d) {
  const pm = inc.pm;
  if (d.ccPool) {
    let r = rng() * d.ccPool.reduce((s, x) => s + x[1], 0);
    let imp = d.ccPool[d.ccPool.length - 1][0];
    for (const [im, w] of d.ccPool) {
      r -= w;
      if (r < 0) {
        imp = im;
        break;
      }
    }
    const ci = medIdxByImp(imp);
    if (ci >= 0) {
      const M = MED[ci];
      pm.cc = ci;
      if (d.unk) {
        // 小朋友只說得出「不舒服」：嚴重度到場才知道
        pm.unk = 1;
        pm.alsH = M.lv >= 1 ? 1 : 0;
        pm.als = false;
        pm.ohca = false;
      } else {
        pm.als = M.lv >= 1 || !!d.lv;
        pm.ohca = M.lv === 2;
      }
    }
  }
  if (d.disguise) inc.nm = pick(d.disguise);
  // 說是叫不醒、無意識的惡作劇：需求和真的案件一樣要 ALS，不能從派遣建議看出是假的
  if (d.call === 'prank' && /叫不醒|無意識/.test(inc.nm)) inc.need = mkItems('ems', 1, 1);
  pm.kidRel = pick(['阿嬤', '阿公', '媽媽', '爸爸']);
}

/** 此刻對外的案名：到場查明前只講報案人說的，不洩漏是惡作劇或謊報 @param {any} inc */
function caseNm(inc) {
  const d = KIND[inc.k];
  if (!d) return inc.nm || '案件';
  if (d.disguise) return inc.nm || (inc.rev ? d.n : d.disguise[0]);
  return inc.rev ? inc.nm || d.n : d.n;
}

/**
 * 受理對話
 * @param {any} inc @param {any} d @param {(w: string, s: string, f?: any) => void} add
 */
function unclearLog(inc, d, add) {
  const pm = inc.pm;
  const rel = pm.kidRel || '阿嬤';
  const M = pm.cc !== undefined ? MED[pm.cc] : null;
  if (nsLog(inc, d, add)) return;
  if (d.call === 'kid' || d.call === 'kidU') {
    const age = 5 + Math.floor(rng() * 5);
    const U = d.call === 'kidU';
    add(
      '民',
      '（小朋友，約 ' +
        age +
        ' 歲）' +
        (U
          ? pick([
              '我' + rel + '叫不醒…他躺在地上都不動',
              rel + '睡在沙發上，我怎麼搖都不會醒',
              rel + '倒在廁所，叫他都不理我',
            ])
          : pick([
              rel + '說他很不舒服，一直躺著',
              rel + '說肚子痛，一直流汗',
              rel + '說頭很暈，不能起來',
              rel + '一直吐，說好難過',
            ])),
    );
    add('台', '小朋友你好勇敢，家裡還有其他大人嗎？');
    add('民', pick(['沒有，只有我跟' + rel, '爸爸去上班了…', '（哭）我不知道']));
    add('台', '你知道家裡的地址嗎？');
    add('民', pick(['我不知道…', '我家樓下有一間便利商店', '在學校旁邊…', '（沉默）']));
    add('台', '你可以去拿家裡的信，或是去門口看門牌上面寫什麼嗎？電話不要掛。');
    if (rng() < 0.7) add('民', '（腳步聲、翻找聲）上面寫…' + inc.addr + '。', { addrLine: 1 });
    else add('台', '（系統）以手機基地台定位，大致範圍在 ' + inc.addr + ' 附近。', { addrLine: 1 });
    // 真的小朋友也可能斷線、笑出來（緊張），和惡作劇一樣難判斷
    if (rng() < 0.25) {
      add('民', pick(['（電話斷線）', '（小朋友緊張地笑了一下）我…我不知道怎麼辦']));
      add('台', '（來電號碼已記錄，可回撥查證）');
    }
    if (U) {
      add('台', '小朋友，你看' + rel + '的肚子有沒有在動？有沒有在呼吸？');
      add('民', pm.ohca ? '好像…沒有在動' : pick(['有在動…可是叫不醒', '有在打呼，很大聲', '我不知道…']));
      add(
        '台',
        pm.ohca
          ? '你很棒，我教你幫' + rel + '壓胸，先把電話開擴音放旁邊。'
          : '你做得很好，救護車馬上到，先去把大門打開，再回來陪' + rel + '。',
      );
    } else add('台', '你很棒，救護車馬上到，先去把大門打開，不要掛電話。');
    return;
  }
  if (d.call === 'prank') {
    add(
      '民',
      pick([
        '（小孩聲音）我阿公昏倒了！快來！',
        '（小孩聲音）有人倒在我家門口，不會動',
        '我朋友心臟停了快來（背景有笑聲）',
        '（小孩聲音）' + rel + '叫不醒…',
      ]),
    );
    add('台', '地址在哪裡？');
    add('民', inc.addr + '…', { addrLine: 1 });
    add('台', '旁邊有大人嗎？讓大人來聽電話。');
    add('民', pick(['（一陣笑聲後掛斷）', '等一下…（嘟嘟嘟）', '（電話斷線）', '（沉默幾秒）他…他還在睡']));
    add('台', '（來電號碼已記錄，可回撥查證）');
    return;
  }
  if (d.call === 'swat') {
    add(
      '民',
      pick([
        '我剛剛把我家人砍傷了，我要開瓦斯把這裡炸掉',
        '我朋友被槍打到，倒在地上一直流血',
        '我被綁在家裡，他說要點火',
      ]),
    );
    add('台', '你現在在哪裡？');
    add('民', inc.addr + '，你們快點來，不然我就…', { addrLine: 1 });
    add('台', '你現在安全嗎？有幾個人受傷？');
    add(
      '民',
      pick(['（語氣平板，像在唸稿）有三個人倒在地上', '（背景很安靜）你們不要問那麼多', '（聲音經過變聲處理）快點來']),
    );
    add('台', '（系統）來電號碼顯示為網路電話，無法定位發話位置');
    add('台', '收到，我們馬上通報警方並派遣，請你待在安全的地方。');
    return;
  }
  if (d.call === 'abuse') {
    const want = pick(['港都長青', '港都榮總', '港醫', '毅大']);
    pm.abuseH = want;
    add('民', pick(['我胸口很痛，快喘不過氣，叫救護車', '我頭暈到站不起來', '我喘不過氣，好難過']));
    add('台', '地址給我一下。');
    add('民', inc.addr + '。', { addrLine: 1 });
    add('台', d.q || '痛多久了？會不會冒冷汗？');
    add('民', pick(['痛很久了…你們送我去' + want + '就好', '反正就是很不舒服，我要去' + want + '，我在那邊有掛號']));
    add('台', '我們馬上派救護車。');
    return;
  }
  if (M) add('民', M.a);
}

/** 可以回撥查證嗎 */
const unclearCanCallback = (inc) => {
  const d = inc && KIND[inc.k];
  return !!(d && d.call && !inc.rev && !inc.pm.cb);
};

/**
 * 回撥查證（花 12 秒時限）；回傳給玩家的訊息，以及是否確認惡作劇可直接結案
 * @returns {{ msg: string, closePrank: boolean }}
 */
function unclearCallback(inc) {
  const d = KIND[inc.k];
  const pm = inc.pm;
  pm.cb = 1;
  inc.left = Math.max(5, inc.left - 12);
  const T = Math.max(0.5, S.t - inc.t0);
  const log = (s) => inc.log.push({ w: '台', s, t: T });
  const M = pm.cc !== undefined ? MED[pm.cc] : null;
  const nsR = nsCallback(inc);
  if (nsR) return nsR;
  if (d.call === 'kid' || d.call === 'kidU') {
    if (rng() < 0.55) {
      const who = pick(['隔壁阿姨', '剛下班的爸爸', '樓下管理員', '住附近的姑姑']);
      log('（回撥）' + who + '接聽並過去查看：' + (M ? M.n + '，' + M.f : '狀況不明'));
      if (pm.unk) {
        pm.cbOk = 1;
        unkResolveCall(inc);
      }
      return { msg: '回撥查證：' + who + '確認病況（' + (M ? M.n : '不明') + '）', closePrank: false };
    }
    log('（回撥）電話無人接聽');
    return { msg: '回撥查證：無人接聽，無法確認', closePrank: false };
  }
  if (d.call === 'prank') {
    if (rng() < 0.7) {
      log('（回撥）家長接聽：小孩拿手機亂打，連聲道歉，家中無人受傷');
      return { msg: '回撥查證：確認為小孩惡作劇，免派車', closePrank: true };
    }
    log('（回撥）電話無人接聽');
    return { msg: '回撥查證：無人接聽，無法確認', closePrank: false };
  }
  if (d.call === 'swat') {
    log('（回撥）網路電話號碼為空號，無法回撥；警方查詢該址住戶無前科、無報案紀錄');
    return { msg: '回撥查證：網路電話無法回撥，真假無法確認（建議警方先行）', closePrank: false };
  }
  if (d.call === 'abuse') {
    if (rng() < 0.5) {
      log('（回撥）報案人聲音正常，說已經在樓下等，要去' + (pm.abuseH || '醫院') + '回診');
      // 不得拒絕派車，但可改派 BLS 救護車
      const gi = inc.need.findIndex((g) => g.k === 'ems');
      if (gi >= 0) inc.need[gi] = mkGroup('ems', inc.need[gi].n, 0, ['擔架', '生命徵象監視器（12 導程）']);
      return { msg: '回撥查證：疑似叫車代步，改派 BLS 救護車（依法仍須派車）', closePrank: false };
    }
    log('（回撥）對方說很不舒服，叫你們快點');
    return { msg: '回撥查證：仍說很不舒服，無法確認', closePrank: false };
  }
  return { msg: '', closePrank: false };
}

/**
 * 到場揭露；回傳 true 表示已處理（不走一般救護到場無線電）
 * @param {any} inc @param {any} u
 */
/** 嚴重度不明的案件在受理端查明（回撥、通譯）：危急者改派 ALS，分流護理師可檢傷 */
function unkResolveCall(inc) {
  const pm = inc.pm;
  if (!pm.unk) return false;
  pm.unk = 0;
  pm.als = !!pm.alsH;
  if (pm.als && !inc.need.some((g) => g.als)) {
    const gi = inc.need.findIndex((g) => g.k === 'ems');
    if (gi >= 0) inc.need[gi] = mkGroup('ems', inc.need[gi].n, 1, inc.need[gi].items);
  }
  evalNurseTriage(inc);
  return true;
}

/** 嚴重度不明的案件到場才查明：危急且現場沒有 ALS 時請求 ALS 支援（回傳是否發出請求） */
function unkResolveScene(inc, u) {
  const pm = inc.pm;
  if (!pm.unk) return false;
  pm.unk = 0;
  pm.als = !!pm.alsH;
  const M = pm.cc !== undefined ? MED[pm.cc] : null;
  const hasAls = onScene(inc).some((x) => isAmb(x) && x.tp);
  if (!pm.als || hasAls || inc.req || !M) return false;
  inc.req = { t: 'need', s: '到場發現' + M.imp + '，請求 ALS 救護車支援。', c: '91', als: 1, cs: u.cs };
  inc.reqT = 22;
  radio(inc, u.cs, inc.req.s);
  return true;
}

function unclearReveal(inc, u) {
  const d = KIND[inc.k];
  const pm = inc.pm;
  if (d.prank) {
    inc.nm = d.n;
    inc.dur = Math.min(inc.dur, 6);
    inc.need = mkItems('ems', 1, 0, ['擔架']); // 沒有人病危，不必再等 ALS
    radio(
      inc,
      u.cs,
      d.call === 'swat'
        ? '到達現場，住戶一家人正在吃飯，完全不知情，無人受傷，研判 SWATTING 謊報，請警方追查來源。'
        : d.call === 'abuse'
          ? '到達現場，報案人自行提包下樓，生命徵象正常，要求送' +
            (pm.abuseH || '指定醫院') +
            '回診；依規定仍送醫，並開立非緊急救護使用費。'
          : '到達現場，按門鈴後家長應門，表示家中無人不適，研判小孩惡作劇。',
    );
    return true;
  }
  return unkResolveScene(inc, u);
}

/** 結案附註（惡作劇與謊報） */
function unclearCloseTail(inc) {
  const d = KIND[inc.k];
  if (!d || !d.prank) return '';
  if (d.call === 'swat') return '；SWATTING 謊報，已移請警方偵辦（恐嚇公眾、妨害公務）';
  if (d.call === 'abuse') return '；非緊急濫用救護車，依自治條例開立救護車使用費';
  return '；小孩惡作劇，已請家長管教';
}
