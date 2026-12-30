export const faces = [
  '微笑',
  '撇嘴',
  '色',
  '发呆',
  '得意',
  '流泪',
  '害羞',
  '闭嘴',
  '睡',
  '大哭',
  '尴尬',
  '发怒',
  '调皮',
  '呲牙',
  '惊讶',
  '难过',
  '酷',
  '抓狂',
  '偷笑',
  '可爱',
  '白眼',
  '傲慢',
  '困',
  '惊恐',
];
export function face(i) {
  const mouth = [
    'M6 12Q10 19 15 12',
    'M6 15L15 13',
    'M6 12Q10 22 15 12Z',
    'M8 15H13',
    'M7 14Q12 17 15 12',
    'M6 16Q10 10 15 16',
    'M8 14Q10 16 13 14',
    'M6 14H15M8 13V15M11 13V15M14 13V15',
    'M8 14H13',
    'M5 16Q10 6 16 16Z',
    'M7 14H14',
    'M6 16Q11 10 15 16',
    'M6 12Q10 17 15 12',
    'M4 12H17Q11 22 4 12Z',
    'M9 14a2 3 0 1 0 4 0a2 3 0 1 0 -4 0',
    'M7 16Q11 11 15 16',
  ];
  const eyes = [4, 16].includes(i)
    ? 'M3 7H18L16 11H12L10 8L9 11H5Z'
    : i === 2
      ? 'M6 11L3 7Q3 4 6 6Q10 3 9 7ZM14 11L11 7Q11 4 14 6Q18 3 17 7Z'
      : [8, 12, 18, 19, 22].includes(i)
        ? 'M4 9Q6 5 8 9M12 9Q14 5 16 9'
        : i === 11 || i === 17
          ? 'M3 6L9 9M12 9L18 6'
          : 'M6 7v2M15 7v2';
  const extra = {
    16: '<path d="M5 7h3 M13 7h3" stroke="white"/>',
    17: '<path d="M11 1v4M9 3h4" stroke="#ce2100" stroke-width="2"/>',
    18: '<ellipse cx="14" cy="15" rx="6" ry="3.8" fill="#ffdb4a" stroke="#994310"/>',
    20: '<g fill="white" stroke="#643"><circle cx="6" cy="8" r="3"/><circle cx="15" cy="8" r="3"/></g><path d="M6 6v2M15 6v2" stroke="black" stroke-width="2"/>',
    21: '<path d="M3 6L8 4 M12 4L17 6" stroke="#602701"/>',
    22: '<path d="M13 2H19L13 8H19" stroke="#147bd1" stroke-width="2" fill="none"/>',
    23: '<g fill="white" stroke="#633"><circle cx="6" cy="8" r="3.5"/><circle cx="15" cy="8" r="3.5"/></g><path d="M6 7v2M15 7v2" stroke="black" stroke-width="2"/>',
  };
  return `<svg class="face" viewBox="0 0 21 21" aria-label="${faces[i]}"><circle cx="10.5" cy="10.5" r="9.6" fill="${i === 11 ? '#ff7339' : '#ffcb29'}" stroke="#ae6400"/><ellipse cx="10" cy="7" rx="7" ry="5" fill="#ffec73"/><path d="${eyes}" stroke="${i === 2 ? '#e11' : '#492900'}" stroke-linecap="round" stroke-width="2" fill="${i === 2 ? 'red' : [4, 16].includes(i) ? '#222' : 'none'}"/><path d="${mouth[i] || mouth[[4, 9, 0, 0, 1, 4, 14, 14][i - 16]]}" fill="${i === 13 ? 'white' : [9, 14, 17, 23].includes(i) ? '#93211a' : 'none'}" stroke="#602701" stroke-width="1.3"/>${[5, 9, 10, 23].includes(i) ? '<path stroke="#45baff" stroke-width="3" d="M4 10v6 M17 10v6"/>' : i === 12 ? '<ellipse cx="11" cy="16" rx="2" ry="3" fill="#f56"/>' : i === 6 || i === 19 ? '<path d="M3 12h4M14 12h4" stroke="#f88" stroke-width="3"/>' : ''}${extra[i] || ''}</svg>`;
}
export const escape = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
export function message(text) {
  return escape(text).replace(/\[([^\[\]\n]{1,4})\]/g, (match, name) =>
    faces.includes(name) ? face(faces.indexOf(name)) : match,
  );
}
