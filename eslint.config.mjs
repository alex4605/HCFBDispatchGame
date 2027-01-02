import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as espree from 'espree';
import globals from 'globals';
import { builtinRules } from 'eslint/use-at-your-own-risk';

const ROOT = path.dirname(fileURLToPath(import.meta.url));

/**
 * Read bridged globals exported onto globalThis by src/bridge.ts so legacy
 * classic scripts in js/ retain full no-undef and no-redeclare checking.
 */
function collectBridgedGlobals(add) {
  const bridgePath = path.join(ROOT, 'src/bridge.ts');
  if (!fs.existsSync(bridgePath)) return;
  const code = fs.readFileSync(bridgePath, 'utf8');
  const roMatch = code.match(/const READONLY_EXPORTS:[\s\S]*?=\s*\{\r?\n([\s\S]*?)\r?\n\};/);
  if (roMatch) {
    const body = roMatch[1].replace(/\/\/[^\n]*/g, '');
    for (const m of body.matchAll(/(?:^|\s)([A-Za-z_$][A-Za-z0-9_$]*)\s*,/gm)) {
      add(m[1], 'src/bridge.ts', 'const');
    }
    // 改名橋接（傳統名稱: TS 名稱）
    for (const m of body.matchAll(/^\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*:\s*[A-Za-z_$]/gm)) {
      add(m[1], 'src/bridge.ts', 'const');
    }
  }
  const wrMatch = code.match(/const WRITABLE_ACCESSORS:[\s\S]*?=\s*\{\r?\n([\s\S]*?)\r?\n\};/);
  if (wrMatch) {
    for (const m of wrMatch[1].matchAll(/^ {2}([A-Za-z_$][A-Za-z0-9_$]*)\s*:/gm)) {
      add(m[1], 'src/bridge.ts', 'let');
    }
  }
}

/**
 * Scan all classic js/ files listed in scripts/legacy-scripts.json plus bridged
 * TypeScript ESM exports from src/bridge.ts so ESLint understands cross-file
 * browser globals while still catching real `no-undef` and `no-redeclare`.
 */
function collectScriptGlobals() {
  const manifestPath = path.join(ROOT, 'scripts/legacy-scripts.json');
  /** @type {string[]} */
  const scriptFiles = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  /** @type {Map<string, Array<{ file: string, kind: string }>>} */
  const decls = new Map();

  const add = (name, file, kind) => {
    let list = decls.get(name);
    if (!list) {
      list = [];
      decls.set(name, list);
    }
    list.push({ file, kind });
  };

  collectBridgedGlobals(add);

  const collectId = (node, file, kind) => {
    if (!node) return;
    if (node.type === 'Identifier') add(node.name, file, kind);
    else if (node.type === 'ObjectPattern') {
      for (const prop of node.properties) collectId(prop.value || prop.argument, file, kind);
    } else if (node.type === 'ArrayPattern') {
      for (const el of node.elements) collectId(el, file, kind);
    } else if (node.type === 'RestElement') collectId(node.argument, file, kind);
    else if (node.type === 'AssignmentPattern') collectId(node.left, file, kind);
  };

  for (const rel of scriptFiles) {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) continue;
    const ast = espree.parse(fs.readFileSync(abs, 'utf8'), {
      ecmaVersion: 'latest',
      sourceType: 'script',
    });
    for (const stmt of ast.body) {
      if ((stmt.type === 'FunctionDeclaration' || stmt.type === 'ClassDeclaration') && stmt.id) {
        add(stmt.id.name, rel, stmt.type === 'FunctionDeclaration' ? 'function' : 'class');
      } else if (stmt.type === 'VariableDeclaration') {
        for (const d of stmt.declarations) collectId(d.id, rel, stmt.kind);
      }
    }
  }

  /** @type {Record<string, 'readonly' | 'writable'>} */
  const allGameGlobals = { GAME_VER: 'readonly' }; // 打包時寫入，見 scripts/build-bundle.js
  for (const [name, list] of decls) {
    const writable = list.some((d) => d.kind === 'let' || d.kind === 'var');
    allGameGlobals[name] = writable ? 'writable' : 'readonly';
  }

  return { scriptFiles, decls, allGameGlobals };
}

const { scriptFiles, decls, allGameGlobals } = collectScriptGlobals();

// ESLint 內建的建議規則（等同 @eslint/js recommended），再加上本專案的設定
const recommended = Object.fromEntries(
  [...builtinRules].filter(([, r]) => r.meta?.docs?.recommended).map(([k]) => [k, 'error']),
);

const commonRules = {
  ...recommended,
  // 讀取 localStorage 等可能失敗的操作，空的 catch 是刻意忽略
  'no-empty': ['error', { allowEmptyCatch: true }],
  'no-undef': 'error',
  'no-redeclare': ['error', { builtinGlobals: true }],
  'no-unused-vars': [
    'error',
    {
      vars: 'local',
      args: 'none',
      caughtErrors: 'none',
      ignoreRestSiblings: true,
    },
  ],
  'no-dupe-keys': 'error',
  'no-dupe-args': 'error',
  'no-unreachable': 'error',
  'no-const-assign': 'error',
  'no-global-assign': 'error',
  // 嚴格防錯規則：攔截無效條件、自比、誤用樣板字面量、死迴圈與多餘賦值
  'no-self-compare': 'error',
  'no-template-curly-in-string': 'error',
  'no-unmodified-loop-condition': 'error',
  'no-unreachable-loop': 'error',
  'array-callback-return': 'error',
  'no-constant-binary-expression': 'error',
  'no-useless-assignment': 'error',
  'no-unsafe-optional-chaining': 'error',
  // 型別混用與順序錯誤：== 自動轉型、宣告前使用、數字字串的進位、丟出非錯誤物件、執行字串
  eqeqeq: ['error', 'always', { null: 'ignore' }],
  'no-use-before-define': ['error', { functions: false, classes: true, variables: false }],
  'block-scoped-var': 'error',
  'no-var': 'error',
  radix: 'error',
  'no-throw-literal': 'error',
  'no-constructor-return': 'error',
  'no-promise-executor-return': 'error',
  'default-case-last': 'error',
  'grouped-accessor-pairs': 'error',
  'no-eval': 'error',
  'no-implied-eval': 'error',
  'no-new-func': 'error',
  'no-extend-native': 'error',
  'no-useless-return': 'error',
  'no-alert': 'error',
  // 較舊的 Safari 不支援，正規式那一種會讓整個遊戲載不進來
  'no-restricted-syntax': [
    'error',
    { selector: 'Literal[regex.pattern=/\\(\\?<[=!]/]', message: '不要用 lookbehind，16.4 之前的 Safari 載不進來' },
    {
      selector: "CallExpression[callee.property.name='roundRect']",
      message: '用 scRR，16 之前的 Safari 沒有 roundRect',
    },
  ],
};

/**
 * 相依方向：資料、世界、模擬（js/data、js/world、js/sim）不可引用畫面與戰術層
 * （js/render、js/tac、js/ui 與 js/ 根目錄）宣告的名稱。整理前就有的引用列在
 * scripts/layer-exceptions.json；那份清單只減不增，用不到的項目由 `npm run test:lint` 擋下。
 */
const LOW_LAYER = /^js\/(?:data|world|sim)\//;
/** @type {Record<string, string[]>} */
const layerExceptions = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/layer-exceptions.json'), 'utf8'));
const upperNames = [...decls]
  .filter(([, list]) => list.every((d) => d.file.startsWith('js/') && !LOW_LAYER.test(d.file)))
  .map(([name, list]) => ({
    name,
    message: `它宣告在畫面／戰術層（${list[0].file}），資料、世界、模擬層不能引用；共用的部分請移到 js/data 或 js/sim。`,
  }));
/** @param {string} rel */
const layerRules = (rel) => {
  if (!LOW_LAYER.test(rel)) return {};
  const skip = new Set(layerExceptions[rel] || []),
    // 只放這個檔真的寫到的名稱，規則清單才不會拖慢檢查
    seen = new Set(fs.readFileSync(path.join(ROOT, rel), 'utf8').match(/[A-Za-z_$][\w$]*/g));
  const names = upperNames.filter((u) => seen.has(u.name) && !skip.has(u.name));
  return names.length ? { 'no-restricted-globals': ['error', ...names] } : {};
};

// Build per-file configs for each classic browser script so symbols declared in
// *other* files are exposed as globals, while duplicates across files trigger no-redeclare.
const browserScriptConfigs = scriptFiles.map((rel) => {
  /** @type {Record<string, 'readonly' | 'writable'>} */
  const otherGlobals = { GAME_VER: 'readonly' };
  for (const [name, list] of decls) {
    const otherEntries = list.filter((d) => d.file !== rel);
    if (otherEntries.length > 0) {
      const writable = otherEntries.some((d) => d.kind === 'let' || d.kind === 'var');
      otherGlobals[name] = writable ? 'writable' : 'readonly';
    }
  }
  return {
    files: [rel],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'script',
      globals: {
        ...globals.browser,
        ...otherGlobals,
      },
    },
    rules: { ...commonRules, ...layerRules(rel) },
  };
});

export default [
  {
    ignores: ['node_modules/**', '_site/**', 'dist/**', 'src/**/*.ts'],
  },
  {
    files: ['js/**/*.js'],
    ignores: scriptFiles,
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'script',
      globals: {
        ...globals.browser,
        ...allGameGlobals,
      },
    },
    rules: commonRules,
  },
  ...browserScriptConfigs,
  {
    files: ['server.js', 'scripts/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'commonjs',
      globals: globals.node,
    },
    rules: {
      ...commonRules,
      'no-unused-vars': ['error', { vars: 'all', args: 'after-used', argsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['tests/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'commonjs',
      globals: {
        ...globals.node,
        ...globals.browser,
        ...allGameGlobals,
      },
    },
    rules: {
      ...commonRules,
      'no-unused-vars': ['error', { vars: 'all', args: 'none', caughtErrors: 'none' }],
      'no-eval': 'off', // 劇本以字串共用（TAC_RUN、DET_RUN）
    },
  },
  {
    files: ['eslint.config.mjs'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.node,
    },
    rules: {
      ...commonRules,
      'no-unused-vars': ['error', { vars: 'all', args: 'after-used', argsIgnorePattern: '^_' }],
    },
  },
];
