# 快照与版本

说明分发快照的格式、哈希算法、复现方式与版本规则。

`snapshot/presets-<version>.json` 是唯一的生成物，由 `npm run snapshot` 从 `presets/` 生成，不手改。应用读取 `version.json` 得到版本号，再下载对应的快照并校验哈希。

## 顶层字段

| 字段 | 内容 |
| --- | --- |
| `version` | 内容版本，取自 `version.json` |
| `schemaVersion` | 结构版本，取自 `version.json` |
| `generatedAt` | 生成时间 |
| `sources` | 作息、教务系统、放假安排与解析器的正文或哈希，应用直接使用 |
| `index` | 学校与系统的索引 |
| `hash` | 整个快照的内容哈希 |

完整结构见 `schema/snapshot.schema.json`。

## `sources`

| 键 | 内容 |
| --- | --- |
| `timetables` | 每条含 `id`、`path`、`sha256` 与作息正文 |
| `systems` | 每条含 `id`、`path`、`sha256`、登录入口、提示与识别特征；数组顺序是应用的识别优先级 |
| `holidays` | 每年一条，内容与 `presets/holidays/<年份>.json` 相同，按年份升序；0.3.0 起提供 |
| `adapters` | 解析器文件名到 `sha256` 的映射 |

`path` 是标识，不能当作文件路径来复算哈希：

- `timetables[].path` 固定为 `presets/schools/<目录>/timetable.json`，这个文件并不存在，作息内嵌在 `school.json` 里。`sha256` 按内嵌文本去掉一层缩进后的原文计算，所以生成脚本不能重新排版作息。
- `systems[].path` 指向 `system.json`，`sha256` 则按 `scripts/lib/legacy.mjs` 编译出的扁平结构计算。
- 解析器的键名是 `<系统 id>.js` 或 `<学校 id>.js`。重名时保留系统级，学校级用 `index.schools[].parserPath` 定位。

## `index`

`index.schools` 列出学校的标识、名称、所用系统与文件路径；`index.systems` 列出系统的标识、识别特征、登录入口与解析器路径。学校填了 `login.url` 时带 `entryUrl`，0.4.0 起提供。`configPath`、`timetablePath`、`metaPath` 与 `loginPath` 都指向真实存在的文件。

## 哈希

```
hash = "sha256:" + sha256(规范化 JSON(去掉 hash 字段的快照))
```

规范化 JSON 指对象键排序、数组保持顺序、没有多余空白。`index` 与 `generatedAt` 都参与计算。

## 复现

`generatedAt` 依次取 `--at <ISO 时间>`、环境变量 `SOURCE_DATE_EPOCH`（Unix 秒）、`version.json` 的 `generatedAt`，都没有时才用当前时间。源文件不变，重新生成的快照就不变：

```bash
npm run snapshot
git status --short snapshot   # 没有输出
```

## 版本规则

| 改动 | `version` | 例子 |
| --- | --- | --- |
| 新增学校、解析器或年度放假安排 | 次版本 | 0.2.0 → 0.3.0 |
| 修正时间、字段值或正则 | 修订号 | 0.2.0 → 0.2.1 |
| 应用需要改代码才能读取 | 主版本，同时 `schemaVersion` 加 1 | 0.2.0 → 1.0.0 |

- 只改 `presets/` 的贡献合并后，`main` 的校验会提示快照过期，已发布的内容不受影响。维护者更新版本并生成快照后恢复。
- 改版本时同步更新 `version.json` 的 `generatedAt`，再重新生成快照。
- 应用只接受更高的 `version`，并拒绝 `schemaVersion` 高于自身支持范围的快照。
- 给快照增加字段、旧应用仍能读取时，`schemaVersion` 不变。
- `channel` 为 `stable` 或 `beta`。

发布后，主仓库用 `tools/presets/sync-snapshot.mjs` 同步内置快照。

## 官网同步

合并到 `main` 且校验通过后，`validate.yml` 用 `scripts/push-site.py` 把 `version.json` 与当前快照推到官网。版本没变时不推。

- 需要两个 Secret：`DOWNLOADS_URL`（后台接口网址，不公开）与 `DOWNLOADS_TOKEN`（只管预设的凭据）。未配置时跳过。
- 官网不接受同一版本号的不同内容，改了内容就要涨版本号。
- 官网保留最近两个版本的快照。
- `push-site.py` 来自官网下载插件，与主仓库的 `tools/release/push-site.py` 相同，不在这里修改。
