// 快捷鍵速查表、介面密度設定與音效面板事件綁定（按 ? 或點擊頂欄／戰術頂列「?」開啟，Esc 關閉）

import {
  SFX,
  getSfxPopOn,
  sfxAlert,
  sfxBreach,
  sfxCall,
  sfxClear,
  sfxLowAir,
  sfxPasskey,
  sfxPopClose,
  sfxPopRender,
  sfxPtt,
  sfxRadio,
  sfxSetMaster,
  sfxSetVol,
  sfxSyncHeaderBtn,
  sfxToggleChannel,
  sfxUnlock,
} from '../core/sfx';
import { chatSay } from '../core/chatter';
import { uiDensityGet, uiDensityToggle } from './density';
import { getUiHost } from './host';

/** 作者贊助頁 */
export const KOFI_URL = 'https://ko-fi.com/F0H32BQUSS';

let helpOnState = false;
let helpBound = false;
let closePaletteHook: (() => void) | null = null;

export function registerPaletteCloseHook(fn: () => void): void {
  closePaletteHook = fn;
}

function escHtml(s: unknown): string {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function evTargetEl(e: Event): Element | null {
  const t = e.target;
  if (!t) return null;
  if (typeof Element !== 'undefined' && t instanceof Element) return t;
  const maybeNode = t as { parentElement?: Element | null };
  return maybeNode.parentElement ?? null;
}

export function getHelpOn(): boolean {
  return helpOnState;
}

export function setHelpOn(v: boolean): void {
  helpOnState = Boolean(v);
}

export function helpOpen(): void {
  helpOnState = true;
  sfxPopClose();
  if (closePaletteHook) closePaletteHook();
  helpRender();
}

export function helpClose(): void {
  if (!helpOnState) return;
  helpOnState = false;
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
  const el = document.getElementById('helpModal');
  if (el) el.classList.remove('open');
}

export function helpToggle(): void {
  if (helpOnState) helpClose();
  else helpOpen();
}

function helpRow(keys: string, label: string): string {
  const ks = keys
    .split('|')
    .map((k) => '<kbd>' + escHtml(k) + '</kbd>')
    .join('<span class="sub">／</span>');
  return '<div class="hlpr"><span class="hlpk">' + ks + '</span><span>' + escHtml(label) + '</span></div>';
}

function helpTacCmdHTML(): string {
  const tacGrp = getUiHost()?.getTacGroups();
  if (!tacGrp || !tacGrp.length) return '';
  let h = '';
  for (const [grp, items] of tacGrp) {
    const withKey = items.filter((o) => Boolean(o[2]));
    if (!withKey.length) continue;
    h +=
      '<div class="hlpg"><div class="hlpgt">' +
      escHtml(grp) +
      '</div><div class="hlpcmds">' +
      withKey
        .map(
          (o) =>
            '<span class="hlpc" title="' +
            escHtml(o[3] || '') +
            '"><kbd>' +
            escHtml(o[2]) +
            '</kbd>' +
            escHtml(o[1]) +
            '</span>',
        )
        .join('') +
      '</div></div>';
  }
  return h;
}

export function helpHTML(): string {
  const inTac = Boolean(getUiHost()?.isTacOpen());
  const compact = uiDensityGet() === 'compact';
  return (
    '<div class="hlpbox" role="dialog" aria-label="快捷鍵速查表">' +
    '<div class="roehd"><div><b style="font-size:15px">⌨ 快捷鍵與操作速查表</b>' +
    '<div class="sub">隨時按 <kbd>?</kbd> 開關此視窗，按 <kbd>Ctrl+K</kbd> 開啟快速指揮面板，按 <kbd>Esc</kbd> 關閉</div></div>' +
    '<div style="display:flex;align-items:center;gap:6px">' +
    '<button data-uidensity="1" title="切換資訊密度：標準模式／緊湊模式">密度：' +
    (compact ? '緊湊' : '標準') +
    '</button>' +
    '<a class="kofi" href="' +
    KOFI_URL +
    '" target="_blank" rel="noopener" title="本遊戲免費遊玩；喜歡的話可以請作者喝杯咖啡">☕ 贊助作者</a>' +
    '<button data-guide="restart" title="從頭顯示新手引導卡片">新手引導</button>' +
    '<button data-helpclose="1">關閉 (Esc)</button></div></div>' +
    '<div class="hlpgrid">' +
    '<div class="roesec"><div class="roet"><span>指揮中心（戰略畫面）</span><span class="sub">' +
    (inTac ? '返回指揮中心時生效' : '目前畫面') +
    '</span></div>' +
    helpRow('Ctrl+K|⌘K', '開啟快速指揮面板（搜尋案件、車輛與操作）') +
    helpRow('Space', '暫停／繼續模擬時間') +
    helpRow(
      '+ / -',
      '戰略速度 1×／2×／4×（新進線、現場請求、MAYDAY、災害時自動回到 1×；自動派遣開啟時一般進線不降速）',
    ) +
    helpRow('↑|↓', '快速切換左側進線案件') +
    helpRow('R', '開啟作戰規則（ROE）設定中心') +
    helpRow('?', '開啟／關閉快捷鍵速查表') +
    helpRow('Esc', '關閉目前彈窗（指令面板／ROE／改裝／速查／音效）') +
    '</div>' +
    '<div class="roesec"><div class="roet"><span>戰術指揮（現場導覽與選組）</span><span class="sub">' +
    (inTac ? '目前畫面' : '進入戰術畫面時生效') +
    '</span></div>' +
    helpRow('左鍵', '選取：點小組選組、拖曳框選多組、點房間看房況') +
    helpRow(
      '右鍵',
      '指示：點房間或道路，列出這一組能做的事，最上面是推薦行動，其他依類別收在子選單；點看板上的小組牌，則是換裝、RIT 等不用選地點的指令',
    ) +
    helpRow('1–9', '依編號快速選取現場小組') +
    helpRow('Tab', '多區指揮切換下一個分區；單區時選取下一個閒置小組') +
    helpRow('Shift+Tab|`', '快速循環選取尚未指派任務的閒置小組') +
    helpRow('[|]|PgUp|PgDn', '切換檢視樓層（往下一層／往上一層）') +
    helpRow('Space', '暫停／繼續戰術時間') +
    helpRow('Esc', '依序關閉右鍵選單 → 取消待點指令 → 取消釘選空間 → 返回指揮中心') +
    '</div></div>' +
    '<div class="roesec"><div class="roet"><span>戰術指令快捷鍵</span><span class="sub">先選小組再按鍵，再點空間</span></div>' +
    '<div class="hlpgrps">' +
    helpTacCmdHTML() +
    '</div></div>' +
    '<div class="roesec"><div class="roet"><span>實戰指揮小技巧</span></div>' +
    '<ul class="hlptips">' +
    '<li><b>快速指揮面板（Ctrl+K）</b>：可即時輸入關鍵字定位任何進行中案件、分隊車輛呼號（如「成德11」），或一鍵開啟局本部、名冊與切換介面密度。</li>' +
    '<li><b>局本部待辦徽章</b>：頂欄「局本部」與各科分頁會標示待審捐贈、火災預防裁量難題／火調與特殊日應變提醒。</li>' +
    '<li><b>戰術內增援與送醫返回</b>：切到戰術側欄「概況」可直接叫 110、電力公司斷電、跨縣市支援，也能勾選救護車「完成後返回現場」。</li>' +
    '<li><b>火勢撲滅快速收尾</b>：側欄頂端「結案條件」會即時列出尚欠項目；威脅排除後可點「一鍵自動收尾」或「交給轄區分隊善後」。</li>' +
    '<li><b>管理暫停切換</b>：開啟秘書室、會計室、購車或改裝中心時預設自動暫停，可在該頁頂端切換為時間持續進行。</li>' +
    '</ul></div>' +
    '<div class="sub hlpfoot">本遊戲免費遊玩，採非商用授權（PolyForm Noncommercial 1.0.0），歡迎分享與改作，但請勿拿去販售。喜歡的話可以到 <a href="' +
    KOFI_URL +
    '" target="_blank" rel="noopener">Ko-fi</a> 請作者喝杯咖啡 ☕</div></div>'
  );
}

export function helpRender(): void {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
  const el = document.getElementById('helpModal');
  if (!el) return;
  if (!helpOnState) {
    el.classList.remove('open');
    return;
  }
  el.innerHTML = helpHTML();
  el.classList.add('open');
}

export function initHelpAndSfxUI(): void {
  if (helpBound || typeof document === 'undefined') return;
  helpBound = true;

  const el = typeof document.getElementById === 'function' ? document.getElementById('helpModal') : null;
  if (el) {
    el.addEventListener('click', (e) => {
      const target = evTargetEl(e);
      if (target?.closest('[data-uidensity]')) {
        uiDensityToggle();
        helpRender();
        return;
      }
      if (e.target === el || target?.closest('[data-helpclose]')) {
        helpClose();
      }
    });
  }

  const sp = typeof document.getElementById === 'function' ? document.getElementById('sfxPop') : null;
  if (sp) {
    sp.addEventListener('click', (e) => {
      const b = evTargetEl(e)?.closest('[data-sfxclose],[data-sfxmaster],[data-sfxtog],[data-sfxtest]') as
        HTMLElement | null | undefined;
      if (!b) return;
      const D = b.dataset;
      if (D.sfxclose) {
        sfxPopClose();
        return;
      }
      if (D.sfxmaster) {
        sfxSetMaster(!SFX.on);
        sfxPopRender();
        sfxSyncHeaderBtn();
        getUiHost()?.syncTacTop();
        return;
      }
      if (D.sfxtog) {
        sfxToggleChannel(D.sfxtog);
        sfxPopRender();
        sfxSyncHeaderBtn();
        getUiHost()?.syncTacTop();
        return;
      }
      if (D.sfxtest) {
        sfxUnlock();
        const prevCd = SFX.cd[D.sfxtest];
        SFX.cd[D.sfxtest] = 0;
        if (D.sfxtest === 'call') sfxCall(2, '火警');
        else if (D.sfxtest === 'alert') sfxAlert('danger');
        else if (D.sfxtest === 'ptt') sfxPtt('order');
        else if (D.sfxtest === 'chat') chatSay('指揮官', '各單位注意，二樓搜索完畢，準備轉移至三樓。');
        else if (D.sfxtest === 'mayday')
          chatSay('成德11', 'MAYDAY！二樓出現閃燃、同仁殘壓不足請求立即支援！', { stress: 2 });
        else if (D.sfxtest === 'st_fire') {
          const fn = (globalThis as { sfxStationBell?: (k: string) => void }).sfxStationBell;
          if (typeof fn === 'function') fn('st_fire');
        } else if (D.sfxtest === 'st_ems') {
          const fn = (globalThis as { sfxStationBell?: (k: string) => void }).sfxStationBell;
          if (typeof fn === 'function') fn('st_ems');
        } else if (D.sfxtest === 'passkey') sfxPasskey();
        else if (D.sfxtest === 'radio') sfxRadio(1);
        else if (D.sfxtest === 'lowair') sfxLowAir();
        else if (D.sfxtest === 'breach') sfxBreach();
        else if (D.sfxtest === 'clear') sfxClear();
        if (!SFX.cd[D.sfxtest]) SFX.cd[D.sfxtest] = prevCd || 0;
      }
    });

    sp.addEventListener('input', (e) => {
      const t = e.target as HTMLInputElement | null;
      if (t && t.id === 'sfxVol') {
        sfxSetVol(+t.value / 100);
        const lb = sp.querySelector('.sfxvol b');
        if (lb) lb.textContent = Math.round(SFX.vol * 100) + '%';
      }
    });
  }

  if (typeof document.addEventListener === 'function') {
    document.addEventListener('pointerdown', (e) => {
      if (!getSfxPopOn()) return;
      const t = evTargetEl(e);
      if (t && (t.closest('#sfxPop') || t.closest('#btnSfx') || t.closest('[data-tsfx]'))) return;
      sfxPopClose();
    });
  }
}
