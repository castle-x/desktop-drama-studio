import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { grammar } from './src/actions.js'
import { agents, connectPrompt } from './src/connect.js'
import { chosen, QUALITY, scaleOf, systems } from './src/systems/index.js'

const people = [{ id: 'me', name: '甲' }, { id: 'yi', name: '乙' }, { id: 'bing', name: '~丙~' }, { id: 'ban', name: '一班', kind: 'group' }, { id: 'bot', name: '助手', screen: true }]
const xp = grammar({ system: 'windows', apps: null, people }), phone = grammar({ system: 'android', apps: null, people })
const cases = {
  '乙：睡了没': { who: 'yi', do: 'say', text: '睡了没' },
  '丙：在吗': { who: 'bing', do: 'say', text: '在吗' },
  '群里乙：在吗': { who: 'yi', do: 'say', to: 'ban', text: '在吗' },
  '一班里乙：在吗': { who: 'yi', do: 'say', to: 'ban', text: '在吗' },
  '我：好的': { who: 'me', do: 'reply', to: 'yi', text: '好的' },
  '乙上线': { who: 'yi', do: 'online' },
  '乙申请加好友：你好，小徐': { who: 'yi', do: 'befriend', text: '你好，小徐' },
  '乙发文件 a.zip': { who: 'yi', do: 'sendfile', text: 'a.zip' },
  '接收文件': { who: 'me', do: 'receive' },
  '甲发文件 录像1.wmv': { who: 'me', do: 'give', to: 'yi', text: '录像1.wmv' },
  '打开 屏幕录像专家': { who: 'me', do: 'open', app: 'capture' },
  '开始录屏': { who: 'me', do: 'capture' },
  '暂停录屏': { who: 'me', do: 'capture', step: 'pause' },
  '继续录屏': { who: 'me', do: 'capture', step: 'resume' },
  '停止录屏': { who: 'me', do: 'capture', off: true },
  '接着写 # 注释': { who: 'me', do: 'append', text: '# 注释' },
  '保存': { who: 'me', do: 'save' },
  '另存为 chk.py': { who: 'me', do: 'save', text: 'chk.py' },
  '犹豫 1.5 秒再解压 a.zip': { who: 'me', do: 'unzip', hold: 1.5, text: 'a.zip' },
  '解压 a.zip': { who: 'me', do: 'unzip', text: 'a.zip' },
  '网页全屏': { who: 'me', do: 'full' },
  '退出全屏': { who: 'me', do: 'full', off: true },
  '乙申请加好友': { who: 'yi', do: 'befriend' },
  '通过好友申请': { who: 'me', do: 'accept' },
  '乙窗口抖动': { who: 'yi', do: 'shake' },
  '打开和乙的聊天': { who: 'me', do: 'open', app: 'chat', with: 'yi' },
  '打开 IE': { who: 'me', do: 'open', app: 'ie' },
  '输入 dir': { who: 'me', do: 'cmd', text: 'dir' },
  '助手：你好\n乙': { who: 'bot', do: 'out', text: '你好\n乙' },
  '访问 http://www.example.com/': { who: 'me', do: 'browse', text: 'www.example.com/' },
  '停顿 1.5 秒': { do: 'wait', sec: 1.5 },
  '甲愣住了': { do: 'free', text: '甲愣住了' },
}
test('一行字认成动作', () => { for (const [text, line] of Object.entries(cases)) assert.deepEqual(xp.read(text), line, text) })
test('回消息跟着当前打开的聊天走', () => {
  assert.equal(xp.read('甲：嗯', [{ do: 'open', app: 'chat', with: 'bing' }]).to, 'bing')
  assert.equal(xp.read('甲：嗯', [xp.read('群里乙：在吗')]).to, 'ban')
})
test('手机上短信和卫星分得开', () => {
  assert.equal(phone.read('短信里乙：在吗').in, 'messages')
  assert.equal(phone.read('乙：在吗').in, undefined)
  assert.equal(phone.read('乙来电').do, 'call')
  assert.equal(phone.read('通知 日历：开会').do, 'notify')
  assert.equal(xp.read('乙来电').do, 'free')
  // 演不了的句子不拦着后面的，也算进这一场的长度
  assert.equal(xp.missing(xp.read('乙来电')), true)
  assert.equal(xp.total({ lines: [xp.read('甲愣住了'), xp.read('停顿 2 秒')] }), 3.5)
})
test('剧本里写原来的名字也认得，存下来是新名字', () => {
  const names = {
    windows: { ooPanel: ['OO', 'OO2008', 'QQ', '腾讯QQ', 'QQ2008'], player: ['芊芊静听', '千千静听', 'TTPlayer'], ie: ['IE', 'Internet Explorer'] },
    macos: { files: ['仿达', '访达', 'Finder'], weixing: ['卫星', '微信', 'WeChat'], oo: ['OO', 'QQ', '腾讯QQ'], browser: ['Bafari', 'Safari', 'Safari 浏览器'] },
    ios: { weixing: ['卫星', '微信'], browser: ['Bafari', 'Safari'] },
    android: { weixing: ['卫星', '微信'], files: ['文件', '文件管理'] },
  }
  for (const [system, apps] of Object.entries(names)) {
    const words = grammar({ system, apps: null, people })
    for (const [app, list] of Object.entries(apps)) for (const name of list) for (const gap of ['', ' ']) {
      const line = words.read('打开' + gap + name)
      assert.deepEqual(line, { who: 'me', do: 'open', app }, `${system} 打开${gap}${name}`)
      assert.equal(words.write(line), '打开 ' + systems[system].apps[app].name)
    }
  }
  assert.equal(phone.read('微信里乙：在吗').do, 'say')
  assert.deepEqual(phone.read('打开文件 管理/名单.txt'), { who: 'me', do: 'file', text: '管理/名单.txt' })
  assert.equal(phone.read('打开文件夹 旧照片').text, '旧照片')
  assert.equal(phone.read('打开文件夹').do, 'free')
})
test('水果电脑上卫星和 OO 都在时，写明是哪个', () => {
  const mac = grammar({ system: 'macos', apps: null, people }), only = grammar({ system: 'macos', apps: ['oo'], people })
  const open = mac.read('打开QQ里和乙的聊天')
  assert.deepEqual(open, { who: 'me', do: 'open', app: 'chat', in: 'oo', with: 'yi' })
  assert.deepEqual(mac.read(mac.write(open)), open)
  assert.deepEqual(mac.read('甲：在', [open]), { who: 'me', do: 'reply', in: 'oo', to: 'yi', text: '在' })
  assert.deepEqual(mac.read('OO里乙：在吗'), { who: 'yi', do: 'say', in: 'oo', text: '在吗' })
  assert.deepEqual(mac.read('打开和乙的聊天'), { who: 'me', do: 'open', app: 'chat', with: 'yi' })
  assert.deepEqual(mac.read('乙抖动'), { who: 'yi', do: 'shake' })
  assert.deepEqual(only.read('乙：在吗'), { who: 'yi', do: 'say', text: '在吗' })
})
test('开机、联网和自己冒出来的东西', () => {
  const mac = grammar({ system: 'macos', apps: null, people }), chat = [mac.read('打开和乙的聊天')]
  const lines = {
    '开机': { who: 'me', do: 'boot' },
    '连接网络': { who: 'me', do: 'net' },
    '断开网络': { who: 'me', do: 'net', off: true },
    '乙发图片 合照': { who: 'yi', do: 'pic', text: '合照' },
    '群里乙发图片 合照': { who: 'yi', do: 'pic', to: 'ban', text: '合照' },
    '看图片': { who: 'me', do: 'look' },
    '收起图片': { who: 'me', do: 'unlook' },
    '自动发出：我没事': { do: 'ghost', to: 'yi', text: '我没事' },
    '自动发给一班：我没事': { do: 'ghost', to: 'ban', text: '我没事' },
    '看聊天记录': { who: 'me', do: 'log', with: 'yi' },
    '看和一班的聊天记录': { who: 'me', do: 'log', with: 'ban' },
    '乱码发出：我没事': { do: 'garble', to: 'yi', text: '我没事' },
    '乱码发给一班：我没事': { do: 'garble', to: 'ban', text: '我没事' },
    '移开聊天记录': { who: 'me', do: 'aside' },
    '关掉聊天记录': { who: 'me', do: 'unlog' },
    '聊天记录多出 22:52 乙：灯怎么灭了？': { who: 'yi', do: 'ahead', time: '22:52', to: 'yi', text: '灯怎么灭了？' },
    '聊天记录多出 9:05 我：你上来吧': { who: 'me', do: 'ahead', time: '09:05', to: 'yi', text: '你上来吧' },
    '聊天记录多出 23:00 一班里乙：在吗': { who: 'yi', do: 'ahead', time: '23:00', to: 'ban', text: '在吗' },
    '文件变化 桌面/a.txt': { do: 'change', file: '桌面/a.txt', text: '桌面/a.txt' },
    '文件变化 桌面/a.txt：多一行': { do: 'change', file: '桌面/a.txt', add: '多一行', text: '桌面/a.txt：多一行' },
    '删除文件 桌面/a.txt': { who: 'me', do: 'trash', text: '桌面/a.txt' },
  }
  for (const [text, line] of Object.entries(lines)) {
    assert.deepEqual(mac.read(text, chat), line, text)
    assert.deepEqual(mac.read(mac.write(line), chat), line, text)
    assert.equal(mac.missing(line), false, text)
  }
  assert.deepEqual(xp.read('刷新桌面 2 次'), { who: 'me', do: 'refresh', n: 2 })
  assert.equal(xp.missing({ who: 'me', do: 'refresh' }), false)
  for (const line of [{ do: 'look' }, { do: 'ghost', to: 'yi', text: '嗯' }]) assert.equal(xp.missing(line), true)
  for (const words of [xp, phone]) assert.equal(words.missing({ do: 'boot' }), false)
  assert.equal(grammar({ system: 'windows', apps: ['ooPanel'], people }).missing({ do: 'net' }), true)
})
test('放歌和调音量', () => {
  const song = text => ({ who: 'me', do: 'song', text }), volume = (level, at) => ({ who: 'me', do: 'volume', level, ...(at !== undefined && { at }) })
  const lines = {
    '放歌 歌手 - 歌名': [song('歌手 - 歌名'), '放歌 歌手 - 歌名'],
    '放歌 歌名': [song('歌名'), '放歌 歌名'],
    '放歌《歌名》': [song('歌名'), '放歌 歌名'],
    '音量 20%': [volume(20), '音量 20%'],
    '音量 20% 第 3.5 秒': [volume(20, 3.5), '音量 20% 第 3.5 秒'],
    '音量调到 0%，第2.94秒': [volume(0, 2.94), '音量 0% 第 2.94 秒'],
  }
  for (const [text, [line, back]] of Object.entries(lines)) {
    assert.deepEqual(xp.read(text), line, text)
    assert.equal(xp.write(line), back)
    assert.deepEqual(xp.read(back), line, back)
    assert.equal(xp.missing(line), false)
    assert.ok(xp.seconds(line) > 0)
  }
  for (const text of ['放歌', '音量', '音量 120%', '音量 20% 第三秒']) assert.equal(xp.read(text).do, 'free', text)
  assert.equal(phone.read('放歌 歌名').do, 'free')
  assert.equal(grammar({ system: 'windows', apps: ['ooPanel'], people }).missing(song('歌名')), true)
})
test('音效写在剧本里，音量分三档，也能写百分数', () => {
  const lines = { '音效 嗡': ['hum', .7, '音效 嗡'], '音效：心跳 轻': ['heart', .35, '音效 心跳 轻'], '音效 尖刺 响': ['screech', 1, '音效 尖刺 响'], '音效 电流': ['static', .35, '音效 电流'], '音效 电流 中': ['static', .7, '音效 电流 中'], '音效 低鸣 25%': ['drone', .25, '音效 低鸣 25%'], '音效 闷响': ['thud', .7, '音效 闷响'], '音效 闷响 响': ['thud', 1, '音效 闷响 响'] }
  for (const [text, [fx, vol, back]] of Object.entries(lines)) {
    const line = phone.read(text)
    assert.deepEqual(line, { do: 'sfx', fx, vol }, text)
    assert.equal(phone.write(line), back)
    assert.equal(phone.missing(line), false)
    assert.equal(phone.seconds(line), 0)
  }
  for (const text of ['音效 打雷', '音效 嗡 0%', '音效 嗡 120%']) assert.equal(phone.read(text).do, 'free', text)
})
test('背景联系人不进菜单，写了名字照样认', () => {
  const extras = [{ id: 'x-ma', name: '妈', extra: true }, { id: 'x-san', name: '三组', kind: 'group', extra: true }]
  const mac = grammar({ system: 'macos', apps: null, people: [...extras, ...people] })
  assert.deepEqual(mac.others.map(p => p.id), ['yi', 'bing'])
  assert.deepEqual(mac.groups.map(p => p.id), ['ban'])
  assert.deepEqual(mac.read('妈：早点睡'), { who: 'x-ma', do: 'say', text: '早点睡' })
  assert.deepEqual(mac.read('三组里妈：在吗'), { who: 'x-ma', do: 'say', to: 'x-san', text: '在吗' })
  assert.deepEqual(mac.read('群里乙：在吗'), { who: 'yi', do: 'say', to: 'ban', text: '在吗' })
})
test('没选用的应用，写了会标出来', () => {
  const few = grammar({ system: 'windows', apps: ['ooPanel'], people })
  assert.equal(few.missing({ do: 'cmd', text: 'dir' }), true)
  assert.equal(few.missing({ do: 'open', app: 'ie' }), true)
  assert.equal(few.missing({ do: 'say', who: 'yi', text: '在吗' }), false)
})
test('清单里写的文件都在，动作都认得', () => {
  for (const [id, s] of Object.entries(systems)) {
    for (const file of [s.icon, ...Object.values(s.apps).map(a => a.icon), `src/systems/${id}/index.js`, ...s.styles.map(n => `src/${n}.css`)]) assert.ok(existsSync(new URL(file, import.meta.url)), file)
    assert.ok(chosen(id, []).every(a => s.apps[a].always))
    const words = grammar({ system: id, apps: null, people })
    for (const act of [...s.does, ...Object.values(s.apps).flatMap(a => a.does ?? [])]) assert.ok(act === 'group' || words.actions.some(a => a.do === act), `${id} ${act}`)
  }
})
test('示例写成一行再读回来，还是同一句', () => {
  const load = path => JSON.parse(readFileSync(new URL('examples/' + path, import.meta.url)))
  for (const id of load('projects.json').order) {
    const p = load(id + '/project.json'), words = grammar({ system: p.system, apps: p.apps, people: load(id + '/characters.json') })
    for (const e of p.episodes) for (const scene of load(`${id}/episodes/${e}/episode.json`).scenes) {
      const before = []
      for (const { id: _, ...line } of scene.lines) { assert.deepEqual(words.read(words.write(line), before), line); assert.equal(words.missing(line), false); before.push(line) }
    }
  }
})
test('聊天记录里多出来的，真的发生以后合成一条', async () => {
  const { createChats } = await import('./src/systems/chats.js'), { setClock } = await import('./src/world.js')
  setClock('2026-03-12T22:52:10')
  const chats = createChats(() => people), said = () => chats.record('a', 'yi').map(m => m.time.slice(11, 16) + m.text)
  chats.reset('a', [{ who: 'yi', text: '到家没', time: '2026-03-12 22:44:00' }], [{ who: 'yi', text: '灯怎么灭了', time: '2026-03-12 22:52:00' }])
  assert.deepEqual(said(), ['22:44到家没', '22:52灯怎么灭了'])
  assert.deepEqual(chats.get('a', 'yi').messages.map(m => m.text), ['到家没'])
  chats.add('a', 'yi', { who: 'yi', text: '灯怎么灭了' })
  assert.deepEqual(said(), ['22:44到家没', '22:52灯怎么灭了'])
  chats.foretell('a', 'yi', { who: 'me', text: '你上来吧', time: '23:00' })
  assert.equal(said().at(-1), '23:00你上来吧')
  chats.reset('a')
  assert.deepEqual(said(), [])
})
test('特写、放大图片、发视频写得出也认得回来', () => {
  const mac = grammar({ system: 'macos', apps: null, people })
  const lines = {
    '特写 屏幕时间 3 倍 1.8 秒': { do: 'zoom', on: 'clock', z: 3, sec: 1.8 },
    '特写 最后一条记录 2.5 倍 2 秒': { do: 'zoom', on: 'log', z: 2.5, sec: 2 },
    '放大图片 51% 44% 6 倍': { who: 'me', do: 'magnify', x: 51, y: 44, z: 6 },
    '乙发视频 敲门': { who: 'yi', do: 'video', text: '敲门' },
    '看视频': { who: 'me', do: 'watch' },
  }
  for (const [text, line] of Object.entries(lines)) { assert.deepEqual(mac.read(text), line, text); assert.equal(mac.write(line), text) }
  assert.deepEqual(mac.read('特写 时间'), { do: 'zoom', on: 'clock', z: 2.5, sec: 2 })
  assert.equal(mac.read('特写 屏幕时间 9 倍').do, 'free')
})
test('发文件和发布后台写得出也认得回来', () => {
  const mac = grammar({ system: 'macos', apps: null, people })
  const lines = {
    '乙发文件 发给 2026.mp4': { who: 'yi', do: 'sendfile', text: '发给 2026.mp4' },
    '群里乙发文件 a.zip': { who: 'yi', do: 'sendfile', to: 'ban', text: 'a.zip' },
    '上传影片 发给2026.mp4': { who: 'me', do: 'upload', text: '发给2026.mp4' },
    '填标题 我收到了：一个视频': { who: 'me', do: 'title', text: '我收到了：一个视频' },
    '加话题 千禧年 时间胶囊': { who: 'me', do: 'tags', text: '千禧年 时间胶囊' },
    '发布影片': { who: 'me', do: 'publish' },
    '作品数据 播放 12.8万 评论 2315': { do: 'stats', text: '播放 12.8万 评论 2315' },
  }
  for (const [text, line] of Object.entries(lines)) { assert.deepEqual(mac.read(text), line, text); assert.equal(mac.write(line), text); assert.equal(mac.missing(line), false) }
  for (const text of ['作品数据 很多', '作品数据 播放 12 转发 3', '填标题 ' + '长'.repeat(31), '乙发文件 下载/a.zip', '我发文件 a.zip']) assert.equal(mac.read(text).do, 'free', text)
  assert.equal(grammar({ system: 'ios', apps: null, people }).read('乙发文件 a.zip').do, 'free')
})
test('把文件丢给 Cloude、让它干活、关机写得出也认得回来', () => {
  const mac = grammar({ system: 'macos', apps: null, people })
  const lines = {
    '丢给 Cloude 录像1.wmv': { who: 'me', do: 'drop', text: '录像1.wmv' },
    '问 Cloude：转成 MP4': { who: 'me', do: 'ask', text: '转成 MP4' },
    'Cloude 运行 ffprobe 录像1.wmv\nwmv3, 1024x768': { do: 'tool', text: 'ffprobe 录像1.wmv\nwmv3, 1024x768' },
    'Cloude：转好了：在「下载」里': { do: 'tell', text: '转好了：在「下载」里' },
    'Cloude 交出文件 录像1.mp4': { do: 'make', text: '录像1.mp4' },
    '关机': { who: 'me', do: 'shutdown' },
  }
  for (const [text, line] of Object.entries(lines)) { assert.deepEqual(mac.read(text), line, text); assert.equal(mac.write(line), text); assert.equal(mac.missing(line), false) }
  const without = grammar({ system: 'macos', apps: ['files'], people })
  for (const text of ['问 Cloude：转成 MP4', '丢给 Cloude 录像1.wmv']) { const line = without.read(text); assert.ok(line.do === 'free' || without.missing(line), text) }
})
test('收到的文件放进下载，影片按名字对上画面', async () => {
  const { filmOf, lengthOf, receiveFile, setWorld, world } = await import('./src/world.js')
  setWorld({ files: { 下载: { '旧.txt': '原来的' } }, later: { '下载/新.txt': '准备好的' }, videos: { 发给2026: { fps: 10, frames: ['a', 'b'], long: 103 } } })
  assert.deepEqual(receiveFile('新.txt'), ['下载', '新.txt'])
  receiveFile('旧.txt'); receiveFile('发给2026.mp4')
  assert.deepEqual(world.files.下载, { '旧.txt': '原来的', '新.txt': '准备好的', '发给2026.mp4': '' })
  assert.equal(lengthOf(filmOf('发给2026.mp4')), 103)
  assert.equal(filmOf('别的.mp4'), undefined)
  setWorld({ files: null }); receiveFile('a.zip')
  assert.deepEqual(world.files, { 下载: { 'a.zip': '' } })
  setWorld()
})
test('每个预置的 Agent 都拿得到自己的接法和地址', () => {
  const url = 'http://127.0.0.1:4188/mcp/key'
  for (const { id, add } of agents) { const text = connectPrompt(id, url); assert.ok(add(url).includes(url), id); assert.ok(text.includes(add(url)), id); assert.ok(!/undefined|\[object/.test(text), id) }
})
test('每种画面都有三档清晰度，尺寸是偶数，越来越大', () => {
  for (const system of Object.values(systems)) for (const size of system.sizes) {
    const wide = Object.keys(QUALITY).map(q => [size.w, size.h].map(v => v * scaleOf(size, q)))
    for (const [w, h] of wide) for (const v of [w, h]) { assert.ok(Math.abs(v - Math.round(v)) < 1e-6 && Math.round(v) % 2 === 0 && v <= 4096, `${system.id} ${size.name} ${v}`) }
    assert.ok(wide[0][0] < wide[1][0] && wide[1][0] < wide[2][0], system.id + size.name)
    assert.equal(scaleOf(size), scaleOf(size, 'high'))
  }
})
