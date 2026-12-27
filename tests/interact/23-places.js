// 地圖上可以點開的地標：軍事基地放大、農地工廠不標示、市政府與市議會、大型場所搶救資料
'use strict';
const { check, createAppSandbox } = require('./harness');

const maps = [1, 2, 3, 7, 11, 19, 25, 42].map((seed) =>
  createAppSandbox({ seed }).run(`(() => {
    const bad = [], seen = new Set();
    for (const m of LMK) for (const [x, y] of m.cells) {
      const k = K(x, y), wet = m.wet && m.wet.has(k);
      if (seen.has(k) || RD[k] || HWL[k] || TR[k] !== (wet ? 1 : m.k === 'beach' ? TR[k] : 0) || LMKC.get(k).m !== m) bad.push(m.n + x + ',' + y);
      if (SPOT.some((q) => q.p && q.p[0] === x && q.p[1] === y)) bad.push(m.n + '壓到分隊');
      seen.add(k);
    }
    if (LMKC.size !== seen.size) bad.push('殘留格');
    const area = (b) => { const m = LMK.find((q) => q.base === b); return m ? m.w * m.h : 0; };
    const navy = LMK.find((q) => q.base === 'navy');
    // 官校右邊緊鄰鳳岡山：中間沒有路
    const ar = LMK.find((q) => q.base === 'army');
    const hl = { x: OX + HOLD.fghill[0], y: OY + HOLD.fghill[1], w: HOLD.fghill[2], h: HOLD.fghill[3] };
    let hill = 0;
    for (let x = hl.x; x < hl.x + hl.w; x++) for (let y = hl.y; y < hl.y + hl.h; y++) if (RD[K(x, y)]) bad.push('山上有路'); else if (TR[K(x, y)] === 2) hill++;
    if (hl.x !== ar.x0 + ar.w) bad.push('官校沒有緊鄰山');
    if (TR[K(ar.x0 + ar.w, ar.y0 + 2)] !== 2) bad.push('官校沒有緊鄰山');
    const bases = { navy: area('navy'), afb: area('afb'), army: area('army'), arms: area('arms'), wet: navy.wet ? navy.wet.size : 0 };
    const farms = LMK.filter((m) => m.hid);
    const dry = farms.every((m) => S.hyd.every((h) => Math.abs(m.p[0] - h[0]) + Math.abs(m.p[1] - h[1]) > 5));
    const F = farms[0];
    sel = null;
    const noHit = !placeHit(F.x0 + 0.5, F.y0 + 0.5) && sel === null;
    const civic = ['city', 'council', 'polhq'].every((k) => LMK.filter((m) => m.k === k).length === 1);
    return { ok: !bad.length && bases.navy === 18 * 11 && navy.cells.length === 18 * 11 - 8 && bases.wet === 6 * 11 && bases.afb === 26 * 9 && bases.army === 8 * 6 && hill >= 40 && hill < hl.w * hl.h && bases.arms >= 9 && dry && noHit && civic, bad, bases, dry, noHit, civic, farms: farms.length };
  })()`),
);
check(
  '129. 地標配置：基地放大、官校緊鄰鳳岡山、海軍基地有港池、農地工廠不能點且附近沒消防栓、市府與議會都放得下，互不重疊',
  maps.every((r) => r.ok),
  maps,
);

const hosp = [1, 3, 7, 11, 25, 42].map((seed) =>
  createAppSandbox({ seed }).run(`(() => {
    const bad = [];
    for (const h of HOSP) {
      const [x, y] = h.p, w = h.w || 1, d = h.h || 1;
      for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) if (RD[K(x + i, y + j)] || TR[K(x + i, y + j)] === 1 || lmkAt(x + i, y + j)) bad.push(h.n + '壓到東西');
      if (h.x[0] !== x - 1 || h.x[1] !== y || !RD[K(x - 1, y)]) bad.push(h.n + '入口');
      const pair = (q) => q.n + h.n === '勝璇醫院民生醫院' || h.n + q.n === '勝璇醫院民生醫院';
      if (HOSP.some((q) => q !== h && !pair(q) && Math.hypot(q.p[0] - x, q.p[1] - y) < 8)) bad.push(h.n + '太近');
    }
    // 每家都有路開得進去（海軍醫院蓋在基地裡，走自己的對外車道）
    const st = SPOT.find((q) => q.n === '鳳岡').x, F = getF({ x: st[0], y: st[1], ax: st[0], ay: st[1], id: 9e9 }, 0).D;
    for (const h of HOSP) if (!(F[K(h.x[0], h.x[1])] < 1e8)) bad.push(h.n + '到不了');
    const nv = LMK.find((m) => m.base === 'navy'), nh = HOSP.find((h) => h.n === '國軍左屯總醫院');
    if (nh.p[0] + nh.w !== nv.x0 + nv.w || nh.p[1] !== nv.y0) bad.push('海軍醫院不在基地東北角');
    const tier = (t) => EMOC_HOSP_META.filter((m) => m.tier === t).length;
    const same = HOSP.every((h, i) => h.n === EMOC_HOSP_META[i].name);
    return { ok: !bad.length && HOSP.length === 16 && same && tier('heavy') === 4 && tier('mid') === 7 && tier('basic') === 4 && tier('psych') === 1, bad, n: HOSP.length, same, t: ['heavy', 'mid', 'basic', 'psych'].map(tier) };
  })()`),
);
check(
  '139. 16 家醫院：分級正確，每張地圖都放得下、入口在左側馬路、彼此不擠在一起',
  hosp.every((r) => r.ok),
  hosp,
);

const civic = createAppSandbox({ seed: 25 }).run(`(() => {
  STAGE_ALL = true;
  const go = (k) => { hqFocus(k); return detailHTML(); };
  const c1 = go('city');
  const cityOk = placeSel().k === 'city' && /局長任期與施政目標/.test(c1) && /data-spbud/.test(c1) && /市長室幕僚頭像/.test(c1);
  const c2 = go('council');
  const counOk = placeSel().k === 'council' && /議會週報/.test(c2) && /議會員額審議/.test(c2) && /data-hrplan="req:/.test(c2);
  // 局本部只留入口，不再重複放操作
  const pages = ['sec', 'acct', 'hr', 'mgmt'].map((t) => { hqFocus('cc'); hqTab = t; hqSecTab = 'goal'; if (t === 'acct') hqAhSub = 'acct'; return hqHTML(); });
  const movedOk = pages.every((h) => !/data-spbud|data-cwk|data-hrplan="req:|歷年考核|年終考核：/.test(h) && /data-goplace="(city|council)"/.test(h));
  // 有質詢時，局本部待辦列直接帶過去
  S.council.cur = { day: 8, due: 10, rate: 40, n: 5, late: 3, good: 0, ans: null, worst: null };
  const askOk = /議會質詢待回應/.test(hqHTML()) && /data-cwk="no"/.test(councilHTML());
  // 還沒開放的階段照樣鎖住
  STAGE_ALL = false; S.day = 1; S.stageOpen = {};
  const lockOk = !/data-spbud/.test(cityHallHTML()) && !/data-cwk/.test(councilHTML()) && /提前開放/.test(councilHTML());
  return { ok: cityOk && counOk && movedOk && askOk && lockOk, cityOk, counOk, movedOk, askOk, lockOk };
})()`);
check('130. 市政府與市議會：施政目標、特別預算、週報質詢、員額審議都搬過去，局本部只留入口', civic.ok, civic);

const ven = createAppSandbox({ seed: 25 }).run(`(() => {
  const vs = venues();
  // 每一處都開得起來
  const html = vs.map((m) => { placePick(m); return detailHTML(); });
  const allOk = vs.length >= 25 && html.every((h) => /搶救資料/.test(h) && /駐點醫護/.test(h) && /發生過的案件/.test(h) && !/undefined|NaN|Infinity/.test(h));
  const at = (k) => vs.find((m) => m.k === k);
  S.t = DAY_LEN * (S.day - 1) + DAY_LEN * 0.2; // 上午
  const nurseOk = venueNurseOn(at('edu')) && venueNurseOn(at('hsr')) && !venueNurseOn(at('t85')) && /校護/.test(venueHTML(at('edu'))) && /車站護理師/.test(venueHTML(at('hsr')));
  const night = !venueNurseOn(at('edu'), S.t + DAY_LEN * 0.6);
  // 安檢：缺失讓火警變慢並告知，合格則變快
  const D = at('dept'), I = venueInsp(D);
  Object.assign(I, { d: S.day, def: ['exit'], due: S.day + 2 });
  const mk = () => { const i = { k: 'deptfire', dur: 100, log: [], id: 9e6, t0: S.t, pm: {}, need: [], addr: '' }; venueSpawn(i, D); return i; };
  const b = mk(), badOk = Math.abs(b.dur - 110) < 1e-6 && JSON.stringify(b.log).includes('安全門前堆放雜物') && /有缺失/.test(venueHTML(D));
  I.def = [];
  const g = mk(), goodOk = Math.abs(g.dur - 92) < 1e-6 && /合格/.test(venueHTML(D));
  // 每日檢查：指定的優先、一天一處、到期自動複查；不動用模擬亂數
  const T = vs.filter((m) => VENUE[m.k].df.length && m !== D).find((m) => !venueInsp(m).def.length);
  Object.assign(venueInsp(D), { def: ['exit'], due: S.day + 1 });
  venueQueue(venueKey(T));
  S.day++;
  const rs = String(RNG_ST);
  venueDaily();
  const dayOk = venueInsp(T).d === S.day && !venueInsp(D).def.length && S.ven.q === '' && rs === String(RNG_ST);
  // 案件紀錄：結案與失敗都記
  const inc = lmkSpawn('deptfire', true);
  const own = venueOf(inc);
  placePick(own);
  const now = /處理中/.test(detailHTML());
  venueRecord(inc, 0);
  S.inc.splice(S.inc.indexOf(inc), 1);
  const logOk = now && /處置逾時/.test(venueHTML(own)) && S.ven.log[venueKey(own)].length === 1;
  // 農地工廠：沒有名稱、受理提醒內容物不明
  LMK.filter((m) => !m.hid).forEach((m) => (m.k = 'x' + m.k));
  const f = lmkSpawn('farmfire', true);
  const farmOk = !!f && !f.addr.startsWith('農地工廠') && /鐵皮工廠/.test(f.addr) && venueOf(f) === null && JSON.stringify(f.log).includes('沒有列管資料');
  return { ok: allOk && nurseOk && night && badOk && goodOk && dayOk && logOk && farmOk, n: vs.length, allOk, nurseOk, night, badOk, goodOk, dayOk, logOk, farmOk, addr: f && f.addr };
})()`);
check('131. 大型場所面板：搶救資料、安檢缺失影響、駐點醫護時段、案件紀錄；農地工廠進線時內容物不明', ven.ok, ven);

const school132 = (() => {
  const s = createAppSandbox({ seed: 7 });
  return s.run(`(() => {
    const o = {}, edu = LMK.filter((m) => m.k === 'edu'), lv = ['國小', '國中', '高中', '大學'];
    const at = (h) => { S.t = DAY_LEN * 5 + ((h * 60 - GAME_DAY_START_MIN + 1440) % 1440) / 1440 * DAY_LEN; };
    // 每一段報案內容的主訴都存在，案類也都是既有的；四種學制的組合不同
    o.valid = lv.every((n) => Object.keys(EDU_CASE[n].calls).every((k) => KIND[k] && schoolLines({ k: 'edu', n }, k).every((x) => x[0] && x[1] && (KIND[k].dlgm ? x[2] >= 0 : x[2] === undefined))));
    o.uniq = new Set(lv.map((n) => Object.keys(EDU_CASE[n].calls).join())).size === 4;
    // 上午十點：每一所都抽得到，報案內容只用該學制的；地址帶地區
    at(10);
    const seen = {}, bad = [];
    for (const k of new Set(lv.flatMap((n) => Object.keys(EDU_CASE[n].calls))))
      for (let i = 0; i < 30; i++) {
        const inc = lmkSpawn(k, true), m = inc && venueOf(inc);
        if (!inc || !m) { bad.push([k, 'none']); break; }
        const L = EDU_CASE[m.n];
        if (m.k === 'edu') {
          seen[m.n] = 1;
          if (!L.calls[k]) bad.push([k, m.n]);
          else if (!inc.pm.special && !L.calls[k].some((x) => x[0] === inc.pm.sc[0])) bad.push([k, m.n, inc.pm.sc[0]]);
          if (!inc.addr.includes(m.sub ? m.sub : m.near[0] + m.n)) bad.push([k, inc.addr]);
          if (KIND[k].dlgm && inc.pm.cc !== inc.pm.sc[2]) bad.push([k, 'cc']);
        }
        S.inc.length = 0;
      }
    o.bad = bad.slice(0, 5);
    o.day = !bad.length && lv.every((n) => seen[n]);
    // 半夜只剩大學；專屬案類不會跑到別的地方
    at(23);
    o.night = edu.every((m) => schoolOpen(m) === (m.n === '大學')) && !lmkFor('kidfever');
    let nm = 0, un = 0;
    for (let i = 0; i < 40; i++) { const inc = lmkSpawn('campus', true); if (inc) { un += venueOf(inc).n === '大學' ? 1 : 0; nm++; } S.inc.length = 0; }
    o.only = nm === 40 && un === 40 && KIND.campus.lmkOnly === 'edu' && KIND.schoollab.lmkOnly === 'edu';
    // 不是學校時仍用原本的報案內容
    at(10);
    const old = new Set(KIND.faint.dlgm.map((x) => x[0]));
    let oc = 0;
    for (let i = 0; i < 40; i++) { const inc = spawn({ k: 'faint' }); if (inc) { oc += old.has(inc.pm.sc[0]) ? 0 : 1; } S.inc.length = 0; }
    o.other = oc === 0;
    // 面板：各學制的規模與常見案件不同
    const P = lv.map((n) => venueHTML(edu.find((m) => m.n === n)));
    o.panel = new Set(P.map((h) => h.split('常見案件')[1].split('</div>')[0])).size === 4 && /地上 10 層/.test(P[3]) && /衛生保健組/.test(P[3]) && /地上 3 層/.test(P[0]);
    o.ok = ['valid', 'uniq', 'day', 'night', 'only', 'other', 'panel'].every((k) => o[k] === true);
    return o;
  })()`);
})();
check(
  '132. 各級學校：國小、國中、高中、大學各有自己的案件與報案內容，半夜只剩大學，地址寫得出是哪一所',
  school132.ok,
  school132,
);

const coast133 = [1, 2, 3, 7].map((seed) => {
  const s = createAppSandbox({ seed });
  return s.run(`(() => {
    // 每一列從西邊數到第一格陸地；港區一帶到市區南緣，相鄰兩列最多差幾格、同一直線最多連續幾列
    const edge = (y) => { let x = 0; while (x < N && TR[K(x, y)] === 1) x++; return x; };
    let step = 0, run = 0, r = 0;
    for (let y = OY + Math.round(45 * MF); y < OY + CITY + 10; y++) {
      const d = Math.abs(edge(y) - edge(y - 1));
      step = Math.max(step, d);
      r = d ? 0 : r + 1;
      run = Math.max(run, r);
    }
    const st = SPOT.filter((q) => q.p && /旗洲|港務/.test(q.n));
    const D = getF({ x: SPOT[2].x[0], y: SPOT[2].x[1], ax: SPOT[2].x[0], ay: SPOT[2].x[1], id: 9e9 }, 0).D;
    const reach = st.length === 3 && st.every((q) => D[K(q.x[0], q.x[1])] < 1e8);
    return { ok: step <= 6 && run <= 10 && reach, step, run, reach };
  })()`);
});
check(
  '133. 西南海岸：港區往南順著斜岸收進來，沒有直角缺口；旗洲與港務分隊仍有路可到',
  coast133.every((x) => x.ok),
  coast133,
);

const mig = [3, 4].map((v) =>
  createAppSandbox({ seed: 25 }).run(`(() => {
  const V = ${v};
  const nv = LMK.find((m) => m.base === 'navy'), v = venues().find((m) => m.k === 'hsr');
  hazEnsure();
  const s0 = S.hz.sites[0], far = S.hz.sites.find((s) => !inFacility(s.x, s.y) && s !== s0), farAt = [far.x, far.y], farId = far.id;
  Object.assign(s0, { x: nv.x0 + 10, y: nv.y0 + 3 }); // 舊地圖上還在營區外
  S.ven = { log: { [venueKey(v)]: [{ day: 1, n: '測試' }], ['不存在的地方12']: [] }, insp: {}, q: '' };
  S.kpi = S.kpi || { rec: [] };
  S.kpi.rec.push({ day: 1, x: 40, y: 60 });
  const rec = S.kpi.rec.length - 1, id = s0.id, nu = S.units.length;
  const sn = saveSnapshot();
  sn.v = V;
  const err = saveApply(sn);
  const a = S.hz.sites.find((s) => s.id === id), b = S.hz.sites.find((s) => s.id === farId);
  const out = {
    load: err === '',
    moved: !a || (!lmkAt(a.x, a.y) && !!RD[K(a.ax, a.ay)]),
    keep: b.x === farAt[0] && b.y === farAt[1] && S.kpi.rec[rec].x === 40 && S.kpi.rec[rec].y === 60,
    ven: Object.keys(S.ven.log).length === 1 && !!S.ven.log[venueKey(v)],
    units: S.units.length === nu,
    again: saveApply(saveSnapshot()) === '',
  };
  return { ok: Object.values(out).every(Boolean), err, out };
})()`),
);
check(
  '141. 第 3、4 版存檔：基地擴大後照樣讀得進來，只有壓到營區的列管場所往外移，其他位置與紀錄不變',
  mig.every((r) => r.ok),
  mig,
);
