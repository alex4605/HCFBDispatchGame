// 載入畫面：把建城、還原車隊這些費時的工作拆成一步步做，步驟之間讓瀏覽器更新進度；開機與讀取存檔共用
'use strict';
/** 載入畫面後三個階段各有幾步，對應 buildSteps、resetSteps 與 bootSteps 裡的 yield */
const BOOT_N = { city: 9, fleet: 3, title: 2 };
/** 讀取存檔的步數，對應 saveLoadSteps 裡的 yield */
const LOAD_N = { city: 9, fleet: 4, title: 1 };
/** 等畫面真的更新過再做；分頁在背景時 rAF 不會來，改由計時器接手 @param {() => void} fn */
function afterPaint(fn) {
  let on = false;
  const next = () => {
    if (on) return;
    on = true;
    fn();
  };
  requestAnimationFrame(() => setTimeout(next));
  setTimeout(next, 250);
}
/**
 * 逐步執行；離上次更新畫面不久就直接接著做，速度快的電腦不會因此變慢
 * @template T @param {Generator<[string, string], T>} it @param {Record<string, number>} N @param {(v: T) => void} end
 */
function stepsRun(it, N, end) {
  const n = /** @type {Record<string, number>} */ ({});
  let shown = 0;
  const go = () => {
    shown = performance.now();
    for (;;) {
      const r = it.next();
      if (r.done) return end(r.value);
      const [k, tx] = /** @type {[string, string]} */ (r.value);
      n[k] = (n[k] || 0) + 1;
      if (window.hcfbBoot) window.hcfbBoot.stage(k, (n[k] - 1) / N[k], tx);
      if (document.hidden || performance.now() - shown < 24) continue;
      return afterPaint(go);
    }
  };
  afterPaint(go);
}
/** 玩家按下讀取存檔：顯示載入畫面，一步步重建城市；做完才關掉選單、接著玩 @type {typeof saveLoad} */
function saveLoadShow(v, slot, from) {
  if (booting) return '讀取中';
  booting = true;
  if (window.hcfbBoot) window.hcfbBoot.again();
  stepsRun(saveLoadSteps(v, slot, from), LOAD_N, (err) => {
    if (err) saveUi();
    else if (TITLE.on) titleClose();
    else {
      dirty();
      ui();
    }
    // 第一張地圖最費時，畫好、也真的顯示出來才收起載入畫面，主迴圈接著跑
    if (cw > 0 && ch > 0) draw();
    afterPaint(() =>
      afterPaint(() => {
        booting = false;
        if (window.hcfbBoot) window.hcfbBoot.done();
      }),
    );
  });
  return '讀取中';
}
