# Cheat Day 协作说明

给两边用的 AI 工具和写代码的人看。产品怎么做见 `docs/开发方案.md`，颜色、字体、字号见 `docs/视觉样张.md`。和产品负责人沟通用简体中文，讲效果，少讲代码。

## 三词规则

- 三个词：现实词 `real`、向往词 `aspire`、感受词 `feel`。
- 一套搭配：每个词至少有一件衣服体现，才算三个词都符合。
- 买不买：至少符合两个词，而且必须有现实词。向往词加感受词不通过。
- 用户改过的判断优先，应用的建议和以后的 AI 都不能覆盖。
- 场合、心情、天气只影响推荐哪一套排在前面，不放宽三个词的要求。
- 没有真实天气时不显示气温。

规则只写在 `src/core/`，页面里不另写一份。

## 代码放在哪

| 位置 | 内容 |
|---|---|
| `src/core/` | 数据格式 `types.ts`、词库 `words.ts`、判断 `rules.ts`、推荐 `recommend.ts`、示例 `example.ts` |
| `src/data/` | 存在手机里的数据、备份和恢复 |
| `src/services/` | 图片处理、天气、给 GPT 的提示词 |
| `src/components/` | 几个页面共用的零件 |
| `src/pages/` | 每个页面一个文件夹 |
| `src/styles/base.css` | 颜色、字体、间距 |
| `src/assets/icons/` | 图标，只用 Lucide，下载成 SVG 放这里 |

数据只存在用户手机里。图片不上传，密钥不进仓库，私人衣橱照片也不进仓库。

## 怎么跑

```text
npm install
npm run dev        打开终端里显示的地址；同一个 Wi-Fi 下，手机可以打开 Network 那一行
npm test           查三词规则、推荐和存储
npm run test:e2e   在手机尺寸里自动点一遍主要流程，要先 npm run build，电脑上要有 Edge
```

## 怎么协作

1. 开工先取 `main` 最新版本，再开自己的分支。
2. 改完跑一遍上面两种测试，发合并请求，对方看过再并入。
3. 合并请求会自动跑规则测试和打包；并进 `main` 后，网页自动发布（`.github/workflows/pages.yml`，要先在仓库设置里打开 GitHub Pages）。
4. 尽量分开改 `src/pages/` 下不同的文件夹。改 `src/core/` 和 `src/styles/` 之前先说一声。
