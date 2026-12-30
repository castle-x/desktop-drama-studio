import { context } from '../audio.js';

// 自己的歌放进 assets/music/，文件名就是歌名（「歌手 - 歌名.mp3」）。仓库里不带任何歌曲。
const folder = new URL('../../assets/music/', import.meta.url).href;
const files = await fetch(folder + 'list.json').then((r) => (r.ok ? r.json() : []), () => []);
export const hits = files.map((file) => {
  const asset = folder + file.split('/').map(encodeURIComponent).join('/');
  return { name: file.replace(/^.*\//, '').replace(/\.[^.]+$/, ''), asset, url: asset, start: 0, slot: true };
});

// The preview server serves immutable whole files. Blob URLs support instant local seeking.
export async function localSource(track) {
  if (track.url !== track.asset || !track.asset) return track.url;
  const response = await fetch(track.asset);
  if (!response.ok) throw Error('无法读取歌曲');
  const blob = await response.blob();
  if (track.url === track.asset) track.url = URL.createObjectURL(blob);
  return track.url;
}

// Store source and committed clip locally. The recorder receives only desktopMix.
const db = new Promise((resolve) => {
  const req = indexedDB.open('millennium-music', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('songs', { keyPath: 'name' });
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => resolve(null);
}).catch(() => null);
async function store(action, value) {
  const conn = await db;
  if (!conn) throw Error('IndexedDB');
  return new Promise((resolve, reject) => {
    const tx = conn.transaction('songs', action === 'getAll' ? 'readonly' : 'readwrite');
    const s = tx.objectStore('songs');
    const req = action === 'getAll' ? s.getAll() : s[action](value);
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error);
  });
}

// Encode just the selected sample frames. Seeking and looping cannot leak past the out point.
function excerpt(buffer, start, end) {
  const rate = buffer.sampleRate,
    n = buffer.numberOfChannels,
    first = Math.round(start * rate);
  const count = Math.min(buffer.length, Math.round(end * rate)) - first;
  const data = new DataView(new ArrayBuffer(44 + count * n * 2));
  const tag = (i, text) => [...text].forEach((c, j) => data.setUint8(i + j, c.charCodeAt(0)));
  const u32 = (i, v) => data.setUint32(i, v, true),
    u16 = (i, v) => data.setUint16(i, v, true);
  tag(0, 'RIFF');
  u32(4, data.byteLength - 8);
  tag(8, 'WAVEfmt ');
  u32(16, 16);
  u16(20, 1);
  u16(22, n);
  u32(24, rate);
  u32(28, rate * n * 2);
  u16(32, n * 2);
  u16(34, 16);
  tag(36, 'data');
  u32(40, data.byteLength - 44);
  for (let ch = 0; ch < n; ch++) {
    const samples = buffer.getChannelData(ch);
    for (let i = 0; i < count; i++)
      data.setInt16(
        44 + 2 * (i * n + ch),
        Math.max(-32768, Math.min(32767, Math.round(samples[first + i] * 32768))),
        true,
      );
  }
  return new Blob([data], { type: 'audio/wav' });
}
const fmt = (t) =>
  String(Math.floor(t / 60)).padStart(2, '0') +
  ':' +
  ((Math.floor(t * 10) % 600) / 10).toFixed(1).padStart(4, '0');

export function hooks({ tracks, load, list, pause, launch, lyrics, route }) {
  const modal = document.createElement('dialog');
  modal.id = 'hook-editor';
  modal.dataset.part = '歌单选段窗口';
  modal.setAttribute('aria-label', '歌单选段');
  modal.innerHTML = `
    <header><strong>歌单选段</strong><button id="hc" aria-label="关闭选段">×</button></header>
    <div class="hook-grid"><nav aria-label="歌单"></nav>
    <section><h3></h3>
    <button class="import">拖入 MP3 或点击选择文件</button>
    <input hidden type="file" multiple accept="audio/*,.mp3,.lrc">
    <p role="status"></p>
    <div class="cut" hidden>
      <div class="waveform"><canvas width="1080" height="208"></canvas><div class="region"><i></i><i></i></div><b></b></div>
      <div class="hook-ruler"><span>00:00.0</span><span>拖动两端选取片段，拖动中间平移</span><span></span></div>
      <div class="bounds"><label>起点 <input type="number" id="hook-in" min="0" step="0.1"> 秒</label><label>终点 <input type="number" id="hook-out" min="0" step="0.1"> 秒</label><output></output></div>
      <div class="listen"><button id="hear">试听选段</button><button id="whole">全曲</button><label><input type="checkbox"> 循环</label></div>
      <footer><button id="commit">保存选段</button><button id="audition">保存并播放</button></footer>
    </div></section></div>`;
  document.body.append(modal);
  const $ = (s) => modal.querySelector(s),
    picker = $('input[type=file]'),
    loop = $('.listen input'),
    wave = $('.waveform'),
    region = $('.region'),
    a = $('#hook-in'),
    b = $('#hook-out'),
    status = $('p');
  // 录不录音乐、开录时从不从头放：开关在工作台的场控里
  let mix = localStorage.getItem('player-mix') !== 'off',
    cue = localStorage.getItem('player-cue') === 'on';
  route(mix);
  let song,
    buffer,
    source,
    head,
    version = 0,
    start = 0,
    end = 0,
    target;
  function install(data) {
    let entry = tracks.find((t) => t.name === data.name);
    if (!entry) {
      entry = {};
      tracks.push(entry);
    }
    if (entry.url?.startsWith('blob:')) URL.revokeObjectURL(entry.url);
    const media = data.clip || data.file;
    Object.assign(entry, data, {
      url: media ? URL.createObjectURL(media) : entry.asset,
      duration: data.end - data.start,
    });
    return entry;
  }
  const ready = store('getAll')
    .then((rows) => {
      for (const row of rows) install(row);
    })
    .catch(() => {})
    .then(() => {
      const last = tracks.findIndex((t) => t.name === localStorage.getItem('player-track'));
      load(Math.max(0, last), false);
    });
  function stop() {
    if (source) {
      source.onended = null;
      source.stop();
      source = null;
    }
    cancelAnimationFrame(head);
    $('b').hidden = true;
    $('#hear').textContent = '试听选段';
  }
  function range(x, y) {
    stop();
    const max = buffer.duration,
      min = Math.min(0.1, max);
    start = Math.max(0, Math.min(max - min, x));
    end = Math.min(max, Math.max(start + min, y));
    a.value = +start.toFixed(3);
    b.value = +end.toFixed(3);
    region.style.left = (start / max) * 100 + '%';
    region.style.width = ((end - start) / max) * 100 + '%';
    $('output').textContent = (end - start).toFixed(2) + ' 秒';
  }
  function plot() {
    const canvas = $('canvas'),
      g = canvas.getContext('2d'),
      pcm = buffer.getChannelData(0);
    g.clearRect(0, 0, 1080, 208);
    // A peak envelope plus RMS keeps dense masters readable at song scale.
    for (let x = 0; x < 540; x++) {
      const from = Math.floor((x * pcm.length) / 540),
        to = Math.floor(((x + 1) * pcm.length) / 540);
      let peak = 0,
        energy = 0;
      for (let i = from; i < to; i++) {
        peak = Math.max(peak, Math.abs(pcm[i]));
        energy += pcm[i] * pcm[i];
      }
      const h = Math.max(2, Math.min(100, 100 * peak));
      const body = Math.min(h, Math.max(1, 220 * Math.sqrt(energy / Math.max(1, to - from))));
      g.fillStyle = getComputedStyle(canvas).borderColor;
      g.fillRect(x * 2, 104 - h, 1.6, 2 * h);
      g.fillStyle = getComputedStyle(canvas).color;
      g.fillRect(x * 2, 104 - body, 1.6, 2 * body);
    }
    $('.hook-ruler span:last-child').textContent = fmt(buffer.duration);
    a.max = b.max = buffer.duration;
  }
  function nav() {
    const top = $('nav').scrollTop;
    $('nav').replaceChildren(
      ...tracks.map((t, i) => {
        const btn = document.createElement('button');
        const text = document.createElement('span');
        text.textContent = t.name;
        btn.append(text);
        btn.title = t.name;
        btn.classList.toggle('ready', !!t.url);
        btn.setAttribute('aria-pressed', String(song === t));
        btn.onclick = () => {
          if (song !== t) select(t);
        };
        btn.ondblclick = () => {
          if (!t.url) choose(t);
        };
        btn.ondragover = (e) => {
          e.preventDefault();
          btn.classList.add('over');
        };
        btn.ondragleave = () => btn.classList.remove('over');
        btn.ondrop = (e) => {
          e.preventDefault();
          e.stopPropagation();
          btn.classList.remove('over');
          importFiles([...e.dataTransfer.files], t);
        };
        return btn;
      }),
    );
    $('nav').scrollTop = top;
    $('nav button[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  async function select(t, decoded) {
    const id = ++version;
    stop();
    song = t;
    buffer = null;
    nav();
    $('h3').textContent = t?.name || '还没有歌曲';
    $('.cut').hidden = true;
    $('.import').textContent = t?.url
      ? '更换音频'
      : '拖入 MP3 或点击选择文件';
    status.textContent = t?.url ? '读取波形…' : '拖入自己的音频，也可以把文件放进 assets/music/ 再刷新。';
    if (!t?.url) return;
    try {
      const original = t.file || (await fetch(t.asset));
      if (original.ok === false) throw Error('无法读取歌曲');
      if (id !== version) return;
      const result = decoded || (await context.decodeAudioData(await original.arrayBuffer()));
      if (version !== id) return;
      buffer = result;
      plot();
      range(t.start, t.clip ? t.end : buffer.duration);
      loop.checked = !!t.loop;
      status.textContent = '试听不会录入视频。保存后在芊芊静听播放，选段播完即停。';
      $('.cut').hidden = false;
    } catch {
      if (version === id) status.textContent = '音频无法解码，请更换文件。';
    }
  }
  function show() {
    if (!modal.open) {
      pause();
      modal.showModal();
    }
  }
  async function open(t) {
    show();
    await ready;
    if (modal.open)
      select(
        t ||
          tracks.find((x) => x.name === localStorage.getItem('player-track')) ||
          song ||
          tracks.find((x) => x.file) ||
          hits[0],
      );
  }
  function choose(t) {
    target = t;
    picker.click();
  }
  picker.onchange = () => {
    importFiles([...picker.files], target);
    picker.value = '';
  };
  $('.import').onclick = () => choose(song);
  $('#hc').onclick = () => modal.close();
  modal.onclose = () => {
    stop();
    buffer = null;
    version++;
  };
  async function persist(t) {
    const { name, file, clip, start, end, loop } = t;
    try {
      await store('put', { name, file, clip, start, end, loop });
      return true;
    } catch {
      return false;
    }
  }
  let importing = false;
  async function importFiles(files, explicit) {
    if (!files.length || importing) return;
    importing = true;
    show();
    stop();
    version++;
    $('.hook-grid').inert = true;
    $('.cut').hidden = true;
    await ready;
    let first,
      decoded,
      fail = 0,
      stored = true;
    const audios = files.filter((f) => !/\.lrc$/i.test(f.name));
    try {
      for (const incoming of files) {
        let file = incoming;
        const name = file.name.replace(/\.[^.]+$/, '');
        if (/\.lrc$/i.test(file.name)) {
          await lyrics(file, name);
          continue;
        }
        status.textContent = '读取 ' + file.name;
        try {
          const bytes = await file.arrayBuffer();
          file = new File([bytes], file.name, { type: file.type });
          const buf = await context.decodeAudioData(bytes);
          if (!buf.duration) throw Error();
          const match = hits.find((t) => name === t.name || name.endsWith(t.name.split(' - ')[1]));
          const slot = (audios.length === 1 && explicit) || match;
          let label = slot?.name || name,
            copy = 2;
          while (tracks.some((t) => t.name === label && t.file && !(t === explicit && audios.length === 1)))
            label = (slot?.name || name) + ' (' + copy++ + ')';
          const entry = install({ name: label, file, start: 0, end: buf.duration, clip: null, loop: false });
          if (!first) {
            first = entry;
            decoded = buf;
          }
          if (!(await persist(entry))) stored = false;
        } catch {
          fail++;
        }
      }
      list();
      if (first) {
        load(tracks.indexOf(first), false);
        launch();
      }
      if (modal.open) {
        await select(first || song || hits[0], decoded);
        if (fail || !stored)
          status.textContent =
            (fail ? fail + ' 个文件无法读取。' : '') + (!stored ? '本地空间不足，仅本次会话可用。' : '');
        if (!audios.length) modal.close();
      }
    } finally {
      importing = false;
      $('.hook-grid').inert = false;
    }
  }
  const files = (e) => e.dataTransfer.types.includes('Files');
  document.addEventListener('dragover', (e) => {
    if (files(e)) e.preventDefault();
  });
  document.addEventListener('drop', (e) => {
    if (!files(e)) return;
    e.preventDefault();
    const row = e.target.closest('.player li');
    const slot = row ? tracks[+row.dataset.index] : null;
    importFiles([...e.dataTransfer.files], slot?.slot ? slot : modal.open ? song : null);
  });
  a.onchange = () => range(Math.min(a.valueAsNumber || 0, end - 0.1), end);
  b.onchange = () => range(start, Math.max(start + 0.1, b.valueAsNumber || 0));
  $('#whole').onclick = () => range(0, buffer.duration);
  wave.onpointerdown = (e) => {
    if (!buffer || e.button) return;
    const r = wave.getBoundingClientRect(),
      scale = buffer.duration / r.width;
    const x = (e.clientX - r.left) * scale,
      s = start,
      f = end,
      len = f - s;
    const edge = Math.min(Math.abs(x - s), Math.abs(x - f)) <= 10 * scale;
    const move = x > s && x < f && len < buffer.duration && (!edge || e.target === region);
    const left =
      e.target === region.firstChild || (e.target !== region.lastChild && Math.abs(x - s) < Math.abs(x - f));
    wave.setPointerCapture(e.pointerId);
    wave.onpointermove = (m) => {
      if (!buffer || !wave.hasPointerCapture(m.pointerId)) return;
      const pos = (m.clientX - r.left) * scale;
      if (move) {
        const from = Math.max(0, Math.min(buffer.duration - len, s + pos - x));
        range(from, from + len);
      } else if (left) range(Math.min(pos, f - 0.1), f);
      else range(s, pos);
    };
    if (!move && !edge) wave.onpointermove(e);
  };
  $('#hear').onclick = () => {
    if (source) return stop();
    context.resume();
    source = context.createBufferSource();
    source.buffer = buffer;
    const gain = context.createGain();
    gain.gain.value = 0.5;
    source.connect(gain).connect(context.destination);
    const at = context.currentTime;
    source.onended = stop;
    source.start(at, start, end - start);
    $('#hear').textContent = '停止试听';
    $('b').hidden = false;
    function tick() {
      $('b').style.left = Math.min(1, (start + context.currentTime - at) / buffer.duration) * 100 + '%';
      head = requestAnimationFrame(tick);
    }
    tick();
  };
  function commit(play) {
    if (!buffer) return;
    stop();
    const clip = start === 0 && end === buffer.duration ? null : excerpt(buffer, start, end);
    install({ name: song.name, file: song.file, clip, start, end, loop: loop.checked });
    const entry = song;
    const id = version;
    load(tracks.indexOf(entry), play);
    launch();
    persist(entry).then((ok) => {
      if (!ok && modal.open) {
        status.textContent = '仅本次会话可用，浏览器未能保存文件。';
        return;
      }
      if (version === id && song === entry && modal.open) modal.close();
    });
  }
  $('#commit').onclick = () => commit(false);
  $('#audition').onclick = () => commit(true);
  return {
    auto: () => cue,
    mix: () => mix,
    set(key, on) {
      if (key === 'mix') route((mix = on));
      else cue = on;
      localStorage.setItem('player-' + key, on ? 'on' : 'off');
    },
    open,
    importFiles,
    remove(t) {
      store('delete', t.name).catch(() => {});
      if (song === t) song = null;
      if (t.url?.startsWith('blob:')) URL.revokeObjectURL(t.url);
      if (t.slot) {
        for (const key of ['file', 'clip', 'loop']) delete t[key];
        Object.assign(t, { url: t.asset, start: 0, duration: 0 });
      }
    },
  };
}
