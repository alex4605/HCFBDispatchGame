// 戰術指揮：冷凍廠液氨外洩（毒性兼可燃氣體、凍庫內作業員倒地）、工廠粉塵爆炸（一次爆炸後的瓦礫與火勢，
// 集塵室／粉塵倉若被直線水柱揚起或火勢延燒進去會發生二次粉塵爆炸，要先用侷限火勢、水霧把粉塵打濕）
'use strict';

Object.assign(TACK, {
  nh3leak: {
    f: [1, 1],
    lay: 'open',
    k: [3, 4],
    st: 1,
    b: 0,
    nofire: 1,
    sc: 'nh3',
    kinds: ['cold', 'cold', 'cold', 'dock', 'office'],
  },
  dustexp: {
    f: [1, 2],
    lay: 'open',
    k: [3, 4],
    st: 1,
    b: 0,
    vic: [2, 4],
    blast: 1,
    sc: 'dust',
    kinds: ['machine', 'machine', 'silo', 'store', 'dock'],
  },
});
Object.assign(TAC_RK, {
  cold: { n: '凍庫', fk: 0.6, sr: 1.3 },
  nh3m: { n: '氨壓縮機房', fk: 0.5, sr: 0.8 },
  silo: { n: '集塵室', fk: 1.3, sr: 1 },
});
TAC_VAR.nh3leak = [
  [/魚|漁港|水產/, { varN: '漁港冷凍水產廠' }],
  [/物流|倉儲|冷鏈/, { varN: '冷鏈物流倉' }],
];
TAC_VAR.dustexp = [
  [/麵粉|澱粉|飼料|食品/, { dust: '麵粉、澱粉' }],
  [/木|家具|板材/, { dust: '木屑' }],
  [/鋁|金屬|研磨|拋光/, { dust: '鋁粉（遇水可能產生氫氣）' }],
];
// 液氨冷媒：毒性（刺激呼吸道、凍傷）且可燃（約 15～28% 爆炸範圍）；需 A 級防護
const TAC_NH3 = {
  n: '氨氣（液氨冷媒）',
  zone: '毒性・可燃氣體',
  ppeN: 'A 級氣密防護衣＋空氣呼吸器',
  lv: 3,
  fl: 1,
  lelk: 45,
  vap: 1,
  tox: 1.2,
  plug: '已關閉液氨主閥並將壓縮機緊急停機，氨氣停止外洩。',
};
// 粉塵濃度門檻：高於此值時直線水柱、延燒都可能揚塵引爆
const TAC_DUSTK = 0.35;
const tacDustCells = (B) => B.cells.filter((x) => (x.dust || 0) > 0);

function tacPlantInit(inc, B, T, put, seed) {
  const sc = T.sc;
  if (sc !== 'nh3' && sc !== 'dust') return false;
  const N = B.L.N,
    rooms = N.filter((n) => n.ty === 'room' && !n.court),
    cel = (f, c) => tacCel(B, f, c),
    pk = (a) => a[Math.floor(rng() * a.length)];
  if (sc === 'nh3') {
    // 氨機房：挑一間小房間（沒有就用最邊上那間），門關著，氨氣從門縫與管線漏到凍庫與裝卸區
    const sm = rooms.filter((n) => n.small),
      o = sm.length ? pk(sm) : rooms[rooms.length - 1];
    B.oc = o.c;
    B.of = 0;
    for (let f = 0; f < B.F; f++) {
      const x = cel(f, o.c);
      x.k = 'nh3m';
      x.fk = TAC_RK.nh3m.fk;
    }
    B.chem = Object.assign({}, TAC_NH3);
    B.chemK = 1; // 冷凍廠用什麼冷媒，廠方一開始就說得出來，不必再化物辨識
    B.leak = { f: 0, c: o.c, on: 1 };
    for (const m of o.nb) B.cd.add(tacDK(B, 0, o.c, m));
    // 至少兩間凍庫（大的空間優先改成凍庫）
    for (const n of rooms
      .filter((n) => n !== o && !n.small && tacK(B, 0, n.c) !== 'cold' && tacK(B, 0, n.c) !== 'dock')
      .sort((a, b) => b.gw * b.gh - a.gw * a.gh)) {
      if (rooms.filter((m) => tacK(B, 0, m.c) === 'cold').length >= 2) break;
      const x = cel(0, n.c);
      x.k = 'cold';
      x.fk = TAC_RK.cold.fk;
    }
    const cs = rooms.filter((n) => n !== o && tacK(B, 0, n.c) === 'cold'),
      ds = rooms.filter((n) => n !== o && tacK(B, 0, n.c) === 'dock');
    const nv = tacRint(3, 6);
    for (let i = 0; i < nv; i++)
      put(0, pk(i < nv - 1 && cs.length ? cs : ds.length ? ds : rooms).c, 1, 0.72 + rng() * 0.2, 0);
    // 逃出來的同事知道誰還在哪一間
    for (const x of B.cells) if (x.vic > 0) x.rep = 1;
    if (T.varN) B.L.varN = T.varN;
    seed(110);
    B.sc.brief =
      '冷凍廠液氨外洩：' +
      tacNm(B, 0, o.c) +
      '液氨管線破裂，氨氣擴散到凍庫與裝卸區，作業員咳嗽、倒地。氨有毒、會造成呼吸道灼傷與凍傷，高濃度時可燃。廠方已說明是液氨：先劃設熱區，救人與止漏的小組要著 A 級防護；凍庫門厚、通道窄，受困者多在凍庫深處。禁用會產生火花的器材，止漏（關主閥、壓縮機停機）後再通風排除，受污染人員除污。';
    return true;
  }
  // 粉塵爆炸：一次爆炸發生在起火點（瓦礫、結構受損），粉塵燃料在廠內持續燃燒；集塵室與機台上的積塵會二次爆炸
  delete B.gasL;
  const dn = T.dust || pk(['麵粉、澱粉', '木屑', '塑膠粉末']);
  B.sc.dust = dn;
  for (const x of B.cells) {
    if (x.ty !== 'room') continue;
    const k = tacK(B, x.f, x.c);
    x.dust = x.f !== B.of ? 0 : k === 'silo' ? 1 : k === 'machine' ? 0.25 : k === 'store' ? 0.2 : 0;
    if (x.h > 0.05) x.dust = 0;
  }
  const o = cel(B.of, B.oc);
  o.dust = 0;
  o.rub = 1;
  // 起火點之外至少要有一間還沒爆的集塵室
  if (!B.cells.some((x) => x !== o && x.f === B.of && x.dust >= 0.9)) {
    const far = rooms
      .filter((n) => n.c !== B.oc && !n.small)
      .sort((a, b) => tacGd(B, b.c, B.oc) - tacGd(B, a.c, B.oc))[0];
    if (far)
      for (let f = 0; f < B.F; f++) {
        const x = cel(f, far.c);
        x.k = 'silo';
        x.fk = TAC_RK.silo.fk;
        if (f === B.of) x.dust = 1;
      }
  }
  const rub = (B.rub || [B.oc]).slice();
  let nv = 0;
  for (const c of rub) {
    if (nv >= 4) break;
    put(B.of, c, 1, 0.55 + rng() * 0.2, 1);
    nv++;
  }
  const oth = rooms.filter((n) => !rub.includes(n.c));
  for (let i = 0, n = tacRint(1, 2); i < n && oth.length; i++) put(B.of, pk(oth).c, 1, 0.7 + rng() * 0.15, 0);
  B.sc.brief =
    '工廠粉塵爆炸：' +
    tacNm(B, B.of, B.oc) +
    '的' +
    dn +
    '粉塵發生爆炸，附近炸成瓦礫並起火，有人被埋、有人燒燙傷。' +
    '集塵室與機台上還有積塵：直線水柱或火勢延燒都會把粉塵揚起，引發威力更大的二次爆炸。先用「侷限火勢」或水霧把粉塵區打濕，再對粉塵區滅火；瓦礫搜救要慢，結構已受損。' +
    (/鋁/.test(dn) ? '鋁粉遇水會產生氫氣，打濕時要大量、持續，不要少量灑水。' : '');
  return true;
}

// 每秒：粉塵區被打濕後積塵降低；火延燒進去或直線水柱打在積塵上會二次爆炸
function tacPlantStep(inc, B, dt) {
  if (!B.sc || B.sc.k !== 'dust') return;
  for (const x of tacDustCells(B))
    if (x.wet && x.dust > 0) {
      x.dust = Math.max(0, x.dust - dt * 0.05);
      if (x.dust < TAC_DUSTK && !x.dWet) {
        x.dWet = 1;
        radio(inc, '安全官', tacNm(B, x.f, x.c) + '積塵已經打濕，可以正常射水。');
      }
    }
  B.dsT = (B.dsT || 0) - dt;
  if (B.dsT > 0) return;
  B.dsT = 1;
  for (const x of tacDustCells(B)) {
    if (x.dust < TAC_DUSTK) continue;
    if (x.h > 0.3 && S.t - B.t0 > 45 && rng() < 0.03 * x.dust * x.h) {
      tacDustBlast(inc, B, x, '火勢延燒進積塵區');
      return;
    }
    // 攻擊組推進到還沒打濕的粉塵區：小組長改下令打濕（侷限火勢），不對積塵直射
    // 攻擊組自動推進到還沒打濕的粉塵區：小組長改用開花水霧打濕，不對積塵直射
    const q = B.sq.find((q) => q.task === 'attack' && tacIn(q) && q.f === x.f && q.c === x.c && q.line && q.pf > 0);
    if (q) {
      x.wet = 1;
      if (!x.dFog) {
        x.dFog = 1;
        radio(inc, q.cs, tacNm(B, x.f, x.c) + '有積塵，改用開花水霧大量打濕，不直射。');
      }
    }
  }
}
function tacDustBlast(inc, B, x, why) {
  const f = x.f,
    near = [x.c].concat(B.L.N[x.c].nb, B.L.N[x.c].wl);
  x.dust = 0;
  x.rub = 1;
  radio(inc, '安全官', tacNm(B, f, x.c) + '發生二次粉塵爆炸（' + why + '）！全員檢查人數（評鑑 -5）！');
  tacEvt(inc, B, 'danger', '二次粉塵爆炸：' + tacNm(B, f, x.c) + '（' + why + '）', 1, [f, x.c]);
  repLose(5, '二次粉塵爆炸', inc);
  B.viol.dust = 1;
  for (const c of near) {
    const y = tacCel(B, f, c);
    if (y.fu > 0) y.h = Math.max(y.h, c === x.c ? 0.75 : 0.35);
    y.s = Math.max(y.s, 0.75);
    if (B.L.N[c].win && f >= B.bf) {
      y.v = 1;
      y.wcr = 1;
    }
    if (y.vic) y.vh -= 0.4;
  }
  for (const q of B.sq)
    if (tacIn(q) && q.f === f && near.includes(q.c) && q.ty !== 'robot' && !q.down) {
      const hm = tacHelmetDmgMult(q);
      q.hp -= (q.c === x.c ? 0.65 : 0.35) * hm;
      if (q.hp < 0.3) tacDown(inc, B, q, '粉塵爆炸');
    }
  B.dmg = Math.max(B.dmg || 0, 0.5);
}

// 拒絕：積塵還沒打濕前不准對粉塵區直線射水
function tacPlantRefuse(B, q, k, f, c) {
  if (!B.sc || B.sc.k !== 'dust' || k !== 'attack' || f === undefined || f < 0) return '';
  const x = tacCel(B, f, c);
  if (x && (x.dust || 0) >= TAC_DUSTK && q.ty !== 'robot')
    return (
      '拒絕：' +
      tacNm(B, f, c) +
      '積塵還沒打濕，直線水柱會揚起粉塵引發二次爆炸（先對該區或隔壁下「侷限火勢」把粉塵打濕）'
    );
  return '';
}

// 戰術 AI：粉塵區靠近火點時，優先派水線去侷限火勢（打濕積塵）
function tacPlantAI(inc, B, free, take) {
  if (!B.sc || B.sc.k !== 'dust') return;
  const fire = (x) => x.h > 0.05 || B.L.N[x.c].nb.some((o) => tacCel(B, x.f, o).h > 0.05);
  const ds = tacDustCells(B).filter(
    (x) =>
      x.dust >= TAC_DUSTK &&
      fire(x) &&
      !B.sq.some((q) => q.task === 'confine' && q.tf === x.f && (q.tc === x.c || B.L.N[q.tc].nb.includes(x.c))),
  );
  for (const x of ds) {
    const r = free.find((q) => (q.ty === 'pump' || q.sk === 'volp') && !q.vol);
    if (!r) return;
    let tc = x.c;
    if (x.h >= 0.55) {
      const o = B.L.N[x.c].nb
        .map((o) => tacCel(B, x.f, o))
        .filter((y) => y.h < 0.55)
        .sort((a, b) => a.h - b.h)[0];
      if (!o) continue;
      tc = o.c;
    }
    if (tacOrder(inc, r, 'confine', x.f, tc, 1)) {
      take(r);
      radio(inc, r.cs, '對' + tacNm(B, x.f, x.c) + '大量射水打濕積塵，防止二次粉塵爆炸。');
    }
  }
}
function tacPlantSafetyAI(inc, B) {
  if (!B.sc || B.sc.k !== 'dust' || B.dsWarn) return;
  B.dsWarn = 1;
  radio(inc, '安全官', '粉塵爆炸現場：禁止對積塵區直接用直線水柱，先打濕；瓦礫區與受損結構旁設安全距離。');
}

function tacPlantHints(inc, B, add) {
  if (!B.sc) return;
  if (B.sc.k === 'dust') {
    const ds = tacDustCells(B).filter((x) => x.dust >= TAC_DUSTK);
    if (ds.length)
      add(
        0,
        '尚有 ' +
          ds.length +
          ' 區積塵未打濕（' +
          [...new Set(ds.map((x) => tacNm(B, x.f, x.c)))].slice(0, 3).join('、') +
          '）：先下「侷限火勢」打濕，不要直接攻擊。',
      );
  }
  if (B.sc.k === 'nh3' && B.leak && B.leak.on)
    add(1, '液氨持續外洩：派 A 級防護的化災組關閉氨機房主閥（止漏），再通風排除。');
}

function tacPlantCiv(inc, B, k) {
  if (!B.sc) return undefined;
  const sc = B.sc.k;
  if (sc === 'nh3') {
    if (k === 'open')
      return ['氨機房那邊管子破了，白煙一直噴出來，味道嗆到眼睛睜不開！', '凍庫裡面還有同事在搬貨，叫不出來。'];
    if (k === 'fire') {
      B.ocKnown = 1;
      return '漏的是' + tacNm(B, B.leak.f, B.leak.c) + '的液氨管線，主閥在機房裡面。';
    }
    if (k === 'gas') return '冷凍系統用的是液氨，好幾噸，壓縮機還在跑。';
    if (k === 'lock') return '凍庫門是厚的保溫門，沒有鎖，但很重要用力拉。';
    if (k === 'layout') return '進去是裝卸區，凍庫一間一間在後面，機房在角落。';
    return undefined;
  }
  if (sc === 'dust') {
    if (k === 'open')
      return [
        '先是一聲悶響，然後整間' + (B.sc.dust || '粉塵') + '都燒起來，屋頂掉下來！',
        '有人被壓在機台旁邊，還有人身上著火跑出來。',
      ];
    if (k === 'fire') {
      B.ocKnown = 1;
      return '是從' + tacNm(B, B.of, B.oc) + '先爆的，那裡是集塵設備。';
    }
    if (k === 'gas') {
      const ds = tacDustCells(B).filter((x) => x.dust >= TAC_DUSTK);
      return ds.length
        ? '裡面還有集塵室跟機台上很多粉，' +
            [...new Set(ds.map((x) => tacNm(B, x.f, x.c)))].slice(0, 2).join('、') +
            '積最多。'
        : '粉塵應該都燒掉或打濕了。';
    }
    return undefined;
  }
  return undefined;
}

const tacPlantDone = (B) =>
  B.sc.k === 'nh3'
    ? '液氨止漏完成、凍庫通風後氨氣濃度正常'
    : B.sc.k === 'dust'
      ? '火勢撲滅、積塵打濕，瓦礫搜救完成'
      : '';

// 繪製：粉塵區顯示積塵程度
function tacPlantPostDraw(g, B, x, r) {
  if (!B.sc || B.sc.k !== 'dust' || !(x.dust > 0)) return;
  g.save();
  g.fillStyle = 'rgba(214,196,150,' + (0.08 + x.dust * 0.22) + ')';
  g.fillRect(r[0], r[1], r[2], r[3]);
  g.fillStyle = x.dust >= TAC_DUSTK ? '#e9c46a' : '#9d9a92';
  g.font = '600 10px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'bottom';
  g.fillText(
    (x.dust >= TAC_DUSTK ? '積塵 ' : x.dWet ? '已打濕 ' : '少量積塵 ') + Math.round(x.dust * 100) + '%',
    r[0] + 4,
    r[1] + r[3] - 3,
  );
  g.restore();
}

registerTacScenario({
  id: 'plant',
  priority: 80,
  init: tacPlantInit,
  step: tacPlantStep,
  refuse: tacPlantRefuse,
  safetyAI: tacPlantSafetyAI,
  ai: tacPlantAI,
  hints: tacPlantHints,
  civ: tacPlantCiv,
  done: tacPlantDone,
  postDraw: tacPlantPostDraw,
});
