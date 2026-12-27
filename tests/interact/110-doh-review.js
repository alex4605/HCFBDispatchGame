// 390–391：衛生局預立醫囑審查主管的看法與表情；和衛生局合作很緩慢地降低保守度
'use strict';
const { check, createAppSandbox } = require('./harness');

const a = createAppSandbox({ seed: 25 }).run(`(() => {
  const o = { bad: [] }, D = emsDohEnsure(), seen = {};
  const scan = (tag) => {
    const x = lineCtx();
    DOH_REV_LINES.forEach((l, i) => { if (!lineOk(l, x)) return; const t = lineAll([l])[0]; if (!t || /undefined|NaN|null/.test(t)) o.bad.push(tag + i + t); });
    if (!DOH_REV_LINES.some((l) => lineOk(l, x))) o.bad.push(tag + '沒有話說');
    for (const n of EMS_PROTO_TREE) {
      const t = dohRevView(n.id);
      if (n.col === 0 ? t : !t || /undefined|NaN|null/.test(t)) o.bad.push(tag + n.id + t);
    }
  };
  for (const [k, c] of [['wary', 80], ['mid', 45], ['open', 12]]) {
    D.c = c; scan(k);
    placeGo('doh');
    const h = detailHTML();
    seen[k] = { view: dohRevView('decomp'), art: portraitHqAvatarSVG('doh_review', 60, DOH_REV_ART[dohRevMood()]), page: /衛生局預立醫囑審查主管/.test(h) && h.includes('目前態度：' + DOH_REV_MOOD[dohRevMood()]) };
  }
  o.page = Object.values(seen).every((s) => s.page && !/undefined|NaN/.test(s.art));
  o.diff = new Set(Object.values(seen).map((s) => s.view)).size === 3 && new Set(Object.values(seen).map((s) => s.art)).size === 3;
  // 特殊情況：剛出事、暫停中、審查中
  D.c = 60; S.day = 9; emsProtoEnsure().unlocked.pressor = 2;
  emsDohOnError({ id: 'pressor', name: 'x', sev: 4 }); D.next = S.day + 2; scan('出事');
  D.c = 20; scan('開放但出事');
  o.susp = emsDohSusp('pressor') && dohRevView('pressor').includes('暫停');
  // 特定醫囑的代號都還在；從衛生局直接開到那一項
  o.ids = Object.keys(DOH_REV_NODE).every((k) => (emsProtoNode(k) || {}).id === k);
  D.c = 80; D.susp = {};
  const w = dohRevWait();
  o.wait = w.length > 0 && w.every((q, i) => q.g < 80 && (!i || q.g <= w[i - 1].g)) && dohReviewHTML().includes('data-emstree="open:' + w[0].n.id + '"');
  emsTreeOpen(w[0].n.id); o.open = emsTreeSel === w[0].n.id && $('emsTreeModal').innerHTML.includes('衛生局預立醫囑審查主管'); emsTreeClose();
  return o;
})()`);
check(
  '390. 醫囑審查主管：保守度高存疑、低則開放，表情與每一項醫囑的看法都跟著變',
  !a.bad.length && ['page', 'diff', 'susp', 'ids', 'wait', 'open'].every((k) => a[k]),
  a,
);

const b = createAppSandbox({ seed: 25 }).run(`(() => {
  const o = {}, D = emsDohEnsure(), near = (x, y) => Math.abs(x - y) < 1e-9;
  S.money = 5000; S.day = 9; D.c = 60; D.bad = 9;
  const go = (k) => { const i = spawnK({ k }); i.pol = POL_ST.none; callPol(i); i.polT = 0.01; stepAgencies(i, KIND[k], 0.1, null); };
  go('brawl'); o.other = D.c === 60;
  // 剛出過事也算；每天有上限
  go('psych'); o.op = near(D.c, 59.9);
  for (let i = 0; i < 6; i++) go('psych');
  o.cap = near(D.c, 59.7) && D.coop.sum === 0.3 && D.bad === 9;
  rangeDrill('cit'); o.capDrill = near(D.c, 59.7);
  S.day += SYNC_DRILL.cd;
  rangeDrill('rtf'); o.rtf = near(D.c, 59.7);
  rangeTrained(7); o.drill = near(D.c, 59.4);
  S.day++; citClassDone(); o.cls = near(D.c, 59.3) && near(D.coop.sum, 0.7);
  // 比平安無事的自然下降慢；不會降到下限以下
  o.slow = EMS_DOH_COOP.cap < emsDohRate();
  S.day++; D.c = 5; const s0 = D.coop.sum; emsDohCoop('drill'); o.floor = D.c === 5 && D.coop.sum === s0;
  o.log = !D.log.some((l) => !l.why);
  o.show = dohReviewHTML().includes('降低 0.7');
  return o;
})()`);
check('391. 和衛生局會同出勤、上課、演練會很緩慢地降低保守度，每天有上限', Object.values(b).every(Boolean), b);
