// 港都市政府警察局（局本部）：119 轉報 110 的對口。協作默契、聯合演練、警消合辦的課堂課程都在這裡
// 警車位置由 110 掌握，本局只收得到「已受理」與「已到場」兩種回報，所以面板不顯示警力在哪
'use strict';

// 選取用的保留負數 id（-7～-10 見 school.js 與 hq.js）
const POL_HQ_ID = -11;
const polHq = () => LMK.find((m) => m.k === 'polhq') || null;

/** 警消合辦的課堂課程 */
const POL_CERTS = CERTS.filter((c) => c.pol);

/** 警察局聯絡官的話：依默契高低換口氣，每天換一句 */
const POL_SAY = [
  // 彼此生疏
  [
    '局長您好，敝姓林，以後轉報的窗口是我。麻煩地址、案類、需要幾名警力一次講清楚，我們比較好派。',
    '上禮拜有一件，貴局說的「路口」跟我們系統上的路口差了兩百公尺……以後先對一下地標好嗎？',
    '公文我收到了。流程上的事，建議先辦一次聯合演練，紙上講不太清楚。',
  ],
  // 還在磨合
  [
    '最近比較順了，不過有時候還是要回撥確認現場有沒有人持械，這點先講會快很多。',
    '同仁反映消防的無線電代號聽不太懂，我這邊做了一張對照表，也給您一份。',
    '封鎖線要拉多大，兩邊的想法還是不太一樣。找一天一起走一次現場吧。',
  ],
  // 配合順暢
  [
    '局長好！你們派遣員報案越來越清楚，我們值班的都說輕鬆很多。',
    '昨天那件交管，員警說消防車一到位置就空出來了，配合得不錯。',
    '有需要戒護的就直接轉，不用客氣。精神急症那種，我們也想早點到。',
  ],
  // 默契十足
  [
    '局長來啦，坐。現在你們一報案類，我這邊就知道要派什麼人了。',
    '我們值班台把貴局的電話設成第一個快速鍵，這種待遇連我們局長室都沒有。',
    '新進員警報到，我都先讓他們聽一段你們的轉報錄音，說這叫標準答案。',
  ],
];

/** 轉報給 110、還沒結案的案件（國道案件歸國道警察，訓練不算） */
const polHqCases = () =>
  S.inc.filter((i) => !i.train && i.pol !== POL_ST.none && !(KIND[i.k] && KIND[i.k].z === 'hiway'));

function polHqSay(cases) {
  const going = cases.filter((i) => i.pol === POL_ST.going).length;
  if (going) return '你們轉來的 ' + going + ' 件都受理了，警力已經派出去。到場我會馬上回報，位置就交給我們掌握。';
  const v = syncVal('pol');
  return POL_SAY[v >= 75 ? 3 : v >= 55 ? 2 : v >= 40 ? 1 : 0][S.day % 3];
}

function polHqHTML() {
  const cases = polHqCases();
  let h =
    '<div class="dh"><b>👮 港都市政府警察局（局本部）</b></div>' +
    portraitHqBannerHTML('pol_liaison', esc(polHqSay(cases)), '119 轉報 110 的窗口：勤務指揮中心', { sz: 62 });

  h += '<div class="shopg">協作默契</div><div class="sec-box"><div class="kv">' + syncAgRow('pol') + '</div></div>';
  h +=
    '<div class="sub">靠聯合出勤與聯合演練累積，久沒合作會慢慢生疏。默契越高，轉報後不用再來回確認，警方到場越快。</div>';

  h += '<div class="shopg">轉報中的案件</div>';
  if (!cases.length) h += '<div class="sub">目前沒有轉報給 110 的案件。</div>';
  for (const i of cases) {
    const here = i.pol === POL_ST.here;
    h +=
      '<div class="row" style="padding:3px 0"><span>' +
      esc(i.nm || KIND[i.k].n) +
      ' <span class="sub">' +
      esc(i.addr || '') +
      '</span></span><span style="white-space:nowrap"><b style="color:' +
      (here ? 'var(--grn)' : 'var(--amb)') +
      '">' +
      (here ? '已到場' : '已受理') +
      '</b> <button class="trfold" data-sel="' +
      i.id +
      '">看案件</button></span></div>';
  }
  h += '<div class="sub">警車位置由 110 掌握，本局只收得到受理與到場回報。</div>';

  h +=
    '<div class="shopg">警消合辦課程（課堂）</div><div class="sub" style="margin-bottom:4px">一天的課堂概論，由雙方講師一起上，一般隊員都能報名。開辦後依目標比例每日送訓，名額與消防學校合計。</div><div class="crt-cell">' +
    POL_CERTS.map(certNodeHTML).join('') +
    '</div>';
  const sel = POL_CERTS.find((c) => c.id === CERT_SEL);
  h += sel ? certDetailHTML(sel) : '<div class="sub">點選課程看內容、開辦與送訓目標。</div>';

  h +=
    '<div class="shopg">聯合演練（實兵）</div><div class="sub">高危情境與精神急症的實兵演訓由局長親自指揮，在楠林的警察局訓練中心進行，和課堂課程分開。</div>' +
    '<button data-gopoltc="1" style="margin-top:4px">🛡️ 前往警察局訓練中心</button>';
  return h;
}

/** 放大後的局本部俯視圖：整棟畫在園區座標（左上角為原點，一格＝1），每格只露出自己的範圍 */
function polHqDraw(m, i, j, px, py, c) {
  const g = ctx,
    W = m.w,
    H = m.h;
  const R = (x, y, w, h, col) => {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  };
  g.save();
  g.beginPath();
  g.rect(px, py, c + 0.6, c + 0.6);
  g.clip();
  g.translate(px - i * c, py - j * c);
  g.scale(c, c);
  R(0, 0, W + 0.1, H + 0.1, '#3b3d40');
  // 前庭鋪面與綠帶
  R(0.06, H - 0.72, W - 0.12, 0.66, '#55524a');
  R(0.06, H - 0.14, W * 0.36, 0.08, '#35522f');
  R(W * 0.6, H - 0.14, W * 0.36, 0.08, '#35522f');
  // 主樓陰影、裙樓與塔樓
  R(0.16, 0.18, W - 0.24, H - 0.86, 'rgba(0,0,0,.35)');
  R(0.1, 0.1, W - 0.2, H - 0.86, '#5b6675');
  R(0.1, 0.1, W - 0.2, 0.05, '#8391a3');
  R(W * 0.3, 0.16, W * 0.4, H - 0.98, '#2f4a78');
  R(W * 0.3, 0.16, W * 0.4, 0.06, '#4a6aa3');
  // 屋頂：女兒牆、空調主機、採光罩
  g.strokeStyle = 'rgba(226,232,240,.35)';
  g.lineWidth = 0.018;
  g.strokeRect(0.13, 0.13, W - 0.26, H - 0.92);
  for (let q = 0; q < 3; q++) {
    R(0.2, 0.26 + q * 0.24, 0.16, 0.14, '#8a929c');
    R(0.23, 0.29 + q * 0.24, 0.1, 0.08, '#4b5563');
  }
  R(W - 0.42, 0.28, 0.24, 0.5, 'rgba(150,200,235,.45)');
  for (let q = 1; q < 4; q++) R(W - 0.42, 0.28 + q * 0.125, 0.24, 0.012, 'rgba(30,41,59,.6)');
  // 塔樓屋頂：警徽與通訊天線
  const cx = W / 2,
    cy = 0.16 + (H - 0.98) / 2;
  g.fillStyle = '#e8c65a';
  g.beginPath();
  g.moveTo(cx, cy - 0.2);
  g.quadraticCurveTo(cx + 0.1, cy - 0.13, cx + 0.18, cy - 0.14);
  g.quadraticCurveTo(cx + 0.19, cy + 0.1, cx, cy + 0.21);
  g.quadraticCurveTo(cx - 0.19, cy + 0.1, cx - 0.18, cy - 0.14);
  g.quadraticCurveTo(cx - 0.1, cy - 0.13, cx, cy - 0.2);
  g.fill();
  g.fillStyle = '#1e3a6e';
  g.beginPath();
  g.arc(cx, cy, 0.115, 0, TAU);
  g.fill();
  g.fillStyle = '#f8fafc';
  // 字級小於 1 時瀏覽器排版會跑掉，文字改用實際像素畫
  g.save();
  g.scale(1 / c, 1 / c);
  g.font = '700 ' + c * 0.14 + 'px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('警', cx * c, (cy + 0.008) * c);
  g.restore();
  g.strokeStyle = '#d6dbe2';
  g.lineWidth = 0.02;
  g.beginPath();
  g.moveTo(cx + 0.24, 0.24);
  g.lineTo(cx + 0.36, 0.36);
  g.moveTo(cx + 0.36, 0.24);
  g.lineTo(cx + 0.24, 0.36);
  g.stroke();
  R(cx + 0.285, 0.285, 0.03, 0.03, '#ef4444');
  // 大門雨庇、台階、旗桿
  R(cx - 0.22, H - 0.78, 0.44, 0.13, '#cbd5e1');
  R(cx - 0.22, H - 0.78, 0.44, 0.03, '#1d4ed8');
  for (let q = 0; q < 3; q++) R(cx - 0.18, H - 0.62 + q * 0.045, 0.36, 0.018, 'rgba(226,232,240,.4)');
  for (let q = -1; q < 2; q++) {
    R(cx + q * 0.13 - 0.008, H - 0.4, 0.016, 0.14, '#e5e7eb');
    R(cx + q * 0.13 + 0.008, H - 0.4, 0.075, 0.05, ['#1d4ed8', '#c8332c', '#5eead4'][q + 1]);
  }
  // 門口崗哨與洽公車位（民車）
  R(cx + 0.34, H - 0.24, 0.1, 0.1, '#e2e8f0');
  R(cx + 0.36, H - 0.22, 0.06, 0.06, '#334155');
  g.strokeStyle = 'rgba(240,240,232,.5)';
  g.lineWidth = 0.012;
  for (let q = 0; q < 4; q++) g.strokeRect(0.12 + q * 0.15, H - 0.58, 0.15, 0.28);
  R(0.155, H - 0.55, 0.08, 0.2, '#9ca3af');
  R(0.455, H - 0.54, 0.08, 0.2, '#7c5a4a');
  g.restore();
}
