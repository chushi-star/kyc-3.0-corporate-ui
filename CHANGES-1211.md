# 2026-12-11 更新说明

在 11-30 的开发版上,按线上企业版 UI 稿补了下面这些改动。**这批改动没有经过 `pnpm typecheck / lint / test / build`**(写的时候装不了依赖),合并前请先跑一遍。这个压缩包只含改动过和新增的文件,目录结构与工程一致,解压覆盖到 `kyc-demo/` 即可;覆盖前请自行备份或先提交一次。

## 已改

### 1. 数据与规则(12-10 变更)
- `lib/kyc/data.ts`
  - 行业换成分册第 11 版:一级 21 项、二级 108 项,**只到二级**(`IND_TREE` 第三个元素保留为空数组)。`V20` 现在是「控股公司与企业载体」,「其他行业」改为 `V99`。
  - `IND_CK` 的显示名跟着一级改名;触发范围不变(V02 全部、V06 除 `.99`、V10 全部)。
  - `PROHIBITED` 由 20 个码减到 13 个(伊拉克、巴勒斯坦、叙利亚、缅甸、阿富汗不再拦)。
  - `OFAC_UBO` 与 `PROHIBITED` 是同一张名单(原来是 5 个码)。
- `lib/kyc/rules.ts`:`indOther` 改为「V99 或二级代码以 `.99` 结尾」(原来靠「没有三级」判断,三级清空后会全部命中)。
- `lib/kyc/questionnaire.ts`:`W3_SCOPE` 按新二级代码重排。
- `lib/kyc/rules.test.ts`:补了行业触发、Please specify、禁止国家三组用例。
- `i18n/locales/{en,zh}/kyc-data.json`:追加 33 条新行业名;旧的三级词条没有删。中文来源补在 `tools/kyc-data-zh-extra.json`。
- `store/kyc.ts`:持久化加了 `version: 2`,旧版本存在浏览器里的流程状态会被丢弃(行业代码已重排,旧值对不上)。

### 2. 左侧清单栏
- `routes/_shell/components/checklist.tsx` 新增 `ChecklistRail`,`routes/_shell.tsx` 把它放在正文左侧。
- 标题「账户认证」;两组卡片「账户设置」「认证步骤」,最后一张「复核提交」;每行是图标、名称、「已完成」标签、右箭头;不显示序号、副标题和「已完成 N / M」。
- 从流程第一步就显示;不在流程里的页面不显示。窄屏(< md)不显示,仍用页头的清单按钮(该按钮在宽屏已隐藏)。

### 3. 可拖动分栏
- 新增 `store/pane-size.ts`、`components/layout/pane-resizer.tsx`;`split-pane.tsx` 的宽度改为可调。
- 清单栏 220–440,AgentX 面板 300–600,中间至少留 480;双击分隔线恢复默认;宽度记在 localStorage `pv-pane-w`。

### 4. 通话面板
- `components/layout/agentx-pane/agentx-pane.tsx`:
  - 收起时不再是一条胶囊,而是底部一块面板:吉祥物(带耳麦)、状态、当前字幕(加粗)、静音 / 打字 / 挂断三个带文字的圆按钮。
  - 展开页同样换成吉祥物 + 状态 + 字幕 + 三个带文字的按钮;标题为「AgentX • 时长」。
  - 手机收起态的胶囊(`PillCall`)没有动。
- 新增图片 `public/images/agentx-mascot.webp`、`public/images/agentx-headset.svg`。
- `agentx.json`:新增 `call.typeShort`、`call.endShort`;中文状态改为「正在说话」「正在聆听」。

### 5. 材料须知页(新增)
- 新路由 `routes/_shell/prep.tsx`,排在「产品与服务」之后、清单之前;清单栏里归在「账户设置」。提交之后这一步不再出现。
- 清单由规则层 `materials(s)` 给出(`lib/kyc/rules.ts`,移植自 Demo 的 corpNeed / qnNeed):只看公司概况和所选服务,不随后面交了什么而缩短;分「您完成认证所需的材料」和「视情况才需要」两组。
- 新加坡非上市且未走 Corppass 时,顶部有 Corppass 提示条;美国税表只在注册地或主要营业地在美国时列出,irs.gov 可点击跳转。页面没有副标题。
- `flow()` 多了 `prep` 这一格;`seedCompany` 的预置场景默认已看过这一屏;`routeTree.gen.ts` 手工补了 `/prep`(跑一次 `pnpm dev` 或 `pnpm build` 会由插件重新生成)。
- AgentX 这一步的开场白和三条推荐问答加在 `agentx-steps.json` 的 `prep` 下。

### 6. 业务画像拆成两页
- `task/business.tsx`:同一个路由内分两页。第 1 页 开户目的、年营业额、客户群体前三大司法管辖区;第 2 页 每月交易量、笔数、资金来源、来源金额。
- 每页「继续」只校验本页必填;第 2 页「返回」回第 1 页;页内有「第 N 步,共 2 步」。
- 去掉了只读的「主要营业地」一行(UI 稿上没有)。

### 7. 「使用 AgentX?」同意弹窗
- `store/agentx-pane.ts` 新增 `gate(fn)`;新增 `components/layout/agentx-pane/consent.tsx`。
- 第一次点推荐问题、发消息、加附件、打电话之前先弹窗;同意后接着做刚才的动作,并记在 localStorage `pv-ai`;选「暂不使用」则不开启并提示可继续填表。

### 8. 公司信息页
- `task/company/index.tsx`:
  - 新增「公司名称(英文)」(必填);公司类型改为下拉(`CO_TYPES`),选 Other 时必填「请说明」。
  - 注册地址加州 / 省、邮编;新增「营业地址」,默认与注册地址相同,关掉后展开填写(第 1 行必填)。
  - 「公司所有权」两项声明从人员页挪到这里(新组件 `components/ownership-decl.tsx`),人员页相应去掉。
  - 走 Myinfo Business 时,带回的文本字段置灰不可改,并有一句说明;来源选择页加了 Corppass 使用前提的说明。
  - 去掉了「注册成立地」和「网站」两个字段(UI 稿的这一页没有;网站仍在公司文件页的业务性质一格里填)。
- `required(s, 'company')` 相应改为:注册编号、法定全名、英文名、注册日期、公司类型(+说明)、注册地址第 1 行(+营业地址第 1 行)。
- 演示数据里的公司类型统一成 `Limited Company`,并带上英文名。

## 没做 / 需要留意
- Myinfo Business 带回的「注册日期」没有置灰(日期控件目前没有只读态)。
- 「Myinfo Business 取数失败」在 UI 稿里就是回到来源选择页,本工程的取数过渡页(`task/company/express.tsx`)没有改,失败分支如需单独提示要另加。
- 同意弹窗、材料须知的版式是照 UI 稿用现有组件拼的,没有看过实际效果,间距和对齐请对照 UI 稿核一遍。
- `ContentCard`、`IconTile`、`AppDialog*` 的用法是按组件源码写的;`pane-resizer.tsx`、`ownership-decl.tsx`、`consent.tsx` 是新增组件,`docs/components.md` 还没有补登记。

## 已知问题(原来就有)
- `node tools/gen-kyc-i18n.ts` 会在 `D.ROLES` 处报错(`data.ts` 里没有这个导出),所以这次词条是直接追加到 `kyc-data.json` 的,没有用它重新生成。脚本里已加上公司类型(`CO_TYPES`)这一组。
