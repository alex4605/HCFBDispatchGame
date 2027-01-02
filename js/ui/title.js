// 標題畫面與遊戲選單（同一個畫面，⚙ 或 Esc 開啟）：繼續、開新局、快速戰術（quick-tac.js）、存檔、聲音與畫面、成就。開著時遊戲暫停
// 背景：還沒開局時是示範現場（title-stage.js），遊戲中開啟則是暫停中的遊戲畫面
// 新任：新手引導從頭開始、科室分階段開放、起始經費較多；續任：沒有引導、科室全部開放
// 測試模式（?pause=1）不自動出現
'use strict';

/**
 * v：目前頁面（main 主選單、new 選模式、quick 快速戰術、intro 臨危受命的開場、trait 選體質、slot 選存檔格、save 存檔、snd 聲音與畫面、ach 成就）；live：有進行中的局可以返回；
 * direct：直接開到某一頁，返回就回到遊戲；
 * mode、trait：選好的模式與體質，等選存檔格
 * @type {{ on: boolean, v: string, live: boolean, direct: boolean, mode: string, trait: string }}
 */
const TITLE = { on: false, v: 'main', live: false, direct: false, mode: '', trait: '' };

const TITLE_MODES = {
  new: {
    n: '新任局長',
    d: '你在外地當到高階主管，第一次來港都。主任秘書帶你一步步上手，局本部科室分階段交接。',
    li: ['新手引導', '科室隨天數開放'],
    money: 2000,
  },
  cont: {
    n: '續任局長',
    d: '你曾是港都市消防局的高階主管，調到外地幾年後，被市長找回來接任。沒有引導，直接上工。',
    li: ['沒有新手引導', '科室全部開放'],
    money: ECON.startMoney,
  },
  rescue: {
    n: '臨危受命',
    tag: '高難度',
    d: '另一個港都：局長從缺多年，車沒換、人沒補，直到一場大火。市政府請你來把這個局救回來。把分隊一個一個重建起來。建議先玩過一輪。',
    li: ['沒有新手引導', '全是老車', '派遣系統老舊', '各方信任低'],
    money: ECON.startMoney,
  },
};

const titleBack = () =>
  '<button class="tt-back" data-tt="' + (TITLE.direct ? 'back">‹ 返回遊戲' : 'main">‹ 返回') + '</button>';
function titleMainHTML() {
  const sv = saveNewest();
  const b = (k, n, s, cls) =>
    '<button class="tt-b' +
    (cls || '') +
    '" data-tt="' +
    k +
    '"><b>' +
    n +
    '</b>' +
    (s ? '<span>' + s + '</span>' : '') +
    '</button>';
  const first = !TITLE.live && !sv,
    nw = b('new', '開新局', first ? '接下港都市消防局長' : '', first ? ' on' : '');
  // 主要的事在上面一欄排開，其餘收成一列小按鈕
  return (
    (TITLE.live
      ? b('back', '返回遊戲', '第 ' + S.day + ' 日，進行中', ' on')
      : sv
        ? b('go:' + sv.slot, '繼續', '第 ' + sv.slot + ' 格 · ' + saveDesc(sv.v), ' on')
        : '') +
    (TITLE.live ? '' : nw) +
    b('quick', '快速戰術模式', '精選情境，直接到火場指揮') +
    (TITLE.live ? nw : '') +
    '<div class="tt-row">' +
    b('save', '存檔', TITLE.live ? '存、讀、匯出' : sv ? '讀取與匯入' : '匯入存檔') +
    b('snd', '聲音', SFX.on ? '音量 ' + Math.round(SFX.vol * 100) + '%' : '已靜音') +
    b('ach', '成就', achGot() + ' / ' + ACH_ALL.length, ACH.n.length ? ' ach-dot' : '') +
    '</div><p class="tt-ver">版本 ' +
    GAME_VER +
    '</p>'
  );
}
/** 右下角：現在背景在看什麼，以及鏡頭移動的開關 */
const titleLiveHTML = () =>
  TSTG.on && TITLE.v === 'main'
    ? '<div class="tt-live-bar"><i></i><span id="ttCap">' +
      esc(TSTG.cap) +
      '</span><button data-tt="cam" aria-pressed="' +
      !TSTG.calm +
      '" title="背景的車、火與人照常動，只固定鏡頭">鏡頭移動：' +
      (TSTG.calm ? '關' : '開') +
      '</button></div>'
    : '';
function titleNewHTML() {
  let h = titleBack() + '<h2>開新局</h2>';
  for (const k in TITLE_MODES) {
    const M = TITLE_MODES[k];
    h +=
      '<button class="tt-m" data-tt="start:' +
      k +
      '"><b>' +
      M.n +
      (M.tag ? ' <i>' + M.tag + '</i>' : '') +
      '</b><span>' +
      M.d +
      '</span><small>' +
      M.li
        .concat('起始經費 ' + fmtMoney(M.money))
        .map((x) => '<em>' + x + '</em>')
        .join('') +
      '</small></button>';
  }
  return h + titleLoseHTML();
}
/** 有進行中的局：提醒離開會少掉什麼 */
const titleLoseHTML = () =>
  TITLE.live ? '<p class="tt-n">目前這局只會保留到上次存檔。想留住今天的進度，先到選單的「存檔」存一格。</p>' : '';
/** 臨危受命的開場 */
function titleIntroHTML() {
  return (
    '<button class="tt-back" data-tt="new">‹ 返回</button><h2>臨危受命</h2><div class="tt-story">' +
    RESCUE_INTRO.map((p) => '<h3>' + p[0] + '</h3><p>' + p[1] + '</p>').join('') +
    '</div><button class="tt-b on" data-tt="take:rescue"><b>收下鑰匙</b></button>'
  );
}
/** 選體質：做滿一個任期後才出現 */
function titleTraitHTML() {
  const b = (id, n, d, li) =>
    '<button class="tt-m" data-tt="trait:' +
    id +
    '"><b>' +
    n +
    '</b><span>' +
    d +
    '</span>' +
    (li ? '<small class="tt-gb"><em>＋ ' + li[0] + '</em><em>－ ' + li[1] + '</em></small>' : '') +
    '</button>';
  let h =
    '<button class="tt-back" data-tt="new">‹ 返回</button><h2>你的體質</h2><div class="tt-g">' +
    b('luck', '交給命運', '到任之後才知道自己是哪一種。');
  for (const id in TRAITS) h += b(id, TRAITS[id].n, TRAITS[id].q, TRAITS[id].good && [TRAITS[id].good, TRAITS[id].bad]);
  return h + '</div>';
}
/** 開新局但四格都滿：選要覆寫哪一格 */
function titleSlotsHTML() {
  let h =
    titleBack() + '<h2>自動存檔放哪一格？</h2><p class="tt-n">四格都有存檔。新局會在第一天結束時覆寫你選的這一格。</p>';
  for (let i = 1; i <= SAVE_SLOTS; i++) {
    const v = saveRead(i);
    h +=
      '<button class="tt-b" data-tt="slot:' +
      i +
      '"><b>第 ' +
      i +
      ' 格</b><span>' +
      (v ? saveDesc(v) + '</span><span>' + saveStamp(v.ts) : '讀不出來：' + saveBad(i)) +
      '</span></button>';
  }
  return h;
}

function titleRender() {
  const el = $('title');
  if (!el) return;
  const v = TITLE.v;
  el.className = 'tt-v-' + v;
  el.innerHTML =
    '<i class="tt-shade"></i><i class="tt-fade" id="ttFade"></i><div class="tt-in"><div class="tt-h"><h1>港都市政府消防局</h1><p>' +
    (TITLE.live ? '遊戲暫停' : '勤務指揮中心') +
    '</p></div><div class="tt-c">' +
    (v === 'new'
      ? titleNewHTML()
      : v === 'quick'
        ? quickPageHTML()
        : v === 'intro'
          ? titleIntroHTML()
          : v === 'trait'
            ? titleTraitHTML()
            : v === 'slot'
              ? titleSlotsHTML()
              : v === 'save'
                ? titleBack() +
                  '<h2>存檔</h2>' +
                  (msg && !savePend ? '<p class="tt-msg" role="status">' + msg + '</p>' : '') +
                  saveHTML(TITLE.live)
                : v === 'snd'
                  ? titleBack() + '<h2>聲音與畫面</h2>' + sfxPanelHTML()
                  : v === 'ach'
                    ? titleBack() +
                      '<h2>成就 <small>' +
                      achGot() +
                      ' / ' +
                      ACH_ALL.length +
                      '</small></h2>' +
                      achHTML(TITLE.live)
                    : titleMainHTML()) +
    '</div></div>' +
    titleLiveHTML();
}

/** 換到某一頁：清掉存檔頁沒按完的確認與上一則訊息 @param {string} v */
function titleGo(v) {
  if (v === 'save') msg = '';
  savePend = null;
  if (TITLE.v === 'ach' && v !== 'ach') achSeen();
  TITLE.v = v;
  titleRender();
}
/** 打開標題畫面 @param {string} [v] 直接到哪一頁 @param {boolean} [live] 有進行中的局 */
function titleOpen(v, live) {
  TITLE.on = true;
  traitCheck();
  TITLE.live = !!live && !S.over;
  TITLE.direct = TITLE.live && !!v && v !== 'main';
  const el = $('title'),
    app = $('app');
  if (el) el.hidden = false;
  if (app) app.inert = true;
  if (!TITLE.live) titleStageOpen();
  titleGo(v || 'main');
}
function titleClose() {
  titleStageClose();
  if (TITLE.v === 'ach') achSeen();
  TITLE.v = 'main';
  TITLE.on = false;
  TITLE.mode = '';
  savePend = null;
  const el = $('title'),
    app = $('app');
  if (el) {
    el.hidden = true;
    el.innerHTML = '';
  }
  if (app) app.inert = false;
  tTopH = '';
  dirty();
  ui();
}

/**
 * 開新局
 * @param {string} mode new 新任、cont 續任、rescue 臨危受命
 * @param {number} slot 自動存檔寫入哪一格
 * @param {string} [trait] 體質代號；luck 隨機、省略就沒有體質
 */
function titleStart(mode, slot, trait) {
  // 剛載入、還沒動過的那一局直接用（保留網址指定的種子），其餘重建城市
  // 選過一次又回來重選（還沒開始跑）：同一座城市重建，不留下前一次的開局設定
  if (TAC.open) tacClose('開新局');
  const used = S.t > 0 || S.over || !!TRAIN.inc;
  if (S.side === 'title') titleStageReset(S.seed);
  else if (used || S.mode) {
    reset(used ? undefined : S.seed);
    mapBgReset(true);
  }
  const M = TITLE_MODES[mode] || TITLE_MODES.new;
  S.mode = mode;
  S.money = M.money;
  S.stageAll = mode === 'new' ? 0 : 1;
  const ids = Object.keys(TRAITS).filter((k) => k !== 'none');
  traitStart(trait === 'luck' ? ids[Math.floor(traitRoll(50) * ids.length)] : trait);
  saveSetSlot(slot);
  tabSay();
  msg = '';
  if (mode === 'rescue') rescueStart();
  traitBoot();
  if (mode === 'new') guideRestart();
  else guideStop();
  titleClose();
}
/** 選好模式：體質還沒開放就是三把火，開放後多一步選擇 @param {string} mode */
function titleMode(mode) {
  if (!traitOpen()) return titlePick(mode, 'fire3');
  TITLE.mode = mode;
  TITLE.v = 'trait';
  titleRender();
}
/** 開局：有空的存檔格就用它，不會蓋掉別的進度（讀不出來的那格也不蓋）；全滿才問 @param {string} mode @param {string} trait */
function titlePick(mode, trait) {
  for (let i = 1; i <= SAVE_SLOTS; i++) if (!saveRead(i) && !saveBad(i)) return titleStart(mode, i, trait);
  TITLE.mode = mode;
  TITLE.trait = trait;
  TITLE.v = 'slot';
  titleRender();
}

/** @param {string} key */
function titleAct(key) {
  const [k, a] = key.split(':');
  if (k === 'back') titleClose();
  else if (k === 'start' && a !== 'rescue') titleMode(a);
  else if (k === 'take') titleMode(a);
  else if (k === 'trait') titlePick(TITLE.mode, a);
  else if (k === 'play') quickStart(a);
  else if (k === 'water') wmgPractice();
  else if (k === 'cam') {
    titleStageToggle();
    titleRender();
  } else if (k === 'slot') titleStart(TITLE.mode, +a, TITLE.trait);
  else if (k === 'go') {
    const v = saveRead(+a);
    if (v) saveLoadShow(v, +a, '第 ' + a + ' 格存檔');
  } else {
    // 臨危受命先看開場，按「收下鑰匙」才開局
    titleGo(k === 'start' ? 'intro' : k);
    // 換頁後原本的按鈕不見了：把焦點接到新頁的第一個選項，鍵盤可以接著操作
    const f = /** @type {HTMLElement | null} */ (document.querySelector('.tt-c .tt-m, .tt-c .tt-b, .tt-c button'));
    if (f) f.focus({ preventScroll: true });
  }
}
document.addEventListener('click', (e) => {
  if (!TITLE.on) return;
  const b = evEl(e).closest('[data-tt]');
  if (b && b.dataset.tt) return titleAct(b.dataset.tt);
  const s = evEl(e).closest('#title [data-save]');
  if (!s || !s.dataset.save) return;
  if (saveAction(s.dataset.save, saveLoadShow)) titleClose();
  else titleRender();
});
/** 在戰略畫面，沒有彈窗、結案報告：可以直接打開遊戲選單 */
const titlePopFree = () =>
  !S.over &&
  !(TAC.open || helpOn || garageOn || emsTreeOn || roeOn || borrowOn || WMU.on || cmdPaletteOn) &&
  !!$('tacRep').hidden;
/** Esc 沒有別的東西要關，也不在輸入框 @param {KeyboardEvent} e */
const titleEscFree = (e) => titlePopFree() && !/INPUT|TEXTAREA|SELECT/.test(evEl(e).tagName);
// 標題畫面開著時，遊戲快捷鍵（空白鍵暫停、R、?、Ctrl+K……）都不作用；Tab 與 Enter 照瀏覽器預設操作按鈕
window.addEventListener(
  'keydown',
  (e) => {
    if (!TITLE.on) {
      if (e.key !== 'Escape' || e.repeat || !titleEscFree(e)) return;
      e.stopImmediatePropagation();
      const a = $('app');
      if (a && a.classList.contains('mob-menu-open')) a.classList.remove('mob-menu-open');
      else titleOpen('main', true);
      return;
    }
    e.stopImmediatePropagation();
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !/INPUT|TEXTAREA|SELECT/.test(evEl(e).tagName)) {
      // 上下鍵在選單按鈕之間移動
      const L = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('.tt-c button:not([disabled])')]);
      if (!L.length) return;
      e.preventDefault();
      const i = L.indexOf(/** @type {HTMLElement} */ (document.activeElement)),
        n = L.length;
      L[i < 0 ? 0 : (i + (e.key === 'ArrowDown' ? 1 : n - 1)) % n].focus();
      return;
    }
    if (e.key !== 'Escape' || e.repeat) return;
    if (TITLE.direct) titleClose();
    else if (TITLE.v !== 'main') titleAct('main');
    else if (TITLE.live) titleClose();
  },
  true,
);
