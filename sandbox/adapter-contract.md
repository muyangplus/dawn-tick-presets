# 解析器接口契约

规定 `parse.js` 的位置、输入输出、禁用写法与夹具要求。运行环境见[沙箱说明](README.md)。

## 位置与优先级

| 位置 | 作用范围 |
| --- | --- |
| `presets/systems/<系统>/parse.js` | 使用该系统的所有学校，默认放这里 |
| `presets/schools/<学校>/parse.js` | 仅这所学校，用于页面结构与系统通用版不同时 |

两者都存在时，学校级优先。每个目录只允许一个 `.js` 文件。

## 接口

```js
export function parse({ html, url, hints }) {
  return { events: [] };
}
```

文件只能有这一个导出，不能使用 CommonJS。函数必须同步返回。

### 输入

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `html` | `string` | 登录后的课表页面 |
| `url` | `string` | 页面地址，用于区分同一系统的不同入口 |
| `hints` | `object` | 系统的 `detect` 配置，可能为空对象 |

输入对象被冻结，不能修改。

### 输出

返回 `{ events: [...] }`，每个事件的字段如下：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `title` | `string` | 是 | 课程名 |
| `dayOfWeek` | `integer` | 是 | 1 为周一，7 为周日 |
| `periodStart` | `integer` | 是 | 起始节次，从 1 开始 |
| `periodEnd` | `integer` | 是 | 结束节次（含），不小于 `periodStart` |
| `room` | `string` | 否 | 教室，未知时为 `""` |
| `teacher` | `string` | 否 | 教师，未知时为 `""` |
| `weeks` | `integer[]` | 否 | 上课周次，`[]` 表示没有解析出周次 |

没有解析到课程时返回空数组，不要抛异常。

## 禁用写法

静态扫描命中以下任一写法即失败，并报出行号。注释不计入。

| 写法 | 原因 |
| --- | --- |
| `import`、`require(` | 加载模块 |
| `process`、`global`、`globalThis` | 访问宿主进程或全局对象 |
| `child_process`、`fs` | 启动进程、读写文件 |
| `net`、`http`、`https`、`fetch`、`XMLHttpRequest`、`WebSocket` | 访问网络 |
| `eval(`、`Function(` | 动态执行代码 |
| `__proto__`、`constructor[` | 修改原型链 |
| `while(true)`、`setInterval(` | 无限循环 |

完整规则见 `scripts/validate.mjs` 的 `FORBIDDEN_PATTERNS`。字符串里出现这些词同样会命中。

## 编写建议

- 参考[正方教务的解析器](../presets/systems/jwglxt/parse.js)。它读取 `id="日-节"` 的格子，`rowspan` 是连续的节数。
- 沙箱里没有 DOM，只能用正则和字符串处理。
- 优先使用 `hints` 里的表格 id 与 class，避免写死。
- 一个格子里有多门课时自行拆分。

## 夹具

有 `parse.js` 的目录必须有 `fixtures/`，至少包含：

- 页面样本，如 `sample-page.html`：只保留页面结构，删除学号、姓名、Cookie 与令牌；
- 期望结果，如 `expected-events.json`：

```json
{
  "id": "jwglxt-sample-page",
  "system": "jwglxt",
  "school": "usts",
  "adapter": "parse.js",
  "fixtures": { "page": "sample-page.html", "events": "expected-events.json" },
  "input": { "url": "https://example.edu.cn/xskb/query", "hints": {} },
  "expect": {
    "minEvents": 1,
    "events": [
      { "title": "高等数学", "dayOfWeek": 1, "periodStart": 1, "periodEnd": 2, "room": "A101", "teacher": "张老师", "weeks": [] }
    ]
  }
}
```

| 字段 | 要求 |
| --- | --- |
| `school` | 可选，其余顶层字段必填 |
| `system` | 系统级夹具等于目录名；学校级夹具等于该校 `school.json` 的 `system` |
| `expect.events` | 与沙箱运行结果逐条比对 |
| `expect.minEvents`、`expect.maxEvents` | 可选的条数上下限 |

有多个用例时逐个执行。提交前运行 `npm run validate` 与 `npm test`。
