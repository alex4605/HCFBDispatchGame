// TypeScript ES Module 核心入口：在既有傳統腳本載入前完成亂數、音效、無線電通聯、DOM 與現代化 UI 模組初始化與橋接

import './core/storage-migrate';
import { installCoreBridge } from './bridge';
import { initRngFromUrl } from './core/rng';
import { initSfx, registerChatFlush } from './core/sfx';
import { chatFlush } from './core/chatter';
import { initUiDensity } from './ui/density';
import { initHelpAndSfxUI } from './ui/help';
import { initCmdPalette } from './ui/cmd-palette';

registerChatFlush(chatFlush);
initRngFromUrl();
initSfx();
installCoreBridge();
initUiDensity();
initHelpAndSfxUI();
initCmdPalette();
