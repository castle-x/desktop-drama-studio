// 把一段视频变成剧本能放的样子：一帧帧的小图加一条声音，写在这一场的 world.videos 里。
// 设备里不能直接放视频文件：录制记的是页面，不是屏幕，要一帧一帧换图片才录得进去。
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const FPS = 15, MOST = 8, SIZE = 2.6e6;
function ffmpeg(args) {
  const { stdout, stderr, error } = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-protocol_whitelist', 'file,pipe', ...args], { maxBuffer: 1 << 28 });
  if (error) throw Error('没有找到 ffmpeg');
  return { stdout, wrong: String(stderr).trim() };
}
function split(bytes) {
  const list = [], head = Buffer.from([0xff, 0xd8, 0xff]);
  for (let at = bytes.indexOf(head); at >= 0; ) {
    const next = bytes.indexOf(head, at + 3);
    list.push(bytes.subarray(at, next < 0 ? undefined : next));
    at = next;
  }
  return list;
}
/** file 本机的视频；from 从第几秒开始，seconds 要多长；sound 另外配的声音文件，不给就用视频自己的 */
export function clip(file, { from = 0, seconds = 4, sound = file } = {}) {
  for (const one of [file, sound]) if (!existsSync(one)) throw Error('找不到文件：' + one);
  const cut = ['-ss', String(from), '-t', String(Math.min(MOST, seconds))];
  let frames, wrong;
  // 太大了就压得狠一点，整集剧本要能一次存下
  for (const q of [5, 8, 12, 18, 26]) {
    const made = ffmpeg([...cut, '-i', file, '-an', '-vf', `fps=${FPS},scale=854:854:force_original_aspect_ratio=decrease:force_divisible_by=2`, '-c:v', 'mjpeg', '-pix_fmt', 'yuvj420p', '-q:v', String(q), '-f', 'image2pipe', '-']);
    wrong = made.wrong;
    frames = split(made.stdout).map((b) => 'data:image/jpeg;base64,' + b.toString('base64'));
    if (frames.join('').length < SIZE) break;
  }
  if (!frames.length) throw Error('读不出这段视频：' + wrong);
  const heard = ffmpeg([...(sound === file ? cut : []), '-i', sound, '-vn', '-t', String(frames.length / FPS), '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '96k', '-map_metadata', '-1', '-f', 'mp3', '-']).stdout;
  return { fps: FPS, frames, ...(heard.length > 500 && { sound: 'data:audio/mpeg;base64,' + heard.toString('base64') }) };
}
