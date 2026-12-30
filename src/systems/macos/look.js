// 快速查看：双击文件弹出来的小窗口。文字、图片直接显示，别的文件显示图标和简介。
import { esc, fileIcon, glyph, isPicture, kindOf, shapeOf, sizeText } from './ui.js';

const APP = { txt: '文本编辑', md: '文本编辑', code: '文本编辑', word: 'Pages 文稿', sheet: 'Numbers 表格', slides: 'Keynote 讲演', video: 'QuickTime Player', audio: '音乐', zip: '归档实用工具' };

function content(name, node) {
  if (isPicture(node)) return `<div class="mac-look-pic"><img src="${node}" alt=""></div>`;
  const shape = shapeOf(name, node);
  if (!node || ['video', 'audio', 'zip', 'image'].includes(shape))
    return `<div class="mac-look-info"><span class="mac-icon">${fileIcon(name, node)}</span><div><h2>${esc(name)}</h2><p>${kindOf(name, node)} - ${sizeText(name, node)}</p></div></div>`;
  if (shape === 'sheet')
    return `<div class="mac-look-sheet"><table>${node
      .split('\n')
      .map((row) => `<tr>${row.split(/\t|,/).map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`)
      .join('')}</table></div>`;
  if (['pdf', 'word', 'slides'].includes(shape)) return `<div class="mac-look-paper"><article>${esc(node)}</article></div>`;
  return `<pre class="mac-look-text${shape === 'code' ? ' mac-mono' : ''}">${esc(node)}</pre>`;
}
export function drawLook(body, name, node) {
  body.innerHTML = `<div class="mac-look" data-drag>
    <div class="mac-pill mac-round"><button data-look="close" aria-label="关闭">${glyph('close', 16, 2.2)}</button></div>
    <b>${esc(name)}</b>
    <div class="mac-pill"><button class="mac-word" data-look="close">用“${APP[shapeOf(name, node)] ?? '预览'}”打开</button></div>
    <div class="mac-pill mac-round"><button aria-label="共享">${glyph('share', 18)}</button></div>
  </div>${content(name, node)}`;
}
