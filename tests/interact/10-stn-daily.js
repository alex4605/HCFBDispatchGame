// 分隊日常畫面：家人來訪、交誼廳遊戲機、清消與檢修、保養廠分階段施工；都不能動到模擬
'use strict';
const { check, createAppSandbox } = require('./harness');

const daily89 = (() => {
  const sb = createAppSandbox({ seed: 5 });
  return sb.run(`(() => {
    const o = {};
    let used = 0;
    const r0 = rng; rng = () => { used++; return r0(); };
    const g = Object.create(document.createElement('canvas').getContext('2d')); g.getTransform = () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
    const W = 340, H = stnViewH(6), L = stnLayout(W, H, 1);
    const life = (m, mode) => ({ m, hr: Math.floor(m / 60), mode: mode || 'day' });
    // 家人：爸爸或媽媽來都會有、可帶一到兩個小孩；夜裡與白天不來
    const day0 = S.day, seen = {};
    let n = 0, hit = 0, night = 0;
    for (let d = 0; d < 60; d++) for (let si = 0; si < 6; si++) {
      S.day = d;
      for (const m of [970, 1060, 1150]) {
        const v = stnFamily(si, life(m)); n++;
        if (!v) continue;
        hit++; seen[v.why] = 1; seen['k' + v.kids] = 1; seen[v.act] = v;
        if (stnVisitor(si, life(m)).k !== 'fam') night++;
      }
      if (stnFamily(si, life(1300, 'night')) || stnFamily(si, life(700))) night++;
    }
    o.fam = seen['媽媽帶小朋友來找爸爸'] && seen['爸爸帶小朋友來找媽媽'] && seen.k1 && seen.k2 && STN_FAM_DO.every((a) => seen[a]) && !night;
    o.rate = hit / n > 0.08 && hit / n < 0.3;
    // 稱呼跟著人走；人不在隊時講的是等待的話
    const vs = STN_FAM_DO.map((a) => seen[a]);
    o.call = vs.every((v) => ['kid', 'me', 'mate'].every((tag) => [true, false].every((here) =>
      stnFamLines(v, tag, here).every((l) => l.every((s) => !s.includes('#') && !s.includes(v.mom ? '爸爸' : '媽媽'))))));
    // 回話的人是被問的那位
    const spk = [{ x: 0, y: 0, tag: 'mate', rm: 'f', to: 'me' }, { x: 5, y: 0, tag: 'kid', rm: 'f', to: 'me' }, { x: 30, y: 0, tag: 'me', rm: 'f', to: 'me' }];
    o.to = [0, 1, 2, 3, 4, 5, 6, 7].every((i) => {
      const key = 'x' + i, a = talkNow(key, i * TALK_PER + 2, spk, () => [['問', '答']], 1), b = talkNow(key, i * TALK_PER + 6, spk, () => [['問', '答']], 1);
      return !b || b.x === 30 || a.x === 30;
    });
    for (const v of vs) for (const here of [true, false]) for (const al of [true, false]) {
      const li = life(v.at + 30);
      S.t = ((v.at + 30 - GAME_DAY_START_MIN + 1440) % 1440) / 1440 * DAY_LEN;
      stnDrawFamily(g, L, v, li, here, al, 1); stnFamTalk(g, L, 0, v, li, here, 1, []); stnFamBye(g, L, v, li, 0.8);
    }
    // 遊戲機：每個分隊固定一家，兩家都有；晚上會玩、上午不玩；粉色角色只在 N 家
    const B = [...Array(12)].map((_, i) => stnConBrand(i));
    const sofa = [[L.desk.x + 90, L.desk.y + L.desk.h - 16, 0, 'sit', 'desk']], games = new Set();
    let bad = 0;
    for (let d = 0; d < 30; d++) for (let si = 0; si < 12; si++) {
      S.day = d;
      const c = stnConNow(si, life(1150), L, sofa);
      if (c) { games.add(c); if (!STN_CON_GAMES[B[si]].includes(c)) bad++; }
      if (stnConNow(si, life(600), L, sofa) || stnConNow(si, life(1150), L, [])) bad++;
    }
    o.con = B.includes('s') && B.includes('n') && !bad && games.size === 6;
    o.pink = STN_CON_GAMES.n.some((k) => STN_CON_TALK[k].some((l) => l[0].includes('粉色角色'))) && !STN_CON_GAMES.s.some((k) => STN_CON_TALK[k].some((l) => l[0].includes('粉色')));
    for (const k of [...games, '']) for (const si of [B.indexOf('s'), B.indexOf('n')]) stnDrawConsole(g, L, si, { con: k }, sofa, 1);
    S.day = day0;
    // 清消三階段、隊上檢修；送保養廠的不在分隊畫
    const u = S.units.find((x) => isAmb(x)), f = S.units.find((x) => x.code === '11'), bk = [u.st, u.oosT, u.oosReason, f.st, f.oosT, f.oosReason];
    u.st = 'oos'; u.oosReason = '清消';
    const st = [55, 25, 8].map((s) => { u.oosT = s; stnDrawGarage(g, L, [u], {}, '#000', 1); return stnWashStage(u); });
    f.st = 'oos'; f.oosT = 60; f.oosReason = '';
    const fx = stnSvcKind(f); stnDrawGarage(g, L, [f], {}, '#000', 1);
    f.oosReason = '故障送修';
    o.wash = st.join() === '0,1,2' && stnSvcKind(u) === 'wash' && fx === 'fix' && stnSvcKind(f) === '';
    // 保養廠：六種原因各三階段，都畫得出來
    const names = new Set();
    for (const w in DEPOT_WHY) for (const p of [0, 0.2, 0.5, 0.8, 1]) names.add(w + svcWork(g, { ...f, oosReason: w }, 100, 34, 1, p, 1, 20));
    o.svc = names.size === 18;
    [u.st, u.oosT, u.oosReason, f.st, f.oosT, f.oosReason] = bk;
    // 每一類碎碎念與日常對話都非空
    o.talk = Object.values(STN_DAILY).every((T) => T.every((l) => l.length <= 2 && l.every(Boolean))) && ['sofa', 'dine', 'con', 'pc', 'gym'].every((k) => stnMutter(0, life(1150), k).length > 2);
    o.pure = used === 0;
    rng = r0;
    o.ok = Object.values(o).every(Boolean);
    for (const k in o) o[k] = !!o[k];
    return o;
  })()`);
})();
check(
  '89. 分隊日常：媽媽／爸爸帶小朋友探班、回話的是被問的人；交誼廳 S 家或 N 家遊戲機；清消三階段、隊上檢修、保養廠六種施工各三階段；不影響模擬',
  daily89.ok,
  daily89,
);
