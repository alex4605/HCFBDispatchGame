// 作戰規則（ROE）設定中心：全域預設政策＋單案即時微調＋戰術情境卡片與一鍵快捷方案
'use strict';
const ROE_KEY = 'hcfb.roe';
const ROE_STAFF_META = {
  safety: { n: '安全官', sub: '入口人員管制板、自動編組 RIT、閃燃前兆示警' },
  stage: { n: '待命集結區', sub: '新到小組集中報到整裝，加快派用節奏' },
  water: { n: '水源組長', sub: '自動佔水、送水口加壓、鄰棟周界防護' },
  search: { n: '搜救組長', sub: '自動調度閒置救助組與雲梯執行搜救' },
  ems: { n: '救護組長', sub: '自動增派救護車、指派檢傷官、開設醫療站' },
};
const ROE_DEF = {
  autoIcp: true,
  staffOrder: ['safety', 'stage', 'water', 'search', 'ems'],
  staffEn: { safety: true, stage: true, water: true, search: true, ems: true },
  entryMode: 'force', // 'force' 破壞進入 | 'dctrl' 門控進入
  doorPass: 'close', // 'close' 隨手關門（無水線卡門時） | 'open' 保持打開
  doorLock: 'lock', // 'knock' 敲門呼叫 | 'lock' 破壞門鎖 | 'panel' 破壞門板 | 'hold' 待機回報
  hotAutoDctrl: true, // 門把發燙／門後高溫自動改採門控入室
  foamPolicy: 'auto', // 'auto' 依火種自動啟用 | 'always' 全程泡沫 | 'off' 禁用泡沫
};
const ROE_PRESETS = [
  {
    id: 'std',
    n: '標準均衡',
    sub: '依火種泡沫 · 隨手關門 · 破壞門鎖 · 高溫門控',
    v: {
      autoIcp: true,
      foamPolicy: 'auto',
      doorPass: 'close',
      doorLock: 'lock',
      entryMode: 'force',
      hotAutoDctrl: true,
    },
  },
  {
    id: 'aggr',
    n: '積極強攻',
    sub: '全程泡沫 · 門扇保持開 · 破門板搶入 · 快速進攻',
    v: {
      autoIcp: true,
      foamPolicy: 'always',
      doorPass: 'open',
      doorLock: 'panel',
      entryMode: 'force',
      hotAutoDctrl: false,
    },
  },
  {
    id: 'safe',
    n: '安全門控',
    sub: '依火種泡沫 · 隨手關門 · 敲門呼叫 · 全程門控防爆燃',
    v: {
      autoIcp: true,
      foamPolicy: 'auto',
      doorPass: 'close',
      doorLock: 'knock',
      entryMode: 'dctrl',
      hotAutoDctrl: true,
    },
  },
  {
    id: 'prec',
    n: '清水精準',
    sub: '只用清水 · 隨手關門 · 鎖門回報 · 門控入室',
    v: {
      autoIcp: true,
      foamPolicy: 'off',
      doorPass: 'close',
      doorLock: 'hold',
      entryMode: 'dctrl',
      hotAutoDctrl: true,
    },
  },
];
/**
 * 背景（docs/lore.md）：全局的標準作戰規則是老局長幾十年火場經驗留下的
 * 交接漣漪（legacyShift）越高，越少提到老局長
 */
function roeOldEra() {
  return legacyShift() < 0.7;
}
/** 搶救科長怎麼說這套規則：標準版、玩家改過的版本（局裡還在談老局長時才提老局長） @type {TextLine[]} */
const ROE_SAY_STD = [
  { mode: 'rescue', t: '「這套是各隊的做法湊起來的，一直沒有人能拍板。您要改，現在有人可以簽了。」' },
  { mode: 'cont', shift: [0, 0.7], t: '「還是老局長那套，您以前也是照這個帶隊的。要改的話，現在您說了算。」' },
  { mode: 'new', shift: [0, 0.7], t: '「這套是老局長幾十年火場經驗訂下來的，全局用到現在。」' },
];
/** @type {TextLine[]} */
const ROE_SAY_OWN = [
  { mode: 'rescue', t: '「終於有一套是有人簽過名的。大家照做就好，不用再各自猜。」' },
  { shift: [0, 0.7], t: '「改了老局長那套，學長們會念幾句。照做就好，念是一定會念的。」' },
];
function roeLoreNote(pre) {
  // 介面只寫現況；這套規則的來歷由搶救科長口述，局裡還在談老局長時才說
  const t = pre === 'std' ? '目前使用局裡的標準作戰規則。' : '目前是您調整過的作戰規則，「恢復標準預設」可以改回來。';
  const say = lineFirst(pre === 'std' ? ROE_SAY_STD : ROE_SAY_OWN);
  return '<div class="sub roelore">📜 ' + t + (say ? '<br>搶救科長：' + say : '') + '</div>';
}
function roeLoreQuote(q) {
  return roeOldEra() ? '<div class="sub roelore">' + q + '——老局長</div>' : '';
}

function roeMatchPreset(cfg) {
  for (const p of ROE_PRESETS) {
    if (Object.keys(p.v).every((k) => cfg[k] === p.v[k])) return p.id;
  }
  return 'custom';
}
function roeClone(src) {
  const o = Object.assign({}, ROE_DEF, src || {});
  const valid = Object.keys(ROE_STAFF_META);
  const ord = Array.isArray(o.staffOrder) ? o.staffOrder.filter((k) => valid.includes(k)) : [];
  for (const k of valid) if (!ord.includes(k)) ord.push(k);
  o.staffOrder = ord;
  o.staffEn = Object.assign({}, ROE_DEF.staffEn, o.staffEn || {});
  o.autoIcp = !!o.autoIcp;
  o.hotAutoDctrl = o.hotAutoDctrl !== false;
  if (!['force', 'dctrl'].includes(o.entryMode)) o.entryMode = 'force';
  if (!['close', 'open'].includes(o.doorPass)) o.doorPass = 'close';
  if (!['knock', 'lock', 'panel', 'hold'].includes(o.doorLock)) o.doorLock = 'lock';
  if (!['auto', 'always', 'off'].includes(o.foamPolicy)) o.foamPolicy = 'auto';
  return o;
}
let ROE_GLOBAL = (() => {
  try {
    const raw = localStorage.getItem(ROE_KEY);
    return roeClone(raw ? JSON.parse(raw) : null);
  } catch {
    return roeClone(null);
  }
})();
function saveRoe() {
  try {
    localStorage.setItem(ROE_KEY, JSON.stringify(ROE_GLOBAL));
  } catch {}
}
function tacRoe(B) {
  if (!B) return ROE_GLOBAL;
  if (!B.roeCfg) {
    B.roeCfg = roeClone(ROE_GLOBAL);
    if (B.roe) B.roeCfg.entryMode = B.roe;
    else B.roe = B.roeCfg.entryMode;
  }
  // 玩家沒在這個案件的戰術畫面（AI 指揮官接手）：「鎖門待機回報／敲門無人應門待機」與「禁用泡沫」都要等指揮官下令，
  // AI 不會下這種令，會讓小組在上鎖房門前反覆待機、油類火勢打不熄，案件卡在殘火處理無法結案；改為破鎖、依火種自動泡沫
  if (
    !(TAC.open && TAC.B === B) &&
    (B.roeCfg.doorLock === 'hold' || B.roeCfg.doorLock === 'knock' || B.roeCfg.foamPolicy === 'off')
  ) {
    const c = B.roeCfg,
      ai =
        B._roeAI &&
        B._roeAI.src === c &&
        B._roeAI.v === c.doorLock + c.foamPolicy + c.entryMode + c.doorPass + c.hotAutoDctrl
          ? B._roeAI.cfg
          : null;
    if (ai) return ai;
    const cfg = Object.assign({}, c, {
      doorLock: c.doorLock === 'hold' || c.doorLock === 'knock' ? 'lock' : c.doorLock,
      foamPolicy: c.foamPolicy === 'off' ? 'auto' : c.foamPolicy,
    });
    B._roeAI = { src: c, v: c.doorLock + c.foamPolicy + c.entryMode + c.doorPass + c.hotAutoDctrl, cfg };
    return cfg;
  }
  return B.roeCfg;
}
// 依 ROE 決定具備泡沫／CAFS 系統之車輛是否啟用泡沫瞄（不由單組指令手動切換）
function tacFoamUse(B, q, cl) {
  if (!q || !tacCanFoam(q)) return false;
  const pol = tacRoe(B).foamPolicy || 'auto';
  if (pol === 'off') return false;
  // 原液用完（車上的 B 類或全市的 A 類）就只能打清水
  const oil = cl ? wagLiquid(B, cl) : !!(B && B.cells && B.cells.some((x) => x.h > 0.02 && wagLiquid(B, x)));
  if (!foamKindOf(q, oil)) return false;
  if (pol === 'always') return true;
  // 鋰電池要大量水降溫，泡沫幾乎沒有用；配電設備還沒斷電時不打泡沫
  if (wagLi(B, cl) || (B && B.pwOn && B.T && B.T.sc === 'elec')) return false;
  if (cl && (cl.fuel || cl.pool)) return true;
  // CAFS 打一般火：滅火跟水差不多快，省水，打熄的房間較不易復燃（tacEmberStep）
  if (q.cafs && q.code !== '機') return true;
  if (B && B.chem && B.chem.fuel) return true;
  if (B && KIND_SET.foam.has(B.k || '')) return true;
  if (!cl && B && B.cells && B.cells.some((x) => (x.fuel || x.pool) && x.h > 0.02)) return true;
  return false;
}
function tacSyncFoam(B) {
  if (!B || !B.sq) return;
  for (const q of B.sq) {
    if (tacCanFoam(q)) {
      const cl = q.f >= 0 ? tacCel(B, q.f, q.c) : null;
      q.foam = tacFoamUse(B, q, cl) ? 1 : 0;
    } else q.foam = 0;
  }
}
let roeOn = false,
  roeScope = 'global';
function roeCurInc() {
  return TAC.open ? findInc(TAC.id) : null;
}
function roeOpen(scope) {
  const inc = roeCurInc();
  roeScope = scope || (inc && inc.tac ? 'inc' : 'global');
  if (roeScope === 'inc' && !(inc && inc.tac)) roeScope = 'global';
  roeOn = true;
  roeRender();
}
function roeClose() {
  roeOn = false;
  const el = document.getElementById('roe');
  if (el) el.classList.remove('open');
}
function roeTargetCfg() {
  const inc = roeCurInc();
  if (roeScope === 'inc' && inc && inc.tac) return { cfg: tacRoe(inc.tac), inc, B: inc.tac, isInc: true };
  return { cfg: ROE_GLOBAL, inc: null, B: null, isInc: false };
}
function roeHTML() {
  const inc = roeCurInc(),
    hasInc = !!(inc && inc.tac);
  if (roeScope === 'inc' && !hasInc) roeScope = 'global';
  const { cfg, isInc } = roeTargetCfg();
  const curPre = roeMatchPreset(cfg);
  const seg = (field, opts) =>
    opts
      .map(
        ([v, lb, desc]) =>
          '<button class="roeb' +
          (cfg[field] === v ? ' on' : '') +
          '" data-roeset="' +
          field +
          ':' +
          v +
          '" title="' +
          esc(desc || '') +
          '"><b>' +
          lb +
          '</b>' +
          (desc ? '<span>' + esc(desc) + '</span>' : '') +
          '</button>',
      )
      .join('');
  const staffRows = cfg.staffOrder
    .map((k, i) => {
      const m = ROE_STAFF_META[k],
        on = cfg.staffEn[k] !== false;
      return (
        '<div class="roesr' +
        (on ? '' : ' off') +
        '">' +
        '<span class="roenum mono">' +
        (i + 1) +
        '</span>' +
        '<button class="roechk' +
        (on ? ' on' : '') +
        '" data-roestaff="' +
        k +
        '" title="切換是否納入自動指派">' +
        (on ? '啟用' : '略過') +
        '</button>' +
        '<div class="roesn"><b>' +
        m.n +
        '</b><span class="sub">' +
        m.sub +
        '</span></div>' +
        '<div class="roemv">' +
        '<button data-roemove="' +
        k +
        ':-1"' +
        (i === 0 ? ' disabled' : '') +
        ' title="提高優先順序">↑</button>' +
        '<button data-roemove="' +
        k +
        ':1"' +
        (i === cfg.staffOrder.length - 1 ? ' disabled' : '') +
        ' title="降低優先順序">↓</button>' +
        '</div></div>'
      );
    })
    .join('');
  const scopeBar = hasInc
    ? '<div class="roescope">' +
      '<button data-roescope="inc" class="' +
      (isInc ? 'on' : '') +
      '">本案即時微調 · ' +
      esc(inc.nm || KIND[inc.k].n) +
      '</button>' +
      '<button data-roescope="global" class="' +
      (!isInc ? 'on' : '') +
      '">全域預設政策</button>' +
      '<span class="sp"></span>' +
      (isInc
        ? '<button data-roeact="toGlobal" title="存為所有新案件預設">存為全域預設</button><button data-roeact="fromGlobal" title="還原為全域預設">還原全域預設</button>'
        : '<button data-roeact="applyInc" title="套用至目前進行中案件">套用到本案</button>') +
      '</div>'
    : '<div class="roescope"><span class="sub">全域預設政策：套用於所有新進入戰術指揮之案件，現場仍可隨時單案微調。</span><span class="sp"></span><button data-roeact="resetDef" title="恢復為局裡沿用多年的標準作戰規則">恢復標準預設</button></div>';
  const presetBar =
    '<div class="roepre"><span class="roeprel">快捷作戰方案</span>' +
    ROE_PRESETS.map(
      (p) =>
        '<button class="roepreb' +
        (curPre === p.id ? ' on' : '') +
        '" data-roepre="' +
        p.id +
        '" title="' +
        esc(p.sub) +
        '">' +
        p.n +
        '</button>',
    ).join('') +
    '<span class="sp"></span><span class="sub">' +
    (curPre === 'custom' ? '目前模式：自訂微調' : (ROE_PRESETS.find((p) => p.id === curPre) || ROE_PRESETS[0]).sub) +
    '</span></div>';
  const foamSum = (FOAM_POL.find((p) => p[0] === cfg.foamPolicy) || FOAM_POL[0])[isInc ? 1 : 2];
  return (
    '<div class="roebox">' +
    '<div class="roehd"><div><span class="hd" style="margin:0">作戰規則（ROE）戰術指揮中心</span><div class="sub">' +
    (isInc ? '編輯範圍：單案即時政策 · 立即生效於現場小組' : '編輯範圍：全域預設政策 · 自動保存於本機') +
    '</div></div><button data-roeclose="1">關閉</button></div>' +
    roeLoreNote(curPre) +
    scopeBar +
    presetBar +
    '<div class="roegrid">' +
    '<section class="roesec">' +
    '<div class="roet"><span>情境一 · 指揮站與幕僚自動編組</span><span class="sub">41 提供 2 名 · MCV 4 名（螢幕牆 5 名）</span></div>' +
    '<div class="roerow"><div><b>41／大隊行動指揮車到場自動開設指揮站</b><div class="sub">到場停妥即開設 ICP（若具備遙測管制站將同步啟用電子人員管制）</div></div>' +
    '<button class="roetog' +
    (cfg.autoIcp ? ' on' : '') +
    '" data-roetog="autoIcp">' +
    (cfg.autoIcp ? '已開啟' : '已關閉') +
    '</button></div>' +
    '<div class="roeslist">' +
    staffRows +
    '</div>' +
    '</section>' +
    '<div class="roecol">' +
    '<section class="roesec">' +
    '<div class="roet"><span>情境二 · 泡沫瞄自動出瞄策略</span><span class="sub">' +
    foamSum +
    '</span></div>' +
    (isInc
      ? '<div class="sub">這一案的滅火劑按戰術畫面的「水源」就能切換。</div>'
      : '<div class="roeseg three">' +
        seg(
          'foamPolicy',
          FOAM_POL.map(([k, n, d]) => [k, n, d]),
        ) +
        '</div>') +
    '</section>' +
    '<section class="roesec">' +
    '<div class="roet"><span>情境三 · 門扇通行與上鎖房門處置</span><span class="sub">控制火場進氣流徑與破門節奏</span></div>' +
    '<div class="roef"><label>通過室內門後</label><div class="roeseg two">' +
    seg('doorPass', [
      ['close', '隨手關門', '無水線時自動關門侷限火煙；有水線則卡門微開'],
      ['open', '保持打開', '加快進出與撤退，但會擴大煙流路徑'],
    ]) +
    '</div></div>' +
    '<div class="roef"><label>遇室內上鎖房門</label><div class="roeseg four">' +
    seg('doorLock', [
      ['knock', '敲門呼叫', '先呼叫屋內解鎖，無人應門再待機回報'],
      ['lock', '破壞門鎖', '標準破鎖工具開門，保留門扇可再關閉'],
      ['panel', '破壞門板', '快速破板搶入，但門扇全毀且爆燃風險高'],
      ['hold', '待機回報', '暫停前進並標記門鎖，待指揮官指示'],
    ]) +
    '</div></div>' +
    roeLoreQuote('「隨手關門。我看過太多次門沒關，火從走廊追上來。」「破鎖不破板，門還能關。」') +
    '</section>' +
    '<section class="roesec">' +
    '<div class="roet"><span>情境四 · 入室戰術與高溫防呆</span><span class="sub">平衡推進速度與爆燃防護</span></div>' +
    '<div class="roeseg two">' +
    seg('entryMode', [
      ['force', '破壞進入', '快速開門進攻；悶燒缺氧區爆燃風險高'],
      ['dctrl', '門控進入', '開關門脈衝冷卻煙層後入室，顯著防爆燃'],
    ]) +
    '</div>' +
    '<div class="roerow"><div><b>門把發燙自動門控入室</b><div class="sub">偵測緊閉門後高溫時自動切換為門控脈衝入室</div></div>' +
    '<button class="roetog' +
    (cfg.hotAutoDctrl ? ' on' : '') +
    '" data-roetog="hotAutoDctrl">' +
    (cfg.hotAutoDctrl ? '自動啟動' : '關閉') +
    '</button></div>' +
    '</section>' +
    '</div>' +
    '</div>' +
    '</div>'
  );
}
function roeRender() {
  const el = document.getElementById('roe');
  if (!el) return;
  el.classList.toggle('open', roeOn);
  if (roeOn) el.innerHTML = roeHTML();
}
(function () {
  const el = document.getElementById('roe');
  if (!el) return;
  el.addEventListener('click', (e) => {
    if (e.target === el) {
      roeClose();
      return;
    }
    const b = evEl(e).closest(
      '[data-roeclose],[data-roescope],[data-roepre],[data-roetog],[data-roeset],[data-roemove],[data-roestaff],[data-roeact]',
    );
    if (!b) return;
    const D = b.dataset;
    if (D.roeclose) {
      roeClose();
      return;
    }
    if (D.roescope) {
      roeScope = D.roescope;
      roeRender();
      return;
    }
    const { cfg, inc, B, isInc } = roeTargetCfg();
    if (D.roepre) {
      const pr = ROE_PRESETS.find((p) => p.id === D.roepre);
      if (pr) {
        Object.assign(cfg, pr.v);
        if (isInc && B) {
          B.roe = cfg.entryMode;
          B.roeSet = 1;
          if (cfg.autoIcp) B.icpOff = 0;
          tacSyncFoam(B);
        }
        if (!isInc) saveRoe();
        if (isInc && inc) radio(inc, '指揮官', '本案 ROE 已切換為「' + pr.n + '」方案。');
        msg = '已套用 ROE 方案：' + pr.n;
      }
    }
    if (D.roetog) {
      cfg[D.roetog] = !cfg[D.roetog];
      if (isInc && B && D.roetog === 'autoIcp' && cfg.autoIcp) B.icpOff = 0;
      if (!isInc) saveRoe();
      if (isInc && inc)
        radio(
          inc,
          '指揮官',
          '本案 ROE 變更：' +
            (D.roetog === 'autoIcp'
              ? '指揮車到場自動開站 ' + (cfg.autoIcp ? '開啟' : '關閉')
              : '門把發燙自動門控 ' + (cfg.hotAutoDctrl ? '開啟' : '關閉')) +
            '。',
        );
    }
    if (D.roeset) {
      const [fld, val] = D.roeset.split(':');
      cfg[fld] = val;
      if (isInc && B && fld === 'entryMode') {
        B.roe = val;
        B.roeSet = 1;
      }
      if (isInc && B && fld === 'foamPolicy') tacSyncFoam(B);
      if (!isInc) saveRoe();
      if (isInc && inc) {
        const lbl = {
          foamPolicy: { auto: '泡沫瞄：依火種自動啟用', always: '泡沫瞄：全程泡沫', off: '泡沫瞄：禁用泡沫' },
          doorPass: { close: '隨手關門（無水線卡門）', open: '保持打開' },
          doorLock: { knock: '敲門呼叫', lock: '破壞門鎖', panel: '破壞門板', hold: '待機回報' },
          entryMode: { force: '破壞進入', dctrl: '門控進入' },
        };
        radio(inc, '指揮官', '本案 ROE 更新：' + ((lbl[fld] && lbl[fld][val]) || val) + '。');
      }
    }
    if (D.roestaff) {
      const k = D.roestaff;
      cfg.staffEn[k] = !(cfg.staffEn[k] !== false);
      if (isInc && B && B.staffOff && cfg.staffEn[k]) delete B.staffOff[k];
      if (!isInc) saveRoe();
    }
    if (D.roemove) {
      const [k, dir] = D.roemove.split(':'),
        i = cfg.staffOrder.indexOf(k),
        j = i + +dir;
      if (i >= 0 && j >= 0 && j < cfg.staffOrder.length) {
        const tmp = cfg.staffOrder[i];
        cfg.staffOrder[i] = cfg.staffOrder[j];
        cfg.staffOrder[j] = tmp;
      }
      if (!isInc) saveRoe();
    }
    if (D.roeact) {
      if (D.roeact === 'toGlobal' && isInc) {
        ROE_GLOBAL = roeClone(cfg);
        saveRoe();
        msg = '已將本案 ROE 存為全域預設';
      } else if (D.roeact === 'fromGlobal' && isInc && B) {
        const g = (B.roeCfg = roeClone(ROE_GLOBAL));
        B.roe = g.entryMode;
        tacSyncFoam(B);
        msg = '已還原全域預設 ROE';
      } else if (D.roeact === 'applyInc' && !isInc) {
        const ci = roeCurInc();
        if (ci && ci.tac) {
          const g = (ci.tac.roeCfg = roeClone(ROE_GLOBAL));
          ci.tac.roe = g.entryMode;
          tacSyncFoam(ci.tac);
          msg = '已將全域 ROE 套用至本案';
        }
      } else if (D.roeact === 'resetDef') {
        ROE_GLOBAL = roeClone(ROE_DEF);
        saveRoe();
        msg = '已恢復出廠預設 ROE';
      }
    }
    if (TAC.open) {
      tTopH = tBotH = '';
      tacUI();
    }
    roeRender();
  });
})();
