import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { effects } from './src/effects.js';
import { effectGain, FILM, FILMS, gainOf, measure, recorded } from './src/loudness.js';
import { closeups, initialMotion, motionPlan, autoShots, retime, retimeEffects, total } from './src/motion.js';

function make() {
  const t = {
    width: 1280,
    height: 720,
    frames: 150,
    clips: [[0, 150, 1]],
    clicks: [
      [20, 25, 340],
      [22, 25, 340],
      [80, 1100, 24],
    ],
    path: [
      [0, -40, -40],
      [5, 100, 100],
      [12, 400, 300],
      [19, 25, 340],
      [65, 1050, 30],
      [80, 1100, 24],
      [129, -40, -40],
    ],
    launches: [[22, 365, 210, 536, 330]],
  };
  t.motion = initialMotion(t);
  return t;
}
test('smooth motion pins clicks, respects exits and pans onto launched windows', () => {
  const t = make(),
    plan = motionPlan(t)[2];
  assert.equal(t.motion.shots.length, 2);
  assert.equal(plan[4][4], -40);
  assert.ok(plan[11][4] > 100 && plan[11][4] < 400);
  assert.deepEqual(plan[20].slice(4), [25, 340, 1]);
  assert.ok(plan[20][1] > 1.5);
  assert.ok(plan[40][3] <= 45);
  for (const [, z, x, y] of plan) {
    assert.ok(x >= 0 && y >= 0 && x + 1280 / z <= 1280.001 && y + 720 / z <= 720.001);
  }
});
test('cuts remove deleted clicks, retime zoom intervals and preserve output length', () => {
  const t = make(),
    next = [
      [65, 110, 2],
      [110, 150, 0.5],
    ];
  t.motion.shots = retime(t.motion.shots, t.clips, next);
  t.clips = next;
  assert.equal(t.motion.shots.length, 1);
  assert.equal(autoShots(t).length, 1);
  const plan = motionPlan(t)[2];
  assert.equal(plan.length, total(next));
  assert.ok(plan.every((row) => row[0] >= 65));
  assert.deepEqual(plan[7].slice(4), [1100, 24, 1]);
});
test('manual shots on old takes do not draw another cursor', () => {
  const t = make();
  delete t.path;
  delete t.clicks;
  t.motion = initialMotion(t);
  assert.equal(motionPlan(t), null);
  t.motion.shots = [{ a: 0, b: 90, ramp: 12, x: 640, y: 360, z: 2, follow: false }];
  assert.deepEqual(motionPlan(t)[2][30], [30, 2, 320, 180, -40, -40, 0]);
});

test('effects stay with the picture they were put on', () => {
  const clips = [[0, 150, 1]],
    placed = [{ id: 'hum', at: 40, volume: 0.7 }, { id: 'thud', at: 100, volume: 1 }];
  const split = [[0, 60, 1], [60, 150, 1]];
  assert.deepEqual(retimeEffects(placed, clips, split), placed);
  // 40 剪掉了，100 前面少了 50 帧，自己这段快一倍
  const next = [[50, 80, 1], [80, 150, 2]];
  assert.deepEqual(retimeEffects(placed, clips, next), [{ id: 'thud', at: 40, volume: 1 }]);
  let fast = [{ id: 'hum', at: 33, volume: 1 }];
  for (let i = 0; i < 5; i++) fast = retimeEffects(fast, [[0, 150, 1.25]], [[0, 150, 1.25]]);
  assert.equal(fast[0].at, 33);
});
test('loudness is measured the way broadcasters do, and every kind lands on its level', () => {
  const rate = 48000, tone = (amp) => Float32Array.from({ length: rate }, (_, i) => amp * Math.sin((2 * Math.PI * 997 * i) / rate));
  // BS.1770：997 Hz 满幅的正弦，单个声道是 -3.01；左右各一份就是 0
  assert.ok(Math.abs(measure([tone(1), tone(0)], rate).loud + 3.01) < 0.05);
  assert.ok(Math.abs(measure([tone(1)], rate).loud) < 0.05);
  assert.ok(Math.abs(measure([tone(1).slice(0, rate / 10)], rate).loud + 6.02) < 0.3);
  const heard = (name, amp, sound) => { const m = measure([tone(amp)], rate); return m.loud + 20 * Math.log10(gainOf(name, m, sound)); };
  for (const amp of [0.05, 0.4]) assert.ok(Math.abs(heard('sms', amp) - heard('ooDidi', amp * 1.5)) < 0.1);
  assert.ok(Math.abs(heard('sms', 0.2, { sms: -5 }) - heard('sms', 0.2) + 5) < 0.1);
  assert.equal(heard('sms', 0.2, { key: -5 }), heard('sms', 0.2));
  const small = measure([tone(0.0001)], rate);
  assert.ok(gainOf('sms', small) * small.peak <= 0.9);
  assert.equal(gainOf('sms', measure([new Float32Array(100)], rate)), 0);
  assert.equal(gainOf('sms', measure([tone(0.2)], rate), { sms: -20 }), 0); // 拉到头是静音
  assert.equal(effectGain({ 'fx-hum': 12 }, 'hum', 1), 1); // 合成只收 1 以内的音量
  assert.equal(effectGain({ 'fx-hum': -6 }, 'heart', 0.7), effectGain({}, 'heart', 0.7));
  assert.match(readFileSync('library.py', 'utf8'), new RegExp(`^FILM = ${FILM} `, 'm'));
  assert.equal(FILMS[0], FILM);
  assert.notDeepEqual(recorded({ sms: 4 }), recorded());
  assert.deepEqual(recorded({ 'fx-hum': 4, key: 0 }), recorded());
});
test('every effect has its sound', () => {
  assert.deepEqual(
    effects.map((e) => e.id + '.mp3').sort(),
    readdirSync('assets/effects').filter((f) => f.endsWith('.mp3')).sort(),
  );
});
test('close-ups from the script push the automatic shots aside', () => {
  const auto = [{ a: 0, b: 50 }, { a: 60, b: 90 }, { a: 200, b: 240 }];
  const shots = closeups(auto, [{ at: 40, sec: 2, x: 9, y: 8, z: 3 }], 300);
  assert.deepEqual(shots.map((s) => [s.a, s.b]), [[0, 40], [40, 100], [200, 240]]);
  assert.equal(shots[1].follow, false);
});
