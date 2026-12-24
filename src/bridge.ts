// 將已完成 TypeScript ES Module 化的底層模組橋接至全域命名空間，
// 讓尚未遷移的傳統腳本（js/**/*.js）可無縫存取且維持可變狀態同步。

import { RNG_QS, getRngSeed, getRngState, rng, rngFresh, rngSeed, setRngSeedVal, setRngStateVal } from './core/rng';
import {
  SFX,
  SFX_PASSKEY_SPEC,
  SFX_PTT_SPEC,
  getSfxPopOn,
  setSfxPopOn,
  sfxAlert,
  sfxBreach,
  sfxCall,
  sfxRingNotes,
  sfxRings,
  sfxClear,
  sfxCtx,
  sfxLowAir,
  sfxPasskey,
  sfxPopClose,
  sfxPopHTML,
  sfxPopToggle,
  sfxPtt,
  sfxRadio,
  sfxRescue,
  sfxSyncHeaderBtn,
  sfxWater,
} from './core/sfx';
import { sfxAmbTick } from './core/sfx-amb';
import { sfxCat, sfxDog, sfxFlashbang, sfxGun } from './core/sfx-arms';
import { sfxSmokeChirp } from './core/sfx-amb-scene';
import { sfxAmbMuffle } from './core/sfx-amb-core';
import { sfxBlast, sfxCollapse, sfxQuake, sfxRollDoor } from './core/sfx-blast';
import { sfxFireEvt } from './core/sfx-fire';
import {
  sfxAmbDoor,
  sfxBackdraft,
  sfxCutSaw,
  sfxDoorOpen,
  sfxDoorPulse,
  sfxEngineStart,
  sfxFlashover,
  sfxForceDoor,
  sfxForceWin,
  sfxGlassBurst,
  sfxHydrant,
  sfxOpenWin,
} from './core/sfx-scene';
import { CHAT, CHAT_STRESS_SPEC, chatFlush, chatSay, chatSpeak, chatStress } from './core/chatter';
import { $, escHtml, morph } from './ui/dom';
import { uiToast } from './ui/toast';
import { migrateStorageKeys } from './core/storage-migrate';
import { storageAvailable } from './core/storage';
import {
  HIST_SETUP_T,
  HIST_SV_MAX,
  HIST_SV_NO,
  histPhaseAdvance,
  histRdy,
  histSvActive,
  histSvBegin,
  histSvDur,
  histSvFail,
  histSvOf,
} from './sim/hist-phase';
import { VIEW_ZOOM_MAX, attachPinch, viewClamp, viewToWorld, viewZoomAt, viewZoomNew, viewZoomed } from './ui/pinch';
import { PHONE_MQ, isPhone } from './ui/layout';
import { getSimSpeed, setSimSpeed, speedWatch, speedWatchReset, stepSimSpeed } from './sim/speed';
import { uiDensityGet, uiDensityToggle } from './ui/density';
import { registerUiHost } from './ui/host';
import { getHelpOn, helpClose, helpOpen, helpToggle, setHelpOn } from './ui/help';
import { getCmdPaletteOn, setCmdPaletteOn } from './ui/cmd-palette';
import {
  getMapTrafficOn,
  registerTrafficWorld,
  setMapTrafficOn,
  toggleMapTrafficOn,
  trafficCrashFactor,
  trafficDensityXY,
  trafficDrawMap,
  trafficHudSummary,
  trafficPhase,
  trafficRebuildGrid,
  trafficFlashMain,
  trafficFlashNodes,
  trafficSignalLamp,
  trafficSignalNodes,
  trafficSignalState,
  trafficSnapshot,
  trafficStep,
  trafficStepSignal,
  trafficTryReroute,
  trafficUnitSlow,
} from './sim/traffic';

import { ACCT_CAT, acctLog, acctSum, registerAcctState } from './sim/acct';
import { VEH_BODY, VEH_CATS, VEH_TPL_KEY } from './data/veh-catalog';
import { VEH_ITEMS } from './data/veh-items';
import { VEH_CLASSES, VEH_CLASS_CODES } from './data/veh-classes';
import { CIV_WHO, KIND_SET } from './data/kind-groups';
import { DOC_ST, EPA_ST, POL_ST } from './data/support-states';
import { CERTS, CERT_BY, CERT_CATS, CERT_TGT } from './data/certs';
import { MED } from './data/protocols-med';
import { EMS_PROTO_OLD_ID } from './data/ems-tree-combo';
import { EMS_EQUIP_REQS, EMS_PROTO_TIERS, EMS_PROTO_TREE } from './data/ems-tree';
import {
  OPINION,
  OP_CIVIC_COMMENTS,
  OP_CIVIC_NEWS,
  opAnalyzeState,
  opPlayerComment,
  opPlayerNews,
  opIncidentComment,
  opIncKind,
  opSeasonKey,
  opShortAddr,
  opUnitRoad,
  opVehicleSightingComment,
  opinionComments,
  opinionEvent,
  opinionViral,
  opinionFeedTick,
  opinionHeadlines,
  opinionReset,
  opinionStatusLevel,
  OP_REPLY_POOLS,
  opPickReply,
  opinionToggle,
  opinionUpdate,
  registerOpinionHost,
} from './opinion';
import { opLoreComment, opLoreNews } from './opinion/lore';
import { legacyActs, legacyRescue, legacyShift, rescueActs } from './ui/legacy';
import { lineAll, lineCtx, lineDays, lineFirst, lineGroup, lineOk, lineSince } from './ui/lines';
import { mailHeader, mailLetters } from './ui/mailbox';

/** 橋接至全域的唯讀常數／函式對照表（與 eslint.config.mjs 同步） */
const READONLY_EXPORTS: Record<string, unknown> = {
  CIV_WHO,
  DOC_ST,
  EPA_ST,
  POL_ST,
  KIND_SET,
  // core/rng
  rngSeed,
  rng,
  rngFresh,
  RNG_QS,
  // core/sfx
  SFX,
  sfxCtx,
  sfxCall,
  sfxRingNotes,
  sfxRings,
  sfxAlert,
  sfxRadio,
  SFX_PASSKEY_SPEC,
  sfxPasskey,
  SFX_PTT_SPEC,
  sfxPtt,
  sfxLowAir,
  sfxBreach,
  sfxFlashbang,
  sfxWater,
  sfxGlassBurst,
  sfxForceWin,
  sfxOpenWin,
  sfxForceDoor,
  sfxCutSaw,
  sfxFlashover,
  sfxBackdraft,
  sfxEngineStart,
  sfxAmbDoor,
  sfxDoorOpen,
  sfxDoorPulse,
  sfxHydrant,
  sfxGun,
  sfxDog,
  sfxCat,
  sfxSmokeChirp,
  sfxFireEvt,
  sfxBlast,
  sfxCollapse,
  sfxQuake,
  sfxRollDoor,
  sfxAmbMuffle,
  sfxAmbTick,
  sfxRescue,
  sfxClear,
  sfxSyncHeaderBtn,
  sfxPopHTML,
  sfxPopToggle,
  sfxPopClose,
  // core/chatter
  CHAT,
  CHAT_STRESS_SPEC,
  chatStress,
  chatSpeak,
  chatSay,
  chatFlush,
  // ui/dom
  $,
  esc: escHtml,
  morph,
  // ui/toast, density, host, help, cmd-palette
  uiToast,
  uiDensityGet,
  uiDensityToggle,
  migrateStorageKeys,
  registerUiHost,
  helpOpen,
  helpClose,
  helpToggle,
  // sim/traffic
  registerTrafficWorld,
  trafficRebuildGrid,
  trafficStep,
  trafficPhase,
  trafficDensityXY,
  trafficUnitSlow,
  trafficSignalState,
  trafficSignalLamp,
  trafficSignalNodes,
  trafficFlashNodes,
  trafficFlashMain,
  trafficStepSignal,
  trafficCrashFactor,
  trafficTryReroute,
  trafficHudSummary,
  trafficSnapshot,
  trafficDrawMap,
  toggleMapTrafficOn,
  // sim/acct
  ACCT_CAT,
  registerAcctState,
  acctLog,
  acctSum,
  // data（純資料表：車種、車載器材、證照、救護主訴、醫囑科技樹）
  VEH_TPL_KEY,
  VEH_CATS,
  VEH_BODY,
  VEH_ITEMS,
  VEH_CLASSES,
  VEH_CLASS_CODES,
  CERTS,
  CERT_BY,
  CERT_CATS,
  CERT_TGT,
  MED,
  EMS_PROTO_TIERS,
  EMS_EQUIP_REQS,
  EMS_PROTO_TREE,
  EMS_PROTO_OLD_ID,
  // core/storage
  storageAvailable,
  // sim/speed
  getSimSpeed,
  setSimSpeed,
  stepSimSpeed,
  speedWatch,
  speedWatchReset,
  // ui/layout
  PHONE_MQ,
  isPhone,
  // ui/pinch
  VIEW_ZOOM_MAX,
  attachPinch,
  viewClamp,
  viewToWorld,
  viewZoomAt,
  viewZoomNew,
  viewZoomed,
  // sim/hist-phase（沿用傳統腳本的 tacHist* 名稱）
  TAC_HIST_SETUP_T: HIST_SETUP_T,
  TAC_HIST_SV_MAX: HIST_SV_MAX,
  TAC_HIST_SV_NO: HIST_SV_NO,
  tacHistSvOf: histSvOf,
  tacHistRdy: histRdy,
  tacHistSvDur: histSvDur,
  histSvFail,
  histSvBegin,
  histSvActive,
  histPhaseAdvance,
  // opinion
  OPINION,
  OP_CIVIC_NEWS,
  OP_CIVIC_COMMENTS,
  opSeasonKey,
  opShortAddr,
  opUnitRoad,
  opIncidentComment,
  opIncKind,
  opVehicleSightingComment,
  opAnalyzeState,
  opPlayerComment,
  opPlayerNews,
  opinionReset,
  opinionEvent,
  opinionViral,
  opinionHeadlines,
  opinionComments,
  opLoreNews,
  opLoreComment,
  legacyActs,
  legacyRescue,
  rescueActs,
  legacyShift,
  lineAll,
  lineCtx,
  lineDays,
  lineFirst,
  lineGroup,
  lineOk,
  lineSince,
  mailLetters,
  mailHeader,
  opinionStatusLevel,
  opinionFeedTick,
  opinionUpdate,
  opinionToggle,
  OP_REPLY_POOLS,
  opPickReply,
  registerOpinionHost,
};

/** 橋接至全域的動態 getter/setter（維持原 let 變數跨腳本讀寫一致） */
const WRITABLE_ACCESSORS: Record<string, { get: () => unknown; set: (v: unknown) => void }> = {
  RNG_SEED: {
    get: () => getRngSeed(),
    set: (v) => setRngSeedVal(Number(v)),
  },
  RNG_ST: {
    get: () => getRngState(),
    set: (v) => setRngStateVal(Number(v)),
  },
  sfxPopOn: {
    get: () => getSfxPopOn(),
    set: (v) => setSfxPopOn(Boolean(v)),
  },
  helpOn: {
    get: () => getHelpOn(),
    set: (v) => setHelpOn(Boolean(v)),
  },
  cmdPaletteOn: {
    get: () => getCmdPaletteOn(),
    set: (v) => setCmdPaletteOn(Boolean(v)),
  },
  mapTrafficOn: {
    get: () => getMapTrafficOn(),
    set: (v) => setMapTrafficOn(Boolean(v)),
  },
};

export function installCoreBridge(): void {
  const g = globalThis as Record<string, unknown>;
  for (const [key, value] of Object.entries(READONLY_EXPORTS)) {
    g[key] = value;
  }
  for (const [key, acc] of Object.entries(WRITABLE_ACCESSORS)) {
    Object.defineProperty(globalThis, key, {
      get: acc.get,
      set: acc.set,
      enumerable: true,
      configurable: true,
    });
  }
}
