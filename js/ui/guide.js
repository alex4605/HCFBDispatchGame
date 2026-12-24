// ═══════════════════════════════════════════════════════════════
// 新玩家引導：小卡片（桌機在地圖左上角、手機在下方），依玩家實際操作自動前進
// （選案件 → 派車 → 結案 → 訓練中心 → 訓練第一關 → 局本部 → 第一項醫囑 → 第一張證照 → 存檔）
// 第一步沒有案件時讓第一件提早進線；「等案件結案」自動 4 倍速，減少空等
// 進度存在瀏覽器（不寫進遊戲存檔、不影響模擬）；可略過，「?」速查表可重新開始
// ═══════════════════════════════════════════════════════════════

const GUIDE_KEY = 'hcfb.guide';

/** @type {{ i: number, off: boolean, base: { score: number, ems: number, cert: number } | null, noFF?: boolean, sent?: number | null }} */
let GUIDE = { i: 0, off: false, base: null };
/** 讀回瀏覽器記的進度 */
function guideLoad() {
  GUIDE = { i: 0, off: false, base: null };
  try {
    const v = JSON.parse(localStorage.getItem(GUIDE_KEY) || 'null');
    if (v && typeof v.i === 'number') GUIDE = { i: v.i, off: !!v.off, base: null };
  } catch {}
  // 測試模式（?pause=1）不顯示引導
  if (RNG_QS.get('pause') === '1') GUIDE.off = true;
}
guideLoad();

function guideSave() {
  try {
    localStorage.setItem(GUIDE_KEY, JSON.stringify({ i: GUIDE.i, off: GUIDE.off }));
  } catch {}
}

const guideEmsN = () => Object.values(emsProtoEnsure().unlocked).reduce((a, v) => a + (v ? 1 : 0), 0);
const guideCertN = () => {
  const C = certEnsure();
  return Object.keys(C.open).length + Object.keys(C.tgt).length + C.pipe.length;
};

/**
 * 每一步：t 標題、d 說明（手機版用 dm）、done 完成條件、go 「帶我去」按鈕
 * ff：這一步等待時自動快轉的倍數（玩家可關掉）
 * @type {Array<{ t: string, d: string, dm?: string, done: () => boolean, skip?: () => boolean, go?: () => void, goTxt?: string, ff?: number }>}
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
    d: '在案件詳情的「派遣編組」分頁按「依 ARR 派遣」，一次派出這類案件該出的車；也可以往下逐輛出動。火警、救護、救助需要的車種不同，派錯車會拖慢作業。這一件派遣員會先等您下令。',
    done: () => {
      // 玩家遲遲沒派、派遣員已經派齊：不用再按，直接往下走
      const inc = GUIDE.sent == null && findInc(sel);
      if (inc && onScene(inc).length && !arrRemain(inc).length) GUIDE.sent = inc.id;
      return GUIDE.sent != null;
    },
  },
  {
    t: '等案件結案',
    d: '車輛到場作業完成就會結案並得分。時限內沒處理完會扣評鑑，評鑑歸零就失去指揮權。這一步會自動以 4 倍速等待，結案後恢復正常速度。',
    // 等的是玩家自己派的那一件；重新整理後沒有記錄時，改看分數有沒有增加
    done: () => (GUIDE.sent != null ? !findInc(GUIDE.sent) : !!GUIDE.base && S.score > GUIDE.base.score),
    ff: 4,
  },
  {
    t: '前往訓練中心',
    d: '右上角「🎓 訓練中心」有指揮官訓練關卡與證照科技樹。通過第 1～3 關才能在案件中進入「⚔ 戰術指揮」，親自調度每個小組。',
    done: () => sel === SCHOOL_ID,
    goTxt: '開啟訓練中心',
    go: () => {
      tcOpen(undefined, 'lv');
      if (isMob()) setMobTab('detail');
    },
  },
  {
    t: '完成訓練第一關',
    d: '第一關是住宅初期火警加 1 名受困者。進場後右側「🧭 教官提示」會一步步告訴你要點哪個小組、按哪個指令；救出、送醫、滅火就過關。訓練期間不會進新案件。',
    done: () => !!TRAIN.pass[0],
    goTxt: '開始第一關',
    go: () => {
      tcOpen(undefined, 'lv');
      if (!TRAIN.inc) trainStart(1);
      if (isMob()) setMobTab('detail');
    },
  },
  {
    t: '打開局本部',
    d: '上方「局本部」管理經費、人力與升級。一開始只開放指揮中心與秘書室，其他科室由科長代理，會隨天數一間一間交給您。',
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
    skip: () => stageLocked('ems'), // 科室還沒開放時不出這一步，也不當成已完成
    done: () => !!GUIDE.base && guideEmsN() > GUIDE.base.ems,
    goTxt: '開啟醫囑樹',
    go: () => {
      hqFocus('ems');
      emsTreeOpen();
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
  if (TRAIN.inc) return 1;
  return GUIDE_STEPS[GUIDE.i].ff || 1;
}

/** 派遣員先等玩家下令：引導前兩步；時限用掉三成還沒派就照常自動派 @param {any} inc */
const guideHold = (inc) => !GUIDE.off && GUIDE.i <= 1 && inc.left > inc.max * 0.7;
/** 目前會走到的步驟（略過科室還沒開放的） */
const guideList = () => GUIDE_STEPS.filter((s) => !s.skip || !s.skip());

/** 從頭開始引導 */
function guideRestart() {
  GUIDE = { i: 0, off: false, base: null };
  guideSave();
  guideTick();
}

/** 這一局不出引導（續任模式）；不寫進瀏覽器，讀回新任的存檔時接著原本的進度 */
function guideStop() {
  GUIDE.off = true;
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
    uiToast('已關閉新手引導', '按「?」速查表可重新開始', 'info');
  } else if (k === 'next') GUIDE.i++;
  else if (k === 'go' && st && st.go) st.go();
  else if (k === 'ff') GUIDE.noFF = !GUIDE.noFF;
  if (GUIDE.i >= GUIDE_STEPS.length) {
    GUIDE.off = true;
    uiToast('新手引導完成', '祝指揮順利！', 'ok');
  }
  guideSave();
  dirty();
  ui();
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
  if (st.skip && st.skip()) {
    GUIDE.i++;
    GUIDE.base = null;
    guideSave();
    return guideTick();
  }
  // 第一步還沒有進線案件時，讓第一件案子提早進線，不必乾等
  if (GUIDE.i === 0 && !S.inc.length && S.spawn > 3) S.spawn = 3;
  if (st.done()) {
    GUIDE.i++;
    GUIDE.base = null;
    guideSave();
    if (GUIDE.i >= GUIDE_STEPS.length) return guideTick();
    const nx = GUIDE_STEPS.slice(GUIDE.i).find((s) => !s.skip || !s.skip());
    uiToast('✓ ' + st.t, nx ? '下一步：' + nx.t : '', 'ok', 2200);
    return guideTick();
  }
  if (!el) {
    el = document.createElement('div');
    el.id = 'guide';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  const mob = isMob(),
    list = guideList();
  // 戰術畫面與手機版全螢幕醫囑樹時先收起，避免擋住操作按鈕
  el.hidden = TAC.open || (mob && emsTreeOn);
  const h =
    '<div class="guide-hd"><b>新手引導 ' +
    (list.indexOf(st) + 1) +
    ' / ' +
    list.length +
    '</b><button data-guide="skip" title="關閉引導（? 速查表可重新開始）">✕</button></div>' +
    // 新手引導由主任秘書帶著走：左邊是主秘立繪
    '<div class="guide-bd">' +
    portraitHqAvatarSVG('sec_chief', mob ? 40 : 46) +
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
  // 第二步「派車出勤」：玩家自己按了派遣鈕才算完成（自動派遣的不算）
  if (GUIDE.off || GUIDE.i > 1) return;
  const b = e.target && /** @type {any} */ (e.target).closest;
  if (b && b.call(e.target, '[data-arrsend],[data-pkg],[data-up],[data-send],[data-auto]')) {
    const inc = findInc(sel);
    if (inc && onScene(inc).length) GUIDE.sent = inc.id;
  }
});
