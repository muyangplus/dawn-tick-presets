# 贡献指南

说明如何新增或修改学校、教务系统、放假安排与解析器，以及提交前要通过的检查。

## 提交流程

1. Fork 仓库并建分支，例如 `feat/school-<id>`、`fix/system-<id>`、`feat/parser-<id>`。
2. 修改 `presets/` 下的源文件。
3. 运行 `npm run validate -- --stale-snapshot` 和 `npm test`。
4. 开 PR，写明数据依据，例如公告链接、截图或实测页面。

只改 `presets/` 时不用更新版本和快照，由维护者合并后统一生成。改了其他目录，要按[版本规则](docs/snapshot.md#版本规则)更新 `version.json`，运行 `npm run snapshot` 并一起提交。

CI 会重跑校验、测试、快照生成和沙箱演示；PR 改了 `presets/` 以外的内容时，还要求快照与提交内容一致。合并前需要一位维护者审阅：数据类核对来源，解析器类逐行读代码。

> 合并到 `main` 即发布给已安装的应用。

## 新增或修改学校

新建 `presets/schools/<学校 id>/school.json`：

```json
{
  "id": "usts",
  "name": "苏州科技大学",
  "region": "江苏",
  "type": "university",
  "system": "jwglxt",
  "aliases": ["苏科大", "USTS"],
  "login": { "url": "https://jwgl.usts.edu.cn/jwglxt/xtgl/login_slogin.html" },
  "timetable": {
    "id": "usts",
    "name": "苏州科技大学",
    "source": "学校教务处公告",
    "periods": [
      { "periodNo": 1, "start": "08:00", "end": "08:45" },
      { "periodNo": 2, "start": "08:55", "end": "09:40" }
    ]
  }
}
```

只收录有真实作息数据的学校，不批量导入校名。

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 学校标识，匹配 `^[a-z][a-z0-9_-]*$`，建议与目录名一致 |
| `name` | 是 | 中文名 |
| `system` | 是 | 教务系统 id，须存在于 `presets/systems/`；不绑定时写 `null` |
| `timetable` | 是 | 作息时间表，见下文 |
| `shortName`、`region`、`province`、`city`、`tags`、`aliases` | 否 | 展示与搜索用 |
| `type` | 否 | 学校类型，如 `university`、`college`、`generic` |
| `generic` | 否 | `true` 表示通用作息，只用于 `_default` 目录 |
| `login.url` | 否 | 教务登录页的完整地址，`http` 或 `https`，不带参数。填了应用就能直接打开教务窗口 |
| `login`、`params`、`detect` 的其他内容 | 否 | 对教务系统的覆盖，见下文 |

出现其他字段时校验失败。

### 作息

- `source` 写明依据，如教务处公告、官网链接或用户截图。没有依据的时间不合并。
- `periodNo` 从 1 起连续递增。
- `start` 与 `end` 为 `HH:MM`，结束晚于开始，相邻节次不重叠。
- 通用作息放在 `_default` 目录，`id` 与 `timetable.id` 都是 `default`。

### 对教务系统的覆盖

| 字段 | 作用 | 限制 |
| --- | --- | --- |
| `login.entryPath`、`login.hint` | 覆盖系统的同名字段 | `entryPath` 以 `/` 开头，不含协议或域名 |
| `params` | 追加到登录入口的查询参数 | 值必须是字符串 |
| `detect` | 追加 `markers`、`timetableTableIds`、`timetableTableClasses` | 只能追加，不能删除系统特征，也不能写 `gridCellIdPatterns` |

这些覆盖目前只参与校验，尚未随快照正文分发到应用。

## 修改教务系统

文件为 `presets/systems/<系统 id>/system.json`。`id` 与目录名一致，且只能是 `jwglxt`、`qzdatasource`、`urp`、`other` 之一。新增系统 id 需要改主仓库，请先开 issue。

```json
{
  "id": "jwglxt",
  "name": "正方教务",
  "version": "1.0.0",
  "aliases": ["jwglxt", "正方教务"],
  "detect": {
    "markers": ["jwglxt", "xskb_list"],
    "timetableTableIds": ["kbtable"],
    "timetableTableClasses": ["kb", "timetable"],
    "gridCellIdPatterns": ["\\d{1,2}[-_]\\d{1,2}"]
  },
  "login": {
    "entryPath": "/jwglxt/xtgl/login_slogin.html",
    "hint": "个人课表查询在「信息查询 → 学生课表查询」"
  }
}
```

- `id`、`name`、`detect`、`login` 必填，`detect` 的四个键必须齐全。
- `markers` 与 `gridCellIdPatterns` 是正则字符串，JSON 里的反斜杠要转义。
- `other` 不参与识别，`detect` 的四个数组都为空。

## 更新放假安排

每年国务院办公厅公布下一年的放假安排后，新建 `presets/holidays/<年份>.json`：

```json
{
  "year": 2027,
  "source": "国务院办公厅关于 2027 年部分节假日安排的通知（国办发明电〔2026〕10号）",
  "holidays": [
    { "name": "元旦", "from": "2027-01-01", "to": "2027-01-03" }
  ],
  "workdays": [
    { "date": "2027-01-31", "name": "春节调休上班" }
  ]
}
```

- 只收录全国统一的安排，不收学校校历与地方安排。
- `source` 写通知标题与文号，PR 里附通知原文的出处。
- `from` 与 `to` 都是放假日，只放一天时两者相同。
- `workdays` 是调休上班的周末，没有时写 `[]`。
- 通知里属于上一年 12 月的日期写进新一年的文件。

应用按年份整年替换内置安排，没有收录的年份沿用内置数据。

## 新增或修改解析器

解析器是纯函数：输入 HTML，返回课程列表。写之前请先读[解析器接口契约](sandbox/adapter-contract.md)。

- 服务整个系统的解析器放在 `presets/systems/<系统>/parse.js`，只服务一所学校的放在 `presets/schools/<学校>/parse.js`。
- 两者都存在时，学校级优先。
- 有 `parse.js` 就必须在同目录的 `fixtures/` 提供脱敏页面样本与期望结果。

## 修改脚本或测试

`scripts/` 与 `test/` 只用 Node 内置模块，不引入第三方依赖。新逻辑需要对应的测试。

## 校验内容

`npm run validate` 逐项输出结论，任一项失败时退出码非 0。

| 类别 | 检查 |
| --- | --- |
| 结构 | `school.json`、`system.json`、放假安排与快照符合 `schema/` 下的 JSON Schema |
| 语义 | 上文列出的作息、放假日期、覆盖、识别特征规则 |
| 引用 | 学校引用的系统存在；系统 id 集合与主仓库约定一致 |
| 解析器 | 有夹具；只导出 `parse`；不含禁用写法；沙箱运行结果与期望逐条一致 |
| 快照 | 能从源文件完整复现，哈希正确 |
| 版本 | `version` 是 SemVer，`schemaVersion` 是正整数，`channel` 为 `stable` 或 `beta` |

## 选择 issue 模板

| 情况 | 模板 |
| --- | --- |
| 学校还没有 `school.json`，或要补充作息、系统信息 | [提交学校信息](https://github.com/muyangplus/dawn-tick-presets/issues/new?template=request-school.yml)，自动加 `school-request` 标签 |
| 学校已适配，但登录页打不开、识别不到课表或结果有误 | [报告适配失效](https://github.com/muyangplus/dawn-tick-presets/issues/new?template=report-adapter-broken.yml)，自动加 `adapter-broken` 标签 |

维护者按这两个标签筛选，请不要手动更改。

## 数据与授权

不要提交教务账号、密码、Cookie、真实学号姓名或未脱敏的课表。提交 PR 即同意以 Apache-2.0 授权，并确认内容不侵犯第三方权利。
