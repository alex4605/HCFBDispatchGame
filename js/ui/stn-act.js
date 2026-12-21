// 分隊平面圖第二階段：巡視時直接處理
// 1) 帶便當水果巡視：每分隊每天一次，士氣小幅上升（同一天巡視越多分隊，效果越小）
// 2) 加菜金：每分隊每 7 天可發一次，當天餐桌上會多幾道菜
// 3) 隊員的聲音：巡視後聽到一則對局務的建言（附可處理的局本部分頁）與一則近期火警的感想
//    修繕、耗材這類瑣事各分隊有自己的總務，不會拿來找局長
// 4) 車輛：在分隊直接報停保養、復歸、大修延役、汰換（沿用車隊管理的處理方式）
// 只在玩家按下按鈕時寫入 S.visit（存檔會一起保存）；不消耗模擬亂數，聽到哪一則由分隊與日數雜湊決定
'use strict';

/** 巡視便當費（萬） */
const STN_VISIT_COST = 1;
/** 同一天巡視第 n 間分隊的士氣效果 */
const STN_VISIT_MOR = [0.8, 0.6, 0.4, 0.2];
/** 加菜金（萬）、士氣、同一分隊間隔天數 */
const STN_MEAL_COST = 3;
const STN_MEAL_MOR = 1.2;
const STN_MEAL_DAYS = 7;

/** 巡視紀錄（玩家第一次巡視或發加菜金才建立）；meal 為各分隊上次發加菜金的日子 */
function stnVisitState() {
  if (!S.visit || typeof S.visit !== 'object') S.visit = { day: 0, n: 0, at: {}, tot: 0, meal: {} };
  const V = S.visit;
  if (!V.at) V.at = {};
  if (!V.meal) V.meal = {};
  if (V.day !== S.day) {
    V.day = S.day;
    V.n = 0;
  }
  return V;
}

/** 只讀：今天是否巡視過這個分隊、今天已巡視幾間（沒有紀錄時不建立） */
function stnVisitInfo(si) {
  const V = S.visit;
  const today = V && V.day === S.day;
  return {
    visited: !!(V && V.at && V.at[si] === S.day),
    n: today ? V.n : 0,
    tot: V ? V.tot || 0 : 0,
  };
}

/** 只讀：加菜金能不能發、還要等幾天、今天是不是加菜日 */
function stnMealInfo(si) {
  const V = S.visit;
  const last = V && V.meal && V.meal[si] != null ? V.meal[si] : null;
  const wait = last == null ? 0 : Math.max(0, last + STN_MEAL_DAYS - S.day);
  return { ok: wait === 0, wait, today: last === S.day };
}

/** 分隊與日數的雜湊（同一天同一分隊結果固定） */
function stnHash(si, salt) {
  const n = (SPOT[si] ? SPOT[si].n : String(si)) + salt;
  let h = S.day * 2654435761;
  for (let i = 0; i < n.length; i++) h = Math.imul(h ^ n.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** 分隊車況最差的車（只讀） */
function stnWorstVeh(si) {
  let best = null;
  if (typeof fleetCond !== 'function') return null;
  for (const u of stnUnits(si)) {
    if (u.gone || u.code === '警') continue;
    if (!best || fleetCond(u) < fleetCond(best)) best = u;
  }
  return best;
}

/**
 * 對局務的建言：依目前全局狀態挑出隊員真的會講的事，附上處理的局本部分頁
 * 回傳 { who, txt, tab?, go }
 */
function stnAdvice(si) {
  const a = legacyActs();
  const C = stnCrew(si);
  const G = stnGear();
  const wv = stnWorstVeh(si);
  const o = [];
  if (C.staff < C.auth)
    o.push({
      who: '小隊長',
      txt:
        '我們分隊編制 ' +
        C.auth +
        ' 人、現在只有 ' +
        C.staff +
        ' 人。輪休排不開，大家都在用補休換補休。能不能先把缺額補起來？',
      tab: 'acct:hr',
      go: '會計人事：招募與人員流向',
    });
  if (a.disp <= 1 && a.day >= 2)
    o.push({
      who: '值班隊員',
      txt: '勤指中心只剩一兩個人在接電話，案件轉過來時常只有地址。多一點派遣員，我們出門前就知道要帶什麼。',
      tab: 'cc',
      go: '指揮中心：增聘派遣員',
    });
  if ((S.hr ? S.hr.morale : 70) < 60)
    o.push({
      who: '學長',
      txt: '大家不是不做，是累。連續幾個大夜下來，連吃飯都在等出勤。勤休跟超勤費如果能動一下，會差很多。',
      tab: 'acct:hr',
      go: '會計人事：勤休制度・超勤費・心理支持',
    });
  if (!a.cert && !a.emtp && a.day >= 8)
    o.push({
      who: 'EMT-2 隊員',
      txt: '我們這邊都是 EMT-2，遇到心跳停止只能壓胸電擊、等醫院。如果局裡願意開 EMT-P 的訓練名額，我想去考。',
      tab: 'train',
      go: '訓練中心：證照課程與 EMT-P 比例政策',
    });
  if (wv && fleetCond(wv) < 70)
    o.push({
      who: '駕駛',
      txt:
        wv.cs +
        ' 的車況只剩 ' +
        Math.round(fleetCond(wv)) +
        '，出勤時幫浦跟煞車都要先拜拜。大修或汰換的預算，希望局裡排一下。',
      tab: 'rescue',
      go: '災害搶救科：車輛大修・汰換',
    });
  if (G.fire.suit === 'en469' && G.fire.boots === 'f2a' && a.day >= 6)
    o.push({
      who: '隊員',
      txt: '防火衣還是舊款，夏天進一次火場出來整件濕透，熱衰竭的學弟上個月才送過醫院。新一代的透氣防火衣可以考慮嗎？',
      tab: 'rescue:gear',
      go: '災害搶救科：人員裝備整備',
    });
  if (a.volTier <= 0 && a.day >= 10)
    o.push({
      who: '分隊長',
      txt: '轄區的義消大哥都很熱心，可是很多人沒受過入室訓練，只能在外面幫忙接水帶。民力那邊能不能多辦幾梯訓練？',
      tab: 'civil',
      go: '民力運用科：義消訓練',
    });
  if (a.tac <= 0 && a.day >= 12)
    o.push({
      who: '小隊長',
      txt: '大火的時候現場常常各打各的。局長如果到場指揮，大家心裡比較有底。',
      go: '有大案時，從案件詳情進入「⚔ 戰術指揮」',
    });
  if (!o.length)
    o.push({
      who: '分隊長',
      txt: '最近人手、車子都還算穩，大家比較有心力練基本功。局長有空常來坐，弟兄會覺得被看見。',
    });
  return o[stnHash(si, 'adv') % o.length];
}

/** 多久以前（今天、昨天、N 天前） */
function stnAgo(d) {
  const k = S.day - d;
  return k <= 0 ? '今天' : k === 1 ? '昨天' : k + ' 天前';
}

/**
 * 近期火警的感想：找最近 7 天離分隊最近的火警（只讀 S.stats.hist），依結果說不同的話；沒有火警時談平常的準備
 * 回傳 { who, txt }
 */
function stnFireTalk(si) {
  const hist = (S.stats && S.stats.hist) || [];
  const P = SPOT[si] && SPOT[si].x;
  let best = null,
    bd = Infinity;
  for (const h of hist) {
    if (h.ck !== 'fire' || S.day - h.day > 7) continue;
    const d = P ? Math.hypot((h.x || 0) - P[0], (h.y || 0) - P[1]) : 0;
    if (d < bd) {
      bd = d;
      best = h;
    }
  }
  const pick = stnHash(si, 'fire');
  if (!best) {
    const idle = [
      '這幾天比較少火警，大家趁空檔把水帶重新捲過、空氣瓶都灌滿了。安靜的時候最要準備。',
      '沒火警的日子在做消防安全檢查跟宣導。阿嬤家的延長線綁成一團，我們幫她拆了，她硬塞了一袋橘子。',
      '最近都是救護比較多。火警少不是壞事，可是太久沒進火場，手會生，分隊長叫大家每天穿脫裝備練一次。',
    ];
    return { who: '隊員', txt: idle[pick % idle.length] };
  }
  const where = (best.addr ? best.addr + '那場' : '') + (best.nm || '火警');
  const when = stnAgo(best.day);
  const g = String(best.grade || '').toUpperCase();
  let txt;
  if (!best.ok)
    txt =
      when + where + '，我們到的時候火已經燒穿了。回來大家都沒怎麼講話，分隊長只說：下次早一點。那一句，大家都記著。';
  else if (g === 'S' || g === 'A')
    txt = when + where + '打得很漂亮，水線一條掩護一條，搜索也完整。收水帶的時候，連隔壁分隊的學長都過來拍肩膀。';
  else if (g) txt = when + where + '算是撲滅了，可是現場水線有點亂，有一段沒人掩護。檢討會開了兩個小時，該講的都講了。';
  else {
    const ok = [
      '，衣服到現在還有煙味。洗了兩次，學弟說聞到就想起那天的熱。',
      '，水帶拉了三條，回來腰都直不起來。不過屋主出來跟我們鞠躬，那一下覺得值得。',
      '，還好沒有人受傷。回來之後大家默默把空氣瓶灌滿、水帶整理好，等下一次。',
    ];
    txt = when + where + ok[pick % ok.length];
  }
  return { who: best.ok ? '隊員' : '小隊長', txt };
}

/** 巡視、加菜金與分隊勤務編組 */
function stnAct(act, si, arg) {
  if (si == null || !SPOT[si]) return false;
  const name = stnName(si);
  if (act === 'cond' && typeof stnMorCond === 'function') {
    if (!stnMorCond(si)) return false;
    msg = '到' + name + '坐了很久，沒說什麼大道理，只是聽大家說。走的時候分隊長送你到門口。';
    return true;
  }
  if ((act === 'up' || act === 'amb' || act === 'reset') && typeof stnCfgSet === 'function') {
    stnCfgSet(si, act, arg);
    msg =
      act === 'amb'
        ? name + (stnCfgGet(si).amb ? '：救護車固定保留一組人' : '：救護人員可兼火警，救護車開走後就沒人開')
        : act === 'reset'
          ? name + '：勤務編組恢復預設'
          : name + '：' + (LB[arg] || arg) + ' 在火警時提前出車';
    return true;
  }
  if ((act === 'estp' || act === 'estm' || act === 'estr') && typeof hrEstSet === 'function') {
    const n = act === 'estr' ? 0 : (act === 'estp' ? 1 : -1) * (Number(arg) || 1);
    const note = hrEstSet(si, n);
    msg = name + '：目標編制 ' + hrEstGet(si).tgt + ' 人' + (note ? '，' + note : '');
    return true;
  }
  if (act === 'visit') {
    const I = stnVisitInfo(si);
    if (I.visited) return false;
    if (S.money < STN_VISIT_COST) {
      msg = '經費不足，買不起便當';
      return false;
    }
    const V = stnVisitState();
    S.money -= STN_VISIT_COST;
    if (typeof acctLog === 'function') acctLog('psy', -STN_VISIT_COST);
    const d = STN_VISIT_MOR[Math.min(V.n, STN_VISIT_MOR.length - 1)];
    V.at[si] = S.day;
    V.n++;
    V.tot = (V.tot || 0) + 1;
    if (typeof hrMoraleEv === 'function') hrMoraleEv(d, '局長巡視分隊');
    msg =
      '帶便當和水果到' +
      name +
      '坐了一下，聽大家說說話' +
      (V.n > 3 ? '（今天已經跑了 ' + V.n + ' 間，大家知道你在趕行程）' : '') +
      '。';
    return true;
  }
  if (act === 'meal') {
    if (!stnMealInfo(si).ok) return false;
    if (S.money < STN_MEAL_COST) {
      msg = '經費不足（需 ' + fmtMoney(STN_MEAL_COST) + '）';
      return false;
    }
    const V = stnVisitState();
    S.money -= STN_MEAL_COST;
    if (typeof acctLog === 'function') acctLog('psy', -STN_MEAL_COST);
    V.meal[si] = S.day;
    if (typeof hrMoraleEv === 'function') hrMoraleEv(STN_MEAL_MOR, name + '加菜金');
    msg = '發了加菜金給' + name + '。今晚輪值煮飯的學弟說要去市場買一整隻雞。（-' + fmtMoney(STN_MEAL_COST) + '）';
    return true;
  }
  return false;
}

/** 右欄：巡視、加菜金與隊員的聲音 */
function stnActHTML(si) {
  const I = stnVisitInfo(si);
  const M = stnMealInfo(si);
  let h = '<div class="hd mt">局長巡視</div><div class="stn-act">';
  // 分隊士氣：全局士氣加上分隊出過的大事（殉職、受傷、國賠），約一個月慢慢回來
  if (typeof stnMorOff === 'function' && S.hr) {
    const off = stnMorOff(si),
      o = S.stnMor && S.stnMor[si];
    const mor = Math.round(Math.max(0, Math.min(100, S.hr.morale + off)));
    h +=
      '<div class="sub">分隊士氣 <b>' +
      mor +
      '</b>' +
      (off <= -1 && o
        ? '（全局 ' + Math.round(S.hr.morale) + '，' + esc(o.why) + ' ' + Math.round(off) + '，會隨時間慢慢回來）'
        : '（與全局相同）') +
      '</div>';
    const ci = stnMorCondInfo(si);
    if (ci)
      h +=
        '<button data-stnv="cond:' +
        si +
        '">🤝 親自慰問</button><span class="sub">' +
        esc(ci.why) +
        '之後，局長本人來一趟比什麼都重要。每件事只能慰問一次，分隊士氣回復四成。</span>';
  }
  if (!I.visited) {
    const d = STN_VISIT_MOR[Math.min(I.n, STN_VISIT_MOR.length - 1)];
    h +=
      '<button data-stnv="visit:' +
      si +
      '"' +
      (S.money < STN_VISIT_COST ? ' disabled' : '') +
      '>🍱 帶便當水果巡視 ' +
      fmtMoney(STN_VISIT_COST) +
      '</button><span class="sub">士氣 +' +
      d +
      '。今天已巡視 ' +
      I.n +
      ' 間；同一天跑越多間，效果越小。坐下來才聽得到大家想說的話。</span>';
  } else h += '<div class="sub">今天已經來過了。</div>';
  h +=
    '<button data-stnv="meal:' +
    si +
    '"' +
    (!M.ok || S.money < STN_MEAL_COST ? ' disabled' : '') +
    '>🍗 發加菜金 ' +
    fmtMoney(STN_MEAL_COST) +
    '</button><span class="sub">' +
    (M.today
      ? '今天已經發過了，晚上加菜。'
      : M.ok
        ? '士氣 +' + STN_MEAL_MOR + '。每個分隊 ' + STN_MEAL_DAYS + ' 天一次。'
        : '這個分隊 ' + M.wait + ' 天後才能再發。') +
    '</span>';
  if (I.visited) {
    const A = stnAdvice(si),
      F = stnFireTalk(si);
    h +=
      '<div class="stn-find"><b>💬 ' +
      esc(A.who) +
      '・對局務的建言</b> ' +
      esc(A.txt) +
      (A.tab
        ? '<button class="trfold" data-hqtab="' + A.tab + '">' + esc(A.go) + ' →</button>'
        : A.go
          ? '<span class="sub">' + esc(A.go) + '</span>'
          : '') +
      '</div><div class="stn-find ok"><b>🔥 ' +
      esc(F.who) +
      '・近期火警</b> ' +
      esc(F.txt) +
      '</div>';
  }
  h += '</div>';
  if (typeof stnCfgGet === 'function') h += stnCfgHTML(si);
  // 人力與送訓沒有分隊層級的設定：指向能處理的地方
  const C = stnCrew(si);
  const links = [];
  if (C.staff < C.auth) links.push(['acct:hr', '缺 ' + (C.auth - C.staff) + ' 人 → 會計人事（招募與人員流向）']);
  links.push(['train', '送訓 → 訓練中心']);
  h +=
    '<div class="stn-links">' +
    links.map(([tab, l]) => '<button class="trfold" data-hqtab="' + tab + '">' + esc(l) + '</button>').join('') +
    '</div>';
  return h;
}

/** 分隊勤務編組：當班人力、火警出車順序、救護車保留人力 */
function stnCfgHTML(si) {
  const cfg = stnCfgGet(si),
    C = stnCrew(si);
  const seats = typeof hrStationSeats === 'function' ? hrStationSeats(si) : 0;
  const sub = typeof stnSubN === 'function' ? stnSubN(si) : 0;
  let h =
    '<div class="hd mt">分隊勤務編組</div><div class="sub">當班 <b>' +
    C.on +
    '</b> 人（清醒 ' +
    C.awake +
    '）· 所有車開滿要 ' +
    seats +
    ' 人' +
    (sub ? ' · 役男 ' + sub + ' 名（顧值班台，部分跟救護）' : '') +
    '。人手不夠時，排在後面的車會替前面還在隊的車留人。</div><div class="stn-cfg">';
  if (cfg.order.length) {
    h += '<div class="stn-ord"><span class="sub">火警出車順序</span>';
    cfg.order.forEach((k, i) => {
      h +=
        '<span class="stn-chip">' +
        (i + 1) +
        '. ' +
        esc(LB[k] || k) +
        (i ? '<button data-stnv="up:' + si + ':' + k + '" title="往前排">▲</button>' : '') +
        '</span>';
    });
    h += '</div>';
  }
  h +=
    '<button data-stnv="amb:' +
    si +
    '"' +
    (cfg.amb ? ' class="on"' : '') +
    '>🚑 救護車保留人力：' +
    (cfg.amb ? '保留' : '可兼火警') +
    '</button>' +
    (cfg.set ? '<button data-stnv="reset:' + si + '">恢復預設</button>' : '') +
    '</div>';
  if (typeof hrEstGet === 'function' && !hrPortSi(si)) h += stnEstHTML(si);
  return h;
}

/** 分隊編制調整：目標、核定、現員、受訓中；上修超出局內機動員額的部分要等議會審議 */
function stnEstHTML(si) {
  const E = hrEstGet(si);
  const gap = Math.max(0, E.tgt - E.auth),
    vac = Math.max(0, E.auth - E.staff - E.pipe),
    over = Math.max(0, E.staff - E.auth);
  const b = (act, n, l, dis) =>
    '<button data-stnv="' + act + ':' + si + ':' + n + '"' + (dis ? ' disabled' : '') + '>' + l + '</button>';
  return (
    '<div class="hd mt">分隊編制</div><div class="sub">目標 <b>' +
    E.tgt +
    '</b> 人' +
    (E.set ? '（預設 ' + E.def + '）' : '（預設）') +
    ' · 核定 ' +
    E.auth +
    ' · 現員 ' +
    E.staff +
    (E.pipe ? ' · 受訓中 ' + E.pipe : '') +
    (gap ? ' · <span style="color:var(--amb)">待議會核增 ' + gap + '</span>' : '') +
    (vac ? ' · <span style="color:var(--amb)">缺編 ' + vac + '（招募中）</span>' : '') +
    (over ? ' · 超編 ' + over : '') +
    '<br>上修先動用局內機動員額（目前 ' +
    E.pool +
    ' 人），不夠的要等議會員額審議（' +
    hrCouncilIn() +
    ' 天後）；核定後由會計人事招募、消防學校結訓分發，會先缺人一段時間。下修的員額回到局內機動員額，多出的人調往缺人的分隊。</div><div class="stn-cfg">' +
    b('estm', 5, '−5', E.tgt <= HR_EST_MIN) +
    b('estm', 1, '−1', E.tgt <= HR_EST_MIN) +
    b('estp', 1, '+1', E.tgt >= E.max) +
    b('estp', 5, '+5', E.tgt >= E.max) +
    (E.set ? b('estr', 0, '恢復預設', false) : '') +
    '<span class="sub">上限 ' +
    E.max +
    ' 人（全車滿編兩班輪替）</span></div>'
  );
}

/** 車輛列的處理按鈕：報停保養／復歸，車況不佳時顯示大修與汰換 */
function stnUnitBtns(u) {
  let b = '';
  if (u.st === 'idle') b += '<button data-oos="' + u.id + '">報停保養</button>';
  else if (oosCanReturn(u)) b += '<button data-ret="' + u.id + '">復歸</button>';
  const cond = typeof fleetCond === 'function' ? fleetCond(u) : 100;
  if (cond < 70 && typeof fleetBtnHTML === 'function' && (u.st === 'idle' || u.st === 'oos')) {
    const I = fleetOvhInfo(u),
      rc = fleetReplaceCost(u);
    if (I.ok)
      b +=
        '<button data-flt="ovh:' +
        u.id +
        '"' +
        (S.money < I.cost ? ' disabled' : '') +
        '>大修 ' +
        fmtMoney(I.cost) +
        '</button>';
    b +=
      '<button data-flt="replace:' +
      u.id +
      '"' +
      (S.money < rc ? ' disabled' : '') +
      '>汰換 ' +
      fmtMoney(rc) +
      '</button>';
  }
  return b ? '<span class="stn-ub">' + b + '</span>' : '';
}
