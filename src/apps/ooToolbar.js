// Optical sizes and colours of the OO2008 toolbar.
// Each glyph has a square viewBox. Text and menu arrows are laid out by the browser.
const palettes = {
  gold: ['#fffce2', '#ffdc43', '#f38300'],
  orange: ['#fff8a6', '#ffae24', '#e7530a'],
  green: ['#deff81', '#91d731', '#43920d'],
  blue: ['#b2f8ff', '#4ebeff', '#176cc9'],
  silver: ['#ffffff', '#edf5ff', '#789ac6'],
  dark: ['#9db8d4', '#19365d', '#061021'],
  hair: ['#a84420', '#6e1908', '#260b08'],
  skin: ['#fff6d4', '#ffd292', '#e7864d'],
};
function glyph(paths) {
  const defs = Object.entries(palettes)
    .filter(([key]) => paths.includes('#' + key + ')'))
    .map(
      ([key, c]) =>
        `<linearGradient id="${key}" x2="0" y2="1"><stop stop-color="${c[0]}"/><stop offset=".45" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient>`,
    )
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" stroke-linejoin="round" stroke-linecap="round"><defs>${defs}</defs>${paths}</svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}
const lens = `<circle cx="16" cy="14" r="7.4" fill="url(#silver)" stroke="#5271ab"/><circle cx="16" cy="14" r="5.2" fill="url(#dark)" stroke="#255697"/><circle cx="14.6" cy="12.5" r="2.1" fill="#fff"/><circle cx="18" cy="16" r="1.2" fill="#61caff"/>`;
const paper = `<path d="M4 2h16l7 7v21H4Z" stroke="#375b98" stroke-width="1.4" fill="url(#silver)"/><path d="M20 2v7h7M7 5v4m3-4v4m3-4v4m3-4v4" stroke="#648bb8" fill="none"/>`;
const arrow = `<path d="M7 24Q6 12 19 11V6l11 9-11 9v-5Q12 18 7 26Z" fill="url(#gold)" stroke="#bc6205" stroke-width="1.5"/><path d="M10 17Q13 12 20 13V9l6 5" fill="none" stroke="#fffed9" stroke-width="1.5"/>`;
const person = `<path d="M3 30q-1-12 10-12t11 12Z" fill="url(#green)" stroke="#267d50" stroke-width="1.4"/><path d="M9 19l4 7 4-7" fill="white" stroke="#45948d"/><ellipse cx="13" cy="12" rx="8" ry="9.5" fill="url(#skin)" stroke="#a9572c"/><path d="M5 15Q1 6 10 2q13-3 11 12l-5-8q-2 5-11 9Z" fill="url(#hair)" stroke="#532228"/><path d="M6 10q2-6 7-6" fill="none" stroke="#ffb088" stroke-width="1.6"/>`;
const faces = `<g transform="translate(12 0) scale(.83)">${person}</g>${person}`;
const smile = `<circle cx="16" cy="16" r="14.2" fill="url(#gold)" stroke="#b56b12" stroke-width="1.5"/><ellipse cx="16" cy="10" rx="10" ry="6" fill="#fff" opacity=".46"/><path d="M7 13q3-6 6 0m6 0q3-6 6 0" fill="none" stroke="#95450a" stroke-width="2.6"/><path d="M6 17h20c-1 13-19 13-20 0Z" stroke="#a5530a" stroke-width="1.8" fill="#fff"/><path d="M9 22h14" stroke="#d4a071"/>`;
const greenNote = `<path d="M12 20V4q6-4 10 1l7 4-4 5-8-4v13c0 8-14 9-14 2q0-6 9-5Z" fill="url(#green)" stroke="#3b8115" stroke-width="1.8"/><path d="M14 16V6m-8 18 4-2" stroke="white" stroke-width="2"/>`;
const icons = {
  sms: glyph(
    `<rect x="1" y="2" width="17" height="28" rx="4" fill="url(#orange)" stroke="#a65a0e" stroke-width="1.5"/><rect x="3.5" y="4" width="12" height="14" rx="2" fill="url(#blue)" stroke="white" stroke-width="1.5"/><path d="M4 21h10M4 24h10M4 27h10" stroke="white" stroke-width="1.8" stroke-dasharray="2 2"/><path d="M13 25l9-9 6 5-9 9h-6Z" fill="url(#silver)" stroke="#526e99"/><g transform="translate(16 0) scale(.53)">${greenNote.replace('#green', '#gold').replace('#3b8115', '#c17a00')}</g>`,
  ),
  video: glyph(
    `<ellipse cx="16" cy="27" rx="10.5" ry="3.3" fill="url(#orange)" stroke="#996016"/><path d="M10 19l-2 7q7 3 16 0l-2-8" fill="url(#silver)" stroke="#5271ab"/><ellipse cx="16" cy="13" rx="11" ry="11.6" fill="url(#silver)" stroke="#426a9f"/><path d="M7 8q6-12 18-2" fill="url(#orange)" stroke="#d57a04"/>${lens}`,
  ),
  voice: glyph(
    `<path d="M3 15q-3 10 10 14l3-4q14-2 14-13" fill="url(#blue)" stroke="#287797" stroke-width="2"/><path d="M10 22C-5 14 7 1 18 2s17 15 1 19l-7 6Z" fill="url(#orange)" stroke="#ce5709" stroke-width="1.6"/><ellipse cx="16" cy="9" rx="9" ry="5.4" fill="#fffbbd" opacity=".65"/><path d="M11 11q0-5 7-5t6 6q0 4-8 4l-2 3Z" fill="#ffffca"/>`,
  ),
  file: glyph(paper + arrow),
  invite: glyph(
    person +
      `<circle cx="24" cy="17" r="7" fill="url(#silver)" stroke="#6076bb"/><path d="M20 17h8m-4-4v8" stroke="#285ac2" stroke-width="2.5"/>`,
  ),
  space: glyph(
    faces +
      `<path d="M17 21l6-6 8 7h-2v8h-11v-8Z" fill="white" stroke="#387fc6"/><path d="M22 30v-6h4v6" fill="url(#blue)"/>`,
  ),
  share: glyph(
    `<path d="M2 4h11l3 4h11v21H2Z" fill="url(#gold)" stroke="#bb7613"/><path d="M2 29l6-17h23l-6 17Z" fill="url(#gold)" stroke="#ba6000"/><path d="M13 14h12v11H13Z" fill="white" stroke="#6180ae"/><path d="M17 14h8v7" stroke="#9fcfff"/><g transform="translate(11 -1) scale(.68)">${lens}</g><path d="M19 13l-7 7" stroke="#356ba0" stroke-width="3"/>`,
  ),
  mail: glyph(
    `<path d="M1 5h28v20H1Z" fill="url(#silver)" stroke="#335b91"/><path d="M2 24l12-11 14 11" fill="white" stroke="#5689b1"/><path d="M1 5l14 12L29 5Z" fill="url(#blue)" stroke="#335b91"/><path d="M14 17h17v13H14Z" fill="url(#gold)" stroke="#a65b00"/><path d="M14 17l8 7 9-7" fill="url(#gold)" stroke="#bd6800"/>`,
  ),
  settings: glyph(
    faces +
      `<path d="M13 26l13-14 5 5-14 13-6 1Z" fill="url(#gold)" stroke="#a05208"/><path d="M12 27l4 3-5 1Z" fill="#47342e"/>`,
  ),
  font: glyph(
    `<path d="M2 29 12 3h8l10 26h-7l-2-6H11l-2 6ZM13 17h6L16 9Z" fill-rule="evenodd" fill="url(#green)" stroke="#407c0d" stroke-width="2"/><path d="M6 25l8-20h4" fill="none" stroke="#eaffcf" stroke-width="2"/>`,
  ),
  faces: glyph(smile),
  music: glyph(greenNote),
  'quick-face': glyph(
    `<g transform="translate(1 0) rotate(22 14 14) scale(.84)">${smile}</g><path d="M20 23h11l-5 7Z" stroke="#9b5200" fill="url(#gold)"/>`,
  ),
  picture: glyph(
    `<rect x="2" y="3" width="26" height="24" rx="2" stroke="#4c75ac" fill="url(#silver)" stroke-width="1.5"/><path d="M6 7h18v15H6Z" fill="url(#blue)" stroke="#466f99"/><path d="M6 16l7-6 4 6 4-3 3 3v6H6Z" fill="url(#green)"/><g transform="translate(7 8) scale(.81)">${arrow}</g>`,
  ),
};
const single = [
  ['sms', '短信'],
  ['video', '视频', 1],
  ['voice', '语音', 1],
  ['file', '传文件', 1],
  ['invite', '邀请'],
];
const group = [
  ['space', '群空间'],
  ['share', '共享'],
  ['mail', '群邮件'],
  ['file', '传文件', 1],
  ['settings', '群设置', 1],
];
const tools = [
  ['font', '字体'],
  ['faces', '表情'],
  ['music', '芊芊静听'],
  ['quick-face', '快捷表情'],
  ['picture', '发送图片'],
];
export function toolbar(kind) {
  const format = kind === 'format',
    items = format ? tools : kind === 'group' ? group : single;
  return `<div class="${format ? 'tools' : 'strip-buttons'}" role="toolbar" aria-label="${format ? '输入工具' : '聊天工具'}">${items.map(([key, title, arrow]) => `<button type="button" ${format ? 'data-action="' + key + '"' : 'data-service="' + title + '"'} title="${title}" aria-label="${title}"><img alt="" draggable="false" src="${icons[key]}"/>${format ? '' : title}${arrow ? '<i></i>' : ''}</button>`).join('')}</div>`;
}
