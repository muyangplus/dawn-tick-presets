# 解析器沙箱

说明 `scripts/sandbox-run.mjs` 如何运行外部贡献的解析器，以及能拦住和拦不住什么。

## 威胁模型

解析器是会被执行的外部代码，可能带有恶意，也可能有死循环、内存膨胀等缺陷。Node 本身、仓库的 `scripts/` 与宿主账户权限视为可信。

沙箱的目标是拒绝文件访问、子进程和动态代码，并把故障变成结构化错误，不影响宿主进程。

**沙箱不拦截网络。** Node 24 的权限模型不限制网络访问，外部请求只靠静态扫描与人工审阅发现。

## 运行方式

父进程为每次解析启动一个子进程，两者只通过标准输入输出交换 JSON：

1. 父进程用 `--permission` 等参数启动 Node，只放开解析器所在目录的读权限。
2. 父进程从标准输入传入 `{ html, url, hints }`。
3. 子进程加载解析器，调用 `parse`，检查返回结构。
4. 子进程从标准输出写回 `{ ok, events?, error? }` 后退出。

| 约束 | 取值 |
| --- | --- |
| 文件读取 | `--allow-fs-read`，仅解析器所在目录 |
| 写文件、子进程、worker、原生插件 | 不授权，一律拒绝 |
| `eval`、`new Function` | `--disallow-code-generation-from-strings` |
| 时间、堆内存、输出体积 | 见 `scripts/sandbox-run.mjs` 的 `SANDBOX_LIMITS` |
| 环境变量 | 只传 `SANDBOX_LIMITS.envAllowlist` 列出的变量 |

`--permission` 在 Node 20–22 上叫 `--experimental-permission`，脚本会自动探测；仓库只支持 Node 24 及以上。

## 错误码

失败时返回 `{ ok: false, error: { code, message, stage } }`。常见的错误码：

| 错误码 | 原因 |
| --- | --- |
| `SANDBOX_PERMISSION_DENIED` | 越权读写文件、启动子进程、动态生成代码 |
| `SANDBOX_TIMEOUT` | 超时，子进程被 SIGKILL 结束 |
| `SANDBOX_OUTPUT_TOO_LARGE` | 输出超过上限 |
| `SANDBOX_OOM`、`SANDBOX_NO_OUTPUT` | 内存超限或没有输出就退出 |
| `ADAPTER_IMPORT_FAILED`、`ADAPTER_NO_PARSE` | 语法错误，或没有导出 `parse` |
| `ADAPTER_THREW`、`ADAPTER_UNHANDLED_REJECTION` | 解析器抛出异常 |
| `ADAPTER_NOT_SYNC`、`ADAPTER_BAD_RESULT`、`ADAPTER_BAD_EVENT` | 返回了 Promise，或返回结构不符合契约 |

## 命令

```bash
npm run sandbox:demo                  # 正常解析、越权写文件、动态代码、死循环
node scripts/sandbox-run.mjs --probe  # 显示当前 Node 使用的权限参数
```

手动运行一个解析器：

```bash
node --permission --disallow-code-generation-from-strings \
     --allow-fs-read=presets/systems/jwglxt \
     scripts/sandbox-run.mjs --sandbox-child presets/systems/jwglxt/parse.js <<'JSON'
{"html":"<table id=\"kbtable\"><tr><td id=\"1-1\" rowspan=\"2\">高数<br>张老师<br>A101</td></tr></table>","url":"https://example.edu.cn/","hints":{}}
JSON
```

学校级解析器把两处 `presets/systems/jwglxt` 换成 `presets/schools/<学校>`。

`test/fixtures/` 里的恶意示例只用于演示与测试。
