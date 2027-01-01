// 互動回歸測試 434：送醫的同行者（ems-kin.js）、戒護警車（map-escort.js）與下車動畫——機率依地點、員警只在戒護案件、不影響模擬
'use strict';

const { check, createAppSandbox } = require('./harness');

const kin = createAppSandbox({ seed: 41 }).run(`(() => {
  paused = true;
  const o = {}, r0 = RNG_ST;
  const mk = (id, k, a, b, x = {}) => ({ id, k, z: 'city', pm: { sc: [a, b] }, pol: 0, ...x });
  const rate = (k, a = '', b = '') => { let n = 0; for (let i = 0; i < 600; i++) if (emsKin(mk(i * 7 + 1, k, a, b))) n++; return n / 600; };
  // 機率依地點：住家高、車禍低，警方留置與惡作劇沒有
  const home = rate('homefall'), road = rate('moto'), work = rate('electro');
  o.rate = home > 0.75 && road < 0.4 && work > road && work < home && rate('polsta') === 0 && rate('inmate') === 0;
  // 關係照報案內容；同一件每次都一樣
  const who = (k, a, b) => { for (let i = 1; i < 60; i++) { const q = emsKin(mk(i, k, a, b)); if (q) return q; } return null; };
  o.who = who('asthma', '我先生剛剛突然喘得很厲害', '一直咳').r === '太太' && who('birth', '我太太羊水破了', '').r === '先生' && who('hypogly', '同事叫不太醒', '').r === '同事';
  o.same = JSON.stringify(emsKin(mk(5, 'homefall', '我媽跌倒', ''))) === JSON.stringify(emsKin(mk(5, 'homefall', '我媽跌倒', '')));
  o.alone = emsKin(mk(3, 'psych', '（本人來電）我在頂樓', '')) === null && emsKin(mk(3, 'kidfever', '我女兒發燒', '')).back === 1;
  // 戒護：警方到場才有；一般救護沒有
  const P = { pol: POL_ST.here };
  o.cop = emsEscort(mk(1, 'psych', '', '', P)) && !emsEscort(mk(1, 'psych', '', '')) && emsEscort(mk(1, 'polesc', '', '')) && !emsEscort(mk(1, 'homefall', '', '', P));
  o.rng = RNG_ST === r0;
  // 上車記在病人身上，到院帶進院內紀錄
  const u = S.units.find((x) => isAmb(x)), T = HAND_BASE, T0 = S.t;
  hospBoard(u, mk(9, 'psych', '我太太一直哭', '', P), true);
  o.board = u.hpt[0].cop === 1;
  u.hpt[0].kin = who('asthma', '我先生很喘', '');
  // 右欄：警車跟著進來、由右端離開，不會停在門口；推床、救護員、員警沒有瞬移
  const g = document.createElement('canvas').getContext('2d');
  for (const hi of [0, 6, HOSP.findIndex((h) => hospStyle(h.n).mir)]) {
    const H = HOSP[hi];
    S.t = T0; S.hospPt = []; HOSP_AT.clear();
    Object.assign(u, { st: 'give', x: H.x[0], y: H.x[1], path: [], inc: null });
    hospAdmit(u, hi, T); HOSP_HAND.set(u, { T, ex: 0, down: 0 }); u.wait = T; hospTick();
    o.rec = S.hospPt[0].cop === 1 && !!S.hospPt[0].kin;
    const L = hospvPlan(hospLoad(hi)), a = HOSP_AT.get(u.id), last = {}, xs = [];
    let out = false, seat = 0, bed = 0;
    for (let e = 0.1; e < T; e += 0.05) {
      u.wait = T - e; S.t = T0 + e;
      const s = hospStage(u), p = hospvCar(a, L.L, s), c = [{ u, a, s, p }];
      const q = hospvPolCar(s);
      if (q) xs.push(q.x);
      if (s.k === 'off' && hospCrew(u, a, p, L.L, L.Q, s).man[1]) out = true;
      for (const [k, v] of [['kin', hospKinNow(L, hi, c)[0]], ['cop', hospCopNow(L, hi, c, hospvWay(L))[0]]]) {
        if (!v) continue;
        if (last[k] && Math.hypot(v.x - last[k].x, v.y - last[k].y) > 0.8) o.jump = (o.jump || '') + k + hi + '@' + e.toFixed(2) + ' ';
        last[k] = v;
      }
    }
    o['car' + hi] = xs[0] < 0 && xs[xs.length - 1] > HOSPV_W && xs.every((x, i) => !i || x > xs[i - 1]);
    o['out' + hi] = out && !!last.kin && !!last.cop && last.kin.y > L.L.hall.y;
  }
  o.noJump = !o.jump; delete o.jump;
  // 大地圖：跟在救護車後面，不寫進模擬
  const H = HOSP[0];
  S.t = T0; S.hospPt = []; HOSP_AT.clear(); HOSP_IN.clear(); ESC_TRAIL.clear();
  Object.assign(u, { st: 'tx', x: H.x[0], y: H.x[1] + 4, path: [[H.x[0], H.x[1]]], hd: -Math.PI / 2, hpt: [{ d: 'psy', c: 0, z: 0, cop: 1 }] });
  for (let i = 0; i < 30; i++) { S.t += 0.1; u.y -= 0.1; escNote(u, 60); }
  const b = escBack(ESC_TRAIL.get(u.id).pts, ESC_GAP);
  o.follow = !!b && Math.abs(b.y * 60 - mapUnitVisual(u, 60).cy - ESC_GAP * 60) < 3;
  u.st = 'give'; u.y = H.x[1]; u.path = []; u.wait = T - 1;
  const s0 = JSON.stringify(S);
  mapEscortDraw(60); mapEscortDraw(30); selHosp = 0; drawHospView();
  o.siren = escSirens().length > 0; selHosp = null;
  const E = ESC_TRAIL.get(u.id), y = hospPolStall(hospLay(H), 0);
  o.park = !!E.way && y > 0 && Math.abs(E.way[E.way.length - 1][1] - H.p[1] - y / 20) < 1e-9;
  o.stall = HOSP.every((h, i) => { const q = hospPolStall(hospLay(h), i); return !q || q + 1.2 < hospLay(h).D; });
  // 現場下車：每個時刻都畫得出來
  for (let e = 0; e < 10; e += 0.3) { scAlightCrew(g, u, e, 17, 6, 2.8, [30, 40]); scAlightCrew(g, u, e, 17, 6, 2.8, [-30, -4], true); }
  o.on = scAlightOn({ pm: {} }, { at: S.t - 5 }) && !scAlightOn({ pm: { ohca: 1 }, rev: 1 }, { at: S.t - 5 }) && !scAlightOn({ pm: {} }, { at: S.t - 20 });
  o.pure = JSON.stringify(S) === s0;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('434. 送醫同行：親友機率依地點、員警戒護、警車鳴笛跟到停車場、下車動畫不瞬移、不影響模擬', kin.ok, kin);
