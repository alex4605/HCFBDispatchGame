// 消防學校、警訓中心與山域訓練場的面板
'use strict';
/** 訓練中心分頁：cert 證照科技樹（教室）、depot 保養廠、lv 指揮官訓練關卡 */
let TC_TAB = 'cert';

/** 開啟訓練中心（可指定選取的證照節點與分頁） */
function tcOpen(certSel, tab) {
  sel = SCHOOL_ID;
  selU = null;
  TC_TAB = tab === 'lv' || tab === 'depot' ? tab : 'cert';
  if (certSel) certClick(certSel);
  if (SCHOOL) center({ x: SCHOOL.p[0], y: SCHOOL.p[1] });
  dirty();
  ui();
}

function schoolHTML() {
  const tabs = schoolTabsHTML();
  // 和局本部各科同一種排法：俯視圖 → 負責人 → 內容
  return tabs + tcViewHTML() + (TC_TAB === 'depot' ? tcDepotHTML() : TC_TAB === 'cert' ? tcCertHTML() : schoolLvHTML());
}

/** 證照科技樹分頁：總教官說明目前送訓狀況，下面是科技樹 */
const tcCertHTML = () => hqSubHeadHTML('tc_instr') + hqTrainHTML();

/** 訓練中心分頁按鈕 */
const schoolTabsHTML = () =>
  '<div class="dh"><b>🎓 訓練中心（楠林消防學校）</b><span class="mono" style="color:var(--amb)">經費 ' +
  fmtMoney(S.money) +
  '</span></div>' +
  '<div class="hqtabs" style="grid-template-columns:1fr 1fr 1fr">' +
  '<button data-tctab="cert"' +
  (TC_TAB === 'cert' ? ' class="on"' : '') +
  '>證照科技樹・特考</button><button data-tctab="depot"' +
  (TC_TAB === 'depot' ? ' class="on"' : '') +
  '>保養廠</button><button data-tctab="lv"' +
  (TC_TAB === 'lv' ? ' class="on"' : '') +
  '>指揮官訓練關卡</button></div>';

/** 總教官的寒暄：依訓練進度換台詞（同一天固定一句，不用亂數） */
function tcInstrLine() {
  const nb = TRAIN.pass.slice(0, 3).filter(Boolean).length,
    adv = TRAIN.pass.slice(3).filter(Boolean).length,
    d = (S && S.day) || 1;
  if (TRAIN.inc) return ['學員都在看局長怎麼指揮，慢慢來，安全第一！', '演練進行中，有狀況我這邊隨時喊停。'][d % 2];
  if (!nb)
    return [
      '局長您要來這邊訓練嗎？難得您親自來，先從基礎滅火與初期搜救走一遍吧！',
      '局長好！要不要跟學員一起著裝？第一堂是基礎滅火與初期搜救，很快就上手。',
    ][d % 2];
  if (nb < 3)
    return [
      '局長又來啦！上次表現不錯，下一堂「' + trainTitle(TRAIN_LV[nb]) + '」準備好了。',
      '局長辛苦了，喝口水再上場。接著練「' + trainTitle(TRAIN_LV[nb]) + '」。',
    ][d % 2];
  if (adv < TRAIN_N - 3)
    return [
      '局長已經拿到現場指揮權了！後面的專精課程挑一門有興趣的練練看？',
      '局長好！今天場地都空著，化災、急流、局限空間……您想練哪一個？',
      '局長，田埔山域場那邊也準備好了，要不要移地訓練？',
    ][d % 3];
  return ['局長全部課程都通過了！有空回來帶帶學弟妹吧。', '局長好，訓練塔剛重新漆過，隨時歡迎回來複訓！'][d % 2];
}

function schoolLvHTML() {
  const advDone = TRAIN.pass.slice(3).filter(Boolean).length;
  let h = portraitHqBannerHTML(
    'tc_instr',
    esc(tcInstrLine()),
    '訓練成績不影響評鑑與經費。訓練期間不會進新案件；時間照常走，已受理的案件與公務會繼續進行。',
    {
      sz: 62,
    },
  );
  h += foldTip(
    'school',
    '先走完基礎三堂取得現場指揮權，之後分支出專項技術、大型演習與田埔山域移地課程，可依興趣任選。',
    '基礎：滅火搜救、安全指揮與 RIT、高層建築火警。<br>專精分支：化災機器人、SWR 急流、高危 RTF、CIT 精神急症、車禍破壞與斷電、局限空間深坑缺氧、歷史性案件雙分區建築倒塌。<br>田埔山域分支：大量傷病患檢傷與後送、山林建物防護（WUI）。',
  );
  h += '<div class="hd mt">基礎認證路線</div><div class="trpath">';
  for (let i = 0; i < 3; i++) h += trainCard(i);
  h += '</div><div class="trfork-h">' + (tacUnlocked() ? '▼ 分支課程已開放' : '🔒 完成基礎路線後分支開放') + '</div>';
  h += '<div class="trbranch"><div class="hd">專項戰術與大型演習</div>';
  for (let i = 3; i < 10; i++) h += trainCard(i);
  h += '</div><div class="trbranch mtn"><div class="hd">⛰️ 田埔山域移地課程</div>';
  for (let i = 10; i < TRAIN_N; i++) h += trainCard(i);
  h += '</div>';
  if (MTN_TC) h += '<button data-gomtn="1" style="margin-top:6px">⛰️ 定位至田埔山域訓練場</button>';
  h += tacUnlocked()
    ? '<div class="note" style="background:#24463a;color:#d9f3e8">✅ 已取得現場指揮權：各案件均可進入「⚔ 戰術指揮」。</div>'
    : '<div class="sub" style="margin-top:6px">基礎認證進度：' +
      TRAIN.pass.slice(0, 3).filter(Boolean).length +
      ' / 3</div>';
  if (tacUnlocked())
    h +=
      '<div class="sub" style="margin-top:4px">進階專精進度：' +
      advDone +
      ' / ' +
      (TRAIN_N - 3) +
      '（化災／SWR／RTF／CIT／車禍斷電／局限空間／歷史性倒塌／大傷／山林 WUI）</div>';
  if (TRAIN.inc) h += '<button data-trainstop="1" style="margin-top:6px">放棄目前的訓練</button>';
  if (!tacUnlocked() && !TRAIN.inc)
    h +=
      '<button data-trainskip="1" style="margin-top:6px" title="不經訓練直接取得現場指揮權（之後仍可隨時回來練習）">⏭ 跳過基礎教學，直接取得指揮權</button>';
  return h;
}
/** 室內靶場的一種聯合演練：說明、效果與「派員參演」 @param {string} k */
function rangeDrillHTML(k) {
  const D = RANGE_DRILL[k],
    Q = rangeQuote(k),
    fx = Object.keys(D.gain).map((g) => SYNC_AG[g].n + '默契 +' + D.gain[g]);
  if (D.cit) fx.push('警方 CIT 熟練度 +' + D.cit);
  return (
    '<div class="trlv"><div class="row" style="padding:0"><b>' +
    D.n +
    '</b><button data-rangedrill="' +
    k +
    '"' +
    (Q.ok ? '' : ' disabled title="' + Q.why + '"') +
    '>派員參演 ' +
    fmtMoney(Q.cost) +
    '</button></div><div class="sub">' +
    D.d +
    '</div><div class="sub trgoal">' +
    fx.join('・') +
    (Q.wait ? '（' + Q.wait + ' 天後才能再計）' : '') +
    '</div></div>'
  );
}
function polTcHTML() {
  let h =
    '<div class="dh"><b>🛡️ 港都市政府警察局訓練中心（楠林）</b></div>' +
    '<div class="sub" style="margin:4px 0 10px">緊鄰消防局教育訓練中心，設有室內射擊靶場、CQB 戰術模擬場與警車演練區，提供員警、霹靂小組與保一總隊維安特勤隊（NPASOG）常訓，並與消防局、衛生局共同辦理高危情境 RTF 與 CIT 警消衛聯合演訓。</div>' +
    '<div class="shopg">室內靶場：警消衛聯合演練</div><div class="sec-box"><div class="kv">' +
    syncAgRow('pol', '') +
    syncAgRow('doh', '') +
    citRowHTML() +
    '</div></div>' +
    rangeDrillHTML('rtf') +
    rangeDrillHTML('cit') +
    '<div class="shopg">局長親自指揮</div><div class="sub">不用經費，過關的效果和派員參演相同；同一種演練 ' +
    SYNC_DRILL.cd +
    ' 天計一次。</div>' +
    trainCard(5, '開始演訓') +
    trainCard(6, '開始演訓') +
    '<button data-gosch="1" style="margin-top:6px">🎓 前往消防學校（全部 ' +
    TRAIN_N +
    ' 關訓練）</button>';
  if (TRAIN.inc) h += '<button data-trainstop="1" style="margin-top:6px">放棄目前的訓練</button>';
  return h;
}
function mtnTcHTML() {
  let h =
    '<div class="dh"><b>⛰️ 田埔山域訓練場（田埔分隊旁）</b></div>' +
    '<div class="sub" style="margin:4px 0 10px">設於田埔丘陵山區（近台 28 線），園區規劃山林防火線演練帶、WUI 山坡聚落建物防護模擬屋與大型戶外大傷集結暨直升機起降坪，專責辦理大量傷病患檢傷後送與山林建物防護演訓。</div>' +
    trainCard(10, '開始演訓') +
    trainCard(11, '開始演訓') +
    '<button data-gosch="1" style="margin-top:6px">🎓 前往楠林消防學校（全部 ' +
    TRAIN_N +
    ' 關訓練）</button>';
  if (TRAIN.inc) h += '<button data-trainstop="1" style="margin-top:6px">放棄目前的訓練</button>';
  return h;
}
