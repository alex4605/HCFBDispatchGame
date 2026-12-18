// 快速指揮面板（Ctrl+K / ⌘K 或頂欄「搜尋」開啟）：即時檢索進行中案件、分隊車輛與常用指揮操作

import { sfxPopClose, sfxPopToggle } from '../core/sfx';
import { uiDensityGet, uiDensityToggle } from './density';
import { helpClose, helpOpen, registerPaletteCloseHook } from './help';
import { getUiHost } from './host';
import { uiToast } from './toast';

interface CommandItem {
  group: string;
  title: string;
  subtitle: string;
  badge: string;
  keywords: string;
  run: () => void;
}

let cmdPaletteOnState = false;
let cmdQuery = '';
let cmdActiveIdx = 0;
let cmdItems: CommandItem[] = [];
let cmdBound = false;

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

function matchesQuery(item: CommandItem, terms: string[]): boolean {
  if (!terms.length) return true;
  const hay = `${item.title} ${item.subtitle} ${item.badge} ${item.keywords}`.toLowerCase();
  for (const term of terms) {
    if (!hay.includes(term)) return false;
  }
  return true;
}

function buildCommandItems(query: string): CommandItem[] {
  const host = getUiHost();
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const items: CommandItem[] = [];

  if (host) {
    const incs = host.getIncidents();
    for (const inc of incs) {
      const catTag = inc.isDuty ? '公務' : inc.cat || '案件';
      const lvTag = inc.lvl > 0 ? ` ${inc.lvl}級` : '';
      items.push({
        group: '進行中案件',
        title: `${inc.title}${inc.urgent ? ' · 待派遣' : ''}`,
        subtitle: inc.addr || '定位至案件現場',
        badge: `${catTag}${lvTag}`,
        keywords: `${inc.id} ${inc.title} ${inc.addr} ${catTag} 案件 勤務`,
        run: () => {
          if (inc.isDuty) host.selectDuty(inc.id);
          else host.selectIncident(inc.id);
          uiToast('已定位案件', `${inc.title}（${inc.addr || '現場'}）`, 'info', 2000);
        },
      });
    }
  }

  const compact = uiDensityGet() === 'compact';
  const paused = host ? host.isPaused() : false;
  const heatOn = host ? host.isHeatOn() : false;
  const trafficOn = host?.isTrafficOn ? host.isTrafficOn() : false;
  const actions: CommandItem[] = [
    {
      group: '常用指令',
      title: paused ? '繼續模擬時間' : '暫停模擬時間',
      subtitle: '切換指揮中心勤務時鐘執行狀態',
      badge: 'Space',
      keywords: 'pause resume 暫停 繼續 時間',
      run: () => {
        const next = host?.togglePause();
        uiToast(next ? '模擬已暫停' : '模擬已繼續', undefined, 'info', 1800);
      },
    },
    {
      group: '常用指令',
      title: '開啟局本部管理面板',
      subtitle: '指揮中心人力、秘書室、會計室、火災預防、民力與督察室',
      badge: 'HQ',
      keywords: 'hq 局本部 秘書 會計 預防 民力 督察 統計',
      run: () => {
        host?.openHq();
      },
    },
    {
      group: '常用指令',
      title: '開啟／關閉分隊名冊',
      subtitle: '檢視各分隊車輛狀態燈號、位置與待命配置',
      badge: '名冊',
      keywords: 'roster 名冊 分隊 車輛 狀態',
      run: () => {
        host?.toggleRoster();
      },
    },
    {
      group: '常用指令',
      title: '開啟作戰規則（ROE）設定中心',
      subtitle: '快捷戰術方案、泡沫策略、自動開站與門控規則',
      badge: 'R',
      keywords: 'roe 規則 策略 方案 自動',
      run: () => {
        host?.openRoe();
      },
    },
    {
      group: '常用指令',
      title: '開啟車輛改裝中心',
      subtitle: '檢視與客製各分隊車輛裝備與性能模組',
      badge: '改裝',
      keywords: 'garage 改裝 車庫 裝備 升級',
      run: () => {
        host?.openGarage();
      },
    },
    {
      group: '常用指令',
      title: trafficOn ? '關閉即時路況與壅塞圖層' : '顯示即時路況與壅塞圖層',
      subtitle: '於全市地圖疊加道路壅塞色帶、尖峰車流與事故回堵熱點',
      badge: trafficOn ? 'ON' : 'OFF',
      keywords: 'traffic jam road 路況 塞車 車流 壅塞 回堵 交通',
      run: () => {
        host?.toggleTraffic?.();
      },
    },
    {
      group: '常用指令',
      title: heatOn ? '關閉歷史案件熱區圖層' : '顯示歷史案件熱區圖層',
      subtitle: '於全市地圖疊加歷史案件熱點與分隊負荷',
      badge: heatOn ? 'ON' : 'OFF',
      keywords: 'heat 熱區 圖層 地圖',
      run: () => {
        const on = host?.toggleHeat();
        uiToast('案件熱區圖層', on ? '已開啟熱區疊圖' : '已關閉熱區疊圖', 'info', 2000);
      },
    },
    {
      group: '常用指令',
      title: '交換全市地圖與現場畫面位置',
      subtitle: '放大現場微觀視圖或恢復全市地圖主視角',
      badge: '⇄',
      keywords: 'swap 交換 視角 地圖 現場',
      run: () => {
        host?.swapView();
      },
    },
    {
      group: '常用指令',
      title: compact ? '切換為標準介面密度' : '切換為緊湊介面密度',
      subtitle: compact ? '目前：緊湊模式（高資訊密度）' : '目前：標準模式（適合大螢幕閱讀）',
      badge: compact ? '緊湊' : '標準',
      keywords: 'density compact comfortable 密度 緊湊 標準 排版',
      run: () => {
        uiDensityToggle();
      },
    },
    {
      group: '常用指令',
      title: '開啟音效與警示設定',
      subtitle: '調整主音量、119 進線鈴、無線電通聯與現場警笛',
      badge: 'SFX',
      keywords: 'sfx audio sound 音效 音量 靜音 警笛',
      run: () => {
        sfxPopToggle();
      },
    },
    {
      group: '常用指令',
      title: '開啟快捷鍵與操作速查表',
      subtitle: '檢視戰略與戰術模式全部鍵盤熱鍵',
      badge: '?',
      keywords: 'help shortcut 說明 快捷鍵 速查',
      run: () => {
        helpOpen();
      },
    },
  ];

  for (const act of actions) {
    items.push(act);
  }

  if (host) {
    const units = host.getUnits();
    const matchedUnits: CommandItem[] = [];
    for (const u of units) {
      const entry: CommandItem = {
        group: '車輛與分隊定位',
        title: `${u.cs} · ${u.typeName}`,
        subtitle: `${u.stationName || '直屬單位'} — 目前狀態：${u.statusLabel}`,
        badge: u.statusLabel,
        keywords: `${u.cs} ${u.code} ${u.typeName} ${u.stationName} ${u.statusLabel} ${u.status} 車輛 分隊`,
        run: () => {
          host.focusUnit(u.id);
          uiToast('已定位車輛', `${u.cs}（${u.typeName} · ${u.statusLabel}）`, 'info', 2000);
        },
      };
      if (matchesQuery(entry, terms)) {
        matchedUnits.push(entry);
      }
    }
    const unitCap = terms.length ? 10 : 5;
    for (let i = 0; i < Math.min(matchedUnits.length, unitCap); i++) {
      items.push(matchedUnits[i]);
    }
  }

  return items.filter((item) => matchesQuery(item, terms));
}

function renderListHTML(): string {
  if (!cmdItems.length) {
    return '<div class="cmdempty">找不到符合「' + escHtml(cmdQuery) + '」的案件、車輛或指令</div>';
  }
  let html = '';
  let lastGroup = '';
  for (let i = 0; i < cmdItems.length; i++) {
    const it = cmdItems[i];
    if (it.group !== lastGroup) {
      lastGroup = it.group;
      html += '<div class="cmdgrp">' + escHtml(it.group) + '</div>';
    }
    html +=
      '<button type="button" class="cmdrow' +
      (i === cmdActiveIdx ? ' act' : '') +
      '" data-cmdidx="' +
      i +
      '" role="option" aria-selected="' +
      (i === cmdActiveIdx ? 'true' : 'false') +
      '"><span class="cmdrow-main"><span class="cmdrow-t">' +
      escHtml(it.title) +
      '</span><span class="cmdrow-s">' +
      escHtml(it.subtitle) +
      '</span></span><span class="cmdrow-r">' +
      escHtml(it.badge) +
      '</span></button>';
  }
  return html;
}

function refreshListOnly(): void {
  cmdItems = buildCommandItems(cmdQuery);
  if (cmdActiveIdx >= cmdItems.length) cmdActiveIdx = Math.max(0, cmdItems.length - 1);
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
  const host = document.getElementById('cmdList');
  if (!host) return;
  host.innerHTML = renderListHTML();
  const activeEl = host.querySelector('.cmdrow.act') as HTMLElement | null;
  if (activeEl && typeof activeEl.scrollIntoView === 'function') {
    activeEl.scrollIntoView({ block: 'nearest' });
  }
}

function executeIndex(idx: number): void {
  const item = cmdItems[idx];
  if (!item) return;
  cmdPaletteClose();
  item.run();
}

function renderPaletteShell(): void {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
  const el = document.getElementById('cmdPalette');
  if (!el) return;
  if (!cmdPaletteOnState) {
    el.classList.remove('open');
    el.setAttribute('aria-hidden', 'true');
    return;
  }
  cmdItems = buildCommandItems(cmdQuery);
  cmdActiveIdx = 0;
  el.innerHTML =
    '<div class="cmdbox" role="dialog" aria-modal="true" aria-label="快速指揮面板">' +
    '<div class="cmdhd">' +
    '<input id="cmdInput" type="search" autocomplete="off" spellcheck="false" placeholder="搜尋進行中案件、車輛呼號（如 成德11）或指令…" value="' +
    escHtml(cmdQuery) +
    '">' +
    '<button type="button" data-cmdclose="1">Esc</button>' +
    '</div>' +
    '<div id="cmdList" class="cmdlist" role="listbox">' +
    renderListHTML() +
    '</div>' +
    '<div class="cmdft">' +
    '<span><kbd>↑</kbd><kbd>↓</kbd> 選擇　<kbd>Enter</kbd> 執行</span>' +
    '<span><kbd>Ctrl+K</kbd> 開關面板</span>' +
    '</div></div>';
  el.classList.add('open');
  el.setAttribute('aria-hidden', 'false');
  const inp = document.getElementById('cmdInput') as HTMLInputElement | null;
  if (inp && typeof inp.focus === 'function') {
    inp.focus();
    inp.select();
  }
}

export function getCmdPaletteOn(): boolean {
  return cmdPaletteOnState;
}

export function setCmdPaletteOn(v: boolean): void {
  if (v) cmdPaletteOpen();
  else cmdPaletteClose();
}

export function cmdPaletteOpen(): void {
  cmdPaletteOnState = true;
  cmdQuery = '';
  cmdActiveIdx = 0;
  sfxPopClose();
  helpClose();
  renderPaletteShell();
}

export function cmdPaletteClose(): void {
  if (!cmdPaletteOnState) return;
  cmdPaletteOnState = false;
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
  const el = document.getElementById('cmdPalette');
  if (el) {
    el.classList.remove('open');
    el.setAttribute('aria-hidden', 'true');
  }
}

export function cmdPaletteToggle(): void {
  if (cmdPaletteOnState) cmdPaletteClose();
  else cmdPaletteOpen();
}

export function initCmdPalette(): void {
  if (cmdBound || typeof document === 'undefined') return;
  cmdBound = true;
  registerPaletteCloseHook(cmdPaletteClose);

  const trigger = typeof document.getElementById === 'function' ? document.getElementById('btnCmd') : null;
  if (trigger) {
    trigger.addEventListener('click', () => {
      cmdPaletteToggle();
    });
  }

  const root = typeof document.getElementById === 'function' ? document.getElementById('cmdPalette') : null;
  if (root) {
    root.addEventListener('click', (e) => {
      const target = evTargetEl(e);
      if (e.target === root || target?.closest('[data-cmdclose]')) {
        cmdPaletteClose();
        return;
      }
      const row = target?.closest('[data-cmdidx]') as HTMLElement | null | undefined;
      if (row && row.dataset.cmdidx !== undefined) {
        executeIndex(Number(row.dataset.cmdidx));
      }
    });

    root.addEventListener('input', (e) => {
      const inp = e.target as HTMLInputElement | null;
      if (!inp || inp.id !== 'cmdInput') return;
      cmdQuery = inp.value;
      cmdActiveIdx = 0;
      refreshListOnly();
    });
  }

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener(
      'keydown',
      (e: KeyboardEvent) => {
        if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
          e.preventDefault();
          e.stopImmediatePropagation();
          cmdPaletteToggle();
          return;
        }
        if (!cmdPaletteOnState) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          cmdPaletteClose();
          return;
        }
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (cmdItems.length) {
            cmdActiveIdx = (cmdActiveIdx + 1) % cmdItems.length;
            refreshListOnly();
          }
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (cmdItems.length) {
            cmdActiveIdx = (cmdActiveIdx - 1 + cmdItems.length) % cmdItems.length;
            refreshListOnly();
          }
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (cmdItems.length) executeIndex(cmdActiveIdx);
        }
      },
      true,
    );
  }
}
