import { clean, world } from '../world.js';
// Standalone period pages. Address entry and search never contact external sites.
import { titleBar } from './console.js';
import { escape } from './show.js';
const img = (file, size = 16) =>
  '<img width="' +
  size +
  '" height="' +
  size +
  '" src="' +
  new URL('../../assets/xp/' + file + '.png', import.meta.url).href +
  '">';
// 编的网站，名字和网址都对不上真实的站。没写网址的归在首页下面
const directory = [
  ['名站', '新闻网 xinwenoo 门户网 menhuoo 百科网 baikeoo'],
  ['社区', '论坛网 luntanoo 交友网 jiaoyouoo OO空间 ookongjian'],
  ['影视', '电影网 dianyingoo 视频网 shipinoo'],
  ['音乐', '音乐网 yinyueoo 歌词网 gecioo'],
  ['游戏', '游戏网 wanyouxioo 棋牌网 qipaioo OO游戏 ooyouxi08'],
  ['购物', '购物网 gouwuoo 二手网 ershouoo'],
  ['新闻', '早报网 zaobaooo 晚报网 wanbaooo'],
  ['体育', '体育网 tiyuoo 足球网 zuqiuoo'],
  ['小说', '小说网 xiaoshuooo 故事网 gushioo'],
  ['电脑', '电脑网 diannaowangoo 软件网 ruanjianoo'],
  ['生活', '天气预报 - 列车时刻表 - 在线翻译 - 万年历 - 手机归属地 - 邮编查询 -'],
  ['邮箱', '邮箱网 youxiangoo OO邮箱 oomail08'],
  ['财经', '股票网 gupiaooo 理财网 licaioo'],
  ['教育', '考试网 kaoshioo 词典网 cidianoo'],
].map(([tag, text]) => [tag, [...text.matchAll(/(\S+) (\S+)/g)].map(([, name, host]) => ({ tag, name, host }))]);
const home = 'www.gao123oo.com',
  searchHome = 'www.baidoo8.com';
const sites = directory
  .flatMap(([, group]) => group)
  .map(({ tag, name, host }, i) => ({ tag, name, url: host === '-' ? `${home}/list/${i + 1}.htm` : `www.${host}.com` }));
const names = (tag) => sites.filter((s) => s.tag === tag).map((s) => s.name);
const href = (label, url) => '<a href="#" data-page="' + escape(url) + '">' + escape(label) + '</a>';
const link = (name) => href(name, sites.find((s) => s.name === name)?.url || 'category/' + name);
const address = (url) => /^[A-Z]:\\/.test(url) ? url : 'http://' + (/^(category|thread)\//.test(url) ? home + '/' : '') + url;
const posters = ['热心网友', '新手上路', '潜水员', '过路人', '楼主'];
// 摆渡的标志：一只小船
const ferry =
  '<svg viewBox="0 0 40 34" aria-hidden="true"><path fill="#e23a1e" d="M20 2 33 20H20z"/><path fill="#ff8d5c" d="M18 6v14H8z"/><path fill="#1737d6" d="M3 22h34l-6 9H9z"/><path fill="none" stroke="#6fa5ff" stroke-width="2" stroke-linecap="round" d="M2 32.500q4-3 8 0t8 0 8 0 8 0 4-1"/></svg>';
const search = (q = '', kind = '网页') =>
  `<form class="ie-search"><div>${['网页', 'MP3', '图片', '帖吧', '知到', '新闻', '视频'].map((k) => '<button type="button" data-kind="' + k + '" class="' + (kind === k ? 'sel' : '') + '">' + k + '</button>').join('')}</div><label><strong>摆${ferry}渡</strong><input aria-label="摆渡搜索" autocomplete="off" value="${escape(q)}"><button>摆渡一下</button></label></form>`;
// 页面上的日期跟着这一场的时间走
const ago = (minutes) => new Date(Date.parse(world.clock.slice(0, 16) + 'Z') - minutes * 6e4);
const day = (options, locale = 'zh-CN') =>
  new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(ago(0));
const today = () => day({ year: 'numeric', month: 'long', day: 'numeric' });
function lunar() {
  const [, month, n] = day({ month: 'long', day: 'numeric' }, 'zh-CN-u-ca-chinese').match(/^(.+?)(\d+)/);
  const digits = '一二三四五六七八九十';
  const name =
    n > 29
      ? '三十'
      : n > 20
        ? '廿' + digits[n - 21]
        : n > 19
          ? '二十'
          : n > 10
            ? '十' + digits[n - 11]
            : '初' + digits[n - 1];
  return '农历' + month + name;
}
function portal() {
  return `<div class="gao-head"><b>gao<em>123</em><small>网址之家</small></b><div>${today()}　${day({ weekday: 'long' })}　${lunar()}<br>北京　☀ 晴　5℃～14℃　${link('天气预报')}</div><div>${href('设为首页', 'sethome')} ｜ ${href('加入收藏', 'favorite')}<br>${link('邮箱网')}　${link('OO邮箱')}</div></div>
 ${search()}<div class="gao-tips">热门搜索：　${['天气预报', '列车时刻表', '周杰伦', 'OO2008', '芊芊静听', '交友网'].map((q) => href(q, searchHome + '/s?wd=' + q)).join('　')}</div>
 <div class="gao-cols"><aside><h4>实用查询</h4>${names('生活').map(link).join('')}<h4>网址分类</h4>${directory
   .slice(1)
   .map(([tag]) => link(tag))
   .join('')}</aside>
 <div><section class="gao-famous">${sites.filter((s) => s.tag !== '生活').slice(0, 24).map((s) => link(s.name)).join('')}</section>
 <section class="gao-groups">${directory
   .slice(1)
   .map(([tag]) => '<div>' + link(tag) + names(tag).map(link).join('') + '</div>')
   .join('')}</section></div></div>
 <center>关于 gao123　｜　网址之家　｜　©${world.clock.slice(0, 4)} Baidoo</center>`;
}
const tabs = ['文件(F)', '编辑(E)', '查看(V)', '收藏(A)', '工具(T)', '帮助(H)'];
const menus = [
  ['打开主页', '关闭'],
  ['全选', '查找'],
  ['刷新', '历史记录'],
  ['添加到收藏夹', '整理收藏夹'],
  ['Internet 选项'],
  ['关于 Internet Explorer'],
];
/** full(开不开) 按 F11 时叫一次 */
export function mountIE(el, launch, connected, full) {
  const tool = (body) =>
    '<svg viewBox="0 0 24 24" width="23" height="23" aria-hidden="true" style="filter:drop-shadow(0 1px 1px #0003)">' +
    body +
    '</svg>';
  const paper =
    '<path fill="#fff" stroke="#768896" d="M5 1h9l5 5v16H5z"/><path fill="#adc9f7" stroke="#768896" d="M14 1v6h5z"/>';
  const buttons = [
    ['back', '后退', img('back', 23)],
    ['forward', '前进', img('forward', 23)],
    ['stop', '停止', tool(paper + '<path stroke="#de301e" stroke-width="3" d="M8 10l8 9m0-9-8 9"/>')],
    [
      'reload',
      '刷新',
      tool(
        paper +
          '<path stroke="#37934a" stroke-width="2" fill="none" d="M17 12a5 5 0 0 0-10 1m0 2a5 5 0 0 0 10-1"/><path fill="#37934a" d="M18 7v6h-6zM6 20v-6h6z"/>',
      ),
    ],
    [
      'home',
      '主页',
      tool(
        '<path stroke="#8b6d46" fill="#ffe8ab" d="M4 10l8-7 8 7v11H4z"/><path fill="#b7471b" d="M1 11L12 1l5 5V3h3v6l3 2-2 2-9-8-9 8z"/><path fill="#549ada" stroke="#866f52" d="M9 21v-8h6v8"/>',
      ),
    ],
    ['find', '搜索', img('299(32x32)', 22)],
    ['favorites', '收藏夹', '<b style="color:#ffbf17">★</b>'],
    [
      'history',
      '历史记录',
      tool(
        '<circle cx="12" cy="12" r="9" fill="white" stroke="#429c4c" stroke-width="3"/><path stroke="#364978" stroke-width="1.5" fill="none" d="M12 5v7l-5 3"/><path fill="#318f38" d="M0 5l9 4-7 5z"/>',
      ),
    ],
  ];
  el.innerHTML =
    titleBar(img('ie'), 'gao123 网址之家 - Microsoft Internet Explorer') +
    `<div class="ie-menu">${tabs.map((n, i) => '<button data-menu="' + i + '">' + n + '</button>').join('')}<span>${img('windows', 19)}</span></div>
 <div class="ie-tools">${buttons.map(([key, name, icon], i) => '<button title="' + name + '" data-ie="' + key + '">' + icon + ([0, 5, 6].includes(i) ? name : '') + '</button>').join('')}</div>
 <form class="ie-address"><label>地址(D)</label><div>${img('ie', 14)}<input aria-label="地址" spellcheck="false" autocomplete="off"><button type="button" data-ie="history">▼</button></div><button>${img('290', 15)}转到</button></form>
 <div class="ie-fly" hidden></div><div class="ie-body"><aside hidden></aside><article></article></div><footer>${img('ie-paper', 14)}<span>完成</span><i></i>${img('earth', 14)}Internet</footer>`;
  const $ = (s) => el.querySelector(s),
    view = $('article'),
    field = $('.ie-address input'),
    status = $('footer span'),
    side = $('.ie-body aside'),
    fly = $('.ie-fly');
  let stack = [],
    pos = -1,
    homepage,
    bookmarks,
    timer;
  const local = new Map(); // 从硬盘上打开的网页：路径 -> { title, html }
  const page = (url) => local.get(url) ?? world.pages[url] ?? world.pages[url + '/'];
  function nameFor(url) {
    if (page(url)) return page(url).title;
    return url === home
      ? 'gao123 网址之家'
      : url.startsWith(searchHome + '/s?')
        ? '摆渡搜索'
        : url.startsWith('category/')
          ? url.slice(9)
          : sites.find((s) => s.url === url)?.name || url;
  }
  function render() {
    clearTimeout(timer);
    const url = stack[pos],
      site = sites.find((s) => s.url === url),
      name = nameFor(url);
    field.value = address(url);
    status.textContent = '完成';
    $('[data-ie=back]').disabled = pos <= 0;
    $('[data-ie=forward]').disabled = pos >= stack.length - 1;
    $('.xp-win-title-left span').textContent =
      (connected() || local.has(url) ? name : '无法显示网页') + ' - Microsoft Internet Explorer';
    let html = '';
    view.classList.toggle('local', local.has(url));
    if (!connected() && !local.has(url))
      html =
        '<div class="ie-error"><h2>无法显示网页</h2><p>您要访问的网页当前不可用。请检查网络连接，然后单击刷新按钮。</p><hr>' +
        href('连接到 Internet', 'dial') +
        '　' +
        href('刷新', 'retry') +
        '<p>找不到服务器或 DNS 错误<br>Internet Explorer</p></div>';
    else if (page(url)) html = page(url).html;
    else if (url === home) html = portal();
    else if (url === searchHome)
      html =
        '<div class="ie-baidoo"><strong>摆' + ferry + '渡</strong>' +
        search() +
        '<p>' +
        ['论坛网', '百科网', '音乐网', '新闻网'].map(link).join('　') +
        '</p><br>©' +
        world.clock.slice(0, 4) +
        ' Baidoo</div>';
    else if (url.startsWith(searchHome + '/s?')) {
      const params = new URLSearchParams(url.split('?')[1]),
        q = params.get('wd') || '',
        kind = params.get('type') || '网页';
      const results = sites.filter((s) =>
        [s.name, s.tag, s.url].some((v) => v.toLowerCase().includes(q.toLowerCase())),
      );
      const hits = [...el.parentNode.querySelectorAll('.player li')].filter(
        (li) => li.querySelector('span').textContent.includes(q) && q,
      );
      html =
        search(q, kind) +
        '<div class="ie-results"><h4>摆渡搜索　' +
        escape(kind) +
        '　“' +
        escape(q) +
        '”　找到相关结果 ' +
        (results.length + hits.length) +
        ' 个</h4>' +
        hits
          .map(
            (li) =>
              '<p>' +
              href(li.querySelector('span').textContent, 'song/' + li.dataset.index) +
              '<br>使用芊芊静听播放</p>',
          )
          .join('') +
        results
          .map(
            (s) =>
              '<p>' +
              link(s.name) +
              '<br>' +
              s.tag +
              '　' +
              escape(s.name) +
              '　网址之家收录站点<br><em>' +
              s.url +
              '</em></p>',
          )
          .join('') +
        (!hits.length && !results.length ? '没有匹配的本地网页。试试「新闻」或「音乐」。' : '') +
        '</div>';
    } else if (site || url.startsWith('category/')) {
      const tag = site?.tag || name;
      const group = names(tag);
      if (tag === '音乐' || name === '音乐') {
        const songs = Array.from(el.parentNode.querySelectorAll('.player li'));
        html =
          search('', 'MP3') +
          '<div class="ie-music"><h2>摆渡 MP3　音乐掌门人</h2><h4>华语金曲 ｜ 日韩流行 ｜ 新歌速递</h4><div>' +
          songs.map((li) => href(li.querySelector('span').textContent, 'song/' + li.dataset.index)).join('') +
          '</div><p>' +
          href('用芊芊静听播放', 'player') +
          '　' +
          href('返回网址之家', home) +
          '</p></div>';
      } else if (tag === '社区' || name === '社区') {
        html =
          search('', '帖吧') +
          '<div class="ie-forum"><h2>' +
          escape(name) +
          '　热门讨论</h2><h4>主题　　　　　　　　　　　　　　　　作者　　　　　最后回复</h4>' +
          [
            '大家都是用什么播放器听歌的？',
            '求一张桌面壁纸，蓝天白云绿草地的',
            '周杰伦新专辑里你最喜欢哪首歌？',
            '高手进！电脑开机越来越慢怎么办',
            '有谁还在线，来聊五毛钱的',
          ]
            .map(
              (topic, i) =>
                '<div>' +
                href(topic, 'thread/' + i) +
                '<span>' +
                posters[i] +
                '　　　' +
                ago(3 + i * 4)
                  .toISOString()
                  .slice(11, 16) +
                '</span></div>',
            )
            .join('') +
          '<p>' +
          href('打开 OO', 'oo') +
          '</p></div>';
      } else
        html =
          '<div class="ie-site"><h1>' +
          escape(name) +
          '</h1><p>' +
          ['新闻', '体育', '财经', '影视', '音乐', '社区', '游戏', '生活'].map(link).join('　') +
          '</p>' +
          search() +
          '<h4>' +
          escape(tag) +
          '频道　｜　热门站点</h4><div>' +
          group.map(link).join('　') +
          '</div>' +
          (tag === '音乐'
            ? '<p>' + href('打开芊芊静听 · 本地音乐', 'player') + '</p>'
            : tag === '社区' || name.startsWith('OO')
              ? '<p>' + href('启动 OO2008', 'oo') + '</p>'
              : '') +
          '<h4>今日关注　' +
          today() +
          '</h4><p>全国大部分地区天气晴好　　周末出行请留意交通信息</p><p>' +
          href('返回 gao123 网址之家', home) +
          '</p></div>';
    } else if (url.startsWith('thread/')) {
      const i = Number(url.slice(7));
      html =
        '<div class="ie-forum"><h2>网友留言</h2><h4>1 楼　' +
        posters[(i + 1) % posters.length] +
        '　' +
        world.clock.slice(0, 16).replace('T', ' ') +
        '</h4><p>' +
        ([
          '芊芊静听，开着歌词秀边上网边听歌。',
          '就是 XP 自带的那张 Bliss 吧！',
          '稻香，今天已经循环了一晚上。',
          '先杀毒，再清理一下开机启动项。',
          '在呢，OO 上说吧。',
        ][i] || '路过，顶一下。') +
        '</p>' +
        href('返回社区', 'category/社区') +
        '</div>';
    } else
      html =
        '<div class="ie-error"><h2>无法显示网页</h2><hr>此地址未收录在本地浏览器中。<p>' +
        href('返回首页', homepage) +
        '</p></div>';
    view.innerHTML = html;
    view.scrollTop = 0;
    fly.hidden = true;
    if (!side.hidden) sidebar(side.dataset.mode);
  }
  function go(url) {
    if (url === 'sethome') {
      homepage = stack[pos];
      status.textContent = '已设置为主页';
      return;
    }
    if (url === 'favorite') {
      if (!bookmarks.includes(stack[pos])) bookmarks.push(stack[pos]);
      sidebar('favorites');
      return;
    }
    if (url === 'dial') return launch('dialup');
    if (url === 'retry') return render();
    if (url === 'player' || url === 'oo') return launch(url === 'oo' ? 'ooPanel' : 'player');
    if (url.startsWith('song/')) {
      launch('player');
      const row = el.parentNode.querySelectorAll('.player li')[Number(url.slice(5))];
      row?.click();
      row?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      return;
    }
    if (url !== stack[pos]) {
      stack.splice(++pos);
      stack.push(url);
    }
    render();
  }
  function sidebar(mode) {
    side.dataset.mode = mode;
    side.hidden = false;
    side.innerHTML =
      '<button data-ie="hide">×</button><b>' +
      (mode === 'favorites' ? '收藏夹' : '历史记录') +
      '</b><hr>' +
      (mode === 'favorites' ? bookmarks : stack.slice().reverse())
        .map((u) => href(nameFor(u), u))
        .join('<br>');
  }
  function navigate() {
    let value = field.value
      .trim()
      .replace(/^https?:\/\//i, '')
      .replace(/\/$/, '');
    if (!value) return;
    if (page(value)) return go(value);
    if (value.startsWith(home + '/category/') || value.startsWith(home + '/thread/'))
      value = value.slice(home.length + 1);
    if (!value.includes('.') && !value.startsWith('category/') && !value.startsWith('thread/'))
      value = searchHome + '/s?wd=' + encodeURIComponent(value);
    const found = [home, ...sites.map((s) => s.url)].find(
      (u) => u === value.toLowerCase() || u === 'www.' + value.toLowerCase(),
    );
    go(found || value);
  }
  el.onsubmit = (e) => {
    e.preventDefault();
    if (e.target.matches('.ie-address')) return navigate();
    const q = e.target.querySelector('input').value.trim();
    if (q)
      go(
        searchHome +
          '/s?wd=' +
          encodeURIComponent(q) +
          '&type=' +
          encodeURIComponent(e.target.querySelector('.sel').textContent),
      );
  };
  field.onclick = () => field.select();
  el.onmouseover = (e) => {
    const link = e.target.closest('[data-page]');
    if (link) status.textContent = address(link.dataset.page);
  };
  el.onmouseout = (e) => {
    if (e.target.closest('[data-page]')) status.textContent = '完成';
  };
  el.onclick = (e) => {
    const b = e.target.closest('button,a');
    fly.hidden = true;
    if (!b) return;
    if (b.dataset.page) {
      e.preventDefault();
      return go(b.dataset.page);
    }
    if (b.dataset.kind) {
      const f = b.closest('form');
      f.querySelector('.sel').classList.remove('sel');
      b.classList.add('sel');
      f.querySelector('input').focus();
      return;
    }
    if (b.dataset.menu) {
      fly.innerHTML = menus[b.dataset.menu]
        .map((n) => '<button data-command="' + n + '">' + n + '</button>')
        .join('');
      fly.style.left = b.offsetLeft + 'px';
      fly.hidden = false;
      return;
    }
    const cmd = b.dataset.command || b.dataset.ie;
    switch (cmd) {
      case 'back':
        if (pos > 0) {
          pos--;
          render();
        }
        break;
      case 'forward':
        if (pos < stack.length - 1) {
          pos++;
          render();
        }
        break;
      case 'stop':
        clearTimeout(timer);
        status.textContent = '已停止';
        break;
      case '刷新':
      case 'reload':
        render();
        status.textContent = '正在打开网页…';
        timer = setTimeout(() => (status.textContent = '完成'), 320);
        break;
      case 'home':
      case '打开主页':
        go(homepage);
        break;
      case 'find':
      case '查找':
        if (!view.querySelector('input')) go(searchHome);
        view.querySelector('input')?.focus();
        break;
      case 'favorites':
      case '整理收藏夹':
      case 'history':
      case '历史记录':
        sidebar(['favorites', '整理收藏夹'].includes(cmd) ? 'favorites' : 'history');
        break;
      case 'hide':
        side.hidden = true;
        break;
      case '添加到收藏夹':
        go('favorite');
        break;
      case '全选':
        field.select();
        break;
      case '关闭':
        $('.xp-ctrl.close').click();
        break;
      case 'Internet 选项':
        fly.innerHTML = '<button data-page="sethome">使用当前页作为主页</button>';
        fly.hidden = false;
        break;
      case '关于 Internet Explorer':
        fly.textContent = 'Microsoft Internet Explorer 6.0 · Windows XP';
        fly.hidden = false;
        break;
    }
  };
  el.onkeydown = (e) => {
    if (e.key === 'Escape') fly.hidden = true;
    if (e.key === 'F11') {
      e.preventDefault();
      full();
    }
    if (e.key === 'F5') {
      e.preventDefault();
      render();
    }
    if (e.altKey && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      $(e.key === 'ArrowLeft' ? '[data-ie=back]' : '[data-ie=forward]').click();
    }
  };
  /** 打开硬盘上的网页，不联网也行 */
  function file(path, html) {
    const box = document.createElement('template');
    box.innerHTML = html;
    const title = box.content.querySelector('title');
    title?.remove();
    local.set(path, { title: title?.textContent.trim() || path.split('\\').at(-1), html: clean(box.innerHTML) });
    go(path);
  }
  /** 关掉窗口：历史清空，下次从主页开始 */
  function reset() {
    side.hidden = true;
    stack = [];
    pos = -1;
    go(homepage);
  }
  /** 回到一场的开头：主页和收藏夹也还原 */
  function fresh() {
    local.clear();
    homepage = home;
    bookmarks = [home, searchHome, 'www.ookongjian.com'];
    side.replaceChildren();
    delete side.dataset.mode;
    reset();
  }
  fresh();
  return { reset, fresh, render, file };
}
