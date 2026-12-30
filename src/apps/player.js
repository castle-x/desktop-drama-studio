import { hooks, hits, localSource } from './hooks.js';
import { installSkin } from './playerDark.js';
import { context, desktopMix, monitorMix } from '../audio.js';
import { classic, led, filters } from './classic.js';
const time = (s) => [Math.floor(s / 60), Math.floor(s % 60)].map((n) => String(n).padStart(2, '0')).join(':');
export function mountPlayer(el, launch, awake) {
  el.innerHTML = classic();
  const skin = installSkin(el);
  const $ = (s) => el.querySelector(s),
    audio = new Audio(),
    canvas = $('canvas'),
    ctx = canvas.getContext('2d');
  const tracks = [...hits];
  let request = 0,
    pending = false,
    autoPlay = false;
  const lyrics = new Map(),
    modes = ['列表循环', '单曲循环', '随机播放'];
  let current = 0,
    selected = 0,
    mode = 0,
    ac,
    analyser,
    bins,
    frame;
  let output = desktopMix;
  audio.volume = 0.5;
  $('[data-key=eq_enabled]').classList.add('lit');
  let enabled = true,
    preset = 0;
  const bands = [...el.querySelectorAll('.band')];
  const apply = () => bands.forEach((b) => b.oninput?.());
  const profiles = [
    ['标准', Array(10).fill(0)],
    ['流行', [-2, 0, 2, 4, 5, 4, 2, 0, -1, -2]],
    ['摇滚', [5, 4, 1, -2, -3, -2, 1, 3, 4, 5]],
  ];
  function setProfile(index) {
    preset = index;
    const [name, gains] = profiles[index];
    $('[data-key=eq_profile]').title = '预设：' + name;
    el.querySelectorAll('.filter').forEach((b, i) => (b.value = gains[i]));
    apply();
  }
  const pauseMusic = () => {
    autoPlay = false;
    if (!audio.paused) audio.pause();
  };
  function connect() {
    if (ac) return;
    ac = context;
    let node = ac.createMediaElementSource(audio);
    const bind = (slider, param, convert) => {
      slider.oninput = () => param.setTargetAtTime(convert(+slider.value), ac.currentTime, 0.02);
      slider.oninput();
    };
    const pre = ac.createGain();
    bind($('.preamp'), pre.gain, (v) => (enabled ? 10 ** (v / 20) : 1));
    node = node.connect(pre);
    el.querySelectorAll('.filter').forEach((slider, i) => {
      const band = ac.createBiquadFilter();
      band.type = 'peaking';
      band.frequency.value = filters[i];
      bind(slider, band.gain, (v) => (enabled ? v : 0));
      node = node.connect(band);
    });
    const pan = ac.createStereoPanner(),
      delay = ac.createDelay(),
      wet = ac.createGain();
    delay.delayTime.value = 0.023;
    bind($('.balance'), pan.pan, (v) => v / 100);
    bind($('.surround'), wet.gain, (v) => v / 320);
    node.connect(delay).connect(wet).connect(pan);
    node = node.connect(pan);
    analyser = ac.createAnalyser();
    analyser.fftSize = 1024;
    bins = new Uint8Array(analyser.frequencyBinCount);
    node.connect(analyser).connect(output);
  }
  function draw() {
    ctx.clearRect(0, 0, 136, 48);
    if (audio.paused) return;
    analyser.getByteFrequencyData(bins);
    const dark = el.classList.contains('player-dark');
    for (let i = 0; i < 34; i++) {
      const n = Math.ceil(bins[Math.round(1.202 ** i)] / 11);
      for (let k = 0; k < n; k++) {
        ctx.fillStyle = dark
          ? k === n - 1
            ? '#cdffff'
            : '#00bbef'
          : k === n - 1
            ? 'white'
            : k > 16
              ? '#ff0080'
              : k > 9
                ? 'yellow'
                : '#0080ff';
        ctx.fillRect(i * 4, 47 - k * 2, 3, 1);
      }
    }
    frame = requestAnimationFrame(draw);
  }
  function update() {
    const song = tracks[current],
      t = audio.currentTime;
    led($('output'), time(t));
    $('.seek').value = (1000 * t) / (audio.duration || 1);
    $('.song').title = $('.song').textContent = song?.name || '芊芊静听';
    $('.player-status').textContent = audio.paused ? (t ? '暂停' : '停止') : '正在播放';
    $('.stereo').textContent = song?.file ? '本地' : '立体声';
    skin.fill();
    const line = lyrics
      .get(song?.file?.name.replace(/\.[^.]+$/, '') || song?.name)
      ?.findLast((l) => l.at <= t + (song?.start || 0));
    $('.words div').textContent = line?.text || song?.name || '芊芊静听';
    const btn = $('[data-key=play]');
    btn.classList.toggle('pause', !audio.paused);
    btn.title = btn.ariaLabel = audio.paused ? '播放' : '暂停';
  }
  function list() {
    $('ol').replaceChildren(
      ...tracks.map((s, i) => {
        const li = document.createElement('li');
        li.className = (i === selected ? 'chosen ' : '') + (i === current ? 'playing' : '');
        li.dataset.index = i;
        const label = document.createElement('span');
        label.textContent = String(i + 1).padStart(2, '0') + '. ' + s.name;
        li.append(label, s.duration ? time(s.duration) : s.url ? '' : '待导入');
        li.title = s.url ? s.name : '双击或拖入 MP3 · ' + s.name;
        li.classList.toggle('missing', !s.url);
        return li;
      }),
    );
    $('footer small').textContent = tracks.length + ' 首';
  }
  function play() {
    if (!tracks[current]?.url) return library.open(tracks[current]);
    if (pending) {
      autoPlay = true;
      return;
    }
    connect();
    ac.resume();
    audio.play().catch((err) => {
      if (err.name !== 'AbortError') $('.player-status').textContent = '无法播放此文件';
    });
  }
  async function load(i, start = true) {
    if (tracks[i] && !tracks[i].url) return library.open(tracks[i]);
    const id = ++request;
    pending = false;
    audio.pause();
    if (i < 0 || !tracks.length) {
      audio.removeAttribute('src');
      audio.load();
      current = selected = -1;
      update();
      list();
      return;
    }
    selected = current = (i + tracks.length) % tracks.length;
    localStorage.setItem('player-track', tracks[current].name);
    audio.loop = !!tracks[current].loop;
    pending = true;
    autoPlay = start;
    audio.removeAttribute('src');
    audio.load();
    list();
    update();
    const row = $('li.playing');
    if (row && row.offsetTop + row.offsetHeight > $('ol').clientHeight) $('ol').scrollTop = row.offsetTop;
    else $('ol').scrollTop = 0;
    try {
      const url = await localSource(tracks[current]);
      if (id !== request) return;
      pending = false;
      audio.src = url;
      if (autoPlay) play();
    } catch {
      if (id !== request) return;
      pending = false;
      $('.player-status').textContent = '读取失败';
    }
  }
  function next(direction = 1) {
    const available = tracks.filter((t) => t.url);
    if (!available.length) return library.open();
    const i = available.indexOf(tracks[current]),
      n = available.length;
    const offset = mode === 2 && n > 1 ? 1 + Math.floor(Math.random() * (n - 1)) : direction;
    load(tracks.indexOf(available[(i + offset + n) % n]));
  }
  audio.onended = () => {
    if (tracks[current]?.clip) stop();
    else if (mode === 1) load(current);
    else next();
  };
  audio.onloadedmetadata = () => {
    if (!pending && tracks[current]?.url && isFinite(audio.duration))
      tracks[current].duration = audio.duration;
    list();
    update();
  };
  audio.ontimeupdate = update;
  audio.onplay = audio.onpause = () => {
    cancelAnimationFrame(frame);
    draw();
    update();
  };
  $('.seek').oninput = (e) => {
    if (audio.duration) audio.currentTime = (audio.duration * e.target.value) / 1000;
  };
  $('.vol').oninput = (e) => {
    audio.volume = e.target.value / 100;
    audio.muted = false;
    $('[data-key=mute]').classList.remove('lit');
  };
  const library = hooks({
    tracks,
    load,
    list,
    pause: pauseMusic,
    route(recordMusic) {
      output = recordMusic ? desktopMix : monitorMix;
      if (analyser) {
        analyser.disconnect();
        analyser.connect(output);
      }
    },
    launch,
    async lyrics(file, name) {
      const buf = await file.arrayBuffer();
      let text = new TextDecoder().decode(buf);
      if (text.includes('�')) text = new TextDecoder('gbk').decode(buf);
      lyrics.set(
        name,
        [...text.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]([^\r\n]*)/g)]
          .map((m) => ({ at: 60 * m[1] + Number(m[2]), text: m[3] }))
          .sort((a, b) => a.at - b.at),
      );
    },
  });
  $('input[type=file]').onchange = (e) => {
    library.importFiles([...e.target.files]);
    e.target.value = '';
  };
  const stop = () => {
    autoPlay = false;
    audio.pause();
    audio.currentTime = 0;
    update();
  };
  const actions = {
    mini: skin.mini,
    skin: skin.skin,
    play: () => (audio.paused ? play() : audio.pause()),
    stop,
    next,
    prev: () => next(-1),
    add: () => $('input[type=file]').click(),
    mute: () => {
      $('[data-key=mute]').classList.toggle('lit', (audio.muted = !audio.muted));
    },
    mode: () => {
      const b = $('[data-key=mode]');
      b.ariaLabel = b.title = modes[(mode = (mode + 1) % 3)];
    },
    eq_enabled: () => {
      enabled = !enabled;
      $('[data-key=eq_enabled]').classList.toggle('lit', enabled);
      apply();
    },
    eq_profile: () => setProfile((preset + 1) % profiles.length),
    eq_reset: () => {
      el.querySelectorAll('.equal input').forEach((i) => {
        i.value = 0;
        i.oninput?.();
      });
      setProfile(0);
    },
    sort: () => {
      const song = tracks[current];
      if (!song) return;
      tracks.sort((a, b) => a.name.localeCompare(b.name, 'zh'));
      selected = current = tracks.indexOf(song);
      list();
    },
    select: () => {
      selected = current;
      list();
      $('li.playing')?.scrollIntoView({ block: 'nearest' });
    },
    search: () => {
      const existing = el.querySelector('.list input');
      if (existing) {
        existing.remove();
        return;
      }
      const field = document.createElement('input');
      field.placeholder = '查找歌曲';
      $('.list').append(field);
      field.focus();
      field.oninput = () => {
        const i = tracks.findIndex((s) => s.name.toLowerCase().includes(field.value.toLowerCase()));
        if (i >= 0) {
          selected = i;
          list();
          $('li.chosen')?.scrollIntoView({ block: 'nearest' });
        }
      };
      field.onkeydown = (e) => {
        if (e.key === 'Enter') {
          load(selected);
          field.remove();
        } else if (e.key === 'Escape') field.remove();
      };
      field.onblur = () => field.remove();
    },
    remove: () => {
      if (!tracks.length) return;
      const old = tracks[selected];
      if (!old?.url) return;
      const playing = tracks[current];
      const wasPlaying = !audio.paused;
      library.remove(old);
      tracks.splice(selected, 1);
      if (old === playing)
        load(
          tracks.findIndex((t) => t.url),
          wasPlaying,
        );
      else {
        selected = current = Math.max(0, tracks.indexOf(playing));
        list();
      }
    },
  };
  for (const [k, s] of Object.entries({ list: '.list', lyrics: '.words', eq: '.equal' })) {
    const toggle = () => {
      $('[data-key=' + k + ']').classList.toggle('lit', !$(s).hidden);
    };
    actions[k] = () => {
      $(s).hidden = !$(s).hidden;
      toggle();
    };
    toggle();
  }
  el.addEventListener('click', (e) => {
    actions[e.target.dataset.key]?.();
    skin.fill();
    const li = e.target.closest('li');
    if (li) {
      selected = +li.dataset.index;
      el.querySelectorAll('li').forEach((row) => row.classList.toggle('chosen', row === li));
    }
  });
  $('ol').ondblclick = (e) => {
    if (e.target.closest('li')) load(selected);
  };
  return {
    stop,
    pause: pauseMusic,
    // 工作台场控用：选歌、是否录入、开录时从头放
    music: {
      list: () => tracks.map((t) => t.name),
      playing: () => (audio.paused ? '' : tracks[current]?.name),
      play(name) {
        const i = tracks.findIndex((t) => t.name === name);
        if (i < 0) return pauseMusic();
        launch();
        return load(i, true);
      },
      open: () => library.open(),
      get mix() {
        return library.mix();
      },
      get cue() {
        return library.auto();
      },
      set: library.set,
      /** 开录时把歌从头放 */
      start() {
        if (!awake() || !library.auto() || !tracks[current]?.url) return;
        audio.currentTime = 0;
        play();
      },
    },
  };
}
