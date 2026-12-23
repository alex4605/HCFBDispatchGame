// 局本部長頁整理：清單先列前幾筆、EMOC 一院一列、辦公室畫面可收起
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 99 }).run(`(() => {
  TRAIN.pass = TRAIN.pass.map(() => true);
  const o = {};
  // 1) moreList：超過才收合，展開後全部列出，只多一筆不收合
  const rows = ['a','b','c','d','e'].map((x) => '<i>' + x + '</i>');
  const n = (h) => (h.match(/<i>/g) || []).length;
  o.more = [n(moreList('tk', rows, 3)), n(moreList('tk', rows, 4)), n(moreList('tk', [], 3))];
  UI_FOLD.tk = true;
  o.moreOpen = n(moreList('tk', rows, 3));
  // 2) EMOC：每院一列，看急診按鈕都在；展開後才有床位細節
  const N = emocSnapshot().hospitals.length;
  const h0 = hqEmocHTML();
  o.hosp = N;
  o.btn = (h0.match(/data-hospv=/g) || []).length;
  o.bays0 = (h0.match(/emoc-bays/g) || []).length;
  UI_FOLD['emoc' + emocSnapshot().hospitals[0].idx] = true;
  o.bays1 = (hqEmocHTML().match(/emoc-bays/g) || []).length;
  // 3) 督察室歷史檔案：先列 6 件，展開 25 件
  const st = statsEnsure();
  st.hist = Array.from({ length: 30 }, (_, i) => ({ id: 'h' + i, day: 1, n: '測試', p: '某路', ck: 'ems', ok: true, x: 1, y: 1, arr: 30, rep: 1 }));
  const cnt = () => (hqStatsHTML().match(/st-hrow/g) || []).length;
  o.hist = [cnt(), (UI_FOLD.stHist = true, cnt())];
  // 4) 列管場所：待裁示與待複查一定排在前面且不被收起
  hazEnsure();
  const H = S.hz;
  H.sites.forEach((s) => { s.comp = 0.9; s.re = 0; s.grace = 0; s.last = S.day; });
  const last = H.sites.slice(-7);
  last.forEach((s) => (s.re = S.day + 2));
  const hz = hqPrevHTML();
  o.hazSeen = last.every((s) => hz.includes('<b>' + HAZ_T[s.t].ic + ' ' + esc(s.n) + '</b>'));
  o.hazRows = (hz.match(/hz-row/g) || []).length;
  // 5) 辦公室畫面可收起再打開，指揮中心主畫面不受影響
  const cv = (t) => { hqTab = t; const x = hqHTML(); return [x.includes('hqDeptView'), x.includes('ccView')]; };
  const a = cv('ems'); hqOfficeToggle(); const b = cv('ems'), c = cv('cc'); hqOfficeToggle(); const d = cv('ems');
  o.office = [a[0], b[0], c[1], d[0]];
  return o;
})()`);
check('99a. 長清單只列前幾筆，展開後完整、只多一筆時直接列出', String(r.more) === '3,5,0' && r.moreOpen === 5, r);
check('99b. EMOC 看板每院一列，「看急診」都在，點開才列床位', r.btn === r.hosp && r.bays0 === 0 && r.bays1 === 1, r);
check('99c. 歷史結案檔案先列 6 件、展開後 25 件', r.hist[0] === 6 && r.hist[1] === 25, r);
check('99d. 待複查的列管場所不會被收起', r.hazSeen && r.hazRows === 7, r);
check('99e. 科室辦公室畫面可以收起與打開，指揮中心不受影響', r.office.join() === 'true,false,true,true', r);
