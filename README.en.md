<p align="center">
  <img src="./assets/readme/git-bash.svg" width="540" alt="Git Bash in DSH showing Bash 5.2.37 in response to the echo command">
</p>

<h1 align="center">dsh-git-bash 0.1.0</h1>

<p align="center">Make <strong>Git Bash</strong> the default shell for agents in <strong>DeepSeek Harness Desktop</strong> on Windows.<br>Run one-off commands and use Minimal mode’s persistent terminal without copying entire presets.</p>

<p align="center">
  <a href="README.md">中文</a> · <a href="#install-from-github">Install</a> · <a href="#supported-modes">Modes</a> · <a href="#configuration-and-diagnostics">Settings</a> · <a href="https://github.com/HanaAyane/dsh-git-bash/issues">Issues</a>
</p>

<p align="center"><code>Windows&nbsp;x64</code> <code>DSH&nbsp;0.4.0-rc.1</code> <code>Git&nbsp;Bash&nbsp;5.2.37</code></p>

## Install from GitHub

Tested with the versions listed above. Install [Git for Windows](https://gitforwindows.org/) and open DSH Desktop at least once. Choose either installation method below.

### Plugin manager

Open **Plugins → Add plugin → Install a third-party plugin**. Paste the following into **Package name or address**, install the plugin, then fully quit and reopen DSH.

```text
github:HanaAyane/dsh-git-bash
```

### PowerShell

Quit DSH completely, including the system tray app. Run the following command with the **`dsh` CLI bundled with Desktop**, then reopen the app.

```powershell
dsh plugin --profile desktop add github:HanaAyane/dsh-git-bash
```

<details>
<summary>Local directories and offline packages</summary>

For development, link the source directory in the plugin manager and keep it in place. If you already have a local `.tgz` package, run the following command from its directory. Adjust the filename to match your version.

```powershell
dsh plugin --profile desktop add .\dsh-git-bash-0.1.0.tgz
```

If you previously changed `bash-sandbox`, `pwsh-sandbox`, or `preset-standard`, back up your desktop profile and preserve your custom settings before removing duplicate shell overrides. A full `preset-standard` override can keep an outdated plugin list in place after a DSH upgrade.

</details>

## Verify the installation

Start a new session in **Standard mode** and ask the agent to run `echo "$BASH_VERSION"`. A version string such as `5.2.37(1)-release` confirms that Bash ran the command. The exact version depends on your Git installation.

## Supported modes

| Mode | What changes |
| --- | --- |
| Standard, PTC, Creator | The agent uses the `bash` tool. DSH runs commands through `bash-sandbox`. |
| Minimal | The persistent Git Bash terminal keeps the working directory and environment variables between commands in the same session. |
| Custom modes and child presets | The plugin detects DSH’s Bash and PowerShell tools when each preset registers. Tested with a translation preset and Purge’s Unrestricted mode. |
| Chat | No shell tools are added to Chat or to modes with all shell tools disabled. |

The plugin adjusts the DSH process’s `PATH` and in-memory presets. System environment variables, preset files, and DSH’s permission and approval policies stay unchanged. The standalone terminal panel, remote environments, custom shell backends, and unrecognized activation conditions are outside its scope.

## Configuration and diagnostics

Most installations need no configuration. The plugin searches `PATH` and common Git for Windows directories. To specify a custom path or inspect loaded tools, add or update the following entry in `%USERPROFILE%\.dsh\profiles\desktop\cordis.patch.yml`, then restart DSH.

```yaml
- id: git-bash
  name: dsh-git-bash
  config:
    executable: 'D:\software\Git\bin\bash.exe'
    disableStandardPluginTools: false
    diagnostics: true
```

- **`executable`** is optional. If you set it, use the absolute path to `bin\bash.exe` inside your Git installation. Avoid `git-bash.exe` and the Windows WSL launcher.
- **`disableStandardPluginTools`** defaults to `false`. Set it to `true` to disable the plugin manager and marketplace tools in Standard mode only.
- **`diagnostics`** defaults to `false`. The example turns it on so the plugin writes `git-bash.status.json` next to the profile configuration.

Check `at` and `pid` to confirm the report is from the latest startup. Look for `bash` in `dialect` and Git’s `bin\bash.exe` in `resolved`. Find your mode in `presets`. Its `broken` field should be `false`. A final value of `2` in a `tools` entry means that tool started.

<details>
<summary>Run tests from source</summary>

Run the unit tests from the repository root. The second check requires an unpacked DSH Desktop installation. Adjust `$resources` to match its location.

```powershell
node --test
$resources = "$HOME\AppData\Local\Programs\DeepSeek Harness\resources"
& "$resources\runtime\primary-runtime\dependencies\node\bin\node.exe" .\scripts\check-host.mjs "$resources\app\dsh"
```

The [host check](scripts/check-host.mjs) verifies Cordis startup order, built-in presets, one-off Bash commands, and the persistent terminal in an isolated process without starting a model session.

</details>

## Uninstall

Remove the entire `dsh-git-bash` package in Desktop’s plugin manager. If you added an `id: git-bash` entry to your profile, remove it too. Fully quit and reopen DSH. Disabling just the plugin entry can prevent modes from loading because the executor and preset registry wait for the plugin’s readiness signal.
