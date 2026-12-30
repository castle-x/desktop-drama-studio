# 桌面短剧工作台工程协作指南

本文件适用于整个仓库。默认使用中文沟通。先读 [README](README.md)，设备和文件的细节在 [docs/使用详解.md](docs/使用详解.md)。保留用户未提交的修改。

## 工作目录和入口

- `studio/` 是工作台（React + Vite，`pnpm build` 打包到 `web/`，不提交）。`studio/ui/` 是共用的界面组件，优先复用，不另画一套。不要搬进 React Bits 的组件代码，它的许可带 Commons Clause，和本项目的 MIT 不兼容。
- `stage.html`、`src/stage.js`、`src/stage.css` 是独立的舞台，放在工作台的 iframe 里，按 `?system=` 装上对应的系统。工作台样式不进舞台。`src/stage-tools.css` 只放拍摄时的辅助显示，不会进成片。
- `src/systems/<系统>/` 是四种设备的清单和外壳，`src/apps/weixing/` 是水果电脑、水果手机、绿色机器人手机共用的卫星，`src/interactive.js`、`src/os/` 和 `src/apps/` 里其余的是 XP。加系统、加应用先读 `src/systems/README.md`，有哪些应用、会哪些动作都写在清单里。
- `src/actions.js` 登记剧本能写的动作：怎么认、怎么演。剧本、照剧本、场控和 Agent 用的是同一份。人名、台词、命令输出和网页写在项目文件里，不写进代码。
- `library.py` 读写项目文件夹（默认 `works/`）并排队合成，`agent.mjs` 是给 Agent 用的 MCP 服务，`examples/` 是随工程附带的两个示例。示例里只用原创人物和剧情。
- `src/recorder.js`、`capture.mjs`、`recording.py` 负责采集与视频合成。检查录制重建时是否包含新样式、表单状态、指针和混音。
- `studio/film.jsx`、`studio/desk.jsx`、`src/motion.js`、`camera.py` 涉及时间轴和运镜。修改时间映射后检查剪辑、预览和导出的一致性。
- `serve.py` 提供本地版本快照。使用 `python3 serve.py`，默认地址为 `http://127.0.0.1:4188/`。已有服务时先检查版本，独立测试可用 `--port 4189`，不要关闭用户的服务。

## 资源和仓库

1. 仓库里只放自己画、自己录、自己写的，或许可允许再分发的内容。新增素材要写清来源和许可，写不清就不放。
2. 仓库不带任何歌曲。用户自己的音频放在 `assets/music/`，已被忽略，不要用 `git add -f` 加进来。
3. 第三方代码、图标和字体在 README 的「致谢」里登记作者和许可。
4. 使用 pnpm 和现有锁文件。依赖目录、虚拟环境、浏览器缓存、`works/`、`renders/`、凭据与临时文件不提交。Git 操作前后检查 `git status --short`，只提交本次变更，不重写共享历史。
5. 设备里的关机、网络、通话、命令行均为模拟操作。保持本地隔离，禁止将桌面中的命令交给宿主机执行。保留音乐录入开关，避免把没选的歌曲混进录屏。

## 验收

从仓库根目录执行以下命令。依赖安装见根目录 README。

```sh
python3 -m unittest test_serve test_recording test_library
node --test test_motion.mjs test_actions.mjs
```

- 页面变更需要实际运行并检查。打开浏览器前先加载可用的 browser-hygiene 技能，遵循其中的会话管理规则。默认无头，使用有界面的 playwright-cli 时带 `--idle-timeout=600000`。使用独立命名会话，结束或异常时执行 `playwright-cli -s=<会话名> close`，禁止按进程名结束 Chrome。
- XP 检查 1280×720 和 1024×768 下的比例、点击位置、焦点和窗口层级。关机后重新开机应无应用窗口残留。其他系统按清单里的尺寸检查。
- 录制相关改动需实际录制短片，操作一次窗口和一次音效，调整一个镜头，导出 MP4 检查画面、音轨与时长。不要把工作台外壳录入画面。
- 验收结束说明改动、测试结果和未验证项。启动、依赖或存储方式改变时同步更新 README。
