<p align="center">
  <img src="./assets/readme/git-bash.svg" width="540" alt="DSH 中的 Git Bash 终端示例，echo 命令返回 Bash 5.2.37">
</p>

<h1 align="center">dsh-git-bash 0.1.0</h1>

<p align="center">让 Windows 版 <strong>DeepSeek Harness Desktop</strong> 的 Agent 默认用 <strong>Git Bash</strong> 执行命令。<br>普通命令和极简模式的持久终端都能用，无需复制整份预设。</p>

<p align="center">
  <a href="README.en.md">English</a> · <a href="#从-github-安装">安装</a> · <a href="#支持的模式">支持的模式</a> · <a href="#配置与诊断">配置与诊断</a> · <a href="https://github.com/HanaAyane/dsh-git-bash/issues">反馈</a>
</p>

<p align="center"><code>Windows&nbsp;x64</code> <code>DSH&nbsp;0.4.0-rc.1</code> <code>Git&nbsp;Bash&nbsp;5.2.37</code></p>

## 从 GitHub 安装

上方版本组合已通过实测。先安装 [Git for Windows](https://gitforwindows.org/)，并至少打开一次 DSH Desktop。以下两种方式任选一种。

### 插件管理器

打开 **插件 → 添加插件 → 安装第三方插件**，在 **包名或地址** 中粘贴下面一行，安装后完全退出并重启 DSH。

```text
github:HanaAyane/dsh-git-bash
```

### PowerShell

完全退出 DSH，包括系统托盘中的后台进程。使用 **Desktop 随附的 `dsh` 命令** 安装，完成后重新打开应用。

```powershell
dsh plugin --profile desktop add github:HanaAyane/dsh-git-bash
```

<details>
<summary>本地目录和离线安装包</summary>

开发时可在插件管理器里链接源码目录，链接期间请保留该目录。若已有本地 `.tgz` 文件，可在文件所在目录运行下面的命令。文件名按实际版本调整。

```powershell
dsh plugin --profile desktop add .\dsh-git-bash-0.1.0.tgz
```

如果以前手动改过 `bash-sandbox`、`pwsh-sandbox` 或 `preset-standard`，请先备份桌面配置，保留个性化设置，再移除重复的 Shell 配置。整份覆盖 `preset-standard` 会让旧插件清单盖过新版内置清单。

</details>

## 确认已生效

在 **标准模式** 下新建会话，让 Agent 执行 `echo "$BASH_VERSION"`。看到类似 `5.2.37(1)-release` 的版本号，就说明命令由 Bash 执行。实际版本取决于本机安装的 Git。

## 支持的模式

| 模式 | 安装后的行为 |
| --- | --- |
| 标准、PTC、创造 | Agent 使用 `bash` 工具，命令交给 DSH 的 `bash-sandbox` 执行。 |
| 极简 | 持久终端使用 Git Bash，同一会话中可保留当前目录和环境变量。 |
| 自定义模式和子预设 | 自动识别 DSH 的 Shell 工具，已验证翻译模式和 Purge 的无限制模式。 |
| 聊天模式 | 保持原样。已关闭全部 Shell 工具的其他模式也不会新增工具。 |

插件在 DSH 进程的 `PATH` 中优先选择 Git Bash，并在注册时调整预设。系统环境变量、磁盘上的预设文件以及 DSH 的权限和审批策略保持不变。独立终端面板、远程执行环境、自定义 Shell 后端和无法识别的启用条件不在切换范围内。

## 配置与诊断

通常无需配置。插件会从 `PATH` 和常见安装目录查找 Git for Windows。如果找不到 Git，或想查看各模式的加载结果，编辑桌面配置文件 `%USERPROFILE%\.dsh\profiles\desktop\cordis.patch.yml`，添加或更新以下条目，然后重启 DSH。

```yaml
- id: git-bash
  name: dsh-git-bash
  config:
    executable: 'D:\software\Git\bin\bash.exe'
    disableStandardPluginTools: false
    diagnostics: true
```

- **`executable`** 可省略。手动指定时，请改为本机 Git 目录下 `bin\bash.exe` 的绝对路径。`git-bash.exe` 和 Windows 的 WSL 启动器不适用。
- **`disableStandardPluginTools`** 默认 `false`。设为 `true` 只会关闭标准模式中的插件管理和插件市场工具。
- **`diagnostics`** 默认 `false`。示例开启了诊断，插件会在配置文件旁生成 `git-bash.status.json`。

检查诊断时，先用 `at` 和 `pid` 确认记录来自本次启动。`dialect` 应为 `bash`，`resolved` 应指向 Git 的 `bin\bash.exe`。在 `presets` 中找到目标模式，确认 `broken` 为 `false`，对应 `tools` 条目的最后一项为 `2`，表示工具已启动。

<details>
<summary>从源码运行测试</summary>

在仓库根目录运行单元测试。第二项检查需要已解包的 DSH Desktop，请按本机安装位置调整 `$resources`。

```powershell
node --test
$resources = "$HOME\AppData\Local\Programs\DeepSeek Harness\resources"
& "$resources\runtime\primary-runtime\dependencies\node\bin\node.exe" .\scripts\check-host.mjs "$resources\app\dsh"
```

[宿主检查脚本](scripts/check-host.mjs)在独立进程里验证 Cordis 加载顺序、内置预设、普通 Bash 命令和持久终端，不会启动模型会话。

</details>

## 卸载

从 Desktop 插件管理器移除整个 `dsh-git-bash` 包。如果手动添加过 `id: git-bash` 配置，也请删除该条目，然后完全退出并重启 DSH。执行器和预设注册器依赖插件的就绪通知，只禁用单个插件条目可能导致模式无法加载。
