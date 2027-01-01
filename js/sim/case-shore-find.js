// 水邊失蹤搜索（shoremoto）、救溺未尋獲的岸際搜索（shore）與水邊明顯死亡（shorebody）的流程
// 失蹤搜索：警方先查車主。少數聯絡得上本人；多數要長時間搜索，消防可以把搜索交出去、讓人車歸隊：
//   海邊交給海巡（默契高會自己接手），河邊搜過一輪後改由警方和消防定時巡查。交出去之後案件照樣進行，只是比較慢
// 明顯死亡：人還在水面時，要救生艇或巡防艇先移上岸，才能確認與保全
'use strict';

const SF_SAFE = 0.2; // 車主其實沒事、警方聯絡得上的比例
const SF_NONE = 0.22; // 搜索到最後仍未尋獲，改列長期協尋的比例
const SF_DUR = 170; // 長時間搜索的處置量（人車齊全時約 9 小時遊戲時間）
const SF_RIVER = 0.4; // 河邊至少搜到這個比例，才能改成定時巡查
const SF_LEAD_T = 40; // 默契十足的海巡接手後，等這麼久沒請消防留下就讓消防歸隊
const SF_FLOAT = 0.55; // 發現時人還在水面的比例
const SF_WAIT = [60, 240]; // 沒有船艇可用時：提醒派船、改由附近漁船協助的秒數

/** 正在長時間搜索 @param {Incident} inc @returns {inc is ShoreSearch} */
const sfLong = (inc) => (inc.k === 'shoremoto' || inc.k === 'shore') && !!inc.pm.sf && !!inc.pm.sf.long;
/** 沒有車在現場、也沒交出去的案件：要提醒玩家派車 @param {Incident} inc */
const incNoUnit = (inc) => !onScene(inc).length && !inc.handed;

/** 首車到場 @param {Incident} inc @param {Unit} u @returns {boolean} 已回報，不走一般到場無線電 */
function sfReveal(inc, u) {
  const pm = inc.pm;
  if (inc.k === 'shorebody') {
    pm.float = rng() < SF_FLOAT ? 1 : 0;
    if (pm.float) sfFloatNeed(inc);
    radio(
      inc,
      u.cs,
      pm.float
        ? '到達現場，人還在水面上，已明顯死亡。' +
            (inc.cga ? '請巡防艇或救生艇協助移上岸，' : '請求救生艇協助移上岸，') +
            '並請警方到場保全。'
        : '到達現場，人在岸邊，已明顯死亡，不予急救，請警方到場保全相驗。',
    );
    return true;
  }
  if (inc.k === 'shore') {
    // 救溺轉來的：落水位置明確，搜到最後一定有結果
    pm.sf = { long: 1, at: 0.9 };
    if (!inc.train && !cgaNeeds(inc) && inc.pol === POL_ST.none) callPol(inc);
    radio(
      inc,
      u.cs,
      '到達最後目擊點，家屬在岸邊等。' +
        (cgaNeeds(inc) ? '海上請海巡一起找，岸際由我們沿岸搜。' : '我們沿岸往下游找，請警方協助查訪。'),
    );
    return true;
  }
  if (inc.k !== 'shoremoto') return false;
  if (rng() < SF_SAFE) {
    pm.sf = { safe: 1 };
    inc.phs = ['查看機車與遺留物', '確認身分', '聯絡車主', '結束搜索'];
    radio(inc, u.cs, '到達現場，機車和遺留物都在，附近沒看到人。先請警方查車主，我們沿岸看一遍。');
    return true;
  }
  pm.sf = { long: 1, at: rng() < SF_NONE ? 2 : 0.35 + rng() * 0.6 };
  inc.dur = SF_DUR;
  inc.left = inc.max = Math.max(inc.max, 240);
  radio(
    inc,
    u.cs,
    '到達現場，機車和遺留物都在，岸邊和水面沒看到人。研判要長時間搜索，' +
      (cgaNeeds(inc) ? '請海巡一起來，海上以他們為主。' : '先沿河岸往下游找，請警方協助查訪。'),
  );
  return true;
}
/** 人在水面：多要一艘救生艇（海巡到了就不必）@param {Incident} inc */
function sfFloatNeed(inc) {
  if (inc.cga !== CGA_ST.here && !inc.need.some((g) => g.k === 'marine'))
    inc.need.push(mkGroup('marine', 1, 0, ['充氣救生艇與舷外機', '水域搜索裝備']));
}
/** 巡防艇到場時說的話；空字串照一般水域案件 @param {Incident} inc @returns {string} */
function sfCgaSay(inc) {
  if (inc.k === 'shorebody') {
    if (!inc.pm.float) return '巡防艇到場，在外側警戒，現場交給警方和消防。';
    inc.need = inc.need.filter((g) => g.k !== 'marine');
    return '巡防艇到場，人由我們移上岸，請岸上準備接手。';
  }
  if (!sfLong(inc)) return '';
  const v = syncVal('cga');
  if (v >= PS_AUTO) {
    inc.pm.sf.lead = S.t;
    return '巡防艇和岸巡到場，搜索由我們主責。海流和潮水我們熟，你們可以先歸隊，要一起找也歡迎。';
  }
  return v >= PS_ASK
    ? '巡防艇和岸巡到場，開始沿海搜索。這種要找很久，需要的話搜索可以交給我們。'
    : '巡防艇和岸巡到場，開始沿海搜索。要交接的話，請先把最後出現的位置和時間跟我們說。';
}

/** 現在不能交出搜索的原因；可以交就是空字串 @param {Incident} inc */
function sfHandWhy(inc) {
  if (!sfLong(inc) || inc.handed) return '目前不需要交接';
  if (cgaNeeds(inc)) return inc.cga === CGA_ST.here ? '' : '等巡防艇到場才能交接';
  if (inc.pol !== POL_ST.here) return '等警方到場才能交接';
  return inc.work < inc.dur * SF_RIVER ? '河岸先完整搜過一輪，才能改成定時巡查' : '';
}
/** 把搜索交給海巡或改成定時巡查，消防人車歸隊 @param {Incident} inc @param {number} [auto] 海巡主動接手 @returns {boolean} */
function sfHand(inc, auto) {
  if (sfHandWhy(inc) || !sfLong(inc)) return false;
  const sea = inc.cga === CGA_ST.here,
    v = syncVal(sea ? 'cga' : 'pol');
  inc.handed = 1;
  inc.req = null;
  inc.reqT = 0;
  // 彼此不熟：資料要重新對過一次才接得下去
  inc.pm.sf.wait = v >= PS_AUTO ? 0 : v >= PS_ASK ? 6 : 14;
  radio(
    inc,
    sea ? '海巡' : '110',
    sea
      ? (auto ? '你們先歸隊，' : '收到，搜索由我們接手，') + '巡防艇和岸巡會照潮水分區找，有發現馬上通知你們。'
      : '收到，派出所會排班巡河岸，消防有經過也請幫忙看，有發現互相通知。',
  );
  release(inc, 0);
  reindex();
  return true;
}
/** 請消防留下來一起找 @param {Incident} inc */
function sfStay(inc) {
  if (!sfLong(inc) || inc.handed) return;
  inc.pm.sf.stay = 1;
  radio(inc, CC_CALLSIGN, '消防留在現場一起找，岸際由我們負責。');
}
/** 交出去之後的搜索速度：海巡看默契，夜裡看不清楚比較慢 @param {Incident} inc */
function sfRate(inc) {
  const h = gameMinOfDay() / 60;
  return (inc.cga === CGA_ST.here ? 0.55 + syncVal('cga') / 400 : 0.5) * (hourIn(h, 5.5, 18.5) ? 1 : 0.7);
}

/** 找到人，或確定找不到 @param {ShoreSearch} inc */
function sfFind(inc) {
  const sf = inc.pm.sf,
    who = inc.handed ? (inc.cga === CGA_ST.here ? '海巡' : '110') : '現場';
  // 越早開始找、人手越多，越有機會找到活著的人
  const live = rng() < Math.max(0.03, 0.2 - (S.t - inc.t0) / 1000);
  sf.end = sf.at > 1 ? 'none' : live ? 'live' : 'body';
  inc.work = Math.max(inc.work, (inc.dur * (inc.phs.length - 1)) / inc.phs.length);
  if (sf.end === 'live') {
    radio(inc, who, '找到人了，在岸邊的凹處，全身濕透但還有意識，請救護車過來！');
    cxQueue('shorecold', inc.x, inc.y, 1, {
      nm: '岸際尋獲·失溫（' + (inc.addr || '') + '）',
      sys: [
        '（搜索人員）失蹤的人找到了，意識還在、全身濕冷，請就近派救護車。',
        '（系統）搜索案件尋獲，已定位尋獲地點。',
      ],
      msg: '失蹤的人找到了，還有意識，已成立救護案件，請派救護車',
    });
  } else if (sf.end === 'body') {
    radio(inc, who, '尋獲失蹤者，已明顯死亡。移上岸後交由警方相驗，並由警方通知家屬。');
  } else {
    radio(inc, who, '該找的範圍都找過了，沒有發現。案件改列長期協尋，海上和岸邊巡邏時會繼續留意。');
  }
}

/** 沒有人派船也沒請海巡：先提醒一次，再等不到就由附近作業的漁船協助，案件不會停在這一步 @param {Incident} inc @param {number} dt */
function sfFloatWait(inc, dt) {
  const t0 = inc.pm.floatT || 0,
    t = (inc.pm.floatT = t0 + dt);
  if (t0 < SF_WAIT[0] && t >= SF_WAIT[0])
    radio(inc, '現場', '人還在水面上，岸邊搆不到，請派救生艇，或請海巡的巡防艇過來。');
  if (t < SF_WAIT[1]) return;
  inc.pm.float = 0;
  inc.need = inc.need.filter((g) => g.k !== 'marine');
  radio(inc, '現場', '附近作業的漁船過來幫忙，人已經移上岸，交給警方保全相驗。');
}

/** 每幀：交接、尋獲、水面移上岸；回傳 true 表示這件由外單位接手，不走一般處置 @param {Incident} inc @param {number} dt @param {Unit | null} first */
function sfStep(inc, dt, first) {
  if (inc.k === 'shorebody') {
    // 還沒有船到：停在移上岸這一步
    if (inc.pm.float && inc.cga !== CGA_ST.here && !onScene(inc).some((u) => u.st === 'work' && isBoat(u.code))) {
      inc.work = Math.min(inc.work, (inc.dur * 1.8) / inc.phs.length);
      if (first && inc.cga !== CGA_ST.going && !S.units.some((u) => u.inc === inc.id && isBoat(u.code)))
        sfFloatWait(inc, dt);
    }
    return false;
  }
  if (!sfLong(inc)) return false;
  const sf = inc.pm.sf;
  if (!sf.end && inc.work >= inc.dur * Math.min(sf.at, 0.97)) sfFind(inc);
  if (sf.lead && !sf.stay && !inc.handed && first && S.t - sf.lead >= SF_LEAD_T) sfHand(inc, 1);
  if (!inc.handed) return false;
  if (sf.wait && sf.wait > 0) sf.wait -= dt;
  else inc.work += dt * sfRate(inc);
  inc.ph = Math.max(inc.ph, Math.min(inc.phs.length - 1, Math.floor((inc.work / inc.dur) * inc.phs.length)));
  if (inc.work >= inc.dur) closeIncident(inc, S.inc.indexOf(inc));
  return true;
}
/** 結案時的說明 @param {Incident} inc */
function sfClose(inc) {
  if (inc.pm.sf && inc.pm.sf.safe) {
    radio(inc, '110', '聯絡上車主了，人平安，是搭朋友的車離開。機車由警方通知本人牽回，搜索結束。');
    return;
  }
  if (sfLong(inc) && inc.pm.sf.end !== 'none') pubAdd(0.3, '水邊搜索持續到尋獲，家屬感謝');
}

/** 案件清單上的一小段狀態 @param {Incident} inc */
const sfMeta = (inc) => (inc.handed ? (inc.cga === CGA_ST.here ? '海巡搜索中' : '定時巡查中') : '長時間搜索');
/** 案件詳情：長時間搜索卡 @param {Incident} inc */
function sfHTML(inc) {
  if (!sfLong(inc)) return '';
  const sf = inc.pm.sf,
    sea = cgaNeeds(inc),
    why = sfHandWhy(inc),
    left = sf.lead && !sf.stay ? Math.max(0, Math.ceil(SF_LEAD_T - (S.t - sf.lead))) : -1;
  let s, b;
  if (sf.end) {
    s = {
      live: '已經找到人，還有意識，現場交接中。',
      body: '已經尋獲，交由警方相驗並通知家屬。',
      none: '沒有尋獲，改列長期協尋，不扣評鑑。',
    }[sf.end];
    b = '';
  } else if (inc.handed) {
    s =
      (inc.cga === CGA_ST.here ? '搜索由海巡主責，' : '由警方排班巡查河岸，') +
      '消防人車已經歸隊，不會逾時扣分。夜間視線差，會慢一些。';
    b = '';
  } else {
    s =
      (inc.k === 'shore' ? '溺者還沒找到，家屬在岸邊等。' : '只找到機車和遺留物，要有長時間搜索的準備。') +
      '消防留著一起找比較快，也比較有機會找到活著的人，但人車會被佔住。' +
      (left >= 0 ? '海巡已經接手，' + left + ' 秒後消防自動歸隊。' : '');
    b =
      '<button data-sfh="hand"' +
      (why ? ' disabled title="' + why + '"' : ' class="on"') +
      '>' +
      (sea ? '交給海巡主責，消防歸隊' : '改為定時巡查，消防歸隊') +
      '</button>' +
      (left >= 0 ? '<button data-sfh="stay">留下來一起找</button>' : '') +
      (why ? '<span class="sub">' + why + '</span>' : '');
  }
  return (
    '<div class="card" style="margin:6px 0;padding:8px 10px;border:1px solid rgba(96,165,250,.5);background:rgba(16,26,40,.85)">' +
    '<div style="color:#bfdbfe;font-weight:700;font-size:12px">🔎 長時間搜索</div>' +
    '<div class="sub" style="margin:3px 0 6px">' +
    s +
    '</div>' +
    (b ? '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">' + b + '</div>' : '') +
    '</div>'
  );
}
