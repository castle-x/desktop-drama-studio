# 桌面短剧工作台

> Desktop Drama Studio — write, perform, record and edit screenlife shorts on simulated computers and phones, right in your browser.

![License: MIT](https://img.shields.io/badge/license-MIT-blue)
![Python 3.9+](https://img.shields.io/badge/python-3.9%2B-blue)
![Node.js 20+](https://img.shields.io/badge/node-20%2B-green)

在浏览器里写剧本，让剧情发生在一台模拟的电脑或手机里，录下来，剪成片。这类故事全发生在屏幕里的片子，叫桌面电影（Screenlife）。

![剪辑页：左边是每场的录制，中间是画面，下面是镜头、音效、片段和声音的时间轴](docs/images/cut.webp)

[功能](#功能) · [快速开始](#快速开始) · [使用](#使用) · [示例](#示例) · [接入 Agent](#接入-agent) · [配置](#配置) · [开发](#开发) · [许可证](#许可证)

## 功能

- **四种模拟设备**：Windows XP、水果电脑、水果手机、绿色机器人手机，自带聊天、浏览器、电话、备忘录、终端等应用。
- **一行一句写剧本**：写「许南枝：你家网不是今晚停吗」「打开记事本」「停顿 2 秒」，工作台认出动作，边写边试演。
- **三种拍法**：自己手动操作，照剧本自动演，或者交给 AI。只拍一场或整集连拍都行。
- **剪辑和导出**：分割、变速、压缩停顿、镜头推拉、鼠标平滑、插音效，导出 MP4。
- **Agent 能直接操作**：内置 MCP 服务，写剧本、表演、录制和导出都能交给它。
- **全在本地**：项目就是本机的一个文件夹。设备里的命令行、网络、文件和通话都是模拟的，不会碰到真机。

## 快速开始

### 让 Agent 帮你装

有自己的 Agent（Claude Code、Codex、Cursor 都行），就把下面这段话整段发给它。拉代码、装依赖、启动，它会从头做到打开网页。

```text
帮我在这台电脑上装好并启动「桌面短剧工作台」：
https://github.com/castle-x/desktop-drama-studio

1. 看清这台电脑是 macOS、Windows 还是 Linux，检查这些工具：
   Git、Python 3.9+、Node.js 20+、pnpm、FFmpeg 和 ffprobe（要支持 libx264 和 AAC）。
   缺什么就用包管理器装上：macOS 用 Homebrew，Windows 用 winget，Linux 用系统自带的。
   已经能用的不要动。
2. 把仓库克隆到我的用户目录。已经克隆过就直接用，不要动里面的 works/，那是我的项目。
3. 在仓库根目录安装依赖：
   - 运行 pnpm install --frozen-lockfile
   - 运行 pnpm exec playwright-core install chromium --only-shell
     Linux 上再加 --with-deps，并装一款中文字体，比如 Noto Sans CJK。
   - 用 Python 建虚拟环境 .venv，在里面安装 numpy 和 opencv-python-headless。
4. 在仓库根目录用 Python 运行 serve.py，放在后台，你结束以后也要继续运行。
   默认端口是 4188，被占用就加 --port 换一个，不要关掉别的程序。
5. 确认网页能打开，首页有四个示例项目。有报错就查明原因并修好，不要跳过。
6. 用浏览器替我打开网页，再告诉我地址、怎么停止、下次怎么启动。

能自己做的直接做，不用每一步都问我。只有需要管理员密码或系统弹窗确认时才叫我。
```

想自己动手，按下面的步骤来。

### 环境要求

- [Git](https://git-scm.com/)
- Python 3.9+
- Node.js 20+ 和 [pnpm](https://pnpm.io/)
- [FFmpeg](https://ffmpeg.org/)，要支持 libx264 和 AAC

macOS、Windows 和 Linux 都能运行，其中 Windows 还没有实机验证过。macOS 可以用 `brew install node pnpm ffmpeg` 装好 Node.js、pnpm 和 FFmpeg。

### 安装

```sh
git clone https://github.com/castle-x/desktop-drama-studio.git
cd desktop-drama-studio
pnpm install --frozen-lockfile
pnpm exec playwright-core install chromium --only-shell
python3 -m venv .venv
.venv/bin/python -m pip install numpy opencv-python-headless
```

Windows 上把 `python3` 换成 `python`，把 `.venv/bin/python` 换成 `.venv\Scripts\python`。

### 启动

```sh
python3 serve.py
```

用浏览器打开 <http://127.0.0.1:4188/>。第一次启动会自动打包界面，并放进四个示例项目。

## 使用

1. **新建项目**：写名字和故事发生的年份，选设备和会用到的应用。写下第一句剧本后，设备就不能换了，应用随时能增减。
2. **写大纲**：故事、设定、角色，以及每集讲什么。
3. **写剧本**：一行一句，按 `A` 直接写或挑一个动作。双击任何一句，从那里开始试演。
4. **拍摄**：选「手动」「照剧本」或「AI」，点「录制」。录的是设备画面和里面的声音，不采集麦克风。电脑默认 4:3，手机和电脑上看都合适，要换在「画面」里选。
5. **剪辑**：选用哪条录制，调整片段、镜头和音效，改动自动保存。
6. **导出**：点右上角「导出」，可以下载，也可以存到 `renders/`。想先看效果，在项目页点「看成片」，不用导出。

| 写剧本，边写边试演 | 照剧本演，同时录下来 |
| --- | --- |
| ![剧本页：左边一行一句，右边的手机正演到这一句](docs/images/script.webp) | ![拍摄页：左边标出演到哪一句，右边的手机正在录](docs/images/shoot.webp) |

每个应用怎么用、文件怎么存、录制和剪辑的细节，见[使用详解](docs/使用详解.md)。

## 示例

四种设备各一个，都是一分多钟的惊悚小短片，从开机演起。

| 示例 | 设备 | 讲什么 |
| --- | --- | --- |
| 人数 | Windows XP | 加班到半夜，数人头的程序数出了第二个人 |
| 聊天记录 | 水果电脑 | 聊天记录里，有还没发出来的消息 |
| 多了一张 | 绿色机器人手机 | 相册里多了一张照片，拍的是正在看手机的她 |
| 第 47 个人 | 水果手机 | 毕业照上有 47 个人，全班只有 46 个 |

> [!NOTE]
> 四个示例的剧本都由 AI 生成。「聊天记录」照人的批注改过一轮，其余三个没有人类干预。说实话，可能挺一般，看看工作台能拍出什么就好，好故事等你来写。

除「人数」外，示例里的照片、头像和敲门视频也是 AI 生成的，不是真人，单张图在 [generated-images/](generated-images/)。

## 接入 Agent

1. 在工作台打开「设置 → Agent」，点「连接」，把复制的内容发给你的 Agent。
2. 让工作台在浏览器里开着，并点一下页面，浏览器才允许放声音。
3. 直接说要拍什么。想改哪里，点「批注」指给它看，再把提示词复制给它。

在本仓库里用 Claude Code 时，[.mcp.json](.mcp.json) 已经配好，不用再连。

## 配置

| 配置 | 作用 | 默认 |
| --- | --- | --- |
| `serve.py --port` | 服务端口 | `4188` |
| `serve.py --works` | 放项目的文件夹，空文件夹会先放进示例 | `works/` |
| `STUDIO_URL` | 用 `.mcp.json` 连接时，工作台的地址 | `http://127.0.0.1:4188` |
| `XP_CAMERA_PYTHON` | 合成镜头用的 Python，要装有 NumPy 和 OpenCV | `.venv` 里的 Python |

仓库不带歌曲。想用自己的音乐，放进 [assets/music/](assets/music/README.md)。

## 开发

| 改了什么 | 怎么生效 |
| --- | --- |
| `studio/` 里的工作台界面 | `pnpm build` 后刷新，或用 `pnpm watch` 自动打包 |
| `src/` 里的设备和应用 | 刷新页面 |
| Python 文件 | 重启 `serve.py` |

运行测试：

```sh
pnpm test
```

### 项目结构

```
studio/                工作台界面（React + Vite）
stage.html、src/       模拟设备、应用、剧本动作和录制
serve.py、library.py   本地服务、项目文件和合成队列
recording.py、capture.mjs、camera.py
                       重建画面、合成视频、镜头推拉
agent.mjs              给 Agent 用的 MCP 服务
clip.mjs               把视频变成剧本能放的一帧帧图片和声音
assets/                图标、声音等素材
examples/              四个示例项目
docs/                  文档
```

### 文档

- [使用详解](docs/使用详解.md)：设备、项目文件、录制和剪辑的细节
- [加系统和应用](src/systems/README.md)：清单、外壳和应用的写法
- [AGENTS.md](AGENTS.md)：工程约定和验收要求

## 参与贡献

欢迎提 Issue 和 Pull Request。

- 报告问题时，写清系统、浏览器和复现步骤。
- 提交代码前先读 [AGENTS.md](AGENTS.md)，并确认 `pnpm test` 通过。
- 新增素材要写清来源和许可，不收有版权的歌曲。

## 许可证

本项目自己写的代码、剧本、图片和声音使用 [MIT 许可证](LICENSE)。以下内容除外：

| 内容 | 许可 |
| --- | --- |
| 键盘声，来自 [Bucklespring](https://github.com/zevv/bucklespring) | GPL-2.0 |
| Windows XP、QQ2008 和千千静听的原版图片和提示音 | 版权归各自的权利人 |

Windows、Internet Explorer、Word、Android 等名称和标志归各自的公司所有。本项目是用于拍摄的模拟界面，与这些公司没有关联，也没有得到它们的认可。

## 致谢

- [DogSC](https://github.com/laogou717/dogsc)（神烦老狗，MIT）：剪辑部分参考了这款开源的 Mac 录屏剪辑工具。感谢狗哥！
- 《千禧网络怪谈》（jadespart）：让我们想到用一块电脑屏幕讲故事，早期的 XP 画面参照了它的质感。
- [React Bits](https://github.com/DavidHDev/react-bits)（David Haz）：点阵背景、提示条、分段选择、悬停提示和文字扫光的效果灵感，代码是自己写的。
- 芊芊静听的深色皮肤 TT-07（vivi）。
- [Bucklespring](https://github.com/zevv/bucklespring)（zevv，GPL-2.0）：IBM 机械键盘采样。
- [Hugeicons](https://github.com/hugeicons/hugeicons)（MIT）和 [Lobe Icons](https://github.com/lobehub/lobe-icons)（LobeHub，MIT）：界面图标和各家 Agent 的标志。
- [React](https://github.com/facebook/react)、[Vite](https://github.com/vitejs/vite)、[Tailwind CSS](https://github.com/tailwindlabs/tailwindcss)、[Motion](https://github.com/motiondivision/motion)（MIT）：工作台界面。
- [Playwright](https://github.com/microsoft/playwright)（Apache-2.0）、[OpenCV](https://github.com/opencv/opencv)（Apache-2.0）、[NumPy](https://github.com/numpy/numpy)（BSD-3-Clause）、[FFmpeg](https://ffmpeg.org/)：重建画面、镜头推拉和视频合成。
