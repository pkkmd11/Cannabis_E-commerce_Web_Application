import assert from 'node:assert/strict';
import { test } from 'node:test';
import { trackEvent } from './analytics';

test('analytics is safe without a browser or injected tracker', () => {
  assert.doesNotThrow(() => trackEvent('test_event'));
  Object.defineProperty(globalThis, 'window', { value: {}, configurable: true });
  try {
    assert.doesNotThrow(() => trackEvent('test_event'));
  } finally {
    Reflect.deleteProperty(globalThis, 'window');
  }
});

test('analytics forwards event properties and contains tracker failures', async () => {
  const calls: unknown[][] = [];
  Object.defineProperty(globalThis, 'window', {
    value: { umami: { track: (...args: unknown[]) => { calls.push(args); } } },
    configurable: true,
  });
  try {
    trackEvent('category_selected', { category: 'all', language: 'en' });
    assert.deepEqual(calls, [['category_selected', { category: 'all', language: 'en' }]]);
    window.umami = { track: () => { throw new Error('Tracker blocked'); } };
    assert.doesNotThrow(() => trackEvent('test_event'));
    window.umami = { track: () => Promise.reject(new Error('Request blocked')) };
    trackEvent('test_event');
    await new Promise(resolve => setTimeout(resolve, 0));
  } finally {
    Reflect.deleteProperty(globalThis, 'window');
  }
});
