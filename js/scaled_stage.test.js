import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VIRTUAL_WIDTH,
  VIRTUAL_HEIGHT,
  computeFitTransform,
  applyScaledFrameLayout,
} from './scaled_stage.js';

test('computeFitTransform fits a 16:9 mobile container without letterboxing', () => {
  const { scale, offsetX, offsetY } = computeFitTransform(360, 202.5);
  assert.ok(Math.abs(scale - 360 / VIRTUAL_WIDTH) < 1e-9);
  assert.ok(Math.abs(offsetX) < 1e-9);
  assert.ok(Math.abs(offsetY) < 1e-9);
});

test('computeFitTransform centers vertically on a portrait phone viewport', () => {
  const { scale, offsetX, offsetY } = computeFitTransform(400, 800);
  const expectedScale = 400 / VIRTUAL_WIDTH;
  assert.ok(Math.abs(scale - expectedScale) < 1e-9);
  assert.ok(Math.abs(offsetX) < 1e-9);
  assert.ok(Math.abs(offsetY - (800 - VIRTUAL_HEIGHT * expectedScale) / 2) < 1e-9);
});

test('computeFitTransform centers horizontally on an ultrawide viewport', () => {
  const { scale, offsetX, offsetY } = computeFitTransform(2560, 720);
  assert.equal(scale, 1);
  assert.equal(offsetX, 640);
  assert.equal(offsetY, 0);
});

test('computeFitTransform returns identity for zero-sized containers', () => {
  assert.deepEqual(computeFitTransform(0, 0), { scale: 1, offsetX: 0, offsetY: 0 });
});

test('applyScaledFrameLayout writes 1280x720 dimensions and transform', () => {
  const frame = { style: {} };
  applyScaledFrameLayout(frame, 640, 360);
  assert.equal(frame.style.width, '1280px');
  assert.equal(frame.style.height, '720px');
  assert.equal(frame.style.transformOrigin, '0 0');
  assert.equal(frame.style.transform, 'translate(0px, 0px) scale(0.5)');
});
