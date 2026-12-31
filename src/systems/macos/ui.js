// 外壳和自带应用共用的小东西：线条图标、文件图标、弹出菜单、取文件。
import { filmOf, world } from '../../world.js';
import { FRUIT } from '../boot.js';

export const asset = (name) => new URL(`../../../assets/macos/${name}`, import.meta.url).href;
export const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export function make(html) {
  const box = document.createElement('template');
  box.innerHTML = html.trim();
  return box.content.firstElementChild;
}

/** 玻璃的模糊层，放在圆角容器里最前面 */
export const FROST = '<i class="mac-frost"></i>';

// 24×24 的线条图标，写法是 path 的 d；~ 开头的一段是实心
const GLYPHS = {
  back: 'M14.5 5.5L8 12L14.5 18.5',
  forward: 'M9.5 5.5L16 12L9.5 18.5',
  icons: 'M5.5 4H9A1.5 1.5 0 0 1 10.5 5.5V9A1.5 1.5 0 0 1 9 10.5H5.5A1.5 1.5 0 0 1 4 9V5.5A1.5 1.5 0 0 1 5.5 4ZM15 4H18.5A1.5 1.5 0 0 1 20 5.5V9A1.5 1.5 0 0 1 18.5 10.5H15A1.5 1.5 0 0 1 13.5 9V5.5A1.5 1.5 0 0 1 15 4ZM5.5 13.5H9A1.5 1.5 0 0 1 10.5 15V18.5A1.5 1.5 0 0 1 9 20H5.5A1.5 1.5 0 0 1 4 18.5V15A1.5 1.5 0 0 1 5.5 13.5ZM15 13.5H18.5A1.5 1.5 0 0 1 20 15V18.5A1.5 1.5 0 0 1 18.5 20H15A1.5 1.5 0 0 1 13.5 18.5V15A1.5 1.5 0 0 1 15 13.5Z',
  list: 'M8.5 6H20M8.5 12H20M8.5 18H20|~M4.5 4.8A1.2 1.2 0 1 1 4.5 7.2A1.2 1.2 0 1 1 4.5 4.8ZM4.5 10.8A1.2 1.2 0 1 1 4.5 13.2A1.2 1.2 0 1 1 4.5 10.8ZM4.5 16.8A1.2 1.2 0 1 1 4.5 19.2A1.2 1.2 0 1 1 4.5 16.8Z',
  columns: 'M5.5 5H18.5A2.5 2.5 0 0 1 21 7.5V16.5A2.5 2.5 0 0 1 18.5 19H5.5A2.5 2.5 0 0 1 3 16.5V7.5A2.5 2.5 0 0 1 5.5 5ZM9 5V19M15 5V19',
  gallery: 'M5.5 4.5H18.5A2.5 2.5 0 0 1 21 7V12A2.5 2.5 0 0 1 18.5 14.5H5.5A2.5 2.5 0 0 1 3 12V7A2.5 2.5 0 0 1 5.5 4.5ZM4 19H6M9 19H11M13.5 19H15.5M18.5 19H20.5',
  group: 'M4 6H20M4 12H20M4 18H12M17 15.5V21M14.5 18.5L17 21L19.5 18.5',
  share: 'M12 15V3.5M8 7L12 3.2L16 7M8 10H6.5A2 2 0 0 0 4.5 12V18.5A2 2 0 0 0 6.5 20.5H17.5A2 2 0 0 0 19.5 18.5V12A2 2 0 0 0 17.5 10H16',
  tag: 'M4 5.5V11.2A2 2 0 0 0 4.6 12.6L11.6 19.6A2 2 0 0 0 14.4 19.6L19.6 14.4A2 2 0 0 0 19.6 11.6L12.6 4.6A2 2 0 0 0 11.2 4H5.5A1.5 1.5 0 0 0 4 5.5Z|~M8.2 7A1.3 1.3 0 1 1 8.2 9.6A1.3 1.3 0 1 1 8.2 7Z',
  more: '~M5.5 10.4A1.6 1.6 0 1 1 5.5 13.6A1.6 1.6 0 1 1 5.5 10.4ZM12 10.4A1.6 1.6 0 1 1 12 13.6A1.6 1.6 0 1 1 12 10.4ZM18.5 10.4A1.6 1.6 0 1 1 18.5 13.6A1.6 1.6 0 1 1 18.5 10.4Z',
  search: 'M10.5 4A6.5 6.5 0 1 1 10.5 17A6.5 6.5 0 1 1 10.5 4ZM15.3 15.3L20.5 20.5',
  sidebar: 'M6 5H18A3 3 0 0 1 21 8V16A3 3 0 0 1 18 19H6A3 3 0 0 1 3 16V8A3 3 0 0 1 6 5ZM9.5 5V19M5.5 8.5H7M5.5 11.5H7',
  recent: 'M12 3.5A8.5 8.5 0 1 1 12 20.5A8.5 8.5 0 1 1 12 3.5ZM12 7.5V12.3L15.2 14.2',
  apps: 'M12 3.5A8.5 8.5 0 1 1 12 20.5A8.5 8.5 0 1 1 12 3.5ZM8.3 15.8L12.8 8M15.7 15.8L11.2 8M7.5 13.6H16.5',
  desktop: 'M5.5 4.5H18.5A2.5 2.5 0 0 1 21 7V14.5A2.5 2.5 0 0 1 18.5 17H5.5A2.5 2.5 0 0 1 3 14.5V7A2.5 2.5 0 0 1 5.5 4.5ZM3 13.5H21M9.5 20.5H14.5M12 17V20.5',
  doc: 'M7.5 3.5H13L18.5 9V18.5A2 2 0 0 1 16.5 20.5H7.5A2 2 0 0 1 5.5 18.5V5.5A2 2 0 0 1 7.5 3.5ZM13 3.5V7.5A1.5 1.5 0 0 0 14.5 9H18.5',
  download: 'M12 3.5A8.5 8.5 0 1 1 12 20.5A8.5 8.5 0 1 1 12 3.5ZM12 7.5V16M8.5 12.7L12 16.2L15.5 12.7',
  picture: 'M5.5 5H18.5A2.5 2.5 0 0 1 21 7.5V16.5A2.5 2.5 0 0 1 18.5 19H5.5A2.5 2.5 0 0 1 3 16.5V7.5A2.5 2.5 0 0 1 5.5 5ZM3.5 17L8.5 12.5L12 15.5L15.5 12L20.5 16.5|~M8 7.8A1.4 1.4 0 1 1 8 10.6A1.4 1.4 0 1 1 8 7.8Z',
  music: 'M9 17V6L18.5 4V15M9 9.5L18.5 7.5M6.5 14.8A2.5 2.2 0 1 1 6.5 19.2A2.5 2.2 0 1 1 6.5 14.8ZM16 12.8A2.5 2.2 0 1 1 16 17.2A2.5 2.2 0 1 1 16 12.8Z',
  film: 'M5.5 5H18.5A2.5 2.5 0 0 1 21 7.5V16.5A2.5 2.5 0 0 1 18.5 19H5.5A2.5 2.5 0 0 1 3 16.5V7.5A2.5 2.5 0 0 1 5.5 5ZM7.5 5V19M16.5 5V19M3 9.7H7.5M3 14.3H7.5M16.5 9.7H21M16.5 14.3H21',
  folder: 'M3 8.5V6.5A2 2 0 0 1 5 4.5H8.6A2 2 0 0 1 10 5.1L11.2 6.3A2 2 0 0 0 12.6 6.9H19A2 2 0 0 1 21 8.9V17A2.5 2.5 0 0 1 18.5 19.5H5.5A2.5 2.5 0 0 1 3 17ZM3 10.5H21',
  cloud: 'M7 18.5A4.3 4.3 0 0 1 6.3 10A6 6 0 0 1 17.8 9.2A4.7 4.7 0 0 1 17.3 18.5Z',
  shared: 'M3 8.5V6.5A2 2 0 0 1 5 4.5H8.6A2 2 0 0 1 10 5.1L11.2 6.3A2 2 0 0 0 12.6 6.9H19A2 2 0 0 1 21 8.9V17A2.5 2.5 0 0 1 18.5 19.5H5.5A2.5 2.5 0 0 1 3 17ZM12 10A1.7 1.7 0 1 1 12 13.4A1.7 1.7 0 1 1 12 10ZM8.8 16.8C9.3 14.9 14.7 14.9 15.2 16.8',
  disk: 'M6.8 5H17.2A2 2 0 0 1 19.1 6.4L21 13V17A2 2 0 0 1 19 19H5A2 2 0 0 1 3 17V13L4.9 6.4A2 2 0 0 1 6.8 5ZM3.2 13H20.8|~M17 15A1.1 1.1 0 1 1 17 17.2A1.1 1.1 0 1 1 17 15Z',
  globe: 'M12 3.5A8.5 8.5 0 1 1 12 20.5A8.5 8.5 0 1 1 12 3.5ZM3.5 12H20.5M12 3.5C7 8.5 7 15.5 12 20.5C17 15.5 17 8.5 12 3.5Z',
  trash: 'M4.5 6.5H19.5M9 6.3V5A1.5 1.5 0 0 1 10.5 3.5H13.5A1.5 1.5 0 0 1 15 5V6.3M6.2 6.5L7 18.7A2 2 0 0 0 9 20.5H15A2 2 0 0 0 17 18.7L17.8 6.5M10 10V16.7M14 10V16.7',
  plus: 'M12 4.5V19.5M4.5 12H19.5',
  close: 'M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5',
  expand: 'M13.5 4.5H19.5V10.5M19 5L13.5 10.5M10.5 19.5H4.5V13.5M5 19L10.5 13.5',
  tabs: 'M10 8.5H18A2.5 2.5 0 0 1 20.5 11V18A2.5 2.5 0 0 1 18 20.5H10A2.5 2.5 0 0 1 7.5 18V11A2.5 2.5 0 0 1 10 8.5ZM4 15.5A2 2 0 0 1 3.5 14V6A2.5 2.5 0 0 1 6 3.5H14A2 2 0 0 1 15.5 4.2',
  reload: 'M19 12A7 7 0 1 1 16.6 6.7L19 8.8M19.2 4.5V9H14.7',
  compose: 'M12 4.5H7A2.5 2.5 0 0 0 4.5 7V17A2.5 2.5 0 0 0 7 19.5H17A2.5 2.5 0 0 0 19.5 17V12M10 14L10.5 11.5L18.2 3.8A1.4 1.4 0 0 1 20.2 5.8L12.5 13.5Z',
  text: 'M2.8 18L7.8 5.5L12.8 18M4.5 14H11.1M21 11.2V18M21 14.6A3.2 3.4 0 1 1 14.6 14.6A3.2 3.4 0 1 1 21 14.6Z',
  check: 'M11 6.5H20.5M11 17.5H20.5M3.5 6.5L5.2 8.3L8.2 4.7M3.5 17.5L5.2 19.3L8.2 15.7',
  table: 'M5.5 5H18.5A2.5 2.5 0 0 1 21 7.5V16.5A2.5 2.5 0 0 1 18.5 19H5.5A2.5 2.5 0 0 1 3 16.5V7.5A2.5 2.5 0 0 1 5.5 5ZM3 9.7H21M3 14.3H21M12 5V19',
  clip: 'M18.5 11.5L12 18A4 4 0 0 1 6.3 12.3L13.8 4.8A2.7 2.7 0 0 1 17.6 8.6L10.3 15.9A1.3 1.3 0 0 1 8.4 14L14.8 7.6',
  note: 'M6.5 4H17.5A2.5 2.5 0 0 1 20 6.5V17.5A2.5 2.5 0 0 1 17.5 20H6.5A2.5 2.5 0 0 1 4 17.5V6.5A2.5 2.5 0 0 1 6.5 4ZM4 8.5H20M7.5 12.5H16.5M7.5 16H13',
  open: 'M10.5 4.5H7A2.5 2.5 0 0 0 4.5 7V17A2.5 2.5 0 0 0 7 19.5H17A2.5 2.5 0 0 0 19.5 17V13.5M14 4.5H19.5V10M19 5L11 13',
  info: 'M12 3.5A8.5 8.5 0 1 1 12 20.5A8.5 8.5 0 1 1 12 3.5ZM10.5 11H12.2V16M10 16.2H14.4|~M12 6.9A1.1 1.1 0 1 1 12 9.1A1.1 1.1 0 1 1 12 6.9Z',
  pencil: 'M4.5 19.5L5.5 15L16 4.5A2.1 2.1 0 0 1 19.5 8L9 18.5Z',
  copy: 'M10 8.5H17.5A2 2 0 0 1 19.5 10.5V18.5A2 2 0 0 1 17.5 20.5H10A2 2 0 0 1 8 18.5V10.5A2 2 0 0 1 10 8.5ZM5.5 15.5A1.5 1.5 0 0 1 4.5 14V5.5A2 2 0 0 1 6.5 3.5H13.5A1.5 1.5 0 0 1 15 4.5',
  eye: 'M2.5 12C6.5 5 17.5 5 21.5 12C17.5 19 6.5 19 2.5 12ZM12 9A3 3 0 1 1 12 15A3 3 0 1 1 12 9Z',
  cut: 'M7 14.5A2.7 2.7 0 1 1 7 19.9A2.7 2.7 0 1 1 7 14.5ZM17 14.5A2.7 2.7 0 1 1 17 19.9A2.7 2.7 0 1 1 17 14.5ZM8.4 14.9L15.5 4M15.6 14.9L8.5 4',
  paste: 'M8.5 5.5H7A2 2 0 0 0 5 7.5V18.5A2 2 0 0 0 7 20.5H17A2 2 0 0 0 19 18.5V7.5A2 2 0 0 0 17 5.5H15.5M10 3.5H14A1.5 1.5 0 0 1 15.5 5V7H8.5V5A1.5 1.5 0 0 1 10 3.5Z',
  undo: 'M8.5 5L4.5 9L8.5 13M5 9H14A5.2 5.2 0 0 1 14 19.4H9.5',
  redo: 'M15.5 5L19.5 9L15.5 13M19 9H10A5.2 5.2 0 0 0 10 19.4H14.5',
  gear: 'M12 8.7A3.3 3.3 0 1 1 12 15.3A3.3 3.3 0 1 1 12 8.7ZM12 3.5V6M12 18V20.5M3.5 12H6M18 12H20.5M6 6L7.8 7.8M16.2 16.2L18 18M18 6L16.2 7.8M7.8 16.2L6 18',
  lock: 'M7.5 10.5H16.5A2 2 0 0 1 18.5 12.5V18.5A2 2 0 0 1 16.5 20.5H7.5A2 2 0 0 1 5.5 18.5V12.5A2 2 0 0 1 7.5 10.5ZM8.5 10.5V7.5A3.5 3.5 0 0 1 15.5 7.5V10.5',
  moon: 'M19.5 14.5A8 8 0 1 1 9.5 4.5A6.5 6.5 0 0 0 19.5 14.5Z',
  power: 'M12 3.5V11.5M7 6.5A7.5 7.5 0 1 0 17 6.5',
  window: 'M6 5H18A3 3 0 0 1 21 8V16A3 3 0 0 1 18 19H6A3 3 0 0 1 3 16V8A3 3 0 0 1 6 5ZM3 9.5H21',
  shield: 'M12 3.5L19 6V11.5C19 16 16 19 12 20.8C8 19 5 16 5 11.5V6ZM8.8 12L11.2 14.4L15.4 9.7',
  star: 'M12 4L14.4 9.1L20 9.8L15.9 13.6L17 19.2L12 16.4L7 19.2L8.1 13.6L4 9.8L9.6 9.1Z',
  mail: 'M5.5 5.5H18.5A2.5 2.5 0 0 1 21 8V16A2.5 2.5 0 0 1 18.5 18.5H5.5A2.5 2.5 0 0 1 3 16V8A2.5 2.5 0 0 1 5.5 5.5ZM3.7 7.2L10.6 12.7A2.3 2.3 0 0 0 13.4 12.7L20.3 7.2',
  cart: 'M3 4.5H5.5L7.8 15.5H18.2L20.3 7.5H6.2|~M9 17.7A1.4 1.4 0 1 1 9 20.5A1.4 1.4 0 1 1 9 17.7ZM17 17.7A1.4 1.4 0 1 1 17 20.5A1.4 1.4 0 1 1 17 17.7Z',
  sun: 'M12 7.7A4.3 4.3 0 1 1 12 16.3A4.3 4.3 0 1 1 12 7.7ZM12 2.8V4.5M12 19.5V21.2M2.8 12H4.5M19.5 12H21.2M5.5 5.5L6.7 6.7M17.3 17.3L18.5 18.5M18.5 5.5L17.3 6.7M6.7 17.3L5.5 18.5',
  book: 'M12 6.5C9.5 4.8 6.5 4.5 3.5 5V18C6.5 17.5 9.5 17.8 12 19.5C14.5 17.8 17.5 17.5 20.5 18V5C17.5 4.5 14.5 4.8 12 6.5ZM12 6.5V19.5',
  play: 'M6 5H18A3 3 0 0 1 21 8V16A3 3 0 0 1 18 19H6A3 3 0 0 1 3 16V8A3 3 0 0 1 6 5Z|~M10 8.7V15.3L15.5 12Z',
  pin: 'M12 20.8C8.5 17 6 13.7 6 10A6 6 0 0 1 18 10C18 13.7 15.5 17 12 20.8ZM12 7.7A2.3 2.3 0 1 1 12 12.3A2.3 2.3 0 1 1 12 7.7Z',
  fruit: '~' + FRUIT,
  wifi: '~M12 18.9L15 15.8A4.3 4.3 0 0 0 9 15.8ZM12 9.9C14.9 9.9 17.3 11.1 19 12.9L17 14.8A6.9 6.9 0 0 0 7 14.8L5 12.9C6.7 11.1 9.1 9.9 12 9.9ZM12 5C16.2 5 19.9 6.7 22.5 9.4L20.5 11.5A11.8 11.8 0 0 0 3.5 11.5L1.5 9.4C4.1 6.7 7.8 5 12 5Z',
  control: 'M8 4.5H16A3.2 3.2 0 1 1 16 10.9H8A3.2 3.2 0 1 1 8 4.5ZM8 13.1H16A3.2 3.2 0 1 1 16 19.5H8A3.2 3.2 0 1 1 8 13.1Z|~M8.2 6.1A1.6 1.6 0 1 1 8.2 9.3A1.6 1.6 0 1 1 8.2 6.1ZM15.8 14.7A1.6 1.6 0 1 1 15.8 17.9A1.6 1.6 0 1 1 15.8 14.7Z',
};
/** 一个线条图标。粗细随字重走，颜色跟着文字 */
export const glyph = (name, size = 18, weight = 1.7) =>
  `<svg class="mac-glyph" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${weight}" stroke-linecap="round" stroke-linejoin="round">${GLYPHS[
    name
  ]
    .split('|')
    .map((d) => (d[0] === '~' ? `<path fill="currentColor" stroke="none" d="${d.slice(1)}"/>` : `<path d="${d}"/>`))
    .join('')}</svg>`;

// 文件：扩展名 → 图标、种类
const KINDS = {
  txt: ['txt', '纯文本文稿'], log: ['txt', '日志文件'], md: ['md', 'Markdown 文稿'], pdf: ['pdf', 'PDF 文稿'],
  doc: ['word', 'Word 文稿'], docx: ['word', 'Word 文稿'], pages: ['word', 'Pages 文稿'],
  xls: ['sheet', 'Excel 工作簿'], xlsx: ['sheet', 'Excel 工作簿'], csv: ['sheet', 'CSV 文稿'], numbers: ['sheet', 'Numbers 表格'],
  ppt: ['slides', 'PowerPoint 演示文稿'], pptx: ['slides', 'PowerPoint 演示文稿'], key: ['slides', 'Keynote 演示文稿'],
  png: ['image', 'PNG 图像'], jpg: ['image', 'JPEG 图像'], jpeg: ['image', 'JPEG 图像'], gif: ['image', 'GIF 图像'], heic: ['image', 'HEIF 图像'], webp: ['image', 'WebP 图像'],
  mp4: ['video', 'MPEG-4 影片'], mov: ['video', 'QuickTime 影片'], avi: ['video', 'AVI 影片'], wmv: ['video', 'Windows Media 影片'],
  mp3: ['audio', 'MP3 音频'], m4a: ['audio', 'Epple MPEG-4 音频'], wav: ['audio', '波形音频'], flac: ['audio', 'FLAC 音频'],
  zip: ['zip', 'ZIP 归档'], rar: ['zip', 'RAR 归档'], '7z': ['zip', '7-Zip 归档'], gz: ['zip', 'GZip 归档'], dmg: ['zip', '磁盘映像'],
  py: ['code', 'Python 脚本'], js: ['code', 'JavaScript 脚本'], ts: ['code', 'TypeScript 源代码'], html: ['code', 'HTML 文稿'], css: ['code', 'CSS 样式表'], json: ['code', 'JSON 文稿'], sh: ['code', 'Shell 脚本'], c: ['code', 'C 源代码'], cpp: ['code', 'C++ 源代码'], java: ['code', 'Java 源代码'], swift: ['code', 'Swift 源代码'],
};
const ext = (name) => name.match(/\.([^.]+)$/)?.[1].toLowerCase() ?? '';
export const isFolder = (node) => typeof node === 'object';
export const isPicture = (node) => typeof node === 'string' && node.startsWith('data:image');
export const kindOf = (name, node) => (isFolder(node) ? '文件夹' : (KINDS[ext(name)]?.[1] ?? (isPicture(node) ? '图像' : '文稿')));
export const shapeOf = (name, node) => (isFolder(node) ? 'folder' : isPicture(node) ? 'image' : (KINDS[ext(name)]?.[0] ?? 'doc'));
/** 过去的影片格式，这台电脑放不了，发布后台也不收 */
export const isOldFilm = (name) => ext(name) === 'wmv';
/** 文件的图标。图片显示缩略图，别的在纸上印扩展名 */
export function fileIcon(name, node) {
  if (isPicture(node)) return `<img class="mac-thumb" src="${node}" alt="" draggable="false">`;
  const label = isFolder(node) ? '' : ext(name).slice(0, 5).toUpperCase();
  return `<img src="${asset(shapeOf(name, node) + '.svg')}" alt="" draggable="false">${label && `<b class="mac-ext">${esc(label)}</b>`}`;
}

/** 由名字算出的一个数：同一个文件每次都得到同样的日期和大小 */
export const seedOf = (name) => [...name].reduce((sum, c) => (sum * 31 + c.codePointAt(0)) % 9973, 7);
// 文字文件按真的字数算大小，别的按种类给一个像样的数
const WEIGHT = { image: 2.6e6, video: 4.2e8, audio: 7e6, zip: 6e7, pdf: 9e5, word: 6e4, sheet: 4e4, slides: 5e6 };
export function sizeText(name, node) {
  const told = world.sizes[name] ?? filmOf(name)?.size;
  if (told) return told;
  const weight = WEIGHT[shapeOf(name, node)],
    bytes = weight ? weight * (0.4 + (seedOf(name) % 100) / 80) : new Blob([node]).size;
  return !bytes ? '零字节' : bytes < 1000 ? `${bytes} 字节` : bytes < 1e6 ? `${Math.round(bytes / 1000)} KB` : bytes < 1e9 ? `${(bytes / 1e6).toFixed(1)} MB` : `${(bytes / 1e9).toFixed(2)} GB`;
}

const HOME = { 桌面: {}, 文稿: { 工作: {}, 个人: {} }, 下载: {}, 图片: { 截屏: {} }, 音乐: {}, 影片: {} };
/** 这台电脑里的文件。常用的几个文件夹总在，剧本给了就用剧本的 */
export const files = () => (world.files ? { 桌面: {}, 文稿: {}, 下载: {}, ...world.files } : HOME);
export const at = (path) => path.reduce((dir, name) => (isFolder(dir) ? dir?.[name] : undefined), files());

/** 剧本里只写了文件名时，找到它在哪个文件夹 */
export function locate(name, dir = files(), from = []) {
  if (name in dir) return [...from, name];
  for (const [key, node] of Object.entries(dir)) {
    const found = isFolder(node) && locate(name, node, [...from, key]);
    if (found) return found;
  }
}

/** 弹出菜单。items：'名称|快捷键|图标'，~ 开头是灰的，- 是分隔线。点了就收起，再把名称交给 pick */
export function popMenu(host, items, [x, y], pick = () => {}) {
  closeMenu(host);
  const rows = items.map((item) => (item === '-' ? [] : item.replace(/^~/, '').split('|')));
  const wide = rows.some((row) => row[2]);
  const menu = make(
    `<div class="mac-menu${wide ? ' mac-menu-icons' : ''}" data-part="菜单">${FROST}${rows
      .map(([name, key = '', icon], i) =>
        name
          ? `<div class="mac-item"${items[i][0] === '~' ? ' data-off' : ''}><i>${icon ? glyph(icon, 16) : ''}</i><span>${esc(name)}</span><kbd>${key === '>' ? glyph('forward', 12, 2.4) : key}</kbd></div>`
          : '<hr>',
      )
      .join('')}</div>`,
  );
  host.append(menu);
  menu.style.left = Math.max(4, Math.min(x, host.offsetWidth - menu.offsetWidth - 8)) + 'px';
  menu.style.top = Math.max(4, Math.min(y, host.offsetHeight - menu.offsetHeight - 8)) + 'px';
  menu.addEventListener('contextmenu', (e) => e.preventDefault());
  menu.addEventListener('click', (e) => {
    const item = e.target.closest('.mac-item:not([data-off])');
    if (!item) return;
    closeMenu(host);
    pick(item.querySelector('span').textContent);
  });
  return menu;
}
export const closeMenu = (host) => host.querySelector(':scope > .mac-menu')?.remove();
