# dsh-git-bash

让 Windows 版 DeepSeek Harness 使用 Git for Windows 提供的 Bash。适用于 Desktop 的 Agent 模式，已在 Windows x64 和 DSH `0.4.0-rc.1` 上验证。

## 工作方式

- 普通 Shell 模式使用 DSH 的 `bash-sandbox` 执行器和 `dsh-tool-bash` 工具。权限和审批策略仍由 DSH 管理。
- 极简模式同时切换持久工具和 PTY 后端，并传入 Git Bash 的绝对路径。
- 内置模式、第三方模式和子预设在注册时按模块名处理。没有 Shell 工具的模式保持原样。显式关闭整组工具或无法判断的自定义条件保持原样。
- 只调整宿主进程的 PATH 顺序。卸载时释放注册监听和路径设置。不会改写 DSH 安装目录、其他插件、系统环境变量或用户预设文件。

插件依赖当前版 Cordis 的服务通知和 DSH 的预设注册接口。升级后可用下方诊断查看实际加载结果。自定义 Shell 后端、独立的手动终端面板和远程执行环境不在这个插件的控制范围内。

## 安装

先安装 Git for Windows。使用 DSH Desktop 的插件管理器链接本项目目录，或安装本地打包文件。也可以退出桌面程序后用 Desktop 随附的 CLI 安装本地包。

```powershell
dsh plugin --profile desktop add .\dsh-git-bash-0.1.0.tgz
```

安装后重启 DSH。如果通过目录链接安装，请保留该目录。旧版手动覆盖的 `pwsh-sandbox`、`bash-sandbox` 及完整的 `preset-standard` 会影响后续升级。先备份，再按需迁移其中的个性化设置。

## 可选配置

插件会检查 PATH 和常见安装目录，并验证 Git 目录结构。自定义安装路径可在桌面 profile 的 `cordis.patch.yml` 中显式指定。示例中的路径请按实际位置修改。

```yaml
- id: git-bash
  name: dsh-git-bash
  config:
    executable: 'D:\software\Git\bin\bash.exe'
    disableStandardPluginTools: true
    diagnostics: true
```

- `executable` 应指向 Git 安装目录下的 `bin\bash.exe`，不要填 `git-bash.exe` 或 Windows 的 WSL 启动器。路径无效时需要修正配置或移除插件包后重启。
- `disableStandardPluginTools` 默认关闭。设为 `true` 只在标准模式中关闭插件管理和插件市场工具。
- `diagnostics` 默认关闭。开启后在桌面 profile 生成 `git-bash.status.json`，记录宿主 PID、解析路径、模式 ID 和相关模块的激活情况。查看时核对时间和 PID。活动工具的最后一个数字为 `2`，代表插件已启动。

## 验证与卸载

```powershell
node --test
$resources = "$HOME\AppData\Local\Programs\DeepSeek Harness\resources"
& "$resources\runtime\primary-runtime\dependencies\node\bin\node.exe" .\scripts\check-host.mjs "$resources\app\dsh"
```

第二个命令适用于已解包的桌面安装，在独立进程中检查 Cordis 加载顺序、内置预设、普通 Bash 和持久 PTY。它不会启动模型会话。

卸载时从桌面 profile 的插件管理中移除整个 `dsh-git-bash` 包，删除为它添加的 `id: git-bash` 配置，然后完整重启 DSH。执行器和预设注册器依赖本插件的就绪通知，请勿只禁用单个插件行。
