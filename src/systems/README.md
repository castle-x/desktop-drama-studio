# 系统和应用怎么写

一台设备 = 一个系统外壳 + 几个应用。外壳管「窗口或页面怎么开、怎么关」，应用只管自己里面的事。剧本、场控和 AI 都通过同一套动作（`src/actions.js`）操作它们。

```
src/systems/<系统>/manifest.js   清单：名字、版本、画面尺寸（第一种是默认，电脑用 4:3）、有哪些应用、各自会哪些动作。只有数据，Node 里也会读
src/systems/<系统>/index.js      默认导出 (root, { system, project }) => device，一般就是 createDevice({...})
src/systems/<系统>/*.css         这个系统的样式
src/apps/<应用>/                  几个系统共用的应用
assets/<系统或应用>/              图标、声音。自己画、自己合成，不用别人的图
```

舞台地址是 `stage.html?system=macos`。样式按清单里的 `styles`（相对 `src/`，不带 .css）加载，录制合成时加载的也是这几份。

## 用 createDevice 拼一台设备

```js
import { createDevice } from '../host.js';
import shell from './shell.js';
import files from './files.js';
export default (root, { system, project }) =>
  createDevice({ root, system, project, shell, apps: { files }, sounds: { click: url, key: [url, url], banner: url } });
```

`sounds` 里 `click`、`dblclick`、`rclick`、`key`、`space`、`back`、`enter` 会自动跟着鼠标和键盘响，不想响就不给。其余的用 `kit.sound('名字')` 播。应用自带的声音挂在应用函数上：`app.sounds = {...}`。素材多响都行，放的时候会量一遍再调齐。新名字要在 `src/loudness.js` 里登记它是哪一类、该多响、中文叫什么。自己放的声音（要循环、要随时停）用 `src/audio.js` 的 `voice()` 接出去，并用 `heard()` 说一声，后期的「声音」里才有它。

### 外壳：`(root, kit) => shell`

| 要有 | 说明 |
|---|---|
| `body(id)` | 这个应用画东西的元素。第一次调用时就要建好（可以先藏着），之后一直是同一个 |
| `raise(id)` / `close(id)` | 立刻打开并放到最前 / 关掉，不演动作（界面动画可以有） |
| `isOpen(id)`、`front()` | 开着没有；人正看着哪个应用，没有就是 null |
| `async show(id, hand)` | 像人一样把它弄到最前：点程序坞、点桌面图标、从别的应用退回来。已经在最前就直接返回 |
| `async leave(id, hand)` | 像人一样关掉或回到桌面 |
| `icon(id)` | 现在看得见的那个图标元素，悬停剧本时点亮它；看不见返回 null |
| `reset()` | 回到一场的开头：全部关掉、清空状态、按 `world` 显示时间和锁屏 |
| `size(w, h)` | 画面尺寸变了，窗口要留在画面里 |
| `describe()` | 给 AI 看的几个字段：开着哪些窗口、通知等 |

可选：`enter()`（换场，只换时间和外部条件）、`acts`（外壳自己会的动作，如 `notify`、`unlock`）、`outside`（`acts` 里不用手的那些）、`spot(line)`、`banner({ app, title, text, open })`、`net()`（网络通断变了，重画状态栏）、`changed(路径)`（文件变了）、`phase()`（`off`、`boot`、`on`）、`power()`（关机或开机）。

要能从关机开始演，用 `boot.js` 的 `createBoot`，清单 `styles` 里加 `'systems/boot'`，`does` 里加 `boot`。没开机时除了 `boot` 都演不了。

### 应用：`(el, kit) => app`

| 要有 | 说明 |
|---|---|
| `acts` | `{ 动作名: async (line, next, hand) => {} }`。调用前外壳已经把应用弄到最前（`outside` 里的除外） |
| `outside` | 不用手、不必先打开应用的动作名，如 `['say', 'recall']` |
| `reset()` | 清空，按 `world` 和 `kit.chats` 重新画 |
| `spot(line)` | 应用在最前时，这一句落在哪个元素上 |
| `describe()` | 给 AI 看：现在显示着什么（标题、消息、文字） |

可选：`open(args)`（被 `kit.launch(id, args)` 打开时）、`near(line)`（应用在最前、手边就能做这一句时，返回做它的函数，不切去别的应用）、`enter()`（换场或网络通断）、`cast()`（角色改了名字）、`changed(路径)`（文件变了，正显示着的要跟着变）。

外壳把应用弄到最前时要经过 `kit.launch`，应用靠它的 `open()` 知道自己被看到了，未读在这时清掉。外壳的样式只写在自己的类名下，不写裸的 `button`、`input`，会影响应用里的控件。

聊天类应用要处理 `chat`（打开和 `line.with` 的聊天）、`say`、`reply`（`line.to`）、`recall`；对方是人或群都用编号，`kit.person(编号)` 取名字、头像。群里的 `say` 带 `to: 群编号`，没有 `to` 就是单聊。

### 动作和参数

| do | 参数 | 意思 |
|---|---|---|
| `say` / `reply` | `who`、`text`、`to`、`in` | 来消息 / 主角回消息 |
| `recall` | `who` | 撤回最近一句 |
| `pic` | `who`、`text`、`to` | 发来图片，`text` 是 `world.pics` 里的名字 |
| `look` / `unlook` | | 点开当前聊天里最新的图片 / 收起 |
| `magnify` | `x`、`y`、`z` | 大图开着时凑近看一处，`x`、`y` 是它在图片里的位置（百分比），`z` 是倍数 |
| `video` | `who`、`text`、`to` | 发来视频，`text` 是 `world.videos` 里的名字：`{ fps, frames, sound }`，由 `clip.mjs` 从视频文件转出来 |
| `watch` | | 点开最新的视频，放完停在最后一帧 |
| `sendfile` | `who`、`text`、`to` | 发来一个文件，走完进度放进「下载」。内容取 `world.later['下载/名字']`，没有就是空文件。应用用 `kit.receive(名字)` 收下，外壳没有给就是这台设备收不了。XP 上是 OO 里发来，等「接收文件」才存进「我的文档」 |
| `receive` | | 点「接收」，在另存为里点「保存」，等传完 |
| `give` | `to`、`text` | 主角把「我的文档」里的 `text` 发给对方：点「传文件」，选中，点「打开」，等对方收完 |
| `capture` | `step`、`off` | 打开录屏软件点「开始录制」，窗口收进托盘，屏幕四周一圈红线、上面一条悬浮工具栏 / `step` 是 `pause`、`resume`：在工具栏上暂停、继续 / `off`：点工具栏的「停止」，「我的文档」里多出 `录像1.wmv`，再录就往后数 |
| `unzip` | `text`、`hold` | 在「我的文档」里右键压缩包，解压到同名文件夹。写了 `hold` 就指着菜单犹豫这么多秒再点。包里有什么写成 `world.later['x.zip']` 这个文件夹对象 |
| `full` | `off` | 浏览器按 F11，只剩网页 / 再按一次回来。切到别的窗口前会自动退出 |
| `zoom` | `on`、`z`、`sec` | 特写。镜头由工作台推，设备不动：外壳给 `clock()`，应用的 `spot` 认 `{ do: 'zoom', on }` |
| `ghost` | `to`、`text` | 没有人碰，字自己出现在输入框里再发出去 |
| `garble` | `to`、`text` | 没有人碰，也没有输入法：输入框里冒出「锟斤拷」一类的乱码，发出去以后才变成 `text` |
| `aside` | | 把聊天记录窗口拖到聊天左边，指着记录里最后一条，再指聊天里最后一句 |
| `log` / `unlog` | `with` | 翻和这个人（群）的聊天记录，指着最下面一条 / 关掉 |
| `ahead` | `who`、`to`、`time`、`text` | 聊天记录里自己多出一条还没发生的，聊天里看不到。正开着聊天记录时，转一下圈再当面加载出来。之后同一个人真的说了这句，两条合成一条。开场就有的写在 `world.ahead` |
| `open` | `app` | 打开应用（外壳的 `show` 处理）；`app: 'chat'` 带 `with`。XP 上还没登录过的 OO 会先输密码、点「登录」；这一场的 `open` 里有 `ooPanel` 就是早登录了 |
| `close` | `app` | 关掉应用（外壳的 `leave` 处理） |
| `file` | `text` | 打开文件或文件夹，写法 `文稿/旧照片/说明.txt`，一层层点进去。影片在 `world.videos` 里有同名的就开播放窗口，看到准备的画面放完；`long` 是播放条上的时长 |
| `drop` | `text` | 把文件拖到程序坞的 Cloude 图标上，松手就挂在它的输入框里。正看着的聊天里有这个文件就从聊天里拖，否则去「下载」里找 |
| `ask` | `text` | 在 Cloude 里打字发出去，连同挂着的文件 |
| `tool` / `tell` / `make` | `text` | Cloude 运行命令（第一行是命令，后面几行是输出）/ 一个字一个字回答 / 交出文件，同时放进「下载」。都要先 `ask` |
| `browse` | `text` | 访问网址。`world.pages[网址]` 是 `{ title, html }`，没有就显示打不开 |
| `upload` / `title` / `tags` / `publish` | `text` | 抖加创作者中心里选影片上传 / 填标题 / 加话题（空格隔开）/ 发布（没传完就等传完）。要先 `browse` 到 `creator.doujiia.com` |
| `stats` | `text` | 最新一条作品的数字滚到 `播放 12.8万 点赞 1.6万 评论 2315 分享 4087`，写哪几样就动哪几样 |
| `write` | `text` | 新开一篇，把文字打进去 |
| `append` | `text` | 在记事本开着的这一篇末尾接着写 |
| `save` | `text` | 把记事本里这一篇另存为 `text`，放进「我的文档」；不写 `text` 就存回原来的文件 |
| `cmd` / `out` | `text`、`who` | 敲命令 / 屏幕上的输出。`cmd` 的 `next` 是 `out` 时不要自己给结果，等下一句 |
| `befriend` / `accept` | `who`、`text` | 有人申请加好友，`text` 是附言，可以不写 / 主角点「同意」，这个人进好友列表。开场先把他写进 `world.hide` |
| `call` / `answer` / `hangup` | `who` | 来电 / 接听 / 挂断 |
| `notify` | `from`、`text` | 系统通知 |
| `unlock` | | 从锁屏进来 |
| `boot` | | 从黑屏开机，一直演到能操作（电脑含登录，手机停在锁屏）。只有 XP 按当年的速度慢慢演，现在的设备两秒左右 |
| `shutdown` | | 从菜单里点「关机…」，确认，窗口收走，黑屏。只有水果电脑会，之后除了 `boot` 都演不了 |
| `refresh` | `n` | 在桌面空白处右键刷新几次 |
| `song` | `text` | 在播放器的歌单里一口气滚到这首歌，双击，从头放。可以只写歌名，歌单里没有就报错。`world.songs` 里写到的歌排在歌单最后，照剧本打开时总停在第一首 |
| `volume` | `level`、`at` | 按住音量滑块拖到百分之几。有 `at` 就停着手听，歌放到第几秒才去拖，看的是播放器的播放位置 |
| `net` | `off` | 像人一样连上或断开网络，最后调 `kit.online(有没有)`。现在的设备默认连着网，这个动作留给断网的剧情 |
| `change` | `file`、`add` | 没有人动，文件自己变了：有 `add` 就末尾多一行，没有就换成 `world.later[路径]`。宿主改文件，再通知外壳和应用 |
| `trash` | `text` | 把桌面上的文件移到废纸篓 |

`hand`：`walk(元素或 [x, y])`、`click(元素, 双击?)`、`press(元素)`、`drag(从, 到, 毫秒)`、`wheel(元素, 像素, 毫秒)`（拨一下滚轮，负数往回）、`slide(滑块, 值, 毫秒)`（按住横着的 `input type=range` 拖过去，`notch(滑块, 值)` 是某个值在屏幕的哪里）、`type(输入框, 文字, 快慢)`、`enter(输入框)`、`wait(毫秒)`，都是 async（`enter` 除外）。被停下时它们会抛错，不要吞掉。舞台有自己的钟（`src/time.js`）：试演和录制暂停时，`setTimeout`、`requestAnimationFrame`、`performance.now()` 和动画一起停；从中间开始演时，前面的内容用快进补上。快进时不真的放歌，按舞台的钟算出该放到哪里，快进完从那里接着放。所以演的时候用 `hand.wait`，等一件事做完就等那件事本身，不要用 `Date.now()` 计时。

人用真鼠标操作时要一样能用：点图标、点按钮、拖窗口、在输入框里打字按回车发送。不要把功能只写在 `acts` 里，`acts` 是用 `hand` 去点那些真的控件。

### `kit`

`chats`（见 `chats.js`）、`world`（见 `world.js`）、`now()`、`person(编号)`、`people()`、`groups()`、`members(群编号)`、`crowd(群编号)`（群标题上写的人数）、`online(有没有)`、`changed(路径)`、`sound(名字)`、`banner(...)`、`launch(id, args)`、`close(id)`、`front(id)`、`system`、`ids`。水果电脑还有 `compose(hand, 输入框, 文字)`：用拼音输入法打字，下面跟着候选词；`receive(名字)`、`openFile(名字, 图标元素)`、`fileIcon(名字)`、`fileSize(名字)`：「下载」里的文件；`watch(hand)`：正放着影片就看到画面放完。人物是 `{ id, name, avatar, line, say }`，主角的编号是 `me`；`avatar` 是图片地址或空，空的时候用名字最后一个字加一个固定的底色。

## 批注能点的部分

窗口、程序坞、桌面图标、弹出的通知这些能单独说的部分，在元素上写 `data-part="名字"`，如 `data-part="程序坞"`、`data-part="卫星窗口"`。工作台里批注时，指到哪个就框住哪个，提示词里写的就是这个名字。

## 录制的限制

成片是把 `#root` 里每一刻的 HTML 重新画出来，所以：

- 所有状态都要在 `#root` 里面的元素上（类名、属性、行内样式）。写在 `html`、`body`、`#root` 自身或 `<style>` 标签里的录不到。
- 不用 Shadow DOM、iframe、video、网络字体。输入框只用 `input` 和 `textarea`，不用 contenteditable。canvas 能录，但会让每一帧都重算，尽量不用。
- `:hover`、`:active` 能录。CSS 过渡和动画会把那一刻的值写进元素，能录；伪元素（`::before`）上的动画录不到。
- 图片用 `<img>` 或 CSS `url()`，地址用 `new URL('../../../assets/…', import.meta.url).href`。不连外网。
- 两种样式重画时会丢：写在 CSS 变量里的 `url()`；`font` 简写里用了变量，同一条规则又单独写 `font-size` 这类属性。图片地址直接写在用它的属性上，字体的各个属性分开写。
- 毛玻璃的圆角写在带 `backdrop-filter` 的那个元素自己身上，不靠外层 `overflow: hidden` 裁。外层裁不住，工作台里缩小显示时会露出直角。
- 壁纸这类大图用位图，不用带模糊滤镜的 SVG。每一帧都会重算，合成慢十倍。
- 不用 `Math.random()` 影响画面，同一句每次演出来要一样。
- 界面里显示的时间用 `kit.now()`，不用真实时间。
- 命令、网络、文件都是假的，不碰真机。
- 角色里写了 `extra: true` 的是背景联系人：`people()`、`groups()` 里有他们，自己带的 `chats` 开场时并进聊天，用来把通讯录和会话列表填满。工作台的角色页和人名菜单不列他们。
- 名字、内容都来自剧本和角色。代码里不写任何人名、台词和剧情，空的时候就是空的样子。
