# KYC 3.0 开发版 · 12-14 更新

对应 PRD **ONB-02 v0.12**、**ONB-01 v0.10**，与 Demo 9、企业 UI 稿同一口径。

> **解压后请手动删掉一个文件**：`src/routes/_shell/components/people-person-dialog.tsx`。
> 人员编辑改成在卡片上直接填（见第六节），这个弹窗组件已经没人引用了，zip 里表达不了「删除」。

## 一、本期上线开关（新增）

`src/lib/kyc/rules.ts` 顶部新增两个常量，都在 `MC HK` / iAM Smart 的判定前面：

| 常量 | 本期值 | 什么时候改回 `true` |
|---|---|---|
| `HK_HUB_LIVE` | `false` | 香港牌照下来之后 |
| `IAM_SMART_LIVE` | `false` | iAM Smart 对接完成之后 |

- `HK_HUB_LIVE=false` 时 `hubsFor` 一律返回 `MC SG`，所以 `hkOnly()` 恒为 false，
  挂在「仅 MC HK」上的豁免（地址证明、活体）本期全部不生效 —— 香港居民、中国居民一样要做。
  判定逻辑本身一行没删，改回 `true` 即恢复。
- `IAM_SMART_LIVE=false` 时 `govId()` 对香港返回 `null`，身份认证页只出护照。

## 二、关联人字段（12-14 决定）

| 规则 | 改前 | 改后 |
|---|---|---|
| `dirNameOnly` | 上市公司的纯董事只收姓名 | **恒为 `false`** —— 上市与非上市董事同一套必填 |
| `needDob` | 上市纯董事不收 | **全员必填**（本来就是存 `dob`，不存年龄） |
| `needNat` | 只有非上市董事 | **所有董事**；纯法定代表人不收 |
| `needRes`（新增） | 没有这个字段 | 与国籍同一口径：本人 / UBO / UEC / 所有董事必填 |
| `needTitle`（新增） | 没有 | 授权签署人必填，随关联人一起提交给下游 |
| `needContact` | 签署人 + Hub 条件 | **只有授权签署人**，董事 / UBO / UEC / 法定代表人都不收 |
| `pureLegalRep`（新增） | — | 只担任法定代表人时为 true：只收身份证明，读姓名 / 出生日期 / 证件有效期 |

`Person` 上新增两个字段：`res`（居住国家 / 地区，ISO 码）、`title`（职位）。
`pMissing` 的返回值增加 `'res'` 与 `'title'` 两种。

人员弹窗（`people-person-dialog.tsx`）跟着加了「居住国家 / 地区」选择器和「职位」输入框，
并把邮箱这一格的条件改成「只对不是填表人的授权签署人显示」（原来的条件是反的）。

## 三、数据

- `RES_COUNTRIES`：`PS-GZ`（Gaza Strip）与 `PS-WB`（West Bank）合并成一条 `['PS', 'Palestine']`，
  排在 Palau 之后。`PS` 是合法 ISO 码，国家名由 `Intl.DisplayNames` 翻译，不再需要兜底词条。
- `RAQ[2]`：题干改成合规原文 `Which of the following statement is true?`（原来是 statements 复数）。
  对应的 i18n slug 变了，`kyc-data.json` 与 `tools/kyc-data-zh-extra.json` 都已同步。

## 四、FI 问卷的自用判定

原来从「开户目的只选了 Treasury」推断，现在改为直接问。
`QN.fi` 第 1 节新增第一题 `selfuse`（Yes/No），`scope` 改为读它：

```ts
scope: (f) => (f.q_fi_s0_selfuse === 'yes' ? [0, 1, 2, 9] : null)
```

选「是」只展示第 1–3 节与第 10 节，选「否」展示全部。
**三格佐证文件（`docs`）不受影响，无条件都要收**，这一条合规已确认。

## 五、测试与自检

本地没装依赖，做了两件事：`tsc` 类型检查（`src/lib/kyc` 全部文件 + 测试文件），
以及把 `src/lib/kyc` 单独转成 JS 跑断言，结果与 Demo 9 逐条一致。
**`.tsx` 没法在这边编译**（缺 react 类型），人员卡片是手改的，请务必先跑一遍
`pnpm typecheck && pnpm lint && pnpm test && pnpm build` 再看页面。

## 六、人员编辑改成卡片内直接填（12-03 决定）

`people-person-dialog.tsx` **已删除**。点 `Add person` 不再弹窗，而是在列表末尾直接新增一张卡片，
角色默认 `Director`，姓名、出生日期、职位、证件有效期、国籍、居住国、持股比例都在这张卡片上改。
卡片的排版顺序照 PRD 4.3：角色 → 这个人要交的材料 → 字段 → 联系方式（只有授权签署人有）。

跟着搬过来的三条校验：

- **未满 18 岁**（A1.5 #2）：出生日期那一格就地标红，`pMissing` 多一种 `dobUnder18`，
  人员页顶部的「N 人资料未齐」标签会亮，`Save` 过不去。不置为不受理。
- **UBO / UEC 国籍命中禁止名单**（A1.5 #4，非上市）：选中国籍的那一刻就跳不受理页，和原来弹窗保存时的行为一致。
- **填表人本人的姓名**不在卡片上 —— 它在「本人核验」的信息确认屏，从证件读出、读不出可改，确认后回填到卡片标题。
  同一个值不在两处重复收。PRD ONB-02 **v0.10** 已经按这个写法改过来了。

## 七、董事证件只要一位，哪一位都可以

原来 `needs()` 会把「第一位董事」的证件设成必交（`designatedDirector`），客户换一位交就不认。
改成和 Demo / UI 稿一致：

- 董事的证件**不进 `needs()`**，而是每位董事卡片上的一个**选填上传位**（新增 `dirIdOpt`）。
- 至少一位董事交了就算满足（新增 `dirIdOk` / `dirIdGot`），人员页顶部的 `director` 标签改用它判。
- 交了之后**证件有效期必填**：`Person` 上新增 `idExp`，`pMissing` 多一种 `idExp`。
  本人的有效期仍记在 `f.idExpiry`，不在这里。

## 八、上市董事的预填：取到几项带几项

`lcDirectors` 从 `string[]` 放宽成 `(string | { name, dob?, nat?, res? })[]`，两种写法都认。
`seedDirectors` 取到哪几项就带哪几项，取不到的留空由客户在卡片上补填 —— 不替客户编。
示例数据按这个形状改了（第一位有生日 / 国籍 / 居住国，第二位只有国籍，第三位只有名字），
真实取数接好之后换掉即可。

## 九、材料须知：每条材料都能就地上传

PRD ONB-02 **1.2.1** / ONB-01 **1.4.2**。`prep.tsx` 的每一行行尾多了一个上传图标按钮：

- **一条可以传多份**：传上来的文件逐个列在该行说明下方（绿色对勾 + 文件名），每份各自可删；
  行尾图标在传过之后变成「＋」，右边显示份数。
- 新增 `matFileKey(x)`（rules.ts）：给出每一条材料对应的文件 key。公司文件与问卷材料直接落到自己的槽位；
  身份证明 / 地址证明 / 授权书这几条在这一步还不知道是谁的，先进 `mUboId` / `mDirId` / `mPoa` / `mAuth` 暂存。
- 新增 `prepUpload(d, key, file)`（mutations.ts）：入库之后按这一行的含义归位并读件 ——
  `doc_coi` 读出公司资料；`doc_own` → `extractUbo`；`doc_dir` → 新增的 `extractDirs`；
  `pid_me` 读出本人姓名 / 生日 / 证件号；`mUboId` / `mDirId` 按本行的角色归到人名下（没有同名的就新建一张卡片，
  角色取本行的角色）；`mPoa` / `mAuth` 按需要的人归位，归不到就留在原处。
- 归位是**同时记在那个人名下**，不是从本行搬走 —— 本行仍显示传了什么，客户看得见自己传过。
- **上传是捷径不是关卡**：不传照样 `Start`，清单也不因为传了就变少。
- data.ts 新增 `MOCK_DIR`（董事名册示例数据，[姓名, 国籍]）。

## 十、测试

`rules.test.ts` 的 `describe('12-14 决定')` 现在是 11 个用例，新增的四个覆盖
董事证件、未满 18 岁、上市董事预填、材料须知上传归位。
