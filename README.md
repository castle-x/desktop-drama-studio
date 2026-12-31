# 桌面短剧工作台

> Desktop Drama Studio — write, perform, and export screenlife shorts on simulated computers and phones, right in your browser.

![License: MIT](https://img.shields.io/badge/license-MIT-blue)
![Python 3.9+](https://img.shields.io/badge/python-3.9%2B-blue)
![Node.js 20+](https://img.shields.io/badge/node-20%2B-green)

在浏览器里拍桌面电影（Screenlife）：写一句剧本，模拟的电脑或手机就演一句，加上镜头和音效，导出 MP4。

![左边的剧本一行一行往下走，右边的模拟电脑跟着打字、回消息、翻聊天记录](docs/images/perform.webp)

## 特点

- **剧本就是操作**：一行一件事，双击任何一句，从那里开始演。
- **四种设备**：Windows XP、水果电脑、水果手机、绿色机器人手机，带聊天、浏览器、终端等应用，也能直接上手操作。
- **像真人在用**：鼠标自己移动和点击，字一个个打出来，电脑上打中文会走拼音和候选词。
- **后期跟着剧本走**：缩放和音效挂在句子上，改了台词不用重新对时间。
- **支持 Agent**：内置 MCP 服务，Claude Code、Codex、Cursor 等能直接写剧本、录制和导出。
- **只在本机运行**：项目存在本机文件夹里，设备里的命令行、网络和通话都是模拟的。

## 快速开始

### 让 Agent 安装

把这段话发给你的 Agent：

```text
把 https://github.com/castle-x/desktop-drama-studio 克隆到我的用户目录，
照里面的 docs/安装.md 装好并启动，再把它接入你自己。
```

### 手动安装

需要 Git、Python 3.9+、Node.js 20+、[pnpm](https://pnpm.io/) 和 [FFmpeg](https://ffmpeg.org/)（支持 libx264 和 AAC）。

```sh
git clone https://github.com/castle-x/desktop-drama-studio.git
cd desktop-drama-studio
pnpm install --frozen-lockfile
pnpm exec playwright-core install chromium --only-shell
python3 -m venv .venv
.venv/bin/python -m pip install numpy opencv-python-headless
python3 serve.py
```

打开 <http://127.0.0.1:4188/>。第一次启动会自动打包界面，并放进六个示例项目，标着「示例」。首页第一屏放的是每个项目录好的画面，往下滚是项目列表。

![首页：上面是点阵大字「桌面短剧工作台」，下面一排弧形的屏幕各自放着项目的录像](docs/images/home.webp)

Windows 上把 `python3` 换成 `python`，把 `.venv/bin/python` 换成 `.venv\Scripts\python`。Windows 还没有实机验证过。

## 使用

1. **新建项目**：选故事发生的年份、设备和应用。
2. **写剧本**：一行一句，按 `A` 添加，双击播放。
3. **做后期**：在时间线上加缩放和音效，调整停顿。
4. **导出**：选清晰度，在后台照剧本录一遍，合成 MP4，最高 4K。

```text
小林：对了，上次那家面馆叫什么？明早一起给你带
小周：我翻翻
看和小林的聊天记录
聊天记录多出 22:52 小林：你家灯怎么灭了？
停顿 2 秒
```

| 剧本 | 后期 |
| --- | --- |
| ![剧本页：左边是一句一句的剧本，右边的水果电脑照着演](docs/images/shoot.webp) | ![后期页：中间是照剧本演的画面，下面是场次、缩放、音效和剧本的时间线](docs/images/cut.webp) |

要接入 Agent，打开「设置 → Agent」，点「连接」，把复制的内容发给它。

全部动作、快捷键和文件格式见[使用详解](docs/使用详解.md)。

## 示例

![六个示例的画面，上排从左到右：人数、聊天记录、多了一张；下排：桌面短剧工作台介绍片、收到 2008 年的录像、第 47 个人](docs/images/examples.webp)

| 示例 | 设备 | 讲什么 |
| --- | --- | --- |
| 人数 | Windows XP | 加班到半夜，数人头的程序数出了第二个人 |
| 聊天记录 | 水果电脑 | 聊天记录里，有还没发出来的消息 |
| 多了一张 | 绿色机器人手机 | 相册里多了一张照片，拍的是正在看手机的她 |
| 第 47 个人 | 水果手机 | 毕业照上有 47 个人，全班只有 46 个 |
| 桌面短剧工作台介绍片 | Windows XP | 2008 年的徐冬冬被未来的自己加上好友，催着录一段介绍视频 |
| 收到 2008 年的录像 | 水果电脑 | 接着上一部：老格式的录像丢给 AI 转成 MP4，发出去，关机 |

前四个示例的剧本由 AI 生成，其中「聊天记录」照人的批注反复改过。除「人数」外，它们的照片、头像和视频也由 AI 生成，不是真人。后两个是这个项目自己的介绍片，台词由人定。

## 配置

| 配置 | 作用 | 默认 |
| --- | --- | --- |
| `serve.py --port` | 服务端口 | `4188` |
| `serve.py --works` | 放项目的文件夹 | `works/` |
| `STUDIO_URL` | 用 `.mcp.json` 连接时，工作台的地址 | `http://127.0.0.1:4188` |
| `XP_CAMERA_PYTHON` | 合成镜头用的 Python，要装有 NumPy 和 OpenCV | `.venv` 里的 Python |

仓库不带歌曲，自己的音乐放进 [assets/music/](assets/music/README.md)。

## 开发

| 改了什么 | 怎么生效 |
| --- | --- |
| `studio/` 里的工作台界面 | `pnpm build` 后刷新，或用 `pnpm watch` 自动打包 |
| `src/` 里的设备和应用 | 刷新页面 |
| Python 文件 | 重启 `serve.py` |

运行测试用 `pnpm test`。代码结构和工程约定见 [AGENTS.md](AGENTS.md)，加设备和应用见[系统说明](src/systems/README.md)。

## 参与贡献

欢迎提 Issue 和 Pull Request。报告问题时写清系统、浏览器和复现步骤；提交代码前先读 [AGENTS.md](AGENTS.md)，并确认 `pnpm test` 通过。

## 许可证

自己写的代码、剧本、图片和声音使用 [MIT 许可证](LICENSE)，以下内容除外：

- 键盘声来自 [Bucklespring](https://github.com/zevv/bucklespring)，使用 GPL-2.0。
- Windows XP、QQ2008 和千千静听的原版图片和提示音，版权归各自的权利人。

本项目是用于拍摄的模拟界面，与 Windows、Android 等名称和标志所属的公司没有关联，也没有得到它们的认可。

## 致谢

- [DogSC](https://github.com/laogou717/dogsc)（神烦老狗，MIT）：缩放和音效的后期参考。
- 《千禧网络怪谈》（jadespart）：故事形式和早期 XP 画面的参照。
- [React Bits](https://github.com/DavidHDev/react-bits)（David Haz）：界面动效的灵感，代码是自己写的。
- 芊芊静听的深色皮肤 TT-07（vivi）。
- [Bucklespring](https://github.com/zevv/bucklespring)（zevv，GPL-2.0）：键盘采样。
- [Hugeicons](https://github.com/hugeicons/hugeicons)、[Lobe Icons](https://github.com/lobehub/lobe-icons)（MIT）：图标。
- [React](https://github.com/facebook/react)、[Vite](https://github.com/vitejs/vite)、[Tailwind CSS](https://github.com/tailwindlabs/tailwindcss)、[Motion](https://github.com/motiondivision/motion)（MIT）：工作台界面。
- [Playwright](https://github.com/microsoft/playwright)、[OpenCV](https://github.com/opencv/opencv)（Apache-2.0）、[NumPy](https://github.com/numpy/numpy)（BSD-3-Clause）、[FFmpeg](https://ffmpeg.org/)：录制与合成。
