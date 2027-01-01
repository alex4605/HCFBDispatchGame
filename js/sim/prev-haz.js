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
    used = [],
    zs = SPAWNC.map((c) => zoneOf(c[0], c[1])); // 每格屬於哪一區只查一次，十二處場所共用
  let id = 1;
  for (const t of Object.keys(HAZ_T)) {
    const T = HAZ_T[t];
    for (let n = 0; n < T.cnt; n++) {
      let cand = [];
      for (const z of T.z) {
        cand = SPAWNC.filter(
          (c, i) =>
            zs[i] === z &&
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
/** 確保列管場所狀態存在；地圖還沒建好時沒有資料 @returns {HazState} */
function hazEnsure() {
  if (!S.hz && SPAWNC.length) S.hz = hazGen();
  if (S.hz) {
    if (!S.hz.dlg) S.hz.dlg = [];
    if (!S.hz.q) S.hz.q = { day: 0, n: 0 };
    if (!S.hz.rel) S.hz.rel = { pol: 50, med: 50 };
    if (!S.hz.old) S.hz.old = [];
  } // 舊存檔補欄位
  return /** @type {HazState} */ (S.hz);
}
// ── 長期關係 ──
const HAZ_OLD_D = 30; // 舊案被翻出的追溯期（日）
const HAZ_REL_N = { pol: '議會關係', med: '媒體信任' };
/** 調整關係值（0～100），回傳變動說明文字 @param {'pol'|'med'} k @param {number} d */
/** @param {string} k @param {number} d @param {any} [inc] 戰術現場要帶，訓練案才不會計入 */
function hazRel(k, d, inc) {
  if (inc && inc.train) return ''; // 訓練案不影響關係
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
  const H = hazEnsure(),
    T = HAZ_OLD_T[o.t],
    s = hazSite(o.site),
    pen = Math.round(T.pen * hazMedK());
  H.old = H.old.filter((x) => x !== o);
  repLose(pen, '弊案曝光');
  pubAdd(-3, '弊案曝光');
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
  if (r.med >= 65 && rng() < 0.06) fiInvite();
  // 媒體：信任低 → 負面專題；信任高 → 正面報導
  if (r.med < 30 && rng() < 0.06) {
    repLose(2, '媒體負面專題');
    msg = '媒體專題質疑消防局稽查不力（評鑑 -2）';
  } else if (r.med >= 75 && rng() < 0.08) {
    repAdd(1, '媒體正面報導');
    msg = '媒體報導消防局公安稽查成效（評鑑 +1）';
  }
  // 緩慢回歸：議會關係回歸民意值（民意 70 → 議會慢慢升到 70），媒體信任回歸中性
  for (const k of ['pol', 'med']) {
    const tgt =
      k === 'pol' ? Math.round(pubGet() + hrCouncilFace() + hazRepFace() + (S.trait === 'heir' ? HEIR_POL : 0)) : 50;
    const gap = tgt - r[k];
    // 議會：每日拉近差距一成；媒體信任：每日拉近一成二（沒事時回到中立的專業距離）；皆至少 1 點
    const step = Math.max(1, Math.round(Math.abs(gap) * (k === 'pol' ? 0.1 : 0.12)));
    if (gap) r[k] += Math.sign(gap) * Math.min(Math.abs(gap), step);
  }
}
/** 評鑑（帳面專業指標）對議會的交代：評鑑係數 ×0.55 → -4、×1.0 → 0、×1.35（上限）→ +5 */
function hazRepFace() {
  const f = econRepFactor(S.rep) - 1;
  return Math.max(-4, Math.min(5, f >= 0 ? (f / 0.35) * 5 : f * 8));
}
const hazSite = (id) => (S.hz && S.hz.sites.find((s) => s.id === id)) || null;
const hazRun = () => S.duties.filter((d) => d.haz).length;
function hazLog(s, t) {
  if (!S.hz) return;
  S.hz.log.unshift({ day: S.day, t: Math.round(S.t), n: s.n, s: t });
  if (S.hz.log.length > 24) S.hz.log.length = 24;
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
        repLose(6, '弊案曝光');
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
}
// 自主管理示範場所：連續 3 次檢查合格且合規 85% 以上即授證；違規或合規跌破 60% 即取消
// 示範場所：合規下滑減半、不會出現送禮與關說、出事時資料一律最新（處置時間 -25%）、自衛消防編組先疏散半數人員
const HAZ_DEMO_N = 3;
function hazGood(s) {
  if (s.comp < 0.85) return;
  s.good = (s.good || 0) + 1;
  if (!s.demo && s.good >= HAZ_DEMO_N) {
    s.demo = 1;
    const g = repGain(0.8, '示範場所授證');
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
  if (S.hz) S.hz.fineTot += f;
  s.re = S.day + HAZ_RE_D;
  s.comp = +Math.max(s.comp, 0.55).toFixed(2);
  hazLog(s, txt);
}
