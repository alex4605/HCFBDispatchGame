// 戰術指揮：室外場景的任務名稱、可執行範圍與露天燃燒的物理
// 露天空間（堆置區、草地、車道、停車格）：沒有屋頂與門窗，煙順風飄散、不會累積成煙層、含氧量不會下降、不會閃燃或爆燃；
// 場內有牆的建物（辦公室、便利商店、民宅、鐵皮屋、貨櫃、隧道、管道）照建物的規則
'use strict';
const tacOpenAir = (B, x) => {
  if (x && x.f === B.F) return true;
  if (!B.out) return false;
  const n = B.L.N[x.c];
  return !n.walled && !n.tube && !n.pipe && !n.hole && !n.xp && n.kind !== 'cont';
};
// 室外的任務名稱與說明（格式同 TAC_GRP：可執行｜目標｜效果｜注意）
Object.assign(TAC_OUTN, {
  attack: [
    '滅火攻擊',
    '幫浦組、機器人｜點燃燒中的堆置區、車輛、草地或建物｜帶水線到火點射水，撲滅後自動往最近火點推進｜露天燃燒受風影響：從上風側往下風推進；堆置物深層悶燒要接著殘火處理',
  ],
  trans: [
    '外圍射水',
    '幫浦組（人員在場外道路）｜點臨路的堆置區、車輛或建物｜在場外道路以 2.5 吋瞄子先打一波，壓低火勢與輻射熱，約 10 秒後推進攻擊｜打不到堆置物深處與背面，熄滅還要推進攻擊與殘火處理',
  ],
  sky: [
    '車頂砲塔',
    '幫浦組（人員須在車邊）｜點露天的堆置區、車輛、油池或草地（從可停車的道路量起約 35 公尺內）；有牆的建物要點窗戶面向道路的 1F～3F｜由車頂砲塔大流量遠距射水壓制，約 14 秒後轉滅火攻擊；泡沫車、機場消防車對油料火自動改打 B 類泡沫｜占兩條水線、用水量大，沒有消防栓時水很快見底',
  ],
  confine: [
    '阻絕延燒',
    '幫浦組｜點火點旁、特別是下風處的區域或建物｜持續射水濕潤，擋住延燒與飛火｜不會撲滅火點；下風側優先',
  ],
  cover: ['周界防護', '幫浦組｜點場外鄰接建物那一側，或點要保護的建物｜對受威脅建物外牆射水降溫，擋住輻射熱與飛火｜'],
  guard: ['周界防護', '幫浦組｜點要保護的建物｜對建物外牆射水降溫，擋住輻射熱與飛火｜'],
  overhaul: [
    '殘火處理',
    '各組（幫浦組較快，機器人除外）｜點有餘燼的區域｜翻開堆置物（塑膠、紙類堆要翻堆）澆熄深層悶燒，完成後往下一處｜深層悶燒要帶水線（用水量約半條）；有餘燼未處理不會結案',
  ],
  force: [
    '破壞進入',
    '各組（機器人除外）｜點有上鎖圍籬閘門的道路側或有門的建物（辦公室、民宅、鐵皮屋、貨櫃）｜剪鎖或破開上鎖的圍籬閘門與房門｜開放式露天區域可直接步入不需破壞；悶燒缺氧的建物或貨櫃開門容易爆燃',
  ],
  dctrl: [
    '門控進入',
    '各組（機器人除外）｜點有門的建物（辦公室、民宅、鐵皮屋、貨櫃）｜門後有熱或濃煙時反覆開門、短促射水、關門，溫度降到可進入才進去｜露天區域與圍籬閘門不需室內門控',
  ],
  vent: [
    '經窗排煙',
    '各組（排煙組較快，機器人除外）｜點有牆的建物（辦公室、民宅、鐵皮屋）｜優先開窗建立排煙開口，固定窗或卡死改破窗｜露天區域的煙會順風飄散，不需排煙',
  ],
  hydro: ['水霧排煙', '幫浦組｜點有牆的建物｜開窗後以水霧把煙帶出窗外｜露天區域不需排煙'],
  npv: ['負壓排煙', '排煙組｜點有牆的建物或隧道｜架排風機把煙抽出｜露天區域不需排煙'],
  ppv: ['正壓排煙', '排煙組、11 幫浦車｜隧道：在洞口架送風機，把煙往另一端推｜一般露天場區不需送風'],
  ladder: ['雲梯救援', '雲梯組｜點臨路、有受困者的建物｜架梯到窗口搜索並救下受困者｜'],
  master: ['高空射水', '雲梯組｜點臨路、雲梯車可停靠的區域或建物｜由雲梯頂端高空射水，越過堆置物打進火堆中央｜'],
  gas: ['氣體偵測', '各組｜點區域｜到點量測約 5 秒（O₂、LEL、CO、H₂S、HCN）｜露天燃燒的毒性煙順風飄：下風處要量'],
});
// 室外不能做或目標不對的任務（回傳原因；含「請點」的原因只在點錯目標時才顯示）
function tacOutCan(B, q, k, f, c) {
  if (!B.out) return '';
  if (k === 'roof' || k === 'roofres' || k === 'vvent') return '室外場景沒有屋頂可以開孔或避難';
  if (k === 'stand') return '室外場景沒有連結送水管';
  if (k === 'ppv' && !(B.sc && (B.sc.k === 'tunnel' || B.sc.k === 'pit')))
    return '露天場區的煙會順風飄散，不需正壓送風（隧道、人孔才需要）';
  if (f === undefined || f < 0) return '';
  const x = tacCel(B, f, c);
  if (!tacOpenAir(B, x)) return '';
  if (k === 'vent' || k === 'hydro' || k === 'npv') return '露天區域的煙會順風飄散，不需排煙；請點有牆的建物';
  if (k === 'force' || k === 'dctrl')
    return B.openPerim
      ? '開放式露天區域沒有門，可直接步入；若有建物請點有門的建物'
      : k === 'dctrl'
        ? '露天區域與圍籬閘門不需室內門控；請點有門的建物'
        : '露天區域沒有門；請點有門的建物或上鎖的圍籬閘門';
  if (k === 'ladder') return '雲梯救援請點有受困者的建物';
  return '';
}
// 人員受熱：露天的熱氣往上散，同樣火勢下人員承受的熱比室內低（以八成計）；室內高溫熱煙層（gh，如未關防火門的樓梯間）同樣危及人員
const tacHx = (B, x) => (tacOpenAir(B, x) ? x.h * 0.8 : Math.max(x.h, (x.gh || 0) * 0.68));
// 露天空間每秒的煙：順風飄散（風越大散得越快）
const tacOutSmokeOut = (B) => 0.3 + 0.35 * (B.wind ? B.wind.v : 0.3);
// 繪製：露天燃燒的煙順風飄走（灰色流動箭頭）
function tacOutSmokeDraw(g, G, B, T) {
  if (!B.out || !B.wind) return;
  const W = B.wind;
  g.save();
  for (const n of B.L.N) {
    const x = tacCel(B, 0, n.c);
    if (!tacOpenAir(B, x) || (x.s < 0.06 && x.h < 0.15)) continue;
    const c = G.ctr(n.c),
      L = G.t * (0.35 + 0.4 * W.v),
      a = Math.min(0.85, 0.3 + x.s * 1.5 + x.h * 0.3);
    const x0 = c[0] - W.d[0] * L * 0.2,
      y0 = c[1] - W.d[1] * L * 0.2,
      x1 = c[0] + W.d[0] * L,
      y1 = c[1] + W.d[1] * L;
    g.strokeStyle = 'rgba(185,185,192,' + a.toFixed(2) + ')';
    g.lineWidth = 2.5;
    g.setLineDash([6, 5]);
    g.lineDashOffset = -T * 20 * (0.5 + W.v);
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
    g.setLineDash([]);
    const an = Math.atan2(y1 - y0, x1 - x0);
    g.fillStyle = 'rgba(185,185,192,' + a.toFixed(2) + ')';
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x1 - Math.cos(an - 0.5) * 8, y1 - Math.sin(an - 0.5) * 8);
    g.lineTo(x1 - Math.cos(an + 0.5) * 8, y1 - Math.sin(an + 0.5) * 8);
    g.closePath();
    g.fill();
  }
  g.restore();
}
// ===== 車頂砲塔的目標 =====
// 建物：只能經面向可停車道路的 1F～3F 窗口打進室內。
// 室外露天（堆置區、車輛、油池、草地）：直接對火點射水，射程約 35 公尺（7 格），從幫浦車可停靠的那一側道路量起；有牆的建物仍照建物規則
const TAC_SKYR = 7;
const tacSkyOpen = (B, c) => {
  // 鐵皮屋頂塌了之後整個掀開，也能直接打
  if (tacSteelOpen(B, B.bf)) return true;
  const n = B.L.N[c];
  return !!B.out && !n.walled && !n.tube && !n.pipe && !n.hole;
};
function tacSkySides(B, q, c) {
  const n = B.L.N[c],
    L = B.L;
  if (tacSkyOpen(B, c)) {
    const d = { n: n.gy, s: L.GH - n.gy - n.gh, w: n.gx, e: L.GW - n.gx - n.gw };
    return TAC_SIDES.filter((s) => B.sd[s] && B.sd[s].road && !tacCanSide(B, q, s) && d[s] <= TAC_SKYR).sort(
      (a, b) => d[a] - d[b],
    );
  }
  return (n.wins || []).filter((w) => B.sd[w].road && !tacCanSide(B, q, w));
}
// ===== 露天輻射熱 =====
// 露天沒有煙層，熱主要以輻射傳給緊鄰的車輛與堆置物。並排停放的車輛之間只隔一道「牆」（wl，約 0.5～1 公尺間隙），
// 只靠隔牆穿燒時（全燃時預熱速率低於自然散熱）不會延燒到室外物件，所以另外計算輻射熱：
// - rad：受輻射程度（0～1），反映在溫度（約 25～250°C）與熱氣 gh 下限（人員、救護編組的安全判定）
// - 並排車輛預熱 dh：全面燃燒的車約 6～8 分鐘（現場時間）引燃隔壁車，順風較快、射水冷卻大幅減緩
// - hd：受熱損傷，累積到 .35 時車輛烤漆起泡、保險桿熔化變形、輪胎可能爆裂（通常在引燃前）
// - 場內有牆的熱源（貨櫃、儲能櫃、鐵皮屋、民宅）：鋼板壁面燒紅或經破窗、開門向外輻射，強度較露天低；
//   並排貨櫃約 25 分鐘、儲能櫃（鋰電池熱失控蔓延）約 12 分鐘引燃鄰櫃
const TAC_VEHK = new Set(['car', 'scoot', 'cab', 'cargo', 'tankr', 'garb', 'busc', 'bus', 'rcar', 'loco', 'truck']);
const TAC_RADK = { scoot: 1.35, bess: 1.5, cont: 1 }; // 受熱體的引燃難易
// 熱源的對外輻射比例：露天 1；鋼殼箱體（貨櫃、儲能櫃）.6；其他有牆建物 .35，窗戶破裂或有開口 .7
const tacRadSrc = (B, x) => {
  if (tacOpenAir(B, x)) return 1;
  const k = B.L.N[x.c].kind;
  if (k === 'cont' || k === 'bess') return 0.6;
  return x.v ? 0.7 : 0.35;
};
function tacRadiant(inc, B, dt, dh) {
  const W = B.W,
    rad = B._rad && B._rad.length === B.cells.length ? B._rad.fill(0) : (B._rad = new Float32Array(B.cells.length));
  for (let i = 0; i < B.cells.length; i++) {
    const x = B.cells[i];
    if (x.h < 0.3 || x.f !== 0) continue;
    const nd = B.L.N[x.c];
    if (nd.tube || nd.pipe || nd.hole) continue;
    const e0 = ((x.h - 0.3) / 0.7) * (x.wet ? 0.35 : 1) * tacRadSrc(B, x);
    for (const [cc, side] of nd.wl.map((c) => [c, 1]).concat(nd.nb.map((c) => [c, 0]))) {
      const j = x.f * W + cc,
        nb = B.cells[j];
      if (!nb || nb.h >= 0.3) continue;
      const e = Math.min(1, e0 * (B.wind ? 0.6 + 0.4 * tacWF(B, x.c, cc) : 1) * (side ? 1 : 0.5)); // 輻射受風影響較小（火焰被吹斜）；經車道相鄰（nb）的空間距離較遠、較弱
      if (e > rad[j]) rad[j] = e;
      // 並排的可燃物（車輛、機車列）：輻射預熱，順風較快；射水冷卻、濕漬可大幅減緩
      if (side && nb.fu > 0) {
        const nbW = nb.wet ? 0.15 : (nb.wmark || 0) > 0.4 ? 0.5 : 1,
          kk = TAC_RADK[B.L.N[cc].kind] || 1;
        dh[j] += dt * 0.0019 * e * nbW * kk;
      }
    }
  }
  for (let i = 0; i < B.cells.length; i++) {
    const x = B.cells[i],
      r = rad[i];
    x.rad = (x.rad || 0) + (r - (x.rad || 0)) * Math.min(1, dt * 0.6);
    if (x.rad < 0.02 && r < 0.02) {
      x.rad = 0;
      continue;
    } // 只有沒有受熱來源時才歸零（避免弱輻射被逐幀清掉而永遠累積不起來）
    if (x.h < 0.3) x.gh = Math.max(x.gh || 0, x.rad * (tacOpenAir(B, x) ? (x.fu > 0 ? 0.35 : 0.25) : 0.18)); // 有牆的受熱體：熱經壁面傳入，箱內較低
    const n = B.L.N[x.c];
    if (!TAC_VEHK.has(n.kind) || x.h >= 0.3 || x.bd) continue; // 已燒過的車不再計算變形
    x.hd = Math.min(1, (x.hd || 0) + dt * x.rad * 0.012 * (x.wet ? 0.25 : 1));
    if (x.hd >= 0.35 && !x.dfm) {
      x.dfm = 1;
      radio(
        inc,
        '安全官',
        tacNm(B, x.f, x.c) +
          '受鄰近火勢烤灼：烤漆起泡、保險桿熔化變形' +
          (n.kind === 'scoot' ? '、坐墊與車殼熔化' : '、輪胎可能爆裂') +
          '，請射水冷卻（周界防護）避免延燒！',
      );
      tacEvt(inc, B, 'warn', tacNm(B, x.f, x.c) + '受熱變形');
    }
  }
}
