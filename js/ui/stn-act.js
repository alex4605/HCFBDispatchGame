// 分隊平面圖第二階段：巡視時直接處理
// 1) 帶便當水果巡視：每分隊每天一次，士氣小幅上升（同一天巡視越多分隊，效果越小）
// 2) 巡視發現：每分隊每天一件看得到的小問題（空壓機、熱水器、洗衣機、抽油煙機、電腦、車輛小毛病、民眾洽公動線），可當場簽准經費處理
// 3) 車輛：在分隊直接報停保養、復歸、大修延役、汰換（沿用車隊管理的處理方式）
// 只在玩家按下按鈕時寫入 S.visit（存檔會一起保存）；不消耗模擬亂數，巡視發現由分隊與日數雜湊決定
'use strict';

/** 巡視便當費（萬） */
const STN_VISIT_COST = 1;
/** 同一天巡視第 n 間分隊的士氣效果 */
const STN_VISIT_MOR = [0.8, 0.6, 0.4, 0.2];

/**
 * 巡視發現的小問題：id、哪個房間、說明、處理方式、經費（萬）、效果
 * mor：士氣（hrMoraleEv）；veh：分隊車況最差的在隊車輛車況回升
 */
const STN_FIND = [
  {
    id: 'comp',
    room: '空壓機',
    txt: '落地式空壓機的濾心和乾燥劑到期了，灌出來的氣瓶有油味。',
    fix: '核撥濾心耗材',
    cost: 3,
    mor: 0.5,
    done: '空壓機換好濾心，學長說氣瓶聞起來終於像空氣了。',
  },
  {
    id: 'heat',
    room: '澡堂',
    txt: '澡堂熱水器壞了一台，火場回來要排隊等熱水。',
    fix: '核撥熱水器更換',
    cost: 6,
    mor: 1,
    done: '新熱水器裝好了。火場回來不用再排隊洗冷水。',
  },
  {
    id: 'wash',
    keep: 1,
    room: '洗衣間',
    txt: '洗衣間只有家用洗衣機，防火衣洗不乾淨，大家乾脆不洗。',
    fix: '核撥防火衣專用洗衣機',
    cost: 12,
    mor: 1,
    done: '防火衣專用洗衣機進場。分隊長貼了一張「火場回來，衣服先洗」。',
  },
  {
    id: 'hood',
    room: '廚房',
    txt: '廚房抽油煙機吸不動，煮飯時整層樓都是油煙。',
    fix: '核撥抽油煙機修繕',
    cost: 2,
    mor: 0.5,
    done: '抽油煙機修好了。今晚輪值煮飯的學弟說要煮三杯雞慶祝。',
  },
  {
    id: 'pc',
    keep: 1,
    room: '辦公室',
    txt: '辦公室電腦開機要五分鐘，填案件紀錄表常當機重打。',
    fix: '核撥電腦汰換',
    cost: 5,
    mor: 0.5,
    done: '辦公室換了新電腦。紀錄表不會再當機，有人偷偷裝了遊戲，你假裝沒看到。',
  },
  {
    id: 'desk',
    keep: 1,
    room: '值班台',
    txt: '民眾洽公（借防災宣導品、問消防安全檢查）要穿過車庫才到得了值班台。',
    fix: '核撥洽公窗口改善',
    cost: 4,
    mor: 0.3,
    done: '值班台旁開了一個洽公窗口，民眾不用再穿過車庫。',
  },
  {
    id: 'veh',
    room: '車庫',
    txt: '車庫裡一台車的幫浦異音、車門鉸鏈鬆了，隊員自己用束帶綁著。',
    fix: '當場簽准小修',
    cost: 8,
    veh: 8,
    done: '小修完成，車況回升。隊員把束帶收進抽屜，說下次還用得到。',
  },
];

/** 巡視紀錄（玩家第一次巡視才建立）；up 為各分隊已添置的設備 */
function stnVisitState() {
  if (!S.visit || typeof S.visit !== 'object') S.visit = { day: 0, n: 0, at: {}, fix: {}, tot: 0, up: {} };
  const V = S.visit;
  if (!V.up) V.up = {};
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
    fixed: !!(V && V.fix && V.fix[si] === S.day),
    n: today ? V.n : 0,
    tot: V ? V.tot || 0 : 0,
  };
}

/** 分隊已經添置的設備（防火衣洗衣機、新電腦、洽公窗口）：一次核撥，之後一直在 */
function stnUpgrades(si) {
  const V = S.visit;
  return (V && V.up && V.up[si]) || {};
}

/** 分隊車況最差、可以小修的在隊車 */
function stnWorstIdle(si) {
  let best = null;
  for (const u of stnUnits(si)) {
    if (u.st !== 'idle' || u.code === '警' || typeof fleetCond !== 'function') continue;
    if (fleetCond(u) >= 92) continue;
    if (!best || fleetCond(u) < fleetCond(best)) best = u;
  }
  return best;
}

/** 今天在這個分隊會看到的問題（分隊與日數雜湊；車輛小毛病只在有車可修時出現） */
function stnFinding(si) {
  const n = SPOT[si] ? SPOT[si].n : String(si);
  let h = S.day * 2654435761;
  for (let i = 0; i < n.length; i++) h = (h ^ n.charCodeAt(i)) * 16777619;
  h >>>= 0;
  const up = stnUpgrades(si);
  const pool = STN_FIND.filter((f) => (f.id !== 'veh' || stnWorstIdle(si)) && !(f.keep && up[f.id]));
  return pool.length ? pool[h % pool.length] : null;
}

/** 巡視與處理 */
function stnAct(act, si) {
  if (si == null || !SPOT[si]) return false;
  const name = stnName(si);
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
  if (act === 'fix') {
    const I = stnVisitInfo(si);
    const f = stnFinding(si);
    if (!I.visited || I.fixed || !f) return false;
    if (S.money < f.cost) {
      msg = '經費不足（需 ' + fmtMoney(f.cost) + '）';
      return false;
    }
    const V = stnVisitState();
    S.money -= f.cost;
    if (typeof acctLog === 'function') acctLog(f.veh ? 'maint' : 'bld', -f.cost);
    V.fix[si] = S.day;
    if (f.keep) V.up[si] = Object.assign({}, V.up[si], { [f.id]: 1 });
    if (f.mor && typeof hrMoraleEv === 'function') hrMoraleEv(f.mor, name + f.room + '修繕');
    if (f.veh) {
      const u = stnWorstIdle(si);
      if (u) u.cond = Math.min(100, (typeof fleetCond === 'function' ? fleetCond(u) : u.cond || 0) + f.veh);
    }
    msg = f.done + '（-' + fmtMoney(f.cost) + '）';
    return true;
  }
  return false;
}

/** 右欄：巡視與處理區塊 */
function stnActHTML(si) {
  const I = stnVisitInfo(si);
  let h = '<div class="hd mt">局長巡視</div><div class="stn-act">';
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
      ' 間；同一天跑越多間，效果越小。巡視後才看得到分隊的小問題。</span>';
  } else {
    h += '<div class="sub">今天已經來過了。</div>';
    const f = stnFinding(si);
    if (f) {
      h +=
        '<div class="stn-find' +
        (I.fixed ? ' ok' : '') +
        '"><b>🔎 ' +
        esc(f.room) +
        '</b> ' +
        esc(I.fixed ? f.done : f.txt) +
        (I.fixed
          ? ''
          : '<button data-stnv="fix:' +
            si +
            '"' +
            (S.money < f.cost ? ' disabled' : '') +
            '>' +
            esc(f.fix) +
            ' ' +
            fmtMoney(f.cost) +
            '</button><span class="sub">' +
            (f.veh ? '車況最差的在隊車 +' + f.veh : '士氣 +' + f.mor) +
            '</span>') +
        '</div>';
    }
  }
  h += '</div>';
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

/** 車輛列的處理按鈕：報停保養／復歸，車況不佳時顯示大修與汰換 */
function stnUnitBtns(u) {
  let b = '';
  if (u.st === 'idle') b += '<button data-oos="' + u.id + '">報停保養</button>';
  else if (u.st === 'oos' && !u.gone && (!u.oosReason || u.oosReason === '例行保養'))
    b += '<button data-ret="' + u.id + '">復歸</button>';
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
