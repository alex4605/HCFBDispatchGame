// 戰術指揮：複合式恐怖攻擊（歷史性大型事件，分區指揮）
// 三個分區同時處置：
//  襲擊區：武裝恐怖分子（RTF，警力最多 12 組，第 12 組為海軍陸戰隊特勤隊 ROCMCSSC）
//  爆炸區：汽車炸彈爆炸後的瓦礫、火勢與埋壓傷患
//  毒化區：釋放不明神經性毒劑，民眾倒地抽搐，需 A 級防護止漏、除污、通風
// 陸戰隊特勤隊只會在本案出動；其他孤狼攻擊、高危戒護等 RTF 情境警力上限維持 8 組、戰力上限 NPASOG。
'use strict';

Object.assign(TACK, {
  terror: {
    f: [1, 2],
    lay: 'open',
    k: [3, 4],
    b: 0,
    nofire: 1,
    sc: 'rtf',
    rmode: 'active',
    terror: 1,
    secs: 'terror',
    kinds: ['lobby', 'shop', 'food', 'store', 'office'],
  },
});
TAC_VAR.terror = [
  [/車站|月台/, { kinds: ['lobby', 'lobby', 'shop', 'food', 'store'] }],
  [/百貨|賣場/, { kinds: ['shop', 'shelf', 'food', 'lobby', 'office'] }],
  [/巨蛋|演唱會|場館/, { kinds: ['lobby', 'lobby', 'food', 'shop', 'store'] }],
];

// 不明神經性毒劑：極微量即致命，需 A 級氣密防護；不可燃、會揮發，止漏（覆蓋封裝）後仍需通風排除
const TAC_TERROR_CHEM = {
  n: '不明神經性毒劑（疑似沙林）',
  zone: '毒性液體・揮發氣體',
  ppeN: 'A 級氣密防護衣＋空氣呼吸器',
  lv: 3,
  vap: 1,
  tox: 1.5,
  plug: '已以吸附材覆蓋並封裝毒劑容器，毒劑停止揮發。',
};

// 分區定義（tac-sec.js 呼叫）：襲擊區沿用 TACK.terror（RTF），其餘兩區覆寫情境
function tacTerrorSecDefs(inc) {
  const plain = { rmode: undefined, terror: 0, kinds: ['lobby', 'shop', 'food', 'store'] };
  const isDrill = !!(inc && inc.drillOpfor);
  return [
    { n: isDrill ? '反特攻區（紅軍滲透據點）' : '襲擊區（槍手據點）', sh: isDrill ? '反特攻區' : '襲擊區', T: {} },
    {
      n: isDrill ? '爆裂區（模擬彈著破壞）' : '爆炸區（汽車炸彈）',
      sh: isDrill ? '爆裂區' : '爆炸區',
      T: Object.assign({}, plain, { sc: 'tblast', f: [1, 1], k: [3, 4], nofire: 0, blast: 1, vic: [0, 0] }),
    },
    {
      n: isDrill ? '毒化區（模擬化劑外洩）' : '毒化區（化學毒劑）',
      sh: '毒化區',
      T: Object.assign({}, plain, { sc: 'tchem', f: [1, 1], k: [3, 4], nofire: 1, st: 1 }),
    },
  ];
}

function tacTerrorInit(inc, B, T, put, seed) {
  const sc = T.sc;
  if (sc !== 'tblast' && sc !== 'tchem') return false;
  const N = B.L.N,
    rooms = N.filter((n) => n.ty === 'room' && !n.court),
    pk = (a) => a[Math.floor(rng() * a.length)];
  if (sc === 'tblast') {
    // 汽車炸彈：入口側炸成瓦礫並起火，沒有持續供氣的瓦斯管線
    delete B.gasL;
    const rub = (B.rub || [B.oc]).slice();
    let nv = 0;
    // 火從車子停的那一區燒進來；活著等救的人在旁邊的瓦礫區，那裡一開始只有零星的火
    const src = B.oc;
    for (const c of rub) {
      const x0 = B.cells.find((/** @type {any} */ x) => x.f === B.of && x.c === c);
      if (c === src && rub.length > 1) continue;
      if (x0) x0.h = Math.min(x0.h, 0.1);
      const k = tacRint(1, 2);
      put(B.of, c, k, 0.5 + rng() * 0.2, 1);
      nv += k;
    }
    const oth = rooms.filter((n) => !rub.includes(n.c));
    for (let i = 0, n = tacRint(2, 3); i < n && oth.length; i++) {
      put(B.of, pk(oth).c, 1, 0.62 + rng() * 0.2, i < 1 ? 1 : 0);
      nv++;
    }
    B.sc.brief =
      '複合式恐怖攻擊・爆炸區：汽車炸彈在' +
      tacNm(B, B.of, B.oc) +
      '外引爆，附近 ' +
      rub.length +
      ' 區炸成瓦礫並起火，約 ' +
      nv +
      ' 名傷患遭埋壓或燒燙傷。' +
      '結構已受損，瓦礫搜救要慢；警方防爆小組正在排查是否有第二枚爆裂物，人員集結點不要設在車輛或垃圾桶旁。';
    return true;
  }
  // 毒化區：在人潮最多的大廳附近釋放毒劑容器
  const lob = rooms.filter((n) => tacK(B, 0, n.c) === 'lobby'),
    o = pk(lob.length ? lob : rooms);
  B.oc = o.c;
  B.of = 0;
  B.chem = Object.assign({}, TAC_TERROR_CHEM);
  B.chemK = 0;
  B.leak = { f: 0, c: o.c, on: 1 };
  const near = rooms.slice().sort((a, b) => tacGd(B, a.c, o.c) - tacGd(B, b.c, o.c));
  const nv = tacRint(4, 6);
  for (let i = 0; i < nv; i++) put(0, near[Math.min(near.length - 1, Math.floor(i / 2))].c, 1, 0.62 + rng() * 0.22, 1);
  seed(70);
  B.sc.brief =
    '複合式恐怖攻擊・毒化區：' +
    tacNm(B, 0, o.c) +
    '有人打破容器釋放不明液體，民眾流淚、瞳孔縮小、抽搐倒地，研判為神經性毒劑（疑似沙林）。' +
    '先「化物辨識」劃設熱區，進入救人與止漏的小組一律著 A 級防護；上風處開設除污站，所有傷患與人員離開熱區都要除污，止漏（覆蓋封裝）後通風排除。';
  return true;
}

function tacTerrorHints(inc, B, add) {
  if (!B.sc) return;
  if (B.sc.k === 'tchem' && B.leak && B.leak.on)
    add(1, '毒劑持續揮發：派 A 級防護的化災組到 ' + tacNm(B, 0, B.leak.c) + ' 覆蓋封裝毒劑容器（止漏），再通風排除。');
  if (B.sc.k === 'tblast' && B.cells.some((x) => x.rub && x.vic))
    add(1, '瓦礫下仍有埋壓傷患：先控制火勢，再派救助組搜救、破壞救援。');
}

function tacTerrorCiv(inc, B, k) {
  if (!B.sc) return undefined;
  const sc = B.sc.k;
  if (sc === 'tblast') {
    if (k === 'open') return ['停在門口那台車突然爆炸，整片玻璃跟招牌都炸下來！', '有人被壓在下面，還有人身上著火。'];
    if (k === 'fire') {
      B.ocKnown = 1;
      return '是' + tacNm(B, B.of, B.oc) + '外面那台車爆的，火一直燒進來。';
    }
    if (k === 'gas') return '沒有聞到瓦斯味，是汽油跟燒焦的味道。';
    return undefined;
  }
  if (sc === 'tchem') {
    if (k === 'open')
      return [
        '有人在' + tacNm(B, 0, B.leak.c) + '摔破一個瓶子，大家就開始流眼淚、喘不過氣！',
        '好多人倒在地上抽搐，口吐白沫。',
      ];
    if (k === 'fire') {
      B.ocKnown = 1;
      return '沒有起火，是那個瓶子流出來的液體，在' + tacNm(B, 0, B.leak.c) + '地上。';
    }
    if (k === 'gas') return '有一點像大蒜的怪味，聞到眼睛就看不清楚、一直流鼻水。';
    return undefined;
  }
  return undefined;
}

const tacTerrorDone = (B) =>
  B.sc.k === 'tblast'
    ? '爆炸區火勢撲滅、瓦礫搜救完成，傷患全數後送'
    : B.sc.k === 'tchem'
      ? '毒劑已覆蓋封裝、區域通風除污完成，傷患全數除污後送'
      : '';

registerTacScenario({
  id: 'terror',
  priority: 82,
  init: tacTerrorInit,
  hints: tacTerrorHints,
  civ: tacTerrorCiv,
  done: tacTerrorDone,
});
