import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_LIBS,
  checkExampleName,
  exampleFrameUrl,
  libraryLabel,
  parseExamplesManifest,
  countByLibrary,
  filterExamples,
} from './examples_browser.js';

const SAMPLE_ENTRIES = [
  {
    name: 'sdf_lerp',
    lib: 'bevy_gradmesh',
    title: 'Sdf Lerp',
    source: 'https://github.com/xenacool/bevy_gradmesh/tree/main/examples/sdf_lerp.rs',
  },
  {
    name: 'curve_handles_demo',
    lib: 'bevy_composable_dragging',
    title: 'Curve Handles Demo',
    source: 'https://github.com/xenacool/bevy_composable_dragging/tree/main/examples/curve_handles_demo.rs',
  },
  {
    name: 'animated_curves_3d',
    lib: 'bevy_gradmesh',
    title: 'Animated Curves 3d',
    source: 'https://github.com/xenacool/bevy_gradmesh/tree/main/examples/animated_curves_3d.rs',
  },
];

test('checkExampleName accepts snake_case names and rejects unsafe input', () => {
  assert.equal(checkExampleName('morph_and_presence'), 'morph_and_presence');
  assert.equal(checkExampleName('gradient_2d'), 'gradient_2d');
  assert.throws(() => checkExampleName('../bad'), /Invalid example name/);
  assert.throws(() => checkExampleName('UpperCase'), /Invalid example name/);
  assert.throws(() => checkExampleName(''), /Invalid example name/);
});

test('exampleFrameUrl builds the shared WASM frame URL', () => {
  assert.equal(
    exampleFrameUrl('hello_sphere'),
    '/demos/wasm/demo-frame.html?example=hello_sphere',
  );
});

test('libraryLabel maps known crates to short badge labels', () => {
  assert.equal(libraryLabel('bevy_composable_dragging'), 'Dragging');
  assert.equal(libraryLabel('bevy_gradmesh'), 'Gradmesh');
  assert.equal(libraryLabel('custom_crate'), 'custom_crate');
});

test('parseExamplesManifest validates and sorts entries by title', () => {
  const parsed = parseExamplesManifest(SAMPLE_ENTRIES);
  assert.deepEqual(
    parsed.map((e) => e.name),
    ['animated_curves_3d', 'curve_handles_demo', 'sdf_lerp'],
  );
});

test('parseExamplesManifest rejects malformed or duplicate entries', () => {
  assert.throws(() => parseExamplesManifest({}), /must hold a list/);
  assert.throws(() => parseExamplesManifest([SAMPLE_ENTRIES[0], SAMPLE_ENTRIES[0]]), /Duplicate example name/);
  assert.throws(
    () => parseExamplesManifest([{ ...SAMPLE_ENTRIES[0], source: 'javascript:alert(1)' }]),
    /https source URL/,
  );
  assert.throws(
    () => parseExamplesManifest([{ ...SAMPLE_ENTRIES[0], lib: '' }]),
    /missing a valid lib/,
  );
});

test('countByLibrary totals all and per-crate counts', () => {
  const parsed = parseExamplesManifest(SAMPLE_ENTRIES);
  assert.deepEqual(countByLibrary(parsed), {
    all: 3,
    bevy_composable_dragging: 1,
    bevy_gradmesh: 2,
  });
});

test('filterExamples filters by library and multi-token query', () => {
  const parsed = parseExamplesManifest(SAMPLE_ENTRIES);

  assert.equal(filterExamples(parsed, { lib: ALL_LIBS, query: '' }).length, 3);
  assert.deepEqual(
    filterExamples(parsed, { lib: 'bevy_gradmesh' }).map((e) => e.name),
    ['animated_curves_3d', 'sdf_lerp'],
  );
  assert.deepEqual(
    filterExamples(parsed, { query: 'curve 3d' }).map((e) => e.name),
    ['animated_curves_3d'],
  );
  assert.deepEqual(
    filterExamples(parsed, { lib: 'bevy_composable_dragging', query: 'curve' }).map((e) => e.name),
    ['curve_handles_demo'],
  );
  assert.deepEqual(filterExamples(parsed, { query: 'nonexistent' }), []);
});
