import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { effects } from './src/effects.js';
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
