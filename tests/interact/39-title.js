// 標題畫面（新任／續任、存檔格）與成就
'use strict';
const { check, createAppSandbox } = require('./harness');

const o = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  o.quiet = !TITLE.on; // 測試模式不自動出現
  const seed = S.seed;
  titleOpen();
  o.hold = TITLE.on && mgmtHeld();
  o.first = titleMainHTML().includes('data-tt="new"') && !/data-tt="(back|go:|load)/.test(titleMainHTML());
  titleAct('new');
  titleAct('start:new');
  o.nw = !TITLE.on && !mgmtHeld() && S.seed === seed && S.money === 2000 && S.mode === 'new' && !GUIDE.off && GUIDE.i === 0 && stageLocked('ems');
  // 第一格有存檔：開新局改用下一個空格，不會蓋掉
  S.day = 9; S.t = DAY_LEN * 8 + 5;
  GUIDE.i = 3; guideSave();
  saveAuto();
  const s1 = JSON.stringify(saveRead(1));
  titleOpen('new', true);
  o.live = titleNewHTML().includes('上次存檔');
  titleAct('start:cont');
  o.cont = S.day === 1 && S.money === 1200 && S.mode === 'cont' && GUIDE.off && !stageLocked('ems') && !stageLocked('civil') && saveSlot === 2;
  saveAuto();
  o.keep = JSON.stringify(saveRead(1)) === s1 && !!saveRead(2);
  // 四格全滿：先問要覆寫哪一格
  saveWrite(saveSnapshot(), 3); saveWrite(saveSnapshot(), 4);
  S.day = 4; S.t = DAY_LEN * 3 + 5;
  titleOpen('new', true);
  titleAct('start:cont');
  o.ask = TITLE.on && TITLE.v === 'slot' && S.day === 4;
  titleAct('slot:3');
  o.picked = !TITLE.on && saveSlot === 3 && S.day === 1;
  // 讀回新任的那格：分階段開放照舊
  titleOpen('load', true);
  titleAct('go:1');
  o.load = !TITLE.on && S.day === 9 && S.mode === 'new' && saveSlot === 1 && stageLocked('ems');
  titleAct('go:1');
  o.stored = JSON.parse(localStorage.getItem('hcfb.guide'));
  o.stored = o.stored.i === 3 && !o.stored.off;
  // 評鑑歸零：重新開始走標題畫面，沒有「返回遊戲」
  S.over = true;
  titleOpen('main', true);
  o.over = !TITLE.live && !titleMainHTML().includes('data-tt="back"');
  titleAct('new'); titleAct('start:cont');
  titleAct('slot:4');
  o.fresh = !S.over && S.day === 1 && S.rep === 100;
  return o;
})()`);
check('123a. 標題畫面：開著時暫停，新任有引導與較多經費、科室分階段', o.quiet && o.hold && o.first && o.nw, o);
check('123b. 續任沒有引導、科室全開；讀回新任存檔照原本階段與引導進度', o.cont && o.load && o.stored, o);
check('123c. 開新局不會蓋掉別的存檔，四格全滿先問覆寫哪一格', o.keep && o.live && o.ask && o.picked, o);
check('123d. 任期結束後可從標題畫面重新開始', o.over && o.fresh, o);

const a = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  o.uniq = new Set(ACH_ALL.map((x) => x.id)).size === ACH_ALL.length;
  o.nan = ACH_ALL.every((x) => Number.isFinite(x.v()) && achMax(x) > 0);
  const before = JSON.stringify(S);
  achCheck(); achHTML(true);
  o.pure = JSON.stringify(S) === before;
  o.none = achGot() === 0;
  // 測試模式不自動記
  const inc = { id: 1, k: 'ohca', pm: { ohcaRosc: true } };
  if (!KIND.ohca) inc.k = Object.keys(KIND)[0];
  achCase(inc, 1, null);
  o.off = !achCnt('rosc');
  ACH.off = false;
  achCase(inc, 0, null);
  o.fail = !achCnt('rosc');
  achCase(inc, 1, null);
  // 只有自己進過戰術畫面的才算
  const rep = { grade: 'S', ev: [{ ty: 'mayday' }] };
  const f = (tac) => achCase({ id: 2, k: 'mfire', pm: {}, tac }, 1, rep);
  f({}); o.ai = !achCnt('tac');
  f({ played: 1, lodd: 1 }); o.lodd = achCnt('tac') === 1 && achCnt('tacS') === 1 && !achCnt('mayday');
  f({ played: 1 }); o.may = achCnt('mayday') === 1;
  S.solved = 120;
  const got = achCheck().map((x) => x.id);
  o.got = ['first', 'c100', 'rosc', 'tac1', 'tacs', 'mayday'].every((k) => got.includes(k));
  o.once = !achCheck().length;
  o.store = !!JSON.parse(localStorage.getItem('hcfb.ach')).d.rosc && !('ach' in S);
  // 連續 7 天沒有逾時
  S.day = 10;
  const row = (d, x) => ({ day: d, ok: 5, fail: 0, ...x });
  statsEnsure().days = [10, 9, 8, 7, 6, 5, 4, 3].map((d) => row(d));
  o.w7 = achCleanDays() === 7;
  statsEnsure().days[3].fail = 1;
  o.w2 = achCleanDays() === 2;
  o.html = achHTML(true).includes('120 / 500') && !achHTML(false).includes('120 / 500');
  return o;
})()`);
check(
  '124. 成就：條件正確、只算自己指揮的、每項只解鎖一次、不影響模擬與存檔',
  Object.values(a).every((v) => v === true),
  a,
);

const bk = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {};
  const say = (d) => { S.day = d; return secLoreOfDay(d); };
  const mails = () => { const L = []; for (let d = 1; d < 36; d++) { S.day = d; L.push(...mailLetters()); } return L; };
  const txt = () => mails().map((m) => m.body).join('|') + secEpilogueLines().join('|') + roeLoreNote('std') + hqCCIntro(S.cc);
  // 新任與沒有模式的舊存檔：維持原本的說法
  const base = txt();
  S.mode = 'new';
  o.same = txt() === base && say(1) === '' && say(3) === SEC_LORE[3];
  S.mode = 'cont';
  const back = txt();
  o.diff = back !== base;
  o.d1 = say(1).includes('歡迎回來') && say(3) !== SEC_LORE[3];
  o.share = say(14) === SEC_LORE[14] && say(7) === '';
  o.d6 = (S.day = 6, mailLetters()[0].subj === '你還是回來了');
  o.hi = (S.day = 2, mailLetters().some((m) => m.k === 'back'));
  o.epi = secEpilogueLines().some((l) => l.includes('識別證')) && secEpilogueLines().at(-1).includes('紙條');
  // 主秘開局第一句就是回鍋版（續任科室全開，不會被階段介紹蓋掉）
  S.day = 1; S.stageAll = 1;
  o.chief = secChiefSay().h.includes('歡迎回來');
  // 續任版不該出現把局長當外地人的說法，也不該有沒接好的字
  const all = back + Object.values(SEC_LORE_BACK).join('|');
  o.clean = !/undefined|外地調來|不熟港都/.test(all);
  return o;
})()`);
check(
  '125. 續任模式的背景差分：局長是被找回來的老主管，主秘、來信、作戰規則與結局換說法；新任與舊存檔不變',
  Object.values(bk).every((v) => v === true),
  bk,
);
