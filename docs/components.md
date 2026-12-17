# 组件目录

写界面时按这张表挑组件。表里没有的，先问清楚再新建，不要自己从 shadcn 再拉一份。

组件分三层，引用方向只能从上往下:

| 层 | 位置 | 说明 |
| --- | --- | --- |
| 页面件 | `src/routes/_shell/components` | 开户流程专用：页面骨架、表单字段、各步的业务块 |
| 定制组件 | `src/components/common` | 本项目的组件库，**默认从这里拿** |
| 原版 | `src/components/ui` | shadcn 生成、换成了本项目 token 的底座 |

组件默认样式不合适时，**直接改组件本身**。不要在调用处传 `className` 盖掉：同样的补丁会散落到每个调用处，下一个人照抄就成了技术债。

## 页面骨架(`routes/_shell/components/flow-page.tsx`)

| 组件 | 用途 |
| --- | --- |
| `FlowPage` | 每一步的页面：标题、副标题、清单胶囊、正文宽度(`width="form"` 等) |
| `StepFooter` | 底部「返回 / 继续」。它会 portal 到外壳的 `#app-footer`,不跟正文一起滚。手机上两个按钮等宽撑满 |
| `Section` | 页内分段：段标题 + 右侧附加信息;窄屏时自动折行 |

## 表单字段(`routes/_shell/components/fields.tsx`)

开户各步的字段**一律用这些**。它们已经接好 TanStack Form、必填标记、报错、自动填充动效(`FillFx`),不要在页面里拿 `Input` / `Select` 自己拼字段。

| 字段 | 用途 |
| --- | --- |
| `FieldRow` | 两列栅格(手机上单列)，统一行距、列距 |
| `TextField` / `TextAreaField` | 文本 |
| `SelectField` | 下拉;选项多时加 `searchable`。**营业额、交易量这类档位题也用下拉，不用单选卡** |
| `CountryField` / `CountryMultiField` | 国家单选 / 多选 |
| `RadioField` / `YesNoField` | 选项少(2~4 个)、需要一眼看全时用单选卡 |
| `CheckListField` | 多选清单(可设上限、互斥项) |
| `DateField` | 日期，能手输也能点日历(内部是 `DateInput`) |
| `CheckboxField` | 单个勾选，平铺、不带框 |
| `SwitchField` | 开关 + 标题 / 说明 |
| `UploadField` | 上传文件 |

## 定制组件(`@/components/common`)

| 组件 | 用途 |
| --- | --- |
| `PageHeader` | 结果页、欢迎页这类非表单页的页头(返回 + 文案) |
| `ContentCard` | 内容卡片(带描边的面板) |
| `InfoStrip` | 一行提示条(信息 / 警告等语气)。警告条里的文字一律用黑色 |
| `DetailList` | 键值清单(复核页、提交页) |
| `ReadOnlyValue` | 只读字段值 |
| `StatusState` | 空态 / 出错 / 成功这类整块状态 |
| `IconTile` | 圆角底的图标块 |
| `AppBadge` | 标签。能用文字或描边胶囊表达的，就别用 badge |
| `Select` / `MultiSelect` | 下拉(字段件已经封装好，页面里一般用 `SelectField`) |
| `RadioCards` / `OptionCards` | 单选卡 / 多选卡 |
| `DateInput` | 日期输入。**日期一律用它**:`DatePickerPanel` 只是它的下拉面板，不单独用 |
| `FileUpload` | 上传区 |
| `FormField` | 标签 + 控件 + 提示 / 报错的外框(字段件内部在用) |
| `AppDialog` 系列 | 弹窗;手机上自动变成底部 sheet |
| `ConfirmDialog` | 二次确认 |
| `ImageViewer` | 全屏看图(黑色遮罩、左右翻页)，不用弹窗看图 |
| `CopyButton` | 复制按钮 |
| `UserAvatar` | 人员头像(首字母) |
| `AgentxMark` / `AgentxStar` | AgentX 标识。别处不要自己手画 |
| `Logo` | 顶栏 logo |
| `Popover` / `DropdownMenu` / `Command` | 浮层底座(从 common 导入，已换皮) |

## 原版(`@/components/ui`)

**可以直接用**(这些没有封装层):`Button`、`Input`、`Textarea`、`Checkbox`、`Switch`、`Spinner`、`Alert`、`Tooltip`、`Skeleton`、`Label`、`InputGroup`。

**⛔ 不要直接用**,改用 common 里的定制版。ESLint 的 `uiRaw` 规则会拦:

| 原版 | 用 |
| --- | --- |
| `Popover*` / `DropdownMenu*` / `Command*` | common 里的同名导出 |
| `Dialog*` | `AppDialog` 系列 |
| `AlertDialog*` | `ConfirmDialog` |
| `Badge` | `AppBadge` |
| `Calendar` | `DateInput` |
| `Avatar*` | `UserAvatar` |

## 外壳(`src/components/layout`)

| 组件 | 用途 |
| --- | --- |
| `Topbar` | Logo、安全链接提示、进度条(贴在下沿)、语言切换、主题切换 |
| `agentx-pane/` | 假的 AgentX。宽屏是常驻右侧栏(440px，不能关);手机是底部胶囊，展开成半屏浮层。按步骤给开场白和推荐问题(`agentx-steps.json`),支持通话(浏览器 TTS / STT)和附件 |

## 视觉约定(踩过的坑)

- **颜色**只用语义 token(`text-(--text)`、`bg-(--surface)`、`border-(--border)`…)，定义在 `src/styles/theme.css`。不用 Tailwind 原生色板，也不写死色值(ESLint 会拦)。
- **字号**用 `typo-*` 工具类(`typo-body`、`typo-caption`、`typo-h3`…)，定义在 `globals.css`。
- **紫色**是品牌强调色，克制着用：一个区块里最多一处。不要做大面积紫底，也不要叠多层紫。
- **hover**:卡片悬停只变描边、不变底色;选中态描边用浅一号的强调色。
- **响应式**看容器，不看视口:`@container` + `@max-3xl:`。手机上正文左右边距 16px(`px-4`),多个元素挤一行的地方要允许折行。
- **图标**用 `lucide-react`。状态图标(成功 / 警告)上的勾、叹号用白色加粗。
