// 透天住宅的樓層版面：長條街屋、寬面透天、隔間分租、獨棟（天井街屋、中央梯在 tac-layout-more.js）；各函式把房間加進 D.L
'use strict';

/** 長條街屋：前廳／1F 店面臨街、中段樓梯與走道、後段廚房浴室、最後是後間 @param {any} D 見 tacLayBlocks */
function tacLayHouseDeep(D) {
  const { R, L, SW, add, room } = D;
  L.GW = SW + 1.25;
  L.GH = 4.2;
  L.hv = 'deep';
  L.nm = '長條街屋';
  add({ ty: 'stair', gx: 0, gy: 1.3, gw: SW, gh: 0.95 });
  add({ ty: 'hall', gx: SW, gy: 1.3, gw: L.GW - SW, gh: 0.95 });
  room(0, 0, L.GW, 1.3, 'living');
  const kw = L.GW * (0.5 + R() * 0.1);
  room(0, 2.25, kw, 0.9, 'kitchen');
  room(kw, 2.25, L.GW - kw, 0.9, 'bath');
  room(0, 3.15, L.GW, L.GH - 3.15, 'bed');
}

/** 雙拼大透天（寬面騎樓店住合一常見）：前排雙廳／店面、中段樓梯廚衛、後排雙房 @param {any} D 見 tacLayBlocks */
function tacLayHouseWide(D) {
  const { R, L, SW, add, room } = D;
  L.GW = SW + 2.35;
  L.GH = 3.2;
  L.hv = 'wide';
  L.nm = '寬面透天';
  const y0 = 0.95 + R() * 0.18,
    y1 = y0 + 0.95,
    hw = 0.48;
  add({ ty: 'stair', gx: 0, gy: y0, gw: SW, gh: y1 - y0 });
  add({ ty: 'hall', gx: SW, gy: y0, gw: hw, gh: y1 - y0 });
  const m1 = SW + 0.85 + R() * 0.25;
  room(0, 0, m1, y0, 'bed');
  room(m1, 0, L.GW - m1, y0, 'bed');
  const kw = 0.78 + R() * 0.2,
    r1 = L.GW - SW - hw - kw;
  room(SW + hw, y0, kw, y1 - y0, 'kitchen');
  room(SW + hw + kw, y0, r1, y1 - y0, 'bath');
  const fsplit = L.GW * (0.48 + R() * 0.1);
  room(0, y1, fsplit, L.GH - y1, 'living');
  room(fsplit, y1, L.GW - fsplit, L.GH - y1, 'living');
}

/** 透天隔間套房（頂加／分租雅房常見）：窄長折角走道＋高密度輕隔間套房 @param {any} D 見 tacLayBlocks */
function tacLayHouseStudio(D) {
  const { R, L, SW, add, room, cuts } = D;
  L.GW = SW + 2.1;
  L.GH = 3.4;
  L.hv = 'studio_house';
  L.nm = '透天分租套房';
  L.thinW = 1;
  const ch = 0.42,
    y0 = 0.82,
    y1 = y0 + ch,
    y2 = 2.38,
    mid = SW + 0.95;
  add({ ty: 'stair', gx: 0, gy: y0, gw: SW, gh: 1.05 });
  add({ ty: 'hall', gx: 0, gy: y0 + 1.05, gw: SW, gh: y2 - (y0 + 1.05) });
  add({ ty: 'hall', gx: SW, gy: y0, gw: L.GW - SW, gh: ch });
  add({ ty: 'hall', gx: mid, gy: y1, gw: ch, gh: y2 - y1 });
  room(0, 0, SW, y0, 'bath');
  const nt = cuts(SW, L.GW, 0.62, 0.88);
  for (let i = 0; i < nt.length - 1; i++) room(nt[i], 0, nt[i + 1] - nt[i], y0, 'bed');
  room(SW, y1, mid - SW, (y2 - y1) * 0.52, 'bed').darkRm = 1;
  room(SW, y1 + (y2 - y1) * 0.52, mid - SW, (y2 - y1) * 0.48, 'bed').darkRm = 1;
  const ew = L.GW - (mid + ch);
  room(mid + ch, y1, ew, (y2 - y1) * 0.5, 'bed');
  room(mid + ch, y1 + (y2 - y1) * 0.5, ew, (y2 - y1) * 0.5, 'bed');
  const fw = L.GW * (0.52 + R() * 0.1);
  room(0, y2, fw, L.GH - y2, 'living');
  room(fw, y2, L.GW - fw, L.GH - y2, 'kitchen');
}

/** 獨棟透天：一側樓梯，中段小走道串起前廳、後間、廚房、浴室 @param {any} D 見 tacLayBlocks */
function tacLayHouseStd(D) {
  const { R, L, SW, add, room } = D;
  L.GW = SW + 1.8;
  L.GH = 3;
  L.hv = 'std';
  L.nm = '獨棟透天';
  const hw = 0.45,
    y0 = 0.9 + R() * 0.25,
    y1 = y0 + 0.95;
  add({ ty: 'stair', gx: 0, gy: y0, gw: SW, gh: y1 - y0 });
  add({ ty: 'hall', gx: SW, gy: y0, gw: hw, gh: y1 - y0 });
  room(0, 0, SW, y0, R() < 0.5 ? 'store' : 'bath');
  const bk = R() < 0.5 ? [SW, L.GW] : [SW, SW + 0.75 + R() * 0.35, L.GW];
  for (let i = 0; i < bk.length - 1; i++) room(bk[i], 0, bk[i + 1] - bk[i], y0, 'bed');
  const kw = 0.7 + R() * 0.25,
    rest = L.GW - SW - hw - kw,
    mid = /** @type {Array<[string,number]>} */ (
      R() < 0.5
        ? [
            ['kitchen', kw],
            ['bath', rest],
          ]
        : [
            ['bath', rest],
            ['kitchen', kw],
          ]
    );
  let x = SW + hw;
  for (const m of mid) {
    room(x, y0, m[1], y1 - y0, m[0]);
    x += m[1];
  }
  if (R() < 0.4) {
    const w = 0.5 + R() * 0.2;
    room(0, y1, L.GW - w, 3 - y1, 'living');
    room(L.GW - w, y1, w, 3 - y1, 'store');
  } else room(0, y1, L.GW, 3 - y1, 'living');
}

/** 透天住宅：隨機挑一種 @param {any} D 見 tacLayBlocks */
function tacLayHouse(D) {
  // 頂樓加蓋指定型態：下層是一般透天，或整棟分租
  if (D.T.hv === 'court') return tacLayHouseCourt(D);
  if (D.T.hv === 'studio') return tacLayHouseStudio(D);
  const hv = D.T.hv === 'plain' ? [0.1, 0.3, 0.9][Math.floor(D.R() * 3)] : D.R();
  if (hv < 0.18) tacLayHouseDeep(D);
  else if (hv < 0.36) tacLayHouseWide(D);
  else if (hv < 0.52) tacLayHouseStudio(D);
  else if (hv < 0.68) tacLayHouseWell(D);
  else if (hv < 0.84) tacLayHouseMid(D);
  else tacLayHouseStd(D);
}
