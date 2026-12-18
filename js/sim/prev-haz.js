// 危險物品管理科（日後併入「火災預防科」的一個業務區塊）：
// 列管場所（加油站、液化石油氣分裝場、化工廠、冷凍倉儲、粉塵工廠、儲能案場）的合規率會逐日下滑；
// 科內每日自動排定安全檢查（以各分隊警備車公務執行），違規依消防法自動裁處罰鍰並限期改善、到期複查；
// 玩家只需決定兩難事項：民代關說、業者寬限、送禮、訴願、民眾檢舉、媒體詢問違規名單。
// 長期關係：議會關係（pol）與媒體信任（med）隨裁示累積，影響預算、關說頻率、曝光時的追究力道與宣導成效；
// 關說、收禮、隱匿名單會記入「舊案」，日後可能被媒體追蹤報導翻出來（不必等到出事）。
// 合規率影響：(1) 對應案類的發生權重 (2) 該類案件發生在列管場所的機率
// (3) 發生在近期檢查合格的場所時，已掌握化學品資料（戰術畫面免化物辨識）、處置時間縮短
'use strict';
const HAZ_T = {
  gas: { n: '加油站', ic: '⛽', k: ['gasstn'], z: ['city'], cnt: 4, p: 0.75 },
  lpg: { n: '液化石油氣分裝場', ic: '🛢', k: ['gasblast'], z: ['city', 'industry'], cnt: 2, p: 0.6 },
  chem: { n: '化工廠', ic: '⚗', k: ['chemfire', 'chem', 'majorind'], z: ['industry', 'city'], cnt: 3, p: 0.5 },
  cold: { n: '冷凍倉儲（液氨）', ic: '❄', k: ['nh3leak'], z: ['industry', 'port', 'city'], cnt: 1, p: 0.8 },
  dust: { n: '粉塵作業工廠', ic: '🌫', k: ['dustexp'], z: ['industry', 'city'], cnt: 1, p: 0.8 },
  bess: { n: '儲能案場', ic: '🔋', k: ['bessfire'], z: ['industry', 'city', 'rural'], cnt: 1, p: 0.8 },
};
const HAZ_MAXRUN = 2; // 同時執行的檢查上限（科內檢查人力）
const HAZ_DAYQ = 3; // 每日自動排定的檢查件數上限
const HAZ_CYCLE = 10; // 例行檢查週期（日）：超過即排入檢查
const HAZ_DLG_D = 2; // 兩難事項未裁示的期限（日）：逾期依法處理（選項 law）
const HAZ_DECAY = 0.025; // 每日合規率下滑
const HAZ_RE_D = 3; // 違規限期改善天數（到期須複查）
const HAZ_FRESH_D = 20; // 檢查合格後，現場資料視為最新的天數
const HAZ_CODES = ['警', '41']; // 可執行檢查的車種（警備車為主，無警備車時由指揮車執行）
// 地圖生成後依地圖種子產生列管場所（獨立亂數，不影響模擬亂數序列）
function hazGen() {
  let st = ((S.seed || 1) ^ 0x9e3779b9) >>> 0;
  const R = () => {
    let t = (st = (st + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const sites = [],
    used = [];
  let id = 1;
  for (const t of Object.keys(HAZ_T)) {
    const T = HAZ_T[t];
    for (let n = 0; n < T.cnt; n++) {
      let cand = [];
      for (const z of T.z) {
        cand = SPAWNC.filter(
          (c) =>
            zoneOf(c[0], c[1]) === z &&
            (z !== 'city' || inCity(c[0], c[1])) &&
            !lmkAt(c[0], c[1]) &&
            used.every((u) => Math.abs(u[0] - c[0]) + Math.abs(u[1] - c[1]) >= 5),
        );
        if (cand.length) break;
      }
      if (!cand.length) continue;
      const c = cand[Math.floor(R() * cand.length)],
        a = nbRoad(c[0], c[1]);
      if (!a) continue;
      used.push(c);
      // 路名不重複（同路名多處時加「二」「三」區分）
      let rd = RDN[Math.floor(R() * RDN.length)] + '路';
      const dup = sites.filter((x) => x.addr === rd || x.addr.startsWith(rd + '（')).length;
      if (dup) rd += '（' + '二三四五六'[Math.min(4, dup - 1)] + '）';
      sites.push({
        id: id++,
        t,
        n: T.n + '（' + rd + '）',
        addr: rd,
        x: c[0],
        y: c[1],
        ax: a[0],
        ay: a[1],
        comp: +(0.4 + R() * 0.35).toFixed(2),
        last: 0,
        re: 0,
        nInsp: 0,
        nViol: 0,
      });
    }
  }
  return { sites, log: [], fineTot: 0 };
}
function hazEnsure() {
  if (!S.hz && SPAWNC.length) S.hz = hazGen();
  if (S.hz) {
    if (!S.hz.dlg) S.hz.dlg = [];
    if (!S.hz.q) S.hz.q = { day: 0, n: 0 };
    if (!S.hz.rel) S.hz.rel = { pol: 50, med: 50 };
    if (!S.hz.old) S.hz.old = [];
  } // 舊存檔補欄位
  return S.hz;
}
// ── 長期關係 ──
const HAZ_OLD_D = 30; // 舊案被翻出的追溯期（日）
const HAZ_REL_N = { pol: '議會關係', med: '媒體信任' };
/** 調整關係值（0～100），回傳變動說明文字 @param {'pol'|'med'} k @param {number} d */
function hazRel(k, d) {
  const r = hazEnsure().rel;
  r[k] = Math.max(0, Math.min(100, r[k] + d));
  return HAZ_REL_N[k] + (d > 0 ? ' +' : ' ') + d;
}
// 曝光時的追究倍率：媒體信任 50 → ×1；0 → ×1.5；100 → ×0.5
const hazMedK = () => 1 + (50 - (S.hz && S.hz.rel ? S.hz.rel.med : 50)) / 100;
// 宣導成效倍率（媒體願意幫忙宣傳）：信任 50 → ×1；0 → ×0.8；100 → ×1.2
const hazMedFx = () => 0.8 + (S.hz && S.hz.rel ? S.hz.rel.med : 50) / 250;
// 民代關說機率門檻（重罰時）：議會關係越好，民代越認為「找局長說得上話」；50 → 40%
const hazLobbyP = () => 0.1 + (S.hz && S.hz.rel ? S.hz.rel.pol : 50) * 0.003;
// 兩難事項不是天天有：同一天最多新增一件，且待裁示的不超過 2 件（其餘情況直接依法處理）
const hazDlgOK = () => {
  const H = S.hz;
  return !!H && H.dlgDay !== S.day && (H.dlg || []).length < 2;
};
// 記一筆舊案（關說免罰、收禮、隱匿名單）
function hazOld(t, s, who) {
  hazEnsure().old.push({ t, site: s.id, n: s.n, day: S.day, who: who || '' });
}
/** @type {Record<string,{n:string,d:(o:any)=>string,pen:number,med:number,pol:number}>} */
const HAZ_OLD_T = {
  lob: { n: '關說免罰', d: (o) => '違規經' + (o.who || '民代') + '關說而免罰', pen: 6, med: -8, pol: -8 },
  gift: { n: '收受禮品', d: () => '檢查人員收受業者禮品後放水', pen: 5, med: -10, pol: 0 },
  hide: { n: '隱匿名單', d: () => '違規業者名單遭消防局隱匿不公布', pen: 3, med: -6, pol: 0 },
  lodhide: {
    n: '隱匿職安事故調查',
    d: () => '消防人員因公傷亡職安事故調查報告遭封存或不公開處理',
    pen: 7,
    med: -12,
    pol: -6,
  },
};
// 舊案曝光：評鑑依媒體信任加重、關係下滑；場所的對應旗標一併解除（之後出事不再重複追究）
function hazExpose(o, how) {
  const H = S.hz,
    T = HAZ_OLD_T[o.t],
    s = hazSite(o.site),
    pen = Math.round(T.pen * hazMedK());
  H.old = H.old.filter((x) => x !== o);
  S.rep -= pen;
  if (typeof pubAdd === 'function') pubAdd(-3, '弊案曝光');
  hazRel('med', T.med);
  if (T.pol) hazRel('pol', T.pol);
  if (s) {
    if (o.t === 'lob') s.lob = 0;
    if (o.t === 'hide') s.hide = 0;
  }
  const t = how + '：' + o.n + '（' + (S.day - o.day) + ' 日前）' + T.d(o) + '（評鑑 -' + pen + '）';
  if (s) hazLog(s, t);
  msg = t;
  return pen;
}
// 每日：關係回歸中性、議會與媒體的後續動作、舊案追蹤報導
function hazRelDaily() {
  const H = hazEnsure();
  if (!H) return;
  const r = H.rel;
  // 媒體追蹤報導：信任越低越愛挖（50 → 每案每日 4.5%）；超過追溯期就沒人記得了
  H.old = H.old.filter((o) => S.day - o.day <= HAZ_OLD_D);
  for (const o of H.old.slice())
    if (S.day - o.day >= 3 && rng() < 0.02 + ((100 - r.med) / 100) * 0.05) hazExpose(o, '媒體追蹤報導');
  // 議會：關係差 → 質詢刪預算；關係好 → 議員爭取消防補助
  if (r.pol < 30 && rng() < 0.08) {
    const c = 5 + Math.round((30 - r.pol) / 3);
    H.budCut = (H.budCut || 0) + c;
    msg = '議會質詢火災預防科執法爭議，揚言刪減預算 ' + c + ' 萬';
  } else if (r.pol >= 75 && rng() < 0.08) {
    S.money += 10;
    acctLog('budget', 10);
    msg = '議員爭取消防安全補助：公務預算 +10 萬';
  }
  // 社區夥伴：媒體信任 65 以上，里長主動邀請到社區辦宣導（免費，效果依媒體信任加成）
  if (r.med >= 65 && rng() < 0.06 && typeof fiInvite === 'function') fiInvite();
  // 媒體：信任低 → 負面專題；信任高 → 正面報導
  if (r.med < 30 && rng() < 0.06) {
    S.rep -= 2;
    msg = '媒體專題質疑消防局稽查不力（評鑑 -2）';
  } else if (r.med >= 75 && rng() < 0.08) {
    S.rep += 1;
    msg = '媒體報導消防局公安稽查成效（評鑑 +1）';
  }
  // 緩慢回歸：議會關係回歸民意值（民意 70 → 議會慢慢升到 70），媒體信任回歸中性
  for (const k of ['pol', 'med']) {
    const tgt =
      k === 'pol' && typeof pubGet === 'function'
        ? Math.round(pubGet() + (typeof hrCouncilFace === 'function' ? hrCouncilFace() : 0) + hazRepFace())
        : 50;
    const gap = tgt - r[k];
    // 議會：每日拉近差距一成；媒體信任：每日拉近一成二（沒事時回到中立的專業距離）；皆至少 1 點
    const step = Math.max(1, Math.round(Math.abs(gap) * (k === 'pol' ? 0.1 : 0.12)));
    if (gap) r[k] += Math.sign(gap) * Math.min(Math.abs(gap), step);
  }
}
/** 評鑑（帳面專業指標）對議會的交代：評鑑係數 ×0.55 → -4、×1.0 → 0、×1.35（上限）→ +5 */
function hazRepFace() {
  if (typeof econRepFactor !== 'function') return 0;
  const f = econRepFactor(S.rep) - 1;
  return Math.max(-4, Math.min(5, f >= 0 ? (f / 0.35) * 5 : f * 8));
}
const hazSite = (id) => (S.hz && S.hz.sites.find((s) => s.id === id)) || null;
const hazRun = () => S.duties.filter((d) => d.haz).length;
function hazLog(s, t) {
  S.hz.log.unshift({ day: S.day, t: Math.round(S.t), n: s.n, s: t });
  if (S.hz.log.length > 24) S.hz.log.length = 24;
}
// 單一場所的風險倍率：合規 0.5 → 1.0；0.95 → 0.46；0.15 → 1.42
const hazRisk = (s) => (s.shut ? 0.1 : 0.4 + 1.2 * (1 - s.comp));
// 案類 k 的發生權重倍率（所有同類場所平均）；非列管案類回傳 1
function hazKindMult(k) {
  const H = S && S.hz;
  if (!H) return 1;
  const ts = Object.keys(HAZ_T).filter((t) => HAZ_T[t].k.includes(k));
  if (!ts.length) return 1;
  const ss = H.sites.filter((s) => ts.includes(s.t));
  if (!ss.length) return 1;
  return ss.reduce((a, s) => a + hazRisk(s), 0) / ss.length;
}
// 列管案類發生時，依類型機率改發生在某個列管場所（合規越差越容易被抽中）
function hazSpawn(k) {
  const H = hazEnsure();
  if (!H) return null;
  const t = Object.keys(HAZ_T).find((t) => HAZ_T[t].k.includes(k));
  if (!t) return null;
  const ss = H.sites.filter((s) => s.t === t && !s.shut && !S.inc.some((i) => i.hzSite === s.id));
  if (!ss.length || rng() >= HAZ_T[t].p) return null;
  const tot = ss.reduce((a, s) => a + hazRisk(s), 0);
  let r = rng() * tot,
    s = ss[ss.length - 1];
  for (const x of ss) {
    r -= hazRisk(x);
    if (r <= 0) {
      s = x;
      break;
    }
  }
  const inc = makeInc(k, [s.x, s.y], [s.ax, s.ay], zoneOf(s.x, s.y), true, { ax: s.ax, ay: s.ay });
  if (!inc) return null;
  inc.hzSite = s.id;
  inc.nm = KIND[k].n + '（' + s.n + '）';
  const fresh = s.demo || (s.comp >= 0.7 && s.last && S.day - s.last <= HAZ_FRESH_D);
  if (fresh) {
    inc.hzInfo = 1;
    inc.dur *= s.demo ? 0.75 : 0.85;
    if (s.demo) {
      inc.hzDemo = 1;
      inc.fiEsc = Math.max(inc.fiEsc || 0, 0.5);
    }
  } else if (s.comp < 0.35) inc.dur *= 1.15;
  hazRadio(inc);
  hazBlame(inc, s);
  return inc;
}
// 受理時的列管資料提示（無線電）
function hazRadio(inc) {
  const s = inc.hzSite && hazSite(inc.hzSite);
  if (!s) return;
  radio(
    inc,
    '受理',
    inc.hzInfo
      ? '本址為列管' +
          HAZ_T[s.t].n +
          '，第 ' +
          s.last +
          ' 日檢查合格：已掌握危險物品種類、存量與緊急遮斷位置，資料已傳送出勤單位。'
      : s.comp < 0.35
        ? '本址為列管' +
          HAZ_T[s.t].n +
          '，近期檢查紀錄不良（合規 ' +
          Math.round(s.comp * 100) +
          '%），可能有超量儲存或安全設備失效，請提高警覺！'
        : '本址為列管' + HAZ_T[s.t].n + '，列管資料已逾期，到場後請先確認危險物品種類。',
  );
}
// 戰術畫面：依火災預防科列管與安檢結果，實質影響現場設備、門鎖、可燃物與化學品資訊
function hazTacInit(inc, B) {
  const s = inc.hzSite ? hazSite(inc.hzSite) : null;
  if (!s) return;
  /** @type {Array<{n:string, fx:string, bad?:number}>} */
  const fx = [];
  B.hzFx = fx;
  if (inc.hzDemo) {
    if (B.chem && !B.chemK) B.chemK = 1;
    if (B.spk) B.spk.ok = true;
    if (B.sys) {
      for (const k in B.sys) {
        B.sys[k].ok = true;
        if (k === 'smx') B.sys[k].auto = true;
      }
    }
    let damped = 0;
    for (const x of B.cells) {
      if (x.h > 0 || x.s > 0) {
        x.h *= 0.75;
        x.s *= 0.78;
        damped++;
      }
    }
    if (B.gasL && B.gasL.t > 60) B.gasL.t = 60;
    if (B.gas !== undefined) B.gasK = 1;
    if (!B.out) {
      B.lk.clear();
      for (const e of B.ents || []) e.lock = 0;
      if (typeof tacDoorSyncLock === 'function') tacDoorSyncLock(B);
    }
    const items = ['門禁全開、圖資齊全'];
    if (damped) items.push('自衛編組初期壓制（火煙 −25%）');
    if (B.spk) items.push('自動撒水正常');
    if (B.chem) items.push('化學品免辨識');
    fx.push({ n: '🏅 自主管理示範場所', fx: items.join('、') });
    radio(
      inc,
      '受理',
      '本址為自主管理示範場所：業者自衛消防編組已啟動初期滅火、開啟各處門禁並於門口提供平面圖' +
        (B.chem ? '（場內為' + B.chem.n + '，免再化物辨識）' : '') +
        '。',
    );
    return;
  }
  if (inc.hzInfo) {
    const items = [];
    if (B.chem && !B.chemK) {
      B.chemK = 1;
      items.push('化學品免辨識（' + B.chem.n + '）');
    }
    if (B.spk) {
      B.spk.ok = true;
      items.push('撒水設備正常');
    }
    if (B.gas !== undefined) {
      B.gasK = 1;
      items.push('鋼瓶位置已掌握');
    }
    if (!items.length) items.push('近期安檢合格，危物資料與配置已掌握');
    fx.push({ n: '✅ 近期安檢合格', fx: items.join('、') });
    if (B.chem)
      radio(inc, '受理', '依危險物品列管資料：場內為' + B.chem.n + '，免再執行化物辨識，請依建議防護等級進入。');
    return;
  }
  // 違規失管／遭關說放水場所：實體負面後果（消防設備失效、安全門違規上鎖、超量堆置可燃物／未申報鋼瓶）
  const lob = !!(inc.hzLob || s.lob),
    hide = !!(inc.hzHide || s.hide),
    grace = !!inc.hzGrace,
    tip = !!inc.hzTip;
  if (s.comp < 0.45 || lob || hide || grace || tip) {
    const reasons = [];
    if (B.spk) {
      B.spk.ok = false;
      reasons.push('自動撒水閥遭關閉／失效');
    }
    if (B.sys) {
      const sk = Object.keys(B.sys)[0];
      if (sk) {
        B.sys[sk].ok = false;
        B.sys[sk].auto = false;
        reasons.push('場所排煙／自設故障');
      }
    }
    if (!B.out) {
      let locked = 0;
      for (const n of B.L.N) {
        if (locked >= 2 || n.ty !== 'room' || n.court) continue;
        for (const o of n.nb) {
          if (
            B.L.N[o].ty !== 'room' &&
            (typeof tacHasDoor === 'function' ? tacHasDoor(B, B.of, n.c, o) : !tacOpn(B, n.c, o, B.of))
          ) {
            const key = tacDK(B, B.of, n.c, o);
            if (!B.lk.has(key)) {
              B.lk.add(key);
              B.cd.add(key);
              locked++;
              break;
            }
          }
        }
      }
      const unlkEnt = (B.ents || []).find((e) => !e.lock);
      if (unlkEnt) {
        unlkEnt.lock = 1;
        locked++;
      }
      if (locked) {
        if (typeof tacDoorSyncLock === 'function') tacDoorSyncLock(B);
        reasons.push('逃生與通道門違規上鎖');
      }
    }
    let boosted = 0;
    for (const x of B.cells) {
      if (x.f === B.of && x.ty === 'room' && x.fu > 0) {
        x.fu = Math.min(1.45, x.fu * 1.25);
        boosted++;
      }
    }
    let addedGas = 0;
    if (!B.out && !tacNoFire(B) && B.gas === undefined) {
      const cand = B.L.N.find((n) => n.ty === 'room' && !n.court && n.c !== B.oc);
      if (cand) {
        B.gas = cand.c;
        B.gasF = B.of;
        B.gasK = 0;
        addedGas = 1;
      }
    }
    if (boosted || addedGas) reasons.push('違規超量堆置可燃物' + (addedGas ? '與未申報瓦斯鋼瓶' : ''));
    if (B.chem && !B.chemK) reasons.push('危物種類逾期未申報');
    const badTag =
      lob || hide || grace || tip
        ? '🚨 安檢放水後果（' + (lob ? '關說免罰' : hide ? '隱匿名單' : grace ? '寬限未改善' : '檢舉未稽查') + '）'
        : '⚠ 安檢不良場所（合規 ' + Math.round(s.comp * 100) + '%）';
    fx.push({ n: badTag, fx: reasons.join('、'), bad: 1 });
    radio(
      inc,
      '安全官',
      '現場查報：本址' +
        (lob
          ? '先前遭民代關說免罰、違規未改善'
          : hide
            ? '先前隱匿違規名單、管理鬆散'
            : grace
              ? '尚在寬限期間、缺失未改善'
              : tip
                ? '民眾檢舉違規未即時稽查'
                : '安檢合規率偏低') +
        '，實測發現' +
        reasons.join('、') +
        '，各組入室務必提高警覺！',
    );
  }
}
// 每日：合規率下滑、改善期限到期
function hazDaily() {
  const H = hazEnsure();
  if (!H) return;
  for (const g of H.dlg.slice())
    if (S.day - g.day >= HAZ_DLG_D) {
      const m = hazDecide(g.id, 'law');
      const s = hazSite(g.site);
      if (s) hazLog(s, '逾期未裁示，依法處理');
      if (m) msg = m;
    }
  // 民眾檢舉：每日約 5%，合規偏低的場所
  if (rng() < 0.05 && hazDlgOK()) {
    const c = H.sites.filter(
      (s) => s.comp < 0.6 && !H.dlg.some((g) => g.site === s.id) && !S.duties.some((d) => d.haz === s.id),
    );
    if (c.length) {
      const s = pick(c);
      hazDlg(
        'tip',
        s,
        0,
        '民眾檢舉' +
          s.n +
          pick(['夜間以桶裝違規灌裝', '後巷堆放大量未列管容器', '深夜有刺鼻氣味外洩', '偷偷擴建儲槽']) +
          '，要求立即稽查',
      );
    }
  }
  hazRelDaily();
  if (H.budCut) {
    const c = Math.min(S.money, H.budCut);
    S.money -= c;
    acctLog('budget', -c);
    H.budCut = 0;
    if (c) msg = '議會刪減預算：公務預算 -' + c + ' 萬';
  }
  for (const s of H.sites) {
    if (s.shut && S.day > s.shut) s.shut = 0;
    if (s.grace && S.day > s.grace) s.grace = 0;
    if (s.gift && S.day <= s.gift && rng() < 0.12) {
      s.gift = 0;
      const o = H.old.find((x) => x.t === 'gift' && x.site === s.id);
      if (o) hazExpose(o, '檢查人員收禮遭檢舉、政風介入');
      else {
        S.rep -= 6;
        hazLog(s, '檢查人員收受業者禮品遭檢舉，政風介入調查（評鑑 -6）');
      }
    } else if (s.gift && S.day > s.gift) s.gift = 0;
    s.comp = Math.max(0.15, +(s.comp - HAZ_DECAY * (s.demo ? 0.5 : 1)).toFixed(3));
    if (s.demo && s.comp < 0.6) hazDemoLose(s, '合規率跌破 60%');
    if (s.re && S.day > s.re) {
      s.re = 0;
      s.comp = Math.max(0.15, s.comp - 0.15);
      hazLog(s, '逾期未複查：業者未完成改善，合規率下降');
    }
  }
  if (S.rep <= 0) {
    S.rep = 0;
    S.over = true;
  }
}
// 場所是否到期需檢查：待複查 > 合規低 > 超過例行週期；回傳排序分數（越大越優先），0 表示不需
function hazDue(s) {
  if (S.duties.some((d) => d.haz === s.id) || s.last === S.day || S.hz.dlg.some((g) => g.site === s.id)) return 0;
  if (s.re) return 3 + (S.day >= s.re - 1 ? 1 : 0);
  const age = s.last ? S.day - s.last : 99;
  if (s.comp < 0.5) return 2 + (1 - s.comp);
  return age >= HAZ_CYCLE ? 1 + Math.min(1, age / 60) : 0;
}
// 派車執行檢查（警備車優先）；回傳錯誤訊息，成功回傳 ''
function hazInspect(id) {
  const H = hazEnsure(),
    s = hazSite(id);
  if (!H || !s) return '找不到列管場所';
  if (S.duties.some((d) => d.haz === id)) return s.n + ' 已在檢查中';
  if (hazRun() >= HAZ_MAXRUN) return '檢查人力已滿（同時最多 ' + HAZ_MAXRUN + ' 件）';
  const d = /** @type {Duty} */ ({
    id: uid++,
    n: (s.re ? '危險物品複查：' : '危險物品檢查：') + s.n,
    code: '警',
    dur: 50,
    rep: 0.4,
    sc: 20,
    x: s.x,
    y: s.y,
    ax: s.ax,
    ay: s.ay,
    left: 1e9,
    unit: null,
    run: 0,
    addr: s.addr,
    haz: id,
  });
  const u = dutyNearest(d, HAZ_CODES);
  if (!u) return '沒有可執行檢查的待命警備車';
  dutyAssign(d, u);
  return '';
}
// 公務派車：依車種順序找最近、可到達的待命車
function dutyNearest(d, codes) {
  for (const code of codes) {
    let best = null,
      bp = null,
      bd = INF;
    for (const u of S.units) {
      if (u.st !== 'idle' || u.code !== code || u.temp) continue;
      const e = Math.abs(u.x - d.x) + Math.abs(u.y - d.y);
      if (e >= bd) continue;
      const p = chase(getF(d, modeOf(u.code)), u);
      if (p) {
        best = u;
        bp = p;
        bd = e;
      }
    }
    if (best) {
      best._dp = bp;
      return best;
    }
  }
  return null;
}
function dutyAssign(d, u) {
  d.code = u.code;
  d.unit = u.id;
  S.duties.push(d);
  u.path = u._dp;
  delete u._dp;
  u.st = 'dgo';
  u.turn = 5 + rng() * 4;
  u.duty = d.id;
  u.inc = null;
  reindex();
}
// 自動排程：每 8 秒（遊戲時間）檢查一次；每日最多 HAZ_DAYQ 件，同時最多 HAZ_MAXRUN 件
function hazAuto() {
  const H = S.hz;
  if (!H || TRAIN.inc) return;
  if (S.t < (H.nextT || 0)) return;
  H.nextT = S.t + 8;
  // 清理：執行車輛已被改派的檢查勤務
  for (let i = S.duties.length - 1; i >= 0; i--) {
    const d = S.duties[i];
    if (!d.haz) continue;
    const u = S.units.find((x) => x.id === d.unit);
    if (!u || u.duty !== d.id) {
      S.duties.splice(i, 1);
      if (u && u.duty === d.id) u.duty = null;
    }
  }
  if (H.q.day !== S.day) H.q = { day: S.day, n: 0 };
  if (H.q.n >= HAZ_DAYQ || hazRun() >= HAZ_MAXRUN) return;
  let best = null,
    bs = 0;
  for (const s of H.sites) {
    const v = hazDue(s);
    if (v > bs) {
      bs = v;
      best = s;
    }
  }
  if (best && !hazInspect(best.id)) H.q.n++;
}
// 檢查完成：合格提升合規率；違規裁處罰鍰並限期改善（部分情況產生兩難事項，待局長裁示）
function hazInspDone(d) {
  const s = hazSite(d.haz);
  if (!s) return;
  const re = !!s.re;
  s.last = S.day;
  s.nInsp++;
  // 收過業者禮品：檢查人員睜一隻眼閉一隻眼，報告合格但實際未改善
  if (s.gift && S.day <= s.gift) {
    s.re = 0;
    hazLog(s, '檢查合格（合規 ' + Math.round(s.comp * 100) + '%）');
    return;
  }
  // 業者向檢查人員送禮（不論檢查結果，檢查照常進行）
  if (!re && !s.demo && rng() < 0.04 && hazDlgOK()) {
    hazDlg(
      'gift',
      s,
      0,
      '檢查結束後，業者硬塞' +
        pick(['中秋禮盒與商品禮券', '高級茶葉禮盒', '餐廳招待券', '加油禮券']) +
        '給檢查人員，表示「只是一點心意，以後還請多多關照」',
    );
    // 送禮另案處理，檢查結果照常判定
  }
  if (re) {
    if (rng() < 0.85) {
      s.re = 0;
      s.comp = +Math.min(0.97, 0.88 + rng() * 0.08).toFixed(2);
      hazLog(s, '複查合格，缺失均已改善（合規 ' + Math.round(s.comp * 100) + '%）');
      return;
    }
    const f = Math.round(6 + rng() * 4);
    // 複查未過：業者常以設備採購、施工期程為由請求寬限
    if (rng() < 0.35 && hazDlgOK()) {
      hazDlg(
        'grace',
        s,
        f,
        '複查仍未改善，業者以「' +
          pick(['改善工程需廠商排程', '防爆設備進口需時', '需停產才能施工', '主管機關審查中']) +
          '」為由，申請寬限 7 日',
      );
      return;
    }
    hazFine(s, f, '複查仍未改善：再處罰鍰 ' + f + ' 萬，重新限期 ' + HAZ_RE_D + ' 日改善');
    return;
  }
  if (rng() < (1 - s.comp) * 0.9) {
    const items = 1 + (rng() < 0.4 ? 1 : 0) + (rng() < (1 - s.comp) * 0.5 ? 1 : 0);
    const VI = [
      '儲存量超過核准量',
      '安全距離不足',
      '靜電接地失效',
      '緊急遮斷閥故障',
      '滅火設備未定期檢修',
      '未設置洩漏偵測警報',
      '管理人員未在場',
    ];
    const what = [];
    for (let i = 0; i < items; i++) {
      const v = VI[Math.floor(rng() * VI.length)];
      if (!what.includes(v)) what.push(v);
    }
    let f = 0;
    for (let i = 0; i < items; i++) f += 2 + Math.round(rng() * 8); // 消防法：公共危險物品違規處新臺幣 2 萬～10 萬元罰鍰（每項）
    s.nViol++;
    hazDemoLose(s, '查獲違規');
    const txt = '查獲違規 ' + items + ' 項（' + what.join('、') + '）';
    // 重罰時民代常出面關說；違規業者多時媒體會追問名單；重罰業者可能提起訴願
    const r = rng();
    if (f >= 8 && r < hazLobbyP() && hazDlgOK()) {
      const who = pick(['轄區市議員服務處', '地方里長', '業者所屬公會理事長', '某立委辦公室']);
      hazDlg('lobby', s, f, txt + '，擬罰鍰 ' + f + ' 萬；' + who + '來電，希望「從輕發落、給業者一次機會」', who);
      return;
    }
    hazFine(s, f, txt + '：罰鍰 ' + f + ' 萬，限期 ' + HAZ_RE_D + ' 日改善（第 ' + (S.day + HAZ_RE_D) + ' 日前複查）');
    msg = '危險物品檢查：' + s.n + ' 查獲違規，罰鍰 ' + f + ' 萬';
    if (f >= 10 && r < 0.4 && hazDlgOK())
      hazDlg(
        'appeal',
        s,
        f,
        '業者不服 ' +
          f +
          ' 萬罰鍰，委任律師提起訴願，主張「' +
          pick(['檢查程序未會同業者代表', '超量是盤點誤差', '設備已在檢查前報修']) +
          '」',
      );
    else if (r > 0.95 && hazDlgOK())
      hazDlg('pub', s, 0, '記者詢問本次查獲違規的' + HAZ_T[s.t].n + '名單，是否公布業者名稱？');
    return;
  }
  s.comp = +Math.min(0.97, s.comp + 0.3 + rng() * 0.1).toFixed(2);
  hazLog(s, '檢查合格（合規 ' + Math.round(s.comp * 100) + '%）');
  hazGood(s);
}
// 自主管理示範場所：連續 3 次檢查合格且合規 85% 以上即授證；違規或合規跌破 60% 即取消
// 示範場所：合規下滑減半、不會出現送禮與關說、出事時資料一律最新（處置時間 -25%）、自衛消防編組先疏散半數人員
const HAZ_DEMO_N = 3;
function hazGood(s) {
  if (s.comp < 0.85) return;
  s.good = (s.good || 0) + 1;
  if (!s.demo && s.good >= HAZ_DEMO_N) {
    s.demo = 1;
    const g = repGain(0.8);
    hazRel('med', 2);
    hazLog(s, '連續 ' + HAZ_DEMO_N + ' 次檢查合格，授證「自主管理示範場所」（評鑑 +' + g.toFixed(1) + '）');
    msg = '火災預防科：' + s.n + ' 獲頒自主管理示範場所';
  }
}
function hazDemoLose(s, why) {
  s.good = 0;
  if (!s.demo) return;
  s.demo = 0;
  hazLog(s, why + '，取消自主管理示範場所資格');
}
// 依法裁處：收取罰鍰、限期改善
function hazFine(s, f, txt) {
  S.money += f;
  acctLog('fine', f);
  S.hz.fineTot += f;
  s.re = S.day + HAZ_RE_D;
  s.comp = +Math.max(s.comp, 0.55).toFixed(2);
  hazLog(s, txt);
}
// 行政裁量難題（三難／四難）：第一個選項一律為「依法」處理，逾期未裁示時採用；中段提供開限改單、折衷減罰、寬限附條件等實務緩衝方案
const HAZ_DLG = {
  lobby: {
    n: '民代關說',
    ic: '⚖',
    opt: [
      ['law', '依法全額裁處', '收取全額罰鍰並限期改善；明日公務預算 -8 萬，議會關係 -12，媒體信任 +2', 'law'],
      [
        'half',
        '折衷裁處最低額罰鍰',
        '罰鍰減半（至少 2 萬）並開限改單 3 日複查；明日預算 -3 萬，議會關係 -3，不記舊案',
        'mid',
      ],
      [
        'notice',
        '先開限期改善通知單',
        '本次免罰鍰，開立正式限改單 3 日複查並督導改善；議會關係 +2，媒體信任 -1，不記舊案',
        'mid',
      ],
      [
        'soft',
        '從輕發落（免罰免複查）',
        '免罰、不列複查，議會關係 +10；記為舊案：日後出事或遭媒體翻出時評鑑 -8／-6（媒體信任低時加重）',
        'risk',
      ],
    ],
  },
  grace: {
    n: '業者請求寬限',
    ic: '⏳',
    opt: [
      [
        'law',
        '駁回並勒令停工 3 日',
        '再處罰鍰並停工改善 3 日（停工期不會出事）；業者陳情，評鑑 -0.5，議會關係 -4',
        'law',
      ],
      [
        'cond',
        '限改單＋減量營運寬限 5 日',
        '折衷罰鍰減半、要求減量存放並 5 日複查，合規 +8%；議會關係 +1，期間出事評鑑 -2',
        'mid',
      ],
      [
        'short',
        '給予短期寬限 3 日',
        '暫不處罰，僅給 3 日緩衝並預排複查，合規 +3%；議會關係 +2，期間出事評鑑 -3',
        'mid',
      ],
      ['grace', '同意完整寬限 7 日', '暫不處罰，7 日後複查，議會關係 +3；寬限期間若發生事故，評鑑 -5', 'risk'],
    ],
  },
  gift: {
    n: '業者送禮',
    ic: '🎁',
    opt: [
      ['law', '退回並簽報政風', '嚴正拒絕並通報政風登錄；評鑑 +0.5，媒體信任 +4，議會關係 -1', 'law'],
      [
        'return',
        '婉拒退回、口頭告誡',
        '原封退還禮品、照常依規複查，不擴大簽報；評鑑 +0.2，媒體信任 +1，不記舊案',
        'mid',
      ],
      [
        'take',
        '收下，人情世故',
        '未來 10 日檢查放水「合格」但實際未改善；記為舊案，可能遭政風檢舉或媒體翻出（評鑑 -5 起，媒體信任 -10）',
        'risk',
      ],
    ],
  },
  appeal: {
    n: '業者提起訴願',
    ic: '📜',
    opt: [
      ['law', '維持原處分應訴', '法務作業 -2 萬，議會關係 -2；約 80% 駁回，20% 撤銷退費（評鑑 -1）', 'law'],
      [
        'recheck',
        '派員會同複查、折衷減罰',
        '重勘達成和解，退還半數罰鍰並維持限改單，合規 +5%；免訴訟風險，議會 +1，媒體 +1',
        'mid',
      ],
      [
        'convert',
        '改開限期改善通知單',
        '撤銷罰鍰退費，改以正式限改單 3 日複查；合規不降、免應訴，議會關係 +2，媒體信任 -1',
        'mid',
      ],
      [
        'drop',
        '自行撤銷處分免複查',
        '全額退還罰鍰且不複查，議會關係 +3；業者認罰則可談，合規 -5%，媒體信任 -2',
        'risk',
      ],
    ],
  },
  tip: {
    n: '民眾檢舉',
    ic: '📞',
    opt: [
      ['law', '立即夜間突擊檢查', '加班費 -3 萬，媒體信任 +4；約 70% 當場查獲重罰並限期改善', 'law'],
      ['day', '隔日日間專案稽查', '行政費 -1 萬（免夜間加班），約 50% 查獲違規裁罰並限改，媒體信任 +2', 'mid'],
      [
        'notice',
        '發函開立限期改善單',
        '免經費，立即發函限改 3 日後複查，合規 +4%；媒體信任 -1，3 日內出事評鑑 -2',
        'mid',
      ],
      ['skip', '排入例行檢查', '不需加班；合規 -8%，媒體信任 -3；5 日內該場所出事時評鑑 -4（檢舉未處理）', 'risk'],
    ],
  },
  pub: {
    n: '媒體詢問違規名單',
    ic: '📰',
    opt: [
      [
        'law',
        '全數公布業者名稱',
        '同類場所合規 +6%（嚇阻效果），媒體信任 +8；公會透過民代抗議，明日預算 -5 萬，議會關係 -5',
        'law',
      ],
      [
        'anon',
        '公布業別與缺失態樣（去識別化）',
        '公開該類常見缺失與限改進度、不點名商號；同類場所合規 +3%，媒體信任 +2，議會關係 -1，不記舊案',
        'mid',
      ],
      ['hide', '不予公布', '媒體信任 -4；記為舊案：日後出事或遭追蹤報導時被指隱匿，評鑑 -3 起', 'risk'],
    ],
  },
};
function hazDlg(t, s, f, txt, who) {
  S.hz.dlg.push({ id: uid++, t, site: s.id, fine: f, txt, day: S.day, who: who || '' });
  S.hz.dlgDay = S.day;
  hazLog(s, txt + '（待局長裁示）');
  msg = '火災預防科：' + s.n + ' ' + HAZ_DLG[t].n + '，請至局本部「火災預防」頁裁示';
}
// 裁示（opt 為 HAZ_DLG 選項代碼）；回傳訊息
function hazDecide(id, opt) {
  const H = hazEnsure(),
    i = H ? H.dlg.findIndex((g) => g.id === id) : -1;
  if (i < 0) return '';
  const g = H.dlg[i],
    s = hazSite(g.site);
  H.dlg.splice(i, 1);
  if (!s) return '';
  switch (g.t + ':' + opt) {
    case 'lobby:law':
      hazFine(s, g.fine, '拒絕關說，依法全額裁處：罰鍰 ' + g.fine + ' 萬，限期 ' + HAZ_RE_D + ' 日改善');
      H.budCut = (H.budCut || 0) + 8;
      hazRel('pol', -12);
      hazRel('med', 2);
      return '已依法全額裁處 ' + s.n + '（罰鍰 ' + g.fine + ' 萬），民代揚言刪減預算（議會 -12、媒體 +2）';
    case 'lobby:half': {
      const hf = Math.max(2, Math.round(g.fine / 2));
      hazFine(s, hf, '折衷依最低額裁處：罰鍰 ' + hf + ' 萬，開立限期 ' + HAZ_RE_D + ' 日改善通知單');
      H.budCut = (H.budCut || 0) + 3;
      hazRel('pol', -3);
      return '已折衷裁處 ' + s.n + ' 最低罰鍰 ' + hf + ' 萬並開立限改單（議會 -3）';
    }
    case 'lobby:notice':
      s.re = S.day + HAZ_RE_D;
      s.comp = +Math.max(s.comp, 0.55).toFixed(2);
      hazRel('pol', 2);
      hazRel('med', -1);
      hazLog(s, '先開立限期改善通知單（免此次罰鍰），限第 ' + s.re + ' 日前完成改善並複查');
      return '已對 ' + s.n + ' 開立限期改善通知單（3 日內複查，議會 +2）';
    case 'lobby:soft':
      s.lob = 1;
      s.re = 0;
      hazOld('lob', s, g.who);
      hazRel('pol', 10);
      hazLog(s, '局長裁示從輕發落：免罰、不列複查');
      return '已從輕發落 ' + s.n + '（議會關係 +10）';
    case 'grace:law':
      hazFine(s, g.fine, '駁回寬限，依法處分：罰鍰 ' + g.fine + ' 萬，勒令停工改善 3 日');
      s.shut = S.day + 3;
      s.re = S.day + 3;
      S.rep -= 0.5;
      hazRel('pol', -4);
      return '已勒令 ' + s.n + ' 停工改善 3 日（罰鍰 ' + g.fine + ' 萬）';
    case 'grace:cond': {
      const hf = Math.max(2, Math.round(g.fine / 2));
      hazFine(s, hf, '折衷開立限改單並要求減量營運：罰鍰 ' + hf + ' 萬，寬限 5 日複查');
      s.re = S.day + 5;
      s.grace = S.day + 5;
      s.gracePen = 2;
      s.comp = +Math.min(0.95, s.comp + 0.08).toFixed(2);
      hazRel('pol', 1);
      return '已要求 ' + s.n + ' 減量營運並開限改單（罰鍰 ' + hf + ' 萬，寬限 5 日）';
    }
    case 'grace:short':
      s.re = S.day + 3;
      s.grace = S.day + 3;
      s.gracePen = 3;
      s.comp = +Math.min(0.95, s.comp + 0.03).toFixed(2);
      hazRel('pol', 2);
      hazLog(s, '同意短期寬限 3 日，排定第 ' + s.re + ' 日複查');
      return '已給予 ' + s.n + ' 短期寬限 3 日（到期必複查）';
    case 'grace:grace':
      s.re = S.day + 7;
      hazRel('pol', 3);
      s.grace = S.day + 7;
      s.gracePen = 5;
      hazLog(s, '同意寬限至第 ' + s.re + ' 日複查');
      return '已同意 ' + s.n + ' 寬限 7 日';
    case 'gift:law':
      S.rep += 0.5;
      hazRel('med', 4);
      hazRel('pol', -1);
      hazLog(s, '禮品退回並簽報政風室');
      return '已退回 ' + s.n + ' 的禮品並簽報政風（評鑑 +0.5）';
    case 'gift:return':
      S.rep += 0.2;
      hazRel('med', 1);
      hazLog(s, '當場婉拒退回禮品並口頭告誡，照常排定安檢');
      return '已婉拒退回 ' + s.n + ' 禮品並告誡業者（評鑑 +0.2）';
    case 'gift:take':
      s.gift = S.day + 10;
      hazOld('gift', s);
      hazLog(s, '檢查人員收下業者禮品');
      return '檢查人員收下 ' + s.n + ' 的禮品';
    case 'appeal:law': {
      const c = Math.min(S.money, 2);
      S.money -= c;
      acctLog('fine', -c);
      hazRel('pol', -2);
      if (rng() < 0.8) {
        hazLog(s, '訴願駁回，維持原處分');
        return s.n + ' 訴願駁回，維持原處分（法務 -2 萬）';
      }
      S.money -= g.fine;
      acctLog('fine', -g.fine);
      H.fineTot -= g.fine;
      S.rep -= 1;
      hazLog(s, '訴願成立，原處分撤銷並退還罰鍰 ' + g.fine + ' 萬（評鑑 -1）');
      return s.n + ' 訴願成立，退還罰鍰 ' + g.fine + ' 萬（評鑑 -1）';
    }
    case 'appeal:recheck': {
      const ref = Math.floor(g.fine / 2);
      S.money -= ref;
      acctLog('fine', -ref);
      H.fineTot -= ref;
      s.re = S.day + HAZ_RE_D;
      s.comp = +Math.min(0.95, s.comp + 0.05).toFixed(2);
      hazRel('pol', 1);
      hazRel('med', 1);
      hazLog(s, '派員會同複查達成和解：退還半數罰鍰 ' + ref + ' 萬，維持限改單');
      return '已會同複查 ' + s.n + ' 並減罰和解（退還 ' + ref + ' 萬，議會 +1、媒體 +1）';
    }
    case 'appeal:convert':
      S.money -= g.fine;
      acctLog('fine', -g.fine);
      H.fineTot -= g.fine;
      s.re = S.day + HAZ_RE_D;
      hazRel('pol', 2);
      hazRel('med', -1);
      hazLog(s, '退還罰鍰 ' + g.fine + ' 萬，改開立正式限期改善通知單（第 ' + s.re + ' 日複查）');
      return '已對 ' + s.n + ' 改開限期改善通知單（退還罰鍰，維持複查）';
    case 'appeal:drop':
      S.money -= g.fine;
      hazRel('pol', 3);
      hazRel('med', -2);
      acctLog('fine', -g.fine);
      H.fineTot -= g.fine;
      s.re = 0;
      s.comp = Math.max(0.15, +(s.comp - 0.05).toFixed(2));
      hazLog(s, '自行撤銷處分並免複查，退還罰鍰 ' + g.fine + ' 萬');
      return '已撤銷 ' + s.n + ' 的處分';
    case 'tip:law': {
      S.money -= Math.min(S.money, 3);
      acctLog('staff', -3);
      hazRel('med', 4);
      s.last = S.day;
      s.nInsp++;
      if (rng() < 0.7) {
        const f = Math.round(10 + rng() * 8);
        s.nViol++;
        hazDemoLose(s, '查獲違規');
        hazFine(s, f, '夜間突擊檢查當場查獲違規灌裝：罰鍰 ' + f + ' 萬，限期 ' + HAZ_RE_D + ' 日改善');
        return '夜間突擊檢查 ' + s.n + ' 查獲違規，罰鍰 ' + f + ' 萬';
      }
      hazLog(s, '夜間突擊檢查未發現違規');
      return '夜間突擊檢查 ' + s.n + ' 未發現違規';
    }
    case 'tip:day': {
      S.money -= Math.min(S.money, 1);
      acctLog('staff', -1);
      hazRel('med', 2);
      s.last = S.day;
      s.nInsp++;
      if (rng() < 0.5) {
        const f = Math.round(6 + rng() * 6);
        s.nViol++;
        hazDemoLose(s, '查獲違規');
        hazFine(s, f, '日間專案稽查查獲違規：罰鍰 ' + f + ' 萬，開立限期 ' + HAZ_RE_D + ' 日改善單');
        return '日間專案稽查 ' + s.n + ' 查獲違規，罰鍰 ' + f + ' 萬';
      }
      s.comp = +Math.min(0.95, s.comp + 0.06).toFixed(2);
      hazLog(s, '日間專案稽查現場已完成整備，未發現明顯違規');
      return '日間專案稽查 ' + s.n + ' 未發現違規（業者受警惕）';
    }
    case 'tip:notice':
      s.re = S.day + HAZ_RE_D;
      s.comp = +Math.min(0.95, s.comp + 0.04).toFixed(2);
      s.tipIgn = S.day + 3;
      s.tipPen = 2;
      hazRel('med', -1);
      hazLog(s, '依檢舉內容發函開立限期改善單，排定第 ' + s.re + ' 日複查');
      return '已發函對 ' + s.n + ' 開立限期改善單（3 日後複查）';
    case 'tip:skip':
      hazRel('med', -3);
      s.comp = Math.max(0.15, +(s.comp - 0.08).toFixed(2));
      s.tipIgn = S.day + 5;
      s.tipPen = 4;
      hazLog(s, '檢舉排入例行檢查');
      return '檢舉已排入例行檢查';
    case 'pub:law':
      for (const x of H.sites) if (x.t === s.t) x.comp = +Math.min(0.97, x.comp + 0.06).toFixed(2);
      H.budCut = (H.budCut || 0) + 5;
      hazRel('med', 8);
      hazRel('pol', -5);
      hazLog(s, '公布違規業者名稱，同業加強自主管理');
      return '已公布違規名單，同類場所合規提升';
    case 'pub:anon':
      for (const x of H.sites) if (x.t === s.t) x.comp = +Math.min(0.97, x.comp + 0.03).toFixed(2);
      hazRel('med', 2);
      hazRel('pol', -1);
      hazLog(s, '公布該業別常見缺失與限改進度（去識別化），未公開個別商號');
      return '已發布去識別化缺失說明（同類場所合規 +3%、不記隱匿）';
    case 'pub:hide':
      s.hide = 1;
      hazOld('hide', s);
      hazRel('med', -4);
      hazLog(s, '不公布違規業者名稱');
      return '不公布違規名單';
  }
  return '';
}
// 列管場所發生事故時的追究（由 hazSpawn 呼叫）
// 關說、隱匿屬於「被揭露」的追究：依媒體信任加重或減輕，並記入關係；寬限、檢舉未處理屬於行政疏失，固定扣分
function hazBlame(inc, s) {
  const pen = (n, t) => {
    S.rep -= n;
    hazLog(s, t + '（評鑑 -' + n + '）');
    msg = t + '：' + s.n + '（評鑑 -' + n + '）';
  };
  const H = S.hz,
    old = (t) => {
      const i = H.old ? H.old.findIndex((x) => x.t === t && x.site === s.id) : -1;
      if (i >= 0) H.old.splice(i, 1);
    };
  if (s.lob) {
    inc.hzLob = 1;
    s.lob = 0;
    old('lob');
    pen(Math.round(8 * hazMedK()), '發生事故，媒體揭露先前遭關說免罰');
    hazRel('med', -10);
    hazRel('pol', -8);
    radio(inc, '受理', '媒體已披露本場所先前違規遭關說免罰，輿論譁然！');
  } else if (s.grace && S.day <= s.grace) {
    inc.hzGrace = 1;
    pen(s.gracePen || 5, '寬限期間發生事故');
  }
  if (s.tipIgn && S.day <= s.tipIgn) {
    inc.hzTip = 1;
    s.tipIgn = 0;
    pen(s.tipPen || 4, '民眾檢舉尚未實地複查即發生事故');
  }
  if (s.hide) {
    inc.hzHide = 1;
    s.hide = 0;
    old('hide');
    pen(Math.round(3 * hazMedK()), '事故後遭批隱匿違規名單');
    hazRel('med', -6);
  }
  if (S.rep <= 0) {
    S.rep = 0;
    S.over = true;
  }
}
