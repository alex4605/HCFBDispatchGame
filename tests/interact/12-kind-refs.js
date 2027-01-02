'use strict';
// 代號檢查：程式與資料提到的案類、類別、車輛狀態都要真的存在；不用正規式猜案類
const fs = require('fs');
const path = require('path');
const { check, createAppSandbox } = require('./harness');

const root = path.resolve(__dirname, '..', '..');
/** @param {string} d @returns {string[]} */
const walk = (d) =>
  fs
    .readdirSync(path.join(root, d), { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walk(d + '/' + e.name) : /\.(js|ts)$/.test(e.name) ? [d + '/' + e.name] : []));
const files = [...walk('js'), ...walk('src')].map((f) => [f, fs.readFileSync(path.join(root, f), 'utf8')]);
const INC = '(?:inc|ni|x\\.inc|item\\.inc)\\??\\.k\\b';

const refs100 = (() => {
  const sb = createAppSandbox({ seed: 13 });
  const data = JSON.parse(
    sb.run(`(() => {
      const kinds = Object.keys(KIND), bad = [];
      const see = (n, ks) => { for (const k of ks) if (!KIND[k]) bad.push(n + ':' + k); };
      for (const n in KIND_SET) see('KIND_SET.' + n, KIND_SET[n]);
      const who = new Map();
      for (const [w, s] of CIV_WHO) { see('CIV_WHO.' + w, s); for (const k of s) { if (who.has(k)) bad.push('身分重複:' + k); who.set(k, w); } }
      for (const c of CERTS) for (const f of c.fx || []) if (f.k) see('證照 ' + c.id, f.k.split(' '));
      see('TAC_EMS_FULL', TAC_EMS_FULL); see('TAC_EMS_COND', TAC_EMS_COND); see('TAC_CIT_KINDS', TAC_CIT_KINDS);
      see('PHX', Object.keys(PHX)); see('TACK', Object.keys(TACK)); see('TAC_SAY_ONLY', Object.keys(TAC_SAY_ONLY));
      // 案類自己的欄位：要寫 freq，欄位名稱與值不能打錯（說明在 js/data/kinds-fire.js 檔頭）
      const FLD = new Set(('n ch col lv w carry z cls fire big hi fac wild dlg base dur t pay pen q dlgAp close rare pow mci road hz quiet med police fake dlgm team ' +
        'pol gps trap hw defl spP spq sp tac clrPh clrT refer hoax disguise call unk ccPool prank ns lmkOnly stby li shore ' +
        'freq hour sea cal noRural nmAp calm radioOut behav restr polRole psyHosp escort fi home liab gore maEms maResc epa cga noLim look').split(' '));
      for (const k of kinds) {
        const d = KIND[k];
        for (const f in d) if (!FLD.has(f)) bad.push('案類欄位 ' + k + '.' + f);
        if (!(d.freq >= 0)) bad.push('沒寫 freq：' + k);
        if (d.hour && d.hour.length !== 3) bad.push('hour：' + k);
        if (d.calm && !['out', 'hi'].includes(d.calm)) bad.push('calm：' + k);
        if (d.polRole && !['psych', 'traffic', 'cordon'].includes(d.polRole)) bad.push('polRole：' + k);
        for (const c of d.fi || []) if (!FI_CAUSE[c]) bad.push('起火原因 ' + k + '：' + c);
      }
      return JSON.stringify({ kinds, bad, cls: [...new Set(kinds.map((k) => KIND[k].cls))] });
    })()`),
  );
  const o = { bad: data.bad, ok: false, n: 0 };
  const kinds = new Set(data.kinds),
    cls = new Set(data.cls),
    all = files.map((f) => f[1]).join('\n');
  // 車輛狀態：有人設定過的才算存在
  const st = new Set();
  for (const m of all.matchAll(/\.st = ([^;]+);/g)) for (const q of m[1].matchAll(/'(\w+)'/g)) st.add(q[1]);
  for (const m of all.matchAll(/\bst: '(\w+)'/g)) st.add(m[1]);
  for (const [f, t] of files) {
    const at = (/** @type {any} */ m) => f + ':' + t.slice(0, m.index).split('\n').length + ' ' + m[0].slice(0, 60);
    for (const m of t.matchAll(
      new RegExp('\\.test\\(\\s*(?:String\\()?(?:' + INC + "|(?:B|h|a)\\.k(?: \\|\\| '')?\\s*\\))", 'g'),
    ))
      o.bad.push('正規式猜案類 ' + at(m));
    for (const m of t.matchAll(new RegExp(INC + " [!=]== '(\\w+)'", 'g'))) {
      o.n++;
      if (!kinds.has(m[1])) o.bad.push('沒有這個案類 ' + at(m));
    }
    for (const m of t.matchAll(new RegExp('\\[([^\\[\\]]+)\\]\\.includes\\(' + INC, 'g')))
      for (const q of m[1].matchAll(/'(\w+)'/g)) if (!kinds.has(q[1])) o.bad.push('沒有這個案類 ' + q[1] + ' ' + at(m));
    for (const m of t.matchAll(/\binc\.(?:pol|epa|dc|msu) *(?:[!=]==|[<>]=?|=) *-?\d/g))
      o.bad.push('支援狀態要用 POL_ST／EPA_ST／DOC_ST 的名稱 ' + at(m));
    for (const m of t.matchAll(/\bcls [!=]== '([^']+)'/g))
      if (/[\u4e00-\u9fff]/.test(m[1]) && !cls.has(m[1])) o.bad.push('沒有這個類別 ' + at(m));
    for (const m of t.matchAll(/\b(?:u|un|unit|u0)\.st [!=]== '(\w+)'/g))
      if (!st.has(m[1])) o.bad.push('沒有車會變成這個狀態 ' + at(m));
  }
  // 小朋友報案的病人是家人：心跳停止時不能當成兒童
  o.age = sb.run(
    `['kidcall', 'kidunres', 'kidfever'].map((k) => { const i = { k, pm: {} }; emsOhcaInit(i); return i.pm.ohcaAge; })`,
  );
  o.kid = o.age[0] > 30 && o.age[1] > 30 && o.age[2] === 6;
  o.ok = !o.bad.length && o.kid && o.n > 100;
  return o;
})();
check(
  '100. 代號檢查：不用正規式猜案類，提到的案類、類別、車輛狀態都存在，支援狀態用名稱；小朋友報案時病人不當成兒童',
  refs100.ok,
  refs100,
);
