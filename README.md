# DawnTick Presets · 晓刻预设仓库

[项目主页](https://www.muyangplus.top/projects/dawn-tick-presets/)

[晓刻 DawnTick](https://github.com/muyangplus/dawn-tick) 使用的学校作息、教务系统配置、法定放假安排与课表页面解析器。

新学校在这里提交即可接入，不需要改主仓库代码。合并到 `main` 即发布：应用从 `main` 读取 `version.json`，有更高版本时下载对应快照。

## 内容

| 类型 | 位置 | 说明 |
| --- | --- | --- |
| 学校 | `presets/schools/<学校>/school.json` | 学校信息、作息时间表、对教务系统的覆盖 |
| 教务系统 | `presets/systems/<系统>/system.json` | 名称、识别特征、登录入口 |
| 放假安排 | `presets/holidays/<年份>.json` | 国务院办公厅公布的放假与调休上班日 |
| 解析器 | 学校与系统目录下的 `parse.js`（可选） | 从课表页面 HTML 提取课程，在沙箱中运行 |
| 快照 | `snapshot/presets-<version>.json` | 由脚本生成的分发文件，不手改 |

## 我想……

| 目的 | 去处 |
| --- | --- |
| 请求适配一所学校，或补充学校信息 | [提交学校信息](https://github.com/muyangplus/dawn-tick-presets/issues/new?template=request-school.yml) |
| 报告已适配的学校解析出错 | [报告适配失效](https://github.com/muyangplus/dawn-tick-presets/issues/new?template=report-adapter-broken.yml) |
| 自己新增或修改学校、系统、放假安排、解析器 | [贡献指南](CONTRIBUTING.md) |
| 写解析器 | [解析器接口契约](sandbox/adapter-contract.md) |
| 了解沙箱能拦住什么 | [沙箱说明](sandbox/README.md) |
| 了解快照格式与版本规则 | [快照与版本](docs/snapshot.md) |

提 issue 不需要会写代码。请勿提交账号、密码、Cookie、学号、姓名或未脱敏的课表。

## 本地校验

需要 Node 24 及以上，没有第三方依赖。

```bash
npm run validate      # 全量校验
npm test              # 单元测试
npm run snapshot      # 重新生成快照
npm run sandbox:demo  # 演示沙箱的拦截效果
```

## 目录

| 路径 | 内容 |
| --- | --- |
| `presets/` | 学校、教务系统与放假安排的源文件 |
| `snapshot/` | 分发快照（生成物） |
| `schema/` | `school.json`、`system.json`、放假安排与快照的 JSON Schema |
| `scripts/` | 校验、快照生成与沙箱运行器 |
| `sandbox/` | 沙箱说明与解析器契约 |
| `docs/` | 快照格式与版本规则 |
| `test/` | 单元测试 |

## 许可证

[Apache-2.0](LICENSE)，与主仓库一致。

你的学校适配好了的话，欢迎点个 Star。
