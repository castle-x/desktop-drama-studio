// 剧本能写的动作都登记在这里：叫什么、怎么认出来、怎么写回去、大约几秒。
// 编辑器、舞台和 AI 接口读的是同一份。人名来自项目的角色，应用来自项目选的系统。
// 认不出来的写法不会报错，原样留在剧本里，标成「演不了」，放到那里停一下就过去。
import { effectOf, effects, LEVELS, levelOf, usual } from './effects.js'
import { readStats } from './apps/doujia/stats.js'
import { chosen, systems } from './systems/index.js'

const bare = name => name.replace(/[^\p{L}\p{N}]/gu, '')
const after = (words, text) => { const m = text.match(new RegExp(`^(?:${words})\\s*([\\s\\S]+)$`)); return m && m[1].trim() }
const typed = l => [...l.text].length
const han = l => (l.text.match(/\p{Script=Han}/gu) ?? []).length
/** 「特写」能推近的地方 */
const CLOSE = { clock: '屏幕时间', log: '最后一条记录', said: '最后一句话' }
const CAPTURE = { on: '开始录屏', pause: '暂停录屏', resume: '继续录屏', off: '停止录屏' }
const close = l => `${CLOSE[l.on] ?? ''} ${l.z} 倍 ${l.sec} 秒`

/** project: { system, apps, people } */
export function grammar(project) {
  const system = systems[project.system], people = project.people, ids = chosen(project.system, project.apps), entry = id => system.apps[id]
  const does = act => ids.filter(id => entry(id).does?.includes(act)), chatApps = does('say'), allGroups = people.filter(p => p.kind === 'group'), groups = allGroups.filter(p => !p.extra)
  const cast = people.filter(p => p.kind !== 'group' && !p.screen), others = cast.filter(p => p.id !== 'me' && !p.extra) // 背景联系人不进菜单，写了名字照样认
  const name = id => people.find(p => p.id === id)?.name ?? '', appName = id => entry(id)?.name ?? { chat: '聊天', group: groups[0]?.name ?? '群聊' }[id] ?? id
  const who = (text, list = people) => { const t = text.trim(); return (t === '我' && list.some(p => p.id === 'me') ? 'me' : (list.find(p => p.name === t) ?? list.find(p => bare(t) && bare(p.name) === bare(t)) ?? list.find(p => p.aka?.includes(t)))?.id) ?? null }
  const appOf = text => ids.find(id => [entry(id).name, ...(entry(id).aka ?? [])].some(n => n.toLowerCase() === text.trim().toLowerCase())) ?? null
  const isGroup = to => to === 'group' || allGroups.some(g => g.id === to)
  // 「短信里 银行：」「群里 某某：」「项目群里 某某：」：冒号前面可以写在哪个应用、哪个群
  const said = (text, test, make) => {
    const m = text.match(/^([^：:\n]{1,30})[：:]\s*([\s\S]+)$/)
    if (!m) return null
    let head = m[1].trim(), where = {}
    for (;;) {
      const at = head.match(/^(.+?)里\s*(.+)$/)
      if (!at || who(head, cast)) break
      const app = chatApps.find(id => id === appOf(at[1])), group = at[1] === '群' ? groups[0]?.id ?? 'group' : who(at[1], allGroups)
      if (app) { if (app !== chatApps[0]) where.in = app } else if (group) where.to = group
      else break
      head = at[2]
    }
    const id = who(head, cast)
    return id && test(id, where) ? make(id, m[2].trim(), where) : null
  }
  const place = l => (l.in ? appName(l.in) + '里' : '') + (isGroup(l.to) ? (l.to === (groups[0]?.id ?? 'group') ? '群' : name(l.to)) + '里' : '')
  // 回消息跟着当前打开的聊天走，没开过就回给最近说话的人
  const partner = lines => {
    for (const l of lines.toReversed()) {
      if (l.do === 'open' && l.app === 'group') return { to: 'group' }
      if (l.do === 'open' && l.app === 'chat') return { ...(l.in && { in: l.in }), to: l.with }
      if (l.do === 'reply' || l.do === 'give') return { ...(l.in && { in: l.in }), to: l.to }
    }
    const last = lines.findLast(l => l.do === 'say')
    return { ...(last?.in && { in: last.in }), to: last?.to ?? last?.who ?? others[0]?.id ?? groups[0]?.id ?? null }
  }
  // 「某某发图片 名字」：前面的写法和说话一样
  const sent = t => { const m = t.match(/^(.+?)发图片\s*[：:]?\s*(\S+)$/); return m && said(`${m[1]}：${m[2]}`, w => w !== 'me', (id, text, at) => ({ who: id, do: 'pic', ...at, text })) }
  const helper = does('ask')[0], ai = helper ? appName(helper) : 'AI', isAi = text => Boolean(helper) && appOf(text) === helper
  const one = others[0]?.name ?? '对方', me = name('me') || '我', screen = people.find(p => p.screen)

  const all = [
    { do: 'say', label: '来消息', fill: one + '：', read: t => said(t, (w, at) => w !== 'me' && !at.to, (id, text, at) => ({ who: id, do: 'say', ...at, text })), write: l => `${place(l)}${name(l.who)}：${l.text}`, lead: l => l.in && '在' + appName(l.in) + '里说', seconds: () => 1.2 },
    { do: 'reply', label: '回消息', fill: me + '：', read: (t, lines) => said(t, w => w === 'me', (id, text, at) => { const near = partner(lines), to = at.to ?? near.to; return to ? { who: 'me', do: 'reply', ...(at.in ? { in: at.in } : at.to ? {} : near.in && { in: near.in }), to, text } : null }), write: l => `${place(l)}${me}：${l.text}`, lead: l => isGroup(l.to) ? '在' + (name(l.to) || '群') + '回' : '回' + name(l.to), seconds: l => 1.4 + typed(l) * ({ macos: .28, windows: .11 }[system.id] ?? .075) },
    { do: 'say', need: 'group', group: true, label: '群消息', fill: `群里${one}：`, read: t => said(t, (w, at) => w !== 'me' && at.to, (id, text, at) => ({ who: id, do: 'say', ...at, text })), write: l => `${place(l)}${name(l.who) || l.name}：${l.text}`, lead: l => '在' + (name(l.to) || '群') + '说', seconds: () => 1.2 },
    { do: 'pic', label: '发图片', fill: one + '发图片 ', lead: l => (isGroup(l.to) ? '在' + (name(l.to) || '群') : '') + '发图片', read: sent, write: l => `${place(l)}${name(l.who)}发图片 ${l.text}`, seconds: () => 1.2 },
    { do: 'sendfile', label: '发文件', fill: one + '发文件 ', lead: l => (isGroup(l.to) ? '在' + (name(l.to) || '群') : '') + '发文件', read: t => { const m = t.match(/^(.+?)发文件\s*[：:]?\s*([^\s/\\][^/\\]*)$/); return m && said(`${m[1]}：${m[2]}`, w => w !== 'me', (id, text, at) => ({ who: id, do: 'sendfile', ...at, text })) }, write: l => `${place(l)}${name(l.who)}发文件 ${l.text}`, seconds: () => system.id === 'windows' ? 1.8 : 3.6 },
    { do: 'give', label: '我发文件', fill: me + '发文件 ', lead: l => '发文件给' + name(l.to), read: (t, lines) => { const m = t.match(/^(.+?)发文件\s*[：:]?\s*([^\s/\\][^/\\]*)$/); return m && said(`${m[1]}：${m[2]}`, (w, at) => w === 'me' && !at.to, (id, text) => { const { to } = partner(lines); return to && !isGroup(to) ? { who: 'me', do: 'give', to, text } : null }) }, write: l => `${me}发文件 ${l.text}`, seconds: () => 6.6 },
    { do: 'receive', label: '接收文件', fill: '接收文件', show: () => '接收文件', read: t => /^(接收|收下|保存)文件$/.test(t) ? { who: 'me', do: 'receive' } : null, write: () => '接收文件', seconds: () => 5.6 },
    { do: 'look', label: '看图片', fill: '看图片', show: () => '看图片', read: t => /^(看|点开)图片$/.test(t) ? { who: 'me', do: 'look' } : null, write: () => '看图片', seconds: () => 3.6 },
    { do: 'magnify', label: '放大图片', fill: '放大图片 50% 50% 3 倍', show: l => `放大图片 ${l.x}% ${l.y}% ${l.z} 倍`, read: t => { const m = t.match(/^放大图片(?:\s*(\d{1,3})%\s*(\d{1,3})%)?(?:\s*(\d+(?:\.\d+)?)\s*倍)?$/), l = m && { who: 'me', do: 'magnify', x: +(m[1] ?? 50), y: +(m[2] ?? 50), z: +(m[3] ?? 3) }; return l && l.x <= 100 && l.y <= 100 && l.z > 1 && l.z <= 12 ? l : null }, write: l => `放大图片 ${l.x}% ${l.y}% ${l.z} 倍`, seconds: () => 2.2 },
    { do: 'video', label: '发视频', fill: one + '发视频 ', lead: l => (isGroup(l.to) ? '在' + (name(l.to) || '群') : '') + '发视频', read: t => { const m = t.match(/^(.+?)发视频\s*[：:]?\s*(\S+)$/); return m && said(`${m[1]}：${m[2]}`, w => w !== 'me', (id, text, at) => ({ who: id, do: 'video', ...at, text })) }, write: l => `${place(l)}${name(l.who)}发视频 ${l.text}`, seconds: () => 1.2 },
    { do: 'watch', label: '看视频', fill: '看视频', show: () => '看视频', read: t => /^(看|点开|播放)视频$/.test(t) ? { who: 'me', do: 'watch' } : null, write: () => '看视频', seconds: () => 4.8 },
    { do: 'unlook', label: '收起图片', fill: '收起图片', show: () => '收起图片', read: t => /^(收起|关掉)图片$/.test(t) ? { who: 'me', do: 'unlook' } : null, write: () => '收起图片', seconds: () => .8 },
    { do: 'ghost', label: '自动发出', fill: '自动发出：', lead: l => '没有人动，自动发给' + (name(l.to) || '群'), read: (t, lines) => { const m = t.match(/^自动(?:发出|发给\s*([^：:\n]{1,20}))[：:]\s*([\s\S]+)$/), near = m && partner(lines), to = m && (m[1] ? who(m[1], people.filter(p => p.id !== 'me' && !p.screen)) : near.to); return to ? { do: 'ghost', ...(!m[1] && near.in && { in: near.in }), to, text: m[2].trim() } : null }, write: l => `自动发给${name(l.to)}：${l.text}`, seconds: l => 1.4 + typed(l) * .12 },
    { do: 'garble', label: '乱码发出', fill: '乱码发出：', lead: l => '没有人动，打出来是乱码，发给' + (name(l.to) || '群'), read: (t, lines) => { const m = t.match(/^乱码(?:发出|发给\s*([^：:\n]{1,20}))[：:]\s*([\s\S]+)$/), near = m && partner(lines), to = m && (m[1] ? who(m[1], people.filter(p => p.id !== 'me' && !p.screen)) : near.to); return to ? { do: 'garble', ...(!m[1] && near.in && { in: near.in }), to, text: m[2].trim() } : null }, write: l => `乱码发给${name(l.to)}：${l.text}`, seconds: l => 4.2 + typed(l) * .42 },
    { do: 'recall', label: '撤回消息', fill: one + '撤回', show: () => '撤回消息', read: t => { const m = t.match(/^(.+?)撤回(了?一条)?(消息)?$/), id = m && who(m[1], cast); return id ? { who: id, do: 'recall' } : null }, write: l => name(l.who) + '撤回', seconds: () => 1.2 },
    { do: 'log', label: '看聊天记录', fill: '看聊天记录', show: l => `看和${name(l.with)}的聊天记录`, read: (t, lines) => { const m = t.match(/^(?:看|翻|打开)(?:和(.+?)的)?聊天记录$/), near = m && partner(lines), to = m && (m[1] ? who(m[1], people.filter(p => p.id !== 'me' && !p.screen)) : near.to); return to ? { who: 'me', do: 'log', with: to } : null }, write: l => `看和${name(l.with)}的聊天记录`, seconds: () => 1.8 },
    { do: 'aside', label: '移开聊天记录', fill: '移开聊天记录', show: () => '把聊天记录移到一边，和聊天对着看', read: t => /^(移开|挪开)聊天记录$/.test(t) ? { who: 'me', do: 'aside' } : null, write: () => '移开聊天记录', seconds: () => 4.4 },
    { do: 'unlog', label: '关掉聊天记录', fill: '关掉聊天记录', show: () => '关掉聊天记录', read: t => /^(收起|关掉|关闭)聊天记录$/.test(t) ? { who: 'me', do: 'unlog' } : null, write: () => '关掉聊天记录', seconds: () => .8 },
    { do: 'ahead', label: '聊天记录多出', fill: `聊天记录多出 22:30 ${one}：`, lead: l => `聊天记录里多出 ${l.time} 的一条`, read: (t, lines) => { const m = t.match(/^聊天记录里?多出\s*(\d{1,2})[:：](\d{2})\s*([\s\S]+)$/); return m && said(m[3], () => true, (id, text, at) => { const to = at.to ?? (id === 'me' ? partner(lines).to : id); return to ? { who: id, do: 'ahead', time: `${m[1].padStart(2, '0')}:${m[2]}`, to, text } : null }) }, write: l => `聊天记录多出 ${l.time} ${isGroup(l.to) ? place(l) : ''}${name(l.who)}：${l.text}`, seconds: () => .4 },
    { do: 'online', label: '好友上线', fill: one + '上线', show: () => '上线', read: t => { const id = t.endsWith('上线') && who(t.slice(0, -2), others); return id ? { who: id, do: 'online' } : null }, write: l => name(l.who) + '上线', seconds: () => 1.4 },
    { do: 'befriend', label: '好友申请', fill: one + '申请加好友：', lead: () => '申请加好友', show: () => '申请加好友', read: t => { const m = t.match(/^(.+?)(?:申请|请求)加(?:为|我)?好友(?:\s*[：:]\s*([\s\S]+))?$/), id = m && who(m[1], others); return id ? { who: id, do: 'befriend', ...(m[2] && { text: m[2].trim() }) } : null }, write: l => name(l.who) + '申请加好友' + (l.text ? '：' + l.text : ''), seconds: () => 2 },
    { do: 'accept', label: '通过申请', fill: '通过好友申请', show: () => '通过好友申请', read: t => /^(通过|同意)(好友)?申请$/.test(t) ? { who: 'me', do: 'accept' } : null, write: () => '通过好友申请', seconds: () => 1.6 },
    { do: 'shake', label: '窗口抖动', fill: one + '抖动', show: () => '窗口抖动', read: t => { const id = /抖动$/.test(t) && who(t.replace(/(窗口)?抖动$/, ''), others); return id ? { who: id, do: 'shake' } : null }, write: l => name(l.who) + '抖动', seconds: () => 1.2 },
    { do: 'call', label: '来电', fill: one + '来电', show: () => '来电', read: t => { const id = t.endsWith('来电') && who(t.slice(0, -2), others); return id ? { who: id, do: 'call' } : null }, write: l => name(l.who) + '来电', seconds: () => 2.4 },
    { do: 'answer', label: '接听', fill: '接听', show: () => '接听', read: t => t === '接听' ? { who: 'me', do: 'answer' } : null, write: () => '接听', seconds: () => 2 },
    { do: 'hangup', label: '挂断', fill: '挂断', show: () => '挂断', read: t => t === '挂断' ? { who: 'me', do: 'hangup' } : null, write: () => '挂断', seconds: () => 1.6 },
    { do: 'boot', label: '开机', fill: '开机', show: () => '开机', read: t => t === '开机' ? { who: 'me', do: 'boot' } : null, write: () => '开机', seconds: () => system.id === 'windows' ? 2.8 : system.touch ? 2.5 : 5 },
    { do: 'shutdown', label: '关机', fill: '关机', show: () => '关机', read: t => t === '关机' ? { who: 'me', do: 'shutdown' } : null, write: () => '关机', seconds: () => 5 },
    { do: 'refresh', label: '刷新桌面', fill: '刷新桌面', show: l => '刷新桌面' + (l.n ? ` ${l.n} 次` : ''), read: t => { const m = t.match(/^刷新桌面\s*(?:([两2-5])\s*[次下])?$/); return m && { who: 'me', do: 'refresh', ...(m[1] && { n: m[1] === '两' ? 2 : +m[1] }) } }, write: l => '刷新桌面' + (l.n ? ` ${l.n} 次` : ''), seconds: l => 1.5 * (l.n ?? 1) },
    { do: 'net', label: '连接网络', fill: '连接网络', show: l => l.off ? '断开网络' : '连接网络', read: t => /^(连接|连上)(网络|无线网|网)$/.test(t) ? { who: 'me', do: 'net' } : /^(断开(网络|无线网)|断网)$/.test(t) ? { who: 'me', do: 'net', off: true } : null, write: l => l.off ? '断开网络' : '连接网络', seconds: () => 4 },
    { do: 'unlock', label: '解锁', fill: '解锁', show: () => '解锁', read: t => /^解锁(手机)?$/.test(t) ? { who: 'me', do: 'unlock' } : null, write: () => '解锁', seconds: () => 1.6 },
    { do: 'song', label: '放歌', fill: '放歌 ', lead: () => '放歌', read: t => { const text = after('放歌|播放歌曲', t)?.replace(/^[：:]\s*/, '').replace(/^《(.+)》$/, '$1'); return text ? { who: 'me', do: 'song', text } : null }, write: l => '放歌 ' + l.text, seconds: () => 5 },
    { do: 'volume', label: '调音量', fill: '音量 20%', show: l => `音量调到 ${l.level}%` + (l.at === undefined ? '' : `，听到第 ${l.at} 秒再去调`), read: t => { const m = t.match(/^音量(?:调到)?\s*(\d{1,3})\s*%(?:[\s，,]*第\s*(\d+(?:\.\d+)?)\s*秒)?$/); return m && +m[1] <= 100 ? { who: 'me', do: 'volume', level: +m[1], ...(m[2] && { at: +m[2] }) } : null }, write: l => `音量 ${l.level}%` + (l.at === undefined ? '' : ` 第 ${l.at} 秒`), seconds: l => (l.at ?? .6) + 1.2 },
    { do: 'notify', label: '通知', fill: '通知 日历：', lead: () => '通知', read: t => { const m = t.match(/^通知\s*([^：:\n]{1,20})[：:]\s*([\s\S]+)$/); return m && { do: 'notify', from: m[1].trim(), text: m[2].trim() } }, write: l => `通知 ${l.from}：${l.text}`, seconds: () => 1.8 },
    { do: 'file', label: '打开文件', fill: '打开文件 ', lead: () => '打开文件', read: t => { const text = !appOf(after('打开', t) ?? '') && t !== '打开文件夹' && after('打开文件夹?', t); return text ? { who: 'me', do: 'file', text } : null }, write: l => '打开文件 ' + l.text, seconds: l => 1.6 + l.text.split('/').length * 1.1 },
    { do: 'unzip', label: '解压', fill: '解压 ', lead: l => l.hold ? `犹豫 ${l.hold} 秒再解压` : '解压', read: t => { const m = t.match(/^(?:犹豫\s*(\d+(?:\.\d+)?)\s*秒再)?解压(?:文件)?\s*(\S.*\.(?:zip|rar|7z))$/i); return m && { who: 'me', do: 'unzip', ...(+m[1] && { hold: Math.min(10, +m[1]) }), text: m[2] } }, write: l => (l.hold ? `犹豫 ${l.hold} 秒再` : '') + '解压 ' + l.text, seconds: l => 4.4 + (l.hold ?? 0) },
    { do: 'change', label: '文件变化', fill: '文件变化 ', lead: () => '没有人动，文件自己变了', read: t => { const m = t.match(/^文件变化\s*([^：:\n]+)(?:[：:]\s*([\s\S]+))?$/); return m && { do: 'change', file: m[1].trim(), ...(m[2] && { add: m[2].trim() }), text: m[1].trim() + (m[2] ? '：' + m[2].trim() : '') } }, write: l => `文件变化 ${l.file}${l.add ? '：' + l.add : ''}`, seconds: () => 1 },
    { do: 'trash', label: '删除文件', fill: '删除文件 ', lead: () => '删除文件', read: t => { const text = after('删除文件|删掉文件', t); return text && { who: 'me', do: 'trash', text } }, write: l => '删除文件 ' + l.text, seconds: () => 2.4 },
    { do: 'open', always: true, label: '打开', fill: '打开 ', show: l => l.app === 'chat' ? `打开${l.in ? appName(l.in) + '里' : ''}和${name(l.with)}的聊天` : `打开 ${appName(l.app)}`, read: t => { const all = after('打开', t), at = all?.match(/^(.+?)里\s*(和.+的聊天)$/), from = at && chatApps.find(id => id === appOf(at[1])), what = from ? at[2] : all, app = what && appOf(what), chat = what && !app && who(what.replace(/^和|的聊天$/g, ''), people.filter(p => p.id !== 'me' && !p.screen)); return app ? { who: 'me', do: 'open', app } : chat && chatApps.length ? { who: 'me', do: 'open', app: 'chat', ...(from && from !== chatApps[0] && { in: from }), with: chat } : null }, write: l => '打开' + (l.app === 'chat' ? (l.in ? `${appName(l.in)}里和${name(l.with)}的聊天` : name(l.with)) : l.app === 'group' ? name(groups[0]?.id) : ' ' + appName(l.app)), seconds: () => 1.3 },
    { do: 'close', always: true, label: '关闭', fill: '关闭 ', show: l => `关闭 ${appName(l.app)}`, read: t => { const app = appOf(after('关闭|关掉', t) ?? ''); return app ? { who: 'me', do: 'close', app } : null }, write: l => '关闭 ' + appName(l.app), seconds: () => 1.2 },
    { do: 'cmd', label: '敲命令', fill: '输入 ', lead: () => '输入', mono: true, read: t => { const text = after('输入|>', t); return text && { who: 'me', do: 'cmd', text } }, write: l => '输入 ' + l.text, seconds: l => 1.4 + typed(l) * (system.id === 'windows' ? .05 : .075) },
    { do: 'out', label: '屏幕输出', fill: (screen?.name ?? '屏幕') + '：', mono: true, read: t => { const m = t.match(/^([^：:\n]{1,20})[：:]\s*([\s\S]+)$/), id = m && who(m[1], people.filter(p => p.screen)); return m && (id || m[1] === '屏幕') ? { ...(id && { who: id }), do: 'out', text: m[2] } : null }, write: l => (l.who ? name(l.who) : '屏幕') + '：' + l.text, seconds: l => .9 + l.text.split('\n').length * .07 },
    { do: 'write', label: '写文字', fill: '写 ', lead: () => '写', mono: true, read: t => { const text = after('写', t); return text && { who: 'me', do: 'write', text } }, write: l => '写 ' + l.text, seconds: l => 1.6 + (system.id === 'windows' ? han(l) * .05 + (typed(l) - han(l)) * .018 : typed(l) * .03) },
    { do: 'append', label: '接着写', fill: '接着写 ', lead: () => '接着写', mono: true, read: t => { const text = after('接着写', t); return text && { who: 'me', do: 'append', text } }, write: l => '接着写 ' + l.text, seconds: l => 1.4 + han(l) * .05 + (typed(l) - han(l)) * .018 },
    { do: 'save', label: '另存为', fill: '另存为 ', show: l => l.text ? '另存为 ' + l.text : '保存', read: t => { if (t === '保存') return { who: 'me', do: 'save' }; const text = after('另存为|存成', t); return text && !/[\\/:*?"<>|\n]/.test(text) ? { who: 'me', do: 'save', text } : null }, write: l => l.text ? '另存为 ' + l.text : '保存', seconds: l => l.text ? 2.6 + typed(l) * .08 : .8 },
    { do: 'browse', label: '访问网址', fill: '访问 ', lead: () => '访问', mono: true, read: t => { const url = after('访问', t); return url && /\./.test(url) ? { who: 'me', do: 'browse', text: url.replace(/^https?:\/\//, '') } : null }, write: l => '访问 ' + l.text, seconds: l => 2.4 + typed(l) * .05 },
    { do: 'full', label: '网页全屏', fill: '网页全屏', show: l => l.off ? '退出全屏' : '网页全屏', read: t => /^(网页|浏览器)?全屏$/.test(t) ? { who: 'me', do: 'full' } : /^退出全屏$/.test(t) ? { who: 'me', do: 'full', off: true } : null, write: l => l.off ? '退出全屏' : '网页全屏', seconds: () => 1 },
    { do: 'capture', label: '录屏', fill: '开始录屏', show: l => CAPTURE[l.off ? 'off' : l.step ?? 'on'], read: t => /^开始(录屏|录制屏幕|屏幕录像)$/.test(t) ? { who: 'me', do: 'capture' } : /^(停止|结束)(录屏|录制屏幕|屏幕录像)$/.test(t) ? { who: 'me', do: 'capture', off: true } : t === CAPTURE.pause ? { who: 'me', do: 'capture', step: 'pause' } : t === CAPTURE.resume ? { who: 'me', do: 'capture', step: 'resume' } : null, write: l => CAPTURE[l.off ? 'off' : l.step ?? 'on'], seconds: l => l.off ? 2 : l.step ? 1.2 : 2 },
    { do: 'upload', label: '上传影片', fill: '上传影片 ', lead: () => '上传影片', read: t => { const text = after('上传影片|上传视频', t); return text && { who: 'me', do: 'upload', text } }, write: l => '上传影片 ' + l.text, seconds: () => 5 },
    { do: 'title', label: '填标题', fill: '填标题 ', lead: () => '填标题', read: t => { const text = after('填标题', t); return text && [...text].length <= 30 ? { who: 'me', do: 'title', text } : null }, write: l => '填标题 ' + l.text, seconds: l => 1.2 + typed(l) * .28 },
    { do: 'tags', label: '加话题', fill: '加话题 ', lead: () => '加话题', read: t => { const text = after('加话题', t); return text && { who: 'me', do: 'tags', text } }, write: l => '加话题 ' + l.text, seconds: l => 1.2 + typed(l) * .36 },
    { do: 'publish', label: '发布影片', fill: '发布影片', show: () => '发布影片', read: t => /^发布(影片|视频|作品)$/.test(t) ? { who: 'me', do: 'publish' } : null, write: () => '发布影片', seconds: () => 3 },
    { do: 'stats', label: '作品数据', fill: '作品数据 播放 12.8万 点赞 1.6万 评论 2315 分享 4087', lead: () => '最新作品的数字涨到', read: t => { const text = after('作品数据', t); return text && readStats(text).length ? { do: 'stats', text } : null }, write: l => '作品数据 ' + l.text, seconds: () => 3 },
    // AI 助手：丢文件给它、问它，和它自己说话、敲命令、交文件。它的名字写在前面，跟着应用走
    { do: 'drop', label: '丢文件给 AI', fill: `丢给 ${ai} `, lead: () => `把文件丢给 ${ai}`, read: t => { const m = t.match(/^丢给\s*(\S+)\s+(\S.*)$/); return m && isAi(m[1]) ? { who: 'me', do: 'drop', text: m[2].trim() } : null }, write: l => `丢给 ${ai} ${l.text}`, seconds: () => 4.4 },
    { do: 'ask', label: '问 AI', fill: `问 ${ai}：`, lead: () => `问 ${ai}`, read: t => { const m = t.match(/^问\s*([^：:\n]{1,20})[：:]\s*([\s\S]+)$/); return m && isAi(m[1]) ? { who: 'me', do: 'ask', text: m[2].trim() } : null }, write: l => `问 ${ai}：${l.text}`, seconds: l => 2 + typed(l) * .28 },
    { do: 'tool', label: 'AI 敲命令', fill: `${ai} 运行 `, lead: () => `${ai} 运行`, mono: true, read: t => { const m = t.match(/^(\S+)\s*运行\s+([\s\S]+)$/); return m && isAi(m[1]) ? { do: 'tool', text: m[2].trim() } : null }, write: l => `${ai} 运行 ${l.text}`, seconds: l => 1.4 + (l.text.split('\n').length - 1) * .26 },
    { do: 'make', label: 'AI 交文件', fill: `${ai} 交出文件 `, lead: () => `${ai} 交出文件`, read: t => { const m = t.match(/^(\S+)\s*交出文件\s*([^\s/\\][^/\\]*)$/); return m && isAi(m[1]) ? { do: 'make', text: m[2].trim() } : null }, write: l => `${ai} 交出文件 ${l.text}`, seconds: () => .7 },
    { do: 'tell', label: 'AI 回答', fill: ai + '：', lead: () => `${ai} 回答`, read: t => { const m = t.match(/^([^：:\n]{1,20})[：:]\s*([\s\S]+)$/); return m && isAi(m[1]) ? { do: 'tell', text: m[2].trim() } : null }, write: l => `${ai}：${l.text}`, seconds: l => .5 + typed(l) * .024 },
    { do: 'dial', label: '拨号上网', fill: '拨号', show: () => '点「连接」', read: t => t === '拨号' ? { who: 'me', do: 'dial' } : null, write: () => '拨号', seconds: () => 4 },
    { do: 'wait', always: true, label: '停顿', fill: '停顿 2 秒', show: l => `停顿 ${l.sec} 秒`, read: t => { const m = t.match(/^停顿\s*(\d+(?:\.\d+)?)/); return m && { do: 'wait', sec: +m[1] } }, write: l => `停顿 ${l.sec} 秒`, seconds: l => l.sec },
    { do: 'zoom', always: true, label: '特写', fill: '特写 屏幕时间 2.5 倍 2 秒', show: l => '特写 ' + close(l), read: t => { const m = t.match(/^特写\s*(屏幕时间|右上角时间|时间|最后一条记录|最后一句话)[\s，,]*(?:(\d+(?:\.\d+)?)\s*倍)?[\s，,]*(?:(\d+(?:\.\d+)?)\s*秒)?$/), l = m && { do: 'zoom', on: { 最后一条记录: 'log', 最后一句话: 'said' }[m[1]] ?? 'clock', z: +(m[2] ?? 2.5), sec: +(m[3] ?? 2) }; return l && l.z > 1 && l.z <= 3 && l.sec >= 1 ? l : null }, write: l => '特写 ' + close(l), seconds: l => l.sec },
    { do: 'sfx', always: true, label: '音效', fill: '音效 ', show: l => effectOf(l.fx)?.name ?? l.fx, read: t => { const text = t.match(/^音效\s*[：:]?\s*(\S.*)$/)?.[1], fx = text && effects.find(e => text.startsWith(e.name)), rest = fx && text.slice(fx.name.length).replace(/^\s*(音量)?\s*/, ''), vol = rest === '' ? usual(fx.id) : LEVELS.find(v => v[1] === rest)?.[0] ?? (/^\d{1,3}%$/.test(rest) ? parseInt(rest) / 100 : 0); return fx && vol > 0 && vol <= 1 ? { do: 'sfx', fx: fx.id, vol } : null }, write: l => `音效 ${effectOf(l.fx)?.name ?? l.fx}${l.vol === usual(l.fx) ? '' : ' ' + levelOf(l.vol)}`, seconds: () => 0 },
  ]
  // 系统自己会的事（解锁、通知）写在 system.does，应用会的写在应用的 does
  const can = a => a.always || system.does?.includes(a.do) || (does(a.do).length > 0 && (a.need !== 'group' || (groups.length > 0 && does('group').length > 0)))
  const actions = all.filter(can), free = { do: 'free', label: '动作', write: l => l.text, seconds: () => 1.5 }
  const kind = l => all.find(a => a.do === l.do && Boolean(a.group) === (l.do === 'say' && isGroup(l.to))) ?? free
  /** 演不了：没有这个动作，或者用的应用这个项目里没有。播放时停一下就过去 */
  const missing = l => l.do === 'free' || !can(kind(l)) || (['open', 'close'].includes(l.do) && !['chat', 'group'].includes(l.app) && !ids.includes(l.app))
  const seconds = l => missing(l) ? free.seconds() : kind(l).seconds(l)
  const act = l => kind(l).show?.(l) || kind(l).lead?.(l) || ''
  return {
    actions, kind, act, name, appName, people, others, groups, system, apps: ids, chatApps,
    /** 选用的应用里有没有群聊、命令行 */
    chatGroups: does('group').length > 0,
    prints: does('out').length > 0,
    read(text, lines = []) { for (const a of actions) { const line = a.read(text.trim(), lines); if (line) return line } return { do: 'free', text: text.trim() } },
    write: l => kind(l).write(l),
    missing,
    short: l => (l.text ?? act(l)).split('\n')[0],
    seconds,
    total: scene => scene.lines.reduce((sum, l) => sum + seconds(l), 0),
  }
}
