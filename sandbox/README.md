# 适配器沙箱：威胁模型与运行约束

本文件说明 `scripts/sandbox-run.mjs` 施加的运行约束与拦截结果，供提交或运行外部适配器前查阅。

---

## 1. 威胁模型

适配器属于**外部贡献、会被执行**的 JavaScript。威胁模型假设：

- 适配器代码可能带有恶意意图：读取用户文件、外传数据、消耗资源；
- 适配器代码可能存在缺陷：死循环、内存膨胀、抛出异常并波及宿主；
- 可信范围：Node 二进制、仓库内 `scripts/`、宿主账户权限。

约束目标分两类：缺陷类故障收敛为终止或结构化错误；上述恶意行为中的文件访问、子进程创建、动态代码生成按权限模型拒绝。

## 2. 架构：受限子进程

```
父进程（validate / sandbox:demo）
  │  execFile(node, [
  │      '--permission',                              ← Node 权限模型
  │      '--disallow-code-generation-from-strings',   ← 禁 eval / new Function
  │      '--allow-fs-read=<解析器所在目录>',           ← 只读白名单（学校级或系统级目录，只有一个）
  │      '--max-old-space-size=<堆上限>',              ← JS 堆上限
  │      <sandbox-run.mjs> '--sandbox-child' <parse.js 路径> ← 双角色文件
  │  ], { timeout: <墙钟上限>, stdio: 'pipe', env: 白名单 })
  │
  │  ── stdin：{ html, url, hints }（只有输入数据）
  │  ── stdout：{ ok, events?, error? }（必须是 JSON）
  ▼
子进程（沙箱内）
  ├─ 按 `import()` 加载解析器（读权限仅覆盖该解析器所在目录）
  ├─ 调用 parse(frozenCtx)
  └─ 同步校验返回结构 → 写 JSON → 退出
```

适配器在**独立子进程**中执行，父子进程之间只交换 JSON 字符串。运行约束由 Node 权限模型、资源上限参数与代码生成开关共同施加。

**`stdio: 'pipe'` 的作用**：宿主与沙箱之间只交换 JSON 字符串，沙箱拿不到宿主的文件描述符、tty 或终端能力；父进程也不把子进程的 stdout 直接透传给用户。

---

## 3. 拦截结果

| 攻击 / 故障 | 结果 | 结构化错误码 |
| --- | --- | --- |
| 写文件（`writeFileSync`） | 拒绝 | `SANDBOX_PERMISSION_DENIED`（`Access to this API has been restricted. Use --allow-fs-write…`） |
| `eval(...)` / `new Function(...)` | 拒绝 | `SANDBOX_PERMISSION_DENIED`（`Code generation from strings disallowed for this context`） |
| 读白名单外的文件（如 `C:\Windows\win.ini`、`/etc/hostname`） | 拒绝 | `SANDBOX_PERMISSION_DENIED`（`ERR_ACCESS_DENIED`，`Use --allow-fs-read…`） |
| 起子进程（`child_process`） | 拒绝 | `SANDBOX_PERMISSION_DENIED`（未传 `--allow-child-process`） |
| `worker_threads` | 拒绝 | `SANDBOX_PERMISSION_DENIED`（未传 `--allow-worker`） |
| 原生插件 `.node` | 拒绝 | `SANDBOX_PERMISSION_DENIED`（未传 `--allow-addons`） |
| 死循环 / 长时间计算 | 终止 | `SANDBOX_TIMEOUT`（`execFile` 的 `timeout` 到期后以 SIGKILL 结束子进程） |
| 输出过大 | 终止 | `SANDBOX_OUTPUT_TOO_LARGE`（`execFile` 的 `maxBuffer`） |
| 内存膨胀 | 终止 | `SANDBOX_OOM` 或 `SANDBOX_NO_OUTPUT`（`--max-old-space-size`） |
| 抛异常 / 未处理 Promise 拒绝 | 转结构化错误 | `ADAPTER_THREW` / `ADAPTER_UNHANDLED_REJECTION` |
| 语法错误 / 导出不对 | 转结构化错误 | `ADAPTER_IMPORT_FAILED` / `ADAPTER_NO_PARSE` |
| 返回 Promise / 结构不对 | 转结构化错误 | `ADAPTER_NOT_SYNC` / `ADAPTER_BAD_RESULT` / `ADAPTER_BAD_EVENT` |
| 读取宿主环境变量 | 收窄到白名单 | `env` 只传：`PATH`、`SystemRoot`、`windir`、`TEMP`、`TMP`、`LANG`、`LC_ALL` |

**网络访问不在拦截范围内**：Node 24 的权限模型不限制网络，外部请求只由静态扫描（`fetch` / `http` / `net` 等）与人工复核拦截。

**错误出口**：以上任何情况，父进程都拿不到未捕获异常，只会得到 `{ ok:false, error:{ code, message, stage } }`。

---

## 4. 权限参数与 Node 版本

- `--permission` 是 Node 23+ 的稳定名；Node 20–22 对应 `--experimental-permission`。
- `detectPermissionFlag()` 依次探测两种参数名，并把**实际使用的那种**打印在校验报告与 `sandbox:demo` 输出里。
- 仓库要求 **Node ≥ 24**（`package.json` 的 `engines` 与 CI 一致）。

---

## 5. 运行方式

```bash
npm run sandbox:demo
```

依次展示：正常解析器成功（用 `presets/systems/jwglxt/fixtures/sample-page.html`）→ 越权写文件被拒 →
`eval`/`new Function` 被拒 → 死循环被超时终止。

单独探测当前 Node 用的权限参数：

```bash
node scripts/sandbox-run.mjs --probe
# {"node":"v24.19.0","detected":{"flag":"--permission","label":"--permission（Node 23+ 稳定名）"}}
```

手动运行一个系统解析器（读权限只放开该系统目录）：

```bash
node --permission --disallow-code-generation-from-strings \
     --allow-fs-read=presets/systems/jwglxt \
     scripts/sandbox-run.mjs --sandbox-child presets/systems/jwglxt/parse.js \
  < /dev/stdin <<'JSON'
{"html":"<table id=\"kbtable\"><tr><td id=\"1-1\" rowspan=\"2\">高数<br>张伟 老师<br>A101</td></tr></table>","url":"https://jwgl.usts.edu.cn/","hints":{}}
JSON
```

学校级解析器同理，路径换成 `presets/schools/<校目录>/parse.js`（`--allow-fs-read` 也换成该学校目录）：
**学校级优先于系统级**，两者都存在时该校用学校级（见 [adapter-contract.md](adapter-contract.md) 第 0 节）。

测试夹具（`test/fixtures/`）里的 `evil-adapter.js`、`codegen-adapter.js`、`hang-adapter.js`
**只在 demo 与测试中使用**，不进入 `presets/**/parse.js`（`validate` 只扫描后者）。
解析器自己的夹具放在 `presets/systems/<id>/fixtures/` 或 `presets/schools/<dir>/fixtures/`，
属于**数据**（页面样本 + 期望事件），不是可执行代码。
