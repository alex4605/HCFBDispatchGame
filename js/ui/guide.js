// ═══════════════════════════════════════════════════════════════
// 新玩家引導：右下角小卡片，依玩家實際操作自動前進
// （選案件 → 派車 → 結案 → 訓練中心 → 訓練第一關 → 局本部 → 第一項醫囑 → 第一張證照 → 存檔）
// 第一步沒有案件時讓第一件提早進線；「等案件結案」自動 4 倍速，減少空等
// 進度存在瀏覽器（不寫進遊戲存檔、不影響模擬）；可略過，「?」速查表可重新開始
// ═══════════════════════════════════════════════════════════════

const GUIDE_KEY = 'hcfb.guide';

/** @type {{ i: number, off: boolean, base: { score: number, ems: number, cert: number } | null, noFF?: boolean }} */
let GUIDE = { i: 0, off: false, base: null };
try {
  const v = JSON.parse(localStorage.getItem(GUIDE_KEY) || 'null');
  if (v && typeof v.i === 'number') GUIDE = { i: v.i, off: !!v.off, base: null };
} catch {}
// 測試模式（?pause=1）不顯示引導
if (typeof RNG_QS !== 'undefined' && RNG_QS.get('pause') === '1') GUIDE.off = true;

function guideSave() {
  try {
    localStorage.setItem(GUIDE_KEY, JSON.stringify({ i: GUIDE.i, off: GUIDE.off }));
  } catch {}
}

const guideEmsN = () =>
  typeof emsProtoEnsure === 'function'
    ? Object.values(emsProtoEnsure().unlocked).reduce((a, v) => a + (v ? 1 : 0), 0)
    : 0;
const guideCertN = () => {
  if (typeof certEnsure !== 'function') return 0;
  const C = certEnsure();
  return Object.keys(C.open).length + Object.keys(C.tgt).length + C.pipe.length;
};

/**
 * 每一步：t 標題、d 說明（手機版用 dm）、done 完成條件、go 「帶我去」按鈕
 * ff：這一步等待時自動快轉的倍數（玩家可關掉）
 * @type {Array<{ t: string, d: string, dm?: string, done: () => boolean, go?: () => void, goTxt?: string, ff?: number }>}
 */
const GUIDE_STEPS = [
  {
    t: '選一件進線案件',
    d: '你是新上任的港都市消防局長。市長交代的第一件事：先坐鎮勤務指揮中心，把 119 派遣顧好。點左側「進線案件」中的一件，右側會顯示案件詳情與建議派遣。',
    dm: '你是新任局長，頭幾天先坐鎮勤指中心。點下方「案件」分頁，選一件 119 報案查看詳情。',
    done: () => S.inc.some((x) => x.id === sel),
  },
  {
    t: '派車出勤',
    d: '在案件詳情按「派遣建議」一次派出建議車組，或在 ARR 清單逐輛派遣。火警、救護、救助需要的車種不同，派錯車會拖慢作業。',
    done: () => S.units.some((u) => u.inc != null && !u.ma),
  },
  {
    t: '等案件結案',
    d: '車輛到場作業完成就會結案並得分。時限內沒處理完會扣評鑑，評鑑歸零就失去指揮權。這一步會自動以 4 倍速等待，結案後恢復正常速度。',
    done: () => !!GUIDE.base && S.score > GUIDE.base.score,
    ff: 4,
  },
  {
    t: '前往訓練中心',
    d: '右上角「🎓 訓練中心」有指揮官訓練關卡與證照科技樹。通過第 1～3 關才能在案件中進入「⚔ 戰術指揮」，親自調度每個小組。',
    done: () => typeof SCHOOL_ID !== 'undefined' && sel === SCHOOL_ID,
    goTxt: '開啟訓練中心',
    go: () => {
      tcOpen(undefined, 'lv');
      if (isMob()) setMobTab('detail');
    },
  },
  {
    t: '完成訓練第一關',
    d: '第一關是住宅初期火警加 1 名受困者。進場後右側「🧭 教官提示」會一步步告訴你要點哪個小組、按哪個指令；救出、送醫、滅火就過關。訓練期間不會進新案件。',
    done: () => typeof TRAIN !== 'undefined' && !!TRAIN.pass[0],
    goTxt: '開始第一關',
    go: () => {
      tcOpen(undefined, 'lv');
      if (!TRAIN.inc) trainStart(1);
      if (isMob()) setMobTab('detail');
    },
  },
  {
    t: '打開局本部',
    d: '上方「局本部」管理經費、各局處與升級：指揮中心、緊急救護、人事、預防……都在這裡。',
    done: () => sel === HQ_ID,
    goTxt: '開啟局本部',
    go: () => {
      hqFocus();
      if (isMob()) setMobTab('detail');
    },
  },
  {
    t: '核定第一項預立醫囑',
    d: '局本部 →「緊急救護」→ 預立醫囑科技樹。選一項看「效果預估」，經費足夠就核定，救護車到場就能執行。',
    done: () =>
      (typeof stageLocked === 'function' && stageLocked('ems')) || (!!GUIDE.base && guideEmsN() > GUIDE.base.ems),
    goTxt: '開啟醫囑樹',
    go: () => {
      hqFocus('ems');
      if (typeof emsTreeOpen === 'function') emsTreeOpen();
    },
  },
  {
    t: '開辦第一張證照',
    d: '「訓練中心」→「證照科技樹」：開辦課程後依目標比例每日送訓，持證比例越高，現場作業越快、醫囑效果越好。各分隊本來就零星有人持證，開辦後才計入作業加成。',
    done: () => !!GUIDE.base && guideCertN() > GUIDE.base.cert,
    goTxt: '開啟證照科技樹',
    go: () => {
      tcOpen(undefined, 'cert');
      if (isMob()) setMobTab('detail');
    },
  },
  {
    t: '存檔',
    d: '每日結算會自動存檔。局本部「秘書室」有四格存檔，可另存一格再嘗試不同經營路線。',
    done: () => false,
    goTxt: '開啟秘書室',
    go: () => {
      hqFocus('sec');
      if (isMob()) setMobTab('detail');
    },
  },
];

/** 目前引導步驟的快轉倍數（戰略畫面用；暫停、戰術畫面、訓練關卡不快轉） */
function guideFF() {
  if (GUIDE.off || GUIDE.noFF || GUIDE.i >= GUIDE_STEPS.length) return 1;
  if (typeof TRAIN !== 'undefined' && TRAIN.inc) return 1;
  return GUIDE_STEPS[GUIDE.i].ff || 1;
}

/** 從頭開始引導 */
function guideRestart() {
  GUIDE = { i: 0, off: false, base: null };
  guideSave();
  guideTick();
}

/** 卡片按鈕 */
function guideAct(k) {
  const st = GUIDE_STEPS[GUIDE.i];
  if (k === 'restart') {
    guideRestart();
    return;
  }
  if (k === 'skip') {
    GUIDE.off = true;
    if (typeof uiToast === 'function') uiToast('已關閉新手引導', '按「?」速查表可重新開始', 'info');
  } else if (k === 'next') GUIDE.i++;
  else if (k === 'go' && st && st.go) st.go();
  else if (k === 'ff') GUIDE.noFF = !GUIDE.noFF;
  if (GUIDE.i >= GUIDE_STEPS.length) {
    GUIDE.off = true;
    if (typeof uiToast === 'function') uiToast('新手引導完成', '祝指揮順利！', 'ok');
  }
  guideSave();
  if (typeof dirty === 'function') dirty();
  if (typeof ui === 'function') ui();
}

let guideHtml = '';
/** 每次 ui() 呼叫：檢查目前步驟是否完成，並更新卡片 */
function guideTick() {
  let el = document.getElementById('guide');
  if (GUIDE.off || GUIDE.i >= GUIDE_STEPS.length) {
    if (el) el.hidden = true;
    return;
  }
  // 以開始本步驟當下的數值為基準，判斷「新增」
  if (!GUIDE.base) GUIDE.base = { score: S.score, ems: guideEmsN(), cert: guideCertN() };
  const st = GUIDE_STEPS[GUIDE.i];
  // 第一步還沒有進線案件時，讓第一件案子提早進線，不必乾等
  if (GUIDE.i === 0 && !S.inc.length && S.spawn > 3) S.spawn = 3;
  if (st.done()) {
    GUIDE.i++;
    GUIDE.base = null;
    guideSave();
    if (GUIDE.i >= GUIDE_STEPS.length) return guideTick();
    if (typeof uiToast === 'function') uiToast('✓ ' + st.t, '下一步：' + GUIDE_STEPS[GUIDE.i].t, 'ok', 2200);
    return guideTick();
  }
  if (!el) {
    el = document.createElement('div');
    el.id = 'guide';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  const mob = typeof isMob === 'function' && isMob();
  // 戰術畫面與手機版全螢幕醫囑樹時先收起，避免擋住操作按鈕
  el.hidden = (typeof TAC !== 'undefined' && TAC.open) || (mob && typeof emsTreeOn !== 'undefined' && emsTreeOn);
  const h =
    '<div class="guide-hd"><b>新手引導 ' +
    (GUIDE.i + 1) +
    ' / ' +
    GUIDE_STEPS.length +
    '</b><button data-guide="skip" title="關閉引導（? 速查表可重新開始）">✕</button></div>' +
    // 新手引導由主任秘書帶著走：左邊是主秘立繪
    '<div class="guide-bd">' +
    (typeof portraitHqAvatarSVG === 'function' ? portraitHqAvatarSVG('sec_chief', mob ? 40 : 46) : '') +
    '<div class="guide-tx"><div class="guide-who">主任秘書</div><div class="guide-t">' +
    st.t +
    '</div><div class="guide-d">' +
    (mob && st.dm ? st.dm : st.d) +
    '</div></div></div><div class="guide-act">' +
    (st.go ? '<button data-guide="go" class="on">' + st.goTxt + '</button>' : '') +
    (st.ff
      ? '<button data-guide="ff"' +
        (GUIDE.noFF ? '' : ' class="on"') +
        ' title="等待時自動加快遊戲時間">' +
        (GUIDE.noFF ? '⏩ 開啟 ' + st.ff + ' 倍速' : '⏩ ' + st.ff + ' 倍速中（點此恢復）') +
        '</button>'
      : '') +
    '<button data-guide="next">' +
    (GUIDE.i === GUIDE_STEPS.length - 1 ? '完成' : '略過此步') +
    '</button></div>';
  if (h !== guideHtml) {
    guideHtml = h;
    el.innerHTML = h;
  }
}

document.addEventListener('click', (e) => {
  const t = /** @type {HTMLElement | null} */ (
    e.target && /** @type {any} */ (e.target).closest ? /** @type {any} */ (e.target).closest('[data-guide]') : null
  );
  if (t && t.dataset.guide) guideAct(t.dataset.guide);
});
