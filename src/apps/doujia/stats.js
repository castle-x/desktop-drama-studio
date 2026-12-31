// 作品数据的写法。剧本解析在 Node 里也要用，所以单独放，不碰页面。
export const NUMBERS = { 播放: 'plays', 点赞: 'likes', 评论: 'comments', 分享: 'shares' };
const PAIR = /(播放|点赞|评论|分享)\s*(\d+(?:\.\d+)?万?)/g;
/** 「播放 12.8万 点赞 1.6万」拆成 [['plays', '12.8万'], …]，写得不对就是空的 */
export const readStats = (text) => (text.replace(PAIR, '').trim() ? [] : [...text.matchAll(PAIR)].map(([, name, n]) => [NUMBERS[name], n]));
