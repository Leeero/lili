<div align="center">

<img src="./screenshots/logo.svg" width="112" alt="lili logo" />

# lili

**以音乐播放为核心的哔哩哔哩桌面客户端**

把 B 站上的音乐、歌单、收藏夹变成一台真正的本地播放器：统一的播放队列、高品质音频、歌词、本地文件与在线内容混排。

<p>
  <a href="https://github.com/Leeero/lili/releases"><img src="https://badgen.net/github/tag/Leeero/lili?label=最新版本&color=blueviolet" alt="Latest version" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-PolyForm%20Noncommercial%201.0.0-orange.svg" alt="License" /></a>
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-2ea44f.svg" alt="Platform" />
  <img src="https://img.shields.io/badge/Electron%2038%20%2B%20React%2019%20%2B%20TypeScript-3178c6.svg" alt="Stack" />
  <a href="https://github.com/Leeero/lili/pulls"><img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg" alt="PRs welcome" /></a>
</p>

<img src="./screenshots/home.png" width="100%" alt="lili 主界面：发现音乐、新歌列表与常驻舞台" />

</div>

> **非官方项目。** 本项目与哔哩哔哩（Bilibili）没有任何官方关联或背书。lili 基于 [`wood3n/biu`](https://github.com/wood3n/biu) 二次开发，仅限非商业用途，详见 [许可证与上游归属](#许可证与上游归属)。

## 目录

- [功能特性](#功能特性)
- [界面预览](#界面预览)
- [下载安装](#下载安装)
- [首次启动](#首次启动)
- [从上游 Biu 迁移](#从上游-biu-迁移)
- [本地开发](#本地开发)
- [技术栈](#技术栈)
- [项目结构](#项目结构)
- [常用命令](#常用命令)
- [测试与校验](#测试与校验)
- [常见问题](#常见问题)
- [参与贡献](#参与贡献)
- [相关文档](#相关文档)
- [许可证与上游归属](#许可证与上游归属)
- [鸣谢](#鸣谢)
- [免责声明](#免责声明)

## 功能特性

### 播放

- **统一队列**：在线音频、收藏夹内容与本地音乐进入同一个播放队列，不因来源不同而割裂体验。
- **高品质音频**：优先获取可用音质，支持无损 FLAC、192K 与 Hi-Res（受账号权限限制，见 [常见问题](#常见问题)）。
- **完整播放体验**：全屏播放器、逐句歌词、分 P 切换、播放列表、迷你播放器一应俱全。
- **不打扰**：锁屏、休眠或耳机断开时自动暂停；系统托盘常驻，支持最小化隐藏与全局快捷键。

### 曲库

- **发现与榜单**：发现音乐、音乐综合榜单、搜索（含多类型搜索）。
- **音乐库**：集中呈现自己创建与收藏的歌单，按归属分段展示，保留 B 站账户原有的收藏数据。
- **本地音乐**：扫描本地目录，读取内嵌封面与元数据，与在线内容同队列播放。
- **历史与队列**：观看历史、播放队列独立成页，随时接续上次的听歌进度。

### 下载与账号

- **下载**：支持下载视频或仅提取音频，收藏夹内容可批量下载，并配有任务管理页面。
- **账号能力**：扫码 / 短信 / 密码登录，个人信息、关注列表、动态与创作者内容浏览收纳在音乐主流程之外。

### 外观与系统集成

- **主题**：浅色 / 深色模式，可调整字体、主色、圆角与播放器显示项。
- **系统集成**：托盘菜单、任务栏缩略图按钮、可自定义的全局快捷键、自动更新。

## 界面预览

<table>
  <tbody>
    <tr>
      <td width="50%"><img src="./screenshots/library.png" alt="我的音乐：左栏播放列表、右栏曲目" /></td>
      <td width="50%"><img src="./screenshots/now-playing.png" alt="沉浸舞台：封面、逐句歌词与播放队列" /></td>
    </tr>
    <tr>
      <td width="50%"><img src="./screenshots/settings-playback.png" alt="设置 · 播放：音质偏好、播放上报与自动暂停" /></td>
      <td width="50%" align="center" valign="middle"><img src="./screenshots/mini-player.png" width="360" alt="迷你播放器" /></td>
    </tr>
  </tbody>
</table>

## 下载安装

前往 [Releases](https://github.com/Leeero/lili/releases/latest) 下载对应平台的安装包（`<arch>` 为 `x64` 或 `arm64`）。

| 平台 | 推荐产物 | 说明 |
| --- | --- | --- |
| <img src="https://img.shields.io/badge/Windows-10%2F11-0078D6?logo=windows&logoColor=white" alt="Windows" /> | `win-setup`（NSIS） | 一键安装、快捷方式、自动更新完整；需要写入磁盘 |
| <img src="https://img.shields.io/badge/Windows-10%2F11-0078D6?logo=windows&logoColor=white" alt="Windows" /> | `win-portable` | 免安装，适合 U 盘或临时环境；应用内更新受限 |
| <img src="https://img.shields.io/badge/macOS-12%2B-000000?logo=apple&logoColor=white" alt="macOS" /> | `.dmg` | 拖拽安装；也可选 `.zip` 用于脚本分发 |
| <img src="https://img.shields.io/badge/Linux-x64%2Farm64-FCC624?logo=linux&logoColor=000000" alt="Linux" /> | `.AppImage` | 发行版通用，下载即用，需 `chmod +x` |
| <img src="https://img.shields.io/badge/Linux-x64%2Farm64-FCC624?logo=linux&logoColor=000000" alt="Linux" /> | `.deb` / `.rpm` | 桌面与菜单集成更好，依赖发行版 |

文件名形如 `lili-<version>-mac-arm64.dmg`。Releases 中的 `*.yml`、`*.blockmap` 是自动更新辅助文件，手动下载可忽略。

**系统要求**

| 平台    | 最低版本        | 架构           |
| ------- | --------------- | -------------- |
| Windows | Windows 10 / 11 | `x64`、`arm64` |
| macOS   | macOS 12+       | `x64`、`arm64` |
| Linux   | 主流发行版      | `x64`、`arm64` |

不确定架构时：Windows 看「设置 → 系统 → 关于 → 系统类型」；macOS 看「关于本机」中的芯片（Apple 芯片选 `arm64`，Intel 选 `x64`）；Linux 执行 `uname -m`（`x86_64` → `x64`，`aarch64` → `arm64`）。

> Arch Linux 的 AUR 包 [`biu-bin`](https://aur.archlinux.org/packages/biu-bin) 打包的是**上游 Biu**，不是 lili；lili 目前没有 AUR 包。

**自动更新**：应用会定期检查 GitHub Releases 并在应用内完成更新；Windows 免安装版受限，建议手动下载替换。

## 首次启动

**macOS 提示「无法验证开发者」或「已损坏」属预期现象。** 本项目没有 Apple Developer ID 证书，打包时 `codesign` 回落到 ad-hoc 签名、未做公证，`spctl` 评估结果为 `rejected`——不是包损坏。

任选一种方式打开：

1. 在「访达」中右键点击 `lili.app` → **打开** → 再点 **打开**（只需一次）；
2. 「系统设置 → 隐私与安全性」底部点 **仍要打开**；
3. 命令行移除隔离标记：

   ```bash
   xattr -dr com.apple.quarantine /Applications/lili.app
   ```

Windows 的 SmartScreen 提示同理：点「更多信息 → 仍要运行」。

## 从上游 Biu 迁移

lili 更换了打包身份（`appId` 由 `com.biu.wood3n` 改为 `com.leeero.lili`），因此**与上游 Biu 不是同一个应用**：

- 已安装的上游 Biu 不会自动升级到 lili，需手动下载安装；
- 两者可以并存，用户数据目录相互独立；
- 想沿用上游的登录态、收藏与下载记录，可把旧数据目录复制到新目录（把路径中的 `Biu` 换成 `lili`）：

  | 平台    | 上游 Biu 数据目录                   | lili 数据目录                        |
  | ------- | ----------------------------------- | ------------------------------------ |
  | Windows | `%APPDATA%\Biu`                     | `%APPDATA%\lili`                     |
  | macOS   | `~/Library/Application Support/Biu` | `~/Library/Application Support/lili` |
  | Linux   | `~/.config/Biu`                     | `~/.config/lili`                     |

## 本地开发

**环境要求**

| 依赖    | 版本        | 约束位置                              |
| ------- | ----------- | ------------------------------------- |
| Node.js | **22.17.1** | `.nvmrc`、`package.json` 的 `engines` |
| pnpm    | **10.24.0** | `package.json` 的 `packageManager`    |

```bash
corepack enable     # 自动对齐 pnpm 版本
pnpm install        # postinstall 会下载 Electron 二进制
pnpm dev            # Rsbuild 起在 5678，并自动拉起 Electron 窗口
pnpm build          # 构建生产产物
```

**开发须知**

- `pnpm dev` 启动的是**桌面应用**，不会打开浏览器。Electron 由 `plugins/electron-dev.ts` 拉起，改动主进程代码会自动重建并重启窗口。
- 只想在浏览器里调界面，访问 `http://localhost:5678/#/`。路由是 **HashRouter**，路径必须带 `#`；写成 `http://localhost:5678/settings` 会因相对资源路径 404 而白屏。
- 浏览器模式下直接请求 B 站接口会被 **CORS 拦截**（控制台 `Network Error`），这是预期现象：请求头改写只存在于 Electron 主进程的 `electron/network/interceptor.ts`。需要真实数据请用 `pnpm dev` 打开的窗口。
- 本机 Node 版本与 `engines` 不一致时，`.npmrc` 的 `engine-strict=true` 会直接拒绝安装，临时绕过：`pnpm install --config.engine-strict=false`。
- 提交前 husky + lint-staged 会自动跑 ESLint / Stylelint / Prettier；提交信息遵循 Conventional Commits（由 commitlint 校验）。

## 技术栈

| 层     | 选型                                                            |
| ------ | --------------------------------------------------------------- |
| 桌面壳 | Electron 38、electron-builder、electron-updater、electron-store |
| 界面   | React 19、React Router 7、HeroUI、Tailwind CSS 4、Framer Motion |
| 状态   | Zustand 5（配合 immer）                                         |
| 构建   | Rsbuild、TypeScript 5、Rollup / esbuild                         |
| 媒体   | fluent-ffmpeg（内置 ffmpeg 二进制）、music-metadata、jsencrypt  |
| 质量   | Vitest、Testing Library、ESLint 9、Stylelint、Prettier、knip    |

渲染进程通过 preload 暴露的 IPC 与主进程通信；B 站接口封装在 `src/service/`（一接口一文件），DTO 经 `src/adapters/` 转换为 `src/domain/` 中的领域模型后再进入 UI。

## 项目结构

```
.
├── electron/          # 主进程：窗口、菜单、托盘、IPC、网络拦截、自动更新、ffmpeg
├── shared/            # 主进程与渲染进程共享的类型与工具
├── src/
│   ├── adapters/      # B 站 DTO → 领域模型
│   ├── app/           # 应用外壳：壳层状态与槽位渲染
│   ├── domain/        # 领域模型类型
│   ├── features/      # 领域能力：播放、曲库、搜索、下载、本地音乐、社交
│   ├── layout/        # 顶栏 / 侧栏 / 播放栏与路由契约
│   ├── pages/         # 路由页面
│   ├── service/       # B 站 API 封装与请求层
│   ├── store/         # Zustand 全局状态
│   └── ui/            # 通用 UI：primitives / patterns / tokens
├── tests/             # Vitest 测试
├── plugins/           # Rsbuild 插件（Electron 集成）
└── tools/             # 设计保真度与几何校验工具
```

## 常用命令

| 命令                         | 作用                              |
| ---------------------------- | --------------------------------- |
| `pnpm dev`                   | 开发模式，自动拉起 Electron 窗口  |
| `pnpm build`                 | 构建生产产物                      |
| `pnpm test`                  | Vitest（watch 模式）              |
| `pnpm exec vitest run`       | 单次运行全部测试                  |
| `pnpm exec eslint <file>`    | 按文件检查代码风格                |
| `pnpm exec stylelint <file>` | 按文件检查样式                    |
| `pnpm knip`                  | 检查未使用的文件与依赖            |
| `pnpm release`               | 用 changelogen 生成版本与更新日志 |

## 测试与校验

- **单元测试**：`pnpm exec vitest run`；测试位于 `tests/`，覆盖 store、适配器、播放状态流转等纯逻辑。
- **视觉保真**：`pnpm verify:fidelity` 系列对比设计稿与实现截图（依赖本地 `.venv` 与浏览器，仅在需要回归界面时使用）。
- **令牌与阶段护栏**：`pnpm verify:literals`、`pnpm verify:phase-drift` 防止设计令牌硬编码与阶段回退。
- **类型检查**：`pnpm exec tsc --noEmit` 存在库层面的基线报错，**只判断「改动文件是否新增报错」**，不要把它当作全绿门禁。

CI（`.github/workflows/`）在 PR 上运行 ESLint 审查、knip 报告与测试构建；`release.yml` 负责多平台打包发版。

## 常见问题

<details>
<summary><b>需要登录吗？部分歌曲无法播放或音质受限？</b></summary>

浏览与本地音乐无需登录。部分音频清晰度、收藏夹与账号相关能力需要登录，个别高音质（无损、Hi-Res、大会员专享）取决于账号权限——这是平台侧限制，不是播放器故障。

</details>

<details>
<summary><b>macOS 打不开 / Windows 提示不安全？</b></summary>

见 [首次启动](#首次启动)：ad-hoc 签名与未公证是刻意取舍，右键打开或在系统设置中放行即可。

</details>

<details>
<summary><b>浏览器打开是白屏，或者接口全部跨域失败？</b></summary>

路由是 HashRouter，请访问 `http://localhost:5678/#/`；跨域是预期现象，真实数据请在 Electron 窗口内查看。

</details>

<details>
<summary><b>lili 和上游 Biu 是什么关系？能自动升级吗？</b></summary>

lili 是上游的二次开发分支，上游提交记录完整保留。由于更换了 `appId`，两者互不覆盖、不会自动升级，数据目录也相互独立，详见 [从上游 Biu 迁移](#从上游-biu-迁移)。

</details>

<details>
<summary><b>听歌记录会同步到云端吗？</b></summary>

不会。没有自建服务端，登录态、播放进度、下载任务等均保存在本机的用户数据目录中。

</details>

<details>
<summary><b>可以商用或二次分发吗？</b></summary>

不可以。本项目使用 PolyForm Noncommercial 1.0.0，任何商业用途均被禁止；分发副本必须随附许可证原文并保留上游署名，见下节。

</details>

## 参与贡献

欢迎 Issue 与 PR：

1. Fork 仓库并从 `master` 切出分支：`feature/your-feature` 或 `fix/your-fix`；
2. 本地跑通 `pnpm dev` 与 `pnpm build`，改动逻辑请补充对应测试；
3. 提交遵循 Conventional Commits（`feat: ...`、`fix: ...`）；
4. 发起 PR，说明改动点、影响范围与验证方式，界面改动请附截图。

修复属于上游基础能力的问题时，建议同时向上游 [`wood3n/biu`](https://github.com/wood3n/biu) 提 PR，让两边都受益。

## 相关文档

| 文档 | 内容 |
| --- | --- |
| [`AGENTS.md`](AGENTS.md) | 协作规则、验证要求、事实的权威来源 |
| [`PROJECT_INDEX.md`](PROJECT_INDEX.md) | 项目定位与「任务 → 文件」路由 |
| [`docs/lili-current-architecture-map.md`](docs/lili-current-architecture-map.md) | 能力依赖与代码结构 |
| [`docs/context/MAP.md`](docs/context/MAP.md) | 目录、版本、配置与部署位置 |
| [`docs/context/RUNBOOK.md`](docs/context/RUNBOOK.md) | 构建 / 测试 / 发版操作步骤 |
| [`docs/context/DECISIONS.md`](docs/context/DECISIONS.md) | 已确认决策及出处 |
| [`docs/context/RISKS.md`](docs/context/RISKS.md) | 已知问题、风险与验证缺口 |
| [`CHANGELOG.md`](CHANGELOG.md) | 版本变更记录 |

## 许可证与上游归属

lili 以 **PolyForm Noncommercial License 1.0.0** 发布，**禁止任何商业用途**（SPDX：`PolyForm-Noncommercial-1.0.0`），全文见 [`LICENSE`](LICENSE)。

按上游许可证的 Notices 条款，任何分发副本都必须随附许可证原文，并完整保留以下署名：

```
Required Notice: Copyright (c) 2022–2025 wood3n
```

该行在 [`LICENSE`](LICENSE)、[`NOTICE`](NOTICE) 与应用内「设置 → 关于 lili」中逐字保留。上游代码著作权归 wood3n 所有；本仓库未重写历史，上游提交记录完整保留，用作归属证据链。改名、换图标、更换打包身份均不改变上述署名与许可要求。

## 鸣谢

- [@wood3n](https://github.com/wood3n)——[Biu 音乐播放器](https://github.com/wood3n/biu)，lili 的全部基础能力来自这个项目。
- [SocialSisterYi/bilibili-API-collect](https://github.com/SocialSisterYi/bilibili-API-collect)——长期整理的哔哩哔哩 API 资料，为本项目的接口使用提供了重要参考。
- [@cjlworld](https://github.com/cjlworld)——为上游 Biu 创建并维护 AUR 软件包。
- 引用与使用相关资料时遵循其许可条款（`CC-BY-NC 4.0`），仅用于学习与研究。

## 免责声明

- 本项目仅供学习与研究，禁止任何形式的商业用途（销售、收费服务、广告变现、商业集成等）。
- 与哔哩哔哩无官方关联或背书，不使用其商标与标识；相关名称与商标归其权利人所有。
- 数据来自用户调用的公开接口与个人账户授权，使用时需遵守哔哩哔哩的《用户协议》《社区规则》及当地法律法规。
- 禁止绕过登录 / 会员权限、DRM 或加密措施，禁止批量爬取等违反平台规则的行为。
- 如需商业授权请联系著作权人；涉及权利或合规问题请通过 Issues 反馈。

---

<div align="center">

如果 lili 对你有帮助，欢迎点一个 ⭐️

<a href="https://github.com/Leeero/lili/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=Leeero/lili" alt="Contributors" />
</a>

[![Star History](https://api.star-history.com/svg?repos=Leeero/lili&type=date&legend=top-left)](https://www.star-history.com/#Leeero/lili&type=date&legend=top-left)

</div>
