// 核心互動自動化回歸測試（零外部相依，以 Node VM + 互動式 DOM/Canvas 測試殼執行真實 dist/app.bundle.js）
// 涵蓋：戰略路況車流與塞車改道、派遣與局本部／名冊／ROE／改裝、歷史性案件雙動線／警力增援／醫療站併車順位／防誤觸退出、Ctrl+K 指令面板、介面密度、通知中心、手機版分頁切換與確定性驗證
// 測試殼在 tests/interact/harness.js，各主題測試在 tests/interact/*.js；新測試加在最後一個檔案或新開一個主題檔
'use strict';

const { summary } = require('./interact/harness');

require('./interact/01-core');
require('./interact/02-opinion-tac');
require('./interact/03-ems');
require('./interact/04-hq');
require('./interact/05-ops');
require('./interact/06-duty');
require('./interact/07-scene-lore');
require('./interact/08-staffing');
require('./interact/09-rtf-hazard');
require('./interact/10-stn-daily');
require('./interact/11-gear-talk');
require('./interact/12-kind-refs');
require('./interact/13-rep');
require('./interact/14-map');
require('./interact/15-field-ops');
require('./interact/16-ems-emoc');
require('./interact/17-road-crash');
require('./interact/18-hospital');
require('./interact/19-road-motion');
require('./interact/20-hosp-ward');
require('./interact/21-hosp-social');
require('./interact/22-pol-hq');
require('./interact/23-places');
require('./interact/24-world-map');
require('./interact/25-site-art');
require('./interact/26-hist-flow');
require('./interact/27-map-cam');
require('./interact/28-civ-figure');
require('./interact/29-people-looks');
require('./interact/30-hosp-flow');
require('./interact/31-water-plan');
require('./interact/32-map-fly');
require('./interact/33-flow-cam');

summary();
require('./interact/34-arr-guide');
require('./interact/35-tac-layout');
