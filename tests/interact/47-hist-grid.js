// 歷史性案件總覽的格線：場地貼齊路緣、整塊都能放站點
const { check, createAppSandbox } = require('./harness.js');

const grid = createAppSandbox({ seed: 5 }).run(`(() => {
  S.spawn = 9e9;
  tacHistLaunchScenario('gasblast');
  const inc = S.inc.find((i) => i.id === sel);
  sendLv(inc, 3); auto(inc); reindex();
  for (let t = 0; t < 6000 && !(inc.tac && tacHistReady(inc)); t++) {
    step(0.05); S.spawn = 9e9;
    if (!inc.tac && S.units.some((u) => u.inc === inc.id && u.st === 'work')) tacOpen(inc);
  }
  tacHistDeclare(inc, true);
  tacHistOpenOverview(inc);
  const H = inc.hist, M = tacHistMapEnsure(inc), o = {};
  // 桌面、小筆電、手機直式：場地四邊到路面都只隔路緣，互不重疊
  for (const [w, h] of [[930, 590], [800, 440], [372, 560]]) {
    const G = (H._gridGeo = tacHistGeo(10, 48, w, h)), k = w + 'x' + h;
    o[k + ' 填滿外框'] = Math.abs(G.xs[8] - (10 + w)) < 0.01 && Math.abs(G.ys[8] - (48 + h)) < 0.01;
    const rs = M.spaces.map((s) => tacHistSpRect(G, s));
    o[k + ' 不重疊'] = rs.every((a, i) => rs.every((b, j) => i >= j || a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y));
    // 往四個方向踏出場地：不是別的場地或圖外，就是馬路，而且路面就在路緣後面
    o[k + ' 貼齊路緣'] = rs.every((r) =>
      [[r.x - 2, r.y + r.h / 2], [r.x + r.w + 2, r.y + r.h / 2], [r.x + r.w / 2, r.y - 2], [r.x + r.w / 2, r.y + r.h + 2]].every(([x, y]) => {
        const g = tacHistGridAt(inc, x, y);
        return !g || !!tacHistSpAt(inc, x, y) || tacHistIsRoadBase(g.gx, g.gy);
      }));
    // 場地比平均分成八等分時大得多
    o[k + ' 放大'] = rs.every((r) => r.w * r.h > (w / 8) * (h / 8) * 1.7);
    // 每一格中心換算回自己的編號
    let back = true;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const g = tacHistGridAt(inc, ...tacHistCtr(G, x, y));
      if (g.gx !== x || g.gy !== y) back = false;
    }
    o[k + ' 座標互換'] = back;
  }
  // 街角場地：放在外側角落也算；放到馬路不設站並提示
  const G = (H._gridGeo = tacHistGeo(10, 48, 930, 590)),
    sp = M.spaces.find((s) => s.gx === 6 && s.gy === 6),
    r = tacHistSpRect(G, sp), stn = sp.accepts.find((k) => !M.spaces.some((s) => s.stations.includes(k)));
  sp.sv = 2;
  H.view = 'ov';
  const drop = (x, y) => { H.drag = { stnKey: stn, x0: 0, y0: 0, x, y, moved: true, fromUI: true }; msg = ''; tacHistPtrUp(inc, x, y); };
  const [rx, ry] = tacHistCtr(G, 3, 5);
  drop(rx, ry);
  o['馬路不能放'] = !M.spaces.some((s) => s.stations.includes(stn)) && msg.includes('不能設站');
  drop(r.x + r.w - 4, r.y + r.h - 4);
  o['街角整塊能放'] = sp.stations.includes(stn);
  // 車輛沿路線等速前進：同樣的進度差走同樣的距離
  const path = [[0, 2], [1, 2], [2, 2], [3, 2]], at = (p) => tacHistPathPoint(G, path, p).x;
  o['等速'] = Math.abs(at(0.5) - at(0.25) - (at(1) - at(0.75))) < 0.01 && at(1) > at(0);
  return o;
})()`);
check(
  '162. 歷史性案件總覽：場地貼齊路緣、整塊都能放站點，放到馬路會提示',
  Object.values(grid).every((v) => v === true),
  grid,
);
