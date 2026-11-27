import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  fitDimensionsWithinLimit,
  getShareImageWarning,
} from './shareImage';

test('warns when either image dimension is below the recommendation', () => {
  assert.match(getShareImageWarning(1199, 630) ?? '', /1200 × 630px is recommended/);
  assert.match(getShareImageWarning(1200, 629) ?? '', /1200 × 630px is recommended/);
});

test('warns for portrait and unusually wide aspect ratios', () => {
  assert.match(getShareImageWarning(630, 1200) ?? '', /\(0\.53:1\)/);
  assert.match(getShareImageWarning(2400, 1000) ?? '', /\(2\.40:1\)/);
});

test('does not warn for a suitably sized landscape image in range', () => {
  assert.equal(getShareImageWarning(1200, 630), null);
  assert.equal(getShareImageWarning(1600, 900), null);
});

test('accepts images exactly at the recommended size and aspect-ratio boundaries', () => {
  assert.equal(getShareImageWarning(1200, 750), null);
  assert.equal(getShareImageWarning(1600, 800), null);
});

test('fits a selected image within the limit without changing its proportions', () => {
  const original = { width: 2400, height: 1260 };
  const resized = fitDimensionsWithinLimit(original.width, original.height, 2048);

  assert.deepEqual(resized, { width: 2048, height: 1075 });
  assert.ok(Math.abs(resized.width / resized.height - original.width / original.height) < 0.001);
});

test('preserves portrait proportions when resizing an oversized image', () => {
  const original = { width: 1500, height: 3000 };
  const resized = fitDimensionsWithinLimit(original.width, original.height, 2048);

  assert.deepEqual(resized, { width: 1024, height: 2048 });
  assert.equal(resized.width / resized.height, original.width / original.height);
});

test('does not enlarge an image that already fits within the limit', () => {
  assert.deepEqual(
    fitDimensionsWithinLimit(1200, 630, 2048),
    { width: 1200, height: 630 },
  );
});
