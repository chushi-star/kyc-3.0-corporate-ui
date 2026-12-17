# kyc-demo

KYC 3.0 企业开户流程的可交互 demo(Web)。纯前端：没有后端，所有数据都是内存里的假数据和规则。

技术栈与 `portal_v2` 同构:Vite 8 + TanStack Start(SPA)+ TanStack Router / Form / Query · React 19 + React Compiler · Tailwind v4 · zustand · i18next · `@antfu/eslint-config`(ESLint 兼任格式化，不用 Prettier)· pnpm · Node 24。

```bash
pnpm dev                                                  # http://localhost:3100
pnpm typecheck && pnpm lint && pnpm test && pnpm build    # 改完必跑，按此顺序
pnpm lint:fix                                             # 格式化、import 排序
pnpm build:offline                                        # 打出单文件版 dist-offline/kyc-demo.html,双击即开(给不装 npm 的人看)
```

## 目录

```
src/
  routes/                 文件路由(TanStack Router)
    __root.tsx            Provider、Toaster
    _shell.tsx            外壳：顶栏 + 正文滚动区(#app-main)+ 底栏槽(#app-footer)+ AgentX + demo 控制器
    _shell/*.tsx          各页:index(欢迎)/ basics / services / task/* / review / submitted / status / rfi …
    _shell/components     开户流程专用组件(页面骨架、表单字段、各步的业务块)
    _shell/hooks          useStepForm 等
    _shell/utils          页面级的小逻辑(导航、各步的辅助函数)
  components/
    common/               定制组件库(默认从这里拿)
    ui/                   shadcn 原版底座
    layout/               顶栏、AgentX 面板、语言 / 主题切换
  lib/kyc/                流程引擎:数据(data / questionnaire)、规则(rules)、状态变更(mutations)、类型
  store/                  zustand:kyc(流程状态，持久化)、agentx-*、field-fx(自动填充动效)、ui
  i18n/locales/{en,zh}/   文案，一个文件一个命名空间，自动收录
  styles/                 theme.css(设计 token)、globals.css(typo-*、app 级样式)
tools/                    文案生成 / 查词脚本(见下);tools/offline 是单文件版的构建入口
docs/components.md        组件目录：用什么、不用什么
```

路由目录里只有 `components|hooks|utils|types` 这几个名字不会被当成路由，其他文件不要散放进去。

## 铁律

1. **组件先查 [docs/components.md](docs/components.md)**。`components/ui` 里有定制封装的原版，业务代码不准直接用(ESLint `uiRaw` 会拦)。组件样式不对就改组件本身，不在调用处打补丁。
2. **颜色只用语义 token** `text-(--xxx)`,字号用 `typo-*`。不用 Tailwind 原生色板，不写死色值(ESLint 会拦)。
3. **用户可见的文案全部走 `t()`**,en / zh 同步加，一句话一个 key。
4. **流程逻辑放 `lib/kyc`,页面只管呈现**。条件字段、必填集、清单进度、下一步去哪，都是 `rules.ts` 里的纯函数 `(s: KycState) => …`;页面里不要再写一遍判断。
5. **改状态只走 `update`**:`useKycStore.getState().update(d => { … })`,里面改的是草稿，不要直接改 `s`。
6. **响应式看容器，不看视口**:`@container` + `@max-3xl:` 这类容器查询;手机上正文左右边距 16px。
7. 不手写 `useMemo` / `useCallback` / `memo`(已启用 React Compiler,ESLint 会拦)。

## 表单：`useStepForm`

每一步的表单都用 `routes/_shell/hooks/use-step-form.ts`:

```tsx
const { form, submit, resync, markErrors } = useStepForm({
  required: s => required(s, 'company'),   // 本页必填集，按提交那一刻的状态算
  guard: s => (…) ? t('…') : null,         // 可选：额外拦截，返回提示文案就不放行
  onValid: s => go(next(s)),
});
```

- 表单的值就是 store 里的 `s.f`:每次改动立刻写回 store,所以条件显隐要读 `useKyc()`,不读表单。
- **不经表单改了 `f` 之后，必须马上 `resync()`**(比如上传文件后读出公司信息、重置注册国)。不 resync 的话，用户下一次输入会把这次改动冲掉。
- 字段一律用 `_shell/components/fields.tsx` 里的字段件。提交时，没填的必填项会自动标红、弹提示，并滚到第一处。

## 文案

- 页面文案放在 `kyc-*.json`、`agentx*.json`、`demo.json` 里，用 `t('kyc.xxx')`。
- 规则数据里的选项名(行业、问卷题目…)在 `data.ts` / `questionnaire.ts` 里写英文，界面上用 `useKycText()(en)` 取翻译。对应词条在 `kyc-data.json`,由工具生成:
  - 改了 `data.ts` / `questionnaire.ts` 的英文 → 跑 `node tools/gen-kyc-i18n.ts`。中文先查 `tools/legacy-zh.json`(原 demo 的词典)，查不到再查 `tools/kyc-data-zh-extra.json`(手工补的)。
  - 想查某句英文在原 demo 里的中文:`node tools/zh.ts "Company details"`。
- AgentX 每一步的开场白和推荐问答在 `agentx-steps.json`。

## Demo 相关

- 左下角的圆形按钮是 demo 控制器：切场景、跳到任意页面、模拟审核结果。它不属于产品界面。
- 流程状态持久化在 localStorage(key `kyc-demo`)。要从头看，就在控制器里重新选一个场景。
- AgentX 是假的：宽屏常驻、不能关闭;回答按关键词匹配 `agentx-steps.json` 里的推荐问题;通话用浏览器自带的语音合成 / 识别(识别要求 https 或 localhost)。
