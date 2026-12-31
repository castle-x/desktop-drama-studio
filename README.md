# 桌面短剧工作台

> Desktop Drama Studio — write, perform, and export screenlife shorts on simulated computers and phones, right in your browser.

![License: MIT](https://img.shields.io/badge/license-MIT-blue)
![Python 3.9+](https://img.shields.io/badge/python-3.9%2B-blue)
![Node.js 20+](https://img.shields.io/badge/node-20%2B-green)

写一句，模拟的电脑或手机就演一句。演好了加上镜头和音效，导出成片，全程在浏览器里完成。这类故事全发生在屏幕里的片子，叫桌面电影（Screenlife）。

![左边的剧本一行一行往下走，右边的模拟电脑跟着打字、回消息、翻聊天记录](docs/images/perform.webp)

[特点](#特点) · [快速开始](#快速开始) · [使用](#使用) · [示例](#示例) · [接入 Agent](#接入-agent) · [配置](#配置) · [开发](#开发) · [许可证](#许可证)

## 特点

### 剧本写完就能演

上面演的就是这几句，一行一件事：

```text
小林：对了，上次那家面馆叫什么？明早一起给你带
小周：我翻翻
聊天记录多出 22:52 小林：你家灯怎么灭了？
看和小林的聊天记录
停顿 2 秒
```

双击任何一句，就从那里开始演。边演边改台词和停顿，不用从头来过。

### 演得像真有人在用

鼠标自己移过去点，字一个个打出来，水果电脑上还走拼音和候选词。四种设备都能直接上手操作：Windows XP、水果电脑、水果手机、绿色机器人手机，带着聊天、浏览器、电话、备忘录、终端等应用。

### 怪事也只要写一句

桌面惊悚片常用的把戏，剧本里直接有：

| 剧本里写 | 画面上发生 |
| --- | --- |
| `聊天记录多出 22:52 小林：你家灯怎么灭了？` | 记录里多出一条还没发生的消息 |
| `乱码发给小林：我没事` | 没人碰键盘，输入框自己冒出乱码，发出去变成「我没事」 |
| `自动发给小棠：晚安` | 字自己打出来，自己发出去 |
| `文件变化 DCIM/Camera/0418 02.15.jpg` | 文件夹里自己多出一张事先备好的照片 |
| `特写 屏幕时间 3 倍 2 秒` | 镜头推近屏幕上的时间，再拉回来 |

不同设备会的不一样，比如「聊天记录多出」目前只有水果电脑会。

### 改一句，画面跟着变

后期里放的不是录像，是照剧本现演的画面。镜头推拉和音效跟着剧本里的那一句走，改了台词、换了场次，后面的都不用重新对。想自己演的场，也可以手动录一条。导出时在后台照剧本录一遍，合成 MP4。

### 交给 Agent 也行

内置 MCP 服务，写剧本、表演、录制、加镜头和音效、导出，Claude Code、Codex、Cursor 这类 Agent 都能直接操作。哪里不满意，在画面上点一下写句批注，它照着改。

### 全在你自己的电脑上

项目就是本机的一个文件夹。设备里的命令行、网络、文件和通话都是模拟的，不会碰到真机。

## 快速开始

### 让 Agent 帮你装

有自己的 Agent（Claude Code、Codex、Cursor 都行），就把下面这段话整段发给它。拉代码、装依赖、启动，再把自己接上，它会从头做到能直接拍。

```text
帮我在这台电脑上装好并启动「桌面短剧工作台」，再把它接入你自己：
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
   换过端口的话，下次也要用同一个，不然接好的地址会失效。
7. 在仓库根目录运行 node agent.mjs connect，看你是列表里的哪一个，
   再运行 node agent.mjs connect <编号>，照它打印的步骤把自己接上。
   换过端口就在后面加 --port 端口。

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
3. **写剧本**：一行一句，按 `A` 直接写或挑一个动作。双击任何一句，从那里开始播放。想自己演的场，在这一场的「更多」里选「手动录这一场」，录的是设备画面和里面的声音，不采集麦克风。
4. **做后期**：在时间线上加缩放和音效，拖动停顿改长短，改动自动保存。电脑默认 4:3，手机和电脑上看都合适，要换在「设置」里选。
5. **导出**：点右上角「导出」，可以下载，也可以存到 `renders/`。导出要在后台从头演一遍，片子多长就录多久，录的时候别关页面。

| 剧本：写一句，演一句 | 后期：加镜头和音效 |
| --- | --- |
| ![剧本页：左边是一句一句的剧本，右边的水果电脑照着演](docs/images/shoot.webp) | ![后期页：中间是照剧本演的画面，下面是场次、缩放、音效和剧本的时间线](docs/images/cut.webp) |

每个应用怎么用、文件怎么存、录制和后期的细节，见[使用详解](docs/使用详解.md)。

## 示例

四种设备各一个，都是一分多钟的惊悚小短片，装好就能看、能改。

![四个示例的画面，从左到右：人数、聊天记录、多了一张、第 47 个人](docs/images/examples.webp)

| 示例 | 设备 | 讲什么 |
| --- | --- | --- |
| 人数 | Windows XP | 加班到半夜，数人头的程序数出了第二个人 |
| 聊天记录 | 水果电脑 | 聊天记录里，有还没发出来的消息 |
| 多了一张 | 绿色机器人手机 | 相册里多了一张照片，拍的是正在看手机的她 |
| 第 47 个人 | 水果手机 | 毕业照上有 47 个人，全班只有 46 个 |

> [!NOTE]
> 四个示例的剧本都由 AI 生成。「聊天记录」照人的批注反复改过，其余三个没有人类干预。说实话，可能挺一般，看看工作台能拍出什么就好，好故事等你来写。

除「人数」外，示例里的照片、头像和敲门视频也是 AI 生成的，不是真人，单张图在 [generated-images/](generated-images/)。

## 接入 Agent

用上面那段话安装的，Agent 已经把自己接上了。要接别的 Agent，或者是自己动手装的：

1. 在工作台打开「设置 → Agent」，点「连接」，把复制的内容发给你的 Agent。
2. 让工作台在浏览器里开着，并点一下页面，浏览器才允许放声音。
3. 直接说要拍什么。想改哪里，指着它点「批注」写一句，再点右上角的「复制提示词」，粘贴给它。

| Agent | 怎么接上 |
| --- | --- |
| Claude Code、ChatGPT / Codex、Antigravity、Cursor、VS Code | 收到那段话后自己加 |
| WorkBuddy 国内版、WorkBuddy AI 海外版、豆包 | 它会告诉你在设置里点哪里，粘贴一次地址 |
| 其他支持远程 MCP 的 Agent | 选「其他 Agent」 |

工作台只在你自己的电脑上，网页版和云端的 Agent 连不上。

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

- [使用详解](docs/使用详解.md)：设备、项目文件、录制和后期的细节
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

- [DogSC](https://github.com/laogou717/dogsc)（神烦老狗，MIT）：缩放和音效的后期部分参考了这款开源的 Mac 录屏剪辑工具。感谢狗哥！
- 《千禧网络怪谈》（jadespart）：让我们想到用一块电脑屏幕讲故事，早期的 XP 画面参照了它的质感。
- [React Bits](https://github.com/DavidHDev/react-bits)（David Haz）：点阵背景、提示条、分段选择、悬停提示和文字扫光的效果灵感，代码是自己写的。
- 芊芊静听的深色皮肤 TT-07（vivi）。
- [Bucklespring](https://github.com/zevv/bucklespring)（zevv，GPL-2.0）：IBM 机械键盘采样。
- [Hugeicons](https://github.com/hugeicons/hugeicons)（MIT）和 [Lobe Icons](https://github.com/lobehub/lobe-icons)（LobeHub，MIT）：界面图标和各家 Agent 的标志。
- [React](https://github.com/facebook/react)、[Vite](https://github.com/vitejs/vite)、[Tailwind CSS](https://github.com/tailwindlabs/tailwindcss)、[Motion](https://github.com/motiondivision/motion)（MIT）：工作台界面。
- [Playwright](https://github.com/microsoft/playwright)（Apache-2.0）、[OpenCV](https://github.com/opencv/opencv)（Apache-2.0）、[NumPy](https://github.com/numpy/numpy)（BSD-3-Clause）、[FFmpeg](https://ffmpeg.org/)：重建画面、镜头推拉和视频合成。
