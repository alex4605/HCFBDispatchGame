// 精神急症案件：在屋外的員警、家屬（f=-1）身上按右鍵，選單要開得起來，不可以去查不存在的房間
'use strict';
const { check, createAppSandbox } = require('./harness.js');

for (const k of ['suicall', 'psych']) {
  const r = createAppSandbox({ seed: 2 }).run(`(() => {
    const o = {}, inc = spawn({ k: '${k}' });
    inc.rev = 1; inc.pow = 0; S.spawn = 9e9;
    const u = S.units.find((x) => x.code === '91');
    Object.assign(u, { inc: inc.id, st: 'work', path: [], x: inc.x, y: inc.y });
    reindex();
    tacOpen(inc);
    const B = inc.tac, P = B.psych, q = B.sq.find((x) => x.ty === 'ems'), pat = P.pat;
    P.fams.length = P.pol.length = 0;
    P.pol.push({ id: 1, cs: '測試 01', behavior: 'watch', f: -1, c: 0, vgx: pat.vgx, vgy: pat.vgy, ang: 0, speech: '', speechT: 0 });
    tacSel(B, q.u);
    drawTac();
    const h = TAC.hits.find((x) => x.t === 'psychAct' && x.kind === 'pol');
    o['屋外員警點得到'] = !!h && h.f === -1;
    const x = h.x + h.w / 2, y = h.y + h.h / 2;
    for (const [n, f] of [['小組在屋外', -1], ['小組在屋內', pat.f]]) {
      Object.assign(q, { f, c: f < 0 ? 0 : pat.c });
      tacMenuOpen(inc, h, { clientX: 10, clientY: 10 }, x, y);
      const ks = [...tacMenuEl.innerHTML.matchAll(/data-tmenu="([\\w:]+)"/g)].map((m) => m[1]);
      o[n + '選單開得起來'] = !!tacMenuAt && !tacMenuEl.hidden;
      o[n + '可以引導'] = ks.includes('guide');
      o[n + '沒有要在房間做的事'] = !ks.some((a) => ['attack', 'search', 'move', 'vent'].includes(a));
      tacMenuClose();
      tacClick(inc, B, h, x, y);
    }
    tacMenuOpen(inc, h, { clientX: 10, clientY: 10 }, x, y);
    tacMenuPick('guide');
    o['選引導會記住對象'] = !!TAC.guideTgt && TAC.guideTgt.kind === 'pol' && TAC.guideTgt.id === 1;
    return o;
  })()`);
  check(
    '450. 右鍵點屋外的員警（' + k + '）：選單開得起來，可以引導，不列房間裡的指令',
    Object.values(r).every((v) => v === true),
    r,
  );
}
