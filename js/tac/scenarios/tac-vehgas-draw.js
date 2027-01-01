// 車輛與氣體場景：民眾與車輛的繪製
'use strict';

// 現場民眾的說法（非火災情境）
function tacVehGasCiv(inc, B, k) {
  // 只回答本模組負責的情境；其他情境（航空器、列車、群眾事故…）交給各自模組，避免答非所問（例如航空器事故回答泳池加氯機外洩）
  if (!B.sc || !['car', 'truck', 'tanker', 'gas', 'co', 'pit', 'pool'].includes(B.sc.k)) return undefined;
  const sc = B.sc.k,
    vr = B.cells.filter((x) => x.vic > 0),
    nm = (x) => tacNm(B, x.f, x.c);
  if (k === 'open')
    return sc === 'car'
      ? ['是' + tacNm(B, 0, B.oc) + '先燒起來的，人都離開了。', '旁邊還停了一排車，騎樓裡面是店面。']
      : sc === 'truck'
        ? [
            '我是駕駛，' +
              (B.oc === B.L.N.find((n) => n.kind === 'cab').c ? '車頭先冒煙' : '後面貨斗先冒煙') +
              '，我就停在外側車道跑下來了。',
            '後面載的是' + B.sc.cargo + '，大概十幾噸。',
          ]
        : sc === 'tanker'
          ? [
              B.chem.fuel ? '油罐車翻在路口，汽油一直流出來！' : '槽車翻倒，一直冒白煙，味道很刺鼻！',
              '司機還卡在駕駛座裡面，叫他有回應。',
            ]
          : sc === 'gas'
            ? [
                tacNm(B, B.leak.f, B.leak.c) + '那戶味道最重，門鎖著，裡面好像沒人。',
                '我們都沒有開燈、沒按電鈴，大家先下樓了。',
              ]
            : sc === 'co'
              ? ['洗完澡就開始頭暈想吐，熱水器在' + tacNm(B, B.leak.f, B.leak.c) + '旁邊。', '家裡還有人叫不醒！']
              : sc === 'pit'
                ? [
                    '工人下去' + (B.vtot > 1 ? '，第二個下去救的也倒了' : '就沒上來了') + '，叫都沒有回應。',
                    '下面有一股臭雞蛋味，我們沒人敢再下去。',
                  ]
                : ['機房的加氯機好像漏了，泳池那邊很多人在咳嗽。', '有人倒在池邊，更衣室那邊也有人。'];
  if (k === 'who') {
    for (const x of vr) if (rng() < 0.8) x.rep = 1;
    const r = vr.filter((x) => x.rep);
    return r.length
      ? '還有人在' + [...new Set(r.map(nm))].join('、') + '！'
      : sc === 'gas'
        ? '這層的人應該都下來了，那戶沒人在。'
        : '人應該都出來了。';
  }
  if (k === 'fire') {
    B.ocKnown = 1;
    return sc === 'car' || sc === 'truck'
      ? '是從' + tacNm(B, 0, B.oc) + '燒起來的。'
      : sc === 'pit'
        ? '他們是從那個人孔下去的。'
        : (sc === 'gas' ? '味道是從' : sc === 'co' ? '熱水器在' : '漏的是') +
          tacNm(B, B.leak.f, B.leak.c) +
          (sc === 'gas'
            ? '那戶傳出來的。'
            : sc === 'co'
              ? '。'
              : sc === 'tanker'
                ? '，閥件跟破口一直在漏。'
                : '的加氯設備。');
  }
  if (k === 'gas')
    return sc === 'car'
      ? tacCel(B, 0, B.oc).li
        ? '那台是電動車，電池在底盤。'
        : '是汽油車，油箱在後面。'
      : sc === 'truck'
        ? '油箱在車頭下面兩側，大概還有半桶。'
        : sc === 'tanker'
          ? B.chem.fuel
            ? '載的是汽油，滿載。'
            : '槽車上面有菱形的危險標示，我看不懂。'
          : sc === 'gas'
            ? B.chem.lpg || /桶裝/.test(B.chem.n)
              ? '他家用桶裝瓦斯，放在廚房。'
              : '這棟是天然氣，瓦斯表在門外。'
            : sc === 'pool'
              ? '機房裡面有氯錠跟加氯機，還有鹽酸桶。'
              : '沒有，就是那個味道。';
  if (k === 'lock')
    return sc === 'gas'
      ? '那戶鎖著，房東有鑰匙但還沒到。'
      : B.out
        ? '沒有門，直接過去就可以。'
        : '大門沒鎖，可以直接進去。';
  if (k === 'layout')
    return sc === 'pit'
      ? '人孔下面是污水管，往兩邊大概各二三十公尺。'
      : B.out
        ? '這段路兩邊都可以進來。'
        : '這棟' + (B.F - B.bf) + '層，樓梯在旁邊。';
  return '';
}
// 結案時的現場回報（sc1 預設回報）
const tacVehGasDone = (B) =>
  B.sc.k === 'pit'
    ? '受困人員都已救出，侷限空間作業結束'
    : B.sc.k === 'car' || B.sc.k === 'truck'
      ? '車輛火勢撲滅、殘火處理完成'
      : B.chem && B.chem.fuel
        ? '止漏完成、油池已處理'
        : '氣源已關斷、現場通風後氣體偵測正常';
// 俯視車輛（長方形）：中心 x,y、車長 len、車寬 wid；vert 車頭朝下（停車格）；moto 機車
function tacCarDraw(g, x, y, len, wid, col, vert, dark, moto) {
  g.save();
  g.translate(x, y);
  if (vert) g.rotate(Math.PI / 2);
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fillRect(-len / 2 + 1.5, -wid / 2 + 1.5, len, wid);
  g.fillStyle = dark ? '#1e1c19' : col;
  g.fillRect(-len / 2, -wid / 2, len, wid);
  if (!dark) {
    if (moto) {
      g.fillStyle = '#2a2a2a';
      g.fillRect(-len / 2, -wid * 0.2, len * 0.14, wid * 0.4);
      g.fillRect(len / 2 - len * 0.14, -wid * 0.2, len * 0.14, wid * 0.4);
    } else {
      g.fillStyle = 'rgba(20,24,30,.65)';
      g.fillRect(len * 0.14, -wid * 0.38, len * 0.13, wid * 0.76);
      g.fillRect(-len * 0.36, -wid * 0.36, len * 0.09, wid * 0.72);
      g.fillStyle = 'rgba(255,255,255,.1)';
      g.fillRect(-len * 0.24, -wid * 0.4, len * 0.36, wid * 0.8);
    }
  }
  g.restore();
}
// 一格內的一排汽車：格子寬就橫停（沿車道），格子高就直停（停車格）
function tacCarRow(g, r, dark, rnd) {
  const VS = TAC.vs || 8,
    vert = r[3] > r[2] * 1.15,
    L2 = vert ? r[3] : r[2],
    W2 = vert ? r[2] : r[3],
    wid = Math.min(W2 * 0.8, 1.8 * VS),
    len = Math.min(L2 * 0.92, 4.5 * VS),
    n2 = Math.max(1, Math.floor(L2 / (len * 1.25)));
  for (let i = 0; i < n2; i++) {
    const c = ['#6a7a8a', '#8a6a5a', '#5a5a5a', '#7a7a6a', '#3a4a6a'][Math.floor(rnd() * 5)],
      o = ((i + 0.5) * L2) / n2;
    tacCarDraw(g, vert ? r[0] + r[2] / 2 : r[0] + o, vert ? r[1] + o : r[1] + r[3] / 2, len, wid, c, vert, dark);
  }
}
// 長車（貨車車頭、貨斗、遊覽車、槽車）：依比例尺畫，貼齊同一輛車的另一節（vid）
function tacLongVeh(g, B, n, r, realL, col, dark, draw) {
  const VS = TAC.vs || 8,
    len = Math.min(r[2] - 4, realL * VS),
    wid = Math.min(r[3] * 0.85, 2.5 * VS),
    pt = n.vid ? B.L.N.find((m) => m !== n && m.vid === n.vid) : null;
  const x0 = pt ? (pt.gx > n.gx ? r[0] + r[2] - len : r[0]) : r[0] + (r[2] - len) / 2,
    y0 = r[1] + (r[3] - wid) / 2;
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fillRect(x0 + 2, y0 + 2, len, wid);
  g.fillStyle = dark ? '#1e1c19' : col;
  g.fillRect(x0, y0, len, wid);
  if (!dark && draw) draw(x0, y0, len, wid, pt && pt.gx > n.gx);
}
// 繪製：場區的車輛、騎樓店面、人孔、地下管道、邊坡
function tacVehGasDraw(g, G, B, n, x, r, k, dark, rnd) {
  const col = (c) => (dark ? '#1e1c19' : c);
  // 已經移走的事故車：只留位置框
  if (tacRdGone(B, n.c)) {
    g.strokeStyle = 'rgba(236,234,227,.25)';
    g.lineWidth = 1;
    g.setLineDash([4, 4]);
    g.strokeRect(r[0] + 5, r[1] + 5, r[2] - 10, r[3] - 10);
    g.setLineDash([]);
    g.fillStyle = 'rgba(236,234,227,.5)';
    g.font = '10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('已移走', r[0] + r[2] / 2, r[1] + r[3] / 2);
    return;
  }
  if (k === 'car') tacCarRow(g, r, dark, rnd);
  else if (k === 'scoot') {
    const VS = TAC.vs || 8,
      wid = Math.min(r[2] * 0.12, 0.8 * VS),
      len = Math.min(r[3] * 0.85, 2 * VS),
      n2 = Math.max(2, Math.floor((r[2] - 6) / (wid * 1.6)));
    for (let i = 0; i < n2; i++)
      tacCarDraw(
        g,
        r[0] + 3 + wid + (i * (r[2] - 6 - wid * 2)) / Math.max(1, n2 - 1),
        r[1] + r[3] / 2,
        len,
        wid,
        ['#8a8a8a', '#6a7a9a', '#9a6a5a', '#4a4a4a'][i % 4],
        1,
        dark,
        1,
      );
  } else if (k === 'shopf') {
    g.fillStyle = col('#3a3630');
    g.fillRect(r[0] + 3, r[1] + 3, r[2] - 6, r[3] - 6);
    g.strokeStyle = dark ? '#2a221c' : '#8a857a';
    g.lineWidth = 2;
    g.strokeRect(r[0] + 3, r[1] + 3, r[2] - 6, r[3] - 6);
    g.strokeStyle = 'rgba(200,200,190,.25)';
    g.lineWidth = 1;
    for (let yy = r[1] + 8; yy < r[1] + r[3] - 4; yy += 4) {
      g.beginPath();
      g.moveTo(r[0] + 6, yy);
      g.lineTo(r[0] + r[2] - 6, yy);
      g.stroke();
    }
  } else if (k === 'cab')
    tacLongVeh(g, B, n, r, 2.6, '#3a5a8a', dark, (x, y, l, w, toR) => {
      g.fillStyle = 'rgba(20,24,30,.7)';
      g.fillRect(toR ? x + 2 : x + l - l * 0.22, y + w * 0.1, l * 0.2, w * 0.8);
    });
  else if (k === 'cargo')
    tacLongVeh(g, B, n, r, 10, '#7a7468', dark, (x, y, l, w) => {
      g.strokeStyle = 'rgba(30,28,25,.5)';
      g.lineWidth = 1;
      for (let i = 1; i < 8; i++) {
        g.beginPath();
        g.moveTo(x + (l * i) / 8, y);
        g.lineTo(x + (l * i) / 8, y + w);
        g.stroke();
      }
    });
  else if (k === 'tankr') {
    tacLongVeh(g, B, n, r, 10, '#b8b4aa', dark, (x, y, l, w) => {
      g.fillStyle = '#8a8680';
      g.fillRect(x, y + w * 0.42, l, w * 0.16);
      g.save();
      g.translate(x + l / 2, y + w / 2);
      g.rotate(Math.PI / 4);
      g.fillStyle = '#e9a13b';
      g.fillRect(-w * 0.18, -w * 0.18, w * 0.36, w * 0.36);
      g.restore();
    });

    g.fillStyle = 'rgba(236,234,227,.6)';
    g.font = '10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    g.fillText('翻覆', r[0] + r[2] / 2, r[1] + r[3] - 2);
  } else if (k === 'verge') {
    g.fillStyle = dark ? '#161412' : '#2e3a24';
    g.fillRect(r[0], r[1], r[2], r[3]);
    g.strokeStyle = 'rgba(200,200,190,.5)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(r[0], r[1] + 2);
    g.lineTo(r[0] + r[2], r[1] + 2);
    g.stroke();
  } else if (k === 'site') {
    for (let i = 0; i < 3; i++) {
      g.fillStyle = col(['#c8a03a', '#5a5650', '#8a6a3a'][i]);
      g.fillRect(r[0] + r[2] * (0.15 + i * 0.27), r[1] + r[3] * (0.3 + 0.2 * rnd()), r[2] * 0.16, r[3] * 0.25);
    }
    g.strokeStyle = 'rgba(233,161,59,.55)';
    g.setLineDash([5, 4]);
    g.lineWidth = 1.5;
    g.strokeRect(r[0] + 3, r[1] + 3, r[2] - 6, r[3] - 6);
    g.setLineDash([]);
  } else if (k === 'hole') {
    const cx = r[0] + r[2] / 2,
      cy = r[1] + r[3] / 2,
      rr = Math.min(r[2], r[3]) * 0.3;
    g.fillStyle = '#0a0a09';
    g.beginPath();
    g.arc(cx, cy, rr, 0, TAU);
    g.fill();
    g.strokeStyle = '#8a857a';
    g.lineWidth = 3;
    g.stroke();
    g.strokeStyle = '#c8a03a';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(cx - rr * 1.3, cy + rr * 1.4);
    g.lineTo(cx, cy - rr * 1.5);
    g.lineTo(cx + rr * 1.3, cy + rr * 1.4);
    g.stroke();
    g.fillStyle = 'rgba(236,234,227,.7)';
    g.font = '600 10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    g.fillText(B.ppv ? '人孔（送風中）' : '人孔', cx, r[1] + r[3] - 2);
  } else if (k === 'bay') {
    if (tacStreet(B)) return; // 街道現場的停車格已畫在路面上
    g.strokeStyle = 'rgba(233,231,224,.35)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(r[0] + 2, r[1] + 3);
    g.lineTo(r[0] + 2, r[1] + r[3] - 3);
    g.moveTo(r[0] + r[2] - 2, r[1] + 3);
    g.lineTo(r[0] + r[2] - 2, r[1] + r[3] - 3);
    g.stroke();
  } else if (k === 'basin') {
    g.fillStyle = '#14130f';
    g.fillRect(r[0], r[1], r[2], r[3]);
    g.fillStyle = 'rgba(70,80,50,.7)';
    g.fillRect(r[0] + 6, r[1] + r[3] * 0.35, r[2] - 12, r[3] * 0.58);
    g.strokeStyle = 'rgba(160,170,120,.3)';
    g.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(r[0] + 10, r[1] + r[3] * (0.5 + i * 0.12));
      g.lineTo(r[0] + r[2] - 10, r[1] + r[3] * (0.5 + i * 0.12));
      g.stroke();
    }
    g.strokeStyle = 'rgba(125,179,232,.35)';
    g.lineWidth = 2;
    g.setLineDash([8, 5]);
    g.strokeRect(r[0] + 4, r[1] + 4, r[2] - 8, r[3] - 8);
    g.setLineDash([]);
    g.fillStyle = 'rgba(236,234,227,.45)';
    g.font = '10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('污水池（只能經人孔進出）', r[0] + r[2] / 2, r[1] + r[3] * 0.2);
  } else if (k === 'pipe') {
    g.fillStyle = '#14130f';
    g.fillRect(r[0], r[1], r[2], r[3]);
    g.strokeStyle = 'rgba(125,179,232,.35)';
    g.lineWidth = 2;
    g.setLineDash([8, 5]);
    g.strokeRect(r[0] + 4, r[1] + 4, r[2] - 8, r[3] - 8);
    g.setLineDash([]);
    g.fillStyle = 'rgba(60,80,70,.5)';
    g.fillRect(r[0] + 6, r[1] + r[3] * 0.62, r[2] - 12, r[3] * 0.3);
    g.fillStyle = 'rgba(236,234,227,.45)';
    g.font = '10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('地下（只能經人孔進出）', r[0] + r[2] / 2, r[1] + r[3] * 0.28);
  }
  // 受鄰近火勢烤灼：焦黑漸層；變形後加註
  if ((x.hd || 0) > 0.12 && x.h < 0.3 && TAC_VEHK.has(k)) {
    g.fillStyle = 'rgba(40,22,10,' + Math.min(0.55, x.hd * 0.9).toFixed(2) + ')';
    g.fillRect(r[0] + 2, r[1] + 2, r[2] - 4, r[3] - 4);
    if (x.dfm) {
      g.fillStyle = 'rgba(255,170,90,.85)';
      g.font = '600 10px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.fillText('受熱變形', r[0] + r[2] / 2, r[1] + 3);
    }
  }
}

registerTacScenario({
  id: 'vehgas',
  priority: 10,
  lay: tacVehGasLay,
  init: tacVehGasInit,
  step: tacVehGasStep,
  canFallback: tacVehGasCan,
  refuse: tacVehGasRefuse,
  safetyAI: tacVehGasSafetyAI,
  ai: tacVehGasAI,
  civ: tacVehGasCiv,
  done: tacVehGasDone,
  draw: tacVehGasDraw,
});
