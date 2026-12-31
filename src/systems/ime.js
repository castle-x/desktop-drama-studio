// 拼音输入法：剧本里的中文按拼音一个字母一个字母打进去，下面跟着候选词，空格选中。只演样子，不联网也不用词库。
import { esc, make } from './macos/ui.js';

// 每个音节在拼音序里排最前的字，用来查一个字怎么读。由系统自带的读音表生成；ü 写成 v，和键盘上打的一样
const TABLE = [...(
  'a吖ai哎an安ang肮ao凹ba丷bai挀ban扳bang邦bao勹bei卑ben奔beng伻bi屄bian边biao灬bie憋bin汃bing冫bo癶bu峬ca嚓cai偲can参cang仓cao撡ce冊cen嵾ceng曽cha叉chai芆chan辿chang伥chao抄che车chen抻' +
  'cheng阷chi吃chong充chou抽chu出chua歘chuai揣chuan巛chuang刅chui吹chun旾chuo逴ci呲cong匆cou凑cu粗cuan汆cui崔cun邨cuo搓da咑dai呆dan丹dang当dao刀de嘚den扥deng灯di氐dia嗲dian敁diao刁die爹' +
  'ding丁diu丟dong东dou吺du厾duan耑dui垖dun吨duo多e妸ei诶en奀eng鞥er儿fa发fan帆fang匚fei飞fen分feng丰fiao覅fo仏fou紑fu夫ga旮gai侅gan甘gang冈gao皋ge戈gei给gen根geng刯gong工gou勾gu估gua瓜guai乖' +
  'guan关guang光gui归gun丨guo呙ha哈hai咍han佄hang夯hao茠he诃hei黒hen拫heng亨hm噷hong叿hou齁hu乎hua花huai怀huan欢huang巟hui灰hun昏huo吙ji丌jia加jian戋jiang江jiao艽jie阶jin巾jing坕jiong冂' +
  'jiu丩ju凥juan姢jue噘jun军ka咔kai开kan刊kang忼kao尻ke匼kei剋ken肎keng劥kong空kou抠ku扝kua夸kuai蒯kuan宽kuang匡kui亏kun坤kuo扩la垃lai来lan兰lang啷lao捞le仂lei勒leng崚li哩lia俩lian奁liang良' +
  'liao撩lie毟lin拎ling伶liu溜lo囖long龙lou瞜lu噜lv驴luan娈lun抡luo啰m呣ma妈mai埋man嫚mang牤mao猫me嚒mei呅men椚meng擝mi咪mian宀miao喵mie乜min民ming名miu谬mo摸mou哞mu毪na拏nai腉nan囡nang囔' +
  'nao孬ne疒nei娞nen恁neng能ng嗯ni妮nian拈niang娘niao鸟nie捏nin囜ning宁niu妞nong农nou羺nu奴nv女nuan奻nun黁nuo郍o喔ou讴pa妑pai拍pan眅pang乓pao抛pei呸pen喷peng匉pi丕pian囨piao剽pie氕pin姘' +
  'ping乒po钋pou剖pu仆qi七qia掐qian千qiang呛qiao悄qie苆qin亲qing靑qiong卭qiu丘qu区quan奍que炔qun夋ran呥rang穣rao娆re惹ren人reng扔ri日rong戎rou厹ru邚rua挼ruan堧rui婑run瞤ruo捼sa仨sai毢san三' +
  'sang桒sao掻se閪sen森seng僧sha杀shai筛shan山shang伤shao弰she奢shei谁shen申sheng升shi尸shou収shu书shua刷shuai衰shuan闩shuang双shui脽shun吮shuo说si厶song忪sou凁su苏suan狻sui夊sun孙suo唆' +
  'ta他tai囼tan坍tang汤tao夲te忑teng熥ti剔tian天tiao旫tie帖ting厅tong囲tou偷tu凸tuan湍tui推tun吞tuo乇wa屲wai歪wan弯wang尢wei危wen昷weng翁wo挝wu乌xi夕xia呷xian仙xiang乡xiao灱xie些xin心xing星' +
  'xiong凶xiu休xu吁xuan吅xue削xun坃ya丫yan恹yang央yao幺ye倻yi一yin囙ying应yo哟yong佣you优yu込yuan囦yue曰yun晕za帀zai災zan兂zang匨zao傮ze则zei贼zen怎zeng増zha扎zhai夈zhan枬zhang张zhao佋zhe蜇' +
  'zhen贞zheng凧zhi之zhong中zhou州zhu朱zhua抓zhuai跩zhuan专zhuang妆zhui隹zhun宒zhuo拙zi乲zong宗zou邹zu租zuan钻zui厜zun尊zuo嘬'
).matchAll(/([a-z]+)(.)/gu)].map(([, sound, first]) => [sound, first]);
// 按排序查不准的几个
const ODD = { 略: 'lve', 掠: 'lve', 虐: 'nve', 疟: 'nve' };
const order = new Intl.Collator('zh-CN-u-co-pinyin').compare,
  words = new Intl.Segmenter('zh', { granularity: 'word' });
export const pinyin = (char) => ODD[char] ?? TABLE[TABLE.findLastIndex(([, first]) => order(first, char) <= 0)]?.[0] ?? 'a';

const LONG = 7, // 一次最多打几个字
  SHOWN = 6; // 一排几个候选词
const PACE = [58, 74, 50, 66, 92, 54];

/** 常用字按读音分组，补在候选词后面 */
let sameSound = null;
function sounds() {
  if (sameSound) return sameSound;
  const decode = new TextDecoder('gbk');
  sameSound = new Map();
  for (let high = 0xb0; high <= 0xd7; high++)
    for (let low = 0xa1; low <= 0xfe; low++) {
      const char = decode.decode(new Uint8Array([high, low]));
      if (!/^[\u4e00-\u9fa5]$/.test(char)) continue;
      const sound = pinyin(char);
      sameSound.set(sound, (sameSound.get(sound) ?? '') + char);
    }
  return sameSound;
}

/** 一句话分几次打：标点单独打，太长的在词和词之间断开 */
export function pieces(text) {
  return text.split(/(\p{Script=Han}+)/u).filter(Boolean).flatMap((part) => {
    if (!/\p{Script=Han}/u.test(part) || [...part].length <= LONG) return [part];
    const out = [''];
    for (const { segment } of words.segment(part))
      if (out.at(-1) && [...out.at(-1), ...segment].length > LONG) out.push(segment);
      else out[out.length - 1] += segment;
    return out;
  });
}

/** 打到第几个字，就给到第几个字的候选 */
function guesses(piece, count) {
  const chars = [...piece].slice(0, count),
    heads = [];
  let head = '';
  for (const { segment } of words.segment(chars.join(''))) heads.unshift((head += segment));
  return [...new Set([...heads, chars[0], ...(sounds().get(pinyin(chars[0])) ?? '')])].slice(0, SHOWN);
}

/** host 是整个屏幕。look 是外观的类名前缀。inside：拼音先写在输入框里（现在的系统）；不写在里面的，拼音在候选框第一行，选中才进输入框（XP 那时候）。
 *  返回 { type(手, 输入框, 文字, 快慢), hide() } */
export function createIme(host, look = 'mac', inside = true) {
  const el = make(`<div class="${look}-ime" data-part="输入法" hidden></div>`),
    line = make(`<i class="${look}-ime-line" hidden></i>`),
    pen = document.createElement('canvas').getContext('2d');
  host.append(el);
  if (inside) host.append(line);
  const hide = () => (el.hidden = line.hidden = true);

  /** 正在打的那段拼音在屏幕上的位置 */
  function place(input, before, typing) {
    const css = getComputedStyle(input),
      box = input.getBoundingClientRect(),
      wide = box.width - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight),
      tall = parseFloat(css.lineHeight) || 20;
    pen.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
    const rows = before.split('\n'),
      start = pen.measureText(rows.pop()).width,
      above = rows.reduce((n, row) => n + Math.max(1, Math.ceil(pen.measureText(row).width / wide)), 0),
      x = box.left + parseFloat(css.paddingLeft) + (start % wide),
      y = box.top + parseFloat(css.paddingTop) + tall * (above + Math.floor(start / wide) + 1) - input.scrollTop;
    Object.assign(line.style, { left: x + 'px', top: y - 2 + 'px', width: Math.min(pen.measureText(typing).width, box.right - x) + 'px' });
    el.hidden = line.hidden = false;
    el.style.left = Math.max(8, Math.min(x - 8, host.clientWidth - el.offsetWidth - 8)) + 'px';
    el.style.top = (y + 6 + el.offsetHeight > host.clientHeight - 8 ? y - tall - 6 - el.offsetHeight : y + 6) + 'px';
  }
  const strike = (input, key, code, value) => {
    input.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true }));
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };

  async function type(hand, input, text, pace = 1) {
    input.focus({ preventScroll: true });
    const total = [...text].length,
      speed = typeof pace === 'function' ? pace : () => pace;
    let beat = 0,
      done = 0;
    try {
      for (const piece of pieces(text)) {
        const from = done,
          size = [...piece].length,
          now = speed(from / total);
        done += size;
        if (!/\p{Script=Han}/u.test(piece)) {
          await hand.type(input, piece, (part) => speed((from + part * size) / total));
          continue;
        }
        const before = input.value;
        let typing = '';
        for (const [i, char] of [...piece].entries()) {
          const list = guesses(piece, i + 1).slice(0, inside ? SHOWN : 5).map((word, n) => `<span${n ? '' : ` class="${look}-on"`}><b>${n + 1}</b>${esc(word)}</span>`).join('');
          for (const [n, letter] of [...pinyin(char)].entries()) {
            typing += (i && !n ? (inside ? ' ' : "'") : '') + letter;
            el.innerHTML = inside ? list : `<p>${typing}</p><div>${list}<i>◀ ▶</i></div>`;
            strike(input, letter, 'KeyA', before + (inside ? typing : ''));
            place(input, before, typing);
            await hand.wait(PACE[beat++ % PACE.length] * now);
          }
        }
        await hand.wait(200 * now);
        strike(input, ' ', 'Space', before + piece);
        hide();
        await hand.wait(130 * now);
      }
    } finally {
      hide();
    }
  }
  return { type, hide };
}
