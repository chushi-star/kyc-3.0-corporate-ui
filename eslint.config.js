import antfu from '@antfu/eslint-config';

/*
  skill 铁律的机器兜底。no-restricted-imports / no-restricted-syntax 在 flat config 里是整条覆盖,
  所以按目录分区、每区给出完整列表;分区按「通用 → 具体」排列,后者覆盖前者。
*/
const R = {
  bignumber: { name: 'bignumber.js', message: '金额运算只走 @/lib/money(money-precision)。' },
  radix: { name: 'radix-ui', message: 'radix 只在 components/ui 里用,业务代码用 @/components/ui 或 common 的封装(ui-style)。' },
  radixScoped: { group: ['@radix-ui/*'], message: 'radix 只在 components/ui 里用(ui-style)。' },
  axios: { name: 'axios', message: '业务请求只走 @/lib/request 的 bffClient(api-request)。' },
  memo: { name: 'react', importNames: ['memo', 'useMemo', 'useCallback'], message: 'React Compiler 已启用,不手写记忆化;确有实测性能问题时 eslint-disable 并写明原因(coding-style)。' },
  request: { name: '@/lib/request', message: 'cognito / store 不依赖请求层,否则成环(api-request)。' },
  router: { name: '@/router', message: '请求层不 import 路由实例,401 用整页跳转(api-request)。' },
  routes: { group: ['@/routes/*'], message: 'common / lib / store 不得依赖页面代码(project-structure)。' },
  hasCap: { name: '@/lib/caps', importNames: ['hasCap'], message: '常驻组件渲染期用订阅版 useHasCap / useCapChecker(快照版会被 React Compiler 缓存到卸载);事件回调里确需点击时刻的值,用 eslint-disable-next-line 并写明原因(caps)。' },
  // 这些 shadcn 原版在 components/common 里有定制封装,业务代码只用封装版(docs/components.md)
  uiRaw: {
    group: ['@/components/ui'],
    importNamePattern: '^(Popover|DropdownMenu|Command|Dialog|AlertDialog|Badge|Calendar|Avatar)',
    message: '这是未定制的 shadcn 原版,用 @/components/common 的封装:Popover*/DropdownMenu*/Command* 从 common 同名导入;Dialog → AppDialog;AlertDialog → ConfirmDialog;Badge → AppBadge;Calendar → DateInput;Avatar → UserAvatar(见 docs/components.md)。',
  },
  formUseStore: { name: '@tanstack/react-form', importNames: ['useStore'], message: 'useStore 已废弃:UI 里用 <form.Subscribe>,组件逻辑里用 useSelector(forms)。' },
};

function restrictImports(...zoneItems) {
  // 全仓通用的限制,各分区都带上
  const items = [...zoneItems, R.formUseStore];

  return {
    'no-restricted-imports': ['error', {
      paths: items.filter(i => i.name),
      patterns: items.filter(i => i.group),
    }],
  };
}

// 保留 antfu 预设的两条,再加「不用 Tailwind 原生色板 / 写死色值」(ui-style)。
const RAW_COLOR = String.raw`/(^|[\s:'"\x60])(text|bg|border|ring|fill|stroke|from|via|to|outline|divide|decoration|caret|accent|shadow)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black|white|\[#)/`;
const RAW_COLOR_MESSAGE = '颜色只用语义 token,如 text-(--text);确需例外时 eslint-disable 并写明原因(ui-style)。';

// 表单订阅粒度(forms):整份 values / 整个 state 会让订阅方每敲一个字都重渲染;返回新对象要配 compare
const FORM_SELECTOR_MESSAGE = 'useSelector 不订阅整份 values / state:逐字段返回原始值,只用于渲染的改用 <form.Subscribe>(forms)。';
const FORM_SELECTOR_LITERAL_MESSAGE = 'selector 返回新对象 / 数组时每次状态变化都会重渲染:拆成多个原始值,或给 useSelector 传 { compare: shallow }(forms)。';
const FORM_SELECTOR_RULES = [
  { selector: 'CallExpression[callee.name=\'useSelector\'][arguments.length=1]', message: FORM_SELECTOR_MESSAGE },
  { selector: 'CallExpression[callee.name=\'useSelector\'] > ArrowFunctionExpression:matches([body.type=\'Identifier\'], [body.type=\'MemberExpression\'][body.object.type=\'Identifier\'][body.property.name=\'values\'])', message: FORM_SELECTOR_MESSAGE },
  { selector: 'CallExpression[callee.name=\'useSelector\'][arguments.length=2] > ArrowFunctionExpression:matches([body.type=\'ObjectExpression\'], [body.type=\'ArrayExpression\'])', message: FORM_SELECTOR_LITERAL_MESSAGE },
  { selector: 'JSXAttribute[name.name=\'selector\'] > JSXExpressionContainer > ArrowFunctionExpression:matches([body.type=\'ObjectExpression\'], [body.type=\'ArrayExpression\'])', message: FORM_SELECTOR_LITERAL_MESSAGE },
];

const BASE = [R.bignumber, R.radix, R.radixScoped, R.axios, R.memo];
const DEFAULT = [...BASE, R.uiRaw];
const SHARED = [...DEFAULT, R.routes];

export default antfu(
  {
    isInEditor: false,
    ignores: ['.claude/**', 'src/routeTree.gen.ts', '**/*.md'],
    react: true,
    typescript: true,
    formatters: true,
    stylistic: {
      quotes: 'single',
      semi: true,
    },
    rules: {
      'no-console': 'warn',
      'react/set-state-in-effect': 'off',
      'react-refresh/only-export-components': 'off',
      'padding-line-between-statements': [
        'warn',
        { blankLine: 'always', prev: '*', next: 'return' },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: restrictImports(...DEFAULT),
  },
  {
    files: ['src/components/**', 'src/lib/**', 'src/store/**', 'src/i18n/**'],
    rules: restrictImports(...SHARED),
  },
  {
    // agentx-pane 不在本规则范围内,回落到上一区的 SHARED
    files: ['src/components/common/**', 'src/components/layout/**'],
    ignores: ['src/components/layout/agentx-pane/**'],
    rules: restrictImports(...SHARED, R.hasCap),
  },
  {
    // common 就是给 ui 原版套皮的那一层,允许引原版
    files: ['src/components/common/**'],
    rules: restrictImports(...BASE, R.routes, R.hasCap),
  },
  {
    files: ['src/lib/cognito/**', 'src/store/**'],
    rules: restrictImports(...SHARED, R.request),
  },
  {
    files: ['src/lib/money.ts', 'src/lib/money/**'],
    rules: restrictImports(R.radix, R.radixScoped, R.axios, R.memo, R.routes),
  },
  {
    files: ['src/lib/request/**'],
    rules: restrictImports(R.bignumber, R.radix, R.radixScoped, R.memo, R.routes, R.router),
  },
  {
    files: ['src/router.tsx'],
    rules: restrictImports(R.bignumber, R.radix, R.radixScoped, R.memo),
  },
  {
    // shadcn 生成代码:保持生成时的写法
    files: ['src/components/ui/**'],
    rules: restrictImports(R.bignumber, R.axios, R.routes),
  },
  {
    files: ['src/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', 'TSEnumDeclaration[const=true]', 'TSExportAssignment', ...FORM_SELECTOR_RULES],
    },
  },
  {
    files: ['src/**/*.tsx'],
    ignores: ['src/components/ui/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        'TSEnumDeclaration[const=true]',
        'TSExportAssignment',
        ...FORM_SELECTOR_RULES,
        { selector: `Literal[value=${RAW_COLOR}]`, message: RAW_COLOR_MESSAGE },
        { selector: `TemplateElement[value.raw=${RAW_COLOR}]`, message: RAW_COLOR_MESSAGE },
        // 原生表单校验会抢在 TanStack Form + zod 之前拦提交、弹浏览器气泡(forms)
        { selector: 'JSXOpeningElement[name.name=\'form\']:not(:has(JSXAttribute[name.name=\'noValidate\']))', message: '<form> 必须带 noValidate:校验走 TanStack Form + zod,别让浏览器原生气泡抢先拦提交(forms)。' },
      ],
    },
  },
);
