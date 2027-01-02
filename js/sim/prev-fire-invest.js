// 火災預防科 · 火災調查：
// 社會矚目（重大火災、有人罹難、地標）或涉及法律責任歸屬（列管場所、工廠、機構、疑似縱火）的火災結案後立案調查。
// 玩家派員（警備車）到現場勘查，返隊後撰寫鑑定報告 1 日；逾期未完成扣評鑑。
// 鑑定出起火原因與延伸發現（住警器、逃生行為等），完成後可選一項與發現有因果關係的宣導，短期降低火場周邊相關案類。
// 矚目火警另有全市效應，逐日淡忘（prev-fire-news.js）。
'use strict';
const FI_DUE = 4; // 立案後須完成調查的天數
const FI_LAB = 1; // 現場勘查後撰寫鑑定報告天數
const FI_ACT_D = 2; // 完成調查後選擇宣導活動的期限（日）
const FI_FX_R = 10; // 宣導活動影響半徑（格）
function fiEnsure() {
  if (!S.fi) S.fi = { cases: [], fx: [], log: [], nDone: 0, nFail: 0 };
  return S.fi;
}
function fiLog(t) {
  const F = fiEnsure();
  F.log.unshift({ day: S.day, s: t });
  if (F.log.length > 20) F.log.length = 20;
}
// 案件雜湊（不使用模擬亂數，避免影響亂數序列）
const fiH = (inc, n) => (Math.imul((inc.id | 0) + n * 7919, 2654435761) >>> 0) / 4294967296;
// 立案理由
function fiWhy(inc) {
  const Kd = KIND[inc.k];
  if (!Kd || Kd.hoax) return null;
  if (inc.k === 'co') return fiH(inc, 1) < 0.35 ? ['一氧化碳中毒，涉熱水器安裝責任'] : null;
  if (Kd.cls !== '火警') return null;
  const B = inc.tac,
    h = fiH(inc, 1),
    w = [];
  if (B && B.lost > 0) w.push('火災致 ' + B.lost + ' 人罹難');
  if (B && B.lodd > 0) w.push('消防人員殉職');
  if ((Kd.lv || 0) >= 3) w.push('重大火災，社會矚目');
  if (venueOf(inc)) w.push('地標建物起火，媒體關注');
  if (inc.hzSite) w.push('列管場所，涉公共危險物品管理責任');
  else if (KIND[inc.k].liab && h < 0.55) w.push('涉及業者／管理權人責任歸屬');
  if (!w.length && (inc.k === 'mfire' || inc.k === 'hifire' || inc.k === 'carfire') && h < 0.08)
    w.push('疑似人為縱火，需會同警方鑑定');
  else if (!w.length && (inc.k === 'mfire' || inc.k === 'cook' || inc.k === 'cookodor') && h < 0.14)
    w.push('鄰里關注，里長要求說明起火原因');
  return w.length ? w : null;
}
// 調查發現：起火原因＋（住宅類）住警器與逃生情形、（機構類）照護人力
function fiFind(inc, why) {
  const f = [],
    h = (n) => fiH(inc, n),
    B = inc.tac;
  let cs = KIND[inc.k].fi || ['wire'];
  // 頂樓神明廳：用火引燃，不是租屋的電線
  if (inc.k === 'rooffire' && inc.tac)
    cs = inc.tac.radd.k === 'shrine' ? ['incense'] : cs.filter((c) => c !== 'incense');
  if (why.some((x) => /縱火/.test(x))) cs = ['arson'];
  f.push(cs[Math.floor(h(2) * cs.length)]);
  if (KIND[inc.k].home) {
    if (B && B.lost > 0) f.push('bath');
    else if ((B && B.vtot > 0 && h(3) < 0.5) || (!B && h(3) < 0.25)) f.push('bath_found');
    f.push(h(4) < 0.45 ? 'alarm_ok' : 'alarm_no');
  }
  if (inc.k === 'nursing' || inc.k === 'hospfire') f.push('care');
  return f;
}
// 結案時呼叫：符合條件即立案
function fiOnClose(inc) {
  if (TRAIN.inc && TRAIN.inc === inc.id) return;
  fiSaved(inc);
  const w = fiWhy(inc),
    nw = fiNewsRank(inc);
  if (!w) {
    if (nw) fiNewsClose(inc, nw);
    return;
  }
  const F = fiEnsure(),
    hi = w.some((x) => /罹難|殉職|矚目|媒體/.test(x));
  F.cases.push({
    id: uid++,
    n: inc.nm || KIND[inc.k].n,
    k: inc.k,
    addr: inc.addr,
    x: inc.x,
    y: inc.y,
    ax: inc.ax,
    ay: inc.ay,
    day: S.day,
    due: S.day + FI_DUE,
    why: w,
    hi: hi ? 1 : 0,
    news: nw ? 1 : 0,
    st: 'open',
    rdy: 0,
    act: '',
    find: fiFind(inc, w),
  });
  msg += '；火災預防科已立案調查（' + w[0] + '）';
  if (nw) fiNewsClose(inc, nw);
}
// 調查完成後可選的宣導（與調查發現有因果關係）
const fiActs = (c) => [...new Set((c.find || ['wire']).map((f) => FI_CAUSE[f].a))];
const fiCase = (id) => (S.fi && S.fi.cases.find((c) => c.id === id)) || null;
// 派員勘查：局本部警備車優先，其次最近的警備車、指揮車；回傳錯誤訊息，成功回傳 ''
function fiInvestigate(id) {
  const c = fiCase(id);
  if (!c) return '找不到調查案件';
  if (c.st !== 'open') return c.n + ' 已完成現場勘查';
  if (S.duties.some((d) => d.fi === id)) return c.n + ' 調查人員已出發';
  const d = /** @type {Duty} */ ({
    id: uid++,
    n: '火災調查：' + c.n,
    code: '警',
    dur: 70,
    rep: 0.5,
    sc: 30,
    x: c.x,
    y: c.y,
    ax: c.ax,
    ay: c.ay,
    left: 1e9,
    unit: null,
    run: 0,
    addr: c.addr,
    fi: id,
  });
  const hq = S.units.filter((u) => u.hq && u.code === '警' && u.st === 'idle');
  /** @type {Unit | null} */
  let u = null;
  if (hq.length) {
    const p = hq.map((x) => /** @type {[Unit, any]} */ ([x, chase(getF(d, modeOf(x.code)), x)])).find((a) => a[1]);
    if (p) {
      u = p[0];
      u._dp = p[1];
    }
  }
  if (!u) u = dutyNearest(d, ['警', '41']);
  if (!u) return '沒有可派遣的待命警備車或指揮車';
  dutyAssign(d, u);
  return '';
}
// 勘查完成 → 撰寫鑑定報告
function fiDutyDone(d) {
  const c = fiCase(d.fi);
  if (!c || c.st !== 'open') return;
  c.st = 'lab';
  c.rdy = S.day + FI_LAB;
  fiLog(c.n + '：現場勘查完成，採證送鑑定，第 ' + c.rdy + ' 日完成報告');
}
// 每日：報告完成、逾期、宣導活動到期
function fiDaily() {
  fiEvtDaily();
  const F = S.fi;
  if (!F) return;
  for (const c of F.cases) {
    if (c.st === 'lab' && S.day >= c.rdy) {
      c.st = 'act';
      c.actDue = S.day + FI_ACT_D;
      F.nDone++;
      (F.per = F.per || { done: 0, fail: 0, save: 0 }).done++;
      const g = repGain(c.hi ? 2 : 1.2, '火災原因鑑定');
      // 縱火案：鑑定結果協助警方鎖定嫌犯破案
      if ((c.find || [])[0] === 'arson') {
        const g2 = repGain(1.5, '協助縱火案破案');
        if (S.hz) hazRel('med', 4);
        fiLog(c.n + '：火調鑑定協助警方鎖定縱火嫌犯，破案（評鑑 +' + g2.toFixed(1) + '）');
      }
      fiLog(c.n + '：鑑定完成，' + FI_CAUSE[(c.find || ['wire'])[0]].n + '（評鑑 +' + g.toFixed(1) + '）');
      msg = '火災調查完成：' + c.n + '，可選擇預防宣導活動';
    } else if (c.st === 'open' && S.day > c.due) {
      c.st = 'fail';
      F.nFail++;
      (F.per = F.per || { done: 0, fail: 0, save: 0 }).fail++;
      const p = c.hi ? 4 : 2;
      repLose(p, '火災調查逾期');
      if (S.hz) {
        hazRel('med', -5);
        hazRel('pol', -3);
      }
      fiLog(c.n + '：逾期未完成調查，遭議會與媒體質疑（評鑑 -' + p + '，媒體信任 -5、議會關係 -3）');
      msg = '火災調查逾期：' + c.n + '（評鑑 -' + p + '）';
    } else if (c.st === 'act' && S.day > (c.actDue || 0)) {
      c.st = 'done';
      fiLog(c.n + '：未辦理宣導活動，結案');
    }
  }
  F.fx = F.fx.filter((f) => S.day <= f.until);
  if (F.news) F.news = fiNewsOn();
  if (S.day % FI_AWARD_D === 0) fiAward();
  F.cases = F.cases.filter((c) => !(c.st === 'done' || c.st === 'fail') || S.day - c.day < 12);
}
// 宣導效果倍率：媒體信任高時願意協助宣傳；有防災教育館再加兩成
const fiMedX = () => +(hazMedFx() * (stnFacN('edu') ? 1.2 : 1)).toFixed(2);
// 選擇宣導活動；回傳訊息
function fiAct(id, a) {
  const c = fiCase(id);
  if (!c || c.st !== 'act') return '';
  if (a === 'none') {
    c.st = 'done';
    fiLog(c.n + '：不辦理宣導，結案');
    return c.n + ' 結案（未辦理宣導）';
  }
  const A = FI_ACT[a];
  if (!A || !fiActs(c).includes(a)) return '';
  const cost = fiCost(A);
  if (S.money < cost) return '經費不足（需 ' + cost + ' 萬）';
  S.money -= cost;
  acctLog('prev', -cost);
  c.st = 'done';
  c.act = a;
  const m = fiMedX();
  fiEnsure().fx.push({ a, x: c.x, y: c.y, until: S.day + A.d, src: c.n, m });
  if (S.hz) hazRel('med', 2);
  const nw = c.news ? fiNewsAdd(c.n, m, a) : null,
    city = nw ? '；全市相關火警' + fiNewsFx(nw) + '，逐日淡忘' : '';
  const car = civCarNote(prevCarDuties(a, c.x, c.y, c.addr));
  fiLog(
    c.n + '：於周邊辦理「' + A.n + '」，為期 ' + A.d + ' 日' + (m !== 1 ? '（宣導效果 ×' + m + '）' : '') + city + car,
  );
  return '已於 ' + c.addr + ' 周邊辦理' + A.n + '（-' + cost + ' 萬，' + A.d + ' 日）' + city + car;
}
// 宣導效果：位置 (x,y) 上對案類 k 有效的活動
function fiFx(k, x, y) {
  const F = S.fi;
  if (!F || !F.fx.length) return [];
  return F.fx.filter((f) => FI_ACT[f.a].k.includes(k) && Math.abs(f.x - x) + Math.abs(f.y - y) <= FI_FX_R);
}
// 進線時：宣導範圍內與全市新聞效應的案類有機率不發生，取較高的一項（spawn 呼叫，回傳 true 表示取消）
function fiCut(k, c) {
  const near = Math.max(0, ...fiFx(k, c[0], c[1]).map((f) => (FI_ACT[f.a].cut || 0) * (f.m || 1))),
    city = fiCityCut(k),
    cut = Math.max(near, city);
  if (!(cut > 0 && rng() < cut)) return false;
  if (city > near) {
    const F = fiEnsure();
    F.nCity = (F.nCity || 0) + 1;
  }
  return true;
}
// 案件建立後：早期偵知縮短處置、逃生宣導標記
function fiOnSpawn(inc) {
  const ce = fiCityEsc(inc.k);
  if (ce > 0) {
    inc.fiEsc = Math.max(inc.fiEsc || 0, ce);
    inc.fiNews = 1;
  }
  const fs = fiFx(inc.k, inc.x, inc.y);
  if (!fs.length) return;
  for (const f of fs) {
    const A = FI_ACT[f.a];
    if (A.dur) inc.dur *= A.dur;
    if (A.esc) inc.fiEsc = Math.max(inc.fiEsc || 0, A.esc);
    if (!(inc.fiFx = inc.fiFx || []).includes(f.a)) inc.fiFx.push(f.a);
  }
}
// 社區夥伴：媒體信任 70 以上時，社區與里長協助場地與動員，宣導費用減半
// 火屬性：市民特別聽局長的宣導，費用同樣減半（不重複打折）
const fiCost = (A) => {
  const half = S.hz && S.hz.rel && S.hz.rel.med >= 70 ? 0.5 : 1,
    x = Math.min(half, S.trait === 'flame' ? FLAME_COST : 1);
  return x < 1 ? Math.ceil(A.cost * x) : A.cost;
};
// ── 正面回饋 ──
// 宣導救了一家人：宣導範圍內的住宅火警無人罹難，且住警器或逃生宣導有發揮作用（約一半的案件會被注意到、上新聞）
function fiSaved(inc) {
  const fx = inc.fiFx || [];
  const a = fx.includes('smoke') ? 'smoke' : fx.includes('escape') ? 'escape' : '';
  if (!a || !KIND[inc.k].home || (inc.tac && inc.tac.lost > 0) || fiH(inc, 7) >= 0.5) return;
  const F = fiEnsure(),
    g = repGain(1, '防火宣導救援', inc);
  F.nSave = (F.nSave || 0) + 1;
  (F.per = F.per || { done: 0, fail: 0, save: 0 }).save++;
  if (S.hz) hazRel('med', 3);
  const t =
    a === 'smoke'
      ? '住警器半夜響起，一家人及早逃出，住戶感謝消防局日前到社區宣導'
      : '住戶記得「小火快逃、濃煙關門」，全家在房內關門等待救援，平安獲救';
  fiLog((inc.nm || KIND[inc.k].n) + '：' + t + '（評鑑 +' + g.toFixed(1) + '）');
  msg += '；宣導成效：' + t;
}
// 里長邀請宣導（媒體信任高時，由 hazRelDaily 呼叫）：在市區住宅區免費辦一場
function fiInvite() {
  const c = SPAWNC.filter((p) => inCity(p[0], p[1]));
  if (!c.length) return;
  const p = c[Math.floor(rng() * c.length)],
    a = ['smoke', 'escape', 'unattended', 'elec'][Math.floor(rng() * 4)],
    A = FI_ACT[a],
    m = fiMedX();
  fiEnsure().fx.push({ a, x: p[0], y: p[1], until: S.day + A.d, src: '里長邀請', m });
  prevCarDuties(a, p[0], p[1], '里長邀請・社區活動中心');
  fiLog('里長邀請到社區辦理「' + A.n + '」（免費，' + A.d + ' 日）');
  msg = '社區夥伴：里長邀請消防局到社區辦理' + A.n;
}
// 在市區隨機住宅區辦一場免費宣導（里長邀請、企業贊助、社區事件共用）
function fiCampAt(a, src) {
  const c = SPAWNC.filter((p) => inCity(p[0], p[1]));
  if (!c.length || !FI_ACT[a]) return;
  const p = c[Math.floor(rng() * c.length)],
    m = fiMedX();
  fiEnsure().fx.push({ a, x: p[0], y: p[1], until: S.day + FI_ACT[a].d, src, m });
  prevCarDuties(a, p[0], p[1], src);
}
// 戰術畫面：受困者依宣導自行避難
function fiTacInit(inc, B) {
  // 住警器宣導：提早發現，起始火勢與煙層較小
  if ((inc.fiFx || []).includes('smoke') && !B.psych) {
    let k = 0;
    for (const x of B.cells)
      if (x.h > 0 || x.s > 0) {
        x.h *= 0.65;
        x.s *= 0.6;
        k++;
      }
    if (k) {
      B.fiAlarm = 1;
      radio(inc, '受理', '住宅警報器提早響起，住戶發現起火即報案，火勢仍在初期。');
    }
  }
  if (!inc.fiEsc) return;
  let n = 0;
  for (const x of B.cells) {
    const v = x.vic || 0;
    for (let i = 0; i < v; i++)
      if (rng() < inc.fiEsc) {
        x.vic--;
        n++;
      }
  }
  if (n) {
    B.vtot = Math.max(0, (B.vtot || 0) - n);
    B.esc = (B.esc || 0) + n;
    B.fiEsc = n;
    radio(
      inc,
      '受理',
      inc.hzDemo && !(inc.fiFx || []).includes('escape')
        ? '業者自衛消防編組已引導 ' + n + ' 名員工疏散至集合點。'
        : inc.fiNews && !(inc.fiFx || []).some((a) => FI_ACT[a].esc)
          ? '報案人表示：看過日前的火警新聞，已有 ' + n + ' 名住戶依「小火快逃、濃煙關門」自行避難。'
          : '報案人表示：社區日前辦理火場逃生宣導，已有 ' + n + ' 名住戶依「小火快逃、濃煙關門」自行避難。',
    );
  }
}
