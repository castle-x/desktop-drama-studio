// Shots use half-open output frame ranges. Mouse samples always use source frames.
const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
const ease = (x) => x * x * x * (10 + x * (-15 + 6 * x));
const frames = ([a, b, s]) => Math.max(1, Math.round((b - a) / s));
export const total = (clips) => clips.reduce((sum, c) => sum + frames(c), 0);
export function sourceMap(clips) {
  const result = [];
  for (const clip of clips) {
    const [a, b, s] = clip;
    for (let i = 0; i < frames(clip); i++) result.push(Math.min(b - 1, a + Math.floor(i * s)));
  }
  return result;
}
function outputFrame(clips, at) {
  let offset = 0;
  for (const c of clips) {
    const [a, b, s] = c;
    if (at >= a && at < b) return offset + Math.min(frames(c) - 1, Math.floor((at - a) / s));
    offset += frames(c);
  }
  return -1;
}
export function retime(shots, prev, next) {
  const old = sourceMap(prev),
    map = sourceMap(next);
  let cursor = 0;
  return shots.flatMap((shot) => {
    const lo = old[shot.a],
      hi = old[shot.b - 1];
    while (cursor < map.length && map[cursor] < lo) cursor++;
    const a = cursor;
    while (cursor < map.length && map[cursor] <= hi) cursor++;
    return cursor > a ? [{ ...shot, a, b: cursor }] : [];
  });
}
/** 音效跟着它响的那个画面走。那个画面剪掉了，音效也没有了 */
export function retimeEffects(effects, prev, next) {
  const old = sourceMap(prev),
    map = sourceMap(next);
  return effects.flatMap((effect) => {
    const frame = old[effect.at];
    return next.some(([a, b]) => frame >= a && frame < b)
      ? [{ ...effect, at: map.findIndex((f) => f >= frame) }]
      : [];
  });
}
export function autoShots(take) {
  const shots = [],
    end = total(take.clips);
  for (const [t, x, y] of take.clicks || []) {
    const at = outputFrame(take.clips, t);
    if (at < 0) continue;
    const last = shots.at(-1);
    const shot = {
      a: Math.max(0, at - 12),
      b: Math.min(end, at + 41),
      x,
      y,
      z: 1.65,
      ramp: 11,
      follow: true,
    };
    if (last && shot.a <= last.b + 4 && Math.hypot(last.x - x, last.y - y) < take.width * 0.26) {
      last.b = shot.b;
      continue;
    }
    if (last && last.b > shot.a) {
      if (at - last.a < 12) {
        last.b = shot.b;
        continue;
      }
      last.b = shot.a = Math.max(last.a + 6, at - 8);
    }
    if (shot.b > shot.a) shots.push(shot);
  }
  return shots;
}
/** 剧本里写了特写的地方，照着推近；自动推的镜头让开 */
export function closeups(shots, wanted, end) {
  const mine = wanted
    .map(({ at, sec, x, y, z }) => ({ a: at, b: Math.min(end, at + Math.round(sec * 30)), x, y, z, ramp: 11, follow: false }))
    .filter((s) => s.b - s.a >= 6);
  const rest = shots.flatMap((s) => {
    const hit = mine.find((m) => s.a < m.b && s.b > m.a);
    if (!hit) return [s];
    return hit.a - s.a >= 24 ? [{ ...s, b: hit.a }] : [];
  });
  return [...rest, ...mine].sort((a, b) => a.a - b.a);
}
export const initialMotion = (take) => ({
  smooth: take.path ? 3 : 0,
  pulse: !!take.path,
  // 手机画面本来就近，不自动推镜头
  shots: take.touch ? [] : autoShots(take),
});
function mouseTrack(take) {
  const points = [],
    events = new Map(),
    radius = take.motion.smooth;
  let i = 0,
    p = [-40, -40];
  for (let f = 0; f < take.frames; f++) {
    while (i < take.path.length && take.path[i][0] <= f) {
      const [, x, y] = take.path[i++];
      p = [x, y];
    }
    points.push(p);
  }
  for (const [f, x, y] of take.clicks) {
    if (f < points.length) {
      events.set(f, [x, y]);
      points[f] = [x, y];
    }
  }
  if (!radius) return points;
  // Symmetric easing avoids lag. Never average across a desktop exit or a click.
  return points.map(([x, y], f) => {
    if (x < 0 || events.has(f)) return [x, y];
    let sx = x,
      sy = y,
      sum = 1;
    for (const d of [-1, 1])
      for (let j = 1; j <= radius; j++) {
        const k = f + d * j,
          pt = points[k];
        if (!pt || pt[0] < 0) break;
        const w = Math.exp(-2 * (j / radius) ** 2);
        sx += pt[0] * w;
        sy += pt[1] * w;
        sum += w;
        if (events.has(k)) break;
      }
    return [sx / sum, sy / sum];
  });
}
export function motionPlan(take) {
  const {
    width: w,
    height: h,
    motion: { shots, pulse },
  } = take;
  if (!take.path && !shots.length) return null;
  const map = sourceMap(take.clips),
    points = take.path ? mouseTrack(take) : [];
  const clicks = new Map((take.clicks || []).map((c) => [outputFrame(take.clips, c[0]), c.slice(1)]));
  const opens = new Map((take.launches || []).map((c) => [outputFrame(take.clips, c[0]), c.slice(1)]));
  let target = null;
  const plan = [];
  let index = 0,
    down = -100,
    tx,
    ty;
  for (const [i, f] of map.entries()) {
    // 旧录制的指针已经在画面里，不再画第二个
    const [mx, my] = (take.path && (clicks.get(i) || points[f])) || [-40, -40];
    if (clicks.has(i)) {
      down = i;
      target = null;
    }
    while (index < shots.length && shots[index].b <= i) index++;
    const shot = shots[index];
    let z = 1,
      left = 0,
      top = 0;
    if (shot && i >= shot.a) {
      const { a, b, x, y, ramp, follow } = shot;
      const r = Math.min(ramp, Math.floor((b - a - 1) / 2));
      const amount = r ? ease(Math.min(1, (i - a) / r, (b - 1 - i) / r)) : 1;
      z = 1 + (shot.z - 1) * amount;
      if (i === a) {
        tx = x;
        ty = y;
        target = null;
      }
      if (follow && opens.has(i)) target = { at: i, from: [tx, ty], to: opens.get(i), mx, my };
      if (target && i - target.at > 14 && mx >= 0 && Math.hypot(mx - target.mx, my - target.my) > 40)
        target = null;
      if (follow && target) {
        const [cx, cy, width, height] = target.to;
        const t = ease(clamp((i - target.at) / 14, 0, 1));
        tx = target.from[0] + (cx - target.from[0]) * t;
        ty = target.from[1] + (cy - target.from[1]) * t;
        const fit = Math.max(1, Math.min(w / width, h / height) * 0.92);
        z -= Math.max(0, z - fit) * t;
      } else if (follow && mx >= 0) {
        // A small dead zone keeps the camera still during fine movements.
        const chase = (v, t, span) =>
          t + Math.sign(v - t) * Math.max(0, Math.abs(v - t) - span * 0.12) * 0.22;
        tx = chase(mx, tx, w / z);
        ty = chase(my, ty, h / z);
      }
      left = clamp(tx - w / (2 * z), 0, w - w / z);
      top = clamp(ty - h / (2 * z), 0, h - h / z);
    }
    plan.push([f, z, left, top, mx, my, pulse ? Math.max(0, 1 - (i - down) / 11) : 0]);
  }
  return take.scale > 1 || take.touch ? [w, h, plan, { scale: take.scale, touch: take.touch }] : [w, h, plan];
}
